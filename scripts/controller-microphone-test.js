import assert from "node:assert/strict";
import { createControllerMicrophone, controllerMicrophoneSession } from "../lib/controllerMicrophone.js";

const flush = async () => { for (let i = 0; i < 16; i += 1) await Promise.resolve(); };
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function fixture({ getUserMedia, startMeter } = {}) {
  let clock = 0;
  let nextTimer = 0;
  let requests = 0;
  const timers = new Map();
  const streams = [];
  const contexts = [];
  const meters = [];
  const environment = new EventTarget();
  const mediaDevices = new EventTarget();
  const document = new EventTarget();
  class Input extends EventTarget {
    readyState = "live";
    enabled = true;
    muted = false;
    stops = 0;
    stop() { this.readyState = "ended"; this.stops += 1; }
    end() { this.readyState = "ended"; this.dispatchEvent(new Event("ended")); }
    mute(value) { this.muted = value; this.dispatchEvent(new Event(value ? "mute" : "unmute")); }
  }
  function stream() {
    const input = new Input();
    const media = { input, getTracks: () => [input], getAudioTracks: () => [input] };
    streams.push(media);
    return media;
  }
  class Context extends EventTarget {
    state = "running";
    closes = 0;
    resumes = 0;
    resumeMode = "normal";
    constructor() { super(); contexts.push(this); }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return { disconnect() {} }; }
    setState(value) { this.state = value; this.dispatchEvent(new Event("statechange")); }
    resume() {
      this.resumes += 1;
      if (this.resumeMode === "hang") return new Promise(() => {});
      if (this.state === "closed") return Promise.reject(new Error("closed"));
      this.setState("running");
      return Promise.resolve();
    }
    close() { this.closes += 1; this.setState("closed"); return Promise.resolve(); }
  }
  function schedule(callback, delay, repeat) {
    const id = ++nextTimer;
    timers.set(id, { callback, at: clock + delay, repeat });
    return id;
  }
  Object.assign(environment, {
    navigator: { mediaDevices }, document, AudioContext: Context, isSecureContext: true,
    devicePixelRatio: 1,
    screen: { width: 1920, height: 1080, availWidth: 1920, availHeight: 1040, availLeft: 0, availTop: 0 },
    setTimeout: (callback, delay) => schedule(callback, delay, 0),
    clearTimeout: id => timers.delete(id),
    setInterval: (callback, delay) => schedule(callback, delay, delay),
    clearInterval: id => timers.delete(id)
  });
  mediaDevices.getUserMedia = constraints => {
    requests += 1;
    assert.deepEqual(constraints, { audio: true, video: false }, "capture stays private and audio only");
    return getUserMedia ? getUserMedia({ stream, requests }) : Promise.resolve(stream());
  };
  const meterFactory = async options => {
    const meter = { mode: "audio-worklet", stops: 0,
      emit: rms => options.onSample({ rms, elapsedMs: 50 }), stop() { this.stops += 1; } };
    meters.push(meter);
    return startMeter ? startMeter({ meter, options }) : meter;
  };
  const session = createControllerMicrophone({ environment, startMeter: meterFactory, now: () => clock });
  async function advance(ms) {
    const end = clock + ms;
    let iterations = 0;
    while (true) {
      const due = [...timers].filter(([, item]) => item.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      assert(iterations++ < 1000, "timers must settle");
      const [id, item] = due;
      clock = item.at;
      if (item.repeat) item.at += item.repeat;
      else timers.delete(id);
      item.callback();
      await flush();
    }
    clock = end;
    await flush();
  }
  async function start() { session.start(); await flush(); await session.ensure(); await flush(); }
  return { session, environment, mediaDevices, document, contexts, streams, meters, stream, advance, start,
    get requests() { return requests; }, get timerCount() { return timers.size; } };
}

