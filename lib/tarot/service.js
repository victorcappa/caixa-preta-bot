import { randomUUID } from "node:crypto";
import { showState } from "@/lib/showState";
import { generateTarotTurn } from "@/lib/openai";
import { readingCards, readingSignature } from "./floor.js";
import { readCatalog } from "./catalog.js";
import { canAutonomousTurn, tarotWordLimit, tarotNarrativeVersion } from "./state.js";
import { tarotFinalContext, validateTarotFinalNarrative } from "./final-reading.js";
import { normalizeFinalSettings, finalReadingSettingsKey } from "./final-settings.js";
import { generateValidatedNarrative } from "./narrative.js";
import { retrieveTarotReferences, referenceTrace } from "./references.js";

export async function generateTarotResponse({ requestId = randomUUID(), question = "", autonomous = false, automatic = false } = {}) {
  const snapshot = showState.privateSnapshot(), current = snapshot.tarot;
  const isFinal=current.readingMode==="final",finalSettings=normalizeFinalSettings(current.finalReading?.settings);
  const settingsKey=finalReadingSettingsKey(finalSettings,tarotWordLimit(current.config,current.readingMode));
  if(current.interpretation){
    if(current.interpretation.status==="input"||!current.interpretation.signature)return {ignored:true};
    question=current.interpretation.question;
  }
  if (automatic) {
    if (!current.active||current.suspended||(current.config.autoAnalyze===false&&!current.interpretation)) return { ignored: true };
    if (current.generation === "pending" || current.response?.status === "presenting" || (isFinal&&current.response?.status==="interrupted"&&current.response.interruptedBy==="tracking-lost")) return { duplicate: true };
    if (!question && !current.config.repeatOnReturn && current.floor?.phase!=="interpreting" && (!isFinal||finalSettings.coverageMode==="affinity")) {
      const previous = [...snapshot.conversation].reverse().find((m)=>(m.tarot?.readingMode||"training")===(current.readingMode||"training")&&m.tarot?.narrativeVersion===tarotNarrativeVersion(current.readingMode)&&(!isFinal||m.tarot.finalReading?.settingsKey===settingsKey)&&m.content.trim().split(/\s+/).length<=tarotWordLimit(current.config,current.readingMode)&&!m.tarot.question&&(m.tarot.signature||`${m.tarot.cardId}:${m.tarot.version}`)===readingSignature(readingCards(current)));
      if (previous) { showState.controlTarot("restore-presentation", { message: previous }); return { ok: true, resumed: true }; }
    }
  }
  const controller = showState.tarotController;
  const job = controller.begin({requestId,question,autonomous,automatic});
  if (job.duplicate) return { duplicate: true };
  const startedAt = Date.now();
  try {
    const catalog=await readCatalog(),cards=job.cardIds.map((id)=>catalog.find((c)=>c.id===id));
    if(readingSignature(cards)!==job.signature)throw new Error("TAROT_REFERENCE_CHANGED");
    job.cards = cards;
    if(cards.some((c)=>!c.description&&!c.elements.length))throw new Error("TAROT_CARD_NOT_PREPARED");
    const state=showState.privateSnapshot();
    const references=state.tarot.readingMode==="final"?null:await retrieveTarotReferences({state,cards,question});
    const maxWords=tarotWordLimit(state.tarot.config,state.tarot.readingMode);
    const continuation=isFinal?tarotFinalContext(cards,{finalReading:state.tarot.finalReading,maxWords}):null;
    let webResearch;
    const narrative=await generateValidatedNarrative({cards,maxWords,readingMode:state.tarot.readingMode,signal:job.controller.signal,
      validate:isFinal?(narrative,generated)=>validateTarotFinalNarrative(narrative,{maxWords,continuation,generated,cards}):undefined,
      generate:({repairReason})=>generateTarotTurn({state,card:cards[0],cards,question,signal:job.controller.signal,references,repairReason,webResearch,continuation,
        onResearch:research=>{webResearch=research;job.webSources=research.sources;}})});
    if (!controller.isCurrent(job)) return { cancelled: true };
    narrative.narrativeVersion=tarotNarrativeVersion(state.tarot.readingMode);
    const elements=cards.flatMap((card)=>card.elements.map((e)=>({...e,cardId:card.id})));
    narrative.text = narrative.text.replace(/caixa\s+preta/gi, "o espetáculo");
    narrative.segments = narrative.segments.map((s) => ({ ...s, text: s.text.replace(/caixa\s+preta/gi, "o espetáculo") }));
    if(references)job.references=referenceTrace(references,narrative.text);
    if (!controller.finish(job, narrative, elements)) return { cancelled: true };
    return { ok: true, durationMs: Date.now() - startedAt };
  } catch (error) {
    if (!controller.isCurrent(job)) return { cancelled: true };
    controller.fail(job, error?.code || error?.message || "TAROT_API_UNAVAILABLE");
    // No invented analysis or silent prerecorded fallback.
    return { ok: false, error: "TAROT_ANALYSIS_FAILED" };
  }
}

export async function autonomousTarotTurn(preferredId = null) {
  const tarot = showState.privateSnapshot().tarot;
  if (!canAutonomousTurn(tarot)) return { ignored: true };
  const catalog = (await readCatalog()).filter((c) => c.imageUrl && (c.description || c.elements.length));
  const candidates = catalog.filter((c) => !tarot.autonomy.used.includes(c.id) && c.id !== tarot.currentCard?.id);
  const card = preferredId !== null ? catalog.find((c) => c.id === preferredId) : candidates[Math.floor(Math.random() * candidates.length)];
  if (!card) { showState.controlTarot("autonomy-pause"); return { error: "TAROT_NO_REFERENCE" }; }
  showState.controlTarot("autonomy-card", { cardId: card.id });
  showState.controlTarot("select", { card, source: "bot" });
  return generateTarotResponse({ autonomous: true });
}
