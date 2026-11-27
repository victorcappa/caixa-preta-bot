import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium, webkit } from "playwright";
import { createInitialAudienceWarmupState } from "../lib/audienceWarmup.js";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { createOperatorPublicState } from "../lib/operatorPublic.js";
import { normalizeControllerSettings } from "../lib/controllerSettingsSchema.js";
import { normalizeRobotSoundSettings } from "../lib/robot-sound/state.js";
import { createTarotState } from "../lib/tarot/state.js";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";

// The UI runs from a disposable production build. Every browser API request is
// intercepted; snapshots and header preferences belong only to this fixture.
const engineName = process.env.CAIXA_PRETA_AUDIO_BROWSER || "chromium";
const engine = { chromium, webkit }[engineName];
assert(engine, `Unsupported audio audit browser: ${engineName}`);
await fs.access(engine.executablePath());
const auditRoot = await prepareOperatorAudit();
assert.notEqual(path.resolve(auditRoot), process.cwd());
const output = await fs.mkdtemp(path.join(os.tmpdir(), "caixa-live-audio-"));
const port = process.env.CAIXA_PRETA_AUDIT_PORT || "3337";
const base = `http://127.0.0.1:${port}`;
let occupied = false;
try { await fetch(base, { signal: AbortSignal.timeout(500) }); occupied = true; } catch {}
assert(!occupied, `Audit port ${port} occupied; no existing process will be stopped`);
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", port, "--hostname", "127.0.0.1"], {
  cwd: auditRoot,
  env: { ...process.env, OPENAI_API_KEY: "", CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(output, "runtime") },
  stdio: ["ignore", "pipe", "pipe"]
});
let log = "", browser, control;
server.stdout.on("data", chunk => { log += chunk; });
server.stderr.on("data", chunk => { log += chunk; });
const errors = [], writes = [], checks = [];
const state = {
  revision: 1, globalVolume: .67, model: "gpt-5.6-terra", conversation: [],
  reliability: { sessionId: "live-audio-fixture", bootId: "live-audio-boot" },
  robotSound: normalizeRobotSoundSettings({ masterVolume: .32, typingFrequency: 1, typingIntervalMs: 45, completeEnabled: false }),
  tarot: createTarotState(), operatorPublic: createOperatorPublicState(),
  sceneZero: createInitialSceneZeroState(), audienceWarmup: createInitialAudienceWarmupState(),
  projection: { windows: {} }, performance: { activities: [], events: [] },
  liveTraining: { status: "idle", messages: [] }
};
const preferences = new Map();
async function poll(predicate, label, timeout = 20000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (server.exitCode !== null) throw new Error(log.slice(-2500));
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  throw new Error(`Timeout: ${label}`);
}
async function publish() {
  state.revision++;
  for (const page of [control].filter(Boolean)) {
    await page.waitForFunction(() => window.__liveAudioPorts.some(port => typeof port.onmessage === "function"));
    await page.evaluate(next => {
      for (const port of window.__liveAudioPorts) port.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: next } } });
    }, state);
  }
}
async function resetProbe() {
  await control.waitForTimeout(400);
  for (const page of [control].filter(Boolean)) await page.evaluate(() => {
    window.__liveAudioCalls.typing = [];
    window.__liveAudioCalls.complete = 0;
    window.__liveAudioPeak = 0;
    window.__liveTypingPeak = 0;
  });
}
function appendMessage(id, content, status = "complete") {
  state.liveTraining.messages.push({ id, role: "assistant", kind: "reply", content, status });
  state.liveTraining.status = status === "streaming" ? "generating" : "idle";
}
async function finished(id, content) {
  for (const page of [control].filter(Boolean)) {
    const reply = page.locator(`[data-message-id="${id}"] p[data-typing]`);
    await poll(async () => await reply.textContent() === content && await reply.getAttribute("data-typing") === "false", `${id}: typing completed`);
  }
}
async function assertAudio(content, label) {
  await control.waitForFunction(() => window.__liveAudioPeak > .00001 && window.__liveTypingPeak > .00001);
  assert.equal(state.robotSound.completeEnabled, false, "completion FX cannot mask silent typing");
  assert.equal(await control.evaluate(() => window.__liveAudioCalls.typing.join("")), content, `${label}: each character has one controller audio event`);
  assert.equal(await control.evaluate(() => window.__liveAudioCalls.complete), 1, `${label}: one completion event`);
}
try {
  await poll(async () => { try { return (await fetch(base + "/api/health?skipOptional=1")).ok; } catch { return false; } }, "isolated server ready", 30000);
  browser = await engine.launch({ headless: true, ...(engineName === "chromium" ? { args: ["--autoplay-policy=document-user-activation-required", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] } : {}) });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  context.setDefaultTimeout(15000);
  await context.addInitScript(() => {
    window.__liveAudioPorts = [];
    window.__liveAudioCalls = { typing: [], complete: 0 };
    let engine;
    Object.defineProperty(window, "__caixaPretaRobotSoundEngine", {
      configurable: true,
      get: () => engine,
      set: value => {
        engine = value;
        const typing = value.typing, complete = value.complete;
        value.typing = function(character, options) {
          window.__liveAudioCalls.typing.push(character);
          return typing.call(this, character, options);
        };
        value.complete = function(options) {
          window.__liveAudioCalls.complete++;
          return complete.call(this, options);
        };
      }
    });
    window.SharedWorker = class {
      constructor() {
        this.port = { postMessage() {}, start() {}, close() {} };
        window.__liveAudioPorts.push(this.port);
      }
    };
    window.EventSource = class { close() {} };
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("No microphone in the audio fixture", "NotAllowedError"); };
  });
  await context.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname === "/api/controller-settings") {
      const body = request.method() === "GET" ? null : request.postDataJSON();
      const scope = body?.scope || url.searchParams.get("scope");
      if (body) { writes.push({ path: url.pathname, body }); preferences.set(scope, normalizeControllerSettings(scope, { ...preferences.get(scope), ...body.patch })); }
      return route.fulfill({ json: { settings: preferences.get(scope) || normalizeControllerSettings(scope) } });
    }
    if (request.method() !== "GET") {
      writes.push({ path: url.pathname, body: request.postDataJSON() });
      assert.equal(url.pathname, "/api/projection", "audio must not trigger any show-state mutation");
      return route.fulfill({ json: { projectionWindowId: "live-audio-projection", state: state.projection } });
    }
    if (url.pathname === "/api/live-training") return route.fulfill({ json: { liveTraining: state.liveTraining, robotSound: state.robotSound, sessionId: state.reliability.sessionId } });
    if (url.pathname === "/api/operator-public") return route.fulfill({ json: { ...state.operatorPublic, profile: {}, revision: state.revision, sessionId: state.reliability.sessionId } });
    return route.fulfill({ json: state });
  });
  async function open(route) {
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + route, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__caixaPretaRobotSoundEngine);
    await page.getByRole("log", { name: "Conversa do treino ao vivo" }).waitFor();
    return page;
  }
  control = await open("/treino-ao-vivo/controle");
  assert.equal(await control.getByRole("heading", { name: "treino-ao-vivo", exact: true }).count(), 0);
  assert.equal(await control.locator('[data-public-module="live-training-header"]').count(), 0, "training has no title/brand header");
  // A visible nav can still clip its links if an audio wrapper steals a grid row.
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 900, height: 700 }, { width: 390, height: 844 }]) {
    await control.setViewportSize(viewport);
    const navigation = control.getByRole("navigation", { name: "Controllers cênicos" });
    const layout = await navigation.evaluate(nav => {
      const bounds = nav.getBoundingClientRect(), content = nav.nextElementSibling.getBoundingClientRect();
      const links = Array.from(nav.querySelectorAll("a"), link => {
        const rect = link.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, height: rect.height };
      });
      return { top: bounds.top, bottom: bounds.bottom, contentTop: content.top, contentBottom: content.bottom, links };
    });
    assert.equal(layout.top, 0, "controller tabs stay at the top of the viewport");
    assert(layout.links.length > 0 && layout.links.every(link => link.height >= 30 && link.top >= layout.top && link.bottom < layout.bottom),
      `controller tabs must fit inside the navigation at ${viewport.width}x${viewport.height}: ${JSON.stringify(layout)}`);
    assert(Math.abs(layout.contentTop - layout.bottom) < 1, "controller content starts below the tabs");
    assert(Math.abs(layout.contentBottom - viewport.height) < 1, "controller content stays within the viewport");
    assert(await navigation.evaluate(nav => {
      nav.scrollLeft = nav.scrollWidth;
      const link = nav.lastElementChild.getBoundingClientRect(), bounds = nav.getBoundingClientRect();
      return link.left >= bounds.left && link.right <= bounds.right;
    }), "the final controller tab remains reachable by horizontal scrolling");
    await navigation.evaluate(nav => { nav.scrollLeft = 0; });
  }
  await control.setViewportSize({ width: 1440, height: 1000 });
  checks.push("controller tabs remain fully visible above content and horizontally scrollable at desktop and narrow widths");
  await control.getByRole("textbox", { name: "Mensagem", exact: true }).click();
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.context?.state === "running");
  await control.evaluate(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    window.__liveAudioContext = sound.context;
    const analyser = sound.context.createAnalyser();
    analyser.fftSize = 1024;
    sound.compressor.connect(analyser);
    const typingAnalyser = sound.context.createAnalyser();
    typingAnalyser.fftSize = 1024;
    sound.typingGain.connect(typingAnalyser);
    const samples = new Float32Array(analyser.fftSize);
    window.__liveAudioPeak = 0;
    window.__liveTypingPeak = 0;
    window.__liveAudioProbe = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      for (const sample of samples) window.__liveAudioPeak = Math.max(window.__liveAudioPeak, Math.abs(sample));
      typingAnalyser.getFloatTimeDomainData(samples);
      for (const sample of samples) window.__liveTypingPeak = Math.max(window.__liveTypingPeak, Math.abs(sample));
    }, 8);
  });
  await resetProbe();
  appendMessage("controller-only", "Abcdef");
  await publish();
  await finished("controller-only", "Abcdef");
  await assertAudio("Abcdef", "controller only");
  await control.screenshot({ path: path.join(output, "controller-no-header.png") });
  checks.push("controller without a public window emits one typing stream and nonzero Web Audio");

  await resetProbe();
  await control.evaluate(() => window.__caixaPretaRobotSoundEngine.context.suspend());
  appendMessage("interrupted-output", "Ghijkl");
  await publish();
  await finished("interrupted-output", "Ghijkl");
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.context.state === "running");
  await assertAudio("Ghijkl", "interrupted output");
  checks.push("suspended output resumes during typing without another click or a replacement context");

  await control.getByRole("button", { name: "Recolher cabeçalho", exact: true }).click();
  assert.equal(await control.getByRole("complementary", { name: "Saída de áudio do controller", exact: true }).count(), 0);
  assert(await control.evaluate(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    return sound.context === window.__liveAudioContext && sound.context.state === "running" && sound.relaySinkUsers === 1;
  }), "collapsing the header keeps the same unlocked receiver");
  await resetProbe();
  appendMessage("collapsed", "Mnopqr");
  await publish();
  await finished("collapsed", "Mnopqr");
  await assertAudio("Mnopqr", "collapsed header");
  checks.push("collapsing the header preserves the unlocked receiver and audible typing");
  await resetProbe();
  await control.getByRole("button", { name: "TESTAR DIGITAÇÃO", exact: true }).click();
  await control.waitForFunction(() => window.__liveTypingPeak > .00001 && window.__liveAudioPeak > .00001);
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.timers.size === 0);
  assert.equal(await control.evaluate(() => window.__liveAudioCalls.complete), 0, "typing test emits no completion effect");
  assert(await control.getByLabel("Som de digitação", { exact: true }).isVisible(), "typing controls remain visible with the header collapsed");
  checks.push("the collapsed controller can test the actual typing synth without a completion effect");

  state.globalVolume = 0;
  await publish();
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.globalVolume === 0);
  await resetProbe();
  appendMessage("muted", "Stuvwx");
  await publish();
  await finished("muted", "Stuvwx");
  await control.waitForTimeout(300);
  assert((await control.evaluate(() => window.__liveAudioPeak)) < .00001, "global mute silences typing and completion");
  assert(await control.getByText("VOLUME GERAL EM ZERO", { exact: true }).isVisible());
  checks.push("global mute keeps output at zero and explains silence beside the composer");

  state.globalVolume = .67;
  state.robotSound.typingFrequency = 0;
  await publish();
  await control.getByText("FREQUÊNCIA DA DIGITAÇÃO EM ZERO", { exact: true }).waitFor();
  state.robotSound.typingFrequency = 1;

  state.globalVolume = .67;
  await publish();
  await control.reload();
  await control.getByRole("button", { name: "Mostrar cabeçalho", exact: true }).waitFor();
  await finished("muted", "Stuvwx");
  await control.waitForTimeout(500);
  assert.deepEqual(await control.evaluate(() => window.__liveAudioCalls), { typing: [], complete: 0 }, "completed history never replays audio on reload");
  await control.getByRole("textbox", { name: "Mensagem", exact: true }).click();
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.context?.state === "running");
  checks.push("completed conversation history reloads without typing or completion sounds");

  await resetProbe();
  const interrupted = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  appendMessage("stopped", interrupted, "streaming");
  await publish();
  await control.waitForFunction(() => window.__liveAudioCalls.typing.length >= 3);
  await control.evaluate(() => window.dispatchEvent(new CustomEvent("caixa-preta:stopall")));
  state.liveTraining.messages.at(-1).status = "cancelled";
  state.liveTraining.status = "idle";
  await publish();
  const atStop = await control.evaluate(() => window.__liveAudioCalls.typing.length);
  assert(atStop < interrupted.length, "STOP ALL interrupts a response still typing");
  await control.waitForTimeout(500);
  assert.equal(await control.evaluate(() => window.__liveAudioCalls.typing.length), atStop, "STOP ALL prevents subsequent typing sounds");
  assert.equal(await control.evaluate(() => window.__liveAudioCalls.complete), 0, "cancelled response emits no completion sound");
  checks.push("STOP ALL cancels subsequent character and completion sounds");
  assert.deepEqual(errors, [], "no browser rendering errors");
  const report = { ok: true, browser: engineName, checks, liveShowWrites: false, liveModel: false, physicalAudio: false, interceptedWrites: writes.length, auditRoot, output };
  await fs.writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  await fs.writeFile(path.join(output, "server.log"), log);
  await control?.screenshot({ path: path.join(output, "failure.png"), fullPage: true }).catch(() => {});
  throw new Error(`${error.message}\nEvidence: ${output}`, { cause: error });
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
