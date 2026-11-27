// Self-contained score and effects: no microphone, show state or shared audio bus.
const NOTES = [57, 64, 69, 72, 64, 67, 71, 76, 53, 60, 65, 69, 55, 62, 67, 71];
const BASS = [33, 33, 29, 31];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
export class IntroAudio {
  constructor() {
    this.context = null;
    this.timer = null;
    this.tick = 0;
    this.muted = false;
    this.volume = .55;
    this.mode = "score";
    this.active = false;
    this.archive = null;
    this.tea = null;
  }
  async unlock() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error("Web Audio indisponível neste navegador.");
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = .55;
      this.master.connect(this.context.destination);
      this.tea = new Audio("/api/game-assets?file=audios%2FDoris%20Day%20-%20Tea%20For%20Two%20(1950).mp3");
      this.tea.loop = true;
      this.tea.preload = "none";
      this.archive = new Audio("/api/game-assets?file=audios%2Fthomas-edson.mp3");
      this.archive.loop = true;
      this.archive.preload = "none";
    }
    await this.context.resume();
    if (this.context.state !== "running") throw new Error("Toque em SOM para ativar o áudio.");
    this.applyVolume();
  }
  applyVolume() {
    const gain = this.muted ? 0 : this.volume;
    if (this.master) this.master.gain.setTargetAtTime(gain, this.context.currentTime, .04);
    if (this.tea) this.tea.volume = gain * .72;
    if (this.archive) this.archive.volume = gain * .65;
  }
  tone(midi, duration = .2, gain = .08, type = "triangle", delay = 0) {
    if (!this.context || this.context.state !== "running") return;
    const t = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = hz(midi);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(gain, t + .008);
    envelope.gain.exponentialRampToValueAtTime(.0001, t + duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(t);
    oscillator.stop(t + duration + .01);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }
  effect(kind = "page") {
    if (kind === "type") return this.tone(83 + (this.tick % 3), .025, .022, "square");
    const notes = kind === "start" ? [57, 64, 69, 76] : kind === "back" ? [72, 64] : [64, 76];
    notes.forEach((note, i) => this.tone(note, .18, .065, "square", i * .075));
  }
  setMode(mode) {
    this.mode = mode;
    this.tea?.pause();
    this.archive?.pause();
    this.sync();
  }
  sync() {
    clearInterval(this.timer);
    this.timer = null;
    if (!this.active) { this.tea?.pause(); this.archive?.pause(); return; }
    if (this.mode === "tea" || this.mode === "archive") {
      const media = this.mode === "tea" ? this.tea : this.archive;
      if (media) media.play().catch(() => this.onError?.("Toque em SOM para retomar a gravação."));
      return;
    }
    const step = () => {
      this.tone(NOTES[this.tick % NOTES.length], .44, .055, "triangle");
      if (this.tick % 4 === 0) this.tone(BASS[Math.floor(this.tick / 4) % 4], .85, .075);
      if (this.tick % 2 === 0) this.tone(89, .045, .012, "square");
      this.tick++;
    };
    step();
    this.timer = setInterval(step, 280);
  }
  play() { this.active = true; this.sync(); }
  pause() { this.active = false; this.sync(); this.context?.suspend().catch(() => {}); }
  async resume() { await this.unlock(); this.play(); }
  destroy() {
    clearInterval(this.timer);
    this.tea?.pause();
    this.archive?.pause();
    this.context?.close().catch(() => {});
  }
}
