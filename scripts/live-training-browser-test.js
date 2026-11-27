import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";

// A production source copy, disposable training data, mock provider and dedicated port.
const auditRoot = await prepareOperatorAudit();
await fs.writeFile(path.join(auditRoot, "data/training-examples.json"), "[]");
const output = await fs.mkdtemp(path.join(os.tmpdir(), "caixa-live-training-browser-"));
const base = "http://127.0.0.1:3325";
const fixture = path.join(output, "provider.json");
const webSources = [{ title: "Fonte de pesquisa de teste", url: "https://example.org/research" }];
await fs.writeFile(fixture, JSON.stringify({ chunks: ["A memória ", "da peça ", "também responde."], delay: 180, webSources }));
let occupied = false;
try { await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(700) }); occupied = true; } catch {}
assert(!occupied, "A porta 3325 já está ocupada; nenhum processo existente será encerrado.");
const server = spawn(process.execPath, ["--import", fileURLToPath(new URL("./operator-public-mock.js", import.meta.url)),
  "node_modules/next/dist/bin/next", "start", "--port", "3325", "--hostname", "127.0.0.1"], {
  cwd: auditRoot, env: { ...process.env, OPENAI_API_KEY: "audit-only", OPENAI_BASE_URL: "https://api.openai.com/v1", OPENAI_SHOW_TIMEOUT_MS: "7000",
    CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(output, "runtime"), CAIXA_PRETA_OPERATOR_MOCK: fixture }, stdio: ["ignore", "pipe", "pipe"]
});
let log = "", browser, mirror, control, publicProjection;
server.stdout.on("data", chunk => { log += chunk; });
server.stderr.on("data", chunk => { log += chunk; });
async function poll(predicate, label, timeout = 20000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (server.exitCode !== null) throw new Error(log.slice(-2500));
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 60));
  }
  throw new Error(`Timeout: ${label}`);
}
const state = async () => (await fetch(`${base}/api/state`)).json();
async function post(route, body) {
  const response = await fetch(base + route, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const value = await response.json();
  assert(response.ok, JSON.stringify(value));
  return value;
}
try {
  await poll(async () => { try { return (await fetch(`${base}/api/health?skipOptional=1`)).ok; } catch { return false; } }, "server ready");
  await post("/api/show-session", { action: "new" });
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  publicProjection = await context.newPage();
  mirror = await context.newPage(); control = await context.newPage();
  const errors = [], publicWrites = [], privateReads = [];
  for (const page of [publicProjection, mirror, control]) page.on("pageerror", error => errors.push(error.message));
  publicProjection.on("request", request => {
    if (request.url().includes("/api/live-training")) privateReads.push(request.url());
    if (request.method() !== "GET" && request.url().includes("/api/live-training")) publicWrites.push(request.url());
  });
  await publicProjection.goto(`${base}/baralho-morbido?projectionWindow=live-training-boundary-test`, { waitUntil: "domcontentloaded" });
  await poll(async () => Object.values((await state()).projection.windows || {}).some(window => window.currentPath?.startsWith("/baralho-morbido") && window.connected), "projeção existente conectada");
  const projectionNavigations = [];
  for (const page of [mirror, control]) page.on("request", request => {
    if (request.method() === "POST" && request.url().endsWith("/api/projection")) projectionNavigations.push(request.postData());
  });
  await mirror.goto(`${base}/treino-ao-vivo`, { waitUntil: "domcontentloaded" });
  await mirror.waitForURL(`${base}/treino-ao-vivo/controle`);
  await control.goto(`${base}/treino-ao-vivo/controle`, { waitUntil: "domcontentloaded" });
  const nav = control.getByRole("navigation", { name: "Controllers cênicos" });
  const tabs = await nav.getByRole("link").allTextContents();
  assert.deepEqual(tabs.slice(-3), ["Treino", "treino-ao-vivo", "pós-demo"]);
  await mirror.getByRole("textbox", { name: "Mensagem", exact: true }).waitFor();
  assert.equal(await mirror.getByRole("complementary", { name: "Parâmetros compartilhados do bot", exact: true }).count(), 1);
  assert.deepEqual(projectionNavigations, [], "abrir o treino não deve navegar a projeção existente");
  assert(new URL(publicProjection.url()).pathname === "/baralho-morbido");
  const operator = await context.newPage(), tarot = await context.newPage();
  await operator.goto(`${base}/operator`, { waitUntil: "domcontentloaded" });
  await tarot.goto(`${base}/treinamento/controle`, { waitUntil: "domcontentloaded" });
  await tarot.getByRole("button", { name: "10 — Personalidade e contexto", exact: true }).click();
  const panels = [control, operator, tarot];
  const slider = (page, name) => page.getByRole("slider", { name, exact: true });
  async function slide(page, name, value) {
    const input = slider(page, name);
    await input.fill(String(value));
    await poll(async () => (await Promise.all(panels.map(panel => slider(panel, name).inputValue()))).every(current => current === String(value)), `${name} espelhado nas três telas`);
  }
  await slider(control, "Humor").waitFor();
  await slide(control, "SARCASMO", 82);
  await slide(operator, "CURIOSIDADE", 67);
  await slide(tarot, "Humor", 23);
  await slide(control, "Linguagem poética", 81);
  await slide(operator, "Rigor analítico", 37);
  // Independent keys edited in different clients must survive concurrent writes.
  await Promise.all([slider(control, "Provocação").fill("29"), slider(tarot, "Crítica social").fill("73")]);
  await poll(async () => (await Promise.all(panels.flatMap(panel => [slider(panel, "Provocação").inputValue(), slider(panel, "Crítica social").inputValue()]))).every((value, index) => value === (index % 2 ? "73" : "29")), "edições simultâneas preservadas");
  const settings = await (await fetch(`${base}/api/operator-public`)).json();
  assert.deepEqual(Object.keys(settings).sort(), ["personality", "profile", "revision", "sessionId"]);
  assert.equal((await state()).tarot.profile, undefined, "perfil privado não deve entrar na projeção");
  await control.reload();
  await poll(async () => await slider(control, "Linguagem poética").inputValue() === "81", "perfil compartilhado após reload");
  await operator.close(); await tarot.close();
  const draft = control.getByLabel("Mensagem");
  const panel = control.locator("#live-training-parameters");
  const expandedHistory = await control.getByRole("log").boundingBox();
  await draft.fill("Rascunho preservado ao recolher.");
  await panel.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await control.getByRole("button", { name: "Recolher cabeçalho", exact: true }).click();
  assert.equal(await panel.isVisible(), true);
  assert.equal(await slider(control, "Linguagem poética").inputValue(), "81");
  assert.equal(await control.getByRole("navigation").count(), 0);
  assert.equal(await control.getByRole("heading", { name: "treino-ao-vivo", exact: true }).count(), 0);
  assert.equal(await control.getByRole("slider", { name: "Volume geral", exact: true }).count(), 0);
  assert.equal(await draft.inputValue(), "Rascunho preservado ao recolher.");
  const collapsedHistory = await control.getByRole("log").boundingBox();
  assert.equal(collapsedHistory.width, expandedHistory.width);
  assert(collapsedHistory.height > expandedHistory.height);
  const expand = control.getByRole("button", { name: "Mostrar cabeçalho", exact: true });
  const handle = await expand.boundingBox();
  assert.equal(handle.y, 12); assert.equal(handle.width, 28); assert.equal(handle.height, 28);
  await control.screenshot({ path: path.join(output, "collapsed-controls.png") });
  await poll(async () => (await (await fetch(base + "/api/controller-settings?scope=live-training-header")).json()).settings.collapsed === true, "cabeçalho recolhido salvo");
  assert.equal((await (await fetch(base + "/api/controller-settings?scope=post-demo-panel")).json()).settings.collapsed, false);
  assert.deepEqual(projectionNavigations, [], "recolher não deve navegar a projeção");
  await control.reload();
  await poll(async () => await expand.isVisible(), "cabeçalho recolhido após reload");
  assert.equal(await panel.isVisible(), true);
  await expand.click();
  assert.equal(await panel.isVisible(), true);
  assert.equal(await slider(control, "Linguagem poética").inputValue(), "81");
  assert.equal(await control.getByRole("navigation").count(), 1);
  assert.equal(await control.getByRole("heading", { name: "treino-ao-vivo", exact: true }).count(), 0);
  assert.equal(await control.locator('[data-public-module="live-training-header"]').count(), 0, "treino não tem cabeçalho interno");
  await draft.fill("Como Morel atravessa a memória desta peça? Pesquise na internet para responder.");
  const firstResponse = control.waitForResponse(response => response.url().endsWith("/api/live-training") && response.request().method() === "POST");
  await draft.press("Enter");
  const accepted = await firstResponse;
  assert(accepted.ok(), JSON.stringify(await accepted.json()));
  await mirror.locator('[data-role="user"]').filter({ hasText: "Como Morel" }).waitFor();
  await mirror.locator('[data-role="assistant"] [data-typing="true"]').waitFor();
  const typing = await control.locator('[data-role="assistant"] [data-typing="true"]').elementHandle();
  assert(typing);
  await control.getByRole("button", { name: "Recolher cabeçalho", exact: true }).click();
  assert.equal(await typing.evaluate(element => element.isConnected), true, "recolher deve preservar a fala montada");
  await expand.click();
  assert.equal(await typing.evaluate(element => element.isConnected), true, "reabrir deve preservar a fala montada");
  await mirror.getByText("A memória da peça também responde.", { exact: true }).waitFor();
  await control.getByText("A memória da peça também responde.", { exact: true }).waitFor();
  for (const page of [mirror, control]) {
    const source = page.getByRole("navigation", { name: "Fontes da pesquisa" }).getByRole("link");
    await source.waitFor();
    assert.equal(await source.getAttribute("href"), webSources[0].url);
    assert.equal(await source.getAttribute("target"), "_blank");
    assert.equal(await page.locator('[data-role="assistant"] p').first().innerText(), "A memória da peça também responde.");
  }
  assert.deepEqual((await state()).liveTraining.messages.at(-1).sources, webSources);
  await mirror.screenshot({ path: path.join(output, "second-control-research-sources.png") });
  await control.screenshot({ path: path.join(output, "control-research-sources.png") });
  // Geometry is relative to the conversation canvas, excluding private controls.
  const moduleRect = (page, id) => page.locator(`[data-public-module="${id}"]`).evaluate(element => {
    const bounds = element.closest('[data-public-layout-canvas]').getBoundingClientRect(), box = element.getBoundingClientRect();
    return { x: (box.x - bounds.x) * 100 / bounds.width, y: (box.y - bounds.y) * 100 / bounds.height,
      width: box.width * 100 / bounds.width, height: box.height * 100 / bounds.height };
  });
  const sameRect = (a, b) => a && b && ['x', 'y', 'width', 'height'].every(key => Math.abs(a[key] - b[key]) < .15);
  const conversationId = "live-training-conversation";
  const savedRect = async () => (await state()).operatorPublic.composition.modules[conversationId];
  const waitLayout = async expected => {
    await poll(async () => sameRect(await savedRect(), expected), "layout salvo");
    await poll(async () => sameRect(await moduleRect(mirror, conversationId), expected), "layout espelhado no segundo controle");
  };
  const initialComposition = (await state()).operatorPublic.composition;
  const textSize = page => page.locator('[data-role="assistant"] p').first().evaluate(element => parseFloat(getComputedStyle(element).fontSize));
  const originalSize = await textSize(mirror);
  await draft.fill("Rascunho preservado nos ajustes.");
  await control.getByRole("button", { name: "AJUSTAR LAYOUT", exact: true }).click();
  assert.equal(await mirror.getByRole("button", { name: /^Mover (conversa|cabeçalho) do treino$/ }).count(), 0, "alças ficam só na janela em edição");
  const historyNode = await control.getByRole("log").elementHandle();
  const beforeResize = await moduleRect(control, conversationId);
  const canvas = await control.locator('[data-public-layout-canvas]').boundingBox();
  const resize = await control.getByRole("button", { name: "Redimensionar conversa do treino", exact: true }).boundingBox();
  await control.mouse.move(resize.x + resize.width / 2, resize.y + resize.height / 2);
  await control.mouse.down();
  await control.mouse.move(resize.x + resize.width / 2 - canvas.width * .15, resize.y + resize.height / 2 - canvas.height * .12, { steps: 8 });
  await control.mouse.up();
  const resized = { ...beforeResize, width: beforeResize.width - 15, height: beforeResize.height - 12 };
  await waitLayout(resized);
  const move = control.getByRole("button", { name: "Mover conversa do treino", exact: true });
  await move.press("Shift+ArrowRight"); await move.press("ArrowDown");
  const moved = { ...resized, x: resized.x + 5, y: resized.y + 1 };
  await waitLayout(moved);
  assert.equal(await control.getByRole("button", { name: "Redimensionar cabeçalho do treino", exact: true }).count(), 0);
  let failLayoutOnce = true;
  await control.route("**/api/operator-public", route => {
    if (failLayoutOnce && route.request().method() === "POST" && route.request().postDataJSON()?.composition?.textScales?.[conversationId]) {
      failLayoutOnce = false;
      // A stale process can return 200 while discarding new module ids.
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ operatorPublic: { composition: initialComposition } }) });
    }
    return route.continue();
  });
  await control.getByRole("slider", { name: "Escala do texto da conversa", exact: true }).fill("150");
  await control.getByRole("alert").waitFor();
  assert.equal(await control.getByRole("slider", { name: "Escala do texto da conversa", exact: true }).inputValue(), "150");
  await control.getByRole("button", { name: "TENTAR SALVAR NOVAMENTE", exact: true }).click();
  await poll(async () => Math.abs(await textSize(mirror) - originalSize * 1.5) < .15, "escala salva após falha e espelhada");
  await control.unroute("**/api/operator-public");
  assert.equal(await historyNode.evaluate(element => element.isConnected), true, "ajustar não remonta o histórico");
  assert.equal(await draft.inputValue(), "Rascunho preservado nos ajustes.");
  await control.screenshot({ path: path.join(output, "live-training-layout-handles.png") });
  await control.getByRole("button", { name: "CONCLUIR AJUSTES", exact: true }).click();
  await poll(async () => await control.getByRole("button", { name: /^Mover (conversa|cabeçalho) do treino$/ }).count() === 0, "concluir oculta alças após salvar");
  await mirror.reload();
  await poll(async () => sameRect(await moduleRect(mirror, conversationId), moved), "reload mantém geometria");
  await poll(async () => Math.abs(await textSize(mirror) - originalSize * 1.5) < .15, "reload mantém escala");
  await mirror.getByRole("button", { name: "AJUSTAR LAYOUT", exact: true }).click();
  await mirror.getByRole("button", { name: "Mover conversa do treino", exact: true }).press("ArrowRight");
  await waitLayout({ ...moved, x: moved.x + 1 });
  await mirror.getByRole("button", { name: "RESTAURAR LAYOUT", exact: true }).click();
  await poll(async () => {
    const composition = (await state()).operatorPublic.composition;
    return !composition.modules[conversationId] && !composition.modules["live-training-header"] && !composition.textScales[conversationId];
  }, "restaurar layout do treino");
  assert.deepEqual((await state()).operatorPublic.composition, initialComposition, "restaurar treino preserva outras composições");
  await mirror.getByRole("button", { name: "CONCLUIR AJUSTES", exact: true }).click();
  await control.getByRole("button", { name: "Recolher cabeçalho", exact: true }).click();
  assert.equal(await panel.isVisible(), true);
  await control.getByRole("button", { name: "AJUSTAR LAYOUT", exact: true }).click();
  await control.getByRole("button", { name: "Mover conversa do treino", exact: true }).waitFor();
  await control.getByRole("button", { name: "CONCLUIR AJUSTES", exact: true }).click();
  await expand.click(); await draft.fill("");
  await control.getByRole("button", { name: "PERFEITO", exact: true }).click();
  await poll(async () => (await control.getByRole("button", { name: "PERFEITO", exact: true }).getAttribute("aria-pressed")) === "true", "perfect feedback saved");
  await control.getByRole("button", { name: "QUASE", exact: true }).click();
  await poll(async () => (await (await fetch(`${base}/api/live-training`)).json()).liveTraining.messages.some(message => message.rating === "almost"), "one-click almost rating");
  const examples = JSON.parse(await fs.readFile(path.join(auditRoot, "data/training-examples.json"), "utf8"));
  assert.equal(examples.filter(example => example.source === "live-training").length, 1);
  assert.equal(examples.find(example => example.source === "live-training").rating, "almost");
  const input = JSON.parse(await fs.readFile(`${fixture}.request.json`, "utf8"));
  const prompt = JSON.stringify(input.input);
  assert(prompt.includes("knowledge/dramaturgy.md") && prompt.includes("Morel") && prompt.includes("ACERVO RECUPERADO"));
  assert(prompt.includes("SARCASMO: 82%") && prompt.includes("CURIOSIDADE: 67%") && prompt.includes("Humor: 23%") && prompt.includes("Linguagem poética: 81%"));
  assert.deepEqual(input.tools.map(tool => tool.type), ["web_search"], "a conversa recebe somente a busca web hospedada");
  assert.equal(input.tool_choice, "auto");
  assert(input.include.includes("web_search_call.action.sources"));
  await fs.writeFile(fixture, JSON.stringify({ principalText: JSON.stringify({ alternatives: ["O arquivo responde ao corpo.", "A ausência também deixa rastro.", "Uma cópia pede outra lembrança."] }), webSources }));
  await control.getByRole("button", { name: "GERAR ALTERNATIVAS", exact: true }).click();
  await mirror.getByText("Uma cópia pede outra lembrança.", { exact: true }).waitFor();
  assert.equal(await mirror.getByText("CAIXA · ALTERNATIVA", { exact: true }).count(), 3);
  assert.equal(await control.getByRole("button", { name: "RUIM", exact: true }).count(), 4);
  const snapshot = await state();
  for (const message of snapshot.liveTraining.messages.filter(message => message.role === "assistant")) assert.deepEqual(message.sources, webSources);
  assert(!JSON.stringify(snapshot.liveTraining).includes('"rating"'));
  assert.equal(snapshot.sceneZero.stage, "idle", "a conversa não pode avançar a dramaturgia");
  await mirror.screenshot({ path: path.join(output, "second-control-conversation.png") });
  await control.screenshot({ path: path.join(output, "private-controls.png") });
  await mirror.route("**/api/events?*", route => route.abort());
  await mirror.reload();
  await mirror.getByText("Uma cópia pede outra lembrança.", { exact: true }).waitFor();
  await fs.writeFile(fixture, JSON.stringify({ chunks: ["Mesmo sem SSE, ", "a conversa chega."], delay: 180 }));
  await draft.fill("Continue sem mudar de cena.");
  await control.getByRole("button", { name: "ENVIAR", exact: true }).click();
  await mirror.getByText("Mesmo sem SSE, a conversa chega.", { exact: true }).waitFor();
  await fs.writeFile(fixture, JSON.stringify({ mode: "failure" }));
  await draft.fill("Uma tentativa com falha.");
  await draft.press("Enter");
  await control.getByRole("alert").waitFor();
  await control.waitForFunction(() => document.getElementById("live-training-message")?.value === "Uma tentativa com falha.");
  assert.equal(await draft.inputValue(), "Uma tentativa com falha.");
  const beforeRetry = (await state()).liveTraining.messages.filter(message => message.role === "user").length;
  await fs.writeFile(fixture, JSON.stringify({ chunks: ["A conversa ", "continua."], delay: 100 }));
  await draft.press("Enter");
  await mirror.getByText("A conversa continua.", { exact: true }).waitFor();
  assert.equal((await state()).liveTraining.messages.filter(message => message.role === "user").length, beforeRetry, "retry não deve duplicar a mensagem enviada");
  await fs.writeFile(fixture, JSON.stringify({ chunks: ["Uma fala ", "que ainda ", "não terminou."], delay: 700 }));
  const sessionId = (await state()).reliability.sessionId;
  const sending = post("/api/live-training", { action: "send", sessionId, text: "Interrompa esta fala.", requestId: "stop-check" }).catch(() => {});
  await poll(async () => (await state()).liveTraining.status === "generating", "stream before STOP ALL");
  await post("/api/operator", { command: "/stopall" });
  await sending;
  assert.equal((await state()).liveTraining.messages.at(-1).status, "cancelled");
  // Inspect what actually crossed the provider boundary, beyond the permanent summary.
  await post("/api/show-session", { action: "new" });
  await fs.writeFile(fixture, JSON.stringify({ chunks: ["Um arquivo em desenvolvimento."], delay: 50 }));
  await post("/api/live-training", { action: "send", sessionId: (await state()).reliability.sessionId,
    text: "O que o rascunho propõe na cena 9, com a bicicleta e o milagre?", requestId: "source-coverage" });
  await poll(async () => (await state()).liveTraining.status === "idle", "source-coverage reply");
  const sourceRequest = JSON.parse(await fs.readFile(`${fixture}.request.json`, "utf8"));
  const recoveredText = sourceRequest.input.find(message => message.content?.startsWith("ACERVO RECUPERADO"))?.content || "";
  assert(recoveredText.includes("Texto caixa preta.pdf") && recoveredText.includes("página 32") && recoveredText.includes("bicicleta"));
  assert(JSON.stringify(sourceRequest.input).includes("Mala 2 → Mala 1 → Mala 3"));
  assert.equal(await publicProjection.getByRole("log", { name: "Conversa do treino ao vivo", exact: true }).count(), 0, "conversa privada não aparece na projeção existente");
  assert.deepEqual(projectionNavigations, [], "treino permanece independente da projeção");
  assert.deepEqual(publicWrites, []);
  assert.deepEqual(privateReads, []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ ok: true, liveModel: false, physicalMicrophone: false, output,
    checks: ["legacy public URL redirects to controller; opening training preserves the existing projection", "retractable header keeps sidebar, saves independent preference, preserves draft/typing without projection navigation", "no title/brand header; local conversation move/resize handles, text scale failure/retry, second-controller sync, reload and scoped restore without remounting history or losing draft", "bidirectional Operator/Tarot/live parameter mirroring and concurrent edits", "shared parameters reach provider prompt", "native hosted search only; controller clickable sources and alternative sources remain separate from typed speech", "conversation and typing across two controllers", "private one-click feedback/upsert", "PDF page 32 at actual provider boundary and current suitcase precedence", "three alternatives in the controller", "reload/polling without SSE", "failure/retry without duplicate", "STOP ALL", "public/private boundary"] }, null, 2));
} catch (error) {
  await mirror?.screenshot({ path: path.join(output, "failure-second-control.png") }).catch(() => {});
  await control?.screenshot({ path: path.join(output, "failure-control.png") }).catch(() => {});
  console.log("Failure evidence:", output);
  throw error;
} finally {
  await browser?.close();
  if (server.exitCode === null) { server.kill("SIGTERM"); await new Promise(resolve => server.once("exit", resolve)); }
  await fs.writeFile(path.join(output, "server.log"), log);
}
