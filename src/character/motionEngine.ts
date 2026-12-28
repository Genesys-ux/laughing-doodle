import type { Vec2 } from "./dynamicStroke";

export type CharacterExpression =
  | "neutral"
  | "happy"
  | "serious"
  | "dignified"
  | "excited"
  | "talking"
  | "thinking"
  | "surprised"
  | "worried"
  | "sad"
  | "smirk"
  | "sneaky_grin"
  | "laugh"
  | "determined"
  | "strained"
  | "sneeze"
  | "dazed"
  | "awkward_proud";

export type HeldPropType =
  | "none"
  | "hair_dryer"
  | "feather"
  | "photo_bad"
  | "photo_perfect"
  | "hat";

export type CharacterAction =
  | "idle"
  | "sit_idle"
  | "sit_smooth_outfit"
  | "sit_serious"
  | "sit_feather_cross"
  | "sit_inhale"
  | "sit_sneeze"
  | "sit_grab_bad_photo"
  | "sit_sorrow_gaze"
  | "sit_adjust_hat"
  | "sit_clamp_hold"
  | "sit_mega_sneeze"
  | "sit_dazed"
  | "sit_pickup_hat"
  | "hop_off_stool"
  | "walk_to_table"
  | "pickup_hair_dryer"
  | "walk_back_with_dryer"
  | "climb_onto_stool_dryer"
  | "stand_stool_hair_dryer"
  | "stool_spin_fall"
  | "scramble_to_stool"
  | "hop_on_stool_dryer"
  | "sit_hair_dryer"
  | "sit_surprised_storm"
  | "sit_slump"
  | "sit_eureka"
  | "sit_sneaky_grin"
  | "sit_press_button"
  | "sit_tickle_self"
  | "sit_dignified"
  | "sit_admire_photo"
  | "sit_flinch_photo"
  | "talk_casual"
  | "talk_emphatic"
  | "wave"
  | "walk"
  | "run"
  | "think"
  | "celebrate"
  | "surprised_jump"
  | "point_up"
  | "point_forward"
  | "shrug"
  | "dejected";

export type CharacterPose = {
  facing: number;
  squashY: number;
  seated: number;
  hipOffset: Vec2;
  torsoLean: number;
  spineBend: number;
  breath: number;
  headTilt: number;
  headBobY: number;
  headOffsetX: number;
  headSwell: number;
  headWobble: number;
  faceFlush: number;
  /** Military officer cap transform relative to potato crown (canvas logical px & radians) */
  hatOffsetX: number;
  hatOffsetY: number;
  hatTilt: number;
  /** 1 = cap drawn on/above head, 0 = hidden from head (e.g. detached on floor or held in hand) */
  hatOnHeadAlpha: number;
  /** Optional canvas-space detached officer cap (for parabolic fall, floor bounce & resting on floor!) */
  detachedHat?: {
    x: number;
    y: number;
    rotation: number;
    floorShadowAlpha: number;
  };
  /** Hair tuft / cowlick bounce intensity (especially reactive when cap pops off!) */
  hairBounce: number;
  leftHand: Vec2;
  rightHand: Vec2;
  leftElbowSign: 1 | -1;
  rightElbowSign: 1 | -1;
  handsInFrontOfHead: boolean;
  leftFoot: Vec2;
  rightFoot: Vec2;
  leftFootAngle: number;
  rightFootAngle: number;
  blink: number;
  eyesCrossed: number;
  eyesSqueezed: number;
  eyelidDroop: number;
  gaze: Vec2;
  browRaise: number;
  browTilt: number;
  mouthOpen: number;
  mouthSmile: number;
  blush: number;
  expression: CharacterExpression;
  groundClearance: number;
  heldProp: HeldPropType;
  propMotion: number;
  /** Local aim angle (radians) of held prop such as hair dryer (negative = up, positive = down) */
  propAimAngle: number;
  sneezeBurst: number;
  sparkleIntensity: number;
  timeSec: number;
};

