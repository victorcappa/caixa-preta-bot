const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { fixture, waitFor } = require('./model-3d-test.cjs');
const store = require('../lib/model-3d/store.cjs');
const service = require('../lib/model-3d/service.cjs');
const object = require('../lib/model-3d/localObject.cjs');

async function objectFixture(output) {
  output ||= await fixture();
  const directory = path.join(output, 'object'); await fs.mkdir(directory);
  await fs.writeFile(path.join(directory, 'installation.json'), '{}');
  const python = path.join(directory, 'python');
  await fs.writeFile(python, `#!/usr/bin/env node
    const fs=require('node:fs'),path=require('node:path'),args=process.argv;
    if(args.includes('--diagnose')) {console.log(JSON.stringify({ready:true,device:'mps'}));process.exit(0)}
    const input=fs.readFileSync(args[args.indexOf('--input')+1],'utf8');
    console.log('CP3D_LOCAL:'+JSON.stringify({stage:'GENERATING OBJECT VOLUME',device:'mps'}));
    if(input==='failure') {console.log('CP3D_LOCAL:'+JSON.stringify({error:'LOCAL_OBJECT_SURFACE_INVALID'}));process.exit(1)}
    if(input==='slow')setTimeout(()=>{},60000);
    else {
      const dest=args[args.indexOf('--output')+1],n=1200,b=Buffer.alloc(n*32);
      for(let i=0;i<n;i++) {const k=i*32,a=i*.2; b.writeFloatLE(Math.cos(a)*.5,k);b.writeFloatLE((i%30-15)*.03,k+4);b.writeFloatLE(2.5+Math.sin(a)*.5,k+8);
        for(let j=0;j<3;j++)b.writeFloatLE(.025,k+12+j*4);b.set([180,50,40,253,255,128,128,128],k+24)}
      fs.writeFileSync(path.join(dest,'model.splat'),b);fs.writeFileSync(path.join(dest,'model.ply'),'ply\\n'+'fixture '.repeat(30));
      const glb=Buffer.alloc(20);glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(20,8);fs.writeFileSync(path.join(dest,'model.glb'),glb);
      fs.writeFileSync(path.join(dest,'splat-info.json'),JSON.stringify({count:n,fovY:40,aspect:1,depth:2.5,device:'mps',geometryMode:'estimated-object',profile:'object-surface-v1',geometry:{watertight:input!=='open'}}));
      fs.writeFileSync(path.join(dest,'predictor-runs'),String(Number(fs.existsSync(path.join(dest,'predictor-runs'))?fs.readFileSync(path.join(dest,'predictor-runs'),'utf8'):0)+1));
      fs.writeFileSync(path.join(dest,'loop.mp4'),'fixture MP4');fs.writeFileSync(path.join(dest,'splat-video-info.json'),JSON.stringify({profile:'splat-turntable-360-v1'}));
      console.log('CP3D_LOCAL:'+JSON.stringify({stage:'DONE',device:'mps'}));
    }
  `, { mode: 0o700 });
  process.env.CAIXA_PRETA_OBJECT_DIR = directory; process.env.CAIXA_PRETA_OBJECT_PYTHON = python;
  process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS = path.join(output, 'downloads');
  return output;
}
async function main() {
  const output = await objectFixture();
  process.env.OPENAI_API_KEY = 'must-not-be-inherited'; process.env.RUNPOD_API_KEY = 'also-private';
  assert(!JSON.stringify(object.environment()).includes('must-not-be-inherited'));
  assert(!JSON.stringify(object.environment()).includes('also-private'));
  assert.equal(object.environment().HF_HUB_OFFLINE, '1');
  await fs.mkdir(store.root(), { recursive: true }); await fs.writeFile(path.join(store.root(), 'provider-block.json'), '{}');
  process.env.CAIXA_PRETA_IMAGINAR_ROOT = path.join(output, 'not-installed');
  process.env.CAIXA_PRETA_SHARP_DIR = path.join(output, 'sharp-not-installed');
  assert((await object.diagnostics()).ready, 'object generation is independent of SHARP and cloud installation');
  const request = { id: randomUUID(), engine: 'object-local', name: 'objeto.png', mime: 'image/png', buffer: Buffer.from('image') };
  const created = await service.create(request);
  assert.equal((await service.create(request)).id, created.id);
  await assert.rejects(service.create({ ...request, engine: 'sharp-local' }), /REQUEST_CONFLICT/);
  const done = await waitFor(created.id, 'done'), view = await store.publicTask(done);
  assert(view.modelUrl && view.plyUrl && view.splatUrl && view.videoUrl);
  assert(view.splatInfo.geometry.watertight); assert.equal(view.splatInfo.geometryMode, 'estimated-object');
  assert(done.removeBackground); assert(view.savedToDownloads);
  assert.equal(await fs.readFile(path.join(process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS, view.downloadName), 'utf8'), 'fixture MP4');
  assert.equal((await object.diagnostics()).estimate.samples, 1);
  assert.equal(object.estimateFor([{ ...done, engine: 'sharp-local' }], 'mps', done.hardware).samples, 0);
  for (const input of ['failure', 'open']) {
    const task = await service.create({ ...request, id: randomUUID(), buffer: Buffer.from(input) });
    const failed = await waitFor(task.id, 'failed');
    assert.equal(failed.error, 'LOCAL_OBJECT_SURFACE_INVALID'); assert(!failed.splatReady && !failed.modelReady);
    assert((await store.publicTask(failed)).canResume);
  }
  const slow = await service.create({ ...request, id: randomUUID(), buffer: Buffer.from('slow') });
  await assert.rejects(service.create({ ...request, id: randomUUID() }), /TASK_ACTIVE/);
  await service.action(slow.id, 'cancel'); await waitFor(slow.id, 'cancelled');
  done.savedToDownloads = false; await store.save(done);
  assert((await store.publicTask(done)).canMakeVideo);
  await service.action(done.id, 'render-video'); await waitFor(done.id, 'done');
  assert.equal(await fs.readFile(store.file(done.id, 'predictor-runs'), 'utf8'), '1');
  console.log(JSON.stringify({ ok: true, output, scope: 'simulated generator/video; real generation validated separately', checks:
    ['closed-object metadata and GLB/SPLAT/PLY/MP4', 'reject open geometry', 'offline credential isolation', 'cloud/SHARP independence',
      'separate estimates and idempotency', 'shared admission and cancellation', 'video recovery without repeated generation'] }, null, 2));
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { objectFixture };
