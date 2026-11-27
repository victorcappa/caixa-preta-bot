"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { BLOBS_PER_LAMP, CAPTURE_DURATION, LAMP_COUNT, captureProgress, encodeLavaFrame } from "@/lib/lava-lamps/model";
import styles from "./LavaLamps.module.css";

const LavaLampsScene = dynamic(() => import("./LavaLampsScene"), { ssr: false });
const STEPS = [
  { id: "live", label: "Movimento", title: "O acaso está em movimento.", description: "Formas que sobem, se encontram e se separam. Registre um instante dessa matriz." },
  { id: "capture", label: "Captura", title: "Um instante, muitas formas.", description: "A varredura registra a posição da lava em cada lâmpada. O instante fica congelado para a leitura." },
  { id: "extract", label: "Coordenadas", title: "A imagem vira dados.", description: "Cada ponto marcado tem uma posição X, Y e Z. As 90 posições compõem o registro desta captura." },
  { id: "mix", label: "Mistura", title: "Os dados viram código.", description: "As coordenadas são combinadas em um resumo digital. Uma mudança na captura muda o código inteiro." },
  { id: "done", label: "Código", title: "Um código para este instante.", description: "A lava continua seu movimento. Registre novamente para comparar o código de outro instante." }
];
const EMPTY = { phase: "live", progress: 0, recorded: 0 };
const coordinate = value => value.toFixed(3);

