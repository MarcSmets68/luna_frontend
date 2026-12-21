import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const [chromePath, nextOrigin, baselineFile, screenshotFile] = process.argv.slice(2);
const token = process.env.LUNA_TEST_TOKEN;
if (!chromePath || !/^http:\/\/127\.0\.0\.1:\d+$/.test(nextOrigin ?? "") || !baselineFile || !screenshotFile || !token) {
  throw new Error("Usage: node recupel-aangifte-screenshot.mjs CHROME http://127.0.0.1:N V12_JSON SCREENSHOT_PNG (set LUNA_TEST_TOKEN)");
}

const baseline = JSON.parse((await readFile(baselineFile, "utf8")).replace(/^\uFEFF/, ""));
assert.match(baseline.datumVan, /^\d{4}-\d{2}-\d{2}$/);
assert.match(baseline.datumTot, /^\d{4}-\d{2}-\d{2}$/);

await mkdir(dirname(resolve(screenshotFile)), { recursive: true });
const profile = await mkdir(resolve(dirname(screenshotFile), `chrome-recupel-${process.pid}-${Date.now()}`), { recursive: true });
const chrome = spawn(chromePath, [
  "--headless", "--disable-gpu", "--no-first-run", "--window-size=1600,1100",
  "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
], { stdio: "ignore", env: { ...process.env, LUNA_TEST_TOKEN: "" } });

let socket;
try {
  async function waitUntil(fn, timeoutMs = 30_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const result = await fn();
      if (result) return result;
      await delay(100);
    }
    throw new Error("Timed out waiting for the browser proof.");
  }
  await once(chrome, "spawn");
  const port = await waitUntil(async () => {
    const file = await readFile(resolve(profile, "DevToolsActivePort"), "utf8").catch(() => "");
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

  await cdp("Page.enable");
  await cdp("Network.enable");
  await cdp("Network.setCookies", { cookies: [
    { name: "luna.auth.token", value: `v1:test:${token}`, url: nextOrigin, httpOnly: true },
    { name: "luna.auth.user", value: encodeURIComponent(JSON.stringify({ kode: "PILOT", naam: "Test" })), url: nextOrigin },
  ] });
  await cdp("Page.navigate", { url: `${nextOrigin}/rapportage/recupel-aangifte` });
  await waitUntil(() => evaluate(`(() => {
    const field = document.querySelector('input[name="datumVan"]');
    return field && Object.keys(field).some((key) => key.startsWith('__reactProps'));
  })()`), 60_000);

  const dates = JSON.stringify({ datumVan: baseline.datumVan, datumTot: baseline.datumTot });
  const api = await evaluate(`(async () => {
    const response = await fetch("/api/backend/rapportage/recupel-aangifte?" + new URLSearchParams(${dates}));
    return { status: response.status, body: await response.json() };
  })()`);
  assert.equal(api.status, 200, "PASOE report GET failed.");

  await evaluate(`(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    for (const [name, value] of Object.entries(${dates})) {
      const field = document.querySelector('input[name="' + name + '"]');
      setter.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    document.querySelector('input[name="datumVan"]').form.requestSubmit();
  })()`);

  if (api.body.exactTotaal) {
    assert.equal(api.body.storten.totaal.regels, baseline.storten.regels, "Storten row count differs.");
    assert.equal(api.body.storten.totaal.aantal, baseline.storten.aantal, "Storten aantal differs.");
    assert.equal(api.body.storten.totaal.recupel, baseline.storten.recupel, "Storten recupel differs.");
    assert.equal(api.body.vorderen.totaal.regels, baseline.vorderen.regels, "Vorderen row count differs.");
    assert.equal(api.body.vorderen.totaal.aantal, baseline.vorderen.aantal, "Vorderen aantal differs.");
    assert.equal(api.body.vorderen.totaal.recupel, baseline.vorderen.recupel, "Vorderen recupel differs.");
    assert.equal(api.body.nettoTeStorten, baseline.nettoTeStorten, "Netto te storten differs.");

    await waitUntil(() => evaluate("document.querySelectorAll('main dl dd').length === 5"));
    const totals = await evaluate("Array.from(document.querySelectorAll('main dl dd'), (el) => el.textContent.trim())");
    const format = (value) => {
      const [whole, decimals] = value.split(".");
      return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${decimals.replace(/0+$/, "").padEnd(2, "0")}`;
    };
    const munt = api.body.munt;
    assert.deepEqual(totals, [
      format(baseline.storten.aantal),
      `${format(baseline.storten.recupel)} ${munt}`.trim(),
      format(baseline.vorderen.aantal),
      `${format(baseline.vorderen.recupel)} ${munt}`.trim(),
      `${format(baseline.nettoTeStorten)} ${munt}`.trim(),
    ]);
    console.log(`V12, PASOE and browser totals match (storten=${baseline.storten.regels}, vorderen=${baseline.vorderen.regels}).`);
  } else {
    await waitUntil(() => evaluate("!!document.querySelector('main [role=\"alert\"]')"));
    const alertText = await evaluate("document.querySelector('main [role=\"alert\"]').textContent.trim()");
    assert.ok(alertText.includes("Geen exact totaal mogelijk"), "Blocking banner missing.");
    console.log(`Blocking warning verified (${api.body.waarschuwingen.length} warning(s)): ${api.body.waarschuwingen[0]}`);
  }

  const capture = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(screenshotFile, Buffer.from(capture.data, "base64"));
  console.log(`Screenshot: ${screenshotFile}`);
} finally {
  socket?.close();
  chrome.kill();
  if (profile) {
    await import("node:fs/promises").then(({ rm }) =>
      rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }),
    );
  }
}
