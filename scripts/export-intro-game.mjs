// Capture the actual local page and its Web Audio / HTML audio mix together.
// An 8px synchronization strip is measured, then cropped out of the final MP4.
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { INTRO_BEATS as ORIGINAL_BEATS, INTRO_CHAPTERS as ORIGINAL_CHAPTERS } from "../lib/intro-game/script.js";
import { INTRO3_BEATS } from "../lib/intro-game/script-3.js";
import { INTRO4_STORY } from "../lib/intro-game/script-4.js";
import { INTRO5_ROUTES } from "../lib/intro-game/script-5.js";

const run = promisify(execFile);
const probe = process.argv.includes("--probe");
const base = process.env.INTRO_GAME_BASE_URL || "http://127.0.0.1:3000";
const route = process.env.INTRO_GAME_PATH || "/intro-game";
if(!["/intro-game","/intro-game-2","/intro-game-3","/intro-game-4",...Object.keys(INTRO5_ROUTES)].includes(route))throw new Error("Unsupported intro route.");
const dos=route!=="/intro-game",revised=route==="/intro-game-3",fourth=route==="/intro-game-4";
const fifth=INTRO5_ROUTES[route],automaticStart=fourth||Boolean(fifth);
const hasLevelStart=fourth||Boolean(fifth?.beats.at(-1).levelStart);
const hasOutro=Boolean(fifth?.beats.at(-1).outro);
const INTRO_BEATS=fifth?.beats??(fourth?INTRO4_STORY.beats:revised?INTRO3_BEATS:ORIGINAL_BEATS);
const INTRO_CHAPTERS=fifth?.chapters??(fourth?INTRO4_STORY.chapters:ORIGINAL_CHAPTERS);
const lead=automaticStart?0:4;
const title=fifth?`A Ilha - Intro 05 - ${INTRO_CHAPTERS[0]}`:fourth?"A Ilha - Intro 04":revised?"A Ilha - Intro 03":"A Caixa Preta - Cinemática de abertura";
const exportStyles=`
  main { height:1080px!important;bottom:auto!important; }
  main > div:first-child { width:1920px!important;height:1080px!important;max-height:none!important; }
  main > footer { display:none!important; }
  main button { visibility:hidden!important; }
  ${automaticStart?'main [class*="levelStart"] { bottom:0!important; } main [class*="levelStart"] button,main [class*="splash"] button { visibility:visible!important; }':""}
  main [class*="outroTerminal"] { bottom:0!important; }
  main [class*="startHint"], main [class*="pauseBadge"] { visibility:hidden!important; }
  main section[aria-label="Texto da cinemática"] > div:last-child { visibility:hidden!important; }
  #export-sync { position:fixed;left:0;right:0;bottom:0;height:8px;z-index:2147483647;background:#ff0000; }
`;
const slug=dos?`${route.slice(1).replaceAll("/","-")}-dos`:"intro-game";
const stamp = new Date().toISOString().replace(/[:.]/g,"-");
const output = path.resolve(process.env.INTRO_GAME_EXPORT_DIR || `artifacts/${slug}-${probe ? "probe-" : ""}${stamp}`);
await fs.mkdir(path.join(output,"capture"),{recursive:true});
const final = path.join(output, `a-caixa-preta-${slug}-1080p.mp4`);
try { await fs.access(final); throw new Error("Output exists; choose a new INTRO_GAME_EXPORT_DIR."); } catch(error) { if(error.code !== "ENOENT") throw error; }
const errors = [], writes = [];
const gpuArgs=process.platform==="darwin"?["--use-angle=metal","--use-gl=angle","--ignore-gpu-blocklist"]:[];
const browser = await chromium.launch({headless:true,args:[...gpuArgs,"--autoplay-policy=no-user-gesture-required","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
let context, result, rawVideo;
try {
  context = await browser.newContext({viewport:{width:1920,height:1088},deviceScaleFactor:1,reducedMotion:"no-preference",recordVideo:{dir:path.join(output,"capture"),size:{width:1920,height:1088}}});
  await context.addInitScript(({styles,trackLevelStart,trackOutro}) => {
    const capture = window.__introExport = {chunks:[],transitions:[],endPhases:[],outroPhases:[],terminalPhases:[],started:0,ended:0,context:null,destination:null,recorder:null,mediaSources:new WeakMap()};
    const prepare=()=>{
      if(!document.getElementById("export-styles")){
        const style=document.createElement("style");style.id="export-styles";style.textContent=styles;
        (document.head||document.documentElement).appendChild(style);
      }
      if(document.body&&!document.getElementById("export-sync")){
        const marker=document.createElement("div");marker.id="export-sync";document.body.appendChild(marker);
      }
      const main=document.querySelector("main");
      if(main&&!capture.observing){
        capture.observing=true;
        new MutationObserver(()=>{
          if(!capture.started)return;
          const index=Number(main.dataset.beat),seconds=(performance.now()-capture.started)/1000;
          if(capture.transitions.at(-1)?.index!==index)capture.transitions.push({index,seconds});
          const phase=main.dataset.levelStart;
          if(trackLevelStart&&phase&&capture.endPhases.at(-1)?.phase!==phase)capture.endPhases.push({phase,seconds});
          const outro=main.dataset.outroPhase;
          if(trackOutro&&outro&&capture.outroPhases.at(-1)?.phase!==outro)capture.outroPhases.push({phase:outro,seconds});
          const terminal=main.dataset.terminalBoot;
          if(terminal&&capture.terminalPhases.at(-1)?.phase!==terminal)capture.terminalPhases.push({phase:terminal,seconds});
        }).observe(main,{attributes:true,attributeFilter:["data-beat","data-level-start","data-outro-phase","data-terminal-boot"]});
      }
    };
    document.addEventListener("DOMContentLoaded",prepare,{once:true});
    const NativeContext = window.AudioContext;
    const originalConnect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(...args) {
      if(capture.context === this.context && args[0] === this.context.destination && capture.destination) originalConnect.call(this,capture.destination);
      return originalConnect.apply(this,args);
    };
    window.AudioContext = class extends NativeContext {
      constructor(...args) {
        super(...args);capture.context=this;capture.destination=this.createMediaStreamDestination();
      }
      async resume() {
        const returned = await super.resume();
        if(!capture.recorder) {
          prepare();
          capture.recorder = new MediaRecorder(capture.destination.stream,{mimeType:"audio/webm;codecs=opus",audioBitsPerSecond:192000});
          capture.recorder.ondataavailable = event => {if(event.data.size)capture.chunks.push(event.data);};
          capture.started=performance.now();capture.transitions.push({index:0,seconds:0});
          capture.recorder.start(1000);
          const phase=document.querySelector("main")?.dataset.levelStart;
          if(trackLevelStart&&phase)capture.endPhases.push({phase,seconds:0});
          document.getElementById("export-sync").style.background="#00ff00";
        }
        return returned;
      }
      createMediaElementSource(media) {
        if(capture.mediaSources.has(media))return capture.mediaSources.get(media);
        const source=super.createMediaElementSource(media);
        capture.mediaSources.set(media,source);
        return source;
      }
    };
    const NativeAudio=window.Audio;
    window.Audio=class extends NativeAudio {
      play() {
        // Leave app-owned analysis graphs intact; bridge plain HTML audio only.
        if(capture.context && !capture.mediaSources.has(this)) {
          const source=capture.context.createMediaElementSource(this);
          source.connect(capture.context.destination);
          (capture.sources ||= []).push(source);
        }
        return super.play();
      }
    };
    window.__stopIntroExport=async () => {
      capture.ended=performance.now();
      await new Promise((resolve,reject)=>{capture.recorder.onstop=resolve;capture.recorder.onerror=reject;capture.recorder.stop();});
      const blob=new Blob(capture.chunks,{type:"audio/webm"});
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.onerror=reject;reader.readAsDataURL(blob);});
      return {audioBase64:data,seconds:(capture.ended-capture.started)/1000,transitions:capture.transitions,endPhases:capture.endPhases,outroPhases:capture.outroPhases,terminalPhases:capture.terminalPhases};
    };
  },{styles:exportStyles,trackLevelStart:hasLevelStart,trackOutro:hasOutro});
  const page=await context.newPage();
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(message.type()==="error"&&/THREE.WebGLProgram|Intro visual:/.test(message.text()))errors.push(message.text());});
  page.on("request",request=>{if(request.method()!=="GET" && !request.url().includes("__nextjs"))writes.push(request.url());});
  await page.goto(base+route);
  if(!automaticStart)await page.getByRole("button",{name:"INICIAR CINEMÁTICA",includeHidden:true}).waitFor({state:"attached"});
  else await page.locator("main").waitFor();
  if(dos&&!automaticStart)await page.locator('[data-scene-type="island"][data-model-state="ready"]').waitFor({timeout:20000});
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:path.join(output,"title.png"),clip:{x:0,y:0,width:1920,height:1080}});
  if(!automaticStart){
    await page.waitForTimeout(4500);
    await page.getByRole("button",{name:"INICIAR CINEMÁTICA",includeHidden:true}).evaluate(button=>button.click());
  }
  await page.waitForFunction(()=>window.__introExport.recorder?.state==="recording");
  const jumpChapter=async title=>{
    await page.getByRole("button",{name:"Escolher capítulo",exact:true,includeHidden:true}).evaluate(button=>button.click());
    await page.getByRole("navigation",{name:"Escolher capítulo"}).getByRole("button",{name:title,includeHidden:true}).evaluate(button=>button.click());
  };
  if(probe&&fifth) {
    await page.waitForFunction(()=>document.querySelector("main")?.dataset.introStarted==="true");
    await page.getByRole("button",{name:"AUTO",exact:true,includeHidden:true}).evaluate(button=>button.click());
    for(let index=0;index<INTRO_BEATS.length;index++){
      if(index)await page.getByRole("button",{name:"Próxima cena",includeHidden:true}).evaluate(button=>button.click());
      await page.waitForTimeout(2000);
    }
    if(hasLevelStart){
      await page.waitForFunction(()=>document.querySelector("main")?.dataset.levelStart==="blackout");
      await page.waitForTimeout(2000);
    }else if(hasOutro)await page.waitForFunction(()=>document.querySelector("main")?.dataset.outroPhase==="done",null,{timeout:60000});
    else await page.waitForTimeout(3000);
  } else if(probe) {
    await page.getByRole("button",{name:"AUTO",exact:true,includeHidden:true}).evaluate(button=>button.click());
    await page.waitForTimeout(2500);
    if(dos){
      await jumpChapter("04 O PILOTO");
      await page.locator('[data-pilot-state="ready"]').waitFor({timeout:20000});
      await page.waitForTimeout(2500);
      await page.screenshot({path:path.join(output,"pilot-3d.png"),clip:{x:0,y:0,width:1920,height:1080}});
    }
    await jumpChapter(fourth?"02 ARCHIVES":"02 ARQUIVO SONORO");
    await page.waitForTimeout(3000);
    if(fourth){
      await jumpChapter("05 SELEÇÃO DE NÍVEL");
      await page.waitForTimeout(2500);
      await jumpChapter("07 LEVEL 01 — START");
      await page.waitForFunction(()=>document.querySelector("main")?.dataset.levelStart==="fading");
      await page.screenshot({path:path.join(output,"start-glitch.png"),clip:{x:0,y:0,width:1920,height:1080}});
      await page.waitForFunction(()=>document.querySelector("main")?.dataset.levelStart==="blackout");
      await page.waitForTimeout(2000);
    }else{
      await jumpChapter("08 ETERNIDADE");
      for(let i=0;i<2;i++)await page.getByRole("button",{name:"Próxima cena",includeHidden:true}).evaluate(button=>button.click());
      await page.waitForTimeout(3000);
    }
  } else {
    let lastChapter=-1;
    for(let index=0;index<INTRO_BEATS.length;index++) {
      await page.waitForFunction(index=>Number(document.querySelector("main")?.dataset.beat)>=index,index,{timeout:35000});
      const beat=INTRO_BEATS[index];
      if(beat.terminal){
        await page.waitForFunction(()=>document.querySelector("main")?.dataset.terminalBoot==="loading");
        await page.screenshot({path:path.join(output,"territory-loading.png"),clip:{x:0,y:0,width:1920,height:1080}});
      }
      if(dos && beat.panel==="pilot")await page.locator('[data-pilot-state="ready"]').waitFor({timeout:20000});
      if(dos && ["ballroom","inhabitants"].includes(beat.art))for(const type of ["pilot","geographer","elisa-white","elisa-red"])await page.locator(`[data-scene-type="${type}"][data-model-state="ready"]`).waitFor({timeout:20000});
      if(dos && beat.panel==="geographer")await page.locator('[data-scene-type="geographer"][data-model-state="ready"]').waitFor({timeout:20000});
      if(beat.chapter!==lastChapter) {console.log(JSON.stringify({chapter:INTRO_CHAPTERS[beat.chapter],scene:index+1,total:INTRO_BEATS.length}));lastChapter=beat.chapter;}
      if(fifth||[0,1,3,4,10,12,16,19,20,28].includes(beat.sourceIndex??index)) {
        await page.waitForTimeout(900);
        await page.screenshot({path:path.join(output,`scene-${String(index).padStart(2,"0")}.png`),clip:{x:0,y:0,width:1920,height:1080}});
      }
    }
    if(hasLevelStart){
      await page.waitForFunction(()=>document.querySelector("main")?.dataset.levelStart==="fading");
      await page.screenshot({path:path.join(output,"start-glitch.png"),clip:{x:0,y:0,width:1920,height:1080}});
      await page.waitForFunction(()=>document.querySelector("main")?.dataset.levelStart==="blackout");
      await page.waitForTimeout(2000);
    }else if(hasOutro)await page.waitForFunction(()=>document.querySelector("main")?.dataset.outroPhase==="done",null,{timeout:60000});
    else await page.waitForTimeout(fifth?INTRO_BEATS.at(-1).durationMs:15000);
  }
  const audioFailure=await page.locator('[class*="audioError"]').count();
  if(audioFailure)throw new Error("Audio playback failed during export.");
  await page.screenshot({path:path.join(output,"ending.png"),clip:{x:0,y:0,width:1920,height:1080}});
  result=await page.evaluate(()=>window.__stopIntroExport());
  await fs.writeFile(path.join(output,"capture","audio.webm"),Buffer.from(result.audioBase64,"base64"));
  delete result.audioBase64;
  const video=page.video();
  await page.waitForTimeout(250);
  await context.close();context=null;
  rawVideo=await video.path();
} finally {if(context)await context.close().catch(()=>{});await browser.close().catch(()=>{});}
await fs.writeFile(path.join(output,"capture","capture-report.json"),JSON.stringify({route,probe,...result,rawVideo,errors,writes},null,2));
if(errors.length||writes.length)throw new Error(JSON.stringify({errors,writes}));
if(!probe && (result.transitions.length!==INTRO_BEATS.length || result.transitions.some((item,index)=>item.index!==index))) throw new Error("Incomplete or restarted timeline; raw capture preserved.");
if(hasLevelStart&&result.endPhases.map(item=>item.phase).join(",")!=="ready,pressed,fading,blackout")throw new Error("Incomplete START/glitch ending; raw capture preserved.");
if(hasOutro){
  const expected=fifth.beats.at(-1).outro.text?"text,waiting,fading,cursor,typing,holding,done":"text,waiting,fading,done";
  if(result.outroPhases.map(item=>item.phase).join(",")!==expected)throw new Error("Incomplete ending; raw capture preserved.");
}

