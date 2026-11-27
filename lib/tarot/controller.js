import { createHallucination, patchHallucination, transport, removeHallucination, selectHallucination, defaultEffect, EFFECTS, builtInPreset, elapsed } from "./hallucination.js";
import { randomUUID } from "node:crypto";
import { referenceSettings, normalizeContemporaryContext } from "./reference-settings.js";
import { normalizeExpressionProfile } from "../operatorPublic.js";
import { normalizeWebSources } from "../research/webSources.js";
import { canAutonomousTurn, restoredTarotState, normalizeTarotConfig, normalizeTarotVisual, tarotNarrativeVersion } from "./state.js";
import { createFinalReadingState, normalizeFinalSettings, recordFinalCoverage } from "./final-settings.js";

import { createFloorState, readingCards, readingSignature, normalizeFloorLayout, sameFloorLayout, nearby, removalInstruction, FLOOR_INVITATION, FLOOR_CLOSING } from "./floor.js";

// A facet of showState, with its existing revision, recovery, conversation and SSE.
export function createTarotController({ get, set, emit, addMessage, runTurn, sessionId, saveReading }) {
  let pending = null;
  let timer = null,lastFloorPublish=0;
  function publish() { get().sequence++; emit({ type: "tarot" }); }
  function cancel() {
    clearTimeout(timer); timer = null;
    pending?.controller.abort("TAROT_INTERRUPTED"); pending = null;
    const state = get();
    state.requestId = null; state.generation = "idle";
    if (state.response?.status === "presenting") state.response.status = "interrupted";
  }
  function pause() {
    cancel();get().suspended=true;transport(get().hallucination||=createHallucination(),"stop");
    if (get().autonomy.status === "running") get().autonomy.status = "paused";
  }
  function schedule() {
    clearTimeout(timer);
    const state = get();
    if (state.autonomy.status !== "running") return;
    if (!canAutonomousTurn(state)) {
      if (state.autonomy.count >= state.config.maxCards || Date.now() - state.autonomy.startedAt >= state.config.maxDurationMs) {
        state.autonomy.status = "finished"; publish();
      }
      return;
    }
    timer = setTimeout(() => { timer = null; void runTurn().catch(() => { pause(); get().error = "TAROT_AUTONOMY_FAILED"; publish(); }); }, state.config.intervalMs);
    timer.unref?.();
  }
  function stageLine(text) {
    cancel();const message=addMessage("assistant",text,"tarot-stage");
    get().response={id:message.id,text,segments:[{text,elementIds:[],start:0}],elements:[],origin:"stage",status:"presenting",presentedChars:0};
  }
  function inviteFloor(){transport(get().hallucination||=createHallucination(),"stop");get().autonomy.status="off";get().floor=createFloorState();get().floor.phase="inviting";stageLine(FLOOR_INVITATION);}
  function begin({ requestId = randomUUID(), question = "", autonomous = false,automatic=false } = {}) {
    const state = get();
    const interpretation=state.interpretation;
    if(interpretation){
      if(interpretation.status==="input"||!interpretation.signature)throw new Error("TAROT_AWAIT_QUESTION_CARD");
      question=interpretation.question;
    }
    if (state.recentRequestIds.includes(requestId)) return { duplicate: true };
    if (!state.active || !state.currentCard) throw new Error("TAROT_NOT_READY");
    if(!["idle","interpreting"].includes(state.floor.phase))throw new Error("TAROT_AWAIT_REVEAL");
    if(state.suspended&&(automatic||autonomous))throw new Error("TAROT_PAUSED");
    if(!automatic&&!autonomous)state.suspended=false;
    if (pending || state.response?.status === "presenting") throw new Error("TAROT_BUSY");
    clearTimeout(timer);
    if (question) addMessage("user", question, "tarot-question");
    const controller = new AbortController();
    pending = { requestId, controller, cardId: state.currentCard.id, source: state.currentCard.source,
      readingMode:state.readingMode||"training", version: state.currentCard.version, signature:readingSignature(readingCards(state)),cardIds:readingCards(state).map((c)=>c.id),session: sessionId(), question, autonomous };
    state.requestId = requestId; state.generation = "pending"; state.error = null;
    state.recentRequestIds = [...state.recentRequestIds, requestId].slice(-100);
    if(interpretation)interpretation.status="generating";
    publish();
    return pending;
  }
  function isCurrent(job) {
    const state = get();
    return pending === job && !job.controller.signal.aborted && job.session === sessionId() && state.active &&
      (state.readingMode||"training") === job.readingMode && readingSignature(readingCards(state)) === job.signature && state.currentCard?.source === job.source;
  }
  function finish(job, narrative, elements) {
    if (!isCurrent(job)) return false;
    const state = get();
    const message = addMessage("assistant", narrative.text, "tarot-response");
    // Shared conversation owns the live presentation. The durable acervo stores
    // only completed interpretations with the actual cards used in this round.
    const webSources = normalizeWebSources(job.webSources);
    message.tarot = { readingMode:job.readingMode,cardId:job.cardId,version:job.version,cardIds:job.cardIds,signature:job.signature,segments:narrative.segments,narrativeVersion:narrative.narrativeVersion,question:job.question,webSources,
      sessionId: job.session, cards: structuredClone(job.cards || readingCards(state)) };
    if (job.references) message.tarot.references = job.references;
    if (narrative.finalReading) message.tarot.finalReading = structuredClone(narrative.finalReading);
    try { saveReading?.({ message, sessionId: job.session, cards: message.tarot.cards }); }
    catch { state.error = "TAROT_MEMORY_SAVE_FAILED"; }
    if (job.question) state.answeredQuestions++;
    state.response = { ...narrative, webSources, id: message.id, elements, status: "presenting", presentedChars: 0 };
    if(state.interpretation)state.interpretation.status="presenting";
    state.generation = "idle"; state.requestId = null; pending = null;
    publish();
    return true;
  }
  function fail(job, code) {
    if (!isCurrent(job)) return false;
    if(get().interpretation)get().interpretation.status="waiting";
    pending = null; get().requestId = null; get().generation = "failed";
    get().error = code; get().autonomy.status = get().autonomy.status === "running" ? "paused" : get().autonomy.status;
    publish(); return true;
  }
  function control(action, data = {}) {
    const state = get();
    const h=state.hallucination ||= createHallucination();
    if(action === "final-settings") {
      state.finalReading ||= createFinalReadingState();
      const settings=normalizeFinalSettings(data.settings,state.finalReading.settings);
      const changed=JSON.stringify(settings)!==JSON.stringify(state.finalReading.settings);
      state.finalReading.settings=settings;
      if(changed&&state.readingMode==="final"&&pending){
        cancel();if(state.interpretation?.status==="generating")state.interpretation.status="waiting";
      }
    } else if(action === "final-coverage-reset") {
      state.finalReading=createFinalReadingState(state.finalReading?.settings);
      if(state.readingMode==="final"){cancel();state.response=null;state.interpretation=null;}
    } else if(action === "hallucination") {patchHallucination(h,data.patch);}
    else if(action === "hallucination-transport") {
      if(!["play","pause","stop","restart"].includes(data.command))throw new Error("TAROT_TRANSPORT_INVALID");
      if(["play","restart"].includes(data.command)&&(!state.active||!state.currentCard||state.suspended))throw new Error("TAROT_NOT_READY");
      transport(h,data.command,state.currentCard?.id,readingSignature(readingCards(state)));
      if(["play","restart"].includes(data.command)){h.run.absent=false;}
    } else if(action === "hallucination-manual") {
      if(!EFFECTS[data.effect]||!["on","off","timeline"].includes(data.mode))throw new Error("TAROT_EFFECT_INVALID");
      if(data.mode==="on"&&h.run.status==="stopped"){if(!state.active||!state.currentCard||state.suspended)throw new Error("TAROT_NOT_READY");transport(h,"restart",state.currentCard.id,readingSignature(readingCards(state)));h.run.manualOnly=true;}
      if(data.mode==="timeline")delete h.run.overrides[data.effect];
      else h.run.overrides[data.effect]={mode:data.mode,until:data.mode==="off"?1e12:elapsed(h)+h.effects[data.effect].duration};
    } else if(action === "hallucination-reset-effect") {if(EFFECTS[data.effect]){h.effects[data.effect]=defaultEffect(data.effect);delete h.run.overrides[data.effect];}}
    else if(action === "hallucination-next-face"){h.run.assetIndex=(h.run.assetIndex||0)+1;}
    else if(action === "hallucination-count-reset"){h.seenCards=[];}
    else if(action === "hallucination-assets"){h.assets=data.assets;}
    else if(action === "hallucination-memory"){
      if (!Array.isArray(data.memories) || data.memories.length>30 || data.memories.some(m=>typeof m.text!=='string'||m.text.length>120000)) throw new Error("TAROT_DOCUMENT_LIMIT");
      h.memories=data.memories.map(m=>({id:`${m.id||randomUUID()}`.slice(0,80),title:`${m.title||"Documento"}`.slice(0,120),text:m.text,enabled:m.enabled!==false,personIds:Array.isArray(m.personIds)?m.personIds.filter(id=>typeof id==='string').slice(0,30):[]}));
    } else if(action === "hallucination-preset") {
      if(data.operation==="save"){const name=`${data.name||"Personalizado"}`.slice(0,80);h.presets=[...h.presets.filter(p=>p.name!==name),{name,patch:{effects:structuredClone(h.effects),events:structuredClone(h.events),afterCards:h.afterCards,automatic:h.automatic,randomEnabled:h.randomEnabled===true,randomChance:h.randomChance??50,requireFusion:h.requireFusion,onRemoval:h.onRemoval,eligibleCardIds:h.eligibleCardIds}}].slice(-30);}
      else if(data.operation==="delete")h.presets=h.presets.filter(p=>p.name!==data.name);
      else {if(data.name!=="personalizado"){const patch=h.presets.find(p=>p.name===data.name)?.patch||builtInPreset(data.name);patchHallucination(h,patch);}h.preset=data.name;}
    } else if(action==="hallucination-card-return"){
      if(state.camera.owner!==data.owner||state.camera.leaseUntil<Date.now())throw new Error("TAROT_CAMERA_NOT_OWNER");
      if(h.randomEnabled&&h.run.absent&&["idle","interpreting"].includes(state.floor.phase)&&data.signature===readingSignature(readingCards(state)))selectHallucination(h,readingCards(state),data.signature,{active:state.active,suspended:state.suspended,newVisit:true});
    } else if(action.startsWith("hallucination"))throw new Error("TAROT_ACTION_UNKNOWN");
    else if (action === "claim-camera") {
      if (typeof data.owner !== "string" || !/^[\w-]{1,100}$/.test(data.owner)) throw new Error("TAROT_OWNER_INVALID");
      if (state.camera.owner && state.camera.owner !== data.owner && state.camera.leaseUntil > Date.now()) throw new Error("TAROT_CAMERA_OWNED");
      state.camera.owner = data.owner; state.camera.leaseUntil = Date.now() + 15000;
      // A lease heartbeat doesn't need to generate an SSE snapshot.
      return { owner: data.owner, camera: structuredClone(state.camera) };
    }
    if(action.startsWith("hallucination")||["final-settings","final-coverage-reset"].includes(action)){publish();return {ok:true};}
    if (action === "camera-status") {
      if (state.camera.owner !== data.owner || state.camera.leaseUntil < Date.now()) throw new Error("TAROT_CAMERA_NOT_OWNER");
      state.camera.status = `${data.status || "waiting"}`.slice(0, 60);
      if (Array.isArray(data.devices)) state.camera.devices = data.devices.slice(0, 20).map((d) => ({ deviceId: `${d.deviceId}`.slice(0, 200), label: `${d.label}`.slice(0, 100) }));
      if (data.error) state.error = `${data.error}`.slice(0, 160);
      if (data.metrics && typeof data.metrics === "object") {
        const metrics = {};
        for (const key of ["processingMs", "inliers", "matches", "descriptors"]) if (Number.isFinite(data.metrics[key])) metrics[key] = Math.max(0, Math.min(60000, data.metrics[key]));
        state.metrics = { ...state.metrics, ...metrics, at: Date.now() };
      }
    } else if (action === "release-camera") {
      if (state.camera.owner !== data.owner) return { ok: true };
      state.camera.owner = null; state.camera.leaseUntil = 0; state.camera.status = "waiting";
    } else if (action === "start") {
      const readingMode = data.readingMode === "final" ? "final" : "training";
      if ((state.readingMode||"training") !== readingMode) {
        cancel(); state.readingMode=readingMode; state.interpretation=null;
        state.currentCard=null;state.currentCards=[];state.response=null;state.error=null;
        state.floor=createFloorState();state.readCards=[];state.answeredQuestions=0;
        state.autonomy.status="off";state.camera.owner=null;state.camera.leaseUntil=0;
        transport(h,"stop");h.seenCards=[];
      }
      if (state.autonomy.status !== "off") {
        cancel(); state.autonomy.status = "off";
        if (state.currentCard?.source === "bot") { state.currentCard = null; state.currentCards = []; state.response = null; }
      }
      if(state.floor.phase==="complete"){state.floor=createFloorState();state.readCards=[];state.currentCards=[];state.currentCard=null;state.response=null;}
      state.active=true;state.suspended=false;state.camera.enabled=true;
    } else if (action === "end") { state.interpretation=null;pause(); state.active = false; state.camera.enabled = false; state.autonomy.status = "off";
    } else if (action === "reset") { cancel(); set(restoredTarotState(state));
    } else if (action === "interrupt") { pause();
    } else if (action === "tracking-lost") {
      if(state.camera.owner!==data.owner||state.camera.leaseUntil<Date.now())throw new Error("TAROT_CAMERA_NOT_OWNER");
      if(data.signature!==readingSignature(readingCards(state))||!["camera","manual-camera"].includes(state.currentCard?.source)||state.response?.origin==="stage")return {ok:true,ignored:true};
      if(data.responseId&&data.responseId!==state.response?.id)return {ok:true,ignored:true};
      removeHallucination(h);
      if(state.response&&Number.isFinite(data.chars))state.response.presentedChars=Math.max(state.response.presentedChars||0,Math.min(state.response.text.length,Math.floor(data.chars)));
      // Final has a longer model turn. Keep the confirmed card's generation
      // through tracking gaps; speech still pauses until the card is visible.
      if((pending&&state.readingMode!=="final")||state.response?.status==="presenting"){cancel();if(state.response?.status==="interrupted")state.response.interruptedBy="tracking-lost";}
    } else if (action === "tracking-resumed") {
      if(state.camera.owner!==data.owner||state.camera.leaseUntil<Date.now())throw new Error("TAROT_CAMERA_NOT_OWNER");
      if(state.active&&!state.suspended&&h.run.absent&&h.onRemoval==="pause"&&data.signature===readingSignature(readingCards(state))&&h.run.signature===data.signature){h.run.absent=false;transport(h,"play",state.currentCard?.id,data.signature);}
      if(!state.suspended&&data.signature===readingSignature(readingCards(state))&&state.response?.status==="interrupted"&&state.response.interruptedBy==="tracking-lost") {state.response.status="presenting";state.response.interruptedBy=null;}
    } else if (action === "interpretation-start") {
      if(!state.active||state.suspended)throw new Error("TAROT_NOT_READY");
      if(state.floor.phase!=="idle")throw new Error("TAROT_AWAIT_REVEAL");
      cancel();state.autonomy.status="off";transport(h,"stop");
      state.response=null;state.currentCard=null;state.currentCards=[];state.error=null;
      state.interpretation={status:"input",question:"",signature:null};
    } else if (action === "interpretation-question") {
      if(!state.active||state.interpretation?.status!=="input")throw new Error("TAROT_NOT_READY");
      const question=typeof data.question==="string"?data.question.trim().slice(0,4000):"";
      if(!question)throw new Error("TAROT_QUESTION_EMPTY");
      state.interpretation={status:"waiting",question,signature:null};
    } else if (action === "interpretation-cancel") {
      cancel();state.interpretation=null;state.response=null;state.error=null;
    } else if (action === "floor-start") {
      if(state.readingMode==="final")throw new Error("TAROT_FINAL_READING_ONLY");
      state.interpretation=null;
      if(!state.active)throw new Error("TAROT_NOT_READY");state.suspended=false;inviteFloor();
    } else if (action === "floor-reset") {
      cancel();state.interpretation=null;state.floor=createFloorState();state.readCards=[];state.response=null;
    } else if (action === "floor-layout") {
      if(state.camera.owner!==data.owner||state.camera.leaseUntil<Date.now())throw new Error("TAROT_CAMERA_NOT_OWNER");
      const floor=state.floor;
      if(!state.active||state.suspended||!state.camera.enabled||!["scanning","await-removal"].includes(floor.phase))return {ok:true,ignored:true};
      const layout=normalizeFloorLayout(data.cards),now=Date.now();
      if(floor.phase==="scanning"){
        if(!layout.length){floor.layout=[];floor.stableSince=0;floor.error="Ainda não reconheço nenhum verso. Mantenha algumas cartas visíveis e estáveis.";return {ok:true};}
        floor.error=null;
        if(!sameFloorLayout(floor.layout,layout)){floor.layout=layout;floor.stableSince=now;return {ok:true};}
        if(now-floor.stableSince<state.config.floorStabilityMs)return {ok:true};
        const slot=Math.min(layout.length-1,Math.floor(Math.random()*layout.length));
        floor.selected={...layout[slot],slot:slot+1};floor.layout=layout;floor.phase="announcing";floor.error=null;
        stageLine(removalInstruction(slot+1,layout[slot]));
      }else{
        const selected=floor.selected,others=floor.layout.filter((item)=>item!==floor.layout[selected.slot-1]);
        const stillThere=layout.some((item)=>nearby(item,selected));
        if(stillThere){floor.selected={...selected,...layout.find((item)=>nearby(item,selected))};if(sameFloorLayout(floor.layout,layout))floor.layout=floor.layout.map((item)=>layout.find((other)=>nearby(item,other))||item);floor.missingSince=0;floor.removalHits=0;if(now-lastFloorPublish>400){lastFloorPublish=now;publish();}return {ok:true};}
        if(layout.length!==others.length||!others.every((item)=>layout.some((candidate)=>nearby(item,candidate)))){
          floor.missingSince=0;floor.removalHits=0;floor.error="Mantenha a disposição e as demais cartas visíveis.";return {ok:true};
        }
        floor.missingSince ||= now;floor.removalHits++;
        if(floor.removalHits>=3&&now-floor.missingSince>=700){floor.phase="await-reveal";floor.selected={...selected,removed:true};floor.error=null;}
      }
    } else if (action === "resume-speech") {
      state.suspended=false;
      if (state.active && state.response?.status === "interrupted") state.response.status = "presenting";
    } else if (action === "camera") {
      if (typeof data.enabled === "boolean") {state.camera.enabled = data.enabled;if(!data.enabled)removeHallucination(h);}
      if (typeof data.automatic === "boolean") state.camera.automatic = data.automatic;
      if (typeof data.deviceId === "string") state.camera.deviceId = data.deviceId.slice(0, 200);
      if (data.capture) state.camera.captureSequence++;
    } else if (action === "select") {
      if(state.interpretation?.status==="input")return {ok:true,ignored:true};
      if (!data.card || !Number.isInteger(data.card.id)) throw new Error("TAROT_CARD_INVALID");
      if (data.source === "camera" && (state.camera.owner !== data.owner || state.camera.leaseUntil < Date.now())) throw new Error("TAROT_CAMERA_NOT_OWNER");
      const supplied=(data.cards||[data.card]).slice(0,2).sort((a,b)=>a.id-b.id);
      const signature=readingSignature(supplied);
      if(state.floor.phase==="await-reveal"&&supplied.length!==1)throw new Error("TAROT_SHOW_CHOSEN_CARD_ONLY");
      const finalInProgress=state.readingMode==="final"&&(pending||["presenting","interrupted"].includes(state.response?.status));
      if(data.source==="camera"&&(!data.newVisit||finalInProgress)&&readingSignature(readingCards(state))===signature&&state.currentCard?.source==="camera")return {ok:true,duplicate:true};
      cancel();
      if(state.interpretation){
        if(state.interpretation.signature&&state.interpretation.signature!==signature)state.interpretation=null;
        else {state.interpretation.signature=signature;state.interpretation.status="waiting";}
      }
      state.currentCard = { id: data.card.id, name: data.card.name, number: data.card.number, version: data.card.version, elements: data.card.elements,
        imageUrl: data.card.imageUrl, surface: data.card.surface, relationships: data.card.relationships,
        source: ["camera", "manual-camera", "bot"].includes(data.source) ? data.source : "manual-camera",
        // Inliers/matches are measured geometric evidence, never a model probability.
        evidence: data.source === "camera" ? { inliers: Math.max(0, Math.min(5000, Number(data.inliers) || 0)), matches: Math.max(0, Math.min(5000, Number(data.matches) || 0)) } : null };
      state.currentCards=supplied.map((card)=>({id:card.id,number:card.number,name:card.name,version:card.version,imageUrl:card.imageUrl,elements:card.elements,surface:card.surface,relationships:card.relationships,source:state.currentCard.source,evidence:state.currentCard.evidence}));
      state.currentCard=state.currentCards[0];
      selectHallucination(h,state.currentCards,signature,{active:state.active,suspended:state.suspended,newVisit:data.newVisit});
      if(state.floor.phase==="await-reveal"&&data.source==="camera")state.floor.phase="interpreting";
      state.response = null; state.error = null;
    } else if (action === "config") {
      state.config = normalizeTarotConfig(data.config, state.config);
    } else if (action === "visual") {
      state.visual = normalizeTarotVisual(data.visual, state.visual);
    } else if (action === "restore-presentation") {
      if((data.message.tarot?.readingMode||"training")!==(state.readingMode||"training"))throw new Error("TAROT_READING_MODE_CHANGED");
      if(data.message.tarot?.narrativeVersion!==tarotNarrativeVersion(state.readingMode))throw new Error("TAROT_NARRATIVE_OUTDATED");
      if (!state.active || !state.currentCard || (data.message.tarot?.signature||`${data.message.tarot?.cardId}:${data.message.tarot?.version}`)!==readingSignature(readingCards(state))) throw new Error("TAROT_CARD_CHANGED");
      cancel(); state.response = { id: data.message.id, text: data.message.content, segments: data.message.tarot.segments, webSources: normalizeWebSources(data.message.tarot.webSources), finalReading:structuredClone(data.message.tarot.finalReading),
        elements: readingCards(state).flatMap((c)=>c.elements.map((e)=>({...e,cardId:c.id}))),status:"presenting",presentedChars:0,origin:"resumed",narrativeVersion:tarotNarrativeVersion(state.readingMode) };
    } else if (action === "catalog-updated") {
      const current=readingCards(state),changed=current.find((c)=>c.id===data.card.id);
      if(changed){
        if(changed.version!==data.card.version){pause();state.response=null;}else if(pending)cancel();
        state.currentCards=current.map((c)=>c.id===data.card.id?{...c,version:data.card.version,imageUrl:data.card.imageUrl,name:data.card.name,elements:data.card.elements,surface:data.card.surface,relationships:data.card.relationships}:c);
        state.currentCard=state.currentCards[0];
        if(state.response)state.response.elements=state.currentCards.flatMap((c)=>c.elements.map((e)=>({...e,cardId:c.id})));
      }
    } else if (action === "instruction") {
      state.privateInstruction = `${data.text || ""}`.slice(0, 4000);
    } else if (action === "contingency") {
      if (!state.currentCard || !data.text) throw new Error("TAROT_CONTINGENCY_MISSING");
      cancel();
      const text = `${data.text}`.slice(0, 4000).replace(/caixa\s+preta/gi, "o espetáculo");
      const message = addMessage("assistant", text, "tarot-contingency");
      state.response = { id: message.id, text, segments: [{ text, elementIds: state.currentCard.elements.map((e) => e.id) }],
        elements: state.currentCard.elements, status: "presenting", presentedChars: 0, origin: "catalog" };
    } else if (action === "contexts") {
      if (!Array.isArray(data.contexts)) throw new Error("TAROT_CONTEXT_INVALID");
      state.contexts = normalizeContemporaryContext(data.contexts);
    } else if (action === "references") {
      state.references = referenceSettings(data.settings, state.references);
    } else if (action === "profile") {
      state.profile = normalizeExpressionProfile(data.profile);
    } else if (action === "autonomy-start" || action === "autonomy-resume") {
      if(state.readingMode==="final")throw new Error("TAROT_FINAL_READING_ONLY");
      state.active=true;state.suspended=false;
      if (action === "autonomy-start") { state.autonomy.count = 0; state.autonomy.used = []; state.autonomy.startedAt = Date.now(); }
      if (!state.autonomy.startedAt) state.autonomy.startedAt = Date.now();
      if (action === "autonomy-resume" && state.response?.status === "interrupted") state.response.status = "presenting";
      state.autonomy.status = "running"; schedule();
    } else if (action === "autonomy-pause") { pause();
    } else if (action === "human") { pause();state.suspended=false; state.autonomy.status = "off";
    } else if (action === "autonomy-card") {
      if (!canAutonomousTurn(state)) throw new Error("TAROT_AUTONOMY_LIMIT");
      state.autonomy.count++; state.autonomy.used.push(data.cardId);
    } else if (action === "progress" || action === "presented") {
      if (state.camera.owner !== data.owner || state.camera.leaseUntil < Date.now()) throw new Error("TAROT_CAMERA_NOT_OWNER");
      if (!state.active || state.response?.id !== data.responseId || (state.response.status!=="presenting"&&!(action==="progress"&&state.response.status==="interrupted")))return {ok:true,ignored:true};
      const count = Math.floor(Number(data.chars));
      if (Number.isFinite(count)) state.response.presentedChars = Math.max(state.response.presentedChars, Math.min(count, state.response.text.length));
      if (action === "presented") {
        if (state.response.presentedChars < state.response.text.length) throw new Error("TAROT_PRESENTATION_INCOMPLETE");
        state.response.status = "complete";
        if(state.readingMode==="final"){
          if(state.response.origin!=="resumed")recordFinalCoverage(state.finalReading ||= createFinalReadingState(),state.response.finalReading?.sceneIds);
          if(state.interpretation?.status==="presenting")state.interpretation=null;
          publish();return {ok:true};
        }
        if(state.interpretation?.status==="presenting"){
          state.interpretation=null;publish();return {ok:true};
        }
        const floor=state.floor;
        if(state.response.origin==="stage"){
          if(floor.phase==="inviting")floor.phase="scanning";
          else if(floor.phase==="announcing")floor.phase="await-removal";
          else if(floor.phase==="closing")floor.phase="complete";
          publish();return {ok:true};
        }
        if(floor.phase==="interpreting"){floor.phase="closing";stageLine(FLOOR_CLOSING);publish();return {ok:true};}
        if(floor.phase==="idle"&&state.response.origin!=="catalog"){
          state.readCards=[...new Set([...state.readCards,...readingCards(state).map((c)=>c.id)])];
          if(state.config.floorEnabled&&state.readCards.length>=state.config.floorAfterCards){inviteFloor();publish();return {ok:true};}
        }
        if (floor.phase==="idle"&&state.config.automatic && state.answeredQuestions >= state.config.questionsUntilAutonomy && state.autonomy.status === "off") {
          state.autonomy = { status: "running", count: 0, startedAt: Date.now(), used: [] };
        }
        schedule();
      }
    } else throw new Error("TAROT_ACTION_UNKNOWN");
    publish();
    return { ok: true };
  }
  return { version: 13, control, begin, finish, fail, isCurrent, cancel, pause, schedule };
}
