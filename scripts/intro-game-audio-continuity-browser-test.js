import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {chromium} from "playwright";

const run=promisify(execFile),base=process.env.INTRO_GAME_BASE_URL||"http://127.0.0.1:3000";
const route=process.env.INTRO_GAME_PATH||"/intro-game-2";
if(!["/intro-game-2","/intro-game-3"].includes(route))throw new Error("Use a DOS intro route.");
const output=path.resolve(`artifacts/${route.slice(1)}-audio-continuity-${new Date().toISOString().replace(/[:.]/g,"-")}`);
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:process.platform==="darwin"?["--use-angle=metal","--use-gl=angle","--ignore-gpu-blocklist"]:[]});
const errors=[],writes=[];
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(20000);
  page.on("pageerror",error=>errors.push(error.message));
  page.on("request",request=>{if(request.method()!=="GET"&&!request.url().includes("__nextjs"))writes.push(request.url());});
  await page.addInitScript(()=>{
    const capture=window.__continuity={chunks:[],sources:[],media:[],delays:[],markers:[]};
    const NativeContext=window.AudioContext,connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(...args){
      if(capture.context===this.context&&args[0]===this.context.destination&&capture.destination)connect.call(this,capture.destination);
      return connect.apply(this,args);
    };
    window.AudioContext=class extends NativeContext{
      constructor(...args){super(...args);capture.context=this;capture.destination=this.createMediaStreamDestination();}
      createBufferSource(){const source=super.createBufferSource();capture.sources.push(source);return source;}
    };
    const NativeAudio=window.Audio;
    window.Audio=class extends NativeAudio{
      constructor(...args){super(...args);capture.media.push(this);}
      play(){
        const delay=this.src.includes("thomas")?capture.archiveDelay||0:this.src.includes("Doris")?capture.teaDelay||0:0;
        if(!delay)return super.play();
        capture.delays.push({src:this.src,ms:delay});
        return new Promise((resolve,reject)=>setTimeout(()=>super.play().then(resolve,reject),delay));
      }
    };
  });
  await page.goto(base+route);
  await page.getByRole("button",{name:"INICIAR CINEMÁTICA"}).click();
  await page.getByRole("button",{name:"AUTO",exact:true}).click();
  const reveal=page.getByRole("button",{name:"REVELAR TEXTO"});if(await reveal.isVisible())await reveal.click();
  await page.waitForFunction(()=>window.__continuity.sources.some(source=>source.loop&&source.buffer?.duration>4));
  await page.evaluate(()=>{
    const capture=window.__continuity;
    capture.started=performance.now();
    capture.recorder=new MediaRecorder(capture.destination.stream,{mimeType:"audio/webm;codecs=opus"});
    capture.recorder.ondataavailable=event=>{if(event.data.size)capture.chunks.push(event.data);};
    capture.recorder.start();
  });
  const mark=async name=>page.evaluate(name=>window.__continuity.markers.push({name,seconds:(performance.now()-window.__continuity.started)/1000}),name);
  const chapter=async name=>{
    await page.getByRole("button",{name:"Escolher capítulo",exact:true}).click();
    await page.getByRole("navigation",{name:"Escolher capítulo"}).getByRole("button",{name}).click();
  };
  await page.waitForTimeout(700);
  await mark("UI blocked for 1.2 seconds");
  await page.evaluate(()=>{const until=performance.now()+1200;while(performance.now()<until){};});
  await page.waitForTimeout(700);
  await page.getByRole("button",{name:"Próxima cena"}).click();
  await page.waitForTimeout(500);
  await mark("Archive start delayed by 800ms");
  await page.evaluate(()=>window.__continuity.archiveDelay=800);
  await chapter("02 ARQUIVO SONORO");
  await page.waitForTimeout(1800);
  assert(await page.evaluate(()=>window.__continuity.media.some(media=>media.src.includes("thomas")&&!media.paused)),"Archive eventually plays");
  await page.getByRole("button",{name:"Próxima cena"}).click();
  await page.waitForTimeout(700);
  await mark("Return from archive to score");
  await chapter("04 O PILOTO");
  await page.waitForTimeout(900);
  await mark("Tea start delayed by 700ms");
  await page.evaluate(()=>window.__continuity.teaDelay=700);
  await chapter("08 ETERNIDADE");
  await page.getByRole("button",{name:"Próxima cena"}).click();
  await page.getByRole("button",{name:"Próxima cena"}).click();
  await page.waitForTimeout(1800);
  assert(await page.evaluate(()=>window.__continuity.media.some(media=>media.src.includes("Doris")&&!media.paused)),"Tea eventually plays");
  const capture=await page.evaluate(async()=>{
    const c=window.__continuity;
    await new Promise(resolve=>{c.recorder.onstop=resolve;c.recorder.stop();});
    const blob=new Blob(c.chunks,{type:"audio/webm"});
    const audio=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.readAsDataURL(blob);});
    return {audio,markers:c.markers,loopSources:c.sources.filter(source=>source.loop&&source.buffer?.duration>4).length,delayedStarts:c.delays.length};
  });
  assert.equal(capture.loopSources,1,"One persistent music loop spans scenes and chapters");
  assert.equal(capture.delayedStarts,2);
  await page.getByRole("button",{name:"Pausar cinemática"}).click();
  assert(await page.evaluate(()=>window.__continuity.context.state==="suspended"&&window.__continuity.media.every(media=>media.paused)),"Explicit pause holds every audio layer");
  await page.keyboard.press("p");
  await page.waitForTimeout(900);
  assert.equal(await page.evaluate(()=>window.__continuity.sources.filter(source=>source.loop&&source.buffer?.duration>4).length),1,"Resume preserves loop phase");
  await fs.writeFile(path.join(output,"capture.webm"),Buffer.from(capture.audio,"base64"));delete capture.audio;
  const {stdout:pcm}=await run("ffmpeg",["-v","error","-i",path.join(output,"capture.webm"),"-vn","-ar","24000","-ac","1","-f","f32le","pipe:1"],{encoding:"buffer",maxBuffer:10e6});
  const data=new DataView(pcm.buffer,pcm.byteOffset,pcm.byteLength),windowSamples=480;
  let gap=0,maxGap=0,minDb=0;
  for(let offset=windowSamples*4*5;offset+windowSamples*4<pcm.length;offset+=windowSamples*4){
    let energy=0;for(let i=0;i<windowSamples;i++)energy+=data.getFloat32(offset+i*4,true)**2;
    const db=10*Math.log10(energy/windowSamples+1e-20);minDb=Math.min(minDb,db);
    gap=db< -65?gap+.02:0;maxGap=Math.max(maxGap,gap);
  }
  const report={ok:maxGap<.08&&!errors.length&&!writes.length,route,...capture,longestSilenceSeconds:maxGap,minimum20msRmsDb:minDb,checks:["real recorded audio","persistent loop","1.2s blocked UI","delayed archive and Tea starts","crossfades","pause/resume","no show writes"]};
  await fs.writeFile(path.join(output,"report.json"),JSON.stringify(report,null,2));
  assert(maxGap<.08,`No audible dropout during load, chapter changes or blocked UI; longest silence ${maxGap}s`);
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  console.log(JSON.stringify({output,...report},null,2));
}finally{await browser.close();}
