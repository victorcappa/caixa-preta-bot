const fs = require('node:fs/promises');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const store = require('./store.cjs');
const { recordTurntable } = require('./browserRender.cjs');
const sharp = require('./localSharp.cjs');
const exec = promisify(execFile);
const profile = 'splat-turntable-360-v1';
async function probe(target) {
  const { stdout } = await exec(process.env.CAIXA_PRETA_FFPROBE_BIN || 'ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', target], { env: sharp.environment(), timeout: 30000 });
  return JSON.parse(stdout);
}
function valid(report) {
  const video = report.streams?.find(s => s.codec_type === 'video');
  return video?.codec_name === 'h264' && video.pix_fmt === 'yuv420p' && video.width === 1920 && video.height === 1080 &&
    Number(video.nb_read_frames || video.nb_frames) === 600 && video.r_frame_rate === '30/1' && Math.abs(Number(report.format?.duration) - 20) < .05 &&
    !report.streams.some(s => s.codec_type === 'audio');
}
async function renderVideo(task, { record = recordTurntable, cancelled = async () => false } = {}) {
  const id = task.id, output = store.file(id, 'loop.mp4'), capture = store.file(id, 'splat.capture');
  const infoPath = store.file(id, 'splat-video-info.json');
  const previous = await fs.readFile(infoPath, 'utf8').then(JSON.parse).catch(() => null);
  if (previous?.profile === profile && valid(await probe(output).catch(() => ({})))) {
    task.videoReady = true; task.videoProfile = profile; return;
  }
  task.status = 'rendering'; task.detail = 'Renderizando giro de 360° · fundo preto'; task.frame = 0; await store.save(task);
  const recording = await record({ input: store.file(id, 'model.splat'), output: capture, representation: 'splat',
    splatInfo: task.splatInfo, width: 1920, height: 1080, fps: 30, frames: 600 }, {
    cancelled, progress: async frame => { task.frame = frame; await store.save(task); },
  });
  await fs.writeFile(store.file(id, 'splat-capture-info.json'), JSON.stringify(recording, null, 2), { mode: 0o600 });
  if (await cancelled()) throw Error('CANCELLED');
  const recorded = await probe(capture), stream = recorded.streams?.find(s => s.codec_type === 'video');
  if (Number(stream?.nb_read_frames || stream?.nb_frames) !== 600) throw Error('LOCAL_SPLAT_VIDEO_FAILED');
  task.status = 'encoding'; task.detail = 'Montando MP4 de 20 segundos'; await store.save(task);
  const copy = stream.codec_name === 'h264' && stream.pix_fmt === 'yuv420p' && stream.has_b_frames === 0;
  const codec = copy ? ['-c:v', 'copy', '-bsf:v', 'setts=pts=N:dts=N:duration=1:time_base=1/30', '-video_track_timescale', '30000', '-r', '30'] :
    ['-vf', 'setpts=N/(30*TB)', '-r', '30', '-frames:v', '600', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p'];
  const partial = store.file(id, 'loop.partial.mp4');
  await exec(process.env.CAIXA_PRETA_FFMPEG_BIN || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
    ...(recording.format === 'h264-annexb' ? ['-framerate', '30'] : []), '-i', capture,
    ...codec, '-an', '-movflags', '+faststart', partial], { env: sharp.environment(), timeout: 10 * 60000 });
  if (await cancelled()) throw Error('CANCELLED');
  const report = await probe(partial); if (!valid(report)) throw Error('LOCAL_SPLAT_VIDEO_FAILED');
  await fs.rename(partial, output);
  await fs.writeFile(infoPath, JSON.stringify({ profile, recording, report }, null, 2), { mode: 0o600 });
  await fs.rm(capture, { force: true });
  task.videoReady = true; task.videoProfile = profile; task.frame = 600;
}
module.exports = { renderVideo, valid, profile };
