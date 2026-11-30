import { JourneyCompositor } from './JourneyCompositor';
import type { JourneyScene } from '../features/virtual-journey/manifest';
import { SpeechAudio } from './SpeechAudio';
import type { SpeechEvent, SubtitlePreference, SignalEvent, SessionSnapshot, ViewerPreference, SimulatedPurchase, SimulatedPurchaseRequest, PriceQuote, ChatInput, ChatUpdate } from '../../../contracts/types';

export interface MediaState {
  status: string;
  error: string;
  snapshot: SessionSnapshot | null;
  local: MediaStream | null;
  remote: MediaStream | null;
  connected: number;
  speech: SpeechEvent | null;
  transcript: string;
  subtitle: string;
  speechLatency: number | null;
  speechError: string;
  purchase: SimulatedPurchase | null;
  purchases: SimulatedPurchase[];
  purchasePending: boolean;
  commerceError: string;
  chat: ChatUpdate | null;
  chatError: string;
  draw: import('../../../contracts/types').PrizeDraw | null;
  drawError: string;
}

// One instance per mounted route. No media/sockets are acquired in the constructor.
export class MediaSession {
  state: MediaState = { status: 'idle', error: '', snapshot: null, local: null, remote: null, connected: 0, speech:null, transcript:'', subtitle:'', speechLatency:null, speechError:'',purchase:null,purchases:[],purchasePending:false,commerceError:'',chat:null,chatError:'',draw:null,drawError:'' };
  private compositor: JourneyCompositor | null = null;
  private purchaseId='';
  private purchaseTimer?: ReturnType<typeof setTimeout>;
  private locale={currency:'CNY' as ViewerPreference['currency'],display_language:'zh-CN' as ViewerPreference['display_language'],revision:0};
  private audio: SpeechAudio | null = null;
  private capability = '';
  private peerId = '';
  private liveAt = 0;
  private aiEnabled = false;
  private speechGeneration = -1;
  private speechStatus = '';
  private speechSequence = -1;
  private subtitleTimer?: ReturnType<typeof setTimeout>;
  private preference: SubtitlePreference = {language:'en',enabled:true,include_original:false,revision:0};
  private socket: WebSocket | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private pending = new Map<string, RTCIceCandidateInit[]>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private heartbeat?: ReturnType<typeof setInterval>;
  private retry?: ReturnType<typeof setTimeout>;
  private retries = 0;
  private desired = '';
  private disposed = false;
  private generation = 0;
  private queue = Promise.resolve();
  constructor(readonly role: 'seller' | 'viewer', private change: (state: MediaState) => void) {}

