# Implementation Guide — Neon Lights Fugue

## Architecture Overview

```
BWV847_all_voices.mid
        │
   midi-loader.js          Parse MIDI → structured note arrays
        │
   ┌────┴────┐
   │         │
audio-engine.js    polygon.js (+ polygon-config.js)
   │                    │
Tone.Transport      Three.js scene
(audio clock)       (wireframe geometry + bloom)
   │                    │
   └────┬────┘
        │
     main.js               Animation loop reads Transport.seconds
        │                   each frame, updates colors + rotations
     scene.js               Renderer, camera, OrbitControls, bloom
        │
     ui.js                  Play/pause, time display, dev panel
```

Data flows in one direction: MIDI file → parsed note arrays → two parallel consumers (audio scheduling and 3D rendering), synchronized by reading the audio transport clock every animation frame.

---

## File Map

```
web/src/
  main.js               Entry point — loads MIDI, creates scene, runs animation loop
  midi-loader.js         MIDI parsing with @tonejs/midi
  audio-engine.js        Tone.Sampler (Salamander Grand Piano) + Transport scheduling
  scene.js               Three.js scene, PerspectiveCamera, OrbitControls, UnrealBloomPass
  ui.js                  Play/pause button, time display, dev panel with interval lights
  constants.js           Lanes visualization constants (legacy, used by lanes.js)
  style.css              Dark theme, overlay positioning, dev panel styles
  viz/
    polygon.js           ★ Main visualization — Kepler solids, torus rings, orbital arcs
    polygon-config.js    All tunable parameters for the polygon visualization
    lanes.js             Alternative linear lanes visualization
    lanes-config.js      Lanes configuration
```

---

## The Core Problem: Syncing Audio and Visuals

A browser has two independent clocks:

- **Audio clock** (`AudioContext.currentTime`) — sample-accurate, hardware-driven, never drifts
- **Display clock** (`requestAnimationFrame`) — fires at ~60Hz, subject to GC pauses and tab throttling

Using `setTimeout` or `Date.now()` for visual timing drifts from the audio within seconds. The solution is the **"read the audio clock" pattern**:

```
Audio:   Pre-schedule all notes on Tone.Transport (hardware-accurate)
Visual:  Every frame, READ Tone.Transport.seconds and update the 3D scene
```

The animation loop never keeps its own timer. It asks the audio engine "what time is it?" every frame. Maximum drift: 1 frame (~16ms at 60Hz) — imperceptible.

---

## Module Walkthrough

### 1. `midi-loader.js` — MIDI Parsing

`@tonejs/midi` converts MIDI ticks to seconds automatically. We never do BPM math.

Each note becomes:
```js
{
  time: number,       // onset in seconds
  duration: number,   // length in seconds
  midi: number,       // MIDI note number (60 = C4)
  name: string,       // "C4", "Eb5", etc.
  velocity: number,   // 0–1
  endTime: number,    // time + duration (precomputed)
}
```

Voices are sorted by **average pitch** (descending) so voice 0 is always soprano, voice 1 alto, voice 2 bass — regardless of MIDI track order. The loader also computes `minMidi`, `maxMidi`, `pitchCenter`, and `totalDuration` for layout purposes.

### 2. `audio-engine.js` — Sound

Uses the **Salamander Grand Piano** — 30 multisampled MP3s loaded from the Tone.js CDN (~3MB). The sampler pitch-shifts between samples.

All notes are **pre-scheduled** on `Tone.Transport` before playback starts:

```js
transport.schedule((time) => {
  sampler.triggerAttackRelease(note.name, note.duration, time, note.velocity);
}, note.time);
```

This is the "schedule-all-upfront" pattern — zero per-frame audio work. The `time` parameter in the callback is the **audio-clock time**, not wall-clock, so playback is sample-accurate.

**Browser autoplay policy:** `Tone.start()` must be called inside a click handler. The play button triggers this.