{
  const f = fixture();
  const statuses = [];
  const samples = [];
  const offStatus = f.session.subscribeStatus(status => statuses.push(status));
  const offSamples = f.session.subscribeSamples(sample => samples.push(sample));
  assert.equal(await f.session.ensure(), false, "inactive document cannot capture");
  await f.start();
  f.meters[0].emit(0);
  assert.equal(f.session.status, "ready");
  for (let i = 0; i < 7; i += 1) {
    await f.advance(700);
    f.meters[0].emit(0);
  }
  assert.equal(f.requests, 1, "real silence with audio-clock samples must not restart the microphone");
  assert.equal(f.contexts.length, 1);
  await Promise.all([f.session.ensure(), f.session.ensure(), f.session.ensure()]);
  assert.equal(f.requests, 1, "healthy reconciliation reuses one capture");
  assert(samples.every(sample => sample.rms === 0));
  assert(statuses.includes("ready"));
  offStatus(); offSamples(); f.session.stop();
  assert.equal(f.streams[0].input.stops, 1);
  assert.equal(f.contexts[0].closes, 1);
  assert.equal(f.meters[0].stops, 1);
  assert.equal(f.timerCount, 0, "stop releases every watchdog and bounded request timer");
}

{
  const f = fixture();
  const releaseFirst = f.session.retain();
  await flush();
  await f.session.ensure();
  const captured = f.session.stream;
  const context = f.session.context;
  releaseFirst();
  const releaseNext = f.session.retain();
  await f.advance(0);
  assert.equal(f.session.stream, captured, "private route handoff keeps the same input");
  assert.equal(f.session.context, context, "private route handoff keeps the same context");
  assert.equal(f.requests, 1);
  assert.equal(captured.input.stops, 0);
  const releaseAdditional = f.session.retain();
  releaseNext();
  await f.advance(0);
  assert.equal(captured.input.stops, 0, "capture stays active while another private owner exists");
  releaseAdditional();
  releaseAdditional();
  await f.advance(0);
  assert.equal(captured.input.stops, 1, "entering a public route with zero owners releases the microphone");
  assert.equal(context.closes, 1);
  assert.equal(f.timerCount, 0);
}

{
  const f = fixture();
  await f.start();
  const old = f.contexts[0];
  old.setState("suspended");
  await flush();
  assert.equal(old.state, "running", "context suspension resumes without restarting the server");
  assert.equal(f.requests, 1);
  old.setState("closed");
  await flush();
  assert.notEqual(f.session.context, old, "closed contexts are rebuilt");
  assert.equal(f.requests, 1, "closed audio graph preserves a healthy capture");
  assert.equal(f.meters[0].stops, 1);
  f.streams[0].input.end();
  await flush();
  assert.equal(f.requests, 2, "ended device capture is reacquired");
  assert.equal(f.contexts[1].closes, 1, "replaced audio graphs are closed");
  let received = 0;
  f.session.subscribeSamples(() => received += 1);
  f.meters[0].emit(0.8);
  assert.equal(received, 0, "old graph callbacks cannot confirm sound after replacement");
  f.meters.at(-1).emit(0.1);
  assert.equal(received, 1);
  f.session.stop();
}

{
  const f = fixture();
  await f.start();
  f.meters[0].emit(0.2);
  await f.advance(4000);
  assert.equal(f.requests, 2, "a running context with no audio-clock messages is recovered");
  assert.equal(f.meters[0].stops, 1);
  assert.equal(f.streams[0].input.stops, 1);
  assert.equal(f.contexts[0].closes, 1);
  f.session.stop();
}

{
  const f = fixture();
  await f.start();
  let received = 0;
  f.session.subscribeSamples(() => received += 1);
  f.streams[0].input.mute(true);
  for (let i = 0; i < 5; i += 1) {
    f.meters[0].emit(0.9);
    await f.advance(800);
  }
  assert.equal(received, 0, "muted input cannot reuse stale loud samples");
  assert.equal(f.requests, 2, "persistent device mute is recovered even when worklet messages continue");
  f.session.stop();
}

{
  const f = fixture();
  await f.start();
  f.contexts[0].resumeMode = "hang";
  f.contexts[0].setState("suspended");
  await f.advance(6000);
  assert.equal(f.requests, 2, "a resume promise that never settles cannot block recovery forever");
  f.session.stop();
}

