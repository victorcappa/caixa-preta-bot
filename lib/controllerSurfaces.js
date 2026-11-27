export const controllerSurfaceGroups = [
  {
    id: "cena-0",
    label: "CENA 0",
    name: "BOT / MALAS",
    order: 0
  },
  {
    id: "cena-1",
    label: "CENA 1",
    name: "QUEDA / EMERGÊNCIA",
    order: 1
  },
  {
    id: "cena-2",
    label: "CENA 2",
    name: "FORÇA G / BARALHO / TRANSIÇÕES",
    order: 2
  },
  {
    id: "cena-3",
    label: "CENA 3",
    name: "TEA FOR TWO / TRANSIÇÃO",
    order: 3
  },
  {
    id: "cena-4",
    label: "CENA 4",
    name: "PILOTO / VIDEOGAME",
    order: 4
  },
  {
    id: "camadas",
    label: "CAMADAS",
    name: "TECNOLOGIA × FLORESTA",
    order: 5
  },
  {
    id: "outros",
    label: "OUTROS",
    name: "UTILITÁRIOS",
    order: 6
  }
];

export const controllerSurfaces = [
  {
    id: "bot-malas",
    name: "CENA 0 — BOT / MALAS",
    shortName: "Bot / Malas",
    menuLabel: "Principal",
    label: "Bot / Malas",
    sceneNumber: "CENA 0",
    path: "/cena-0-controller",
    controller: "SceneZeroController",
    aliases: [],
    projectionPath: "/",
    groupId: "cena-0",
    order: 0
  },
  {
    id: "videomapping",
    name: "CENA 0 — VIDEOMAPPING / QUADRANTES",
    shortName: "Videomapping / Quadrantes",
    menuLabel: "Videomapping",
    label: "Videomapping / Quadrantes",
    sceneNumber: "CENA 0",
    path: "/videomapping-controller",
    controller: "SceneZeroController",
    aliases: [],
    projectionPath: "/videomapping",
    groupId: "cena-0",
    order: 1
  },
  {
    id: "queda-emergencia",
    name: "CENA 1 — QUEDA / EMERGÊNCIA",
    shortName: "Queda / Emergência",
    menuLabel: "Queda",
    label: "Queda / Emergência",
    sceneNumber: "CENA 1",
    path: "/queda-aviao-controller",
    controller: "QuedaAviaoController",
    aliases: ["/queda-aviao/debug"],
    projectionPath: "/queda-aviao",
    groupId: "cena-1",
    order: 0
  },
  {
    id: "forca-g-samples",
    name: "CENA 2A — FORÇA G / SAMPLES AUDIOVISUAIS",
    shortName: "Força G — Samples",
    menuLabel: "Sampler Força G",
    label: "Força G — Samples",
    sceneNumber: "CENA 2A",
    path: "/forca-g-samples-controller",
    controller: "ForcaGSamplerController",
    aliases: ["/forca-g-shaders-controller"],
    projectionPath: "/forca-g-samples",
    groupId: "cena-2",
    order: 0
  },
  {
    id: "baralho-morbido",
    name: "CENA 2C — BARALHO MÓRBIDO",
    shortName: "Baralho Mórbido",
    menuLabel: "Baralho",
    label: "Baralho Mórbido",
    sceneNumber: "CENA 2C",
    path: "/baralho-morbido-controller",
    controller: "BaralhoMorbidoController",
    aliases: [],
    projectionPath: "/baralho-morbido",
    groupId: "cena-2",
    order: 2
  },
  {
    id: "transicao-psicodelica",
    name: "CENA 2D — TRANSIÇÃO PSICODÉLICA",
    shortName: "Transição Psicodélica",
    menuLabel: "Psicodélica",
    label: "Transição Psicodélica",
    path: "/transicao-psicodelica-controller",
    controller: "EditableCueController",
    aliases: [],
    sceneNumber: "CENA 2D",
    projectionPath: "/transicao-psicodelica",
    groupId: "cena-2",
    order: 3
  },
  {
    id: "tea-for-two",
    name: "CENA 3 — TEA FOR TWO / TRANSIÇÃO",
    shortName: "Tea For Two",
    menuLabel: "Tea For Two",
    label: "Tea For Two",
    path: "/tea-for-two-controller",
    controller: "EditableCueController",
    aliases: [],
    sceneNumber: "CENA 3",
    projectionPath: "/tea-for-two",
    groupId: "cena-3",
    order: 0
  },
  {
    id: "piloto-videogame",
    name: "CENA 4 — PILOTO / SONS DE VIDEOGAME",
    shortName: "Piloto / Videogame",
    menuLabel: "Piloto",
    label: "Piloto / Videogame",
    sceneNumber: "CENA 4",
    path: "/piloto-videogame-controller",
    controller: "EditableCueController",
    aliases: [],
    projectionPath: "/piloto-videogame",
    groupId: "cena-4",
    order: 0
  },
  {
    id: "tecnologia-floresta",
    name: "CAMADA — TECNOLOGIA × FLORESTA",
    shortName: "Tecnologia × Floresta",
    menuLabel: "Tec. / Floresta",
    label: "Tecnologia × Floresta",
    sceneNumber: "CAMADA",
    path: "/tecnologia-floresta-controller",
    controller: "EditableCueController",
    aliases: [],
    projectionPath: "/tecnologia-floresta",
    groupId: "camadas",
    order: 0
  },
  {
    id: "sound-control",
    name: "SOUND CONTROL — EFEITOS DO ROBÔ",
    shortName: "Sound Control",
    menuLabel: "Sound Control",
    label: "Sound Control",
    sceneNumber: "OUTROS",
    path: "/sound-control",
    controller: "SoundControlPanel",
    aliases: [],
    groupId: "outros",
    order: -2,
    autoNavigateProjection: false
  },
  {
    id: "operator",
    name: "OPERATOR — PARÂMETROS DO BOT",
    shortName: "Operator",
    menuLabel: "Operator",
    label: "Operator",
    sceneNumber: "OUTROS",
    path: "/operator",
    controller: "OperatorBotSettings",
    aliases: [],
    groupId: "outros",
    order: -1,
    autoNavigateProjection: false
  },
  {
    id: "modelo-3d",
    name: "MODELO 3D — IMAGEM E VÍDEO",
    shortName: "modelo-3D",
    menuLabel: "modelo-3D",
    label: "modelo-3D",
    sceneNumber: "OUTROS",
    path: "/modelo-3d",
    controller: "Model3DController",
    aliases: [],
    groupId: "outros",
    order: -.75,
    autoNavigateProjection: false
  },
  {
    id: "lava-lamps",
    name: "LAVA LAMPS — MATRIZ DO ACASO",
    shortName: "lava-lamps",
    menuLabel: "lava-lamps",
    label: "Lava lamps",
    sceneNumber: "OUTROS",
    path: "/lava-lamps",
    controller: "LavaLamps",
    aliases: [],
    groupId: "outros",
    order: -.6,
    autoNavigateProjection: false
  },
  {
    id: "referencias",
    name: "REFERÊNCIAS — MEMÓRIA EXPOSTA",
    shortName: "Referências",
    menuLabel: "Referências",
    label: "Referências",
    sceneNumber: "OUTROS",
    path: "/referencias",
    controller: "ReferenceArchive",
    aliases: [],
    groupId: "outros",
    order: -.5,
    autoNavigateProjection: false
  },
  {
    id: "glitch",
    name: "GLITCH GERAL",
    shortName: "Glitch Geral",
    menuLabel: "Glitch",
    label: "Glitch Geral",
    sceneNumber: "OUTROS",
    path: "/glitch-controller",
    controller: "GlitchController",
    aliases: [],
    groupId: "outros",
    order: 0
  },
  {
    id: "tarot-final",
    name: "TARÔ FINAL", shortName: "Tarô Final", menuLabel: "Tarô Final", label: "Tarô Final",
    sceneNumber: "OUTROS", path: "/taro-final/controle", controller: "TarotFinalControls", aliases: [], groupId: "outros", order: .6,
    autoNavigateProjection: false
  },
  {
    id: "tarot-training",
    name: "TARÔ / TREINAMENTO", shortName: "Tarô", menuLabel: "TARÔ", label: "Tarô",
    sceneNumber: "OUTROS", path: "/treinamento/controle", controller: "TarotControls", aliases: [], groupId: "outros", order: .5,
    autoNavigateProjection: false
  },
  {
    id: "treino",
    name: "TREINO",
    shortName: "Treino",
    menuLabel: "Treino",
    label: "Treino",
    sceneNumber: "OUTROS",
    path: "/treino",
    controller: "TrainingConsole",
    aliases: [],
    groupId: "outros",
    order: 1
  },
  {
    id: "treino-ao-vivo", name: "TREINO AO VIVO", shortName: "treino-ao-vivo", menuLabel: "treino-ao-vivo", label: "Treino ao vivo",
    sceneNumber: "OUTROS", path: "/treino-ao-vivo/controle", controller: "LiveTraining", aliases: [], groupId: "outros", order: 2,
    autoNavigateProjection: false
  },
  {
    id: "pos-demo", name: "PÓS-DEMO / ILHA FUTURA", shortName: "pós-demo", menuLabel: "pós-demo", label: "Pós-demo",
    sceneNumber: "OUTROS", path: "/pos-demo/controle", controller: "PostDemo", aliases: [], groupId: "outros", order: 3,
    projectionPath: "/pos-demo"
  }
];

