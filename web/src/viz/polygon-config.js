export const POLYGON_CONFIG = {
  NUM_SIDES: 12,
  // Identity map — every chromatic pitch class gets its own segment
  CHROMATIC_TO_DEGREE: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],

  // Main voice torus rings — spaced away from Kepler center
  RING_RADII: [20, 17, 14],
  TUBE_RADIUS: 0.5,
  RADIAL_SEGS: 8,
  TUBULAR_SEGS_ARC: 8,
  SEGMENT_GAP: 0.03,

  // Per-voice neon colors [soprano, alto, bass]
  VOICE_NEON: [
    { dim: 0x33000e, bright: 0xff1080 },  // Hot pink / magenta
    { dim: 0x332200, bright: 0xffdd22 },  // Electric gold
    { dim: 0x002a33, bright: 0x22ddff },  // Ice blue / cyan
  ],

  // Decorative thin rings (non-interactive, fill gaps between zones)
  DECO_RINGS: [
    { radius: 24.0, color: 0x2a0018, tube: 0.06, segs: 64, tilt: 0.08 },
    { radius: 22.0, color: 0x1a000e, tube: 0.04, segs: 56, tilt: -0.05 },
    { radius: 18.5, color: 0x2a1800, tube: 0.06, segs: 48, tilt: -0.07 },
    { radius: 12.0, color: 0x1a1000, tube: 0.04, segs: 44, tilt: 0.04 },
    { radius: 10.5, color: 0x001a2a, tube: 0.06, segs: 40, tilt: 0.06 },
    { radius: 6.0,  color: 0x00101a, tube: 0.04, segs: 32, tilt: -0.1 },
    { radius: 3.0,  color: 0x150015, tube: 0.04, segs: 28, tilt: 0.12 },
  ],

  // Radial spokes
  SPOKE_COLOR: 0x1a0e22,
  SPOKE_INNER_RADIUS: 2.0,
  SPOKE_OUTER_RADIUS: 40,

  // Center: Kepler's nested Platonic solids (Mysterium Cosmographicum)
  CENTER_ROTATE_SPEED: 0.3,
  KEPLER_BRIGHT: 0x22ff44,
  KEPLER_BRIGHT_EDGE: 0x18cc33,
  KEPLER_SOLIDS: [
    // 5 primary wireframe solids (intervals 0–4)
    { type: 'octahedron',   radius: 1.6,  detail: 0, color: 0x0a3a14, edges: false },
    { type: 'icosahedron',  radius: 3.0,  detail: 0, color: 0x0d2a10, edges: false },
    { type: 'dodecahedron', radius: 4.4,  detail: 0, color: 0x0a3a0a, edges: false },
    { type: 'tetrahedron',  radius: 6.0,  detail: 0, color: 0x142a0a, edges: false },
    { type: 'cube',         radius: 7.6,  detail: 0, color: 0x0a2a14, edges: false },
    // 5 edge-outline echoes — "parts" of each solid (intervals 5–9)
    { type: 'octahedron',   radius: 1.72, detail: 0, color: 0x061a08, edges: true },
    { type: 'icosahedron',  radius: 3.24, detail: 0, color: 0x061a06, edges: true },
    { type: 'dodecahedron', radius: 4.76, detail: 0, color: 0x061a06, edges: true },
    { type: 'tetrahedron',  radius: 6.48, detail: 0, color: 0x081a06, edges: true },
    { type: 'cube',         radius: 8.2,  detail: 0, color: 0x061a08, edges: true },
    // 2 orbital spheres — inner core & outer boundary (intervals 10–11)
    { type: 'sphere', radius: 0.7, color: 0x0a2a0a, edges: false },
    { type: 'sphere', radius: 9.0, color: 0x061a06, edges: false },
  ],

  // Outer arc rings (melodic intervals) — distant orbiting rings, subdued
  OUTER_ARC_RADII: [32, 35, 38],
  OUTER_ARC_TILTS: [
    { x:  0.12, y:  0.06 },  // Soprano
    { x: -0.09, y: -0.10 },  // Alto
    { x:  0.06, y:  0.14 },  // Bass
  ],
  OUTER_ARC_ORBIT_SPEEDS: [0.04, -0.03, 0.025],
  OUTER_ARC_TUBE: 0.08,
  OUTER_ARC_RADIAL_SEGS: 6,
  OUTER_ARC_TUBULAR_SEGS: 12,
  MELODIC_ARC_COLORS: [
    { dim: 0x1a0406, bright: 0x993344 },  // Muted rose (soprano)
    { dim: 0x1a0e03, bright: 0x996622 },  // Muted amber (alto)
    { dim: 0x04061a, bright: 0x445588 },  // Muted slate (bass)
  ],

  // Fugue subject detection — flash voice rings white during motif entries
  MOTIF_PATTERNS: [
    [-1, 1, -5, 1],   // Subject (original form: C-B-C-G-Ab)
    [-1, 1, -7, 3],   // Answer (tonal answer at the dominant: G-F#-G-C-Eb)
  ],
  MOTIF_LENGTH: 5,
  MOTIF_COLOR: 0xffffff,

  GLOW_FADE_DURATION: 0.25,

  // Scene — cranked bloom
  BG_COLOR: 0x000000,
  BLOOM_STRENGTH: 2.0,
  BLOOM_THRESHOLD: 0.12,
  BLOOM_RADIUS: 0.7,

  CAMERA_POSITION: { x: 0, y: 0, z: -65 },
  CAMERA_TARGET: { x: 0, y: 0, z: 0 },
};
