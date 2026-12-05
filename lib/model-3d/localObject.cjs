const fs = require('node:fs/promises');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const sharp = require('./localSharp.cjs');
const store = require('./store.cjs');
const exec = promisify(execFile);
const root = () => path.resolve(process.env.CAIXA_PRETA_OBJECT_DIR || '.runtime/model-3d-local/object');
const python = () => process.env.CAIXA_PRETA_OBJECT_PYTHON || path.join(root(), 'venv/bin/python');
const script = () => path.resolve('scripts/model-3d-object.py');
function environment() {
  // Reuse the minimal offline allowlist, with separate caches for the object engine.
  return { ...sharp.environment(), PYTHONDONTWRITEBYTECODE: '1', U2NET_HOME: path.join(root(), 'rembg'),
    HF_HOME: path.join(root(), 'cache/huggingface'), TORCH_HOME: path.join(root(), 'cache/torch'),
    NUMBA_CACHE_DIR: path.join(root(), 'cache/numba'), MPLCONFIGDIR: path.join(root(), 'cache/matplotlib') };
}
function estimateFor(tasks, device, host = sharp.hardware()) {
  const samples = tasks.filter(t => t.engine === 'object-local' && t.status === 'done' && t.localDevice === device &&
    t.hardware?.cpu === host.cpu && t.fullPipeline && t.splatInfo?.profile === 'object-surface-v1' &&
    t.savedToDownloads && t.durationSeconds > 0).slice(0, 8).map(t => t.durationSeconds).sort((a, b) => a - b);
  const middle = Math.floor(samples.length / 2), median = samples.length ? (samples[middle] + samples[Math.floor((samples.length - 1) / 2)]) / 2 : null;
  return { minSeconds: median ? Math.max(1, Math.round(median * .7)) : device === 'mps' ? 120 : 300,
    maxSeconds: median ? Math.ceil(median * 1.8) : device === 'mps' ? 600 : 1500,
    basis: samples.length ? 'measured' : 'provisional', samples: samples.length, device, hardware: host };
}
let cached;
async function diagnostics() {
  let probe;
  if (cached?.root === root() && Date.now() - cached.at < 20000) probe = cached.probe;
  else {
    try {
      await fs.access(path.join(root(), 'installation.json'));
      const { stdout } = await exec(python(), [script(), '--root', root(), '--diagnose'], { env: environment(), timeout: 45000, maxBuffer: 10000 });
      probe = JSON.parse(stdout); cached = { at: Date.now(), root: root(), probe };
    } catch { probe = { ready: false }; }
  }
  const host = sharp.hardware();
  const checks = [
    { label: 'Este computador', ok: process.platform === 'darwin', message: `${host.cpu} · ${host.memoryGiB} GB de memória` },
    { label: 'Objeto 360° local', ok: Boolean(probe.ready), message: probe.ready ?
      `Pronto · TripoSR · ${probe.device === 'mps' ? 'GPU Apple / Metal' : 'CPU'} · uma foto, volume e verso estimados` :
      'Instale uma vez: npm run modelo-3d:object:setup. Depois, verifique novamente.' },
    ...await sharp.runtimeChecks(environment()),
  ];
  return { ready: checks.every(check => check.ok), engine: 'object-local',
    estimate: estimateFor(await store.list(), probe.device || 'mps', host), checks };
}
module.exports = { root, python, script, environment, estimateFor, diagnostics };
