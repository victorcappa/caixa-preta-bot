import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createInitialAudienceWarmupState } from "../lib/audienceWarmup.js";
import { createInitialSceneZeroState } from "../lib/scene-zero/state.js";
import { normalizeControllerSettings } from "../lib/controllerSettingsSchema.js";

// All API requests and realtime updates are intercepted; no live show is changed.
const base = process.env.CAIXA_PRETA_URL || "http://localhost:3000";
const sceneZero = createInitialSceneZeroState();
sceneZero.unlock = { ...sceneZero.unlock, status: "UNLOCKED", bootComplete: true, progress: 100 };
const state = {
  revision: 1, sceneZero, globalVolume: .67,
  audienceWarmup: { ...createInitialAudienceWarmupState(), manualMode: true, phase: "questions" },
  performance: { activities: [], events: [] }, projection: { windows: {} }
};
const writes = [], failures = [], checks = [], errors = [];
let rejectVolume = false;
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  context.setDefaultTimeout(10000);
  await context.addInitScript(() => {
    localStorage.setItem("caixa-preta.global-volume", ".12");
    window.SharedWorker = class { constructor() { this.port = { postMessage() {}, start() {}, close() {} }; } };
    window.EventSource = class { close() {} };
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Synthetic audit", "NotAllowedError"); };
  });
  await context.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() !== "GET") {
      const body = request.postDataJSON();
      writes.push({ path: url.pathname, ...body });
      if (url.pathname === "/api/global-volume") {
        if (rejectVolume) return route.fulfill({ status: 503, json: { error: "Synthetic write failure" } });
        state.globalVolume = Number(body.volume);
      }
      return route.fulfill({ json: { ...state, message: `TEST ACTION ${writes.length}` } });
    }
    if (url.pathname === "/api/controller-settings") return route.fulfill({ json: { settings: normalizeControllerSettings(url.searchParams.get("scope")) } });
    return route.fulfill({ json: url.pathname === "/api/state" || url.pathname === "/api/global-volume" ? state : {} });
  });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${base}/cena-0-controller`, { waitUntil: "domcontentloaded" });
  const control = page.getByRole("complementary", { name: "Volume geral", exact: true });
  const slider = control.getByRole("slider", { name: "Volume geral", exact: true });
  const handle = control.getByRole("button", { name: "Mover controle de volume", exact: true });
  await slider.waitFor();
  await page.waitForTimeout(150);
  async function check(name, run) {
    try { await run(); checks.push(name); }
    catch (error) { failures.push({ name, error: error.message }); }
  }
  await check("server volume wins over stale browser storage without an unsolicited write", async () => {
    assert.equal(await slider.inputValue(), "0.67");
    assert.equal(writes.filter(write => write.path === "/api/global-volume").length, 0);
  });
  await check("keyboard moves only the volume control, including Shift acceleration", async () => {
    const before = await control.boundingBox(), count = writes.length;
    await handle.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const after = await control.boundingBox();
    assert(Math.abs(after.x - before.x) < 1);
    assert(Math.abs(after.y - before.y - 40) < 1);
    assert.deepEqual(writes.slice(count).filter(write => ["/api/scene-zero", "/api/audience-warmup"].includes(write.path)), []);
  });
  await check("mouse dragging respects visual scale and keeps the panel inside a resized window", async () => {
    const before = await control.boundingBox(), target = await handle.boundingBox();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2 - 200, target.y + target.height / 2 + 100, { steps: 6 });
    await page.mouse.up();
    const after = await control.boundingBox();
    assert(Math.abs(after.x - before.x + 200) < 2);
    assert(Math.abs(after.y - before.y - 100) < 2);
    await page.setViewportSize({ width: 600, height: 500 });
    await page.waitForTimeout(100);
    const resized = await control.boundingBox();
    assert(resized.x >= 0 && resized.y >= 0 && resized.x + resized.width <= 601 && resized.y + resized.height <= 501);
  });
  await check("slider, mute and unmute persist the last audible level", async () => {
    await slider.fill("0.37");
    await page.waitForFunction(() => document.querySelector('aside[aria-label="Volume geral"] strong')?.textContent === "37%");
    await control.getByRole("button", { name: "MUTE", exact: true }).click();
    await control.getByRole("button", { name: "SOM ON", exact: true }).click();
    await page.waitForTimeout(150);
    assert.equal(await slider.inputValue(), "0.37");
    assert.deepEqual(writes.filter(write => write.path === "/api/global-volume").slice(-3).map(write => write.volume), [.37, 0, .37]);
  });
  await check("failed volume writes surface an error and a later edit recovers", async () => {
    rejectVolume = true;
    await slider.fill("0.22");
    await control.getByText("OFFLINE", { exact: true }).waitFor();
    rejectVolume = false;
    await slider.fill("0.44");
    await control.getByText("READY", { exact: true }).waitFor();
    assert.equal(state.globalVolume, .44);
  });
  assert.deepEqual(errors, [], "no rendering errors");
  console.log(JSON.stringify({ ok: !failures.length, checks, failures, liveShowWrites: false }, null, 2));
  assert.deepEqual(failures, []);
} finally { await browser.close(); }
