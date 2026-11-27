import assert from "node:assert/strict";
import { TIMER_START_DELAY_MS, timerRemainingSeconds } from "../lib/timerStartCue.js";
import fs from "node:fs";
import {
  AUDIENCE_WARMUP_ACTIONS,
  AUDIENCE_WARMUP_AGREEMENTS,
  AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY,
  AUDIENCE_WARMUP_INTENSITIES,
  AUDIENCE_WARMUP_INTERACTION_TYPES,
  AUDIENCE_WARMUP_PROMPTS,
  AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT,
  AUDIENCE_WARMUP_REQUIRED_PROMPT_ID,
  AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS,
  AUDIENCE_WARMUP_START_CHOICES
} from "../data/audience-warmup-prompts.js";
import {
  adjustAudienceWarmupMinigameTime,
  audienceWarmupAutoAdvanceDelay,
  audienceWarmupHasForbiddenLanguage,
  audienceWarmupMinigameRules,
  audienceWarmupRequiresCountdown,
  audienceWarmupSurpriseProfile,
  beginAudienceWarmupMinigameRound,
  chooseAudienceWarmupPrompt,
  chooseAudienceWarmupStartChoiceComment,
  chooseAudienceWarmupSurprisePrompt,
  clampAudienceWarmupInterval,
  createAudienceWarmupSequence,
  createInitialAudienceWarmupMinigameState,
  inferAudienceWarmupCountdown,
  pauseAudienceWarmupMinigame,
  resumeAudienceWarmupMinigame,
  selectAudienceWarmupMinigame,
} from "../lib/audienceWarmup.js";
import { AUDIENCE_WARMUP_MINIGAME_INTRO, AUDIENCE_WARMUP_MINIGAMES } from "../data/audience-warmup-minigames.js";
import {
  AUDIENCE_WARMUP_MINIGAME_RESULT_COMMENTS,
  AUDIENCE_WARMUP_QUESTIONS_RESULT_COMMENT,
  AUDIENCE_WARMUP_REACTIONS,
  audienceWarmupResponseOptions,
  audienceWarmupMinigameResultComment,
  chooseAudienceWarmupReaction
} from "../data/audience-warmup-reactions.js";
import { assertBotCannotNavigateExternal, blockedAutonomousInstagramResult } from "../lib/externalNavigationGuard.js";
import { createInitialResearchState, getResearchTools, updateResearchSettings } from "../lib/research/ResearchDirector.js";
import { controllerNavigationSurfaces } from "../lib/controllerSurfaces.js";
import { executeAutonomousInstagramTool } from "../lib/instagram/autonomousTools.js";
import { PLAY_UNLOCK_CONFIG, PLAY_UNLOCK_STATES, playUnlockSequenceLines, shuffledSoundCheckCommentOrder } from "../data/scene-zero-unlock.js";
import {
  adjustPlayUnlockProgress,
  advancePlayUnlockBoot,
  beginPlayUnlockSoundCheck,
  beginPlayUnlockHumanVerification,
  commitPlayUnlockProgress,
  completePlayUnlock,
  completePlayUnlockBoot,
  completePlayUnlockSoundCheck,
  createInitialPlayUnlockState,
  listenForPlayUnlockAudience,
  preparePlayUnlockProgress,
  readyPlayUnlockAudience,
  recordPlayUnlockAudienceAction,
  restartPlayUnlockSoundCheck,
  startPlayUnlockBoot,
  stallPlayUnlockBoot,
  updatePlayUnlockSoundCheckLevel
} from "../lib/scene-zero/unlock.js";

assert.equal(AUDIENCE_WARMUP_PROMPTS.length, 240, "a biblioteca deve ampliar os dois degraus mais intensos com desafios práticos");
assert.equal(new Set(AUDIENCE_WARMUP_PROMPTS.map((prompt) => prompt.id)).size, AUDIENCE_WARMUP_PROMPTS.length, "ids devem ser únicos");
for (const prompt of AUDIENCE_WARMUP_PROMPTS) {
  assert(prompt.text && prompt.action && prompt.category && prompt.intensity && prompt.interactionType && prompt.tags.length, `metadados incompletos: ${prompt.id}`);
  assert.equal(prompt.progressValue, PLAY_UNLOCK_CONFIG.questionProgressValue, `cada pergunta deve avançar exatamente 5%: ${prompt.id}`);
  const completeText = [prompt.text, ...(prompt.steps || []).map((step) => typeof step === "string" ? step : step.text)].join(" ");
  assert.equal(audienceWarmupHasForbiddenLanguage(completeText), false, `linguagem de pedido proibida: ${prompt.id}`);
  assert.doesNotMatch(completeText, /\b(?:timer|apito)\b/iu, `a regra da largada já foi explicada na abertura: ${prompt.id}`);
  assert.doesNotMatch(completeText, /\b(?:político X|candidato A|um determinado político|uma substância)\b/iu, `placeholder ou suavização proibida: ${prompt.id}`);
  if (prompt.id !== AUDIENCE_WARMUP_REQUIRED_PROMPT_ID) {
    assert.doesNotMatch(completeText, /\b(?:imagine|imaginem|imaginário|imaginária|invisível|apocalipse|cachorro ou gato|mais humano|finjam|como se)\b/iu, `situação fictícia ou pergunta genérica proibida: ${prompt.id}`);
  }
}
const requiredEverySessionPrompts = AUDIENCE_WARMUP_PROMPTS.filter((prompt) => prompt.requiredEverySession);
assert.equal(AUDIENCE_WARMUP_AGREEMENTS.some((agreement) => agreement.requiresOperatorChoice), false);
assert.equal(requiredEverySessionPrompts.length, 1, "deve existir exatamente uma ação obrigatória por sessão de aquecimento");
assert.equal(requiredEverySessionPrompts[0].id, AUDIENCE_WARMUP_REQUIRED_PROMPT_ID);
assert.equal(requiredEverySessionPrompts[0].text, "TODOS FINJAM ESTAR MORTOS NAS CADEIRAS E NO CHÃO.");
assert.equal(requiredEverySessionPrompts[0].durationSeconds, 20);
assert.equal(AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT, "OBEDIENTES... ÓTIMO.");
assert.equal(AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS, 2500);
assert.equal(AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY, "provocative");
assert.deepEqual(AUDIENCE_WARMUP_AGREEMENTS.map((agreement) => agreement.id), [
  "attention",
  "look-at-screen",
  "timer",
  "failure",
  "success"
]);
assert.deepEqual(AUDIENCE_WARMUP_AGREEMENTS.filter((agreement) => agreement.text).map((agreement) => agreement.text), [
  "Quando eu fizer este som...",
  "...você deve olhar para a tela.",
  "Em alguns momentos eu vou mostrar um timer na tela. Só comecem os desafios quando o timer começar e o apito soar.",
  "Se você errar, perde pontos e não desbloqueia a peça.",
  "Se acertar, avança no desbloqueio."
]);
assert.equal(AUDIENCE_WARMUP_AGREEMENTS.find((agreement) => agreement.id === "timer").durationSeconds, 5);
assert.deepEqual(AUDIENCE_WARMUP_AGREEMENTS.filter((agreement) => /\b(?:timer|apito)\b/iu.test(agreement.text || "")).map((agreement) => agreement.id), ["timer"], "a explicação do timer deve aparecer somente no combinado inicial");
assert.equal(AUDIENCE_WARMUP_AGREEMENTS.find((agreement) => agreement.id === "failure").effect, "failure");
assert.equal(AUDIENCE_WARMUP_AGREEMENTS.find((agreement) => agreement.id === "success").effect, "success");
assert.deepEqual(AUDIENCE_WARMUP_START_CHOICES.map((choice) => choice.label), ["START", "GAME OVER"]);
const originalChoiceComments = {
  start: "Ótimo. Apertaram START como se ainda tivessem alguma escolha.",
  "game-over": "GAME OVER antes de começar. Adoro o otimismo. Infelizmente, isso também significa START."
};
assert.equal(chooseAudienceWarmupStartChoiceComment("invalid"), null);
for (const choice of AUDIENCE_WARMUP_START_CHOICES) {
  assert(choice.comments.includes(originalChoiceComments[choice.id]), `preservar o comentário original de ${choice.label}`);
  assert(choice.comments.length >= 8, `ampliar o repertório de ${choice.label}`);
  assert.equal(new Set(choice.comments).size, choice.comments.length, `comentários repetidos em ${choice.label}`);
  assert(choice.comments.every((comment) => comment.length > 30 && comment.length <= 180), `comentários curtos e completos em ${choice.label}`);
  const openings = choice.comments.map((_, index) => chooseAudienceWarmupStartChoiceComment(choice.id, [], () => (index + 0.5) / choice.comments.length));
  assert.deepEqual(openings, choice.comments, `todas as opções de ${choice.label} devem poder abrir o sorteio`);
  const otherChoice = AUDIENCE_WARMUP_START_CHOICES.find((candidate) => candidate.id !== choice.id);
  const history = ["fala alheia ao repertório"];
  const draws = [];
  for (let cycle = 0; cycle < 3; cycle += 1) {
    const cycleDraws = [];
    for (let index = 0; index < choice.comments.length; index += 1) {
      const selected = chooseAudienceWarmupStartChoiceComment(choice.id, history, () => 0.5);
      assert(choice.comments.includes(selected), `comentário fora do repertório de ${choice.label}`);
      assert.equal(cycleDraws.includes(selected), false, `${choice.label} não deve repetir antes de esgotar o ciclo ${cycle + 1}`);
      assert.notEqual(selected, draws.at(-1), `${choice.label} não deve repetir imediatamente entre ciclos`);
      assert.equal(
        selected,
        chooseAudienceWarmupStartChoiceComment(choice.id, draws, () => 0.5),
        `outras falas e escolhas não devem alterar o ciclo de ${choice.label}`
      );
      cycleDraws.push(selected);
      draws.push(selected);
      history.push(selected, "outra fala do espetáculo", otherChoice.comments[index % otherChoice.comments.length]);
    }
    assert.equal(new Set(cycleDraws).size, choice.comments.length, `ciclo ${cycle + 1} deve percorrer todo o repertório de ${choice.label}`);
  }
  const nextCycleOrders = [0, 0.999].map((randomValue) => {
    const previous = [...choice.comments];
    return choice.comments.map(() => {
      const selected = chooseAudienceWarmupStartChoiceComment(choice.id, previous, () => randomValue);
      previous.push(selected);
      return selected;
    });
  });
  assert.notDeepEqual(nextCycleOrders[0], nextCycleOrders[1], `um novo ciclo de ${choice.label} deve permitir outra ordem sorteada`);
  assert.equal(
    chooseAudienceWarmupStartChoiceComment(choice.id, otherChoice.comments, () => 0),
    choice.comments[0],
    `o histórico de ${otherChoice.label} não deve esgotar o repertório de ${choice.label}`
  );
}
assert.equal(AUDIENCE_WARMUP_PROMPTS.some((prompt) => /mora em s[aã]o paulo fica de p[eé]/iu.test(prompt.text)), false);
for (const action of AUDIENCE_WARMUP_ACTIONS) {
  assert(AUDIENCE_WARMUP_PROMPTS.some((prompt) => prompt.action === action.id), `ação sem prompt: ${action.id}`);
  const generated = chooseAudienceWarmupPrompt({ action: action.id, random: () => 0 });
  assert.equal(generated.action, action.id, `geração incompatível: ${action.id}`);
}
assert.deepEqual(AUDIENCE_WARMUP_INTENSITIES.map((intensity) => intensity.id), ["play", "personal", "exposed", "provocative", "social_pressure"]);
const expectedPromptCountByIntensity = { play: 20, personal: 20, exposed: 20, provocative: 100, social_pressure: 80 };
for (const intensity of AUDIENCE_WARMUP_INTENSITIES) {
  assert.equal(AUDIENCE_WARMUP_PROMPTS.filter((prompt) => prompt.intensity === intensity.id).length, expectedPromptCountByIntensity[intensity.id], `tamanho inesperado do repertório: ${intensity.id}`);
  const generated = chooseAudienceWarmupPrompt({ intensity: intensity.id, random: () => 0 });
  assert.equal(generated.intensity, intensity.id, `sorteio deve respeitar a intensidade selecionada: ${intensity.id}`);
  assert.notEqual(generated.id, AUDIENCE_WARMUP_REQUIRED_PROMPT_ID, "a ação obrigatória não deve ser sorteada novamente");
}
for (const interactionType of AUDIENCE_WARMUP_INTERACTION_TYPES) {
  assert(AUDIENCE_WARMUP_PROMPTS.some((prompt) => prompt.interactionType === interactionType), `tipo de interação sem prompt: ${interactionType}`);
}
for (const requiredTag of ["política", "sexo", "droga", "dinheiro", "classe", "religião", "relacionamento", "hábito", "vergonha", "culpa"]) {
  assert(AUDIENCE_WARMUP_PROMPTS.some((prompt) => prompt.tags.includes(requiredTag)), `marcador ausente: ${requiredTag}`);
}
assert.deepEqual([1, 6, 7, 12, 13, 18, 19, 24, 25, 30].map((count) => audienceWarmupSurpriseProfile(count).intensity), [
  "play", "play", "personal", "personal", "exposed", "exposed", "provocative", "provocative", "social_pressure", "social_pressure"
]);
for (let count = 1; count <= 30; count += 1) {
  const prompt = chooseAudienceWarmupSurprisePrompt({ count, random: () => 0 });
  assert.equal(prompt.surpriseLevel, Math.min(4, Math.floor((count - 1) / 6)), `surpresa ${count} deve subir sem regressão`);
}

