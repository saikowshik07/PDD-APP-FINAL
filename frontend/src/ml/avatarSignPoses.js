// Per-language (ISL vs ASL) articulated five-finger and upper-limb target poses
// calibrated to the verified sign reference catalog in /sign-media/.

const f = (spread, mcp, pip, dip) => [spread, mcp, pip, dip];

const HANDS = {
  REST: {
    thumb: f(-0.35, 0.35, 0.28, 0.15),
    index: f(-0.06, 0.48, 0.42, 0.25),
    middle: f(0.0, 0.5, 0.45, 0.25),
    ring: f(0.06, 0.52, 0.46, 0.26),
    pinky: f(0.12, 0.55, 0.48, 0.28),
    wristDeg: 0
  },
  FLAT_PALM: {
    thumb: f(-0.28, 0.18, 0.12, 0.08),
    index: f(-0.03, 0.04, 0.02, 0.02),
    middle: f(0.0, 0.03, 0.02, 0.02),
    ring: f(0.03, 0.04, 0.02, 0.02),
    pinky: f(0.07, 0.05, 0.03, 0.02),
    wristDeg: 0
  },
  OPEN_SPREAD: {
    thumb: f(-0.62, 0.08, 0.06, 0.04),
    index: f(-0.18, 0.02, 0.02, 0.02),
    middle: f(-0.02, 0.02, 0.02, 0.02),
    ring: f(0.14, 0.02, 0.02, 0.02),
    pinky: f(0.28, 0.03, 0.03, 0.02),
    wristDeg: 0
  },
  CLOSED_FIST: {
    thumb: f(-0.1, 1.05, 0.85, 0.65),
    index: f(-0.02, 1.38, 1.32, 0.95),
    middle: f(0.0, 1.4, 1.34, 0.98),
    ring: f(0.02, 1.4, 1.34, 0.98),
    pinky: f(0.06, 1.38, 1.3, 0.95),
    wristDeg: 0
  },
  THUMB_SIDE_A: {
    thumb: f(-0.42, 0.12, 0.1, 0.06),
    index: f(-0.02, 1.36, 1.3, 0.92),
    middle: f(0.0, 1.38, 1.32, 0.94),
    ring: f(0.02, 1.38, 1.32, 0.94),
    pinky: f(0.05, 1.36, 1.28, 0.92),
    wristDeg: 0
  },
  FLAT_B: {
    thumb: f(0.32, 0.95, 0.82, 0.52),
    index: f(-0.02, 0.04, 0.02, 0.02),
    middle: f(0.0, 0.03, 0.02, 0.02),
    ring: f(0.02, 0.04, 0.02, 0.02),
    pinky: f(0.05, 0.05, 0.03, 0.02),
    wristDeg: 0
  },
  CURVED_C: {
    thumb: f(-0.45, 0.42, 0.55, 0.4),
    index: f(-0.06, 0.58, 0.68, 0.48),
    middle: f(0.0, 0.58, 0.68, 0.48),
    ring: f(0.06, 0.6, 0.7, 0.48),
    pinky: f(0.12, 0.64, 0.72, 0.5),
    wristDeg: -18
  },
  INDEX_POINT: {
    thumb: f(-0.08, 1.05, 0.88, 0.62),
    index: f(-0.04, 0.03, 0.02, 0.02),
    middle: f(0.02, 1.36, 1.32, 0.95),
    ring: f(0.05, 1.38, 1.34, 0.96),
    pinky: f(0.08, 1.36, 1.3, 0.94),
    wristDeg: 0
  },
  BENT_CLAW_E: {
    thumb: f(0.25, 1.02, 0.88, 0.55),
    index: f(-0.04, 1.08, 1.15, 0.82),
    middle: f(0.0, 1.1, 1.16, 0.84),
    ring: f(0.04, 1.1, 1.16, 0.84),
    pinky: f(0.08, 1.08, 1.12, 0.82),
    wristDeg: 0
  },
  PINCH_F: {
    thumb: f(-0.18, 0.68, 0.56, 0.34),
    index: f(-0.06, 0.9, 0.92, 0.64),
    middle: f(0.04, 0.05, 0.04, 0.02),
    ring: f(0.14, 0.05, 0.04, 0.02),
    pinky: f(0.24, 0.06, 0.04, 0.02),
    wristDeg: 0
  },
  TWO_FINGERS_U: {
    thumb: f(0.12, 1.12, 0.94, 0.68),
    index: f(-0.03, 0.03, 0.02, 0.02),
    middle: f(0.03, 0.03, 0.02, 0.02),
    ring: f(0.06, 1.38, 1.32, 0.94),
    pinky: f(0.1, 1.36, 1.3, 0.92),
    wristDeg: 0
  },
  V_SPREAD: {
    thumb: f(0.1, 1.12, 0.94, 0.68),
    index: f(-0.18, 0.03, 0.02, 0.02),
    middle: f(0.16, 0.03, 0.02, 0.02),
    ring: f(0.08, 1.38, 1.32, 0.94),
    pinky: f(0.12, 1.36, 1.3, 0.92),
    wristDeg: 0
  },
  THREE_W: {
    thumb: f(0.12, 1.12, 0.94, 0.68),
    index: f(-0.18, 0.03, 0.02, 0.02),
    middle: f(0.0, 0.02, 0.02, 0.02),
    ring: f(0.18, 0.03, 0.02, 0.02),
    pinky: f(0.12, 1.36, 1.3, 0.92),
    wristDeg: 0
  },
  L_SHAPE: {
    thumb: f(-0.78, 0.04, 0.03, 0.02),
    index: f(-0.04, 0.03, 0.02, 0.02),
    middle: f(0.04, 1.36, 1.32, 0.94),
    ring: f(0.08, 1.38, 1.34, 0.96),
    pinky: f(0.12, 1.36, 1.3, 0.92),
    wristDeg: 0
  },
  O_CIRCLE: {
    thumb: f(-0.26, 0.56, 0.62, 0.45),
    index: f(-0.06, 0.78, 0.84, 0.66),
    middle: f(0.0, 0.8, 0.86, 0.66),
    ring: f(0.06, 0.82, 0.88, 0.68),
    pinky: f(0.12, 0.84, 0.9, 0.68),
    wristDeg: 0
  },
  PINKY_I: {
    thumb: f(0.08, 1.1, 0.9, 0.65),
    index: f(-0.02, 1.36, 1.3, 0.92),
    middle: f(0.0, 1.38, 1.32, 0.94),
    ring: f(0.03, 1.36, 1.3, 0.92),
    pinky: f(0.18, 0.04, 0.03, 0.02),
    wristDeg: 0
  },
  SHAKA_Y: {
    thumb: f(-0.74, 0.05, 0.04, 0.02),
    index: f(0.0, 1.36, 1.3, 0.92),
    middle: f(0.03, 1.38, 1.32, 0.94),
    ring: f(0.06, 1.36, 1.3, 0.92),
    pinky: f(0.26, 0.04, 0.03, 0.02),
    wristDeg: 0
  },
  HORNS_U: {
    thumb: f(0.08, 1.05, 0.88, 0.62),
    index: f(-0.16, 0.04, 0.02, 0.02),
    middle: f(0.02, 1.36, 1.32, 0.94),
    ring: f(0.06, 1.36, 1.32, 0.94),
    pinky: f(0.22, 0.05, 0.03, 0.02),
    wristDeg: 0
  },
  HOOK_X: {
    thumb: f(0.08, 1.1, 0.9, 0.62),
    index: f(-0.04, 0.35, 1.05, 0.85),
    middle: f(0.02, 1.38, 1.32, 0.94),
    ring: f(0.06, 1.38, 1.32, 0.94),
    pinky: f(0.1, 1.36, 1.3, 0.92),
    wristDeg: 0
  }
};

