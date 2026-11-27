import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";
import { sampleLavaFrame, encodeLavaFrame, serializeLavaFrame, captureProgress } from "../lib/lava-lamps/model.js";

const sample = sampleLavaFrame(3);
assert.equal(sample.length, 18);
assert.equal(sample.flatMap(lamp => lamp.blobs).length, 90);
assert.equal(await encodeLavaFrame(sample), createHash("sha256").update(serializeLavaFrame(sample)).digest("hex").toUpperCase());
assert.notEqual(await encodeLavaFrame(sample), await encodeLavaFrame(sampleLavaFrame(4)));
assert.deepEqual([0, 2500, 5000, 8000].map(time => captureProgress(time).phase), ["capture", "extract", "mix", "done"]);

const root = await prepareOperatorAudit();
const output = await fs.mkdtemp(path.join(os.tmpdir(), "caixa-lava-lamps-"));
const port = 3346, base = `http://127.0.0.1:${port}`;
const probe = net.createServer();
await new Promise((resolve, reject) => { probe.once("error", reject); probe.listen(port, "127.0.0.1", resolve); });
await new Promise(resolve => probe.close(resolve));
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(port), "--hostname", "127.0.0.1"], {
  cwd: root,
  env: { ...process.env, OPENAI_API_KEY: "", NEXT_TELEMETRY_DISABLED: "1", CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(output, "runtime") },
  stdio: ["ignore", "pipe", "pipe"]
});
let log = "", browser;
server.stdout.on("data", data => { log += data; });
server.stderr.on("data", data => { log += data; });
const errors = [], writes = [];
try {
  const deadline = Date.now() + 60000;
  while (true) {
    try { if ((await fetch(base + "/lava-lamps")).ok) break; } catch {}
    if (Date.now() > deadline || server.exitCode !== null) throw Error(`Server not ready: ${log.slice(-2000)}`);
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  browser = await chromium.launch({ channel: "chromium", headless: true });
  const page = await browser.newPage({ viewport: { width: 1512, height: 1000 } });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error" && /THREE|WebGL|shader/i.test(message.text())) errors.push(message.text()); });
  page.on("request", request => { if (request.method() === "POST") writes.push(request.url()); });
  await page.addInitScript(() => {
    const original = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = (algorithm, bytes) => {
      window.__lavaPayload = new TextDecoder().decode(bytes);
      return original(algorithm, bytes);
    };
  });
  await page.goto(base + "/lava-lamps");
  const register = page.getByRole("button", { name: "Registrar", exact: false });
  await register.waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.textContent.includes("Registrar") && !button.disabled));
  assert.equal(await page.locator('a[aria-current="page"]').textContent(), "lava-lamps");
  await page.getByRole("button", { name: "Pausar movimento" }).click();
  await page.screenshot({ path: path.join(output, "01-matrix.png") });
  const beforeCaptureWrites = writes.length;
  await register.click();
  await page.waitForFunction(() => document.querySelector("main[data-phase]")?.dataset.phase === "extract");
  assert.equal(await page.locator('tr[data-recorded="true"]').count(), 18);
  await page.screenshot({ path: path.join(output, "02-capture.png") });
  const payload = await page.evaluate(() => window.__lavaPayload);
  const data = JSON.parse(payload);
  const firstY = (data[0].blobs.reduce((sum, blob) => sum + blob.y, 0) / 5).toFixed(3);
  assert(Math.abs(Number(await page.locator("tbody tr").first().locator("td").nth(1).textContent()) - Number(firstY)) <= .001);
  await page.waitForFunction(() => document.querySelector("main[data-phase]")?.dataset.phase === "done");
  const code = page.locator('code[aria-label^="Código gerado:"]');
  const firstCode = await code.textContent();
  assert.equal(firstCode, createHash("sha256").update(payload).digest("hex").toUpperCase());
  const bounds = await page.evaluate(() => ({
    canvas: document.querySelector('canvas[aria-label^="Matriz 3D"]').getBoundingClientRect().bottom,
    code: document.querySelector('section[aria-label="Código da captura"]').getBoundingClientRect().toJSON(),
    footer: document.querySelector("main footer").getBoundingClientRect().bottom,
    height: innerHeight
  }));
  assert(bounds.canvas < bounds.code.top, "The 3D stage must not overlap the code");
  assert(bounds.code.bottom <= bounds.height && bounds.footer <= bounds.height, "Code and footer must fit the desktop viewport");
  await page.screenshot({ path: path.join(output, "03-code.png") });
  await register.click();
  await page.waitForFunction(() => document.querySelector("main[data-phase]")?.dataset.phase === "done");
  assert.equal(await code.textContent(), firstCode, "Paused capture should reproduce the code");
  await page.getByRole("button", { name: "Retomar movimento" }).click();
  await page.waitForTimeout(650);
  await register.click();
  await page.waitForFunction(() => document.querySelector("main[data-phase]")?.dataset.phase === "done");
  assert.notEqual(await code.textContent(), firstCode, "Moving lava should produce a new code");
  await register.click();
  await page.getByRole("button", { name: "Liberar captura e reiniciar" }).click();
  await page.waitForTimeout(8500);
  assert.equal(await page.locator("main[data-phase]").getAttribute("data-phase"), "live", "Cancelled timer must not finish later");
  assert.equal(writes.length, beforeCaptureWrites, "Registration must not write to show APIs");
  await page.getByRole("button", { name: "Tela cheia" }).click();
  assert.equal(await page.evaluate(() => document.fullscreenElement?.tagName), "MAIN");
  await page.getByRole("button", { name: "Sair da tela cheia" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(output, "04-small-screen.png"), fullPage: true });
  assert(await page.evaluate(() => document.querySelector("main").scrollWidth <= document.querySelector("main").clientWidth + 1), "No horizontal overflow");
  await page.getByRole("link", { name: "modelo-3D", exact: true }).click();
  await page.getByRole("link", { name: "lava-lamps", exact: true }).click();
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.textContent.includes("Registrar") && !button.disabled));
  assert.equal(await page.locator('canvas[aria-label^="Matriz 3D"]').count(), 1, "Navigation must recreate exactly one renderer");
  assert.deepEqual(errors, []);
  await fs.writeFile(path.join(output, "result.json"), JSON.stringify({ passed: true, root, output, checks: ["18 lamps / 90 points", "actual capture SHA-256", "all coordinates displayed", "same paused frame / same code", "moving frame / new code", "cancel timer", "no show writes", "fullscreen", "small screen", "renderer teardown/remount"], errors }, null, 2));
  console.log(JSON.stringify({ passed: true, root, output }));
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  await fs.writeFile(path.join(output, "server.log"), log);
}