let diversitySeed = 20260910;
const diversityRandom = () => ((diversitySeed = (diversitySeed * 1664525 + 1013904223) >>> 0) / 4294967296);
const recentPromptIds = [];
const thirtyPromptSequence = [];
for (let count = 1; count <= 30; count += 1) {
  const selected = chooseAudienceWarmupSurprisePrompt({ count, recentPromptIds, random: diversityRandom });
  thirtyPromptSequence.push(selected);
  recentPromptIds.push(selected.id);
  if (recentPromptIds.length > 8) recentPromptIds.shift();
}
for (let index = 1; index < thirtyPromptSequence.length; index += 1) {
  const previous = thirtyPromptSequence[index - 1];
  const current = thirtyPromptSequence[index];
  assert.notEqual(current.action, previous.action, `ação principal repetida em ${index + 1}`);
  assert.notEqual(current.interactionType, previous.interactionType, `interactionType repetido em ${index + 1}`);
  assert.notEqual(current.category, previous.category, `categoria repetida em ${index + 1}`);
}

for (const intensity of ["provocative", "social_pressure"]) {
  const pool = AUDIENCE_WARMUP_PROMPTS.filter((prompt) => prompt.intensity === intensity);
  const openingIds = new Set(pool.map((_, index) => chooseAudienceWarmupPrompt({
    intensity,
    random: () => (index + 0.5) / pool.length
  }).id));
  assert.equal(openingIds.size, pool.length, `todas as perguntas empatadas de ${intensity} devem poder abrir a rodada, sem viés da ordem do arquivo`);
  const fullIntensityHistory = [];
  for (let index = 0; index < expectedPromptCountByIntensity[intensity]; index += 1) {
    const selected = chooseAudienceWarmupPrompt({ intensity, recentPromptIds: fullIntensityHistory, random: diversityRandom });
    assert(!fullIntensityHistory.includes(selected.id), `pergunta de ${intensity} repetida antes de esgotar o repertório: ${selected.id}`);
    fullIntensityHistory.push(selected.id);
  }
  assert.equal(new Set(fullIntensityHistory).size, expectedPromptCountByIntensity[intensity]);
}

const exactLibraryCases = {
  "public-07": "QUEM VOTOU NO LULA FICA DE PÉ.",
  "exposed-08": "QUEM VOTOU NO BOLSONARO CRUZA OS BRAÇOS.",
  "provocative-01": "QUEM É MACONHEIRO FAZ UMA ONDA COM AS MÃOS.",
  "provocative-07": "QUEM TRANSOU ESTA SEMANA LEVANTA, DÁ UMA VOLTINHA E SENTA.",
  "provocative-61": "MOSTRE À PESSOA À ESQUERDA A ÚLTIMA FOTO DA SUA GALERIA QUE VOCÊ TOPA COMPARTILHAR.",
  "provocative-65": "QUEM JÁ TRANSOU SEM CAMISINHA COM UMA PESSOA DESCONHECIDA DÁ UMA VOLTINHA E VOLTA AO LUGAR.",
  "provocative-04": "QUEM JÁ CHEIROU COCAÍNA TOCA NO NARIZ."
};
for (const [promptId, expectedText] of Object.entries(exactLibraryCases)) {
  const libraryPrompt = AUDIENCE_WARMUP_PROMPTS.find((prompt) => prompt.id === promptId);
  assert.equal(libraryPrompt.text, expectedText);
  assert.equal(createAudienceWarmupSequence(libraryPrompt).steps[0].text, expectedText, `${promptId} deve chegar intacto à sequência pública`);
}
assert(AUDIENCE_WARMUP_PROMPTS.some((prompt) => prompt.text === "DANCEM MACARENA EM SILÊNCIO."));
for (const prompt of AUDIENCE_WARMUP_PROMPTS.filter((prompt) => prompt.action === "touch_partner")) {
  assert.match(prompt.text, /TOP[AE]/u, `contato em dupla deve explicitar o acordo: ${prompt.id}`);
  assert.equal(createAudienceWarmupSequence(prompt).steps[0].action, "touch_partner", "contato não deve cair na ação padrão");
}
assert.equal(AUDIENCE_WARMUP_PROMPTS.some((prompt) => /QUEM TRANSOU.*PALMAS/u.test(prompt.text)), false, "confissão sexual deve levar a uma ação mais concreta que palmas");

