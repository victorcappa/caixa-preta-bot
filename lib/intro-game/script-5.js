import { GEOGRAPHER_STATS, LEVELS } from "./script.js";
import { INTRO3_BEATS } from "./script-3.js";
import { INTRO4_STORY } from "./script-4.js";

// Three independent videos. Earlier stories retain their text, audio and flow.
export const INTRO5_PILOT_STATS = [
  ["Condição", "Morto"], ["Histórico", "Acidente aéreo"],
  ["Memória", "Corrompida"], ["Estado corporal", "Instável"]
];
const tableDuration = stats => stats.flat().join("").length * 60 + 4200;
const levelStart = { delayMs: 3000, pressedMs: 180, fadeMs: 1200 };
const level = (number, title) => ({
  chapter: 0, label: `LEVEL 0${number} / 04`, title,
  art: "pilot", text: "", audio: "silent", hold: true,
  levelNumber: number, levelStart, durationMs: 5000
});
const common = {
  version: 5, skipSplash: true, autoStartDelayMs: 0,
  replayLabel: "REINICIAR", hiddenArt: ["title", "island"],
  pilotStats: INTRO5_PILOT_STATS, geographerStats: GEOGRAPHER_STATS,
  levels: [LEVELS[0], "ACROMATOPSIA", ...LEVELS.slice(2)]
};

export const INTRO5_STORY = {
  ...common,
  chapters: ["A VOZ PERMANECE", "TERRITÓRIO", "HABITANTES", "O PILOTO", "A GEÓGRAFA", "LEVEL 01 — START"],
  beats: [
    {
      chapter: 0, label: "ARCHIVES", title: "A VOZ PERMANECE", art: "archive",
      audioVisual: true, audio: "silent",
      text: "Para Thomas Edison, criador do fonógrafo, um dos seus principais usos era guardar o registro da voz dos que já morreram."
    },
    {
      chapter: 1, label: "", title: "carregando território: ilha", art: "terminal",
      text: "", audio: "silent",
      terminal: { ...INTRO4_STORY.boot, text: "carregando território: ilha" }
    },
    {
      chapter: 2, label: "CHARACTERS", title: "CARREGANDO PERSONAGENS...",
      art: "inhabitants", audio: "score", loading: true, loadingMs: 1500,
      text: "Eles repetem seus gestos sem saber a que mundo pertencem."
    },
    {
      chapter: 3, label: "CHARACTER 01", title: "O PILOTO", art: "pilot",
      panel: "pilot", typedStats: true, text: "", durationMs: tableDuration(INTRO5_PILOT_STATS)
    },
    {
      chapter: 4, label: "CHARACTER 02", title: "A GEÓGRAFA", art: "geographer",
      panel: "geographer", typedStats: true, text: "", durationMs: tableDuration(GEOGRAPHER_STATS)
    },
    { ...level(1, "ALIEN HAND"), chapter: 5 }
  ]
};

export const INTRO5_ACROMATOPSIA_STORY = {
  ...common, chapters: ["LEVEL 02 — START"], beats: [level(2, "ACROMATOPSIA")]
};

const tea = INTRO3_BEATS.find(beat => beat.sourceIndex === 26);
const loop = INTRO3_BEATS.find(beat => beat.sourceIndex === 27);
export const INTRO5_DEMO_STORY = {
  ...common, chapters: ["DEMO VERSION", "TEA FOR TWO / AUDIO LOOP"],
  beats: [
    {
      chapter: 0, label: "PILOT — LEVEL SELECTION", title: "DEMO VERSION",
      art: "levels", panel: "levels", artCaption: "LEVEL SELECTION",
      audio: "silent",
      text: "Os níveis 03 e 04 não estão disponíveis na versão demo."
    },
    {
      chapter: 1, label: "BLACK BOX — WORLD 01", title: "Tea for Two",
      art: "finale", audioVisual: true, audio: "silent", loop: true,
      text: `${tea.text}\n${loop.text}`, hold: true,
      outro: { waitMs: 5000, fadeMs: 1200 },
      holdStatus: "AUDIO LOOP — ∞"
    }
  ]
};

export const INTRO5_ROUTES = {
  "/intro-game-5": INTRO5_STORY,
  "/intro-game-5/acromatopsia": INTRO5_ACROMATOPSIA_STORY,
  "/intro-game-5/demo": INTRO5_DEMO_STORY
};
