import assert from "node:assert/strict";
import { chromium } from "playwright";

// Writes stay inside an explicitly selected disposable presentation server.
const base = process.env.CAIXA_PRETA_URL;
assert(base, "CAIXA_PRETA_URL deve apontar para um servidor de teste isolado.");
const target = new URL(base);
assert(["localhost", "127.0.0.1"].includes(target.hostname) && target.port && target.port !== "3000",
  "O teste não pode usar a apresentação da porta 3000.");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const errors = [], results = [];
async function post(path, body) {
  const response = await context.request.post(base + path, { data: body });
  assert(response.ok(), await response.text());
  return response.json();
}
try {
  await post("/api/operator", { command: "/reset" });
  for (const id of ["transicao-psicodelica", "tea-for-two", "piloto-videogame", "tecnologia-floresta"]) {
    const response = await context.request.get(`${base}/api/controller-cues?id=${id}`);
    assert(response.ok());
    const { config } = await response.json();
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${base}/${id}-controller`, { waitUntil: "domcontentloaded" });
    let playable = 0, placeholders = 0;
    for (const cue of config.cues) {
      const button = page.getByRole("button", { name: `Tocar ${cue.label}`, exact: true });
      await button.waitFor();
      if (cue.type !== "text" && !cue.assetPath) {
        assert.equal(await button.isDisabled(), true, `${id}/${cue.label}: pad sem arquivo deve estar desabilitado`);
        placeholders++;
        continue;
      }
      assert.equal(await button.isEnabled(), true, `${id}/${cue.label}: cue configurado deve estar disponível`);
      if (cue.assetPath) {
        const asset = await context.request.get(`${base}/api/game-assets?file=${encodeURIComponent(cue.assetPath)}`, { headers: { range: "bytes=0-127" } });
        assert.equal(asset.status(), 206, `${id}/${cue.label}: mídia local disponível`);
      }
      const played = await post("/api/controller-cues/play", { controllerId: id, cue: { ...cue, volume: 0 } });
      const scene = played.state;
      if (cue.type === "audio") assert(scene.audioCues.some(item => item.id === cue.id && item.controllerId === id));
      else assert.equal(scene.cue.id, cue.id);
      const stopped = await post("/api/controller-cues/play", { controllerId: id, action: "stop-all" });
      assert(!stopped.state.audioCues.some(item => item.controllerId === id), "STOP deve remover apenas as vozes desta cena");
      assert(stopped.state.controllerId !== id || !stopped.state.cue, "STOP deve limpar o cue visual desta cena");
      playable++;
    }
    results.push({ controller: id, playable, placeholders });
    await page.close();
  }
  assert.deepEqual(errors, [], "controllers não devem lançar erros de JavaScript");
  console.log(JSON.stringify({ ok: true, results, physicalAudio: false }));
} finally {
  await context.request.post(`${base}/api/operator`, { data: { command: "/reset" } }).catch(() => {});
  await context.close();
  await browser.close();
}