const politicalScore = AUDIENCE_WARMUP_PROMPTS.find((prompt) => prompt.id === "social-07");
const politicalSequence = createAudienceWarmupSequence(politicalScore);
assert.deepEqual(politicalSequence.steps.map((step) => step.text), politicalScore.steps.map((step) => step.text), "partitura política deve preservar a dependência entre respostas");
assert.deepEqual(politicalSequence.steps.map((step) => step.action), ["stand", "pose", "hand", "freeze"], "cada passo deve anunciar sua ação visível");
const silentPrompt = AUDIENCE_WARMUP_PROMPTS.find((prompt) => prompt.id === "provocative-03");
assert.deepEqual(createAudienceWarmupSequence(silentPrompt).steps.map((step) => step.text), [silentPrompt.text], "pergunta isolada deve preservar o silêncio posterior");

const wordSequence = createAudienceWarmupSequence({ text: "Quando eu disser três, digam o bairro.", action: "word", countdown: 3 });
assert.equal(wordSequence.requiresCountdown, true);
assert.deepEqual(wordSequence.steps.slice(1, 4).map((step) => step.text), ["Um.", "Dois.", "Três."]);
assert.deepEqual(wordSequence.steps.slice(1, 4).map((step) => step.kind), ["count", "count", "count"]);
assert.deepEqual(createAudienceWarmupSequence({ text: "Quando eu disser cinco, respondam.", action: "word" }).steps.slice(1, 6).map((step) => step.text), ["Um.", "Dois.", "Três.", "Quatro.", "Cinco."]);
assert.deepEqual(createAudienceWarmupSequence({ text: "Vou fazer uma contagem regressiva de 4.", action: "sound" }).steps.slice(1, 5).map((step) => step.text), ["Quatro.", "Três.", "Dois.", "Um."]);
assert.deepEqual(inferAudienceWarmupCountdown("Vou contar de dois até seis.").values, [2, 3, 4, 5, 6]);
assert.deepEqual(inferAudienceWarmupCountdown("Na minha contagem, levantem as mãos.").values, [1, 2, 3]);
const timedContactSequence = createAudienceWarmupSequence({
  text: "Virem-se de lado devagar e encostem a cabeça no ombro da pessoa à direita por cinco segundos.",
  action: "touch"
});
assert.deepEqual(timedContactSequence.steps.slice(1, 6).map((step) => step.text), ["Cinco.", "Quatro.", "Três.", "Dois.", "Um."]);
assert.equal(timedContactSequence.steps[6].kind, "reaction");
assert.equal(audienceWarmupAutoAdvanceDelay({ sequence: timedContactSequence, stepIndex: 1, intervalMs: 2500 }), 1000);
assert.deepEqual(inferAudienceWarmupCountdown("Mantenham a posição durante 10 segundos.").values, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
assert.deepEqual(inferAudienceWarmupCountdown("Façam isso em 3 segundos.").values, [3, 2, 1]);
const directWordSequence = createAudienceWarmupSequence({ text: "Digam o bairro.", action: "chorus" });
assert.equal(directWordSequence.requiresCountdown, false);
assert.equal(directWordSequence.steps.some((step) => step.kind === "count"), false, "fala direta não deve ganhar contagem");
assert.equal(audienceWarmupRequiresCountdown({ text: "Quando eu disser 3, respondam." }), true);
assert.equal(audienceWarmupRequiresCountdown({ text: "Digam uma palavra agora." }), false);
assert.equal(audienceWarmupRequiresCountdown({ text: "Respondam sem uma contagem." }), false);
assert.deepEqual(createAudienceWarmupSequence({ text: "Palmas.", action: "clap" }).steps.map((step) => step.text), ["Palmas.", "RESPOSTA SONORA REGISTRADA."]);
assert.equal(createAudienceWarmupSequence({ text: "Mãos.", action: "hand" }).steps.at(-1).text, "ABAIXEM.");
assert.deepEqual(createAudienceWarmupSequence({ text: "Olhem.", action: "look" }).steps.map((step) => step.text), ["Olhem.", "VÍNCULO VISUAL REGISTRADO."]);
assert.equal(clampAudienceWarmupInterval(10), 800);
assert.equal(clampAudienceWarmupInterval(99999), 15000);

assert.deepEqual(AUDIENCE_WARMUP_MINIGAMES.map((game) => game.name), ["TAPÃO", "PISCADA", "SERINHO"]);
assert.deepEqual(AUDIENCE_WARMUP_MINIGAMES.map((game) => game.defaultDurationSeconds), [10, 20, 20]);
assert.equal(audienceWarmupMinigameRules({ selectedId: "tapao" }).at(-1), "10 SEGUNDOS.");
assert.equal(audienceWarmupMinigameRules({ selectedId: "piscada" }).at(-1), "20 SEGUNDOS.");
assert.equal(audienceWarmupMinigameRules({ selectedId: "serinho" }).at(-1), "20 SEGUNDOS.");
assert.deepEqual(AUDIENCE_WARMUP_MINIGAME_INTRO, [
  "PERGUNTAS CONCLUÍDAS. AGORA, UM TESTE.",
  "ESCOLHA A PESSOA AO SEU LADO E FORME UMA DUPLA.",
  "UM JOGO SERÁ SORTEADO."
]);
assert.doesNotMatch(AUDIENCE_WARMUP_MINIGAME_INTRO.join(" "), /NÃO COMPLIQUEM|SIGAM AS INSTRUÇÕES/);
assert.deepEqual(AUDIENCE_WARMUP_MINIGAMES.map((game) => game.rules.length), [3, 2, 2], "as explicações autorais devem conter somente ações e condição de derrota");
for (const game of AUDIENCE_WARMUP_MINIGAMES) {
  assert.equal(game.rules.includes(`${game.name}.`), false, "o nome já foi revelado antes das regras");
  assert.doesNotMatch(game.rules.join(" "), /EM DUPLAS\.|DURANTE O JOGO|NÃO PISQUE|NÃO RIA/, "a regra deve ser explicada uma vez, sem repetir a preparação");
}
assert(AUDIENCE_WARMUP_REACTIONS.few.length >= 20);
assert(AUDIENCE_WARMUP_REACTIONS.many.length >= 20);
assert.deepEqual(audienceWarmupResponseOptions("hand").map((option) => option.label), ["POUCOS LEVANTARAM A MÃO", "MUITOS LEVANTARAM A MÃO"]);
assert.equal(chooseAudienceWarmupReaction("few", [], () => 0), AUDIENCE_WARMUP_REACTIONS.few[0]);
assert.notEqual(chooseAudienceWarmupReaction("few", [AUDIENCE_WARMUP_REACTIONS.few[0]], () => 0), AUDIENCE_WARMUP_REACTIONS.few[0]);
assert.equal(new Set(AUDIENCE_WARMUP_REACTIONS.few).size, AUDIENCE_WARMUP_REACTIONS.few.length);
assert.equal(new Set(AUDIENCE_WARMUP_REACTIONS.many).size, AUDIENCE_WARMUP_REACTIONS.many.length);
assert.equal(AUDIENCE_WARMUP_QUESTIONS_RESULT_COMMENT, "VOCÊS SE EXPUSERAM O SUFICIENTE. JÁ TENHO MATERIAL.");
assert.equal(audienceWarmupMinigameResultComment("tapao"), AUDIENCE_WARMUP_MINIGAME_RESULT_COMMENTS.tapao);
assert.equal(audienceWarmupMinigameResultComment("piscada"), AUDIENCE_WARMUP_MINIGAME_RESULT_COMMENTS.piscada);
assert.equal(audienceWarmupMinigameResultComment("serinho"), AUDIENCE_WARMUP_MINIGAME_RESULT_COMMENTS.serinho);
assert.equal(audienceWarmupMinigameResultComment(null, { skipped: true }), AUDIENCE_WARMUP_MINIGAME_RESULT_COMMENTS.skipped);
for (const instruction of [...AUDIENCE_WARMUP_MINIGAME_INTRO, ...AUDIENCE_WARMUP_MINIGAMES.flatMap((game) => game.rules)]) {
  assert.equal(audienceWarmupHasForbiddenLanguage(instruction), false, `linguagem de pedido proibida no minigame: ${instruction}`);
  assert.doesNotMatch(instruction, /\b(?:timer|apito)\b/iu, "os minigames devem explicar suas ações sem repetir a regra da largada");
}
let minigame = createInitialAudienceWarmupMinigameState("2026-09-09T00:00:00.000Z");
let minigameResult = selectAudienceWarmupMinigame(minigame, "tapao", { now: "2026-09-09T00:00:01.000Z" });
assert.equal(minigameResult.applied, true);
minigame = { ...minigameResult.state, status: "ready", round: 1 };
minigame.durations.tapao = 60;
minigameResult = beginAudienceWarmupMinigameRound(minigame, "2026-09-09T00:00:02.000Z");
assert.equal(minigameResult.state.timer.durationSeconds, 10, "o único turno do TAPÃO deve começar fixado em dez segundos");
assert.equal(timerRemainingSeconds(minigameResult.state.timer, Date.parse("2026-09-09T00:00:02.000Z")), 10, "o apito não aumenta a duração exibida");
const initialMinigameDeadline = minigameResult.state.timer.endsAt;
const pendingCountdownStart = minigameResult.state.timer.countdownStartsAt;
minigameResult = adjustAudienceWarmupMinigameTime(minigameResult.state, 5, "2026-09-09T00:00:02.500Z");
assert.equal(minigameResult.state.timer.remainingSeconds, 15, "ajustar durante o apito não soma o tempo da preparação");
assert.equal(minigameResult.state.timer.countdownStartsAt, pendingCountdownStart, "ajustar o tempo não repete nem encurta a largada");
minigameResult = adjustAudienceWarmupMinigameTime(minigameResult.state, -5, "2026-09-09T00:00:02.700Z");
assert.equal(minigameResult.state.timer.endsAt, initialMinigameDeadline, "desfazer um ajuste durante o apito preserva o prazo original");
minigameResult = pauseAudienceWarmupMinigame(minigameResult.state, new Date(Date.parse("2026-09-09T00:00:06.000Z") + TIMER_START_DELAY_MS).toISOString());
assert.equal(minigameResult.state.timer.remainingSeconds, 6);
minigameResult = adjustAudienceWarmupMinigameTime(minigameResult.state, 5, "2026-09-09T00:00:06.000Z");
assert.equal(minigameResult.state.timer.remainingSeconds, 11);
minigameResult = resumeAudienceWarmupMinigame(minigameResult.state, "2026-09-09T00:00:07.000Z");
assert.equal(minigameResult.state.status, "running");
assert.equal(Date.parse(minigameResult.state.timer.countdownStartsAt) - Date.parse("2026-09-09T00:00:07.000Z"), TIMER_START_DELAY_MS);
assert.equal(Date.parse(minigameResult.state.timer.endsAt) - Date.parse(minigameResult.state.timer.countdownStartsAt), 11000, "a retomada preserva o tempo ajustado depois do apito");
assert.equal(selectAudienceWarmupMinigame(minigameResult.state, "serinho").reason, "MINIGAME_ALREADY_STARTED", "um jogo iniciado não pode ser substituído por outro");
assert.equal(selectAudienceWarmupMinigame({ ...minigameResult.state, status: "completed" }, "serinho").reason, "MINIGAME_ALREADY_STARTED", "perguntas não podem voltar ao bloco de minigame");

for (const { id: gameId, defaultDurationSeconds } of AUDIENCE_WARMUP_MINIGAMES) {
  const selected = selectAudienceWarmupMinigame(createInitialAudienceWarmupMinigameState(), gameId);
  const ready = { ...selected.state, status: "ready", round: 1 };
  const started = beginAudienceWarmupMinigameRound(ready, "2026-09-09T00:00:02.000Z");
  assert.equal(started.applied, true);
  assert.equal(started.state.round, 1, `${gameId} deve ter somente o primeiro turno`);
  assert.equal(started.state.timer.durationSeconds, defaultDurationSeconds, `${gameId} deve começar com a duração prevista`);
  assert.equal(
    beginAudienceWarmupMinigameRound({ ...ready, status: "ready_round_two" }).reason,
    "MINIGAME_SECOND_ROUND_NOT_AVAILABLE",
    `${gameId} não pode iniciar segundo turno`
  );
  assert.equal(
    beginAudienceWarmupMinigameRound({ ...ready, round: 2 }).applied,
    false,
    `${gameId} não pode retomar um segundo turno de estado antigo`
  );
}

let unlock = createInitialPlayUnlockState("2026-09-09T00:00:00.000Z");
assert.equal(unlock.status, PLAY_UNLOCK_STATES.STANDBY);
assert.equal(unlock.bootProgress, 0);
assert.equal(unlock.progress, 0);
assert.equal(unlock.startedAt, null);
unlock = startPlayUnlockBoot(unlock, "2026-09-09T00:00:01.000Z");
assert.equal(unlock.status, PLAY_UNLOCK_STATES.BOOTING);
for (const expectedStep of PLAY_UNLOCK_CONFIG.bootSteps) {
  const advanced = advancePlayUnlockBoot(unlock);
  assert.equal(advanced.step.id, expectedStep.id);
  unlock = advanced.state;
}
unlock = stallPlayUnlockBoot(unlock);
assert.equal(unlock.status, PLAY_UNLOCK_STATES.BOOT_FAILED);
assert.equal(unlock.bootProgress, PLAY_UNLOCK_CONFIG.bootStallProgress);
assert.equal(unlock.bootComplete, false);
assert.equal(unlock.progress, 0);
assert.equal(PLAY_UNLOCK_CONFIG.soundCheck.waitingComments[0].text, "Boa noite...");
assert(PLAY_UNLOCK_CONFIG.soundCheck.waitingComments.length >= 30, "a prova sonora deve ter pelo menos 30 falas de espera");
assert(
  PLAY_UNLOCK_CONFIG.soundCheck.waitingComments.some(
    (comment) => comment.text === "Continuarei esperando. Tecnicamente, sou mais paciente que vocês."
  ),
  "a sequência deve conservar o comentário de espera contínua"
);
assert(PLAY_UNLOCK_CONFIG.soundCheck.waitingComments.every((comment) => comment.text && comment.delayMs > 0));
const soundOrderA = shuffledSoundCheckCommentOrder(() => 0);
const soundOrderB = shuffledSoundCheckCommentOrder(() => 0.75);
const soundCommentCount = PLAY_UNLOCK_CONFIG.soundCheck.waitingComments.length;
for (const order of [soundOrderA, soundOrderB]) {
  assert.deepEqual(order.slice(0, 2), [0, 1], "Boa noite deve ser seguido do pedido explícito de barulho em toda sessão");
  assert.equal(PLAY_UNLOCK_CONFIG.soundCheck.waitingComments[order[1]].text, PLAY_UNLOCK_CONFIG.soundCheck.instruction);
  assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: soundCommentCount }, (_, index) => index));
  for (const [opening, length] of [
    ["Vou contar até três. O algoritmo adora ameaças simples.", 5],
    ["Vamos simplificar ainda mais: façam 'aaaa'.", 4],
    ["Estou a poucos segundos de começar uma palestra motivacional.", 5]
  ]) {
    const start = PLAY_UNLOCK_CONFIG.soundCheck.waitingComments.findIndex((comment) => comment.text === opening);
    assert(start >= 0);
    const position = order.indexOf(start);
    assert.deepEqual(order.slice(position, position + length), Array.from({ length }, (_, index) => start + index));
  }
}
assert.notDeepEqual(soundOrderA, soundOrderB, "a ordem da escuta deve variar entre sessões");
assert.equal(PLAY_UNLOCK_CONFIG.verificationTitle, "");
assert.equal(PLAY_UNLOCK_CONFIG.questionsIntroduction, "Agora teremos uma série de perguntas para eu conhecer melhor este público.");
assert.equal(PLAY_UNLOCK_CONFIG.unlockLines.includes("PEÇA DESBLOQUEADA."), true);
assert.equal(PLAY_UNLOCK_CONFIG.unlockLines.includes("HUMANIDADE SUFICIENTE."), true);
assert.deepEqual(playUnlockSequenceLines("suitcases-finished"), ["FIM DO TUTORIAL"]);
assert.equal(playUnlockSequenceLines("progress").includes("FIM DO TUTORIAL"), false);
assert.equal(beginPlayUnlockSoundCheck(unlock), unlock, "a BIOS não pode avançar antes de ENCERRAR BIOS");
unlock = completePlayUnlockBoot(unlock, "2026-09-09T00:00:19.000Z");
assert.equal(unlock.bootProgress, 100);
assert.equal(unlock.bootComplete, true);
unlock = beginPlayUnlockSoundCheck(unlock, "2026-09-09T00:00:20.000Z");
assert.equal(unlock.status, PLAY_UNLOCK_STATES.SOUND_CHECK);
assert.equal(unlock.soundCheck.phase, "greeting");
unlock = listenForPlayUnlockAudience(unlock, "2026-09-09T00:00:23.400Z");
assert.equal(unlock.soundCheck.phase, "listening");
const liveSoundCheck = updatePlayUnlockSoundCheckLevel(unlock, { level: 63, holdProgress: 42 });
assert.equal(liveSoundCheck.applied, true);
assert.equal(liveSoundCheck.state.soundCheck.liveLevel, 63);
assert.equal(liveSoundCheck.state.soundCheck.holdProgress, 42);
unlock = liveSoundCheck.state;
const soundCheck = completePlayUnlockSoundCheck(unlock, {
  source: "microphone",
  detectedLevel: 72,
  random: () => 0,
  now: "2026-09-09T00:00:24.400Z"
});
assert.equal(soundCheck.applied, true);
assert.equal(soundCheck.state.soundCheck.phase, "confirmed");
assert.equal(soundCheck.state.soundCheck.comment, "Ótimo. Infelizmente, estão vivos.");
assert.equal(soundCheck.state.soundCheck.detectedLevel, 72);
assert.equal(soundCheck.state.progress, PLAY_UNLOCK_CONFIG.soundCheck.progressValue, "a prova sonora deve avançar 5%");
unlock = beginPlayUnlockHumanVerification(soundCheck.state, "2026-09-09T00:00:27.400Z");
assert.equal(unlock.status, PLAY_UNLOCK_STATES.HUMAN_VERIFICATION);
assert.equal(unlock.verificationTitleSequence, 1);
unlock = readyPlayUnlockAudience(unlock, "2026-09-09T00:00:24.000Z");
assert.equal(unlock.status, PLAY_UNLOCK_STATES.WAITING_FOR_AUDIENCE);
assert.equal(unlock.progress, PLAY_UNLOCK_CONFIG.soundCheck.progressValue);
const soundCheckSequence = unlock.soundCheck.sequence;
const restartedSoundCheck = restartPlayUnlockSoundCheck(unlock, "2026-09-09T00:00:25.000Z");
assert.equal(restartedSoundCheck.status, PLAY_UNLOCK_STATES.SOUND_CHECK);
assert.equal(restartedSoundCheck.soundCheck.phase, "listening");
assert.equal(restartedSoundCheck.soundCheck.sequence, soundCheckSequence + 1);
assert.equal(restartedSoundCheck.bootProgress, 100);
assert.equal(restartedSoundCheck.bootComplete, true);
assert.equal(restartedSoundCheck.progress, 0);