{
  const f = fixture();
  await f.start();
  f.meters[0].emit(0);
  const pagehide = new Event("pagehide");
  Object.defineProperty(pagehide, "persisted", { value: true });
  f.environment.dispatchEvent(pagehide);
  f.environment.dispatchEvent(new Event("pageshow"));
  f.document.dispatchEvent(new Event("visibilitychange"));
  await flush();
  assert.equal(f.requests, 1, "BFCache and visibility notifications preserve a healthy capture");
  assert.equal(f.streams[0].input.stops, 0);
  f.mediaDevices.dispatchEvent(new Event("devicechange"));
  await flush();
  assert.equal(f.requests, 2, "a changed device route reopens capture");
  assert.equal(f.streams[0].input.stops, 1);
  f.environment.dispatchEvent(new Event("pagehide"));
  assert.equal(f.streams[1].input.stops, 1, "unloading the private document releases capture");
  assert.equal(f.timerCount, 0);
}

{
  const f = fixture();
  await f.start();
  f.meters[0].emit(0);
  f.environment.innerWidth = 800;
  f.environment.dispatchEvent(new Event("resize"));
  await f.advance(350);
  assert.equal(f.requests, 1, "ordinary viewport resize preserves capture when display identity is unchanged");
  f.environment.screen.availLeft = 1920;
  f.environment.dispatchEvent(new Event("resize"));
  await f.advance(200);
  f.environment.dispatchEvent(new Event("resize"));
  await f.advance(349);
  assert.equal(f.requests, 1, "display recovery waits for the resize debounce");
  await f.advance(1);
  assert.equal(f.requests, 2, "moving to another display reopens a track even when it was live and unmuted");
  assert.equal(f.streams[0].input.stops, 1);
  f.environment.devicePixelRatio = 2;
  f.environment.dispatchEvent(new Event("focus"));
  await flush();
  assert.equal(f.requests, 3, "display scale changes are recovered when focus returns");
  f.session.stop();
}

{
  const pending = deferred();
  const f = fixture({ getUserMedia: () => pending.promise });
  f.session.start();
  await flush();
  await f.advance(10000);
  assert.equal(f.session.status, "unavailable", "an unresolved capture request has a finite timeout");
  const late = f.stream();
  pending.resolve(late);
  await flush();
  assert.equal(late.input.stops, 1, "capture arriving after timeout is disposed");
  assert.equal(f.session.stream, null);
  f.session.stop();
}

{
  const pending = deferred();
  const f = fixture({ getUserMedia: ({ stream, requests }) => requests === 1 ? pending.promise : Promise.resolve(stream()) });
  f.session.start();
  await flush();
  await f.session.ensure({ reconnect: true, gesture: true });
  assert.equal(f.requests, 2);
  const activeStream = f.session.stream;
  const late = f.stream();
  pending.resolve(late);
  await flush();
  assert.equal(late.input.stops, 1, "superseded capture results are disposed");
  assert.equal(f.session.stream, activeStream, "late result cannot replace the new input");
  f.session.stop();
}

{
  const pending = deferred();
  const f = fixture({ startMeter: () => pending.promise });
  f.session.start();
  await flush();
  f.session.stop();
  pending.resolve(f.meters[0]);
  await flush();
  assert.equal(f.meters[0].stops, 1, "meter created after document teardown is disposed");
  assert.equal(f.session.stream, null);
  assert.equal(f.timerCount, 0);
}

{
  const pending = deferred();
  let stopped = 0;
  let closed = 0;
  const previous = { stream: { getTracks: () => [{ stop() { stopped += 1; } }] },
    context: { state: "running", close() { this.state = "closed"; closed += 1; return Promise.resolve(); } },
    request: pending.promise };
  globalThis.window = { __caixaPretaControllerMicrophone: previous };
  const current = controllerMicrophoneSession();
  assert.equal(typeof current.retain, "function", "hot reload replaces a legacy component-owned session");
  assert.equal(stopped, 1);
  assert.equal(closed, 1);
  previous.stream = { getTracks: () => [{ stop() { stopped += 1; } }] };
  pending.resolve(true);
  await flush();
  assert.equal(stopped, 2, "legacy capture arriving after hot reload is also released");
  assert.equal(controllerMicrophoneSession(), current, "current shared service survives module reload");
  delete globalThis.window;
}

console.log("Controller microphone PASS: silent healthy capture, suspension/closed/ended recovery, stale graph/mute watchdog, BFCache/private leases, display-change debounce, finite timeouts, hot reload and late-result cleanup");
