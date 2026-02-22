import * as THREE from 'three';
import { VOICE_COLORS } from '../constants.js';
import { DEEP_CONFIG as C } from './deep-config.js';

export function getInitialCamera() {
  return {
    position: { ...C.CAMERA_POSITION },
    target: { ...C.CAMERA_TARGET },
  };
}

function createTentacle(baseAngle, domeRadius, baseColor) {
  const positions = new Float32Array(C.TENTACLE_POINTS * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.LineBasicMaterial({
    color: baseColor,
    transparent: true,
    opacity: C.TENTACLE_IDLE_OPACITY,
  });

  const line = new THREE.Line(geometry, material);
  // Anchor point on dome rim
  const anchorX = Math.cos(baseAngle) * domeRadius * 0.9;
  const anchorZ = Math.sin(baseAngle) * domeRadius * 0.9;
  line.userData = { anchorX, anchorZ, baseAngle, baseColor };
  return line;
}

function createJellyfish(scene, voiceIndex) {
  const color = VOICE_COLORS[voiceIndex] || VOICE_COLORS[0];
  const pos = C.POSITIONS[voiceIndex] || C.POSITIONS[0];
  const group = new THREE.Group();
  group.position.set(pos.x, pos.y, pos.z);

  // 1. Dome — translucent hemisphere
  const domeGeo = new THREE.SphereGeometry(
    C.DOME_RADIUS, C.DOME_SEGMENTS, C.DOME_SEGMENTS,
    0, Math.PI * 2, 0, Math.PI / 2
  );
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: color.base,
    transmission: C.DOME_TRANSMISSION,
    ior: C.DOME_IOR,
    roughness: C.DOME_ROUGHNESS,
    thickness: 0.5,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  group.add(dome);

  // 2. Inner glow sphere
  const glowGeo = new THREE.SphereGeometry(C.GLOW_RADIUS, 16, 16);
  const glowMat = new THREE.MeshBasicMaterial({
    color: color.emissive,
    transparent: true,
    opacity: C.GLOW_OPACITY_MIN,
  });
  const glowSphere = new THREE.Mesh(glowGeo, glowMat);
  glowSphere.position.y = 0.3;
  group.add(glowSphere);

  // 3. Tentacles
  const tentacles = [];
  for (let i = 0; i < C.TENTACLE_COUNT; i++) {
    const angle = (i / C.TENTACLE_COUNT) * Math.PI * 2;
    const tentacle = createTentacle(angle, C.DOME_RADIUS, color.base);
    group.add(tentacle);
    tentacles.push(tentacle);
  }

  // 4. Point light inside dome
  const pointLight = new THREE.PointLight(
    color.emissive,
    C.LIGHT_INTENSITY_MIN,
    C.LIGHT_DISTANCE
  );
  pointLight.position.y = 0.5;
  group.add(pointLight);

  scene.add(group);

  return {
    group,
    dome,
    glowSphere,
    tentacles,
    pointLight,
    baseY: pos.y,
    voiceIndex,
  };
}

function createMarineSnow(scene) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(C.PARTICLE_COUNT * 3);
  const spread = C.PARTICLE_SPREAD;
  const height = C.PARTICLE_HEIGHT;

  for (let i = 0; i < C.PARTICLE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = (Math.random() - 0.5) * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: 0x8899bb,
    size: 0.06,
    transparent: true,
    opacity: 0.5,
    sizeAttenuation: true,
  });

  const particles = new THREE.Points(geometry, material);
  scene.add(particles);
  return particles;
}

export function create(scene, midiData, extras) {
  // Save original scene state for restore
  const origBackground = scene.background ? scene.background.clone() : null;
  const origFog = scene.fog;

  // Set deep sea environment
  scene.background = new THREE.Color(C.FOG_COLOR);
  scene.fog = new THREE.FogExp2(C.FOG_COLOR, C.FOG_DENSITY);

  // Save and override bloom settings
  let origBloom = null;
  const bloomPass = extras?.bloomPass;
  if (bloomPass) {
    origBloom = {
      strength: bloomPass.strength,
      threshold: bloomPass.threshold,
    };
    bloomPass.strength = C.BLOOM_STRENGTH;
    bloomPass.threshold = C.BLOOM_THRESHOLD;
  }

  // Enable auto-rotate
  const controls = extras?.controls;
  let origAutoRotate = false;
  let origAutoRotateSpeed = 2.0;
  if (controls) {
    origAutoRotate = controls.autoRotate;
    origAutoRotateSpeed = controls.autoRotateSpeed;
    controls.autoRotate = true;
    controls.autoRotateSpeed = C.AUTO_ROTATE_SPEED;
  }

  // Create jellyfish
  const numVoices = Math.min(midiData.voices.length, 3);
  const jellyfish = [];
  for (let vi = 0; vi < numVoices; vi++) {
    jellyfish.push(createJellyfish(scene, vi));
  }

  // Create marine snow
  const particles = createMarineSnow(scene);

  return {
    jellyfish,
    particles,
    midiData,
    origBackground,
    origFog,
    origBloom,
    bloomPass,
    controls,
    origAutoRotate,
    origAutoRotateSpeed,
  };
}

