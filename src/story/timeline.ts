import { Easing, interpolate } from "remotion";
import {
  blendCharacterPoses,
  evaluateCharacterPose,
  evaluateHairDryerSweep,
  type CharacterAction,
  type CharacterExpression,
  type CharacterPose,
  type HeldPropType,
} from "../character/motionEngine";
import type { Vec2 } from "../character/dynamicStroke";
import type { BoothScreenState } from "../stage/PhotoBoothStage";

type ActingBeat = {
  startSec: number;
  endSec: number;
  blendSec?: number;
  action: CharacterAction;
  expression: CharacterExpression;
  facing: number;
  gaze?: Vec2;
  heldProp?: HeldPropType;
  propMotion?: number;
  sparkleIntensity?: number;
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
};

/**
 * Complete 60-second acting & comedic military hat beat sheet for "The Sneeze Button".
 */
const ACTING_BEATS: ActingBeat[] = [
  // ==================== 0–7s: SETUP ====================
  {
    startSec: 0.0,
    endSec: 2.8,
    blendSec: 0.01,
    action: "sit_smooth_outfit",
    expression: "happy",
    facing: 0.24,
    gaze: { x: 0.08, y: 0.3 },
  },
  {
    startSec: 2.8,
    endSec: 7.2,
    blendSec: 0.32,
    action: "sit_serious",
    expression: "serious",
    facing: 0.06,
    gaze: { x: 0.18, y: 0.02 },
    hatTilt: 0,
  },

  // ==================== 7–15s: PROBLEM ====================
  {
    startSec: 7.2,
    endSec: 8.7,
    blendSec: 0.26,
    action: "sit_feather_cross",
    expression: "worried",
    facing: 0.04,
  },
  {
    startSec: 8.7,
    endSec: 9.35,
    blendSec: 0.2,
    action: "sit_inhale",
    expression: "strained",
    facing: 0.06,
  },
  {
    startSec: 9.35,
    endSec: 10.65,
    blendSec: 0.08,
    action: "sit_sneeze",
    expression: "sneeze",
    facing: 0.14,
  },
  {
    // Cap sits hilariously tilted sideways after Sneeze #1 — watching the printed photo emerge from slot!
    startSec: 10.65,
    endSec: 11.7,
    blendSec: 0.3,
    action: "sit_dazed",
    expression: "worried",
    facing: 0.34,
    gaze: { x: 0.85, y: 0.34 },
    hatTilt: 0.38,
    hatOffsetX: 18,
  },
  {
    // Reaches out, plucks the emerged photo right out of the printer slot at 12.00s & brings it up to examine closely!
    startSec: 11.7,
    endSec: 12.35,
    blendSec: 0.16,
    action: "sit_grab_bad_photo",
    expression: "worried",
    facing: 0.48,
    gaze: { x: 0.82, y: 0.36 },
    hatTilt: 0.38,
    hatOffsetX: 18,
  },
  {
    // Character POV beat (12.35s–13.75s): Pip examines the blurred disaster photo closely in his own hands!
    startSec: 12.35,
    endSec: 13.75,
    blendSec: 0.1,
    action: "sit_sorrow_gaze",
    expression: "sad",
    facing: 0.04,
    gaze: { x: 0.0, y: 0.18 },
    heldProp: "photo_bad",
  },
  {
    // Reverse-angle face close-up: Pip gazes straight into the lens with a deeply sorrowful expression!
    startSec: 13.75,
    endSec: 15.05,
    blendSec: 0.06,
    action: "sit_sorrow_gaze",
    expression: "sad",
    facing: 0.02,
    gaze: { x: 0.0, y: 0.02 },
    heldProp: "photo_bad",
  },

  // ==================== 15–24s: FIRST TRY (PLAN A) ====================
  {
    // Pip indignantly yanks the crooked officer cap straight again!
    startSec: 15.05,
    endSec: 16.5,
    blendSec: 0.2,
    action: "sit_adjust_hat",
    expression: "determined",
    facing: 0.1,
  },
  {
    // Clamps face — potato swells huge, pushing officer cap high & rattling!
    startSec: 16.5,
    endSec: 20.8,
    blendSec: 0.22,
    action: "sit_clamp_hold",
    expression: "strained",
    facing: 0.05,
  },
  {
    // MEGA-ACHOO!! Officer cap launches high, flips downward & bounces onto the booth floor!
    startSec: 20.8,
    endSec: 22.15,
    blendSec: 0.08,
    action: "sit_mega_sneeze",
    expression: "sneeze",
    facing: -0.1,
  },
  {
    // Bareheaded dazed beat glancing down LEFT at the fallen officer cap resting visibly on the open booth floor!
    startSec: 22.15,
    endSec: 22.7,
    blendSec: 0.18,
    action: "sit_dazed",
    expression: "dazed",
    facing: -0.26,
    gaze: { x: -0.75, y: 0.78 },
    hatOnHeadAlpha: 0,
    detachedHat: { x: 274, y: 1304, rotation: -0.22, floorShadowAlpha: 1 },
  },
  {
    // Natural human pickup in wide open left space: Pip leans left, grabs the cap right off the floor & pops it back on!
    startSec: 22.7,
    endSec: 24.1,
    blendSec: 0.16,
    action: "sit_pickup_hat",
    expression: "worried",
    facing: -0.34,
    gaze: { x: -0.7, y: 0.72 },
  },

  // ==================== 24–34s: SECOND TRY (PLAN B + COMEDIC SWIVEL STOOL FALL) ====================
  {
    // Spots the retro hair dryer sitting on the prep table just outside the open left doorway!
    startSec: 24.1,
    endSec: 24.45,
    blendSec: 0.2,
    action: "sit_idle",
    expression: "determined",
    facing: -0.52,
    gaze: { x: -0.92, y: 0.22 },
  },
  {
    // Hops briskly down off the red swivel stool onto the booth floor!
    startSec: 24.45,
    endSec: 24.72,
    blendSec: 0.08,
    action: "hop_off_stool",
    expression: "determined",
    facing: -0.68,
    gaze: { x: -0.9, y: 0.2 },
  },
  {
    // Steps out through the open left doorway onto the concourse floor beside the prep table!
    startSec: 24.72,
    endSec: 25.32,
    blendSec: 0.08,
    action: "walk_to_table",
    expression: "determined",
    facing: -0.68,
    gaze: { x: -0.88, y: 0.16 },
  },
  {
    // Reaches out, picks up the hair dryer cleanly off the table (handoff at 25.57s) & pivots back!
    startSec: 25.32,
    endSec: 25.92,
    blendSec: 0.08,
    action: "pickup_hair_dryer",
    expression: "determined",
    facing: -0.68,
    gaze: { x: -0.8, y: 0.35 },
  },
  {
    // Strides proudly back into the booth carrying the hair dryer cleanly extended!
    startSec: 25.92,
    endSec: 26.5,
    blendSec: 0.08,
    action: "walk_back_with_dryer",
    expression: "smirk",
    facing: 0.62,
    gaze: { x: 0.85, y: -0.2 },
    heldProp: "hair_dryer",
    propMotion: 0.35,
  },
  {
    // Feather floats high near ceiling -> Pip leaps right UP onto the red swivel stool cushion to reach it!
    startSec: 26.5,
    endSec: 27.05,
    blendSec: 0.08,
    action: "climb_onto_stool_dryer",
    expression: "determined",
    facing: 0.52,
    gaze: { x: 0.65, y: -0.6 },
    heldProp: "hair_dryer",
    propMotion: 0.5,
  },
  {
    // Standing precariously atop the red swivel stool, sweeping the hair dryer in 4 directions chasing the feather!
    startSec: 27.05,
    endSec: 29.55,
    blendSec: 0.1,
    action: "stand_stool_hair_dryer",
    expression: "determined",
    facing: 0.52,
    heldProp: "hair_dryer",
    propMotion: 1,
  },
  {
    // Tries to step down -> swivel stool suddenly SPINS wildly -> hilarious banana-peel tumble & floor splat!
    startSec: 29.55,
    endSec: 30.85,
    blendSec: 0.06,
    action: "stool_spin_fall",
    expression: "surprised",
    facing: 0.2,
  },
  {
    // Scrambles up off the booth floor back onto the stool as 20 feather friends come roaring in!
    startSec: 30.85,
    endSec: 31.35,
    blendSec: 0.08,
    action: "scramble_to_stool",
    expression: "surprised",
    facing: -0.15,
  },
  {
    // 20 feathers rush back in — blowing Pip's cap crooked!
    startSec: 31.35,
    endSec: 33.8,
    blendSec: 0.14,
    action: "sit_surprised_storm",
    expression: "surprised",
    facing: -0.15,
  },

  // ==================== 34–43s: DISCOVERY ====================
  {
    startSec: 33.8,
    endSec: 35.85,
    blendSec: 0.45,
    action: "sit_slump",
    expression: "sad",
    facing: 0.12,
    gaze: { x: 0.0, y: 0.52 },
  },
  {
    startSec: 35.85,
    endSec: 36.3,
    blendSec: 0.18,
    action: "sit_inhale",
    expression: "strained",
    facing: 0.12,
    hatTilt: -0.32,
  },
  {
    // Resigned sneeze knocks the cap sideways the opposite direction!
    startSec: 36.3,
    endSec: 37.05,
    blendSec: 0.08,
    action: "sit_sneeze",
    expression: "sneeze",
    facing: 0.15,
  },
  {
    startSec: 37.05,
    endSec: 38.4,
    blendSec: 0.3,
    action: "sit_idle",
    expression: "neutral",
    facing: 0.22,
    gaze: { x: 0.45, y: 0.05 },
    hatTilt: 0.38,
    hatOffsetX: 16,
  },
  {
    startSec: 38.4,
    endSec: 40.3,
    blendSec: 0.28,
    action: "sit_eureka",
    expression: "excited",
    facing: 0.52,
    gaze: { x: 0.75, y: 0.0 },
    sparkleIntensity: 0.75,
    hatTilt: 0.34,
    hatOffsetX: 14,
  },
  {
    startSec: 40.3,
    endSec: 43.0,
    blendSec: 0.4,
    action: "sit_sneaky_grin",
    expression: "sneaky_grin",
    facing: 0.18,
    gaze: { x: 0.15, y: -0.05 },
  },

  // ==================== 43–52s: SOLUTION ====================
  {
    startSec: 43.0,
    endSec: 44.5,
    blendSec: 0.22,
    action: "sit_press_button",
    expression: "determined",
    facing: 0.56,
    gaze: { x: 0.8, y: 0.2 },
  },
  {
    startSec: 44.5,
    endSec: 47.0,
    blendSec: 0.26,
    action: "sit_tickle_self",
    expression: "smirk",
    facing: 0.14,
    heldProp: "feather",
  },
  {
    startSec: 47.0,
    endSec: 47.5,
    blendSec: 0.16,
    action: "sit_inhale",
    expression: "strained",
    facing: 0.1,
  },
  {
    // Tactical pre-sneeze pops the officer cap straight UP into the air!
    startSec: 47.5,
    endSec: 48.35,
    blendSec: 0.08,
    action: "sit_sneeze",
    expression: "sneeze",
    facing: 0.12,
    hatOffsetY: -135,
  },
  {
    // Pip snaps upright and the airborne cap drops & lands LASER-LEVEL right before the golden flash!
    startSec: 48.35,
    endSec: 52.0,
    blendSec: 0.18,
    action: "sit_dignified",
    expression: "dignified",
    facing: 0.05,
    gaze: { x: 0.1, y: 0.0 },
    sparkleIntensity: 0.92,
  },

  // ==================== 52–60s: PAYOFF ====================
  {
    startSec: 52.0,
    endSec: 58.38,
    blendSec: 0.35,
    action: "sit_admire_photo",
    expression: "happy",
    facing: 0.14,
    heldProp: "photo_perfect",
    gaze: { x: 0.0, y: 0.28 },
    sparkleIntensity: 0.85,
  },
  {
    // Wall slams flat -> cap hops & tips sideways on final hold!
    startSec: 58.38,
    endSec: 60.5,
    blendSec: 0.1,
    action: "sit_flinch_photo",
    expression: "awkward_proud",
    facing: 0.12,
    heldProp: "photo_perfect",
    gaze: { x: -0.45, y: -0.1 },
  },
];

