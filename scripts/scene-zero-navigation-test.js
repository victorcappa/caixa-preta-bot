import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

// The real API/store run against temporary participants, preferences and recovery
// files. Model output is deterministic; no server, browser or network is used.
const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-scene-navigation-"));
const originalCwd = process.cwd();
const previousFetch = globalThis.fetch;
const previousRuntimeDirectory = process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR;
const previousApiKey = process.env.OPENAI_API_KEY;
process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = path.join(directory, "runtime");
process.env.OPENAI_API_KEY = "";
fs.mkdirSync(path.join(directory, "data"));
fs.writeFileSync(path.join(directory, "data", "publico.json"), JSON.stringify([
  { name: "equipe", nomes: ["Equipe fictícia"] },
  { name: "publico", nomes: ["Ana fictícia", "Carlos fictício"] }
]));
fs.copyFileSync(path.join(repository, "data", "coleta-de-dados.json"), path.join(directory, "data", "coleta-de-dados.json"));
process.chdir(directory);
globalThis.fetch = async () => { throw new Error("NETWORK_FORBIDDEN_IN_NAVIGATION_TEST"); };

const openaiUrl = pathToFileURL(path.join(repository, "lib", "openai.js")).href;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.includes("/node_modules/")) return nextResolve(specifier, context);
    let url;
    if (specifier.startsWith("@/")) url = pathToFileURL(path.resolve(repository, specifier.slice(2))).href;
    else if (specifier.startsWith(".")) url = new URL(specifier, context.parentURL).href;
    if (url?.startsWith("file:") && !path.extname(fileURLToPath(url)) && fs.existsSync(`${fileURLToPath(url)}.js`)) {
      return nextResolve(`${url}.js`, context);
    }
    return nextResolve(url || specifier, context);
  },
  load(url, context, nextLoad) {
    if (url !== openaiUrl) return nextLoad(url, context);
    return { format: "module", shortCircuit: true, source: `
      export async function generateCaixaPretaTurn(options = {}) {
        const gate = globalThis.__sceneZeroNavigationModelGate;
        if (gate) { gate.started(); await gate.promise; }
        const text = options.operatorOutputInstruction?.includes('"question"')
          ? JSON.stringify({ fala: "Façam uma palma.", question: { topic: "escuta", action: "CLAP_ONCE", expectedAnswerType: "gesture", intensity: 1, sensitivity: "low", locationContext: "", scope: "room", conditions: [], waitSeconds: null } })
          : "Fala local de teste.";
        return { text, events: [], salience: [] };
      }
      export const refreshSceneZeroLocalContext = async () => {};
      const unexpected = async () => { throw new Error("UNEXPECTED_MODEL_PATH_IN_NAVIGATION_TEST"); };
      export const generateTarotTurn = unexpected;
      export const generatePostDemoTurn = unexpected;
      export const analyzeInstagramScreenshot = unexpected;
      export const generateGoogleResearchComment = unexpected;
      export const interpretSceneZeroBrowserRequest = unexpected;
    ` };
  }
});

const { showState } = await import("../lib/showState.js");
const { flushSnapshotWrites } = await import("../lib/showSessionPersistence.js");
const { POST } = await import("../app/api/scene-zero/route.js");
const { PLAY_UNLOCK_CONFIG } = await import("../data/scene-zero-unlock.js");
const { SCENE_ZERO_STAGES } = await import("../lib/scene-zero/state.js");
const { getInstagramController, retireInstagramController } = await import("../lib/instagram/InstagramController.js");
const stages = Object.keys(SCENE_ZERO_STAGES).filter(stage => stage !== "idle");
const initial = structuredClone(showState.privateSnapshot());
let scenario = 0;
let assertions = 0;
const view = () => structuredClone(showState.privateSnapshot());

function prepare(customize = () => {}) {
  const state = structuredClone(initial);
  customize(state);
  assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion,
    sessionId: `navigation-${++scenario}`, state }).ok, true);
  assert.equal(showState.controlAudienceWarmup("set-manual-mode", { manualMode: true }).ok, true);
  showState.addMemory("Memória anterior que deve sobreviver à navegação.");
  showState.addMessage("user", "Conversa anterior preservada.", "navigation-test");
  return {
    sessionId: showState.snapshot().reliability.sessionId,
    memories: view().memories,
    messageId: showState.snapshot().conversation.at(-1).id,
    settings: view().robotSound
  };
}

