import { useEffect, useRef, useState } from 'react';
import type { StreamEvent } from '../../../contracts/types';

export default function Live() {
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
  return <section><span className="eyebrow">LIVE</span><h2>多语直播 / Live</h2><p>未来支持多语字幕、币种本地化与聊天。当前仅验证实时连接。</p><p>Multilingual subtitles, currency localization and chat are planned.</p><div className="connection"><p>WebSocket: <strong data-testid="ws-status">{status}</strong></p><button onClick={ping} disabled={status !== 'Connected'}>测试连接 / Send ping</button>{pong && <p role="status">Pong received · 连接验证成功</p>}</div><p className="muted">视频传输尚未实现 / Video transport is not implemented.</p></section>;
}
