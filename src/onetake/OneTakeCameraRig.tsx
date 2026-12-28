import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { organicWave } from "../character/motionEngine";

export type CameraWaypoint = {
  /** Global timeline timestamp in seconds (strictly ascending, 0..69s) */
  sec: number;
  /** Camera world X position (lateral dolly truck across Far-Left Queue -> Center-Left Table -> Right Tent) */
  x: number;
  /** Camera world Y height */
  y: number;
  /** Virtual camera zoom factor (>1 pushes closer/tighter, <1 pulls wider; 1.0 = standard medium Z=7.6) */
  zoom: number;
  /** Target lookAt X */
  lookX: number;
  /** Target lookAt Y */
  lookY: number;
  /** Target lookAt Z */
  lookZ: number;
  /** Base field of view (degrees) */
  fov?: number;
  /** Optional custom easing curve into this waypoint (defaults to smooth Steadicam cubic in-out) */
  easing?: (t: number) => number;
};

export type EvaluatedOneTakeCamera = {
  position: [number, number, number];
  lookAt: [number, number, number];
  /** Smooth lateral camera X (without high-frequency impact shake) for clean 2.5D parallax layers */
  parallaxX: number;
  /** Effective zoom factor */
  zoom: number;
  fov: number;
  /** Subtle handheld micro-sway (±0.4 deg) + impact roll in radians */
  roll: number;
  /** 0..1 smooth cutaway fade for the tent's left entrance flap/jamb while the Steadicam crosses into the tent */
  tentEntryFade: number;
};

const smoothSteadicam = Easing.inOut(Easing.cubic);
const briskWhip = Easing.inOut(Easing.quad);
const softEaseOut = Easing.out(Easing.cubic);

/**
 * COMPLETE 69-SECOND CONTINUOUS ONE-TAKE CAMERA CHOREOGRAPHY (ZERO HARD CUTS!).
 * Every transition between story beats is a smooth Steadicam lateral truck, dolly push/pull,
 * or whip-pan tracking a moving subject or feather across the wide unified camp stage:
 * - Far Left Zone: x = -6.8 .. -4.2 (26 queuing soldiers + Ruthless General pacing)
 * - Center-Left Zone: x = -3.6 .. -2.1 ("1 MIN MAX!" sign, Prankster Soldier, Wooden Table + Red Hairdryer)
 * - Right Zone: x = -0.6 .. +0.6 ("CAMP ID PHOTOS" tent, Red Stool, Pip, Vintage Tripod Camera)
 */
