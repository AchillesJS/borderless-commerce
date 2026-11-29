import workletUrl from './pcm-worklet.js?url';
import type { AudioMetadata, AudioReply } from '../../../contracts/types';

// Does not acquire, clone, stop or mutate Studio's original microphone track.
export class SpeechAudio {
  private context: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private node: AudioWorkletNode | null = null;
  private gain: GainNode | null = null;
  private socket: WebSocket | null = null;
  private closed=false;
  private sequence=0;
  private inflight=false;
  private bound=false;
  private pending: {pcm:ArrayBuffer;end:number} | null = null;
  private timeout?: ReturnType<typeof setTimeout>;
  constructor(private track: MediaStreamTrack, private sessionId: string, private peerId: string,
    private capability: string, private generation: number, private liveAt: number, private error:(message:string)=>void) {}
  async start() {
    try {
      this.context=new AudioContext();
      await this.context.audioWorklet.addModule(workletUrl);
      if(this.closed) return;
      this.source=this.context.createMediaStreamSource(new MediaStream([this.track]));
      this.node=new AudioWorkletNode(this.context,'borderless-pcm');
      this.gain=this.context.createGain(); this.gain.gain.value=0;
      this.source.connect(this.node); this.node.connect(this.gain); this.gain.connect(this.context.destination);
      await this.context.resume();
      if(this.closed) return;
      const anchor=performance.now()-this.context.currentTime*1000-this.liveAt;
      const socket=new WebSocket(`${location.protocol==='https:'?'wss:':'ws:'}//${location.host}/api/speech/audio`);
      this.socket=socket;
      socket.onopen=()=>socket.send(JSON.stringify({session_id:this.sessionId,peer_id:this.peerId,capability:this.capability,generation:this.generation}));
      const submit=(data:{pcm:ArrayBuffer;end:number})=>{
        if(this.closed || !this.track.enabled || !this.bound)return;
        if(socket.bufferedAmount>65536){this.fail('语音积压 / Speech socket backpressure');return;}
        if(this.inflight){
          if(this.pending){this.fail('语音积压，字幕已停止 / Speech queue full; subtitles stopped');return;}
          this.pending=data;return;
        }
        const end=anchor+data.end*1000;
        if(end<200)return;
        const metadata:AudioMetadata={session_id:this.sessionId,generation:this.generation,sequence:this.sequence++,capture_start_ms:end-200,capture_end_ms:end,capture_origin_unix_ms:performance.timeOrigin+this.liveAt,sample_rate:16000,encoding:'pcm_s16le'};
        const header=new TextEncoder().encode(JSON.stringify(metadata));
        const frame=new Uint8Array(4+header.length+data.pcm.byteLength);
        new DataView(frame.buffer).setUint32(0,header.length,true);frame.set(header,4);frame.set(new Uint8Array(data.pcm),4+header.length);
        if(socket.readyState!==WebSocket.OPEN)return;
        socket.send(frame);this.inflight=true;
        this.timeout=setTimeout(()=>this.fail('语音背压超时 / Speech backpressure timeout'),2000);
      };
      socket.onmessage=({data})=>{
        const event:AudioReply=JSON.parse(data);
        if(event.type==='bound')this.bound=true;
        if(event.type==='ack'){
          this.inflight=false;clearTimeout(this.timeout);
          const pending=this.pending;this.pending=null;if(pending)submit(pending);
        }
        if(event.type==='error')this.fail(event.message || 'Speech transport error');
      };
      socket.onerror=()=>this.fail('语音连接失败 / Speech transport failed');
      socket.onclose=()=>{if(!this.closed)this.fail('语音连接关闭 / Speech transport closed');};
      this.node.port.onmessage=({data})=>submit(data);
    } catch(error) {if(!this.closed)this.fail(String(error));}
  }
  private fail(message:string) {this.stop();this.error(message);}
  stop() {
    this.closed=true;this.pending=null;clearTimeout(this.timeout);
    if(this.node){this.node.port.onmessage=null;this.node.port.close();this.node.disconnect();}
    this.source?.disconnect();this.gain?.disconnect();
    if(this.socket){this.socket.onclose=null;this.socket.onerror=null;this.socket.onmessage=null;this.socket.onopen=null;this.socket.close();}
    void this.context?.close().catch(()=>{});
    this.context=null;this.socket=null;
  }
}
