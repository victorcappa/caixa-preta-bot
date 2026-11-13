import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createInitialAudienceWarmupState } from "../lib/audienceWarmup.js";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { createOperatorPublicState } from "../lib/operatorPublic.js";
import { normalizeControllerSettings } from "../lib/controllerSettingsSchema.js";
import { normalizeRobotSoundSettings } from "../lib/robot-sound/state.js";
import { createTarotState } from "../lib/tarot/state.js";

// Every API request is intercepted before three real pages are opened. This
// exercises browser autoplay/relay/Web Audio without changing a running show.
const base = process.env.CAIXA_PRETA_URL || "http://localhost:3000";
const state = {
  revision: 1, globalVolume: .67, model: "gpt-5.6-terra", conversation: [],
  robotSound: normalizeRobotSoundSettings({ masterVolume: .32, typingFrequency: 1 }),
  tarot: createTarotState(), operatorPublic: createOperatorPublicState(),
  sceneZero: createInitialSceneZeroState(), audienceWarmup: createInitialAudienceWarmupState(),
  projection: { windows: {} }, performance: { activities: [], events: [] },
  liveTraining: { status: "idle", messages: [] }
};
const writes = [], errors = [], checks = [];
const browser = await chromium.launch({
  headless: true, args: ["--autoplay-policy=document-user-activation-required"]
});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  context.setDefaultTimeout(15000);
  await context.addInitScript(() => {
    window.__audioTestPorts = [];
    window.SharedWorker = class {
      constructor() {
        this.port = { postMessage() {}, start() {}, close() {} };
        window.__audioTestPorts.push(this.port);
      }
    };
    window.EventSource = class { close() {} };
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Synthetic audio audit", "NotAllowedError"); };
  });
  await context.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() !== "GET") {
      writes.push({ path: url.pathname, body: request.postDataJSON() });
      return route.fulfill({ json: { ...state, sessionId: "audio-fixture", camera: state.tarot.camera } });
    }
    if (url.pathname === "/api/tarot") return route.fulfill({ json: { tarot: state.tarot, sessionId: "audio-fixture", history: [] } });
    if (url.pathname === "/api/tarot/catalog") return route.fulfill({ json: { cards: [], back: null } });
    if (url.pathname === "/api/tarot/faces") return route.fulfill({ json: { faces: [], fusions: [], templates: [], sources: [] } });
    if (url.pathname === "/api/tarot/references") return route.fulfill({ json: { chunks: 0, sourceCount: 0, documents: [] } });
    if (url.pathname === "/api/operator-public") return route.fulfill({ json: { ...state.operatorPublic, profile: {}, revision: state.revision, sessionId: "audio-fixture" } });
    if (url.pathname === "/api/controller-settings") return route.fulfill({ json: { settings: normalizeControllerSettings(url.searchParams.get("scope")) } });
    return route.fulfill({ json: state });
  });
  async function open(path) {
    const page = await context.newPage();
    page.on("pageerror", error => errors.push({ url: page.url(), message: error.message, stack: error.stack }));
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__caixaPretaRobotSoundEngine?.relayChannel);
    return page;
  }
  async function publish(page) {
    state.revision++;
    await page.waitForFunction(() => window.__audioTestPorts.some(port => typeof port.onmessage === "function"));
    await page.evaluate(next => {
      for (const port of window.__audioTestPorts) port.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: next } } });
    }, state);
  }
  const bot = await open("/");
  const tarot = await open("/treinamento");
  const control = await open("/treinamento/controle");
  const panel = control.getByRole("complementary", { name: "Saída de áudio do controller", exact: true });
  await panel.waitFor();
  for (const page of [bot, tarot]) {
    assert.equal(await page.getByRole("complementary", { name: "Saída de áudio do controller", exact: true }).count(), 0, "audio diagnostics remain private");
    assert.equal(await page.evaluate(async () => {
      const sound = window.__caixaPretaRobotSoundEngine;
      sound.ensureContext();
      // Headless Chromium may allow Web Audio despite the strict flag. Suspend
      // its real context explicitly to reproduce a blocked audience screen.
      await sound.context.suspend();
      return sound.context.state;
    }), "suspended", "an unclicked public screen models blocked audio with a real suspended context");
  }
  assert.equal(await control.evaluate(() => window.__caixaPretaRobotSoundEngine.relaySinkUsers), 1);

  // An ordinary controller gesture must unlock the shared receiver, even when
  // neither audience-facing window has ever received a click.
  await control.getByRole("button", { name: "Mover controle de volume", exact: true }).click();
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.context?.state === "running");
  await panel.getByRole("button", { name: "TESTAR ÁUDIO", exact: true }).waitFor();
  for (const page of [bot, tarot]) {
    await page.waitForFunction(() => window.__caixaPretaRobotSoundEngine.relaySinks.size === 1);
  }
  await control.waitForFunction(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    return sound.globalVolume === .67 && Math.abs(sound.masterGain.gain.value - .32 * .67) < .00001;
  });
  assert.equal(await control.evaluate(() => window.__caixaPretaRobotSoundEngine.settings.masterVolume), .32, "the saved robot volume remains raw");
  checks.push("one ordinary Tarot controller gesture unlocks a receiver discovered by both unclicked public screens");

  await control.evaluate(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    const analyser = sound.context.createAnalyser();
    analyser.fftSize = 1024;
    sound.compressor.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    window.__audioTestPeak = 0;
    window.__audioTestProbe = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      for (const sample of samples) window.__audioTestPeak = Math.max(window.__audioTestPeak, Math.abs(sample));
    }, 8);
    window.__audioTestRelayed = [];
    const receive = sound.handleRelayMessage.bind(sound);
    sound.handleRelayMessage = message => {
      if (message.type === "play" && message.targetSinkId === sound.relaySinkId) window.__audioTestRelayed.push(message.effect);
      return receive(message);
    };
  });
  for (const [name, source] of [["bot", bot], ["Tarot", tarot]]) {
    await control.evaluate(() => { window.__audioTestPeak = 0; window.__audioTestRelayed = []; });
    await source.evaluate(() => window.__caixaPretaRobotSoundEngine.attention());
    await control.waitForFunction(() => window.__audioTestPeak > .00001);
    await control.waitForTimeout(900);
    assert.deepEqual(await control.evaluate(() => window.__audioTestRelayed), ["attention"], `${name}: one notification reaches one receiver`);
    assert.equal(await source.evaluate(() => window.__caixaPretaRobotSoundEngine.context.state), "suspended", `${name}: relay needs no source-window audio activation`);
  }
  checks.push("bot and Tarot each deliver one relayed notification with a measured nonzero Web Audio signal");

  state.globalVolume = .25;
  await publish(control);
  await control.waitForFunction(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    return sound.globalVolume === .25 && Math.abs(sound.masterGain.gain.value - .32 * .25) < .00001;
  });
  checks.push("quarter global volume scales the output gain once while retaining the raw robot setting");

  state.globalVolume = 0;
  await publish(control);
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.globalVolume === 0);
  await control.waitForTimeout(300);
  await control.evaluate(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    sound.setSettings({ ...sound.settings, typingFrequency: .5 });
  });
  await control.evaluate(() => { window.__audioTestPeak = 0; });
  await bot.evaluate(() => window.__caixaPretaRobotSoundEngine.attention());
  await control.waitForTimeout(900);
  assert((await control.evaluate(() => window.__audioTestPeak)) < .00001, "global mute silences relayed audio");
  checks.push("the private receiver respects global mute even after a robot settings update");

  state.globalVolume = .67;
  await publish(control);
  await control.evaluate(() => { window.__audioTestPreviousContext = window.__caixaPretaRobotSoundEngine.context; });
  const previousWrites = writes.length;
  await panel.getByRole("button", { name: "RECONECTAR ÁUDIO", exact: true }).click();
  await control.waitForFunction(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    return sound.context !== window.__audioTestPreviousContext && sound.context?.state === "running";
  });
  assert.equal(await control.evaluate(() => window.__audioTestPreviousContext.state), "closed");
  await panel.getByRole("button", { name: "TESTAR ÁUDIO", exact: true }).click();
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.activeSources.size > 0);
  assert.equal(writes.length, previousWrites, "local audio test and reconnect do not mutate show settings");
  checks.push("local reconnect replaces the output and the visible test button synthesizes sound without a show mutation");

  await control.evaluate(() => { window.__audioTestPreviousContext = window.__caixaPretaRobotSoundEngine.context; });
  state.robotSound.outputResetSequence++;
  await publish(control);
  await control.waitForFunction(() => {
    const sound = window.__caixaPretaRobotSoundEngine;
    return sound.context !== window.__audioTestPreviousContext && sound.context?.state === "running";
  });
  checks.push("a shared output reset also reconnects the Tarot controller receiver");

  await control.locator('nav[aria-label="Controllers cênicos"] a[href="/operator"]').click();
  await control.waitForURL("**/operator");
  await control.getByRole("complementary", { name: "Saída de áudio do controller", exact: true }).waitFor();
  await control.getByRole("button", { name: "TESTAR ÁUDIO", exact: true }).waitFor();
  await control.waitForFunction(() => window.__caixaPretaRobotSoundEngine.relaySinkUsers === 1);
  for (const page of [bot, tarot]) await page.waitForFunction(() => window.__caixaPretaRobotSoundEngine.relaySinks.size === 1);
  checks.push("navigation from Tarot to bot settings retains exactly one unlocked controller receiver");

  assert.deepEqual(errors, [], "no browser rendering errors");
  console.log(JSON.stringify({ ok: true, checks, liveShowWrites: false, physicalAudio: "not validated" }, null, 2));
} finally {
  await browser.close();
}