export const IDLE_POSE = {
  wL: [104, 342],
  wR: [296, 342],
  handL: { ...HANDS.REST, wristDeg: 8 },
  handR: { ...HANDS.REST, wristDeg: -8 },
  tilt: 0,
  nod: 0,
  motion: null,
  usesLeftHand: false
};

const withWrist = (hand, wristDeg, overrides = {}) => ({
  ...hand,
  ...overrides,
  wristDeg
});

const ISL_MAP = {
  A: { wL: [170, 260], wR: [230, 260], handL: withWrist(HANDS.L_SHAPE, 42), handR: withWrist(HANDS.L_SHAPE, -42), tilt: 0, nod: 2, usesLeftHand: true },
  B: { wL: [176, 256], wR: [224, 256], handL: withWrist(HANDS.OPEN_SPREAD, 18), handR: withWrist(HANDS.OPEN_SPREAD, -18), tilt: 0, nod: 0, usesLeftHand: true },
  C: { wL: [104, 342], wR: [258, 224], handL: HANDS.REST, handR: withWrist(HANDS.CURVED_C, -15), tilt: -0.03, nod: 0, usesLeftHand: false },
  D: { wL: [182, 262], wR: [222, 236], handL: withWrist(HANDS.INDEX_POINT, 10), handR: withWrist(HANDS.CURVED_C, -32), tilt: 0, nod: 0, usesLeftHand: true },
  E: { wL: [168, 254], wR: [228, 254], handL: withWrist(HANDS.L_SHAPE, 35), handR: withWrist(HANDS.INDEX_POINT, -48), tilt: 0, nod: 0, motion: { axis: 'x', amp: 5 }, usesLeftHand: true },
  F: { wL: [180, 256], wR: [222, 246], handL: withWrist(HANDS.TWO_FINGERS_U, 72), handR: withWrist(HANDS.TWO_FINGERS_U, -18), tilt: 0, nod: 0, usesLeftHand: true },
  G: { wL: [186, 266], wR: [214, 226], handL: withWrist(HANDS.CLOSED_FIST, 12), handR: withWrist(HANDS.CLOSED_FIST, -12), tilt: 0, nod: 0, usesLeftHand: true },
  H: { wL: [182, 266], wR: [220, 244], handL: withWrist(HANDS.FLAT_PALM, 68), handR: withWrist(HANDS.FLAT_PALM, -16), tilt: 0, nod: 0, motion: { axis: 'x', amp: 10 }, usesLeftHand: true },
  I: { wL: [104, 342], wR: [258, 224], handL: HANDS.REST, handR: withWrist(HANDS.PINKY_I, -8), tilt: -0.03, nod: 0, usesLeftHand: false },
  J: { wL: [182, 266], wR: [224, 240], handL: withWrist(HANDS.FLAT_PALM, 55), handR: withWrist(HANDS.INDEX_POINT, -25), tilt: 0, nod: 0, motion: { axis: 'y', amp: 7 }, usesLeftHand: true },
  K: { wL: [176, 228], wR: [232, 254], handL: withWrist(HANDS.HOOK_X, 48), handR: withWrist(HANDS.L_SHAPE, -12), tilt: 0, nod: 0, usesLeftHand: true },
  L: { wL: [104, 342], wR: [252, 232], handL: HANDS.REST, handR: withWrist(HANDS.L_SHAPE, -4), tilt: -0.03, nod: 0, usesLeftHand: false },
  M: { wL: [180, 264], wR: [222, 240], handL: withWrist(HANDS.FLAT_PALM, 60), handR: withWrist(HANDS.THREE_W, -22), tilt: 0, nod: 0, usesLeftHand: true },
  N: { wL: [180, 264], wR: [222, 240], handL: withWrist(HANDS.FLAT_PALM, 60), handR: withWrist(HANDS.TWO_FINGERS_U, -22), tilt: 0, nod: 0, usesLeftHand: true },
  O: { wL: [104, 342], wR: [252, 232], handL: HANDS.REST, handR: withWrist(HANDS.O_CIRCLE, -10), tilt: -0.02, nod: 0, usesLeftHand: false },
  P: { wL: [180, 250], wR: [224, 236], handL: withWrist(HANDS.INDEX_POINT, 12), handR: withWrist(HANDS.PINCH_F, -32), tilt: 0, nod: 0, usesLeftHand: true },
  Q: { wL: [180, 254], wR: [224, 240], handL: withWrist(HANDS.O_CIRCLE, 35), handR: withWrist(HANDS.HOOK_X, -35), tilt: 0, nod: 0, usesLeftHand: true },
  R: { wL: [180, 262], wR: [222, 236], handL: withWrist(HANDS.FLAT_PALM, 55), handR: withWrist(HANDS.HOOK_X, -30), tilt: 0, nod: 0, usesLeftHand: true },
  S: { wL: [176, 254], wR: [224, 254], handL: withWrist(HANDS.PINKY_I, 42), handR: withWrist(HANDS.PINKY_I, -42), tilt: 0, nod: 0, usesLeftHand: true },
  T: { wL: [180, 246], wR: [224, 258], handL: withWrist(HANDS.INDEX_POINT, 82), handR: withWrist(HANDS.INDEX_POINT, -4), tilt: 0, nod: 0, usesLeftHand: true },
  U: { wL: [104, 342], wR: [252, 226], handL: HANDS.REST, handR: withWrist(HANDS.HORNS_U, -6), tilt: -0.03, nod: 0, usesLeftHand: false },
  V: { wL: [104, 342], wR: [252, 226], handL: HANDS.REST, handR: withWrist(HANDS.V_SPREAD, -6), tilt: -0.03, nod: 0, usesLeftHand: false },
  W: { wL: [176, 250], wR: [224, 250], handL: withWrist(HANDS.OPEN_SPREAD, 28), handR: withWrist(HANDS.OPEN_SPREAD, -28), tilt: 0, nod: 0, usesLeftHand: true },
  X: { wL: [184, 250], wR: [216, 250], handL: withWrist(HANDS.INDEX_POINT, 40), handR: withWrist(HANDS.INDEX_POINT, -40), tilt: 0, nod: 0, usesLeftHand: true },
  Y: { wL: [176, 234], wR: [224, 254], handL: withWrist(HANDS.L_SHAPE, 32), handR: withWrist(HANDS.INDEX_POINT, -22), tilt: 0, nod: 0, usesLeftHand: true },
  Z: { wL: [182, 262], wR: [224, 236], handL: withWrist(HANDS.FLAT_PALM, 60), handR: withWrist(HANDS.FLAT_PALM, -32), tilt: 0, nod: 0, usesLeftHand: true }
};

