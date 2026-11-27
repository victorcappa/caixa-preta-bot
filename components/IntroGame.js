"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { INTRO_BEATS as DEFAULT_BEATS, INTRO_CHAPTERS as DEFAULT_CHAPTERS, PILOT_STATS, GEOGRAPHER_STATS, LEVELS, MATTER } from "@/lib/intro-game/script";
import { IntroAudio } from "@/lib/intro-game/audio";
import { IntroDosAudio } from "@/lib/intro-game/dos-audio";
import { useIntroBoot } from "@/lib/intro-game/useBoot";
import { introOutroFrame } from "@/lib/intro-game/outro";
import { introTerminalFrame } from "@/lib/intro-game/terminal";
import { ROBOT_SOUND_DEFAULTS } from "@/lib/robot-sound/state";
import { drawIntroFrame } from "@/lib/intro-game/scene";
import IntroGameDosArt from "./IntroGameDosArt";
import IntroGameDos3D from "./IntroGameDos3D";
import pixelStyles from "./IntroGame.module.css";
import dosStyles from "./IntroGameDos.module.css";

const TYPE_MS = 34;
const beatDuration = (beat,typeMs=TYPE_MS,dos=false) => introTerminalFrame(beat,0)?.durationMs ?? introOutroFrame(beat,0,typeMs)?.durationMs ?? beat.durationMs ?? (beat.text.length * typeMs + Math.max(4200, beat.text.length * 28) + (beat.panel ? 2500 : 0) + (dos&&beat.panel==="body"?3000:0));

