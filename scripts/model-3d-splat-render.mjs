import { createSplatViewer } from './splat-viewer.mjs';

try {
  const config = await (await fetch('config')).json();
  const viewer = await createSplatViewer(document.body, 'model.splat', config.splatInfo, new AbortController().signal,
    { turntable: true, width: config.width, height: config.height });
  window.recordTurntable = async () => {
    const started = performance.now(), chunks = [];
    const encoderConfig = { codec: 'avc1.420028', width: config.width, height: config.height, bitrate: 12000000,
      framerate: config.fps, latencyMode: 'realtime', avc: { format: 'annexb' } };
    if (!window.VideoEncoder || !(await VideoEncoder.isConfigSupported(encoderConfig)).supported) throw Error('RECORDING_UNAVAILABLE');
    let failure, encoded = 0;
    const encoder = new VideoEncoder({ output: chunk => {
      const bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes); chunks.push(bytes); encoded++;
    }, error: error => { failure = error; } });
    encoder.configure(encoderConfig);
    for (let frame = 0; frame < config.frames; frame++) {
      viewer.renderAt(Math.PI * 2 * frame / config.frames);
      const image = new VideoFrame(viewer.canvas, { timestamp: Math.round(frame * 1000000 / config.fps), duration: Math.round(1000000 / config.fps) });
      encoder.encode(image, { keyFrame: frame % config.fps === 0 }); image.close();
      if (encoder.encodeQueueSize >= 4) await encoder.flush();
      if (failure) throw failure;
      if (frame % config.fps === 0) await fetch('progress', { method: 'POST', body: JSON.stringify({ frame }) });
    }
    await encoder.flush(); encoder.close();
    if (failure || encoded !== config.frames) throw Error('INCOMPLETE_ENCODING');
    const blob = new Blob(chunks, { type: 'video/h264' });
    const response = await fetch('upload', { method: 'POST', headers: { 'Content-Type': 'video/h264' }, body: blob });
    if (!response.ok) throw Error('VIDEO_UPLOAD_FAILED');
    await fetch('progress', { method: 'POST', body: JSON.stringify({ frame: config.frames }) });
    return { renderer: 'gaussian-splat-webgl', requestedFrames: config.frames, encodedFrames: encoded, format: 'h264-annexb', bytes: blob.size,
      elapsedSeconds: (performance.now() - started) / 1000, sourceGaussians: viewer.sourceGaussians,
      renderedGaussians: viewer.previewGaussians, graphics: viewer.graphics, rotationDegrees: 360, axis: 'Y', background: 'black' };
  };
  window.turntableReady = true;
} catch { window.turntableError = 'SPLAT_RENDER_SETUP_FAILED'; }
