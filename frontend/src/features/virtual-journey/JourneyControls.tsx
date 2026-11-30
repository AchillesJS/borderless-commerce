import Video from '../../media/Video';
import { useState } from 'react';
import type { MediaSession } from '../../media/Session';
import { useVirtualJourney } from './useVirtualJourney';
export default function JourneyControls({controller, productId, local}: {controller: React.RefObject<MediaSession | null>; productId: string | null; local: MediaStream | null}) {
  const [language,setLanguage] = useState('en');
  const journey = useVirtualJourney(controller, productId, local);
  const scene = journey.manifest?.scenes.find(s => s.id === journey.selected) || null;
  return <fieldset disabled={!local}><legend>虚拟旅程 / Virtual Journey</legend>
    <label>Import scene manifest<input aria-label="Import scene manifest" type="file" accept="application/json,.json" disabled={!productId} onChange={e => {const f=e.target.files?.[0];if(f)void journey.load(f);e.target.value='';}} /></label>
    <p>Import local, attributed, evidence-backed scenes for the selected product. No scenes loaded automatically.</p>
    <label>Scene language<select aria-label="Scene language" value={language} onChange={e => setLanguage(e.target.value)}><option value="en">English</option><option value="zh-CN">简体中文</option></select></label>
    <select aria-label="Broadcast scene" value={journey.selected} onChange={e => void journey.select(journey.manifest?.scenes.find(s=>s.id===e.target.value) || null)}><option value="camera">Live camera</option>{journey.manifest?.scenes.map(s=><option key={s.id} value={s.id} data-scene-title data-en={s.titles.en || Object.values(s.titles)[0]} data-zh={s.titles['zh-CN']}>{s.synthetic?'SYNTHETIC · ':''}{s.titles[language] || s.titles.en || Object.values(s.titles)[0]}</option>)}</select>
    <label><input aria-label="Presenter picture-in-picture" type="checkbox" checked={journey.pip} onChange={e => void journey.select(scene,e.target.checked)} />Presenter picture-in-picture</label>
    <button onClick={()=>void journey.select(null,false)}>Return to live camera</button>
    {scene && <p>{scene.descriptions[language] || scene.descriptions.en || Object.values(scene.descriptions)[0]} · {scene.attribution} · Evidence: {scene.evidence.join(', ') || 'SYNTHETIC TEST ONLY'}</p>}
    {local && <div><p>Broadcast preview</p><Video stream={controller.current?.broadcastVideo() || null} local testId="broadcast-preview" /></div>}
    {journey.error && <p role="alert">{journey.error}</p>}
  </fieldset>;
}
