import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { prepareOperatorAudit } from "./operator-public-audit-utils.js";
import { INTRO4_STORY as story } from "../lib/intro-game/script-4.js";

const base = process.env.INTRO_GAME_BASE_URL || "http://127.0.0.1:3338";
let server,serverLog="";
if(!process.env.INTRO_GAME_BASE_URL){
  const auditRoot=await prepareOperatorAudit();
  try{await fetch(base,{signal:AbortSignal.timeout(400)});throw new Error("Audit port occupied");}catch(error){if(error.message==="Audit port occupied")throw error;}
  const runtime=await fs.mkdtemp("/private/tmp/intro4-boot-runtime-");
  server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--port","3338","--hostname","127.0.0.1"],{cwd:auditRoot,env:{...process.env,OPENAI_API_KEY:"",CAIXA_PRETA_SHOW_RUNTIME_DIR:runtime},stdio:["ignore","pipe","pipe"]});
  server.stdout.on("data",chunk=>{serverLog+=chunk;});server.stderr.on("data",chunk=>{serverLog+=chunk;});
  const deadline=Date.now()+30000;let ready=false;
  while(Date.now()<deadline){try{if((await fetch(base+"/api/health?skipOptional=1")).ok){ready=true;break;}}catch{}await new Promise(resolve=>setTimeout(resolve,100));}
  if(!ready){server.kill("SIGTERM");throw new Error(serverLog);}
}
const output = path.resolve(`artifacts/intro-game-4-review-${new Date().toISOString().replace(/[:.]/g,"-")}`);
await fs.mkdir(output, { recursive: true });
const gpuArgs = process.platform === "darwin" ? ["--use-angle=metal", "--use-gl=angle", "--ignore-gpu-blocklist"] : [];
const browser = await chromium.launch({ headless: true, args: [...gpuArgs, "--autoplay-policy=no-user-gesture-required"] });
const errors = [], writes = [], failures = [], layout = [];
let page;
try {
  page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(20000);
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error" && /THREE.WebGLProgram|Intro visual:/.test(message.text())) errors.push(message.text()); });
  page.on("request", request => { if (request.method() !== "GET" && !request.url().includes("__nextjs")) writes.push(request.url()); });
  page.on("response", response => { if (!response.ok() && /game-assets|\.glb|\.splat/.test(response.url())) failures.push(response.url()); });
  await page.addInitScript(() => {
    window.__introMedia = []; window.__introSources = []; window.__introContexts = []; window.__introTones = [];
    window.__blockIntroAudio = new URLSearchParams(location.search).has("blocked-audio");
    const NativeAudio = window.Audio, NativeContext = window.AudioContext;
    window.Audio = class extends NativeAudio { constructor(...args) { super(...args); window.__introMedia.push(this); } };
    window.AudioContext = class extends NativeContext {
      constructor(...args) { super(...args); window.__introContexts.push(this); if(window.__blockIntroAudio)this.suspend(); }
      resume() { return window.__blockIntroAudio ? new Promise(()=>{}) : super.resume(); }
      createOscillator() {
        const oscillator=super.createOscillator(),setFrequency=oscillator.frequency.setValueAtTime,start=oscillator.start,stop=oscillator.stop;
        let firstFrequency,playedTone;
        oscillator.frequency.setValueAtTime=function(value,...args){firstFrequency??=value;return setFrequency.call(this,value,...args);};
        oscillator.start=function(...args){playedTone={hz:firstFrequency,time:Date.now(),audioStart:args[0]};window.__introTones.push(playedTone);return start.apply(this,args);};
        oscillator.stop=function(time){if(playedTone)playedTone.durationMs=Math.round((time-playedTone.audioStart)*1000)-2;return stop.call(this,time);};
        return oscillator;
      }
      createBufferSource() {
        const source = super.createBufferSource(), connect = source.connect;
        source.connect = function(node, ...args) { window.__introSources.push({ source: this, gain: node }); return connect.call(this, node, ...args); };
        return source;
      }
    };
  });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto(`${base}/intro-game-4`);
  assert.equal(await page.locator("main").getAttribute("data-story-version"), "4");
  assert.equal(await page.locator("nav").count(), 0);
  assert.equal(await page.getByRole("button", { name: "START", exact: true }).count(), 0,"Scene is absent before attention");
  assert.equal(await page.locator("header,footer,canvas").count(),0,"No HUD, controls or art before boot");
  for(let retry=0;retry<150&&await page.locator("main").getAttribute("data-intro-boot")!=="attention";retry++)await new Promise(resolve=>setTimeout(resolve,20));
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"attention");
  assert.equal(await page.evaluate(()=>window.__introContexts[0].state),"running","Permitted audio starts with no click or key");
  assert.equal(await page.getByRole("button",{name:/ATIVAR ÁUDIO/}).count(),0);
  const attentionAt=await page.evaluate(()=>window.__introTones.find(tone=>Math.abs(tone.hz-880)<1).time);
  const runTo=async target=>{const elapsed=await page.evaluate(start=>Date.now()-start,attentionAt);if(target>elapsed)await page.clock.runFor(target-elapsed);};
  const boot=story.boot,typeMs=boot.typeMs;
  await page.keyboard.press("Enter"); // Repeated input cannot restart the double cue.
  await runTo(boot.attentionIntervalMs-100);
  assert.equal(await page.evaluate(()=>window.__introTones.length),4,"The second call waits for its full one-second interval");
  assert.equal((await page.locator("body").innerText()).trim(),"");
  await runTo(boot.attentionIntervalMs+500);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"attention");
  const attentionTones=await page.evaluate(()=>window.__introTones.map(tone=>Math.round(tone.hz*100)/100));
  assert.deepEqual(attentionTones,[880,1174.66,880,1174.66,880,1174.66,880,1174.66],"Exactly two canonical bot attention phrases");
  const cueTimes=await page.evaluate(()=>window.__introTones.map(tone=>tone.time));
  assert.equal(cueTimes[4]-cueTimes[0],1000,"Second canonical phrase starts one second later");
  assert(boot.attentionMs>cueTimes[7]-cueTimes[0]+120,"Cursor waits until the complete second phrase has ended");
  assert.equal((await page.locator("body").innerText()).trim(),"");
  await page.screenshot({path:path.join(output,"boot-attention-black.png")});
  await runTo(boot.attentionMs+100);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"cursor");
  assert.equal(await page.getByLabel("Inicialização do sistema").innerText(),"▌");
  assert.equal(await page.getByRole("progressbar").count(),0,"No loading bar before the text");
  await page.screenshot({path:path.join(output,"boot-cursor.png")});
  await runTo(boot.attentionMs+boot.cursorMs+typeMs*5+20);
  const partialBoot=await page.getByLabel("Inicialização do sistema").innerText();
  assert(partialBoot.startsWith("inici")&&!partialBoot.includes(boot.text),"Initialization types progressively");
  const typeEnd=boot.attentionMs+boot.cursorMs+boot.text.length*typeMs;
  await runTo(typeEnd+100);
  assert.equal(await page.getByLabel("Inicialização do sistema").innerText(),boot.text+"▌");
  assert.equal(await page.getByRole("button",{name:"START",exact:true}).count(),0);
  await page.screenshot({path:path.join(output,"boot-iniciando-sistema.png")});
  assert.equal(await page.getByRole("progressbar").count(),0,"Typing completes before loading begins");
  const loadingStart=typeEnd+boot.holdMs,loadingEnd=loadingStart+boot.loadingMs;
  const loading=page.getByRole("progressbar",{name:"Carregando sistema"});
  await runTo(loadingStart+20);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"loading");
  assert.equal(await loading.locator('[data-filled="true"]').count(),0);
  await runTo(loadingStart+boot.loadingMs/2);
  const progress=Number(await loading.getAttribute("aria-valuenow"));
  assert(progress>=49&&progress<=51,"Loading advances over time");
  const filled=await loading.locator('[data-filled="true"]').count();
  assert(filled>=9&&filled<=10,"About half the segments are filled at the midpoint");
  assert.equal(await page.getByRole("button",{name:"START",exact:true}).count(),0,"Scene stays absent while loading");
  for(const viewport of [{width:1920,height:1080},{width:390,height:844},{width:844,height:390}]){
    await page.setViewportSize(viewport);
    const bar=await loading.boundingBox(),terminal=await page.getByLabel("Inicialização do sistema").locator("p").boundingBox();
    assert(bar.x>=0&&bar.x+bar.width<=viewport.width&&bar.y>terminal.y+terminal.height&&bar.y+bar.height<=viewport.height,"Loading fits below the terminal on each viewport");
    await page.screenshot({path:path.join(output,`boot-loading-${viewport.width}.png`)});
  }
  await page.setViewportSize({width:1920,height:1080});
  await runTo(loadingEnd+100);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"loaded");
  assert.equal(await loading.getAttribute("aria-valuenow"),"100");
  assert.equal(await loading.locator('[data-filled="true"]').count(),20);
  assert.equal(await page.getByRole("button",{name:"START",exact:true}).count(),0,"The full bar holds before revealing START");
  await page.screenshot({path:path.join(output,"boot-loaded.png")});
  const fadeStart=loadingEnd+boot.loadedHoldMs+boot.clearMs,fadeEnd=fadeStart+boot.fadeMs;
  await runTo(fadeStart+boot.fadeMs/2);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"reveal");
  assert.equal(await page.getByRole("button",{name:"START",exact:true}).count(),1);
  assert.equal(await page.getByRole("button",{name:"START",exact:true}).isDisabled(),true);
  const opacity=await page.locator('[class*="screen"]').first().evaluate(element=>Number(getComputedStyle(element).opacity));
  assert(opacity>.35&&opacity<.65,"Existing START scene fades in");
  await page.screenshot({path:path.join(output,"boot-start-fade.png")});
  await runTo(fadeEnd+story.autoStartDelayMs-100);
  assert.equal(await page.locator("main").getAttribute("data-intro-started"),"false");
  await page.screenshot({path:path.join(output,"title.png")});
  await runTo(fadeEnd+story.autoStartDelayMs+200);
  assert.equal(await page.locator("main").getAttribute("data-intro-started"),"true","Automatic START waits for attention, cursor, text, full loading bar and fade");
  assert.equal(await page.locator("main").getAttribute("data-beat"),"0");
  await page.getByRole("button", { name: "AUTO", exact: true }).click();
  await page.clock.resume();
  const dialogue = page.getByRole("region", { name: "Texto da cinemática" });
  const narration = [];
  for (let index = 0; index < story.beats.length; index++) {
    if (index) await page.getByRole("button", { name: "Próxima cena" }).click();
    assert.equal(await page.locator("main").getAttribute("data-beat"), String(index));
    assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), story.beats[index].title);
    narration.push(await dialogue.locator('p[aria-live="polite"]').innerText());
    if(index===3){
      // Clicking a changing text node must not leave a native caret at its start.
      await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+100)));
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.getByRole("button",{name:"Cena anterior"}).click();
      await page.getByRole("button",{name:"Próxima cena"}).click();
      await page.clock.runFor(1200);
      const text=dialogue.locator('p[aria-hidden="true"]');
      assert((await text.innerText()).startsWith("Eles repetem"));
      await page.evaluate(()=>getSelection()?.removeAllRanges());
      await text.dblclick({position:{x:8,y:18}});
      assert.equal(await page.evaluate(()=>getSelection()?.toString()??""),"","Cinematic text cannot acquire a native text selection");
      const cursor=await text.evaluate(element=>{
        const tail=document.createRange(),node=element.firstChild;
        tail.setStart(node,node.length-1);tail.setEnd(node,node.length);
        const last=tail.getBoundingClientRect(),block=element.querySelector("span").getBoundingClientRect();
        return {gap:block.left-last.right,nativeColor:getComputedStyle(element).caretColor};
      });
      assert(Math.abs(cursor.gap)<2,"The animated block stays after the last typed character");
      assert.equal(cursor.nativeColor,"rgba(0, 0, 0, 0)","Native browser caret is hidden");
      await page.screenshot({path:path.join(output,"ballroom-cursor-after-click.png")});
      await page.getByRole("button",{name:"REVELAR TEXTO"}).click();
      assert.equal(await text.locator("span").count(),0,"The animated cursor leaves when the sentence completes");
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.clock.resume();
    }
    assert.equal(await page.locator('[data-scene-type="island"], [data-scene-type="phonograph"]').count(), 0, "Removed images are never mounted");
    assert.equal(await page.getByLabel("Matéria corporal por nível").count(), 0, "Final matter bars are absent");
    if (story.beats[index].art === "island") assert.equal(await page.locator("main").getAttribute("data-has-art"), "false");
    if (index === 5) {
      await page.waitForFunction(() => window.__introMedia.some(media => media.src.includes("thomas") && !media.paused && media.readyState >= 2));
      const scope=page.getByLabel("Visualização do áudio em reprodução");
      await page.waitForFunction(() => Number(document.querySelector('[data-rms]')?.dataset.rms) > .001);
      assert.equal(await scope.locator("pre").count(),0,"The signal uses vector graphics instead of ASCII");
      const signal=await scope.locator("svg").innerHTML();
      await page.waitForFunction(before => document.querySelector('[data-rms] svg').innerHTML !== before,signal);
      await page.getByRole("button", { name: "Pausar cinemática" }).click();
      const frozen=await scope.locator("svg").innerHTML();
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
      await page.clock.runFor(1000);
      assert.equal(await scope.locator("svg").innerHTML(),frozen,"Pause freezes the actual audio display");
      await page.getByRole("button", { name: "Retomar cinemática" }).click();
      await page.clock.resume();
      await page.getByRole("button", { name: "Silenciar som" }).click();
      await page.waitForFunction(() => Number(document.querySelector('[data-rms]')?.dataset.rms) < .0005);
      await page.getByRole("button", { name: "Ativar som" }).click();
      await page.waitForFunction(() => Number(document.querySelector('[data-rms]')?.dataset.rms) > .001);
    }
    if (index === 8) {
      for (const type of ["pilot", "geographer", "elisa-white", "elisa-red"]) await page.locator(`[data-scene-type="${type}"][data-model-state="ready"]`).waitFor({timeout:60000});
      assert.deepEqual(await page.locator("figure strong").allTextContents(), ["Piloto", "Geógrafa", "Elisa", "Elisa"]);
    }
    if (index === 13) {
      const panel = await page.getByLabel("Níveis da versão demo").innerText();
      assert(panel.includes("ALIEN HAND") && !panel.includes("GHOST HAND"));
      assert.equal((panel.match(/UNLOCKED/g) || []).length, 2);
      for (let level = 1; level <= 4; level++) await page.locator(`[data-scene-type="level-${level}"][data-model-state="ready"]`).waitFor();
    }
    if ([0, 5, 10, 13, 14, 16].includes(index)) await page.screenshot({ path: path.join(output, `scene-${index}.png`) });
  }
  const full = narration.join("\n");
  for (const phrase of ["registra em imagens", "bugs sinestésicos", "E se libertar do corpo material.", "pajelança marajoara", "Hoje, interage com corpos"]) assert(full.includes(phrase), `Retained text: ${phrase}`);
  for (const phrase of ["Obs:", "Bot, introduz a próxima fase", "dois sóis e duas luas", "Uma vez registrada, a voz", "Após sofrer um acidente", "Síndrome da mão", "Alteração da percepção cromática", "HABILIDADE PRINCIPAL", "Operar entre diferentes", "GAME START", "Tea for Two", "tarô", "MATTER BAR", "CONTINUA"]) assert(!full.includes(phrase), `Excluded text: ${phrase}`);
  assert.equal(await page.getByRole("button", { name: "Próxima cena" }).isDisabled(), true);
  await page.getByRole("button", { name: "Pausar cinemática" }).click();
  const chapter = async chapterIndex => {
    await page.getByRole("button", { name: "Escolher capítulo", exact: true }).click();
    await page.getByRole("navigation", { name: "Escolher capítulo" }).getByRole("button", { name: `${String(chapterIndex + 1).padStart(2, "0")} ${story.chapters[chapterIndex]}` }).click();
  };
  for (let i = 0; i < story.chapters.length; i++) {
    await chapter(i);
    assert.equal(await page.locator("main").getAttribute("data-beat"), String(story.beats.findIndex(beat => beat.chapter === i)));
  }
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    for (const chapterIndex of [0, 1, 2, 3, 4, 5, 6]) {
      await chapter(chapterIndex);
      const bounds = await dialogue.evaluate(element => {
        const box = node => { const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
        return { dialogue: box(element), text: box(element.querySelector('p[aria-hidden="true"]')), bottom: box(element.lastElementChild), width: innerWidth, height: innerHeight };
      });
      if (bounds.text.bottom > bounds.bottom.top + 1) await page.screenshot({ path: path.join(output, `layout-failure-${viewport.width}-${chapterIndex}.png`) });
      assert(bounds.dialogue.left >= 0 && bounds.dialogue.right <= bounds.width && bounds.dialogue.bottom <= bounds.height, "Narration stays in the viewport");
      assert(bounds.text.bottom <= bounds.bottom.top + 1, `Text clears controls: ${viewport.width} / ${chapterIndex}`);
      const panel = page.locator("dl").or(page.getByLabel("Níveis da versão demo"));
      if (await panel.count()) { const p = await panel.boundingBox(); assert(p.y + p.height < bounds.dialogue.top, `Panel clears text: ${viewport.width} / ${chapterIndex}`); }
      if(chapterIndex===1){
        const alignment=await page.locator('[data-audio-only="true"]').evaluate(element=>{
          const box=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,center:r.left+r.width/2};};
          const svg=element.querySelector("svg");
          return {header:box(element.firstElementChild),footer:box(element.lastElementChild),svg:box(svg),bars:box(svg.querySelector("g")),wave:box(svg.lastElementChild)};
        });
        for(const part of [alignment.svg,alignment.bars,alignment.wave]){
          assert(Math.abs(part.center-alignment.header.center)<1,"Signal stays centered on the brackets");
          assert(part.left>=alignment.header.left&&part.right<=alignment.header.right,"Signal fits inside the bracket width");
        }
        assert(alignment.svg.top>=alignment.header.bottom&&alignment.svg.bottom<=alignment.footer.top,"Signal fits vertically between brackets");
        bounds.signal=alignment;
      }
      if(chapterIndex===6){
        const button=await page.getByRole("button",{name:"START",exact:true}).boundingBox();
        const stage=await page.locator('[class*="screen"]').first().boundingBox();
        assert(Math.abs(button.x+button.width/2-(stage.x+stage.width/2))<1&&Math.abs(button.y+button.height/2-(stage.y+stage.height/2))<1,"ALIEN HAND START is centered in the scene above the controls");
      }
      layout.push({ viewport, chapterIndex, ...bounds });
      if (viewport.width === 390) await page.screenshot({ path: path.join(output, `mobile-${chapterIndex}.png`) });
    }
  }
  // The opening stops at level 1, without any path into the removed finale.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
  await chapter(6);
  await page.getByRole("button", { name: "MANUAL", exact: true }).click();
  await page.getByRole("button", { name: "Retomar cinemática" }).click();
  const tonesBefore=await page.evaluate(()=>window.__introTones.length);
  await page.clock.runFor(1300);
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"ready");
  await page.screenshot({path:path.join(output,"alien-hand-ready.png")});
  await page.clock.runFor(200);
  assert.equal(await page.getByRole("button",{name:"START",exact:true}).getAttribute("aria-pressed"),"true","START is pressed automatically");
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"pressed");
  await page.screenshot({path:path.join(output,"alien-hand-pressed.png")});
  await page.clock.runFor(200);
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"fading");
  assert.equal(await page.locator('[class*="levelGlitch"]').count(),1);
  assert.deepEqual(await page.evaluate(start=>window.__introTones.slice(start).map(tone=>Math.round(tone.hz*100)/100),tonesBefore),[392,523.25,783.99],"The real game-start cue is scheduled once");
  await page.screenshot({path:path.join(output,"alien-hand-glitch.png")});
  await page.getByRole("button", { name: "Pausar cinemática" }).click();
  const heldFade=await page.locator('[data-blackout]').getAttribute("style");
  await page.clock.runFor(2000);
  assert.equal(await page.locator('[data-blackout]').getAttribute("style"),heldFade,"Pause freezes the fade");
  await page.getByRole("button", { name: "Retomar cinemática" }).click();
  await page.clock.runFor(2000);
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"blackout");
  assert.equal(await page.locator('[data-blackout]').evaluate(node=>Number(getComputedStyle(node).opacity)),1);
  assert.equal(await page.evaluate(()=>window.__introTones.length),tonesBefore+3,"Resume does not replay the cue");
  await page.screenshot({path:path.join(output,"alien-hand-blackout.png")});
  assert.equal(await page.locator("main").getAttribute("data-beat"), "16");
  await page.waitForFunction(() => window.__introMedia.every(media => media.paused));
  assert.equal(await page.evaluate(() => window.__introSources[0].gain.gain.value), 0, "The score is silent at the opening's end");
  await page.keyboard.press("Shift+ArrowRight");
  assert.equal(await page.locator("main").getAttribute("data-beat"), "16");
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"blackout","Forward at the last scene cannot restart the transition");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator("main").getAttribute("data-beat"), "15");
  assert.equal(await page.locator('[data-blackout]').count(),0,"Previous restores the image after blackout");
  await page.getByRole("button", { name: "Próxima cena" }).click();
  await page.clock.runFor(400);
  await page.keyboard.press("ArrowLeft");
  const cancelledTones=await page.evaluate(()=>window.__introTones.filter(tone=>tone.hz===392&&tone.durationMs===44).length);
  await page.clock.runFor(3000);
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"");
  assert.equal(await page.evaluate(()=>window.__introTones.filter(tone=>tone.hz===392&&tone.durationMs===44).length),cancelledTones,"Leaving before START cancels the pending cue");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.getByRole("button", { name: "Próxima cena" }).click();
  await page.clock.runFor(1700);
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"fading");
  assert.equal(await page.locator('[class*="levelGlitch"]').count(),0,"Reduced motion keeps the fade without glitch bands");
  await page.clock.runFor(1500);
  assert.equal(await page.locator("main").getAttribute("data-level-start"),"blackout");
  await page.keyboard.press("ArrowLeft");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.getByRole("button", { name: "Próxima cena" }).click();
  await page.getByRole("button", { name: "REINICIAR" }).click();
  assert.equal(await page.locator("main").getAttribute("data-beat"), "0");
  await page.clock.runFor(900);
  const partial = await dialogue.locator('p[aria-hidden="true"]').innerText();
  assert(partial.length > 0 && partial.length < story.beats[0].text.length, "Replay uses progressive typing");
  await page.getByRole("button", { name: "Pausar cinemática" }).click();
  await page.clock.runFor(1200);
  assert.equal(await dialogue.locator('p[aria-hidden="true"]').innerText(), partial, "Pause freezes the automatically started text");
  assert.equal(await page.evaluate(() => window.__introContexts[0].state), "suspended");
  await page.getByRole("button", { name: "Silenciar som" }).click();
  assert.equal(await page.getByRole("button", { name: "Ativar som" }).count(), 1);
  // A browser that refuses audio must still complete the opening without input.
  await page.goto(`${base}/intro-game-4?blocked-audio=1`);
  await page.clock.runFor(800);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"attention");
  assert.equal(await page.evaluate(()=>window.__introContexts[0].state),"suspended");
  assert.equal((await page.locator("body").innerText()).trim(),"","Audio refusal leaves a clean black opening");
  assert.equal(await page.getByRole("button").count(),0,"No audio activation gate");
  await page.clock.runFor(boot.attentionMs);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"cursor");
  await page.clock.runFor(boot.cursorMs+boot.text.length*typeMs+boot.holdMs+100);
  assert.equal(await page.locator("main").getAttribute("data-intro-boot"),"loading");
  await page.clock.runFor(boot.loadingMs+boot.loadedHoldMs+boot.clearMs+boot.fadeMs+story.autoStartDelayMs+700);
  assert.equal(await page.locator("main").getAttribute("data-intro-started"),"true","Blocked audio never prevents automatic START");
  assert.equal(await page.evaluate(()=>window.__introContexts[0].state),"suspended");
  assert.equal(await page.getByRole("button",{name:/ATIVAR ÁUDIO/}).count(),0,"No activation overlay appears after START either");
  assert.equal(await page.evaluate(()=>window.__introTones.some(tone=>tone.hz===880)),false,"Blocked opening does not queue stale attention calls");
  await page.screenshot({path:path.join(output,"autoplay-blocked-start.png")});
  await page.goto("about:blank");
  assert.deepEqual(errors, []); assert.deepEqual(writes, []); assert.deepEqual(failures, []);
  const report = { ok: true, route: "/intro-game-4", scenes: story.beats.length, chapters: story.chapters.length, errors, writes, failures, layout, checks: ["black screen and two canonical attention phrases one second apart before cursor", "progressive iniciando sistema, loading bar from 0 to 100, then fade into existing START", "automatic START only after complete prelude", "automatic start without input for both permitted and blocked audio; no activation buttons", "opening only with no final chapters", "no island or phonograph images", "vector spectrum and waveform centered on brackets", "real audio spectrum changes, pause and silence", "single level card and original cast", "Edison playback", "centered ALIEN HAND START with one actual start cue", "automatic press, glitch and blackout", "pause, return, cancellation and reduced motion during fade", "desktop/mobile/landscape layout", "chapter navigation and replay", "text clicks cannot create a native caret; animated cursor follows typing", "no show writes"] };
  await fs.writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ output, ...report, layout: `${layout.length} layouts checked` }, null, 2));
} catch(error) {
  await page?.screenshot({path:path.join(output,"failure.png")}).catch(()=>{});
  const models=await page?.locator("[data-model-state]").evaluateAll(nodes=>nodes.map(node=>({type:node.dataset.sceneType,state:node.dataset.modelState}))).catch(()=>[]);
  await fs.writeFile(path.join(output,"failure.json"),JSON.stringify({error:error.message,errors,failures,models},null,2));
  throw error;
} finally { await browser.close();server?.kill("SIGTERM");if(server)await fs.writeFile(path.join(output,"server.log"),serverLog); }
