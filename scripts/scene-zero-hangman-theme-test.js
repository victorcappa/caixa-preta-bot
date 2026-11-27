import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SCENE_ZERO_HANGMAN_INSTRUCTION } from "../data/scene-zero-hangman-words.js";
import { SCENE_ZERO_HANGMAN_THEME_DRAW_DURATION_MS } from "../lib/scene-zero/suitcaseHangman.js";

// Route calls stay inside this process; persistence goes to a temporary directory.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-hangman-theme-"));
process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = directory;
registerHooks({ resolve(specifier, context, nextResolve) {
  let url;
  if (specifier.startsWith("@/")) url = pathToFileURL(path.resolve(specifier.slice(2))).href;
  else if (specifier.startsWith(".")) url = new URL(specifier, context.parentURL).href;
  if (url?.startsWith("file:") && !path.extname(fileURLToPath(url)) && fs.existsSync(`${fileURLToPath(url)}.js`)) {
    return nextResolve(fileURLToPath(`${url}.js`), context);
  }
  return nextResolve(specifier.startsWith("@/") ? fileURLToPath(url) : specifier, context);
} });

const originalFetch = globalThis.fetch;
globalThis.fetch = () => { throw new Error("Este teste não permite rede nem chamadas ao modelo"); };
const { showState } = await import("../lib/showState.js");
const { flushSnapshotWrites } = await import("../lib/showSessionPersistence.js");
const { POST } = await import("../app/api/scene-zero/route.js");
const initial = structuredClone(showState.privateSnapshot());
const game = () => showState.snapshot().sceneZero.suitcaseGame;
const instructionMessages = () => showState.privateSnapshot().conversation.filter((message) => message.source === "scene-zero-hangman-instruction");
let sequence = 0;

function prepare(manualMode = true) {
  const state = structuredClone(initial);
  sequence += 1;
  state.audienceWarmup.manualMode = manualMode;
  state.sceneZero.stage = "suitcases";
  state.sceneZero.suitcaseGame = {
    ...state.sceneZero.suitcaseGame,
    currentSuitcase: 2, openedSuitcases: [2], status: "active", cuePhase: "complete",
    suitcaseSelectionSequence: sequence,
    choice: { status: "briefing_ready", targetSuitcase: 1, messageId: `hangman-briefing-${sequence}`, briefingIndex: 0, sequence },
    contentInstruction: { status: "complete", kind: "first-suitcase", selectionSequence: sequence }
  };
  assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: `hangman-theme-${sequence}`, state }).ok, true);
  assert.equal(showState.controlAudienceWarmup("set-manual-mode", { manualMode }).ok, true);
}

async function sceneAction(action, payload = {}, expectedStatus = 200) {
  const response = await POST(new Request("http://isolated.test/api/scene-zero", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload })
  }));
  const result = await response.json();
  assert.equal(response.status, expectedStatus, `${action}: ${JSON.stringify(result.error)}`);
  return result;
}

