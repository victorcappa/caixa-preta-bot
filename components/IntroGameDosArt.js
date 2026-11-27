"use client";

import { useEffect, useState } from "react";
import { dosArt, DOS_CAST } from "@/lib/intro-game/dos-art";
import { dosAudioScope, graphicAudioScope } from "@/lib/intro-game/dos-audio-scope";
import IntroGameDos3D from "./IntroGameDos3D";
import styles from "./IntroGameDos.module.css";

export default function IntroGameDosArt({art,paused,reducedMotion,audio,levels,allLevelsLocked=false,caption,audioOnly=false}) {
  const [tick,setTick]=useState(0);
  const [scope,setScope]=useState(()=>(audioOnly?graphicAudioScope:dosAudioScope)());
  const isPilot=["pilot","body","crash"].includes(art);
  const isIsland=["title","island","doublesky"].includes(art);
  const isCast=["inhabitants","ballroom"].includes(art);
  const isAudio=["archive","finale"].includes(art);
  const isGeographer=["geographer","digital","ritual"].includes(art);
  const ghostHand=levels?.[0]==="GHOST HAND";
  useEffect(()=>{
    if(paused||(reducedMotion&&!audioOnly))return;
    const timer=setInterval(()=>{
      setTick(value=>value+1);
      if(isAudio)setScope((audioOnly?graphicAudioScope:dosAudioScope)(audio?.current?.visualAudio?.()));
    },100);
    return()=>clearInterval(timer);
  },[paused,reducedMotion,isAudio,audio,audioOnly]);
  const drawing=dosArt(art,tick);
  const modelType=isPilot?"pilot":isIsland?"island":isAudio?"phonograph":isGeographer?"geographer":art==="machine"?"recorder":null;
  return <aside className={styles.art} data-art={art} data-audio-only={audioOnly} aria-label="Gráfico de terminal DOS">
    <div className={styles.artHeader}><span>{audioOnly?"SINAL SONORO":"REGISTRO VISUAL"}</span></div>
    {audioOnly?null:isCast?<div className={styles.castGrid}>{DOS_CAST.map(member=><figure key={member.id}>
      <IntroGameDos3D type={member.kind} paused={paused} reducedMotion={reducedMotion}/>
      <figcaption><strong>{member.name}</strong></figcaption>
    </figure>)}</div>:<>
      {modelType?<IntroGameDos3D type={modelType} paused={paused} reducedMotion={reducedMotion} twoSuns={art==="doublesky"}/>:art==="levels"?<div className={styles.levelArtGrid}>{[ghostHand?"MÃO FANTASMA":"MÃO ALIENÍGENA","CROMATOPSIA","SOBRECARGA NEURAL","DESMATERIALIZAÇÃO"].map((name,i)=><figure key={name} data-locked={allLevelsLocked||i>1}>
        <IntroGameDos3D type={i===0&&ghostHand?"level-1-ghost":`level-${i+1}`} paused={paused} reducedMotion={reducedMotion}/><figcaption>0{i+1} / {name}</figcaption>
      </figure>)}</div>:<pre role="img" aria-label={drawing.caption}>{drawing.text}</pre>}
      <p className={styles.artCaption}>{caption??drawing.caption}</p>
    </>}
    {isAudio&&<div className={styles.audioScope} aria-label="Visualização do áudio em reprodução" data-rms={scope.rms.toFixed(5)}>
      {audioOnly?<>
        <svg className={styles.signalGraphic} viewBox="0 0 640 288" role="img" aria-label="Espectro e onda do áudio em reprodução">
          <path className={styles.signalGuide} d="M32 104H608 M32 192H608 M32 228H608"/>
          <g className={styles.signalBars}>{(scope.bars??graphicAudioScope().bars).map((value,i)=><g key={i} transform={`translate(${34+i*12} 104)`}>
            <rect x="0" y="-72" width="8" height="144" rx="4" style={{transform:`scaleY(${Math.max(.012,value)})`,opacity:.3+value*.7}}/>
          </g>)}</g>
          <path className={styles.signalWave} d={scope.wavePath??graphicAudioScope().wavePath}/>
        </svg>
        <span>ESPECTRO / ONDA</span>
      </>:<><span>SINAL / ESPECTRO</span><pre aria-hidden="true">{scope.text}</pre></>}
    </div>}
    <div className={styles.artFoot} aria-hidden="true"/>
  </aside>;
}
