import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { organicWave } from "../character/motionEngine";

export type OrbitKeyframe = {
  /** Global timeline timestamp in seconds (strictly ascending, 0..69s) */
  sec: number;
  /** Focal lookAt target X */
  tx: number;
  /** Focal lookAt target Y */
  ty: number;
  /** Focal lookAt target Z */
  tz: number;
  /** Polar orbit radius around target (Three.js world units) */
  radius: number;
  /** Polar azimuth angle in radians (0 = +Z front, +PI/2 = +X right, -PI/2 = -X left, ±PI = -Z rear) */
  azimuth: number;
  /** Vertical elevation offset relative to target ty (negative = heroic low angle looking up!) */
  elevation: number;
  /** Perspective vertical FOV in degrees */
  fov: number;
  /** Optional smooth easing curve into this keyframe */
  easing?: (t: number) => number;
};

export type WallFadeState = {
  left: number;
  right: number;
  back: number;
  roof: number;
};

export type EvaluatedOrbitCamera = {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
  roll: number;
  azimuth: number;
  radius: number;
  wallFades: WallFadeState;
};

const smoothOrbit = Easing.inOut(Easing.cubic);
const briskArc = Easing.inOut(Easing.quad);
const softSettle = Easing.out(Easing.cubic);
const linearSpin = (t: number) => t;

const PI = Math.PI;
const TAU = Math.PI * 2;

/**
 * COMPLETE 69-SECOND CONTINUOUS 3D ORBIT / ARC / 360° CAMERA CHOREOGRAPHY (ZERO HARD CUTS!):
 * Uses exact polar coordinates around focal target (tx, ty, tz):
 *   x = tx + radius * Math.sin(azimuth)
 *   z = tz + radius * Math.cos(azimuth)
 *   y = ty + elevation
 */