function evalBeat(beat: ActingBeat, frame: number, fps: number): CharacterPose {
  const sec = frame / fps;
  const duration = Math.max(0.01, beat.endSec - beat.startSec);
  const actionProgress = Math.max(0, Math.min(1, (sec - beat.startSec) / duration));

  return evaluateCharacterPose({
    frame,
    fps,
    action: beat.action,
    expression: beat.expression,
    facing: beat.facing,
    gazeOverride: beat.gaze,
    heldProp: beat.heldProp,
    propMotion: beat.propMotion,
    sparkleIntensity: beat.sparkleIntensity,
    hatOffsetX: beat.hatOffsetX,
    hatOffsetY: beat.hatOffsetY,
    hatTilt: beat.hatTilt,
    hatOnHeadAlpha: beat.hatOnHeadAlpha,
    detachedHat: beat.detachedHat,
    actionProgress,
  });
}

export function evaluatePipStoryPose(frame: number, fps: number): CharacterPose {
  const sec = frame / fps;
  let idx = ACTING_BEATS.findIndex((b) => sec >= b.startSec && sec < b.endSec);
  if (idx < 0) idx = ACTING_BEATS.length - 1;

  const cur = ACTING_BEATS[idx];
  const curPose = evalBeat(cur, frame, fps);

  const blendSec = cur.blendSec ?? 0.28;
  const sinceStart = sec - cur.startSec;

  if (idx > 0 && sinceStart < blendSec) {
    const prevPose = evalBeat(ACTING_BEATS[idx - 1], frame, fps);
    return blendCharacterPoses(prevPose, curPose, sinceStart / blendSec);
  }

  return curPose;
}

