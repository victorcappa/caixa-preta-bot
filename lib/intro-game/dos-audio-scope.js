// Terminal spectrum display, sampled from the actual AudioContext analyser.
export function dosAudioScope({waveform=[],spectrum=[],rms=0}={}) {
  const width=36,rows=6,grid=Array.from({length:rows},()=>Array(width).fill(" "));
  for(let x=0;x<width;x++){
    const bin=Math.min(spectrum.length-1,1+Math.floor(x/width*47));
    const height=Math.min(rows,Math.round((spectrum[bin]||0)/255*rows));
    for(let y=0;y<height;y++)grid[rows-1-y][x]=y===height-1?"_":"|";
  }
  const wave=Array.from({length:width},(_,i)=>{
    const value=waveform[Math.floor(i/width*waveform.length)]??128;
    return " .:-=+*#"[Math.min(7,Math.floor(Math.abs(value-128)/128*24))];
  }).join("");
  return {text:grid.map(row=>row.join("")).join("\n")+"\n"+"─".repeat(width)+"\n"+wave,rms};
}

// Logarithmic bands mirrored around the center; every height comes from the
// analyser. Silence has a thin baseline, with no procedural animation.
export function graphicAudioScope({waveform=[],spectrum=[],rms=0}={}) {
  const bands=Array.from({length:24},(_,i)=>{
    const start=Math.floor(96**(i/24)),end=Math.ceil(96**((i+1)/24));
    let energy=0;
    for(let bin=start;bin<end;bin++)energy+=((spectrum[bin]||0)/255)**2;
    return Math.sqrt(energy/(end-start));
  });
  const bars=Array.from({length:48},(_,i)=>bands[i<24?23-i:i-24]);
  const wavePath=Array.from({length:129},(_,i)=>{
    const value=waveform[Math.min(waveform.length-1,Math.floor(i/128*waveform.length))]??128;
    const x=32+i/128*576,y=228-(value-128)/128*30;
    return `${i?"L":"M"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return {bars,wavePath,rms};
}
