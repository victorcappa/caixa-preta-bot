import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PLAY_UNLOCK_CONFIG } from "../data/scene-zero-unlock.js";

process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-sound-check-recovery-"));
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
const initial = showState.privateSnapshot();
const view = () => structuredClone(showState.privateSnapshot());
const unlock = () => showState.snapshot().sceneZero.unlock;
const microphone = (action, payload = {}) => showState.controlPlayUnlock(action, payload, { source: "microphone" });
function restore({ sequence = 12, startedAt = "2026-11-14T12:00:00.000Z", phase = "listening" } = {}) {
  const state = structuredClone(initial);
  state.sceneZero.unlock = { ...state.sceneZero.unlock, status: "SOUND_CHECK", bootComplete: true,
    bootProgress: 100, soundCheck: { ...state.sceneZero.unlock.soundCheck, sequence, startedAt,
      listeningAt: phase === "listening" ? startedAt : null, phase } };
  const result = showState.restoreFromRecovery({ storeVersion: showState._storeVersion,
    sessionId: "sound-check-recovery-test", state });
  assert.equal(result.ok, true);
  assert.equal(showState.controlAudienceWarmup("set-manual-mode", { manualMode: false }).ok, true);
  return { soundCheckSequence: sequence, soundCheckStartedAt: startedAt };
}
function assertRejectedUnchanged(callback, reason, message) {
  const before = view();
  const result = callback();
  assert.equal(result.ok, false, message);
  assert.equal(result.error, reason, message);
  assert.deepEqual(view(), before, `${message}: no state, conversation, revision or pending-action mutation`);
}

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-11-14T12:00:05Z") });
try {
  let tokens = restore();
  for (const action of ["sound-check-level", "sound-check-complete"]) {
    assertRejectedUnchanged(() => microphone(action, { ...tokens, soundCheckSequence: 11,
      level: 99, holdProgress: 99, detectedLevel: 99 }), "STALE_SOUND_CHECK", `${action} rejects a previous sequence`);
    assertRejectedUnchanged(() => microphone(action, { ...tokens,
      soundCheckStartedAt: "2026-11-13T12:00:00.000Z", level: 99, holdProgress: 99, detectedLevel: 99 }),
    "STALE_SOUND_CHECK", `${action} rejects an earlier round whose sequence was reused`);
  }
  const level = microphone("sound-check-level", { ...tokens, level: 38, holdProgress: 24, microphoneStatus: "listening" });
  assert.equal(level.ok, true);
  assert.equal(unlock().soundCheck.liveLevel, 38);
  assert.equal(unlock().soundCheck.holdProgress, 24);
  assert.equal(unlock().soundCheck.phase, "listening");

  tokens = restore({ phase: "greeting" });
  assertRejectedUnchanged(() => microphone("sound-check-complete", { ...tokens, detectedLevel: 100 }),
    "SOUND_CHECK_NOT_LISTENING", "automatic completion cannot skip the greeting");

  tokens = restore();
  const complete = microphone("sound-check-complete", { ...tokens, detectedLevel: 84 });
  assert.equal(complete.ok, true);
  assert.equal(unlock().soundCheck.phase, "confirmed");
  assert.equal(unlock().soundCheck.completionSource, "microphone");
  assert.equal(unlock().soundCheck.detectedLevel, 84);
  assert.equal(unlock().progress, PLAY_UNLOCK_CONFIG.soundCheck.progressValue);
  const pending = structuredClone(showState.snapshot().audienceWarmup.pendingAdvance);
  assert.equal(pending.kind, "human-verification");
  assertRejectedUnchanged(() => microphone("sound-check-complete", { ...tokens, detectedLevel: 99 }),
    "SOUND_CHECK_NOT_LISTENING", "duplicate automatic completion leaves the next cue intact");
  assertRejectedUnchanged(() => microphone("sound-check-complete", { ...tokens, soundCheckSequence: 11, detectedLevel: 99 }),
    "STALE_SOUND_CHECK", "late automatic completion leaves the next cue intact");
  assertRejectedUnchanged(() => showState.controlPlayUnlock("sound-check-complete", { detectedLevel: 99 }),
    "SOUND_CHECK_NOT_ACTIVE", "invalid manual completion leaves the next cue intact");
  mock.timers.tick(Date.parse(pending.dueAt) - Date.now() - 1);
  assert.equal(unlock().soundCheck.phase, "confirmed");
  mock.timers.tick(1);
  assert.equal(unlock().status, "HUMAN_VERIFICATION", "scheduled next cue still executes after rejected duplicate/late requests");
  assert.equal(showState.snapshot().publicMessage.content, PLAY_UNLOCK_CONFIG.questionsIntroduction);

  assert.equal(showState.controlPlayUnlock("return-to-sound-check").ok, true);
  assertRejectedUnchanged(() => microphone("sound-check-complete", { ...tokens, detectedLevel: 99 }),
    "STALE_SOUND_CHECK", "delayed completion cannot confirm a newly restarted sound check");

  showState.startNewPresentation();
  assert.equal(showState.controlPlayUnlock("boot").ok, true);
  const beforeBoot = unlock().bootStep;
  assertRejectedUnchanged(() => showState.controlPlayUnlock("sound-check-complete"),
    "SOUND_CHECK_NOT_ACTIVE", "invalid manual sound confirmation leaves the BIOS timer intact");
  mock.timers.tick(PLAY_UNLOCK_CONFIG.bootSteps[beforeBoot + 1].durationMs);
  assert.equal(unlock().bootStep, beforeBoot + 1, "BIOS still advances after the invalid manual request");
  console.log("Sound-check recovery PASS: stale round guards, valid levels/completion, duplicate and manual rejection, next-cue/BIOS timer preservation (isolated runtime, no server or model)");
} finally {
  showState.startNewPresentation();
  await flushSnapshotWrites();
  mock.timers.reset();
}
