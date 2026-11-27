import assert from "node:assert/strict";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { getSceneZeroHangmanWord } from "../data/scene-zero-hangman-words.js";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";

// Real HTTP, SSE, controller and projection in a dedicated build/runtime.
// Never accepts an existing server URL and never mocks a game response.
const root = await prepareOperatorAudit();
const expectProgress = process.env.HANGMAN_EXPECT_PROGRESS !== "0";
if (!root || path.resolve(root) === process.cwd()) throw new Error("Provide a separate, compiled audit directory");
const label = process.env.HANGMAN_AUDIT_LABEL || "current";
const output = await fs.mkdtemp(path.join(root, `hangman-flow-${label}-`));
const port = await new Promise((resolve, reject) => {
  const socket = net.createServer(); socket.once("error", reject);
  socket.listen(0, "127.0.0.1", () => { const port = socket.address().port; socket.close(() => resolve(port)); });
});
assert.notEqual(port, 3000);
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", `${port}`], {
  cwd: root, env: { ...process.env, OPENAI_API_KEY: "", NEXT_TELEMETRY_DISABLED: "1", CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(output, "runtime") }, stdio: ["ignore", "pipe", "pipe"]
});
let serverLog = "";
server.stdout.on("data", chunk => { serverLog += chunk; });
server.stderr.on("data", chunk => { serverLog += chunk; });
const report = { label, base, output, expectProgress, realApi: true, realRealtime: true, liveShowWrites: false, modelCalls: false, scenarios: [] };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser;
let current;
async function state() { return (await fetch(`${base}/api/state`)).json(); }
function compact(s) {
  const g = s.sceneZero?.suitcaseGame || {};
  return { stage: s.sceneZero?.stage, current: g.currentSuitcase, opened: g.openedSuitcases, cue: g.cuePhase, choice: g.choice?.status,
    instruction: g.contentInstruction?.status, gincana: g.gincana?.result, hangman: g.hangman?.status, retry: g.hangman?.retry?.status,
    text: s.publicMessage?.content, source: s.publicMessage?.source };
}
async function post(route, body) {
  const started = Date.now();
  const r = await fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const data = await r.json();
  current?.requests.push({ action: body.action || body.command, status: r.status, ms: Date.now() - started, error: data.error });
  assert.equal(r.ok, true, `${body.action || body.command}: ${data.error}`);
  return data;
}
async function waitState(predicate, description, timeout = 25000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { const s = await state(); if (predicate(s)) return s; await pause(100); }
  throw new Error(`${description}: ${JSON.stringify(compact(await state()))}`);
}
async function click(page, name) {
  const button = page.getByRole("button", { name, exact: true });
  await button.waitFor();
  await button.click();
  await pause(100);
}
async function advanceToHangman(controller) {
  const deadline = Date.now() + 150000;
  let last = "";
  while (Date.now() < deadline) {
    const s = await state(), g = s.sceneZero.suitcaseGame, choice = g.choice.status;
    const frame = JSON.stringify(compact(s));
    if (last !== frame) { current.flow.push(compact(s)); last = frame; }
    if (g.hangman.status === "active") return s;
    let button;
    if (g.cuePhase === "selected") button = "SEGUIR → ABRA A MALA";
    else if (g.cuePhase === "open") button = "SEGUIR → ETAPA DA MALA";
    else if (g.contentInstruction.status === "ready") button = "SEGUIR → PRÓXIMA FALA";
    else if (choice === "briefing_ready" || choice === "emergence_ready") button = "SEGUIR → PRÓXIMA TELA";
    else if (choice === "ready") button = "SEGUIR → SORTEAR MALA";
    else if (choice === "challenge_preparing" && g.hangman.status === "ready") button = "SEGUIR → EXPLICAR FORCA";
    else if (choice === "challenge_ready") button = "SEGUIR → INICIAR FORCA";
    else if (g.currentSuitcase === 2 && g.cuePhase === "complete" && g.contentInstruction.status === "complete" && choice === "idle") {
      if (!g.gincana.result) {
        await post("/api/scene-zero", { action: "gincana-timer-start" });
        await post("/api/scene-zero", { action: "gincana-complete" });
      } else button = "ROBÔ ESCOLHER PRÓXIMA MALA";
    }
    if (choice === "emergence_ready") button = "SEGUIR → PRÓXIMA FALA";
    if (button) await click(controller, button);
    await pause(150);
  }
  throw new Error(`Could not reach hangman: ${JSON.stringify(compact(await state()))}`);
}
async function inspectArrow(controller, projection, name) {
  const observed = await state();
  const before = compact(observed);
  current.publicError = observed.reliability?.lastPublicError || null;
  current.projectionFallback = await projection.getByText("SINAL INTERROMPIDO", { exact: true }).count() > 0;
  const focus = await controller.evaluate(() => ({ tag: document.activeElement?.tagName, value: document.activeElement?.value, label: document.activeElement?.closest("label")?.textContent }));
  const requestIndex = current.requests.length;
  await controller.keyboard.press("ArrowRight");
  await pause(850);
  const after = compact(await state());
  const result = { name, before, after, focus, arrowRequests: current.requests.slice(requestIndex), advanced: JSON.stringify(before) !== JSON.stringify(after), notice: await controller.locator("footer").allTextContents() };
  current.arrows.push(result);
  await controller.screenshot({ path: path.join(output, `${current.name}-${name}-controller.png`) });
  await projection.screenshot({ path: path.join(output, `${current.name}-${name}-projection.png`) });
  if (expectProgress) {
    assert.equal(current.projectionFallback, false, "projection crashed: " + current.publicError?.message);
    assert.equal(current.publicError, null, "unexpected public render error");
  }
  return result;
}
try {
  for (let i = 0; i < 200; i++) {
    if (server.exitCode !== null) throw new Error(serverLog);
    try { if ((await fetch(`${base}/api/state`)).ok) break; } catch {}
    await pause(100);
  }
  browser = await chromium.launch({ headless: true });
  for (const name of (process.env.HANGMAN_AUDIT_CASES || "reveal,wrong_then_correct,wrong_then_reveal,correct_enter,correct_button,correct_letters,timeout_then_correct,leave_active,render_error_recovery").split(",")) {
    current = { name, flow: [], requests: [], arrows: [], errors: [], publicErrors: [] }; report.scenarios.push(current);
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
    context.setDefaultTimeout(15000);
    context.on("request", request => {
      if (new URL(request.url()).pathname === "/api/reliability" && request.method() === "POST") {
        const body = request.postDataJSON();
        if (body.action === "public-error") current.publicErrors.push(body);
      }
    });
    await context.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Isolated test", "NotAllowedError"); }; });
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      return url.origin === base || ["data:", "blob:"].includes(url.protocol) ? route.continue() : route.abort();
    });
    try {
      await post("/api/operator", { command: "/reset" });
      await post("/api/audience-warmup", { action: "set-manual-mode", manualMode: true });
      await post("/api/robot-sound", { settings: { typingIntervalMs: 5, typingPauseMs: 0, messageGapMs: 0, enabled: false } });
      const projection = await context.newPage();
      const controller = await context.newPage();
      for (const page of [projection, controller]) {
        page.on("pageerror", e => current.errors.push(e.message));
        page.on("response", async response => {
          if (response.request().method() !== "POST" || !response.url().includes("/api/scene-zero")) return;
          const request = response.request().postDataJSON();
          const data = await response.json().catch(() => ({}));
          current.requests.push({ action: request.action, guess: request.guess, status: response.status(), error: data.error });
        });
      }
      await projection.goto(`${base}/videomapping`, { waitUntil: "domcontentloaded" });
      await controller.goto(`${base}/cena-0-controller`, { waitUntil: "domcontentloaded" });
      await post("/api/scene-zero", { action: "navigate", target: "suitcases" });
      const active = await advanceToHangman(controller);
      current.word = getSceneZeroHangmanWord(active.sceneZero.suitcaseGame.hangman.wordId).text;
      const card = controller.getByRole("heading", { name: "DESAFIO ANTES DA SEGUNDA MALA / FORCA — 60s", exact: true }).locator("..");
      await card.getByRole("button", { name: "CONTROLES", exact: true }).click();
      const input = card.getByLabel("PALPITE COMPLETO", { exact: true });
      if (name === "leave_active" || name === "render_error_recovery") {
        if (name === "render_error_recovery") {
          await projection.evaluate(() => {
            const engine = window.__caixaPretaRobotSoundEngine;
            const original = engine.stopHangmanMusic;
            engine.stopHangmanMusic = function () {
              engine.stopHangmanMusic = original;
              throw new Error("INJECTED_HANGMAN_CLEANUP_ERROR");
            };
          });
          await input.fill(current.word); await input.press("Enter");
          await projection.getByText("SINAL INTERROMPIDO", { exact: true }).waitFor();
          await projection.screenshot({ path: path.join(output, "recovery-before-navigation.png") });
          current.injectedFailure = true;
        }
        await controller.getByRole("complementary", { name: "Índice da Cena 0", exact: true }).locator('a[href="#scene-zero-sound-check"]').click();
        await waitState(s => s.sceneZero.unlock.status === "SOUND_CHECK", "navigation from active or failed projection");
        await projection.getByText("SINAL INTERROMPIDO", { exact: true }).waitFor({ state: "hidden" });
        await projection.getByRole("progressbar", { name: /Nível sonoro:/ }).waitFor();
        await projection.screenshot({ path: path.join(output, `${name}-after-navigation.png`) });
        current.navigationWorks = true;
        current.recoveryPassed = true;
        current.final = compact(await state());
        if (name === "leave_active") assert.equal((await state()).reliability.lastPublicError, null);
        continue;
      }
      if (name === "reveal") {
        await click(controller, "REVELAR PALAVRA");
      } else {
        if (name.startsWith("wrong_") || name === "timeout_then_correct") {
          if (name !== "timeout_then_correct") for (const guess of ["ZZZZ", "QQQQ", "WWWW", "XXXX"]) {
            await input.fill(guess); await input.press("Enter");
            await controller.waitForFunction(() => document.querySelector('input') && !document.querySelector('footer')?.textContent.includes('PROCESSANDO:'));
            await pause(200);
          }
          await waitState(s => s.sceneZero.suitcaseGame.hangman.retry.status === "ready", "wrong word / timeout retry readiness", 85000);
          if (name !== "wrong_then_reveal") {
            current.retryArrow = await inspectArrow(controller, projection, "wrong-retry");
            if (!current.retryArrow.advanced) await click(controller, "SEGUIR → REPETIR FORCA");
            await waitState(s => s.sceneZero.suitcaseGame.hangman.status === "active", "retry started");
          }
        }
        if (name === "wrong_then_reveal") {
          await click(controller, "REVELAR PALAVRA");
        } else if (name === "correct_letters") {
          for (const letter of [...new Set(current.word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, ""))]) {
            await card.getByRole("button", { name: letter, exact: true }).click();
            await pause(150);
          }
        } else {
          await input.fill(current.word);
          if (name === "correct_button") await click(controller, "ENVIAR PALPITE");
          else await input.press("Enter");
        }
      }
      await waitState(s => ["won", "revealed"].includes(s.sceneZero.suitcaseGame.hangman.status), "hangman finished");
      await waitState(s => s.sceneZero.suitcaseGame.choice.status === "challenge_complete", "result typed");
      if (expectProgress) {
        const expected = (await state()).publicMessage.content;
        await projection.getByText(expected, { exact: true }).waitFor();
      }
      current.completionArrow = await inspectArrow(controller, projection, "completed");
      if (!current.completionArrow.advanced) await click(controller, "SEGUIR → SORTEAR SEGUNDA MALA");
      await waitState(s => s.sceneZero.suitcaseGame.choice.status === "ready", "next suitcase announcement");
      await click(controller, "SEGUIR → SORTEAR MALA");
      await waitState(s => s.sceneZero.suitcaseGame.currentSuitcase === 1 && s.sceneZero.suitcaseGame.cuePhase === "selected", "Mala 1 selected");
      await click(controller, "SEGUIR → ABRA A MALA");
      await click(controller, "SEGUIR → ETAPA DA MALA");
      current.final = compact(await state());
      current.reachedMala1 = true;
      await controller.getByRole("complementary", { name: "Índice da Cena 0", exact: true }).locator('a[href="#scene-zero-boot"]').click();
      await waitState(s => s.sceneZero.stage === "idle" && s.sceneZero.unlock.status === "STANDBY", "free navigation back to boot");
      current.navigationWorks = true;
    } catch (error) {
      current.failure = error.message;
      const failed = await state();
      current.final = compact(failed);
      current.publicError = failed.reliability?.lastPublicError || null;
      current.projectionFallback = await context.pages()[0]?.getByText("SINAL INTERROMPIDO", { exact: true }).count() > 0;
      for (const [index, page] of context.pages().entries()) await page.screenshot({ path: path.join(output, `${name}-failure-${index}.png`) }).catch(() => {});
    } finally {
      await context.close();
      await fs.writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
      console.log(JSON.stringify({ label, scenario: name, reachedMala1: current.reachedMala1, recoveryPassed: current.recoveryPassed, projectionFallback: current.projectionFallback, publicError: current.publicError?.message, arrows: current.arrows.map(a => ({ name: a.name, advanced: a.advanced, focus: a.focus })), failure: current.failure }));
    }
  }
} finally {
  await browser?.close(); server.kill("SIGTERM");
  await fs.writeFile(path.join(output, "server.log"), serverLog);
  await fs.writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(`EVIDENCE ${path.join(output, "report.json")}`);
}
if (report.scenarios.some(s => s.failure)) process.exitCode = 1;
if (expectProgress && report.scenarios.some(s => s.arrows.some(a => !a.advanced))) process.exitCode = 1;
