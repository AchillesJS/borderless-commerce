import JourneyControls from '../features/virtual-journey/JourneyControls';
import PrizeDrawControls from '../features/prize-draw/PrizeDrawControls';
import { t, useLocale } from '../design/locale';

import LiveCommerce from '../intelligence/LiveCommerce';
import { useEffect, useState } from 'react';
import type { ProductSummary } from '../../../contracts/types';
import { useMedia } from '../media/useMedia';
import Video from '../media/Video';
import ActiveProduct from '../media/ActiveProduct';

export default function Studio() {
  const {locale} = useLocale();
  const { controller, state } = useMedia('seller');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [camera, setCamera] = useState('');
  const [microphone, setMicrophone] = useState('');
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [catalogError, setCatalogError] = useState('');
  const [product, setProduct] = useState('');
  const [ai,setAI] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/products?limit=500', {signal:abort.signal}).then(async response => {
      if (!response.ok) throw new Error(t("商品目录加载失败 / Catalog unavailable"));
      setProducts(await response.json());
    }).catch(error => { if (!abort.signal.aborted) setCatalogError(String(error)); });
    return () => abort.abort();
  }, []);
  useEffect(() => {
    let active = true;
    const enumerate = async () => {
      try { const items = await navigator.mediaDevices?.enumerateDevices(); if (active) setDevices(items || []); } catch { /* prepare gives a visible actionable error */ }
    };
    enumerate(); navigator.mediaDevices?.addEventListener('devicechange', enumerate);
    return () => { active = false; navigator.mediaDevices?.removeEventListener('devicechange', enumerate); };
  }, [state.local]);
  useEffect(() => {
    if (state.status === 'live') controller.current?.product(product);
  }, [state.status, product]);
  useEffect(()=>{if(state.status==='ended' || state.status==='error')setAI(false);},[state.status]);
  useEffect(()=>{if(state.speechError)setAI(false);},[state.speechError]);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => { if(state.status !== 'live') { setElapsed(0); return; } const started=Date.now(); const timer=window.setInterval(()=>setElapsed(Math.floor((Date.now()-started)/1000)),1000); return()=>window.clearInterval(timer); },[state.status]);
  const active = ['starting','live','reconnecting'].includes(state.status);
  const local = state.local;
  const join = state.snapshot ? `${location.origin}/live?session=${state.snapshot.session_id}` : '';
  return <section className="studio-page"><span className="eyebrow">BORDERLESS STUDIO</span><h2>{t("直播演播室 / Studio")}</h2>
    <p>{t("状态 / Session:")}<strong data-testid="session-status">{state.status}</strong> {t("· 已连接观众 / Connected viewers:")}<strong data-testid="viewer-count">{state.connected}</strong> {t("/ 3 · 已加入 / Joined:")}{state.snapshot?.viewer_ids.length || 0}</p>
    {state.error && <p role="alert">{state.error}</p>}
    {state.purchases.length>0 && <div className="simulation-confirmation" data-testid="seller-purchases"><h3>{t("模拟购买通知 / Simulated purchase notifications")}</h3><p>{t("非真实销售，无付款 / Not real sales; no payments")}</p>{state.purchases.map(item=><p key={item.request_id}>SIMULATION · {item.quantity} × {item.product_id} · {item.price.original_total?.formatted} · {item.price.estimated_total?.formatted || t("无转换估价 / No estimate")}</p>)}</div>}
    <div className="studio-timer" aria-label="Stream elapsed time">● {String(Math.floor(elapsed/3600)).padStart(2,'0')}:{String(Math.floor(elapsed/60)%60).padStart(2,'0')}:{String(elapsed%60).padStart(2,'0')}</div><div className="speech-controls"><label>{t("源语言 / Source language")}<select disabled><option>{t("英语 / English")}</option></select></label>
      <button disabled={state.status!=='live'} onClick={()=>{const enabled=!ai;setAI(enabled);controller.current?.enableSpeech(enabled);}}>{ai?t("停用 AI 翻译 / Disable AI translation"):t("启用 AI 翻译 / Enable AI translation")}</button>
      {state.speechError && <p role="alert">{state.speechError}</p>}
      <p data-testid="speech-status">{t("语音模型 / Speech:")}{state.speech?.status?.state || 'disabled'}</p>
      {state.speech?.status?.message && <p role="status">{state.speech.status.message}</p>}
      <p>{t("目标语言 / Targets:")}{state.speech?.status?.targets.join(', ') || '—'} {t("· 队列 / Queue:")}{state.speech?.status?.queue_depth || 0}</p>
      <p data-testid="transcript">{t("原文 / Transcript:")}{state.transcript || t("暂无 / None")}</p>
      {state.speechLatency!=null && <p>{t("捕获结束至原文显示 / Capture end → transcript:")}{Math.round(state.speechLatency)} ms</p>}
    </div>
    <div className="studio-grid"><div><Video stream={local} local />
      <div className="media-controls"><label>{t("摄像头 / Camera")}<select value={camera} disabled={active || !!local} onChange={event => setCamera(event.target.value)}><option value="">{t("系统默认 / Default")}</option>{devices.filter(d => d.kind === 'videoinput').map((d,i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Camera ${i+1}`}</option>)}</select></label>
      <label>{t("麦克风 / Microphone")}<select value={microphone} disabled={active || !!local} onChange={event => setMicrophone(event.target.value)}><option value="">{t("系统默认 / Default")}</option>{devices.filter(d => d.kind === 'audioinput').map((d,i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microphone ${i+1}`}</option>)}</select></label>
      <button disabled={active || !!local} onClick={() => controller.current?.prepare(camera,microphone)}>{t("启用摄像头与麦克风 / Enable camera & mic")}</button>
      <button disabled={!local} onClick={() => controller.current?.toggle('audio')}>{local?.getAudioTracks()[0]?.enabled ? t("静音 / Mute mic") : t("取消静音 / Unmute mic")}</button>
      <button disabled={!local} onClick={() => controller.current?.toggle('video')}>{local?.getVideoTracks()[0]?.enabled ? t("关闭摄像头 / Disable camera") : t("开启摄像头 / Enable camera")}</button>
      <button disabled={!local || active} onClick={() => controller.current?.start()}>{t("开始直播 / Start stream")}</button>
      <button disabled={!local && !active} onClick={() => controller.current?.end()}>{t("结束并释放设备 / End & release devices")}</button></div>
      {join && <p className="join-link">{t("观众链接 / Viewer link:")}<a data-testid="join-link" href={join} target="_blank" rel="noreferrer">{join}</a></p>}
      <p className="muted">{t("仅本机或已验证的安全环境。选择其他设备前请结束并释放设备。 / End and release devices before selecting another input.")}</p>
    </div><div><label>{t("选择商品 / Select product")}<select aria-label="Select product" value={product} onChange={event => setProduct(event.target.value)}><option value="">{t("未选择商品 / No product")}</option>{products.map(({product:p}) => <option key={p.id} value={p.id}>{p.localized_names[locale] || p.name}{p.synthetic ? ' ['+t('合成 / SYNTHETIC')+']' : ''}</option>)}</select></label>{catalogError && <p role="alert">{catalogError}</p>}{products.length === 0 && <p>{t("目录暂无商品 / Catalog is empty")}</p>}<ActiveProduct id={product || null} language={locale} /></div></div>
  <div className="integration-slots"><div data-integration-slot="scenes">    <JourneyControls controller={controller} productId={state.snapshot?.product_id || null} local={state.local} />
</div><div data-integration-slot="prizes"><PrizeDrawControls role="seller" draw={state.draw} error={state.drawError} active={state.status==='live'} onAction={a=>controller.current?.draw(a)} />
</div></div><LiveCommerce role="seller" productId={state.snapshot?.product_id||null} chat={state.chat} error={state.chatError} active={state.status==='live'} onSend={(text,language,reply)=>controller.current?.chatMessage(text,language,reply)}/></section>;
}