function PixelScene({ art, paused, reducedMotion }) {
  const canvas = useRef(null);
  const time = useRef(0);
  useEffect(() => {
    const context = canvas.current.getContext("2d", { alpha: false });
    let frame, previous = 0, lastPaint = 0;
    const paint = now => {
      if (previous && !paused && !reducedMotion) time.current += Math.min((now - previous) / 1000, .1);
      previous = now;
      if (now - lastPaint >= 40 || !lastPaint) {
        drawIntroFrame(context, art, time.current);
        lastPaint = now;
      }
      if (!paused && !reducedMotion) frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [art, paused, reducedMotion]);
  return <canvas ref={canvas} width="640" height="360" className={pixelStyles.canvas} aria-label="Cenário animado em pixel art: a ilha de Morel e seus habitantes" role="img" />;
}

function LevelIcon({ index }) {
  const paths = [
    "M9 25V14h3v7h2V8h3v12h2V5h3v15h2V9h3v13h2v-8h3v15l-7 10H15l-8-8-5-7 3-3z",
    "M2 23l8-9 10-4 10 4 8 9-8 9-10 4-10-4z M15 18h10v10H15z",
    "M7 9h8v7h9V6h8v9h-8v9h12v9H24v-9h-9v12H7V25h8v-9H7z",
    "M7 8h8v8H7z M20 5h5v5h-5z M27 13h8v8h-8z M14 20h9v9h-9z M3 28h6v6H3z M27 31h5v5h-5z"
  ];
  return <svg viewBox="0 0 40 44" aria-hidden="true"><path d={paths[index]} fill="currentColor" fillRule="evenodd" /></svg>;
}

function DosMatter({elapsed,paused,reducedMotion,audio,styles,matter=MATTER}) {
  const played=useRef(new Set());
  useEffect(()=>{
    if(paused||reducedMotion)return;
    for(let i=0;i<matter.length;i++){
      const progress=Math.min(1,Math.max(0,(elapsed-400-i*1300)/950));
      if(!progress)continue;
      const step=Math.floor(progress*8),key=`${i}:${step}`;
      if(!played.current.has(key)){
        played.current.add(key);audio.current?.meter?.(i,progress);
      }
    }
  },[elapsed,paused,reducedMotion,audio,matter]);
  return <div className={styles.matter} aria-label="Matéria corporal por nível">{matter.map((target,i)=>{
    const progress=reducedMotion?1:Math.min(1,Math.max(0,(elapsed-400-i*1300)/950));
    const value=Math.round(target*(1-(1-progress)**2));
    return <div key={i} data-charging={progress>0&&progress<1} data-value={value}>
      <span>LEVEL 0{i+1}</span><div className={styles.matterTrack}><i style={{width:`${value}%`}}/>{target===0&&progress>0&&progress<1&&<b style={{left:`${progress*93}%`}}/>}</div><strong>{value}%</strong>
    </div>;
  })}</div>;
}

function ScenePanel({ beat,styles,dos,elapsed,paused,reducedMotion,audio,typedLength,levels=LEVELS,matter=MATTER,pilotStats=PILOT_STATS,geographerStats=GEOGRAPHER_STATS }) {
  if (beat.panel === "pilot" || beat.panel === "geographer") {
    const stats = beat.panel === "pilot" ? pilotStats : geographerStats;
    if (beat.typedStats) {
      let offset = 0;
      const cell = text => {
        const length = Math.max(0, Math.min(text.length, typedLength - offset));
        const cursor = typedLength >= offset && typedLength < offset + text.length;
        offset += text.length;
        return <><span className={styles.statMeasure} aria-hidden="true">{text}</span><span aria-hidden="true">{text.slice(0,length)}{cursor&&<b className={styles.cursor}>▌</b>}</span></>;
      };
      return <dl className={styles.stats} data-typed-stats="true">{stats.map(([label,value])=><div key={label}><dt aria-label={label}>{cell(label)}</dt><dd aria-label={value}>{cell(value)}</dd></div>)}</dl>;
    }
    return <dl className={styles.stats}>{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
  }
  if (beat.panel === "levels") return <div className={styles.levels} aria-label="Níveis da versão demo">{levels.map((name, i) => {
    const locked = beat.allLevelsLocked || i > 1;
    return <div key={name} className={`${styles.level} ${locked ? styles.locked : ""} ${!locked && (beat.selectedLevel || 1) === i + 1 ? styles.selected : ""}`}><span className={styles.levelNumber}>0{i + 1} / {locked ? "LOCKED" : "UNLOCKED"}</span><LevelIcon index={i} /><strong>{name}</strong>{locked && <span className={styles.lockBadge}>×</span>}</div>;
  })}</div>;
  if (beat.panel === "body") return dos?<DosMatter elapsed={elapsed} paused={paused} reducedMotion={reducedMotion} audio={audio} styles={styles} matter={matter}/>:<div className={styles.matter}>{matter.map((value, i) => <div key={i}><span>LEVEL 0{i + 1}</span><div className={styles.matterTrack}><i style={{ width: `${value}%`, background: ["#9bd3bb", "#d4b779", "#cd815f", "#ae6263"][i] }} /></div><strong>{value}%</strong></div>)}</div>;
  return null;
}

export default function IntroGame({variant="pixel",story=null}) {
  const INTRO_BEATS=story?.beats??DEFAULT_BEATS;
  const INTRO_CHAPTERS=story?.chapters??DEFAULT_CHAPTERS;
  const levels=story?.levels??LEVELS;
  const matter=story?.matter??MATTER;
  const autoStartDelayMs=story?.autoStartDelayMs;
  const dos=variant==="dos";
  const styles=dos?dosStyles:pixelStyles;
  const typeMs=dos?ROBOT_SOUND_DEFAULTS.typingIntervalMs:TYPE_MS;
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(.55);
  const [menu, setMenu] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [audioError, setAudioError] = useState("");
  const audio = useRef(null);
  const playIntent = useRef(false);
  const root = useRef(null);
  const typingTick = useRef(-1);
  const outroTypingTick = useRef(0);
  const levelStartPlayed = useRef(false);
  const terminalAttention = useRef(new Set());
  const beat = INTRO_BEATS[index];
  const terminal = started ? introTerminalFrame(beat,elapsed) : null;
  const outro = started ? introOutroFrame(beat,elapsed,typeMs) : null;
  const typingText = beat.terminal?.text ?? (beat.typedStats ? (beat.panel==="pilot"?story.pilotStats:story.geographerStats).flat().join("") : beat.text);
  const length = terminal ? terminal.length : reducedMotion ? typingText.length : Math.min(typingText.length, Math.floor(elapsed / typeMs));
  const complete = length === typingText.length;
  const loadingProgress=Math.min(100,elapsed/(beat.loadingMs??beatDuration(beat,typeMs,dos))*100);
  const last = index === INTRO_BEATS.length - 1;
  const art = started ? beat.art : "title";
  const showArt = !beat.terminal&&!story?.hiddenArt?.includes(art);
  const levelStart = started ? beat.levelStart : null;
  const fadeProgress = levelStart ? Math.max(0,Math.min(1,(elapsed-levelStart.delayMs-levelStart.pressedMs)/levelStart.fadeMs)) : 0;
  const levelPhase = !levelStart ? "" : elapsed < levelStart.delayMs ? "ready" : elapsed < levelStart.delayMs+levelStart.pressedMs ? "pressed" : fadeProgress < 1 ? "fading" : "blackout";

  useEffect(() => {
    const engine = dos?new IntroDosAudio():new IntroAudio();
    engine.onError = setAudioError;
    audio.current = engine;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();preference.addEventListener("change", update);
    return () => { playIntent.current=false; audio.current=null; engine.destroy(); preference.removeEventListener("change", update); };
  }, [dos]);

  useEffect(() => {
    if (!audio.current) return;
    audio.current.muted = muted; audio.current.volume = volume; audio.current.applyVolume();
  }, [muted, volume]);

  const boot=useIntroBoot(audio,story?.boot,typeMs);
  const bootActive=boot.active&&!(story?.skipSplash&&boot.phase==="reveal");

  useEffect(() => {
    if (!started) return;
    const mode = beat.audio ?? (beat.end ? "tea" : beat.art === "archive" ? "archive" : "score");
    if (audio.current.mode !== mode) audio.current.setMode(mode);
  }, [started, beat]);

  useEffect(() => {
    if (!started || paused) return;
    const timer = setInterval(() => setElapsed(value => Math.min(value + 40, beatDuration(beat,typeMs,dos))), 40);
    return () => clearInterval(timer);
  }, [started, paused, beat,typeMs,dos]);

  const goTo = useCallback(next => {
    const clamped = Math.max(0, Math.min(INTRO_BEATS.length - 1, next));
    if(clamped===index&&INTRO_BEATS[clamped].levelStart){setMenu(false);return;}
    if(!INTRO_BEATS[clamped].terminal)audio.current?.effect(clamped < index ? "back" : "page");
    terminalAttention.current.clear();
    setIndex(clamped);setElapsed(0);setMenu(false);typingTick.current = -1;outroTypingTick.current=0;levelStartPlayed.current=false;
  }, [index,INTRO_BEATS]);

  useEffect(()=>{
    if(!levelStart||paused||levelPhase==="ready"||levelStartPlayed.current)return;
    levelStartPlayed.current=true;
    audio.current?.effect("game-start");
  },[levelStart,levelPhase,paused]);

  useEffect(() => {
    if (started && !paused && (automatic||beat.terminal) && !last && !beat.hold && elapsed >= beatDuration(beat,typeMs,dos)) goTo(index + 1);
  }, [started, paused, automatic, last, elapsed, beat, index, goTo,typeMs,dos]);

  useEffect(() => {
    const tick = Math.floor(length / (dos?1:3));
    if (started && !paused && !complete && tick !== typingTick.current) {
      audio.current?.effect("type",typingText[Math.max(0,length-1)]);typingTick.current = tick;
    }
  }, [length, complete, started, paused,dos,typingText]);

  useEffect(()=>{
    if(!started||paused||!beat.terminal||elapsed>=beat.terminal.attentionMs||audio.current?.context?.state!=="running")return;
    for(let phrase=0;phrase<2;phrase++){
      if(elapsed>=phrase*beat.terminal.attentionIntervalMs&&!terminalAttention.current.has(phrase)){
        terminalAttention.current.add(phrase);audio.current.effect("attention-once");
      }
    }
  },[started,paused,elapsed,beat]);

  const outroLength=outro?.length??0;
  useEffect(()=>{
    if(!outroLength){outroTypingTick.current=0;return;}
    if(!paused&&outroLength>outroTypingTick.current){
      audio.current?.effect("type",beat.outro.text[outroLength-1]);
      outroTypingTick.current=outroLength;
    }
  },[outroLength,paused,beat]);

  const activateAudio = useCallback(async (startup=false) => {
    const engine=audio.current;
    if(!engine)return;
    try {
      await engine.unlock(autoStartDelayMs==null?undefined:{timeoutMs:600});
      if(audio.current!==engine)return;
      if(playIntent.current){if(startup)engine.effect("start");engine.play();}else engine.pause();
      setAudioError("");
    } catch (error) { if(audio.current===engine)setAudioError(error.message); }
  }, [autoStartDelayMs]);

  const start = useCallback(() => {
    if(bootActive)return;
    playIntent.current=true;
    levelStartPlayed.current=false;
    outroTypingTick.current=0;
    terminalAttention.current.clear();
    const first=INTRO_BEATS[0];
    audio.current?.setMode(first.audio??(first.end?"tea":first.art==="archive"?"archive":"score"));
    setStarted(true);setPaused(false);setElapsed(0);setIndex(0);
    activateAudio(true);
  }, [activateAudio,bootActive,INTRO_BEATS]);

  useEffect(() => {
    if(autoStartDelayMs==null||started||bootActive)return;
    const timer=setTimeout(start,autoStartDelayMs);
    return()=>clearTimeout(timer);
  }, [autoStartDelayMs,started,start,bootActive]);

  const togglePause = useCallback(async () => {
    if (!started) return;
    if (!paused) { playIntent.current=false; audio.current.pause(); setPaused(true); }
    else { playIntent.current=true; setPaused(false); await activateAudio(); }
  }, [started, paused,activateAudio]);

  const toggleSound = useCallback(async () => {
    const nextMuted = audioError ? false : !muted;
    setMuted(nextMuted);
    if (audioError || !nextMuted) {
      await activateAudio();
    }
  }, [muted, audioError,activateAudio]);

  const fullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.current.requestFullscreen?.();
    } catch { /* The browser may leave fullscreen control to the user. */ }
  }, []);

  const advance = useCallback(() => {
    if (!complete) setElapsed(terminal?.typingEnd??typingText.length * typeMs);
    else if (!last) goTo(index + 1);
  }, [complete, typingText.length, last, goTo, index,typeMs,terminal?.typingEnd]);

  useEffect(() => {
    const keydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
      if (event.target.tagName === "BUTTON" && [" ", "Enter"].includes(event.key)) return;
      if ([" ", "Enter", "ArrowRight", "ArrowLeft"].includes(event.key)) {
        event.preventDefault();
        if (!started) { start(); return; }
        if (event.key === "ArrowLeft") goTo(index - 1);
        else if (event.shiftKey && event.key === "ArrowRight") goTo(index + 1);
        else advance();
      }
      if (event.key.toLowerCase() === "p") togglePause();
      if (event.key.toLowerCase() === "m") toggleSound();
      if (event.key.toLowerCase() === "f") fullscreen();
      if (event.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [started, start, advance, index, goTo, togglePause, toggleSound, fullscreen]);

  // Changing tabs holds the current beat and the audio until the operator resumes.
  useEffect(() => {
    const visibility = () => { if (document.hidden && started) { playIntent.current=false; setPaused(true); audio.current.pause(); } };
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [started]);

  if(boot.active&&boot.phase!=="reveal")return <main ref={root} className={styles.root} data-intro-started="false" data-story-version={story?.version??4} data-intro-boot={boot.phase}>
    {["cursor","typing","holding","loading","loaded","clearing"].includes(boot.phase)?<div className={styles.bootTerminal} style={{opacity:boot.opacity}} aria-label="Inicialização do sistema"><div className={styles.bootContent}>
      <p>{boot.text}<span className={styles.cursor}>▌</span></p>
      {["loading","loaded","clearing"].includes(boot.phase)?<div className={styles.bootProgress} role="progressbar" aria-label={story?.skipSplash?story.boot.text:"Carregando sistema"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(boot.progress*100)}>
        {Array.from({length:20},(_,index)=><span key={index} data-filled={index<Math.floor(boot.progress*20)} />)}
      </div>:null}
    </div></div>:null}
  </main>;

  const revealOpacity=boot.phase==="reveal"?boot.opacity:1;
  const previousTerminal=INTRO_BEATS[index-1]?.terminal;
  const sceneOpacity=revealOpacity*(1-(outro?.fadeProgress??0))*(previousTerminal?Math.min(1,elapsed/previousTerminal.fadeMs):1);
  const centeredLevelStart=story?.version===5;
  const startControl=levelStart&&<div className={styles.levelStart} aria-hidden={levelPhase==="blackout"} style={{opacity:1-fadeProgress}}>
    <button type="button" aria-label="START" aria-pressed={levelPhase!=="ready"} disabled={paused||levelPhase!=="ready"} onClick={()=>setElapsed(levelStart.delayMs)}>START</button>
  </div>;
  return <main ref={root} className={styles.root} data-intro-started={started} data-intro-boot={boot.phase} data-beat={index} data-paused={paused} data-variant={variant} data-story-version={story?.version??(dos?2:1)} data-panel={started?beat.panel||"":""} data-type-ms={typeMs} data-has-art={showArt} data-level-start={levelPhase} data-outro-phase={outro?.phase??""} data-outro-length={outroLength} data-terminal-boot={terminal?.phase??""}>
    <div className={styles.screen} style={story?.boot||outro||previousTerminal?{opacity:sceneOpacity}:undefined}>
      {terminal&&<div className={styles.bootTerminal} style={{opacity:terminal.opacity}} aria-label="Carregamento do território">
        {!["attention","done"].includes(terminal.phase)&&<div className={styles.bootContent}>
          <p>{terminal.text}<span className={styles.cursor}>▌</span></p>
          {["loading","loaded","clearing"].includes(terminal.phase)&&<div className={styles.bootProgress} role="progressbar" aria-label={beat.terminal.text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(terminal.progress*100)}>
            {Array.from({length:20},(_,segment)=><span key={segment} data-filled={segment<Math.floor(terminal.progress*20)}/>)}
          </div>}
        </div>}
      </div>}
      {showArt&&(dos?<IntroGameDosArt art={art} paused={paused} reducedMotion={reducedMotion} audio={audio} levels={levels} allLevelsLocked={beat.allLevelsLocked} caption={beat.artCaption} audioOnly={beat.audioVisual}/>:<PixelScene art={art} paused={paused} reducedMotion={reducedMotion} />)}
      <div className={styles.vignette} />
      <div className={styles.scanlines} aria-hidden="true" />
      <header className={styles.hud}>
        <span className={styles.brand}><i aria-hidden="true" /> {dos?"A CAIXA PRETA":"BLACK BOX"}</span>
        <span className={styles.world}>WORLD 01 <span>/</span> {started ? INTRO_CHAPTERS[beat.chapter] : "A ILHA"}</span>
        <button type="button" onClick={fullscreen} className={styles.fullscreen} aria-label="Alternar tela cheia" title="Tela cheia · F">⛶</button>
      </header>

      {!started ? !story?.skipSplash&&<section className={styles.splash} aria-label="A Caixa Preta — Cinemática de abertura">
        <p className={styles.eyebrow}>{story?.splashEyebrow??<>{dos?"C:\\BLACKBOX> EXEC ILHA.EXE":"BOT E GAME ILHA"} <span>•</span> CINEMÁTICA DE ABERTURA</>}</p>
        <h1>{story?.splashTitle??<>A CAIXA{dos?" ":<br />}<span>PRETA</span></>}<b aria-hidden="true">{dos?"_":"."}</b></h1>
        <p className={styles.tagline}>Uma ilha. Dois mundos.<br />Uma estranha forma de eternidade.</p>
        <button type="button" className={styles.start} onClick={start} disabled={boot.active}><span aria-hidden="true">▶</span> {story?.startLabel??"INICIAR CINEMÁTICA"}</button>
        <p className={styles.startHint}>{story?.startHint??<>PRESSIONE ENTER <span>·</span> USE FONES OU LIGUE O SOM</>}</p>
        <div className={styles.splashFoot}><span>{dos?`CAIXA PRETA / TERMINAL DOS / V${String(story?.version??2).padStart(2,"0")}`:"16-BIT STORY MODE"}</span><span>MOREL’S ISLAND / 1940</span></div>
      </section> : <>
        <section key={index} className={styles.scene} aria-label={[beat.label,beat.title].filter(Boolean).join(": ")}>
          <div className={styles.sceneHeading}>{beat.levelNumber?<div className={styles.levelIdentity}><IntroGameDos3D type={`level-${beat.levelNumber}`} paused={paused} reducedMotion={reducedMotion}/><p className={styles.eyebrow}>{beat.label}</p></div>:beat.label&&<p className={styles.eyebrow}>{beat.label}</p>}<h1 className={`${styles.sceneTitle} ${beat.mission ? styles.mission : ""} ${beat.end ? styles.endTitle : ""}`}>{beat.title}</h1></div>
          <ScenePanel beat={beat} styles={styles} dos={dos} elapsed={elapsed} paused={paused} reducedMotion={reducedMotion} audio={audio} typedLength={length} levels={levels} matter={matter} pilotStats={story?.pilotStats} geographerStats={story?.geographerStats}/>
          {beat.loading && <div className={styles.loading} aria-label="Carregamento cenográfico"><div><i style={{ width: `${loadingProgress}%` }} /></div><span>MEMORY TRANSFER / {Math.floor(loadingProgress)}%</span></div>}
          {beat.loop && <div className={styles.loopLabel}><span className={styles.record} aria-hidden="true">●</span> Tea for Two <span>AUDIO LOOP — ∞</span></div>}
        </section>
        <section className={styles.dialogue} aria-label="Texto da cinemática">
          {!beat.typedStats&&<div className={styles.dialogueMeta}><span>{dos?`C:\\BLACKBOX\\${String(beat.chapter+1).padStart(2,"0")}> TYPE ${beat.art.toUpperCase()}.TXT`:beat.panel === "body" ? "INTEGRIDADE MATERIAL" : beat.mission ? "OBJECTIVE UPDATED" : "BLACK BOX / MEMORY LOG"}</span><span>{String(index + 1).padStart(2, "0")} <i>/ {INTRO_BEATS.length}</i></span></div>}
          <p className={styles.text} aria-hidden="true">{beat.text.slice(0, length)}{!complete && <span className={styles.cursor}>▌</span>}</p>
          <p className={styles.srOnly} aria-live="polite" aria-atomic="true">{beat.text || (beat.panel === "body" ? `MATTER BAR. ${matter.map((value,i)=>`LEVEL 0${i+1}: ${value}%.`).join(" ")}` : beat.title)}</p>
          <div className={styles.dialogueBottom}><span>{paused ? "Ⅱ PAUSADO" : complete ? beat.hold ? beat.holdStatus || "AGUARDANDO COMANDO" : beat.end ? "O CICLO CONTINUA." : automatic ? "REPRODUÇÃO AUTOMÁTICA" : "AGUARDANDO COMANDO" : "DECODIFICANDO MEMÓRIA..."}</span>{last ? <button type="button" onClick={start}>{story?.replayLabel??"REVER CINEMÁTICA"} ↺</button> : <button type="button" onClick={advance}>{complete ? beat.continueLabel || "CONTINUAR" : "REVELAR TEXTO"} <span aria-hidden="true">◆</span></button>}</div>
        </section>
      </>}

      {paused && started && <div className={styles.pauseBadge}>Ⅱ PAUSE</div>}
      {menu && <nav className={styles.chapterMenu} aria-label="Escolher capítulo"><div><span>MEMORY INDEX</span><button type="button" onClick={() => setMenu(false)} aria-label="Fechar capítulos">×</button></div>{INTRO_CHAPTERS.map((name, i) => <button type="button" key={name} aria-current={beat.chapter === i ? "step" : undefined} onClick={() => goTo(INTRO_BEATS.findIndex(item => item.chapter === i))}><span>{String(i + 1).padStart(2,"0")}</span>{" "}{name}</button>)}</nav>}
      {levelStart&&<>
        {levelPhase==="fading"&&!reducedMotion&&<div className={styles.levelGlitch} aria-hidden="true" style={{opacity:1-fadeProgress}}/>}
        <div className={styles.levelBlackout} data-blackout={levelPhase==="blackout"} aria-hidden="true" style={{opacity:fadeProgress}}/>
        {levelPhase==="blackout"&&<p className={styles.srOnly} role="status">Abertura concluída.</p>}
      </>}
      {centeredLevelStart&&startControl}
    </div>

    {!centeredLevelStart&&startControl}
    {outro?.terminal&&<div className={styles.outroTerminal} aria-label="Continua"><p>{outro.text}<span className={styles.cursor} aria-hidden="true">▌</span></p></div>}

    <footer className={styles.controls} style={story?.boot?{opacity:revealOpacity}:undefined}>
      <div className={styles.transport}>
        <button type="button" disabled={!started || index === 0} onClick={() => goTo(index - 1)} aria-label="Cena anterior" title="Cena anterior · Seta esquerda">⏮</button>
        <button type="button" disabled={!started} onClick={togglePause} aria-label={paused ? "Retomar cinemática" : "Pausar cinemática"} title="Pausar / retomar · P">{paused ? "▶" : "Ⅱ"}</button>
        <button type="button" disabled={!started || last} onClick={() => goTo(index + 1)} aria-label="Próxima cena" title="Próxima cena · Shift + seta direita">⏭</button>
      </div>
      <div className={styles.progress} aria-label="Progresso por capítulo">{INTRO_CHAPTERS.map((name, i) => <button type="button" key={name} disabled={!started} onClick={() => goTo(INTRO_BEATS.findIndex(item => item.chapter === i))} title={name} aria-label={`Capítulo ${i + 1}: ${name}`} aria-current={started && beat.chapter === i ? "step" : undefined} data-complete={started && beat.chapter > i}><i /></button>)}</div>
      <div className={styles.options}>
        <button type="button" disabled={!started} onClick={() => setAutomatic(value => !value)} aria-pressed={automatic} title="Alternar avanço automático">{automatic ? "AUTO" : "MANUAL"}</button>
        <button type="button" disabled={!started} onClick={() => setMenu(value => !value)} aria-expanded={menu} aria-label="Escolher capítulo" title="Capítulos">☷</button>
        <button type="button" onClick={toggleSound} aria-pressed={!muted} aria-label={audioError ? "Reconectar áudio" : muted ? "Ativar som" : "Silenciar som"}>{muted ? "SOM OFF" : "SOM ON"}</button>
        <input type="range" min="0" max="100" value={Math.round(volume * 100)} onChange={event => setVolume(Number(event.target.value) / 100)} aria-label="Volume da cinemática" />
      </div>
    </footer>
    {audioError && !story?.boot && <button type="button" className={styles.audioError} onClick={()=>activateAudio()}>ATIVAR ÁUDIO · {audioError}</button>}
  </main>;
}
