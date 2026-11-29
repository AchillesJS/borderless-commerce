// Adapter-owned DSP only. Downmix/resample to 16 kHz, post 200 ms PCM16 packets.
class PCM extends AudioWorkletProcessor {
  constructor() { super(); this.phase=0; this.sum=0; this.count=0; this.buffer=new Int16Array(3200); this.offset=0; }
  process(inputs) {
    const channels=inputs[0];
    if (!channels?.length) return true;
    for(let i=0;i<channels[0].length;i++) {
      let value=0;
      for(const channel of channels) value+=channel[i]/channels.length;
      this.sum+=value; this.count++; this.phase+=16000;
      if(this.phase>=sampleRate) {
        this.phase-=sampleRate;
        const average=Math.max(-1,Math.min(1,this.sum/this.count));
        this.buffer[this.offset++]=Math.round(average*32767);
        this.sum=0; this.count=0;
        if(this.offset===3200) {
          const buffer=this.buffer.buffer;
          this.port.postMessage({pcm:buffer,end:currentTime+(i+1)/sampleRate},[buffer]);
          this.buffer=new Int16Array(3200); this.offset=0;
        }
      }
    }
    return true;
  }
}
registerProcessor('borderless-pcm',PCM);
