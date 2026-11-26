import {Config} from '@remotion/cli/config';

/* Halaman Bang Motion (WebGL/Three.js, filter SVG) jauh lebih cepat dan tidak crash dengan GL "angle":
   uji di mesin ini — 60 frame 13 dtk dengan angle; tanpa itu 108 frame 4,5 mnt lalu browser crash. */
Config.setChromiumOpenGlRenderer('angle');
