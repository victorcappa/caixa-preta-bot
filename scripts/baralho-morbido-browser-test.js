import assert from "node:assert/strict";
import { chromium } from "playwright";

// This suite resets its target. Require an explicitly isolated local server.
const base = process.env.CAIXA_PRETA_URL;
assert(base, "CAIXA_PRETA_URL deve apontar para um servidor de teste isolado.");
const target = new URL(base);
assert(["localhost", "127.0.0.1"].includes(target.hostname) && target.port && target.port !== "3000",
  "O teste não pode usar a apresentação da porta 3000.");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const errors = [];
const state = async () => (await (await context.request.get(`${base}/api/baralho-morbido`)).json());
async function until(predicate, label, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  const deck = await state();
  throw new Error(`Timeout: ${label}: ${JSON.stringify({ phase: deck.phase, displayConnections: deck.displayConnections, usedIds: deck.usedIds, errors })}`);
}
try {
  await context.request.post(`${base}/api/operator`, { data: { command: "/reset" } });
  await context.request.post(`${base}/api/baralho-morbido`, { data: { action: "reset" } });
  const deck = await state();
  assert(deck.totalCards > 0, "O baralho precisa conter vídeos locais.");
  for (const card of deck.cards) {
    const response = await context.request.get(`${base}${card.video.src}`, { headers: { range: "bytes=0-127" } });
    assert.equal(response.status(), 206, `${card.id}: vídeo deve aceitar range`);
    assert.equal((await response.body()).length, 128, `${card.id}: arquivo deve conter dados`);
    assert.match(response.headers()["content-type"], /^video\//);
  }
  const display = await context.newPage();
  const controller = await context.newPage();
  controller.on("dialog", dialog => dialog.accept());
  for (const page of [display, controller]) page.on("pageerror", error => errors.push(error.message));
  await display.goto(`${base}/baralho-morbido`, { waitUntil: "domcontentloaded" });
  await controller.goto(`${base}/baralho-morbido-controller`, { waitUntil: "domcontentloaded" });
  await until(async () => (await state()).displayConnections === 1, "registro da tela pública");
  const draw = controller.getByRole("button", { name: "EMBARALHAR / SORTEAR PROXIMA", exact: true });
  await draw.click();
  const first = await state();
  assert.equal(first.usedIds.length, 1);
  const repeated = await context.request.post(`${base}/api/baralho-morbido`, { data: { action: "draw" } });
  assert.equal(repeated.status(), 409, "sorteio concorrente durante animação deve ser rejeitado");
  await until(async () => (await state()).phase === "PLAYING", "animação e revelação da primeira carta");
  await display.waitForFunction(() => [...document.querySelectorAll('video[data-playback="playing"]')]
    .some(video => video.readyState >= 2 && video.videoWidth > 0 && video.currentTime > 0), null, { timeout: 15000 });
  await controller.getByRole("button", { name: "SORTEAR PROXIMA", exact: true }).click();
  await until(async () => (await state()).phase === "PLAYING" && (await state()).usedIds.length === 2, "segunda carta");
  const second = await state();
  assert.equal(new Set(second.usedIds).size, 2, "as cartas não devem repetir");
  await controller.getByRole("button", { name: "REINICIAR BARALHO", exact: true }).click();
  await until(async () => { const value = await state(); return value.phase === "IDLE" && value.usedIds.length === 0; }, "reset do baralho");
  await display.waitForFunction(() => !document.querySelector('video[data-playback="playing"]'));
  assert.deepEqual(errors, [], "telas devem funcionar sem erros de JavaScript");
  console.log(JSON.stringify({ ok: true, cards: deck.totalCards, checks: ["all video ranges", "public connection", "draw/reveal/playback", "busy guard", "no repeat", "reset"], physicalAudio: false }));
} finally {
  await context.request.post(`${base}/api/operator`, { data: { command: "/reset" } }).catch(() => {});
  await context.close();
  await browser.close();
}
