const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const store = require('./store.cjs');
const downloads = require('./downloads.cjs');
const exec = promisify(execFile);
const root = () => path.resolve(process.env.CAIXA_PRETA_SHARP_DIR || '.runtime/model-3d-local/sharp');
const python = () => process.env.CAIXA_PRETA_SHARP_PYTHON || path.join(root(), 'venv/bin/python');
const checkpoint = () => path.join(root(), 'sharp_2572gikvuh.pt');
const script = () => path.resolve('scripts/model-3d-sharp.py');
function environment() {
  const env = {};
  for (const key of ['PATH', 'HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'SYSTEMROOT']) if (process.env[key]) env[key] = process.env[key];
  return { ...env, HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', PYTORCH_ENABLE_MPS_FALLBACK: '1',
    OMP_NUM_THREADS: '4', MPLCONFIGDIR: path.join(root(), 'matplotlib'), TORCH_HOME: path.join(root(), 'cache') };
}
function hardware() { return { cpu: os.cpus()[0]?.model || os.arch(), memoryGiB: Math.round(os.totalmem() / 2 ** 30) }; }
function estimateFor(tasks, device, host = hardware()) {
  const samples = tasks.filter(t => t.engine === 'sharp-local' && t.status === 'done' && t.localDevice === device &&
    t.hardware?.cpu === host.cpu && t.fullPipeline && t.videoProfile === 'splat-turntable-360-v1' && t.savedToDownloads && t.durationSeconds > 0).slice(0, 8).map(t => t.durationSeconds).sort((a, b) => a - b);
  const median = samples.length ? (samples[Math.floor(samples.length / 2)] + samples[Math.floor((samples.length - 1) / 2)]) / 2 : null;
  return { minSeconds: median ? Math.max(1, Math.round(median * .7)) : device === 'mps' ? 90 : 240,
    maxSeconds: median ? Math.ceil(median * 1.8) : device === 'mps' ? 360 : 1200,
    basis: samples.length ? 'measured' : 'provisional', samples: samples.length, device, hardware: host };
}
async function runtimeChecks(env = environment()) {
  const toolChecks = await Promise.all([['FFmpeg', process.env.CAIXA_PRETA_FFMPEG_BIN || 'ffmpeg'], ['FFprobe', process.env.CAIXA_PRETA_FFPROBE_BIN || 'ffprobe']].map(async ([label, bin]) =>
    ({ label, ok: await exec(bin, ['-version'], { env, timeout: 5000 }).then(() => true, () => false) })));
  const chromium = require('playwright').chromium;
  const browserReady = await fs.access(chromium.executablePath()).then(() => true, () => false);
  const downloadReady = await fs.access(downloads.directory(), fs.constants.W_OK).then(() => true,
    error => error.code === 'ENOENT' ? fs.access(path.dirname(downloads.directory()), fs.constants.W_OK).then(() => true, () => false) : false);
  return [...toolChecks, { label: 'Renderizador de vídeo', ok: browserReady, message: browserReady ? 'Chromium local · vídeo 360° em fundo preto' : 'Instale: npx playwright install chromium' },
    { label: 'Downloads', ok: downloadReady, message: downloadReady ? 'MP4 salvo automaticamente ao concluir.' : 'Sem permissão de escrita na pasta Downloads do servidor.' }];
}
let cached;
async function diagnostics() {
  let probe;
  if (cached && Date.now() - cached.at < 20000) probe = cached.probe;
  else {
    try {
      await fs.access(checkpoint());
      const { stdout } = await exec(python(), [script(), '--diagnose'], { env: environment(), timeout: 45000, maxBuffer: 10000 });
      probe = JSON.parse(stdout); cached = { at: Date.now(), probe };
    } catch { probe = { ready: false }; }
  }
  const host = hardware();
  const estimate = estimateFor(await store.list(), probe.device || 'mps', host);
  const checks = [
    { label: 'Este computador', ok: process.platform === 'darwin', message: `${host.cpu} · ${host.memoryGiB} GB de memória` },
    { label: 'SHARP local', ok: Boolean(probe.ready), message: probe.ready ? `Pronto · ${probe.device === 'mps' ? 'GPU Apple / Metal' : 'CPU'} · processamento local, sem RunPod` :
      'Instale uma vez no servidor: python3.13 scripts/model-3d-sharp-setup.py. Depois, verifique novamente.' },
    ...await runtimeChecks(),
  ];
  return { ready: checks.every(check => check.ok), engine: 'sharp-local', estimate, checks };
}
module.exports = { root, python, checkpoint, script, environment, hardware, estimateFor, diagnostics, runtimeChecks };
