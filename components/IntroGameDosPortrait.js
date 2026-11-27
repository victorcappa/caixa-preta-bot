"use client";

import { useEffect,useRef } from "react";
import { drawIntroPortrait } from "@/lib/intro-game/scene";
import styles from "./IntroGameDos.module.css";

export default function IntroGameDosPortrait({kind,name,paused,reducedMotion}) {
  const canvas=useRef(null);
  useEffect(()=>{
    const context=canvas.current.getContext("2d");
    let raf,previous=0,lastPaint=0,time=0;
    const draw=now=>{
      if(previous)time+=Math.min((now-previous)/1000,.15);
      previous=now;
      if(now-lastPaint>80||!lastPaint){drawIntroPortrait(context,kind,time);lastPaint=now;}
      if(!paused&&!reducedMotion)raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);
  },[kind,paused,reducedMotion]);
  return <canvas ref={canvas} width="96" height="144" className={styles.portrait} role="img" aria-label={name}/>;
}
