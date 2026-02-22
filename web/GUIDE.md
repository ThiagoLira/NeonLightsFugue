# Bach Fugue 3D Visualizer — Implementation Guide

## Architecture Overview

The app has a clear data flow: **MIDI file** gets parsed into note arrays, which feed two parallel systems — **audio scheduling** (Tone.js) and **3D rendering** (Three.js) — synchronized by a single clock.

```
BWV847_all_voices.mid
        |
   midi-loader.js       Parses MIDI into structured note arrays
        |
   +----+----+
   |         |
audio-engine.js    note-renderer.js
   |                    |
Tone.Transport      Three.js meshes
(audio clock)       (BoxGeometry per note)
   |                    |
   +----+----+
        |
     main.js            Animation loop reads Transport.seconds
        |                each frame, updates glow + camera
     scene.js            Renderer, camera, bloom post-processing
        |
     ui.js               Play/pause, time display
```

## File Map

```
web/
  index.html              Canvas + UI overlay (30 lines)
  src/
    main.js               Entry point, wires everything, animation loop
    midi-loader.js         MIDI parsing with @tonejs/midi
    audio-engine.js        Tone.Sampler + Transport scheduling
    scene.js               Three.js scene, camera, OrbitControls, bloom
    note-renderer.js       Creates/updates 3D note meshes
    ui.js                  Play button, time display
    constants.js           All tunable parameters in one place
    style.css              Dark theme, overlay positioning
  public/
    midi/
      BWV847_all_voices.mid   3-track MIDI (soprano, alto, bass)
```

---

## The Core Problem: Syncing Audio and Visuals

A browser has two independent clocks:

- **Audio clock** (`AudioContext.currentTime`) — sample-accurate, runs on hardware, never drifts
- **Display clock** (`requestAnimationFrame`) — fires at ~60Hz, subject to GC jitter

If you use `setTimeout` or `Date.now()` for visual timing, it will drift from the audio within seconds. The solution is the **"read the audio clock" pattern**:

```
Audio:   Schedule all notes on Tone.Transport (hardware-accurate)
Visual:  Every frame, READ Tone.Transport.seconds and update the scene
```

The animation loop never keeps its own timer. It asks the audio engine "what time is it?" every frame. Maximum drift: 1 frame (~16ms) — imperceptible.

---

## Module Walkthrough

### 1. `constants.js` — The Tuning Panel

Every visual parameter lives here so you can tweak without hunting through code:

```js
// Voice colors: [soprano, alto, bass]
export const VOICE_COLORS = [
  { base: 0xd4a030, emissive: 0xffd060 }, // Soprano: warm gold
  { base: 0x20a0a0, emissive: 0x50ffe0 }, // Alto: teal/cyan
  { base: 0x7030a0, emissive: 0xb060ff }, // Bass: deep purple
];

// Layout — how MIDI data maps to 3D space
export const LANE_SPACING = 4.0;   // X distance between voice lanes
export const PITCH_SCALE = 0.25;   // Y units per semitone
export const TIME_SCALE = 4.0;     // Z units per second of music
export const NOTE_HEIGHT = 0.2;    // Y thickness of a note bar
export const NOTE_WIDTH = 1.5;     // X width of a note bar

// Camera
export const CAMERA_Y_OFFSET = 12;  // Height above the notes
export const CAMERA_Z_BEHIND = 8;   // How far behind the playhead
export const CAMERA_LOOK_AHEAD = 20; // How far ahead the camera looks
export const CAMERA_X_OFFSET = 5;   // Side offset for angled view

// Bloom post-processing
export const BLOOM_STRENGTH = 0.5;
export const BLOOM_RADIUS = 0.25;
export const BLOOM_THRESHOLD = 0.85; // Only pixels brighter than this glow
```

The **coordinate system** is:
```
        Y (pitch)
        ^
        |   Soprano lane (X = -4)
        |   Alto lane    (X =  0)
        |   Bass lane    (X = +4)
        +---------> X (voice lanes)
       /
      Z (time: notes laid out in depth, camera scrolls forward)
```

### 2. `midi-loader.js` — MIDI Parsing

`@tonejs/midi` does the heavy lifting. MIDI files store timing as **ticks** (pulses relative to tempo), but the library converts to **seconds** automatically. We never do BPM math ourselves.

