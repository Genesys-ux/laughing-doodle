import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  staticFile,
  Track,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/Fredoka";
import {
  blendCharacterPoses,
  evaluateCharacterPose,
  type CharacterPose,
} from "../character/motionEngine";
import { SoldierQueue25D } from "../character/SoldierQueue25D";
import { CameraRig25D } from "../stage/Stage25D";
import { PhotoBoothSet } from "../stage/PhotoBoothStage";
import { WorldDressing } from "../stage/WorldDressing";
import { OneMinuteTimerHUD } from "../ui/StoryOverlays";
import { General25D } from "./General25D";
import { PipFlu25D } from "./PipFlu25D";
import { PranksterSoldier25D, type PranksterMode } from "./PranksterSoldier25D";
import { HookSoldierQueue } from "./HookSoldierQueue";
import { BaitFeather3D, SabotagedHairDryer3D } from "./HookProps3D";

export const HOOK_DURATION_FRAMES = 180; // Exact 6.0 seconds @ 30fps

const { fontFamily } = loadFont("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin"],
});

type HookCaptionCue = {
  startSec: number;
  endSec: number;
  text: string;
};

const HOOK_CAPTIONS: HookCaptionCue[] = [
  {
    startSec: 0.0,
    endSec: 2.5,
    text: "Fail the 1-minute ID photo = 1 month of punishment.",
  },
  {
    startSec: 2.5,
    endSec: 5.8,
    text: "Pip has the flu... and a terrible friend.",
  },
];

/**
 * Exact subtitle pill styling mirrored from `StoryOverlays.tsx` so hook captions
 * match the main animation pixel-for-pixel.
 */
const HookCaptionsOverlay: React.FC<{ sec: number }> = ({ sec }) => {
  const active = HOOK_CAPTIONS.find((c) => sec >= c.startSec && sec < c.endSec);
  if (!active) return null;

  const fadeIn =
    active.startSec === 0
      ? interpolate(sec, [0, 0.12], [0.25, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        })
      : interpolate(sec, [active.startSec, active.startSec + 0.14], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
  const fadeOut = interpolate(sec, [active.endSec - 0.14, active.endSec], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(fadeIn, fadeOut);
  const yOffset = interpolate(fadeIn, [0, 1], [14, 0]);

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        boxSizing: "border-box",
        paddingLeft: 80,
        paddingRight: 80,
        paddingBottom: 145,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontFamily,
          fontSize: 46,
          lineHeight: 1.24,
          fontWeight: 700,
          color: "#FFFDF9",
          textAlign: "center",
          backgroundColor: "rgba(23, 28, 48, 0.84)",
          padding: "20px 36px",
          borderRadius: 28,
          border: "4px solid rgba(255, 255, 255, 0.22)",
          boxShadow: "0 14px 36px rgba(15, 20, 40, 0.35)",
          opacity,
          transform: `translateY(${yOffset}px)`,
          maxWidth: 920,
        }}
      >
        {active.text}
      </div>
    </AbsoluteFill>
  );
};

/**
 * Deterministic speech syllable envelope synced cleanly to `public/hook_v1/general_ultimatum.wav`:
 * - 0.03s–0.99s: "One minute for a perfect ID photo!"
 * - 0.99s–1.05s: sharp breath pause
 * - 1.05s–2.46s: "FAIL, and you're scrubbing camp latrines for a MONTH!"
 */
function evaluateGeneralTalkOpen(sec: number): number {
  if (sec < 0.03 || sec > 2.48) return 0;
  // Brief breath pause right before "FAIL!"
  if (sec >= 0.98 && sec < 1.05) return 0.08;
  // Huge roaring mouth on "FAIL!" (1.05s..1.28s) and "MONTH!" (2.18s..2.46s)
  if (sec >= 1.05 && sec < 1.3) {
    return 0.85 + 0.15 * Math.sin((sec - 1.05) * 28);
  }
  if (sec >= 2.18 && sec <= 2.46) {
    return 0.78 + 0.22 * Math.sin((sec - 2.18) * 24);
  }
  // Snappy barking speech syllables
  const raw = Math.abs(Math.sin(sec * 23.5) * 0.7 + Math.sin(sec * 13.2 + 0.8) * 0.3);
  return Math.max(0.14, Math.min(0.92, raw));
}