### 3. `scene.js` — Three.js Setup

Standard Three.js scene with:

- **OrbitControls** — drag to rotate, scroll to zoom, pan with right-click
- **UnrealBloomPass** — glow post-processing pipeline:
  1. `RenderPass` renders the scene to a texture
  2. `UnrealBloomPass` extracts bright pixels above a threshold, blurs them
  3. `OutputPass` composites the blurred glow back on top

The bloom threshold (0.12) is set very low because we use `MeshBasicMaterial` with wireframe mode — the material colors directly control pixel brightness. Anything above near-black glows.

### 4. `main.js` — Orchestrator & Animation Loop

Initialization sequence:
1. Set up UI (play button, viz selector, dev panel)
2. Parse MIDI file
3. Create Three.js scene with bloom
4. Set camera from current visualization's defaults
5. Create visualization state (all geometry)
6. Load piano samples (~3MB from CDN)
7. Pre-schedule all audio events
8. Start animation loop

The animation loop:
```js
function animate() {
  requestAnimationFrame(animate);
  const currentTime = getTransportSeconds();     // READ the audio clock
  currentViz.update(vizState, currentTime, ...); // Update all geometry colors
  controls.update();                              // Apply damping
  composer.render();                              // Render with bloom
}
```

Supports hot-switching between visualizations (polygon / lanes) via the dropdown.

### 5. `ui.js` — Controls & Dev Panel

The UI creates:
- Play/pause toggle (triggers `Tone.start()`)
- Time display (mm:ss)
- Viz selector dropdown
- **"For Music Theory Nerds" panel** — a slide-out overlay with:
  - 12 rows of harmony lights (one per interval class, green = active)
  - 12 rows of melody lights (3 voice-colored dots per row)
  - A structural guide explaining what each visual element represents

Lights are toggled via `classList.toggle('on', ...)` — CSS handles the glow with `box-shadow`.

---

## The Polygon Visualization — Deep Dive

This is the primary visualization (`polygon.js` + `polygon-config.js`). Everything is built in `create()`, animated in `update()`, and cleaned up in `dispose()`.

### Spatial Layout (radii from center)

```
Zone                         Radii        Purpose
─────────────────────────────────────────────────────
Kepler solids (center)       0.7 – 9.0    Harmonic intervals
  Inner orbital sphere       0.7          Interval 10 (m7)
  Octahedron                 1.6          Interval 0 (unison)
  Icosahedron                3.0          Interval 1 (m2)
  Dodecahedron               4.4          Interval 2 (M2)
  Tetrahedron                6.0          Interval 3 (m3)
  Cube                       7.6          Interval 4 (M3)
  Edge echoes                1.72 – 8.2   Intervals 5–9 (P4 through M6)
  Outer orbital sphere       9.0          Interval 11 (M7)

Gap (deco rings fill)        9 – 14

Voice torus rings            14 – 20      Pitch classes
  Bass                       14           12 arc segments
  Alto                       17           12 arc segments
  Soprano                    20           12 arc segments

Gap (deco rings fill)        20 – 32

Outer orbital arcs           32 – 38      Melodic intervals
  Soprano                    32           12 arc segments, tilted + orbiting
  Alto                       35           12 arc segments, tilted + orbiting
  Bass                       38           12 arc segments, tilted + orbiting

Radial spokes               2 – 40       12 lines connecting center to edge
```

Camera is at z = -65, looking at origin.

### 5.1 Kepler Solids — Harmonic Intervals

Inspired by Kepler's *Mysterium Cosmographicum* (1596), where he modeled planetary orbits as nested Platonic solids separated by inscribed spheres.

**Construction** (`create()`, lines 105–142):

Each entry in `KEPLER_SOLIDS` config specifies type, radius, detail level, dim color, and whether to use `EdgesGeometry`. The builder loop handles all 5 Platonic solid types plus spheres:

```js
for (const layer of C.KEPLER_SOLIDS) {
  // Geometry factory (octahedron, icosahedron, dodecahedron, tetrahedron, cube, sphere)
  // For cube: convert circumradius to side length: s = r * 2 / √3
  // For edges=true: wrap in EdgesGeometry → LineSegments (thin crisp lines)
  // For edges=false: MeshBasicMaterial wireframe (shows triangulation)
}
```

All solids are children of `centerGroup`, which rotates as a unit.

**12 interval targets:**
- Intervals 0–4: The 5 whole wireframe solids
- Intervals 5–9: Edge-outline echoes of each solid (slightly larger radius, `EdgesGeometry` shows only true geometric edges vs. wireframe triangulation — visually thinner and distinct)
- Intervals 10–11: Wireframe spheres (inner core and outer boundary — the "orbital spheres" from Kepler's model)

**Update** (`update()`, lines 294–318):

For each pair of simultaneously sounding notes, compute `|midi_a - midi_b| mod 12`. The resulting set of intervals maps to Kepler elements by index. Active elements get their bright color; inactive elements fade from bright → dim over `GLOW_FADE_DURATION` (0.25s) using linear interpolation.

### 5.2 Voice Torus Rings — Pitch Classes

**Construction** (`create()`, lines 47–71):

Each voice gets 12 torus arc segments arranged in a circle. Each arc is a `TorusGeometry` with a specific angular extent:

```
arcLength = (2π / 12) - SEGMENT_GAP * 2
```

Arc `d` is rotated by `π/2 - (d/12) * 2π - arcLength/2` so segment 0 starts at the top. All use `MeshBasicMaterial` in wireframe mode with the voice's dim color.

**Update** (`update()`, lines 254–292):

For each voice, collect active notes (where `currentTime` is between `note.time` and `note.endTime`). Map each active note's MIDI number to a pitch class via `midiToDegreeIndex()` (mod 12). Active segments get the bright color; inactive segments fade.

**Motif detection** overrides the bright color to **white** (see section 5.5).

### 5.3 Outer Orbital Arcs — Melodic Intervals

**Construction** (`create()`, lines 176–212):

Same arc geometry as voice rings but at much larger radii (32, 35, 38). Each voice's 12 arcs are grouped into a `THREE.Group` so the entire ring can be tilted and rotated as a unit.

Initial tilts are set from `OUTER_ARC_TILTS` config — each voice ring sits on a slightly different plane (like Saturn's rings viewed from different angles).

**Animation** (`update()`, lines 240–247):

Each ring group gets three simultaneous rotations:
- `rotation.z = time * speed` — in-plane spin
- `rotation.x = baseTilt + sin(time * speed * 0.7) * 0.3` — oscillating X precession
- `rotation.y = baseTilt + cos(time * speed * 0.5) * 0.3` — oscillating Y precession

The sin/cos frequencies are derived from each ring's orbit speed, so the three rings trace independent orbital paths that never quite repeat together.

**Data** (`create()`, lines 144–152):

Melodic intervals are pre-computed at load time. For each voice, notes are sorted chronologically, and each note stores the interval to its predecessor in a `WeakMap`:

```js
interval = |sorted[i].midi - sorted[i-1].midi| mod 12
```

At runtime, active notes look up their melodic interval and light the corresponding arc segment.

### 5.4 Decorative Elements

**Deco rings** (lines 73–82): 7 thin wireframe tori at various radii and tilts, slowly counter-rotating in alternating directions. Purely visual — fill the gaps between zones.

**Radial spokes** (lines 84–103): 12 `LineBasicMaterial` lines from radius 2 to 40, evenly spaced at 30° intervals. Provide radial structure.

### 5.5 Fugue Subject Detection

**The subject:** BWV 847's fugue subject is the first 5 notes of the piece (C-B-C-G-Ab in the alto voice). The interval pattern is `[-1, 1, -5, 1]` (semitones between consecutive notes).

**The answer:** In fugal tradition, the second voice enters with a "tonal answer" — the subject transposed to the dominant with interval adjustments. Here: G-F#-G-C-Eb, intervals `[-1, 1, -7, 3]`.

**Pre-computation** (`create()`, lines 154–174):

For each voice, a sliding window of 5 consecutive notes (sorted by time) computes the 4 intervals between them. If the intervals match either the subject or answer pattern, the occurrence's time range `{start, end}` is recorded.

This runs once at load time. The result is `motifOccurrences[voiceIndex] = [{start, end}, ...]`.

**Runtime** (`update()`, lines 262–266):

Before coloring active segments, the update checks if `currentTime` falls within any motif occurrence for the current voice. If so, `activeC` is set to white (`0xffffff`) instead of the voice's neon bright color. Only the segments that are actually active (sounding a note) turn white — the rest of the ring stays dim.

This means the viewer sees the voice's ring flash white during subject/answer entries while the moving pitch-class pattern remains visible.

### 5.6 Color System

All geometry uses `MeshBasicMaterial` (wireframe) or `LineBasicMaterial`. No lighting is used — colors are direct pixel values, and the bloom post-processor makes anything above near-black glow.

**Palette:**
- Voice rings: hot pink (`#ff1080`), electric gold (`#ffdd22`), ice blue (`#22ddff`)
- Kepler solids: swampy greens (`#0a3a14` dim → `#22ff44` bright)
- Edge echoes: darker greens (`#061a08` dim → `#18cc33` bright)
- Outer arcs: muted rose/amber/slate (deliberately subdued to not distract)
- Motif override: pure white (`#ffffff`)

**Fade:** When an element deactivates, it fades from bright → dim over 0.25 seconds using `THREE.Color.lerp()`.

### 5.7 Rotation & Animation

- **Kepler center group**: rotates on X at `0.3 rad/s` and Y at `0.21 rad/s`
- **Deco rings**: slow counter-rotation on Z at `0.03 rad/s`, alternating direction
- **Outer arc groups**: Z spin + sinusoidal X/Y precession (see 5.3)

All rotations use `performance.now() * 0.001` (wall-clock seconds), NOT the audio transport time. This means geometry keeps rotating even when playback is paused.

### 5.8 Disposal

`dispose()` removes all scene objects and frees GPU memory:
- Voice segments: removed from scene, geometry + material disposed
- Deco rings and spokes: same
- Center group: `scene.remove()` + `traverse()` to dispose all children
- Outer arc groups: same traverse pattern
- Bloom settings and scene background are restored to pre-visualization values

---

## The `polygon-config.js` Parameter Reference

Every tunable value lives here. Key sections:

| Section | Parameters | Purpose |
|---------|-----------|---------|
| `RING_RADII` | `[20, 17, 14]` | Voice torus radii [soprano, alto, bass] |
| `VOICE_NEON` | dim/bright per voice | Voice ring colors |
| `DECO_RINGS` | radius, color, tube, segs, tilt | Decorative ring definitions |
| `KEPLER_SOLIDS` | type, radius, detail, color, edges | All 12 center elements |
| `OUTER_ARC_*` | radii, tilts, orbit speeds, tube, colors | Orbital melodic arcs |
| `MOTIF_PATTERNS` | interval arrays | Fugue subject + answer patterns |
| `BLOOM_*` | strength, threshold, radius | Post-processing glow |
| `CAMERA_POSITION` | `{x, y, z}` | Initial camera placement |

---

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `three` | ^0.183 | 3D rendering, geometry, bloom post-processing |
| `@tonejs/midi` | ^2.0 | MIDI file parsing (ticks → seconds) |
| `tone` | ^15.1 | Web Audio (Sampler, Transport scheduling) |
| `vite` | ^7.3 | Dev server + production bundler |

Build: `cd web && npm run dev` (dev) or `npm run build` (production → `dist/`).
