import * as THREE from 'three';
import { LANES_CONFIG as C } from './lanes-config.js';

export function getInitialCamera() {
  return {
    position: { x: C.CAMERA_X_OFFSET, y: C.CAMERA_Y_OFFSET, z: -C.CAMERA_Z_BEHIND },
    target: { x: 0, y: 0, z: C.CAMERA_LOOK_AHEAD },
  };
}

export function create(scene, midiData, extras) {
  // Save scene state
  const origBackground = scene.background ? scene.background.clone() : null;
  const origFog = scene.fog;
  scene.background = new THREE.Color(C.BG_COLOR);
  scene.fog = null;

  // Save & override bloom
  const bloomPass = extras?.bloomPass;
  let origBloom = null;
  if (bloomPass) {
    origBloom = {
      strength: bloomPass.strength,
      threshold: bloomPass.threshold,
      radius: bloomPass.radius,
    };
    bloomPass.strength = C.BLOOM_STRENGTH;
    bloomPass.threshold = C.BLOOM_THRESHOLD;
    bloomPass.radius = C.BLOOM_RADIUS;
  }

  // Pre-compute per-voice neon colors
  const dimColors = [];
  const brightColors = [];
  for (let vi = 0; vi < midiData.voices.length; vi++) {
    const neon = C.VOICE_NEON[vi] || C.VOICE_NEON[0];
    dimColors.push(new THREE.Color(neon.dim));
    brightColors.push(new THREE.Color(neon.bright));
  }

  // --- Neon grid floor ---
  const grid = new THREE.GridHelper(
    C.GRID_SIZE, C.GRID_DIVISIONS, C.GRID_COLOR_CENTER, C.GRID_COLOR_EDGE
  );
  grid.position.y = C.GRID_Y;
  scene.add(grid);

  // --- Lane guide lines (run the full length of the piece) ---
  const laneLines = [];
  const lineLength = midiData.totalDuration * C.TIME_SCALE + 30;
  for (let vi = 0; vi < midiData.voices.length; vi++) {
    const laneX = (vi - 1) * C.LANE_SPACING;
    const neon = C.VOICE_NEON[vi] || C.VOICE_NEON[0];
    const points = [
      new THREE.Vector3(laneX, C.GRID_Y, -10),
      new THREE.Vector3(laneX, C.GRID_Y, lineLength),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: neon.dim,
      transparent: true,
      opacity: C.LANE_LINE_OPACITY,
    });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    laneLines.push(line);
  }

  // --- Note wireframe boxes ---
  const voiceMeshes = [];

  for (let vi = 0; vi < midiData.voices.length; vi++) {
    const voice = midiData.voices[vi];
    const meshes = [];
    const laneX = (vi - 1) * C.LANE_SPACING;

    for (const note of voice.notes) {
      const depth = Math.max(note.duration * C.TIME_SCALE, 0.15);
      const geometry = new THREE.BoxGeometry(C.NOTE_WIDTH, C.NOTE_HEIGHT, depth);
      const material = new THREE.MeshBasicMaterial({
        color: dimColors[vi],
        wireframe: true,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.x = laneX;
      mesh.position.y = (note.midi - midiData.pitchCenter) * C.PITCH_SCALE;
      mesh.position.z = note.time * C.TIME_SCALE + depth / 2;
      mesh.userData = {
        noteTime: note.time,
        noteEndTime: note.endTime,
        voiceIndex: vi,
      };
      scene.add(mesh);
      meshes.push(mesh);
    }
    voiceMeshes.push(meshes);
  }

  // --- Playhead plane ---
  const phGeo = new THREE.PlaneGeometry(C.LANE_SPACING * 4, 15);
  const phMat = new THREE.MeshBasicMaterial({
    color: C.PLAYHEAD_COLOR,
    transparent: true,
    opacity: C.PLAYHEAD_OPACITY,
    side: THREE.DoubleSide,
  });
  const playhead = new THREE.Mesh(phGeo, phMat);
  scene.add(playhead);

  return {
    voiceMeshes, playhead, prevTargetZ: 0,
    dimColors, brightColors,
    grid, laneLines,
    origBackground, origFog, origBloom, bloomPass,
  };
}

export function update(state, currentTime, camera, controls) {
  const { voiceMeshes, dimColors, brightColors } = state;

  // Note glow
  for (const meshes of voiceMeshes) {
    for (const mesh of meshes) {
      const { noteTime, noteEndTime, voiceIndex } = mesh.userData;
      const isActive = currentTime >= noteTime && currentTime <= noteEndTime;
      if (isActive) {
        mesh.material.color.copy(brightColors[voiceIndex]);
      } else {
        mesh.material.color.copy(dimColors[voiceIndex]);
      }
    }
  }

  // Playhead + camera scroll
  const zPos = currentTime * C.TIME_SCALE;
  state.playhead.position.z = zPos;

  const deltaZ = zPos - state.prevTargetZ;
  controls.target.z += deltaZ;
  camera.position.z += deltaZ;
  state.prevTargetZ = zPos;
}

export function dispose(state, scene) {
  for (const meshes of state.voiceMeshes) {
    for (const mesh of meshes) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  scene.remove(state.playhead);
  state.playhead.geometry.dispose();
  state.playhead.material.dispose();
  scene.remove(state.grid);
  state.grid.geometry.dispose();
  state.grid.material.dispose();
  for (const line of state.laneLines) {
    scene.remove(line);
    line.geometry.dispose();
    line.material.dispose();
  }

  // Restore scene
  scene.background = state.origBackground;
  scene.fog = state.origFog;
  if (state.bloomPass && state.origBloom) {
    state.bloomPass.strength = state.origBloom.strength;
    state.bloomPass.threshold = state.origBloom.threshold;
    state.bloomPass.radius = state.origBloom.radius;
  }
}