export type StorySceneState = {
  pipPose: CharacterPose;
  pipPosition: [number, number, number];
  /** Hide Pip's 2.5D billboard during true first-person Character POV frames */
  hidePipForPov: boolean;
  cameraPos: [number, number, number];
  cameraLookAt: [number, number, number];
  cameraFov: number;
  cameraRoll: number;
  screenState: BoothScreenState;
  flashIntensity: number;
  flashGolden: boolean;
  curtainFlyProgress: number;
  backWallFall: number;
  boothDamage: number;
  showHairDryerOnShelf: boolean;
  buttonPress: number;
  /** 0..1 progressive emergence of the printed photo out of the console printer slot */
  printPhotoProgress: number;
  /** True while the printed photo is resting in the slot before Pip plucks it at 12.00s */
  showPrintedPhotoInSlot: boolean;
  badPhotoProgress: number;
  badPhotoPovTime: number;
  perfectPhotoProgress: number;
  stoolSpin: number;
  stoolWobble: number;
  stoolSpinFx: number;
  windOrigin: [number, number, number];
  windAngle: number;
  windStrength: number;
};

function shakeImpulse(sec: number, impactSec: number, duration: number, amp: number): Vec2 {
  const dt = sec - impactSec;
  if (dt < 0 || dt > duration) return { x: 0, y: 0 };
  const decay = Math.exp((-dt / duration) * 4.5);
  return {
    x: Math.sin(dt * 72) * amp * decay,
    y: Math.cos(dt * 61) * amp * 0.8 * decay,
  };
}