```js
import { Midi } from '@tonejs/midi';

export async function loadMidi(url) {
  const midi = await Midi.fromUrl(url);

  // Filter to tracks that have notes (skip empty conductor track)
  const noteTracks = midi.tracks.filter(track => track.notes.length > 0);

  // Build voice objects with structured note arrays
  const voices = noteTracks.map((track, index) => ({
    index,
    notes: track.notes.map(note => ({
      time: note.time,           // seconds (already converted from ticks)
      duration: note.duration,   // seconds
      midi: note.midi,           // MIDI note number (60 = middle C)
      name: note.name,           // e.g. "C4", "Eb5"
      velocity: note.velocity,   // 0-1
      endTime: note.time + note.duration,
    })),
  }));
```

**Important detail:** Our Python script used `combined.insert(0, p)` which prepends parts, potentially reversing the track order. We fix this by sorting voices by average pitch:

```js
  // Detect voice order by average pitch (soprano = highest, bass = lowest)
  voices.sort((a, b) => {
    const avgA = a.notes.reduce((sum, n) => sum + n.midi, 0) / a.notes.length;
    const avgB = b.notes.reduce((sum, n) => sum + n.midi, 0) / b.notes.length;
    return avgB - avgA; // descending: highest pitch first (soprano)
  });
```

We also compute `pitchCenter` (average of min and max MIDI notes) to center the Y axis around zero in the 3D scene.

### 3. `audio-engine.js` — Sound

Uses the **Salamander Grand Piano** — free, high-quality multisampled piano hosted on a CDN. The sampler loads ~30 MP3 files (~3MB total), one per minor third across the keyboard, and pitch-shifts between them:

```js
export function createSampler() {
  return new Promise((resolve) => {
    sampler = new Tone.Sampler({
      urls: SALAMANDER_URLS,  // { A0: 'A0.mp3', C1: 'C1.mp3', ... }
      baseUrl: 'https://tonejs.github.io/audio/salamander/',
      release: 1,
      onload: () => resolve(sampler),
    }).toDestination();
  });
}
```

All notes are **pre-scheduled** on the Transport before playback starts. This is the "schedule-all-upfront" pattern — zero per-frame audio work:

```js
export function scheduleNotes(voices) {
  const transport = Tone.getTransport();
  transport.cancel(); // clear any previous scheduling

  for (const voice of voices) {
    for (const note of voice.notes) {
      transport.schedule((time) => {
        // `time` is the audio-clock time, not wall-clock — sample-accurate
        sampler.triggerAttackRelease(note.name, note.duration, time, note.velocity);
      }, note.time);
    }
  }
}
```

**Browser autoplay policy:** Browsers block audio until a user gesture. `await Tone.start()` must be called inside a click handler — that's why `startPlayback()` is async and wired to the play button:

```js
export async function startPlayback() {
  await Tone.start();             // Resume AudioContext (requires user gesture)
  Tone.getTransport().start();    // Start the transport clock
}
```

The transport exposes the single source of truth:

```js
export function getTransportSeconds() {
  return Tone.getTransport().seconds;  // Current time in the piece
}
```

### 4. `scene.js` — Three.js Setup

Standard Three.js scene with two additions: **OrbitControls** (interactive camera) and **UnrealBloomPass** (glow effect).

```js
// OrbitControls let the user drag to rotate, scroll to zoom
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
```

**Bloom post-processing** is what makes active notes glow. The pipeline:

1. Render the scene normally to a texture (`RenderPass`)
2. Extract bright pixels above a threshold, blur them (`UnrealBloomPass`)
3. Composite the blurred brightness back on top (`OutputPass`)

```js
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  BLOOM_STRENGTH,     // 0.5 — how intense the glow is
  BLOOM_RADIUS,       // 0.25 — how far the glow spreads
  BLOOM_THRESHOLD     // 0.85 — minimum brightness to trigger glow
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
```

In the animation loop we call `composer.render()` instead of `renderer.render()`.

### 5. `note-renderer.js` — MIDI to 3D Geometry

Each note becomes a `BoxGeometry` (a 3D bar). With ~752 total notes, individual meshes are fine — no instancing needed.

**Positioning** maps MIDI data to 3D coordinates:

```js
// X = voice lane (soprano left, alto center, bass right)
const laneX = (vi - 1) * LANE_SPACING;

// For each note:
mesh.position.x = laneX;
mesh.position.y = (note.midi - pitchCenter) * PITCH_SCALE;  // pitch → height
mesh.position.z = note.time * TIME_SCALE + depth / 2;       // time → depth
```

**The glow mechanism:** Each note uses `MeshStandardMaterial` with an `emissive` property. When a note is inactive, emissive is black (0x000000). When active, it's set to the voice's bright emissive color — this pushes the pixel brightness above the bloom threshold:

```js
export function updateNotes(voiceMeshes, currentTime) {
  for (const meshes of voiceMeshes) {
    for (const mesh of meshes) {
      const { noteTime, noteEndTime, emissiveColor } = mesh.userData;
      const isActive = currentTime >= noteTime && currentTime <= noteEndTime;

      if (isActive) {
        mesh.material.emissive.setHex(emissiveColor);  // bright color
        mesh.material.emissiveIntensity = 0.8;
      } else {
        mesh.material.emissive.setHex(0x000000);        // black = no glow
        mesh.material.emissiveIntensity = 0;
      }
    }
  }
}
```

We store note timing data in `mesh.userData` so the animation loop can check each mesh without maintaining a separate lookup structure.

### 6. `main.js` — The Animation Loop

This is the orchestrator. The initialization sequence:

```js
async function init() {
  const ui = setupUI({ onPlay, onPause, isPlaying });  // 1. UI
  const midiData = await loadMidi('/midi/BWV847_all_voices.mid');  // 2. Parse MIDI
  const { scene, camera, composer, controls } = createScene(canvas);  // 3. Scene
  const voiceMeshes = createNoteMeshes(midiData.voices, ...);  // 4. Notes
  await createSampler();  // 5. Load piano samples (~3MB)
  scheduleNotes(midiData.voices);  // 6. Pre-schedule all audio
  ui.hideLoading();
  ui.enablePlay();
  animate();  // 7. Start render loop
}
```

The animation loop is where the "two clocks" pattern comes together:

```js
let prevTargetZ = 0;

function animate() {
  requestAnimationFrame(animate);

  // READ the audio clock — single source of truth
  const currentTime = getTransportSeconds();

  // Update which notes are glowing
  updateNotes(voiceMeshes, currentTime);

  // Move the playhead plane
  const zPos = currentTime * TIME_SCALE;
  playhead.position.z = zPos;

  // Scroll both OrbitControls target AND camera by the same delta.
  // This preserves the user's rotation/zoom while the scene scrolls.
  const deltaZ = zPos - prevTargetZ;
  controls.target.z += deltaZ;
  camera.position.z += deltaZ;
  prevTargetZ = zPos;

  controls.update();  // Apply damping
  ui.updateTime(currentTime);
  composer.render();  // Render with bloom
}
```

**Why delta-based camera movement?** If we set `camera.position` to an absolute value every frame, OrbitControls rotations/pans would be overwritten. Instead, we compute the Z delta since last frame and *add* it to both the camera and the orbit target. The user's adjustments persist while the whole reference frame scrolls forward.

### 7. `ui.js` — Controls

Minimal: a play/pause toggle and a time display. The play button calls `await onPlay()` which triggers `Tone.start()` — this is the required user gesture for the browser autoplay policy.

```js
playBtn.addEventListener('click', async () => {
  if (isPlaying()) {
    onPause();
    playBtn.innerHTML = '&#9654; Play';
  } else {
    await onPlay();  // Tone.start() + Transport.start()
    playBtn.innerHTML = '&#10074;&#10074; Pause';
  }
});
```

---

## How to Modify Things

### Change voice colors
Edit `VOICE_COLORS` in `constants.js`. `base` is the unlit color, `emissive` is the glow color.

### Change the camera angle
Adjust `CAMERA_Y_OFFSET`, `CAMERA_X_OFFSET`, `CAMERA_Z_BEHIND`, `CAMERA_LOOK_AHEAD` in `constants.js`. Or just drag/zoom in the browser — OrbitControls are active.

### Change how fast notes scroll
`TIME_SCALE` controls Z units per second. Higher = notes more spread out, scrolls faster.

### Change note size
`NOTE_WIDTH` (X), `NOTE_HEIGHT` (Y), and note duration * `TIME_SCALE` (Z depth).

### Make the glow stronger/weaker
- `BLOOM_STRENGTH` — overall glow intensity
- `BLOOM_THRESHOLD` — lower = more things glow, higher = only the brightest
- `emissiveIntensity` in `note-renderer.js:75` — how bright active notes get

### Use a different MIDI file
1. Drop a new `.mid` file in `web/public/midi/`
2. Change the path in `main.js:20`: `await loadMidi('/midi/YOUR_FILE.mid')`
3. The voice detection sorts by pitch automatically, but you may need to adjust `VOICE_COLORS` and voice count logic in `note-renderer.js`

### Add a different instrument sound
Replace the Salamander URLs in `audio-engine.js` with a different sample set. Tone.js Sampler works with any set of pitched audio files.

---

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `three` | ^0.172 | 3D rendering (WebGL) |
| `@tonejs/midi` | ^2.0 | MIDI file parsing (ticks to seconds) |
| `tone` | ^14.7 | Web Audio framework (Sampler, Transport) |
| `vite` | ^7.3 | Dev server + bundler |

Run with: `cd web && npm run dev`
