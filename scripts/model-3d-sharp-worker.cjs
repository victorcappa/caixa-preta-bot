const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');
const store = require('../lib/model-3d/store.cjs');
const sharp = require('../lib/model-3d/localSharp.cjs');
const object = require('../lib/model-3d/localObject.cjs');
const { renderVideo } = require('../lib/model-3d/splatVideo.cjs');
const downloads = require('../lib/model-3d/downloads.cjs');
const exists = file => fs.access(file).then(() => true, () => false);

async function main(id) {
  const release = await store.claim(id);
  if (!release) return;
  const task = await store.read(id);
  let updates = Promise.resolve();
  const save = () => { updates = updates.then(() => store.save(task)); return updates; };
  const cancelled = () => exists(store.file(id, 'cancel'));
  try {
    if (!['sharp-local', 'object-local'].includes(task.engine)) throw Error('INVALID_OPTIONS');
    const local = task.engine === 'object-local' ? object : sharp;
    if (await cancelled()) throw Error('CANCELLED');
    task.startedAt = new Date().toISOString(); task.durationSeconds = null; task.hardware = sharp.hardware(); task.error = null;
    task.fullPipeline = !task.splatReady;
    if (!task.splatReady) {
      task.status = 'generating'; task.detail = 'LOADING LOCAL MODEL'; task.error = null;
      await save();
      await new Promise((resolve, reject) => {
        const child = spawn(local.python(), [local.script(), '--input', store.file(id, 'input'), '--output', store.directory(id),
          ...(task.engine === 'object-local' ? ['--root', object.root()] : ['--checkpoint', sharp.checkpoint()])],
        { env: local.environment(), stdio: ['ignore', 'pipe', 'ignore'] });
        let buffer = '', failure, stopping = false, killTimer, polling = false;
        const stop = code => {
          if (stopping) return;
          stopping = true; failure = code; child.kill('SIGTERM');
          killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
        };
        const timeout = setTimeout(() => stop('LOCAL_SPLAT_TIMEOUT'), 30 * 60000);
        const timer = setInterval(async () => {
          if (polling) return;
          polling = true;
          try { if (await cancelled()) stop('CANCELLED'); else await save(); }
          catch { stop('LOCAL_STORAGE_FAILED'); }
          finally { polling = false; }
        }, 1000);
        function cleanup() { clearInterval(timer); clearTimeout(timeout); clearTimeout(killTimer); }
        child.stdout.on('data', data => {
          buffer = (buffer + data).slice(-16000);
          const lines = buffer.split('\n'); buffer = lines.pop();
          for (const line of lines) {
            if (!/^CP3D_(SHARP|LOCAL):/.test(line)) continue;
            try {
              const event = JSON.parse(line.slice(11));
              if (['LOCAL_SPLAT_FAILED', 'LOCAL_SPLAT_OUT_OF_MEMORY', 'IMAGE_DIMENSIONS_TOO_LARGE', 'LOCAL_OBJECT_UNAVAILABLE',
                'LOCAL_OBJECT_BACKGROUND_FAILED', 'LOCAL_OBJECT_SURFACE_INVALID'].includes(event.error)) failure = event.error;
              if (['LOADING LOCAL MODEL', 'PREPROCESSING', 'GENERATING LOCAL SPLAT', 'EXPORTING LOCAL SPLAT', 'DONE',
                'LOADING OBJECT MODEL', 'GENERATING OBJECT VOLUME', 'EXTRACTING OBJECT SURFACE'].includes(event.stage)) task.detail = event.stage;
              if (['mps', 'cpu'].includes(event.device)) task.localDevice = event.device;
              save();
            } catch { failure = 'LOCAL_SPLAT_FAILED'; }
          }
        });
        child.once('error', () => { cleanup(); reject(Error('LOCAL_SPLAT_UNAVAILABLE')); });
        child.once('exit', code => { cleanup(); code === 0 && !stopping ? resolve() : reject(Error(failure || 'LOCAL_SPLAT_FAILED')); });
      });
      await updates;
      if (await cancelled()) throw Error('CANCELLED');
      const info = JSON.parse(await fs.readFile(store.file(id, 'splat-info.json'), 'utf8'));
      const model = await fs.stat(store.file(id, 'model.ply')), splat = await fs.stat(store.file(id, 'model.splat'));
      if (!(info.count > 0) || splat.size !== info.count * 32 || model.size < 100) throw Error('LOCAL_SPLAT_FAILED');
      if (task.engine === 'object-local') {
        const glb = await fs.open(store.file(id, 'model.glb'), 'r');
        try {
          const header = Buffer.alloc(12); await glb.read(header, 0, 12, 0);
          const size = (await glb.stat()).size;
          if (info.geometryMode !== 'estimated-object' || !info.geometry?.watertight ||
            header.toString('utf8', 0, 4) !== 'glTF' || header.readUInt32LE(4) !== 2 || header.readUInt32LE(8) !== size) throw Error('LOCAL_OBJECT_SURFACE_INVALID');
        } finally { await glb.close(); }
        task.modelReady = true;
      }
      task.splatReady = true; task.localDevice = info.device; task.splatInfo = info;
      task.inferenceDurationSeconds = (Date.now() - Date.parse(task.startedAt)) / 1000;
      await save();
    }
    await renderVideo(task, { cancelled });
    if (await cancelled()) throw Error('CANCELLED');
    task.status = 'saving'; task.detail = 'Salvando MP4 na pasta Downloads'; await save();
    try { task.downloadName = await downloads.saveVideo(task, store.file(id, 'loop.mp4')); task.savedToDownloads = true; }
    catch { throw Error('DOWNLOADS_SAVE_FAILED'); }
    task.durationSeconds = Math.round((Date.now() - Date.parse(task.startedAt)) / 10) / 100;
    task.finishedAt = new Date().toISOString(); task.status = 'done'; task.detail = 'Modelo e vídeo 360° prontos · MP4 salvo em Downloads';
    await save();
  } catch (error) {
    await updates;
    const safe = new Set(['CANCELLED', 'INVALID_OPTIONS', 'LOCAL_STORAGE_FAILED', 'LOCAL_SPLAT_UNAVAILABLE', 'LOCAL_SPLAT_TIMEOUT',
      'LOCAL_SPLAT_FAILED', 'LOCAL_SPLAT_OUT_OF_MEMORY', 'IMAGE_DIMENSIONS_TOO_LARGE', 'LOCAL_SPLAT_VIDEO_FAILED', 'DOWNLOADS_SAVE_FAILED']);
    for (const code of ['LOCAL_OBJECT_UNAVAILABLE', 'LOCAL_OBJECT_BACKGROUND_FAILED', 'LOCAL_OBJECT_SURFACE_INVALID']) safe.add(code);
    task.error = safe.has(error.message) ? error.message : task.splatReady ? 'LOCAL_SPLAT_VIDEO_FAILED' : 'LOCAL_SPLAT_FAILED';
    task.status = task.error === 'CANCELLED' ? 'cancelled' : 'failed';
    if (task.status === 'cancelled') task.error = null;
    task.detail = task.status === 'cancelled' ? 'Conversão local cancelada' : 'A conversão local parou';
    await save();
  } finally { await release(); }
}
if (require.main === module) main(store.validId(process.argv[2])).then(() => process.exit(0)).catch(() => process.exit(1));
module.exports = { main };