const firstAction = recordPlayUnlockAudienceAction(unlock, { label: "Palmas", progressId: "clap-once", progressValue: 4, externalInput: { sequenceId: "warmup-1" } });
assert.equal(firstAction.applied, true);
assert.equal(firstAction.state.progress, PLAY_UNLOCK_CONFIG.soundCheck.progressValue, "registrar a ação isoladamente não deve alterar a barra");
assert.equal(firstAction.state.status, PLAY_UNLOCK_STATES.WARMING_AUDIENCE);
const repeatedAction = recordPlayUnlockAudienceAction(firstAction.state, { label: "Palmas de novo", progressId: "clap-once", progressValue: 4, externalInput: { sequenceId: "warmup-2" } });
assert.equal(repeatedAction.applied, true);
assert.equal(repeatedAction.state.progress, PLAY_UNLOCK_CONFIG.soundCheck.progressValue, "repetir a fala sem avaliação não deve alterar a barra");
const increased = adjustPlayUnlockProgress(repeatedAction.state, 2, { label: "ação funcionou" });
assert.equal(increased.applied, true);
assert.equal(increased.state.progress, PLAY_UNLOCK_CONFIG.soundCheck.progressValue + 2);
assert.equal(increased.state.lastIncreaseAction, "ação funcionou");
assert.equal(adjustPlayUnlockProgress(increased.state, -2).reason, "ACTION_ALREADY_EVALUATED", "cada ação aceita somente uma avaliação");
const nextAction = recordPlayUnlockAudienceAction(increased.state, { label: "Silêncio", progressId: "silence-once", progressValue: 2, externalInput: { sequenceId: "warmup-3" } });
const decreased = adjustPlayUnlockProgress(nextAction.state, -2, { label: "ação falhou" });
assert.equal(decreased.state.progress, PLAY_UNLOCK_CONFIG.soundCheck.progressValue);
assert.equal(decreased.state.lastIncreaseAction, "ação funcionou", "redução não substitui a última ação que aumentou");
const almostComplete = recordPlayUnlockAudienceAction({ ...decreased.state, progress: 98 }, { label: "Coro", progressId: "choir-once", progressValue: 10, externalInput: { sequenceId: "warmup-4" } });
const capped = adjustPlayUnlockProgress(almostComplete.state, 10, { label: "quase completo" });
assert.equal(capped.state.progress, PLAY_UNLOCK_CONFIG.preFinalProgressLimit, "ações físicas devem parar em 99% antes da última mala");
const queuedAction = recordPlayUnlockAudienceAction({ ...decreased.state, progress: 80 }, { label: "Som", progressId: "sound-once", progressValue: 7, externalInput: { sequenceId: "warmup-5" } });
const prepared = preparePlayUnlockProgress(queuedAction.state, 7, { now: "2026-09-09T00:00:30.000Z" });
assert.equal(prepared.state.progress, 80, "o feedback técnico deve preceder a atualização da barra");
assert.match(prepared.state.technicalFeedback, /DETECTADA|RECEBIDA|REGISTRADO|ACEITÁVEL|AUMENTANDO|COMPATÍVEL|VÁLIDA|PROVÁVEL|ACEITA|ANDAMENTO/);
const committed = commitPlayUnlockProgress(prepared.state, "2026-09-09T00:00:31.000Z");
assert.equal(committed.state.progress, 87);
const completed = completePlayUnlock(capped.state, { source: "suitcases-finished" });
assert.equal(completed.status, PLAY_UNLOCK_STATES.UNLOCKED);
assert.equal(completed.progress, 100);
assert.equal(completed.onPlayUnlocked.name, "onPlayUnlocked");
assert.equal(completed.onPlayUnlocked.source, "suitcases-finished");
assert.equal(createInitialPlayUnlockState().scoredActionIds.length, 0, "reinício deve limpar ações contabilizadas");

