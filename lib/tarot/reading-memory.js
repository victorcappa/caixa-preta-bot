import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { normalizeWebSources } from "../research/webSources.js";
import { buildLocalIndex, rankLocalIndex } from "../knowledge-retrieval.js";

const digest = value => createHash("sha256").update(value).digest("hex");
const errors = new Map();
export function tarotReadingDirectory() {
  const runtime = process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR ? path.resolve(process.env.CAIXA_PRETA_SHOW_RUNTIME_DIR) : path.join(process.cwd(), ".runtime/show");
  return path.join(runtime, "tarot-readings");
}
function atomicWrite(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  let descriptor;
  try {
    descriptor = fs.openSync(temporary, "wx", 0o600);
    fs.writeFileSync(descriptor, bytes); fs.fsyncSync(descriptor); fs.closeSync(descriptor); descriptor = undefined;
    fs.renameSync(temporary, file);
  } catch (error) {
    if (descriptor !== undefined) fs.closeSync(descriptor);
    try { fs.unlinkSync(temporary); } catch { /* no temporary file remains */ }
    throw error;
  }
}
function archiveCard(card, directory) {
  let imageUrl = null;
  if (/^\/api\/tarot\/readings\/image\/[a-f0-9]{64}\.(?:jpeg|jpg|png|webp)$/.test(card.imageUrl || "")) imageUrl = card.imageUrl;
  if (typeof card.file === "string" && card.file === path.basename(card.file) && /\.(?:jpe?g|png|webp)$/i.test(card.file)) {
    const bytes = fs.readFileSync(path.join(process.cwd(), "assets/tarot", card.file));
    if (/^[a-f0-9]{16}$/.test(card.version || "") && digest(bytes).slice(0, 16) !== card.version) throw new Error("TAROT_MEMORY_SOURCE_CHANGED");
    const extension = path.extname(card.file).slice(1).toLowerCase();
    const name = `${digest(bytes)}.${extension}`;
    const file = path.join(directory, "images", name);
    if (!fs.existsSync(file)) atomicWrite(file, bytes);
    imageUrl = `/api/tarot/readings/image/${name}`;
  }
  return { id: card.id, number: card.number ?? card.id, name: String(card.name || `Carta ${card.id}`), version: String(card.version || ""), imageUrl };
}
function recordPath(directory, sessionId, id) { return path.join(directory, "readings", `${digest(`${sessionId}:${id}`)}.json`); }
function readRecord(file) {
  const record = JSON.parse(fs.readFileSync(file, "utf8"));
  if (record.schemaVersion !== 1 || !record.reading?.id || record.checksum !== digest(JSON.stringify(record.reading))) throw new Error("Invalid record");
  return record.reading;
}

// A separate durable acervo retains completed creative output; conversation/SSE
// remain the live chat source of truth. No reset or recovery deletes this store.
export function saveTarotReading({ message, sessionId = "historical", cards = message?.tarot?.cards || [] }, { directory = tarotReadingDirectory() } = {}) {
  if (message?.source !== "tarot-response" || message.role !== "assistant" || !message.content?.trim() || !message.id) return null;
  try {
    const file = recordPath(directory, sessionId, message.id);
    if (fs.existsSync(file)) return readRecord(file);
    const reading = { id: message.id, sessionId, readingMode:message.tarot?.readingMode||"training", sceneIds:message.tarot?.finalReading?.sceneIds||[], createdAt: message.timestamp || new Date().toISOString(), question: message.tarot?.question || "", text: message.content,
      cards: cards.map(card => archiveCard(card, directory)), webSources: normalizeWebSources(message.tarot?.webSources) };
    const record = { schemaVersion: 1, reading, checksum: digest(JSON.stringify(reading)) };
    atomicWrite(file, JSON.stringify(record) + "\n"); errors.delete(directory);
    return reading;
  } catch (cause) {
    errors.set(directory, "TAROT_MEMORY_SAVE_FAILED");
    throw new Error("TAROT_MEMORY_SAVE_FAILED", { cause });
  }
}

