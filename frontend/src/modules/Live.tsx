import { useSearchParams } from 'react-router';
import { useMedia } from '../media/useMedia';
import Video from '../media/Video';
import ActiveProduct from '../media/ActiveProduct';
import { useEffect, useRef, useState } from 'react';
import type { StreamEvent } from '../../../contracts/types';

function Connectivity() {
  const socket = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState('Connecting');
  const [pong, setPong] = useState(false);
  useEffect(() => {
    const connection = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api/live/ws`);
    socket.current = connection;
    connection.onmessage = ({ data }) => {
      try {
        const event: StreamEvent = JSON.parse(data);
        if (event.type === 'connection.ready') setStatus('Connected');
        if (event.type === 'pong') setPong(true);
      } catch { setStatus('Invalid response'); }
    };
    connection.onerror = () => setStatus('Connection failed');
    connection.onclose = () => setStatus('Disconnected');
    return () => { connection.onclose = null; connection.onerror = null; connection.close(); };
  }, []);
  function ping() {
    if (socket.current?.readyState !== WebSocket.OPEN) return;
    setPong(false);
    const event: StreamEvent = {version: 1, type: 'ping', id: crypto.randomUUID(), occurred_at: new Date().toISOString(), message: 'Foundation connectivity check'};
    socket.current.send(JSON.stringify(event));
  }
  return <div className="connection"><h3>连接诊断 / Connectivity</h3><p>WebSocket: <strong data-testid="ws-status">{status}</strong></p><button onClick={ping} disabled={status !== 'Connected'}>测试连接 / Send ping</button>{pong && <p role="status">Pong received · 连接验证成功</p>}</div>;
}

export default function Live() {
  const [params] = useSearchParams();
  const [session, setSession] = useState(params.get('session') || '');
  const {controller, state} = useMedia('viewer');
  const [language,setLanguage]=useState<'en'|'zh-CN'>('en');
  const [subtitles,setSubtitles]=useState(true);
  const active = ['starting','live','reconnecting'].includes(state.status);
  return <section><span className="eyebrow">GLOBAL VIEWER</span><h2>多语直播 / Live</h2>
    <p>状态 / Session: <strong data-testid="session-status">{state.status}</strong> · 媒体连接 / Media: <strong data-testid="media-connected">{state.connected ? 'connected' : 'waiting'}</strong></p>
    {state.error && <p role="alert">{state.error}</p>}
    <div className="studio-grid"><div><Video stream={state.remote} />
      <div className="subtitles" data-testid="subtitles" aria-live="polite">{state.subtitle || (state.speech?.status?.state==='disabled' ? 'AI 翻译未启用 / AI translation disabled' : '等待语音 / Waiting for speech')}</div>
      <div className="media-controls"><label>字幕语言 / Subtitle language<select aria-label="Subtitle language" value={language} onChange={event=>{const value=event.target.value as 'en'|'zh-CN';setLanguage(value);controller.current?.subtitles(value,subtitles);}}><option value="en">English</option><option value="zh-CN">简体中文</option></select></label><label><input type="checkbox" checked={subtitles} onChange={event=>{setSubtitles(event.target.checked);controller.current?.subtitles(language,event.target.checked);}}/>启用字幕 / Subtitles enabled</label></div>
      <p data-testid="speech-status">语音模型 / Speech: {state.speech?.status?.state || 'disabled'}</p>
      {state.speech?.status?.message && <p>{state.speech.status.message}</p>}
      <div className="media-controls"><label>直播 ID / Session ID<input aria-label="Session ID" value={session} disabled={active} onChange={event => setSession(event.target.value)} /></label>
      <button disabled={active || !session} onClick={() => controller.current?.start(session)}>加入直播 / Join stream</button>
      <button disabled={!active} onClick={() => controller.current?.end()}>离开直播 / Leave stream</button></div>
      <p className="muted">观众仅接收远程媒体，不访问摄像头或麦克风。 / Receive-only; no camera or microphone access.</p>
    </div><ActiveProduct id={state.snapshot?.product_id || null} /></div><Connectivity />
  </section>;
}
