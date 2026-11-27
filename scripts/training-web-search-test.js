import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

// Exercise the real request builders and cancellation wrapper without contacting
// OpenAI or loading the active show's store. Repertoire retrieval is a fixture.
const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-training-web-search-"));
const originalDirectory = process.cwd();
const originalFetch = globalThis.fetch;
const savedEnvironment = Object.fromEntries(["OPENAI_API_KEY", "CAIXA_PRETA_WEB_SEARCH", "CAIXA_PRETA_RESEARCH_ENABLED", "CAIXA_PRETA_SHOW_RUNTIME_DIR"].map(key => [key, process.env[key]]));
const moduleUrl = source => `data:text/javascript,${encodeURIComponent(source)}`;
const replacements = new Map([
  ["openai", moduleUrl("export default class OpenAI { responses = { create: (...args) => globalThis.__trainingWebSearchCreate(...args) }; }")],
  [path.join(repository, "lib/showState.js"), moduleUrl("export const showState = {};")],
  [path.join(repository, "lib/showMemory.js"), moduleUrl("export async function getShowKnowledgeContext() { return 'Acervo local de teste.'; }")],
  [path.join(repository, "prompts/caixaPreta.js"), moduleUrl("export function caixaPretaSystemPrompt() { return 'IDENTIDADE LOCAL DE TESTE'; }")],
  [path.join(repository, "lib/liveTrainingContext.js"), moduleUrl(`export async function liveTrainingContext(state, parentId) {
    const messages = state.liveTraining.messages;
    const parent = messages.find(message => message.id === parentId);
    const promptIndex = parent?.promptId ? messages.findIndex(message => message.id === parent.promptId) : -1;
    const history = (parent ? messages.slice(0, promptIndex + 1) : messages).filter(message => message.status === 'complete');
    return { knowledge: 'Acervo local.', repertoire: 'Repertório de teste.', feedback: '', training: '', history,
      latestInput: [...history].reverse().find(message => message.role === 'user')?.content || '' };
  }`)]
]);
registerHooks({ resolve(specifier, context, nextResolve) {
  if (replacements.has(specifier)) return { url: replacements.get(specifier), shortCircuit: true };
  let url;
  if (specifier.startsWith("@/")) url = pathToFileURL(path.join(repository, specifier.slice(2))).href;
  else if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) url = new URL(specifier, context.parentURL).href;
  if (url?.startsWith("file:")) {
    let file = fileURLToPath(url);
    if (!path.extname(file) && fs.existsSync(`${file}.js`)) file += ".js";
    if (replacements.has(file)) return { url: replacements.get(file), shortCircuit: true };
    return nextResolve(pathToFileURL(file).href, context);
  }
  return nextResolve(specifier, context);
} });

const requests = [];
const responses = [];
globalThis.__trainingWebSearchCreate = async (request, options) => {
  requests.push({ request: structuredClone(request), options });
  assert(options.signal instanceof AbortSignal, "the actual request must use the cancellable job signal");
  options.signal.throwIfAborted();
  const next = responses.shift();
  assert(next, "unexpected model call (including silent retry)");
  return typeof next === "function" ? next(request, options) : next;
};
globalThis.fetch = async () => { throw new Error("NETWORK_FORBIDDEN_IN_UNIT_TEST"); };
process.env.OPENAI_API_KEY = "test-only-no-network";
process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = path.join(directory, "runtime");
delete process.env.CAIXA_PRETA_WEB_SEARCH;
delete process.env.CAIXA_PRETA_RESEARCH_ENABLED;
process.chdir(directory);

