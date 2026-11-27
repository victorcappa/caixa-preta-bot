import { IntroAudio } from "./audio.js";
import { RobotSoundEngine } from "../robot-sound/RobotSoundEngine.js";
import { ROBOT_SOUND_DEFAULTS } from "../robot-sound/state.js";
import { createDosScore } from "./dos-score.js";

const CROSSFADE_SECONDS=.32;

export class IntroDosAudio extends IntroAudio {
  constructor() {
    super();
    // A separate instance never arms the bot's BroadcastChannel relay.
    this.robot=new RobotSoundEngine();
    this.robot.setSettings({...ROBOT_SOUND_DEFAULTS});
    this.transitionId=0;
    this.pauseTimers=new Map();
    this.destroyed=false;
  }
  async unlock({timeoutMs=0}={}) {
    if(!this.context) {
      this.context=this.robot.ensureContext();
      if(!this.context)throw new Error("Web Audio indisponível neste navegador.");
      this.analyser=this.context.createAnalyser();
      this.analyser.fftSize=512;
      this.analyser.smoothingTimeConstant=.65;
      this.analyser.minDecibels=-95;
      this.analyser.maxDecibels=-18;
      this.wave=new Uint8Array(this.analyser.fftSize);
      this.spectrum=new Uint8Array(this.analyser.frequencyBinCount);
      // A passive tap of the real mixed signal, without adding another output.
      this.robot.compressor.connect(this.analyser);
      this.scoreGain=this.context.createGain();this.scoreGain.gain.value=0;
      this.scoreGain.connect(this.robot.effectsGain);
      this.scoreReady=createDosScore(this.context.sampleRate).then(samples=>{
        const buffer=this.context.createBuffer(1,samples.length,this.context.sampleRate);
        buffer.copyToChannel(samples,0);this.scoreBuffer=buffer;
      });
      this.tea=new Audio("/api/game-assets?file=audios%2FDoris%20Day%20-%20Tea%20For%20Two%20(1950).mp3");
      this.archive=new Audio("/api/game-assets?file=audios%2Fthomas-edson.mp3");
      this.mediaSources=[];
      this.mediaGains=new Map();
      this.mediaSignals=new Map();
      for(const media of [this.tea,this.archive]){
        media.loop=true;media.preload="auto";
        const source=this.context.createMediaElementSource(media);
        const gain=this.context.createGain();gain.gain.value=0;
        source.connect(gain);gain.connect(this.context.destination);gain.connect(this.analyser);
        const signal=this.context.createAnalyser();signal.fftSize=256;
        source.connect(signal);this.mediaSignals.set(media,{node:signal,data:new Float32Array(256)});
        this.mediaGains.set(media,gain);
        this.mediaSources.push(source);
        media.load();
      }
    }
    const resumed=this.context.resume();
    if(timeoutMs>0){
      let timeout;
      try{
        await Promise.race([resumed,new Promise((_,reject)=>{
          timeout=setTimeout(()=>reject(new Error("Toque para ativar o áudio.")),timeoutMs);
        })]);
      }finally{clearTimeout(timeout);}
    }else await resumed;
    if(this.context.state!=="running")throw new Error("Toque em SOM para ativar o áudio.");
    this.applyVolume();
    await this.scoreReady;
  }
  applyVolume() {
    const gain=this.muted?0:this.volume;
    this.robot?.setGlobalVolume(gain);
    if(this.tea)this.tea.volume=gain*.72;
    if(this.archive)this.archive.volume=gain*.65;
  }
  visualAudio() {
    if(!this.analyser)return {rms:0,waveform:[],spectrum:[]};
    this.analyser.getByteTimeDomainData(this.wave);
    this.analyser.getByteFrequencyData(this.spectrum);
    let energy=0;
    for(const sample of this.wave)energy+=((sample-128)/128)**2;
    return {rms:Math.sqrt(energy/this.wave.length),waveform:this.wave,spectrum:this.spectrum};
  }
  effect(kind="page",character=".") {
    if(kind==="type")this.robot.typing(character,{localOnly:true});
    else if(kind==="attention"){
      this.robot.playAttentionPhrase();
      this.robot.scheduleTimer(()=>this.robot.playAttentionPhrase(),character?.intervalMs??520,"attention");
    }
    else if(kind==="attention-once")this.robot.playAttentionPhrase();
    else if(kind==="start")this.robot.wake({localOnly:true});
    else if(kind==="game-start")this.robot.gameStart({localOnly:true});
    else if(kind==="back")this.robot.computerBlip({pitch:523.25,toPitch:392,durationMs:42,level:.13,destination:this.robot.effectsGain});
    else this.robot.rouletteTick(this.tick++%4,{localOnly:true});
  }
  meter(index,progress) {
    if(!this.active||this.muted)return;
    const pitch=index===3?420-progress*180:420+index*100+progress*740;
    this.robot.computerBlip({pitch,toPitch:progress===1?pitch*.75:pitch+50,durationMs:progress===1?85:35,level:.13,destination:this.robot.effectsGain});
  }
  setMode(mode) {
    if(this.mode===mode)return;
    if(mode==="tea" && this.mode!=="tea"&&this.active)this.robot.gameStart({localOnly:true});
    this.mode=mode;
    this.sync();
  }
  fade(node,value) {
    const now=this.context.currentTime,param=node.gain;
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
    else{param.cancelScheduledValues(now);param.setValueAtTime(param.value,now);}
    param.linearRampToValueAtTime(value,now+CROSSFADE_SECONDS);
  }
  stopLater(media) {
    clearTimeout(this.pauseTimers.get(media));
    const timer=setTimeout(()=>{
      this.pauseTimers.delete(media);
      if(!this.active||(this.mode==="tea"?this.tea:this.mode==="archive"?this.archive:null)!==media)media.pause();
    },CROSSFADE_SECONDS*1000+50);
    this.pauseTimers.set(media,timer);
  }
  waitForSignal(media,request) {
    const signal=this.mediaSignals.get(media),started=performance.now();
    return new Promise(resolve=>{
      const poll=()=>{
        if(request!==this.transitionId||!this.active||this.destroyed){resolve(false);return;}
        if(this.muted||this.volume===0){resolve(true);return;}
        signal.node.getFloatTimeDomainData(signal.data);
        let energy=0;for(const value of signal.data)energy+=value*value;
        if(Math.sqrt(energy/signal.data.length)>.001){resolve(true);return;}
        if(performance.now()-started>5000){
          this.onError?.("Gravação sem sinal. Toque em SOM para tentar novamente.");resolve(false);return;
        }
        setTimeout(poll,20);
      };
      poll();
    });
  }
  async sync() {
    const request=++this.transitionId,mode=this.mode;
    if(!this.active||this.destroyed)return;
    await this.scoreReady;
    if(request!==this.transitionId||!this.active||this.destroyed)return;
    if(!this.scoreSource){
      this.scoreSource=this.context.createBufferSource();
      this.scoreSource.buffer=this.scoreBuffer;this.scoreSource.loop=true;
      this.scoreSource.connect(this.scoreGain);this.scoreSource.start();
    }
    const incoming=mode==="tea"?this.tea:mode==="archive"?this.archive:null;
    if(incoming){
      clearTimeout(this.pauseTimers.get(incoming));this.pauseTimers.delete(incoming);
      try{await incoming.play();}
      catch{
        if(request===this.transitionId&&this.active)this.onError?.("Toque em SOM para retomar a gravação.");
        return; // Keep the outgoing sound until its replacement can play.
      }
      // play() can resolve before the MP3's leading silence has passed.
      // Start the handoff only once actual samples reach the media source.
      const hasSignal=await this.waitForSignal(incoming,request);
      if(request!==this.transitionId||!this.active||this.destroyed){
        if(!this.active||(this.mode==="tea"?this.tea:this.mode==="archive"?this.archive:null)!==incoming)incoming.pause();
        return;
      }
      if(!hasSignal)return;
    }
    this.fade(this.scoreGain,incoming||mode==="silent"?0:1);
    for(const [media,gain]of this.mediaGains){
      this.fade(gain,media===incoming?1:0);
      if(media!==incoming)this.stopLater(media);
    }
  }
  pause(){
    this.active=false;this.transitionId++;
    for(const timer of this.pauseTimers.values())clearTimeout(timer);this.pauseTimers.clear();
    this.tea?.pause();this.archive?.pause();
    this.robot.stopAll({localOnly:true});this.context?.suspend().catch(()=>{});
  }
  destroy(){
    this.destroyed=true;this.transitionId++;
    for(const timer of this.pauseTimers.values())clearTimeout(timer);this.pauseTimers.clear();
    try{this.scoreSource?.stop();}catch{}
    this.scoreSource?.disconnect();this.robot.stopAll({localOnly:true});super.destroy();
  }
}