export const sortedControllerSurfaces = [...controllerSurfaces].sort((a, b) => {
  const groupA = controllerSurfaceGroups.find((group) => group.id === a.groupId)?.order ?? 999;
  const groupB = controllerSurfaceGroups.find((group) => group.id === b.groupId)?.order ?? 999;

  if (groupA !== groupB) {
    return groupA - groupB;
  }

  return (a.order ?? 0) - (b.order ?? 0);
});

const CONTROLLER_NAVIGATION_IDS = ["bot-malas", "sound-control", "operator", "modelo-3d", "lava-lamps", "referencias", "tarot-training", "tarot-final", "treino", "treino-ao-vivo", "pos-demo"];

export const controllerNavigationSurfaces = CONTROLLER_NAVIGATION_IDS
  .map((id) => controllerSurfaces.find((surface) => surface.id === id))
  .filter(Boolean);

export function isControllerSurfaceActive(surface, pathname = "") {
  return surface.path === pathname || surface.aliases?.includes(pathname);
}

export function getControllerSurfaceGroups() {
  return controllerSurfaceGroups
    .map((group) => ({
      ...group,
      surfaces: sortedControllerSurfaces.filter((surface) => surface.groupId === group.id)
    }))
    .filter((group) => group.surfaces.length > 0);
}
