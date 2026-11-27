import assert from "node:assert/strict";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium, webkit } from "playwright";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";
import { PLAY_UNLOCK_CONFIG } from "../data/scene-zero-unlock.js";

// A separate production source copy, runtime and port; synthetic microphone only.
// Set CAIXA_PRETA_MIC_BROWSER=webkit to run against installed Playwright WebKit.
const engineName = process.env.CAIXA_PRETA_MIC_BROWSER || "chromium";
const engine = { chromium, webkit }[engineName];
assert(engine, `Unsupported microphone audit browser: ${engineName}`);
await fs.access(engine.executablePath()).catch(() => {
  throw new Error(`Playwright ${engineName} is not installed; install that browser before this audit.`);
});
const auditRoot = await prepareOperatorAudit();
assert.notEqual(path.resolve(auditRoot), process.cwd(), "audit must not build or serve the active checkout");
const output = await fs.mkdtemp(path.join(os.tmpdir(), "caixa-microphone-recovery-"));
const reservation = net.createServer();
await new Promise((resolve, reject) => {
  reservation.once("error", reject);
  reservation.listen(0, "127.0.0.1", resolve);
});
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
assert.notEqual(port, 3000, "never use the live show port");
const base = `http://127.0.0.1:${port}`;
let server, browser, controller, projection, log = "", state;
const checks = [], errors = [], writes = [], requestFailures = [], errorDetails = [];

async function poll(predicate, label, timeoutMs = 15000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (server?.exitCode !== null) throw new Error(`Audit server exited: ${log.slice(-2500)}`);
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  throw new Error(`Timeout: ${label}`);
}

function listening() {
  const soundCheck = state.sceneZero.unlock.soundCheck;
  Object.assign(state.sceneZero.unlock, { status: "SOUND_CHECK", bootComplete: true, bootProgress: 100, progress: 0 });
  Object.assign(soundCheck, { phase: "listening", sequence: Number(soundCheck.sequence || 0) + 1,
    startedAt: new Date().toISOString(), listeningAt: new Date().toISOString(), liveLevel: 0,
    holdProgress: 0, microphoneStatus: "idle", completionSource: null });
  state.revision++;
}

async function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const child = server, ended = once(child, "exit");
  child.kill("SIGTERM");
  const timeout = setTimeout(() => child.kill("SIGKILL"), 10000);
  try { await ended; } finally { clearTimeout(timeout); }
}

