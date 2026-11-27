import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { createInitialAudienceWarmupState } from "../lib/audienceWarmup.js";
import { ROBOT_SOUND_DEFAULTS } from "../lib/robot-sound/state.js";
import { TIMER_START_DELAY_MS, timerStartTiming } from "../lib/timerStartCue.js";

// All APIs, realtime updates and media playback are simulated. This never resets a show.
const baseUrl = process.env.CAIXA_PRETA_URL || "http://localhost:3000";
let state = {
  revision: 1, sceneZero: createInitialSceneZeroState(),
  audienceWarmup: createInitialAudienceWarmupState(),
  publicMessage: null, conversation: [],
  robotSound: { ...ROBOT_SOUND_DEFAULTS, enabled: false },
  performance: { activities: [], events: [] }, projection: { windows: [] }
};
let attempt = 0;
const startedAt = () => new Date(Date.now() + attempt++).toISOString();
function timer(status, sequence, start = null, duration = 20) {
  return {
    status, sequence, startedAt: start, durationSeconds: duration, remainingSeconds: duration,
    endsAt: status === "running" ? new Date(Date.now() + duration * 1000).toISOString() : null
  };
}

const browser = await chromium.launch({ headless: true, args: ["--mute-audio"] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  context.setDefaultTimeout(15000);
  await context.addInitScript(() => {
    window.__timedGameWorkers = [];
    window.__timedGameSounds = { whistles: 0, musicPlays: 0 };
    window.__timedGameCountdowns = [];
    window.SharedWorker = class {
      constructor() {
        this.port = { postMessage() {}, close() {} };
        window.__timedGameWorkers.push(this);
      }
    };
    const positions = new WeakMap();
    const playing = new WeakMap();
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
      configurable: true,
      get() { return positions.get(this) || 0; },
      set(value) { positions.set(this, value); }
    });
    Object.defineProperty(HTMLMediaElement.prototype, "paused", {
      configurable: true, get() { return !playing.get(this); }
    });
    HTMLMediaElement.prototype.play = function play() {
      playing.set(this, true);
      if (this.getAttribute("src")?.includes("uba-hey")) window.__timedGameSounds.musicPlays += 1;
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function pause() { playing.set(this, false); };
  });
  await context.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    await route.fulfill({ json: pathname === "/api/state"
      ? state
      : { state, sceneZero: state.sceneZero, message: "SIMULAÇÃO" } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__caixaPretaRobotSoundEngine
    && window.__timedGameWorkers.some((worker) => worker.port.onmessage));
  await page.getByLabel("Cursor da Caixa Preta", { exact: true }).waitFor();
  await page.evaluate(() => {
    window.__caixaPretaRobotSoundEngine.whistle = () => { window.__timedGameSounds.whistles += 1; };
    window.__caixaPretaRobotSoundEngine.countdown = (value) => { window.__timedGameCountdowns.push(value); };
  });

  async function publish(change = () => {}) {
    change();
    state = { ...state, revision: state.revision + 1 };
    await page.evaluate((nextState) => {
      for (const worker of window.__timedGameWorkers) {
        worker.port.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: nextState } } });
      }
    }, state);
  }
  async function expectSounds(whistles, musicPlays, explanation) {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await page.evaluate(() => window.__timedGameSounds), { whistles, musicPlays }, explanation);
  }
  const music = page.locator('audio[src*="uba-hey"]');

  await publish(() => {
    state.audienceWarmup = {
      ...state.audienceWarmup, phase: "minigame",
      minigame: { ...state.audienceWarmup.minigame, selectedId: "piscada", status: "ready", round: 1 }
    };
  });
  await expectSounds(0, 0, "preparar o jogo não autoriza a largada");
  await publish(() => {
    state.audienceWarmup.minigame.status = "running";
    state.audienceWarmup.minigame.timer = timer("running", 1, startedAt());
  });
  await expectSounds(1, 0, "o minigame começa com um apito");
  await publish();
  await publish(() => { state.audienceWarmup.minigame.timer.sequence += 1; });
  await expectSounds(1, 0, "snapshot e ajuste de tempo não repetem a largada");
  await publish(() => {
    state.audienceWarmup.minigame.status = "paused";
    state.audienceWarmup.minigame.timer.status = "paused";
  });
  await expectSounds(1, 0, "pausar não apita");
  await publish(() => {
    state.audienceWarmup.minigame.status = "running";
    state.audienceWarmup.minigame.timer.status = "running";
  });
  await expectSounds(2, 0, "retomar um minigame autoriza novamente pelo apito");
  await publish(() => {
    state.audienceWarmup.minigame.timer = timer("running", 3, startedAt());
  });
  await expectSounds(3, 0, "reiniciar a tentativa apita uma vez");

  await publish(() => {
    state.audienceWarmup = {
      ...state.audienceWarmup, phase: "questions",
      minigame: { ...state.audienceWarmup.minigame, status: "completed", timer: timer("complete", 4) },
      sequence: { id: "play-dead", promptId: "play-dead-30" },
      currentStep: 0, actionTimer: timer("awaiting_message", 1)
    };
  });
  await expectSounds(3, 0, "digitar a instrução de mortos não inicia a ação");
  await publish(() => { state.audienceWarmup.actionTimer = timer("running", 2, startedAt()); });
  await expectSounds(4, 0, "o timer da ação obrigatória começa com apito");
  await publish();
  await expectSounds(4, 0, "a mesma ação não repete o apito");
  await publish(() => { state.audienceWarmup.actionTimer.status = "complete"; });

  await publish(() => {
    state.sceneZero.stage = "suitcases";
    state.sceneZero.suitcaseGame.currentSuitcase = 2;
    state.sceneZero.suitcaseGame.openedSuitcases = [2];
    state.sceneZero.suitcaseGame.cuePhase = "complete";
    state.sceneZero.suitcaseGame.choice = { ...state.sceneZero.suitcaseGame.choice, status: "challenge", targetSuitcase: 1 };
    state.sceneZero.suitcaseGame.hangman = {
      ...state.sceneZero.suitcaseGame.hangman, status: "ready", wordId: "hangman-03", timer: timer("idle", 1, null, 60)
    };
  });
  await expectSounds(4, 0, "instrução da forca aguarda autorização");
  await publish(() => {
    state.sceneZero.suitcaseGame.hangman.status = "active";
    state.sceneZero.suitcaseGame.hangman.timer = timer("running", 2, startedAt(), 60);
  });
  await expectSounds(5, 0, "a forca inicia com apito");
  await publish();
  await publish(() => { state.sceneZero.suitcaseGame.hangman.timer.sequence += 1; });
  await expectSounds(5, 0, "a forca não repete a largada ao atualizar o timer");
  await publish(() => { state.sceneZero.suitcaseGame.hangman.timer.status = "paused"; });
  await publish(() => { state.sceneZero.suitcaseGame.hangman.timer.status = "running"; });
  await expectSounds(6, 0, "retomar a forca apita");

  await publish(() => {
    const game = state.sceneZero.suitcaseGame;
    game.hangman.status = "idle";
    game.hangman.timer.status = "idle";
    game.choice = { ...game.choice, status: "idle", targetSuitcase: null };
    game.gincana = {
      ...game.gincana, currentTask: { id: "bexigas-chave", text: "ESTOURE AS BEXIGAS ATÉ ENCONTRAR A CHAVE." },
      timer: timer("idle", 1, null, 15), soundtrack: { status: "idle", sequence: 0 }
    };
  });
  await expectSounds(6, 0, "preparar as bexigas não toca música nem apito");
  await publish(() => {
    const gincana = state.sceneZero.suitcaseGame.gincana;
    gincana.timer = timer("running", 2, startedAt(), 15);
    gincana.soundtrack = { status: "playing", sequence: 1 };
  });
  await expectSounds(7, 1, "as bexigas iniciam com apito e música");
  await music.evaluate((audio) => { audio.currentTime = 4.25; });
  await publish();
  await publish(() => { state.sceneZero.suitcaseGame.gincana.timer.sequence += 1; });
  await expectSounds(7, 1, "a mesma tentativa não reinicia a música nem o apito");
  await publish(() => {
    state.sceneZero.suitcaseGame.gincana.timer.status = "paused";
    state.sceneZero.suitcaseGame.gincana.soundtrack.status = "paused";
  });
  await expectSounds(7, 1, "pausar as bexigas interrompe a faixa");
  assert.equal(await music.evaluate((audio) => audio.paused), true);
  assert.equal(await music.evaluate((audio) => audio.currentTime), 4.25);
  await publish(() => {
    state.sceneZero.suitcaseGame.gincana.timer.status = "running";
    state.sceneZero.suitcaseGame.gincana.soundtrack.status = "playing";
  });
  await expectSounds(8, 2, "retomar toca o apito e continua a mesma faixa");
  assert.equal(await music.evaluate((audio) => audio.currentTime), 4.25);
  await publish(() => {
    const gincana = state.sceneZero.suitcaseGame.gincana;
    gincana.timer = timer("running", 4, startedAt(), 15);
    gincana.soundtrack.sequence += 1;
  });
  await expectSounds(9, 3, "nova tentativa reinicia a faixa e a largada");
  assert.equal(await music.evaluate((audio) => audio.currentTime), 0);
  await publish(() => {
    state.sceneZero.suitcaseGame.gincana.timer.status = "completed";
    state.sceneZero.suitcaseGame.gincana.soundtrack.status = "idle";
  });
  await expectSounds(9, 3, "concluir interrompe a faixa");
  assert.equal(await music.evaluate((audio) => audio.paused), true);
  assert.equal(await music.evaluate((audio) => audio.currentTime), 0);
  await publish(() => {
    const gincana = state.sceneZero.suitcaseGame.gincana;
    gincana.timer = timer("running", 5, startedAt(), 15);
    gincana.soundtrack = { status: "playing", sequence: 3 };
  });
  await expectSounds(10, 4, "outra tentativa pode começar após a conclusão");
  await publish(() => {
    state.sceneZero.stage = "participant";
    state.sceneZero.suitcaseGame.gincana.timer.status = "idle";
    state.sceneZero.suitcaseGame.gincana.soundtrack.status = "idle";
  });
  await expectSounds(10, 4, "cancelar uma tentativa ativa interrompe a faixa");
  assert.equal(await music.evaluate((audio) => audio.paused), true);
  assert.equal(await music.evaluate((audio) => audio.currentTime), 0);

  await page.evaluate(() => { window.__timedGameCountdowns = []; });
  await publish(() => {
    state.sceneZero.unlock.status = "UNLOCKED";
    state.audienceWarmup = {
      ...state.audienceWarmup, phase: "minigame",
      minigame: {
        ...state.audienceWarmup.minigame, selectedId: "piscada", status: "running",
        timer: { ...timer("running", 10), ...timerStartTiming(20) }
      }
    };
  });
  await expectSounds(11, 4, "a autorização toca o apito imediatamente, antes da contagem");
  assert.equal(await page.locator("[data-scene-zero-timer]").count(), 0, "o número não aparece durante o apito e a pausa");
  assert.deepEqual(await page.evaluate(() => window.__timedGameCountdowns), [], "não há ticks durante o apito");
  await page.waitForTimeout(TIMER_START_DELAY_MS - 250);
  assert.equal(await page.locator("[data-scene-zero-timer]").count(), 0, "o intervalo de preparação ainda mantém o timer oculto");
  assert.deepEqual(await page.evaluate(() => window.__timedGameCountdowns), [], "a pausa depois do apito permanece silenciosa");
  await page.getByLabel("Tempo: 20 segundos", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.__timedGameCountdowns), [20], "a contagem começa com a duração completa");

  await publish(() => {
    state.audienceWarmup.minigame.status = "completed";
    state.audienceWarmup.minigame.timer.status = "complete";
    state.sceneZero.stage = "suitcases";
    const gincana = state.sceneZero.suitcaseGame.gincana;
    gincana.timer = { ...timer("running", 11), ...timerStartTiming(15) };
    gincana.soundtrack = { status: "playing", sequence: 4 };
  });
  await expectSounds(12, 4, "a música das bexigas aguarda o apito e a pausa");
  await publish(() => {
    state.sceneZero.suitcaseGame.gincana.timer.status = "paused";
    state.sceneZero.suitcaseGame.gincana.soundtrack.status = "paused";
  });
  await page.waitForTimeout(TIMER_START_DELAY_MS + 100);
  await expectSounds(12, 4, "pausar durante a preparação cancela a reprodução agendada");

  await publish(() => {
    const gincana = state.sceneZero.suitcaseGame.gincana;
    gincana.timer = { ...timer("running", 12), ...timerStartTiming(15) };
    gincana.soundtrack.status = "playing";
  });
  await expectSounds(13, 4, "retomar toca o apito e aguarda novamente");
  await page.waitForFunction(() => window.__timedGameSounds.musicPlays === 5);
  await page.getByLabel("Tempo: 15 segundos", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("timed-game-start-browser-test: ok (largadas, pausa, retomada, repetição e música simuladas)");
} finally {
  await browser.close();
}