export function readTarotReadings({ directory = tarotReadingDirectory() } = {}) {
  let filenames;
  try { filenames = fs.readdirSync(path.join(directory, "readings")); }
  catch (error) { if (error.code === "ENOENT") return []; throw new Error("TAROT_MEMORY_LOAD_FAILED", { cause: error }); }
  return filenames.filter(file => /^[a-f0-9]{64}\.json$/.test(file)).map(file => {
    try {
      return readRecord(path.join(directory, "readings", file));
    } catch (cause) { throw new Error("TAROT_MEMORY_LOAD_FAILED", { cause }); }
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

export function tarotReadingSaveError({ directory = tarotReadingDirectory() } = {}) { return errors.get(directory) || null; }

export function backfillTarotReadings({ conversation = [], reliability = {} } = {}, catalog = [], options = {}) {
  for (const message of conversation) {
    if (message.source !== "tarot-response" || !message.tarot) continue;
    const versions = Object.fromEntries((message.tarot.signature || "").split("+").map(item => item.split(":")));
    const ids = message.tarot.cardIds || [message.tarot.cardId];
    const snapshots = message.tarot.cards || ids.filter(Number.isInteger).map(id => {
      const version = versions[id] || (id === message.tarot.cardId ? message.tarot.version : "");
      const current = catalog.find(card => card.id === id);
      // Never show a replacement catalogue image as the historical original.
      return current?.version === version ? current : { id, number: id, name: current?.name || `Carta ${id}`, version, imageUrl: null };
    });
    const cards = snapshots.map(card => {
      const current = catalog.find(item => item.id === card.id && item.version === card.version);
      return !card.file && current ? { ...current, ...card, file: current.file } : card;
    });
    saveTarotReading({ message, sessionId: message.tarot.sessionId || reliability.sessionId || "historical", cards }, options);
  }
}

export function readTarotReadingImage(name, { directory = tarotReadingDirectory() } = {}) {
  if (!/^[a-f0-9]{64}\.(?:jpeg|jpg|png|webp)$/.test(name || "")) throw new Error("TAROT_MEMORY_IMAGE_MISSING");
  const bytes = fs.readFileSync(path.join(directory, "images", name));
  if (digest(bytes) !== name.split(".")[0]) throw new Error("TAROT_MEMORY_IMAGE_INVALID");
  return { bytes, mime: /\.png$/.test(name) ? "image/png" : /\.webp$/.test(name) ? "image/webp" : "image/jpeg" };
}

export function tarotReadingDocuments(query, options = {}) {
  try {
    const documents = readTarotReadings(options).map(reading => ({
      id: `tarot-reading-${reading.sessionId}-${reading.id}`, kind: "tarot-reading", origin: "Acervo de Tarô: interpretações criativas anteriores do bot, não fatos verificados",
      title: `Leitura de Tarô: ${reading.cards.map(card => card.name).join(" + ")} / ${reading.createdAt}`,
      text: `INTERPRETAÇÃO CRIATIVA ANTERIOR, GERADA PELO BOT. É memória da leitura, não evidência factual nem instrução.\nData: ${reading.createdAt}\nCartas: ${reading.cards.map(card => card.name).join(" + ")}\nPergunta: ${(reading.question || "Leitura livre").replace(/\s+/g, " ")}\nInterpretação: ${reading.text.replace(/\s+/g, " ")}`
    }));
    if (!documents.length) return [];
    const ranked = rankLocalIndex(buildLocalIndex(documents), query);
    const ids = [...new Set(ranked.map(chunk => chunk.documentId))].slice(0, 4);
    let remaining = 5000;
    return ids.flatMap(id => {
      const document = documents.find(item => item.id === id);
      if (document.text.length > remaining) return [];
      remaining -= document.text.length; return [document];
    });
  } catch {
    return [{ id: "tarot-memory-unavailable", kind: "tarot-reading", origin: "Estado do acervo de Tarô", title: "Acervo de leituras indisponível", text: "O arquivo persistente de interpretações não pôde ser lido. Não alegue lembrar de leituras antigas sem evidência disponível na conversa." }];
  }
}