export function evaluateStoryState(frame: number, fps: number): StorySceneState {
  const sec = frame / fps;
  const pipPose = evaluatePipStoryPose(frame, fps);

  const pulse = (hitSec: number, decaySec = 0.45) => {
    const dt = sec - hitSec;
    if (dt < 0 || dt > decaySec) return 0;
    return Math.pow(1 - dt / decaySec, 1.8);
  };
  const flash1 = pulse(9.7, 0.48);
  const flash2 = pulse(37.3, 0.45);
  const flash3 = pulse(49.6, 0.65);
  const flashIntensity = Math.max(flash1, flash2, flash3);
  const flashGolden = flash3 > 0.02;

  let screenState: BoothScreenState = { kind: "ready" };
  if (flashIntensity > 0.15) {
    screenState = { kind: "flash" };
  } else if (sec >= 4.8 && sec < 6.0) {
    screenState = { kind: "countdown", value: "3" };
  } else if (sec >= 6.0 && sec < 8.5) {
    screenState = { kind: "countdown", value: "2" };
  } else if (sec >= 8.5 && sec < 9.7) {
    screenState = { kind: "countdown", value: "1" };
  } else if (sec >= 10.1 && sec < 12.0) {
    screenState = { kind: "printing" };
  } else if (sec >= 15.2 && sec < 17.5) {
    screenState = { kind: "countdown", value: "3" };
  } else if (sec >= 17.5 && sec < 20.8) {
    screenState = { kind: "countdown", value: "2" };
  } else if (sec >= 38.2 && sec < 43.2) {
    screenState = { kind: "timing_clue" };
  } else if (sec >= 44.1 && sec < 45.8) {
    screenState = { kind: "countdown", value: "3" };
  } else if (sec >= 45.8 && sec < 47.6) {
    screenState = { kind: "countdown", value: "2" };
  } else if (sec >= 47.6 && sec < 49.6) {
    screenState = { kind: "countdown", value: "1" };
  } else if (sec >= 50.2 && sec < 54.5) {
    screenState = { kind: "printing" };
  }

  const curtainFlyProgress = interpolate(sec, [20.82, 22.15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const boothDamage = interpolate(sec, [20.85, 21.8, 53.0, 56.0], [0, 0.55, 0.55, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const backWallFall = interpolate(sec, [57.95, 58.52], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });

  // Frame-exact physical handoff at sec = 25.572s (p = 0.42 inside pickup_hair_dryer)
  const showHairDryerOnShelf = sec < 25.572;

  // Pip world position across Plan B: step out to prep table -> climb onto swivel stool -> spin-fall splat -> scramble back!
  let pipX = 0.0;
  let pipY = 0.02;
  let pipZ = -0.06;

  if (sec > 24.45 && sec < 31.35) {
    if (sec < 24.72) {
      // Hop down off red swivel stool onto booth deck
      const u = (sec - 24.45) / 0.27;
      const ease = Easing.inOut(Easing.quad)(u);
      pipX = -0.52 * ease;
      pipY = 0.02 + 0.1 * ease + Math.sin(u * Math.PI) * 0.12;
      pipZ = -0.06;
    } else if (sec < 25.32) {
      // Step cleanly off front-left tent deck corner onto meadow grass beside the compact prep stand!
      const u = (sec - 24.72) / 0.6;
      pipX = -0.52 + (-1.84 - -0.52) * u;
      const zCurve = Easing.out(Easing.quad)(u);
      pipZ = -0.06 + (1.42 - -0.06) * zCurve;
      const deckFactor = interpolate(pipZ, [1.18, 1.38], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      pipY = -0.02 + deckFactor * 0.14;
    } else if (sec < 25.92) {
      // Planted cleanly on meadow grass beside the prep stand (exact -0.58 offset to hair dryer at [-2.42, 1.18, 1.38]!)
      pipX = -1.84;
      pipY = -0.02;
      pipZ = 1.42;
    } else if (sec < 26.5) {
      // Step briskly back onto the tent deck carrying the hair dryer (clearing the front-left corner pole!)
      const u = (sec - 25.92) / 0.58;
      pipX = -1.84 + (-0.58 - -1.84) * u;
      const zReturn = Easing.in(Easing.quad)(u);
      pipZ = 1.42 + (-0.06 - 1.42) * zReturn;
      const deckFactor = interpolate(pipZ, [1.18, 1.38], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      pipY = -0.02 + deckFactor * 0.14;
    } else if (sec < 27.05) {
      // Crouch (0..0.22) then leap heroically UP onto the top of the red swivel stool cushion!
      const p = (sec - 26.5) / 0.55;
      if (p < 0.22) {
        pipX = -0.58;
        pipY = 0.12;
        pipZ = -0.06;
      } else if (p < 0.82) {
        const u = (p - 0.22) / 0.6;
        const ease = Easing.inOut(Easing.quad)(u);
        pipX = -0.58 * (1 - ease);
        pipY = 0.12 + (0.96 - 0.12) * ease + Math.sin(u * Math.PI) * 0.42;
        pipZ = -0.06 + (-0.28 - -0.06) * ease;
      } else {
        pipX = 0.0;
        pipY = 0.96;
        pipZ = -0.28;
      }
    } else if (sec < 29.9) {
      // Standing atop the red swivel stool cushion (aiming sweeps 27.05–29.55s + sudden spin slip 29.55–29.90s!)
      pipX = 0.0;
      pipY = 0.96;
      pipZ = -0.28;
    } else if (sec < 30.4) {
      // Airborne cartoon banana-peel tumble sideways-left off the spinning stool onto the booth floor!
      const u = (sec - 29.9) / 0.5;
      pipX = -0.68 * u;
      pipY = 0.96 * (1 - u * u) + 0.12 * (u * u) + Math.sin(u * Math.PI) * 0.34;
      pipZ = -0.28 + (0.08 - -0.28) * u;
    } else if (sec < 30.85) {
      // Splatted comically flat on the booth floor mat!
      pipX = -0.68;
      pipY = 0.12;
      pipZ = 0.08;
    } else {
      // Scrambles frantically back up onto the red swivel stool!
      const u = (sec - 30.85) / 0.5;
      const ease = Easing.inOut(Easing.quad)(u);
      pipX = -0.68 * (1 - ease);
      pipY = 0.12 + (0.02 - 0.12) * ease + Math.sin(u * Math.PI) * 0.24;
      pipZ = 0.08 + (-0.06 - 0.08) * ease;
    }
  }

  // Swivel stool spin & wobble physics (foreshadowed wiggle while standing -> WILD SPIN at 29.55s!)
  let stoolSpin = 0;
  let stoolWobble = 0;
  let stoolSpinFx = 0;

  if (sec >= 27.05 && sec < 29.55) {
    stoolSpin = Math.sin(sec * 5.2) * 0.2;
    stoolWobble = Math.sin(sec * 6.8) * 0.038;
  } else if (sec >= 29.55 && sec < 31.15) {
    const u = (sec - 29.55) / 1.6;
    stoolSpin = 0.2 + (1 - Math.exp(-u * 4.6)) * Math.PI * 10;
    stoolWobble = Math.sin(sec * 24) * 0.12 * Math.max(0, 1 - u);
    stoolSpinFx = interpolate(sec, [29.55, 29.68, 30.38, 30.9], [0, 1, 0.72, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  // Dynamic 3D Wind Cone locked pixel-exact to Pip's sweeping hair dryer nozzle (27.05s–29.55s)!
  let windOrigin: [number, number, number] = [0.6, 2.4, -0.18];
  let windAngle = 0;
  let windStrength = 0;

  if (sec >= 27.05 && sec <= 29.58) {
    const sweepP = Math.max(0, Math.min(1, (sec - 27.05) / 2.5));
    const sw = evaluateHairDryerSweep(sweepP);
    const fadeEnv = interpolate(sec, [27.05, 27.18, 29.42, 29.58], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    windStrength = fadeEnv * sw.blastStrength;

    // Exact conversion from Character25D logical canvas px (1024x1536, groundY=1368) to Three.js world space
    const pxToWorld = 3.52 / 0.72 / 1536;
    const shoulderX = 512 + Math.sin(sw.torsoLean) * 268;
    const shoulderY = 1368 - 262 - Math.cos(sw.torsoLean) * 268;
    const handX = shoulderX + sw.aimHand.x;
    const handY = shoulderY + sw.aimHand.y;

    // Nozzle tip in drawHeldProp local space is at (+84, -45) relative to the gripping hand
    const ca = Math.cos(sw.aimAngle);
    const sa = Math.sin(sw.aimAngle);
    const lx = 84 * ca - -45 * sa;
    const ly = 84 * sa + -45 * ca;
    const nozzleCanvasX = handX + (sw.useLeft ? -lx : lx);
    const nozzleCanvasY = handY + ly;

    windOrigin = [
      pipX + (nozzleCanvasX - 512) * pxToWorld,
      pipY + 0.035 + (1368 - nozzleCanvasY) * pxToWorld,
      pipZ + 0.1,
    ];
    windAngle = sw.useLeft ? Math.PI + sw.aimAngle : -sw.aimAngle;
  }

  const buttonPress = interpolate(sec, [43.55, 43.78, 44.15], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 00:11s Printer Output Slot: printed photo feeds smoothly out (10.85s–11.68s) until Pip plucks it at 12.00s!
  const printPhotoProgress = interpolate(sec, [10.85, 11.68], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const showPrintedPhotoInSlot = sec >= 10.85 && sec < 12.0;

  // First-person Character POV examining the blurred disaster photo closely (clean match-cut 12.40s–13.75s)
  const badPhotoProgress =
    sec >= 12.4 && sec < 13.75
      ? interpolate(sec, [12.4, 12.56], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        })
      : 0;
  const badPhotoPovTime = interpolate(sec, [12.4, 13.75], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hidePipForPov = sec >= 12.4 && sec < 13.75;

  const perfectPhotoProgress = interpolate(sec, [52.0, 52.5, 55.1, 55.65], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const baseCamX = interpolate(
    sec,
    [0, 1.45, 3.0, 7.0, 10.65, 11.55, 12.02, 12.4, 15.05, 15.65, 20.6, 21.6, 24.1, 24.75, 25.4, 25.92, 26.7, 29.55, 30.6, 31.35, 33.8, 38.5, 42.8, 44.5, 49.4, 54.5, 57.6, 60.0],
    [-4.55, -2.85, -0.18, -0.08, -0.22, 0.24, 0.26, 0.06, -0.18, -0.18, -0.1, -0.95, -0.92, -2.85, -3.25, -3.1, -0.42, -0.35, -0.78, -1.2, -0.32, -0.05, -0.04, -0.14, -0.06, -0.22, -0.32, -0.32],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const baseCamY = interpolate(
    sec,
    [0, 1.45, 3.0, 10.65, 11.55, 12.02, 12.4, 15.05, 15.65, 20.6, 21.6, 24.1, 25.4, 26.7, 29.55, 30.6, 33.8, 42.8, 49.4, 54.5, 57.6, 60.0],
    [3.12, 2.75, 2.34, 2.34, 1.98, 1.96, 2.18, 2.36, 2.36, 2.4, 2.58, 2.52, 2.55, 2.72, 2.72, 2.32, 2.28, 2.36, 2.34, 2.38, 2.88, 2.88],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const baseCamZ = interpolate(
    sec,
    [0, 1.45, 3.0, 7.0, 10.65, 11.55, 12.02, 12.4, 15.05, 15.65, 20.6, 21.6, 24.1, 24.75, 25.4, 25.92, 26.7, 29.55, 30.6, 31.35, 33.8, 38.5, 42.8, 44.5, 49.4, 54.5, 57.6, 60.0],
    [14.9, 11.2, 6.45, 6.05, 6.3, 4.78, 4.72, 2.65, 2.15, 6.15, 5.15, 8.25, 7.95, 11.2, 11.8, 11.5, 8.45, 8.55, 8.15, 8.75, 6.65, 6.15, 5.85, 6.55, 5.95, 6.25, 11.35, 11.45],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  let camX = baseCamX;
  let camY = baseCamY;
  let camZ = baseCamZ;

  const baseLookX = interpolate(
    sec,
    [0, 1.45, 2.9, 10.65, 11.55, 12.02, 12.4, 15.05, 24.1, 24.75, 25.4, 25.92, 26.7],
    [-2.65, -1.55, 0.02, 0.02, 0.56, 0.58, 0.06, 0.02, 0.02, -2.15, -2.55, -2.4, 0.02],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const baseLookY = interpolate(
    sec,
    [10.65, 11.55, 12.02, 12.4, 15.05, 26.4, 27.05, 29.55, 30.45, 54.5, 57.6],
    [2.28, 1.74, 1.72, 2.18, 2.28, 2.28, 2.48, 2.48, 2.28, 2.28, 2.52],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  let lookX = baseLookX;
  let lookY = baseLookY;
  let lookZ = -0.35;

  if (sec >= 12.4 && sec < 13.75) {
    // True first-person Character POV: camera placed at Pip's eye height looking slightly down toward console/booth floor!
    const povU = (sec - 12.4) / 1.35;
    camX = 0.02 + Math.sin(povU * Math.PI) * 0.04;
    camY = 2.18 - povU * 0.04;
    camZ = 0.08;
    lookX = 0.55;
    lookY = 1.52;
    lookZ = 0.85;
  } else if (sec >= 13.75 && sec < 15.05) {
    // Crisp reverse-angle close-up on Pip's face with slow emotional push-in as he gazes sorrowfully into the lens!
    const cuU = (sec - 13.75) / 1.3;
    camX = 0.02 - cuU * 0.01;
    camY = 2.34 + cuU * 0.02;
    camZ = 2.36 - cuU * 0.28;
    lookX = 0.02;
    lookY = 2.27;
    lookZ = -0.06;
  } else if (sec >= 15.05 && sec < 15.65) {
    // Smooth pull-back from Pip's close-up back into medium Plan A framing!
    const outU = Easing.inOut(Easing.cubic)((sec - 15.05) / 0.6);
    camX = 0.01 + (-0.18 - 0.01) * outU;
    camY = 2.36;
    camZ = 2.08 + (6.15 - 2.08) * outU;
    lookX = 0.02;
    lookY = 2.27 + (2.28 - 2.27) * outU;
    lookZ = -0.06 + (-0.35 - -0.06) * outU;
  }

  const tensionAmp = interpolate(sec, [17.4, 20.75, 20.85], [0, 0.045, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const tensionX = Math.sin(sec * 52) * tensionAmp;
  const tensionY = Math.cos(sec * 47) * tensionAmp;

  const sh1 = shakeImpulse(sec, 9.35, 0.55, 0.18);
  const sh2 = shakeImpulse(sec, 20.8, 0.85, 0.34);
  const shFall = shakeImpulse(sec, 30.38, 0.45, 0.18);
  const sh3 = shakeImpulse(sec, 36.3, 0.4, 0.12);
  const sh4 = shakeImpulse(sec, 47.5, 0.45, 0.16);
  const sh5 = shakeImpulse(sec, 58.48, 0.75, 0.26);

  const totalShakeX = tensionX + sh1.x + sh2.x + shFall.x + sh3.x + sh4.x + sh5.x;
  const totalShakeY = tensionY + sh1.y + sh2.y + shFall.y + sh3.y + sh4.y + sh5.y;

  return {
    pipPose,
    pipPosition: [pipX, pipY, pipZ],
    hidePipForPov,
    cameraPos: [camX + totalShakeX, camY + totalShakeY, camZ],
    cameraLookAt: [lookX + totalShakeX * 0.35, lookY + totalShakeY * 0.35, lookZ],
    cameraFov: 47,
    cameraRoll: sh2.x * 0.12 + shFall.x * 0.08 + sh5.x * 0.08,
    screenState,
    flashIntensity,
    flashGolden,
    curtainFlyProgress,
    backWallFall,
    boothDamage,
    showHairDryerOnShelf,
    buttonPress,
    printPhotoProgress,
    showPrintedPhotoInSlot,
    badPhotoProgress,
    badPhotoPovTime,
    perfectPhotoProgress,
    stoolSpin,
    stoolWobble,
    stoolSpinFx,
    windOrigin,
    windAngle,
    windStrength,
  };
}
