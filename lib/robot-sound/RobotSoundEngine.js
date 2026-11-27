import {
  classifyRobotSoundCharacter,
  normalizeRobotSoundSettings,
  ROBOT_SOUND_DEFAULTS,
  ROBOT_SOUND_PRESETS
} from "./state.js";
import { TIMER_START_WHISTLE_DURATION_MS } from "../timerStartCue.js";

const MAX_ACTIVE_VOICES = 14;
const MIN_EVENT_GAP_MS = 11;
const AUDIO_RELAY_CHANNEL = "caixa-preta-robot-sound";
const AUDIO_RELAY_TTL_MS = 2600;
const SYSTEM95_STYLE = "system95";
const SYSTEM95_KEY_NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99];
const ATTENTION_REPEAT_DELAY_MS = 520;
const AUDIO_OPERATION_TIMEOUT_MS = 1200;

function settleAudioOperation(operation) {
  return new Promise(resolve => {
    let settled = false;
    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(result);
    };
    const timeout = setTimeout(() => finish(false), AUDIO_OPERATION_TIMEOUT_MS);
    // Invoke resume/close in the original user-gesture stack, before awaiting.
    try { Promise.resolve(operation()).then(() => finish(true), () => finish(false)); }
    catch { finish(false); }
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export class RobotSoundEngine {
  constructor() {
    this.context = null;
    this.masterGain = null;
    this.typingGain = null;
    this.effectsGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.settings = normalizeRobotSoundSettings(ROBOT_SOUND_DEFAULTS);
    this.globalVolume = 1;
    this.glitch = { active: false, intensity: 0, ghostTyping: false, sequence: 0 };
    this.activeSources = new Set();
    this.timers = new Set();
    this.thinking = false;
    this.lastTypingAt = 0;
    this.lastGlitchSequence = 0;
    this.sampleLayers = new Map();
    this.statusListeners = new Set();
    this.reconnectPromise = null;
    this.resumeAttempt = null;
    this.relayChannel = null;
    this.relayUsers = 0;
    this.relaySinkUsers = 0;
    this.relaySinkId = null;
    this.relaySinks = new Map();
    this.relayHeartbeat = null;
    this.lastRelaySinkAt = 0;
    this.thinkingRelayed = false;
  }

  get supported() {
    return typeof window !== "undefined" && Boolean(window.AudioContext || window.webkitAudioContext);
  }

  ensureContext() {
    if (!this.supported) return null;
    if (this.context && this.context.state !== "closed") return this.context;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const context = new AudioContextClass({ latencyHint: "interactive" });
    const masterGain = context.createGain();
    const typingGain = context.createGain();
    const effectsGain = context.createGain();
    const compressor = context.createDynamicsCompressor();

    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.08;
    typingGain.connect(masterGain);
    effectsGain.connect(masterGain);
    masterGain.connect(compressor);
    compressor.connect(context.destination);

    this.context = context;
    this.masterGain = masterGain;
    this.typingGain = typingGain;
    this.effectsGain = effectsGain;
    this.compressor = compressor;
    this.noiseBuffer = this.createNoiseBuffer(context);
    context.addEventListener?.("statechange", () => {
      if (this.context !== context) return;
      this.notifyStatus();
      if (context.state === "interrupted" && this.settings.enabled && document.visibilityState === "visible") {
        void this.resumeContext(context);
      }
    });
    this.applyGainSettings();
    this.notifyStatus();
    return context;
  }

  createNoiseBuffer(context) {
    const length = Math.ceil(context.sampleRate * 0.09);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  async resumeContext(context, { retry = false } = {}) {
    if (!context || context.state === "closed") return false;
    if (context.state === "running") {
      if (this.context === context) this.notifyStatus();
      return true;
    }
    if (!retry && this.resumeAttempt?.context === context) return this.resumeAttempt.promise;
    const attempt = { context, promise: null };
    attempt.promise = (async () => {
      await settleAudioOperation(() => context.resume());
      if (this.context !== context) return false;
      this.notifyStatus();
      return context.state === "running";
    })();
    this.resumeAttempt = attempt;
    try { return await attempt.promise; }
    finally { if (this.resumeAttempt === attempt) this.resumeAttempt = null; }
  }

  async unlock() {
    // A new gesture must retry even if an earlier autoplay-blocked resume is pending.
    return this.resumeContext(this.ensureContext(), { retry: true });
  }

  armAutoUnlock() {
    if (typeof window === "undefined") return () => {};
    const unlock = () => { void this.unlock(); };
    const recover = () => {
      if (document.visibilityState === "visible" && this.context?.state !== "running") {
        void this.unlock();
      }
    };
    const recoverOutput = () => {
      if (this.settings.enabled) void this.reconnectOutput();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("click", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("touchend", unlock, { passive: true });
    window.addEventListener("focus", recover);
    document.addEventListener("visibilitychange", recover);
    navigator.mediaDevices?.addEventListener?.("devicechange", recoverOutput);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("focus", recover);
      document.removeEventListener("visibilitychange", recover);
      navigator.mediaDevices?.removeEventListener?.("devicechange", recoverOutput);
    };
  }

  outputStatus() {
    if (!this.supported) return "UNSUPPORTED";
    if (!this.context) return "LOCKED";
    return `${this.context.state || "unknown"}`.toUpperCase();
  }

  subscribeStatus(listener) {
    if (typeof listener !== "function") return () => {};
    this.statusListeners.add(listener);
    listener(this.outputStatus());
    return () => this.statusListeners.delete(listener);
  }

  notifyStatus() {
    const status = this.outputStatus();
    for (const listener of this.statusListeners) listener(status);
    if (status === "RUNNING") this.announceRelaySink();
  }

  armAudioRelay({ sink = false } = {}) {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return () => {};
    this.relayUsers += 1;
    if (sink) this.relaySinkUsers += 1;

    if (!this.relayChannel) {
      this.relaySinkId ||= crypto.randomUUID();
      this.relayChannel = new BroadcastChannel(AUDIO_RELAY_CHANNEL);
      this.relayChannel.addEventListener("message", (event) => this.handleRelayMessage(event.data));
      this.relayChannel.postMessage({ type: "discover" });
      this.relayHeartbeat = window.setInterval(() => this.announceRelaySink(), 900);
    }
    this.announceRelaySink();

    return () => {
      this.relayUsers = Math.max(0, this.relayUsers - 1);
      if (sink) {
        this.relaySinkUsers = Math.max(0, this.relaySinkUsers - 1);
        if (this.relaySinkUsers === 0) {
          this.relayChannel?.postMessage({ type: "sink-offline", sinkId: this.relaySinkId });
        }
      }
      if (this.relayUsers > 0) return;
      window.clearInterval(this.relayHeartbeat);
      this.relayHeartbeat = null;
      this.relayChannel?.close();
      this.relayChannel = null;
      this.relaySinks.clear();
      this.lastRelaySinkAt = 0;
    };
  }

  announceRelaySink() {
    if (!this.relayChannel || this.relaySinkUsers < 1 || this.context?.state !== "running") return;
    this.relayChannel.postMessage({ type: "sink", sinkId: this.relaySinkId, sentAt: Date.now() });
  }

  handleRelayMessage(message = {}) {
    if (message.type === "discover") {
      this.announceRelaySink();
      return;
    }
    if (message.type === "sink") {
      if (!message.sinkId) return;
      this.relaySinks.set(message.sinkId, Date.now());
      this.lastRelaySinkAt = Date.now();
      return;
    }
    if (message.type === "sink-offline") {
      this.relaySinks.delete(message.sinkId);
      return;
    }
    if (
      message.type !== "play" ||
      message.targetSinkId !== this.relaySinkId ||
      this.relaySinkUsers < 1 ||
      this.context?.state !== "running"
    ) return;

    if (message.effect === "typing") this.typing(message.character, { force: message.force, localOnly: true, volumeScale: message.volumeScale });
    if (message.effect === "wake") this.wake({ localOnly: true });
    if (message.effect === "attention") this.attention({ localOnly: true });
    if (message.effect === "complete") this.complete({ localOnly: true });
    if (message.effect === "countdown") this.countdown(message.value, { localOnly: true });
    if (message.effect === "thinking-start") this.startThinking({ localOnly: true });
    if (message.effect === "thinking-stop") this.stopThinking({ localOnly: true });
    if (message.effect === "success") this.success({ localOnly: true });
    if (message.effect === "victory") this.victory({ localOnly: true });
    if (message.effect === "progress-advance") this.progressAdvance({ localOnly: true });
    if (message.effect === "error") this.error({ localOnly: true });
    if (message.effect === "glitch") this.glitchEffect({ localOnly: true, intensity: message.intensity });
    if (message.effect === "impact") this.impact({ localOnly: true });
    if (message.effect === "roulette-tick") this.rouletteTick(message.step, { localOnly: true });
    if (message.effect === "game-start") this.gameStart({ localOnly: true });
    if (message.effect === "game-over") this.gameOver({ localOnly: true });
    if (message.effect === "whistle") this.whistle({ localOnly: true });
    if (message.effect === "hangman-pulse") this.hangmanPulse(message.step, { localOnly: true });
    if (message.effect === "hangman-stop") this.stopHangmanMusic({ localOnly: true });
    if (message.effect === "stop-all") this.stopAll({ localOnly: true });
  }

  relayEffect(effect, detail = {}) {
    if (!this.relayChannel) return false;
    const now = Date.now();
    for (const [sinkId, seenAt] of this.relaySinks) {
      if (now - seenAt > AUDIO_RELAY_TTL_MS) this.relaySinks.delete(sinkId);
    }
    const targetSinkId = [...this.relaySinks.keys()].sort()[0];
    if (!targetSinkId) return false;
    this.relayChannel.postMessage({ type: "play", targetSinkId, effect, ...detail });
    return true;
  }

  async reconnectOutput() {
    if (!this.supported) {
      this.notifyStatus();
      return false;
    }
    if (this.reconnectPromise) return this.reconnectPromise;

    this.reconnectPromise = (async () => {
      const restartThinking = this.thinking;
      const restartGhostTyping = this.glitch.active && this.glitch.ghostTyping;
      const previousContext = this.context;
      this.stopAll();

      this.context = null;
      this.masterGain = null;
      this.typingGain = null;
      this.effectsGain = null;
      this.compressor = null;
      this.noiseBuffer = null;

      // Create/resume the replacement in the original click stack. Safari can
      // reject a new AudioContext when an awaited close() has already consumed
      // the transient user activation that triggered recovery.
      const closePromise = previousContext && previousContext.state !== "closed"
        ? settleAudioOperation(() => previousContext.close())
        : Promise.resolve();
      const context = this.ensureContext();
      const resumePromise = this.resumeContext(context, { retry: true });
      await Promise.all([closePromise, resumePromise]);
      this.applyGainSettings();
      if (restartThinking) this.startThinking();
      if (restartGhostTyping) this.scheduleGhostTyping();
      this.notifyStatus();
      return context?.state === "running";
    })();

    try {
      return await this.reconnectPromise;
    } finally {
      this.reconnectPromise = null;
    }
  }

  setSettings(settings = {}) {
    this.settings = normalizeRobotSoundSettings(settings, this.settings);
    this.applyGainSettings();
    if (!this.settings.enabled) this.stopAll();
  }

  setGlobalVolume(value = 1) {
    const numeric = Number(value);
    this.globalVolume = Number.isFinite(numeric) ? clamp(numeric, 0, 1) : 1;
    this.applyGainSettings();
  }

  applyGainSettings() {
    if (!this.context || !this.masterGain) return;
    const now = this.context.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.enabled ? this.settings.masterVolume * this.globalVolume : 0, now, 0.012);
    this.typingGain.gain.setTargetAtTime(this.settings.typingVolume, now, 0.012);
    this.effectsGain.gain.setTargetAtTime(0.72, now, 0.012);
  }

  setGlitch(glitch = {}) {
    const sequence = Number(glitch.sequence || 0);
    const intensity = clamp(Number(glitch.audio?.typingIntensity ?? glitch.params?.intensity ?? 0), 0, 1);
    const nextGlitch = {
      active: Boolean(glitch.active),
      intensity,
      ghostTyping: Boolean(glitch.audio?.ghostTyping),
      sequence
    };
    const changed = nextGlitch.active !== this.glitch.active ||
      nextGlitch.intensity !== this.glitch.intensity ||
      nextGlitch.ghostTyping !== this.glitch.ghostTyping ||
      nextGlitch.sequence !== this.glitch.sequence;

    if (!changed) return;

    const wasActive = this.glitch.active;
    this.glitch = nextGlitch;

    this.clearGhostTimers();
    if (this.glitch.active && this.glitch.ghostTyping) this.scheduleGhostTyping();
    if (this.glitch.active && (!wasActive || sequence !== this.lastGlitchSequence)) this.glitchEffect();
    this.lastGlitchSequence = sequence;
  }

  canPlay() {
    // Device/display interruptions can suspend an already unlocked output while
    // this window stays visible. Resume it; never queue or replay stale letters.
    if (this.settings.enabled && this.context && !["running", "closed"].includes(this.context.state)) {
      void this.resumeContext(this.context);
    }
    return Boolean(
      this.settings.enabled &&
      this.context &&
      this.context.state === "running" &&
      this.activeSources.size < MAX_ACTIVE_VOICES
    );
  }

  usesSystem95Style() {
    return this.settings.soundStyle === SYSTEM95_STYLE;
  }

  registerSampleLayer(eventName, player) {
    if (typeof player !== "function") {
      this.sampleLayers.delete(eventName);
      return;
    }
    this.sampleLayers.set(eventName, player);
  }

  playSampleLayer(eventName, detail = {}) {
    if (!this.settings.enabled) return;
    try { this.sampleLayers.get(eventName)?.(detail); } catch {}
  }

  trackSource(source, nodes = []) {
    this.activeSources.add(source);
    source.addEventListener("ended", () => {
      this.activeSources.delete(source);
      for (const node of [source, ...nodes]) {
        try { node.disconnect(); } catch {}
      }
    }, { once: true });
  }

  scheduleTimer(callback, delayMs, kind = "general") {
    const entry = { id: null, kind };
    entry.id = window.setTimeout(() => {
      this.timers.delete(entry);
      callback();
    }, delayMs);
    this.timers.add(entry);
    return entry;
  }

  clearGhostTimers() {
    for (const timer of [...this.timers]) {
      if (timer.kind === "ghost") {
        window.clearTimeout(timer.id);
        this.timers.delete(timer);
      }
    }
  }

  typing(character, { force = false, localOnly = false, volumeScale = 1 } = {}) {
    const levelScale = Number.isFinite(volumeScale) ? clamp(volumeScale, 0, 1) : 1;
    if (levelScale === 0) return;
    if (!localOnly && this.relayEffect("typing", { character, force, volumeScale: levelScale })) return;
    if (!this.canPlay()) return;
    const nowMs = performance.now();
    if (!force && nowMs - this.lastTypingAt < MIN_EVENT_GAP_MS) return;
    this.lastTypingAt = nowMs;

    const kind = classifyRobotSoundCharacter(character);
    if (kind === "space" && Math.random() < 0.82) return;
    if (Math.random() >= this.settings.typingFrequency) return;
    if (this.glitch.active && Math.random() < this.glitch.intensity * 0.1) return;

    const preset = ROBOT_SOUND_PRESETS[this.settings.preset] || ROBOT_SOUND_PRESETS.normal;
    const characterShape = {
      key: { pitch: 1, level: 1, duration: 1, noise: 1 },
      space: { pitch: 0.72, level: 0.18, duration: 0.72, noise: 0.5 },
      pause: { pitch: 0.8, level: 0.72, duration: 1.22, noise: 0.85 },
      period: { pitch: 0.56, level: 1.16, duration: 1.45, noise: 1.1 },
      emphasis: { pitch: 1.32, level: 1.02, duration: 1.18, noise: 0.9 },
      return: { pitch: 0.46, level: 1.08, duration: 1.75, noise: 1.18 }
    }[kind];
    const glitchPitch = this.glitch.active
      ? randomBetween(1 - this.glitch.intensity * 0.36, 1 + this.glitch.intensity * 0.42)
      : 1;

    if (this.usesSystem95Style()) {
      const characterCode = `${character || " "}`.codePointAt(0) || 0;
      const keyPitch = SYSTEM95_KEY_NOTES[characterCode % SYSTEM95_KEY_NOTES.length];
      const systemShape = {
        key: { pitch: keyPitch, level: 0.16, durationMs: 34 },
        space: { pitch: 329.63, level: 0.045, durationMs: 18 },
        pause: { pitch: 523.25, level: 0.13, durationMs: 42 },
        period: { pitch: 392, level: 0.18, durationMs: 54 },
        emphasis: { pitch: 783.99, level: 0.18, durationMs: 48 },
        return: { pitch: 293.66, level: 0.2, durationMs: 62 }
      }[kind];
      const pitchDirection = characterCode % 2 === 0 ? 0.75 : 1.25;
      this.computerBlip({
        pitch: systemShape.pitch * glitchPitch,
        toPitch: systemShape.pitch * pitchDirection * glitchPitch,
        durationMs: systemShape.durationMs,
        level: systemShape.level * levelScale,
        destination: this.typingGain
      });
      if (this.glitch.active && Math.random() < this.glitch.intensity * 0.22) {
        this.scheduleTimer(() => this.typing(character, { force: true, localOnly, volumeScale: levelScale }), randomBetween(11, 36), "glitch");
      }
      return;
    }

    this.click({
      pitch: preset.pitch * characterShape.pitch * glitchPitch,
      pitchVariation: preset.pitchVariation + (this.glitch.active ? this.glitch.intensity * 0.1 : 0),
      durationMs: preset.durationMs * characterShape.duration * randomBetween(0.86, 1.14),
      attackMs: preset.attackMs * randomBetween(0.72, 1.28),
      decayMs: preset.decayMs * characterShape.duration * randomBetween(0.82, 1.2),
      noise: preset.noise * characterShape.noise * randomBetween(0.82, 1.18),
      filterHz: preset.filterHz * randomBetween(0.82, 1.18),
      level: preset.level * characterShape.level * randomBetween(0.82, 1.1) * levelScale,
      destination: this.typingGain
    });

    if (this.glitch.active && Math.random() < this.glitch.intensity * 0.22) {
      this.scheduleTimer(() => this.typing(character, { force: true, localOnly, volumeScale: levelScale }), randomBetween(11, 36), "glitch");
    }
  }

  click(options) {
    if (!this.canPlay()) return;
    const context = this.context;
    const start = context.currentTime + 0.001;
    const duration = clamp(options.durationMs / 1000, 0.008, 0.09);
    const attack = clamp(options.attackMs / 1000, 0.0003, duration * 0.35);
    const decay = clamp(options.decayMs / 1000, attack + 0.002, duration);
    const level = clamp(options.level, 0.005, 0.72);

    const oscillator = context.createOscillator();
    const oscillatorGain = context.createGain();
    const noiseAmount = Math.max(0, Number(options.noise) || 0);
    const destination = options.destination || this.effectsGain;

    oscillator.type = "square";
    oscillator.frequency.value = options.pitch * this.settings.pitchScale * randomBetween(1 - options.pitchVariation, 1 + options.pitchVariation);
    oscillator.detune.setValueAtTime(randomBetween(-12, 12), start);
    oscillatorGain.gain.setValueAtTime(0.0001, start);
    oscillatorGain.gain.exponentialRampToValueAtTime(level, start + attack);
    oscillatorGain.gain.exponentialRampToValueAtTime(0.0001, start + decay);

    oscillator.connect(oscillatorGain).connect(destination);
    this.trackSource(oscillator, [oscillatorGain]);
    oscillator.start(start);
    oscillator.stop(start + duration);

    if (noiseAmount > 0) {
      const noise = context.createBufferSource();
      const noiseFilter = context.createBiquadFilter();
      const noiseGain = context.createGain();
      noise.buffer = this.noiseBuffer;
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.value = clamp(options.filterHz, 260, 9000);
      noiseFilter.Q.value = randomBetween(0.65, 1.5);
      noiseGain.gain.setValueAtTime(0.0001, start);
      noiseGain.gain.exponentialRampToValueAtTime(clamp(level * noiseAmount, 0.0002, 0.58), start + attack * 0.7);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + decay * 0.92);
      noise.connect(noiseFilter).connect(noiseGain).connect(destination);
      this.trackSource(noise, [noiseFilter, noiseGain]);
      noise.start(start);
      noise.stop(start + duration);
    }
  }

  computerBlip({ pitch, toPitch = pitch, durationMs = 34, level = 0.16, destination = this.typingGain }) {
    if (!this.canPlay()) return;
    const context = this.context;
    const start = context.currentTime + 0.001;
    const end = start + clamp(durationMs / 1000, 0.014, 0.08);
    const step = start + Math.min(0.018, (end - start) * 0.52);
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const pitchScale = this.settings.pitchScale;

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(pitch * pitchScale, start);
    oscillator.frequency.setValueAtTime(toPitch * pitchScale, step);
    filter.type = "lowpass";
    filter.frequency.value = 1900 * Math.min(1.25, pitchScale);
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.0015);
    gain.gain.setValueAtTime(level, Math.max(start + 0.0015, end - 0.005));
    gain.gain.linearRampToValueAtTime(0.0001, end);

    oscillator.connect(filter).connect(gain).connect(destination);
    this.trackSource(oscillator, [filter, gain]);
    oscillator.start(start);
    oscillator.stop(end + 0.002);
  }

  tone({ from, to = from, durationMs, level = 0.1, type = "sine" }) {
    if (!this.canPlay()) return;
    const context = this.context;
    const start = context.currentTime + 0.002;
    const end = start + durationMs / 1000;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from * this.settings.pitchScale, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to * this.settings.pitchScale), end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(this.effectsGain);
    this.trackSource(oscillator, [gain]);
    oscillator.start(start);
    oscillator.stop(end + 0.002);
  }

  system95Sequence(notes, { gapMs = 48, kind = "system95" } = {}) {
    for (const [index, note] of notes.entries()) {
      const play = () => this.tone({
        from: note.frequency,
        durationMs: note.durationMs || 42,
        level: note.level || 0.08,
        type: note.type || "square"
      });
      if (index === 0) play();
      else this.scheduleTimer(play, Number(note.delayMs) || index * gapMs, kind);
    }
  }

  wake({ localOnly = false } = {}) {
    this.stopThinking({ localOnly });
    if (!localOnly && this.relayEffect("wake")) return;
    this.playSampleLayer("wake");
    if (this.usesSystem95Style()) {
      this.system95Sequence([
        { frequency: 523.25, durationMs: 38, level: 0.075 },
        { frequency: 659.25, durationMs: 38, level: 0.075 },
        { frequency: 783.99, durationMs: 55, level: 0.09 }
      ], { gapMs: 44, kind: "wake" });
      return;
    }
    this.tone({ from: 170, to: 760, durationMs: 72, level: 0.075, type: "sawtooth" });
    this.scheduleTimer(() => this.click({ pitch: 1360, pitchVariation: 0.03, durationMs: 18, attackMs: 1, decayMs: 14, noise: 0.22, filterHz: 3800, level: 0.2 }), 34);
  }

  playAttentionPhrase() {
    this.playSampleLayer("attention");
    if (this.usesSystem95Style()) {
      this.system95Sequence([
        { frequency: 880, durationMs: 72, level: 0.13 },
        { frequency: 1174.66, durationMs: 92, level: 0.15 },
        { frequency: 880, durationMs: 72, level: 0.13 },
        { frequency: 1174.66, durationMs: 120, level: 0.17 }
      ], { gapMs: 92, kind: "attention" });
      return;
    }
    this.tone({ from: 520, to: 920, durationMs: 110, level: 0.12, type: "square" });
    this.scheduleTimer(() => {
      this.tone({ from: 620, to: 1120, durationMs: 140, level: 0.14, type: "square" });
    }, 150, "attention");
  }

  attention({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("attention")) return;
    this.playAttentionPhrase();
    this.scheduleTimer(() => this.playAttentionPhrase(), ATTENTION_REPEAT_DELAY_MS, "attention");
  }

  complete({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("complete")) return;
    if (!this.settings.completeEnabled) return;
    this.playSampleLayer("complete");
    if (this.usesSystem95Style()) {
      this.system95Sequence([
        { frequency: 783.99, durationMs: 28, level: 0.055 },
        { frequency: 1046.5, durationMs: 42, level: 0.065 }
      ], { gapMs: 32, kind: "complete" });
      return;
    }
    this.tone({ from: 540, to: 390, durationMs: 58, level: 0.045, type: "triangle" });
  }

  countdown(value, { localOnly = false } = {}) {
    const seconds = Math.max(0, Math.round(Number(value) || 0));
    if (!localOnly && this.relayEffect("countdown", { value: seconds })) return;
    if (!this.canPlay()) return;

    if (this.usesSystem95Style()) {
      this.playSampleLayer(seconds === 0 ? "countdownComplete" : "countdown", {
        value: seconds,
        urgency: seconds <= 3
      });
      if (seconds === 0) {
        this.system95Sequence([
          { frequency: 392, durationMs: 42, level: 0.1 },
          { frequency: 523.25, durationMs: 42, level: 0.1 },
          { frequency: 783.99, durationMs: 72, level: 0.12 }
        ], { gapMs: 46, kind: "countdown" });
      } else {
        const frequency = seconds <= 3 ? 880 + ((3 - seconds) * 146.5) : 659.25;
        this.click({ pitch: frequency, pitchVariation: 0, durationMs: 34, attackMs: 0.6, decayMs: 31, noise: 0, filterHz: 4200, level: seconds <= 3 ? 0.22 : 0.15 });
      }
      return;
    }

    if (seconds === 0) {
      this.playSampleLayer("countdownComplete");
      this.click({ pitch: 220, pitchVariation: 0.015, durationMs: 62, attackMs: 2, decayMs: 54, noise: 0.46, filterHz: 880, level: 0.34 });
      this.scheduleTimer(() => this.tone({ from: 440, to: 110, durationMs: 190, level: 0.12, type: "square" }), 22, "countdown");
      return;
    }

    const urgency = seconds <= 3 ? 1 : 0;
    this.playSampleLayer("countdown", { value: seconds, urgency: Boolean(urgency) });
    this.click({
      pitch: urgency ? 1180 + ((3 - seconds) * 150) : 820,
      pitchVariation: 0.012,
      durationMs: urgency ? 42 : 30,
      attackMs: 1,
      decayMs: urgency ? 35 : 24,
      noise: urgency ? 0.22 : 0.14,
      filterHz: urgency ? 3600 : 2500,
      level: urgency ? 0.3 : 0.2
    });
  }

  success({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("success")) return;
    this.playSampleLayer("success");
    if (this.usesSystem95Style()) {
      this.system95Sequence([
        { frequency: 523.25, durationMs: 34, level: 0.085 },
        { frequency: 659.25, durationMs: 34, level: 0.085 },
        { frequency: 783.99, durationMs: 34, level: 0.09 },
        { frequency: 1046.5, durationMs: 70, level: 0.11 }
      ], { gapMs: 38, kind: "success" });
      return;
    }
    this.click({ pitch: 620, pitchVariation: 0.025, durationMs: 42, attackMs: 2, decayMs: 35, noise: 0.38, filterHz: 1900, level: 0.32 });
    this.scheduleTimer(() => this.tone({ from: 310, to: 430, durationMs: 62, level: 0.07, type: "square" }), 24);
  }

  progressAdvance({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("progress-advance")) return;
    if (!this.canPlay()) return;
    this.tone({ from: 196, to: 1568, durationMs: 340, level: 0.055, type: "triangle" });
    this.system95Sequence([
      { frequency: 392, durationMs: 55 },
      { frequency: 523.25, durationMs: 55 },
      { frequency: 659.25, durationMs: 55 },
      { frequency: 783.99, durationMs: 60 },
      { frequency: 1046.5, durationMs: 140, level: 0.1 }
    ], { gapMs: 65, kind: "progress-advance" });
  }

  victory({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("victory")) return;
    if (!this.canPlay()) return;
    this.system95Sequence([
      { frequency: 523.25, durationMs: 90 },
      { frequency: 659.25, durationMs: 90 },
      { frequency: 783.99, durationMs: 90 },
      { frequency: 1046.5, durationMs: 200 },
      { frequency: 783.99, durationMs: 90, delayMs: 510 },
      { frequency: 1046.5, durationMs: 320, level: 0.12, delayMs: 630 },
      { frequency: 523.25, durationMs: 300, level: 0.065, type: "triangle", delayMs: 650 }
    ], { gapMs: 110, kind: "victory" });
  }

  error({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("error")) return;
    this.playSampleLayer("error");
    if (this.usesSystem95Style()) {
      this.system95Sequence([
        { frequency: 246.94, durationMs: 70, level: 0.12 },
        { frequency: 185, durationMs: 90, level: 0.13 }
      ], { gapMs: 76, kind: "error" });
      return;
    }
    this.tone({ from: 540, to: 105, durationMs: 105, level: 0.11, type: "sawtooth" });
    this.scheduleTimer(() => this.click({ pitch: 230, pitchVariation: 0.18, durationMs: 36, attackMs: 1, decayMs: 24, noise: 0.82, filterHz: 980, level: 0.28 }), 38);
  }

  glitchEffect({ localOnly = false, intensity = this.glitch.intensity } = {}) {
    if (!localOnly && this.relayEffect("glitch", { intensity })) return;
    if (!this.canPlay()) return;
    const normalizedIntensity = Math.max(0.3, Number(intensity) || 0.55);
    this.playSampleLayer("glitch", { intensity: normalizedIntensity });
    if (this.usesSystem95Style()) {
      const systemNotes = [1318.51, 659.25, 987.77, 329.63, 1174.66];
      for (let index = 0; index < 2 + Math.round(normalizedIntensity * 2); index += 1) {
        this.scheduleTimer(() => this.click({
          pitch: systemNotes[index % systemNotes.length], pitchVariation: 0, durationMs: 16,
          attackMs: 0.4, decayMs: 13, noise: 0, filterHz: 5200,
          level: 0.11 + normalizedIntensity * 0.08
        }), index * 22, "glitch");
      }
      return;
    }
    for (let index = 0; index < 2 + Math.round(normalizedIntensity * 2); index += 1) {
      this.scheduleTimer(() => this.click({
        pitch: randomBetween(180, 2100), pitchVariation: 0.2, durationMs: randomBetween(10, 34),
        attackMs: 0.6, decayMs: randomBetween(8, 26), noise: randomBetween(0.4, 1),
        filterHz: randomBetween(500, 5200), level: 0.16 + normalizedIntensity * 0.12
      }), index * randomBetween(12, 31), "glitch");
    }
  }

  impact({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("impact")) return;
    this.playSampleLayer("impact");
    if (this.usesSystem95Style()) {
      this.system95Sequence([
        { frequency: 110, durationMs: 62, level: 0.13, type: "square" },
        { frequency: 82.41, durationMs: 110, level: 0.14, type: "square" }
      ], { gapMs: 58, kind: "impact" });
      return;
    }
    this.tone({ from: 118, to: 46, durationMs: 180, level: 0.15, type: "sine" });
    this.click({ pitch: 94, pitchVariation: 0.02, durationMs: 58, attackMs: 2, decayMs: 52, noise: 0.55, filterHz: 520, level: 0.3 });
  }

  rouletteTick(step = 0, { localOnly = false } = {}) {
    const index = Math.max(0, Math.round(Number(step) || 0));
    if (!localOnly && this.relayEffect("roulette-tick", { step: index })) return;
    if (!this.canPlay()) return;
    const pitches = [523.25, 659.25, 783.99, 880];
    const pitch = pitches[index % pitches.length];
    if (this.usesSystem95Style()) {
      this.computerBlip({
        pitch,
        toPitch: pitch * 1.12,
        durationMs: 24,
        level: 0.105,
        destination: this.effectsGain
      });
      return;
    }
    this.click({
      pitch,
      pitchVariation: 0.018,
      durationMs: 22,
      attackMs: 0.6,
      decayMs: 18,
      noise: 0.12,
      filterHz: 3200,
      level: 0.16
    });
  }

  gameStart({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("game-start")) return;
    this.playSampleLayer("gameStart");
    this.system95Sequence([
      { frequency: 392, durationMs: 44, level: 0.075 },
      { frequency: 523.25, durationMs: 44, level: 0.085 },
      { frequency: 783.99, durationMs: 76, level: 0.1 }
    ], { gapMs: 52, kind: "game-start" });
  }

  gameOver({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("game-over")) return;
    this.playSampleLayer("gameOver");
    this.system95Sequence([
      { frequency: 659.25, durationMs: 72, level: 0.09 },
      { frequency: 493.88, durationMs: 82, level: 0.095 },
      { frequency: 369.99, durationMs: 105, level: 0.1 },
      { frequency: 196, durationMs: 180, level: 0.11 }
    ], { gapMs: 94, kind: "game-over" });
  }

  whistle({ localOnly = false } = {}) {
    if (!localOnly && this.relayEffect("whistle")) return;
    this.playSampleLayer("whistle");
    if (!this.canPlay()) return;
    const context = this.context;
    const start = context.currentTime;
    const end = start + TIMER_START_WHISTLE_DURATION_MS / 1000;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const vibrato = context.createOscillator();
    const vibratoGain = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(2800 * this.settings.pitchScale, start);
    vibrato.frequency.setValueAtTime(17, start);
    vibratoGain.gain.setValueAtTime(18, start);
    vibrato.connect(vibratoGain).connect(oscillator.detune);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.12, start + 0.012);
    gain.gain.setValueAtTime(0.12, end - 0.035);
    gain.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(gain).connect(this.effectsGain);
    this.trackSource(oscillator, [gain]);
    this.trackSource(vibrato, [vibratoGain]);
    oscillator.start(start);
    vibrato.start(start);
    oscillator.stop(end);
    vibrato.stop(end);

    if (this.noiseBuffer) {
      const breath = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const breathGain = context.createGain();
      breath.buffer = this.noiseBuffer;
      breath.loop = true;
      filter.type = "bandpass";
      filter.frequency.value = 2800 * this.settings.pitchScale;
      filter.Q.value = 2;
      breathGain.gain.value = 0.07;
      breath.connect(filter).connect(breathGain).connect(gain);
      this.trackSource(breath, [filter, breathGain]);
      breath.start(start);
      breath.stop(end);
    }
  }

  hangmanPulse(step = 0, { localOnly = false } = {}) {
    const index = Math.max(0, Math.round(Number(step) || 0));
    if (!localOnly && this.relayEffect("hangman-pulse", { step: index })) return;
    if (!this.canPlay()) return;
    const motif = [164.81, 196, 146.83, 220];
    const root = motif[index % motif.length];
    this.tone({ from: root, to: root * 0.985, durationMs: 260, level: 0.034, type: "square" });
    this.scheduleTimer(() => {
      this.tone({ from: root * 1.5, to: root * 1.48, durationMs: 150, level: 0.022, type: "triangle" });
    }, 150, "hangman-music");
  }

  stopHangmanMusic({ localOnly = false } = {}) {
    if (!localOnly) this.relayEffect("hangman-stop");
    for (const timer of [...this.timers]) {
      if (timer.kind !== "hangman-music") continue;
      window.clearTimeout(timer.id);
      this.timers.delete(timer);
    }
  }

  startThinking({ localOnly = false } = {}) {
    if (this.thinking || !this.settings.enabled) return;
    this.thinking = true;
    if (!localOnly && this.relayEffect("thinking-start")) {
      this.thinkingRelayed = true;
      return;
    }
    this.thinkingRelayed = false;
    const pulse = () => {
      if (!this.thinking) return;
      if (this.canPlay()) {
        if (this.usesSystem95Style()) {
          const pitch = Math.random() < 0.5 ? 523.25 : 659.25;
          this.click({ pitch, pitchVariation: 0, durationMs: 18, attackMs: 0.4, decayMs: 15, noise: 0, filterHz: 4200, level: 0.065 });
        } else {
          this.click({ pitch: randomBetween(210, 390), pitchVariation: 0.06, durationMs: 28, attackMs: 3, decayMs: 23, noise: 0.18, filterHz: 1200, level: 0.055 });
        }
      }
      this.scheduleTimer(pulse, this.usesSystem95Style() ? randomBetween(420, 920) : randomBetween(520, 1450), "thinking");
    };
    this.scheduleTimer(pulse, randomBetween(180, 520), "thinking");
  }

  stopThinking({ localOnly = false } = {}) {
    if (!localOnly && this.thinkingRelayed) this.relayEffect("thinking-stop");
    this.thinking = false;
    this.thinkingRelayed = false;
    for (const timer of [...this.timers]) {
      if (timer.kind === "thinking") {
        window.clearTimeout(timer.id);
        this.timers.delete(timer);
      }
    }
  }

  scheduleGhostTyping() {
    if (!this.glitch.active || !this.glitch.ghostTyping) return;
    this.scheduleTimer(() => {
      if (!this.glitch.active || !this.glitch.ghostTyping) return;
      this.typing("x", { force: true });
      this.scheduleGhostTyping();
    }, randomBetween(480, 1800), "ghost");
  }

  stopAll({ localOnly = false } = {}) {
    if (!localOnly) this.relayEffect("stop-all");
    this.thinking = false;
    this.thinkingRelayed = false;
    for (const timer of this.timers) window.clearTimeout(timer.id);
    this.timers.clear();
    for (const source of [...this.activeSources]) {
      try { source.stop(); } catch {}
      try { source.disconnect(); } catch {}
    }
    this.activeSources.clear();
  }
}

