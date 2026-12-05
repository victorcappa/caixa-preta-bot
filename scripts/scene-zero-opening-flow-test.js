import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { AUDIENCE_WARMUP_AGREEMENTS } from "../data/audience-warmup-prompts.js";
import { PLAY_UNLOCK_CONFIG } from "../data/scene-zero-unlock.js";

const repository = process.cwd();
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-opening-flow-"));
process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = path.join(directory, "runtime");
process.env.OPENAI_API_KEY = "";
fs.mkdirSync(path.join(directory, "data"));
fs.writeFileSync(path.join(directory, "data/publico.json"), JSON.stringify([
  { name: "publico", nomes: ["Ana", "Beto", "Clara", "Davi"] }
]));
process.chdir(directory);
registerHooks({ resolve(specifier, context, nextResolve) {
  let url;
  if (specifier.startsWith("@/")) url = pathToFileURL(path.resolve(repository, specifier.slice(2))).href;
  else if (specifier.startsWith(".")) url = new URL(specifier, context.parentURL).href;
  if (url?.startsWith("file:") && !path.extname(fileURLToPath(url)) && fs.existsSync(`${fileURLToPath(url)}.js`)) {
    return nextResolve(fileURLToPath(`${url}.js`), context);
  }
  return nextResolve(specifier.startsWith("@/") ? fileURLToPath(url) : specifier, context);
} });
const originalFetch = globalThis.fetch;
globalThis.fetch = () => { throw new Error("Este teste não permite rede"); };
const { showState } = await import("../lib/showState.js");
const { flushSnapshotWrites } = await import("../lib/showSessionPersistence.js");
const { POST } = await import("../app/api/scene-zero/route.js");
const initial = structuredClone(showState.privateSnapshot());
const warmup = () => showState.snapshot().audienceWarmup;
const selection = () => showState.snapshot().sceneZero.participantSelection;
function action(name, payload = {}) {
  const result = showState.controlAudienceWarmup(name, payload);
  assert.equal(result.ok, true, `${name}: ${result.error}`);
}
async function sceneAction(name, payload = {}) {
  const response = await POST(new Request("http://isolated.test/api/scene-zero", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: name, ...payload })
  }));
  const result = await response.json();
  assert.equal(response.status, 200, `${name}: ${result.error}`);
  return result;
}

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-11-25T20:00:00Z") });
try {
  for (const manualMode of [true, false]) {
    const state = structuredClone(initial);
    state.sceneZero.unlock.status = "BOOT_FAILED";
    assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, state }).ok, true);
    action("set-manual-mode", { manualMode });
    assert.equal(showState.controlPlayUnlock("end-bios").ok, true);
    assert.equal(showState.snapshot().sceneZero.unlock.bootProgress, 100);
    assert.equal(showState.snapshot().sceneZero.unlock.status, "BOOT_FAILED", "a BIOS deve permanecer visível durante sua conclusão");
    assert.equal(showState.snapshot().publicMessage, null, "Olá, mundo não pode começar por trás da BIOS");
    assert.equal(warmup().pendingAdvance, null, "a leitura só começa quando a saudação for publicada");
    mock.timers.tick(PLAY_UNLOCK_CONFIG.bootCompletionDurationMs - 1);
    assert.equal(showState.snapshot().publicMessage, null);
    mock.timers.tick(1);
    const greeting = structuredClone(showState.snapshot().publicMessage);
    assert.equal(showState.snapshot().sceneZero.unlock.status, "SOUND_CHECK");
    assert.equal(showState.snapshot().sceneZero.unlock.handoffUntil, null, "a troca não pode depender do relógio defasado da projeção");
    assert.equal(greeting.content, PLAY_UNLOCK_CONFIG.soundCheck.greeting);
    assert.equal(warmup().pendingAdvance.kind, "sound-check-listen");
    const readingMs = Date.parse(warmup().pendingAdvance.dueAt) - Date.now();
    assert(readingMs >= PLAY_UNLOCK_CONFIG.soundCheck.greetingDurationMs);
    mock.timers.tick(readingMs - 1);
    assert.equal(showState.snapshot().publicMessage.id, greeting.id, "a saudação mantém seu tempo de leitura após a troca de tela");
    mock.timers.tick(1);
    if (manualMode) {
      assert.equal(showState.snapshot().publicMessage.id, greeting.id);
      action("primary-next");
    }
    assert.equal(showState.snapshot().publicMessage.content, PLAY_UNLOCK_CONFIG.soundCheck.question);
    assert.equal(showState.snapshot().conversation.filter(({ id }) => id === greeting.id).length, 1);
    console.log(`PASS BIOS → saudação visível → leitura (${manualMode ? "manual" : "automático"})`);
  }
  {
    const state = structuredClone(initial);
    state.sceneZero.unlock.status = "BOOT_FAILED";
    assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, state }).ok, true);
    assert.equal(showState.controlPlayUnlock("end-bios").ok, true);
    assert.equal(showState.controlPlayUnlock("reset").ok, true);
    mock.timers.tick(PLAY_UNLOCK_CONFIG.bootCompletionDurationMs + 1);
    assert.equal(showState.snapshot().sceneZero.unlock.status, "STANDBY");
    assert.equal(showState.snapshot().publicMessage, null, "reiniciar a BIOS cancela a saudação pendente");
  }
  for (const manualMode of [true, false]) {
    const state = structuredClone(initial);
    state.sceneZero.unlock.status = "HUMAN_VERIFICATION";
    state.audienceWarmup.pendingAdvance = {
      id: "begin-agreements", kind: "system-sequence", dueAt: new Date().toISOString(),
      payload: { lines: AUDIENCE_WARMUP_AGREEMENTS, completionKind: "questions-start", stepIndex: 0,
        sourcePrefix: "audience-warmup-agreements" }
    };
    assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, state }).ok, true);
    action("set-manual-mode", { manualMode });
    action("primary-next");
    for (const [index, line] of AUDIENCE_WARMUP_AGREEMENTS.entries()) {
      assert.equal(showState.snapshot().publicMessage.content, line.text);
      const pending = warmup().pendingAdvance;
      assert(pending);
      const last = index === AUDIENCE_WARMUP_AGREEMENTS.length - 1;
      if (last) {
        assert.equal(warmup().awaitingOperator, manualMode, "o último combinado também deve respeitar o modo manual");
        assert.equal(showState.controlAudienceWarmup("primary-next").ok, false, "a última fala deve concluir sua leitura antes de aceitar a seta");
      }
      mock.timers.tick(Math.max(0, Date.parse(pending.dueAt) - Date.now()));
      if (manualMode) {
        if (last) {
          const messageId = showState.snapshot().publicMessage.id;
          showState.completeSceneZeroMessageTyping(messageId);
          mock.timers.tick(60000);
          assert.equal(showState.snapshot().publicMessage.id, messageId, "terminar a digitação e esperar não pode trocar a última fala");
          assert.equal(warmup().previewPromptId, null, "o primeiro desafio deve esperar a seta após o último combinado");
          assert.equal(warmup().startChoice.selectedId, null);
        }
        assert.equal(showState.snapshot().publicMessage.content, line.text, "todos os combinados devem esperar a seta no modo manual");
        action("primary-next");
      }
    }
    assert.equal(warmup().previewPromptId, "play-dead-30");
    assert.equal(warmup().startChoice.selectedId, "start");
    assert.equal(warmup().startChoice.status, "complete");
    assert.equal(warmup().actionTimer.status, "awaiting_message", "o desafio ainda espera sua própria digitação");
    assert.equal(showState.controlAudienceWarmup("agreements-start-choice", { choiceId: "game-over" }).ok, false);
    assert.equal(showState.snapshot().conversation.some(({ content }) => /Podemos começar\?|inconclusivos|Apertaram START/.test(content)), false);

    await sceneAction("participant-volunteers");
    assert.equal(selection().status, "awaiting_invite");
    const invite = showState.snapshot().publicMessage;
    assert.match(invite.content, /Levantem a mão/);
    showState.completeSceneZeroMessageTyping(invite.id);
    if (manualMode) await sceneAction("participant-countdown-start", { sequence: selection().sequence });
    assert.equal(selection().status, "countdown", "o primeiro sorteio preserva o convite e os cinco segundos");
    mock.timers.tick(5000);
    showState.completeSceneZeroMessageTyping(showState.snapshot().publicMessage.id);
    if (manualMode) await sceneAction("participant-roulette-start", { sequence: selection().sequence });
    assert.equal(selection().status, "roulette");
    mock.timers.tick(Date.parse(selection().rouletteEndsAt) - Date.now());
    assert.equal(selection().status, "selected");
    const previousWinner = showState.snapshot().sceneZero.currentParticipant.name;
    const before = showState.snapshot().conversation.length;
    await sceneAction("choose-another-participant");
    assert.equal(selection().status, "roulette", "outra pessoa deve abrir a roleta diretamente");
    assert.equal(selection().countdownEndsAt, null);
    assert.equal(showState.snapshot().publicMessage, null);
    assert.equal(showState.snapshot().conversation.slice(before).some(({ content }) => /Levantem a mão|se voluntariaram/.test(content)), false);
    showState.completeSceneZeroMessageTyping(invite.id);
    assert.equal(selection().status, "roulette", "um aviso antigo não pode reiniciar o convite");
    mock.timers.tick(Date.parse(selection().rouletteEndsAt) - Date.now());
    assert.equal(selection().status, "selected");
    assert.notEqual(showState.snapshot().sceneZero.currentParticipant.name, previousWinner);
    console.log(`PASS abertura e nova pessoa (${manualMode ? "manual" : "automático"})`);
  }
} finally {
  showState.startNewPresentation();
  await flushSnapshotWrites();
  mock.timers.reset();
  globalThis.fetch = originalFetch;
  process.chdir(repository);
  fs.rmSync(directory, { recursive: true, force: true });
}