const firstSource = { title: "Fonte consultada", url: "https://example.com/noticia" };
const secondSource = { title: "Outra fonte", url: "https://example.org/contexto" };
function response(text, researched = true) {
  return { id: "mock-response", status: "completed", output_text: text, output: [
    ...(researched ? [{ type: "web_search_call", action: { type: "search", sources: [firstSource, { ...firstSource }, { title: "Insegura", url: "javascript:alert(1)" }] } }] : []),
    { type: "message", content: [{ type: "output_text", text, annotations: researched ? [
      { type: "url_citation", ...secondSource }, { type: "url_citation", url: "file:///private/secret" }
    ] : [] }] }
  ] };
}
function stream(text, { researched = true, afterDelta } = {}) {
  return (async function* () {
    yield { type: "response.output_text.delta", delta: text };
    afterDelta?.();
    yield { type: "response.completed", response: response(text, researched) };
  })();
}
const requestPrompt = request => request.input.map(item => item.content).join("\n");
function assertTopicPolicy(request, { tarot = false } = {}) {
  // This verifies the policy sent to the model, not the model's linguistic
  // decision to search or the concision of a real generated answer.
  const instruction = request.input.filter(item => item.role === "system").map(item => item.content).join("\n");
  assert.match(instruction, /pandemia cibernética/);
  assert.match(instruction, /kits de sobrevivência|preparação para emergências/);
  assert.match(instruction, /mesmo sem pedido explícito/);
  assert.match(instruction, /referências locais datadas podem bastar/);
  assert.match(instruction, /[Rr]espeite pedidos para não pesquisar/);
  assert.match(instruction, /apenas o suficiente: uma referência pertinente e uma explicação curta/);
  assert.match(instruction, /não presuma um evento global confirmado/);
  assert(!instruction.includes("Só pesquise quando houver pedido explícito"), "the previous explicit-command restriction must not conflict with topic-based permission");
  if (tarot) {
    assert.match(instruction, /exatamente três parágrafos curtos/);
    assert.match(instruction, /No máximo \d+ palavras no total/);
  } else {
    assert.match(instruction, /parágrafo curto de duas a quatro frases/);
    assert.match(instruction, /Amplie somente se pedirem detalhes/);
  }
}
function assertResearchRequest(request, calls = 3) {
  assert.equal(request.tools.length, 1);
  assert.match(request.tools[0].type, /^web_search(?:_preview)?$/);
  assert.equal(request.tool_choice, "auto");
  assert(request.include.includes("web_search_call.action.sources"));
  assert.equal(request.max_tool_calls, calls);
  assert(!JSON.stringify(request).includes("input_image"));
  assert.match(requestPrompt(request), /pedid|solicit|expl[ií]cit/i);
}
function state() {
  return { mode: "BOOT", model: "gpt-5.6-luna", research: { researchEnabled: true, budgetMode: "normal" },
    operatorPublic: { personality: {} }, memories: [], conversation: [],
    liveTraining: { messages: [{ id: "question", role: "user", status: "complete", content: "Pesquise na internet o assunto antes de responder." }] } };
}

