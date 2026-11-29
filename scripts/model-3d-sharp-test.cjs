const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { fixture, waitFor } = require('./model-3d-test.cjs');
const service = require('../lib/model-3d/service.cjs');
const store = require('../lib/model-3d/store.cjs');
const sharp = require('../lib/model-3d/localSharp.cjs');

async function localFixture(output) {
  output ||= await fixture();
  const directory = path.join(output, 'sharp'); await fs.mkdir(directory);
  await fs.writeFile(path.join(directory, 'sharp_2572gikvuh.pt'), 'fixture');
  const python = path.join(directory, 'python');
  await fs.writeFile(python, `#!/usr/bin/env node
    const fs=require('node:fs'),path=require('node:path'),args=process.argv;
    if(args.includes('--diagnose')) { console.log(JSON.stringify({ready:true,device:'mps'}));process.exit(0); }
    const input=fs.readFileSync(args[args.indexOf('--input')+1],'utf8');
    console.log('CP3D_SHARP:'+JSON.stringify({stage:'GENERATING LOCAL SPLAT',device:'mps'}));
    if(input==='fail') {console.log('CP3D_SHARP:'+JSON.stringify({error:'LOCAL_SPLAT_OUT_OF_MEMORY'}));process.exit(1);}
    if(input==='slow')setTimeout(()=>{},60000);
    else {
      const dest=args[args.indexOf('--output')+1],n=1200,b=Buffer.alloc(n*32);
      for(let i=0;i<n;i++) {const k=i*32;b.writeFloatLE((i%40-20)*.025,k);b.writeFloatLE((Math.floor(i/40)-15)*.025,k+4);b.writeFloatLE(2+(i%9)*.01,k+8);
        for(let j=0;j<3;j++)b.writeFloatLE(.02,k+12+j*4);
        b.set([80+i%150,180,120,230,255,128,128,128],k+24);}
      fs.writeFileSync(path.join(dest,'model.splat'),b);
      fs.writeFileSync(path.join(dest,'model.ply'),'ply\\n'+ 'fixture '.repeat(30));
      fs.writeFileSync(path.join(dest,'splat-info.json'),JSON.stringify({count:n,fovY:55,aspect:1.5,depth:2,device:'mps'}));
      fs.writeFileSync(path.join(dest,'predictor-runs'),String(Number(fs.existsSync(path.join(dest,'predictor-runs'))?fs.readFileSync(path.join(dest,'predictor-runs'),'utf8'):0)+1));
      // This fixture simulates prediction plus a previously validated render.
      fs.writeFileSync(path.join(dest,'loop.mp4'),'fixture MP4');
      fs.writeFileSync(path.join(dest,'splat-video-info.json'),JSON.stringify({profile:'splat-turntable-360-v1'}));
      console.log('CP3D_SHARP:'+JSON.stringify({stage:'DONE',device:'mps'}));
    }
  `, { mode: 0o700 });
  process.env.CAIXA_PRETA_SHARP_DIR = directory; process.env.CAIXA_PRETA_SHARP_PYTHON = python;
  process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS = path.join(output, 'downloads');
  return output;
}
async function main() {
  const host = { cpu: 'fixture', memoryGiB: 24 };
  const sample = durationSeconds => ({ engine: 'sharp-local', status: 'done', localDevice: 'mps', hardware: host, durationSeconds, fullPipeline: true, videoProfile: 'splat-turntable-360-v1', savedToDownloads: true });
  const prediction = sharp.estimateFor([sample(40), sample(60), { ...sample(900), localDevice: 'cpu' }, { ...sample(900), hardware: { cpu: 'other' } }], 'mps', host);
  assert.equal(prediction.samples, 2); assert.equal(prediction.minSeconds, 35); assert.equal(prediction.maxSeconds, 90);
  const output = await localFixture();
  process.env.OPENAI_API_KEY = 'must-not-be-inherited';
  assert(!JSON.stringify(sharp.environment()).includes('must-not-be-inherited'));
  await fs.mkdir(store.root(), { recursive: true });
  await fs.writeFile(path.join(store.root(), 'provider-block.json'), '{}');
  // Broken/missing cloud setup must not block local conversions or diagnostics.
  process.env.CAIXA_PRETA_IMAGINAR_ROOT = path.join(output, 'not-installed');
  const report = await sharp.diagnostics(); assert(report.ready); assert.equal(report.estimate.basis, 'provisional');
  const request = { id: randomUUID(), engine: 'sharp-local', name: 'objeto-local.png', mime: 'image/png', buffer: Buffer.from('image') };
  const task = await service.create(request);
  assert.equal((await service.create(request)).id, task.id, 'duplicate upload is idempotent');
  await assert.rejects(service.create({ ...request, engine: 'trellis-runpod' }), /REQUEST_CONFLICT/);
  const done = await waitFor(task.id, 'done');
  const view = await store.publicTask(done); assert(view.plyUrl); assert(view.splatUrl); assert(!view.modelUrl); assert(view.videoUrl); assert(view.savedToDownloads);
  assert.equal(await fs.readFile(path.join(process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS, view.downloadName), 'utf8'), 'fixture MP4');
  const downloads = require('../lib/model-3d/downloads.cjs');
  assert.equal(await downloads.saveVideo(done, store.file(done.id, 'loop.mp4')), done.downloadName, 'retry reuses an identical download');
  const other = store.file(done.id, 'other.mp4'); await fs.writeFile(other, 'different video');
  const alternate = await downloads.saveVideo(done, other); assert.notEqual(alternate, done.downloadName);
  assert.equal(await fs.readFile(path.join(downloads.directory(), done.downloadName), 'utf8'), 'fixture MP4', 'never overwrite an existing download');
  assert(done.durationSeconds > 0); assert.equal((await sharp.diagnostics()).estimate.basis, 'measured');
  const failed = await service.create({ ...request, id: randomUUID(), buffer: Buffer.from('fail') });
  const failure = await waitFor(failed.id, 'failed'); assert.equal(failure.error, 'LOCAL_SPLAT_OUT_OF_MEMORY');
  assert((await store.publicTask(failure)).canResume);
  const slow = await service.create({ ...request, id: randomUUID(), buffer: Buffer.from('slow') });
  await assert.rejects(service.action(failed.id, 'resume'), /TASK_ACTIVE/, 'resume shares admission with new tasks');
  await service.action(slow.id, 'cancel'); await waitFor(slow.id, 'cancelled');
  const destination = process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS;
  const blocker = path.join(output, 'not-a-directory'); await fs.writeFile(blocker, 'block');
  // Start from a saved splat, like results created before automatic video.
  const old = await store.read(done.id); old.savedToDownloads = false; old.downloadName = null; await store.save(old);
  process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS = blocker;
  await service.action(done.id, 'render-video');
  assert.equal((await waitFor(done.id, 'failed')).error, 'DOWNLOADS_SAVE_FAILED');
  process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS = destination;
  await service.action(done.id, 'resume'); await waitFor(done.id, 'done');
  assert.equal(await fs.readFile(store.file(done.id, 'predictor-runs'), 'utf8'), '1', 'video/download recovery never repeats inference');
  await assert.rejects(service.create({ ...request, id: randomUUID(), engine: 'unknown' }), /INVALID_OPTIONS/);
  console.log(JSON.stringify({ ok: true, output, checks: ['offline engine bypasses broken cloud configuration', 'idempotency separates engines',
    'PLY/SPLAT/video results and measured total estimate', 'Downloads copy, conflict protection and recovery without inference', 'safe memory failure and recovery', 'cancellation and admission', 'no provider credentials in local environment'], scope: 'simulated predictor/video; real inference/render measured separately' }, null, 2));
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { localFixture };