export const ONE_TAKE_WAYPOINTS: CameraWaypoint[] = [
  // ==================== ACT 1: HOOK (0.0s – 6.0s) ====================
  // 0.00s: Start framed tightly (1.2x) on the far-left terrified soldier queue & General striding in!
  { sec: 0.0, x: -5.45, y: 1.72, zoom: 1.18, lookX: -5.05, lookY: 2.15, lookZ: 0.1, fov: 47 },
  // 0.96s: Smoothly truck RIGHT alongside General pacing past terrified soldiers toward "1 MIN MAX!" sign
  { sec: 0.96, x: -4.05, y: 1.56, zoom: 1.24, lookX: -3.72, lookY: 2.2, lookZ: 0.05, fov: 47, easing: softEaseOut },
  // 1.16s: Brief punch-in (1.30x) right as General slams his pointing finger toward "1 MIN MAX!" ("FAIL!")
  { sec: 1.16, x: -3.78, y: 1.48, zoom: 1.3, lookX: -3.52, lookY: 2.24, lookZ: -0.08, fov: 47, easing: softEaseOut },
  // 2.25s: Hold expressive settle with slow creeping tension drift as he finishes his ultimatum
  { sec: 2.25, x: -3.62, y: 1.52, zoom: 1.28, lookX: -3.38, lookY: 2.24, lookZ: -0.08, fov: 47, easing: smoothSteadicam },

  // 2.68s: Smoothly glide RIGHT onto Pip sniffling with red runny nose at front of line (Prankster smirking left!)
  { sec: 2.68, x: -2.72, y: 2.34, zoom: 1.36, lookX: -2.68, lookY: 2.22, lookZ: 0.16, fov: 45, easing: smoothSteadicam },
  // 3.30s: Brief settle on Pip wiping nose & suppressing half-sneeze (0.6s readable comedy beat!)
  { sec: 3.3, x: -2.56, y: 2.36, zoom: 1.38, lookX: -2.54, lookY: 2.2, lookZ: 0.14, fov: 45, easing: smoothSteadicam },
  // 3.85s: Track Pip smoothly RIGHT as he hurries nervously into the olive tent toward the red stool!
  { sec: 3.85, x: -0.95, y: 2.32, zoom: 1.15, lookX: -0.68, lookY: 2.1, lookZ: 0.02, fov: 46, easing: briskWhip },

  // 4.26s: Smoothly travel BACK LEFT to wooden prep table, zooming gently (1.36x) onto Prankster stuffing red hairdryer!
  { sec: 4.26, x: -2.86, y: 1.94, zoom: 1.36, lookX: -2.86, lookY: 1.7, lookZ: 1.28, fov: 43, easing: briskWhip },
  // 5.05s: Settle tightly on Prankster cramming white feathers into dark nozzle & raising the single bait feather!
  { sec: 5.05, x: -2.82, y: 2.02, zoom: 1.35, lookX: -2.8, lookY: 1.88, lookZ: 1.2, fov: 43, easing: smoothSteadicam },
  // 5.55s: PHYSICALLY TRACK THE BLOWN BAIT FEATHER left-to-right across the tent entrance doorway!
  { sec: 5.55, x: -1.85, y: 2.48, zoom: 1.18, lookX: -1.58, lookY: 2.58, lookZ: 0.52, fov: 45, easing: smoothSteadicam },
  // 6.00s (Main 00:00): Glide seamlessly right INSIDE the tent opening revealing Pip on the stool & Timer HUD pop-in (ZERO CUT!)
  { sec: 6.0, x: -0.92, y: 2.54, zoom: 0.92, lookX: -0.62, lookY: 2.34, lookZ: -0.15, fov: 46, easing: smoothSteadicam },

  // ==================== ACT 2: MAIN SEQUENCE (6.0s – 66.0s | mainSec = sec - 6.0) ====================
  // 7.80s (main 1.8s): Pull gently into a warm wide-medium glance showing queue outside + tent + Pip smoothing outfit
  { sec: 7.8, x: -1.35, y: 2.62, zoom: 0.84, lookX: -0.82, lookY: 2.32, lookZ: -0.25, fov: 46, easing: smoothSteadicam },
  // 9.40s (main 3.4s): Glide smoothly RIGHT into the tent centering on serious Pip as countdown 3..2.. starts
  { sec: 9.4, x: -0.16, y: 2.34, zoom: 1.22, lookX: 0.04, lookY: 2.28, lookZ: -0.3, fov: 46, easing: smoothSteadicam },
  // 13.00s (main 7.0s): Slow tension push-in as Bait Feather #1 floats down from tent entrance onto Pip's red nose!
  { sec: 13.0, x: -0.06, y: 2.32, zoom: 1.32, lookX: 0.04, lookY: 2.28, lookZ: -0.28, fov: 46, easing: smoothSteadicam },
  // 15.60s (main 9.6s): Reactive slight pull & lateral beat on Sneeze #1 + Flash #1!
  { sec: 15.6, x: -0.18, y: 2.34, zoom: 1.24, lookX: 0.04, lookY: 2.26, lookZ: -0.3, fov: 46, easing: smoothSteadicam },

  // 17.55s (main 11.55s): Smoothly arc RIGHT & push gently toward console printer slot as blurred photo slides out!
  { sec: 17.55, x: 0.28, y: 2.02, zoom: 1.48, lookX: 0.52, lookY: 1.78, lookZ: -0.25, fov: 46, easing: smoothSteadicam },
  // 18.70s (main 12.7s): Continuous Steadicam push-in LEFT onto Pip examining the blurred disaster photo (NO POV HARD CUT!)
  { sec: 18.7, x: 0.04, y: 2.26, zoom: 1.68, lookX: 0.02, lookY: 2.22, lookZ: -0.1, fov: 45, easing: smoothSteadicam },
  // 20.85s (main 14.85s): Emotional close-up push-in on Pip's sorrowful bearded face
  { sec: 20.85, x: 0.02, y: 2.32, zoom: 2.05, lookX: 0.02, lookY: 2.28, lookZ: -0.06, fov: 44, easing: smoothSteadicam },
  // 21.75s (main 15.75s): Graceful pull-back into Plan A framing as Pip yanks his crooked cap straight!
  { sec: 21.75, x: -0.16, y: 2.36, zoom: 1.24, lookX: 0.02, lookY: 2.28, lookZ: -0.32, fov: 46, easing: smoothSteadicam },

  // 26.60s (main 20.6s): Slow tense push-in as Pip clamps face & potato head swells huge holding Plan A sneeze!
  { sec: 26.6, x: -0.08, y: 2.4, zoom: 1.44, lookX: 0.02, lookY: 2.28, lookZ: -0.32, fov: 46, easing: smoothSteadicam },
  // 27.60s (main 21.6s): Energetic pull-back left as MEGA-SNEEZE blasts the canvas curtain off & sends Pip's cap flying!
  { sec: 27.6, x: -0.92, y: 2.56, zoom: 0.94, lookX: -0.12, lookY: 2.26, lookZ: -0.32, fov: 47, easing: softEaseOut },
  // 30.05s (main 24.05s): Settle left-of-center as Pip picks up his cap & spots the red hairdryer outside!
  { sec: 30.05, x: -0.88, y: 2.5, zoom: 0.98, lookX: -0.18, lookY: 2.26, lookZ: -0.32, fov: 47, easing: smoothSteadicam },

  // 30.85s (main 24.85s): WHIP-TRACK LEFT out of the tent following Pip to the wooden prep table!
  { sec: 30.85, x: -2.68, y: 2.46, zoom: 0.86, lookX: -2.25, lookY: 2.18, lookZ: 0.25, fov: 47, easing: briskWhip },
  // 31.55s (main 25.55s): Push gently in framing Pip grabbing red hairdryer + Prankster slyly snickering behind sign!
  { sec: 31.55, x: -2.85, y: 2.42, zoom: 0.92, lookX: -2.52, lookY: 2.15, lookZ: 0.35, fov: 47, easing: smoothSteadicam },
  // 32.10s (main 26.1s): Begin tracking RIGHT alongside Pip striding proudly back inside with the hairdryer
  { sec: 32.1, x: -2.25, y: 2.48, zoom: 0.9, lookX: -1.65, lookY: 2.22, lookZ: 0.1, fov: 47, easing: briskWhip },
  // 32.85s (main 26.85s): Arrive smoothly back inside the tent as Pip leaps atop the red swivel stool!
  { sec: 32.85, x: -0.36, y: 2.66, zoom: 0.94, lookX: 0.02, lookY: 2.46, lookZ: -0.32, fov: 47, easing: smoothSteadicam },

  // 34.25s (main 28.25s): Pull back slightly (0.88x) as 20 WHITE FEATHERS BLAST OUT OF THE HAIRDRYER NOZZLE!
  { sec: 34.25, x: -0.22, y: 2.7, zoom: 0.88, lookX: 0.02, lookY: 2.48, lookZ: -0.32, fov: 47, easing: smoothSteadicam },
  // 35.60s (main 29.6s): Track slightly right-then-left as swivel stool spins wildly!
  { sec: 35.6, x: -0.42, y: 2.64, zoom: 0.92, lookX: -0.06, lookY: 2.42, lookZ: -0.32, fov: 47, easing: smoothSteadicam },
  // 36.60s (main 30.6s): Dip slightly left tracking Pip's comedic floor splat!
  { sec: 36.6, x: -0.78, y: 2.34, zoom: 0.96, lookX: -0.25, lookY: 2.18, lookZ: -0.25, fov: 47, easing: briskWhip },
  // 37.50s (main 31.5s): Pull slightly wide framing Pip scrambling back onto stool amidst the 20-feather blizzard!
  { sec: 37.5, x: -0.85, y: 2.42, zoom: 0.9, lookX: -0.08, lookY: 2.28, lookZ: -0.32, fov: 47, easing: smoothSteadicam },

  // 39.80s (main 33.8s): Gentle sympathetic glide right & push-in onto slumped defeated Pip (Discovery)
  { sec: 39.8, x: -0.28, y: 2.28, zoom: 1.15, lookX: 0.02, lookY: 2.24, lookZ: -0.32, fov: 46, easing: smoothSteadicam },
  // 44.50s (main 38.5s): Drift subtly right toward camera timer screen as EUREKA hits ("1s CALM")!
  { sec: 44.5, x: 0.16, y: 2.32, zoom: 1.28, lookX: 0.14, lookY: 2.28, lookZ: -0.32, fov: 46, easing: smoothSteadicam },
  // 48.80s (main 42.8s): Smoothly push in center on Pip's scheming sneaky grin!
  { sec: 48.8, x: -0.04, y: 2.35, zoom: 1.38, lookX: 0.02, lookY: 2.28, lookZ: -0.32, fov: 46, easing: smoothSteadicam },

  // 50.50s (main 44.5s): Pull slightly back as Pip slaps the red start button & tickles his nose deliberately!
  { sec: 50.5, x: 0.08, y: 2.34, zoom: 1.22, lookX: 0.08, lookY: 2.28, lookZ: -0.32, fov: 46, easing: smoothSteadicam },
  // 55.40s (main 49.4s): RISING-TENSION FINAL COUNTDOWN PUSH-IN onto Pip locking his dignified serious face for Golden Flash!
  { sec: 55.4, x: -0.04, y: 2.34, zoom: 1.48, lookX: 0.02, lookY: 2.28, lookZ: -0.3, fov: 45, easing: smoothSteadicam },
  // 60.50s (main 54.5s): Celebratory medium hold with gentle sway as Pip admires his sparkling "OFFICIAL ID — PERFECT" photo!
  { sec: 60.5, x: -0.22, y: 2.4, zoom: 1.22, lookX: 0.02, lookY: 2.3, lookZ: -0.32, fov: 46, easing: smoothSteadicam },
  // 63.80s (main 57.8s): Wide dramatic pullback revealing entire ruined camp tent RIGHT before the rear blue wall crashes flat!
  { sec: 63.8, x: -0.32, y: 2.86, zoom: 0.68, lookX: 0.02, lookY: 2.52, lookZ: -0.35, fov: 47, easing: smoothSteadicam },
  // 65.80s (main 59.8s): Hold wide over the collapsed blue backdrop, smoking red hairdryer, & startled watching crowd!
  { sec: 65.8, x: -0.38, y: 2.84, zoom: 0.68, lookX: -0.05, lookY: 2.5, lookZ: -0.35, fov: 47, easing: smoothSteadicam },

  // ==================== ACT 3: FULL-CIRCLE ENDING PAYOFF (66.0s – 69.0s) ====================
  // 66.55s (end 0.55s): Smoothly glide LEFT & push in across messy tent floor as General steps up to inspect Pip's ID photo!
  { sec: 66.55, x: -0.62, y: 2.3, zoom: 0.99, lookX: -0.58, lookY: 2.18, lookZ: 0.3, fov: 46, easing: smoothSteadicam },
  // 67.42s (end 1.42s): Readable settle as General double-blinks in disbelief & gives a stern approving nod!
  { sec: 67.42, x: -0.7, y: 2.26, zoom: 1.02, lookX: -0.64, lookY: 2.16, lookZ: 0.34, fov: 46, easing: smoothSteadicam },
  // 67.82s (end 1.82s): Silky Steadicam LATERAL GLIDE LEFT onto the panicking jaw-dropped Prankster (2 feathers visible!)
  { sec: 67.82, x: -2.72, y: 2.14, zoom: 1.07, lookX: -2.72, lookY: 2.16, lookZ: 0.45, fov: 45, easing: briskWhip },
  // 68.25s (end 2.25s): Crisp lateral push-in as General glares & jabs pointing finger LEFT barking "NEXT!"
  { sec: 68.25, x: -2.74, y: 2.08, zoom: 1.14, lookX: -2.72, lookY: 2.15, lookZ: 0.45, fov: 45, easing: softEaseOut },
  // 69.00s: Final punchline settle with subtle living drift!
  { sec: 69.0, x: -2.78, y: 2.06, zoom: 1.16, lookX: -2.74, lookY: 2.15, lookZ: 0.45, fov: 45, easing: smoothSteadicam },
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
 * Pure deterministic evaluator for the Continuous One-Take Camera at any `globalSec` in [0, 69].
 * Shared by `<OneTakeCameraRig>`, `<OneTakeWorldDressing>` (2.5D multi-layer parallax),
 * and tent doorway cutaway fading so every system stays frame-locked with zero flicker.
 */
export function evaluateOneTakeCamera(globalSec: number): EvaluatedOneTakeCamera {
  const sec = Math.max(0, Math.min(69, globalSec));

  let idx = ONE_TAKE_WAYPOINTS.length - 2;
  for (let i = 0; i < ONE_TAKE_WAYPOINTS.length - 1; i++) {
    if (sec >= ONE_TAKE_WAYPOINTS[i].sec && sec <= ONE_TAKE_WAYPOINTS[i + 1].sec) {
      idx = i;
      break;
    }
  }

  const a = ONE_TAKE_WAYPOINTS[idx];
  const b = ONE_TAKE_WAYPOINTS[idx + 1];
  const span = Math.max(0.001, b.sec - a.sec);
  const rawU = Math.max(0, Math.min(1, (sec - a.sec) / span));
  const easeFn = b.easing ?? smoothSteadicam;
  const u = easeFn(rawU);

  const lerp = (v0: number, v1: number) => v0 + (v1 - v0) * u;

  const baseX = lerp(a.x, b.x);
  const baseY = lerp(a.y, b.y);
  const zoom = lerp(a.zoom, b.zoom);
  const lookX = lerp(a.lookX, b.lookX);
  const lookY = lerp(a.lookY, b.lookY);
  const lookZ = lerp(a.lookZ, b.lookZ);
  const fov = lerp(a.fov ?? 46, b.fov ?? 46);

  // Convert virtual zoom smoothly into Steadicam Z-dolly distance (zoom 1.0 -> z ≈ 7.6, zoom 1.35 -> z ≈ 5.6, zoom 0.68 -> z ≈ 11.2)
  const baseZ = 7.62 / Math.max(0.45, zoom);

  // Organic Steadicam breathing drift & subtle handheld micro-sway (±0.4 deg = ±0.007 rad)
  const driftX = organicWave(sec * 0.52, 1.7) * 0.036;
  const driftY = organicWave(sec * 0.64, 4.3) * 0.026;
  const microSwayRoll = organicWave(sec * 0.45, 8.1) * 0.0068; // ~±0.39 deg

  // Subtle Plan A tension tremble (mainSec 17.4..20.8s -> globalSec 23.4..26.8s)
  const planATension =
    sec >= 23.4 && sec < 26.85
      ? Math.min(1, (sec - 23.4) / 3.2) * 0.038
      : 0;
  const tensionX = Math.sin(sec * 52) * planATension;
  const tensionY = Math.cos(sec * 47) * planATension;

  // Reactive impact micro-shakes aligned to all key comedic hits across all 3 acts!
  const impulses = [
    shakeImpulse(sec, 1.04, 0.42, 0.14), // General Hook sign slam ("FAIL!")
    shakeImpulse(sec, 15.35, 0.5, 0.16), // Main Sneeze #1
    shakeImpulse(sec, 26.8, 0.85, 0.3), // Main Plan A Mega-Sneeze
    shakeImpulse(sec, 34.05, 0.55, 0.18), // Hairdryer Feather Cannon Blast!
    shakeImpulse(sec, 36.38, 0.45, 0.17), // Swivel Stool Comedic Floor Splat
    shakeImpulse(sec, 42.3, 0.4, 0.11), // Defeated Sneeze
    shakeImpulse(sec, 53.5, 0.42, 0.14), // Tactical Pre-Sneeze
    shakeImpulse(sec, 64.48, 0.72, 0.24), // Rear Tent Wall Crash
    shakeImpulse(sec, 67.92, 0.42, 0.15), // Ending General "NEXT!" Finger Jab!
  ];

  let shX = tensionX;
  let shY = tensionY;
  for (const imp of impulses) {
    shX += imp.x;
    shY += imp.y;
  }

  // Smoothly fade the olive tent's front-left vestibule jamb ONLY while camera crosses directly across
  // the left doorway threshold (camX in [-2.25..-0.85] at close/medium Z) so Pip is NEVER blocked!
  let tentEntryFade = 0;
  if (baseZ < 9.8 && baseX > -2.35 && baseX < -0.65) {
    const distFromWall = Math.abs(baseX - -1.55);
    tentEntryFade = Math.max(0, 1 - distFromWall / 0.85);
    tentEntryFade = tentEntryFade * tentEntryFade * (3 - 2 * tentEntryFade);
  }

  return {
    position: [baseX + driftX + shX, baseY + driftY + shY, baseZ],
    lookAt: [lookX + shX * 0.32, lookY + shY * 0.32, lookZ],
    parallaxX: baseX + driftX,
    zoom,
    fov,
    roll: microSwayRoll + shX * 0.08,
    tentEntryFade,
  };
}

/**
 * Reusable `<OneTakeCameraRig>` component driving Three.js camera position, lookAt,
 * FOV, and micro-sway deterministically from `useCurrentFrame()`. Zero `useFrame()`.
 */
export const OneTakeCameraRig: React.FC<{
  evaluated?: EvaluatedOneTakeCamera;
}> = ({ evaluated }) => {
  const { camera } = useThree();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cam = evaluated ?? evaluateOneTakeCamera(frame / fps);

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