export type PoseControlInput = {
  frame: number;
  fps: number;
  action?: CharacterAction;
  expression?: CharacterExpression;
  facing?: number;
  gazeOverride?: Vec2;
  talkIntensity?: number;
  seed?: number;
  energy?: number;
  headSwell?: number;
  headWobble?: number;
  faceFlush?: number;
  hatOffsetX?: number;
  hatOffsetY?: number;
  hatTilt?: number;
  hatOnHeadAlpha?: number;
  detachedHat?: {
    x: number;
    y: number;
    rotation: number;
    floorShadowAlpha: number;
  };
  sneezeBurst?: number;
  sparkleIntensity?: number;
  heldProp?: HeldPropType;
  propMotion?: number;
  propAimAngle?: number;
  actionProgress?: number;
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep01(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export type HairDryerSweepState = {
  facing: number;
  /** True when aiming left with left hand, false when aiming right with right hand */
  useLeft: boolean;
  /** Local canvas aim angle (negative = tilted UP, positive = tilted DOWN) */
  aimAngle: number;
  /** Active aiming hand offset relative to character shoulder (canvas logical px) */
  aimHand: Vec2;
  /** Free balancing hand offset relative to character shoulder (canvas logical px) */
  balanceHand: Vec2;
  torsoLean: number;
  headTilt: number;
  /** 1 while actively blasting, dips briefly to 0.25 during cross-body whip turns */
  blastStrength: number;
};

/**
 * Deterministic multi-directional hair dryer aiming choreography while Pip stands atop the swivel stool
 * (p in [0, 1]):
 * 1) High-Right -> 2) High-Left -> 3) Low-Right -> 4) Triumphant Lock-On Straight/Up-Right Blast!
 * Shared by both motionEngine (2D arm + dryer) and timeline/SceneProps3D (3D wind cone + feather).
 */
export function evaluateHairDryerSweep(pRaw: number): HairDryerSweepState {
  const p = Math.max(0, Math.min(1, pRaw));

  if (p < 0.25) {
    // Sweep 1: Aim UP-RIGHT (cleanly above camera console!) chasing the high feather!
    const u = p / 0.25;
    const sway = Math.sin(u * Math.PI);
    return {
      facing: 0.52,
      useLeft: false,
      aimAngle: -0.58 - sway * 0.12,
      aimHand: { x: 234 + sway * 10, y: -50 - sway * 22 },
      balanceHand: { x: -168 - sway * 14, y: 92 + sway * 16 },
      torsoLean: -0.09 - sway * 0.05,
      headTilt: -0.14 - sway * 0.05,
      blastStrength: 1,
    };
  }

  if (p < 0.35) {
    // Crisp whip-turn across center from UP-RIGHT to UP-LEFT!
    const u = smoothstep01((p - 0.25) / 0.1);
    const facing = lerp(0.52, -0.58, u);
    const useLeft = facing < 0;
    const crossHandX = lerp(234, -244, u);
    const crossHandY = lerp(-50, -52, u) + Math.sin(u * Math.PI) * 52;
    return {
      facing,
      useLeft,
      aimAngle: -0.44 - Math.abs(facing) * 0.16,
      aimHand: { x: crossHandX, y: crossHandY },
      balanceHand: { x: useLeft ? 164 : -164, y: 102 },
      torsoLean: lerp(-0.09, 0.09, u),
      headTilt: lerp(-0.14, 0.14, u),
      blastStrength: 0.35 + 0.65 * Math.abs(u - 0.5) * 2,
    };
  }

  if (p < 0.54) {
    // Sweep 2: Aim UP-LEFT chasing feather overhead!
    const u = (p - 0.35) / 0.19;
    const sway = Math.sin(u * Math.PI);
    return {
      facing: -0.58,
      useLeft: true,
      aimAngle: -0.54 - sway * 0.14,
      aimHand: { x: -244 - sway * 12, y: -52 - sway * 24 },
      balanceHand: { x: 172 + sway * 14, y: 88 + sway * 18 },
      torsoLean: 0.1 + sway * 0.05,
      headTilt: 0.15 + sway * 0.05,
      blastStrength: 1,
    };
  }

  if (p < 0.74) {
    // Sweep 3: Sweep smoothly DOWN-LEFT chasing the diving feather in wide-open left space (100% clear of console!)
    const u = smoothstep01((p - 0.54) / 0.2);
    const dip = Math.sin(u * Math.PI);
    return {
      facing: -0.6,
      useLeft: true,
      aimAngle: lerp(-0.54, 0.4, u) + dip * 0.08,
      aimHand: {
        x: lerp(-244, -240, u) - dip * 10,
        y: lerp(-52, 108, u) + dip * 18,
      },
      balanceHand: { x: 176 + dip * 14, y: lerp(88, 52, u) },
      torsoLean: lerp(0.1, -0.18, u),
      headTilt: lerp(0.15, -0.12, u),
      blastStrength: 1,
    };
  }

  if (p < 0.84) {
    // Crisp whip-turn back RIGHT from LOW-LEFT up into HIGH-RIGHT knockout aim!
    const u = smoothstep01((p - 0.74) / 0.1);
    const facing = lerp(-0.6, 0.5, u);
    const useLeft = facing < 0;
    return {
      facing,
      useLeft,
      aimAngle: lerp(0.4, -0.36, u),
      aimHand: {
        x: lerp(-240, 238, u),
        y: lerp(108, -26, u) + Math.sin(u * Math.PI) * 28,
      },
      balanceHand: { x: useLeft ? 168 : -168, y: 92 },
      torsoLean: lerp(-0.18, -0.08, u),
      headTilt: lerp(-0.12, -0.08, u),
      blastStrength: 0.35 + 0.65 * Math.abs(u - 0.5) * 2,
    };
  }

  // Sweep 4: Triumphant HIGH-RIGHT lock-on blast (cleanly above console!) launching feather deep into hallway!
  const u = smoothstep01((p - 0.84) / 0.16);
  return {
    facing: 0.5,
    useLeft: false,
    aimAngle: lerp(-0.36, -0.44, u),
    aimHand: { x: lerp(238, 246, u), y: lerp(-26, -38, u) },
    balanceHand: { x: -164, y: 102 },
    torsoLean: -0.09,
    headTilt: -0.08,
    blastStrength: 1,
  };
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Layered organic noise in [-1, 1] using irrational frequency ratios for living human motion. */
export function organicWave(t: number, seed = 0): number {
  return (
    Math.sin(t * 1.0 + seed * 3.1) * 0.52 +
    Math.sin(t * 2.371 + seed * 7.4) * 0.31 +
    Math.sin(t * 4.193 + seed * 11.9) * 0.17
  );
}

function computeBlink(t: number, seed: number): number {
  const cycleLen = 3.2;
  const cycleIdx = Math.floor((t + seed * 1.7) / cycleLen);
  const localT = ((t + seed * 1.7) % cycleLen + cycleLen) % cycleLen;

  const blinkTime = 0.45 + hash01(cycleIdx + seed * 19) * 1.85;
  const blinkDur = 0.15;

  const singleBlink = (center: number) => {
    const dt = Math.abs(localT - center);
    if (dt > blinkDur * 0.5) return 0;
    const u = 1 - dt / (blinkDur * 0.5);
    return Math.sin(u * Math.PI * 0.5) ** 1.6;
  };

  let b = singleBlink(blinkTime);
  if (hash01(cycleIdx * 3.7 + seed) > 0.74) {
    b = Math.max(b, singleBlink(blinkTime + 0.24));
  }
  return b;
}

function computeSaccade(t: number, seed: number, facing: number): Vec2 {
  const stepLen = 1.55;
  const idx = Math.floor((t + seed * 2.3) / stepLen);
  const frac = ((t + seed * 2.3) % stepLen) / stepLen;
  const dart = frac < 0.87 ? 0 : (frac - 0.87) / 0.13;
  const smoothDart = dart * dart * (3 - 2 * dart);

  const curX = (hash01(idx * 13 + seed) - 0.5) * 0.48 + facing * 0.2;
  const nextX = (hash01((idx + 1) * 13 + seed) - 0.5) * 0.48 + facing * 0.2;
  const curY = (hash01(idx * 29 + seed) - 0.5) * 0.28;
  const nextY = (hash01((idx + 1) * 29 + seed) - 0.5) * 0.28;

  return {
    x: curX + (nextX - curX) * smoothDart,
    y: curY + (nextY - curY) * smoothDart,
  };
}

/** Smoothly cross-blends two CharacterPoses across beat transitions (including hat physics!). */
export function blendCharacterPoses(
  a: CharacterPose,
  b: CharacterPose,
  t: number,
): CharacterPose {
  const u = Math.max(0, Math.min(1, t));
  const s = u * u * (3 - 2 * u);

  return {
    facing: lerp(a.facing, b.facing, s),
    squashY: lerp(a.squashY, b.squashY, s),
    seated: lerp(a.seated, b.seated, s),
    hipOffset: {
      x: lerp(a.hipOffset.x, b.hipOffset.x, s),
      y: lerp(a.hipOffset.y, b.hipOffset.y, s),
    },
    torsoLean: lerp(a.torsoLean, b.torsoLean, s),
    spineBend: lerp(a.spineBend, b.spineBend, s),
    breath: lerp(a.breath, b.breath, s),
    headTilt: lerp(a.headTilt, b.headTilt, s),
    headBobY: lerp(a.headBobY, b.headBobY, s),
    headOffsetX: lerp(a.headOffsetX, b.headOffsetX, s),
    headSwell: lerp(a.headSwell, b.headSwell, s),
    headWobble: lerp(a.headWobble, b.headWobble, s),
    faceFlush: lerp(a.faceFlush, b.faceFlush, s),
    hatOffsetX: lerp(a.hatOffsetX, b.hatOffsetX, s),
    hatOffsetY: lerp(a.hatOffsetY, b.hatOffsetY, s),
    hatTilt: lerp(a.hatTilt, b.hatTilt, s),
    hatOnHeadAlpha: s < 0.45 ? a.hatOnHeadAlpha : b.hatOnHeadAlpha,
    detachedHat:
      a.detachedHat && b.detachedHat
        ? {
            x: lerp(a.detachedHat.x, b.detachedHat.x, s),
            y: lerp(a.detachedHat.y, b.detachedHat.y, s),
            rotation: lerp(a.detachedHat.rotation, b.detachedHat.rotation, s),
            floorShadowAlpha: lerp(a.detachedHat.floorShadowAlpha, b.detachedHat.floorShadowAlpha, s),
          }
        : s < 0.45
          ? a.detachedHat
          : b.detachedHat,
    hairBounce: lerp(a.hairBounce, b.hairBounce, s),
    leftHand: {
      x: lerp(a.leftHand.x, b.leftHand.x, s),
      y: lerp(a.leftHand.y, b.leftHand.y, s),
    },
    rightHand: {
      x: lerp(a.rightHand.x, b.rightHand.x, s),
      y: lerp(a.rightHand.y, b.rightHand.y, s),
    },
    leftElbowSign: s < 0.5 ? a.leftElbowSign : b.leftElbowSign,
    rightElbowSign: s < 0.5 ? a.rightElbowSign : b.rightElbowSign,
    handsInFrontOfHead: s < 0.4 ? a.handsInFrontOfHead : b.handsInFrontOfHead,
    leftFoot: {
      x: lerp(a.leftFoot.x, b.leftFoot.x, s),
      y: lerp(a.leftFoot.y, b.leftFoot.y, s),
    },
    rightFoot: {
      x: lerp(a.rightFoot.x, b.rightFoot.x, s),
      y: lerp(a.rightFoot.y, b.rightFoot.y, s),
    },
    leftFootAngle: lerp(a.leftFootAngle, b.leftFootAngle, s),
    rightFootAngle: lerp(a.rightFootAngle, b.rightFootAngle, s),
    blink: lerp(a.blink, b.blink, s),
    eyesCrossed: lerp(a.eyesCrossed, b.eyesCrossed, s),
    eyesSqueezed: lerp(a.eyesSqueezed, b.eyesSqueezed, s),
    eyelidDroop: lerp(a.eyelidDroop, b.eyelidDroop, s),
    gaze: {
      x: lerp(a.gaze.x, b.gaze.x, s),
      y: lerp(a.gaze.y, b.gaze.y, s),
    },
    browRaise: lerp(a.browRaise, b.browRaise, s),
    browTilt: lerp(a.browTilt, b.browTilt, s),
    mouthOpen: lerp(a.mouthOpen, b.mouthOpen, s),
    mouthSmile: lerp(a.mouthSmile, b.mouthSmile, s),
    blush: lerp(a.blush, b.blush, s),
    expression: s < 0.5 ? a.expression : b.expression,
    groundClearance: lerp(a.groundClearance, b.groundClearance, s),
    heldProp: s < 0.35 ? a.heldProp : b.heldProp,
    propMotion: lerp(a.propMotion, b.propMotion, s),
    propAimAngle: lerp(a.propAimAngle, b.propAimAngle, s),
    sneezeBurst: lerp(a.sneezeBurst, b.sneezeBurst, s),
    sparkleIntensity: lerp(a.sparkleIntensity, b.sparkleIntensity, s),
    timeSec: b.timeSec,
  };
}

/**
 * Evaluates a living, never-static adult soldier Pip pose at the exact Remotion `frame`.
 */
export function evaluateCharacterPose(input: PoseControlInput): CharacterPose {
  const {
    frame,
    fps,
    action = "idle",
    expression = "happy",
    gazeOverride,
    talkIntensity = 0,
    seed = 0,
    energy = 1.0,
    actionProgress = 0.5,
  } = input;

  let facing = input.facing ?? 0.45;
  const t = frame / fps;
  const tLag = t - 0.085;
  const fDir = facing >= 0 ? 1 : -1;

  // 1. CONTINUOUS HUMAN LIFE LAYER (always breathing & organically shifting weight)
  const breath = 0.5 + 0.5 * Math.sin(t * 2.45 + seed * 2.1);
  const weightShift = organicWave(t * 0.78, seed + 1.3) * energy;
  const microBounce = Math.sin(t * 4.6 + seed) * 0.5 + organicWave(t * 1.45, seed + 4.2) * 0.5;
  const lagWave = organicWave(tLag * 0.78, seed + 1.3) * energy;

  const isSeatedAction = action.startsWith("sit_");
  let seated = isSeatedAction ? 1 : 0;

  let hipOffset: Vec2 = {
    x: weightShift * (isSeatedAction ? 7 : 13),
    y: -breath * 4.5 + Math.abs(weightShift) * 2.5 + microBounce * 1.5,
  };
  let torsoLean = weightShift * (isSeatedAction ? 0.04 : 0.055);
  let spineBend = weightShift * 0.1 + (breath - 0.5) * 0.045;
  let headTilt = -lagWave * 0.07 + organicWave(t * 1.2, seed + 9.2) * 0.04;
  let headBobY = -breath * 3.5 + Math.sin(tLag * 2.45 + seed * 2.1) * 2.0;
  let headOffsetX = 0;
  let squashY = 1 + (breath - 0.5) * 0.022;
  let groundClearance = 0;

  let headSwell = input.headSwell ?? 0;
  let headWobble = input.headWobble ?? 0;
  let faceFlush = input.faceFlush ?? 0;

  // Comedic military officer cap physics defaults (subtle secondary lag sway!)
  let hatOffsetX = input.hatOffsetX ?? 0;
  let hatOffsetY = input.hatOffsetY ?? Math.sin(tLag * 2.45 + seed) * 1.6;
  let hatTilt = input.hatTilt ?? -lagWave * 0.025;
  let hatOnHeadAlpha = input.hatOnHeadAlpha ?? 1;
  let detachedHat = input.detachedHat;
  let hairBounce = Math.sin(tLag * 3.5 + seed) * 0.25;

  let eyesCrossed = 0;
  let eyesSqueezed = 0;
  let eyelidDroop = 0;
  let handsInFrontOfHead = false;
  let heldProp: HeldPropType = input.heldProp ?? "none";
  let propMotion = input.propMotion ?? 0;
  let propAimAngle = input.propAimAngle ?? -0.1;
  let sneezeBurst = input.sneezeBurst ?? 0;
  let sparkleIntensity = input.sparkleIntensity ?? 0;

  const swingL = Math.sin(t * 2.1 + seed) * 7;
  const swingR = Math.sin(t * 2.1 + seed + 2.2) * 7;
  let leftFoot: Vec2 = isSeatedAction
    ? { x: -46 + swingL * 0.5, y: -56 + Math.cos(t * 2.1 + seed) * 5 }
    : { x: -42, y: 0 };
  let rightFoot: Vec2 = isSeatedAction
    ? { x: 46 + swingR * 0.5, y: -56 + Math.sin(t * 2.1 + seed) * 5 }
    : { x: 42, y: 0 };
  let leftFootAngle = isSeatedAction ? 0.22 + swingL * 0.015 : -0.05;
  let rightFootAngle = isSeatedAction ? 0.22 + swingR * 0.015 : 0.05;

  const armDriftL = organicWave(tLag * 1.15, seed + 2.7);
  const armDriftR = organicWave(tLag * 1.05, seed + 5.8);
  let leftHand: Vec2 = {
    x: -146 + armDriftL * 10,
    y: 162 + breath * 5 + Math.sin(tLag * 2.1 + seed) * 5,
  };
  let rightHand: Vec2 = {
    x: 146 + armDriftR * 10,
    y: 162 + breath * 5 + Math.cos(tLag * 2.0 + seed) * 5,
  };
  let leftElbowSign: 1 | -1 = 1;
  let rightElbowSign: 1 | -1 = -1;

  // 2. ADULT SOLDIER ACTING & COMEDIC HAT CHOREOGRAPHY
  switch (action) {
    case "sit_idle": {
      leftHand = { x: -116 + armDriftL * 6, y: 168 + breath * 4 };
      rightHand = { x: 116 + armDriftR * 6, y: 168 + breath * 4 };
      break;
    }

    case "sit_smooth_outfit": {
      // Proudly smooths down the broad olive military dress tunic (natural outward elbows!) + quick cap brim check
      const p = Math.min(1, Math.max(0, actionProgress));
      const brush = Math.sin(t * 7.2);
      const brush2 = Math.cos(t * 7.2);
      hipOffset.y += -Math.abs(brush) * 4;
      torsoLean = brush2 * 0.032;
      spineBend = 0.045 + brush * 0.045;
      headTilt = -0.05 + brush2 * 0.055;
      handsInFrontOfHead = true;

      if (p < 0.72) {
        // Natural patting & brushing down both sides of the broad military chest lapels (never crossing!)
        leftHand = { x: -64 + brush2 * 10, y: 118 + brush * 34 };
        rightHand = { x: 64 - brush2 * 10, y: 118 - brush * 34 };
        leftElbowSign = 1;
        rightElbowSign = -1;
      } else {
        // Crisp soldier cap brim tap / straighten!
        const tapP = (p - 0.72) / 0.28;
        const tap = Math.sin(tapP * Math.PI);
        leftHand = { x: -102, y: 172 };
        rightHand = { x: 76 - tap * 12, y: -156 + (1 - tap) * 50 };
        leftElbowSign = 1;
        rightElbowSign = 1;
        hatTilt = (1 - tapP) * 0.08;
        hatOffsetY = tap * -4;
      }
      break;
    }

    case "sit_serious": {
      // Textbook broad-shouldered soldier photoshoot stance — hat laser-level!
      const microBreath = Math.sin(t * 2.1);
      hipOffset.x = weightShift * 2.2;
      hipOffset.y = -8 - microBreath * 2.5;
      squashY = 1.035 + microBreath * 0.012;
      torsoLean = 0.008;
      spineBend = -0.035;
      headTilt = Math.sin(t * 1.4) * 0.014;
      headBobY = -6 - microBreath * 1.8;
      hatTilt = input.hatTilt ?? 0;
      eyelidDroop = 0.28;
      leftHand = { x: -86, y: 184 + microBreath * 3 };
      rightHand = { x: 86, y: 184 + microBreath * 3 };
      leftFoot = { x: -42, y: -52 };
      rightFoot = { x: 42, y: -52 };
      break;
    }

    case "sit_feather_cross": {
      const twitch = Math.sin(t * 17) * (0.3 + actionProgress * 0.7);
      const tremble = Math.sin(t * 26) * actionProgress * 2.8;
      hipOffset.y += -6 + actionProgress * 4;
      torsoLean = -0.07 - actionProgress * 0.07;
      spineBend = -0.08 - actionProgress * 0.08;
      headTilt = 0.04 + twitch * 0.032;
      headOffsetX = tremble;
      hatTilt = input.hatTilt ?? twitch * 0.05;
      eyesCrossed = Math.min(1, 0.35 + actionProgress * 0.85);
      leftHand = { x: -124 + twitch * 8, y: 68 - actionProgress * 18 };
      rightHand = { x: 126 - twitch * 8, y: 72 - actionProgress * 16 };
      leftElbowSign = 1;
      rightElbowSign = -1;
      break;
    }

    case "sit_inhale": {
      const p = Math.min(1, Math.max(0, actionProgress));
      const gasp = Math.sin(t * 14) * 0.04;
      squashY = 1.07 + p * 0.065;
      hipOffset.x = -12 * p;
      hipOffset.y = -20 * p;
      torsoLean = -0.2 * p;
      spineBend = -0.22 * p;
      headTilt = -0.22 * p + gasp;
      headBobY = -16 * p;
      headOffsetX = -14 * p;
      hatOffsetY = -12 * p; // cap lifts slightly during sharp inhale!
      hatTilt = (input.hatTilt ?? 0) - 0.12 * p;
      eyesSqueezed = p > 0.45 ? (p - 0.45) / 0.55 : 0;
      leftHand = { x: -144, y: 36 - p * 44 };
      rightHand = { x: 144, y: 36 - p * 44 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      leftFoot = { x: -60, y: -58 * p - 24 };
      rightFoot = { x: 60, y: -58 * p - 24 };
      break;
    }

    case "sit_sneeze": {
      // EXPLOSIVE ACHOO! Cap pops upward in mid-air and lands hilariously TILTED SIDEWAYS!
      const p = Math.min(1, Math.max(0, actionProgress));
      const impact = Math.sin(Math.min(1, p * 2.2) * Math.PI);
      const recoil = Math.max(0, 1 - p * 1.4);
      const hatArc = Math.sin(Math.min(1, p * 1.25) * Math.PI);

      squashY = 0.84 + (1 - impact) * 0.15;
      hipOffset.x = 18 * impact;
      hipOffset.y = 24 * impact;
      torsoLean = 0.3 * recoil + 0.06;
      spineBend = 0.28 * recoil;
      headTilt = 0.32 * recoil;
      headBobY = 28 * impact;
      headOffsetX = 44 * recoil;

      // Comedic hat pop & sideways landing!
      hatOffsetY = input.hatOffsetY ?? -hatArc * 105;
      hatOffsetX = input.hatOffsetX ?? Math.min(1, p * 1.3) * 18;
      hatTilt = input.hatTilt ?? Math.min(1, p * 1.2) * 0.38;
      hairBounce = 1.2 * hatArc;

      eyesSqueezed = 1;
      sneezeBurst = input.sneezeBurst ?? (p < 0.75 ? p / 0.75 : 0);
      leftHand = { x: -176 - impact * 20, y: -42 + p * 44 };
      rightHand = { x: 180 + impact * 20, y: -48 + p * 48 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      leftFoot = { x: -72, y: -70 * recoil - 24 };
      rightFoot = { x: 74, y: -70 * recoil - 24 };
      break;
    }

    case "sit_grab_bad_photo": {
      // Leans right toward the printer slot below the camera, plucks out the emerged photo at p = 0.46 (12.00s),
      // then pulls it up in both hands right in front of his eyes to examine it closely!
      const p = Math.min(1, Math.max(0, actionProgress));
      handsInFrontOfHead = true;
      hatTilt = input.hatTilt ?? 0.38;
      hatOffsetX = input.hatOffsetX ?? 18;

      if (p < 0.46) {
        // Phase 1: Lean right on the stool & extend right arm directly onto the emerged 3D photo paper!
        const u = smoothstep01(p / 0.46);
        facing = lerp(0.32, 0.52, u);
        heldProp = "none";
        hipOffset = { x: 46 * u, y: 12 * u };
        torsoLean = 0.38 * u;
        spineBend = 0.24 * u;
        headTilt = 0.14 * u;
        leftHand = { x: lerp(-118, -138, u), y: lerp(164, 174, u) };
        rightHand = { x: lerp(124, 262, u), y: lerp(158, 218, u) };
      } else {
        // Phase 2: Pull the plucked photo back & hold it up closely with BOTH white dot hands!
        const u = smoothstep01((p - 0.46) / 0.54);
        facing = lerp(0.52, 0.14, u);
        heldProp = "photo_bad";
        propMotion = lerp(-0.4, 0.1, u);
        hipOffset = { x: lerp(46, 0, u), y: lerp(12, -2, u) };
        torsoLean = lerp(0.38, 0.04, u);
        spineBend = lerp(0.24, 0.06, u);
        headTilt = lerp(0.14, 0.12, u);
        leftHand = { x: lerp(-138, -56, u), y: lerp(174, 22, u) };
        rightHand = { x: lerp(262, 56, u), y: lerp(218, 22, u) };
      }
      break;
    }

    case "sit_sorrow_gaze": {
      // Intimate reverse close-up: Pip gazes dead-center into the lens with deeply sorrowful watery eyes,
      // holding the ruined photo quietly lowered at his chest as his crooked cap droops slightly with a sigh!
      const p = Math.min(1, Math.max(0, actionProgress));
      const sigh = Math.sin(p * Math.PI * 0.85);
      handsInFrontOfHead = true;
      facing = 0.02;
      heldProp = "photo_bad";
      propMotion = -0.04 * sigh;

      hipOffset = { x: 0, y: 6 + sigh * 8 };
      squashY = 0.985 - sigh * 0.025;
      torsoLean = 0.03 + sigh * 0.035;
      spineBend = 0.06 + sigh * 0.05;
      headTilt = 0.05 + sigh * 0.045;
      headBobY = 4 + sigh * 7;
      eyelidDroop = 0.44;
      hatTilt = 0.34 + sigh * 0.045;
      hatOffsetX = 14 + sigh * 3;
      hatOffsetY = 2 + sigh * 3;

      leftHand = { x: -56, y: 122 + sigh * 12 };
      rightHand = { x: 56, y: 122 + sigh * 12 };
      break;
    }

    case "sit_adjust_hat": {
      // Pip indignantly grabs the crooked officer cap with one dot hand and yanks it straight!
      const p = Math.min(1, Math.max(0, actionProgress));
      const smooth = p * p * (3 - 2 * p);
      handsInFrontOfHead = true;
      torsoLean = 0.04 * (1 - smooth);
      headTilt = 0.08 * (1 - smooth);
      hatTilt = lerp(0.38, 0, smooth);
      hatOffsetX = lerp(18, 0, smooth);
      hatOffsetY = -Math.sin(p * Math.PI) * 12;

      rightHand = {
        x: 68 - Math.sin(p * Math.PI) * 16,
        y: -158 + (1 - Math.sin(p * Math.PI)) * 65,
      };
      rightElbowSign = 1;
      leftHand = { x: -92, y: 156 + breath * 4 };
      leftElbowSign = 1;
      break;
    }

    case "sit_clamp_hold": {
      // PLAN A: Clamping face — potato swells HUGE, pushing the military cap comically high & rattling!
      const p = Math.min(1, Math.max(0, actionProgress));
      const strainFreq = 24 + p * 22;
      const vibX = Math.sin(t * strainFreq) * (2.5 + p * 9);
      const vibY = Math.cos(t * strainFreq * 1.17) * (1.8 + p * 6);

      headSwell = input.headSwell ?? Math.pow(p, 0.85);
      headWobble = input.headWobble ?? (0.15 + p * 0.85);
      faceFlush = input.faceFlush ?? Math.min(1, p * 1.15);
      eyesSqueezed = 1;
      handsInFrontOfHead = true;

      // Cap rides on top of the expanding pink potato dome & jiggles wildly!
      hatOffsetY = -headSwell * 34 + Math.sin(t * 36) * (2 + p * 5);
      hatTilt = Math.sin(t * 28) * (0.04 + p * 0.16);
      hatOffsetX = vibX * 0.4;

      squashY = 0.96 - p * 0.08;
      hipOffset.x = vibX * 0.45;
      hipOffset.y = 8 + p * 14 + vibY * 0.45;
      torsoLean = Math.sin(t * 7) * 0.045 * p;
      spineBend = Math.cos(t * 8.5) * 0.09 * p;
      headTilt = Math.sin(t * 15) * 0.065 * p;
      headOffsetX = vibX;
      headBobY = -4 - p * 10 + vibY;

      // Outward-flared elbows clamping both white dot hands tightly on cheeks/nose!
      const swellSpread = 24 + headSwell * 22;
      leftHand = { x: -swellSpread + vibX * 0.7, y: -74 - p * 8 + vibY * 0.6 };
      rightHand = { x: swellSpread + vibX * 0.7, y: -74 - p * 8 + vibY * 0.6 };
      leftElbowSign = -1;
      rightElbowSign = 1;

      leftFoot = { x: -64 - p * 14, y: -24 + vibY * 0.4 };
      rightFoot = { x: 64 + p * 14, y: -24 - vibY * 0.4 };
      break;
    }

    case "sit_mega_sneeze": {
      // CATASTROPHIC PLAN A EXPLOSION! Cap pops high off head, falls in a real ballistic arc & bounces onto the booth floor!
      const p = Math.min(1, Math.max(0, actionProgress));
      const snap = Math.max(0, 1 - p * 1.25);
      const blastWave = Math.sin(Math.min(1, p * 1.8) * Math.PI);

      squashY = 0.78 + (1 - blastWave) * 0.22;
      hipOffset.x = -22 * blastWave;
      hipOffset.y = 26 * blastWave;
      torsoLean = 0.38 * snap - 0.12 * (1 - snap);
      spineBend = 0.32 * snap;
      headTilt = 0.38 * snap;
      headOffsetX = 56 * snap;
      headBobY = 30 * blastWave;
      headSwell = Math.max(0, 1 - p * 3.8);
      faceFlush = Math.max(0, 1 - p * 1.6);
      eyesSqueezed = p < 0.7 ? 1 : 0;
      sneezeBurst = input.sneezeBurst ?? (p < 0.85 ? p / 0.85 : 0);

      // Continuous canvas-space ballistic fall LEFT (matching curtain blast!) -> double bounce -> resting on open left booth floor!
      hatOnHeadAlpha = 0;
      hairBounce = 1.6 * (1 - p * 0.3);

      const floorY = 1304;
      let hx = 470;
      let hy = 540;
      let hRot = 0;
      let shadowA = 0;

      if (p < 0.62) {
        // Parabolic launch upward-left then falling downward under real gravity
        const u = p / 0.62;
        hx = lerp(476, 294, u);
        // Launch at y=540 with initial upward velocity -1180 and gravity +1944 => lands cleanly at floorY=1304!
        hy = 540 - 1180 * u + 1944 * u * u;
        hRot = -u * (Math.PI * 2 + 0.28); // full crisp cartoon spin landing upright-tilted on visor!
        shadowA = Math.max(0, Math.min(1, (hy - 860) / (floorY - 860)));
      } else if (p < 0.84) {
        // First crisp bounce on the open left booth floor
        const u = (p - 0.62) / 0.22;
        hx = lerp(294, 278, u);
        hy = floorY - Math.sin(u * Math.PI) * 58;
        hRot = lerp(-(Math.PI * 2 + 0.28), -(Math.PI * 2 + 0.14), u);
        shadowA = 0.72 + 0.28 * (1 - Math.sin(u * Math.PI));
      } else if (p < 0.96) {
        // Secondary micro settle bounce
        const u = (p - 0.84) / 0.12;
        hx = lerp(278, 274, u);
        hy = floorY - Math.sin(u * Math.PI) * 16;
        hRot = lerp(-(Math.PI * 2 + 0.14), -(Math.PI * 2 + 0.22), u);
        shadowA = 0.9 + 0.1 * (1 - Math.sin(u * Math.PI));
      } else {
        // Settled cleanly on the open left booth floor mat!
        hx = 274;
        hy = floorY;
        hRot = -0.22;
        shadowA = 1;
      }

      detachedHat = { x: hx, y: hy, rotation: hRot, floorShadowAlpha: shadowA };

      leftHand = { x: -184, y: -64 + p * 65 };
      rightHand = { x: 188, y: -70 + p * 68 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      leftFoot = { x: -82, y: -82 * snap - 24 };
      rightFoot = { x: 82, y: -82 * snap - 24 };
      break;
    }

    case "sit_dazed": {
      const dizzy = Math.sin(t * 3.2);
      hipOffset.y += 14;
      torsoLean = -0.12 + dizzy * 0.055;
      spineBend = -0.14 + dizzy * 0.045;
      headTilt = dizzy * 0.16;
      headBobY += 10;
      eyelidDroop = 0.48;
      squashY = 0.95;
      hatTilt = input.hatTilt ?? 0.36 + dizzy * 0.06;
      hatOffsetX = input.hatOffsetX ?? 18;
      hatOnHeadAlpha = input.hatOnHeadAlpha ?? 1;
      hairBounce = 0.8;
      leftHand = { x: -124 + dizzy * 8, y: 162 };
      rightHand = { x: 124 + dizzy * 8, y: 162 };
      break;
    }

    case "sit_pickup_hat": {
      // NATURAL HUMAN FLOOR PICKUP (OPEN LEFT SIDE!): Pip stays anchored on stool, leans deeply left into wide open space, grabs fallen cap directly off floor with left dot hand, swings it up & pops it back on!
      const p = Math.min(1, Math.max(0, actionProgress));
      handsInFrontOfHead = true;
      hairBounce = 1.0 - p * 0.65;

      const floorHatX = 274;
      const floorHatY = 1304;
      const floorHatRot = -0.22;

      if (p < 0.36) {
        // Phase 1: Natural lean-over left from stool (hips anchored securely on red cushion!)
        const r = p / 0.36;
        const ease = r * r * (3 - 2 * r);
        hipOffset = { x: -24 * ease, y: 34 * ease };
        torsoLean = -0.9 * ease;
        spineBend = -0.32 * ease;
        headTilt = -0.32 * ease;
        headBobY = 14 * ease;
        hatOnHeadAlpha = 0;
        detachedHat = { x: floorHatX, y: floorHatY, rotation: floorHatRot, floorShadowAlpha: 1 };
        // Right hand braces cleanly on stool cushion edge; left hand reaches straight down onto the fallen cap!
        rightHand = { x: 132 + 24 * ease, y: 158 + 52 * ease };
        leftHand = { x: lerp(-136, 4, ease), y: lerp(155, 368, ease) };
        leftFoot = { x: -46, y: -46 };
        rightFoot = { x: 56, y: -44 };
      } else if (p < 0.45) {
        // Phase 2: Brief tactile grab beat right on the floor cap!
        const g = (p - 0.36) / 0.09;
        const dip = Math.sin(g * Math.PI);
        hipOffset = { x: -24, y: 34 + dip * 6 };
        torsoLean = -0.9 - dip * 0.04;
        spineBend = -0.32;
        headTilt = -0.32;
        headBobY = 14 + dip * 4;
        hatOnHeadAlpha = 0;
        detachedHat = { x: floorHatX, y: floorHatY - dip * 4, rotation: floorHatRot + dip * 0.08, floorShadowAlpha: 1 };
        rightHand = { x: 156, y: 210 };
        leftHand = { x: 4, y: 372 + dip * 6 };
        leftFoot = { x: -46, y: -46 };
        rightFoot = { x: 56, y: -44 };
      } else if (p < 0.8) {
        // Phase 3: Pulling torso smoothly upright while swinging the cap in an open upward arc back to head!
        const lift = (p - 0.45) / 0.35;
        const ease = lift * lift * (3 - 2 * lift);
        hipOffset = { x: -24 * (1 - ease), y: 34 * (1 - ease) };
        torsoLean = -0.9 * (1 - ease);
        spineBend = -0.32 * (1 - ease);
        headTilt = -0.32 * (1 - ease) + 0.06 * ease;
        headBobY = 14 * (1 - ease);
        hatOnHeadAlpha = 0;
        heldProp = "hat";
        propMotion = 1 - ease;
        leftHand = {
          x: lerp(4, -46, ease) - Math.sin(ease * Math.PI) * 145,
          y: lerp(372, -166, ease),
        };
        rightHand = { x: lerp(156, 118, ease), y: lerp(210, 162, ease) };
        leftFoot = { x: -46, y: -48 };
        rightFoot = { x: lerp(56, 46, ease), y: -48 };
      } else {
        // Phase 4: Patting the recovered cap firmly onto head with crisp settling bounce!
        const pat = (p - 0.8) / 0.2;
        const bounce = Math.sin(pat * Math.PI);
        hipOffset = { x: 0, y: bounce * 5 };
        torsoLean = 0;
        spineBend = 0;
        headTilt = 0.05 * (1 - pat);
        hatOnHeadAlpha = 1;
        heldProp = "none";
        hatOffsetY = -bounce * 12;
        hatTilt = -0.06 * (1 - pat);
        leftHand = { x: lerp(-58, -132, pat), y: lerp(-156, 125, pat) };
        rightHand = { x: 118, y: 162 };
      }
      break;
    }

    case "hop_off_stool": {
      // Crisp cartoon hop down from the red swivel stool onto the booth floor!
      const p = Math.min(1, Math.max(0, actionProgress));
      const ease = p * p * (3 - 2 * p);
      const hopArc = Math.sin(p * Math.PI);
      const landSquash = p > 0.78 ? Math.sin(((p - 0.78) / 0.22) * Math.PI) : 0;

      seated = 1 - ease;
      groundClearance = hopArc * 0.26;
      squashY = 1 + hopArc * 0.08 - landSquash * 0.08;
      hipOffset = {
        x: -10 * ease,
        y: -hopArc * 38 + landSquash * 14,
      };
      torsoLean = -0.14 * ease;
      spineBend = -0.11 * ease;
      headTilt = -0.06 * ease;
      hatOffsetY = -hopArc * 10;
      hatTilt = -0.05 * hopArc;

      leftFoot = { x: lerp(-46, -42, ease), y: lerp(-56, 0, ease) - hopArc * 34 };
      rightFoot = { x: lerp(46, 42, ease), y: lerp(-56, 0, ease) - hopArc * 22 };
      leftFootAngle = lerp(0.22, 0.04, ease);
      rightFootAngle = lerp(0.22, -0.02, ease);

      leftHand = { x: lerp(-116, -136, ease), y: lerp(164, 134, ease) - hopArc * 26 };
      rightHand = { x: lerp(116, 136, ease), y: lerp(164, 134, ease) - hopArc * 26 };
      break;
    }

    case "walk_to_table": {
      // Purposeful cartoon footsteps walking LEFT out the open doorway to the outside prep table!
      const p = Math.min(1, Math.max(0, actionProgress));
      const phase = p * Math.PI * 3.0; // 3 crisp synchronized footsteps
      const sinP = Math.sin(phase);
      const cosP = Math.cos(phase);
      const bounce = Math.abs(sinP);

      seated = 0;
      hipOffset = { x: -10 + cosP * 8, y: -bounce * 18 + 6 };
      squashY = 1 + (bounce - 0.5) * 0.045;
      torsoLean = -0.14 - bounce * 0.03;
      spineBend = -0.1;
      headTilt = 0.04 + cosP * 0.035;
      hatOffsetY = -bounce * 5;
      hatTilt = -0.04 + sinP * 0.03;

      // Walking LEFT (-X): forward-moving foot lifts cleanly, ground-pushing foot stays planted!
      leftFoot = { x: -sinP * 76 - 10, y: -Math.max(0, cosP) * 44 };
      rightFoot = { x: sinP * 76 + 10, y: -Math.max(0, -cosP) * 44 };
      leftFootAngle = Math.max(0, cosP) * 0.22;
      rightFootAngle = Math.max(0, -cosP) * 0.22;

      leftHand = { x: -96 + sinP * 54, y: 148 - Math.abs(sinP) * 18 };
      rightHand = { x: 96 - sinP * 54, y: 148 - Math.abs(sinP) * 18 };
      break;
    }

    case "pickup_hair_dryer": {
      // Outside at prep table: lean left, grab the retro hair dryer off the table, lift & pivot right!
      const p = Math.min(1, Math.max(0, actionProgress));
      seated = 0;
      handsInFrontOfHead = true;
      leftFoot = { x: -54, y: 0 };
      rightFoot = { x: 46, y: 0 };
      leftFootAngle = 0;
      rightFootAngle = 0;

      if (p < 0.42) {
        // Phase 1: Reach left white dot hand directly onto the 3D hair dryer handle on the table
        const r = p / 0.42;
        const ease = r * r * (3 - 2 * r);
        facing = -0.68;
        heldProp = "none";
        hipOffset = { x: -20 * ease, y: 10 * ease };
        torsoLean = -0.24 * ease;
        spineBend = -0.18 * ease;
        headTilt = -0.12 * ease;
        hatTilt = -0.06 * ease;
        leftHand = { x: lerp(-105, -104, ease), y: lerp(148, 160, ease) };
        rightHand = { x: lerp(108, 122, ease), y: lerp(152, 160, ease) };
      } else if (p < 0.74) {
        // Phase 2: Grab & lift hair dryer briskly up to chest center!
        const u = (p - 0.42) / 0.32;
        const ease = u * u * (3 - 2 * u);
        facing = -0.68;
        heldProp = "hair_dryer";
        propMotion = 0.2;
        propAimAngle = lerp(0, -0.14, ease);
        hipOffset = { x: lerp(-20, 0, ease), y: lerp(10, -6, ease) };
        torsoLean = lerp(-0.24, 0, ease);
        spineBend = lerp(-0.18, 0, ease);
        headTilt = lerp(-0.12, 0.04, ease);
        hatOffsetY = -Math.sin(u * Math.PI) * 8;
        hatTilt = lerp(-0.06, 0.02, ease);
        leftHand = { x: lerp(-104, -28, ease), y: lerp(160, 82, ease) };
        rightHand = { x: lerp(122, 28, ease), y: lerp(160, 84, ease) };
      } else {
        // Phase 3: Pivot right back toward booth while smoothly switching dryer into extended right hand!
        const u = (p - 0.74) / 0.26;
        const ease = u * u * (3 - 2 * u);
        const handoff = Math.max(0, (u - 0.45) / 0.55);
        const hEase = handoff * handoff * (3 - 2 * handoff);

        facing = lerp(-0.68, 0.62, ease);
        heldProp = "hair_dryer";
        propMotion = 0.3;
        propAimAngle = -0.18;
        hipOffset = { x: lerp(0, 10, ease), y: -Math.sin(u * Math.PI) * 8 };
        torsoLean = lerp(0, 0.1, ease);
        spineBend = lerp(0, 0.08, ease);
        headTilt = lerp(0.04, -0.04, ease);
        hatTilt = lerp(0.02, -0.03, ease);
        leftHand = { x: lerp(-24, -108, hEase), y: lerp(82, 144, hEase) };
        rightHand = { x: lerp(24, 218, hEase), y: lerp(82, 62, hEase) };
      }
      break;
    }

    case "walk_back_with_dryer": {
      // Strides proudly RIGHT back through the doorway carrying the hair dryer extended naturally!
      const p = Math.min(1, Math.max(0, actionProgress));
      const phase = p * Math.PI * 3.0; // 3 crisp synchronized footsteps
      const sinP = Math.sin(phase);
      const cosP = Math.cos(phase);
      const bounce = Math.abs(sinP);

      seated = 0;
      heldProp = "hair_dryer";
      propMotion = 0.35;
      propAimAngle = -0.18 - bounce * 0.05;
      handsInFrontOfHead = true;

      hipOffset = { x: 10 + cosP * 8, y: -bounce * 18 + 6 };
      squashY = 1 + (bounce - 0.5) * 0.045;
      torsoLean = 0.1 + bounce * 0.03;
      spineBend = 0.07;
      headTilt = -0.05 + cosP * 0.03;
      hatOffsetY = -bounce * 5;
      hatTilt = 0.02 - sinP * 0.03;

      // Walking RIGHT (+X): forward-moving foot lifts cleanly, ground-pushing foot stays planted!
      leftFoot = { x: sinP * 76 - 10, y: -Math.max(0, cosP) * 44 };
      rightFoot = { x: -sinP * 76 + 10, y: -Math.max(0, -cosP) * 44 };
      leftFootAngle = Math.max(0, cosP) * 0.22;
      rightFootAngle = Math.max(0, -cosP) * 0.22;

      leftHand = { x: -112 - sinP * 48, y: 146 - Math.abs(sinP) * 18 };
      rightHand = { x: 224 + cosP * 14, y: 56 - bounce * 10 };
      break;
    }

    case "climb_onto_stool_dryer": {
      // Anticipation crouch -> energetic cartoon leap right UP onto the top of the red swivel stool!
      const p = Math.min(1, Math.max(0, actionProgress));
      seated = 0;
      heldProp = "hair_dryer";
      propMotion = 0.5;
      handsInFrontOfHead = true;

      if (p < 0.22) {
        // Anticipation crouch before jumping up onto the stool!
        const u = smoothstep01(p / 0.22);
        squashY = lerp(1, 0.86, u);
        hipOffset = { x: 6, y: 34 * u };
        torsoLean = lerp(0.1, 0.22, u);
        spineBend = 0.16 * u;
        headTilt = -0.1 * u;
        propAimAngle = lerp(-0.18, -0.35, u);
        leftFoot = { x: -46, y: 0 };
        rightFoot = { x: 46, y: 0 };
        leftHand = { x: -146, y: 132 };
        rightHand = { x: 228, y: 42 };
      } else if (p < 0.82) {
        // Springy leap onto the stool cushion!
        const u = (p - 0.22) / 0.6;
        const arc = Math.sin(u * Math.PI);
        squashY = 1 + arc * 0.12;
        groundClearance = arc * 0.85;
        hipOffset = { x: 4, y: -arc * 36 };
        torsoLean = lerp(0.22, -0.09, smoothstep01(u));
        spineBend = lerp(0.16, -0.06, smoothstep01(u));
        headTilt = -0.14;
        hatOffsetY = -arc * 14;
        hatTilt = -0.06 * arc;
        propAimAngle = lerp(-0.35, -0.56, smoothstep01(u));
        leftFoot = { x: lerp(-46, -34, u), y: -arc * 68 };
        rightFoot = { x: lerp(46, 34, u), y: -arc * 48 };
        leftFootAngle = arc * 0.32;
        rightFootAngle = arc * 0.25;
        leftHand = { x: lerp(-146, -168, u), y: lerp(132, 92, u) - arc * 42 };
        rightHand = { x: lerp(228, 248, u), y: lerp(42, -44, u) };
      } else {
        // Heroic landing squash & balance standing right on top of the red swivel stool!
        const u = (p - 0.82) / 0.18;
        const bounce = Math.sin(u * Math.PI);
        squashY = 1 - bounce * 0.1;
        hipOffset = { x: 0, y: bounce * 22 };
        torsoLean = -0.09;
        spineBend = -0.06;
        headTilt = -0.14;
        hatOffsetY = bounce * 6;
        propAimAngle = -0.56;
        leftFoot = { x: -34, y: 0 };
        rightFoot = { x: 34, y: 0 };
        leftHand = { x: -168 - bounce * 18, y: 92 - bounce * 14 };
        rightHand = { x: 248, y: -44 + bounce * 10 };
      }
      break;
    }

    case "stand_stool_hair_dryer": {
      // Standing heroically (and precariously!) atop the red swivel stool, sweeping the hair dryer in 4 directions!
      const p = Math.min(1, Math.max(0, actionProgress));
      const sw = evaluateHairDryerSweep(p);
      const recoil = Math.sin(t * 36) * 5.2 * sw.blastStrength;
      const balanceWobble = Math.sin(t * 6.8) * 0.04;

      seated = 0;
      facing = sw.facing;
      heldProp = "hair_dryer";
      propMotion = sw.blastStrength;
      propAimAngle = sw.aimAngle + Math.sin(t * 32) * 0.025 * sw.blastStrength;
      handsInFrontOfHead = true;

      hipOffset = {
        x: Math.sin(t * 5.4) * 6 + (sw.useLeft ? 8 : -8) + recoil * 0.3,
        y: -4 + Math.abs(recoil) * 0.35,
      };
      squashY = 1.01 + Math.sin(t * 9) * 0.015;
      torsoLean = sw.torsoLean + balanceWobble;
      spineBend = sw.torsoLean * 0.7;
      headTilt = sw.headTilt + recoil * 0.008;
      hatTilt = -sw.torsoLean * 0.35 + Math.sin(t * 14) * 0.03;
      hatOffsetY = Math.sin(t * 18) * 2.2;

      // Feet planted tightly on the round red swivel cushion (subtle comedic toe-shift balance!)
      const footShift = Math.sin(t * 6.8) * 4;
      leftFoot = { x: -34 + footShift, y: 0 };
      rightFoot = { x: 34 + footShift, y: 0 };
      leftFootAngle = -balanceWobble * 0.6;
      rightFootAngle = balanceWobble * 0.6;

      if (sw.useLeft) {
        leftHand = { x: sw.aimHand.x - recoil, y: sw.aimHand.y + recoil * 0.35 };
        rightHand = { x: sw.balanceHand.x, y: sw.balanceHand.y + Math.sin(t * 7.5) * 12 };
      } else {
        rightHand = { x: sw.aimHand.x + recoil, y: sw.aimHand.y + recoil * 0.35 };
        leftHand = { x: sw.balanceHand.x, y: sw.balanceHand.y + Math.sin(t * 7.5) * 12 };
      }
      break;
    }

    case "stool_spin_fall": {
      // COMEDY GOLD: Tries to step down -> swivel stool suddenly SPINS -> cartoon slip, tumble & funny floor splat!
      const p = Math.min(1, Math.max(0, actionProgress));
      seated = 0;
      handsInFrontOfHead = true;

      if (p < 0.27) {
        // Phase 1: Tries to step down -> STOOL SPINS WILDLY! Feet scramble, arms windmill, hat pops UP!
        const u = p / 0.27;
        const whip = Math.sin(u * Math.PI * 3.5);
        facing = whip * 0.76;
        heldProp = "hair_dryer";
        propMotion = 0.2;
        propAimAngle = -0.85 - u * 0.6;
        hipOffset = { x: whip * 28, y: -Math.sin(u * Math.PI) * 18 };
        squashY = 1.06 + Math.abs(whip) * 0.06;
        torsoLean = -whip * 0.32;
        spineBend = -whip * 0.24;
        headTilt = whip * 0.24;
        hatOffsetY = -u * 78;
        hatTilt = -0.32 * u;
        hairBounce = 1.3;

        // Feet slipping wildly off the spinning red cushion!
        leftFoot = { x: -86 + whip * 58, y: -Math.abs(whip) * 44 };
        rightFoot = { x: 86 + whip * 58, y: -Math.abs(Math.cos(u * Math.PI * 3.5)) * 52 };
        leftFootAngle = 0.45;
        rightFootAngle = -0.45;

        // Panicked windmilling arms!
        leftHand = { x: -210, y: -42 + whip * 65 };
        rightHand = { x: 222, y: -56 - whip * 58 };
      } else if (p < 0.65) {
        // Phase 2: Airborne cartoon banana-peel flip & tumble sideways off the spinning stool!
        // Hair dryer launches into 3D space at p = 0.27 (29.90s)!
        const u = (p - 0.27) / 0.38;
        const ease = smoothstep01(u);
        facing = lerp(0.3, -0.45, ease);
        heldProp = "none";
        groundClearance = 1.0;

        squashY = 0.96 + Math.sin(u * Math.PI) * 0.08;
        hipOffset = { x: lerp(-10, -22, ease), y: lerp(-12, 92, ease) };
        // Dramatic sideways-backward cartoon pratfall tilt with legs kicked HIGH in the air!
        torsoLean = lerp(-0.34, -1.08, ease);
        spineBend = lerp(-0.22, -0.36, ease);
        headTilt = lerp(0.18, 0.36, ease);
        hatOffsetY = -88 - Math.sin(u * Math.PI) * 48;
        hatOffsetX = 24 * ease;
        hatTilt = -0.52 - 0.24 * ease;
        hairBounce = 1.6;

        // Legs kicked hilariously up in mid-air!
        leftFoot = { x: lerp(38, 128, ease), y: lerp(-120, -215, Math.sin(u * Math.PI)) - 42 };
        rightFoot = { x: lerp(96, 174, ease), y: lerp(-85, -160, Math.sin(u * Math.PI)) - 22 };
        leftFootAngle = -0.55;
        rightFootAngle = -0.42;

        // Arms flailing upward in total slapstick panic!
        leftHand = { x: -175 + Math.sin(u * 14) * 26, y: -88 + Math.cos(u * 12) * 24 };
        rightHand = { x: 185 - Math.sin(u * 14) * 24, y: -74 - Math.cos(u * 12) * 22 };
      } else {
        // Phase 3: THUD! Funny splatted sit on the booth floor mat, cap drops crooked over brow!
        const u = (p - 0.65) / 0.35;
        const impact = Math.exp(-u * 6.5) * Math.sin(u * Math.PI * 2.5);
        const capDrop = smoothstep01(Math.min(1, u / 0.45));
        const dizzy = Math.sin(t * 9.5) * (1 - u * 0.35);

        facing = -0.22;
        heldProp = "none";
        eyelidDroop = 0.42;
        squashY = 0.84 + (1 - Math.abs(impact)) * 0.1 - Math.max(0, impact) * 0.1;
        // Bottom of olive bean sits directly on booth floor mat (groundY = 1368)!
        hipOffset = { x: -18, y: 126 - Math.abs(impact) * 26 };
        torsoLean = -0.34 + dizzy * 0.06;
        spineBend = -0.22 + dizzy * 0.05;
        headTilt = 0.26 + dizzy * 0.1;
        // Cap drops back down onto Pip's head hilariously sideways!
        hatOffsetY = lerp(-104, 6, capDrop);
        hatOffsetX = lerp(24, -18, capDrop);
        hatTilt = lerp(-0.72, -0.44, capDrop);
        hairBounce = 1.0 * (1 - capDrop);

        // Splayed legs sprawled forward on the booth floor mat!
        leftFoot = { x: 96, y: -8 - Math.abs(impact) * 18 };
        rightFoot = { x: 158, y: -22 - Math.abs(impact) * 26 };
        leftFootAngle = -0.35;
        rightFootAngle = -0.22;

        // Left hand propped awkwardly behind on the floor; right hand wobbling dazedly in the air!
        leftHand = { x: -158, y: 205 };
        rightHand = { x: 162 + dizzy * 14, y: 54 + dizzy * 12 };
      }
      break;
    }

    case "scramble_to_stool": {
      // Frantically scrambles up from the floor splat and hops back onto the red swivel stool as 20 feathers rush in!
      const p = Math.min(1, Math.max(0, actionProgress));
      const ease = smoothstep01(p);
      const hopArc = Math.sin(p * Math.PI);

      seated = ease;
      heldProp = "none";
      groundClearance = hopArc * 0.28;
      squashY = 1 + hopArc * 0.09;
      hipOffset = {
        x: lerp(-18, 0, ease),
        y: lerp(126, -10, ease) - hopArc * 46,
      };
      torsoLean = lerp(-0.34, -0.1, ease);
      spineBend = lerp(-0.22, -0.12, ease);
      headTilt = lerp(0.24, 0, ease);
      hatOffsetY = -hopArc * 16 - 4;
      hatOffsetX = lerp(-18, -14, ease);
      hatTilt = lerp(-0.44, -0.28, ease);

      leftFoot = { x: lerp(96, -64, ease), y: lerp(-8, -48, ease) - hopArc * 38 };
      rightFoot = { x: lerp(158, 64, ease), y: lerp(-22, -48, ease) - hopArc * 26 };
      leftFootAngle = lerp(-0.3, 0.22, ease);
      rightFootAngle = lerp(-0.2, 0.22, ease);

      leftHand = { x: lerp(-158, -156, ease), y: lerp(205, -26, ease) };
      rightHand = { x: lerp(162, 156, ease), y: lerp(54, -26, ease) };
      break;
    }

    case "hop_on_stool_dryer": {
      // Confident springy hop back onto the red swivel stool with hair dryer aimed & ready!
      const p = Math.min(1, Math.max(0, actionProgress));
      const ease = p * p * (3 - 2 * p);
      const hopArc = Math.sin(p * Math.PI);
      const landSquash = p > 0.78 ? Math.sin(((p - 0.78) / 0.22) * Math.PI) : 0;

      seated = ease;
      heldProp = "hair_dryer";
      propMotion = lerp(0.35, 1.0, ease);
      propAimAngle = -0.14;
      handsInFrontOfHead = true;
      groundClearance = hopArc * 0.25;
      squashY = 1 + hopArc * 0.08 - landSquash * 0.08;

      hipOffset = {
        x: lerp(8, 14, ease),
        y: -hopArc * 40 + landSquash * 14,
      };
      torsoLean = lerp(0.12, -0.08, ease);
      spineBend = lerp(0.08, -0.1, ease);
      headTilt = lerp(-0.04, 0.06, ease);
      hatOffsetY = -hopArc * 10;
      hatTilt = lerp(0.02, -0.06, ease);

      leftFoot = { x: lerp(-36, -46, ease), y: lerp(0, -56, ease) - hopArc * 28 };
      rightFoot = { x: lerp(36, 46, ease), y: lerp(0, -56, ease) - hopArc * 28 };
      leftFootAngle = lerp(0, 0.22, ease);
      rightFootAngle = lerp(0, 0.22, ease);

      leftHand = { x: lerp(-112, -142, ease), y: lerp(146, 148, ease) };
      rightHand = { x: lerp(224, 248, ease), y: lerp(56, 38, ease) };
      break;
    }

    case "sit_hair_dryer": {
      const recoil = Math.sin(t * 34) * (input.propMotion ?? 1) * 4.5;
      const stance = Math.sin(t * 4.2) * 0.03;
      heldProp = "hair_dryer";
      propMotion = input.propMotion ?? 1;
      propAimAngle = input.propAimAngle ?? -0.14 + Math.sin(t * 5) * 0.08;
      handsInFrontOfHead = true;

      hipOffset.x = 14 + recoil * 0.4;
      hipOffset.y = -4 + Math.abs(recoil) * 0.3;
      torsoLean = -0.08 + stance;
      spineBend = -0.1;
      headTilt = 0.06 + recoil * 0.008;
      hatTilt = -0.06 + recoil * 0.006;
      rightHand = { x: 248 + recoil, y: 38 + recoil * 0.4 };
      rightElbowSign = 1;
      leftHand = { x: -142, y: 148 + breath * 4 };
      leftElbowSign = 1;
      break;
    }

    case "sit_surprised_storm": {
      // 20 feather storm blows the officer cap sideways!
      const dart = Math.sin(t * 7.5);
      const jitter = Math.cos(t * 14) * 5;
      hipOffset.y = -12 + Math.abs(dart) * 5;
      squashY = 1.03 + Math.abs(dart) * 0.035;
      torsoLean = -0.1 + dart * 0.055;
      spineBend = -0.12;
      headTilt = dart * 0.14;
      headBobY = -6;
      hatTilt = -0.28 + Math.sin(t * 11) * 0.09;
      hatOffsetX = -14;
      hatOffsetY = -8 + Math.cos(t * 13) * 4;
      leftHand = { x: -156 + jitter, y: -26 + dart * 18 };
      rightHand = { x: 156 - jitter, y: -26 - dart * 18 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      leftFoot = { x: -64, y: -48 };
      rightFoot = { x: 64, y: -48 };
      break;
    }

    case "sit_slump": {
      const sigh = Math.sin(t * 1.45);
      hipOffset.y = 26 + sigh * 5;
      squashY = 0.92 + sigh * 0.02;
      torsoLean = 0.16 + sigh * 0.025;
      spineBend = 0.25 + sigh * 0.04;
      headTilt = 0.22 + sigh * 0.04;
      headBobY = 20 + sigh * 4;
      eyelidDroop = 0.62;
      hatTilt = -0.34 + sigh * 0.03; // drooping sadly sideways over brow
      hatOffsetX = -16;
      hatOffsetY = 6;
      leftHand = { x: -84 + sigh * 4, y: 204 + sigh * 5 };
      rightHand = { x: 84 - sigh * 4, y: 204 + sigh * 5 };
      leftFoot = { x: -48, y: -22 };
      rightFoot = { x: 48, y: -22 };
      break;
    }

    case "sit_eureka": {
      const pulse = Math.sin(t * 5.2);
      hipOffset.y = -10;
      squashY = 1.04;
      torsoLean = 0.1;
      spineBend = 0.1;
      headTilt = -0.09 + pulse * 0.03;
      headBobY = -6;
      hatTilt = input.hatTilt ?? 0.36;
      hatOffsetX = input.hatOffsetX ?? 16;
      sparkleIntensity = input.sparkleIntensity ?? 0.65;
      rightHand = { x: 138 + pulse * 8, y: -12 + pulse * 8 };
      rightElbowSign = 1;
      leftHand = { x: -94, y: 132 + breath * 4 };
      break;
    }

    case "sit_sneaky_grin": {
      const tap = Math.sin(t * 6.4);
      hipOffset.y = 4 - breath * 3;
      torsoLean = 0.11;
      spineBend = 0.14;
      headTilt = -0.12 + Math.sin(t * 1.8) * 0.035;
      headBobY = 6;
      eyelidDroop = 0.44;
      hatTilt = 0.22; // rakish sneaky soldier tilt!
      hatOffsetX = 10;
      handsInFrontOfHead = true;
      leftHand = { x: -24 + tap * 8, y: 88 + Math.abs(tap) * 6 };
      rightHand = { x: 24 - tap * 8, y: 84 - Math.abs(tap) * 6 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }

    case "sit_press_button": {
      const p = Math.min(1, Math.max(0, actionProgress));
      const slap = Math.sin(p * Math.PI);
      hipOffset.x = 22 * slap;
      torsoLean = 0.2 * slap;
      spineBend = 0.18 * slap;
      headTilt = -0.05 * slap;
      hatTilt = 0.16 - 0.08 * slap;
      rightHand = { x: 162 + 48 * slap, y: 68 + 16 * slap };
      rightElbowSign = 1;
      leftHand = { x: -98, y: 138 + breath * 4 };
      break;
    }

    case "sit_tickle_self": {
      const wiggle = Math.sin(t * 15.5);
      const wiggleY = Math.cos(t * 11.2);
      heldProp = "feather";
      propMotion = wiggle;
      handsInFrontOfHead = true;

      hipOffset.y = -4 + wiggleY * 3;
      torsoLean = -0.05;
      spineBend = -0.04;
      headTilt = 0.08 + wiggle * 0.035;
      hatTilt = 0.16 + wiggle * 0.03;
      eyesCrossed = 0.72;
      eyelidDroop = 0.22;
      rightHand = { x: 52 + wiggle * 15, y: -44 + wiggleY * 8 };
      rightElbowSign = 1;
      leftHand = { x: -104, y: 132 + breath * 4 };
      break;
    }

    case "sit_dignified": {
      // GOLDEN 1-SECOND CALM WINDOW: Cap drops from mid-air and lands LASER-LEVEL right on Pip's head!
      const p = Math.min(1, Math.max(0, actionProgress));
      const poise = Math.sin(t * 1.9);
      const dropPhase = Math.min(1, p / 0.26); // drops & settles in first ~0.9s
      const easeDrop = 1 - Math.pow(1 - dropPhase, 3);
      const settleBounce = dropPhase > 0.72 && dropPhase < 1 ? Math.sin(((dropPhase - 0.72) / 0.28) * Math.PI) * -7 : 0;

      hipOffset.x = 0;
      hipOffset.y = -14 - poise * 2;
      squashY = 1.05 + poise * 0.01;
      torsoLean = 0;
      spineBend = -0.03;
      headTilt = poise * 0.014;
      headBobY = -8 - poise * 1.6;

      // Hero comedic landing: cap drops cleanly from above straight into crisp military perfection!
      hatOffsetY = input.hatOffsetY ?? lerp(-135, 0, easeDrop) + settleBounce;
      hatOffsetX = input.hatOffsetX ?? lerp(14, 0, easeDrop);
      hatTilt = input.hatTilt ?? lerp(0.32, 0, easeDrop);

      eyelidDroop = 0.16;
      sparkleIntensity = input.sparkleIntensity ?? (p > 0.2 ? 0.92 : p * 3);
      // Broad-shouldered dignified poise
      leftHand = { x: -88, y: 180 + poise * 2 };
      rightHand = { x: 88, y: 180 + poise * 2 };
      leftFoot = { x: -40, y: -52 };
      rightFoot = { x: 40, y: -52 };
      break;
    }

    case "sit_admire_photo": {
      const sway = Math.sin(t * 2.4);
      heldProp = "photo_perfect";
      propMotion = sway;
      handsInFrontOfHead = true;

      hipOffset.y = -6 - breath * 3;
      torsoLean = sway * 0.038;
      spineBend = sway * 0.045;
      headTilt = -0.07 + sway * 0.055;
      hatTilt = sway * 0.025;
      sparkleIntensity = input.sparkleIntensity ?? 0.85;
      leftHand = { x: -54 + sway * 5, y: 82 + breath * 4 };
      rightHand = { x: 54 + sway * 5, y: 82 + breath * 4 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }

    case "sit_flinch_photo": {
      // FINAL PUNCHLINE: Wall crashes flat -> cap hops up slightly and tips sideways on the final hold!
      const p = Math.min(1, Math.max(0, actionProgress));
      const jolt = Math.exp(-p * 5) * Math.sin(p * 18);
      const hatHop = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) * -46 : 0;
      const crookedSettle = Math.min(1, p / 0.32);

      heldProp = "photo_perfect";
      handsInFrontOfHead = true;

      hipOffset.y = -8 + Math.abs(jolt) * 14;
      squashY = 1 - Math.abs(jolt) * 0.075;
      torsoLean = jolt * 0.065;
      headTilt = 0.08 + jolt * 0.11;
      headBobY = Math.abs(jolt) * 9;
      hatOffsetY = hatHop;
      hatOffsetX = crookedSettle * 14;
      hatTilt = crookedSettle * 0.28 + jolt * 0.15;

      leftHand = { x: -56, y: 74 - Math.abs(jolt) * 12 };
      rightHand = { x: 56, y: 74 - Math.abs(jolt) * 12 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }

    // Standard standing presets preserved
    case "idle": {
      rightHand.x += -10 * fDir;
      rightHand.y -= 14 + Math.sin(t * 1.6 + seed) * 6;
      break;
    }
    case "talk_casual": {
      const beat1 = Math.sin(t * 5.2 + seed);
      const beat2 = Math.sin(t * 3.4 + seed + 1.4);
      hipOffset.y += -Math.abs(beat1) * 5;
      torsoLean += beat2 * 0.06 + fDir * 0.04;
      leftHand = { x: -128 + beat2 * 22 + fDir * 16, y: 76 + beat1 * 20 };
      rightHand = { x: 122 + Math.cos(t * 4.4 + seed) * 26 + fDir * 28, y: 58 - beat1 * 24 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }
    case "talk_emphatic": {
      const punch = Math.sin(t * 6.8 + seed);
      hipOffset.y += -Math.abs(punch) * 10;
      leftHand = { x: -124 + punch * 26, y: 24 + Math.cos(t * 6.8 + seed) * 28 };
      rightHand = { x: 128 - punch * 24, y: 12 - punch * 34 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }
    case "wave": {
      const waveOsc = Math.sin(t * 10.5);
      rightHand = { x: 152 + waveOsc * 38, y: -96 + Math.cos(t * 10.5) * 14 };
      rightElbowSign = 1;
      leftHand = { x: -102, y: 142 + breath * 6 };
      break;
    }
    case "walk": {
      const phase = t * 5.8;
      const sinP = Math.sin(phase);
      const cosP = Math.cos(phase);
      hipOffset = { x: sinP * 8 * fDir, y: -Math.abs(cosP) * 18 + 8 };
      leftFoot = { x: -sinP * 82 * fDir - 8, y: -Math.max(0, -cosP) * 42 };
      rightFoot = { x: sinP * 82 * fDir + 8, y: -Math.max(0, cosP) * 42 };
      leftHand = { x: sinP * 92 * fDir - 28, y: 142 - Math.abs(sinP) * 28 };
      rightHand = { x: -sinP * 92 * fDir + 28, y: 142 - Math.abs(sinP) * 28 };
      break;
    }
    case "run": {
      const phase = t * 10.5;
      const sinP = Math.sin(phase);
      const cosP = Math.cos(phase);
      groundClearance = Math.max(0, Math.abs(cosP) - 0.25) * 0.35;
      hipOffset = { x: fDir * 16, y: -Math.abs(cosP) * 32 + 12 };
      leftFoot = { x: -sinP * 112 * fDir, y: -Math.max(0, -cosP) * 68 };
      rightFoot = { x: sinP * 112 * fDir, y: -Math.max(0, cosP) * 68 };
      leftHand = { x: sinP * 115 * fDir - 18, y: 84 - Math.abs(sinP) * 46 };
      rightHand = { x: -sinP * 115 * fDir + 18, y: 84 - Math.abs(sinP) * 46 };
      break;
    }
    case "think": {
      rightHand = { x: 46, y: -12 + breath * 3 };
      rightElbowSign = 1;
      break;
    }
    case "celebrate": {
      const hop = Math.abs(Math.sin(t * 6.5));
      groundClearance = hop * 0.55;
      hipOffset.y = -hop * 56 + 10;
      leftHand = { x: -144, y: -102 - hop * 24 };
      rightHand = { x: 144, y: -102 - hop * 24 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }
    case "surprised_jump": {
      const pulse = Math.abs(Math.sin(t * 5.2));
      groundClearance = pulse * 0.35;
      hipOffset.y = -pulse * 32 + 8;
      leftHand = { x: -146, y: -18 - pulse * 18 };
      rightHand = { x: 146, y: -18 - pulse * 18 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }
    case "point_up": {
      rightHand = { x: 122, y: -128 };
      rightElbowSign = 1;
      break;
    }
    case "point_forward": {
      rightHand = { x: 188, y: 24 };
      rightElbowSign = 1;
      break;
    }
    case "shrug": {
      leftHand = { x: -146, y: 48 };
      rightHand = { x: 146, y: 48 };
      leftElbowSign = -1;
      rightElbowSign = 1;
      break;
    }
    case "dejected": {
      hipOffset.y += 18;
      torsoLean = fDir * 0.14;
      spineBend = fDir * 0.24;
      headTilt = fDir * 0.22;
      break;
    }
  }

  // 3. EXPRESSIVE FACE LAYER
  const blink = eyesSqueezed > 0.5 ? 0 : computeBlink(t, seed);
  const gaze = gazeOverride ?? computeSaccade(t, seed, facing);

  let browRaise = 0;
  let browTilt = 0;
  let mouthSmile = 0.45;
  let mouthOpen = 0;
  let blush = 0.28;

  switch (expression) {
    case "neutral":
      browRaise = 0.05;
      mouthSmile = 0.1;
      blush = 0.18;
      break;
    case "happy":
      browRaise = 0.28;
      browTilt = 0.05;
      mouthSmile = 0.78;
      mouthOpen = 0.18;
      blush = 0.36;
      break;
    case "serious":
      browRaise = -0.35;
      browTilt = 0.65;
      mouthSmile = -0.14;
      blush = 0.1;
      eyelidDroop = Math.max(eyelidDroop, 0.28);
      break;
    case "dignified":
      browRaise = 0.14;
      browTilt = 0.12;
      mouthSmile = 0.24;
      blush = 0.22;
      eyelidDroop = Math.max(eyelidDroop, 0.14);
      break;
    case "excited":
      browRaise = 0.72;
      browTilt = 0.1;
      mouthSmile = 0.95;
      mouthOpen = 0.78;
      blush = 0.55;
      break;
    case "talking":
      browRaise = 0.25 + Math.sin(t * 5.6 + seed) * 0.22;
      mouthSmile = 0.55;
      mouthOpen = 0.25 + 0.55 * Math.abs(Math.sin(t * 11.5 + seed) * Math.cos(t * 4.3));
      blush = 0.3;
      break;
    case "thinking":
      browRaise = 0.35;
      browTilt = -0.25;
      mouthSmile = -0.05;
      blush = 0.15;
      break;
    case "surprised":
      browRaise = 0.95;
      browTilt = -0.1;
      mouthSmile = 0;
      mouthOpen = 0.88;
      blush = 0.25;
      break;
    case "worried":
      browRaise = 0.3;
      browTilt = -0.7;
      mouthSmile = -0.45;
      mouthOpen = 0.16;
      blush = 0.22;
      break;
    case "sad":
      browRaise = 0.1;
      browTilt = -0.85;
      mouthSmile = -0.72;
      mouthOpen = 0.08;
      blush = 0.14;
      eyelidDroop = Math.max(eyelidDroop, 0.55);
      break;
    case "smirk":
      browRaise = 0.24;
      browTilt = 0.35;
      mouthSmile = 0.56;
      blush = 0.25;
      break;
    case "sneaky_grin":
      browRaise = 0.18;
      browTilt = 0.55;
      mouthSmile = 0.88;
      mouthOpen = 0.06;
      blush = 0.35;
      eyelidDroop = Math.max(eyelidDroop, 0.44);
      break;
    case "laugh":
      browRaise = 0.55;
      browTilt = 0.12;
      mouthSmile = 1.0;
      mouthOpen = 0.88 + Math.sin(t * 14) * 0.12;
      blush = 0.65;
      break;
    case "determined":
      browRaise = -0.22;
      browTilt = 0.82;
      mouthSmile = -0.08;
      mouthOpen = 0.1;
      blush = 0.22;
      break;
    case "strained":
      browRaise = -0.4;
      browTilt = 0.9;
      mouthSmile = -0.35;
      mouthOpen = 0.08;
      blush = 0.85;
      eyesSqueezed = 1;
      break;
    case "sneeze":
      browRaise = -0.3;
      browTilt = 0.75;
      mouthSmile = -0.25;
      mouthOpen = 0.95;
      blush = 0.72;
      eyesSqueezed = 1;
      break;
    case "dazed":
      browRaise = 0.25;
      browTilt = -0.45;
      mouthSmile = -0.28;
      mouthOpen = 0.32;
      blush = 0.35;
      eyelidDroop = Math.max(eyelidDroop, 0.5);
      break;
    case "awkward_proud":
      browRaise = 0.42;
      browTilt = -0.25;
      mouthSmile = 0.68;
      mouthOpen = 0.14;
      blush = 0.5;
      break;
  }

  if (talkIntensity > 0.01) {
    const syllable =
      0.5 + 0.5 * Math.sin(t * 14.2 + seed * 3.1) * Math.cos(t * 5.7 + seed * 1.4);
    mouthOpen = Math.max(mouthOpen, talkIntensity * (0.18 + syllable * 0.72));
  }

  return {
    facing,
    squashY,
    seated,
    hipOffset,
    torsoLean,
    spineBend,
    breath,
    headTilt,
    headBobY,
    headOffsetX,
    headSwell,
    headWobble,
    faceFlush,
    hatOffsetX,
    hatOffsetY,
    hatTilt,
    hatOnHeadAlpha,
    detachedHat,
    hairBounce,
    leftHand,
    rightHand,
    leftElbowSign,
    rightElbowSign,
    handsInFrontOfHead,
    leftFoot,
    rightFoot,
    leftFootAngle,
    rightFootAngle,
    blink,
    eyesCrossed,
    eyesSqueezed,
    eyelidDroop,
    gaze,
    browRaise,
    browTilt,
    mouthOpen,
    mouthSmile,
    blush,
    expression,
    groundClearance,
    heldProp,
    propMotion,
    propAimAngle,
    sneezeBurst,
    sparkleIntensity,
    timeSec: t,
  };
}
