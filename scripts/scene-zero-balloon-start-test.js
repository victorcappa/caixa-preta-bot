import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SCENE_ZERO_FIRST_CHALLENGE } from "../lib/scene-zero/suitcaseGame.js";
import { TIMER_START_DELAY_MS, TIMER_START_SILENCE_MS, TIMER_START_WHISTLE_DURATION_MS } from "../lib/timerStartCue.js";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-balloon-start-"));
process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = directory;
registerHooks({ resolve(specifier, context, nextResolve) {
  let url;
  if (specifier.startsWith("@/")) url = pathToFileURL(path.resolve(specifier.slice(2))).href;
  else if (specifier.startsWith(".")) url = new URL(specifier, context.parentURL).href;
  if (url?.startsWith("file:") && !path.extname(fileURLToPath(url)) && fs.existsSync(`${fileURLToPath(url)}.js`)) {
    return nextResolve(`${url}.js`, context);
  }
  return nextResolve(url || specifier, context);
} });

const { showState } = await import("../lib/showState.js");
const { flushSnapshotWrites } = await import("../lib/showSessionPersistence.js");
const initial = structuredClone(showState.privateSnapshot());
const game = () => showState.snapshot().sceneZero.suitcaseGame;
const gincana = () => game().gincana;
function action(name, payload = {}) {
  const result = showState.controlSceneZero(name, payload, { source: "operator" });
  assert.equal(result.applied, true, `${name}: ${result.error}`);
  return result;
}
function prepare({ ready = true, task = SCENE_ZERO_FIRST_CHALLENGE } = {}) {
  const state = structuredClone(initial);
  state.audienceWarmup.manualMode = true;
  state.sceneZero.stage = "suitcases";
  state.sceneZero.suitcaseGame.currentSuitcase = 2;
  state.sceneZero.suitcaseGame.status = "active";
  state.sceneZero.suitcaseGame.openedSuitcases = [2];
  state.sceneZero.suitcaseGame.suitcaseSelectionSequence = 1;
  state.sceneZero.suitcaseGame.contentInstruction = {
    status: ready ? "complete" : "announcing", kind: "first-suitcase",
    messageId: "balloon-instruction", stepIndex: 1, selectionSequence: 1
  };
  assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: "balloon-start-test", state }).ok, true);
  assert.equal(showState.controlAudienceWarmup("set-manual-mode", { manualMode: true }).ok, true);
  action("gincana-draw", { task, durationSeconds: 15 });
}

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-11-13T15:00:00Z") });
try {
  prepare({ ready: false });
  const early = showState.controlSceneZero("gincana-timer-start", {}, { source: "operator" });
  assert.equal(early.applied, false, "a largada aguarda a conclusão das instruções");
  assert.equal(gincana().timer.status, "idle");
  assert.equal(gincana().soundtrack.status, "idle", "preparação não toca música");

  prepare();
  action("gincana-timer-start");
  assert.equal(gincana().timer.status, "running");
  assert.equal(gincana().timer.durationSeconds, 15);
  assert.equal(Date.parse(gincana().timer.countdownStartsAt) - Date.now(), TIMER_START_DELAY_MS);
  assert.equal(TIMER_START_DELAY_MS - TIMER_START_WHISTLE_DURATION_MS, TIMER_START_SILENCE_MS);
  assert.equal(TIMER_START_SILENCE_MS, 1000, "o intervalo após o fim do apito deve durar um segundo");
  assert.equal(Date.parse(gincana().timer.endsAt) - Date.parse(gincana().timer.countdownStartsAt), 15000, "o apito e a pausa não consomem os quinze segundos do desafio");
  assert.equal(gincana().soundtrack.status, "playing", "bexigas e música começam no mesmo estado");
  assert.equal(gincana().soundtrack.startedAt, gincana().timer.startedAt);
  assert.equal(showState.snapshot().publicMessage.source, "scene-zero-gincana-start");
  const firstSoundtrack = { ...gincana().soundtrack };
  mock.timers.tick(TIMER_START_DELAY_MS - 1);
  action("gincana-timer-pause");
  assert.equal(gincana().timer.remainingSeconds, 15, "pausar antes da largada preserva a duração sem somar o intervalo do apito");
  action("gincana-timer-resume");
  assert.equal(Date.parse(gincana().timer.countdownStartsAt) - Date.now(), TIMER_START_DELAY_MS, "a retomada também aguarda o apito e a pausa");
  mock.timers.tick(TIMER_START_DELAY_MS);
  mock.timers.tick(2000);
  action("gincana-timer-pause");
  assert.equal(gincana().timer.remainingSeconds, 13);
  assert.equal(gincana().soundtrack.status, "stopped");
  assert.equal(gincana().soundtrack.sequence, firstSoundtrack.sequence, "pausa preserva a identidade da reprodução");
  mock.timers.tick(5000);
  action("gincana-timer-resume");
  assert.equal(gincana().soundtrack.status, "playing");
  assert.equal(gincana().soundtrack.sequence, firstSoundtrack.sequence, "retomada não reinicia a música");
  assert.equal(gincana().soundtrack.startedAt, firstSoundtrack.startedAt);

  action("gincana-soundtrack-stop");
  assert.equal(gincana().soundtrack.status, "stopped");
  action("gincana-soundtrack-play");
  assert(gincana().soundtrack.sequence > firstSoundtrack.sequence, "o controle manual continua podendo reiniciar a música");
  mock.timers.tick(TIMER_START_DELAY_MS + 12999);
  assert.equal(gincana().timer.status, "running", "a retomada mantém os treze segundos completos após o apito");
  mock.timers.tick(1);
  assert.equal(gincana().timer.status, "failed");
  assert.equal(gincana().soundtrack.status, "stopped", "tempo esgotado interrompe a música");
  assert.equal(gincana().retry.status, "announcing");
  const retryMessageId = gincana().retry.messageId;
  assert.equal(showState.completeSceneZeroMessageTyping(retryMessageId).applied, true);
  assert.equal(gincana().retry.status, "ready");
  assert.equal(gincana().soundtrack.status, "stopped", "ler a derrota não inicia a tentativa seguinte");
  action("gincana-retry-start", { messageId: retryMessageId });
  assert.equal(gincana().timer.status, "running");
  assert.equal(gincana().timer.durationSeconds, 15);
  assert.equal(gincana().soundtrack.status, "playing", "nova tentativa também inicia a música automaticamente");
  assert.equal(gincana().soundtrack.startedAt, gincana().timer.startedAt);
  assert(gincana().soundtrack.sequence > firstSoundtrack.sequence);
  action("gincana-finish", { outcome: "completed" });
  assert.equal(gincana().soundtrack.status, "stopped", "vitória interrompe a música");

  prepare();
  assert.equal(showState.controlAudienceWarmup("set-manual-mode", { manualMode: false }).ok, true);
  action("gincana-timer-start");
  mock.timers.tick(TIMER_START_DELAY_MS + 14999);
  assert.equal(gincana().timer.status, "running", "a largada automática mantém a duração completa");
  mock.timers.tick(1);
  assert.equal(gincana().retry.status, "announcing");
  assert.equal(gincana().soundtrack.status, "stopped");
  showState.completeSceneZeroMessageTyping(gincana().retry.messageId);
  assert.equal(gincana().timer.status, "running");
  assert.equal(gincana().soundtrack.status, "playing", "modo automático inicia a música quando a repetição começa");

  prepare();
  action("gincana-timer-start");
  action("gincana-timer-cancel");
  assert.equal(gincana().soundtrack.status, "stopped", "cancelar interrompe a música");
  prepare({ task: { ...SCENE_ZERO_FIRST_CHALLENGE, id: "other-physical-challenge" } });
  action("gincana-timer-start");
  assert.equal(gincana().soundtrack.status, "idle", "a música automática pertence ao desafio das bexigas");
  showState.startNewPresentation();
  assert.equal(gincana().soundtrack.status, "idle");
  console.log("PASS balloon start: instruction gate, automatic music, pause/resume, manual restart, timeout/retry, victory, cancel and reset (isolated state)");
} finally {
  showState.startNewPresentation();
  await flushSnapshotWrites();
  mock.timers.reset();
  fs.rmSync(directory, { recursive: true, force: true });
}
