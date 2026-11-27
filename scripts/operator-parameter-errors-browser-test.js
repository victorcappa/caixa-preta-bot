import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createOperatorPublicState, EXPRESSION_PARAMETERS } from "../lib/operatorPublic.js";
import { normalizeRobotSoundSettings } from "../lib/robot-sound/state.js";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { createInitialAudienceWarmupState } from "../lib/audienceWarmup.js";
import { normalizeControllerSettings } from "../lib/controllerSettingsSchema.js";

// Every API and realtime message is simulated; no live session or provider is used.
const base = process.env.CAIXA_PRETA_URL || "http://localhost:3000";
const channel = createOperatorPublicState();
channel.visible = true;
const profile = Object.fromEntries(EXPRESSION_PARAMETERS.map(({ id }) => [id, 50]));
const state = { revision: 1, operatorPublic: channel, tarot: { profile }, model: "gpt-5.6-terra",
  robotSound: normalizeRobotSoundSettings(), sceneZero: createInitialSceneZeroState(),
  audienceWarmup: createInitialAudienceWarmupState(), projection: { windows: {} }, performance: { activities: [], events: [] },
  reliability: { sessionId: "parameter-errors-test" }, liveTraining: { status: "idle", messages: [] } };
let mode = "fail", malformedSettings = false, missingSettingsAck = false;
const writes = [], errors = [], checks = [];
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  context.setDefaultTimeout(10000);
  await context.addInitScript(() => {
    window.__parameterPorts = [];
    window.SharedWorker = class { constructor() {
      this.port = { postMessage() {}, start() {}, close() {} }; window.__parameterPorts.push(this.port);
    } };
    window.EventSource = class { close() {} };
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Synthetic audit", "NotAllowedError"); };
  });
  await context.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() !== "GET") {
      const body = request.postDataJSON();
      writes.push({ path: url.pathname, ...body });
      if (url.pathname === "/api/operator-public") {
        if (mode === "fail") return route.fulfill({ status: 503, json: { error: "Synthetic save failure" } });
        if (mode === "ok") {
          Object.assign(channel.personality, body.personality);
          Object.assign(profile, body.profile);
          if ("draft" in body) channel.draft = body.draft;
        }
        return route.fulfill({ json: { operatorPublic: channel, ...(body.profile && mode === "ok" ? { profile } : {}) } });
      }
      if (url.pathname === "/api/controller-settings") return route.fulfill({ json: { settings: missingSettingsAck ? {} : normalizeControllerSettings(body.scope, body.patch) } });
      return route.fulfill({ json: state });
    }
    if (url.pathname === "/api/operator-public") return route.fulfill({ json: { personality: channel.personality, profile, revision: state.revision, sessionId: state.reliability.sessionId } });
    if (url.pathname === "/api/controller-settings") return route.fulfill({ json: malformedSettings ? {} : { settings: normalizeControllerSettings(url.searchParams.get("scope")) } });
    return route.fulfill({ json: url.pathname === "/api/state" ? state : {} });
  });
  async function open(url) {
    const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + url, { waitUntil: "domcontentloaded" }); return page;
  }
  async function publish(page) {
    state.revision++;
    await page.waitForFunction(() => window.__parameterPorts.some(port => typeof port.onmessage === "function"));
    await page.evaluate(async next => {
      for (const port of window.__parameterPorts) port.onmessage?.({ data: { type: "payload", payload: { event: { type: "snapshot" }, state: next } } });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, state);
  }
  const control = await open("/operator");
  const sarcasm = control.getByRole("slider", { name: "SARCASMO", exact: true });
  const humor = control.getByRole("slider", { name: "Humor", exact: true });
  await humor.waitFor();
  await sarcasm.fill("87");
  await control.getByRole("alert").getByText(/Não foi possível salvar os ajustes/).waitFor();
  assert.equal(await sarcasm.inputValue(), "87", "a failed save must retain the chosen value");
  channel.personality.curiosity = 91;
  await publish(control);
  await control.waitForFunction(() => document.querySelector('input[aria-label="CURIOSIDADE"]')?.value === "91");
  assert.equal(await sarcasm.inputValue(), "87", "SSE must merge unrelated values without overwriting the pending edit");
  mode = "ok";
  await control.getByRole("button", { name: "TENTAR SALVAR NOVAMENTE", exact: true }).click();
  await control.getByRole("alert").waitFor({ state: "detached" });
  assert.equal(channel.personality.sarcasm, 87);
  assert.equal(channel.personality.curiosity, 91);
  checks.push("503 retains the edit; concurrent SSE merges independent values; explicit retry saves exact values");

  mode = "missing";
  await humor.fill("74");
  await control.getByRole("alert").waitFor();
  profile.poetry = 66;
  await publish(control);
  await control.waitForFunction(() => document.querySelector('input[aria-label="Linguagem poética"]')?.value === "66");
  assert.equal(await humor.inputValue(), "74", "a missing acknowledgement must keep the pending expression value");
  mode = "ok";
  await control.getByRole("button", { name: "TENTAR SALVAR NOVAMENTE", exact: true }).click();
  await control.getByRole("alert").waitFor({ state: "detached" });
  assert.equal(profile.humor, 74);
  assert.equal(profile.poetry, 66);
  mode = "missing";
  await sarcasm.fill("95");
  await control.getByRole("alert").waitFor();
  assert.equal(await sarcasm.inputValue(), "95", "a mismatched acknowledgement must not masquerade as success");
  mode = "ok";
  await control.getByRole("button", { name: "TENTAR SALVAR NOVAMENTE", exact: true }).click();
  await control.getByRole("alert").waitFor({ state: "detached" });
  assert.equal(channel.personality.sarcasm, 95);
  checks.push("missing expression and mismatched personality acknowledgements are rejected and recover through retry");

  const projection = await open("/");
  await publish(projection);
  await projection.locator('[data-operator-visible="true"]').waitFor();
  mode = "fail";
  const before = writes.length;
  await projection.getByRole("slider", { name: "SARCASMO", exact: true }).fill("12");
  await projection.waitForTimeout(180);
  assert(writes.length > before);
  assert.equal(await projection.getByRole("alert").count(), 0);
  assert.equal(await projection.getByRole("button", { name: "TENTAR SALVAR NOVAMENTE", exact: true }).count(), 0);
  assert.equal(await projection.getByText(/Não foi possível salvar os ajustes/).count(), 0);
  checks.push("save diagnostics and retry controls remain private during a public parameter failure");

  malformedSettings = true;
  const scene = await open("/cena-0-controller");
  await scene.getByLabel("Instrução avulsa para o bot", { exact: true }).waitFor();
  await scene.waitForTimeout(100);
  assert.equal(await scene.getByText("SINAL INTERROMPIDO", { exact: true }).count(), 0);
  checks.push("malformed controller settings GET preserves safe defaults without crashing Scene Zero");
  malformedSettings = false;
  missingSettingsAck = true;
  const training = await open("/treino-ao-vivo/controle");
  await publish(training);
  await training.getByRole("button", { name: "Recolher cabeçalho", exact: true }).click();
  await training.getByRole("alert").getByText(/O servidor não confirmou os ajustes/).waitFor();
  await training.getByRole("button", { name: "Mostrar cabeçalho", exact: true }).waitFor();
  missingSettingsAck = false;
  await training.getByRole("button", { name: "Mostrar cabeçalho", exact: true }).click();
  await training.getByRole("alert").waitFor({ state: "detached" });
  checks.push("controller settings POST requires matching acknowledgement and retains local choices after failure");
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ ok: true, checks, liveShowWrites: false }, null, 2));
} finally { await browser.close(); }
