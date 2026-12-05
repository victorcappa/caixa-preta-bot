import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { prepareOperatorAudit } from './operator-public-audit-utils.js';

// Always starts its own isolated production copy and runtime; never uses the show on port 3000.
const auditRoot = await prepareOperatorAudit();
const output = await fs.mkdtemp(path.join(os.tmpdir(), 'caixa-composition-evidence-'));
const base='http://127.0.0.1:3321';
let occupied=false;
try { await fetch(base+'/api/health',{signal:AbortSignal.timeout(1000)});occupied=true; } catch {}
assert(!occupied,'Audit port 3321 is occupied; no existing process will be stopped.');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port','3321','--hostname','127.0.0.1'],{
 cwd:auditRoot,env:{...process.env,OPENAI_API_KEY:'',CAIXA_PRETA_SHOW_RUNTIME_DIR:path.join(output,'runtime')},stdio:['ignore','pipe','pipe']
});
let serverLog='';server.stdout.on('data',chunk=>{serverLog+=chunk;});server.stderr.on('data',chunk=>{serverLog+=chunk;});
let browser;
try {
 let ready=false;
 for(let attempt=0;attempt<100;attempt++){
  if(server.exitCode!==null)throw new Error(serverLog.slice(-3000));
  try { const response=await fetch(base+'/api/health',{signal:AbortSignal.timeout(1000)});if(response.ok){ready=true;break;} } catch {}
  await new Promise(resolve=>setTimeout(resolve,200));
 }
 assert(ready,'Audit server did not start');
const post=async(path,body)=>{const r=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const value=await r.json();assert(r.ok,JSON.stringify(value));return value;};
browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1920,height:1080}});
// Layout fixtures intercept page requests. Worker-owned state would bypass
// those fixtures; worker transport is covered by the dedicated realtime suites.
await context.addInitScript(() => Object.defineProperty(window, 'SharedWorker', { value: undefined, configurable: true }));
const errors=[];
context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
context.setDefaultTimeout(15000);
const checks=[];
 const poll=async(run,label)=>{const deadline=Date.now()+15000;while(Date.now()<deadline){if(await run())return;await new Promise(resolve=>setTimeout(resolve,65));}throw Error(`Timeout: ${label}`);};
 const sameRect=(a,b)=>a&&b&&['x','y','width','height'].every(key=>Math.abs(a[key]-b[key])<.12);
 const composition=async()=>(await (await fetch(base+'/api/state')).json()).operatorPublic.composition;
 const moduleRect=(page,id)=>page.locator(`[data-public-module="${id}"]`).evaluate(element=>{const canvas=element.closest('main[data-response-id]').getBoundingClientRect(),r=element.getBoundingClientRect();return{x:(r.x-canvas.x)*100/canvas.width,y:(r.y-canvas.y)*100/canvas.height,width:r.width*100/canvas.width,height:r.height*100/canvas.height};});
 const state=await (await fetch(base+'/api/state')).json();
 const sessionId=state.reliability.sessionId;
 await post('/api/operator-public',{action:'patch',visible:false,composition:{modules:Object.fromEntries(Object.keys(state.operatorPublic.composition.modules).map(id=>[id,null]))}});
 await post('/api/tarot',{sessionId,action:'config',config:{autoAnalyze:false}});
 await post('/api/tarot',{sessionId,action:'select',cardId:0});
 const tarot=await context.newPage();
 let fixtureText='Uma figura atravessa o limite.\n\nO passo transforma a dúvida em movimento.\n\nQuem escolhe a direção?';
 // Synthetic narrative only: no live model or camera request is required for layout QA.
 async function fixture(page, readingMode){
  await page.route('**/api/events?*',route=>route.abort());
  await page.route('**/api/state*',async route=>{
   const response=await route.fetch();const state=await response.json();
   if(readingMode&&state.tarot)state.tarot.readingMode=readingMode;
   if(state.tarot)state.tarot.response={id:'layout-fixture',text:fixtureText,status:'complete',origin:'catalog',presentedChars:fixtureText.length,elements:[],segments:[]};
   await route.fulfill({response,json:state});
  });
 }
 await fixture(tarot);
 await tarot.goto(base+'/treinamento');
 await tarot.locator('[data-public-module="tarot-speech"] h2').filter({hasText:'Louco'}).waitFor();
 const speech=tarot.locator('[data-public-module="tarot-speech"]');
 const vision=tarot.locator('[data-public-module="tarot-vision"]');
 const elements=tarot.locator('[data-public-module="tarot-elements"]');
 async function assertDefaultLayout(){
  const a=await speech.boundingBox(),b=await vision.boundingBox(),c=await elements.boundingBox();
  assert(a.x+a.width<=b.x+2 && a.x+a.width<=c.x+2,'reading must stay left of camera and elements');
  assert(b.y+b.height<=c.y+2,'camera must be above the card elements');
  assert(Math.abs(b.x-c.x)<2 && Math.abs(b.width-c.width)<2,'camera and elements must share the right column');
  assert(a.y<=b.y+2 && a.y+a.height>=c.y+c.height-2,'reading must span the content height on the left');
 }
 await assertDefaultLayout();
 assert.equal(await speech.locator('[class*="speechText"]').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)),48);
 await tarot.screenshot({path:path.join(output,'tarot-left-reading.png')});
 checks.push('Tarot: card name and 48px reading on the left; camera above elements in the right column');

 const labels={'tarot-speech':'texto','tarot-vision':'câmera','tarot-elements':'elementos','tarot-header':'cabeçalho'};
 const handles=page=>page.getByRole('button',{name:/^(Mover|Redimensionar) (texto|câmera|elementos|cabeçalho)$/});
 const peer=await context.newPage();await fixture(peer);await peer.goto(base+'/treinamento');
 await peer.locator('[data-public-module="tarot-speech"] h2').filter({hasText:'Louco'}).waitFor();
 assert.equal(await handles(tarot).count(),0);assert.equal(await handles(peer).count(),0);
 await tarot.getByRole('button',{name:'AJUSTAR LAYOUT',exact:true}).click();
 for(const label of Object.values(labels)){
  await tarot.getByRole('button',{name:`Mover ${label}`,exact:true}).waitFor();
  await tarot.getByRole('button',{name:`Redimensionar ${label}`,exact:true}).waitFor();
 }
 assert.equal(await handles(peer).count(),0,'editing must stay local to the window being adjusted');
 await tarot.evaluate(()=>{window.__tarotLayoutNodes={speech:document.querySelector('[data-public-module="tarot-speech"]'),text:document.querySelector('[class*="speechText"]'),video:document.querySelector('video')};});
 const waitSaved=async(id,expected)=>{
  await poll(async()=>sameRect((await composition()).modules[id],expected),`saved ${id} rectangle`);
  await poll(async()=>sameRect(await moduleRect(peer,id),expected),`shared ${id} rectangle`);
 };
 async function gesture(id,resize,dx,dy){
  const before=await moduleRect(tarot,id),canvas=await tarot.locator('main[data-response-id]').boundingBox();
  const target=await tarot.getByRole('button',{name:`${resize?'Redimensionar':'Mover'} ${labels[id]}`,exact:true}).boundingBox();
  assert(target,`Missing ${id} handle`);
  const x=target.x+target.width/2,y=target.y+target.height/2;
  await tarot.mouse.move(x,y);await tarot.mouse.down();await tarot.mouse.move(x+canvas.width*dx/100,y+canvas.height*dy/100,{steps:8});await tarot.mouse.up();
  const expected={...before,...(resize?{width:before.width+dx,height:before.height+dy}:{x:before.x+dx,y:before.y+dy})};
  await poll(async()=>sameRect(await moduleRect(tarot,id),expected),`${resize?'resize':'move'} ${id}`);
  await waitSaved(id,expected);
 }
 await gesture('tarot-speech',true,-5,-6);await gesture('tarot-speech',false,2,2);
 let before=await moduleRect(tarot,'tarot-vision');
 await tarot.getByRole('button',{name:'Mover câmera',exact:true}).press('Shift+ArrowLeft');
 await waitSaved('tarot-vision',{...before,x:before.x-5});
 before=await moduleRect(tarot,'tarot-elements');
 await tarot.getByRole('button',{name:'Redimensionar elementos',exact:true}).press('ArrowLeft');
 await waitSaved('tarot-elements',{...before,width:before.width-1});
 assert(await tarot.evaluate(()=>{const n=window.__tarotLayoutNodes;return n.speech===document.querySelector('[data-public-module="tarot-speech"]')&&n.text===document.querySelector('[class*="speechText"]')&&n.video===document.querySelector('video');}),'layout edits must preserve mounted camera and reading nodes');
 assert.equal(await speech.locator('[class*="speechText"]').textContent(),fixtureText,'layout edits must preserve the reading');

 const acknowledged=structuredClone((await composition()).modules['tarot-speech']);
 let failLayoutOnce=true;
 await tarot.route('**/api/operator-public',async route=>{
  if(failLayoutOnce && route.request().method()==='POST' && route.request().postDataJSON()?.composition?.modules){failLayoutOnce=false;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Layout não salvo (auditoria).'})});}
  return route.continue();
 });
 await tarot.getByRole('button',{name:'Mover texto',exact:true}).press('ArrowDown');
 await tarot.getByRole('toolbar',{name:'Ajustes do layout do Tarô'}).getByRole('alert').waitFor();
 assert.equal(failLayoutOnce,false,'the save failure must be exercised');
 const pending=await moduleRect(tarot,'tarot-speech');
 assert(sameRect(pending,{...acknowledged,y:acknowledged.y+1}),'save failure must retain the optimistic rectangle');
 assert(sameRect((await composition()).modules['tarot-speech'],acknowledged),'failed save must leave the published rectangle unchanged');
 assert(sameRect(await moduleRect(peer,'tarot-speech'),acknowledged),'peer must retain the last acknowledged rectangle');
 await tarot.getByRole('button',{name:'TENTAR SALVAR NOVAMENTE',exact:true}).click();
 await waitSaved('tarot-speech',pending);await tarot.unroute('**/api/operator-public');
 await tarot.getByRole('button',{name:'SALVAR POSIÇÕES',exact:true}).click();
 await tarot.getByText('Posições salvas.',{exact:true}).waitFor();
 await tarot.getByRole('button',{name:'CONCLUIR AJUSTES',exact:true}).click();
 assert.equal(await handles(tarot).count(),0);assert.equal(await handles(peer).count(),0);
 await tarot.reload();await poll(async()=>sameRect(await moduleRect(tarot,'tarot-speech'),pending),'reload keeps saved Tarot positions');
 assert.equal(await handles(tarot).count(),0,'reloading must leave editing disabled');
 await tarot.getByRole('button',{name:'AJUSTAR LAYOUT',exact:true}).click();
 await tarot.getByRole('button',{name:'RESTAURAR LAYOUT',exact:true}).click();
 await poll(async()=>Object.keys((await composition()).modules).every(id=>!id.startsWith('tarot-')),'restore only Tarot module geometry');
 await tarot.getByRole('button',{name:'CONCLUIR AJUSTES',exact:true}).click();
 await assertDefaultLayout();await peer.close();
 checks.push('Local Tarot handles: pointer move/resize, keyboard adjustments, stable camera/text nodes, failed save/retry, shared geometry, explicit save, reload and restore');

 // Final has its own editor and geometry; editing while the prologue is active
 // must neither start a round nor alter the prologue composition.
 const prologueLayout={'tarot-speech':{x:2,y:10,width:55,height:80},'tarot-header':{x:1,y:1,width:98,height:6}};
 await post('/api/operator-public',{action:'patch',composition:{modules:prologueLayout,textScales:{'tarot-speech':1.1}}});
 const beforeFinal=(await (await fetch(base+'/api/tarot')).json()).tarot;
 const finalPage=await context.newPage();await fixture(finalPage,'final');await finalPage.goto(base+'/taro-final');
 await finalPage.locator('[data-public-module="tarot-final-speech"] h2').filter({hasText:'Louco'}).waitFor();
 const finalControl=await context.newPage();await finalControl.goto(base+'/taro-final/controle');
 await finalControl.getByText('ARTES E LAYOUT · TARÔ FINAL',{exact:true}).click();
 assert.deepEqual(await finalControl.getByLabel('Componente',{exact:true}).locator('option').evaluateAll(nodes=>nodes.map(n=>n.value).sort()),['tarot-final-elements','tarot-final-header','tarot-final-speech','tarot-final-vision']);
 await finalPage.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
  canvas.getContext('2d').fillRect(0,0,320,240);
  const video=document.querySelector('video');video.srcObject=canvas.captureStream(10);void video.play();
  window.__finalLayoutNodes={video,stream:video.srcObject,text:document.querySelector('[data-public-module="tarot-final-speech"] [aria-live="off"]')};
 });
 const finalRects={'tarot-final-speech':{x:3,y:12,width:53,height:70},'tarot-final-elements':{x:60,y:12,width:35,height:28},'tarot-final-vision':{x:60,y:44,width:35,height:48}};
 for(const [id,rect] of Object.entries(finalRects)){
  await finalControl.getByLabel('Componente',{exact:true}).selectOption(id);
  for(const [key,label] of [['x','X'],['y','Y'],['width','Largura'],['height','Altura']])await finalControl.getByLabel(`${label} do componente`,{exact:true}).fill(String(rect[key]));
  await poll(async()=>sameRect(await moduleRect(finalPage,id),rect),`Final numeric geometry ${id}`);
 }
 const preview=finalControl.locator('[data-composition-preview]');
 async function finalPreviewGesture(id,resize,dx,dy){
  const before=structuredClone((await composition()).modules[id]);
  await finalControl.getByLabel('Componente',{exact:true}).selectOption(id);
  await preview.scrollIntoViewIfNeeded();
  const box=preview.locator(`[data-composition-module="${id}"]`),target=resize?box.getByRole('button',{name:'Redimensionar componente na prévia'}):box;
  const bounds=await preview.boundingBox(),handle=await target.boundingBox();
  const x=resize?handle.x+handle.width/2:handle.x+20,y=resize?handle.y+handle.height/2:handle.y+15;
  await finalControl.mouse.move(x,y);await finalControl.mouse.down();await finalControl.mouse.move(x+bounds.width*dx/100,y+bounds.height*dy/100,{steps:8});await finalControl.mouse.up();
  const expected={...before,...(resize?{width:before.width+dx,height:before.height+dy}:{x:before.x+dx,y:before.y+dy})};
  await poll(async()=>sameRect((await composition()).modules[id],expected)&&sameRect(await moduleRect(finalPage,id),expected),`Final preview ${resize?'resize':'move'} ${id}`);
 }
 for(const id of Object.keys(finalRects)){await finalPreviewGesture(id,true,-3,-3);await finalPreviewGesture(id,false,1,1);}
 await finalControl.getByLabel('Componente',{exact:true}).selectOption('tarot-final-speech');
 const fontBefore=await finalPage.locator('[data-public-module="tarot-final-speech"] [aria-live="off"]').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
 await finalControl.getByLabel('Tamanho do texto do componente',{exact:true}).fill('150');
 await poll(async()=>{
  const size=await finalPage.locator('[data-public-module="tarot-final-speech"] [aria-live="off"]').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
  return (await composition()).textScales['tarot-final-speech']===1.5&&size>fontBefore+.1&&size<=72.1;
 },'Final font scale increases within the automatic text-fit limit');
 await finalPage.getByRole('button',{name:'AJUSTAR LAYOUT',exact:true}).click();
 await finalPage.getByRole('button',{name:'Mover câmera',exact:true}).press('ArrowLeft');
 await finalPage.getByRole('button',{name:'Redimensionar texto',exact:true}).press('ArrowRight');
 await finalPage.getByRole('button',{name:'CONCLUIR AJUSTES',exact:true}).click();
 assert(await finalPage.evaluate(()=>{const n=window.__finalLayoutNodes;return n.video===document.querySelector('video')&&n.stream===n.video.srcObject&&n.stream.getVideoTracks()[0].readyState==='live'&&n.text===document.querySelector('[data-public-module="tarot-final-speech"] [aria-live="off"]');}),'Final layout preserves the mounted camera stream and text');
 const savedFinal=structuredClone((await composition()).modules);
 await finalPage.reload();
 for(const id of Object.keys(finalRects))await poll(async()=>sameRect(await moduleRect(finalPage,id),savedFinal[id]),`Final reload ${id}`);
 for(const [id,rect] of Object.entries(prologueLayout))assert.deepEqual((await composition()).modules[id],rect);
 assert.equal((await composition()).textScales['tarot-speech'],1.1);
 assert.equal((await (await fetch(base+'/api/tarot')).json()).tarot.readingMode,beforeFinal.readingMode);
 assert.equal((await (await fetch(base+'/api/tarot')).json()).tarot.active,beforeFinal.active);
 await finalControl.screenshot({path:path.join(output,'tarot-final-layout-control.png')});
 await finalPage.screenshot({path:path.join(output,'tarot-final-layout-projection.png')});
 await finalPage.getByRole('button',{name:'AJUSTAR LAYOUT',exact:true}).click();
 await finalPage.getByRole('button',{name:'RESTAURAR LAYOUT',exact:true}).click();
 await poll(async()=>Object.keys((await composition()).modules).every(id=>!id.startsWith('tarot-final-')),'Final restore clears only Final positions');
 for(const [id,rect] of Object.entries(prologueLayout))assert.deepEqual((await composition()).modules[id],rect);
 await finalControl.getByRole('button',{name:'RESTAURAR COMPONENTE',exact:true}).click();
 await poll(async()=>!(await composition()).textScales['tarot-final-speech'],'Final component reset clears its font scale');
 await finalPage.close();await finalControl.close();
 await post('/api/operator-public',{action:'patch',composition:{modules:{'tarot-speech':null,'tarot-header':null},textScales:{'tarot-speech':null}}});
 checks.push('Tarô Final: private scoped editor, numeric controls, pointer move/resize of text/elements/camera, font scale, direct handles, persistent layout, stable synthetic camera stream, scoped reset and unchanged prologue');

 await post('/api/projection',{action:'register',projectionWindowId:'rehearsal-projection',path:'/'});
 const operator=await context.newPage();await operator.goto(base+'/?menu');
 await operator.getByRole('complementary',{name:'Ajustes da projeção'}).waitFor();
 assert.equal((await (await fetch(base+'/api/projection')).json()).projection.activeProjectionWindowId,'rehearsal-projection','calibration tab must not claim the active projection');
 await operator.screenshot({path:path.join(output,'menu-projecao.png')});
 await operator.getByRole('button',{name:'BRANCO',exact:true}).click();
 await operator.getByLabel('Componente',{exact:true}).selectOption('tarot-speech');
 await operator.getByLabel('X do componente',{exact:true}).fill('8');
 await operator.getByLabel('Y do componente',{exact:true}).fill('10');
 await operator.getByLabel('Largura do componente',{exact:true}).fill('80');
 await operator.getByLabel('Altura do componente',{exact:true}).fill('30');
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 await tarot.waitForFunction(()=>document.querySelector('[data-public-module="tarot-speech"]').style.left==='8%');
 const a=await speech.boundingBox();
 assert(Math.abs(a.x-1920*.08)<2);assert(Math.abs(a.width-1920*.8)<2);
 checks.push('Private controls update only selected public Tarot module through shared state');
 const selected=operator.locator('[data-composition-preview] [data-selected="true"]');
 await selected.scrollIntoViewIfNeeded();
 let box=await selected.boundingBox();await operator.mouse.move(box.x+40,box.y+20);await operator.mouse.down();await operator.mouse.move(box.x+70,box.y+35,{steps:5});await operator.mouse.up();
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 const afterDrag=await (await fetch(base+'/api/state')).json();assert(afterDrag.operatorPublic.composition.modules['tarot-speech'].x>8);
 const handle=selected.getByRole('button');box=await handle.boundingBox();await operator.mouse.move(box.x+12,box.y+12);await operator.mouse.down();await operator.mouse.move(box.x-20,box.y-10,{steps:4});await operator.mouse.up();
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 const afterResize=await (await fetch(base+'/api/state')).json();assert(afterResize.operatorPublic.composition.modules['tarot-speech'].width<80);
 await tarot.reload();await tarot.waitForFunction(()=>document.querySelector('[data-public-module="tarot-speech"]').dataset.moduleCustom==='true');
 checks.push('Drag, resize and public reload preserve module geometry');
 await post('/api/operator-public',{action:'patch',visible:true});
 const display=await context.newPage();await display.goto(base+'/');
 await display.waitForFunction(()=>getComputedStyle(document.querySelector('[aria-label="Operator público"]')).color==='rgb(255, 255, 255)');
 assert.equal(await display.getByText('COMPOSIÇÃO DA TELA PÚBLICA',{exact:true}).count(),0);
 const color=await display.locator('[data-public-module="operator-personality"] label').first().evaluate(e=>getComputedStyle(e).color);assert.equal(color,'rgb(255, 255, 255)');
 await display.waitForFunction(()=>Math.abs(document.querySelector('[data-public-module="operator-rail"]').getBoundingClientRect().x-1248)<2);
 await operator.getByRole('button',{name:'PERFIL TECIDO'}).click();
 await operator.getByLabel('Encaixar texto do bot e Tarô na área').uncheck();
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 await display.waitForFunction(()=>document.querySelector('[data-projection-readability]')?.dataset.projectionReadability==='true');
 await tarot.waitForFunction(()=>document.querySelector('[data-projection-readability]')?.dataset.projectionReadability==='true');
 await display.waitForFunction(()=>{const r=document.querySelector('[data-projection-original]').getBoundingClientRect();return Math.abs(r.width-1248)<2 && Math.abs(r.height-1080)<2;});
 const layout=await display.locator('[data-projection-original]').evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,transform:getComputedStyle(e).transform}));
 assert(Math.abs(layout.width-1248)<2 && Math.abs(layout.height-1080)<2,'the main screen must reflow at full height beside the operator');
 assert(!layout.transform.includes('0.65'),'profile must not scale down the whole projection');
 const reading=await speech.locator('[class*="speechText"]').evaluate(e=>({size:parseFloat(getComputedStyle(e).fontSize),font:getComputedStyle(e).fontFamily,color:getComputedStyle(e).color}));
 assert(Math.abs(reading.size-55.2)<.1 && reading.font.includes('Arial') && reading.color==='rgb(255, 255, 255)',JSON.stringify(reading));
 await operator.getByLabel('Fonte da projeção').selectOption('scene');
 await tarot.waitForFunction(()=>getComputedStyle(document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]')).fontFamily.includes('Modern DOS'));
 await operator.getByLabel('Fonte da projeção').selectOption('sans');
 await tarot.waitForFunction(()=>getComputedStyle(document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]')).fontFamily.includes('Arial'));
 await tarot.screenshot({path:path.join(output,'tarot-tecido.png')});
 await operator.getByLabel('Tamanho do texto do componente').fill('150');
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 await tarot.waitForFunction(()=>Math.abs(parseFloat(getComputedStyle(document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]')).fontSize)-82.8)<.1);
 await tarot.reload();
 await tarot.waitForFunction(()=>Math.abs(parseFloat(getComputedStyle(document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]')).fontSize)-82.8)<.1);
 checks.push('Profile reflows full-height Principal and updates Tarot font, color and per-module text size across reload');
 await display.screenshot({path:path.join(output,'operator-white.png')});
 checks.push('Operator white color reaches public labels; editing controls stay private');
 await operator.getByRole('button',{name:'RESTAURAR COMPONENTE',exact:true}).click();
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 await tarot.waitForFunction(()=>document.querySelector('[data-public-module="tarot-speech"]').dataset.moduleCustom==='false');
 await tarot.waitForFunction(()=>Math.abs(parseFloat(getComputedStyle(document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]')).fontSize)-55.2)<.1);
 checks.push('Per-module reset restores default layout');

 fixtureText='A carta aparece diante de você e pede atenção ao caminho que está começando. Ainda não há garantias, mas existe uma escolha possível. O que parece um tropeço pode revelar uma saída. Olhe para as pessoas ao redor e perceba quem oferece apoio. Respire antes de agir. Seu próximo passo não precisa ser perfeito, apenas consciente e aberto ao inesperado.';
 await operator.getByLabel('Encaixar texto do bot e Tarô na área').check();
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 await tarot.reload();
 for(const width of [1920,1280]) {
  await tarot.setViewportSize({width,height:width===1920?1080:720});
  try {
   await tarot.waitForFunction(()=>{const e=document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]');return e?.dataset.textFit==='fits' && e.scrollHeight<=e.clientHeight && e.scrollTop===0;});
  } catch (error) {
   const details=await tarot.locator('[data-public-module="tarot-speech"] [class*="speechText"]').evaluate(e=>({viewport:innerWidth,fit:e.dataset.textFit,font:getComputedStyle(e).fontSize,client:e.clientHeight,scroll:e.scrollHeight,top:e.scrollTop,root:e.closest('[data-projection-readability]')?.dataset.projectionFit}));
   throw new Error(`Long reading did not fit: ${JSON.stringify(details)}`,{cause:error});
  }
  const result=await speech.locator('[class*="speechText"]').evaluate(e=>({size:parseFloat(getComputedStyle(e).fontSize),text:e.textContent}));
  assert(result.size>=24 && result.size<=55.2 && result.text===fixtureText,JSON.stringify(result));
 }
 const bot=await context.newPage();
 let botSource='fixture';
 await bot.route('**/api/events?*',route=>route.abort());
 await bot.route('**/api/state*',async route=>{
  const response=await route.fetch(), value=await response.json();
  if(value.sceneZero){
   value.sceneZero.unlock.status='TEST';
   const message={id:'bot-fit-fixture',role:'assistant',content:fixtureText,source:botSource,timestamp:new Date().toISOString()};
   value.conversation=[message];value.publicMessage=message;
  }
  await route.fulfill({response,json:value});
 });
 await bot.goto(base+'/');
 for(const width of [1920,1280]) {
  await bot.setViewportSize({width,height:width===1920?1080:720});
  await bot.waitForFunction(()=>{
   const e=document.querySelector('[data-public-module="main-speech"] [class*=machine]'),area=e?.closest('[data-projection-text-area]');
   if(!e||!area||e.dataset.textFit!=='fits')return false;
   const text=e.getBoundingClientRect(),bounds=area.getBoundingClientRect(),frame=getComputedStyle(e.parentElement);
   const rail=document.querySelector('[data-public-module="operator-rail"]')?.getBoundingClientRect();
   return text.top>=bounds.top-1 && text.bottom<=bounds.bottom+1 && Number(frame.opacity)>.99 && frame.filter==='blur(0px)' && rail && Math.abs(rail.x-innerWidth*.65)<2;
  });
  assert.equal(await bot.locator('[data-public-module="main-speech"] [class*=machine]').innerText(),fixtureText);
 }
 await bot.screenshot({path:path.join(output,'bot-long-speech.png')});
 botSource='fixture:failure';
 await bot.reload();
 await bot.waitForFunction(()=>{
  const e=document.querySelector('[data-public-module="main-speech"] [class*=machine]'), frame=e?.parentElement, area=e?.closest('[data-projection-text-area]');
  if(!e||!area||e.dataset.textFit!=='fits'||frame?.dataset.warmupEffect!=='failure')return false;
  const text=frame.getBoundingClientRect(),bounds=area.getBoundingClientRect();
  return text.top>=bounds.top-1 && text.bottom<=bounds.bottom+1;
 });
 await bot.close();
 checks.push('A complete 60-word bot line remains inside its area at both resolutions and with a warmup result');
 // A shorter custom rectangle makes the fit toggle observable even though the
 // new default dedicates the full content height to the reading.
 await operator.getByLabel('Altura do componente',{exact:true}).fill('65');
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 await tarot.waitForFunction(()=>document.querySelector('[data-public-module="tarot-speech"]').style.height==='65%');
 await operator.getByLabel('Encaixar texto do bot e Tarô na área').uncheck();
 await tarot.waitForFunction(()=>{const e=document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]');return e && Math.abs(parseFloat(getComputedStyle(e).fontSize)-55.2)<.1 && e.scrollHeight>e.clientHeight;});
 await operator.getByLabel('Encaixar texto do bot e Tarô na área').check();
 await tarot.waitForFunction(()=>{const e=document.querySelector('[data-public-module="tarot-speech"] [class*="speechText"]');return e?.dataset.textFit==='fits' && e.scrollHeight<=e.clientHeight;});
 await tarot.screenshot({path:path.join(output,'tarot-long-reading.png')});
 checks.push('A complete 60-word Tarot reading fits at 1920x1080 and 1280x720 with the public Operator visible');

 await operator.getByRole('button',{name:'VISUAL ORIGINAL'}).click();
 await display.waitForFunction(()=>document.querySelector('[data-projection-readability]')?.dataset.projectionReadability==='false');
 await operator.getByRole('button',{name:'FECHAR MENU'}).click();
 assert.equal(await operator.getByRole('complementary',{name:'Ajustes da projeção'}).count(),0);
 assert(!new URL(operator.url()).searchParams.has('menu'));
 await operator.keyboard.press('Alt+m');
 await operator.getByRole('complementary',{name:'Ajustes da projeção'}).waitFor();
 let failOnce=true;
 await operator.route('**/api/operator-public',async route=>{
  if(failOnce && route.request().method()==='POST'){failOnce=false;return route.fulfill({status:503,body:'{}'});}
  return route.continue();
 });
 await operator.getByLabel('Componente',{exact:true}).selectOption('main-speech');
 await operator.getByLabel('Tamanho do texto do componente').fill('125');
 await operator.getByRole('button',{name:'TENTAR SALVAR NOVAMENTE'}).waitFor();
 await operator.getByRole('button',{name:'TENTAR SALVAR NOVAMENTE'}).click();
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 assert.equal((await (await fetch(base+'/api/state')).json()).operatorPublic.composition.textScales['main-speech'],1.25);
 await operator.getByRole('button',{name:'RESTAURAR COMPONENTE',exact:true}).click();
 await operator.getByText('Composição sincronizada.',{exact:true}).waitFor();
 await operator.unroute('**/api/operator-public');
 await operator.keyboard.press('Escape');
 assert.equal(await operator.getByRole('complementary',{name:'Ajustes da projeção'}).count(),0);
 checks.push('Original profile, menu shortcuts, calibration isolation and retry after failed save');

 const fixturePage=await context.newPage();
 let fixtureStatus='BOOTING';
 await fixturePage.route('**/api/events?*',route=>route.abort());
 await fixturePage.route('**/api/state*',async route=>{
  const response=await route.fetch();const value=await response.json();
  if(value.sceneZero){value.operatorPublic.visible=false;value.sceneZero.unlock={...value.sceneZero.unlock,status:fixtureStatus,bootStep:5,bootProgress:60,progress:20,soundEnabled:false};}
  await route.fulfill({response,json:value});
 });
 await fixturePage.goto(base+'/');
 await fixturePage.getByLabel('BIOS da Cena 0',{exact:true}).waitFor();
 assert(await fixturePage.locator('[class*="biosLines"] p').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=18);
 await fixturePage.waitForFunction(()=>Array.from(document.querySelectorAll('[class*="biosLines"] p')).every(e=>Number(getComputedStyle(e).opacity)>.9));
 await fixturePage.screenshot({path:path.join(output,'bios-large.png')});
 fixtureStatus='WARMING_AUDIENCE';await fixturePage.reload();
 await fixturePage.locator('[data-unlock-hud] [role="progressbar"]').waitFor();
 assert((await fixturePage.locator('[data-unlock-hud] [role="progressbar"]').boundingBox()).height>=28);
 await post('/api/operator-public',{action:'patch',composition:{modules:{'main-status':{x:10,y:20,width:60,height:50}}}});
 await fixturePage.waitForFunction(()=>document.querySelector('[data-public-module="main-status"]').style.left==='10%');
 const statusBox=await fixturePage.locator('[data-public-module="main-status"]').boundingBox();
 assert(Math.abs(statusBox.x-192)<2);assert(Math.abs(statusBox.width-1152)<2);
 checks.push('BIOS larger text, thicker progress bar and independent Principal module bounds');
 assert.deepEqual(errors,[]);
 const report={ok:true,checks,liveModel:false,physicalCamera:false,output};
 await fs.writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
} finally { await browser?.close();server.kill('SIGTERM');await fs.writeFile(path.join(output,'server.log'),serverLog); }