async function post(action, payload = {}, status = 200) {
  const response = await POST(new Request("http://navigation-test.invalid/api/scene-zero", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload })
  }));
  const result = await response.json();
  assert.equal(response.status, status, `${action} ${payload.target || ""}: ${result.error || result.message}`);
  assertions += 1;
  return result;
}
const navigate = target => post("navigate", { target });

function assertPreserved(marker) {
  const state = view();
  assert.equal(state.reliability.sessionId, marker.sessionId, "navigation cannot create a new presentation");
  assert.deepEqual(state.memories, marker.memories, "navigation cannot erase memories");
  assert(state.conversation.some(message => message.id === marker.messageId), "conversation history survives jumps");
  assert.deepEqual(state.robotSound, marker.settings, "audio/typing preferences survive jumps");
}

function assertNoOldFlow(target) {
  const state = showState.snapshot();
  if (!['boot', 'sound-check', 'warmup'].includes(target)) {
    assert.equal(state.sceneZero.stage, target);
    assert(!["BOOTING", "BOOT_FAILED", "SOUND_CHECK", "HUMAN_VERIFICATION", "UNLOCKING"].includes(state.sceneZero.unlock.status),
      `${target}: previous BIOS/verification overlay must close`);
    assert.equal(state.audienceWarmup.phase, "idle");
    assert.equal(state.audienceWarmup.pendingAdvance, null);
    assert.equal(state.audienceWarmup.actionTimer, null);
    assert.notEqual(state.audienceWarmup.minigame.timer.status, "running");
  }
  if (target !== "suitcases") {
    assert.notEqual(state.sceneZero.suitcaseGame.gincana.timer.status, "running");
    assert.notEqual(state.sceneZero.suitcaseGame.hangman.timer.status, "running");
    assert.notEqual(state.sceneZero.suitcaseGame.gincana.soundtrack.status, "playing");
  }
  if (target !== "cake") assert.equal(Boolean(state.game?.active), false, "the previous structured game must stop");
}

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-11-15T12:00:00Z") });
try {
  prepare();
  assert.equal(showState.controlPlayUnlock("boot").ok, true);
  for (const target of [undefined, null, "", "unknown", "idle", "__proto__"]) {
    const before = view();
    await post("navigate", { target }, 400);
    assert.deepEqual(view(), before, "an unknown destination must leave the running source unchanged");
  }
  const bootStep = showState.snapshot().sceneZero.unlock.bootStep;
  mock.timers.tick(PLAY_UNLOCK_CONFIG.bootSteps[bootStep + 1].durationMs);
  assert.equal(showState.snapshot().sceneZero.unlock.bootStep, bootStep + 1,
    "rejecting navigation cannot cancel the current BIOS timer");

  for (const target of stages) {
    const marker = prepare();
    await navigate(target);
    assertNoOldFlow(target);
    assertPreserved(marker);
    const beforeRepeat = view();
    const repeated = await navigate(target);
    assert.equal(repeated.unchanged, true, "selecting the current destination must not restart its flow");
    assert.deepEqual(view(), beforeRepeat, "current-stage navigation cannot draw a second person, suitcase or line");
  }

  for (const target of ["participant", "suitcases"]) {
    const marker = prepare(state => {
      state.sceneZero.stage = target;
      state.sceneZero.unlock.status = "BOOTING";
      state.audienceWarmup.phase = "questions";
      state.audienceWarmup.active = true;
    });
    const result = await navigate(target);
    assert.equal(result.unchanged, false,
      "a legacy stage with concurrent BIOS/warmup is inconsistent and must be repaired even when reselected");
    assertNoOldFlow(target);
    mock.timers.tick(300000);
    assertNoOldFlow(target);
    assertPreserved(marker);
  }

  let marker = prepare();
  await navigate("sound-check");
  let state = showState.snapshot();
  assert.equal(state.sceneZero.stage, "idle");
  assert.equal(state.sceneZero.unlock.bootComplete, true);
  assert.equal(state.sceneZero.unlock.bootProgress, 100);
  assert.equal(state.sceneZero.unlock.status, "SOUND_CHECK");
  assert.equal(state.sceneZero.unlock.soundCheck.phase, "listening");
  const staleSoundTokens = {
    soundCheckSequence: state.sceneZero.unlock.soundCheck.sequence,
    soundCheckStartedAt: state.sceneZero.unlock.soundCheck.startedAt
  };
  await navigate("boot");
  assert.equal(showState.snapshot().sceneZero.stage, "idle");
  assert.equal(showState.snapshot().sceneZero.unlock.status, "STANDBY");
  assertPreserved(marker);
  const beforeStaleSound = view();
  assert.equal(showState.controlPlayUnlock("sound-check-complete", { ...staleSoundTokens, detectedLevel: 99 }, { source: "microphone" }).ok, false);
  assert.deepEqual(view(), beforeStaleSound, "an old microphone callback cannot reopen a departed sound check");

  marker = prepare();
  await navigate("warmup");
  state = showState.snapshot();
  assert.equal(state.sceneZero.stage, "idle");
  assert.equal(state.audienceWarmup.phase, "questions");
  assert(state.audienceWarmup.sequence?.promptId, "jumping to warmup must publish a usable question");
  assert.equal(state.sceneZero.unlock.status, "WARMING_AUDIENCE");
  const warmupMessageId = state.publicMessage?.id;
  await navigate("participant");
  assertNoOldFlow("participant");
  await post("message-typed", { messageId: warmupMessageId });
  mock.timers.tick(300000);
  assertNoOldFlow("participant");
  assert.equal(showState.snapshot().sceneZero.participantSelection.status, "awaiting_invite",
    "an old warmup acknowledgement/timer cannot start the new participant countdown");
  assertPreserved(marker);

  for (const target of ["participant", "suitcases", "sound-check", "warmup"]) {
    marker = prepare();
    assert.equal(showState.controlPlayUnlock("boot").ok, true);
    await navigate(target);
    mock.timers.tick(300000);
    assert.notEqual(showState.snapshot().sceneZero.unlock.status, "BOOTING");
    assert.notEqual(showState.snapshot().sceneZero.unlock.status, "BOOT_FAILED",
      "an abandoned BIOS timeout cannot cover the chosen destination later");
    assertPreserved(marker);
  }

  marker = prepare();
  await navigate("suitcases");
  const suitcaseMessageId = showState.snapshot().publicMessage?.id;
  await navigate("warmup");
  assert.equal(showState.snapshot().audienceWarmup.phase, "questions");
  assert.equal(showState.snapshot().sceneZero.suitcaseGame.currentSuitcase, null);
  await post("message-typed", { messageId: suitcaseMessageId });
  mock.timers.tick(300000);
  assert.equal(showState.snapshot().sceneZero.stage, "idle");
  assert.equal(showState.snapshot().sceneZero.suitcaseGame.currentSuitcase, null,
    "an old suitcase briefing fallback/acknowledgement cannot start another suitcase");
  assertPreserved(marker);

  for (const openedSuitcases of [[2], [2, 1, 3]]) {
    marker = prepare(state => {
      state.sceneZero.stage = "suitcases";
      Object.assign(state.sceneZero.suitcaseGame, {
        status: openedSuitcases.length === 3 ? "finished" : "active",
        currentSuitcase: openedSuitcases.at(-1), openedSuitcases, cuePhase: "complete"
      });
    });
    await navigate("warmup");
    await navigate("suitcases");
    assert.deepEqual(showState.snapshot().sceneZero.suitcaseGame.openedSuitcases, [],
      "returning to a partial or completed suitcase game must start another pass");
    assert.equal(showState.snapshot().sceneZero.suitcaseGame.choice.targetSuitcase, 2,
      "a fresh suitcase pass must offer the first suitcase again");
    assertPreserved(marker);
  }

  marker = prepare();
  await navigate("warmup");
  assert.equal(showState.controlAudienceWarmup("trigger-prompt", { promptId: "play-dead-30" }).ok, true);
  const timedWarmupMessageId = showState.snapshot().publicMessage.id;
  showState.completeSceneZeroMessageTyping(timedWarmupMessageId);
  assert.equal(showState.snapshot().audienceWarmup.actionTimer.status, "running");
  await navigate("tea");
  await post("message-typed", { messageId: timedWarmupMessageId });
  mock.timers.tick(300000);
  assertNoOldFlow("tea");
  assertPreserved(marker);

  marker = prepare(state => {
    state.sceneZero.unlock.status = "WARMING_AUDIENCE";
    state.audienceWarmup.phase = "minigame";
    state.audienceWarmup.minigame.status = "ready";
    state.audienceWarmup.minigame.selectedId = "tapao";
  });
  assert.equal(showState.controlAudienceWarmup("minigame-start").ok, true);
  assert.equal(showState.snapshot().audienceWarmup.minigame.timer.status, "running");
  await navigate("participant");
  mock.timers.tick(300000);
  assertNoOldFlow("participant");
  assertPreserved(marker);

  marker = prepare(state => {
    state.sceneZero.stage = "suitcases";
    Object.assign(state.sceneZero.suitcaseGame, {
      currentSuitcase: 2, openedSuitcases: [2], status: "active",
      gincana: { ...state.sceneZero.suitcaseGame.gincana,
        currentTask: { id: "bexigas-chave" }, durationSeconds: 15 }
    });
  });
  assert.equal(showState.controlSceneZero("gincana-timer-restart").applied, true);
  assert.equal(showState.snapshot().sceneZero.suitcaseGame.gincana.timer.status, "running");
  assert.equal(showState.snapshot().sceneZero.suitcaseGame.gincana.soundtrack.status, "playing");
  await navigate("sound-check");
  mock.timers.tick(300000);
  assertNoOldFlow("sound-check");
  assert.equal(showState.snapshot().sceneZero.unlock.soundCheck.phase, "listening");
  assertPreserved(marker);

  for (const target of ["collection", "participant", "tea"]) {
    marker = prepare();
    let releaseModel, started;
    const modelStarted = new Promise(resolve => { started = resolve; });
    globalThis.__sceneZeroNavigationModelGate = {
      started,
      promise: new Promise(resolve => { releaseModel = resolve; })
    };
    const delayedNavigation = post("navigate", { target }, 409);
    await modelStarted;
    delete globalThis.__sceneZeroNavigationModelGate;
    await navigate("boot");
    const afterJump = view();
    releaseModel();
    await delayedNavigation;
    assert.deepEqual(view(), afterJump, "a model reply from an abandoned stage cannot publish or restart its flow");
    assertPreserved(marker);
  }

  marker = prepare();
  let releaseOldModel, modelStarted;
  const oldModelStarted = new Promise(resolve => { modelStarted = resolve; });
  globalThis.__sceneZeroNavigationModelGate = {
    started: modelStarted, promise: new Promise(resolve => { releaseOldModel = resolve; })
  };
  const interruptedModel = post("navigate", { target: "participant" }, 409);
  await oldModelStarted;
  delete globalThis.__sceneZeroNavigationModelGate;
  await post("suitcase-manual-draw", { suitcase: 3 });
  const recoveredSuitcase = view();
  releaseOldModel();
  await interruptedModel;
  assert.deepEqual(view(), recoveredSuitcase, "manual suitcase recovery must invalidate the abandoned model reply too");
  assert.equal(view().sceneZero.suitcaseGame.currentSuitcase, 3);

  marker = prepare(state => {
    state.sceneZero.stage = "suitcases";
    state.sceneZero.unlock.status = "UNLOCKED";
    state.sceneZero.unlock.progress = 100;
    Object.assign(state.sceneZero.suitcaseGame, {
      currentSuitcase: 3, openedSuitcases: [2, 1, 3], status: "finished", cuePhase: "complete"
    });
  });
  const finalBios = (await post("morel-bios-start")).sceneZero.suitcaseGame.morelBios;
  assert.equal(Date.parse(finalBios.endsAt) - Date.parse(finalBios.startedAt), 150000,
    "the operator end time must include the full 2:30");
  let elapsed = 0;
  for (const [at, level] of [[0, "glitch-1"], [30000, "glitch-2"], [60000, "glitch-3"],
    [90000, "glitch-4"], [120000, "glitch-4"], [140000, "glitch-4"], [149999, "glitch-4"]]) {
    mock.timers.tick(at - elapsed);
    elapsed = at;
    assert.equal(showState.snapshot().sceneZero.glitchLevel, level, `glitch progression at ${at}ms`);
    assert.equal(Object.values(showState.snapshot().displayBlackout.targets).some(Boolean), false,
      `the final BIOS cannot black out early at ${at}ms`);
  }
  mock.timers.tick(1);
  assert.equal(showState.snapshot().sceneZero.glitchLevel, "normal");
  assert.equal(Object.values(showState.snapshot().displayBlackout.targets).every(Boolean), true,
    "all projections must black out exactly at 2:30");
  await post("morel-bios-stop");
  assert.equal(Object.values(showState.snapshot().displayBlackout.targets).some(Boolean), false);
  await post("morel-bios-start");
  await navigate("boot");
  mock.timers.tick(150000);
  assert.equal(Object.values(showState.snapshot().displayBlackout.targets).some(Boolean), false,
    "leaving the final BIOS must cancel its pending blackout");
  assertPreserved(marker);

  marker = prepare();
  for (const target of ["cake", "collapse", "airport", "collection", "tea", "boot"]) {
    await navigate(target);
    assertNoOldFlow(target);
    assertPreserved(marker);
  }
  assert.equal(showState.snapshot().sceneZero.glitchLevel, "normal");
  assert.equal(showState.snapshot().glitch.active, false, "returning to BOOT must stop prior collapse effects");

  marker = prepare();
  await navigate("tea");
  assert.equal(showState.controlSceneZero("tea-play").applied, true);
  assert.equal(showState.snapshot().sceneZero.teaForTwo.status, "playing");
  await navigate("boot");
  assert.equal(showState.snapshot().sceneZero.teaForTwo.status, "stopped");
  assert.equal(showState.snapshot().sceneZero.teaForTwo.startedAt, null);
  assertPreserved(marker);

  marker = prepare();
  const controller = getInstagramController();
  let stoppingStarted, finishStopping;
  const stopStarted = new Promise(resolve => { stoppingStarted = resolve; });
  controller.stopAllRoutines = () => {
    stoppingStarted();
    return new Promise(resolve => { finishStopping = resolve; });
  };
  const browserBlockedNavigation = navigate("sound-check");
  await stopStarted;
  mock.timers.tick(1500);
  await browserBlockedNavigation;
  assert.equal(showState.snapshot().sceneZero.unlock.soundCheck.phase, "listening",
    "a hung external browser cannot block the operator from entering another stage");
  controller.stopAllRoutines = async () => ({ message: "TEST STOP" });
  await navigate("warmup");
  const beforeLateBrowser = view();
  finishStopping({ message: "OBSOLETE BROWSER CLEANUP" });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(view(), beforeLateBrowser, "late browser cleanup cannot overwrite the later navigation");
  assertPreserved(marker);
  retireInstagramController();
  console.log(`PASS scene navigation: ${assertions} isolated API requests, every stage from standby, forward/back jumps, legacy overlap recovery, 150s final BIOS/glitch/blackout, BIOS/warmup/minigame/Mala 2/Tea/structured-game cancellation, invalid/idempotent destinations, stale callbacks/model replies, hung browser deadline and preserved session/history/preferences (mock model, no live server)`);
} finally {
  delete globalThis.__sceneZeroNavigationModelGate;
  showState.startNewPresentation();
  await flushSnapshotWrites();
  mock.timers.reset();
  hooks.deregister();
  globalThis.fetch = previousFetch;
  process.chdir(originalCwd);
  if (previousRuntimeDirectory === undefined) delete process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR;
  else process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = previousRuntimeDirectory;
  if (previousApiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = previousApiKey;
  fs.rmSync(directory, { recursive: true, force: true });
}
