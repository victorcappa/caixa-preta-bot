// Render the score once, with the bot's filtered square-wave timbre. Playback
// then lives on the audio clock, independent of React/WebGL and browser timers.
const NOTES=[67,72,74,79,74,72,67,65,63,67,70,75,70,67,65,62];
const STEP=.3;
const hz=midi=>440*2**((midi-69)/12);

export async function createDosScore(sampleRate) {
  const OfflineContext=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!OfflineContext)throw new Error("Renderização de áudio indisponível neste navegador.");
  const length=Math.round(NOTES.length*STEP*sampleRate);
  const context=new OfflineContext(1,length*3,sampleRate);
  const note=(pitch,start,duration,level)=>{
    const oscillator=context.createOscillator(),filter=context.createBiquadFilter(),envelope=context.createGain();
    // Same waveform, low-pass frequency and Q as RobotSoundEngine.computerBlip.
    oscillator.type="square";oscillator.frequency.value=pitch;
    filter.type="lowpass";filter.frequency.value=1900;filter.Q.value=.7;
    envelope.gain.setValueAtTime(0,start);
    envelope.gain.linearRampToValueAtTime(level,start+.006);
    envelope.gain.setValueAtTime(level,start+duration-.045);
    envelope.gain.linearRampToValueAtTime(0,start+duration);
    oscillator.connect(filter).connect(envelope).connect(context.destination);
    oscillator.start(start);oscillator.stop(start+duration+.002);
  };
  for(let repeat=0;repeat<3;repeat++)for(let i=0;i<NOTES.length;i++){
    const start=(repeat*NOTES.length+i)*STEP,pitch=hz(NOTES[i]);
    note(pitch,start,STEP+.045,.11);
    if(i%4===0)note(pitch/4,start,STEP*4+.045,.045);
  }
  const rendered=await context.startRendering();
  // The middle repetition includes both tails at the loop boundary.
  return rendered.getChannelData(0).slice(length,length*2);
}
