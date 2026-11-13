export const AUDIENCE_WARMUP_MINIGAME_INTRO = [
  "PERGUNTAS CONCLUÍDAS. AGORA, UM TESTE.",
  "FORMAR A DUPLA É SÓ PREPARAÇÃO. SÓ COMECEM QUANDO O TIMER COMEÇAR E O APITO SOAR.",
  "ESCOLHA A PESSOA AO SEU LADO E FORME UMA DUPLA.",
  "UM JOGO SERÁ SORTEADO.",
  "SIGAM AS INSTRUÇÕES."
];

export const AUDIENCE_WARMUP_MINIGAMES = [
  {
    id: "tapao",
    name: "TAPÃO",
    defaultDurationSeconds: 10,
    rules: [
      "TAPÃO.",
      "PREPAREM-SE. SÓ COMECEM QUANDO O TIMER COMEÇAR E O APITO SOAR.",
      "EM DUPLAS.",
      "UMA PESSOA: MÃOS POR BAIXO.",
      "A OUTRA: MÃOS POR CIMA.",
      "DURANTE O JOGO, QUEM ESTÁ EMBAIXO TENTA ACERTAR.",
      "DURANTE O JOGO, QUEM ESTÁ EM CIMA TENTA ESCAPAR.",
      "UM TURNO: 10 SEGUNDOS."
    ]
  },
  {
    id: "piscada",
    name: "PISCADA",
    defaultDurationSeconds: 20,
    rules: [
      "PISCADA.",
      "PREPAREM-SE. SÓ COMECEM QUANDO O TIMER COMEÇAR E O APITO SOAR.",
      "QUANDO COMEÇAR, OLHE NOS OLHOS DA SUA DUPLA.",
      "DURANTE O JOGO, NÃO DESVIE.",
      "DURANTE O JOGO, NÃO PISQUE.",
      "QUEM PISCAR PRIMEIRO PERDE.",
      "UM TURNO: 20 SEGUNDOS."
    ]
  },
  {
    id: "serinho",
    name: "SERINHO",
    defaultDurationSeconds: 20,
    rules: [
      "SERINHO.",
      "PREPAREM-SE. SÓ COMECEM QUANDO O TIMER COMEÇAR E O APITO SOAR.",
      "QUANDO COMEÇAR, OLHE PARA SUA DUPLA.",
      "DURANTE O JOGO, NÃO RIA.",
      "QUEM RIR PRIMEIRO PERDE.",
      "UM TURNO: 20 SEGUNDOS."
    ]
  }
];

export const AUDIENCE_WARMUP_MINIGAME_DRAW_DURATION_MS = 3200;
export const AUDIENCE_WARMUP_MINIGAME_REVEAL_DURATION_MS = 1800;
export const AUDIENCE_WARMUP_MINIGAME_STEP_DURATION_MS = 1700;
export const AUDIENCE_WARMUP_MINIGAME_PROGRESS_VALUE = 5;

export function getAudienceWarmupMinigame(id) {
  return AUDIENCE_WARMUP_MINIGAMES.find((game) => game.id === id) || null;
}
