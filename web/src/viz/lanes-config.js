export const LANES_CONFIG = {
  LANE_SPACING: 4.0,
  PITCH_SCALE: 0.25,
  TIME_SCALE: 4.0,
  NOTE_HEIGHT: 0.2,
  NOTE_WIDTH: 1.5,
  CAMERA_Y_OFFSET: 12,
  CAMERA_Z_BEHIND: 8,
  CAMERA_LOOK_AHEAD: 20,
  CAMERA_X_OFFSET: 5,

  // Per-voice neon colors [soprano, alto, bass]
  VOICE_NEON: [
    { dim: 0x33000e, bright: 0xff1080 },  // Hot pink / magenta
    { dim: 0x332200, bright: 0xffdd22 },  // Electric gold
    { dim: 0x002a33, bright: 0x22ddff },  // Ice blue / cyan
  ],

  // Neon grid floor
  GRID_SIZE: 200,
  GRID_DIVISIONS: 80,
  GRID_COLOR_CENTER: 0x111133,
  GRID_COLOR_EDGE: 0x080818,
  GRID_Y: -4,

  // Lane guide lines
  LANE_LINE_OPACITY: 0.25,

  // Playhead
  PLAYHEAD_COLOR: 0xffffff,
  PLAYHEAD_OPACITY: 0.06,

  // Scene — cranked bloom
  BG_COLOR: 0x000000,
  BLOOM_STRENGTH: 2.0,
  BLOOM_THRESHOLD: 0.12,
  BLOOM_RADIUS: 0.7,
};
