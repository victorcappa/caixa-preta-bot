"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribePublicRealtime } from "@/lib/publicRealtime";
import { liveTrainingTypingDelayMs } from "@/lib/liveTrainingTyping";
import { robotSoundEngine } from "@/lib/robot-sound/RobotSoundEngine";
import { normalizeGlobalVolume } from "@/lib/globalVolume";
import { usePublicCompositionLayout } from "@/lib/usePublicCompositionLayout";
import OperatorTypedReply from "./OperatorTypedReply";
import ResearchSources from "./ResearchSources";
import PublicOperatorControls from "./PublicOperatorControls";
import PublicModule from "./PublicModule";
import styles from "./LiveTraining.module.css";

const ratings = [["perfect", "PERFEITO"], ["almost", "QUASE"], ["bad", "RUIM"]];
const layoutModules = ["live-training-conversation"];

export default function LiveTraining({ headerCollapsed = false, headerReady = true, headerError = "", onToggleHeader }) {
  const [channel, setChannel] = useState({ messages: [], status: "idle" });
  const [settings, setSettings] = useState({});
  const [feedback, setFeedback] = useState({});
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [composition, setComposition] = useState();
  const [editingLayout, setEditingLayout] = useState(false);
  const [audioStatus, setAudioStatus] = useState("LOCKED");
  const [globalVolume, setGlobalVolume] = useState(1);
  const [audioError, setAudioError] = useState("");
  const savedLayout = usePublicCompositionLayout(composition);
  const layout = { ...savedLayout, editing: editingLayout, epoch: sessionId };
  const historyRef = useRef(null), baseline = useRef(null), sessionRef = useRef(null), pendingRef = useRef(false), retry = useRef(null);
  const scroll = useCallback(() => { const element = historyRef.current; if (element) element.scrollTop = element.scrollHeight; }, []);
  const rememberFeedback = useCallback(value => {
    setFeedback(Object.fromEntries((value?.messages || []).filter(message => message.rating).map(message => [message.id, message.rating])));
  }, []);
  const playCharacter = useCallback(character => {
    robotSoundEngine.typing(character, { localOnly: true });
  }, []);
  const finishReply = useCallback(messageId => {
    if (!baseline.current?.has(messageId)) robotSoundEngine.complete({ localOnly: true });
  }, []);
  useEffect(() => robotSoundEngine.subscribeStatus(setAudioStatus), []);

  useEffect(() => {
    let active = true;
    const refreshPrivate = async () => {
      try {
        const response = await fetch("/api/live-training", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) { if (active) setError(data.error || "Conexão indisponível."); return; }
        if (active && (!sessionRef.current || data.sessionId === sessionRef.current)) {
          rememberFeedback(data.liveTraining);
          setError(data.liveTraining?.error || "");
        }
      } catch { /* The public reconciliation loop handles connection recovery. */ }
    };
    const unsubscribe = subscribePublicRealtime(({ event, state }) => {
      if (!state.liveTraining) return;
      if (sessionRef.current !== state.reliability?.sessionId) {
        sessionRef.current = state.reliability?.sessionId;
        baseline.current = new Set(state.liveTraining.messages.filter(message => message.status !== "streaming").map(message => message.id));
        retry.current = null;
        setFeedback({});
        setError("");
        setInput("");
        void refreshPrivate();
      }
      setSessionId(state.reliability?.sessionId);
      setChannel(state.liveTraining);
      setSettings(state.robotSound || {});
      setGlobalVolume(normalizeGlobalVolume(state.globalVolume, 1));
      setComposition(state.operatorPublic?.composition);
      if (event?.type === "live-training-feedback") void refreshPrivate();
    });
    void refreshPrivate();
    return () => { active = false; unsubscribe(); };
  }, [rememberFeedback]);

  useEffect(scroll, [channel, scroll]);

  async function action(body) {
    if (pendingRef.current || !sessionId) return false;
    pendingRef.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/live-training", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, sessionId }), signal: AbortSignal.timeout(65000) });
      const data = await response.json();
      if (sessionRef.current !== sessionId) return false;
      if (!response.ok) throw new Error(data.error || "Não foi possível concluir. Tente novamente.");
      if (data.liveTraining) rememberFeedback(data.liveTraining);
      return true;
    } catch (failure) {
      if (sessionRef.current === sessionId) setError(failure.name === "TimeoutError" ? "A resposta demorou. Sua mensagem foi mantida para tentar novamente." : failure.message);
      return false;
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function send(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text || pendingRef.current || channel.status !== "idle") return;
    // Start resume in the submit gesture, before the network request/stream.
    void robotSoundEngine.unlock();
    const requestId = retry.current?.text === text ? retry.current.requestId : crypto.randomUUID();
    const sentSession = sessionId;
    retry.current = { text, requestId };
    setInput("");
    if (await action({ action: "send", text, requestId })) retry.current = null;
    else if (sessionRef.current === sentSession) setInput(text);
  }

  async function finishLayout() {
    if ((await savedLayout.flush()).ok) setEditingLayout(false);
  }

  function restoreLayout() {
    for (const id of layoutModules) savedLayout.changeTextScale(id, null);
    void savedLayout.reset(layoutModules);
  }

  const silentReason = settings.enabled === false ? "SOM DO ROBÔ DESLIGADO"
    : globalVolume === 0 ? "VOLUME GERAL EM ZERO"
    : settings.masterVolume === 0 ? "VOLUME DO ROBÔ EM ZERO"
    : settings.typingVolume === 0 ? "VOLUME DA DIGITAÇÃO EM ZERO"
    : settings.typingFrequency === 0 ? "FREQUÊNCIA DA DIGITAÇÃO EM ZERO" : "";
  async function testTyping() {
    setAudioError("");
    try {
      if (!(await robotSoundEngine.unlock())) {
        setAudioError("Clique novamente para liberar o som de digitação.");
        return;
      }
      // Enough letters to hear the globally configured sound frequency.
      for (const [index, character] of [..."Caixa Preta: digitação."].entries()) {
        robotSoundEngine.scheduleTimer(() => robotSoundEngine.typing(character, { force: true, localOnly: true }), index * 70);
      }
    } catch {
      setAudioError("Não foi possível ativar o som. Tente RECONECTAR ÁUDIO no menu de som.");
    }
  }

  return <main className={styles.surface} data-controller="true" data-collapsed={headerCollapsed}>
    <button type="button" className={styles.panelToggle} disabled={!headerReady} aria-expanded={!headerCollapsed}
      aria-label={headerCollapsed ? "Mostrar cabeçalho" : "Recolher cabeçalho"} title={headerCollapsed ? "Mostrar cabeçalho" : "Recolher cabeçalho"}
      onClick={onToggleHeader}>{headerCollapsed ? "☰" : "›"}</button>
    <div className={styles.layoutCanvas} data-public-layout-canvas>
    <PublicModule id="live-training-conversation" className={styles.conversation} layout={layout} layoutLabel="conversa do treino">
    <div className={styles.history} ref={historyRef} role="log" aria-label="Conversa do treino ao vivo" aria-live="off">
      {!channel.messages.length ? <p className={styles.empty} aria-hidden="true"><span>_</span></p> : null}
      {channel.messages.map(message => <article key={message.id} data-message-id={message.id} data-role={message.role} className={styles.message}>
        <small>{message.role === "user" ? "VOCÊ" : message.kind === "alternative" ? "CAIXA · ALTERNATIVA" : "CAIXA PRETA"}</small>
        {message.role === "assistant" ? <OperatorTypedReply message={message} settings={settings} typingDelay={liveTrainingTypingDelayMs}
          animate={!baseline.current?.has(message.id)} onProgress={scroll}
          onCharacter={playCharacter} onComplete={finishReply} /> : <p>{message.content}</p>}
        {message.role === "assistant" ? <ResearchSources sources={message.sources} /> : null}
        {message.status === "failed" || message.status === "cancelled" ? <span className={styles.interrupted}>Resposta interrompida.</span> : null}
        {message.role === "assistant" ? <div className={styles.feedback} aria-label="Avaliar resposta">
          {ratings.map(([rating, label]) => <button key={rating} type="button" aria-pressed={feedback[message.id] === rating}
            data-rating={rating} disabled={pending || message.status !== "complete"}
            onClick={() => action({ action: "rate", messageId: message.id, rating })}>{label}</button>)}
          <button type="button" disabled={pending || channel.status !== "idle" || message.status !== "complete"}
            onClick={() => action({ action: "alternatives", messageId: message.id, requestId: crypto.randomUUID() })}>GERAR ALTERNATIVAS</button>
        </div> : null}
      </article>)}
      {channel.status === "generating" && !channel.messages.at(-1)?.content ? <p className={styles.waiting}>A Caixa está escrevendo<span aria-hidden="true">...</span></p> : null}
      {channel.status === "alternatives" ? <p className={styles.waiting}>Outras possibilidades<span aria-hidden="true">...</span></p> : null}
    </div>
    </PublicModule>
    </div>
    <aside className={styles.parameters} id="live-training-parameters" aria-label="Parâmetros compartilhados do bot">
      <button type="button" className={styles.layoutButton} aria-pressed={editingLayout}
        onClick={() => editingLayout ? void finishLayout() : setEditingLayout(true)}>AJUSTAR LAYOUT</button>
      <PublicOperatorControls parametersOnly /></aside>
    {editingLayout ? <div className={styles.layoutToolbar} role="toolbar" aria-label="Ajustes do layout do treino ao vivo">
      <p>Arraste as alças para mover e redimensionar. Setas ajustam 1%; Shift ajusta 5%.</p>
      {layoutModules.map(id => <label key={id}>Escala do texto da conversa
        <input type="range" min="50" max="200" step="5" value={Math.round((savedLayout.value.textScales[id] || 1) * 100)}
          onChange={event => savedLayout.changeTextScale(id, Number(event.target.value) / 100)} onPointerUp={() => void savedLayout.flush()} />
        <output>{Math.round((savedLayout.value.textScales[id] || 1) * 100)}%</output></label>)}
      <div><button type="button" onClick={() => void savedLayout.flush()}>SALVAR POSIÇÕES</button>
        <button type="button" onClick={restoreLayout}>RESTAURAR LAYOUT</button>
        <button type="button" onClick={() => void finishLayout()}>CONCLUIR AJUSTES</button></div>
      <span role="status">{savedLayout.status}</span>
      {savedLayout.error ? <p role="alert">{savedLayout.error} <button type="button" onClick={() => void savedLayout.flush()}>TENTAR SALVAR NOVAMENTE</button></p> : null}
    </div> : null}
    <form className={styles.composer} onSubmit={send}>
      <div className={styles.typingAudio} aria-label="Som de digitação">
        <output role="status">{silentReason || (audioStatus === "RUNNING" ? "SOM DE DIGITAÇÃO ATIVO" : "SOM DE DIGITAÇÃO AGUARDANDO ATIVAÇÃO")}</output>
        <button type="button" disabled={Boolean(silentReason) || !sessionId} onClick={() => void testTyping()}>
          {audioStatus === "RUNNING" ? "TESTAR DIGITAÇÃO" : "ATIVAR DIGITAÇÃO"}
        </button>
      </div>
      {audioError ? <p role="alert" className={styles.error}>{audioError}</p> : null}
      {headerError ? <p role="alert" className={styles.error}>{headerError}</p> : null}
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
      <div><textarea id="live-training-message" aria-label="Mensagem" value={input} maxLength={4000} rows={2}
        disabled={pending || channel.status !== "idle" || !sessionId}
        onChange={event => setInput(event.target.value)} onKeyDown={event => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(event); }
        }} />
        <button type="submit" disabled={pending || channel.status !== "idle" || !input.trim() || !sessionId}>ENVIAR</button></div>
    </form>
  </main>;
}
