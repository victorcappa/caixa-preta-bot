import assert from "node:assert/strict";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { createInitialAudienceWarmupState } from "../lib/audienceWarmup.js";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { normalizeControllerSettings } from "../lib/controllerSettingsSchema.js";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";

// Serve an isolated source copy and intercept every browser API request. This
// check never resets, navigates or writes to an operator's running show.
const auditRoot = await prepareOperatorAudit();
const port = await new Promise((resolve, reject) => {
  const reservation = net.createServer();
  reservation.once("error", reject);
  reservation.listen(0, "127.0.0.1", () => {
    const selected = reservation.address().port;
    reservation.close(error => error ? reject(error) : resolve(selected));
  });
});
const base = `http://127.0.0.1:${port}`;
const output = path.join(auditRoot, "navigation-browser");
await fs.mkdir(output, { recursive: true });
let serverLog = "";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", `${port}`], {
  cwd: auditRoot,
  env: { ...process.env, OPENAI_API_KEY: "", NEXT_TELEMETRY_DISABLED: "1", CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(auditRoot, "navigation-runtime") },
  stdio: ["ignore", "pipe", "pipe"]
});
server.stdout.on("data", chunk => { serverLog += chunk; });
server.stderr.on("data", chunk => { serverLog += chunk; });
const targets = [
  ["scene-zero-boot", "boot"],
  ["scene-zero-sound-check", "sound-check"],
  ["scene-zero-unlock", "warmup"],
  ["scene-zero-participant", "participant"],
  ["scene-zero-suitcases", "suitcases"],
  ...["collection", "cake", "singing", "glitch", "instagram", "collapse", "airport", "tea"].map(target => [`scene-zero-stage-${target}`, target])
];
const checks = [], errors = [], requests = [];
let browser;
let rejectedTarget = null;
let heldTarget = null;
let heldAction = null;
let releaseHeldRequest;
function initialState() {
  return {
    revision: 1, sceneZero: createInitialSceneZeroState(),
    audienceWarmup: { ...createInitialAudienceWarmupState(), manualMode: true },
    conversation: [], publicMessage: null, globalVolume: .5,
    performance: { activities: [], events: [] }, projection: { windows: {} }
  };
}
let state = initialState();
function applyNavigation(target) {
  const current = state.sceneZero.stage !== "idle" ? state.sceneZero.stage
    : state.sceneZero.unlock.status === "SOUND_CHECK" ? "sound-check"
      : ["STANDBY", "BOOTING", "BOOT_FAILED"].includes(state.sceneZero.unlock.status) ? "boot" : "warmup";
  if (current === target) return;
  const sceneZero = createInitialSceneZeroState();
  sceneZero.stage = ["boot", "sound-check", "warmup"].includes(target) ? "idle" : target;
  sceneZero.unlock = {
    ...sceneZero.unlock,
    status: target === "boot" ? "STANDBY" : target === "sound-check" ? "SOUND_CHECK" : "WARMING_AUDIENCE",
    bootComplete: target !== "boot", bootProgress: target === "boot" ? 0 : 100
  };
  state = {
    ...state, revision: state.revision + 1, sceneZero,
    audienceWarmup: { ...createInitialAudienceWarmupState(), manualMode: true, phase: target === "warmup" ? "questions" : "idle" }
  };
}
async function waitForServer() {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Isolated server exited: ${serverLog.slice(-3000)}`);
    try { if ((await fetch(`${base}/cena-0-controller`)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Isolated server did not become ready: ${serverLog.slice(-3000)}`);
}
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  context.setDefaultTimeout(15000);
  await context.addInitScript(() => {
    window.__navigationPorts = [];
    window.SharedWorker = class { constructor() { this.port = { postMessage() {}, start() {}, close() {} }; window.__navigationPorts.push(this.port); } };
    window.EventSource = class { close() {} };
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Synthetic navigation audit", "NotAllowedError"); };
    const mediaTime = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "currentTime");
    const pause = HTMLMediaElement.prototype.pause;
    const play = HTMLMediaElement.prototype.play;
    const isTea = media => media.getAttribute("src")?.includes("Doris");
    window.__teaPlayback = { pauses: 0, plays: 0 };
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
      configurable: true,
      get() { return isTea(this) ? this.__teaTime || 0 : mediaTime.get.call(this); },
      set(value) { if (isTea(this)) this.__teaTime = value; else mediaTime.set.call(this, value); }
    });
    HTMLMediaElement.prototype.pause = function () {
      if (isTea(this)) window.__teaPlayback.pauses += 1;
      return pause.call(this);
    };
    HTMLMediaElement.prototype.play = function () {
      if (isTea(this)) { window.__teaPlayback.plays += 1; return Promise.resolve(); }
      return play.call(this);
    };
  });
  await context.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname === "/api/controller-settings") {
      const scope = request.method() === "GET" ? url.searchParams.get("scope") : request.postDataJSON()?.scope;
      return route.fulfill({ json: { settings: normalizeControllerSettings(scope) } });
    }
    if (request.method() === "GET") {
      return route.fulfill({ json: ["/api/state", "/api/global-volume"].includes(url.pathname) ? state : {} });
    }
    const body = request.postDataJSON();
    if (url.pathname === "/api/scene-zero" && body.action === "navigate") {
      requests.push(body);
      if (body.target === rejectedTarget) return route.fulfill({ status: 503, json: { error: "NAVEGAÇÃO INDISPONÍVEL NO TESTE" } });
      applyNavigation(body.target);
    }
    if (url.pathname === "/api/scene-zero" && (body.target === heldTarget || body.action === heldAction)) {
      const reply = structuredClone({ sceneZero: state.sceneZero, audienceWarmup: state.audienceWarmup, message: "RESPOSTA ANTIGA" });
      await new Promise(resolve => { releaseHeldRequest = resolve; });
      return route.fulfill({ json: reply });
    }
    if (url.pathname === "/api/reliability" && body.action === "public-error") errors.push(body.message);
    return route.fulfill({ json: { sceneZero: state.sceneZero, audienceWarmup: state.audienceWarmup, message: "ETAPA SELECIONADA NO TESTE" } });
  });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  const menu = page.getByRole("complementary", { name: "Índice da Cena 0", exact: true });
  const link = id => menu.locator(`a[href="#${id}"]`);
  async function reload(nextState = initialState()) {
    state = nextState;
    await page.goto(`${base}/cena-0-controller`, { waitUntil: "domcontentloaded" });
    await menu.waitFor();
    await page.getByRole("button", { name: "BOOT", exact: true }).waitFor();
  }
  async function navigate(id, target) {
    const before = requests.length;
    const [response] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith("/api/scene-zero") && response.request().postDataJSON()?.action === "navigate"),
      link(id).click()
    ]);
    assert.equal(response.status(), 200);
    assert.equal(requests.length, before + 1);
    assert.equal(requests.at(-1).target, target);
    await page.waitForFunction(() => !document.querySelector('[aria-label="Índice da Cena 0"] [aria-disabled="true"]'));
    return response;
  }
  await reload();
  for (const [id] of targets) assert.equal(await link(id).count(), 1, `${id} must be directly reachable from the menu`);
  assert.equal(await link("scene-zero-extras").count(), 1);
  checks.push("all 13 stages have direct sidebar links");

  await navigate("scene-zero-sound-check", "sound-check");
  assert.equal(state.sceneZero.unlock.bootComplete, true);
  checks.push("initial sound-check selection has no BIOS prerequisite");

  await reload();
  await navigate("scene-zero-unlock", "warmup");
  await page.locator('#scene-zero-unlock > button[aria-expanded="true"]').waitFor();
  checks.push("initial warmup selection sends navigation and opens its controls");

  const skippedBoot = initialState();
  skippedBoot.sceneZero.stage = "participant";
  await reload(skippedBoot);
  await navigate("scene-zero-boot", "boot");
  checks.push("BOOT returns from a later stage even when unlock stayed in STANDBY");

  for (const [id, target] of targets.filter(([, target]) => target !== "boot")) {
    await navigate(id, target);
    if (id.startsWith("scene-zero-stage-")) {
      await page.locator('#scene-zero-extras > button[aria-expanded="true"]').waitFor();
      await page.locator(`#${id}`).waitFor();
    }
  }
  await navigate("scene-zero-boot", "boot");
  checks.push("every stage is selectable forwards and BOOT remains reachable backwards");

  await navigate("scene-zero-participant", "participant");
  const activeStage = structuredClone(state);
  await navigate("scene-zero-participant", "participant");
  assert.deepEqual(state, activeStage, "the active-stage navigation response must preserve its progress");
  checks.push("the menu accepts an idempotent response for the active stage");

  const extrasToggle = page.locator("#scene-zero-extras > button");
  if (await extrasToggle.getAttribute("aria-expanded") === "true") await extrasToggle.click();
  const extrasCount = requests.length;
  await link("scene-zero-extras").click();
  await page.locator('#scene-zero-extras > button[aria-expanded="true"]').waitFor();
  assert.equal(requests.length, extrasCount, "opening additional controls is not a scene transition");
  checks.push("Outros opens its collapsed controls without changing the stage");

  await navigate("scene-zero-boot", "boot");
  rejectedTarget = "participant";
  await page.waitForFunction(() => document.querySelector('[aria-label="Índice da Cena 0"] a[href="#scene-zero-boot"]')?.getAttribute("aria-current") === "location");
  const previousSelection = await link("scene-zero-participant").getAttribute("aria-current");
  const [failedResponse] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith("/api/scene-zero") && response.request().postDataJSON()?.target === "participant"),
    link("scene-zero-participant").click()
  ]);
  assert.equal(failedResponse.status(), 503);
  await page.getByText("NAVEGAÇÃO INDISPONÍVEL NO TESTE", { exact: true }).waitFor();
  assert.equal(state.sceneZero.stage, "idle");
  assert.equal(await link("scene-zero-participant").getAttribute("aria-current"), previousSelection, "a rejected transition cannot select its destination");
  rejectedTarget = null;
  checks.push("failed navigation reports the error and keeps the current stage");

  heldTarget = "suitcases";
  await link("scene-zero-suitcases").click();
  await page.waitForFunction(() => document.body.textContent.includes("PROCESSANDO: navigate"));
  while (!releaseHeldRequest) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(await link("scene-zero-boot").getAttribute("aria-disabled"), "false");
  await navigate("scene-zero-boot", "boot");
  releaseHeldRequest();
  heldTarget = null;
  await page.waitForTimeout(100);
  assert.equal(await link("scene-zero-boot").getAttribute("aria-current"), "location");
  assert.equal(await page.getByText("RESPOSTA ANTIGA", { exact: true }).count(), 0);
  checks.push("navigation preempts a pending transition and ignores its late response");

  const wonState = initialState();
  wonState.sceneZero.stage = "suitcases";
  wonState.sceneZero.unlock.status = "WARMING_AUDIENCE";
  Object.assign(wonState.sceneZero.suitcaseGame, {
    status: "active", currentSuitcase: 2, openedSuitcases: [2], cuePhase: "complete",
    choice: { status: "challenge_result", targetSuitcase: 1, messageId: "won-result", sequence: 8 },
    // A stale prior challenge/instruction must not block the concluded hangman.
    gincana: { ...wonState.sceneZero.suitcaseGame.gincana, result: "failed" },
    contentInstruction: { status: "announcing", messageId: "old-instruction" },
    hangman: { ...wonState.sceneZero.suitcaseGame.hangman, status: "won" }
  });
  await reload(wonState);
  const continueHangman = page.getByRole("button", { name: "SEGUIR → SORTEAR SEGUNDA MALA", exact: true });
  assert.equal(await continueHangman.isEnabled(), true);
  heldAction = "suitcase-predraw-continue";
  releaseHeldRequest = null;
  await page.locator("body").click({ position: { x: 10, y: 10 } });
  await page.keyboard.press("ArrowRight");
  while (!releaseHeldRequest) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(await page.getByRole("button", { name: "SORTEAR MALA 3", exact: true }).isEnabled(), true);
  for (const [id] of targets) assert.equal(await link(id).getAttribute("aria-disabled"), "false");
  await navigate("scene-zero-stage-tea", "tea");
  releaseHeldRequest();
  heldAction = null;
  await page.waitForTimeout(100);
  assert.equal(await link("scene-zero-stage-tea").getAttribute("aria-current"), "location");
  checks.push("won hangman advances despite stale gincana; every stage and manual suitcase remain accessible during a stuck action");

  await reload(wonState);
  heldAction = "suitcase-predraw-continue";
  releaseHeldRequest = null;
  await page.getByRole("button", { name: "SEGUIR → SORTEAR SEGUNDA MALA", exact: true }).click();
  while (!releaseHeldRequest) await new Promise(resolve => setTimeout(resolve, 10));
  applyNavigation("tea");
  await page.evaluate(nextState => {
    for (const port of window.__navigationPorts) port.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: nextState } } });
  }, state);
  await page.waitForFunction(() => document.querySelector('[aria-label="Índice da Cena 0"] a[href="#scene-zero-stage-tea"]')?.getAttribute("aria-current") === "location");
  const lateResponse = page.waitForResponse(response => response.request().postDataJSON()?.action === "suitcase-predraw-continue");
  releaseHeldRequest();
  await lateResponse;
  heldAction = null;
  await page.waitForTimeout(100);
  assert.equal(await link("scene-zero-stage-tea").getAttribute("aria-current"), "location");
  checks.push("a late action response cannot overwrite a newer realtime stage from another control");

  const teaState = initialState();
  teaState.sceneZero.stage = "tea";
  teaState.sceneZero.unlock = { ...teaState.sceneZero.unlock, status: "WARMING_AUDIENCE", bootComplete: true, bootProgress: 100 };
  teaState.sceneZero.teaForTwo = { status: "playing", sequence: 4, startedAt: new Date().toISOString() };
  await reload(teaState);
  await page.waitForFunction(() => document.querySelector('[aria-label="Índice da Cena 0"] a[href="#scene-zero-stage-tea"]')?.getAttribute("aria-current") === "location");
  await page.evaluate(async () => {
    const tea = document.querySelector('audio[src*="Doris"]');
    tea.currentTime = 21;
    await tea.play();
    window.__teaPlayback.pauses = 0;
  });
  await navigate("scene-zero-boot", "boot");
  await page.waitForFunction(() => window.__teaPlayback.pauses > 0 && document.querySelector('audio[src*="Doris"]').currentTime === 0);
  checks.push("leaving a playing Tea scene pauses and rewinds the controller audio");

  assert.deepEqual(errors, [], "no client rendering errors");
  const screenshot = path.join(output, "scene-zero-navigation.png");
  await page.screenshot({ path: screenshot, fullPage: false });
  console.log(JSON.stringify({ ok: true, checks, navigationRequests: requests.length, liveShowWrites: false, liveModel: false, screenshot }, null, 2));
} finally {
  releaseHeldRequest?.();
  await browser?.close();
  server.kill("SIGTERM");
  await Promise.race([new Promise(resolve => server.once("exit", resolve)), new Promise(resolve => setTimeout(resolve, 5000))]);
  await fs.writeFile(path.join(output, "server.log"), serverLog);
}
