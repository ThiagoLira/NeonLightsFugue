import * as THREE from 'three';
import { POLYGON_CONFIG as C } from './polygon-config.js';

const tmpColor = new THREE.Color();

function midiToDegreeIndex(midiNote) {
  const pc = ((midiNote % 12) + 12) % 12;
  return C.CHROMATIC_TO_DEGREE[pc];
}

export function getInitialCamera() {
  return {
    position: { ...C.CAMERA_POSITION },
    target: { ...C.CAMERA_TARGET },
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

  // Pre-compute per-voice Color objects
  const voiceDimColors = [];
  const voiceBrightColors = [];
  for (const vn of C.VOICE_NEON) {
    voiceDimColors.push(new THREE.Color(vn.dim));
    voiceBrightColors.push(new THREE.Color(vn.bright));
  }

  // --- Main voice torus arc segments ---
  const numVoices = midiData.voices.length;
  const segments = []; // segments[voice][degree]
  const arcLength = (2 * Math.PI / C.NUM_SIDES) - C.SEGMENT_GAP * 2;

  for (let vi = 0; vi < numVoices; vi++) {
    const radius = C.RING_RADII[vi];
    const voiceSegments = [];

    for (let d = 0; d < C.NUM_SIDES; d++) {
      const geo = new THREE.TorusGeometry(
        radius, C.TUBE_RADIUS, C.RADIAL_SEGS, C.TUBULAR_SEGS_ARC, arcLength
      );
      const mat = new THREE.MeshBasicMaterial({
        wireframe: true,
        color: C.VOICE_NEON[vi].dim,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.z = Math.PI / 2 - (d / C.NUM_SIDES) * 2 * Math.PI - arcLength / 2;
      scene.add(mesh);
      mesh.userData = { activeUntil: -Infinity };
      voiceSegments.push(mesh);
    }
    segments.push(voiceSegments);
  }

  // --- Decorative thin rings (visual density) ---
  const decoRings = [];
  for (const dr of C.DECO_RINGS) {
    const geo = new THREE.TorusGeometry(dr.radius, dr.tube, 6, dr.segs);
    const mat = new THREE.MeshBasicMaterial({ wireframe: true, color: dr.color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = dr.tilt;
    scene.add(mesh);
    decoRings.push(mesh);
  }

  // --- Radial spokes ---
  const spokes = [];
  for (let d = 0; d < C.NUM_SIDES; d++) {
    const angle = Math.PI / 2 - (d / C.NUM_SIDES) * 2 * Math.PI;
    const inner = new THREE.Vector3(
      Math.cos(angle) * C.SPOKE_INNER_RADIUS,
      Math.sin(angle) * C.SPOKE_INNER_RADIUS,
      0,
    );
    const outer = new THREE.Vector3(
      Math.cos(angle) * C.SPOKE_OUTER_RADIUS,
      Math.sin(angle) * C.SPOKE_OUTER_RADIUS,
      0,
    );
    const geo = new THREE.BufferGeometry().setFromPoints([inner, outer]);
    const mat = new THREE.LineBasicMaterial({ color: C.SPOKE_COLOR });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    spokes.push(line);
  }

  // --- Nested center wireframe shapes ---
  const outerGeo = new THREE.IcosahedronGeometry(C.CENTER_OUTER_RADIUS, 1);
  const outerMat = new THREE.MeshBasicMaterial({
    wireframe: true,
    color: C.CENTER_COLOR_OUTER,
  });
  const centerOuter = new THREE.Mesh(outerGeo, outerMat);
  scene.add(centerOuter);

  const innerGeo = new THREE.DodecahedronGeometry(C.CENTER_INNER_RADIUS, 0);
  const innerMat = new THREE.MeshBasicMaterial({
    wireframe: true,
    color: C.CENTER_COLOR_INNER,
  });
  const centerInner = new THREE.Mesh(innerGeo, innerMat);
  scene.add(centerInner);

  return {
    segments, decoRings, spokes, centerOuter, centerInner,
    voiceDimColors, voiceBrightColors, midiData,
    origBackground, origFog, origBloom, bloomPass,
  };
}

export function update(state, currentTime, _camera, _controls) {
  const {
    segments, decoRings, centerOuter, centerInner,
    voiceDimColors, voiceBrightColors, midiData,
  } = state;
  const time = performance.now() * 0.001;

  // Rotate center shapes in opposite directions
  centerOuter.rotation.x = time * C.CENTER_ROTATE_SPEED;
  centerOuter.rotation.y = time * C.CENTER_ROTATE_SPEED * 0.7;
  centerInner.rotation.x = -time * C.CENTER_ROTATE_SPEED * 1.3;
  centerInner.rotation.z = time * C.CENTER_ROTATE_SPEED * 0.5;

  // Slowly counter-rotate decorative rings
  for (let i = 0; i < decoRings.length; i++) {
    decoRings[i].rotation.z = time * 0.03 * (i % 2 === 0 ? 1 : -1);
  }

  // Update ring segments per voice
  for (let vi = 0; vi < segments.length; vi++) {
    const voice = midiData.voices[vi];
    const dimC = voiceDimColors[vi];
    const brightC = voiceBrightColors[vi];
    const activeDegrees = new Set();

    for (const note of voice.notes) {
      if (currentTime >= note.time && currentTime <= note.endTime) {
        activeDegrees.add(midiToDegreeIndex(note.midi));
      }
    }

    for (let d = 0; d < segments[vi].length; d++) {
      const mesh = segments[vi][d];

      if (activeDegrees.has(d)) {
        mesh.material.color.copy(brightC);
        mesh.userData.activeUntil = currentTime;
      } else {
        const dt = currentTime - mesh.userData.activeUntil;
        if (dt >= 0 && dt < C.GLOW_FADE_DURATION) {
          const t = 1 - dt / C.GLOW_FADE_DURATION;
          tmpColor.copy(dimC).lerp(brightC, t);
          mesh.material.color.copy(tmpColor);
        } else {
          mesh.material.color.copy(dimC);
        }
      }
    }
  }
}

export function dispose(state, scene) {
  for (const voiceSegments of state.segments) {
    for (const mesh of voiceSegments) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  for (const mesh of state.decoRings) {
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  for (const line of state.spokes) {
    scene.remove(line);
    line.geometry.dispose();
    line.material.dispose();
  }
  scene.remove(state.centerOuter);
  state.centerOuter.geometry.dispose();
  state.centerOuter.material.dispose();
  scene.remove(state.centerInner);
  state.centerInner.geometry.dispose();
  state.centerInner.material.dispose();

  // Restore scene
  scene.background = state.origBackground;
  scene.fog = state.origFog;
  if (state.bloomPass && state.origBloom) {
    state.bloomPass.strength = state.origBloom.strength;
    state.bloomPass.threshold = state.origBloom.threshold;
    state.bloomPass.radius = state.origBloom.radius;
  }
}