const {stdout:marker}=await run("ffmpeg",["-hide_banner","-loglevel","error","-i",rawVideo,"-t","25","-an","-vf","crop=32:8:0:1080,signalstats,metadata=print:key=lavfi.signalstats.VAVG:file=-","-f","null","-"],{maxBuffer:5*1024*1024});
let syncSeconds=null;
for(const block of marker.split(/(?=frame:)/)) {
  const time=block.match(/pts_time:([\d.]+)/),color=block.match(/VAVG=([\d.]+)/);
  if(time&&color&&Number(color[1])<80){syncSeconds=Number(time[1]);break;}
}
if(syncSeconds===null || syncSeconds<lead)throw new Error("Video/audio synchronization strip not found.");
const duration=lead+result.seconds;
const starts=[{name:fifth?INTRO_CHAPTERS[0]:fourth||revised?"A ILHA":"A CAIXA PRETA",seconds:0}];
let chapter=-1;
for(const transition of result.transitions) {
  const beat=INTRO_BEATS[transition.index];
  if(beat.chapter!==chapter){
    const entry={name:INTRO_CHAPTERS[beat.chapter],seconds:lead+transition.seconds};
    if(starts.at(-1).seconds===entry.seconds)starts[starts.length-1]=entry;
    else starts.push(entry);
    chapter=beat.chapter;
  }
}
const metadata=`;FFMETADATA1\ntitle=${title}\n`+starts.map((entry,i)=>`[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(entry.seconds*1000)}\nEND=${Math.round((starts[i+1]?.seconds||duration)*1000)}\ntitle=${entry.name}\n`).join("");
await fs.writeFile(path.join(output,"chapters.ffmetadata"),metadata);
console.log(JSON.stringify({encoding:true,durationSeconds:duration,syncSeconds}));
const endFade=hasOutro?"":`,fade=t=out:st=${duration-1.5}:d=1.5`;
const args=["-hide_banner","-loglevel","warning","-n","-ss",String(syncSeconds-lead),"-i",rawVideo,"-i",path.join(output,"capture","audio.webm"),"-i",path.join(output,"chapters.ffmetadata"),"-filter_complex",`[0:v]crop=1920:1080:0:0,fps=25,fade=t=in:st=0:d=0.5${endFade},format=yuv420p[v];[1:a]adelay=${lead*1000}|${lead*1000},apad,afade=t=out:st=${duration-1.5}:d=1.5[a]`,"-map","[v]","-map","[a]","-map_metadata","2","-map_chapters","2","-t",String(duration),"-c:v","libx264","-preset","medium","-crf","18","-c:a","aac","-b:a","192k","-ar","48000","-movflags","+faststart",final];
await new Promise((resolve,reject)=>{const encoder=spawn("ffmpeg",args,{stdio:["ignore","ignore","inherit"]});encoder.on("error",reject);encoder.on("close",code=>code===0?resolve():reject(new Error(`ffmpeg exit ${code}`)));});
const {stdout:info}=await run("ffprobe",["-v","error","-show_chapters","-show_entries","format=duration,size:stream=codec_name,codec_type,width,height,pix_fmt,r_frame_rate,sample_rate,channels","-of","json",final]);
const media=JSON.parse(info);
if(media.chapters?.some(item=>Number(item.end_time)<=Number(item.start_time)) || (automaticStart&&media.chapters?.length!==INTRO_CHAPTERS.length))throw new Error("Invalid chapter boundaries; encoded file preserved.");
const report={file:final,route,probe,durationSeconds:duration,syncSeconds,leadSeconds:lead,transitions:result.transitions,endPhases:result.endPhases,outroPhases:result.outroPhases,terminalPhases:result.terminalPhases,sha256:createHash("sha256").update(await fs.readFile(final)).digest("hex"),media};
await fs.writeFile(path.join(output,"export-report.json"),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
