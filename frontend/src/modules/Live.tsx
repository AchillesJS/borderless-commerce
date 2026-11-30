import PrizeDrawControls from '../features/prize-draw/PrizeDrawControls';
import { t, useLocale } from '../design/locale';

import LiveCommerce from '../intelligence/LiveCommerce';
import { useSearchParams } from 'react-router';
import { useMedia } from '../media/useMedia';
import Video from '../media/Video';
import ActiveProduct from '../media/ActiveProduct';
import { useEffect, useRef, useState } from 'react';
import type { ViewerPreference, StreamEvent } from '../../../contracts/types';

function Connectivity() {
  useLocale();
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
  return <div className="connection"><h3>{t("连接诊断 / Connectivity")}</h3><p>WebSocket: <strong data-testid="ws-status">{status}</strong></p><button onClick={ping} disabled={status !== 'Connected'}>{t("测试连接 / Send ping")}</button>{pong && <p role="status">Pong received · 连接验证成功</p>}</div>;
}

export default function Live() {
  useLocale();
  const [params] = useSearchParams();
  const [session, setSession] = useState(params.get('session') || '');
  const {controller, state} = useMedia('viewer');
  const [language,setLanguage]=useState<'en'|'zh-CN'>('en');
  const [subtitles,setSubtitles]=useState(true);
  const [currency,setCurrency]=useState<ViewerPreference['currency']>('CNY');
  const [displayLanguage,setDisplayLanguage]=useState<ViewerPreference['display_language']>('zh-CN');
  const active = ['starting','live','reconnecting'].includes(state.status);
  return <section className="viewer-page"><span className="eyebrow">GLOBAL VIEWER</span><h2>{t("多语直播 / Live")}</h2>
    <p>{t("状态 / Session:")}<strong data-testid="session-status">{state.status}</strong> {t("· 媒体连接 / Media:")}<strong data-testid="media-connected">{state.connected ? 'connected' : 'waiting'}</strong></p>
    {state.error && <p role="alert">{state.error}</p>}
    <PrizeDrawControls role="viewer" draw={state.draw} error={state.drawError} active={state.status==='live'} onAction={a=>controller.current?.draw(a)} />
    <div className="studio-grid"><div><Video stream={state.remote} />
      <div className="subtitles" data-testid="subtitles" aria-live="polite">{state.subtitle || (state.speech?.status?.state==='disabled' ? t("AI 翻译未启用 / AI translation disabled") : t("等待语音 / Waiting for speech"))}</div>
      <div className="media-controls"><label>{t("字幕语言 / Subtitle language")}<select aria-label="Subtitle language" value={language} onChange={event=>{const value=event.target.value as 'en'|'zh-CN';setLanguage(value);controller.current?.subtitles(value,subtitles);}}><option value="en">English</option><option value="zh-CN">简体中文</option></select></label><label><input type="checkbox" checked={subtitles} onChange={event=>{setSubtitles(event.target.checked);controller.current?.subtitles(language,event.target.checked);}}/>{t("启用字幕 / Subtitles enabled")}</label></div>
      <p className="viewer-speech-status" data-testid="speech-status">{t("语音模型 / Speech:")}{state.speech?.status?.state || 'disabled'}</p>
      {state.speech?.status?.message && <p>{state.speech.status.message}</p>}
      <div className="media-controls"><label>{t("直播 ID / Session ID")}<input aria-label="Session ID" value={session} disabled={active} onChange={event => setSession(event.target.value)} /></label>
      <button disabled={active || !session} onClick={() => controller.current?.start(session)}>{t("加入直播 / Join stream")}</button>
      <button disabled={!active} onClick={() => controller.current?.end()}>{t("离开直播 / Leave stream")}</button></div>
      <p className="muted">{t("观众仅接收远程媒体，不访问摄像头或麦克风。 / Receive-only; no camera or microphone access.")}</p>
    </div><div><div className="locale-controls"><label>{t("显示语言 / Display language")}<select aria-label="Display language" value={displayLanguage} onChange={event=>{const value=event.target.value as ViewerPreference['display_language'];setDisplayLanguage(value);controller.current?.localization(currency,value);}}><option value="zh-CN">简体中文</option><option value="en">English</option></select></label><label>{t("显示货币 / Display currency")}<select aria-label="Display currency" value={currency} onChange={event=>{const value=event.target.value as ViewerPreference['currency'];setCurrency(value);controller.current?.localization(value,displayLanguage);}}>{['CNY','USD','RUB','EUR','JPY','KWD'].map(code=><option key={code}>{code}</option>)}</select></label></div>
      <ActiveProduct id={state.snapshot?.product_id || null} currency={currency} language={displayLanguage} onPurchase={quote=>controller.current?.purchase(quote)} live={state.status==='live'} pending={state.purchasePending} />
      {state.commerceError && <p role="alert">{state.commerceError}</p>}
      {state.purchase && <div className="simulation-confirmation" data-testid="purchase-confirmation"><strong>{t("模拟购买已确认 / Simulation confirmed — NO PAYMENT")}</strong><p>{t("数量 / Quantity:")}{state.purchase.quantity}</p><p>{state.purchase.price.original_total?.formatted}</p><p>{state.purchase.price.estimated_total?.formatted || t("无转换估价 / No converted estimate")}</p><p>{t("未发生付款或真实销售 / No payment or real sale occurred")}</p></div>}
    </div></div><LiveCommerce role="viewer" productId={state.snapshot?.product_id||null} chat={state.chat} error={state.chatError} active={state.status==='live'} onSend={(text,language,reply)=>controller.current?.chatMessage(text,language,reply)}/><details className="diagnostics" ><summary>{t("开发诊断 / Development diagnostics")}</summary><Connectivity /></details>
  </section>;
}