try {
  const { streamLiveTrainingReply, generateLiveTrainingAlternatives, generateTarotTurn } = await import("../lib/openai.js");
  const { createTarotState } = await import("../lib/tarot/state.js");
  let sources, text = "";
  responses.push(stream("Uma resposta com base nas fontes."));
  await streamLiveTrainingReply({ state: state(), onDelta: delta => { text += delta; }, onSources: value => { sources = value; } });
  assert.equal(text, "Uma resposta com base nas fontes.");
  assert.deepEqual(sources, [firstSource, secondSource]);
  assertResearchRequest(requests.at(-1).request);
  assert.equal(requests.at(-1).request.stream, true);
  assert.equal(requests.at(-1).request.store, false);
  assert.equal(requests.at(-1).request.model, "gpt-5.6-luna");

  const topical = state();
  topical.liveTraining.messages[0].content = "O que você acha de pandemia cibernética?";
  responses.push(stream("O termo descreve um risco, sem confirmar uma crise global."));
  await streamLiveTrainingReply({ state: topical, onDelta() {} });
  assertResearchRequest(requests.at(-1).request);
  assertTopicPolicy(requests.at(-1).request);
  assert.equal(requests.at(-1).request.input.at(-1).content, topical.liveTraining.messages[0].content);

  const ordinary = state();
  ordinary.liveTraining.messages[0].content = "Vamos conversar sobre a peça, sem pesquisar.";
  responses.push(stream("Uma conversa com o acervo.", { researched: false }));
  sources = undefined;
  await streamLiveTrainingReply({ state: ordinary, onDelta() {}, onSources: value => { sources = value; } });
  assert.deepEqual(sources, [], "a completed reply without web results must not invent sources");
  assert.match(requestPrompt(requests.at(-1).request), /sem pesquisar/);

  const topicalWithoutSearch = state();
  topicalWithoutSearch.liveTraining.messages[0].content = "Comente pandemia cibernética sem pesquisar.";
  responses.push(stream("Uma associação com o arquivo datado.", { researched: false }));
  await streamLiveTrainingReply({ state: topicalWithoutSearch, onDelta() {}, onSources: value => { sources = value; } });
  assertTopicPolicy(requests.at(-1).request);
  assert.equal(requests.at(-1).request.input.at(-1).content, topicalWithoutSearch.liveTraining.messages[0].content);
  assert.deepEqual(sources, []);

  const alternativesState = state();
  alternativesState.liveTraining.messages.push({ id: "answer", role: "assistant", status: "complete", promptId: "question", content: "Resposta de origem." });
  responses.push(response(JSON.stringify({ alternatives: ["Primeira.", "Segunda.", "Terceira."] })));
  const alternatives = await generateLiveTrainingAlternatives({ state: alternativesState, parentId: "answer", onSources: value => { sources = value; } });
  assert.deepEqual(alternatives, ["Primeira.", "Segunda.", "Terceira."]);
  assert.deepEqual(sources, [firstSource, secondSource]);
  assertResearchRequest(requests.at(-1).request);
  assert.equal(requests.at(-1).request.text.format.type, "json_object");

  const tarotState = state();
  tarotState.tarot = createTarotState();
  tarotState.tarot.currentCard = { source: "camera" };
  const card = { id: 0, number: 0, name: "Carta local", description: "Uma figura diante de um limite.", relations: [], relationships: [], symbolism: [], concepts: [], associations: [], uncertainties: [], elements: [{ id: "element", name: "Figura", description: "Figura cadastrada", category: "figura", uncertainty: "" }] };
  const narrative = { observation: [{ text: "Uma figura observa.", elementIds: ["element"] }], interpretation: [{ text: "O limite pede contexto.", elementIds: [] }], association: [{ text: "A notícia também desenha fronteiras.", elementIds: [] }] };
  let research;
  responses.push(response(JSON.stringify(narrative)));
  const generated = await generateTarotTurn({ state: tarotState, card, question: "Pesquise a notícia para interpretar esta carta.", onResearch: value => { research = value; } });
  assert.deepEqual(generated.webSources, [firstSource, secondSource]);
  assert.deepEqual(research.sources, [firstSource, secondSource]);
  assert.equal(research.draft, JSON.stringify(narrative));
  assertResearchRequest(requests.at(-1).request);
  assert.equal(requests.at(-1).request.text.format.type, "json_schema");
  assert.equal(requests.at(-1).request.text.format.strict, true);

  const topicalQuestion = "Como kits de emergência se relacionam com esta carta?";
  responses.push(response(JSON.stringify(narrative)));
  await generateTarotTurn({ state: tarotState, card, question: topicalQuestion });
  assertResearchRequest(requests.at(-1).request);
  assertTopicPolicy(requests.at(-1).request, { tarot: true });
  assert.equal(JSON.parse(requests.at(-1).request.input.at(-1).content).question, topicalQuestion);

  responses.push(response(JSON.stringify(narrative), false));
  const unresearched = await generateTarotTurn({ state: tarotState, card, question: "Relacione pandemia cibernética à carta sem pesquisar." });
  assertTopicPolicy(requests.at(-1).request, { tarot: true });
  assert.match(JSON.parse(requests.at(-1).request.input.at(-1).content).question, /sem pesquisar/);
  assert.deepEqual(unresearched.webSources, []);

  responses.push(response(JSON.stringify(narrative), false));
  await generateTarotTurn({ state: tarotState, card, question: "Pesquise a notícia para interpretar esta carta.", repairReason: "TAROT_NARRATIVE_TOO_LONG", webResearch: research });
  assert(!requests.at(-1).request.tools?.length, "a narrative correction must reuse evidence instead of repeating research");
  assert(requestPrompt(requests.at(-1).request).includes(firstSource.url));
  assert(requestPrompt(requests.at(-1).request).includes(narrative.association[0].text));

  for (const disabled of ["setting", "web-env", "research-env"]) {
    const disabledState = state();
    if (disabled === "setting") disabledState.research.researchEnabled = false;
    if (disabled === "web-env") process.env.CAIXA_PRETA_WEB_SEARCH = "false";
    if (disabled === "research-env") process.env.CAIXA_PRETA_RESEARCH_ENABLED = "false";
    responses.push(stream("Não consigo consultar a internet agora.", { researched: false }));
    await streamLiveTrainingReply({ state: disabledState, onDelta() {} });
    const request = requests.at(-1).request;
    assert(!request.tools?.length, `${disabled} must remove web capabilities`);
    assert.match(requestPrompt(request), /indispon[ií]vel|desativad|desabilitad/i);
    assertTopicPolicy(request);
    disabledState.tarot = tarotState.tarot;
    responses.push(response(JSON.stringify(narrative), false));
    await generateTarotTurn({ state: disabledState, card, question: topicalQuestion });
    const tarotRequest = requests.at(-1).request;
    assert(!tarotRequest.tools?.length, `${disabled} must also remove Tarot web capabilities`);
    assert.match(requestPrompt(tarotRequest), /indispon[ií]vel|desativad|desabilitad/i);
    assertTopicPolicy(tarotRequest, { tarot: true });
    delete process.env.CAIXA_PRETA_WEB_SEARCH;
    delete process.env.CAIXA_PRETA_RESEARCH_ENABLED;
  }

  const low = state(); low.research.budgetMode = "low";
  responses.push(stream("Uma fonte basta."));
  await streamLiveTrainingReply({ state: low, onDelta() {} });
  assertResearchRequest(requests.at(-1).request, 1);

  const before = requests.length;
  const cancelled = new AbortController(); cancelled.abort(new Error("CARD_REMOVED"));
  await assert.rejects(() => generateTarotTurn({ state: tarotState, card, signal: cancelled.signal }), /CARD_REMOVED/);
  assert.equal(requests.length, before, "cancellation before the call must not start transport");
  const during = new AbortController();
  responses.push(stream("Início.", { afterDelta: () => during.abort(new Error("STOP_ALL")) }));
  sources = undefined;
  await assert.rejects(() => streamLiveTrainingReply({ state: state(), signal: during.signal, onDelta() {}, onSources: value => { sources = value; } }), /STOP_ALL/);
  assert.equal(sources, undefined, "cancelled research must not publish late sources");
  assert(requests.at(-1).options.signal.aborted);

  const providerBefore = requests.length;
  responses.push(() => { throw new Error("SEARCH_PROVIDER_OFFLINE"); });
  await assert.rejects(() => generateTarotTurn({ state: tarotState, card }), /SEARCH_PROVIDER_OFFLINE/);
  assert.equal(requests.length, providerBefore + 1, "provider failure must not silently retry without research");
  assert.equal(responses.length, 0);
  console.log("TRAINING WEB SEARCH PASS: native request wiring, BOOT availability, topic-based permission and brevity/negation instructions in both channels, budgets, streaming, alternatives, strict Tarot JSON, source filtering, disabled settings, repair evidence reuse and cancellation (mock transport; no live web/model or linguistic policy validation).");
} finally {
  process.chdir(originalDirectory);
  globalThis.fetch = originalFetch;
  delete globalThis.__trainingWebSearchCreate;
  for (const [key, value] of Object.entries(savedEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  fs.rmSync(directory, { recursive: true, force: true });
}
