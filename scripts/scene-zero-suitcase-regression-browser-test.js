import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { SCENE_ZERO_HANGMAN_INSTRUCTION } from "../data/scene-zero-hangman-words.js";
import { normalizeControllerSettings } from "../lib/controllerSettingsSchema.js";

// All API traffic is intercepted: this regression must never reset a running show.
const baseUrl = process.env.CAIXA_PRETA_URL || "http://localhost:3000";
const sceneZero = createInitialSceneZeroState();
sceneZero.stage = "suitcases";
sceneZero.unlock = { ...sceneZero.unlock, status: "UNLOCKED", progress: 100, bootComplete: true };
sceneZero.suitcaseGame = {
  ...sceneZero.suitcaseGame,
  currentSuitcase: 1, openedSuitcases: [2, 1], status: "active", cuePhase: "open",
  suitcaseSelectedAt: new Date().toISOString(), suitcaseSelectionSequence: 4
};
const previousMessage = { id: "previous", role: "assistant", source: "scene-zero-suitcase-choice", content: "Próxima mala." };
const tarotMessage = { id: "tarot", role: "assistant", source: "tarot-response", content: "Um signo do tarô que pertence ao treinamento.", tarot: { cardId: 0 } };
let state = {
  revision: 1, sceneZero, conversation: [previousMessage], publicMessage: null,
  audienceWarmup: { manualMode: true, phase: "complete" },
  performance: { activities: [], events: [] }, projection: { windows: [] }
};
const actions = [];
const sceneRequests = [];
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  context.setDefaultTimeout(15000);
  await context.addInitScript(() => {
    window.__suitcaseTestSources = [];
    window.SharedWorker = class {
      constructor() {
        this.port = { postMessage() {}, start() {}, close() {} };
        window.__suitcaseTestSources.push(this.port);
      }
    };
    window.EventSource = class { close() {} };
  });
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/controller-settings") {
      const scope = request.method() === "GET"
        ? new URL(request.url()).searchParams.get("scope") : request.postDataJSON()?.scope;
      await route.fulfill({ json: { settings: normalizeControllerSettings(scope) } });
      return;
    }
    if (request.method() !== "GET") {
      if (pathname === "/api/scene-zero") {
        const body = request.postDataJSON();
        const action = body.action;
        sceneRequests.push(body);
        actions.push(action);
        if (action === "suitcase-predraw-hangman-instruction") {
          state = {
            ...state, revision: state.revision + 1,
            publicMessage: instruction, conversation: [...state.conversation, instruction],
            sceneZero: {
              ...state.sceneZero,
              suitcaseGame: {
                ...state.sceneZero.suitcaseGame,
                choice: { ...state.sceneZero.suitcaseGame.choice, status: "challenge_instruction", messageId: instruction.id }
              }
            }
          };
        }
      }
      if (pathname === "/api/reliability" && request.postDataJSON()?.action === "public-error") {
        errors.push(request.postDataJSON().message);
      }
      await route.fulfill({ json: { sceneZero: state.sceneZero, state, message: "SIMULAÇÃO" } });
    } else {
      await route.fulfill({ json: pathname === "/api/state" ? state : {} });
    }
  });
  const projection = await context.newPage();
  const errors = [];
  projection.on("pageerror", (error) => errors.push(error.message));
  const suitcaseState = state;
  state = { ...state, sceneZero: createInitialSceneZeroState(), conversation: [tarotMessage], publicMessage: tarotMessage };
  await projection.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await projection.getByLabel("Cursor da Caixa Preta", { exact: true }).waitFor();
  assert.equal(await projection.getByText(tarotMessage.content, { exact: true }).count(), 0,
    "um snapshot antigo não pode projetar falas do tarô antes do boot");
  await projection.reload();
  await projection.getByLabel("Cursor da Caixa Preta", { exact: true }).waitFor();
  state = suitcaseState;
  await projection.goto(baseUrl, { waitUntil: "domcontentloaded" });
  const cue = projection.getByLabel("Mala indicada: 1", { exact: true });
  await cue.waitFor();
  assert.match(await cue.textContent(), /ABRA A MALA/);
  assert.equal(await projection.getByText(previousMessage.content, { exact: true }).count(), 0,
    "reabrir a projeção não pode ressuscitar a fala anterior durante a abertura");

  const instruction = { id: "hangman-instruction", role: "assistant", source: "scene-zero-hangman-instruction", content: SCENE_ZERO_HANGMAN_INSTRUCTION };
  state = { ...state, revision: 2, publicMessage: instruction, conversation: [...state.conversation, instruction] };
  await projection.evaluate((nextState) => {
    for (const source of window.__suitcaseTestSources) source.onmessage?.({ data: { type: "payload", payload: { event: { type: "message" }, state: nextState } } });
  }, state);
  await cue.waitFor({ state: "hidden" });
  const speech = projection.getByRole("main", { name: "Fala atual da Caixa Preta" });
  await projection.waitForFunction(() => document.querySelector('main[aria-label="Fala atual da Caixa Preta"]')?.textContent.includes("ESCOLHA UMA LETRA"));
  assert.equal(await speech.isVisible(), true);
  await projection.screenshot({ path: "/private/tmp/caixa-preta-forca-fala-visivel.png" });

  state = { ...state, conversation: [...state.conversation, tarotMessage] };
  await projection.evaluate((nextState) => {
    for (const source of window.__suitcaseTestSources) source.onmessage?.({ data: { type: "payload", payload: { event: { type: "message" }, state: nextState } } });
  }, state);
  assert.equal(await projection.getByText(tarotMessage.content, { exact: true }).count(), 0);
  assert((await speech.textContent()).includes("ESCOLHA UMA LETRA"), "o tarô não pode interromper a instrução da mala");
  await projection.reload();
  await projection.getByText(SCENE_ZERO_HANGMAN_INSTRUCTION, { exact: true }).waitFor();

  state = {
    ...state, revision: 3,
    sceneZero: {
      ...state.sceneZero,
      suitcaseGame: {
        ...state.sceneZero.suitcaseGame, currentSuitcase: 2, cuePhase: "complete",
        choice: { targetSuitcase: 1, status: "challenge_instruction", messageId: instruction.id },
        hangman: { ...state.sceneZero.suitcaseGame.hangman, status: "ready", theme: "aviação", themeDraw: { status: "selected" } }
      }
    }
  };
  await projection.evaluate((nextState) => {
    for (const source of window.__suitcaseTestSources) source.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: nextState } } });
  }, state);
  await projection.getByLabel("Sorteio do tema da Forca", { exact: true }).waitFor({ state: "hidden" });
  assert.equal(await speech.isVisible(), true, "o tema selecionado não pode encobrir a instrução da forca");

  state = {
    ...state, revision: 4, publicMessage: previousMessage, conversation: [previousMessage],
    sceneZero: {
      ...state.sceneZero,
      suitcaseGame: {
        ...state.sceneZero.suitcaseGame, openedSuitcases: [2],
        choice: { targetSuitcase: 1, status: "challenge_preparing", sequence: 5, messageId: previousMessage.id }
      }
    }
  };
  await projection.reload();
  const theme = projection.getByLabel("Sorteio do tema da Forca", { exact: true });
  await theme.waitFor();
  assert.match(await theme.textContent(), /TEMA SORTEADO.*AVIAÇÃO/s);
  assert.equal(await projection.getByText(SCENE_ZERO_HANGMAN_INSTRUCTION, { exact: true }).count(), 0,
    "a escolha do tema não pode publicar a fala antes da seta");
  const controller = await context.newPage();
  controller.on("pageerror", (error) => errors.push(error.message));
  await controller.goto(`${baseUrl}/cena-0-controller`, { waitUntil: "domcontentloaded" });
  const explainHangman = controller.getByRole("button", { name: "SEGUIR → EXPLICAR FORCA", exact: true });
  await explainHangman.waitFor();
  assert.equal(await explainHangman.isEnabled(), true, "o tema pronto deve liberar o avanço da instrução");
  await projection.waitForTimeout(1700);
  assert.equal(await theme.isVisible(), true, "o tema deve continuar projetado após o antigo intervalo de troca");
  assert.equal(actions.includes("suitcase-predraw-hangman-instruction"), false);
  await controller.locator("body").click({ position: { x: 10, y: 10 } });
  await Promise.all([
    controller.waitForResponse((response) => response.url().endsWith("/api/scene-zero")
      && response.request().postDataJSON()?.action === "suitcase-predraw-hangman-instruction"),
    controller.keyboard.press("ArrowRight")
  ]);
  assert.equal(actions.filter((action) => action === "suitcase-predraw-hangman-instruction").length, 1,
    "a seta deve confirmar o tema uma única vez");
  await projection.evaluate((nextState) => {
    for (const source of window.__suitcaseTestSources) source.onmessage?.({ data: { type: "payload", payload: { event: { type: "message" }, state: nextState } } });
  }, state);
  await theme.waitFor({ state: "hidden" });
  await projection.waitForFunction(() => document.querySelector('main[aria-label="Fala atual da Caixa Preta"]')?.textContent.includes("ESCOLHA UMA LETRA"));
  assert.equal(await speech.isVisible(), true, "confirmar o tema deve abrir a tela do bot e sua fala");

  // Revealing is a concluded challenge without pretending the player won.
  // Hydrate a complete earlier message first, then deliver the new reveal so
  // the real typewriter must acknowledge its exact ID.
  state = {
    ...state, revision: state.revision + 1, publicMessage: previousMessage, conversation: [previousMessage],
    sceneZero: {
      ...state.sceneZero,
      suitcaseGame: {
        ...state.sceneZero.suitcaseGame,
        hangman: { ...state.sceneZero.suitcaseGame.hangman, themeDraw: { status: "idle" } }
      }
    }
  };
  await projection.reload();
  await projection.waitForFunction(() => window.__caixaPretaRobotSoundEngine);
  await projection.getByText(previousMessage.content, { exact: true }).waitFor();
  await projection.evaluate(() => {
    window.__revealedResultSounds = { success: 0, error: 0 };
    for (const effect of ["success", "error"]) window.__caixaPretaRobotSoundEngine[effect] = () => window.__revealedResultSounds[effect]++;
  });
  const revealed = { id: "hangman-revealed", role: "assistant", source: "scene-zero-hangman-result:revealed", content: "REGISTRO EXPOSTO. A PALAVRA ERA AVIÃO." };
  state = {
    ...state, revision: state.revision + 1, publicMessage: revealed, conversation: [previousMessage, revealed],
    robotSound: { typingIntervalMs: 5, typingPauseMs: 0, messageGapMs: 0 },
    sceneZero: {
      ...state.sceneZero,
      suitcaseGame: {
        ...state.sceneZero.suitcaseGame, currentSuitcase: 2, openedSuitcases: [2], cuePhase: "complete",
        choice: { targetSuitcase: 1, status: "challenge_result", sequence: 5, messageId: revealed.id },
        hangman: {
          ...state.sceneZero.suitcaseGame.hangman, status: "revealed", resultMessage: "REGISTRO EXPOSTO.", revealedWord: "AVIÃO",
          timer: { ...state.sceneZero.suitcaseGame.hangman.timer, status: "complete" },
          retry: { ...state.sceneZero.suitcaseGame.hangman.retry, status: "complete" }
        }
      }
    }
  };
  await Promise.all([
    projection.waitForResponse(response => response.url().endsWith("/api/scene-zero")
      && response.request().postDataJSON()?.action === "message-typed"
      && response.request().postDataJSON()?.messageId === revealed.id),
    projection.evaluate(nextState => {
      for (const source of window.__suitcaseTestSources) source.onmessage?.({ data: { type: "payload", payload: { event: { type: "message" }, state: nextState } } });
    }, state)
  ]);
  assert(sceneRequests.some(request => request.action === "message-typed" && request.messageId === revealed.id));
  assert.deepEqual(await projection.evaluate(() => window.__revealedResultSounds), { success: 0, error: 0 },
    "revelar a resposta não deve tocar vitória nem derrota");
  await controller.evaluate(nextState => {
    for (const source of window.__suitcaseTestSources) source.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: nextState } } });
  }, state);
  const drawAfterReveal = controller.getByRole("button", { name: "SEGUIR → SORTEAR SEGUNDA MALA", exact: true });
  await drawAfterReveal.waitFor();
  assert.equal(await drawAfterReveal.isEnabled(), true, "revelar deve liberar o sorteio mesmo antes da confirmação separada");
  assert.equal(actions.filter(action => action === "suitcase-predraw-continue").length, 0, "a revelação não avança sozinha em modo manual");
  await controller.locator("body").click({ position: { x: 10, y: 10 } });
  await Promise.all([
    controller.waitForResponse(response => response.url().endsWith("/api/scene-zero")
      && response.request().postDataJSON()?.action === "suitcase-predraw-continue"),
    controller.keyboard.press("ArrowRight")
  ]);
  await controller.keyboard.press("ArrowRight");
  assert.equal(actions.filter(action => action === "suitcase-predraw-continue").length, 1,
    "setas repetidas não devem duplicar a continuação da mesma revelação");
  state = {
    ...state, revision: state.revision + 1,
    sceneZero: { ...state.sceneZero, suitcaseGame: { ...state.sceneZero.suitcaseGame, choice: { ...state.sceneZero.suitcaseGame.choice, status: "challenge_complete" } } }
  };
  await controller.evaluate(nextState => {
    for (const source of window.__suitcaseTestSources) source.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: nextState } } });
  }, state);
  await controller.waitForTimeout(100);
  assert.equal(await drawAfterReveal.isEnabled(), true, "a confirmação da fala mantém o botão de continuação disponível");
  await Promise.all([
    controller.waitForResponse(response => response.url().endsWith("/api/scene-zero")
      && response.request().postDataJSON()?.action === "suitcase-predraw-continue"),
    drawAfterReveal.click()
  ]).catch(async error => {
    console.log(JSON.stringify({ actions: actions.slice(-12), notice: await controller.locator("footer").allTextContents(), enabled: await drawAfterReveal.isEnabled(), choice: state.sceneZero.suitcaseGame.choice }));
    await controller.screenshot({ path: "/private/tmp/scene-zero-reveal-click-failure.png", fullPage: true });
    throw error;
  });

  state.sceneZero = {
    ...state.sceneZero,
    suitcaseGame: {
      ...state.sceneZero.suitcaseGame,
      currentSuitcase: 3, openedSuitcases: [2, 3], cuePhase: "complete",
      choice: { status: "ready", targetSuitcase: 3, messageId: "stale-draw" },
      contentInstruction: { kind: "last-suitcase", status: "complete", selectionSequence: 4 }
    }
  };
  await controller.goto(`${baseUrl}/cena-0-controller`, { waitUntil: "domcontentloaded" });
  const finish = controller.getByRole("button", { name: "SEGUIR → COMPLETAR DESBLOQUEIO", exact: true });
  await finish.waitFor().catch(async error => {
    console.log(JSON.stringify({ buttons: await controller.getByRole("button").allTextContents(), errors }));
    await controller.screenshot({ path: "/private/tmp/scene-zero-suitcase-regression-failure.png", fullPage: true });
    throw error;
  });
  assert.equal(await finish.isEnabled(), true);
  await controller.locator("body").click({ position: { x: 10, y: 10 } });
  const [backResponse] = await Promise.all([
    controller.waitForResponse((response) => response.url().endsWith("/api/scene-zero")
      && response.request().postDataJSON()?.action === "navigate"),
    controller.keyboard.press("ArrowLeft")
  ]);
  assert.equal(backResponse.request().postDataJSON().target, "participant", "a seta esquerda deve voltar das malas ao participante");
  await finish.waitFor({ state: "visible" });
  await controller.waitForFunction(() => !Array.from(document.querySelectorAll("button")).find((button) => button.textContent === "SEGUIR → COMPLETAR DESBLOQUEIO")?.disabled);
  await Promise.all([
    controller.waitForResponse((response) => response.url().endsWith("/api/scene-zero")
      && response.request().postDataJSON()?.action === "suitcase-finish"),
    controller.keyboard.press("Shift+ArrowRight")
  ]);
  assert.equal(actions.at(-1), "suitcase-finish");
  assert.deepEqual(errors, []);
  console.log("scene-zero-suitcase-regression-browser-test: ok (API simulada, apresentação preservada)");
} finally {
  await browser.close();
}
