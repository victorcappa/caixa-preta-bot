import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readCatalog } from "../lib/tarot/catalog.js";
import { createTarotController } from "../lib/tarot/controller.js";
import { createTarotState } from "../lib/tarot/state.js";
import { saveTarotReading, readTarotReadings, backfillTarotReadings, readTarotReadingImage, tarotReadingDocuments, tarotReadingDirectory } from "../lib/tarot/reading-memory.js";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "caixa-tarot-reading-memory-"));
const previousRuntime = process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR;
process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = directory;
const checks = [];
try {
  const catalog = await readCatalog(), cards = [catalog[0], catalog[13]];
  let state = createTarotState(), session = "session-original";
  const messages = [];
  const controller = createTarotController({ get: () => state, set: value => { state = value; }, emit: () => {}, sessionId: () => session,
    runTurn: async () => {}, saveReading: saveTarotReading,
    addMessage: (role, content, source) => { const message = { id: `message-${messages.length}`, role, content, source, timestamp: new Date().toISOString() }; messages.push(message); return message; } });
  controller.control("start"); controller.control("select", { card: cards[0], cards, source: "manual-camera" });
  const job = controller.begin({ requestId: "joint-reading", question: "Lembramos da nebulosamandacaru?" });
  job.cards = cards;
  job.webSources = [{ title: "Fonte", url: "https://example.org/source" }, { title: "Inválida", url: "javascript:alert(1)" }];
  assert(controller.finish(job, { text: "A nebulosamandacaru atravessa as duas cartas.\n\nToda mudança guarda um gesto.\n\nQuem lembrará de nós?", segments: [], narrativeVersion: 3 }, []));
  const first = readTarotReadings();
  assert.equal(first.length, 1); assert.equal(first[0].question, job.question);
  assert.deepEqual(first[0].cards.map(card => card.id), [0, 13]);
  assert.equal(first[0].sessionId, session); assert.deepEqual(first[0].webSources, [{ title: "Fonte", url: "https://example.org/source" }]);
  const originalImage = fs.readFileSync(path.join(process.cwd(), "assets/tarot", cards[0].file));
  const image = readTarotReadingImage(first[0].cards[0].imageUrl.split("/").at(-1));
  assert.deepEqual(image.bytes, originalImage);
  assert.throws(() => readTarotReadingImage("../../catalog.json"), /MISSING/);
  checks.push("successful joint interpretation saves complete text, question, session, both cards, sanitized sources and immutable original card image before finish returns");

  saveTarotReading({ message: messages.at(-1), sessionId: session, cards: [catalog[2]] });
  backfillTarotReadings({ conversation: [...messages, { id: "contingency", role: "assistant", source: "tarot-contingency", content: "Do not archive" }], reliability: { sessionId: session } }, catalog);
  assert.equal(readTarotReadings().length, 1); assert.deepEqual(readTarotReadings()[0], first[0]);
  controller.control("reset"); session = "new-session";
  assert.equal(state.currentCard, null); assert.equal(readTarotReadings().length, 1);
  const persisted = JSON.parse(execFileSync(process.execPath, ["--no-warnings", "--input-type=module", "-e", `import {readTarotReadings} from ${JSON.stringify(pathToFileURL(path.resolve("lib/tarot/reading-memory.js")).href)}; process.stdout.write(JSON.stringify(readTarotReadings()));`], { env: process.env, encoding: "utf8" }));
  assert.deepEqual(persisted, first);
  checks.push("deduplication, excluded stage/contingency output, controller reset, new session and a separate Node process preserve the same durable reading");

  const stale = { id: "historical", source: "tarot-response", role: "assistant", content: "Interpretação histórica.", timestamp: "2026-01-01T00:00:00.000Z",
    tarot: { cardId: 0, cardIds: [0], version: "different-deck-version", question: "Pergunta anterior" } };
  backfillTarotReadings({ conversation: [stale], reliability: { sessionId: "historical-session" } }, catalog);
  assert.equal(readTarotReadings().length, 2);
  assert.equal(readTarotReadings().at(-1).cards[0].imageUrl, null, "a replacement image cannot impersonate a historical card");
  checks.push("historical backfill retains exact text and marks unavailable original images instead of substituting the current catalogue");

  const blocked = path.join(directory, "blocked"); fs.writeFileSync(blocked, "cannot mkdir inside a file");
  let failingState = createTarotState();
  const failing = createTarotController({ get: () => failingState, set: value => { failingState = value; }, emit: () => {}, sessionId: () => "failed-save",
    runTurn: async () => {}, saveReading: record => saveTarotReading(record, { directory: blocked }),
    addMessage: (role, content, source) => { const message = { id: "retry-save", role, content, source, timestamp: new Date().toISOString() }; messages.push(message); return message; } });
  failing.control("start"); failing.control("select", { card: cards[0], source: "manual-camera" });
  assert(failing.finish(failing.begin({ requestId: "fail" }), { text: "Leitura preservada apesar da falha de disco.", segments: [] }, []));
  assert.equal(failingState.error, "TAROT_MEMORY_SAVE_FAILED"); assert.match(failingState.response.text, /preservada/);
  fs.unlinkSync(blocked); backfillTarotReadings({ conversation: messages, reliability: { sessionId: "unused" } }, catalog, { directory: blocked });
  assert(readTarotReadings({ directory: blocked }).some(reading => reading.id === "retry-save"));
  checks.push("disk failure reports a private save error while preserving the completed response; backfill retries it after storage recovers");

  const relevant = tarotReadingDocuments("nebulosamandacaru");
  assert(relevant.length); assert.match(relevant[0].text, /GERADA PELO BOT/);
  assert.match(relevant[0].origin, /não fatos verificados/); assert(relevant.length <= 4 && relevant.reduce((sum, item) => sum + item.text.length, 0) <= 5000);
  assert.deepEqual(tarotReadingDocuments("ausenciasemcorrespondencia"), []);
  registerHooks({ resolve(specifier, context, nextResolve) {
    let url;
    if (specifier.startsWith("@/")) url = pathToFileURL(path.resolve(specifier.slice(2))).href;
    else if (specifier.startsWith(".")) url = new URL(specifier, context.parentURL).href;
    if (url?.startsWith("file:") && !path.extname(fileURLToPath(url)) && fs.existsSync(fileURLToPath(url) + ".js")) return nextResolve(url + ".js", context);
    return nextResolve(url || specifier, context);
  } });
  const { retrieveShowMemory, getShowKnowledgeContext } = await import("../lib/showMemory.js");
  const context = await retrieveShowMemory({ query: "nebulosamandacaru", state: {} });
  assert(context.selected.some(chunk => chunk.kind === "tarot-reading"));
  assert.match(await getShowKnowledgeContext({ query: "nebulosamandacaru", state: {} }), /Quem lembrará de nós/);
  assert(context.repertoire.length <= 24000 && context.selected.length <= 24);
  checks.push("shared knowledge retrieval recovers relevant past readings after session reset, labels generated creative output and obeys both archive and overall prompt budgets");
  const { showState } = await import("../lib/showState.js");
  showState.controlTarot("start"); showState.controlTarot("select", { card: cards[0], cards, source: "manual-camera" });
  const actualJob = showState.tarotController.begin({ requestId: "private-cards", question: "Privacidade da leitura" }); actualJob.cards = cards;
  actualJob.references = { private: "PRIVATE_REFERENCE_SENTINEL" };
  assert(showState.tarotController.finish(actualJob, { text: "A imagem atravessa o arquivo.", segments: [] }, []));
  const privateMessage = showState.privateSnapshot().conversation.at(-1), publicMessage = showState.snapshot().conversation.at(-1);
  assert.equal(privateMessage.tarot.cards[0].file, cards[0].file); assert(privateMessage.tarot.references);
  assert.equal(publicMessage.tarot.cards, undefined); assert.equal(publicMessage.tarot.references, undefined);
  assert.deepEqual(publicMessage.tarot.cardIds, [0, 13]);
  const { flushSnapshotWrites } = await import("../lib/showSessionPersistence.js"); await flushSnapshotWrites();
  checks.push("the real showState persists complete private card snapshots while public conversation retains card IDs and strips the private cards/reference payload");
  console.log(JSON.stringify({ ok: true, checks, directory: tarotReadingDirectory() }, null, 2));
} finally {
  if (previousRuntime === undefined) delete process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR; else process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR = previousRuntime;
  fs.rmSync(directory, { recursive: true, force: true });
}