export const ORBIT_KEYFRAMES: OrbitKeyframe[] = [
  // ==================== 1. HOOK — THE RUTHLESS GENERAL (LOW-ANGLE DRAMATIC ~112° ARC) ====================
  // 0.00s: Unobstructed low 3/4 rear-left angle looking diagonally past the General & 26 soldiers stretched deep into Z!
  { sec: 0.0, tx: -4.25, ty: 1.96, tz: 0.65, radius: 6.1, azimuth: -1.04, elevation: -0.14, fov: 48 },
  // 1.04s: Smoothly orbit ~100° around the FRONT of the General (low dominant angle!) right as he slams finger toward "1 MIN MAX!"
  { sec: 1.04, tx: -3.72, ty: 2.02, tz: 0.72, radius: 4.95, azimuth: 0.58, elevation: -0.46, fov: 47, easing: softSettle },
  // 2.22s: Slow dramatic settle swinging to +45° as 3D crowd depth, tent & snow-capped mountains sweep behind!
  { sec: 2.22, tx: -3.55, ty: 2.05, tz: 0.68, radius: 4.85, azimuth: 0.78, elevation: -0.42, fov: 47, easing: smoothOrbit },

  // ==================== 2. HOOK — PIP'S FLU + OVER-THE-SHOULDER SABOTAGE ORBIT (~160° SWING!) ====================
  // 2.68s: Swing target right onto sniffling Pip at the front of the line (front-3/4 revealing red runny nose + smirking Prankster)
  { sec: 2.68, tx: -2.48, ty: 2.05, tz: 0.34, radius: 4.25, azimuth: 0.28, elevation: 0.16, fov: 45, easing: smoothOrbit },
  // 3.30s: Brief comedic settle as Pip wipes nose & suppresses half-sneeze
  { sec: 3.3, tx: -2.42, ty: 2.05, tz: 0.34, radius: 4.15, azimuth: 0.18, elevation: 0.16, fov: 45, easing: smoothOrbit },
  // 4.02s: SWEEP BEHIND PRANKSTER AT THE WOODEN TABLE (Clean Over-the-Shoulder shot with red hairdryer & open tent/Pip ahead in 3D depth!)
  { sec: 4.02, tx: -2.32, ty: 1.82, tz: 1.12, radius: 4.15, azimuth: -1.14, elevation: 0.72, fov: 46, easing: briskArc },
  // 4.65s: Tightly orbit around the front-side of the wooden table (~65° swing) as Prankster jams white feathers into red hairdryer!
  { sec: 4.65, tx: -2.75, ty: 1.68, tz: 1.35, radius: 3.1, azimuth: -0.18, elevation: 0.36, fov: 44, easing: smoothOrbit },
  // 5.18s: Complete ~118° orbit around the FRONT of Prankster's puffed cheeks as he blows the single bait feather ("pffft!")
  { sec: 5.18, tx: -2.78, ty: 1.98, tz: 1.28, radius: 3.45, azimuth: 0.68, elevation: 0.24, fov: 45, easing: smoothOrbit },
  // 5.65s: Ride alongside Bait Feather #1 in 3D sweeping right through the olive tent opening!
  { sec: 5.65, tx: -1.45, ty: 2.38, tz: 0.45, radius: 4.45, azimuth: 0.22, elevation: 0.22, fov: 46, easing: smoothOrbit },
  // 6.00s (Main 00:00): Glide smoothly inside the tent framing Pip on red stool + Timer HUD pop-in (ZERO CUT!)
  { sec: 6.0, tx: -0.25, ty: 2.25, tz: -0.1, radius: 5.85, azimuth: -0.44, elevation: 0.28, fov: 47, easing: smoothOrbit },

  // ==================== 3. MAIN — INSIDE TENT TENSION ARC (~75° SWEEP) ====================
  // 9.40s (main 3.4s): Orbit smoothly left-to-right across the front of Pip as countdown starts
  { sec: 9.4, tx: 0.0, ty: 2.18, tz: -0.15, radius: 5.1, azimuth: 0.48, elevation: 0.22, fov: 46, easing: smoothOrbit },
  // 14.50s (main 8.5s): Sweep gently back left (~68° arc!) as Bait Feather #1 spirals huge past foreground lens onto Pip's red nose!
  { sec: 14.5, tx: 0.02, ty: 2.2, tz: -0.12, radius: 4.35, azimuth: -0.52, elevation: 0.16, fov: 46, easing: smoothOrbit },
  // 16.50s (main 10.5s): Reactive arc right toward the vintage tripod camera & printer slot after Sneeze #1!
  { sec: 16.5, tx: 0.32, ty: 1.95, tz: -0.05, radius: 4.4, azimuth: 0.36, elevation: 0.12, fov: 46, easing: smoothOrbit },
  // 19.80s (main 13.8s): Intimate curved push-in arc around Pip's heartbroken face examining his blurred photo (ZERO POV CUT!)
  { sec: 19.8, tx: 0.0, ty: 2.22, tz: -0.08, radius: 3.45, azimuth: -0.24, elevation: 0.14, fov: 45, easing: smoothOrbit },
  // 26.60s (main 20.6s): Slow tense tightening arc as Pip clamps face holding Plan A sneeze!
  { sec: 26.6, tx: 0.0, ty: 2.22, tz: -0.1, radius: 4.2, azimuth: 0.34, elevation: 0.18, fov: 46, easing: smoothOrbit },
  // 28.00s (main 22.0s): Pull outward & arc left after Plan A MEGA-SNEEZE blasts curtain & cap off!
  { sec: 28.0, tx: -0.18, ty: 2.15, tz: -0.12, radius: 6.45, azimuth: -0.52, elevation: 0.45, fov: 47, easing: softSettle },

  // ==================== 4. MAIN — HAIRDRYER DASH (CURVED EXTERIOR-TO-INTERIOR ARC AROUND 3D TENT CORNER!) ====================
  // 30.80s (main 24.8s): Swing smoothly OUTWARD around the 3D front-left corner pillar of the tent as Pip dashes outside!
  { sec: 30.8, tx: -1.75, ty: 1.95, tz: 0.72, radius: 5.55, azimuth: -0.92, elevation: 0.48, fov: 47, easing: briskArc },
  // 31.65s (main 25.65s): Orbit behind/beside Pip at the wooden table revealing the Prankster's sly smirk behind "1 MIN MAX!" in 3D depth!
  { sec: 31.65, tx: -2.45, ty: 1.92, tz: 0.88, radius: 4.95, azimuth: 0.46, elevation: 0.36, fov: 47, easing: smoothOrbit },
  // 32.75s (main 26.75s): Curve smoothly BACK INTO THE TENT wrapping behind/past the vintage tripod camera as Pip climbs the stool!
  { sec: 32.75, tx: 0.0, ty: 2.32, tz: -0.18, radius: 5.65, azimuth: 0.62, elevation: 0.38, fov: 47, easing: briskArc },

  // ==================== 5. MAIN — FEATHER EXPLOSION (FULL 360° ORBIT SHOT AROUND PIP!!) ====================
  // 33.40s (main 27.4s): Start of FULL 360° revolution (azimuth = 0.22 rad) right as hairdryer powers up!
  { sec: 33.4, tx: 0.0, ty: 2.34, tz: -0.22, radius: 5.55, azimuth: 0.22, elevation: 0.34, fov: 47, easing: smoothOrbit },
  // 35.10s (main 29.1s): +95° RIGHT SIDE PROFILE orbiting cleanly around Pip as 20+ white feathers erupt from the red nozzle!
  { sec: 35.1, tx: 0.0, ty: 2.34, tz: -0.22, radius: 5.15, azimuth: 0.22 + PI * 0.52, elevation: 0.55, fov: 48, easing: linearSpin },
  // 36.80s (main 30.8s): +185° FULL REAR ANGLE BEHIND PIP (looking past Pip's back across swirling 3D feathers toward the tripod & open camp!)
  { sec: 36.8, tx: 0.0, ty: 2.26, tz: -0.2, radius: 5.25, azimuth: 0.22 + PI * 1.02, elevation: 0.62, fov: 48, easing: linearSpin },
  // 38.50s (main 32.5s): +275° LEFT SIDE PROFILE sweeping past the blown-open tent entrance through foreground flying feathers!
  { sec: 38.5, tx: 0.0, ty: 2.22, tz: -0.18, radius: 5.45, azimuth: 0.22 + PI * 1.52, elevation: 0.45, fov: 48, easing: linearSpin },
  // 40.10s (main 34.1s): COMPLETE FULL 360° (azimuth = 0.22 + 2π = 6.503 rad!) decelerating smoothly back around the front!
  { sec: 40.1, tx: 0.0, ty: 2.2, tz: -0.15, radius: 5.7, azimuth: 0.22 + TAU, elevation: 0.3, fov: 47, easing: softSettle },

  // ==================== 6. DISCOVERY -> FINAL ID SNAP (DECELERATE INTO DEAD-CENTER FRONT-ON TRIPOD LOCK!) ====================
  // 44.80s (main 38.8s): Gentle interior arc right showing Eureka "1s CALM" display & Pip's epiphany
  { sec: 44.8, tx: 0.12, ty: 2.2, tz: -0.15, radius: 4.95, azimuth: TAU + 0.42, elevation: 0.22, fov: 46, easing: smoothOrbit },
  // 49.00s (main 43.0s): Smooth arc left-center onto Pip's sneaky grin
  { sec: 49.0, tx: 0.0, ty: 2.22, tz: -0.12, radius: 4.65, azimuth: TAU - 0.32, elevation: 0.2, fov: 46, easing: smoothOrbit },
  // 55.40s (main 49.4s): DECELERATE INTO DEAD-CENTER FRONT-ON FRAMING (azimuth = 2π = 0°!) directly aligned with tripod lens for Golden Flash!
  { sec: 55.4, tx: 0.0, ty: 2.24, tz: -0.1, radius: 4.2, azimuth: TAU, elevation: 0.18, fov: 45, easing: smoothOrbit },
  // 61.50s (main 55.5s): Gentle celebratory front-3/4 pullback as Pip admires his sparkling "OFFICIAL ID — PERFECT" photo
  { sec: 61.5, tx: 0.0, ty: 2.28, tz: -0.15, radius: 6.2, azimuth: TAU - 0.18, elevation: 0.42, fov: 47, easing: smoothOrbit },

  // ==================== 7. ENDING PAYOFF — HIGH PULL-BACK & ~120° CURVED REVENGE ARC! ====================
  // 64.80s (main 58.8s): As blue backdrop crashes flat, ORBIT OUTWARD AND UPWARD revealing the entire 3D campsite layout!
  { sec: 64.8, tx: -0.45, ty: 2.25, tz: -0.25, radius: 10.2, azimuth: TAU + 0.38, elevation: 2.35, fov: 48, easing: smoothOrbit },
  // 66.55s (end 0.55s): Swoop down & arc around the front-left of the messy tent as General steps up to inspect Pip's ID photo!
  { sec: 66.55, tx: -0.58, ty: 2.15, tz: 0.25, radius: 6.45, azimuth: TAU + 0.18, elevation: 0.65, fov: 46, easing: smoothOrbit },
  // 67.35s (end 1.35s): Swing right around Pip & approving General so the ~110° revenge arc sweeps dramatically!
  { sec: 67.35, tx: -0.92, ty: 2.12, tz: 0.38, radius: 5.75, azimuth: TAU + 1.48, elevation: 0.48, fov: 46, easing: smoothOrbit },
  // 68.18s (end 2.18s): CRISP ~105° CURVED REVENGE ARC orbiting around to face BOTH the furious General & jaw-dropped Prankster!
  { sec: 68.18, tx: -2.85, ty: 2.12, tz: 0.62, radius: 5.55, azimuth: TAU - 0.16, elevation: 0.14, fov: 45, easing: briskArc },
  // 69.00s: Final punchline subtle hold with living drift!
  { sec: 69.0, tx: -2.88, ty: 2.12, tz: 0.62, radius: 5.35, azimuth: TAU - 0.24, elevation: 0.1, fov: 45, easing: softSettle },
];