const globalKey = "__caixaPretaRobotSoundEngine";
export const robotSoundEngine = globalThis[globalKey]?.attention
  ? globalThis[globalKey]
  : new RobotSoundEngine();
// Refresh the changed relay/typing behavior without replacing an already unlocked output.
robotSoundEngine.typing = RobotSoundEngine.prototype.typing;
robotSoundEngine.handleRelayMessage = RobotSoundEngine.prototype.handleRelayMessage;
robotSoundEngine.whistle = RobotSoundEngine.prototype.whistle;
robotSoundEngine.victory = RobotSoundEngine.prototype.victory;
robotSoundEngine.progressAdvance = RobotSoundEngine.prototype.progressAdvance;
robotSoundEngine.globalVolume ??= 1;
robotSoundEngine.setGlobalVolume = RobotSoundEngine.prototype.setGlobalVolume;
robotSoundEngine.applyGainSettings = RobotSoundEngine.prototype.applyGainSettings;
robotSoundEngine.resumeAttempt ??= null;
for (const method of ["ensureContext", "resumeContext", "unlock", "armAutoUnlock", "reconnectOutput", "canPlay"]) {
  robotSoundEngine[method] = RobotSoundEngine.prototype[method];
}
globalThis[globalKey] = robotSoundEngine;
