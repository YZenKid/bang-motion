import React from 'react';
import {Composition, staticFile} from 'remotion';
import {BangMotion} from './BangMotion';

type Meta = {W: number; H: number; DURATION: number};
type Props = {fps: number};

/* Ukuran dan durasi dibaca dari public/bang-meta.json (ditulis prep.mjs dari window.OPENER),
   tidak ditulis keras di sini — 16:9 dan 9:16 sama-sama benar. fps bisa diganti: --props='{"fps":60}'. */
export const Root: React.FC = () => (
  <Composition
    id="BangMotion"
    component={BangMotion}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={30}
    defaultProps={{fps: 30} satisfies Props}
    calculateMetadata={async ({props}) => {
      let meta: Meta;
      try {
        meta = await fetch(staticFile('bang-meta.json')).then((r) => r.json());
      } catch {
        throw new Error('public/bang-meta.json tidak ditemukan — jalankan dulu: node prep.mjs <index.html>');
      }
      return {
        width: meta.W,
        height: meta.H,
        fps: props.fps,
        durationInFrames: Math.ceil(meta.DURATION * props.fps),
      };
    }}
  />
);