const ASL_RIGHT_SHAPES = {
  A: HANDS.THUMB_SIDE_A,
  B: HANDS.FLAT_B,
  C: HANDS.CURVED_C,
  D: HANDS.INDEX_POINT,
  E: HANDS.BENT_CLAW_E,
  F: HANDS.PINCH_F,
  G: withWrist(HANDS.L_SHAPE, -70),
  H: withWrist(HANDS.TWO_FINGERS_U, -64),
  I: HANDS.PINKY_I,
  K: { ...HANDS.V_SPREAD, thumb: f(-0.22, 0.22, 0.14, 0.08) },
  L: HANDS.L_SHAPE,
  M: { ...HANDS.BENT_CLAW_E, pinky: f(0.08, 1.36, 1.3, 0.92) },
  N: { ...HANDS.TWO_FINGERS_U, index: f(-0.02, 1.05, 1.0, 0.72), middle: f(0.02, 1.05, 1.0, 0.72) },
  O: HANDS.O_CIRCLE,
  P: withWrist(HANDS.V_SPREAD, 128),
  Q: withWrist(HANDS.L_SHAPE, 148),
  R: { ...HANDS.TWO_FINGERS_U, index: f(0.06, 0.06, 0.04, 0.02), middle: f(-0.06, 0.04, 0.04, 0.02) },
  S: HANDS.CLOSED_FIST,
  T: { ...HANDS.THUMB_SIDE_A, index: f(-0.04, 1.24, 1.22, 0.85) },
  U: HANDS.TWO_FINGERS_U,
  V: HANDS.V_SPREAD,
  W: HANDS.THREE_W,
  X: HANDS.HOOK_X,
  Y: HANDS.SHAKA_Y
};

export function getAvatarPose(language = 'ISL', token = null) {
  if (!token) return IDLE_POSE;
  const ch = String(token).trim().toUpperCase().charAt(0);
  if (!ch) return IDLE_POSE;

  if (String(language).toUpperCase() === 'ASL') {
    const rightShape = ASL_RIGHT_SHAPES[ch];
    if (!rightShape) return IDLE_POSE;
    return {
      wL: [104, 342],
      wR: [272, 222],
      handL: withWrist(HANDS.REST, 8),
      handR: rightShape,
      tilt: -0.04,
      nod: 0,
      motion: null,
      usesLeftHand: false
    };
  }

  return ISL_MAP[ch] || IDLE_POSE;
}
