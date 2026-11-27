import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { configureSceneZeroHangman } from "../lib/scene-zero/suitcaseHangman.js";
import { isSceneZeroHangmanConcluded } from "../lib/scene-zero/suitcaseGame.js";
import { sceneZeroSuitcaseResultSounds } from "../lib/scene-zero/suitcaseSounds.js";

// Exercise the real store and API handlers in this process. No live server,
// browser, physical audio, external service or paid model is involved.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-hangman-reveal-"));
process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = directory;
process.env.OPENAI_API_KEY = "";
registerHooks({ resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/node_modules/")) return nextResolve(specifier, context);
  let url;
  if (specifier.startsWith("@/")) url = pathToFileURL(path.resolve(specifier.slice(2))).href;
  else if (specifier.startsWith(".")) url = new URL(specifier, context.parentURL).href;
  if (url?.startsWith("file:") && !path.extname(fileURLToPath(url)) && fs.existsSync(`${fileURLToPath(url)}.js`)) {
    return nextResolve(`${url}.js`, context);
  }
  return nextResolve(url || specifier, context);
} });
const previousFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("NETWORK_FORBIDDEN_IN_HANGMAN_REVEAL_TEST"); };
const { showState } = await import("../lib/showState.js");
const { flushSnapshotWrites } = await import("../lib/showSessionPersistence.js");
const { POST } = await import("../app/api/scene-zero/route.js");
const { getInstagramController, retireInstagramController } = await import("../lib/instagram/InstagramController.js");
const initial = structuredClone(showState.privateSnapshot());
const game = () => showState.snapshot().sceneZero.suitcaseGame;
let scenario = 0;

function prepare({ manual = true } = {}) {
  const state = structuredClone(initial);
  state.sceneZero.stage = "suitcases";
  Object.assign(state.sceneZero.suitcaseGame, {
    status: "active", currentSuitcase: 2, openedSuitcases: [2], cuePhase: "complete",
    suitcaseSelectionSequence: 1,
    choice: { status: "challenge", targetSuitcase: 1, messageId: null, sequence: ++scenario },
    hangman: configureSceneZeroHangman(undefined, "hangman-11"),
    contentInstruction: { status: "complete", kind: "first-suitcase", messageId: null, stepIndex: 1, selectionSequence: 1 }
  });
  assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: `hangman-reveal-${scenario}`, state }).ok, true);
  assert.equal(showState.controlAudienceWarmup("set-manual-mode", { manualMode: manual }).ok, true);
}

async function post(action, data = {}, expectedStatus = 200) {
  const response = await POST(new Request("http://hangman-test.invalid/api/scene-zero", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...data })
  }));
  const result = await response.json();
  assert.equal(response.status, expectedStatus, `${action}: ${result.error || result.message}`);
  return result;
}

function unchangedSuitcase() {
  assert.equal(game().currentSuitcase, 2, "the hangman cannot select Mala 1 before its draw");
  assert.deepEqual(game().openedSuitcases, [2]);
}

