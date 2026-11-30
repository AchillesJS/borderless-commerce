import { useEffect, useRef, useState } from 'react';
import type { MediaSession } from '../../media/Session';
import { parseManifest, type JourneyManifest, type JourneyScene } from './manifest';

export function useVirtualJourney(controller: React.RefObject<MediaSession | null>, productId: string | null, local: MediaStream | null) {
  const [manifest, setManifest] = useState<JourneyManifest | null>(null);
  const [selected, setSelected] = useState('camera');
  const [pip, setPip] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  useEffect(() => {
    ++generation.current; setManifest(null); setSelected('camera'); setPip(false); setError('');
    void controller.current?.scene(null);
    return () => { ++generation.current; };
  }, [productId, local, controller]);
  async function load(file: File) {
    const current = ++generation.current;
    try {
      if (!productId || !local) throw Error('Select a product and enable media first');
      if (file.size > 65536) throw Error('Manifest exceeds 64 KiB');
      const [detail, input] = await Promise.all([fetch('/api/products/' + productId).then(async r => { if (!r.ok) throw Error('Product unavailable'); return r.json(); }), file.text().then(JSON.parse)]);
      const ids = detail.evidence.filter((e: {verification_status:string}) => e.verification_status === 'verified').map((e: {id:string}) => e.id);
      const next = parseManifest(input, productId, ids, detail.product.synthetic);
      if (current !== generation.current) return;
      await controller.current?.scene(null); setManifest(next); setSelected('camera'); setPip(false); setError('');
    } catch (e) { if (current === generation.current) setError(String(e)); }
  }
  async function select(scene: JourneyScene | null, picture = pip) {
    const current = ++generation.current;
    setSelected(scene?.id || 'camera'); setPip(picture);
    try {
      await controller.current?.scene(scene, picture);
      if (current === generation.current) { setSelected(scene?.id || 'camera'); setPip(picture); setError(''); }
    } catch (e) { if (current === generation.current) { setSelected('camera'); setError(String(e)); } }
  }
  return { manifest, selected, pip, error, load, select };
}
