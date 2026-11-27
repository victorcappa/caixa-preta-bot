import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { startGame, publicGameSnapshot } from "../lib/host/GameDirector.js";

const BASE_URL = process.env.CAIXA_PRETA_URL || "http://localhost:3000";
const TEST_MESSAGE = "rápido, vocês têm dez segundos pra decidir. olhem com atenção e escolham juntos.";

// Layout has no dependency on the interactive BIOS/warmup protocol. Use its
// public state contract and the actual game builder, while serving real media.
const sceneZero = createInitialSceneZeroState();
sceneZero.unlock = { ...sceneZero.unlock, status: "WARMING_AUDIENCE", bootComplete: true, bootProgress: 100, progress: 20 };
const game = startGame({}, { requestedGame: "verdade-ou-bolo", source: "operator" }).gameState;
let fixture = {
  revision: 1, sceneZero, game: publicGameSnapshot(game), conversation: [], publicMessage: null,
  audienceWarmup: { manualMode: true, phase: "complete" },
  performance: { activities: [], events: [] }, projection: { windows: [] }
};

async function readLayout(page) {
  const message = page.getByLabel("Fala atual da Caixa Preta").locator("p").filter({ hasText: "rápido" });
  const game = page.getByLabel("Verdade ou Bolo");
  await game.waitFor();
  await message.waitFor();
  await page.waitForFunction(() => {
    const video = document.querySelector('[aria-label="Verdade ou Bolo"] video');
    return !video || video.readyState >= 2;
  });

  return page.evaluate(() => {
    const chatElement = document.querySelector('[aria-label="Chat publico"]');
    const stageElement = document.querySelector('[aria-label="Fala atual da Caixa Preta"]');
    const gameElement = document.querySelector('[aria-label="Verdade ou Bolo"]');
    const unlockElement = document.querySelector('[aria-label="Progresso"]');
    const messageElement = [...stageElement.querySelectorAll("p")].find((element) => element.textContent.includes("rápido"));
    const frameElement = messageElement.closest("div");
    const style = getComputedStyle(messageElement);

    return {
      viewportWidth: window.innerWidth,
      chat: chatElement.getBoundingClientRect().toJSON(),
      stage: stageElement.getBoundingClientRect().toJSON(),
      game: gameElement.getBoundingClientRect().toJSON(),
      unlock: unlockElement?.getBoundingClientRect().toJSON() || null,
      message: messageElement.getBoundingClientRect().toJSON(),
      frame: frameElement.getBoundingClientRect().toJSON(),
      fontSize: Number.parseFloat(style.fontSize),
      lineHeight: Number.parseFloat(style.lineHeight),
      overflowWrap: style.overflowWrap,
      wordBreak: style.wordBreak,
      textAlign: style.textAlign,
      textWrap: style.textWrap
    };
  });
}

async function firstCharacterX(page, minimumLength) {
  await page.waitForFunction((length) => {
    const stage = document.querySelector('[aria-label="Fala atual da Caixa Preta"]');
    const message = [...(stage?.querySelectorAll("p") || [])].find((element) => element.textContent.includes("rápido"));
    return (message?.firstChild?.textContent?.length || 0) >= length;
  }, minimumLength);

  return page.evaluate(() => {
    const stage = document.querySelector('[aria-label="Fala atual da Caixa Preta"]');
    const message = [...stage.querySelectorAll("p")].find((element) => element.textContent.includes("rápido"));
    const range = document.createRange();
    range.setStart(message.firstChild, 0);
    range.setEnd(message.firstChild, 1);
    return range.getBoundingClientRect().x;
  });
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();

try {
  await context.addInitScript(() => {
    window.__layoutTestPorts = [];
    window.SharedWorker = class {
      constructor() {
        this.port = { postMessage() {}, start() {}, close() {} };
        window.__layoutTestPorts.push(this.port);
      }
    };
  });
  await context.route("**/api/**", async route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/game-assets") return route.continue();
    await route.fulfill({ json: pathname === "/api/state" ? fixture : {} });
  });
  const wide = await context.newPage();
  await wide.setViewportSize({ width: 1920, height: 1080 });
  await wide.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await wide.waitForFunction(() => window.__layoutTestPorts.some(port => typeof port.onmessage === "function"));
  const message = { id: "layout-message", role: "assistant", source: "operator", content: TEST_MESSAGE };
  fixture = { ...fixture, revision: 2, conversation: [message], publicMessage: message };
  await wide.evaluate(next => {
    for (const port of window.__layoutTestPorts) port.onmessage?.({ data: { type: "payload", payload: { event: { type: "message" }, state: next } } });
  }, fixture);
  const earlyCharacterX = await firstCharacterX(wide, 8);
  const laterCharacterX = await firstCharacterX(wide, 40);
  const wideLayout = await readLayout(wide);

  assert(wideLayout.stage.width >= 700, `chat panel too narrow: ${wideLayout.stage.width}px`);
  assert(wideLayout.game.x >= wideLayout.stage.right - 2, "wide layout panels must stay side by side");
  assert(wideLayout.fontSize <= 58, `chat type too large: ${wideLayout.fontSize}px`);
  assert(wideLayout.lineHeight >= wideLayout.fontSize * 1.08, "chat lines need readable separation");
  assert(wideLayout.message.bottom <= wideLayout.stage.bottom, "chat message must fit inside its panel");
  assert.equal(wideLayout.overflowWrap, "break-word");
  assert.equal(wideLayout.wordBreak, "normal");
  assert.equal(wideLayout.textAlign, "left");
  assert.notEqual(wideLayout.textWrap, "balance");
  assert(Math.abs(earlyCharacterX - laterCharacterX) <= 1, `first character moved ${Math.abs(earlyCharacterX - laterCharacterX)}px while typing`);
  await wide.screenshot({ path: "/private/tmp/caixa-preta-verdade-ou-bolo-layout-wide.png" });

  const compact = await context.newPage();
  await compact.setViewportSize({ width: 900, height: 900 });
  await compact.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  const compactLayout = await readLayout(compact);

  assert(compactLayout.game.y >= compactLayout.stage.bottom - 2, "compact layout panels must stack");
  assert(!compactLayout.unlock || compactLayout.message.top >= compactLayout.unlock.bottom, "compact chat text must remain below the BIOS bar");
  assert(compactLayout.message.bottom <= compactLayout.stage.bottom, "compact chat message must fit inside its panel");
  await compact.screenshot({ path: "/private/tmp/caixa-preta-verdade-ou-bolo-layout-compact.png" });

  console.log("verdade ou bolo layout browser test passed", {
    wide: { stageWidth: wideLayout.stage.width, fontSize: wideLayout.fontSize },
    compact: { stageHeight: compactLayout.stage.height, fontSize: compactLayout.fontSize }
  });
} finally {
  await browser.close();
}
