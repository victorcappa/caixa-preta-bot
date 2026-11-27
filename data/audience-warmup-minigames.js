export const AUDIENCE_WARMUP_MINIGAME_INTRO = [
  "PERGUNTAS CONCLUÍDAS. AGORA, UM TESTE.",
  "ESCOLHA A PESSOA AO SEU LADO E FORME UMA DUPLA.",
  "UM JOGO SERÁ SORTEADO."
];

export const AUDIENCE_WARMUP_MINIGAMES = [
  {
    id: "tapao",
    name: "TAPÃO",
    defaultDurationSeconds: 10,
    rules: [
      "UMA PESSOA: MÃOS POR BAIXO. A OUTRA: POR CIMA.",
      "QUEM ESTÁ EMBAIXO TENTA ACERTAR AS MÃOS.",
      "QUEM ESTÁ EM CIMA TENTA ESCAPAR."
    ]
  },
  {
    id: "piscada",
    name: "PISCADA",
    defaultDurationSeconds: 20,
    rules: [
      "QUANDO COMEÇAR, OLHE NOS OLHOS DA SUA DUPLA, SEM DESVIAR.",
      "QUEM PISCAR PRIMEIRO PERDE."
    ]
  },
  {
    id: "serinho",
    name: "SERINHO",
    defaultDurationSeconds: 20,
    rules: [
      "QUANDO COMEÇAR, OLHE PARA SUA DUPLA.",
      "QUEM RIR PRIMEIRO PERDE."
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
