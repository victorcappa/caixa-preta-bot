const fs = require('node:fs/promises');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const { fixture, waitFor } = require('./model-3d-test.cjs');
const { localFixture } = require('./model-3d-sharp-test.cjs');
const { objectFixture } = require('./model-3d-object-test.cjs');
const port = Number(process.env.CAIXA_PRETA_MODEL_3D_TEST_PORT || 3321);
const base = `http://127.0.0.1:${port}`;
async function main() {
  const output = await fixture();
  await localFixture(output);
  await objectFixture(output);
  // Do not share .next with the running show or concurrent build/dev sessions.
  const buildDirectory = path.join('.runtime/model-3d/_validation', path.basename(output) + '-build');
  const testEnv = { ...process.env, OPENAI_API_KEY: '', CAIXA_PRETA_SHOW_RUNTIME_DIR: path.join(output, 'show'), CAIXA_PRETA_NEXT_DIST_DIR: buildDirectory };
  const build = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { env: testEnv, stdio: ['ignore', 'pipe', 'pipe'] });
  let buildLog = '';
  build.stdout.on('data', c => { buildLog += c; }); build.stderr.on('data', c => { buildLog += c; });
  const buildCode = await new Promise((resolve, reject) => { build.once('exit', resolve); build.once('error', reject); });
  await fs.writeFile(path.join(output, 'browser-build.log'), buildLog);
  assert.equal(buildCode, 0, `Browser test build failed; see ${path.join(output, 'browser-build.log')}`);
  const available = await new Promise((resolve, reject) => { const s = net.createServer(); s.once('error', error => error.code === 'EADDRINUSE' ? resolve(false) : reject(error)); s.listen(port, '127.0.0.1', () => s.close(() => resolve(true))); });
  assert(available, `Port ${port} occupied; no process was stopped`);
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--port', String(port), '--hostname', '127.0.0.1'], {
    env: testEnv, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '', browser;
  server.stdout.on('data', c => { log += c; }); server.stderr.on('data', c => { log += c; });
  try {
    const deadline = Date.now() + 25000;
    let ready = false;
    while (Date.now() < deadline) {
      if (server.exitCode !== null || server.signalCode !== null) throw Error('TEST_SERVER_EXITED');
      if (await fetch(base + '/api/modelo-3d').then(r => r.ok, () => false)) { ready = true; break; }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert(ready, 'Test server did not become ready');
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    page.on('console', event => { if (event.type() === 'error' && /THREE|WebGL|shader/i.test(event.text())) errors.push(event.text()); });
    await page.route('**/api/modelo-3d?diagnostico*', route => /engine=(sharp-local|object-local)/.test(route.request().url()) ? route.continue() : route.fulfill({ json: { ready: true, checks: [{ label: 'Provedor simulado para teste', ok: true }] } }));
    await page.goto(base + '/operator'); await page.getByRole('link', { name: 'modelo-3D', exact: true }).click();
    await page.getByRole('heading', { name: 'modelo-3D', exact: true }).waitFor();
    const localGenerate = page.getByRole('button', { name: 'Gerar 3D neste Mac' });
    assert(await page.getByLabel('Neste Mac · objeto 360°', { exact: true }).isChecked());
    assert.equal(await page.getByLabel('Autorizar esta geração no RunPod', { exact: false }).count(), 0);
    await page.getByLabel('Imagem de referência', { exact: false }).setInputFiles({ name: 'objeto-volume.png', mimeType: 'image/png', buffer: Buffer.from('fixture image') });
    await localGenerate.click();
    await page.getByRole('link', { name: 'Baixar Gaussian PLY' }).waitFor();
    const objectTask = (await (await fetch(base + '/api/modelo-3d')).json()).tasks[0];
    assert.equal(objectTask.engine, 'object-local'); assert(objectTask.splatInfo.geometry.watertight);
    await page.getByRole('button', { name: 'Abrir prévia 3D' }).click();
    const objectPreview = page.locator('[data-gaussians]'); await objectPreview.waitFor();
    const objectBox = await objectPreview.boundingBox();
    await page.mouse.move(objectBox.x + objectBox.width * .2, objectBox.y + objectBox.height / 2);
    await page.mouse.down(); await page.mouse.move(objectBox.x + objectBox.width * .8, objectBox.y + objectBox.height / 2, { steps: 8 }); await page.mouse.up();
    await page.getByText('Arraste para girar o objeto inteiro;', { exact: false }).waitFor();
    await page.screenshot({ path: path.join(output, 'modelo-3d-object-desktop.png'), fullPage: true });
    await page.getByRole('button', { name: 'Fechar prévia 3D' }).click();
    await page.getByLabel('Neste Mac · Gaussian Splat', { exact: true }).check();
    assert(await page.getByLabel('Neste Mac · Gaussian Splat', { exact: true }).isChecked());
    await page.getByLabel('Imagem de referência', { exact: false }).setInputFiles({ name: 'gaussian-local.png', mimeType: 'image/png', buffer: Buffer.from('fixture image') });
    await localGenerate.click();
    await page.locator('article').filter({ hasText: 'gaussian-local.png' }).getByRole('link', { name: 'Baixar Gaussian PLY' }).waitFor();
    await page.getByRole('button', { name: 'Abrir prévia 3D' }).first().click();
    await page.getByRole('img', { name: 'Prévia 3D Gaussian Splat', exact: false }).waitFor();
    const preview = page.locator('[data-gaussians]');
    assert.equal(await preview.getAttribute('data-gaussians'), '1200');
    const box = await preview.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await page.mouse.move(box.x + box.width * .7, box.y + box.height * .6, { steps: 5 }); await page.mouse.up();
    await page.getByText(/Baseada em 1 conversão/).waitFor();
    await page.getByText(/Salvo em Downloads:/).first().waitFor();
    const localTask = (await (await fetch(base + '/api/modelo-3d')).json()).tasks[0];
    assert(localTask.savedToDownloads); assert(localTask.videoUrl);
    assert.equal(await fs.readFile(path.join(process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS, localTask.downloadName), 'utf8'), 'fixture MP4');
    const ply = await fetch(base + localTask.plyUrl + '?download'); assert.match(ply.headers.get('content-disposition'), /modelo-3d.ply/);
    assert.equal((await fetch(base + localTask.splatUrl, { headers: { Range: 'bytes=0-31' } })).status, 206);
    await page.screenshot({ path: path.join(output, 'modelo-3d-local-desktop.png'), fullPage: true });
    await page.getByRole('button', { name: 'Fechar prévia 3D' }).click();
    await page.getByLabel('RunPod · modelo GLB + vídeo', { exact: true }).check();
    const generate = page.getByRole('button', { name: 'Gerar modelo + vídeo' }); assert(await generate.isDisabled());
    assert.equal(await page.getByRole('combobox').inputValue(), 'draft');
    await page.locator('input[type=file]').setInputFiles({ name: 'objeto-teste.png', mimeType: 'image/png', buffer: Buffer.from('fixture image') });
    assert(await generate.isDisabled(), 'cost authorization required');
    await page.getByLabel('Autorizar esta geração no RunPod', { exact: false }).check();
    const submitted = page.waitForResponse(response => response.url() === base + '/api/modelo-3d' && response.request().method() === 'POST');
    await generate.click();
    const accepted = await submitted; assert.equal(accepted.status(), 202, await accepted.text());
    const tasks = (await (await fetch(base + '/api/modelo-3d')).json()).tasks; assert.equal(tasks.length, 3);
    const task = await require('../lib/model-3d/store.cjs').publicTask(await waitFor(tasks[0].id, 'done'));
    const model = await fetch(base + task.modelUrl + '?download'); assert.match(model.headers.get('content-disposition'), /attachment/); assert.equal(await model.text(), 'fixture GLB');
    const video = await fetch(base + task.videoUrl, { headers: { Range: 'bytes=0-3' } }); assert.equal(video.status, 206); assert.equal(await video.text(), 'fixt');
    const invalidRange = await fetch(base + task.videoUrl, { headers: { Range: 'bytes=999-1000' } }); assert.equal(invalidRange.status, 416);
    assert.equal((await fetch(base + task.modelUrl.replace('/modelo', '/task.json'))).status, 404);
    const cross = await fetch(base + '/api/modelo-3d', { method: 'POST', headers: { origin: 'https://invalid.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ id: task.id, action: 'cancel' }) }); assert.equal(cross.status, 403);
    await page.reload(); await page.getByRole('link', { name: 'Baixar modelo GLB' }).first().waitFor();
    assert.equal((await (await fetch(base + '/api/modelo-3d')).json()).tasks.length, 3);
    const state = JSON.stringify(await (await fetch(base + '/api/state')).json()); assert(!state.includes('objeto-teste.png'), 'private tasks must not enter public showState');
    await page.screenshot({ path: path.join(output, 'modelo-3d-desktop.png'), fullPage: true });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ ok: true, output, checks: ['Operator tab navigation', 'default local object completion and full object preview', 'SHARP legacy workflow', 'image upload and explicit per-generation cloud authorization', 'task completion and reload persistence with a fake provider', 'GLB downloads and MP4 byte-range playback', 'cross-origin mutations and private-file access rejected', 'model tasks absent from public showState', 'no browser errors'], scope: 'fake generators and video; real local generation/render checked separately' }, null, 2));
  } finally {
    await browser?.close();
    await fs.writeFile(path.join(output, 'browser-server.log'), log);
    if (server.exitCode === null && server.signalCode === null) {
      const stopped = new Promise(resolve => server.once('exit', resolve)); server.kill('SIGTERM');
      const timeout = setTimeout(() => server.kill('SIGKILL'), 5000); await stopped; clearTimeout(timeout);
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
