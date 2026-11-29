import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../core/db';
import type { Cue, Theme } from '../core/model';
import { WebPowerPointStage } from './WebPowerPoint';

export function useMediaURL(id?: string) {
  const asset = useLiveQuery(() => id ? db.media.get(id) : undefined, [id]);
  const [url, setUrl] = useState<string>();
  useEffect(() => { if (!asset) { setUrl(undefined); return; } const objectUrl = URL.createObjectURL(asset.blob); setUrl(objectUrl); return () => URL.revokeObjectURL(objectUrl); }, [asset]);
  return url;
}
function BaseStage({ cue, theme, mode = 'live', full = false, playing = true }: { cue: Cue; theme: Theme; mode?: 'live' | 'clear' | 'black'; full?: boolean; playing?: boolean }) {
  const originalSlide = cue.type === 'image' && cue.originalSlide;
  const url = useMediaURL(cue.mediaId); const video = useRef<HTMLVideoElement>(null);
  const backgroundURL = useMediaURL(originalSlide ? undefined : theme.backgroundMediaId); const backgroundVideo = useRef<HTMLVideoElement>(null);
  const [playbackNotice, setPlaybackNotice] = useState('');
  const content = useRef<HTMLDivElement>(null); const text = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => { if (!content.current || !text.current) return; const parent = content.current; const element = text.current; element.style.fontSize = `${theme.fontSize}cqw`; let size = parseFloat(getComputedStyle(element).fontSize); let attempts = 0; while ((parent.scrollHeight > parent.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1) && attempts++ < 100 && size > 1) { size *= 0.94; element.style.fontSize = `${size}px`; } };
    fit(); const observer = new ResizeObserver(fit); if (content.current) observer.observe(content.current); void document.fonts.ready.then(fit); return () => observer.disconnect();
  }, [cue.id, cue.text, cue.subtitle, cue.overline, cue.layout, theme.fontSize, theme.font, theme.align, theme.safeMargin, theme.lineHeight, theme.letterSpacing, theme.weight, theme.textPanel, theme.verticalAlign, mode]);
  useEffect(() => { if (!backgroundVideo.current) return; if (playing && mode !== 'black') void backgroundVideo.current.play().catch(() => {}); else backgroundVideo.current.pause(); }, [playing, mode, backgroundURL]);
  useEffect(() => {
    const element = video.current;
    if (!full || !element || !cue.mediaId) return;
    const key = `lumen-video-position-${cue.mediaId}`;
    let restored = false;
    const restore = () => {
      let seconds = 0;
      try { seconds = Number(localStorage.getItem(key)) || 0; } catch { /* Storage optional. */ }
      if (Number.isFinite(seconds) && seconds > 0 && Number.isFinite(element.duration) && seconds < element.duration) element.currentTime = seconds;
      restored = true;
    };
    const remember = () => {
      if (!restored || !Number.isFinite(element.currentTime)) return;
      try { localStorage.setItem(key, String(element.currentTime)); } catch { /* Keep playback available. */ }
    };
    element.addEventListener('loadedmetadata', restore);
    element.addEventListener('timeupdate', remember);
    if (element.readyState >= 1) restore();
    return () => { remember(); element.pause(); element.removeEventListener('loadedmetadata', restore); element.removeEventListener('timeupdate', remember); };
  }, [full, cue.mediaId, url]);
  useEffect(() => {
    const element = video.current; let active = true;
    setPlaybackNotice('');
    if (!element) return;
    if (playing && mode !== 'black') void element.play().catch(error => {
      if (active && full && error.name !== 'AbortError') setPlaybackNotice(error.name === 'NotAllowedError' ? 'activate' : 'error');
    });
    else element.pause();
    return () => { active = false; element.pause(); };
  }, [playing, mode, url, full]);
  // PowerPoint itself draws above this window. Never substitute a static preview
  // or reveal an older verse if the native window is hidden or the helper stops.
  if (full && cue.nativePowerPoint) return <div className="stage full-stage is-black" data-testid="output-stage"><div className="black-cover" /></div>;
  return <div className={`stage bg-${theme.background} ${originalSlide ? 'stage-original-slide' : ''} ${mode === 'black' ? 'is-black' : ''} ${full ? 'full-stage' : ''} ${playing && mode !== 'black' ? '' : 'motion-paused'}`} style={{ color: theme.color }} data-testid={full ? 'output-stage' : undefined}>
    {!originalSlide && <div className={`stage-background motion-${theme.motion ?? 'none'} bg-${theme.background}`} style={{ animationDuration: `${theme.motionSpeed ?? 40}s` }}>
      {backgroundURL && (theme.backgroundMediaType === 'video' ? <video ref={backgroundVideo} src={backgroundURL} muted loop playsInline className="custom-background" /> : <img src={backgroundURL} alt="" className="custom-background" />)}
    </div>}
    {cue.type === 'image' && url && (!originalSlide || mode === 'live') && <img className="stage-media" src={url} alt={originalSlide ? cue.label : ''} />}
    {cue.type === 'video' && url && <video key={url} ref={video} className="stage-media" src={url} preload="metadata" muted={!full} loop playsInline onError={() => { if (full) setPlaybackNotice('error'); }} />}
    {!originalSlide && <div className="stage-shade" style={{ background: `rgba(0,0,0,${theme.dim})` }} />}
    {!originalSlide && mode === 'live' && <div ref={content} key={cue.id + cue.text} className={`stage-content layout-${cue.layout ?? 'standard'} text-panel-${theme.textPanel ?? 'none'} ${theme.transition === 'fade' ? 'stage-fade' : ''}`} style={{ inset: `${theme.safeMargin ?? 10}%`, right: cue.layout === 'editorial' ? '42%' : undefined, top: cue.layout === 'lower-third' ? '57%' : undefined, justifyContent: cue.layout === 'lower-third' ? 'flex-end' : theme.verticalAlign === 'top' ? 'flex-start' : theme.verticalAlign === 'bottom' ? 'flex-end' : 'center', textAlign: cue.layout === 'editorial' || cue.layout === 'lower-third' ? 'left' : theme.align, fontFamily: theme.font === 'serif' ? 'Georgia, serif' : undefined }}>
      {cue.overline && <div className="stage-overline">{cue.overline}</div>}
      <div ref={text} className="stage-text" style={{ fontSize: `${theme.fontSize}cqw`, fontWeight: theme.weight ?? '500', lineHeight: theme.lineHeight ?? 1.38, letterSpacing: `${theme.letterSpacing ?? -0.015}em` }}>{cue.text}</div>
      {cue.subtitle && <div className={`stage-subtitle ${cue.type === 'song' ? 'copyright' : ''}`}>{cue.subtitle}</div>}
    </div>}
    {full && cue.type === 'video' && mode !== 'black' && playbackNotice && <div className="video-playback-notice" role="alert">
      {playbackNotice === 'activate' ? <button className="button primary" onClick={() => {
        const element = video.current; if (!element || !playing) return;
        element.muted = false;
        void element.play().then(() => setPlaybackNotice('')).catch(() => setPlaybackNotice('error'));
      }}>Activar sonido y reproducir</button> : <span>No se pudo reproducir este video. Revisa el formato del archivo en el panel.</span>}
    </div>}
    {mode === 'black' && <div className="black-cover" />}
  </div>;
}

type StageProps = { cue: Cue; theme: Theme; mode?: 'live' | 'clear' | 'black'; full?: boolean; playing?: boolean };
/** PowerPoint para la Web cues use Microsoft's viewer; everything else keeps Lumen's renderer. */
export function Stage(props: StageProps) {
  return props.cue.webPowerPoint ? <WebPowerPointStage cue={props.cue} mode={props.mode ?? 'live'} full={!!props.full} /> : <BaseStage {...props} />;
}
