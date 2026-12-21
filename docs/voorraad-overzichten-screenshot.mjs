import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({ options: {
  "base-url": { type: "string" }, token: { type: "string" }, "user-json": { type: "string" },
  "out-dir": { type: "string" }, chrome: { type: "string" }, "v12-json": { type: "string" },
} });
const baseUrl = args["base-url"] ?? process.env.LUNA_TEST_BASE_URL;
const token = args.token ?? process.env.LUNA_TEST_TOKEN;
const userJson = args["user-json"] ?? process.env.LUNA_TEST_USER_JSON;
const outDir = args["out-dir"] ?? process.env.LUNA_TEST_OUT_DIR;
const baselinePath = args["v12-json"] ?? process.env.LUNA_TEST_V12_JSON;
if (!baseUrl || !token || !userJson || !outDir) {
  throw new Error("Set LUNA_TEST_BASE_URL, LUNA_TEST_TOKEN, LUNA_TEST_USER_JSON and LUNA_TEST_OUT_DIR (or pass --base-url, --token, --user-json and --out-dir).");
}
const origin = new URL(baseUrl);
assert.ok(origin.protocol === "http:" && ["127.0.0.1", "localhost"].includes(origin.hostname)
  && origin.href === `${origin.origin}/` && origin.port && origin.port !== "3500",
"Expected a local Next.js origin with an explicit non-production port.");
let user;
try {
  user = JSON.parse(userJson);
} catch {
  throw new Error("Expected valid user JSON.");
}
assert.ok(user && typeof user.kode === "string", "Expected user JSON with a kode.");
const { token: ignoredToken, ...authUser } = user;
void ignoredToken;
const baseline = baselinePath && JSON.parse((await readFile(baselinePath, "utf8")).replace(/^\uFEFF/, ""));
const chromePath = args.chrome ?? process.env.LUNA_TEST_CHROME ?? (
  process.platform === "win32"
    ? [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA]
      .filter(Boolean).map((root) => join(root, "Google", "Chrome", "Application", "chrome.exe")).find(existsSync)
    : "google-chrome"
);
assert.ok(chromePath, "Chrome not found; set LUNA_TEST_CHROME or pass --chrome.");
await mkdir(outDir, { recursive: true });
const profile = await mkdtemp(join(resolve(outDir), "chrome-voorraad-"));
let chrome;
let socket;

async function waitUntil(test, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (chrome.exitCode !== null) throw new Error("Chrome exited before the browser proof completed.");
    const result = await test();
    if (result) return result;
    await delay(100);
  }
  throw new Error("Timed out waiting for the browser proof.");
}

try {
  chrome = spawn(chromePath, [
    "--headless", "--disable-gpu", "--no-first-run", "--window-size=1600,1000",
    "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: "ignore", env: { ...process.env, LUNA_TEST_TOKEN: "", LUNA_TEST_USER_JSON: "" } });
  await once(chrome, "spawn");
  const port = await waitUntil(async () => {
    const file = await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
    return file.split(/\r?\n/)[0];
  });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl);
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
        const response = JSON.parse(event.data);
        if (response.id !== id) return;
        socket.removeEventListener("message", receive);
        clearTimeout(timer);
        if (response.error) reject(new Error(`CDP failure: ${method}`));
        else done(response.result);
      }
      socket.addEventListener("message", receive);
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const response = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw new Error("Browser evaluation failed.");
    return response.result.value;
  }
  function formatDecimal(value) {
    if (value === null) return "—";
    assert.match(value, /^-?\d+\.\d{10}$/);
    const [whole, decimals] = value.split(".");
    return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${decimals.replace(/0+$/, "").padEnd(2, "0")}`;
  }

  await cdp("Page.enable");
  await cdp("Network.enable");
  await cdp("Network.setCookies", { cookies: [
    { name: "luna.auth.token", value: `v1:test:${token}`, url: origin.origin, httpOnly: true },
    { name: "luna.auth.user", value: encodeURIComponent(JSON.stringify(authUser)), url: origin.origin },
  ] });

  const reports = [
    { name: "reservaties", title: "Reservaties", counts: ["aantalArtikels", "aantalRegels"],
      totals: ["artikelGereserveerd", "bonlijnGereserveerd", "verschil"] },
    { name: "inventarisverschillen", title: "Inventarisverschillen", counts: ["aantalLijnen"],
      totals: ["voorraad", "geteld", "verschil", "waardeVerschil"] },
  ];
  for (const report of reports) {
    await cdp("Page.navigate", { url: `${origin.origin}/rapportage/${report.name}` });
    await waitUntil(() => evaluate(`(() => {
      const field = document.querySelector('main input[name="artnr"]');
      return location.pathname === "/rapportage/${report.name}"
        && document.querySelector("main h1")?.textContent.trim() === ${JSON.stringify(report.title)}
        && field && Object.keys(field).some((key) => key.startsWith("__reactProps"));
    })()`));
    await evaluate('document.querySelector(\'main input[name="artnr"]\').form.requestSubmit()');
    const totals = await waitUntil(async () => {
      const result = await evaluate(`(() => {
        const values = Array.from(document.querySelectorAll("main dl dd"), (node) => node.textContent.trim());
        return { failed: !!document.querySelector('main [role="alert"]'), values };
      })()`);
      assert.ok(!result.failed, `${report.title} could not load in the browser.`);
      return result.values.length === report.counts.length + report.totals.length && result.values;
    });
    if (baseline) {
      const reference = baseline[report.name];
      assert.deepEqual(totals, [
        ...report.counts.map((key) => String(reference[key])),
        ...report.totals.map((key) => formatDecimal(reference.totalen[key])),
      ], `${report.title}: browser totals differ from V12.`);
    }
    const capture = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    const file = resolve(outDir, `${report.name}.png`);
    await writeFile(file, Buffer.from(capture.data, "base64"));
    console.log(`${report.title}: screenshot saved to ${file}`);
  }
} finally {
  socket?.close();
  if (chrome?.pid && chrome.exitCode === null) {
    chrome.kill();
    await Promise.race([once(chrome, "exit"), delay(3000)]);
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 });
}
