import assert from "node:assert/strict";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";

// Real application API, local card assets and browser renderer. Only the model
// transport is mocked, in a disposable build/runtime away from the active show.
const port = 3348, base = `http://127.0.0.1:${port}`;
const output = await fs.mkdtemp("/private/tmp/tarot-reading-memory-browser-");
const available = await new Promise((resolve, reject) => {
  const socket = net.createServer();
  socket.once("error", error => error.code === "EADDRINUSE" ? resolve(false) : reject(error));
  socket.listen(port, "127.0.0.1", () => socket.close(() => resolve(true)));
});
assert(available, `Port ${port} occupied; no existing process was stopped.`);
const auditRoot = await prepareOperatorAudit();
assert.notEqual(path.resolve(auditRoot), path.resolve(process.cwd()), "An isolated source copy is required.");
const fixture = path.join(output, "model.json"), runtime = path.join(output, "runtime");
await fs.writeFile(fixture, JSON.stringify({ association: "O arquivo guarda a memória dessa passagem." }));
let server, browser, page, sessionId, log = "";
const checks = [], errors = [], unexpectedWrites = [];
function startServer() {
  server = spawn(process.execPath, ["--import", fileURLToPath(new URL("./tarot-model-mock.js", import.meta.url)),
    "node_modules/next/dist/bin/next", "start", "--port", String(port), "--hostname", "127.0.0.1"], {
    cwd: auditRoot,
    env: { ...process.env, OPENAI_API_KEY: "audit-only", NEXT_TELEMETRY_DISABLED: "1", CAIXA_PRETA_TAROT_MOCK: fixture, CAIXA_PRETA_SHOW_RUNTIME_DIR: runtime },
    stdio: ["ignore", "pipe", "pipe"]
  });
  server.stdout.on("data", chunk => { log += chunk; });
  server.stderr.on("data", chunk => { log += chunk; });
}
async function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const stopped = new Promise(resolve => server.once("exit", resolve));
  server.kill("SIGTERM");
  await stopped;
}
async function poll(predicate, label, timeout = 30000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (server.exitCode !== null || server.signalCode !== null) throw new Error(log.slice(-4000));
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Timeout: ${label}`);
}
async function ready() {
  await poll(async () => { try { return (await fetch(base + "/api/health?skipOptional=1", { signal: AbortSignal.timeout(1000) })).ok; } catch { return false; } }, "isolated server");
  sessionId = (await get("/api/tarot")).sessionId;
}
async function get(route) {
  const response = await fetch(base + route);
  assert(response.ok, `${route}: HTTP ${response.status}`);
  return response.json();
}
async function post(route, body) {
  const response = await fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId, ...body }) });
  const data = await response.json();
  assert(response.ok, `${route}: ${JSON.stringify(data)}`);
  return data;
}
const command = (action, payload = {}) => post("/api/tarot", { action, ...payload });
function observe(target) {
  target.on("pageerror", error => errors.push(error.message));
  target.on("request", request => { if (request.method() !== "GET" && /\/api\/(?:projection|tarot|chat|operator-public|live-training)(?:\/|$)/.test(new URL(request.url()).pathname)) unexpectedWrites.push(request.url()); });
  target.on("console", message => { if (message.type() === "error" && /WebGLProgram|Shader Error|VALIDATE_STATUS/.test(message.text())) errors.push(message.text()); });
}
async function openTarot(target) {
  await target.goto(base + "/referencias?mode=tarot", { waitUntil: "domcontentloaded" });
  await target.getByRole("button", { name: "Tarô", exact: true }).waitFor();
  await target.locator("[data-tarot-reading-archive]").waitFor();
}
async function noOverflow(target) {
  assert(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Tarot memory does not overflow the viewport.");
}

startServer();
try {
  await ready();
  const empty = await get("/api/tarot/readings");
  assert.deepEqual(empty.readings, []);
  await command("start");
  await command("config", { config: { floorEnabled: false, maxWords: 60, repeatOnReturn: false } });
  await command("select", { cardId: 2, source: "manual" });
  const question = "O que a Sacerdotisa guarda no arquivo de astronomia?";
  assert((await command("ask", { question, requestId: crypto.randomUUID() })).ok);
  const first = (await get("/api/tarot/readings")).readings;
  assert.equal(first.length, 1);
  assert.equal(first[0].question, question);
  assert.equal(first[0].cards[0].id, 2);
  assert(first[0].text.length > 20);
  const image = await fetch(base + first[0].cards[0].imageUrl);
  assert(image.ok && /^image\//.test(image.headers.get("content-type")), "Archive serves a real card image.");
  assert.match(first[0].cards[0].imageUrl, /^\/api\/tarot\/readings\/image\//, "Card face is an immutable archive asset.");
  assert.equal((await get("/api/tarot/readings")).readings.length, 1, "History backfill never duplicates a saved interpretation.");
  checks.push("Successful real Tarot API completion saves full question/text and immutable local card image exactly once.");

  await command("select", { cardIds: [0, 13], source: "manual" });
  assert((await command("ask", { question: "Como o arquivo atravessa uma mudança?", requestId: crypto.randomUUID() })).ok);
  const spread = (await get("/api/tarot/readings")).readings;
  assert.equal(spread.length, 2);
  assert.deepEqual(spread[0].cards.map(card => card.id), [0, 13]);
  const request = JSON.parse(await fs.readFile(`${fixture}.request.json`, "utf8"));
  assert(JSON.stringify(request).includes(question), "A later model request receives the relevant saved interpretation context.");
  const firstId = first[0].id, spreadId = spread[0].id;
  await post("/api/chat", { message: "/reset" });
  sessionId = (await get("/api/tarot")).sessionId;
  assert.equal((await get("/api/tarot")).history.length, 0);
  assert.deepEqual((await get("/api/tarot/readings")).readings.map(reading => reading.id), [spreadId, firstId]);
  await stopServer();
  startServer();
  await ready();
  const restarted = await get("/api/tarot/readings");
  assert.deepEqual(restarted.readings.map(reading => reading.id), [spreadId, firstId]);
  assert.deepEqual(restarted.readings[0].cards.map(card => card.id), [0, 13]);
  checks.push("Two-card interpretations are archived; relevant past context reaches the model; archive survives full session reset and process restart.");

  browser = await chromium.launch({ headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  observe(page);
  await openTarot(page);
  const archive = page.locator("[data-tarot-reading-archive]");
  await page.locator(`[data-tarot-reading-id="${spreadId}"]`).waitFor();
  const detail = page.locator("[data-tarot-reading-detail]");
  await detail.getByText(spread[0].question, { exact: true }).waitFor();
  assert((await detail.innerText()).includes(spread[0].text));
  await page.locator('[data-tarot-reading-scene="ready"]').waitFor({ timeout: 30000 });
  assert.equal(await page.locator("[data-tarot-reading-scene]").getAttribute("data-tarot-scene-cards"), "0,13");
  const canvas = archive.locator('canvas[aria-label^="Cartas da leitura em 3D:"]');
  const beforeRotation = Number(await canvas.getAttribute("data-tarot-rotation-y"));
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + bounds.width * .4, bounds.y + bounds.height * .5);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * .6, bounds.y + bounds.height * .56, { steps: 8 });
  await page.mouse.up();
  assert(Number(await canvas.getAttribute("data-tarot-rotation-y")) > beforeRotation + .2, "Dragging rotates the actual 3D card group.");
  await archive.getByRole("button", { name: "Recentrar", exact: true }).click();
  assert(Math.abs(Number(await canvas.getAttribute("data-tarot-rotation-y")) - .1) < .001);
  await page.screenshot({ path: path.join(output, "desktop-spread.png"), fullPage: true });
  await noOverflow(page);

  const search = archive.getByLabel("Buscar interpretações do Tarô", { exact: true });
  await search.fill("astronomia");
  await page.locator(`[data-tarot-reading-id="${firstId}"]`).waitFor();
  assert.equal(await page.locator(`[data-tarot-reading-id="${spreadId}"]`).count(), 0);
  await page.locator(`[data-tarot-reading-id="${firstId}"]`).click();
  await detail.getByText(question, { exact: true }).waitFor();
  assert((await detail.innerText()).includes(first[0].text));
  await page.screenshot({ path: path.join(output, "selected-sacerdotisa.png"), fullPage: true });
  await search.fill("nenhum registro com este termo");
  assert.equal(await page.locator("[data-tarot-reading-id]").count(), 0);
  await search.fill("");
  await page.locator(`[data-tarot-reading-id="${spreadId}"]`).waitFor();
  checks.push("References Tarô mode renders the stored spread in 3D, full interpretation/question and searchable history without requesting generation.");

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Tarô", exact: true }).waitFor();
  await page.locator(`[data-tarot-reading-id="${spreadId}"]`).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await page.screenshot({ path: path.join(output, "mobile-tarot-memory.png"), fullPage: true });
  checks.push("Stored history remains available after reload and fits a mobile viewport.");

  const fallbackContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await fallbackContext.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return /^(webgl2?|experimental-webgl)$/.test(type) ? null : original.call(this, type, ...args);
    };
  });
  const fallback = await fallbackContext.newPage();
  fallback.on("pageerror", error => errors.push(error.message));
  await openTarot(fallback);
  await fallback.locator('[data-tarot-reading-scene="unavailable"]').waitFor();
  const fallbackImages = fallback.locator("[data-tarot-reading-archive] img");
  assert(await fallbackImages.count() >= 2, "Both spread images remain available without WebGL.");
  for (const img of await fallbackImages.all()) assert(await img.evaluate(node => node.complete && node.naturalWidth > 0));
  assert((await fallback.locator("[data-tarot-reading-detail]").innerText()).includes(spread[0].text));
  await fallback.screenshot({ path: path.join(output, "no-webgl-memory.png"), fullPage: true });
  checks.push("WebGL-unavailable fallback preserves actual card images and complete reading text.");
  await fallbackContext.close();

  await page.route("**/api/tarot/readings", route => route.fulfill({ json: { readings: [], saveError: null } }));
  await page.reload({ waitUntil: "domcontentloaded" });
  await archive.getByRole("heading", { name: "A primeira leitura fica aqui.", exact: true }).waitFor();
  assert.equal(await archive.locator("[data-tarot-reading-id]").count(), 0);
  await page.unroute("**/api/tarot/readings");
  await page.route("**/api/tarot/readings", route => route.fulfill({ status: 503, json: { error: "TAROT_MEMORY_LOAD_FAILED" } }));
  await archive.getByRole("button", { name: "↻ Atualizar leituras", exact: true }).click();
  await archive.getByRole("alert").waitFor();
  await page.unroute("**/api/tarot/readings");
  await archive.getByRole("button", { name: "↻ Atualizar leituras", exact: true }).click();
  await page.locator(`[data-tarot-reading-id="${spreadId}"]`).waitFor();
  assert.equal(await archive.getByRole("alert").count(), 0);
  checks.push("Empty archive and read failures have explicit states; refresh recovers stored readings after a transport failure.");

  assert.deepEqual(errors, []);
  assert.deepEqual(unexpectedWrites, [], "Viewing the archive never sends Tarot, chat, model or projection commands.");
  const report = { ok: true, checks, output, auditRoot, liveModel: false, physicalCameraValidated: false };
  await fs.writeFile(path.join(output, "result.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  await page?.screenshot({ path: path.join(output, "failure.png"), fullPage: true }).catch(() => {});
  console.error(`Browser evidence: ${output}`);
  throw error;
} finally {
  await browser?.close();
  await stopServer();
  await fs.writeFile(path.join(output, "server.log"), log);
}
