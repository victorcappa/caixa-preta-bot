import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {chromium} from "playwright";

const base=process.env.INTRO_GAME_BASE_URL||"http://127.0.0.1:3000";
const output=path.resolve(`artifacts/intro-game-3-review-${new Date().toISOString().replace(/[:.]/g,"-")}`);
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:process.platform==="darwin"?["--use-angle=metal","--use-gl=angle","--ignore-gpu-blocklist"]:[]});
const errors=[],writes=[],failures=[],narration=[],frames=[];
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:"reduce"});
  page.setDefaultTimeout(20000);
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(message.type()==="error"&&/THREE.WebGLProgram|Intro visual:/.test(message.text()))errors.push(message.text());});
  page.on("request",request=>{if(request.method()!=="GET"&&!request.url().includes("__nextjs"))writes.push(request.url());});
  page.on("response",response=>{if(!response.ok()&&/game-assets|\.glb|\.splat/.test(response.url()))failures.push(response.url());});
  await page.addInitScript(()=>{
    window.__introMedia=[];
    const AudioClass=window.Audio;
    window.Audio=class extends AudioClass{constructor(...args){super(...args);window.__introMedia.push(this);}};
  });
  await page.goto(base+"/intro-game-3");
  assert.equal(await page.locator("main").getAttribute("data-story-version"),"3");
  assert.equal(await page.getByRole("heading",{level:1}).innerText(),"A ILHA_");
  await page.locator('[data-scene-type="island"][data-model-state="ready"]').waitFor();
  await page.screenshot({path:path.join(output,"title.png")});
  await page.getByRole("button",{name:"INICIAR CINEMÁTICA"}).click();
  await page.getByRole("button",{name:"AUTO",exact:true}).click();
  const dialogue=page.getByRole("region",{name:"Texto da cinemática"});
  for(let index=0;index<24;index++){
    if(index)await page.getByRole("button",{name:"Próxima cena"}).click();
    assert.equal(await page.locator("main").getAttribute("data-beat"),String(index));
    narration.push(await dialogue.locator('p[aria-live="polite"]').innerText());
    if(index===1)await page.locator('[data-scene-type="recorder"][data-model-state="ready"]').waitFor();
    if(index===5)await page.waitForFunction(()=>window.__introMedia.some(media=>media.src.includes("thomas")&&!media.paused&&media.readyState>=2));
    if([3,8].includes(index)){
      for(const type of ["pilot","geographer","elisa-white","elisa-red"])await page.locator(`[data-scene-type="${type}"][data-model-state="ready"]`).waitFor();
      assert.deepEqual(await page.locator("figure strong").allTextContents(),["Piloto","Geógrafa","Elisa","Elisa"]);
    }
    if([10,17].includes(index))await page.locator('[data-pilot-state="ready"]').waitFor();
    if(index===14){
      assert(await page.getByLabel("Níveis da versão demo").innerText().then(text=>text.includes("GHOST HAND")&&!text.includes("ALIEN HAND")));
      await page.locator('[data-scene-type="level-1-ghost"][data-model-state="ready"]').waitFor();
      assert.equal(await page.getByText("01 / MÃO FANTASMA",{exact:true}).count(),1);
    }
    if(index===17)assert.deepEqual(await page.getByLabel("Matéria corporal por nível").locator(":scope > div").evaluateAll(rows=>rows.map(row=>Number(row.dataset.value))),[100,70,35,0]);
    if(index===18)await page.locator('[data-scene-type="geographer"][data-model-state="ready"]').waitFor();
    const bounds=await dialogue.boundingBox();
    assert(bounds.x>=0&&bounds.x+bounds.width<=1920&&bounds.y+bounds.height<=1080,`Narration fits at ${index}`);
    if([3,8,10,17,18].includes(index)){
      const frame=await page.getByLabel("Gráfico de terminal DOS").evaluate(element=>{
        const box=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,center:r.left+r.width/2,bottom:r.bottom};};
        return {header:box(element.firstElementChild),footer:box(element.lastElementChild),model:box(element.querySelector('[data-scene-type]'))};
      });
      assert(Math.abs(frame.header.left-frame.footer.left)<1&&Math.abs(frame.header.right-frame.footer.right)<1,"Top and bottom brackets span the same container");
      if(index!==3&&index!==8)assert(Math.abs(frame.header.center-frame.model.center)<1,"Model stays centered on its brackets");
      frames.push({index,...frame});
    }
    if([1,3,10,14,17,18,23].includes(index))await page.screenshot({path:path.join(output,`scene-${index}.png`)});
  }
  const full=narration.join("\n");
  for(const phrase of ["Na novela, um cientista de nome Morel","registra em imagens","Eles repetem seus gestos","do fonógrafo preservar","bugs sinestésicos","E se libertar do corpo material.","Síndrome da mão fantasma","pajelança marajoara","Hoje, interage com corpos"])assert(full.includes(phrase),`Revised text: ${phrase}`);
  for(const phrase of ["dois sóis e duas luas","Uma vez registrada, a voz","Não sabe que morreu.","bugs cinestésicos","Suas três atividades têm algo em comum","Através do console","Através da mediunidade"])assert(!full.includes(phrase),`Editorial cut: ${phrase}`);
  assert.equal(narration[10],"Após sofrer um acidente aéreo, o Piloto encontra-se numa ilha. Não sabe como chegou ali.");
  await page.waitForFunction(()=>window.__introMedia.some(media=>media.src.includes("Doris")&&!media.paused&&media.readyState>=2));
  assert.equal(await page.getByRole("button",{name:"Próxima cena"}).isDisabled(),true,"Timeline ends at 24, without leftover scenes");
  await page.getByRole("button",{name:"Pausar cinemática"}).click();
  const chapter=async name=>{
    await page.getByRole("button",{name:"Escolher capítulo",exact:true}).click();
    await page.getByRole("navigation",{name:"Escolher capítulo"}).getByRole("button",{name}).click();
  };
  const chapters=["01 A ILHA","02 ARQUIVO SONORO","03 HABITANTES","04 O PILOTO","05 SELEÇÃO DE NÍVEL","06 ESTADO CORPORAL","07 A GEÓGRAFA","08 ETERNIDADE"];
  for(const [i,start] of [0,5,8,10,14,17,18,21].entries()){
    await chapter(chapters[i]);
    assert.equal(await page.locator("main").getAttribute("data-beat"),String(start),"Chapter index follows the shortened script");
  }
  await page.setViewportSize({width:390,height:844});
  for(const name of ["03 HABITANTES","04 O PILOTO","05 SELEÇÃO DE NÍVEL","06 ESTADO CORPORAL","07 A GEÓGRAFA"]){
    await chapter(name);
    const panel=page.locator("dl").or(page.getByLabel("Níveis da versão demo"));
    if(await panel.count()){
      const p=await panel.boundingBox(),d=await dialogue.boundingBox();
      assert(p.y+p.height<d.y,`${name}: mobile sheet clears narration`);
    }
    await page.screenshot({path:path.join(output,`mobile-${name.slice(0,2)}.png`)});
  }
  await page.goto("about:blank");
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(failures,[]);
  const report={ok:true,route:"/intro-game-3",scenes:24,chapters:8,errors,writes,failures,frames,checks:["document cuts and revised text","user decisions","24-scene timeline","eight chapter destinations","original GLB and three splats","Ghost Hand graphic","bracket alignment","mobile panels","Edison and Tea playback","no show writes"]};
  await fs.writeFile(path.join(output,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify({output,...report},null,2));
}finally{await browser.close();}
