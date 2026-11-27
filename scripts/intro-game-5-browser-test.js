import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { INTRO5_ROUTES, INTRO5_STORY, INTRO5_PILOT_STATS } from "../lib/intro-game/script-5.js";

const base = process.env.INTRO_GAME_BASE_URL || "http://127.0.0.1:3338";
const output = path.resolve(`artifacts/intro-game-5-review-${new Date().toISOString().replace(/[:.]/g,"-")}`);
await fs.mkdir(output,{recursive:true});
const gpu = process.platform === "darwin" ? ["--use-angle=metal","--use-gl=angle","--ignore-gpu-blocklist"] : [];
const browser = await chromium.launch({headless:true,args:[...gpu,"--autoplay-policy=no-user-gesture-required"]});
const errors=[],writes=[],failures=[],checks=[];
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:"no-preference"});
  page.setDefaultTimeout(20000);
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(message.type()==="error"&&/THREE.WebGLProgram|Intro visual:/.test(message.text()))errors.push(message.text());});
  page.on("request",request=>{if(request.method()!=="GET"&&!request.url().includes("__nextjs"))writes.push(request.url());});
  page.on("response",response=>{if(!response.ok()&&/game-assets|\.glb|\.splat/.test(response.url()))failures.push(response.url());});
  await page.addInitScript(()=>{
    window.__playedMedia=[];window.__splashSeen=false;window.__outroPhases=[];
    window.__introSources=[];window.__introTones=[];
    const NativeContext=window.AudioContext;
    window.AudioContext=class extends NativeContext {
      createBufferSource(){
        const source=super.createBufferSource(),connect=source.connect;
        source.connect=function(gain,...args){window.__introSources.push({source:this,gain});return connect.call(this,gain,...args);};
        return source;
      }
      createOscillator(){
        const oscillator=super.createOscillator(),setFrequency=oscillator.frequency.setValueAtTime,start=oscillator.start;
        let firstFrequency;
        oscillator.frequency.setValueAtTime=function(value,...args){firstFrequency??=value;return setFrequency.call(this,value,...args);};
        oscillator.start=function(...args){window.__introTones.push({hz:firstFrequency,ms:performance.now()});return start.apply(this,args);};
        return oscillator;
      }
    };
    const NativeAudio=window.Audio;
    window.Audio=class extends NativeAudio {
      play(){window.__playedMedia.push(this.src);return super.play();}
    };
    new MutationObserver(()=>{
      if(document.querySelector('section[aria-label="A Caixa Preta — Cinemática de abertura"]'))window.__splashSeen=true;
      const phase=document.querySelector("main")?.dataset.outroPhase;
      if(phase&&window.__outroPhases.at(-1)?.phase!==phase)window.__outroPhases.push({phase,ms:performance.now()});
    }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:["data-outro-phase"]});
  });
  const shot=name=>page.screenshot({path:path.join(output,`${name}.png`)});
  const chapter=number=>page.getByRole("button",{name:`Capítulo ${number}:`,exact:false}).click();
  await page.goto(base+"/intro-game-5");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.introStarted==="true");
  assert.equal(await page.getByRole("heading",{level:1}).innerText(),"A VOZ PERMANECE");
  assert.equal(await page.locator('[aria-label="Inicialização do sistema"]').count(),0);
  await page.getByRole("button",{name:"AUTO",exact:true}).click();
  assert.equal(await page.evaluate(()=>window.__splashSeen),false);
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator('section[aria-label="Texto da cinemática"] p[aria-hidden="true"]').innerText(),INTRO5_STORY.beats[0].text);
  assert.equal(await page.locator('svg[aria-label="Espectro e onda do áudio em reprodução"]').count(),1);
  assert.equal(await page.locator('[data-scene-type="phonograph"]').count(),0);
  await shot("02-voz");
  await page.waitForFunction(()=>window.__introSources.some(item=>item.source.loop));
  const scoreGain=()=>page.evaluate(()=>window.__introSources.find(item=>item.source.loop).gain.gain.value);
  assert.equal(await scoreGain(),0,"No background score on A VOZ PERMANECE");
  await chapter(2);
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.terminalBoot==="attention");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.terminalBoot==="cursor");
  const tones=await page.evaluate(()=>window.__introTones.filter(tone=>Math.abs(tone.hz-880)<.01||Math.abs(tone.hz-1174.66)<.01));
  assert.deepEqual(tones.map(tone=>tone.hz),[880,1174.66,880,1174.66,880,1174.66,880,1174.66],"Two actual canonical attention phrases");
  assert(Math.abs(tones[4].ms-tones[0].ms-1000)<100,"Attention phrases stay one second apart");
  assert.equal(await scoreGain(),0,"Attention has no background score");
  await shot("02-territorio-cursor");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.terminalBoot==="typing");
  await page.waitForTimeout(500);
  const territory=page.getByLabel("Carregamento do território").locator("p");
  const partialTerritory=await territory.innerText();
  assert(partialTerritory.length>1&&!partialTerritory.includes("carregando território: ilha"),"Territory types progressively");
  await page.keyboard.press("p");
  const pausedText=await territory.innerText();
  await page.waitForTimeout(250);
  assert.equal(await territory.innerText(),pausedText,"Pause freezes the territory typing");
  await page.keyboard.press("p");
  const loading=page.getByRole("progressbar",{name:"carregando território: ilha"});
  await loading.waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow"))>10);
  assert.equal(await territory.innerText(),"carregando território: ilha▌");
  await page.keyboard.press("p");
  const progress=await loading.getAttribute("aria-valuenow");
  await page.waitForTimeout(250);
  assert.equal(await loading.getAttribute("aria-valuenow"),progress,"Pause freezes the loading bar");
  assert.equal(await scoreGain(),0,"Background score stays silent throughout territory loading");
  await shot("02-territorio-loading");
  await page.keyboard.press("p");
  await page.waitForFunction(()=>document.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")==="100");
  await shot("02-territorio-loaded");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.beat==="2");
  await page.waitForFunction(()=>window.__introSources.find(item=>item.source.loop)?.gain.gain.value>.9);
  for(const type of ["pilot","geographer","elisa-white","elisa-red"])await page.locator(`[data-scene-type="${type}"][data-model-state="ready"]`).waitFor();
  await page.keyboard.press("ArrowRight");
  assert((await page.locator('section[aria-label="Texto da cinemática"]').innerText()).includes("Eles repetem seus gestos sem saber a que mundo pertencem."));
  await shot("03-personagens");
  for(const [number,panel,stats] of [[4,"pilot",INTRO5_PILOT_STATS],[5,"geographer",INTRO5_STORY.geographerStats]]){
    await chapter(number);
    await page.waitForTimeout(800);
    const table=page.locator('dl[data-typed-stats="true"]');
    const visible=()=>table.innerText();
    const partial=await visible();
    assert(partial.length>0&&partial.replaceAll("▌","").length<stats.flat().join("").length,"Table types progressively");
    await page.keyboard.press("p");
    const held=await visible();
    await page.waitForTimeout(250);
    assert.equal(await visible(),held,"Pause freezes table typing");
    await page.keyboard.press("p");
    await page.keyboard.press("ArrowRight");
    for(const [label,value] of stats){
      assert.equal(await table.locator(`dt[aria-label="${label}"]`).innerText(),label);
      assert.equal(await table.locator(`dd[aria-label="${value}"]`).innerText(),value);
    }
    assert.equal(await page.locator('section[aria-label="Texto da cinemática"] p[aria-hidden="true"]').innerText(),"");
    await page.locator(`[data-scene-type="${panel}"][data-model-state="ready"]`).waitFor();
    for(const viewport of [{width:1920,height:1080},{width:1440,height:900},{width:1280,height:540}]){
      await page.setViewportSize(viewport);
      const layout=await table.evaluate(element=>{
        const cells=[...element.children].map(cell=>cell.getBoundingClientRect());
        const value=element.querySelector("dd");
        return {cells:cells.map(({x,y,width,height})=>({x,y,width,height})),fontSize:parseFloat(getComputedStyle(value).fontSize),bottom:element.getBoundingClientRect().bottom,screenBottom:document.querySelector('main > div').getBoundingClientRect().bottom};
      });
      assert(Math.abs(layout.cells[0].y-layout.cells[1].y)<2&&layout.cells[2].y>layout.cells[0].y+30,"Cards stay in a large 2 x 2 grid");
      assert(layout.fontSize>=30,"Desktop table values retain the enlarged block font");
      assert(layout.bottom<layout.screenBottom-20,"Cards fit inside the scene");
      if(viewport.height===540)await shot(`04-ficha-${panel}-short-window`);
    }
    await page.setViewportSize({width:1920,height:1080});
    await shot(`04-ficha-${panel}`);
  }
  assert.equal(await page.getByText("Consciência da condição",{exact:true}).count(),0);
  await chapter(6);
  await page.keyboard.press("p");
  await page.locator('[data-scene-type="level-1"][data-model-state="ready"]').waitFor();
  assert.equal(await page.getByRole("heading",{name:"ALIEN HAND",exact:true}).count(),1);
  assert.equal(await page.getByText("LEVEL 01 / 04",{exact:true}).count(),1);
  const alignment=await page.evaluate(()=>{
    const center=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};};
    return {screen:center('main > div'),start:center('button[aria-label="START"]'),pilot:center('aside[data-art="pilot"]'),levelSize:parseFloat(getComputedStyle(document.querySelector('[class*="levelIdentity"] p')).fontSize)};
  });
  assert(Math.abs(alignment.start.y-alignment.screen.y)<2&&Math.abs(alignment.start.x-alignment.screen.x)<2,"START is centered on the scene");
  assert(Math.abs(alignment.pilot.y-alignment.screen.y)<2,"Pilot bracket shares the vertical center");
  assert(alignment.levelSize>=40,"Level number is enlarged");
  await shot("05-alien-hand");
  await page.keyboard.press("p");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.levelStart==="blackout");
  assert.equal(await page.evaluate(()=>window.__playedMedia.some(src=>src.includes("thomas-edson"))),false);
  checks.push("A VOZ PERMANECE first; two canonical attention phrases and typed territory/bar afterward; typing/loading pause; score gain zero until CARREGANDO PERSONAGENS; enlarged cards and centered START/pilot bracket; no Edison playback");

  await page.goto(base+"/intro-game-5/acromatopsia");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.introStarted==="true");
  await page.keyboard.press("p");
  await page.locator('[data-scene-type="level-2"][data-model-state="ready"]').waitFor();
  assert.equal(await page.getByRole("heading",{name:"ACROMATOPSIA",exact:true}).count(),1);
  assert.equal(await page.getByText("LEVEL 02 / 04",{exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>window.__splashSeen),false);
  await shot("06-acromatopsia");
  await page.keyboard.press("p");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.levelStart==="blackout");
  checks.push("independent level 02, original 3D eye icon, no prelude or splash, START to black");

  await page.goto(base+"/intro-game-5/demo");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.introStarted==="true");
  await page.getByRole("button",{name:"AUTO",exact:true}).click();
  assert.equal(await page.locator('[class*="levels"] > [class*="locked"]').count(),2);
  for(let i=1;i<=4;i++)await page.locator(`[data-scene-type="level-${i}"][data-model-state="ready"]`).waitFor();
  await page.waitForFunction(()=>window.__introSources.some(item=>item.source.loop));
  assert.equal(await scoreGain(),0,"DEMO VERSION has no background score");
  await page.keyboard.press("ArrowRight");
  await shot("07-demo");
  await chapter(2);
  await page.waitForFunction(()=>Number(document.querySelector('[data-rms]')?.dataset.rms)>.001);
  assert.equal(await page.getByRole("heading",{name:"Tea for Two",exact:true}).count(),1);
  assert.equal(await page.locator('[data-scene-type="phonograph"]').count(),0);
  assert.equal(await page.locator('svg[aria-label="Espectro e onda do áudio em reprodução"]').count(),1);
  assert((await page.locator('[class*="loopLabel"]').innerText()).includes("AUDIO LOOP — ∞"));
  assert.equal(await page.evaluate(()=>window.__playedMedia.some(src=>src.includes("Doris"))),false);
  assert.equal(await page.evaluate(()=>window.__playedMedia.some(src=>src.includes("thomas-edson"))),false);
  assert.equal(await scoreGain(),0,"Tea for Two screen has no background score");
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.outroPhase==="waiting");
  await shot("08-tea-for-two");
  await page.waitForFunction(()=>document.querySelector("main")?.dataset.outroPhase==="done");
  assert.equal(await page.locator('[aria-label="Continua"]').count(),0,"No continua or terminal cursor is mounted");
  assert.equal(await page.locator('main > div').first().evaluate(element=>getComputedStyle(element).opacity),"0","The final scene ends in black");
  assert.equal(await scoreGain(),0,"The entire final video keeps background score at zero");
  await shot("09-blackout");
  const phases=await page.evaluate(()=>window.__outroPhases);
  const phaseTime=name=>phases.find(item=>item.phase===name).ms;
  assert(phaseTime("fading")-phaseTime("waiting")>=4950,"Full text holds for five seconds");
  assert(phaseTime("done")-phaseTime("fading")>=1150,"Scene fades to black");
  assert.deepEqual(phases.map(item=>item.phase),["text","waiting","fading","done"],"No cursor, continua typing or terminal hold follows the fade");
  assert.equal(await page.evaluate(()=>window.__playedMedia.some(src=>src.includes("Doris"))),false);
  checks.push("demo and Tea for Two screens with score gain zero and no music playback; five-second text hold and fade to black; no continua or terminal cursor");
  // The editorial removals must not leak back through chapter navigation.
  const forbidden=/A INVENÇÃO DE MOREL|UM DIA, PARA SEMPRE|O FUTURO DO FONÓGRAFO|CORPOS MATERIAIS \/ IMATERIAIS|RECONFIGURAR O CORPO|MISSÃO PRINCIPAL|TRÊS FORMAS DE HABITAR/;
  for(const story of Object.values(INTRO5_ROUTES))for(const beat of story.beats)assert(!forbidden.test(beat.title));
  assert.equal(errors.length,0,JSON.stringify(errors));
  assert.equal(failures.length,0,JSON.stringify(failures));
  assert.equal(writes.length,0,JSON.stringify(writes));
  await fs.writeFile(path.join(output,"report.json"),JSON.stringify({ok:true,routes:Object.keys(INTRO5_ROUTES),checks,errors,writes,failures},null,2));
  console.log(JSON.stringify({ok:true,output,checks},null,2));
} finally { await browser.close(); }
