import { useEffect, useRef, useState } from 'react';
import { MediaSession, type MediaState } from './Session';

export function useMedia(role: 'seller' | 'viewer') {
  const controller = useRef<MediaSession | null>(null);
  const [state, setState] = useState<MediaState>({status:'idle', error:'', snapshot:null, local:null, remote:null, connected:0, speech:null, transcript:'', subtitle:'', speechLatency:null, speechError:'',purchase:null,purchases:[],purchasePending:false,commerceError:'',chat:null,chatError:'',draw:null,drawError:''});
  useEffect(() => {
    const session = new MediaSession(role, setState);
    controller.current = session;
    return () => { controller.current = null; session.dispose(); };
  }, [role]);
  return { controller, state };
}
