import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  AUDIENCE_WARMUP_AGREEMENTS,
  AUDIENCE_WARMUP_PROMPTS,
  AUDIENCE_WARMUP_REQUIRED_PROMPT_ID
} from "../data/audience-warmup-prompts.js";

const BASE_URL = process.env.CAIXA_PRETA_URL || "http://localhost:3000";

async function snapshot(request) {
  const response = await request.get(`${BASE_URL}/api/state`);
  assert.equal(response.ok(), true);
  return response.json();
}

async function post(request, action, payload = {}, expectedOk = true) {
  if (action === "manual-next" && expectedOk) {
    await waitForState(request, (state) => {
      const pending = state.audienceWarmup.pendingAdvance;
      return pending && (!pending.lockUntilDue || Date.parse(pending.dueAt) <= Date.now());
    }, "manual gate ready");
  }
  const response = await request.post(`${BASE_URL}/api/audience-warmup`, {
    data: { action, ...payload }
  });
  const body = await response.json();
  assert.equal(response.ok(), expectedOk, `${action}: ${body.error || "request failed"}`);
  return body;
}

async function waitForState(request, predicate, label, timeoutMs = 15000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const state = await snapshot(request);
    if (predicate(state)) return state;
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  throw new Error(`timeout waiting for ${label}`);
}

