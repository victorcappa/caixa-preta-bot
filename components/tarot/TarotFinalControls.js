"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { tarotCommand } from "@/lib/tarot/client";
import { robotSoundEngine } from "@/lib/robot-sound/RobotSoundEngine";
import { DIRECT_FINAL_STYLE, normalizeFinalSettings, FINAL_SCENE_IDS } from "@/lib/tarot/final-settings";
import PublicCompositionControls from "@/components/PublicCompositionControls";
import { TAROT_FINAL_MODULE_IDS } from "@/lib/publicComposition";
import { tarotPrivateErrorMessage } from "@/lib/tarot/errors";
import styles from "./TarotControls.module.css";

export default function TarotFinalControls() {
  const [snapshot, setSnapshot] = useState(null);
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const tarot = snapshot?.tarot;
  const current = tarot?.readingMode === "final";
  const active = current && tarot.active;
  const settings=normalizeFinalSettings(tarot?.finalReading?.settings),coverage=tarot?.finalReading?.coverage||{};
  const sceneNames=["Malas técnicas / ilha virtual","Galos Vivo e Morto","Borboleta / precipício","Você morreu / pixels","Bicicleta / dois sóis"];
  const refresh = useCallback(async () => {
    const response = await fetch("/api/tarot", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Tarô indisponível.");
    setSnapshot(result);
  }, []);

  useEffect(() => {
    const update = () => refresh().catch(error => setError(error.message));
    void update();
    void fetch("/api/tarot/catalog", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error("Não foi possível carregar o baralho.");
      setCards((await response.json()).cards);
    }).catch(error => setError(error.message));
    const timer = setInterval(update, 1500);
    return () => clearInterval(timer);
  }, [refresh]);

  async function command(action, data = {}) {
    setPending(true); setError("");
    try {
      await tarotCommand(snapshot.sessionId, action, { ...data, readingMode: "final" });
      await refresh();
    } catch (error) { setError(error.message); }
    finally { setPending(false); }
  }

  async function callAttention() {
    setError(""); setNotice("");
    try {
      if (!(await robotSoundEngine.unlock())) {
        setError("ÁUDIO BLOQUEADO · INTERAJA COM A JANELA E TENTE NOVAMENTE");
        return;
      }
      robotSoundEngine.attention();
      setNotice("SINAL DE ATENÇÃO DISPARADO");
    } catch {
      setError("Não foi possível disparar o sinal. Tente reconectar o áudio.");
    }
  }

  return <section className={styles.controls} aria-label="Controle do Tarô Final">
    <header className={styles.controlHeader}>
      <div><h1>TARÔ FINAL</h1><p>Uma carta abre uma possibilidade para a continuação da peça.</p></div>
      <div className={styles.actions}>
        <button disabled={!tarot || pending} onClick={() => command("start")}>INICIAR TARÔ FINAL</button>
        <button type="button" onClick={callAttention}>CHAMAR ATENÇÃO</button>
        <button disabled={!active || pending} onClick={() => command("interrupt")}>PAUSAR LEITURA</button>
        <button disabled={!active || pending} onClick={() => command("resume-speech")}>RETOMAR LEITURA</button>
        <button disabled={!active || pending} onClick={() => command("end")}>ENCERRAR TARÔ FINAL</button>
        <a href="/taro-final" target="_blank" rel="noreferrer">ABRIR PROJEÇÃO ↗</a>
      </div>
    </header>
    <div className={styles.content}>
    <PublicCompositionControls moduleIds={TAROT_FINAL_MODULE_IDS} title="ARTES E LAYOUT · TARÔ FINAL" />
    <div className={styles.section}>
      <h2>CONTINUAÇÕES POSSÍVEIS</h2>
      <p>Como no prólogo, cada carta revela parte da dramaturgia e abre uma interpretação do bot sobre o futuro da peça. Imagem, ação cênica e reflexão se encontram em um ou dois parágrafos curtos, com até 100 palavras no padrão.</p>
      <p>Trechos futuros de “Próximas etapas da peça”: malas e ilha virtual, galos Vivo e Morto, borboleta e precipício, corpo em pixel e bicicleta voadora. A cena atual fica fora da leitura.</p>
      <p role="status">{!tarot ? "CONECTANDO À SESSÃO" : active ? `TARÔ FINAL ATIVO · ${tarot.suspended ? "PAUSADO" : tarot.generation === "pending" ? "INTERPRETANDO" : tarot.generation === "failed" ? "FALHA NA LEITURA" : "AGUARDANDO CARTA"}` : current ? "TARÔ FINAL EM ESPERA" : "TARÔ FINAL EM ESPERA · INICIE PARA TROCAR A LEITURA"}</p>
      {current && tarot.error ? <p role="alert" className={styles.error}>{tarotPrivateErrorMessage(tarot.error)}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
    </div>
    {tarot ? <>
      <details open><summary>PARÂMETROS DO BOT · SÓ TARÔ FINAL</summary><div className={styles.section}>
        <p className={styles.hint}>Estes parâmetros mudam apenas o bot no Tarô Final. Valem para a próxima leitura; use INTERPRETAR CARTA ATUAL para reapresentar a carta com os novos ajustes.</p>
        <div className={styles.actions}><button disabled={pending} onClick={()=>command("final-settings",{settings:DIRECT_FINAL_STYLE})}>DEIXAR MAIS DIRETO</button></div>
        <label>Tom da leitura<select aria-label="Tom do Tarô Final" value={settings.tone} disabled={pending} onChange={event=>command("final-settings",{settings:{tone:event.target.value}})}>
          <option value="reflective">Reflexivo e interpretativo</option><option value="descriptive">Descritivo e objetivo</option><option value="narrative">Narrativo</option><option value="poetic">Poético, ancorado nas cenas</option>
        </select></label>
        <FinalRange label="Liberdade interpretativa" value={settings.interpretation} max={100} disabled={pending} onCommit={value=>command("final-settings",{settings:{interpretation:value}})}/>
        <p className={styles.hint}>0: relações literais com as ações escritas. Valores maiores ampliam a interpretação do sentido dessas ações. Novos acontecimentos dependem da opção de desdobramentos abaixo.</p>
        <FinalRange label="Abstração e metáforas" value={settings.abstraction} max={100} disabled={pending} onCommit={value=>command("final-settings",{settings:{abstraction:value}})}/>
        <p className={styles.hint}>0: linguagem concreta e literal. 100: mais imagens poéticas e conceitos, sempre ligados à carta e à ação da peça.</p>
        <label className={styles.check}><input type="checkbox" checked={settings.allowHypotheses} disabled={pending} onChange={event=>command("final-settings",{settings:{allowHypotheses:event.target.checked}})}/>Imaginar desdobramentos além do roteiro</label>
        <p className={styles.hint}>Desligado: fica nas ações e possibilidades já escritas no documento. Ligado: pode propor novos desdobramentos, marcados como hipóteses.</p>
        <FinalRange label="Espaço para associação com a carta" value={settings.cardShare} max={70} disabled={pending} onCommit={value=>command("final-settings",{settings:{cardShare:value}})}/>
        <p className={styles.hint}>Espaço para desenvolver a ponte entre a carta e as ações da peça. A imagem conduz a revelação do trecho escolhido.</p>
      </div></details>
      <details open><summary>PERCURSO PELO DOCUMENTO</summary><div className={styles.section}>
        <label>Percurso<select aria-label="Percurso pelo documento" value={settings.coverageMode} disabled={pending} onChange={event=>command("final-settings",{settings:{coverageMode:event.target.value}})}>
          <option value="panorama">Panorama: início, meio e fim</option><option value="chronological">Seguir a ordem das cenas</option><option value="affinity">Priorizar afinidade com a carta</option>
        </select></label>
        <div className={styles.configGrid}>
          <label>Cenas por leitura<select aria-label="Cenas por leitura" value={settings.scenesPerReading} disabled={pending} onChange={event=>command("final-settings",{settings:{scenesPerReading:Number(event.target.value)}})}>{[1,2].map(value=><option key={value} value={value}>{value}</option>)}</select></label>
          <label>Detalhes por cena<select aria-label="Detalhes por cena" value={settings.detailsPerScene} disabled={pending} onChange={event=>command("final-settings",{settings:{detailsPerScene:Number(event.target.value)}})}>{[1,2].map(value=><option key={value} value={value}>{value} ações ou dispositivos</option>)}</select></label>
        </div>
        <p role="status" aria-label="Cobertura da dramaturgia">{FINAL_SCENE_IDS.filter(id=>coverage[id]>0).length}/{FINAL_SCENE_IDS.length} cenas apresentadas · {tarot.finalReading?.completedReadings||0} leituras concluídas</p>
        <div className={styles.configGrid}>{FINAL_SCENE_IDS.map((id,index)=><span key={id} data-final-scene={id}>{coverage[id]>0?"✓":"○"} {id} · {sceneNames[index]} {coverage[id]>0?`(${coverage[id]}×)`:""}</span>)}</div>
        <p className={styles.hint}>{settings.coverageMode==="affinity"?"A carta orienta a escolha do trecho revelado. Essa opção pode voltar às mesmas cenas.":"Cenas menos apresentadas entram primeiro, sempre ligadas à carta em um ou dois parágrafos. Uma nova apresentação avança o percurso; movimentos contínuos não disparam leituras extras."}</p>
        <button disabled={pending} onClick={()=>command("final-coverage-reset")}>REINICIAR PERCURSO</button>
      </div></details>
    </> : null}
    {current ? <>
      <details open><summary>CÂMERA E LEITURA</summary><div className={styles.section}>
        <p>Câmera: {tarot.camera.status} · Carta: {tarot.currentCard?.name || "nenhuma"}</p>
        <label>Câmera<select aria-label="Câmera" value={tarot.camera.deviceId || ""} disabled={pending} onChange={event => command("camera", { deviceId: event.target.value })}>
          <option value="">Câmera padrão</option>{tarot.camera.devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label || "Câmera"}</option>)}
        </select></label>
        <div className={styles.actions}>
          <button disabled={pending || !active} onClick={() => command("camera", { enabled: true })}>LIGAR CÂMERA</button>
          <button disabled={pending || !active} onClick={() => command("camera", { enabled: false })}>DESLIGAR CÂMERA</button>
          <button disabled={pending || !active} onClick={() => command("camera", { capture: true })}>CAPTURAR CARTA</button>
          <button disabled={pending || !active || !tarot.currentCard} onClick={() => command("analyze", { requestId: crypto.randomUUID() })}>INTERPRETAR CARTA ATUAL</button>
        </div>
        <label className={styles.check}><input type="checkbox" checked={tarot.camera.automatic} disabled={pending} onChange={event => command("camera", { automatic: event.target.checked })}/>Reconhecimento automático</label>
        <label className={styles.check}><input type="checkbox" checked={tarot.config.autoAnalyze} disabled={pending} onChange={event => command("config", { config: { autoAnalyze: event.target.checked } })}/>Interpretar ao reconhecer a carta</label>
        {settings.coverageMode==="affinity"?<label className={styles.check}><input type="checkbox" checked={tarot.config.repeatOnReturn} disabled={pending} onChange={event => command("config", { config: { repeatOnReturn: event.target.checked } })}/>Gerar outra leitura quando a carta retorna</label>:null}
        <label>Limite de palavras por leitura<select aria-label="Palavras por leitura" value={tarot.config.finalMaxWords ?? 100} disabled={pending} onChange={event => command("config", { config: { finalMaxWords: Number(event.target.value) } })}>
          {[...new Set([40, 60, 80, 100, 120, tarot.config.finalMaxWords ?? 100])].sort((a,b) => a-b).map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <label>Carta / correção manual<select value={selected} onChange={event => setSelected(Number(event.target.value))}>{cards.map(card => <option key={card.id} value={card.id}>{card.number} · {card.name}</option>)}</select></label>
        <button disabled={pending || !active} onClick={() => command("select", { cardId: selected, source: "manual-camera" })}>CONFIRMAR CARTA NA CÂMERA</button>
      </div></details>
      <details open><summary>LEITURA ATUAL</summary><div className={styles.section}>
        <strong>{tarot.currentCard?.name || "Apresente uma carta"}</strong>
        {tarot.response?.text.split("\n\n").map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        {tarot.generation === "failed" ? <p role="alert">A leitura não foi concluída. Use INTERPRETAR CARTA ATUAL para tentar novamente.</p> : null}
      </div></details>
    </> : null}
    </div>
  </section>;
}

function FinalRange({label,value,max,disabled,onCommit}) {
  const [draft,setDraft]=useState(value),editing=useRef(false),sent=useRef(value);
  useEffect(()=>{if(!editing.current){setDraft(value);sent.current=value;}},[value]);
  const commit=event=>{editing.current=false;const next=Number(event.currentTarget.value);if(next!==sent.current){sent.current=next;void onCommit(next);}};
  return <label className={styles.slider}>{label}<input aria-label={label} type="range" min="0" max={max} step="5" value={draft} disabled={disabled} onPointerDown={()=>{editing.current=true;}} onChange={event=>{editing.current=true;setDraft(Number(event.target.value));}} onPointerUp={commit} onKeyUp={commit} onBlur={commit}/><output>{draft}%</output></label>;
}
