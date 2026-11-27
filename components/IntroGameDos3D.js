"use client";

import { useEffect, useRef, useState } from "react";
import { createDos3D } from "@/lib/intro-game/dos-3d";
import styles from "./IntroGameDos.module.css";

export default function IntroGameDos3D({type,paused,reducedMotion,twoSuns=false}) {
  const host=useRef(null),held=useRef(paused||reducedMotion),time=useRef(0),active=useRef(null),sky=useRef(twoSuns);
  const [state,setState]=useState("loading");
  useEffect(()=>{held.current=paused||reducedMotion;},[paused,reducedMotion]);
  useEffect(()=>{sky.current=twoSuns;active.current?.setOptions({twoSuns});active.current?.render(time.current);},[twoSuns]);
  useEffect(()=>{
    let disposed=false,instance,raf,observer,previous=0,lastPaint=0,frames=0;
    const element=host.current;
    if(!element)return;
    time.current=0;
    setState("loading");
    createDos3D(element,type,{twoSuns:sky.current}).then(view=>{
      if(disposed||!element.isConnected){view.dispose();return;}
      instance=view;active.current=view;setState("ready");
      observer=new ResizeObserver(()=>{if(disposed||!element.isConnected)return;view.resize();view.render(time.current);});observer.observe(element);
      const frame=now=>{
        // React detaches refs before passive effect cleanup. A queued RAF can
        // run in that interval when switching out the four-character grid.
        if(disposed||!element.isConnected)return;
        if(previous&&!held.current)time.current+=Math.min((now-previous)/1000,.1);
        previous=now;
        if(!held.current&&now-lastPaint>65){
          view.render(time.current);lastPaint=now;frames++;
          element.dataset.rotation=view.angle.toFixed(4);element.dataset.frames=String(frames);
        }
        raf=requestAnimationFrame(frame);
      };
      raf=requestAnimationFrame(frame);
    }).catch(error=>{console.error("Intro visual:",type,error);if(!disposed)setState("error");});
    return()=>{disposed=true;active.current=null;cancelAnimationFrame(raf);observer?.disconnect();instance?.dispose();};
  },[type]);
  return <div ref={host} className={styles.modelViewport} data-scene-type={type} data-model-state={state} data-two-suns={type==="island"?twoSuns:undefined} data-pilot-state={type==="pilot"?state:undefined}>
    {state==="loading"&&<span className={styles.modelStatus}>CARREGANDO {type==="pilot"?"PILOTO":"REGISTRO"}...</span>}
    {state==="error"&&<span className={styles.modelStatus}>NÃO FOI POSSÍVEL ABRIR O MODELO 3D.</span>}
  </div>;
}
