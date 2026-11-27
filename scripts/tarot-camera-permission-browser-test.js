import assert from "node:assert/strict";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";

// Own the production build, runtime and ephemeral port. Browser media is a
// synthetic blank canvas; no physical camera, active show or paid model is used.
const auditRoot = await prepareOperatorAudit();
assert.notEqual(path.resolve(auditRoot), process.cwd());
const output = await fs.mkdtemp("/private/tmp/tarot-camera-permission-");
const fixture = path.join(output, "model.json");
await fs.writeFile(fixture, JSON.stringify({ compact: true }));
await fs.writeFile(`${fixture}.calls.jsonl`, "");
const reservation = net.createServer();
await new Promise(resolve => reservation.listen(0, "127.0.0.1", resolve));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
assert.notEqual(port, 3000);
const base = `http://127.0.0.1:${port}`;
let server, browser, projection, secondProjection, sessionId, serverLog = "";
let claimAttempts = 0, injectedFailures = 0, injectNextClaim = false;
const checks = [], errors = [];

async function poll(predicate, label, timeout = 35000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Timeout: ${label}`);
}
async function state() {
  const response = await fetch(`${base}/api/tarot`, { signal: AbortSignal.timeout(5000) });
  assert(response.ok, "isolated private Tarot state remains available");
  return response.json();
}
async function command(action, data = {}) {
  const response = await fetch(`${base}/api/tarot`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ sessionId, action, ...data }), signal: AbortSignal.timeout(10000)
  });
  const result = await response.json();
  assert(response.ok && result.ok !== false, `${action}: ${JSON.stringify(result)}`);
  return result;
}
async function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const child = server, exited = once(child, "exit");
  child.kill("SIGTERM");
  const force = setTimeout(() => child.kill("SIGKILL"), 10000);
  try { await exited; } finally { clearTimeout(force); }
}

try {
  server = spawn(process.execPath, [
    "--import", fileURLToPath(new URL("./tarot-model-mock.js", import.meta.url)),
    "node_modules/next/dist/bin/next", "start", "--port", String(port), "--hostname", "127.0.0.1"
  ], {
    cwd: auditRoot,
    env: { ...process.env, OPENAI_API_KEY: "audit-only", CAIXA_PRETA_TAROT_MOCK: fixture,
      CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(output, "runtime") },
    stdio: ["ignore", "pipe", "pipe"]
  });
  server.stdout.on("data", chunk => { serverLog += chunk; });
  server.stderr.on("data", chunk => { serverLog += chunk; });
  await poll(async () => {
    if (server.exitCode !== null) throw new Error(`Isolated server exited: ${serverLog.slice(-3000)}`);
    try { return (await fetch(`${base}/api/health?skipOptional=1`, { signal: AbortSignal.timeout(1000) })).ok; }
    catch { return false; }
  }, "isolated production server");
  sessionId = (await state()).sessionId;
  await command("config", { config: { floorEnabled: false, autoAnalyze: false } });
  await command("start");
  const before = await state();

  browser = await chromium.launch({ headless: true,
    args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  await context.addInitScript(() => {
    window.__cameraAudit = { denied: true, calls: 0, opened: 0, active: 0, maxActive: 0, stopped: 0 };
    window.__sameDocument = "permission-recovery";
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url, options) {
        super(url, options);
        if (String(url).includes("/tarot-tracker.worker.js")) window.__trackerAudit = this;
      }
    };
    navigator.mediaDevices.enumerateDevices = async () => [
      { kind: "videoinput", deviceId: "synthetic-camera", label: "Synthetic audit camera" }
    ];
    navigator.mediaDevices.getUserMedia = async () => {
      const audit = window.__cameraAudit;
      audit.calls++;
      if (audit.denied) throw new DOMException("Camera denied for the isolated audit", "NotAllowedError");
      const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 480;
      const ctx = canvas.getContext("2d");
      const draw = () => { ctx.fillStyle = "#45695a"; ctx.fillRect(0, 0, canvas.width, canvas.height); };
      draw();
      const timer = setInterval(draw, 100), stream = canvas.captureStream(10);
      audit.opened++; audit.active++; audit.maxActive = Math.max(audit.maxActive, audit.active);
      let stopped = false;
      for (const track of stream.getTracks()) {
        const stop = track.stop.bind(track);
        track.stop = () => {
          if (!stopped) { stopped = true; clearInterval(timer); audit.active--; audit.stopped++; }
          stop();
        };
      }
      return stream;
    };
  });
  projection = await context.newPage();
  projection.on("pageerror", error => errors.push(error.message));
  await projection.route("**/api/tarot", async route => {
    const request = route.request();
    const body = request.method() === "POST" ? request.postDataJSON() : null;
    if (body?.action === "claim-camera") {
      claimAttempts++;
      if (injectNextClaim) {
        injectNextClaim = false;
        injectedFailures++;
        await route.fulfill({ status: 503, contentType: "application/json",
          body: JSON.stringify({ error: "TAROT_TEMPORARILY_UNAVAILABLE" }) });
        return;
      }
    }
    await route.continue();
  });
  await projection.goto(`${base}/treinamento`);
  await projection.getByText("CÂMERA BLOQUEADA NESTE NAVEGADOR", { exact: true }).waitFor();
  await poll(async () => (await state()).tarot.error === "NotAllowedError", "private browser denial diagnosis");
  const owner = (await state()).tarot.camera.owner;
  assert(owner, "projection keeps its existing lease during browser permission recovery");
  await poll(async () => (await state()).tarot.metrics?.descriptors > 0, "real local catalogue preparation");
  assert.equal((await state()).tarot.error, "NotAllowedError", "catalog-ready must preserve the permission diagnosis");
  assert.equal((await state()).tarot.camera.status, "error", "catalog-ready cannot pretend the denied camera is waiting or live");
  assert.equal(await projection.getByText("CÂMERA EM OUTRA TELA", { exact: true }).count(), 0);
  await projection.screenshot({ path: path.join(output, "camera-denied.png") });
  checks.push("denied camera exposes its permission cause, preserved after the real catalogue worker becomes ready");

  injectNextClaim = true;
  await projection.getByRole("button", { name: "TENTAR CÂMERA NOVAMENTE", exact: true }).click();
  await projection.getByText("RECONECTANDO CÂMERA", { exact: true }).waitFor();
  assert.equal(await projection.getByText("CÂMERA EM OUTRA TELA", { exact: true }).count(), 0);
  assert.equal(await projection.getByRole("button", { name: "TENTAR CÂMERA NOVAMENTE", exact: true }).count(), 1);
  await projection.getByText("CÂMERA BLOQUEADA NESTE NAVEGADOR", { exact: true }).waitFor();
  assert.equal(injectedFailures, 1);
  checks.push("transient claim API failure reports reconnection, without inventing a second screen");

  secondProjection = await context.newPage();
  secondProjection.on("pageerror", error => errors.push(error.message));
  await secondProjection.goto(`${base}/treinamento`);
  await secondProjection.getByText("CÂMERA EM OUTRA TELA", { exact: true }).waitFor();
  assert.equal(await secondProjection.getByRole("button", { name: "TENTAR CÂMERA NOVAMENTE", exact: true }).count(), 0,
    "a second projection cannot use the recovery button to steal an active owner");
  assert.equal(await secondProjection.evaluate(() => window.__cameraAudit.calls), 0);
  assert.equal((await state()).tarot.camera.owner, owner);
  await secondProjection.close(); secondProjection = null;
  checks.push("a genuine second projection remains excluded and never requests a media stream");

  await projection.evaluate(() => { window.__cameraAudit.denied = false; });
  const attemptsBeforeRetry = claimAttempts;
  await projection.getByRole("button", { name: "TENTAR CÂMERA NOVAMENTE", exact: true }).click();
  await poll(async () => (await state()).tarot.camera.status === "live", "same projection resumes camera after permission restoration");
  await poll(async () => projection.locator("video").evaluate(video =>
    Boolean(video.srcObject?.getVideoTracks().some(track => track.readyState === "live")) && video.readyState >= 2), "synthetic video is playing");
  await poll(async () => claimAttempts >= attemptsBeforeRetry + 3, "lease heartbeats after explicit retry", 20000);
  const media = await projection.evaluate(() => window.__cameraAudit);
  assert.equal(media.opened, 1, "retry and subsequent heartbeats open exactly one stream");
  assert.equal(media.active, 1); assert.equal(media.maxActive, 1);
  assert.equal(await projection.getByRole("button", { name: "TENTAR CÂMERA NOVAMENTE", exact: true }).count(), 0);
  const after = await state();
  assert.equal(after.sessionId, before.sessionId);
  assert.equal(after.tarot.camera.owner, owner);
  assert.equal(after.tarot.active, true);
  assert.deepEqual(after.tarot.readCards, before.tarot.readCards);
  assert.deepEqual(after.history, before.history);
  assert.equal(await projection.evaluate(() => window.__sameDocument), "permission-recovery", "recovery does not reload the page");
  assert.equal((await fs.readFile(`${fixture}.calls.jsonl`, "utf8")).trim(), "", "no model transport calls");
  assert.deepEqual(errors, []);
  await projection.screenshot({ path: path.join(output, "camera-recovered.png") });
  checks.push("explicit retry resumes one synthetic stream in the same document, session and Tarot round with zero model calls");

  await command("camera", { enabled: false });
  await poll(async () => projection.locator("video").evaluate(video => video.srcObject === null), "disabled camera detaches video");
  assert.equal(await projection.evaluate(() => window.__cameraAudit.active), 0);
  await projection.evaluate(() => { window.__cameraAudit.denied = true; });
  await command("camera", { enabled: true });
  await projection.getByText("CÂMERA BLOQUEADA NESTE NAVEGADOR", { exact: true }).waitFor();
  await poll(async () => (await state()).tarot.error === "NotAllowedError", "second permission denial is reported");
  await projection.evaluate(() => {
    window.__trackerAudit.terminate();
    window.__trackerAudit.dispatchEvent(new ErrorEvent("error", { message: "Isolated tracker failure during permission denial", cancelable: true }));
  });
  assert.equal(await projection.getByText("CÂMERA BLOQUEADA NESTE NAVEGADOR", { exact: true }).count(), 1,
    "worker failure must not hide the current browser permission denial");
  assert.equal((await state()).tarot.error, "NotAllowedError");
  await projection.evaluate(() => { window.__cameraAudit.denied = false; });
  await projection.getByRole("button", { name: "TENTAR CÂMERA NOVAMENTE", exact: true }).click();
  await projection.getByText("VÍDEO AO VIVO · VISÃO INDISPONÍVEL", { exact: true }).waitFor();
  await poll(async () => (await state()).tarot.error === "TAROT_WORKER_FAILED", "retained tracker failure after camera recovery");
  assert(await projection.locator("video").evaluate(video =>
    Boolean(video.srcObject?.getVideoTracks().some(track => track.readyState === "live")) && video.readyState >= 2));
  const visionFailureMedia = await projection.evaluate(() => window.__cameraAudit);
  assert.equal(visionFailureMedia.opened, 2, "each recovery cycle opens one stream");
  assert.equal(visionFailureMedia.active, 1); assert.equal(visionFailureMedia.maxActive, 1);
  assert.equal((await state()).sessionId, sessionId);
  assert.equal((await fs.readFile(`${fixture}.calls.jsonl`, "utf8")).trim(), "");
  assert.deepEqual(errors, []);
  await projection.screenshot({ path: path.join(output, "camera-recovered-tracker-unavailable.png") });
  checks.push("tracker failure during denial stays recorded; permission recovery restores video and exposes unavailable vision");
  const report = { ok: true, checks, media, visionFailureMedia, claimAttempts, injectedFailures, auditRoot, output, port,
    liveModel: false, physicalCamera: false, safariValidated: false, projector: false };
  await fs.writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  await projection?.screenshot({ path: path.join(output, "failure.png") }).catch(() => {});
  throw error;
} finally {
  await browser?.close();
  await stopServer();
  await fs.writeFile(path.join(output, "server.log"), serverLog);
}
