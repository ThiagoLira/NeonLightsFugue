# Neon Lights Fugue

A real-time 3D visualization of Bach's Fugue No. 2 in C minor (BWV 847) built with Three.js and Tone.js. The visualization maps musical structure — pitch classes, harmonic intervals, melodic intervals, and fugue subject entries — onto nested geometric forms inspired by Kepler's *Mysterium Cosmographicum*.

**[Live demo](https://thiagolira.blot.im/_projects/bach_viz/)**

## What You're Seeing

The visualization has four concentric zones, from center outward:

**Kepler Solids (center)** — Five nested Platonic solids (octahedron, icosahedron, dodecahedron, tetrahedron, cube) that rotate together. Each solid lights up green when a specific harmonic interval sounds between simultaneous notes. Edge-outline echoes and orbital spheres cover all 12 interval classes.

**Voice Torus Rings (middle)** — Three concentric rings of 12 arc segments each, one ring per fugal voice (soprano, alto, bass). Each segment maps to a chromatic pitch class. When a voice plays a note, its pitch-class segment glows in the voice's neon color. During fugue subject/answer entries, the active segments flash white.

**Decorative Rings** — Thin wireframe tori at various radii and slight tilts, filling visual gaps between zones. Slowly counter-rotate for ambient motion.

**Saturn Rings (outer)** — Three distant orbital rings (one per voice) showing melodic intervals. Each ring is tilted off-axis and slowly precesses around the structure. Subdued colors keep focus on the center.

## Project Structure

```
NeonLightsFugue/
├── README.md                    This file
├── music/
│   └── bwv847_fugue_c_minor/    MIDI source files
│       ├── BWV847_all_voices.mid  3-track combined (used by the app)
│       ├── BWV847_soprano.mid     Isolated voice tracks
│       ├── BWV847_alto.mid
│       ├── BWV847_bass.mid
│       └── original.mid           Original bachcentral.com source
├── tools/
│   ├── create_bach_voices.py      Python/music21 voice separation script
│   └── bach_fugue_voice_separation_guide.md
└── web/                           Vite + Three.js + Tone.js app
    ├── index.html
    ├── vite.config.js
    ├── package.json
    ├── GUIDE.md                   Detailed implementation walkthrough
    ├── public/midi/               MIDI file served to the browser
    └── src/
        ├── main.js                Entry point, animation loop
        ├── midi-loader.js         MIDI parsing (@tonejs/midi)
        ├── audio-engine.js        Tone.js Sampler + Transport
        ├── scene.js               Three.js scene, camera, bloom
        ├── ui.js                  UI controls + dev panel
        ├── constants.js           Lanes viz constants
        ├── style.css              Dark theme styling
        └── viz/
            ├── polygon.js         Polygon visualization (main)
            ├── polygon-config.js  All polygon viz parameters
            ├── lanes.js           Linear lanes visualization
            └── lanes-config.js    Lanes viz parameters
```

## Build & Run

```bash
cd web
npm install
npm run dev        # Dev server at localhost:5173
npm run build      # Production build → dist/
```

Requires Node.js 18+. No other dependencies.

## Deploy to Static Hosting

The app builds with relative asset paths (`base: './'` in vite.config.js), so it works from any subdirectory:

```bash
cd web && npm run build
cp -r dist/* /your/static/site/path/
```

## Dependencies

| Package | Purpose |
|---------|---------|
| [three](https://threejs.org/) | 3D rendering (WebGL), bloom post-processing |
| [tone](https://tonejs.github.io/) | Web Audio scheduling, Salamander Grand Piano sampler |
| [@tonejs/midi](https://github.com/Tonejs/Midi) | MIDI file parsing (ticks → seconds) |
| [vite](https://vitejs.dev/) | Dev server + bundler |

## Audio

Piano samples are the [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander/) loaded from the Tone.js CDN (~3MB). All notes are pre-scheduled on `Tone.Transport` before playback — the animation loop reads the transport clock each frame for sample-accurate synchronization.

## License

MIDI transcription source: [bachcentral.com](http://bachcentral.com). Salamander Grand Piano samples: CC-BY 3.0.
