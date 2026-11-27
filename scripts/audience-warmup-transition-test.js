import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT,
  AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS,
  AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS,
  AUDIENCE_WARMUP_START_CHOICES
} from "../data/audience-warmup-prompts.js";
import { TIMER_START_DELAY_MS, timerRemainingSeconds } from "../lib/timerStartCue.js";
import { AUDIENCE_WARMUP_MINIGAME_RESULT_COMMENTS } from "../data/audience-warmup-reactions.js";

process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-warmup-transition-"));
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
const { createOperatorPreferenceStore } = await import("../lib/operatorPreferences.js");
const initial = showState.privateSnapshot();
const warmup = () => showState.snapshot().audienceWarmup;
function action(name, payload = {}) {
  const result = showState.controlAudienceWarmup(name, payload);
  assert.equal(result.ok, true, `${name}: ${result.error}`);
  return result;
}

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-11-11T12:00:00Z") });
function assertManualSettingsDoNotAdvance() {
  const progress = () => {
    const state = showState.privateSnapshot();
    return { stage: state.sceneZero.stage, message: state.publicMessage, phase: state.audienceWarmup.phase,
      currentStep: state.audienceWarmup.currentStep, sequence: state.audienceWarmup.sequence,
      pendingAdvance: state.audienceWarmup.pendingAdvance, actionTimer: state.audienceWarmup.actionTimer,
      awaitingOperator: state.audienceWarmup.awaitingOperator, manualMode: state.audienceWarmup.manualMode };
  };
  const before = structuredClone(progress());
  assert.equal(before.manualMode, true);
  showState.controlRobotSound({ typingIntervalMs: 115, typingPauseMs: 850 });
  showState.patchOperatorPublic({ personality: { sarcasm: 43 } });
  showState.postDemo.config({ cardHoldMs: 27000, personality: { sarcasm: 18 } });
  action("set-interval", { intervalMs: 4200 });
  showState._refreshOperatorPreferences(createOperatorPreferenceStore());
  mock.timers.tick(1200);
  assert.deepEqual(progress(), before, "salvar parâmetros não pode mudar fala, etapa, pendingAdvance, timer ou espera manual");
}
try {
  assert.equal(showState.restoreFromRecovery({ storeVersion: "show-reliability-v42", state: initial }).error, "SNAPSHOT_INCOMPATIBLE", "a numeração antiga das malas não pode ser reinterpretada na ordem nova");
  for (const choice of AUDIENCE_WARMUP_START_CHOICES) {
    for (const manualMode of [true, false]) {
      const state = structuredClone(initial);
      const question = { id: `choice-question-${choice.id}`, role: "assistant", content: "Podemos começar?", source: "audience-warmup-agreements:start-choice" };
      state.sceneZero.unlock.status = "HUMAN_VERIFICATION";
      state.publicMessage = question;
      state.conversation = [...choice.comments.slice(0, -1).map((content, index) => ({ id: `previous-choice-${index}`, role: "assistant", content })), question];
      state.audienceWarmup.startChoice = { status: "awaiting", selectedId: null, messageId: question.id, readyAt: null };
      assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: "choice-transition-test", state }).ok, true);
      action("set-manual-mode", { manualMode });
      action("agreements-start-choice", { choiceId: choice.id });
      assert.equal(warmup().startChoice.status, "selected");
      assert.equal(showState.snapshot().publicMessage.id, question.id);
      assert.equal(Date.parse(warmup().startChoice.readyAt) - Date.now(), AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS);
      assert.equal(showState.controlAudienceWarmup("agreements-start-choice", { choiceId: choice.id }).ok, false, "seleção repetida não pode iniciar outro sorteio");
      assert.equal(showState.controlAudienceWarmup("primary-next").ok, false, "a confirmação deve terminar antes do comentário");
      mock.timers.tick(AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS - 1);
      assert.equal(showState.snapshot().publicMessage.id, question.id);
      mock.timers.tick(1);
      if (manualMode) {
        assert.equal(showState.snapshot().publicMessage.id, question.id, "modo manual deve aguardar o avanço após a confirmação");
        action("primary-next");
      }
      const commented = structuredClone(showState.snapshot().publicMessage);
      assert.equal(commented.content, choice.comments.at(-1), "o sorteio deve respeitar os comentários já publicados na conversa");
      assert.equal(commented.source, `audience-warmup-start-choice:${choice.id}`);
      assert.equal(warmup().startChoice.comment, commented.content);
      assert.equal(warmup().startChoice.messageId, commented.id);
      assert.equal(warmup().pendingAdvance.kind, "questions-start");
      assert.equal(showState.controlAudienceWarmup("agreements-start-choice", { choiceId: choice.id }).ok, false);
      assert.equal(showState.controlAudienceWarmup("primary-next").ok, false, "leitura do comentário deve bloquear o próximo desafio");
      assert.deepEqual(showState.snapshot().publicMessage, commented, "ações duplicadas não podem substituir o comentário sorteado");
      const holdMs = Date.parse(warmup().pendingAdvance.dueAt) - Date.now();
      mock.timers.tick(holdMs - 1);
      assert.deepEqual(showState.snapshot().publicMessage, commented);
      mock.timers.tick(1);
      if (manualMode) {
        assert.deepEqual(showState.snapshot().publicMessage, commented);
        action("primary-next");
      }
      assert.equal(warmup().previewPromptId, "play-dead-30", "ambas as escolhas devem continuar para o desafio obrigatório");
      const conversation = showState.snapshot().conversation;
      assert.equal(conversation.filter((message) => message.id === commented.id).length, 1);
      assert(conversation.findIndex((message) => message.id === commented.id) < conversation.findIndex((message) => message.id === showState.snapshot().publicMessage.id));
      console.log(`PASS ${choice.label} ${manualMode ? "manual" : "automatic"}: confirmação → comentário sem repetição → leitura → desafio obrigatório`);
    }
  }
  for (const manualMode of [true, false]) {
    const state = structuredClone(initial);
    state.sceneZero.unlock.status = "HUMAN_VERIFICATION";
    state.audienceWarmup.pendingAdvance = {
      id: "test-questions-start", kind: "questions-start", payload: {},
      dueAt: new Date(Date.now() - 1).toISOString()
    };
    assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: "transition-test", state }).ok, true);
    action("set-manual-mode", { manualMode: true });
    assertManualSettingsDoNotAdvance();
    action("primary-next");
    const messageId = showState.snapshot().publicMessage.id;
    assert.equal(warmup().previewPromptId, "play-dead-30");
    assert.equal(warmup().actionTimer.status, "awaiting_message");
    assert.equal(warmup().actionTimer.endsAt, null);
    action("set-manual-mode", { manualMode });
    showState.completeSceneZeroMessageTyping(messageId);
    showState.completeSceneZeroMessageTyping(messageId);
    assert.equal(warmup().actionTimer.status, "awaiting_start");
    if (manualMode) action("primary-next");
    else {
      mock.timers.tick(AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS - 1);
      assert.equal(warmup().actionTimer.status, "awaiting_start");
      mock.timers.tick(1);
    }
    assert.equal(warmup().actionTimer.status, "running");
    assert.equal(Date.parse(warmup().actionTimer.countdownStartsAt) - Date.now(), TIMER_START_DELAY_MS);
    mock.timers.tick(TIMER_START_DELAY_MS - 1);
    assert.equal(timerRemainingSeconds(warmup().actionTimer), 20, "o apito e a pausa não devem consumir a ação obrigatória");
    assert.equal(warmup().previewPromptId, "play-dead-30");
    mock.timers.tick(1);
    mock.timers.tick(19999);
    assert.equal(warmup().previewPromptId, "play-dead-30");
    mock.timers.tick(1);
    assert.equal(showState.snapshot().publicMessage.content, AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT);
    assert.equal(warmup().pendingAdvance.kind, "first-provocation");
    if (manualMode) assert.equal(showState.controlAudienceWarmup("primary-next").ok, false, "acknowledgement must finish before advancing");
    mock.timers.tick(Date.parse(warmup().pendingAdvance.dueAt) - Date.now());
    if (manualMode) {
      assert.equal(showState.snapshot().publicMessage.content, AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT);
      assertManualSettingsDoNotAdvance();
      action("primary-next");
    }
    assert.match(warmup().previewPromptId, /^provocative-/);
    assert.equal(showState.snapshot().publicMessage.content, warmup().preview);
    assert.equal(warmup().intensity, "provocative");
    console.log(`PASS ${manualMode ? "manual" : "automatic"}: typed instruction → full 20s → acknowledgement → first question; settings preserve manual progress`);
  }
  const minigameState = structuredClone(initial);
  minigameState.sceneZero.unlock.status = "WAITING_FOR_AUDIENCE";
  minigameState.audienceWarmup = {
    ...minigameState.audienceWarmup,
    phase: "minigame", manualMode: true,
    minigame: { ...minigameState.audienceWarmup.minigame, status: "ready", selectedId: "tapao" }
  };
  assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: "minigame-timing-test", state: minigameState }).ok, true);
  action("minigame-start");
  assert.equal(Date.parse(warmup().minigame.timer.countdownStartsAt) - Date.now(), TIMER_START_DELAY_MS);
  mock.timers.tick(TIMER_START_DELAY_MS - 1);
  action("minigame-pause");
  assert.equal(warmup().minigame.timer.remainingSeconds, 10, "pausar o minigame durante o apito preserva os dez segundos");
  mock.timers.tick(5000);
  action("minigame-resume");
  assert.equal(Date.parse(warmup().minigame.timer.countdownStartsAt) - Date.now(), TIMER_START_DELAY_MS);
  mock.timers.tick(TIMER_START_DELAY_MS + 9999);
  assert.equal(warmup().minigame.status, "running", "o servidor aguarda o apito e os dez segundos completos após retomar");
  mock.timers.tick(1);
  assert.equal(warmup().minigame.status, "completed");
  console.log("PASS minigame timing: start lead-in, pause before countdown, resume lead-in and full-duration expiry (isolated state)");
  for (const [gameId, configuredSeconds, expectedSeconds] of [["tapao", 60, 10], ["piscada", 23, 23], ["serinho", 37, 37]]) {
    for (const manualMode of [true, false]) {
      const state = structuredClone(initial);
      state.sceneZero.unlock.status = "WAITING_FOR_AUDIENCE";
      state.audienceWarmup = {
        ...state.audienceWarmup,
        phase: "minigame", manualMode: true,
        minigame: { ...state.audienceWarmup.minigame, status: "ready_for_draw", durations: { ...state.audienceWarmup.minigame.durations, [gameId]: configuredSeconds } }
      };
      assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: `minigame-copy-${gameId}`, state }).ok, true);
      if (gameId !== "tapao") action("minigame-set-duration", { gameId, seconds: configuredSeconds });
      action("set-manual-mode", { manualMode });
      action("minigame-select", { gameId });
      for (let step = 0; step < 10 && warmup().minigame.status !== "ready"; step++) {
        const pending = warmup().pendingAdvance;
        assert(pending, `${gameId}: a explicação deve continuar até liberar o início`);
        mock.timers.tick(Math.max(0, Date.parse(pending.dueAt) - Date.now()));
        if (manualMode) action("primary-next");
      }
      assert.equal(warmup().minigame.status, "ready");
      const durationMessage = showState.snapshot().publicMessage;
      assert.equal(durationMessage.content, `${expectedSeconds} SEGUNDOS.`, `${gameId}: a duração escolhida deve ser anunciada antes do início`);
      assert.equal(warmup().history.filter(entry => /\d+ SEGUNDOS\./u.test(entry.text)).length, 1, `${gameId}: anunciar o tempo apenas uma vez`);
      action("minigame-start");
      assert.equal(warmup().minigame.timer.durationSeconds, expectedSeconds, `${gameId}: o tempo do jogo deve corresponder à fala publicada`);
      assert.equal(warmup().minigame.round, 1);
      action("minigame-end");
      for (let step = 0; step < 6 && warmup().phase !== "complete"; step++) {
        const pending = warmup().pendingAdvance;
        assert(pending, `${gameId}: o encerramento deve continuar até concluir o aquecimento`);
        mock.timers.tick(Math.max(0, Date.parse(pending.dueAt) - Date.now()));
        if (manualMode) action("primary-next");
      }
      assert.equal(warmup().phase, "complete");
      assert.deepEqual(warmup().history.slice(-3).map(entry => entry.text), ["FIM.", AUDIENCE_WARMUP_MINIGAME_RESULT_COMMENTS[gameId], "AQUECIMENTO CONCLUÍDO."], `${gameId}: preservar o comentário próprio sem duplicar anúncios de conclusão`);
      console.log(`PASS ${gameId} ${manualMode ? "manual" : "automatic"}: anúncio de ${expectedSeconds}s → timer correspondente → encerramento sem redundância`);
    }
  }
  for (const gameId of ["piscada", "serinho"]) {
    for (const manualMode of [true, false]) {
      const state = structuredClone(initial);
      state.sceneZero.unlock.status = "WAITING_FOR_AUDIENCE";
      state.audienceWarmup = {
        ...state.audienceWarmup, phase: "minigame", manualMode: true,
        minigame: { ...state.audienceWarmup.minigame, status: "ready_for_draw" }
      };
      assert.equal(showState.restoreFromRecovery({ storeVersion: showState._storeVersion, sessionId: `minigame-duration-edit-${gameId}`, state }).ok, true);
      action("set-manual-mode", { manualMode });
      action("minigame-select", { gameId });
      function advancePending() {
        const pending = warmup().pendingAdvance;
        assert(pending, `${gameId}: a alteração da duração deve preservar o avanço`);
        mock.timers.tick(Math.max(0, Date.parse(pending.dueAt) - Date.now()));
        if (manualMode) action("primary-next");
      }
      advancePending();
      assert.equal(warmup().minigame.status, "instructions");
      const firstInstructionId = showState.snapshot().publicMessage.id;
      action("minigame-set-duration", { gameId, seconds: 31 });
      assert.equal(showState.snapshot().publicMessage.id, firstInstructionId, "editar tempo durante uma ação não deve repetir a explicação em curso");
      for (let step = 0; step < 6 && warmup().minigame.status !== "ready"; step++) advancePending();
      assert.equal(warmup().minigame.status, "ready");
      assert.equal(showState.snapshot().publicMessage.content, "31 SEGUNDOS.", "a última fala deve usar a edição feita durante as instruções");
      action("minigame-set-duration", { gameId, seconds: 41 });
      assert.equal(warmup().minigame.status, "instructions", "alterar o tempo já anunciado deve aguardar a nova fala antes do início");
      assert.equal(showState.snapshot().publicMessage.content, "41 SEGUNDOS.");
      const updatedMessageId = showState.snapshot().publicMessage.id;
      const updatedPendingId = warmup().pendingAdvance.id;
      action("minigame-set-duration", { gameId, seconds: 41 });
      assert.equal(showState.snapshot().publicMessage.id, updatedMessageId, "salvar o mesmo tempo não deve repetir a fala");
      assert.equal(warmup().pendingAdvance.id, updatedPendingId, "salvar o mesmo tempo não deve reiniciar a espera de leitura");
      action("minigame-set-duration", { gameId, seconds: 42 });
      assert.equal(showState.snapshot().publicMessage.content, "42 SEGUNDOS.", "editar durante a leitura da duração deve substituir somente essa fala");
      for (let step = 0; step < 3 && warmup().minigame.status !== "ready"; step++) advancePending();
      assert.equal(warmup().minigame.status, "ready");
      action("minigame-start");
      assert.equal(warmup().minigame.timer.durationSeconds, 42);
      assert.equal(warmup().minigame.round, 1);
      console.log(`PASS ${gameId} ${manualMode ? "manual" : "automatic"}: tempo editado durante instrução, pronto e leitura final; mesmo valor não repete fala`);
    }
  }
} finally {
  showState.startNewPresentation();
  await flushSnapshotWrites();
  mock.timers.reset();
}