function shakeImpulse(sec: number, impactSec: number, duration: number, amp: number): { x: number; y: number } {
  const dt = sec - impactSec;
  if (dt < 0 || dt > duration) return { x: 0, y: 0 };
  const decay = Math.exp((-dt / duration) * 4.5);
  return {
    x: Math.sin(dt * 74) * amp * decay,
    y: Math.cos(dt * 63) * amp * 0.78 * decay,
  };
}

/**
 * Pure deterministic polar-orbit camera evaluator + automatic tent-wall cutaway calculator!
 * Whenever an orbital path passes behind the left, right, or rear wall of the olive tent
 * while looking inside the tent, ONLY that camera-facing fabric fades smoothly so Pip is never occluded!
 */
export function evaluateOrbitCamera3D(globalSec: number): EvaluatedOrbitCamera {
  const sec = Math.max(0, Math.min(69, globalSec));

  let idx = ORBIT_KEYFRAMES.length - 2;
  for (let i = 0; i < ORBIT_KEYFRAMES.length - 1; i++) {
    if (sec >= ORBIT_KEYFRAMES[i].sec && sec <= ORBIT_KEYFRAMES[i + 1].sec) {
      idx = i;
      break;
    }
  }

  const a = ORBIT_KEYFRAMES[idx];
  const b = ORBIT_KEYFRAMES[idx + 1];
  const span = Math.max(0.001, b.sec - a.sec);
  const rawU = Math.max(0, Math.min(1, (sec - a.sec) / span));
  const easeFn = b.easing ?? smoothOrbit;
  const u = easeFn(rawU);

  const lerp = (v0: number, v1: number) => v0 + (v1 - v0) * u;

  const tx = lerp(a.tx, b.tx);
  const ty = lerp(a.ty, b.ty);
  const tz = lerp(a.tz, b.tz);
  const radius = lerp(a.radius, b.radius);
  const azimuth = lerp(a.azimuth, b.azimuth);
  const elevation = lerp(a.elevation, b.elevation);
  const fov = lerp(a.fov, b.fov);

  // Exact polar coordinate orbit position!
  const orbitX = tx + radius * Math.sin(azimuth);
  const orbitZ = tz + radius * Math.cos(azimuth);
  const orbitY = Math.max(0.55, ty + elevation);

  // Subtle organic cinema-crane breathing & micro-sway
  const driftX = organicWave(sec * 0.5, 1.7) * 0.032;
  const driftY = organicWave(sec * 0.62, 4.3) * 0.022;
  const microRoll = organicWave(sec * 0.42, 8.1) * 0.0062;

  const planATension =
    sec >= 23.4 && sec < 26.85 ? Math.min(1, (sec - 23.4) / 3.2) * 0.035 : 0;

  const impulses = [
    shakeImpulse(sec, 1.04, 0.42, 0.14),
    shakeImpulse(sec, 15.35, 0.5, 0.16),
    shakeImpulse(sec, 26.8, 0.85, 0.28),
    shakeImpulse(sec, 34.05, 0.55, 0.2),
    shakeImpulse(sec, 36.38, 0.45, 0.18),
    shakeImpulse(sec, 42.3, 0.4, 0.11),
    shakeImpulse(sec, 53.5, 0.42, 0.14),
    shakeImpulse(sec, 64.48, 0.72, 0.24),
    shakeImpulse(sec, 67.92, 0.42, 0.15),
  ];

  let shX = Math.sin(sec * 52) * planATension;
  let shY = Math.cos(sec * 47) * planATension;
  for (const imp of impulses) {
    shX += imp.x;
    shY += imp.y;
  }

  const camX = orbitX + driftX + shX;
  const camY = orbitY + driftY + shY;
  const camZ = orbitZ;

  // ==================== AUTOMATIC 360° TENT-WALL CUTAWAY CALCULATION ====================
  // Only fades walls that actually sit BETWEEN the orbiting camera and a tent-interior lookAt target!
  const lookingInsideTent = tx > -1.35 && tx < 1.65 && tz > -1.4 && tz < 1.1;
  const smoothstep = (edge0: number, edge1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  let leftFade = 0;
  let rightFade = 0;
  let backFade = 0;
  let roofFade = 0;

  if (lookingInsideTent) {
    // Camera on right side of tent (x > 1.25): smoothly fade RIGHT canvas wall!
    rightFade = smoothstep(1.1, 2.15, camX);
    // Camera behind rear backdrop wall (z < -0.75): smoothly fade REAR wall!
    backFade = smoothstep(-0.65, -1.65, camZ);
    // Camera on left side / crossing left doorway (x < -1.25): smoothly fade LEFT vestibule/wall!
    leftFade = smoothstep(-1.15, -2.1, camX) * smoothstep(9.2, 6.2, radius);
    // Camera elevated high looking down into tent during high pull-back reveal (y > 4.25): softly fade roof if blocking!
    roofFade = smoothstep(4.35, 5.4, camY) * smoothstep(11.0, 6.5, radius);
  }

  return {
    position: [camX, camY, camZ],
    lookAt: [tx + shX * 0.3, ty + shY * 0.3, tz],
    fov,
    roll: microRoll + shX * 0.075,
    azimuth,
    radius,
    wallFades: {
      left: leftFade,
      right: rightFade,
      back: backFade,
      roof: roofFade,
    },
  };
}

/**
 * Remotion-frame-driven 3D Polar Orbit Camera Rig (zero `useFrame()`).
 */
export const OrbitCameraRig3D: React.FC<{
  evaluated?: EvaluatedOrbitCamera;
}> = ({ evaluated }) => {
  const { camera } = useThree();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cam = evaluated ?? evaluateOrbitCamera3D(frame / fps);

  camera.position.set(cam.position[0], cam.position[1], cam.position[2]);
  camera.lookAt(cam.lookAt[0], cam.lookAt[1], cam.lookAt[2]);
  if (cam.roll !== 0) {
    camera.rotation.z += cam.roll;
  }

  if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - cam.fov) > 0.01) {
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
  }

  return null;
};
