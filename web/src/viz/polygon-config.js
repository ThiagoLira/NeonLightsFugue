export const POLYGON_CONFIG = {
  NUM_SIDES: 12,
  // Identity map — every chromatic pitch class gets its own segment
  CHROMATIC_TO_DEGREE: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],

  // Main voice torus rings
  RING_RADII: [7, 5, 3],
  TUBE_RADIUS: 0.35,
  RADIAL_SEGS: 8,
  TUBULAR_SEGS_ARC: 8,
  SEGMENT_GAP: 0.03,

  // Per-voice neon colors [soprano, alto, bass]
  VOICE_NEON: [
    { dim: 0x33000e, bright: 0xff1080 },  // Hot pink / magenta
    { dim: 0x332200, bright: 0xffdd22 },  // Electric gold
    { dim: 0x002a33, bright: 0x22ddff },  // Ice blue / cyan
  ],

  // Decorative thin rings (non-interactive, add visual density)
  DECO_RINGS: [
    { radius: 8.4, color: 0x2a0018, tube: 0.05, segs: 56, tilt: 0.08 },
    { radius: 7.8, color: 0x1a000e, tube: 0.03, segs: 48, tilt: -0.05 },
    { radius: 6.0, color: 0x2a1800, tube: 0.05, segs: 44, tilt: -0.07 },
    { radius: 5.6, color: 0x1a1000, tube: 0.03, segs: 40, tilt: 0.04 },
    { radius: 4.0, color: 0x001a2a, tube: 0.05, segs: 36, tilt: 0.06 },
    { radius: 2.5, color: 0x00101a, tube: 0.03, segs: 28, tilt: -0.1 },
    { radius: 1.8, color: 0x150015, tube: 0.04, segs: 24, tilt: 0.12 },
  ],

  // Radial spokes
  SPOKE_COLOR: 0x1a0e22,
  SPOKE_INNER_RADIUS: 0.8,
  SPOKE_OUTER_RADIUS: 8.8,

  // Nested center wireframe shapes
  CENTER_OUTER_RADIUS: 1.5,
  CENTER_INNER_RADIUS: 0.7,
  CENTER_COLOR_OUTER: 0x660044,
  CENTER_COLOR_INNER: 0x005566,
  CENTER_ROTATE_SPEED: 0.3,

  GLOW_FADE_DURATION: 0.25,

  // Scene — cranked bloom
  BG_COLOR: 0x000000,
  BLOOM_STRENGTH: 2.0,
  BLOOM_THRESHOLD: 0.12,
  BLOOM_RADIUS: 0.7,

  CAMERA_POSITION: { x: 0, y: 0, z: -20 },
  CAMERA_TARGET: { x: 0, y: 0, z: 0 },
};
