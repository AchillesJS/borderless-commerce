import { useLocale } from '../design/locale';
import { useEffect, useRef, useState } from 'react';

export default function Video({ stream, local = false, testId }: {stream: MediaStream | null; local?: boolean; testId?: string}) {

  const {t}=useLocale();
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const video = ref.current!;
    let active = true;
    video.srcObject = stream;
    setBlocked(false);
    if (stream) video.play().then(() => { if(active) setBlocked(false); }).catch(() => { if(active) setBlocked(true); });
    return () => { active = false; video.pause(); video.srcObject = null; };
  }, [stream]);
  return <div className="video-stage"><video ref={ref} autoPlay playsInline muted={local} controls={!local} data-testid={testId || (local ? 'local-video' : 'remote-video')} />
    {!stream && <p>{t("等待媒体 / Waiting for media")}</p>}
    {blocked && <button onClick={() => ref.current!.play().then(() => setBlocked(false)).catch(() => setBlocked(true))}>{t("点击播放音视频 / Play audio & video")}</button>}

  </div>;
}