try {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: auditRoot,
    env: { ...process.env, OPENAI_API_KEY: "", CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(output, "runtime") },
    stdio: ["ignore", "pipe", "pipe"]
  });
  server.stdout.on("data", chunk => { log += chunk; });
  server.stderr.on("data", chunk => { log += chunk; });
  await poll(async () => {
    try { return (await fetch(`${base}/api/health?skipOptional=1`, { signal: AbortSignal.timeout(1000) })).ok; }
    catch { return false; }
  }, "isolated production server", 35000);
  state = await (await fetch(`${base}/api/state`)).json();
  browser = await engine.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  context.setDefaultTimeout(12000);
  await context.addInitScript(() => {
    window.__sameMicrophoneDocument = {};
    const audit = window.__micRecoveryAudit = { calls: 0, inputs: [], hung: 0, aborted: 0, hangNextAction: null, display: {}, stateFetches: [] };
    try {
    // A viewport resize is distinct from changing the physical display layout.
    // Playwright otherwise changes screen dimensions with setViewportSize().
    for (const key of ["width", "height", "availWidth", "availHeight", "availLeft", "availTop"]) {
      audit.display[key] = window.screen[key];
      Object.defineProperty(window.screen, key, { configurable: true, get: () => audit.display[key] });
    }
    // Force the existing finite state reconciliation instead of a real shared SSE.
    window.SharedWorker = undefined;
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, options) => {
      if (String(input).includes("/api/audience-warmup") && options?.body) {
        const body = JSON.parse(options.body);
        if (body.action === audit.hangNextAction) {
          audit.hangNextAction = null;
          audit.hung++;
          return new Promise((resolve, reject) => {
            const abort = () => { audit.aborted++; reject(new DOMException("Injected stalled fetch aborted", "AbortError")); };
            if (options.signal?.aborted) abort();
            else options.signal?.addEventListener("abort", abort, { once: true });
          });
        }
      }
      if (String(input).startsWith("/api/state")) {
        const record = { input: String(input), aborted: Boolean(options?.signal?.aborted) };
        audit.stateFetches.push(record);
        options?.signal?.addEventListener("abort", () => { record.aborted = true; }, { once: true });
        return nativeFetch(input, options).then(response => { record.ok = response.ok; return response; }, error => {
          record.error = error.message;
          throw error;
        });
      }
      return nativeFetch(input, options);
    };
    const syntheticCapture = async constraints => {
      if (!constraints.audio || constraints.video) throw new Error("Audit permits synthetic microphone capture only");
      audit.calls++;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      const destination = audioContext.createMediaStreamDestination();
      gain.gain.value = 0;
      oscillator.connect(gain).connect(destination);
      oscillator.start();
      const input = { context: audioContext, gain, stream: destination.stream };
      audit.inputs.push(input);
      const track = destination.stream.getAudioTracks()[0], stop = track.stop.bind(track);
      let stopped = false;
      track.stop = () => {
        if (stopped) return;
        stopped = true;
        stop(); oscillator.stop(); void audioContext.close().catch(() => {});
      };
      void audioContext.resume();
      return destination.stream;
    };
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, writable: true, value: syntheticCapture });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: navigator.mediaDevices });
    audit.captureInstalled = navigator.mediaDevices.getUserMedia === syntheticCapture;
    } catch (error) { audit.initError = `${error.name}: ${error.message}`; }
  });
  await context.route("**/api/state**", route => route.fulfill({ json: state,
    headers: { "access-control-allow-origin": base } }));
  await context.route("**/api/audience-warmup", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { audienceWarmup: state.audienceWarmup } });
    const body = route.request().postDataJSON();
    writes.push(body);
    const soundCheck = state.sceneZero.unlock.soundCheck;
    if (body.action === "unlock-sound-check-level") {
      Object.assign(soundCheck, { liveLevel: body.level, holdProgress: body.holdProgress, microphoneStatus: body.microphoneStatus });
    } else if (body.action === "unlock-sound-check-complete") {
      Object.assign(soundCheck, { phase: "confirmed", completionSource: "microphone", detectedLevel: body.detectedLevel });
    }
    state.revision++;
    return route.fulfill({ json: { unlock: state.sceneZero.unlock, audienceWarmup: state.audienceWarmup } });
  });
  projection = await context.newPage();
  controller = await context.newPage();
  for (const page of [projection, controller]) {
    page.on("pageerror", error => { errors.push(error.message); errorDetails.push({ name: error.name, message: error.message, stack: error.stack, url: page.url() }); });
    page.on("requestfailed", request => requestFailures.push({ url: request.url(), error: request.failure()?.errorText }));
  }
  await projection.goto(`${base}/baralho-morbido`, { waitUntil: "domcontentloaded" });
  assert.equal(await projection.evaluate(() => window.__micRecoveryAudit.calls), 0, "public page never requests microphone");
  await controller.goto(`${base}/treino-ao-vivo/controle`, { waitUntil: "domcontentloaded" });
  await controller.getByRole("navigation", { name: "Controllers cênicos" }).waitFor();
  await controller.mouse.click(4, 4);
  const healthy = () => controller.evaluate(() => {
    const session = window.__caixaPretaControllerMicrophone;
    return session?.context?.state === "running" && session.stream?.getAudioTracks().some(track => track.readyState === "live");
  });
  await poll(healthy, "private live-training capture starts");
  await controller.evaluate(() => {
    const session = window.__caixaPretaControllerMicrophone;
    window.__micRecoveryAudit.stableTrack = session.stream.getAudioTracks()[0];
    window.__micRecoveryAudit.stableContext = session.context;
    window.__micRecoveryAudit.document = window.__sameMicrophoneDocument;
  });
  for (const name of ["TARÔ", "Principal", "Operator"]) {
    await controller.getByRole("navigation", { name: "Controllers cênicos" }).getByRole("link", { name, exact: true }).click();
    await poll(healthy, `microphone healthy after navigation to ${name}`);
    assert(await controller.evaluate(() => {
      const audit = window.__micRecoveryAudit, session = window.__caixaPretaControllerMicrophone;
      return audit.document === window.__sameMicrophoneDocument && audit.calls === 1
        && audit.stableTrack === session.stream.getAudioTracks()[0] && audit.stableContext === session.context;
    }), "private SPA navigation keeps the original document, track and context");
  }
  checks.push("live training → Tarot → Principal → Operator preserves one capture and audio context");

  await controller.setViewportSize({ width: 1200, height: 760 });
  await controller.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  await poll(healthy, "focus, restored page and display resize");
  assert.equal(await controller.evaluate(() => window.__micRecoveryAudit.calls), 1, "healthy capture survives display/lifecycle notifications");
  await controller.evaluate(() => {
    const audit = window.__micRecoveryAudit;
    audit.displayTrack = window.__caixaPretaControllerMicrophone.stream.getAudioTracks()[0];
    audit.display.width += 400;
    audit.display.availWidth += 400;
    window.dispatchEvent(new Event("focus"));
  });
  await poll(async () => await healthy() && await controller.evaluate(() => window.__micRecoveryAudit.displayTrack.readyState === "ended"
    && window.__caixaPretaControllerMicrophone.stream.getAudioTracks()[0] !== window.__micRecoveryAudit.displayTrack), "display arrangement change reacquires silent input");
  await controller.evaluate(() => {
    window.__micRecoveryAudit.deviceTrack = window.__caixaPretaControllerMicrophone.stream.getAudioTracks()[0];
  });
  await controller.evaluate(() => navigator.mediaDevices.dispatchEvent(new Event("devicechange")));
  await poll(async () => await healthy() && await controller.evaluate(() => window.__micRecoveryAudit.deviceTrack.readyState === "ended"
    && window.__caixaPretaControllerMicrophone.stream.getAudioTracks()[0] !== window.__micRecoveryAudit.deviceTrack), "default-device change reacquires input");
  checks.push("ordinary resize preserves healthy input; display-layout and device changes reacquire silent input and release the old track");

  await controller.evaluate(async () => { await window.__caixaPretaControllerMicrophone.context.suspend(); });
  await poll(healthy, "suspended context resumes without restart");
  await controller.evaluate(async () => {
    window.__micRecoveryAudit.closedContext = window.__caixaPretaControllerMicrophone.context;
    await window.__caixaPretaControllerMicrophone.context.close();
  });
  await poll(async () => await healthy() && await controller.evaluate(() => window.__caixaPretaControllerMicrophone.context !== window.__micRecoveryAudit.closedContext), "closed context replaced");
  await controller.evaluate(() => {
    window.__micRecoveryAudit.endedTrack = window.__caixaPretaControllerMicrophone.stream.getAudioTracks()[0];
    window.__micRecoveryAudit.endedTrack.stop();
    // stop() intentionally emits no ended event; watchdog must also detect this.
  });
  await poll(async () => await healthy() && await controller.evaluate(() => window.__caixaPretaControllerMicrophone.stream.getAudioTracks()[0] !== window.__micRecoveryAudit.endedTrack), "ended track replaced by watchdog");
  checks.push("suspended and closed contexts plus a stopped track recover without server restart");

  await controller.getByRole("navigation", { name: "Controllers cênicos" }).getByRole("link", { name: "Principal", exact: true }).click();
  await controller.getByRole("button", { name: "RECONECTAR MICROFONE", exact: true }).click();
  await poll(healthy, "explicit microphone reconnect");
  const reconnectAudio = controller.getByRole("button", { name: "RECONECTAR ÁUDIO", exact: true });
  if (!(await reconnectAudio.isVisible())) {
    await controller.getByRole("button", { name: "Expandir menu de teste de som", exact: true }).click();
  }
  await controller.evaluate(() => { window.__caixaPretaControllerMicrophone.stream.getAudioTracks()[0].stop(); });
  await reconnectAudio.click();
  await poll(healthy, "audio reconnect also restores input");
  checks.push("microphone reconnect remains available while active, and audio reconnect recovers input");

  await controller.getByRole("navigation", { name: "Controllers cênicos" }).getByRole("link", { name: "Operator", exact: true }).click();
  await controller.evaluate(async () => {
    const audit = window.__micRecoveryAudit;
    audit.hangNextAction = "unlock-sound-check-level";
    const input = audit.inputs.at(-1);
    await input.context.resume();
    input.gain.gain.value = 0.025;
  });
  listening();
  await poll(() => controller.evaluate(() => window.__micRecoveryAudit.hung === 1), "injected stalled level request");
  await poll(() => controller.evaluate(() => window.__micRecoveryAudit.aborted >= 1), "stalled level request times out");
  await poll(() => Number(state.sceneZero.unlock.soundCheck.liveLevel) > 0, "level publishing resumes after timeout");
  assert.equal(state.sceneZero.unlock.soundCheck.phase, "listening", "quiet input cannot complete sound check");
  assert(Number(state.sceneZero.unlock.soundCheck.liveLevel) < PLAY_UNLOCK_CONFIG.soundCheck.thresholdPercent);
  checks.push("a stalled level request is aborted and releases subsequent level publishing");

  await controller.evaluate(() => {
    const audit = window.__micRecoveryAudit;
    audit.hangNextAction = "unlock-sound-check-complete";
    audit.inputs.at(-1).gain.gain.value = 0.25;
  });
  await poll(() => controller.evaluate(() => window.__micRecoveryAudit.hung === 2), "injected stalled completion request");
  await poll(() => state.sceneZero.unlock.soundCheck.phase === "confirmed", "completion retries after timeout", 15000);
  assert.equal(await controller.evaluate(() => window.__micRecoveryAudit.aborted), 2);
  const completed = writes.findLast(body => body.action === "unlock-sound-check-complete");
  assert(completed.automatic && completed.detectedLevel >= PLAY_UNLOCK_CONFIG.soundCheck.thresholdPercent);
  assert.equal(completed.soundCheckSequence, state.sceneZero.unlock.soundCheck.sequence, "completion is scoped to its sound-check round");
  assert.equal(completed.soundCheckStartedAt, state.sceneZero.unlock.soundCheck.startedAt);
  assert.equal(await projection.evaluate(() => window.__micRecoveryAudit.calls), 0, "projection never captures input");
  assert.deepEqual(errors, [], "no page runtime errors");
  checks.push("Operator completes sound check with synthetic audio after a stalled completion; round tokens are included");
  await fs.writeFile(path.join(output, "result.json"), JSON.stringify({ ok: true, browser: engineName, checks, physicalMicrophone: false, liveShowWrites: false }, null, 2));
  console.log(JSON.stringify({ ok: true, browser: engineName, checks, output, physicalMicrophone: false, liveShowWrites: false }, null, 2));
} catch (error) {
  const capture = await controller?.evaluate(() => {
    const session = window.__caixaPretaControllerMicrophone, audit = window.__micRecoveryAudit;
    return { status: session?.status, context: session?.context?.state, meter: session?.meterMode,
      tracks: session?.stream?.getAudioTracks().map(track => ({ state: track.readyState, muted: track.muted, enabled: track.enabled })),
      calls: audit?.calls, hung: audit?.hung, aborted: audit?.aborted,
      captureFunction: navigator.mediaDevices?.getUserMedia.toString(), captureInstalled: audit?.captureInstalled,
      secure: window.isSecureContext, initError: audit?.initError, stateFetches: audit?.stateFetches };
  }).catch(() => null);
  const projectionFetches = await projection?.evaluate(() => window.__micRecoveryAudit.stateFetches).catch(() => null);
  await fs.writeFile(path.join(output, "failure.json"), JSON.stringify({ error: error.message, checks, capture, errors, errorDetails, requestFailures, projectionFetches }, null, 2));
  await controller?.screenshot({ path: path.join(output, "failure.png"), fullPage: true }).catch(() => {});
  console.error(`Microphone recovery audit failed; evidence: ${output}`);
  throw error;
} finally {
  await browser?.close();
  await stopServer();
  await fs.writeFile(path.join(output, "server.log"), log);
}