async function draw(manualMode) {
  prepare(manualMode);
  await sceneAction("suitcase-briefing-continue");
  assert.equal(game().choice.status, "challenge_preparing");
  assert.equal(game().hangman.status, "theme-drawing");
  assert.equal(game().hangman.wordId, null);
  return game().choice.sequence;
}

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-11-13T18:00:00Z") });
try {
  await draw(true);
  await sceneAction("suitcase-predraw-hangman-instruction", {}, 409);
  assert.equal(instructionMessages().length, 0, "a seta durante o sorteio não pode publicar a instrução");
  mock.timers.tick(SCENE_ZERO_HANGMAN_THEME_DRAW_DURATION_MS);
  assert.equal(game().hangman.status, "ready");
  assert.equal(game().hangman.themeDraw.status, "selected");
  assert(game().hangman.theme);
  const selectedTheme = game().hangman.theme;
  mock.timers.tick(120000);
  assert.equal(game().choice.status, "challenge_preparing", "modo manual conserva a tela do tema indefinidamente");
  assert.equal(game().hangman.theme, selectedTheme);
  assert.equal(game().hangman.timer.status, "idle");
  assert.equal(instructionMessages().length, 0, "nem a espera longa pode iniciar a fala do bot");
  await sceneAction("suitcase-predraw-hangman-instruction");
  const instruction = instructionMessages().at(-1);
  assert.equal(instruction.content, SCENE_ZERO_HANGMAN_INSTRUCTION);
  assert.equal(game().choice.status, "challenge_instruction");
  assert.equal(showState.snapshot().publicMessage.id, instruction.id);
  await sceneAction("suitcase-predraw-hangman-instruction", {}, 409);
  assert.equal(instructionMessages().length, 1, "avanço duplicado não pode repetir a instrução");
  await sceneAction("message-typed", { messageId: instruction.id });
  assert.equal(game().choice.status, "challenge_ready");
  assert.equal(game().hangman.timer.status, "idle", "terminar a fala não inicia a partida no manual");
  mock.timers.tick(120000);
  assert.equal(game().choice.status, "challenge_ready");
  assert.equal(game().hangman.timer.status, "idle", "o fallback também respeita a espera da segunda seta");
  await sceneAction("suitcase-predraw-hangman-start");
  assert.equal(game().choice.status, "challenge");
  assert.equal(game().hangman.timer.status, "running");

  await draw(true);
  mock.timers.tick(SCENE_ZERO_HANGMAN_THEME_DRAW_DURATION_MS);
  await sceneAction("hangman-configure", { wordId: game().hangman.wordId });
  assert.equal(game().hangman.themeDraw.status, "idle", "a escolha manual de palavra usa o estado existente");
  await sceneAction("suitcase-predraw-hangman-instruction");
  assert.equal(game().choice.status, "challenge_instruction", "trocar palavra durante a espera não pode bloquear o avanço");

  await draw(false);
  mock.timers.tick(SCENE_ZERO_HANGMAN_THEME_DRAW_DURATION_MS);
  assert.equal(game().hangman.status, "ready");
  assert.equal(instructionMessages().length, 0);
  mock.timers.tick(1399);
  assert.equal(instructionMessages().length, 0, "modo automático conserva a pausa de exibição do tema");
  mock.timers.tick(1);
  const automaticInstruction = instructionMessages().at(-1);
  assert.equal(automaticInstruction.content, SCENE_ZERO_HANGMAN_INSTRUCTION);
  assert.equal(game().choice.status, "challenge_instruction");
  assert.equal(game().hangman.timer.status, "idle");
  await sceneAction("message-typed", { messageId: automaticInstruction.id });
  mock.timers.tick(1999);
  assert.equal(game().hangman.timer.status, "idle", "a leitura da fala mantém sua pausa no automático");
  mock.timers.tick(1);
  assert.equal(game().choice.status, "challenge");
  assert.equal(game().hangman.timer.status, "running");

  await draw(false);
  mock.timers.tick(SCENE_ZERO_HANGMAN_THEME_DRAW_DURATION_MS);
  assert.equal(showState.controlAudienceWarmup("set-manual-mode", { manualMode: true }).ok, true);
  mock.timers.tick(1400);
  assert.equal(instructionMessages().length, 0, "mudar para manual durante a pausa cancela o avanço automático");
  assert.equal(game().choice.status, "challenge_preparing");
  await sceneAction("suitcase-predraw-hangman-instruction");
  assert.equal(game().choice.status, "challenge_instruction");

  await draw(false);
  mock.timers.tick(SCENE_ZERO_HANGMAN_THEME_DRAW_DURATION_MS);
  const obsoleteWordId = game().hangman.wordId;
  prepare(false);
  assert.equal(showState.controlSceneZero("suitcase-choice-predraw-start", {
    messageId: game().choice.messageId
  }, { source: "system" }).applied, true);
  await sceneAction("hangman-configure", { wordId: obsoleteWordId });
  mock.timers.tick(1400);
  assert.equal(instructionMessages().length, 0, "callback antigo não pode publicar fala numa nova sequência");
  assert.equal(game().choice.status, "challenge_preparing");
  assert.equal(game().hangman.status, "ready", "a sequência protege até outra forca pronta no automático");

  await draw(false);
  prepare(false);
  mock.timers.tick(SCENE_ZERO_HANGMAN_THEME_DRAW_DURATION_MS);
  assert.equal(instructionMessages().length, 0, "resultado antigo do sorteio não pode alterar outra etapa");
  assert.equal(game().choice.status, "briefing_ready");
  assert.equal(game().hangman.status, "idle");
  console.log("PASS hangman theme: manual hold/arrow, duplicate guard, typing/start gates, word replacement, automatic hold, mode switch and stale callback (isolated state, no network)");
} finally {
  showState.startNewPresentation();
  await flushSnapshotWrites();
  mock.timers.reset();
  globalThis.fetch = originalFetch;
  fs.rmSync(directory, { recursive: true, force: true });
}