/**
 * Builds Pip's expressive Shot 1–4 acting pose (reusing untouched `evaluateCharacterPose`
 * so Pip's rig, proportions, and sitting pose at 5.8s–6.0s match `MainShort60s` frame 0!).
 */
function evaluateHookPipPose(frame: number, fps: number): {
  pose: CharacterPose;
  position: [number, number, number];
  fluIntensity: number;
  runnyDrop: number;
  sweatDrop: number;
  tissueAlpha: number;
  suppressWiggle: number;
} {
  const sec = frame / fps;

  // SHOT 1 (0.0s – 2.5s): Pip trembling nervously at the front of the line beside the tent entrance
  if (sec < 2.5) {
    const base = evaluateCharacterPose({
      frame,
      fps,
      action: "idle",
      expression: "worried",
      facing: -0.35,
      gazeOverride: { x: -0.78, y: -0.18 },
    });
    const tremble = Math.sin(sec * 34) * 5;
    return {
      pose: {
        ...base,
        hipOffset: { x: base.hipOffset.x + tremble, y: base.hipOffset.y + 8 },
        leftHand: { x: -125, y: 125 },
        rightHand: { x: 118, y: 120 },
      },
      position: [-2.52, 0, 0.36],
      fluIntensity: 0.9,
      runnyDrop: 0.75 + 0.25 * Math.sin(sec * 5),
      sweatDrop: 0.9,
      tissueAlpha: 0,
      suppressWiggle: 0,
    };
  }

  // SHOT 2A (2.50s – 3.04s): Panicked sniffle + wipes red runny nose with white tissue!
  if (sec < 3.04) {
    const u = (sec - 2.5) / 0.54;
    const wipeCurve = Math.sin(
      interpolate(u, [0.18, 0.55, 0.95], [0, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }) *
        (Math.PI * 0.5),
    );
    const swipeOsc = Math.sin(u * Math.PI * 5) * 14 * wipeCurve;
    const base = evaluateCharacterPose({
      frame,
      fps,
      action: "idle",
      expression: "worried",
      facing: 0.26,
      gazeOverride: { x: -0.35 + u * 0.4, y: 0.1 },
    });
    const runnyDrop = interpolate(sec, [2.5, 2.86, 2.94], [1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    return {
      pose: {
        ...base,
        handsInFrontOfHead: true,
        headTilt: -0.05 - wipeCurve * 0.1,
        headBobY: base.headBobY - wipeCurve * 6,
        eyesSqueezed: wipeCurve > 0.65 ? 0.55 : 0,
        leftHand: { x: -136, y: 138 },
        rightHand: {
          x: interpolate(wipeCurve, [0, 1], [128, 36]) + swipeOsc,
          y: interpolate(wipeCurve, [0, 1], [120, -64]),
        },
      },
      position: [-2.52, 0, 0.36],
      fluIntensity: 1.0,
      runnyDrop,
      sweatDrop: 0.95,
      tissueAlpha: wipeCurve,
      suppressWiggle: 0,
    };
  }

  // SHOT 2B (3.04s – 3.36s): Suppresses a half-sneeze! Tilts head back, clamps finger under nose & gulps!
  if (sec < 3.36) {
    const u = (sec - 3.04) / 0.32;
    const holdPeak = Math.sin(Math.min(1, u * 1.15) * Math.PI);
    const base = evaluateCharacterPose({
      frame,
      fps,
      action: "idle",
      expression: "strained",
      facing: 0.32,
      gazeOverride: { x: 0.2, y: -0.3 },
    });

    return {
      pose: {
        ...base,
        handsInFrontOfHead: true,
        headSwell: 0.14 * holdPeak,
        faceFlush: 0.55 * holdPeak,
        headTilt: -0.22 * holdPeak,
        headBobY: -12 * holdPeak,
        eyesSqueezed: u < 0.72 ? 1 : 0.2,
        mouthOpen: u > 0.62 ? 0.25 : 0,
        leftHand: { x: -132, y: 118 - holdPeak * 28 },
        rightHand: { x: 22, y: -66 - holdPeak * 8 },
      },
      position: [-2.52, 0, 0.36],
      fluIntensity: 1.0,
      runnyDrop: 0,
      sweatDrop: 0.9,
      tissueAlpha: 0,
      suppressWiggle: holdPeak,
    };
  }

  // SHOT 2C (3.36s – 4.00s): Hurries nervously around front-left tent corner onto deck toward red stool!
  if (sec < 4.0) {
    const u = (sec - 3.36) / 0.64;
    const walkU = Math.min(1, u / 0.84);
    const ease = Easing.inOut(Easing.quad)(walkU);
    const x = interpolate(ease, [0, 1], [-2.52, -0.14]);
    // Routes cleanly IN FRONT OF the front-left tent pole (z = 0.36 -> 1.34 -> 1.05 -> -0.06) so Pip is 100% unobstructed!
    const zArc = interpolate(walkU, [0, 0.28, 0.65, 1], [0.36, 1.34, 1.05, -0.06], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const deckStep = interpolate(x, [-1.8, -1.25], [0, 0.12], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const hopOntoStool = u > 0.82 ? Math.sin(((u - 0.82) / 0.18) * Math.PI) * 0.22 : 0;
    const walkPose = evaluateCharacterPose({
      frame,
      fps,
      action: "run",
      expression: "worried",
      facing: 0.62,
      gazeOverride: { x: 0.85, y: 0.12 },
      energy: 1.15,
    });
    const sitPose = evaluateCharacterPose({
      frame: 0,
      fps,
      action: "sit_smooth_outfit",
      expression: "worried",
      facing: 0.24,
      gazeOverride: { x: 0.08, y: 0.3 },
    });
    const blendToSit = interpolate(u, [0.76, 1], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const finalX = interpolate(blendToSit, [0, 1], [x, 0.0]);
    const finalY = interpolate(blendToSit, [0, 1], [deckStep + hopOntoStool, 0.02]);
    const finalZ = interpolate(blendToSit, [0, 1], [zArc, -0.06]);

    return {
      pose: blendCharacterPoses(walkPose, sitPose, blendToSit),
      position: [finalX, finalY, finalZ],
      fluIntensity: 0.92,
      runnyDrop: 0,
      sweatDrop: 0.75,
      tissueAlpha: 0,
      suppressWiggle: 0,
    };
  }

  // SHOTS 3 & 4 (4.00s – 6.00s): Seated stiffly on the red stool inside the tent,
  // smoothly converging into EXACT frame 0 of `MainShort60s` (`sit_smooth_outfit`, `happy`, `facing = 0.24`)!
  const settleToMain = interpolate(sec, [5.55, 5.96], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const stiffPose = evaluateCharacterPose({
    frame,
    fps,
    action: "sit_serious",
    expression: "worried",
    facing: 0.24,
    gazeOverride: { x: 0.08, y: 0.25 },
  });
  const mainFrame0Pose = evaluateCharacterPose({
    frame: 0,
    fps,
    action: "sit_smooth_outfit",
    expression: "happy",
    facing: 0.24,
    gazeOverride: { x: 0.08, y: 0.3 },
    actionProgress: 0,
  });

  return {
    pose: blendCharacterPoses(stiffPose, mainFrame0Pose, settleToMain),
    position: [0.0, 0.02, -0.06],
    fluIntensity: interpolate(sec, [5.65, 5.98], [0.72, 0.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    runnyDrop: 0,
    sweatDrop: 0,
    tissueAlpha: 0,
    suppressWiggle: 0,
  };
}

/**
 * Synchronized Voice & Foley SFX Tracks for the 6-second Pre-Intro Hook.
 */
const HookAudioTracks: React.FC = () => {
  const { fps } = useVideoConfig();

  return (
    <>
      <Track name="Hook Dialogue">
        <Audio
          name="General Ultimatum Voice"
          src={staticFile("hook_v1/general_ultimatum.wav")}
          from={Math.round(0.03 * fps)}
          durationInFrames={Math.round(2.45 * fps)}
          volume={0.95}
        />
      </Track>

      <Track name="Hook Military & Impact SFX">
        <Audio
          name="Tense Military Snare Hit"
          src={staticFile("hook_v1/military_snare.wav")}
          from={0}
          durationInFrames={Math.round(0.92 * fps)}
          volume={0.55}
        />
        <Audio
          name="General Sign Slam Impact"
          src={staticFile("hook_v1/boot_stomp.wav")}
          from={Math.round(1.04 * fps)}
          durationInFrames={Math.round(0.36 * fps)}
          volume={0.92}
        />
        <Audio
          name="Pip Hurries Into Tent"
          src="https://remotion.media/whoosh.wav"
          from={Math.round(3.4 * fps)}
          durationInFrames={Math.round(0.45 * fps)}
          volume={0.34}
        />
        <Audio
          name="Match-Cut Timer Start Beep"
          src="https://remotion.media/switch.wav"
          from={Math.round(5.8 * fps)}
          durationInFrames={Math.round(0.2 * fps)}
          volume={0.48}
        />
      </Track>

      <Track name="Hook Character Foley">
        <Audio
          name="General Boot Stomp #1"
          src={staticFile("hook_v1/boot_stomp.wav")}
          from={Math.round(0.16 * fps)}
          durationInFrames={Math.round(0.34 * fps)}
          volume={0.62}
        />
        <Audio
          name="General Boot Stomp #2"
          src={staticFile("hook_v1/boot_stomp.wav")}
          from={Math.round(0.58 * fps)}
          durationInFrames={Math.round(0.34 * fps)}
          volume={0.68}
        />
        <Audio
          name="Pip Wet Sniffle"
          src={staticFile("hook_v1/wet_sniffle.wav")}
          from={Math.round(2.68 * fps)}
          durationInFrames={Math.round(0.52 * fps)}
          volume={0.85}
        />
        <Audio
          name="Pip Nervous Gulp"
          src={staticFile("hook_v1/nervous_gulp.wav")}
          from={Math.round(3.2 * fps)}
          durationInFrames={Math.round(0.44 * fps)}
          volume={0.82}
        />
        <Audio
          name="Prankster Sneaky Rustle"
          src={staticFile("hook_v1/sneaky_rustle.wav")}
          from={Math.round(4.02 * fps)}
          durationInFrames={Math.round(1.08 * fps)}
          volume={0.78}
        />
        <Audio
          name="Comical Pffft Feather Blow"
          src={staticFile("hook_v1/pffft_blow.wav")}
          from={Math.round(5.16 * fps)}
          durationInFrames={Math.round(0.48 * fps)}
          volume={0.88}
        />
      </Track>
    </>
  );
};

/**
 * 6-Second Pre-Intro Hook Sequence (180 frames @ 30fps) placed seamlessly before `MainShort60s`:
 * - Shot 1 (0.0s–2.5s): Ruthless General pacing & slamming finger toward "1 MIN MAX!" sign
 * - Shot 2 (2.5s–4.0s): Pip wipes red runny nose, suppresses half-sneeze, hurries into tent
 * - Shot 3 (4.0s–5.8s): Prankster stuffs white feathers into red hairdryer & blows 1 bait feather in
 * - Shot 4 (5.8s–6.0s): Pixel-exact match-cut to frame 0 of `MainShort60s`
 */
export const HookIntro: React.FC = () => {
  const rawFrame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const frame = Math.max(0, Math.min(rawFrame, HOOK_DURATION_FRAMES - 1));
  const sec = frame / fps;

  // ==================== SHOT TIMING & CAMERA CHOREOGRAPHY ====================
  const isShot1 = sec < 2.5;
  const isShot2 = sec >= 2.5 && sec < 4.0;
  const isShot3 = sec >= 4.0 && sec < 5.8;
  const isShot4 = sec >= 5.8;

  // Impact impulse right when General slams his pointing finger toward "1 MIN MAX!" at 1.04s!
  const slamDt = sec - 1.04;
  const slamImpact =
    slamDt >= 0 && slamDt < 0.42 ? Math.exp((-slamDt / 0.42) * 3.8) : 0;
  const slamShakeX = Math.sin(sec * 78) * 0.16 * slamImpact;
  const slamShakeY = Math.cos(sec * 64) * 0.12 * slamImpact;

  let cameraPos: [number, number, number] = [-4.55, 3.12, 14.9];
  let cameraLookAt: [number, number, number] = [-2.65, 2.28, -0.35];
  let cameraFov = 47;
  let cameraRoll = 0;

  if (isShot1) {
    // Low-angle dramatic medium close-up: General left-foreground pacing & slamming pointing finger squarely toward the 100% readable "1 MIN MAX!" sign!
    const paceU = interpolate(sec, [0, 0.96], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    const punchU = interpolate(sec, [0.96, 1.24, 2.5], [0, 1, 1.3], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    });
    cameraPos = [
      interpolate(paceU, [0, 1], [-4.35, -3.72]) + punchU * 0.08 + slamShakeX,
      interpolate(punchU, [0, 1.3], [1.56, 1.46]) + slamShakeY,
      interpolate(punchU, [0, 1, 1.3], [7.65, 6.85, 6.55]),
    ];
    cameraLookAt = [
      interpolate(paceU, [0, 1], [-4.1, -3.55]) + punchU * 0.1 + slamShakeX * 0.35,
      interpolate(punchU, [0, 1.3], [2.15, 2.24]) + slamShakeY * 0.35,
      interpolate(paceU, [0, 1], [0.25, -0.15]),
    ];
    cameraFov = 48;
    cameraRoll = slamShakeX * 0.08;
  } else if (isShot2) {
    // Tight expressive shot on Pip sniffling at the front of the line -> brisk pan tracking Pip cleanly into the tent!
    const followU = interpolate(sec, [3.34, 3.98], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    });
    cameraPos = [
      interpolate(followU, [0, 1], [-2.82, -0.58]),
      interpolate(followU, [0, 1], [2.42, 2.38]),
      interpolate(followU, [0, 1], [5.65, 6.45]),
    ];
    cameraLookAt = [
      interpolate(followU, [0, 1], [-2.78, -0.42]),
      interpolate(followU, [0, 1], [2.22, 2.08]),
      interpolate(followU, [0, 1], [0.15, 0.05]),
    ];
    cameraFov = 45;
  } else if (isShot3) {
    // Tight sneaky shot on wooden table + red hairdryer -> gentle pan right following blown bait feather while keeping Prankster's blowing face inside frame!
    const blowPan = interpolate(sec, [5.08, 5.76], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    });
    cameraPos = [
      interpolate(blowPan, [0, 1], [-2.88, -2.28]),
      interpolate(blowPan, [0, 1], [1.92, 2.25]),
      interpolate(blowPan, [0, 1], [5.45, 6.25]),
    ];
    cameraLookAt = [
      interpolate(blowPan, [0, 1], [-2.88, -2.08]),
      interpolate(blowPan, [0, 1], [1.68, 2.32]),
      interpolate(blowPan, [0, 1], [1.3, 0.65]),
    ];
    cameraFov = interpolate(blowPan, [0, 1], [41, 45]);
  } else {
    // Shot 4 (5.8s – 6.0s): EXACT match-cut camera to frame 0 of `MainShort60s`!
    cameraPos = [-4.55, 3.12, 14.9];
    cameraLookAt = [-2.65, 2.28, -0.35];
    cameraFov = 47;
  }

  // ==================== CHARACTER STATES ====================
  // 1. Ruthless General (Shot 1 only — positioned cleanly left of the "1 MIN MAX!" sign & foreground prep table!)
  const genPaceU = interpolate(sec, [0, 0.94], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const generalX = interpolate(genPaceU, [0, 1], [-4.85, -4.18]);
  const generalZ = interpolate(genPaceU, [0, 1], [1.18, 0.96]);
  const generalWalk = interpolate(sec, [0, 0.85, 0.98], [1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const generalSlam = interpolate(sec, [0.96, 1.08, 1.48, 2.15, 2.5], [0, 1, 0.78, 0.95, 0.85], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const generalTalkOpen = evaluateGeneralTalkOpen(sec);

  // 2. Pip with Flu Cues
  const pipState = evaluateHookPipPose(frame, fps);

  // 3. Prankster Soldier (Soldier #0 live during Shots 1–3; seamlessly hands off to SoldierQueue25D in Shot 4!)
  let pranksterMode: PranksterMode = "terrified_line";
  let pranksterModeP = 0;
  let pranksterPos: [number, number, number] = [-3.55, 0, -0.15];
  let pranksterFacing = 0.56;

  if (isShot1) {
    pranksterMode = "terrified_line";
    pranksterModeP = sec / 2.5;
    pranksterPos = [-3.55, 0, -0.15];
    pranksterFacing = 0.56;
  } else if (isShot2) {
    pranksterMode = "watching_smirk";
    pranksterModeP = (sec - 2.5) / 1.5;
    // Steps slightly forward with sly interest as Pip hurries inside!
    const creepU = interpolate(sec, [3.35, 3.98], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    pranksterPos = [-3.55, 0, interpolate(creepU, [0, 1], [-0.15, 0.55])];
    pranksterFacing = 0.68;
  } else if (isShot3) {
    if (sec < 4.28) {
      pranksterMode = "sneak_glance";
      pranksterModeP = (sec - 4.0) / 0.28;
      pranksterPos = [-3.55, 0, 1.26];
      pranksterFacing = 0.72;
    } else if (sec < 4.98) {
      pranksterMode = "stuff_feathers";
      pranksterModeP = (sec - 4.28) / 0.7;
      pranksterPos = [-3.55, 0, 1.26];
      pranksterFacing = 0.78;
    } else if (sec < 5.58) {
      pranksterMode = "blow_feather";
      pranksterModeP = (sec - 4.98) / 0.6;
      pranksterPos = [-3.55, 0, 1.26];
      pranksterFacing = 0.76;
    } else {
      pranksterMode = "zip_back";
      pranksterModeP = (sec - 5.58) / 0.22;
      const zipE = Easing.inOut(Easing.quad)(pranksterModeP);
      pranksterPos = [-3.55, 0, interpolate(zipE, [0, 1], [1.26, -0.15])];
      pranksterFacing = 0.56;
    }
  }

  // Hide PhotoBoothSet's static red hairdryer ONLY while SabotagedHairDryer3D animates it during stuffing (4.25s..4.98s)
  const showStaticDryerOnShelf = !(sec >= 4.25 && sec < 4.98);

  // Subtle Shot 4 timer HUD entrance pop so it lands cleanly in exact position for MainShort60s frame 0!
  const timerPopScale = isShot4
    ? interpolate(sec, [5.8, 5.95], [0.86, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.back(1.6)),
      })
    : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#DCE8F7",
        overflow: "hidden",
        scale: 0.998,
        translate: "2px 0px",
      }}
    >
      <ThreeCanvas key="hook-intro-three-canvas" width={width} height={height}>
        <CameraRig25D
          position={cameraPos}
          lookAt={cameraLookAt}
          fov={cameraFov}
          handheld={isShot4 ? 0.28 : 0.22}
          roll={cameraRoll}
        />

        {/* Identical Outdoor Military Camp Environment */}
        <WorldDressing />

        {/* Shots 1-3: Terrified Queue + Live Prankster Soldier; Shot 4: Exact untouched SoldierQueue25D for 00:00 match-cut! */}
        {isShot4 ? (
          <SoldierQueue25D frame={0} fps={fps} />
        ) : (
          <>
            <HookSoldierQueue
              sec={sec}
              terror={isShot1 ? 1 : 0.15}
              slamImpact={slamImpact}
            />
            <PranksterSoldier25D
              position={pranksterPos}
              facing={pranksterFacing}
              mode={pranksterMode}
              modeProgress={pranksterModeP}
              sec={sec}
            />
          </>
        )}

        {/* Exact Olive-Green "CAMP ID PHOTOS" Tent, Red Stool & Wooden Prep Table */}
        <PhotoBoothSet
          screenState={{ kind: "ready" }}
          showHairDryerOnShelf={showStaticDryerOnShelf}
        />

        {/* Ruthless General (Shot 1) */}
        {isShot1 && (
          <General25D
            position={[generalX, 0, generalZ]}
            facing={0.52}
            stridePhase={sec * 11.5}
            walkAmount={generalWalk}
            slamAmount={generalSlam}
            talkOpen={generalTalkOpen}
            fury={0.92}
            sec={sec}
          />
        )}

        {/* Pip (with subtle flu cues that blend smoothly into MainShort60s frame 0) */}
        <PipFlu25D
          position={pipState.position}
          worldHeight={3.52}
          pose={pipState.pose}
          fluIntensity={pipState.fluIntensity}
          runnyDrop={pipState.runnyDrop}
          sweatDrop={pipState.sweatDrop}
          tissueAlpha={pipState.tissueAlpha}
          suppressWiggle={pipState.suppressWiggle}
        />

        {/* Shot 3 Animated Hairdryer Sabotage + Stuffed Feathers + Blown Single Bait Feather */}
        <SabotagedHairDryer3D sec={sec} />
        <BaitFeather3D sec={sec} />
      </ThreeCanvas>

      {/* Shot 4: Crisp Timer HUD pop-in seamlessly greeting MainShort60s frame 0! */}
      {isShot4 && (
        <AbsoluteFill
          style={{
            transform: `scale(${timerPopScale})`,
            transformOrigin: "top right",
            pointerEvents: "none",
          }}
        >
          <OneMinuteTimerHUD sec={0} />
        </AbsoluteFill>
      )}

      {/* Matching Rounded Dark Semi-Transparent Pill Captions */}
      <HookCaptionsOverlay sec={sec} />

      {/* Synchronized General Dialogue & Custom Foley SFX */}
      <HookAudioTracks />
    </AbsoluteFill>
  );
};
