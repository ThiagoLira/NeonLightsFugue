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

  // --- Center: Kepler's nested Platonic solids (Mysterium Cosmographicum) ---
  const centerGroup = new THREE.Group();
  const keplerElements = [];

  for (const layer of C.KEPLER_SOLIDS) {
    let geo;
    switch (layer.type) {
      case 'octahedron':   geo = new THREE.OctahedronGeometry(layer.radius, layer.detail ?? 0); break;
      case 'icosahedron':  geo = new THREE.IcosahedronGeometry(layer.radius, layer.detail ?? 0); break;
      case 'dodecahedron': geo = new THREE.DodecahedronGeometry(layer.radius, layer.detail ?? 0); break;
      case 'tetrahedron':  geo = new THREE.TetrahedronGeometry(layer.radius, layer.detail ?? 0); break;
      case 'cube': {
        const s = layer.radius * 2 / Math.sqrt(3);
        geo = new THREE.BoxGeometry(s, s, s);
        break;
      }
      case 'sphere': geo = new THREE.SphereGeometry(layer.radius, 8, 6); break;
    }

    const dimColor = new THREE.Color(layer.color);
    const brightColor = new THREE.Color(layer.edges ? C.KEPLER_BRIGHT_EDGE : C.KEPLER_BRIGHT);
    let obj;

    if (layer.edges) {
      const edges = new THREE.EdgesGeometry(geo);
      const mat = new THREE.LineBasicMaterial({ color: layer.color });
      obj = new THREE.LineSegments(edges, mat);
    } else {
      const mat = new THREE.MeshBasicMaterial({ wireframe: true, color: layer.color });
      obj = new THREE.Mesh(geo, mat);
    }

    obj.userData = { activeUntil: -Infinity };
    centerGroup.add(obj);
    keplerElements.push({ obj, dimColor, brightColor });
  }

  scene.add(centerGroup);

  // --- Pre-compute melodic intervals (WeakMap keyed by note object) ---
  const melodicIntervalMap = new WeakMap();
  for (let vi = 0; vi < numVoices; vi++) {
    const sorted = [...midiData.voices[vi].notes].sort((a, b) => a.time - b.time);
    for (let i = 1; i < sorted.length; i++) {
      const interval = Math.abs(sorted[i].midi - sorted[i - 1].midi) % 12;
      melodicIntervalMap.set(sorted[i], interval);
    }
  }

  // --- Pre-compute fugue subject/answer occurrences per voice ---
  const motifOccurrences = []; // motifOccurrences[vi] = [{start, end}, ...]
  for (let vi = 0; vi < numVoices; vi++) {
    const sorted = [...midiData.voices[vi].notes].sort((a, b) => a.time - b.time);
    const occurrences = [];
    for (let n = 0; n <= sorted.length - C.MOTIF_LENGTH; n++) {
      const w = sorted.slice(n, n + C.MOTIF_LENGTH);
      const intervals = [];
      for (let j = 1; j < C.MOTIF_LENGTH; j++) {
        intervals.push(w[j].midi - w[j - 1].midi);
      }
      for (const pattern of C.MOTIF_PATTERNS) {
        if (intervals.every((v, i) => v === pattern[i])) {
          occurrences.push({ start: w[0].time, end: w[C.MOTIF_LENGTH - 1].endTime });
          break;
        }
      }
    }
    motifOccurrences.push(occurrences);
  }
  const motifColor = new THREE.Color(C.MOTIF_COLOR);

  // --- Outer arc rings (melodic intervals, 3 voices × 12 arcs) ---
  // Each voice ring is grouped and tilted off-axis like Saturn rings
  const outerArcs = []; // outerArcs[voice][interval]
  const outerArcGroups = [];
  const melodicArcDimColors = [];
  const melodicArcBrightColors = [];

  for (let vi = 0; vi < numVoices; vi++) {
    const radius = C.OUTER_ARC_RADII[vi];
    const voiceArcs = [];
    const group = new THREE.Group();
    melodicArcDimColors.push(new THREE.Color(C.MELODIC_ARC_COLORS[vi].dim));
    melodicArcBrightColors.push(new THREE.Color(C.MELODIC_ARC_COLORS[vi].bright));

    for (let d = 0; d < C.NUM_SIDES; d++) {
      const geo = new THREE.TorusGeometry(
        radius, C.OUTER_ARC_TUBE, C.OUTER_ARC_RADIAL_SEGS, C.OUTER_ARC_TUBULAR_SEGS, arcLength
      );
      const mat = new THREE.MeshBasicMaterial({
        color: C.MELODIC_ARC_COLORS[vi].dim,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.z = Math.PI / 2 - (d / C.NUM_SIDES) * 2 * Math.PI - arcLength / 2;
      group.add(mesh);
      mesh.userData = { activeUntil: -Infinity };
      voiceArcs.push(mesh);
    }

    const tilt = C.OUTER_ARC_TILTS[vi];
    if (tilt) {
      group.rotation.x = tilt.x;
      group.rotation.y = tilt.y;
    }
    scene.add(group);
    outerArcGroups.push(group);
    outerArcs.push(voiceArcs);
  }

  return {
    segments, decoRings, spokes,
    centerGroup, keplerElements,
    outerArcs, outerArcGroups, melodicIntervalMap,
    melodicArcDimColors, melodicArcBrightColors,
    voiceDimColors, voiceBrightColors, midiData,
    motifOccurrences, motifColor,
    origBackground, origFog, origBloom, bloomPass,
  };
}

export function update(state, currentTime, _camera, _controls) {
  const {
    segments, decoRings, centerGroup,
    keplerElements,
    outerArcs, outerArcGroups, melodicIntervalMap,
    melodicArcDimColors, melodicArcBrightColors,
    voiceDimColors, voiceBrightColors, midiData,
    motifOccurrences, motifColor,
  } = state;
  const time = performance.now() * 0.001;

  // Rotate Kepler solids group
  centerGroup.rotation.x = time * C.CENTER_ROTATE_SPEED;
  centerGroup.rotation.y = time * C.CENTER_ROTATE_SPEED * 0.7;

  // Orbit outer arc ring groups — spin in-plane + precess around structure
  for (let i = 0; i < outerArcGroups.length; i++) {
    const speed = C.OUTER_ARC_ORBIT_SPEEDS[i] ?? 0.03;
    const tilt = C.OUTER_ARC_TILTS[i] ?? { x: 0, y: 0 };
    outerArcGroups[i].rotation.z = time * speed;
    outerArcGroups[i].rotation.x = tilt.x + Math.sin(time * speed * 0.7) * 0.3;
    outerArcGroups[i].rotation.y = tilt.y + Math.cos(time * speed * 0.5) * 0.3;
  }

  // Slowly counter-rotate decorative rings
  for (let i = 0; i < decoRings.length; i++) {
    decoRings[i].rotation.z = time * 0.03 * (i % 2 === 0 ? 1 : -1);
  }

  // --- Update ring segments per voice (pitch-class glow) ---
  const activeNotes = []; // collect for harmonic interval computation
  for (let vi = 0; vi < segments.length; vi++) {
    const voice = midiData.voices[vi];
    const dimC = voiceDimColors[vi];
    const brightC = voiceBrightColors[vi];
    const activeDegrees = new Set();

    // Check if fugue subject/answer is currently sounding in this voice
    const inMotif = motifOccurrences[vi]?.some(
      occ => currentTime >= occ.start && currentTime <= occ.end
    );
    const activeC = inMotif ? motifColor : brightC;

    for (const note of voice.notes) {
      if (currentTime >= note.time && currentTime <= note.endTime) {
        activeDegrees.add(midiToDegreeIndex(note.midi));
        activeNotes.push(note);
      }
    }

    for (let d = 0; d < segments[vi].length; d++) {
      const mesh = segments[vi][d];

      if (activeDegrees.has(d)) {
        mesh.material.color.copy(activeC);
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

  // --- Harmonic intervals → Kepler solids ---
  const harmonicIntervals = new Set();
  for (let i = 0; i < activeNotes.length; i++) {
    for (let j = i + 1; j < activeNotes.length; j++) {
      const interval = Math.abs(activeNotes[i].midi - activeNotes[j].midi) % 12;
      harmonicIntervals.add(interval);
    }
  }

  for (let i = 0; i < keplerElements.length; i++) {
    const { obj, dimColor, brightColor } = keplerElements[i];
    if (harmonicIntervals.has(i)) {
      obj.material.color.copy(brightColor);
      obj.userData.activeUntil = currentTime;
    } else {
      const dt = currentTime - obj.userData.activeUntil;
      if (dt >= 0 && dt < C.GLOW_FADE_DURATION) {
        const t = 1 - dt / C.GLOW_FADE_DURATION;
        tmpColor.copy(dimColor).lerp(brightColor, t);
        obj.material.color.copy(tmpColor);
      } else {
        obj.material.color.copy(dimColor);
      }
    }
  }

  // --- Melodic intervals → outer arc rings ---
  const activeMelodicIntervals = [];
  for (let vi = 0; vi < outerArcs.length; vi++) {
    const voice = midiData.voices[vi];
    const dimC = melodicArcDimColors[vi];
    const brightC = melodicArcBrightColors[vi];
    const activeIntervals = new Set();

    for (const note of voice.notes) {
      if (currentTime >= note.time && currentTime <= note.endTime) {
        if (melodicIntervalMap.has(note)) {
          activeIntervals.add(melodicIntervalMap.get(note));
        }
      }
    }

    activeMelodicIntervals.push(activeIntervals);

    for (let d = 0; d < C.NUM_SIDES; d++) {
      const mesh = outerArcs[vi][d];
      if (activeIntervals.has(d)) {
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

  // Expose interval data for dev panel
  state.activeHarmonicIntervals = harmonicIntervals;
  state.activeMelodicIntervals = activeMelodicIntervals;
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

  // Center group (Kepler nested Platonic solids)
  scene.remove(state.centerGroup);
  state.centerGroup.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });

  // Outer arc ring groups
  for (const group of state.outerArcGroups) {
    scene.remove(group);
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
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
