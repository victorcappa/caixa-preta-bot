import { startAudienceMicrophoneMeter } from "./audienceMicrophoneMeter.js";

const SESSION_KEY = "__caixaPretaControllerMicrophone";

// One capture per private document. A quiet microphone is healthy; missing
// audio-clock messages, an ended track and an interrupted context are not.
export function createControllerMicrophone({ environment = window, startMeter = startAudienceMicrophoneMeter,
  now = () => performance.now() } = {}) {
  const statusListeners = new Set();
  const sampleListeners = new Set();
  const listeners = [];
  let generation = 0;
  let active = false;
  let timer;
  let displayTimer;
  let releaseTimer;
  let owners = 0;
  let meter;
  let lastSampleAt = 0;
  let mutedAt = null;
  let interruptedAt = null;
  let retryAt = 0;
  let retryDelay = 1000;
  let graphListeners = [];
  const displaySignature = () => JSON.stringify([environment.devicePixelRatio,
    ...["width", "height", "availWidth", "availHeight", "availLeft", "availTop"].map(key => environment.screen?.[key])]);
  let display = displaySignature();
  const session = { stream: null, context: null, source: null, analyser: null,
    request: null, status: "requesting", meterMode: null, start, stop, ensure,
    retain() {
      owners += 1;
      environment.clearTimeout(releaseTimer);
      start();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        owners -= 1;
        // React replaces private route owners in the same commit. Allow that
        // handoff; entering a public route with no owner must release capture.
        if (!owners) releaseTimer = environment.setTimeout(() => { if (!owners) stop(); }, 0);
      };
    },
    subscribeStatus(callback) { statusListeners.add(callback); callback(session.status); return () => statusListeners.delete(callback); },
    subscribeSamples(callback) { sampleListeners.add(callback); return () => sampleListeners.delete(callback); }
  };
  const track = () => session.stream?.getAudioTracks().find(item => item.readyState === "live");
  const setStatus = status => {
    if (session.status === status) return;
    session.status = status;
    for (const callback of statusListeners) callback(status);
  };
  function listen(target, event, callback, collection = listeners) {
    target?.addEventListener(event, callback);
    collection.push(() => target?.removeEventListener(event, callback));
  }
  function bounded(promise, ms) {
    let timeout;
    return Promise.race([promise, new Promise((_, reject) => {
      timeout = environment.setTimeout(() => reject(new Error("MICROPHONE_TIMEOUT")), ms);
    })]).finally(() => environment.clearTimeout(timeout));
  }
  function releaseGraph(releaseStream = false) {
    graphListeners.forEach(off => off());
    graphListeners = [];
    meter?.stop();
    meter = null;
    try { session.source?.disconnect(); } catch {}
    try { session.analyser?.disconnect(); } catch {}
    const previous = session.context;
    session.context = session.source = session.analyser = null;
    session.meterMode = null;
    if (previous && previous.state !== "closed") void previous.close().catch(() => {});
    if (releaseStream) {
      session.stream?.getTracks().forEach(item => item.stop());
      session.stream = null;
    }
  }
  function onSample(sample, token) {
    if (token !== generation || !active) return;
    lastSampleAt = now();
    if (!track() || track().muted || !track().enabled || session.context?.state !== "running") return;
    retryDelay = 1000;
    setStatus("ready");
    for (const callback of sampleListeners) callback(sample);
  }
  function recover() {
    if (!active || session.request || now() < retryAt || ["blocked", "insecure"].includes(session.status)) return;
    const input = track();
    if (input?.muted) mutedAt ??= now();
    else mutedAt = null;
    const stale = session.context?.state === "running" && now() - lastSampleAt > 3000;
    const muted = mutedAt !== null && now() - mutedAt > 3000;
    if (session.context && session.context.state !== "running") interruptedAt ??= now();
    else interruptedAt = null;
    const interrupted = interruptedAt !== null && now() - interruptedAt > 3000;
    if (stale || muted || interrupted || input?.enabled === false) void ensure({ reconnect: true });
    else void ensure();
  }
  function start() {
    if (active) return stop;
    active = true;
    const gesture = () => {
      if (session.status !== "ready" && session.status !== "blocked") void ensure({ gesture: true });
    };
    const recoverDisplay = () => {
      const next = displaySignature();
      const changed = next !== display;
      display = next;
      if (changed && session.status !== "blocked") void ensure({ reconnect: true });
      else recover();
    };
    listen(environment, "pointerdown", gesture);
    listen(environment, "keydown", gesture);
    listen(environment, "focus", recoverDisplay);
    listen(environment, "pageshow", recoverDisplay);
    listen(environment.document, "visibilitychange", recoverDisplay);
    // Safari can leave a live, unmuted track delivering only zeros when the
    // system's default audio route changes. Reopen it on the actual device event.
    listen(environment.navigator.mediaDevices, "devicechange", () => {
      if (session.status !== "blocked") void ensure({ reconnect: true });
    });
    listen(environment, "resize", () => {
      environment.clearTimeout(displayTimer);
      displayTimer = environment.setTimeout(recoverDisplay, 350);
    });
    listen(environment, "pagehide", event => { if (!event.persisted) stop(); });
    timer = environment.setInterval(recover, 1000);
    void ensure();
    return stop;
  }
  function stop() {
    active = false;
    generation += 1;
    environment.clearInterval(timer);
    environment.clearTimeout(displayTimer);
    environment.clearTimeout(releaseTimer);
    listeners.splice(0).forEach(off => off());
    releaseGraph(true);
    session.request = null;
    setStatus("unavailable");
  }
  function ensure({ reconnect = false, gesture = false } = {}) {
    if (!active) return Promise.resolve(false);
    if (session.request && !reconnect) return session.request;
    if (!gesture && !reconnect && ["blocked", "insecure"].includes(session.status)) return Promise.resolve(false);
    if (!environment.navigator.mediaDevices?.getUserMedia) {
      setStatus(environment.isSecureContext ? "unavailable" : "insecure");
      return Promise.resolve(false);
    }
    const token = ++generation;
    // Reuse a healthy graph, including after switching private controller routes.
    if (!reconnect && track() && session.context && session.context.state !== "closed" && meter) {
      generation -= 1;
      if (track().muted || !track().enabled) setStatus("recovering");
      if (session.context.state === "running") return Promise.resolve(session.status === "ready");
      setStatus("suspended");
      // resume() is invoked before any await to preserve Safari's user gesture.
      const context = session.context;
      const request = bounded(context.resume(), 1500).then(() => context.state === "running")
        .catch(() => false).finally(() => { if (session.request === request) session.request = null; });
      session.request = request;
      return request;
    }
    releaseGraph(reconnect || !track());
    setStatus(reconnect ? "recovering" : "requesting");
    lastSampleAt = now();
    mutedAt = null;
    interruptedAt = null;
    let context;
    try {
      const AudioContext = environment.AudioContext || environment.webkitAudioContext;
      context = new AudioContext();
      session.context = context;
      if (context.state !== "running") void context.resume().catch(() => {});
    } catch {
      setStatus("unavailable");
      retryAt = now() + 15000;
      return Promise.resolve(false);
    }
    const request = Promise.resolve().then(async () => {
      try {
        if (!track()) {
          const media = environment.navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          // getUserMedia cannot be aborted. Dispose a late result after timeout,
          // navigation or another reconnect instead of leaking a second capture.
          const guarded = Promise.resolve(media).then(stream => {
            if (token !== generation || !active) { stream.getTracks().forEach(item => item.stop()); return null; }
            return stream;
          });
          const stream = await bounded(guarded, 10000);
          if (token !== generation || !active) return false;
          session.stream = stream;
        }
        if (token !== generation || !active) return false;
        if (!track()) throw new Error("MICROPHONE_ENDED");
        session.source = context.createMediaStreamSource(session.stream);
        session.analyser = context.createAnalyser();
        session.analyser.fftSize = 1024;
        session.analyser.smoothingTimeConstant = 0.82;
        session.source.connect(session.analyser);
        const readyMeter = await bounded(startMeter({ context, source: session.source, analyser: session.analyser,
          onSample: sample => onSample(sample, token) }).then(result => {
          if (token !== generation || !active) { result.stop(); return null; }
          return result;
        }), 5000);
        if (token !== generation || !active || !readyMeter) return false;
        meter = readyMeter;
        session.meterMode = meter.mode;
        listen(context, "statechange", () => {
          if (context.state !== "running") setStatus(context.state === "closed" ? "recovering" : "suspended");
          recover();
        }, graphListeners);
        for (const input of session.stream.getAudioTracks()) {
          listen(input, "ended", () => { setStatus("recovering"); recover(); }, graphListeners);
          listen(input, "mute", () => { mutedAt = now(); setStatus("recovering"); }, graphListeners);
          listen(input, "unmute", recover, graphListeners);
        }
        setStatus(context.state === "running" ? "recovering" : "suspended");
        return true;
      } catch (error) {
        if (token !== generation) return false;
        generation += 1;
        releaseGraph(true);
        setStatus(error?.name === "NotAllowedError" ? "blocked" : "unavailable");
        retryAt = now() + retryDelay;
        retryDelay = Math.min(15000, retryDelay * 2);
        return false;
      } finally {
        if (session.request === request) session.request = null;
      }
    });
    session.request = request;
    return request;
  }
  return session;
}

export function controllerMicrophoneSession() {
  if (typeof window === "undefined") return null;
  const previous = window[SESSION_KEY];
  if (previous && typeof previous.retain !== "function") {
    // Development hot reload may retain the old component-owned session.
    const releasePrevious = () => {
      previous.stream?.getTracks().forEach(track => track.stop());
      try { previous.source?.disconnect(); } catch {}
      if (previous.context?.state !== "closed") void previous.context?.close().catch(() => {});
    };
    releasePrevious();
    void previous.request?.then(releasePrevious, releasePrevious);
    window[SESSION_KEY] = null;
  }
  return window[SESSION_KEY] ||= createControllerMicrophone();
}

export function reconnectControllerMicrophone() {
  return controllerMicrophoneSession()?.ensure({ reconnect: true, gesture: true });
}
