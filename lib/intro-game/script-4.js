import { INTRO3_BEATS } from "./script-3.js";
import { PILOT_STATS, GEOGRAPHER_STATS, LEVELS } from "./script.js";

// Current formatted Google Doc, read on 2026-11-26. The opening observation
// is explicitly excluded. Earlier routes keep their own editorial choices.
// Source and the handling of stage directions: assets/intro-game-4/source/.
const revised = sourceIndex => ({ ...INTRO3_BEATS.find(beat => beat.sourceIndex === sourceIndex) });

export const INTRO4_CHAPTERS = [
  "A ILHA", "ARCHIVES", "HABITANTES", "O PILOTO", "SELEÇÃO DE NÍVEL",
  "A GEÓGRAFA", "LEVEL 01 — START"
];

export const INTRO4_BEATS = [
  { ...revised(0), label: "BLACK BOX — WORLD 01 / DEMO VERSION" },
  revised(1),
  revised(2),
  revised(4),
  revised(5),
  { ...revised(6), label: "ARCHIVES", title: "ARQUIVO SONORO", audioVisual: true },
  { ...revised(7), label: "ARCHIVES", audioVisual: true },
  { ...revised(8), label: "ARCHIVES", audioVisual: true },
  { ...revised(10), label: "CHARACTERS" },
  { ...revised(11), label: "CHARACTERS", loadingMs: 1500 },
  { ...revised(13), title: "O PILOTO", panel: "pilot" },
  revised(14),
  revised(15),
  {
    chapter: 4, label: "PILOT — LEVEL SELECTION", title: "DEMO VERSION",
    art: "levels", panel: "levels", artCaption: "LEVEL SELECTION",
    text: "Os níveis 03 e 04 não estão disponíveis na versão demo."
  },
  { ...revised(20), chapter: 5 },
  { ...revised(21), chapter: 5 },
  {
    chapter: 6, label: "PILOT — LEVEL 01", title: "ALIEN HAND",
    art: "pilot", text: "", audio: "silent", hold: true,
    holdStatus: "AGUARDANDO A CENA",
    levelStart: {delayMs:1400,pressedMs:180,fadeMs:1200}
  }
];

export const INTRO4_STORY = {
  version: 4,
  beats: INTRO4_BEATS,
  chapters: INTRO4_CHAPTERS,
  pilotStats: PILOT_STATS,
  geographerStats: GEOGRAPHER_STATS,
  levels: LEVELS,
  autoStartDelayMs: 1000,
  boot: {text:"iniciando sistema",attentionIntervalMs:1000,attentionMs:2600,cursorMs:1000,typeMs:90,holdMs:500,loadingMs:2400,loadedHoldMs:600,clearMs:400,fadeMs:1400},
  startLabel: "START",
  startHint: "INICIANDO AUTOMATICAMENTE...",
  replayLabel: "REINICIAR",
  hiddenArt: ["title", "island"],
  splashTitle: "A ILHA",
  splashEyebrow: "BLACK BOX — WORLD 01 / DEMO VERSION"
};