  private update(patch: Partial<MediaState>) {
    this.state = { ...this.state, ...patch };
    if (!this.disposed) this.change(this.state);
  }
  private send(event: Partial<SignalEvent> & { type: SignalEvent['type'] }) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ version: 1, ...event }));
  }
  async prepare(camera: string, microphone: string) {
    const generation = ++this.generation;
    this.stop();
    this.update({ status: 'starting', error: '' });
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
        throw new Error('需要安全环境与 WebRTC / Use localhost or HTTPS and a WebRTC browser');
      }
      const local = await navigator.mediaDevices.getUserMedia({
        video: camera ? { deviceId: { exact: camera }, width: { ideal: 1280 }, height: { ideal: 720 } } : { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: microphone ? { deviceId: { exact: microphone } } : true,
      });
      if (this.disposed || generation !== this.generation) { local.getTracks().forEach(track => track.stop()); return; }
      if (!local.getVideoTracks().length || !local.getAudioTracks().length) {
        local.getTracks().forEach(track => track.stop());
        throw new Error('需要摄像头和麦克风 / Both camera and microphone are required');
      }
      local.getTracks().forEach(track => track.onended = () => {
        this.stop(); this.update({ status: 'error', error: '设备已移除或停止 / Media device removed or stopped' });
      });
      try { this.compositor = new JourneyCompositor(local); } catch (e) { local.getTracks().forEach(t=>t.stop()); throw e; }
      this.update({ local, status: 'idle' });
    } catch (error) {
      if (this.disposed || generation !== this.generation) return;
      const name = error instanceof DOMException ? error.name : '';
      const messages: Record<string, string> = {
        NotAllowedError: '摄像头或麦克风权限被拒绝 / Camera or microphone permission denied',
        NotFoundError: '缺少摄像头或麦克风 / Camera or microphone not found',
        NotReadableError: '设备不可读取或被占用 / Media device unavailable or busy',
        OverconstrainedError: '所选设备不可用 / Selected device unavailable',
      };
      this.update({ status: 'error', error: messages[name] || String(error) });
    }
  }
  start(sessionId = '') {
    if (this.socket || this.retry) return;
    if (this.role === 'seller' && !this.state.local) return;
    if (!window.RTCPeerConnection) { this.update({status:'error', error:'浏览器不支持 WebRTC / WebRTC unsupported'}); return; }
    this.desired = sessionId;
    this.retries = 0;
    this.update({ status: 'starting', error: '', remote: null, snapshot: null });
    this.connect();
  }
  private connect() {
    if (this.disposed) return;
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api/live/signaling`);
    this.socket = socket;
    this.queue = Promise.resolve();
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.send({ type: 'register', peer_id: crypto.randomUUID(), role: this.role, session_id: this.role === 'viewer' ? this.desired : null });
      this.heartbeat = setInterval(() => this.send({ type: 'heartbeat' }), 10000);
    };
    socket.onmessage = ({ data }) => {
      this.queue = this.queue.then(async () => {
        if (this.socket !== socket || this.disposed) return;
        await this.receive(JSON.parse(data));
      }).catch(error => {
        if (this.socket !== socket || this.disposed) return;
        this.update({ error: `媒体连接失败 / Media connection failed: ${String(error)}` });
        socket.close();
      });
    };
    socket.onerror = () => this.update({ error: '信令连接失败 / Signaling connection failed' });
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      clearInterval(this.heartbeat);
      this.closePeers();
      if (this.role === 'viewer' && this.desired && this.retries < 3 && !this.disposed) {
        const delay = 1000 * 2 ** this.retries++;
        clearTimeout(this.subtitleTimer);clearTimeout(this.purchaseTimer);this.purchaseId='';
        this.update({purchase:null,purchasePending:false,chat:null,chatError:'',draw:null,drawError:''});
        this.update({ status: 'reconnecting', remote: null, subtitle:'',transcript:'',speech:null, error: `正在重连 (${this.retries}/3) / Reconnecting` });
        this.retry = setTimeout(() => { this.retry = undefined; this.connect(); }, delay);
      } else {
        this.stop();
        this.update({ status: 'error', error: '连接中断，请重新开始 / Connection lost; start again' });
      }
    };
  }
  private async receive(event: SignalEvent) {
    if(event.type==='draw.update' && event.draw){
      if(event.draw.session_id===this.state.snapshot?.session_id)this.update({draw:event.draw,drawError:''});
      return;
    }
    if(event.type==='chat.update' && event.chat_update){
      if(event.chat_update.session_id===this.state.snapshot?.session_id)this.update({chat:event.chat_update,chatError:''});
      return;
    }
    if(event.type==='commerce.receipt'  && event.purchase_receipt){
      const receipt=event.purchase_receipt;
      if(receipt.session_id!==this.state.snapshot?.session_id)return;
      if(this.role==='seller'){
        const items=[receipt,...this.state.purchases.filter(item=>item.request_id!==receipt.request_id)].slice(0,5);
        this.update({purchases:items});
      }else if(receipt.viewer_id===this.peerId && receipt.product_id===this.state.snapshot.product_id && receipt.request_id===this.purchaseId){
        clearTimeout(this.purchaseTimer);
        this.update({purchase:receipt,purchasePending:false,commerceError:''});
      }
      return;
    }
    if(event.type==='viewer.preference.updated')return;
    if (event.type === 'speech' && event.speech_event) {
      const speech=event.speech_event;
      if(speech.session_id!==this.state.snapshot?.session_id || speech.generation<this.speechGeneration)return;
      if(speech.preference_revision!=null && this.role==='viewer' && speech.preference_revision!==this.preference.revision)return;
      if(speech.generation>this.speechGeneration){this.speechSequence=-1;this.update({transcript:'',subtitle:''});this.audio?.stop();this.audio=null;}
      this.speechGeneration=speech.generation;
      if(speech.type==='clear'){this.update({transcript:'',subtitle:''});return;}
      this.update({speech:{...speech,status:speech.status || this.state.speech?.status || null}});
      if(speech.type==='status' && speech.status){
        this.speechStatus=speech.status.state;
        if(this.role==='seller' && this.aiEnabled && this.state.local?.getAudioTracks()[0]?.enabled && speech.status.state==='ready' && !this.audio){
          this.audio=new SpeechAudio(this.state.local.getAudioTracks()[0],speech.session_id,this.peerId,this.capability,speech.generation,this.liveAt,message=>{
            this.aiEnabled=false;this.audio=null;this.update({speechError:message});
            this.send({type:'speech.control',speech_control:{enabled:false,muted:false,source_language:'en'}});
            this.update({speech:{...speech,status:{...speech.status!,state:'error',message}}});
          });
          void this.audio.start();
        }
      }
      const original=speech.transcript;
      if(original && (this.role==='viewer' || (this.aiEnabled && this.state.local?.getAudioTracks()[0]?.enabled))) this.update({transcript:original.text,speechLatency:this.role==='seller'?performance.now()-this.liveAt-original.capture_end_ms:null});
      const translated=speech.translation;
      if(translated && this.role==='viewer' && this.preference.enabled && translated.target_language===this.preference.language && translated.sequence>this.speechSequence){
        this.speechSequence=translated.sequence;
        this.update({subtitle:translated.translated_text});
        clearTimeout(this.subtitleTimer);this.subtitleTimer=setTimeout(()=>this.update({subtitle:''}),12000);
        const observed={...translated,received_at:Date.now(),preference_revision:this.preference.revision};
        window.dispatchEvent(new CustomEvent('borderless-subtitle',{detail:observed}));
      }
      return;
    }
    if (event.type === 'error') {
      if(event.code?.startsWith('draw_')){this.update({drawError:event.message || 'Draw unavailable'});return;}
      if(event.code?.startsWith('chat_')){this.update({chatError:event.message || 'Chat unavailable'});return;}
      if(event.code?.startsWith('commerce') || event.code?.startsWith('localization')){clearTimeout(this.purchaseTimer);this.update({commerceError:event.message || 'Simulation unavailable',purchasePending:false});return;}
      // A viewer can leave while its offer/candidates are still in flight.
      if (event.code === 'target' && event.target_id) {
        this.closePeer(event.target_id);
        this.update({error:'对端已离开 / Peer departed'});
        if (this.role === 'viewer') this.socket?.close();
        return;
      }
      if (event.code === 'product_not_found') {
        this.update({error:'商品不可用，请重新选择 / Product unavailable; select again'});
        return;
      }
      if(event.code?.startsWith('speech')) {this.update({speech:{type:'status',session_id:this.state.snapshot!.session_id,generation:this.speechGeneration,preference_revision:null,transcript:null,translation:null,status:{state:'error',message:event.message || 'Speech error',provider:'local',queue_depth:0,targets:[],load_ms:null,warmup_ms:null}}});return;}
      this.desired = '';
      this.stop();
      this.update({status:'error', error:`${event.code}: ${event.message}`});
      return;
    }
    if ((event.type === 'registered' || event.type === 'snapshot') && event.snapshot) {
      const snapshot = event.snapshot;
      if(event.type==='registered'){
        this.peerId=event.peer_id!;this.capability=event.speech_capability || '';
        if(this.role==='viewer'){
          this.send({type:'speech.preference',speech_preference:{...this.preference,revision:++this.preference.revision}});
          this.localization(this.locale.currency,this.locale.display_language);
        }
      }
      if(this.role==='seller' && snapshot.state==='live' && !this.liveAt)this.liveAt=performance.now();
      if(snapshot.product_id!==this.state.snapshot?.product_id){void this.scene(null);this.purchaseId='';clearTimeout(this.purchaseTimer);this.update({purchase:null,purchasePending:false,commerceError:''});}
      this.update({ snapshot, status: snapshot.state, error: '' });
      if (snapshot.state === 'ended' || snapshot.state === 'stopping') {
        if (snapshot.state === 'ended') { this.stop(); this.update({status:'ended', snapshot}); }
        return;
      }
      if (event.type === 'registered' && this.role === 'seller') this.send({type:'live'});
      if (this.role === 'seller' && snapshot.state === 'live') {
        for (const id of this.peers.keys()) if (!snapshot.viewer_ids.includes(id)) this.closePeer(id);
        for (const id of snapshot.viewer_ids) {
          if (this.disposed || !this.socket || !this.state.local) return;
          if (this.peers.has(id)) continue;
          const peer = this.makePeer(id);
          const outgoing = new MediaStream([...this.compositor!.stream.getVideoTracks(), ...this.state.local!.getAudioTracks()]);
          outgoing.getTracks().forEach(track => peer.addTrack(track, outgoing));
          await peer.setLocalDescription(await peer.createOffer());
          if (this.peers.get(id) !== peer) continue;
          this.send({type:'offer', target_id:id, sdp:peer.localDescription!.sdp});
        }
      }
      return;
    }
    const id = event.sender_id;
    if (!id) return;
    if (event.type === 'offer' && this.role === 'viewer') {
      // Seller is the only offerer; duplicate offers never create duplicate PCs.
      if (this.peers.has(id)) return;
      const peer = this.makePeer(id);
      await peer.setRemoteDescription({type:'offer', sdp:event.sdp!});
      await this.flush(id, peer);
      await peer.setLocalDescription(await peer.createAnswer());
      this.send({type:'answer', target_id:id, sdp:peer.localDescription!.sdp});
    } else if (event.type === 'answer' && this.role === 'seller') {
      const peer = this.peers.get(id);
      if (!peer || peer.signalingState !== 'have-local-offer') return;
      await peer.setRemoteDescription({type:'answer', sdp:event.sdp!});
      await this.flush(id, peer);
    } else if (event.type === 'ice' && event.candidate) {
      const peer = this.peers.get(id);
      if (peer?.remoteDescription) await peer.addIceCandidate(event.candidate);
      else {
        const candidates = this.pending.get(id) || [];
        if (candidates.length >= 256) throw new Error('ICE candidate queue limit');
        candidates.push(event.candidate); this.pending.set(id, candidates);
      }
    }
  }
  private makePeer(id: string) {
    const peer = new RTCPeerConnection({ iceServers: [] });
    this.peers.set(id, peer);
    peer.onicecandidate = ({ candidate }) => {
      if (candidate && this.peers.get(id) === peer) this.send({type:'ice', target_id:id, candidate:candidate.toJSON() as SignalEvent['candidate']});
    };
    peer.ontrack = ({ track, streams }) => {
      if (this.peers.get(id) !== peer) { track.stop(); return; }
      const remote = streams[0] || this.state.remote || new MediaStream();
      if (!remote.getTracks().includes(track)) remote.addTrack(track);
      this.update({remote});
    };
    peer.onconnectionstatechange = () => {
      this.update({ connected: [...this.peers.values()].filter(pc => pc.connectionState === 'connected').length });
      if (peer.connectionState === 'failed') this.socket?.close();
      if (peer.connectionState === 'disconnected') {
        clearTimeout(this.timers.get(id));
        this.timers.set(id, setTimeout(() => {
          if (this.peers.get(id) === peer && peer.connectionState === 'disconnected') this.socket?.close();
        }, 5000));
      }
      if (peer.connectionState === 'connected') { clearTimeout(this.timers.get(id)); this.timers.delete(id); }
    };
    this.timers.set(id, setTimeout(() => {
      if (this.peers.get(id) === peer && peer.connectionState !== 'connected') this.socket?.close();
    }, 15000));
    return peer;
  }
  private async flush(id: string, peer: RTCPeerConnection) {
    const candidates = this.pending.get(id) || [];
    this.pending.delete(id);
    for (const candidate of candidates) await peer.addIceCandidate(candidate);
  }
  private closePeer(id: string) {
    const peer = this.peers.get(id);
    if (peer) {
      peer.onicecandidate = null; peer.ontrack = null; peer.onconnectionstatechange = null;
      peer.getReceivers().forEach(receiver => receiver.track?.stop()); peer.close();
    }
    this.peers.delete(id); this.pending.delete(id);
    this.update({connected:[...this.peers.values()].filter(pc => pc.connectionState === 'connected').length});
    clearTimeout(this.timers.get(id)); this.timers.delete(id);
  }
  private closePeers() { for (const id of this.peers.keys()) this.closePeer(id); this.pending.clear(); this.update({connected:0}); }
  draw(action: 'start'|'join'|'close') { this.send({type: `draw.${action}`, draw_id:this.state.draw?.id}); }
  broadcastVideo() { return this.compositor?.stream || null; }
  async scene(scene: JourneyScene | null, pip = false) { await this.compositor?.select(scene,pip); }
  product(id: string) { this.send({type:'product', product_id:id || null}); }
  enableSpeech(enabled:boolean) {
    this.aiEnabled=enabled;this.audio?.stop();this.audio=null;
    this.update({transcript:'',subtitle:'',speechError:''});
    this.send({type:'speech.control',speech_control:{enabled,muted:!this.state.local?.getAudioTracks()[0]?.enabled,source_language:'en'}});
  }
  subtitles(language:'en'|'zh-CN',enabled:boolean) {
    this.preference={...this.preference,language,enabled,revision:this.preference.revision+1};
    this.speechSequence=-1;this.update({subtitle:'',transcript:''});
    this.send({type:'speech.preference',speech_preference:this.preference});
  }
  localization(currency:ViewerPreference['currency'],language:ViewerPreference['display_language']) {
    this.purchaseId='';clearTimeout(this.purchaseTimer);
    this.locale={currency,display_language:language,revision:this.locale.revision+1};
    this.update({purchase:null,commerceError:'',purchasePending:false});
    if(this.peerId)this.send({type:'viewer.preference',viewer_preference:{viewer_id:this.peerId,language:this.preference.language,
      subtitles_enabled:this.preference.enabled,...this.locale}});
  }
  chatMessage(text:string,language:ChatInput['language'],replyTo:string|null){
    if(this.socket?.readyState!==WebSocket.OPEN || this.state.snapshot?.state!=='live'){
      this.update({chatError:'请先加入直播 / Join the stream first'});return;
    }
    const chat_input:ChatInput={id:crypto.randomUUID(),text,language,reply_to:replyTo};
    this.update({chatError:''});this.send({type:'chat.send',chat_input});return chat_input.id;
  }
  purchase(quote:PriceQuote){
    if(this.state.purchasePending)return;
    if(this.socket?.readyState!==WebSocket.OPEN || this.state.snapshot?.state!=='live' || this.state.snapshot.product_id!==quote.product_id){
      this.update({commerceError:'请先加入当前直播 / Join the active stream first'});return;
    }
    const request:SimulatedPurchaseRequest={request_id:crypto.randomUUID(),product_id:quote.product_id,quantity:quote.quantity,
      currency:quote.target_currency,product_revision:quote.product_revision,rate_snapshot_id:quote.rate_snapshot_id};
    this.purchaseId=request.request_id;
    this.purchaseTimer=setTimeout(()=>this.update({purchasePending:false,commerceError:'未收到模拟确认，请检查连接 / Simulation confirmation not received; check connection'}),5000);
    this.update({purchasePending:true,purchase:null,commerceError:''});
    this.send({type:'commerce.purchase',purchase_request:request});
  }
  toggle(kind: 'audio' | 'video') {
    this.state.local?.getTracks().filter(track => track.kind === kind).forEach(track => track.enabled = !track.enabled);
    this.update({local:this.state.local});
    if(kind==='audio' && this.aiEnabled)this.enableSpeech(true);
  }
  stop() {
    this.purchaseId='';clearTimeout(this.purchaseTimer);
    this.aiEnabled=false;this.audio?.stop();this.audio=null;this.liveAt=0;this.speechGeneration=-1;this.speechSequence=-1;
    clearTimeout(this.subtitleTimer);
    this.desired = '';
    clearTimeout(this.retry); this.retry = undefined;
    clearInterval(this.heartbeat);
    this.send({type:this.role === 'seller' ? 'end' : 'leave'});
    const socket = this.socket; this.socket = null;
    if (socket) { socket.onclose = null; socket.onerror = null; socket.onmessage = null; socket.onopen = null; socket.close(); }
    this.closePeers();
    this.compositor?.dispose(); this.compositor=null;
    this.state.local?.getTracks().forEach(track => { track.onended = null; track.stop(); });
    this.state.remote?.getTracks().forEach(track => track.stop());
    this.update({local:null, remote:null, connected:0, status:'ended', snapshot:null,speech:null,transcript:'',subtitle:'',speechLatency:null,speechError:'',purchase:null,purchases:[],purchasePending:false,commerceError:'',chat:null,chatError:'',draw:null,drawError:''});
  }
  end() { ++this.generation; this.stop(); }
  dispose() { this.disposed = true; this.end(); }
}
