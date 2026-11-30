import JourneyControls from '../features/virtual-journey/JourneyControls';
import PrizeDrawControls from '../features/prize-draw/PrizeDrawControls';
import LiveCommerce from '../intelligence/LiveCommerce';
import { useEffect, useState } from 'react';
import type { ProductSummary } from '../../../contracts/types';
import { useMedia } from '../media/useMedia';
import Video from '../media/Video';
import ActiveProduct from '../media/ActiveProduct';

export default function Studio() {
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
      if (!response.ok) throw new Error('商品目录加载失败 / Catalog unavailable');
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
  const active = ['starting','live','reconnecting'].includes(state.status);
  const local = state.local;
  const join = state.snapshot ? `${location.origin}/live?session=${state.snapshot.session_id}` : '';
  return <section><span className="eyebrow">BORDERLESS STUDIO</span><h2>直播演播室 / Studio</h2>
    <p>状态 / Session: <strong data-testid="session-status">{state.status}</strong> · 已连接观众 / Connected viewers: <strong data-testid="viewer-count">{state.connected}</strong> / 3 · 已加入 / Joined: {state.snapshot?.viewer_ids.length || 0}</p>
    {state.error && <p role="alert">{state.error}</p>}
    {state.purchases.length>0 && <div className="simulation-confirmation" data-testid="seller-purchases"><h3>模拟购买通知 / Simulated purchase notifications</h3><p>非真实销售，无付款 / Not real sales; no payments</p>{state.purchases.map(item=><p key={item.request_id}>SIMULATION · {item.quantity} × {item.product_id} · {item.price.original_total?.formatted} · {item.price.estimated_total?.formatted || '无转换估价 / No estimate'}</p>)}</div>}
    <div className="speech-controls"><label>源语言 / Source language<select disabled><option>英语 / English</option></select></label>
      <button disabled={state.status!=='live'} onClick={()=>{const enabled=!ai;setAI(enabled);controller.current?.enableSpeech(enabled);}}>{ai?'停用 AI 翻译 / Disable AI translation':'启用 AI 翻译 / Enable AI translation'}</button>
      {state.speechError && <p role="alert">{state.speechError}</p>}
      <p data-testid="speech-status">语音模型 / Speech: {state.speech?.status?.state || 'disabled'}</p>
      {state.speech?.status?.message && <p role="status">{state.speech.status.message}</p>}
      <p>目标语言 / Targets: {state.speech?.status?.targets.join(', ') || '—'} · 队列 / Queue: {state.speech?.status?.queue_depth || 0}</p>
      <p data-testid="transcript">原文 / Transcript: {state.transcript || '暂无 / None'}</p>
      {state.speechLatency!=null && <p>捕获结束至原文显示 / Capture end → transcript: {Math.round(state.speechLatency)} ms</p>}
    </div>
    <JourneyControls controller={controller} productId={state.snapshot?.product_id || null} local={state.local} />
    <PrizeDrawControls role="seller" draw={state.draw} error={state.drawError} active={state.status==='live'} onAction={a=>controller.current?.draw(a)} />
    <div className="studio-grid"><div><Video stream={local} local />
      <div className="media-controls"><label>摄像头 / Camera<select value={camera} disabled={active || !!local} onChange={event => setCamera(event.target.value)}><option value="">系统默认 / Default</option>{devices.filter(d => d.kind === 'videoinput').map((d,i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Camera ${i+1}`}</option>)}</select></label>
      <label>麦克风 / Microphone<select value={microphone} disabled={active || !!local} onChange={event => setMicrophone(event.target.value)}><option value="">系统默认 / Default</option>{devices.filter(d => d.kind === 'audioinput').map((d,i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microphone ${i+1}`}</option>)}</select></label>
      <button disabled={active || !!local} onClick={() => controller.current?.prepare(camera,microphone)}>启用摄像头与麦克风 / Enable camera & mic</button>
      <button disabled={!local} onClick={() => controller.current?.toggle('audio')}>{local?.getAudioTracks()[0]?.enabled ? '静音 / Mute mic' : '取消静音 / Unmute mic'}</button>
      <button disabled={!local} onClick={() => controller.current?.toggle('video')}>{local?.getVideoTracks()[0]?.enabled ? '关闭摄像头 / Disable camera' : '开启摄像头 / Enable camera'}</button>
      <button disabled={!local || active} onClick={() => controller.current?.start()}>开始直播 / Start stream</button>
      <button disabled={!local && !active} onClick={() => controller.current?.end()}>结束并释放设备 / End & release devices</button></div>
      {join && <p className="join-link">观众链接 / Viewer link: <a data-testid="join-link" href={join} target="_blank" rel="noreferrer">{join}</a></p>}
      <p className="muted">仅本机或已验证的安全环境。选择其他设备前请结束并释放设备。 / End and release devices before selecting another input.</p>
    </div><div><label>选择商品 / Select product<select aria-label="Select product" value={product} onChange={event => setProduct(event.target.value)}><option value="">未选择商品 / No product</option>{products.map(({product:p}) => <option key={p.id} value={p.id}>{p.localized_names['zh-CN'] || p.name}{p.synthetic ? ' [合成 / Synthetic]' : ''}</option>)}</select></label>{catalogError && <p role="alert">{catalogError}</p>}{products.length === 0 && <p>目录暂无商品 / Catalog is empty</p>}<ActiveProduct id={product || null} /></div></div>
  <LiveCommerce role="seller" productId={state.snapshot?.product_id||null} chat={state.chat} error={state.chatError} active={state.status==='live'} onSend={(text,language,reply)=>controller.current?.chatMessage(text,language,reply)}/></section>;
}
