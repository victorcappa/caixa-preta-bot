import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const base = process.env.INTRO_GAME_BASE_URL || "http://127.0.0.1:3000";
const route = process.env.INTRO_GAME_PATH || "/intro-game";
const output = await fs.mkdtemp(path.join(os.tmpdir(), "caixa-intro-game-"));
const gpuArgs=process.platform==="darwin"?["--use-angle=metal","--use-gl=angle","--ignore-gpu-blocklist"]:[];
const browser = await chromium.launch({ headless: true,args:gpuArgs });
const errors = [], writes = [], mediaFailures = [];
try {
  const page = await browser.newPage({ viewport: { width: 1512, height: 982 } });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message=>{if(message.type()==="error"&&/THREE.WebGLProgram|Intro visual:/.test(message.text()))errors.push(message.text());});
  page.on("request", request => { if (request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`); });
  page.on("response", response => { if (response.url().includes("/api/game-assets") && !response.ok()) mediaFailures.push(response.status()); });
  await page.addInitScript(() => {
    window.__introContexts = [];window.__introMedia = [];
    const NativeContext = window.AudioContext;
    window.AudioContext = class extends NativeContext { constructor(...args) { super(...args); window.__introContexts.push(this); } };
    const NativeAudio = window.Audio;
    window.Audio = class extends NativeAudio { constructor(...args) { super(...args);window.__introMedia.push(this); } };
  });
  await page.clock.install();
  await page.goto(base + route);
  await page.getByRole("button", { name: "INICIAR CINEMÁTICA" }).waitFor();
  assert.equal(await page.locator("nav").count(), 0, "No controller tabs or private shell");
  assert.equal(await page.evaluate(() => window.__introContexts.length), 0, "Audio waits for user interaction");
  const typeMs=Number(await page.locator("main").getAttribute("data-type-ms"));
  if(route==="/intro-game-2") {
    assert.equal(await page.locator("main").getAttribute("data-variant"),"dos");
    await page.locator('[data-scene-type="island"][data-model-state="ready"]').waitFor();
    assert.equal(await page.getByRole("img",{name:"Ilha 3D em rotação com casa e palmeiras"}).count(),1,"DOS island is a readable 3D scene");
    assert.equal(typeMs,60,"DOS typing follows the bot default interval");
  }
  await page.screenshot({ path: path.join(output, "01-title.png") });
  await page.getByRole("button", { name: "INICIAR CINEMÁTICA" }).click();
  await page.waitForFunction(() => window.__introContexts[0]?.state === "running");
  await page.clock.runFor(450);
  if(route==="/intro-game-2") {
    const angle=await page.locator('[data-scene-type="island"]').getAttribute("data-rotation");
    await page.clock.runFor(300);
    assert.notEqual(await page.locator('[data-scene-type="island"]').getAttribute("data-rotation"),angle,"Island rotates in perspective");
  }
  const dialogue = page.getByRole("region", { name: "Texto da cinemática" });
  const visibleText = dialogue.locator('p[aria-hidden="true"]');
  const partial = await visibleText.innerText();
  assert(partial.length > 0 && partial.length < 92, "Text is revealed progressively");
  await page.getByRole("button", { name: "Pausar cinemática" }).click();
  const paused = await visibleText.innerText();
  await page.clock.runFor(1000);
  assert.equal(await visibleText.innerText(), paused, "Pause holds narration");
  assert.equal(await page.evaluate(() => window.__introContexts[0].state), "suspended", "Pause suspends score and effects");
  await page.keyboard.press("p");
  await page.waitForFunction(() => window.__introContexts[0].state === "running");
  const firstLength=(await dialogue.locator('p[aria-live="polite"]').innerText()).length;
  await page.clock.runFor(firstLength*typeMs+Math.max(4200,firstLength*28)+500);
  assert.equal(await page.locator("main").getAttribute("data-beat"), "1", "Automatic mode advances after reading time");
  await page.getByRole("button", { name: "AUTO", exact: true }).click();
  await page.getByRole("button", { name: "Cena anterior" }).click();
  await page.getByRole("button", { name: "REVELAR TEXTO" }).click();
  await page.clock.runFor(16000);
  assert.equal(await page.locator("main").getAttribute("data-beat"), "0", "Manual mode holds after reading");
  await page.screenshot({ path: path.join(output, "02-island.png") });
  for (let i = 1; i <= 28; i++) {
    await page.getByRole("button", { name: "Próxima cena" }).click();
    assert.equal(await page.locator("main").getAttribute("data-beat"), String(i));
    const reveal = page.getByRole("button", { name: "REVELAR TEXTO" });
    if (await reveal.isVisible()) await reveal.click();
    await page.clock.runFor(700);
    if (i === 8) assert(await page.evaluate(() => window.__introMedia.some(media => media.src.includes("thomas-edson") && !media.paused && media.readyState >= 2)), "Edison recording plays in the audio archive");
    if (i === 26) assert(await page.evaluate(() => window.__introMedia.find(media => media.src.includes("Doris")).paused), "Tea for Two waits for GAME START");
    if(route==="/intro-game-2") {
      if(i===1)await page.locator('[data-scene-type="recorder"][data-model-state="ready"]').waitFor();
      if(i===3)assert.equal(await page.locator('[data-scene-type="island"]').getAttribute("data-two-suns"),"true","The duplicate sky has two suns and moons");
      if([12,19].includes(i))await page.locator('[data-pilot-state="ready"]').waitFor({timeout:20000});
      if(i===8)assert(Number(await page.getByLabel("Visualização do áudio em reprodução").getAttribute("data-rms"))>0,"Audio visualization reads the actual recording");
      if(i===10){
        for(const type of ["pilot","geographer","elisa-white","elisa-red"])await page.locator(`figure [data-scene-type="${type}"][data-model-state="ready"]`).waitFor({timeout:20000});
        assert.deepEqual(await page.locator("figure strong").allTextContents(),["Piloto","Geógrafa","Elisa","Elisa"]);
        assert.equal(await page.locator('[data-representation="gaussian-splat"]').count(),3,"Three actors use actual Gaussian assets");
        for(const figure of await page.locator("figure").all()){
          const picture=await figure.locator("canvas").boundingBox(),label=await figure.locator("figcaption").boundingBox();
          const padding=await figure.locator("figcaption").evaluate(element=>parseFloat(getComputedStyle(element).paddingTop));
          assert(label.y>=picture.y+picture.height&&padding>=16,"Each name is padded below its own drawing");
        }
      }
      if(i===16)for(let level=1;level<=4;level++)await page.locator(`[data-scene-type="level-${level}"][data-model-state="ready"]`).waitFor();
      if(i===19){
        const bars=page.getByLabel("Matéria corporal por nível").locator(":scope > div");
        const first=Number(await bars.nth(0).getAttribute("data-value"));
        assert(first>0&&first<100,"First bar fills progressively");
        assert.equal(Number(await bars.nth(1).getAttribute("data-value")),0,"Second bar waits its turn");
        await page.getByRole("button",{name:"Pausar cinemática"}).click();
        const held=Number(await bars.nth(0).getAttribute("data-value"));
        await page.clock.runFor(600);
        assert.equal(Number(await bars.nth(0).getAttribute("data-value")),held,"Pause freezes bar animation");
        await page.keyboard.press("p");
        await page.clock.runFor(5500);
        assert.deepEqual(await bars.evaluateAll(elements=>elements.map(e=>Number(e.dataset.value))),[100,70,35,0],"All final authored percentages are preserved");
      }
      if([5,11,19].includes(i)){
        const visual=await page.getByLabel("Gráfico de terminal DOS").boundingBox();
        const bars=i===19?page.locator('[class*="matterTrack"]').first():page.getByLabel("Carregamento cenográfico");
        const box=await bars.boundingBox();
        assert(box.x+box.width<=visual.x||box.y+box.height<=visual.y||box.y>=visual.y+visual.height,"Loading and matter bars clear the characters");
      }
    }
    const bounds = await dialogue.evaluate(element => {
      const r = element.getBoundingClientRect();
      const screen = element.parentElement.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, screen: { top: screen.top, bottom: screen.bottom }, width: innerWidth };
    });
    assert(bounds.bottom <= bounds.screen.bottom && bounds.left >= 0 && bounds.right <= bounds.width, `Narration fits in scene ${i}`);
    for (const panel of [page.locator("dl"), page.getByLabel("Níveis da versão demo")]) {
      if (await panel.count()) assert((await panel.boundingBox()).y + (await panel.boundingBox()).height < bounds.top, `Panel clears narration in scene ${i}`);
    }
    if ([1,3,6,10,12,16,19,20,28].includes(i)) await page.screenshot({ path: path.join(output, `scene-${String(i).padStart(2,"0")}.png`) });
  }
  await page.clock.resume();
  await page.waitForFunction(() => window.__introMedia.some(media => media.src.includes("Doris") && !media.paused && media.readyState >= 2));
  assert.equal(await page.getByRole("heading", { name: "GAME START", exact: true }).count(), 1);
  await page.getByRole("button", { name: "Silenciar som" }).click();
  assert(await page.evaluate(() => window.__introMedia.every(media => media.volume === 0)), "Mute covers real recordings");
  if(route==="/intro-game-2")await page.waitForFunction(()=>Number(document.querySelector('[data-rms]')?.dataset.rms)<.0001);
  await page.getByRole("button", { name: "Ativar som", exact: true }).click();
  await page.getByRole("slider", { name: "Volume da cinemática" }).fill("25");
  assert(await page.evaluate(() => window.__introMedia.find(media => media.src.includes("Doris")).volume < .2), "Volume controls Tea for Two");
  await page.getByRole("button", { name: "Pausar cinemática" }).click();
  assert(await page.evaluate(() => window.__introMedia.every(media => media.paused)), "Pause holds both recordings");
  await page.getByRole("button", { name: "Escolher capítulo", exact: true }).click();
  await page.getByRole("navigation", { name: "Escolher capítulo" }).getByRole("button", { name: "04 O PILOTO" }).click();
  assert.equal(await page.locator("main").getAttribute("data-beat"), "12", "Chapter navigation works while paused");
  assert.equal(await page.getByRole("heading", { name: "O PILOTO", exact: true }).evaluate(element => getComputedStyle(element.parentElement.parentElement).opacity), "1", "New scene remains visible while paused");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(output, "mobile-pilot.png") });
  await page.getByRole("button", { name: "Escolher capítulo", exact: true }).click();
  await page.getByRole("navigation", { name: "Escolher capítulo" }).getByRole("button", { name: "05 SELEÇÃO DE NÍVEL" }).click();
  await page.getByRole("button", { name: "REVELAR TEXTO" }).click();
  const mobileLevel = await page.getByLabel("Níveis da versão demo").boundingBox();
  assert(mobileLevel.y + mobileLevel.height < (await dialogue.boundingBox()).y, "Mobile level grid clears narration");
  await page.screenshot({ path: path.join(output, "mobile-levels.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: path.join(output, "landscape-levels.png") });
  const landscapeLevel = await page.getByLabel("Níveis da versão demo").boundingBox();
  assert(landscapeLevel.y + landscapeLevel.height < (await dialogue.boundingBox()).y, "Landscape level grid clears narration");
  await page.getByRole("button", { name: "Escolher capítulo", exact: true }).click();
  await page.getByRole("navigation", { name: "Escolher capítulo" }).getByRole("button", { name: "07 A GEÓGRAFA" }).click();
  await page.getByRole("button", { name: "REVELAR TEXTO" }).click();
  const landscapeStats = await page.locator("dl").boundingBox();
  assert(landscapeStats.y + landscapeStats.height < (await dialogue.boundingBox()).y, "Landscape character sheet clears narration");
  if(route==="/intro-game-2") {
    const textBox=await visibleText.boundingBox();
    const commandBox=await dialogue.locator("div").last().boundingBox();
    assert(textBox.y+textBox.height<=commandBox.y,"DOS narration clears the continuation controls in landscape");
  }
  await page.getByRole("button", { name: "Escolher capítulo", exact: true }).click();
  await page.getByRole("navigation", { name: "Escolher capítulo" }).getByRole("button", { name: "05 SELEÇÃO DE NÍVEL" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Próxima cena" }).click();
  assert((await visibleText.innerText()).includes("perda da estabilidade perceptiva"), "Reduced motion displays complete text immediately");
  await page.getByRole("button", { name: "Escolher capítulo", exact: true }).click();
  await page.getByRole("navigation", { name: "Escolher capítulo" }).getByRole("button", { name: "08 ETERNIDADE" }).click();
  await page.getByRole("button", { name: "Próxima cena" }).click();
  await page.getByRole("button", { name: "Próxima cena" }).click();
  await page.getByRole("button", { name: "REVER CINEMÁTICA" }).click();
  assert.equal(await page.locator("main").getAttribute("data-beat"), "0", "Replay returns to opening");
  await page.goto("about:blank");
  assert.deepEqual(errors, [], "No browser errors");
  assert.deepEqual(writes.filter(url => !url.includes("__nextjs")), [], "Intro never mutates the show or calls a model");
  assert.deepEqual(mediaFailures, [], "Both local audio assets load");
  console.log(JSON.stringify({ ok: true, route, scenes: 29, screenshots: output, checks: ["progressive text", "automatic/manual", "pause/audio", "all scenes", "chapter navigation", "mute/volume", "responsive layout", "reduced motion", "replay", "no show writes",...(route==="/intro-game-2"?["rotating island", "original pilot GLB", "real audio spectrum and silence", "label padding", "bars clear characters"]:[])] }, null, 2));
} finally { await browser.close(); }
