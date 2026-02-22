import { loadMidi } from './midi-loader.js';
import {
  createSampler, scheduleNotes, startPlayback,
  pausePlayback, getTransportSeconds, isPlaying,
} from './audio-engine.js';
import { createScene } from './scene.js';
import { setupUI } from './ui.js';
import * as lanes from './viz/lanes.js';
import * as polygon from './viz/polygon.js';

const VISUALIZATIONS = { lanes, polygon };

async function init() {
  let currentVizName = 'polygon';
  let currentViz = VISUALIZATIONS[currentVizName];
  let vizState = null;
  let midiData = null;

  // 1. Set up UI
  const ui = setupUI({
    onPlay: startPlayback,
    onPause: pausePlayback,
    isPlaying,
    onVizChange(name) {
      if (name === currentVizName) return;
      // Dispose old viz
      if (vizState) currentViz.dispose(vizState, scene);
      // Switch
      currentVizName = name;
      currentViz = VISUALIZATIONS[name];
      // Set camera
      const cam = currentViz.getInitialCamera();
      camera.position.set(cam.position.x, cam.position.y, cam.position.z);
      controls.target.set(cam.target.x, cam.target.y, cam.target.z);
      controls.update();
      // Create new viz
      vizState = currentViz.create(scene, midiData, { bloomPass, controls });
    },
  });

  // 2. Parse MIDI
  midiData = await loadMidi('./midi/BWV847_all_voices.mid');
  console.log(`Loaded ${midiData.voices.length} voices, duration: ${midiData.totalDuration.toFixed(1)}s`);

  // 3. Set up Three.js scene
  const canvas = document.getElementById('canvas');
  const { scene, camera, composer, controls, bloomPass } = createScene(canvas);

  // 4. Set camera from viz
  const cam = currentViz.getInitialCamera();
  camera.position.set(cam.position.x, cam.position.y, cam.position.z);
  controls.target.set(cam.target.x, cam.target.y, cam.target.z);
  controls.update();

  // 5. Create visualization
  vizState = currentViz.create(scene, midiData, { bloomPass, controls });

  // 6. Load audio samples
  await createSampler();
  scheduleNotes(midiData.voices);

  // 7. Ready
  ui.hideLoading();
  ui.enablePlay();

  // 8. Animation loop
  function animate() {
    requestAnimationFrame(animate);
    const currentTime = getTransportSeconds();
    currentViz.update(vizState, currentTime, camera, controls);
    controls.update();
    ui.updateTime(currentTime);
    if (currentVizName === 'polygon' && vizState) {
      ui.updateDevPanel(vizState.activeHarmonicIntervals, vizState.activeMelodicIntervals);
    } else {
      ui.updateDevPanel(null, null);
    }
    composer.render();
  }

  animate();
}

init().catch(err => {
  console.error('Failed to initialize:', err);
  document.getElementById('loading').textContent = 'Error loading — check console';
});
