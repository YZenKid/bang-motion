import React, {useEffect, useRef, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

type Opener = {
  ready: boolean;
  seek: (t: number) => void;
  seekFrame?: (t: number) => unknown;
  clipsReady?: () => boolean;
};
type BangWindow = Window & {OPENER?: Opener};

const bangWindow = (el: HTMLIFrameElement | null) => el?.contentWindow as BangWindow | null | undefined;
const twoFrames = (w: Window) =>
  new Promise<void>((res) => w.requestAnimationFrame(() => w.requestAnimationFrame(() => res())));

const WAIT_MS = 20000;

/* Memutar halaman Bang Motion (public/bang/index.html, ?clean=1 = tanpa autoplay) di dalam iframe.
   Tiap frame Remotion: OPENER.seekFrame(t) (bila ada klip video) atau OPENER.seek(t), t = frame / fps,
   lalu dua requestAnimationFrame supaya halaman selesai menggambar — urutan yang sama dengan export-frames.mjs.
   Remotion hanya melihat satu layer utuh; elemen di dalam halaman tidak bisa dianimasikan dari React. */
export const BangMotion: React.FC<{fps?: number}> = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [loadHandle] = useState(() => delayRender('bang-motion: menunggu OPENER.ready', {timeoutInMilliseconds: WAIT_MS + 20000}));

  useEffect(() => {
    const t0 = Date.now();
    const poll = setInterval(() => {
      const o = bangWindow(ref.current)?.OPENER;
      if (o?.ready && (!o.clipsReady || o.clipsReady())) {
        clearInterval(poll);
        setReady(true);
        continueRender(loadHandle);
      } else if (Date.now() - t0 > WAIT_MS) {
        clearInterval(poll);
        cancelRender(new Error('OPENER.ready tidak pernah true — sudah menjalankan `node prep.mjs <index.html>` agar public/bang/index.html ada?'));
      }
    }, 100);
    return () => clearInterval(poll);
  }, [loadHandle]);

  useEffect(() => {
    if (!ready) return;
    const w = bangWindow(ref.current);
    const o = w?.OPENER;
    if (!w || !o) return;
    const handle = delayRender(`bang-motion: seek frame ${frame}`);
    const t = frame / fps;
    (async () => {
      try {
        if (o.seekFrame) await o.seekFrame(t);
        else o.seek(t);
        await twoFrames(w);
        continueRender(handle);
      } catch (e) {
        cancelRender(e as Error);
      }
    })();
  }, [frame, fps, ready]);

  return (
    <iframe
      ref={ref}
      src={`${staticFile('bang/index.html')}?clean=1`}
      style={{width, height, border: 0, display: 'block', background: '#000'}}
    />
  );
};