async function enterManualAgreements(request) {
  await request.post(`${BASE_URL}/api/operator`, { data: { command: "/reset" } });
  await post(request, "set-manual-mode", { manualMode: true });
  let response = await post(request, "unlock-boot");
  for (let index = 0; index < 12 && response.unlock.status === "BOOTING"; index += 1) {
    response = await post(request, "unlock-advance-boot");
  }
  assert.equal(response.unlock.status, "BOOT_FAILED");
  await post(request, "unlock-end-bios");
  await waitForState(request, (state) => state.sceneZero.unlock.status === "SOUND_CHECK", "sound check", 7000);
  await post(request, "manual-next");
  await waitForState(request, (state) => state.sceneZero.unlock.soundCheck?.phase === "listening", "sound check listening");
  await post(request, "unlock-sound-check-skip");
  await post(request, "manual-next");
  return waitForState(
    request,
    (state) => state.sceneZero.unlock.status === "HUMAN_VERIFICATION" && state.audienceWarmup.pendingAdvance?.kind === "system-sequence",
    "human verification introduction"
  );
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();

try {
  await enterManualAgreements(context.request);

  const display = await context.newPage();
  await display.setViewportSize({ width: 1920, height: 1080 });
  await display.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await display.waitForFunction(() => window.__caixaPretaRobotSoundEngine?.attention);
  await display.evaluate(async () => {
    const engine = window.__caixaPretaRobotSoundEngine;
    await engine.unlock();
    window.__agreementSoundCounts = { attention: 0, playAttentionPhrase: 0, countdown: 0, error: 0, success: 0, gameStart: 0, gameOver: 0 };
    for (const method of Object.keys(window.__agreementSoundCounts)) {
      const original = engine[method].bind(engine);
      engine[method] = (...args) => {
        window.__agreementSoundCounts[method] += 1;
        return original(...args);
      };
    }
  });

  const operator = await context.newPage();
  await operator.setViewportSize({ width: 1440, height: 1100 });
  await operator.goto(`${BASE_URL}/cena-0-controller`, { waitUntil: "domcontentloaded" });
  // The controller is the elected audio sink. Count phrases where they play,
  // while keeping the projection counters for the originating cues.
  await operator.waitForFunction(() => window.__caixaPretaRobotSoundEngine?.attention);
  await operator.evaluate(async () => {
    const engine = window.__caixaPretaRobotSoundEngine;
    await engine.unlock();
    window.__agreementPhraseCount = 0;
    const original = engine.playAttentionPhrase.bind(engine);
    engine.playAttentionPhrase = (...args) => {
      window.__agreementPhraseCount += 1;
      return original(...args);
    };
  });
  // Wait for BroadcastChannel sink election before the first cue.
  await display.waitForFunction(() => window.__caixaPretaRobotSoundEngine.relaySinks.size > 0);
  const warmupToggle = operator.locator("#scene-zero-unlock").getByRole("button", { name: /ESQUENTAR PÚBLICO/ });
  await warmupToggle.waitFor();
  await warmupToggle.click();

  for (const agreement of AUDIENCE_WARMUP_AGREEMENTS) {
    await post(context.request, "manual-next");
    let state = await waitForState(
      context.request,
      (candidate) => agreement.kind === "silent"
        ? candidate.audienceWarmup.display?.source === `audience-warmup-agreements:${agreement.id}`
        : candidate.publicMessage?.content === agreement.text,
      agreement.id
    );
    if (agreement.kind === "silent") {
      assert.equal(state.publicMessage, null);
      await display.getByLabel("Cursor de espera da Caixa Preta").waitFor();
    } else {
      await display.getByText(agreement.text, { exact: true }).waitFor();
    }

    if (agreement.id === "attention") {
      await display.waitForFunction(() => window.__agreementSoundCounts.attention >= 1);
      await operator.waitForFunction(() => window.__agreementPhraseCount >= 2);
      assert.equal(await display.evaluate(() => window.__agreementSoundCounts.attention), 1);
      assert.equal(await operator.evaluate(() => window.__agreementPhraseCount), 2);
    }
    if (agreement.id === "look-at-screen") {
      assert.equal(
        await display.evaluate(() => window.__agreementSoundCounts.attention),
        1,
        "a segunda frase não deve repetir o sinal de atenção"
      );
      assert.equal(await operator.evaluate(() => window.__agreementPhraseCount), 2);
    }
    if (agreement.effect === "timer") {
      assert.equal(state.audienceWarmup.actionTimer.durationSeconds, 5);
      const timer = display.locator('[class*="actionTimer"]');
      await timer.waitFor();
      assert.match(await timer.textContent(), /^[1-5]$/);
      await display.waitForFunction(() => window.__agreementSoundCounts.countdown >= 1);
      const blocked = await post(context.request, "manual-next", {}, false);
      assert.match(blocked.error, /DEMONSTRAÇÃO/);
      const waitMs = Math.max(0, Date.parse(state.audienceWarmup.pendingAdvance.dueAt) - Date.now()) + 100;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    if (agreement.effect === "failure") {
      await display.locator('[data-warmup-effect="failure"]').waitFor();
      await display.getByText("ERRO", { exact: true }).waitFor();
      await display.waitForFunction(() => window.__agreementSoundCounts.error >= 1);
    }
    if (agreement.effect === "success") {
      await display.locator('[data-warmup-effect="success"]').waitFor();
      await display.getByText("ACERTO", { exact: true }).waitFor();
      await display.waitForFunction(() => window.__agreementSoundCounts.success >= 1);
    }
  }

  const ready = await waitForState(
    context.request,
    (state) => state.audienceWarmup.previewPromptId === "play-dead-30",
    "required play-dead prompt"
  );
  const messages = ready.conversation.map((message) => message.content);
  const requiredPrompt = AUDIENCE_WARMUP_PROMPTS.find((prompt) => prompt.id === AUDIENCE_WARMUP_REQUIRED_PROMPT_ID).text;
  assert.equal(ready.audienceWarmup.startChoice.selectedId, "start");
  assert.equal(ready.audienceWarmup.startChoice.status, "complete");
  assert.equal(messages.includes("Podemos começar?"), false);
  assert.equal(messages.some((text) => /resultados ainda são inconclusivos/.test(text)), false);
  assert.equal(await display.getByRole("button", { name: /^(START|GAME OVER)$/ }).count(), 0);
  assert.equal(await operator.getByRole("button", { name: /^(START|GAME OVER)$/ }).count(), 0);
  await display.waitForFunction(() => window.__agreementSoundCounts.gameStart === 1);
  assert.equal(await display.evaluate(() => window.__agreementSoundCounts.attention), 1);
  assert.equal(await display.evaluate(() => window.__agreementSoundCounts.gameOver), 0);
  assert.equal(ready.audienceWarmup.actionTimer.status, "awaiting_message");
  assert.equal(ready.audienceWarmup.actionTimer.endsAt, null);
  await display.getByText(requiredPrompt, { exact: true }).waitFor();
  const holding = await waitForState(
    context.request,
    (state) => state.audienceWarmup.actionTimer?.status === "awaiting_start",
    "required action reading hold"
  );
  assert.equal(holding.audienceWarmup.actionTimer.endsAt, null);
  await post(context.request, "manual-next");
  const running = await waitForState(
    context.request,
    (state) => state.audienceWarmup.actionTimer?.status === "running",
    "required action timer"
  );
  assert(running.audienceWarmup.actionTimer.endsAt);

  console.log("audience warmup agreements browser tests passed");
} finally {
  await context.request.post(`${BASE_URL}/api/operator`, { data: { command: "/reset" } }).catch(() => {});
  await context.close();
  await browser.close();
}