assert.throws(
  () => assertBotCannotNavigateExternal({ source: "agent", target: "https://instagram.com/test" }),
  /BOT_EXTERNAL_NAVIGATION_BLOCKED/
);
assert.doesNotThrow(() => assertBotCannotNavigateExternal({ source: "operator", target: "https://instagram.com/test" }));
assert.equal(blockedAutonomousInstagramResult().code, "BOT_EXTERNAL_NAVIGATION_BLOCKED");
assert.deepEqual(controllerNavigationSurfaces.map((surface) => surface.menuLabel), ["Principal", "Sound Control", "Operator", "modelo-3D", "lava-lamps", "Referências", "TARÔ", "Treino", "treino-ao-vivo", "pós-demo"]);
assert.equal((await executeAutonomousInstagramTool({ name: "instagram_open_profile", args: { username: "test" } })).code, "BOT_EXTERNAL_NAVIGATION_BLOCKED");

const research = updateResearchSettings(createInitialResearchState(), { autonomousInstagramEnabled: true });
assert.equal(research.autonomousInstagramEnabled, false, "o modelo não pode reativar Instagram autônomo");
assert.equal(getResearchTools({ research }).some((tool) => tool.name.startsWith("instagram_")), false);

const sceneZeroRoute = fs.readFileSync(new URL("../app/api/scene-zero/route.js", import.meta.url), "utf8");
const audienceWarmupRoute = fs.readFileSync(new URL("../app/api/audience-warmup/route.js", import.meta.url), "utf8");
const showStateSource = fs.readFileSync(new URL("../lib/showState.js", import.meta.url), "utf8");
const robotSoundEngineSource = fs.readFileSync(new URL("../lib/robot-sound/RobotSoundEngine.js", import.meta.url), "utf8");
const sceneZeroProjection = fs.readFileSync(new URL("../components/SceneZeroProjectionLayer.js", import.meta.url), "utf8");
const chatStyles = fs.readFileSync(new URL("../components/Chat.module.css", import.meta.url), "utf8");
const sceneZeroController = fs.readFileSync(new URL("../components/SceneZeroController.js", import.meta.url), "utf8");
const audienceWarmupController = fs.readFileSync(new URL("../components/AudienceWarmupController.js", import.meta.url), "utf8");
const chatProjection = fs.readFileSync(new URL("../components/Chat.js", import.meta.url), "utf8");
const controllerSurface = fs.readFileSync(new URL("../components/ControllerSurface.js", import.meta.url), "utf8");
const suitcaseGameSource = fs.readFileSync(new URL("../lib/scene-zero/suitcaseGame.js", import.meta.url), "utf8");
const participantResearchCalls = sceneZeroRoute.match(/researchCurrentSceneZeroParticipant\(\)/g) || [];
assert.equal(participantResearchCalls.length, 2, "pesquisa de participante deve existir apenas na declaração e no handler manual");
assert.match(sceneZeroRoute, /action === "suitcase-research-person"/);
assert.match(sceneZeroRoute, /action === "suitcase-finish"/);
assert.doesNotMatch(sceneZeroRoute, /const researchPromise = researchCurrentSceneZeroParticipant/);
assert.match(audienceWarmupRoute, /body\.action === "unlock-boot"[\s\S]*refreshSceneZeroLocalContext\(\)/, "BOOT deve colher contexto atual");
assert.doesNotMatch(audienceWarmupRoute, /generateAudienceWarmupSurprise/, "a biblioteca configurada deve ser a fonte de verdade do SURPREENDA-ME");
assert.match(showStateSource, /step\.kind === "count" && nextStep\?\.kind === "reaction"/, "último segundo deve avançar automaticamente para a reação");
assert.match(showStateSource, /action === "minigame-draw"/);
assert.doesNotMatch(showStateSource, /action === "minigame-tapao-swap"/, "nenhuma ação pode criar uma troca para segundo turno");
assert.match(
  showStateSource,
  /action === "surprise"\) \{\s*const reaction = reactThenDrawAudienceWarmupPrompt\(current\.intensity\);/,
  "SORTEAR deve começar por uma reação à pergunta anterior"
);
assert.match(showStateSource, /pending\.kind === "draw-and-publish"[\s\S]*drawAudienceWarmupSelection[\s\S]*publishSelectedAudienceWarmupPrompt\(prompt\)/, "depois da reação, SORTEAR deve escolher e disparar a próxima pergunta");
assert.match(showStateSource, /currentResponse[\s\S]*REGISTRE A RESPOSTA DESTA PERGUNTA ANTES DE SORTEAR/, "SORTEAR deve exigir o resultado contextual da pergunta atual");
assert.doesNotMatch(
  audienceWarmupController,
  /disabled=\{[^}]*currentResponse\?\.promptId/,
  "SORTEAR não deve parecer quebrado antes do registro; o backend deve explicar a resposta obrigatória"
);
assert.match(showStateSource, /responseHistory:[\s\S]*promptId !== promptId/, "a resposta observada deve ser salva por pergunta");
assert.doesNotMatch(showStateSource, /startAudienceWarmupMinigameCountdown/, "minigame deve iniciar sem pré-contagem");
assert.match(showStateSource, /pending\.kind === "questions-start"[\s\S]*launchRequiredAudienceWarmupQuestion\(\)/, "o fim dos combinados deve abrir a rodada de perguntas");
assert.match(showStateSource, /lines: AUDIENCE_WARMUP_AGREEMENTS,[\s\S]*completionKind: "questions-start"[\s\S]*sourcePrefix: "audience-warmup-agreements"/, "os combinados devem terminar antes de liberar a ação obrigatória");
assert.match(showStateSource, /status: waitForTypingBeforeTimer \? "awaiting_message" : "running"/, "ações configuradas para aguardar o typewriter não podem iniciar o timer ao publicar a frase");
assert.match(showStateSource, /completionKind: "first-provocation",[\s\S]*waitForTypingBeforeTimer: true/, "a ação de mortos deve aguardar o fim do typewriter antes de armar o timer");
assert.match(showStateSource, /prepareRequiredAudienceWarmupTimer[\s\S]*"required-action-start"[\s\S]*AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS/, "o fim da digitação deve preparar a pausa antes do timer");
assert.match(showStateSource, /pending\.kind === "required-action-start"[\s\S]*status: "running"[\s\S]*completeAudienceWarmupTimedAction/, "o timer da ação obrigatória deve começar somente depois da pausa");
assert.match(chatProjection, /audienceWarmup\?\.actionTimer\?\.status === "awaiting_message"[\s\S]*audienceWarmup\.actionTimer\.messageId[\s\S]*notifySceneZeroMessageTyped/, "o chatbot deve confirmar o fim da frase obrigatória pelo reconhecimento de typewriter existente");
assert.doesNotMatch(chatProjection, /Escolhas para começar/);
assert.doesNotMatch(audienceWarmupController, /Escolha para começar/);
assert.match(chatProjection, /audience-warmup-agreements:attention[^]*robotSoundEngine\.attention\(\)/, "a primeira frase deve disparar o sinal duplo de atenção quando terminar de escrever");
assert.doesNotMatch(chatProjection, /audience-warmup-agreements:look-at-screen[^]*robotSoundEngine\.attention\(\)/, "a segunda frase não deve repetir o sinal de atenção");
assert.match(showStateSource, /function publishAudienceWarmupSilentStep[\s\S]*state\.publicMessage = null[\s\S]*kind: "silent"/, "as pausas silenciosas devem limpar a fala e manter somente o cursor");
assert.match(robotSoundEngineSource, /attention\(\{ localOnly = false \} = \{\}\)[\s\S]*playAttentionPhrase\(\)[\s\S]*ATTENTION_REPEAT_DELAY_MS/, "todo sinal de atenção deve repetir sua frase sonora");
assert.match(chatProjection, /warmupSilentCursor[\s\S]*Cursor de espera da Caixa Preta[\s\S]*replyCursor/, "as etapas silenciosas devem projetar o cursor piscando");
assert.match(chatProjection, /audience-warmup-agreements:failure[\s\S]*robotSoundEngine\.error\(\)/, "a demonstração de erro deve usar o som de falha existente");
assert.match(showStateSource, /durationSeconds \* 1000[\s\S]*lockUntilDue: !silentStep \|\| durationSeconds > 0/, "cada fala deve terminar antes de liberar o próximo avanço e o timer deve durar os cinco segundos completos");
assert.match(showStateSource, /action === "agreements-start-choice"[\s\S]*status: "selected"[\s\S]*current\.manualMode[\s\S]*"start-choice-comment"[\s\S]*scheduleAudienceWarmupStartChoiceComment\(\)/, "START e GAME OVER devem registrar a seleção e separar o comentário no modo manual");
assert.match(showStateSource, /scheduleAudienceWarmupStartChoiceComment[\s\S]*AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS|AUDIENCE_WARMUP_START_CHOICE_CONFIRMATION_MS[\s\S]*scheduleAudienceWarmupStartChoiceComment/, "a escolha deve permanecer visível durante a animação de confirmação");
assert.match(showStateSource, /publishAudienceWarmupStartChoiceComment[\s\S]*"questions-start"[\s\S]*lockUntilDue: true/, "o comentário da escolha deve terminar antes de liberar a primeira ação");
assert.match(showStateSource, /prepareRequiredAudienceWarmupTimer[\s\S]*manualMode \? 0 : AUDIENCE_WARMUP_REQUIRED_TIMER_DELAY_MS[\s\S]*lockUntilDue: !manualMode/, "no manual, terminar a fala deve somente liberar a etapa separada do timer");
assert.match(robotSoundEngineSource, /gameOver\(\{ localOnly = false \} = \{\}\)[\s\S]*relayEffect\("game-over"\)[\s\S]*kind: "game-over"/, "GAME OVER deve ter efeito sonoro dedicado e transportável");
assert.match(showStateSource, /completionKind: "first-provocation"/, "a ação de mortos deve preparar a primeira provocação");
assert.match(showStateSource, /AUDIENCE_WARMUP_REQUIRED_ACKNOWLEDGEMENT[\s\S]*"first-provocation"/, "o fim da ação obrigatória deve reconhecer a obediência e continuar");
assert.match(showStateSource, /launchFirstAudienceWarmupProvocation\(\)[\s\S]*AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY[\s\S]*publishSelectedAudienceWarmupPrompt\(prompt\)/, "a primeira pergunta deve ser sorteada e disparada na intensidade 4");
assert.match(showStateSource, /addMessage\("assistant", PLAY_UNLOCK_CONFIG\.questionsIntroduction, "audience-warmup-introduction"\)/, "o chatbot deve introduzir a série de perguntas depois dos decibéis");
assert.match(showStateSource, /action === "questions-complete"[\s\S]*startAudienceWarmupBriefing\(\{ includeResultsComment: true \}\)/, "o fim das perguntas deve comentar os resultados antes do mini game");
assert.match(showStateSource, /audienceWarmupMinigameResultComment\(current\.selectedId, \{ skipped \}\)/, "o fim do mini game deve publicar um comentário específico sobre o resultado");
assert.match(showStateSource, /publishAudienceWarmupSystemSequence\(transition, "warmup-complete"\)/, "o mini game deve encerrar o aquecimento sem voltar às perguntas");
assert.match(showStateSource, /action === "manual-next"[\s\S]*executeAudienceWarmupAdvance\(\)/, "NEXT manual deve consumir um único avanço pendente");
assert.match(showStateSource, /action === "primary-next"[\s\S]*current\.pendingAdvance[\s\S]*executeAudienceWarmupAdvance\(\)/, "seta deve consumir primeiro o avanço pendente");
assert.match(showStateSource, /action === "primary-next"[\s\S]*current\.phase === "questions"[\s\S]*reactThenDrawAudienceWarmupPrompt\(AUDIENCE_WARMUP_FIRST_QUESTION_INTENSITY\)/, "seta deve sortear perguntas na intensidade 4 por padrão");
assert.match(showStateSource, /current\.sequence\?\.completionKind === "first-provocation"[\s\S]*completeAudienceWarmupTimedAction\(\)[\s\S]*executeAudienceWarmupAdvance\(\)/, "seta deve concluir a ação de mortos e encaminhar a primeira provocação no modo manual");
assert.match(sceneZeroController, /\["ArrowRight", (?:"ArrowLeft", )?"ArrowUp", "ArrowDown"\]\.includes\(event\.key\)[\s\S]*warmupAction\(action\)/, "seta direita deve controlar o avanço e cima/baixo as respostas, permitindo também a tecla de retorno");
assert.match(sceneZeroController, /event\.key === "ArrowUp" \? "many" : "few"[\s\S]*warmupAction\("record-response", option\)/, "seta para cima registra MUITOS e seta para baixo registra POUCOS");
assert.match(sceneZeroController, /spacePressed[\s\S]*"questions-complete"[\s\S]*"minigame-draw"[\s\S]*"minigame-end"[\s\S]*warmupAction\(action\)/, "espaço encerra perguntas, sorteia o jogo após o briefing e encerra o mini game");
assert.match(sceneZeroController, /\[\.\.\.responseOptions\]\.reverse\(\)\.map/, "POUCOS deve ficar abaixo de MUITOS");
assert.match(sceneZeroController, /bootStatus === "STANDBY"[\s\S]*"unlock-boot"/, "seta direita deve iniciar a BIOS");
assert.match(sceneZeroController, /bootStatus === "BOOTING"[\s\S]*"unlock-advance-boot"/, "seta direita deve avançar a BIOS");
assert.match(sceneZeroController, /bootStatus === "BOOT_FAILED"[\s\S]*"unlock-end-bios"/, "seta direita deve encerrar a BIOS parada em 78%");
assert.match(sceneZeroController, /event\.key === "ArrowLeft"[\s\S]*"unlock-rewind-boot"/, "seta esquerda deve voltar um passo da BIOS");
assert.match(sceneZeroController, /stage === "suitcases"[\s\S]*"set-stage"[\s\S]*stage: "participant"/, "seta esquerda deve voltar das malas ao participante");
assert.match(sceneZeroController, /stage === "participant"[\s\S]*"return-to-warmup"/, "seta esquerda deve voltar do participante ao aquecimento");
assert.match(showStateSource, /action === "rewind-boot"[\s\S]*bootPaused: true/, "retrocesso da BIOS deve cancelar o temporizador e pausar");
assert.match(showStateSource, /pending\.kind === "reaction-resume"[\s\S]*continuation\.dueAt/, "reação automática deve retomar a continuação no instante original");
assert.match(sceneZeroController, /minigame\?\.status === "ready_for_draw"[\s\S]*"minigame-draw"/, "seta direita deve sortear o jogo depois do briefing");
assert.match(sceneZeroProjection, /status === PLAY_UNLOCK_STATES\.HUMAN_VERIFICATION && PLAY_UNLOCK_CONFIG\.verificationTitle/, "verificação sem título deve deixar a fala visível sob o HUD");
assert.doesNotMatch(sceneZeroProjection, /TURNO [12]|SEGUNDO TURNO|TURNO ÚNICO/, "nenhum minigame de turno único precisa de número de turno na projeção");
assert.match(chatStyles, /\.chatPane:not\(\.chatPaneQuadrants\):has\(\[data-unlock-hud\]\) \.publicStage\s*\{\s*padding-top:/, "projeção principal deve reservar espaço para a barra sem cobrir a fala");
assert.match(sceneZeroController, /minigame\?\.status === "paused"[\s\S]*"minigame-resume"[\s\S]*minigame\?\.status === "ready"[\s\S]*"minigame-start"/, "seta direita deve retomar o jogo pausado e iniciar o turno pronto");
assert.match(sceneZeroController, /stage === "idle" && snapshot\.audienceWarmup\?\.phase === "complete"[\s\S]*sceneAction\("set-stage", \{ stage: "participant" \}\)/, "seta direita deve ir do aquecimento concluído à seleção de participante");
assert.match(sceneZeroController, /stage === "participant"[\s\S]*participantStatus === "selected"[\s\S]*"participant-continue"[\s\S]*participantStatus !== "complete"[\s\S]*sceneAction\("set-stage", \{ stage: "suitcases" \}\)/, "seta direita deve fechar o nome no manual e esperar as falas antes de abrir o jogo das malas");
assert.match(chatProjection, /"scene-zero-suitcase-choice"/, "a explicação da mala deve avisar quando terminar de digitar");
assert.match(sceneZeroRoute, /message\?\.source === "scene-zero-suitcase-choice"[\s\S]*markSuitcaseChoiceReady\(message\.id\)/, "o sorteio não pode começar no mesmo instante do fim da fala");
assert.match(sceneZeroRoute, /scene-zero-suitcase-briefing:[\s\S]*completeSuitcaseFlowMessage\(message\.id\)/, "cada tela da explicação inicial deve avisar quando terminar de digitar");
assert.match(showStateSource, /action === "suitcase-choice-briefing-ready"[\s\S]*status: "briefing_ready"/, "o modo manual deve aguardar a seta entre as duas telas da explicação");
assert.match(sceneZeroController, /choiceStatus === "briefing_ready"[\s\S]*"suitcase-briefing-continue"/, "a seta direita deve abrir a segunda tela da explicação");
assert.match(sceneZeroRoute, /SUITCASE_CHOICE_READING_HOLD_MS = 2000[\s\S]*function queueAutomaticSuitcaseChoice/, "modo automático deve manter dois segundos de leitura após o texto");
assert.match(sceneZeroRoute, /SUITCASE_INSTRUCTION_READING_HOLD_MS = 2000[\s\S]*suitcase-content-instruction-ready/, "as falas internas da mala devem esperar dois segundos no automático e a seta no manual");
assert.match(sceneZeroRoute, /snapshot\.audienceWarmup\?\.manualMode[\s\S]*queueAutomaticSuitcaseChoice\(messageId, 1000\)/, "modo manual não pode sortear a mala sozinho");
assert.match(sceneZeroController, /stage === "suitcases"[\s\S]*choiceStatus === "ready"[\s\S]*"suitcase-choice-continue"[\s\S]*sceneAction\(action\)/, "seta direita deve iniciar a escolha depois da explicação");
assert.match(sceneZeroController, /game\?\.cuePhase === "selected"[\s\S]*"suitcase-cue-open"[\s\S]*game\?\.cuePhase === "open"[\s\S]*"suitcase-cue-continue"/, "modo manual deve pedir uma seta para ABRA A MALA e outra para a etapa seguinte");
assert.match(sceneZeroController, /selectionSequence: game\.suitcaseSelectionSequence/, "a seta deve identificar a mala sorteada antes de confirmar o próximo passo");
assert.match(showStateSource, /suitcaseGame\.cuePhase = state\.audienceWarmup\.manualMode \? "drawing" : "automatic"/, "apenas o modo manual deve pausar a indicação da mala");
assert.match(showStateSource, /Number\(payload\.selectionSequence\) !== suitcaseGame\.suitcaseSelectionSequence/, "uma seta antiga não pode avançar outra mala");
assert.match(sceneZeroRoute, /if \(suitcaseGame\.cuePhase === "drawing"\)[\s\S]*SCENE_ZERO_SUITCASE_ROULETTE_DURATION_MS[\s\S]*startSelectedSuitcaseContent\(suitcaseGame\)/, "o conteúdo da mala não deve iniciar antes da confirmação manual");
assert.match(sceneZeroProjection, /manualSuitcaseCue[\s\S]*suitcaseCuePhase === "open" \? "ABRA A MALA"/, "ABRA A MALA só deve aparecer após a primeira seta manual");
assert.match(sceneZeroController, /game\?\.currentSuitcase === 2 && game\.gincana\?\.currentTask && game\.gincana\?\.timer\?\.status === "idle"[\s\S]*"gincana-timer-start"/, "seta direita deve iniciar o desafio da Mala 2 quando ainda não começou");
assert.match(sceneZeroController, /game\?\.currentSuitcase === 1 && game\.hangman\?\.status === "ready"[\s\S]*nextSceneZeroSuitcase\(game\)[\s\S]*"suitcase-next"/, "seta direita deve esperar a instrução da forca e depois seguir para a próxima mala");
assert.match(showStateSource, /action === "suitcase-choice-ready"[\s\S]*"suitcase-choice-start"[\s\S]*suitcaseGame\.choice\.messageId !== payload\.messageId/, "transição da mala deve estar vinculada à fala certa");
assert.match(showStateSource, /action === "minigame-pause"[\s\S]*pendingAdvance: null[\s\S]*message = "MINIGAME PAUSADO"/, "pausar deve remover o antigo fim de cronômetro pendente");
const controllerMicrophone = fs.readFileSync(new URL("../lib/controllerMicrophone.js", import.meta.url), "utf8");
assert.equal((controllerMicrophone.match(/getUserMedia\(/g) || []).length, 1, "a captura deve usar a sessão compartilhada dos controllers");
assert.doesNotMatch(controllerMicrophone, /echoCancellation:\s*false/, "a captura não pode desativar o cancelamento do áudio do próprio bot");
assert.doesNotMatch(sceneZeroController, /ignoreMicrophoneUntil/, "a fala do bot não pode interromper a leitura do microfone");
assert.doesNotMatch(sceneZeroProjection, /getUserMedia\(/, "a projeção nunca deve solicitar permissão de microfone");
assert.match(showStateSource, /action === "sound-check-level"[\s\S]*updatePlayUnlockSoundCheckLevel/, "o controller deve transmitir somente o nível sonoro pelo estado compartilhado");
assert.match(sceneZeroProjection, /SORTEANDO TESTE/);
assert.match(sceneZeroProjection, /participantSelection\.status === "preparing"[\s\S]*\/pensando/, "a projeção deve sinalizar enquanto prepara a seleção do participante");
assert.match(sceneZeroProjection, /className=\{styles\.thinkingDots\}/, "a projeção deve manter as reticências animadas enquanto pensa");
assert.doesNotMatch(sceneZeroProjection, /<span>TEMPO<\/span>/, "o cronômetro fixo deve projetar somente o número");
assert.doesNotMatch(sceneZeroProjection, /: "EM CURSO"/, "o cronômetro fixo não deve repetir EM CURSO");
assert.doesNotMatch(sceneZeroProjection, />10 SEGUNDOS</, "contagem do participante não deve repetir a duração por escrito");
assert.doesNotMatch(sceneZeroProjection, />5 SEGUNDOS</, "a nova contagem do participante deve continuar projetando somente o número");
assert.match(sceneZeroProjection, /suitcaseCueFrame\.phase === "reveal" \? "ABRA A MALA"/, "revelação deve mandar abrir a mala indicada");
assert.doesNotMatch(sceneZeroProjection, /warmupReactionOverlay/, "comentários do aquecimento devem usar a fala verde do chatbot");
assert.match(sceneZeroProjection, /allVisibleMorelLines\.slice\(-10\)/, "BIOS final deve acompanhar as linhas mais recentes");
// Success/error behavior and deduplication are covered by scene-zero-suitcase-sounds-browser-test.js.
assert.match(sceneZeroProjection, /import \{ sceneZeroSuitcaseResultSounds \} from "@\/lib\/scene-zero\/suitcaseSounds"/, "a projeção deve usar os resultados sonoros compartilhados das malas");
assert.match(sceneZeroProjection, /for \(const sound of sceneZeroSuitcaseResultSounds\(sceneZero\)\)[\s\S]*robotSoundEngine\[sound\.effect\]\(\)/, "a projeção deve disparar o efeito indicado pelo resultado compartilhado");
assert.match(sceneZeroProjection, /robotSoundEngine\.rouletteTick/, "sorteios devem disparar som sincronizado");
assert.match(sceneZeroProjection, /robotSoundEngine\.hangmanPulse/, "a forca deve manter uma trilha procedural discreta");
assert.match(sceneZeroProjection, /errorCount > previous\.errorCount[\s\S]*robotSoundEngine\.impact\(\)/, "cada erro da forca deve disparar o impacto sonoro existente");
assert.match(chatProjection, /else if \(isSceneZeroSuitcaseResultMessage\(message\)\) \{\s*(?:\/\/[^\n]*\s*)*\}/, "o fim da digitação não deve repetir o resultado sonoro já disparado pela projeção");
assert.doesNotMatch(sceneZeroProjection, /hangman\.flightState|ESTÁVEL/, "a projeção da forca não deve exibir estados textuais");
assert.match(sceneZeroProjection, /hangmanErrors\$\{Math\.min\(4, Number\(hangman\.errorCount\)/, "a gravidade da forca deve continuar vinculada ao número de erros");
assert.equal((sceneZeroProjection.match(/data-scene-zero-timer/g) || []).length, 1, "todos os fluxos devem compartilhar um único temporizador projetado");
assert.match(sceneZeroProjection, /fixedTimer(?: && timerCountdownStarted\(fixedTimer\.timer, now\))? \? <SceneZeroTimerReadout/, "o temporizador deve ser ancorado uma única vez no quadrante auxiliar");
assert.match(chatProjection, /!quadrantLayout \? <AudienceWarmupTimer/, "o videomapping não deve repetir o temporizador junto à fala do chatbot");
assert.match(suitcaseGameSource, /SCENE_ZERO_SUITCASE_GAME_EXPLANATION = "O jogo é simples:[\s\S]*Vou escolher uma mala agora\."/, "a primeira tela deve conter somente a explicação geral das malas");
assert.match(suitcaseGameSource, /SCENE_ZERO_SUITCASE_LIGHTING_CUE = ['`]Ricardinho,[\s\S]*luz aí[\s\S]*"claro"[\s\S]*trocadilho/, "a segunda tela deve conter a deixa sarcástica da luz");
assert.match(suitcaseGameSource, /number === 2[\s\S]*game-explanation[\s\S]*lighting-cue/, "a explicação e a deixa da luz devem ser duas etapas ordenadas");
assert.match(sceneZeroRoute, /SCENE_ZERO_NEXT_SUITCASE_COMMENTS\[Number\(suitcaseNumber\)\]/, "os sorteios seguintes devem usar falas curtas e específicas");
assert.doesNotMatch(sceneZeroRoute, /Vou indicar outra mala\. Quando o número aparecer/, "a explicação longa não deve se repetir a cada mala");
assert.match(sceneZeroRoute, /SCENE_ZERO_HANGMAN_INSTRUCTION[\s\S]*scene-zero-hangman-instruction[\s\S]*hangman-start/, "a forca deve pedir a letra em voz alta antes de iniciar");
assert.match(showStateSource, /SCENE_ZERO_GINCANA_SUCCESS_INSTRUCTION[\s\S]*scene-zero-gincana-result:\$\{effect\}/, "o resultado da chave deve voltar ao chatbot sem instrução sobre objetos da plateia");
assert.match(showStateSource, /scene-zero-gincana-result:\$\{effect\}[\s\S]*scene-zero-hangman-result:\$\{effect\}/, "os resultados das malas devem carregar o efeito visual de acerto ou erro");
assert.match(showStateSource, /scene-zero-gincana-retry:failure/, "a falha da Mala 2 deve anunciar uma nova chance no chatbot");
assert.match(showStateSource, /completeSceneZeroMessageTyping[\s\S]*completeSceneZeroGincanaRetryMessage[\s\S]*holdSceneZeroGincanaRetryForOperator[\s\S]*status: "ready"/, "a Mala 2 deve parar depois da fala sarcástica no modo manual");
assert.match(showStateSource, /action === "gincana-retry-start"[\s\S]*startSceneZeroGincanaRetry/, "a repetição da Mala 2 deve ter um avanço manual explícito");
assert.match(sceneZeroRoute, /retryingCurrentSuitcase[\s\S]*A MALA ATUAL PRECISA SER CONCLUÍDA/, "uma falha não deve liberar outro sorteio enquanto a mala reinicia");
assert.match(showStateSource, /scene-zero-hangman-retry:failure/, "a falha da forca deve usar o visual vermelho existente");
assert.match(showStateSource, /completeSceneZeroMessageTyping[\s\S]*completeSceneZeroHangmanRetryMessage[\s\S]*holdSceneZeroHangmanRetryForOperator[\s\S]*status: "ready"/, "a chance extra da forca deve parar depois da fala sarcástica no modo manual");
assert.match(showStateSource, /action === "hangman-retry-start"[\s\S]*startSceneZeroHangmanRetry/, "a repetição da forca deve ter um avanço manual explícito");
assert.match(showStateSource, /addMessage\("assistant", "VALENDO!", "scene-zero-gincana-start"\)/, "o início do cronômetro da Mala 2 deve publicar VALENDO");
assert.match(sceneZeroProjection, /audios%2Fuba-hey\.mp3[\s\S]*robotSoundEngine\.gameStart\(\)/, "a Mala 2 deve tocar a música e o som de partida quando o cronômetro começar");
assert.match(chatProjection, /gameOutcomeEffect[\s\S]*publicMessage\?\.source\?\.endsWith\(":success"\)[\s\S]*publicMessage\?\.source\?\.endsWith\(":failure"\)/, "o chatbot deve reutilizar o visual dos combinados nos resultados dos jogos");
assert.match(showStateSource, /timeoutSceneZeroHangman\(currentHangman\)[\s\S]*announceSceneZeroHangmanRetry\(timedOut\)/, "o fim automático da forca deve voltar como sarcasmo antes dos 30 segundos extras");
assert.match(sceneZeroRoute, /scheduleHangmanStart[\s\S]*controlSceneZero\("hangman-start"/, "a forca deve iniciar automaticamente");
assert.match(sceneZeroRoute, /FIM DO TUTORIAL|tutorialCompleteDurationMs/, "a Mala 3 deve terminar o tutorial antes do glitch");
assert.match(sceneZeroRoute, /parsed\.centro[\s\S]*centro da cena/, "o GPT deve criar um chamado nominal ao centro da cena");
assert.doesNotMatch(sceneZeroRoute, /postSelection: \[sequence\.centerInvitation, sequence\.gameExplanation\]/, "a seleção do participante não deve duplicar a explicação das malas");
assert.match(sceneZeroRoute, /startSuitcases\(\{ source: "scene-zero-operator", queueEvents: false \}\)/, "a Cena Zero não deve projetar o antigo ESCOLHA UMA MALA");
assert.match(sceneZeroRoute, /scope: "full-frame"/, "o glitch final deve ocupar todos os quadrantes");
assert.match(sceneZeroRoute, /controlDisplayBlackout\("all", true, \{ source: "scene-zero-final" \}\)/, "a BIOS final deve terminar em blackout global");
assert.doesNotMatch(controllerSurface, /ControllerBlackoutBar/, "a barra de abas de blackout não deve aparecer nos controllers");

console.log(`audience warmup tests passed (${AUDIENCE_WARMUP_PROMPTS.length} prompts)`);