export function update(state, currentTime, _camera, _controls) {
  const time = performance.now() * 0.001;

  // Update each jellyfish
  for (const jf of state.jellyfish) {
    const voice = state.midiData.voices[jf.voiceIndex];
    const color = VOICE_COLORS[jf.voiceIndex] || VOICE_COLORS[0];

    // Find active notes
    let activeCount = 0;
    const activeTentacles = new Set();
    for (const note of voice.notes) {
      if (currentTime >= note.time && currentTime <= note.endTime) {
        activeCount++;
        activeTentacles.add(note.midi % C.TENTACLE_COUNT);
      }
    }

    // Bob vertically
    jf.group.position.y = jf.baseY + Math.sin(time * C.BOB_SPEED + jf.voiceIndex * 2) * C.BOB_AMPLITUDE;

    // Inner glow opacity scales with active notes
    const glowTarget = Math.min(activeCount / 3, 1);
    const glowOpacity = C.GLOW_OPACITY_MIN + (C.GLOW_OPACITY_MAX - C.GLOW_OPACITY_MIN) * glowTarget;
    jf.glowSphere.material.opacity = glowOpacity;

    // Point light intensity scales with active notes
    const lightTarget = Math.min(activeCount / 3, 1);
    jf.pointLight.intensity = C.LIGHT_INTENSITY_MIN +
      (C.LIGHT_INTENSITY_MAX - C.LIGHT_INTENSITY_MIN) * lightTarget;

    // Animate tentacles
    for (let ti = 0; ti < jf.tentacles.length; ti++) {
      const tentacle = jf.tentacles[ti];
      const ud = tentacle.userData;
      const posAttr = tentacle.geometry.getAttribute('position');
      const isActive = activeTentacles.has(ti);

      // Color & opacity
      if (isActive) {
        tentacle.material.color.setHex(color.emissive);
        tentacle.material.opacity = C.TENTACLE_ACTIVE_OPACITY;
      } else {
        tentacle.material.color.setHex(color.base);
        tentacle.material.opacity = C.TENTACLE_IDLE_OPACITY;
      }

      // Sine-wave sway animation
      for (let p = 0; p < C.TENTACLE_POINTS; p++) {
        const t = p / (C.TENTACLE_POINTS - 1); // 0 at anchor, 1 at tip
        const hangY = -t * C.TENTACLE_LENGTH;

        // t² weighting: more sway at tip
        const swayWeight = t * t;
        const swayX = Math.sin(time * C.TENTACLE_SWAY_SPEED + ud.baseAngle + p * 0.3) *
          C.TENTACLE_SWAY_AMP * swayWeight;
        const swayZ = Math.cos(time * C.TENTACLE_SWAY_SPEED * 0.7 + ud.baseAngle + p * 0.2) *
          C.TENTACLE_SWAY_AMP * swayWeight * 0.6;

        posAttr.setXYZ(p,
          ud.anchorX + swayX,
          hangY,
          ud.anchorZ + swayZ,
        );
      }
      posAttr.needsUpdate = true;
    }
  }

  // Marine snow drift
  const posAttr = state.particles.geometry.getAttribute('position');
  const halfHeight = C.PARTICLE_HEIGHT / 2;
  for (let i = 0; i < C.PARTICLE_COUNT; i++) {
    let y = posAttr.getY(i);
    y -= C.PARTICLE_DRIFT_SPEED * 0.016; // ~60fps frame time
    if (y < -halfHeight) {
      y = halfHeight;
      posAttr.setX(i, (Math.random() - 0.5) * C.PARTICLE_SPREAD);
      posAttr.setZ(i, (Math.random() - 0.5) * C.PARTICLE_SPREAD);
    }
    // Gentle horizontal sway
    const x = posAttr.getX(i) + Math.sin(time * C.PARTICLE_SWAY_SPEED + i) * C.PARTICLE_SWAY_AMP;
    posAttr.setXY(i, x, y);
  }
  posAttr.needsUpdate = true;
}

export function dispose(state, scene) {
  // Remove jellyfish
  for (const jf of state.jellyfish) {
    scene.remove(jf.group);
    jf.dome.geometry.dispose();
    jf.dome.material.dispose();
    jf.glowSphere.geometry.dispose();
    jf.glowSphere.material.dispose();
    for (const t of jf.tentacles) {
      t.geometry.dispose();
      t.material.dispose();
    }
  }

  // Remove particles
  scene.remove(state.particles);
  state.particles.geometry.dispose();
  state.particles.material.dispose();

  // Restore scene environment
  scene.background = state.origBackground;
  scene.fog = state.origFog;

  // Restore bloom
  if (state.bloomPass && state.origBloom) {
    state.bloomPass.strength = state.origBloom.strength;
    state.bloomPass.threshold = state.origBloom.threshold;
  }

  // Restore auto-rotate
  if (state.controls) {
    state.controls.autoRotate = state.origAutoRotate;
    state.controls.autoRotateSpeed = state.origAutoRotateSpeed;
  }
}
