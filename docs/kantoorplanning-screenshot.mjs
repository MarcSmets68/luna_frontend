import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const [chromePath, baseUrl, datumVan, datumTot, outDir] = process.argv.slice(2);
const token = process.env.LUNA_TEST_TOKEN;
const userJson = process.env.LUNA_TEST_USER_JSON;

if (!chromePath || !baseUrl || !datumVan || !datumTot || !outDir || !token || !userJson) {
  throw new Error(
    "Usage: LUNA_TEST_TOKEN=... LUNA_TEST_USER_JSON=... node docs/kantoorplanning-screenshot.mjs <chromePath> <baseUrl> <datumVan> <datumTot> <outDir>"
  );
}
const { token: ignoredToken, ...authUser } = JSON.parse(userJson);
void ignoredToken;

const origin = new URL(baseUrl);
assert.ok(
  origin.protocol === "http:" && ["127.0.0.1", "localhost"].includes(origin.hostname) && origin.port !== "3500",
  "Expected a local non-production Next.js origin."
);

await mkdir(outDir, { recursive: true });
const profile = await mkdtemp(join(resolve(outDir), "chrome-planning-"));
let chrome;
let socket;

async function waitUntil(test, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (chrome.exitCode !== null) throw new Error("Chrome exited early.");
    const value = await test();
    if (value) return value;
    await delay(150);
  }
  throw new Error("Timed out waiting for Chrome / page.");
}

try {
  chrome = spawn(
    chromePath,
    [
      "--headless",
      "--disable-gpu",
      "--no-first-run",
      "--window-size=1600,1050",
      "--remote-debugging-address=127.0.0.1",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore", env: { ...process.env, LUNA_TEST_TOKEN: "", LUNA_TEST_USER_JSON: "" } }
  );
  await once(chrome, "spawn");

  const port = await waitUntil(async () => {
    const file = await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
    return file.split(/\r?\n/)[0];
  });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((done, reject) => {
    socket.addEventListener("open", done, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let nextId = 0;
  function cdp(method, params = {}) {
    const id = ++nextId;
    return new Promise((done, reject) => {
      const timer = setTimeout(() => {
        socket.removeEventListener("message", receive);
        reject(new Error(`CDP timeout: ${method}`));
      }, 30_000);
      function receive(event) {
        const msg = JSON.parse(event.data);
        if (msg.id !== id) return;
        socket.removeEventListener("message", receive);
        clearTimeout(timer);
        if (msg.error) reject(new Error(`CDP error (${method}): ${msg.error.message}`));
        else done(msg.result);
      }
      socket.addEventListener("message", receive);
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const res = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(`Evaluation failed: ${res.exceptionDetails.text}`);
    return res.result.value;
  }

  await cdp("Page.enable");
  await cdp("Network.enable");
  await cdp("Network.setCookies", {
    cookies: [
      { name: "luna.auth.token", value: `v1:test:${token}`, url: origin.origin, httpOnly: true },
      { name: "luna.auth.user", value: encodeURIComponent(JSON.stringify(authUser)), url: origin.origin },
    ],
  });

  const targetUrl = `${origin.origin}/planning?datumVan=${encodeURIComponent(datumVan)}&datumTot=${encodeURIComponent(datumTot)}`;
  await cdp("Page.navigate", { url: targetUrl });

  await waitUntil(() =>
    evaluate(`document.readyState === "complete" && !!document.querySelector("h1") && document.querySelector("h1").textContent.includes("Planning")`)
  );
  await delay(600);

  const metrics = await evaluate(`({
    heading: document.querySelector("h1")?.textContent?.trim(),
    alerts: [...document.querySelectorAll('[role="alert"]')].map((n) => n.textContent.trim()),
    filterButtons: [...document.querySelectorAll('[role="group"] button')].map((b) => b.textContent.trim()),
    sections: [...document.querySelectorAll("section[aria-label]")].map((s) => s.getAttribute("aria-label")),
    rowCount: document.querySelectorAll("tbody tr").length
  })`);
  assert.equal(metrics.alerts.length, 0, `Unexpected alerts on /planning: ${JSON.stringify(metrics.alerts)}`);

  const overflowCount = await evaluate(`(() => {
    let count = 0;
    for (const td of document.querySelectorAll("tbody td")) {
      if (td.scrollWidth > td.clientWidth + 2) count += 1;
    }
    return count;
  })()`);
  assert.equal(overflowCount, 0, `Detected ${overflowCount} horizontally overflowing table cell(s) on /planning.`);

  const fullShot = await cdp("Page.captureScreenshot", { format: "png" });
  await writeFile(join(outDir, "planning-weekoverzicht.png"), Buffer.from(fullShot.data, "base64"));

  // Scroll to the first weekly group heading (e.g. "Deze week (week 52)" / "Week ...") so week grouping is clearly shown.
  const scrolledWeek = await evaluate(`(() => {
    const sections = [...document.querySelectorAll("section[aria-label]")];
    const weekSection = sections.find((s) => /week/i.test(s.getAttribute("aria-label") || "")) || sections[1];
    if (!weekSection) return null;
    weekSection.scrollIntoView({ block: "start" });
    window.scrollBy(0, -24);
    return weekSection.getAttribute("aria-label");
  })()`);
  await delay(300);

  if (scrolledWeek) {
    const weekShot = await cdp("Page.captureScreenshot", { format: "png" });
    await writeFile(join(outDir, "planning-weekgroepen.png"), Buffer.from(weekShot.data, "base64"));
  }

  // Click a non-empty office source filter (Inkoop or Klantorders) and scroll back to top for the source-filter screenshot.
  await evaluate(`(() => {
    window.scrollTo(0, 0);
    const buttons = [...document.querySelectorAll('[role="group"] button')];
    const pick = buttons.find((b) => /Inkoop \\([1-9]/.test(b.textContent))
      || buttons.find((b) => /Klantorders \\([1-9]/.test(b.textContent))
      || buttons.find((b) => /Leveringen \\([1-9]/.test(b.textContent))
      || buttons[0];
    if (pick) pick.click();
  })()`);
  await delay(300);

  const filteredShot = await cdp("Page.captureScreenshot", { format: "png" });
  await writeFile(join(outDir, "planning-bronfilter.png"), Buffer.from(filteredShot.data, "base64"));

  await writeFile(
    join(outDir, "planning-browser-metrics.json"),
    JSON.stringify({ ...metrics, overflowCount, scrolledWeek }, null, 2),
    "utf8"
  );
  console.log("Captured planning screenshots:", JSON.stringify({ ...metrics, overflowCount, scrolledWeek }));
} finally {
  if (socket && socket.readyState === WebSocket.OPEN) socket.close();
  if (chrome && chrome.exitCode === null) chrome.kill("SIGTERM");
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