function announcementCount() {
  return showState.privateSnapshot().conversation.filter(message => message.source === "scene-zero-suitcase-choice").length;
}

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-11-13T18:00:00Z") });
try {
  for (const status of ["won", "revealed"]) assert.equal(isSceneZeroHangmanConcluded({ status }), true);
  for (const status of ["active", "ready", "lost", "retry_wait", "idle"]) assert.equal(isSceneZeroHangmanConcluded({ status }), false);

  prepare();
  await post("hangman-start");
  assert.equal(game().hangman.timer.status, "running");
  await post("hangman-reveal");
  assert.equal(game().hangman.status, "revealed", "explicit reveal is neither a win nor a loss");
  assert.equal(game().hangman.timer.status, "complete");
  assert.equal(game().hangman.timer.endsAt, null);
  assert.equal(game().hangman.retry.status, "complete");
  assert.equal(game().hangman.revealedWord, "CAIXA PRETA");
  assert.equal(game().hangman.activity.publicState.progress.includes("_"), false);
  assert.equal(game().choice.status, "challenge_result");
  const revealedMessage = showState.snapshot().publicMessage;
  assert.equal(revealedMessage.source, "scene-zero-hangman-result:revealed");
  assert.match(revealedMessage.content, /A PALAVRA ERA CAIXA PRETA/);
  assert.equal(sceneZeroSuitcaseResultSounds(showState.snapshot().sceneZero).some(sound => sound.key.startsWith("hangman:")), false,
    "revealing the answer must not synthesize a victory or defeat");
  unchangedSuitcase();
  const wrongAck = showState.controlSceneZero("suitcase-choice-predraw-complete", { messageId: "obsolete-result" }, { source: "system" });
  assert.equal(wrongAck.applied, false);
  assert.equal(game().choice.status, "challenge_result");
  const acknowledged = await post("message-typed", { messageId: revealedMessage.id });
  assert.equal(acknowledged.result.applied, true);
  assert.equal(game().choice.status, "challenge_complete");
  assert.equal((await post("message-typed", { messageId: revealedMessage.id })).result.applied, false);
  mock.timers.tick(120000);
  assert.equal(game().choice.status, "challenge_complete", "manual mode must wait for the operator after the reveal line");
  assert.equal(announcementCount(), 0);
  await post("suitcase-predraw-continue");
  assert.equal(game().choice.status, "announcing");
  assert.equal(game().choice.targetSuitcase, 1);
  unchangedSuitcase();
  assert.equal(announcementCount(), 1);
  const announcementSequence = game().choice.sequence;
  await post("suitcase-predraw-continue", {}, 409);
  assert.equal(announcementCount(), 1, "a duplicate operator advance cannot announce another draw");
  assert.equal(game().choice.sequence, announcementSequence);
  assert.equal((await post("message-typed", { messageId: revealedMessage.id })).result.applied, false);

  prepare();
  await post("hangman-start");
  await post("hangman-reveal");
  const delayedMessageId = game().choice.messageId;
  assert.equal(game().choice.status, "challenge_result");
  await post("suitcase-predraw-continue");
  assert.equal(game().choice.status, "announcing", "a missing typewriter acknowledgement cannot trap the operator");
  unchangedSuitcase();
  assert.equal((await post("message-typed", { messageId: delayedMessageId })).result.applied, false);

  prepare();
  await post("hangman-start");
  await post("hangman-lose");
  assert.equal(game().hangman.status, "retry_wait");
  assert.equal(game().choice.status, "challenge");
  assert.equal(game().hangman.revealedWord, null, "ordinary defeat still keeps the retry word secret");
  await post("suitcase-predraw-continue", {}, 409);
  const retryMessageId = game().hangman.retry.messageId;
  await post("message-typed", { messageId: retryMessageId });
  assert.equal(game().hangman.retry.status, "ready");
  await post("suitcase-predraw-continue", {}, 409);
  assert.equal(announcementCount(), 0, "a loss or prepared retry never releases the next suitcase");
  unchangedSuitcase();

  // Winning with the actual word must release progression even if browser.close never resolves.
  prepare();
  await post("hangman-start");
  const controller = getInstagramController();
  controller.reelsAutoplayActive = true;
  controller.close = () => new Promise(() => {});
  let winFinished = false;
  const winning = post("hangman-guess", { guess: "CAIXA PRETA" }).then(result => { winFinished = true; return result; });
  for (let index = 0; index < 10; index++) await Promise.resolve();
  assert.equal(game().hangman.status, "won");
  assert.equal(game().choice.status, "challenge_result");
  assert.equal(winFinished, false, "the test must exercise a stuck browser close");
  mock.timers.tick(1500);
  await winning;
  assert.equal(winFinished, true, "browser shutdown cannot hold the winning request indefinitely");
  await post("suitcase-predraw-continue");
  assert.equal(game().choice.status, "announcing");
  const nextMessageId = game().choice.messageId;
  await post("message-typed", { messageId: nextMessageId });
  assert.equal(game().choice.status, "ready");
  controller.reelsAutoplayActive = false;
  await post("suitcase-choice-continue");
  assert.equal(game().currentSuitcase, 1);
  assert.deepEqual(game().openedSuitcases, [2, 1]);
  retireInstagramController(controller);

  prepare({ manual: false });
  await post("hangman-start");
  await post("hangman-reveal");
  const automaticMessageId = game().choice.messageId;
  await post("message-typed", { messageId: automaticMessageId });
  mock.timers.tick(1999);
  assert.equal(game().choice.status, "challenge_result", "automatic mode retains its reading hold");
  unchangedSuitcase();
  mock.timers.tick(1);
  assert.equal(game().choice.status, "announcing");
  assert.equal(game().choice.targetSuitcase, 1);
  unchangedSuitcase();
  assert.equal(announcementCount(), 1);
  console.log("PASS hangman win/reveal with stuck browser shutdown: completed timer and explicit outcome, no fake victory, manual/automatic next-suitcase release, missing/stale/duplicate acknowledgements, and defeated retry remains blocked (isolated store/API)");
} finally {
  showState.startNewPresentation();
  await flushSnapshotWrites();
  mock.timers.reset();
  globalThis.fetch = previousFetch;
  fs.rmSync(directory, { recursive: true, force: true });
}
