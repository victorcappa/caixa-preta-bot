import assert from "node:assert/strict";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";

// Own the server, runtime and synthetic camera. Never restart/reset the show on
// port 3000 or use physical camera pixels, credentials or the paid model API.
const auditRoot = await prepareOperatorAudit();
assert.notEqual(path.resolve(auditRoot), process.cwd());
const output = await fs.mkdtemp("/private/tmp/tarot-server-restart-");
const fixture = path.join(output, "model.json");
const runtime = path.join(output, "runtime");
await fs.writeFile(fixture, JSON.stringify({ compact: true, delay: 100 }));
await fs.writeFile(`${fixture}.calls.jsonl`, "");
const reservation = net.createServer();
await new Promise(resolve => reservation.listen(0, "127.0.0.1", resolve));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
assert.notEqual(port, 3000);
const base = `http://127.0.0.1:${port}`;
let server, browser, page, sessionId, serverLog = "";
const errors = [], checks = [];

async function poll(check, label, timeout = 35000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await check()) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Timeout: ${label}`);
}
async function state() {
  const response = await fetch(`${base}/api/tarot`, { signal: AbortSignal.timeout(5000) });
  assert(response.ok, "private Tarot state is available");
  return response.json();
}
async function publicState() {
  return (await fetch(`${base}/api/state`, { signal: AbortSignal.timeout(5000) })).json();
}
async function post(route, data) {
  const response = await fetch(base + route, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ sessionId, ...data }), signal: AbortSignal.timeout(10000)
  });
  const result = await response.json();
  assert(response.ok, `${route} ${data.action || "settings"}: ${JSON.stringify(result)}`);
  return result;
}
async function startServer() {
  server = spawn(process.execPath, [
    "--import", fileURLToPath(new URL("./tarot-model-mock.js", import.meta.url)),
    "node_modules/next/dist/bin/next", "start", "--port", String(port), "--hostname", "127.0.0.1"
  ], {
    cwd: auditRoot,
    env: { ...process.env, OPENAI_API_KEY: "audit-only", CAIXA_PRETA_TAROT_MOCK: fixture, CAIXA_PRETA_SHOW_RUNTIME_DIR: runtime },
    stdio: ["ignore", "pipe", "pipe"]
  });
  server.stdout.on("data", chunk => { serverLog += chunk; });
  server.stderr.on("data", chunk => { serverLog += chunk; });
  await poll(async () => {
    if (server.exitCode !== null) throw new Error(`Isolated server exited: ${serverLog.slice(-3000)}`);
    try { return (await fetch(`${base}/api/health?skipOptional=1`, { signal: AbortSignal.timeout(1000) })).ok; }
    catch { return false; }
  }, "isolated server ready");
}
async function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const child = server;
  const exited = once(child, "exit");
  child.kill("SIGTERM");
  const force = setTimeout(() => child.kill("SIGKILL"), 10000);
  try { await exited; } finally { clearTimeout(force); }
}
function assertFreshRound(tarot) {
  assert.equal(tarot.active, false);
  assert.equal(tarot.suspended, false);
  assert.equal(tarot.currentCard, null);
  assert.deepEqual(tarot.currentCards, []);
  assert.deepEqual(tarot.readCards, []);
  assert.equal(tarot.response, null);
  assert.equal(tarot.interpretation, null);
  assert.equal(tarot.requestId, null);
  assert.equal(tarot.generation, "idle");
  assert.equal(tarot.autonomy.status, "off");
  assert.equal(tarot.autonomy.count, 0);
  assert.equal(tarot.floor.phase, "idle");
  assert.equal(tarot.camera.enabled, false);
  assert.equal(tarot.camera.captureSequence, 0);
  assert.equal(tarot.hallucination.run.status, "stopped");
  assert.deepEqual(tarot.hallucination.seenCards, []);
  assert.equal(tarot.config.maxWords, 54);
  assert.equal(tarot.config.floorEnabled, false);
  assert.equal(tarot.visual.textSize, 51);
}
try {
  await startServer();
  sessionId = (await state()).sessionId;
  await post("/api/operator-public", { action: "patch", personality: { verbosity: 0 } });
  await post("/api/robot-sound", { settings: { typingIntervalMs: 5, typingPauseMs: 0, messageGapMs: 0 } });
  await post("/api/tarot", { action: "config", config: { floorEnabled: false, maxWords: 54, revealSpeed: 4, sentencePauseMs: 0, paragraphPauseMs: 0 } });
  await post("/api/tarot", { action: "visual", visual: { textSize: 51 } });
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, permissions: ["camera"] });
  await context.addInitScript(() => {
    let image, frame = 0;
    window.__tarotUseCard = async id => {
      image = new Image(); image.src = `/api/tarot/reference/${id}`; await image.decode();
    };
    navigator.mediaDevices.getUserMedia = async () => {
      await window.__tarotUseCard(2);
      const canvas = document.createElement("canvas"); canvas.width = 800; canvas.height = 600;
      const ctx = canvas.getContext("2d");
      const draw = () => {
        ctx.fillStyle = "#45695a"; ctx.fillRect(0, 0, 800, 600);
        ctx.drawImage(image, 210 + Math.sin(frame++ / 18) * 12, 65, 345, 460);
      };
      draw(); const timer = setInterval(draw, 65), stream = canvas.captureStream(15);
      for (const track of stream.getTracks()) {
        const stop = track.stop.bind(track); track.stop = () => { clearInterval(timer); stop(); };
      }
      return stream;
    };
  });
  page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${base}/treinamento`);
  await page.evaluate(() => { window.__restartSentinel = "same-document"; });
  await post("/api/tarot", { action: "start" });
  await poll(async () => (await state()).tarot.response?.status === "complete", "first physical reading completes");
  const first = await state(), before = await publicState();
  assert.equal(first.tarot.currentCard.id, 2);
  await page.locator("main[data-response-id]").filter({ has: page.getByRole("button", { name: "INTERPRETAR", exact: true }) }).waitFor();
  assert.equal(await page.locator("main[data-response-id]").getAttribute("data-response-id"), first.tarot.response.id);
  await post("/api/show-session", { action: "capture-current" });
  await page.screenshot({ path: path.join(output, "before-restart.png") });
  checks.push("real local tracker completes a synthetic-camera reading before restart");

  await stopServer();
  await startServer();
  const after = await publicState();
  assert.notEqual(after.reliability.bootId, before.reliability.bootId);
  assert(after.revision < before.revision, "restart lowers the revision while the page stays open");
  sessionId = (await state()).sessionId;
  assertFreshRound((await state()).tarot);
  await page.waitForFunction(() => document.querySelector("main[data-response-id]")?.getAttribute("data-response-id") === "" && document.querySelector("main header button")?.disabled, null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.__restartSentinel), "same-document", "projection updated without reloading");
  await page.screenshot({ path: path.join(output, "after-restart.png") });
  checks.push("open projection accepts a new boot with lower revision and clears its old reading without reload; operator settings survive");

  const recovery = await post("/api/show-session", { action: "resume" });
  sessionId = recovery.state.reliability.sessionId;
  assert.equal(sessionId, first.sessionId, "explicit recovery restores the show session");
  assertFreshRound((await state()).tarot);
  assert.equal(recovery.state.conversation.length, before.conversation.length, "show history remains recoverable");
  await post("/api/tarot", { action: "start" });
  await poll(async () => (await state()).tarot.response?.status === "complete", "recognition and presentation resume after recovered show reset");
  const final = await state();
  assert.equal(final.tarot.currentCard.id, 2);
  assert.equal(final.tarot.autonomy.status, "off");
  assert.equal(final.tarot.camera.status, "live");
  assert(final.tarot.camera.owner, "open projection reclaims camera for the recovered session");
  assert.equal(final.tarot.readCards.length, 1, "new round counts its first card again");
  assert.equal(await page.evaluate(() => window.__restartSentinel), "same-document");
  await page.screenshot({ path: path.join(output, "reading-after-restart.png") });
  checks.push("explicit show recovery keeps Tarot round clean; same open projection reclaims camera and completes a new round");
  assert.deepEqual(errors, []);
  const report = { ok: true, checks, auditRoot, output, port, syntheticCamera: true, liveModel: false, physicalCameraValidated: false };
  await fs.writeFile(path.join(output, "result.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  await page?.screenshot({ path: path.join(output, "failure.png") }).catch(() => {});
  throw error;
} finally {
  await browser?.close();
  await stopServer();
  await fs.writeFile(path.join(output, "server.log"), serverLog);
}
