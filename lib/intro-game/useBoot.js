"use client";

import { useEffect, useState } from "react";

// The existing local audio engine is shared with the cinematic. No show-state
// messages, relay or second AudioContext are created for this prelude.
export function useIntroBoot(audio, config, typeMs) {
  const [frame,setFrame]=useState(()=>({phase:config?"waiting":"done",text:"",progress:0,opacity:0}));
  useEffect(()=>{
    if(!config)return;
    const engine=audio.current;
    let disposed=false,timer,startTime=0,typed=0;
    const text=config.text||"iniciando sistema";
    const attentionMs=config.attentionMs??2600,cursorMs=config.cursorMs??1000,holdMs=config.holdMs??500;
    const loadingMs=config.loadingMs??2400,loadedHoldMs=config.loadedHoldMs??600;
    const clearMs=config.clearMs??400,fadeMs=config.fadeMs??1400,charMs=config.typeMs??typeMs;
    const typingStart=attentionMs+cursorMs,typingEnd=typingStart+text.length*charMs;
    const loadingStart=typingEnd+holdMs,loadingEnd=loadingStart+loadingMs;
    const clearStart=loadingEnd+loadedHoldMs,revealStart=clearStart+clearMs,end=revealStart+fadeMs;
    function tick(){
      const elapsed=performance.now()-startTime;
      const chars=Math.max(0,Math.min(text.length,Math.floor((elapsed-typingStart)/charMs)));
      if(engine.context?.state==="running")for(let i=typed;i<chars;i++)engine.effect("type",text[i]);
      typed=chars;
      const phase=elapsed<attentionMs?"attention":elapsed<typingStart?"cursor":elapsed<typingEnd?"typing":elapsed<loadingStart?"holding":elapsed<loadingEnd?"loading":elapsed<clearStart?"loaded":elapsed<revealStart?"clearing":elapsed<end?"reveal":"done";
      const progress=Math.max(0,Math.min(1,(elapsed-loadingStart)/loadingMs));
      const opacity=phase==="clearing"?1-(elapsed-clearStart)/clearMs:phase==="reveal"?(elapsed-revealStart)/fadeMs:1;
      setFrame({phase,text:text.slice(0,chars),progress,opacity});
      if(phase==="done")clearInterval(timer);
    }
    async function begin(){
      if(!engine)return;
      try{
        await engine.unlock({timeoutMs:600});
      }catch{ /* Autoplay restrictions never hold the visual opening. */ }
      if(disposed||audio.current!==engine)return;
      typed=0;startTime=performance.now();
      // Do not queue late attention/typing effects in a suspended context.
      if(engine.context?.state==="running")engine.effect("attention",{intervalMs:config.attentionIntervalMs??1000});
      tick();timer=setInterval(tick,20);
    }
    void begin();
    return()=>{disposed=true;clearInterval(timer);};
  },[audio,config,typeMs]);
  return {...frame,active:frame.phase!=="done"};
}
