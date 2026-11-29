import type { SignalEvent, SessionSnapshot } from '../../../contracts/types';

export interface MediaState {
  status: string;
  error: string;
  snapshot: SessionSnapshot | null;
  local: MediaStream | null;
  remote: MediaStream | null;
  connected: number;
}

// One instance per mounted route. No media/sockets are acquired in the constructor.
export class MediaSession {
  state: MediaState = { status: 'idle', error: '', snapshot: null, local: null, remote: null, connected: 0 };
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
        this.update({ status: 'reconnecting', remote: null, error: `正在重连 (${this.retries}/3) / Reconnecting` });
        this.retry = setTimeout(() => { this.retry = undefined; this.connect(); }, delay);
      } else {
        this.stop();
        this.update({ status: 'error', error: '连接中断，请重新开始 / Connection lost; start again' });
      }
    };
  }
  private async receive(event: SignalEvent) {
    if (event.type === 'error') {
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
      this.desired = '';
      this.stop();
      this.update({status:'error', error:`${event.code}: ${event.message}`});
      return;
    }
    if ((event.type === 'registered' || event.type === 'snapshot') && event.snapshot) {
      const snapshot = event.snapshot;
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
          this.state.local!.getTracks().forEach(track => peer.addTrack(track, this.state.local!));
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
  product(id: string) { this.send({type:'product', product_id:id || null}); }
  toggle(kind: 'audio' | 'video') {
    this.state.local?.getTracks().filter(track => track.kind === kind).forEach(track => track.enabled = !track.enabled);
    this.update({local:this.state.local});
  }
  stop() {
    this.desired = '';
    clearTimeout(this.retry); this.retry = undefined;
    clearInterval(this.heartbeat);
    this.send({type:this.role === 'seller' ? 'end' : 'leave'});
    const socket = this.socket; this.socket = null;
    if (socket) { socket.onclose = null; socket.onerror = null; socket.onmessage = null; socket.onopen = null; socket.close(); }
    this.closePeers();
    this.state.local?.getTracks().forEach(track => { track.onended = null; track.stop(); });
    this.state.remote?.getTracks().forEach(track => track.stop());
    this.update({local:null, remote:null, connected:0, status:'ended', snapshot:null});
  }
  end() { ++this.generation; this.stop(); }
  dispose() { this.disposed = true; this.end(); }
}