export default function LavaLamps() {
  const rootRef = useRef(null);
  const engineRef = useRef({ frame: null, frozen: null, paused: false, recorded: 0 });
  const runRef = useRef({ token: 0, timer: null, active: false });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(EMPTY);
  const [snapshot, setSnapshot] = useState(null);
  const [code, setCode] = useState("");
  const [previousCode, setPreviousCode] = useState("");
  const [captureNumber, setCaptureNumber] = useState(0);
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const busy = ["capture", "extract", "mix"].includes(status.phase);
  const stepIndex = STEPS.findIndex(step => step.id === status.phase);
  const step = paused && status.phase === "live"
    ? { ...STEPS[0], title: "Um instante em suspensão.", description: "O movimento está pausado. Registre as formas deste instante ou retome o movimento para observar outra configuração." }
    : paused && status.phase === "done"
      ? { ...STEPS[4], description: "O movimento permanece pausado. Retome a lava e registre novamente para comparar o código de outro instante." }
      : STEPS[stepIndex];
  const handleReady = useCallback(() => setReady(true), []);
  const handleError = useCallback(message => {
    setError(message);
    setReady(false);
    runRef.current.token += 1;
    runRef.current.active = false;
    clearInterval(runRef.current.timer);
    engineRef.current.frozen = null;
    setStatus(EMPTY);
  }, []);

  useEffect(() => {
    const run = runRef.current;
    const onFullscreen = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      run.token += 1;
      clearInterval(run.timer);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, []);

  function release() {
    runRef.current.token += 1;
    runRef.current.active = false;
    clearInterval(runRef.current.timer);
    engineRef.current.frozen = null;
    engineRef.current.recorded = 0;
    setStatus(EMPTY);
    setSnapshot(null);
    setCode("");
  }

  async function register() {
    if (!ready || !engineRef.current.frame || runRef.current.active) return;
    const run = runRef.current;
    const token = ++run.token;
    run.active = true;
    clearInterval(run.timer);
    const frame = structuredClone(engineRef.current.frame);
    engineRef.current.frozen = frame;
    engineRef.current.frozenRendered = false;
    engineRef.current.recorded = 0;
    setSnapshot(frame);
    setPreviousCode(code);
    setCode("");
    setSelected(0);
    setError("");
    setCaptureNumber(number => number + 1);
    setStatus(captureProgress(0));
    let result;
    try {
      result = await encodeLavaFrame(frame);
    } catch {
      if (run.token !== token) return;
      release();
      setError("Não foi possível gerar o código. Abra esta aba em localhost ou HTTPS e tente novamente.");
      return;
    }
    if (run.token !== token) return;
    setCode(result);
    const started = performance.now();
    run.timer = setInterval(() => {
      if (run.token !== token) return;
      const next = captureProgress(performance.now() - started);
      engineRef.current.recorded = next.recorded;
      setStatus(next);
      if (next.phase === "capture" || (next.phase === "extract" && next.progress < .33)) setSelected(Math.max(0, next.recorded - 1));
      if (next.phase === "done") {
        clearInterval(run.timer);
        run.active = false;
        engineRef.current.frozen = null;
      }
    }, 70);
  }

  function togglePause() {
    engineRef.current.paused = !engineRef.current.paused;
    setPaused(engineRef.current.paused);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await rootRef.current.requestFullscreen();
    } catch {
      setError("A tela cheia não está disponível neste navegador.");
    }
  }

  const codeVisible = status.phase === "done" ? 64 : status.phase === "mix" ? Math.floor((status.progress * CAPTURE_DURATION - 5000) / 3000 * 64) : 0;
  const selectedLamp = snapshot?.[selected];

  return <main className={styles.root} ref={rootRef} data-phase={status.phase}>
    <header className={styles.header}>
      <div><div className={styles.eyebrow}>CAIXA PRETA <span>/ PRÉ-BT / EXPERIMENTO 01</span></div><h1>A forma do <em>acaso.</em></h1></div>
      <div className={styles.headerActions}>
        <span className={styles.demo}>DEMONSTRAÇÃO VISUAL</span>
        <button className={styles.quietButton} onClick={toggleFullscreen}>{fullscreen ? "Sair da tela cheia ↙" : "Tela cheia ↗"}</button>
      </div>
    </header>

    <div className={styles.workspace}>
      <section className={styles.observation} aria-label="Observação das lava lamps">
        <div className={styles.stage}>
          <LavaLampsScene engineRef={engineRef} onReady={handleReady} onError={handleError} />
          <div className={styles.stageTop}><span><i className={busy ? styles.frozenDot : styles.liveDot} />{busy ? "INSTANTE CONGELADO" : paused ? "MOVIMENTO PAUSADO" : "MATRIZ EM MOVIMENTO"}</span><span>06 × 03 <b> / </b> 18 LÂMPADAS</span></div>
          {status.phase === "capture" && <div className={styles.scan} style={{ "--scan": `${Math.min(100, status.progress * CAPTURE_DURATION / 2500 * 100)}%` }}><span>REGISTRANDO FORMAS</span></div>}
          {!ready && !error && <div className={styles.loading}>Preparando a matriz 3D…</div>}
          <div className={styles.stageBottom}><span>{busy ? `${String(status.recorded).padStart(2, "0")} / 18 LÂMPADAS REGISTRADAS` : "ARRASTE PARA MUDAR O PONTO DE VISTA"}</span><button onClick={togglePause} disabled={busy || !ready}>{paused ? "Retomar movimento ▷" : "Pausar movimento Ⅱ"}</button></div>
          {status.phase === "mix" && <div className={styles.dataFlow} aria-hidden="true"><span>90 POSIÇÕES</span><div>{snapshot.slice(0, 6).map((lamp, index) => <i key={lamp.id} style={{ "--delay": `${index * -.3}s` }}>{lamp.id} {coordinate(lamp.blobs[0].x)} {coordinate(lamp.blobs[0].y)}</i>)}</div><span>↓ CÓDIGO</span></div>}
          <div className={styles.crosshair} aria-hidden="true" />
        </div>
        <ol className={styles.pipeline} aria-label="Etapas da demonstração">
          {STEPS.map((item, index) => <li key={item.id} data-active={index === stepIndex} data-complete={index < stepIndex}><span>{String(index + 1).padStart(2, "0")}</span>{item.label}{index < STEPS.length - 1 && <b aria-hidden="true">→</b>}</li>)}
        </ol>
        <div className={styles.caption}>Da matéria ao número. <span>O movimento da lava torna cada captura diferente.</span></div>
      </section>

      <aside className={styles.panel}>
        <div className={styles.panelHeading}><span>LEITURA DA MATRIZ</span><span>{captureNumber ? `CAPTURA ${String(captureNumber).padStart(3, "0")}` : "AGUARDANDO CAPTURA"}</span></div>
        <div className={styles.explanation} aria-live="polite"><h2>{step.title}</h2><p>{step.description}</p></div>
        <div className={styles.actions}><button className={styles.register} disabled={!ready || busy} onClick={register}><span>{busy ? "Registrando" : "Registrar"}</span><span aria-hidden="true">{busy ? `${Math.round(status.progress * 100)}%` : "↗"}</span></button>{snapshot && <button className={styles.release} onClick={release} aria-label="Liberar captura e reiniciar">↺</button>}</div>
        <div className={styles.progress} role="progressbar" aria-label="Registro da matriz" aria-valuenow={Math.round(status.progress * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${status.progress * 100}%` }} /></div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <div className={styles.dataHeader}><span>CENTROS DA LAVA</span><span>X / Y / Z</span></div>
        <div className={styles.readings}>
          <table aria-label="Coordenadas registradas por lâmpada"><thead><tr><th>LÂMPADA</th><th>X</th><th>Y</th><th>Z</th></tr></thead><tbody>
            {Array.from({ length: LAMP_COUNT }, (_, index) => {
              const lamp = snapshot?.[index];
              const recorded = lamp && index < status.recorded;
              return <tr key={index} data-recorded={Boolean(recorded)} data-selected={Boolean(recorded && selected === index)}>
                <th><button disabled={!recorded} onClick={() => setSelected(index)} aria-label={`Ver pontos da lâmpada ${index + 1}`}>{`L${String(index + 1).padStart(2, "0")}`} <span>{recorded ? "✓" : "·"}</span></button></th>
                {["x", "y", "z"].map(axis => <td key={axis}>{recorded ? coordinate(lamp.blobs.reduce((sum, blob) => sum + blob[axis], 0) / BLOBS_PER_LAMP) : "—"}</td>)}
              </tr>;
            })}
          </tbody></table>
        </div>
        <div className={styles.points}><div>{selectedLamp && status.recorded > selected ? `${selectedLamp.id} / 5 PONTOS REGISTRADOS` : "90 PONTOS / 270 COORDENADAS"}</div>
          {selectedLamp && status.recorded > selected ? selectedLamp.blobs.map((blob, index) => <p key={index}><span>P{index + 1}</span><span>{coordinate(blob.x)} / {coordinate(blob.y)} / {coordinate(blob.z)}</span></p>) : <p className={styles.pointsHint}>Registre para revelar as posições.<br />Selecione uma lâmpada para inspecionar seus pontos.</p>}
        </div>
      </aside>
    </div>

    <section className={styles.output} aria-label="Código da captura" data-ready={status.phase === "done"}>
      <div className={styles.outputLabel}><span>SAÍDA / CÓDIGO DO INSTANTE</span><strong>{status.phase === "done" ? "Registro concluído" : status.phase === "mix" ? "Combinando posições…" : "O movimento deixa uma assinatura."}</strong><span>{status.phase === "done" ? "RESUMO SHA-256 · 64 CARACTERES" : "MOVIMENTO → POSIÇÕES → DADOS → CÓDIGO"}</span></div>
      <div className={styles.codeArea}><code className={styles.code} aria-label={status.phase === "done" ? `Código gerado: ${code}` : "Aguardando código"}>{Array.from({ length: 8 }, (_, group) => <span key={group}>{Array.from({ length: 8 }, (_, digit) => {
        const index = group * 8 + digit;
        return <b key={digit} data-revealed={index < codeVisible}>{index < codeVisible ? code[index] : "·"}</b>;
      })}</span>)}</code>
        {previousCode && status.phase === "done" && <div className={styles.comparison}>ANTERIOR <code>{previousCode.slice(0, 16)}…</code><span>{previousCode === code ? "Mesmo instante, mesmo código." : "Outro instante. Outro código."}</span></div>}
      </div>
    </section>
    <footer className={styles.footer}><span>Inspirado no <a href="https://blog.cloudflare.com/randomness-101-lavarand-in-production/" target="_blank" rel="noreferrer">LavaRand da Cloudflare ↗</a></span><span>Simulação de visão computacional. Na Cloudflare, imagens alimentam a aleatoriedade usada em criptografia.</span></footer>
  </main>;
}
