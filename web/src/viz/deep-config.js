export const DEEP_CONFIG = {
  // Jellyfish dome
  DOME_RADIUS: 2.0,
  DOME_SEGMENTS: 32,
  DOME_TRANSMISSION: 0.7,
  DOME_IOR: 1.3,
  DOME_ROUGHNESS: 0.15,

  // Inner glow sphere
  GLOW_RADIUS: 1.4,
  GLOW_OPACITY_MIN: 0.15,
  GLOW_OPACITY_MAX: 0.6,

  // Tentacles
  TENTACLE_COUNT: 8,
  TENTACLE_POINTS: 30,
  TENTACLE_LENGTH: 5.0,
  TENTACLE_ACTIVE_OPACITY: 1.0,
  TENTACLE_IDLE_OPACITY: 0.4,
  TENTACLE_SWAY_SPEED: 1.5,
  TENTACLE_SWAY_AMP: 0.6,

  // Point light
  LIGHT_INTENSITY_MIN: 0.3,
  LIGHT_INTENSITY_MAX: 1.5,
  LIGHT_DISTANCE: 15,

  // Positions (triangular layout)
  POSITIONS: [
    { x: -5, y: 1, z: 0 },   // Soprano
    { x: 0, y: -1, z: 4 },   // Alto
    { x: 5, y: 1, z: 0 },    // Bass
  ],
  BOB_SPEED: 0.4,
  BOB_AMPLITUDE: 0.3,

  // Environment
  FOG_COLOR: 0x000510,
  FOG_DENSITY: 0.025,
  BLOOM_STRENGTH: 1.5,
  BLOOM_THRESHOLD: 0.4,

  // Marine snow
  PARTICLE_COUNT: 2000,
  PARTICLE_SPREAD: 30,
  PARTICLE_HEIGHT: 20,
  PARTICLE_DRIFT_SPEED: 0.3,
  PARTICLE_SWAY_SPEED: 0.5,
  PARTICLE_SWAY_AMP: 0.02,

  // Camera
  CAMERA_POSITION: { x: 0, y: 2, z: -18 },
  CAMERA_TARGET: { x: 0, y: 0, z: 2 },
  AUTO_ROTATE_SPEED: 0.5,
};
