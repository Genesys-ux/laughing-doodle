import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  staticFile,
  Track,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  blendCharacterPoses,
  evaluateCharacterPose,
  type CharacterPose,
} from "./character/motionEngine";
import { SoldierQueue25D } from "./character/SoldierQueue25D";
import { CameraRig25D } from "./stage/Stage25D";
import { PhotoBoothSet, type BoothScreenState } from "./stage/PhotoBoothStage";
import { WorldDressing } from "./stage/WorldDressing";
import { WindBlast3D, WreckageFX3D } from "./stage/SceneProps3D";
import { CameraFlashOverlay, PrintedPhotoCardOverlay } from "./ui/StoryOverlays";
import { evaluateStoryState } from "./story/timeline";
import { General25D, type GeneralMood } from "./hook_v1/General25D";
import { PipFlu25D } from "./hook_v1/PipFlu25D";
import { PranksterSoldier25D, type PranksterMode } from "./hook_v1/PranksterSoldier25D";
import { HookSoldierQueue } from "./hook_v1/HookSoldierQueue";
import { SabotagedHairDryer3D } from "./hook_v1/HookProps3D";
import { UnifiedFeathers3D } from "./unified/UnifiedFeathers3D";
import { UnifiedCaptionsOverlay, UnifiedPopInTimerHUD } from "./unified/UnifiedOverlays";

export const UNIFIED_HOOK_FRAMES = 180; // 0.0s – 6.0s
export const UNIFIED_MAIN_FRAMES = 1800; // 6.0s – 66.0s
export const UNIFIED_ENDING_FRAMES = 90; // 66.0s – 69.0s
export const FINAL_SHORT_UNIFIED_FRAMES =
  UNIFIED_HOOK_FRAMES + UNIFIED_MAIN_FRAMES + UNIFIED_ENDING_FRAMES; // 2070 frames (69.0s @ 30fps)

/**
 * Deterministic speech envelope for the General's Hook ultimatum (0.03s–2.46s).
 */
function evaluateGeneralHookTalk(sec: number): number {
  if (sec < 0.03 || sec > 2.48) return 0;
  if (sec >= 0.98 && sec < 1.05) return 0.08;
  if (sec >= 1.05 && sec < 1.3) return 0.85 + 0.15 * Math.sin((sec - 1.05) * 28);
  if (sec >= 2.18 && sec <= 2.46) return 0.78 + 0.22 * Math.sin((sec - 2.18) * 24);
  const raw = Math.abs(Math.sin(sec * 23.5) * 0.7 + Math.sin(sec * 13.2 + 0.8) * 0.3);
  return Math.max(0.14, Math.min(0.92, raw));
}

/**
 * Evaluates Pip's Hook acting pose (globalSec 0..6.0s) matching HookIntro seamlessly into Main frame 0.
 */
function evaluateUnifiedHookPip(frame: number, fps: number): {
  pose: CharacterPose;
  position: [number, number, number];
  fluIntensity: number;
  runnyDrop: number;
  sweatDrop: number;
  tissueAlpha: number;
  suppressWiggle: number;
} {
  const sec = frame / fps;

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
      fluIntensity: 0.92,
      runnyDrop: 0.75 + 0.25 * Math.sin(sec * 5),
      sweatDrop: 0.9,
      tissueAlpha: 0,
      suppressWiggle: 0,
    };
  }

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

  if (sec < 4.0) {
    const u = (sec - 3.36) / 0.64;
    const walkU = Math.min(1, u / 0.84);
    const ease = Easing.inOut(Easing.quad)(walkU);
    const x = interpolate(ease, [0, 1], [-2.52, -0.14]);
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
    return {
      pose: blendCharacterPoses(walkPose, sitPose, blendToSit),
      position: [
        interpolate(blendToSit, [0, 1], [x, 0.0]),
        interpolate(blendToSit, [0, 1], [deckStep + hopOntoStool, 0.02]),
        interpolate(blendToSit, [0, 1], [zArc, -0.06]),
      ],
      fluIntensity: 0.92,
      runnyDrop: 0,
      sweatDrop: 0.75,
      tissueAlpha: 0,
      suppressWiggle: 0,
    };
  }

  // Shots 3 & 4 (4.0s – 6.0s): converges seamlessly into Main frame 0 while KEEPING subtle flu continuity!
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
    fluIntensity: interpolate(sec, [5.5, 6.0], [0.78, 0.56], {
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
 * Evaluates smooth volume ducking for the continuous 69s quirky camp comedy BGM:
 * - Ducks cleanly under General's Hook ultimatum (0.0s–2.5s)
 * - Rises smoothly across Hook Shots 2–4 & Main story (2.5s–66.0s) with gentle impact dips
 * - Cuts sharply on Ending record-scratch (67.70s) and General "NEXT!" (67.95s) so the brass/drum punch lands!
 */
function evaluateBgmVolume(globalSec: number): number {
  // Duck under General Hook voice (0.0s..2.5s)
  if (globalSec < 2.55) {
    return interpolate(globalSec, [0, 0.15, 2.35, 2.55], [0.1, 0.1, 0.1, 0.22], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  // Ending record-scratch & General "NEXT!" sharp cut-out (67.62s..69.0s)
  if (globalSec >= 67.55) {
    return interpolate(globalSec, [67.55, 67.72], [0.2, 0.02], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  let base = 0.21;
  const mainSec = globalSec - 6.0;
  // Gentle dynamic ducking on biggest main-story SFX hits (Mega-Sneeze, Feather Cannon, Wall Crash)
  const duckPulse = (hitMainSec: number, halfWidth: number, depth: number) => {
    const d = Math.abs(mainSec - hitMainSec);
    if (d >= halfWidth) return 0;
    return Math.cos((d / halfWidth) * Math.PI * 0.5) * depth;
  };
  base -= duckPulse(21.2, 0.85, 0.08);
  base -= duckPulse(28.3, 0.75, 0.06);
  base -= duckPulse(58.7, 0.8, 0.08);
  return Math.max(0.08, base);
}

/**
 * Unified 69-Second Audio Mix (Continuous Ducked BGM + Hook Voice/SFX + Main SFX + Ending Payoff Audio).
 */
const UnifiedAudioMix: React.FC = () => {
  const { fps } = useVideoConfig();

  return (
    <>
      {/* Continuous seamless quirky military-camp BGM with smooth voice/beat volume ducking */}
      <Track name="Background Music">
        <Audio
          name="Camp Comedy March BGM"
          src={staticFile("unified/camp_comedy_bgm.wav")}
          from={0}
          durationInFrames={FINAL_SHORT_UNIFIED_FRAMES}
          volume={(f) => evaluateBgmVolume(f / fps)}
        />
      </Track>

      {/* General Booming Dialogue (Hook Ultimatum + Full-Circle Ending "NEXT!") */}
      <Track name="General Dialogue">
        <Audio
          name="General Ultimatum Voice"
          src={staticFile("hook_v1/general_ultimatum.wav")}
          from={Math.round(0.03 * fps)}
          durationInFrames={Math.round(2.45 * fps)}
          volume={0.96}
        />
        <Audio
          name="General Barks NEXT!"
          src={staticFile("unified/general_next.wav")}
          from={Math.round(67.95 * fps)}
          durationInFrames={Math.round(0.35 * fps)}
          volume={1.0}
        />
      </Track>

      {/* Hook, Continuity Bridge & Ending Payoff SFX */}
      <Track name="Hook, Bridge & Ending SFX">
        <Audio
          name="Tense Military Snare Hit"
          src={staticFile("hook_v1/military_snare.wav")}
          from={0}
          durationInFrames={Math.round(0.92 * fps)}
          volume={0.54}
        />
        <Audio
          name="General Sign Slam Impact"
          src={staticFile("hook_v1/boot_stomp.wav")}
          from={Math.round(1.04 * fps)}
          durationInFrames={Math.round(0.36 * fps)}
          volume={0.9}
        />
        <Audio
          name="Pip Hurries Into Tent"
          src="https://remotion.media/whoosh.wav"
          from={Math.round(3.4 * fps)}
          durationInFrames={Math.round(0.45 * fps)}
          volume={0.34}
        />
        <Audio
          name="HUD Stopwatch Pop Click"
          src={staticFile("unified/stopwatch_click.wav")}
          from={UNIFIED_HOOK_FRAMES}
          durationInFrames={Math.round(0.24 * fps)}
          volume={0.86}
        />
        <Audio
          name="Pip Flu Pre-Sneeze Sniffle"
          src={staticFile("hook_v1/wet_sniffle.wav")}
          from={Math.round(13.8 * fps)}
          durationInFrames={Math.round(0.5 * fps)}
          volume={0.52}
        />
        <Audio
          name="Prankster Trap Snicker"
          src={staticFile("unified/snicker.wav")}
          from={Math.round(31.4 * fps)}
          durationInFrames={Math.round(0.64 * fps)}
          volume={0.78}
        />
        <Audio
          name="Feather Cannon Nozzle Blast!"
          src={staticFile("unified/feather_cannon_poof.wav")}
          from={Math.round(34.05 * fps)}
          durationInFrames={Math.round(0.9 * fps)}
          volume={0.88}
        />
        <Audio
          name="General Ending Entrance Stomp"
          src={staticFile("hook_v1/boot_stomp.wav")}
          from={Math.round(66.15 * fps)}
          durationInFrames={Math.round(0.34 * fps)}
          volume={0.72}
        />
        <Audio
          name="Prankster Busted Record Scratch"
          src="https://remotion.media/record-scratch.wav"
          from={Math.round(67.68 * fps)}
          durationInFrames={Math.round(0.42 * fps)}
          volume={0.82}
        />
        <Audio
          name="Ending Comedic Brass & Final Drum"
          src={staticFile("unified/end_brass_drum.wav")}
          from={Math.round(68.18 * fps)}
          durationInFrames={Math.round(0.82 * fps)}
          volume={0.92}
        />
      </Track>

      {/* Hook Character Foley */}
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
          volume={0.84}
        />
        <Audio
          name="Pip Nervous Gulp"
          src={staticFile("hook_v1/nervous_gulp.wav")}
          from={Math.round(3.2 * fps)}
          durationInFrames={Math.round(0.44 * fps)}
          volume={0.8}
        />
        <Audio
          name="Prankster Sneaky Rustle"
          src={staticFile("hook_v1/sneaky_rustle.wav")}
          from={Math.round(4.02 * fps)}
          durationInFrames={Math.round(1.08 * fps)}
          volume={0.76}
        />
        <Audio
          name="Comical Pffft Feather Blow"
          src={staticFile("hook_v1/pffft_blow.wav")}
          from={Math.round(5.16 * fps)}
          durationInFrames={Math.round(0.48 * fps)}
          volume={0.86}
        />
      </Track>

      {/* Original Main Story SFX Tracks offset cleanly to 00:06.00 */}
      <Sequence name="Main Story SFX" from={UNIFIED_HOOK_FRAMES} durationInFrames={UNIFIED_MAIN_FRAMES}>
        <Track name="Booth UI & Flashes">
          <Audio
            name="Countdown 3"
            src="https://remotion.media/switch.wav"
            from={Math.round(4.8 * fps)}
            durationInFrames={Math.round(0.4 * fps)}
            volume={0.45}
          />
          <Audio
            name="Countdown 2"
            src="https://remotion.media/switch.wav"
            from={Math.round(6.0 * fps)}
            durationInFrames={Math.round(0.4 * fps)}
            volume={0.45}
          />
          <Audio
            name="Flash #1 (Blur)"
            src="https://remotion.media/shutter-modern.wav"
            from={Math.round(9.7 * fps)}
            durationInFrames={Math.round(0.8 * fps)}
            volume={0.75}
          />
          <Audio
            name="Print Blur Photo"
            src="https://remotion.media/page-turn.wav"
            from={Math.round(10.9 * fps)}
            durationInFrames={Math.round(0.85 * fps)}
            volume={0.55}
          />
          <Audio
            name="Flash #2 (1s Quiet Discovery)"
            src="https://remotion.media/shutter-modern.wav"
            from={Math.round(37.3 * fps)}
            durationInFrames={Math.round(0.8 * fps)}
            volume={0.72}
          />
          <Audio
            name="Eureka Ding"
            src="https://remotion.media/ding.wav"
            from={Math.round(38.5 * fps)}
            durationInFrames={Math.round(1.1 * fps)}
            volume={0.65}
          />
          <Audio
            name="Slap Start Button"
            src="https://remotion.media/mouse-click.wav"
            from={Math.round(43.7 * fps)}
            durationInFrames={Math.round(0.35 * fps)}
            volume={0.7}
          />
          <Audio
            name="Solution Count 3"
            src="https://remotion.media/switch.wav"
            from={Math.round(44.2 * fps)}
            durationInFrames={Math.round(0.4 * fps)}
            volume={0.48}
          />
          <Audio
            name="Solution Count 2"
            src="https://remotion.media/switch.wav"
            from={Math.round(46.0 * fps)}
            durationInFrames={Math.round(0.4 * fps)}
            volume={0.48}
          />
          <Audio
            name="Flash #3 (Golden Triumph)"
            src="https://remotion.media/shutter-modern.wav"
            from={Math.round(49.6 * fps)}
            durationInFrames={Math.round(0.9 * fps)}
            volume={0.85}
          />
          <Audio
            name="Print Perfect Photo"
            src="https://remotion.media/page-turn.wav"
            from={Math.round(52.0 * fps)}
            durationInFrames={Math.round(0.8 * fps)}
            volume={0.6}
          />
        </Track>

        <Track name="Sneezes, Wind & Impacts">
          <Audio
            name="Sneeze #1"
            src="https://remotion.media/whip.wav"
            from={Math.round(9.35 * fps)}
            durationInFrames={Math.round(0.8 * fps)}
            volume={0.8}
          />
          <Audio
            name="Plan A Mega-Sneeze Blast"
            src="https://remotion.media/vine-boom.wav"
            from={Math.round(20.8 * fps)}
            durationInFrames={Math.round(1.5 * fps)}
            volume={0.85}
          />
          <Audio
            name="Hair Dryer Blast"
            src="https://remotion.media/whoosh.wav"
            from={Math.round(27.05 * fps)}
            durationInFrames={Math.round(2.35 * fps)}
            volume={0.68}
          />
          <Audio
            name="Swivel Stool Spin Slip"
            src="https://remotion.media/whip.wav"
            from={Math.round(29.55 * fps)}
            durationInFrames={Math.round(0.55 * fps)}
            volume={0.78}
          />
          <Audio
            name="Comedic Floor Splat"
            src="https://remotion.media/vine-boom.wav"
            from={Math.round(30.35 * fps)}
            durationInFrames={Math.round(0.62 * fps)}
            volume={0.62}
          />
          <Audio
            name="Defeated Sneeze"
            src="https://remotion.media/whip.wav"
            from={Math.round(36.3 * fps)}
            durationInFrames={Math.round(0.7 * fps)}
            volume={0.65}
          />
          <Audio
            name="Tactical Pre-Sneeze"
            src="https://remotion.media/whip.wav"
            from={Math.round(47.5 * fps)}
            durationInFrames={Math.round(0.8 * fps)}
            volume={0.82}
          />
          <Audio
            name="Perfect Photo Sparkle"
            src="https://remotion.media/ding.wav"
            from={Math.round(52.35 * fps)}
            durationInFrames={Math.round(1.2 * fps)}
            volume={0.5}
          />
          <Audio
            name="Last Wall Crash"
            src="https://remotion.media/vine-boom.wav"
            from={Math.round(58.42 * fps)}
            durationInFrames={Math.round(1.5 * fps)}
            volume={0.88}
          />
        </Track>
      </Sequence>
    </>
  );
};

/**
 * Cohesive Unified 69-Second 9:16 Animation (`FinalShortUnified`, 2070 frames @ 30fps):
 * One continuous `<ThreeCanvas>` spanning:
 * - Act 1 (0.0s – 6.0s): Pre-Intro Hook (General Ultimatum + Pip's Flu + Prankster Red Hairdryer Sabotage)
 * - Act 2 (6.0s – 66.0s): Story-Connected Main Sequence (Pop-in Timer HUD, Pip Flu Continuity,
 *   Bait Feather #1 Path, Prankster Trap Snicker, 20 White Feathers Blasting Straight Out of Red Hairdryer Nozzle)
 * - Act 3 (66.0s – 69.0s): Full-Circle Payoff Ending (General Approves Pip's Perfect Photo -> Spots 2 Incriminating
 *   White Feathers on Busted Prankster -> Barks "NEXT!")
 */
export const FinalShortUnified: React.FC = () => {
  const globalFrame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const globalSec = globalFrame / fps;

  const isHook = globalSec < 6.0;
  const isMain = globalSec >= 6.0 && globalSec < 66.0;
  const isEnding = globalSec >= 66.0;

  const mainFrame = Math.max(0, Math.min(UNIFIED_MAIN_FRAMES - 1, globalFrame - UNIFIED_HOOK_FRAMES));
  const mainSec = globalSec - 6.0;
  const endSec = Math.max(0, globalSec - 66.0);

  // Evaluate untouched main story timeline for Act 2 (and terminal state at frame 1799 for Act 3!)
  const mainState = evaluateStoryState(isHook ? 0 : mainFrame, fps);

  // ==================== 1. UNIFIED CAMERA CHOREOGRAPHY ====================
  let cameraPos: [number, number, number] = mainState.cameraPos;
  let cameraLookAt: [number, number, number] = mainState.cameraLookAt;
  let cameraFov = mainState.cameraFov;
  let cameraRoll = mainState.cameraRoll;
  let cameraHandheld = 0.28;

  // Hook Shot 1 finger slam impact shake (1.04s)
  const hookSlamDt = globalSec - 1.04;
  const hookSlamImpact =
    isHook && hookSlamDt >= 0 && hookSlamDt < 0.42
      ? Math.exp((-hookSlamDt / 0.42) * 3.8)
      : 0;

  // Ending Beat 2 General "NEXT!" finger-jab impact shake (endSec = 1.92s)
  const endSlamDt = endSec - 1.92;
  const endNextSlam =
    isEnding && endSlamDt >= 0 && endSlamDt < 0.42
      ? Math.exp((-endSlamDt / 0.42) * 3.8)
      : 0;

  if (isHook) {
    cameraHandheld = globalSec >= 5.8 ? 0.28 : 0.22;
    const slamShakeX = Math.sin(globalSec * 78) * 0.16 * hookSlamImpact;
    const slamShakeY = Math.cos(globalSec * 64) * 0.12 * hookSlamImpact;

    if (globalSec < 2.5) {
      const paceU = interpolate(globalSec, [0, 0.96], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      const punchU = interpolate(globalSec, [0.96, 1.24, 2.5], [0, 1, 1.3], {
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
    } else if (globalSec < 4.0) {
      const followU = interpolate(globalSec, [3.34, 3.98], [0, 1], {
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
      cameraRoll = 0;
    } else if (globalSec < 5.8) {
      const blowPan = interpolate(globalSec, [5.08, 5.76], [0, 1], {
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
      cameraRoll = 0;
    } else {
      // Exact match-cut frame into Main 00:00!
      cameraPos = [-4.55, 3.12, 14.9];
      cameraLookAt = [-2.65, 2.28, -0.35];
      cameraFov = 47;
      cameraRoll = 0;
    }
  } else if (isEnding) {
    // 3-Second Full-Circle Ending Payoff Tag (endSec 0.0s .. 3.0s)
    const beat1Push = interpolate(endSec, [0, 0.45], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    const beat2Whip = interpolate(endSec, [1.48, 1.76], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    });
    const nextPunch = interpolate(endSec, [1.88, 2.15, 3.0], [0, 1, 1.15], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    });

    const endShakeX = Math.sin(endSec * 82) * 0.16 * endNextSlam;
    const endShakeY = Math.cos(endSec * 68) * 0.12 * endNextSlam;

    const b1CamX = interpolate(beat1Push, [0, 1], [-0.32, -0.58]);
    const b1CamY = interpolate(beat1Push, [0, 1], [2.88, 2.28]);
    const b1CamZ = interpolate(beat1Push, [0, 1], [11.45, 7.65]);

    const b1LookX = interpolate(beat1Push, [0, 1], [0.02, -0.56]);
    const b1LookY = interpolate(beat1Push, [0, 1], [2.52, 2.16]);
    const b1LookZ = interpolate(beat1Push, [0, 1], [-0.35, 0.35]);

    cameraPos = [
      interpolate(beat2Whip, [0, 1], [b1CamX, -2.72]) + endShakeX,
      interpolate(beat2Whip, [0, 1], [b1CamY, 2.12 - nextPunch * 0.08]) + endShakeY,
      interpolate(beat2Whip, [0, 1], [b1CamZ, 7.15 - nextPunch * 0.38]),
    ];
    cameraLookAt = [
      interpolate(beat2Whip, [0, 1], [b1LookX, -2.72]) + endShakeX * 0.35,
      interpolate(beat2Whip, [0, 1], [b1LookY, 2.16]) + endShakeY * 0.35,
      interpolate(beat2Whip, [0, 1], [b1LookZ, 0.45]),
    ];
    cameraFov = interpolate(beat2Whip, [0, 1], [46, 45]);
    cameraRoll = endShakeX * 0.08;
    cameraHandheld = 0.24;
  }

  // ==================== 2. PHOTO BOOTH STATE ====================
  const showStaticDryerOnShelf = isHook
    ? !(globalSec >= 4.25 && globalSec < 4.98)
    : mainState.showHairDryerOnShelf;

  const boothScreenState: BoothScreenState = isHook ? { kind: "ready" } : mainState.screenState;

  // ==================== 3. PIP WITH CONTINUOUS FLU CUES ====================
  let pipPose: CharacterPose;
  let pipPos: [number, number, number];
  let pipFluIntensity = 0.56;
  let pipRunnyDrop = 0;
  let pipSweatDrop = 0;
  let pipTissueAlpha = 0;
  let pipSuppressWiggle = 0;

  if (isHook) {
    const hp = evaluateUnifiedHookPip(globalFrame, fps);
    pipPose = hp.pose;
    pipPos = hp.position;
    pipFluIntensity = hp.fluIntensity;
    pipRunnyDrop = hp.runnyDrop;
    pipSweatDrop = hp.sweatDrop;
    pipTissueAlpha = hp.tissueAlpha;
    pipSuppressWiggle = hp.suppressWiggle;
  } else if (isMain) {
    pipPose = mainState.pipPose;
    pipPos = mainState.pipPosition;

    // Subtle persistent pink/red flu cues on Pip throughout Main, rising right before sneezes!
    const sneezeBuildup =
      (mainSec >= 7.2 && mainSec < 9.5) ||
      (mainSec >= 15.8 && mainSec < 20.9) ||
      (mainSec >= 35.4 && mainSec < 36.4) ||
      (mainSec >= 46.8 && mainSec < 47.6);
    const dignifiedCalm = mainSec >= 48.5 && mainSec < 58.3;
    pipFluIntensity = sneezeBuildup ? 0.84 : dignifiedCalm ? 0.36 : 0.55;

    // Brief subtle sniffle droplet right before Sneeze #1 (7.4s..8.5s) and Plan A (15.6s..16.5s)
    if (mainSec >= 7.4 && mainSec <= 8.55) {
      pipRunnyDrop = Math.sin(((mainSec - 7.4) / 1.15) * Math.PI) * 0.72;
    } else if (mainSec >= 15.6 && mainSec <= 16.5) {
      pipRunnyDrop = Math.sin(((mainSec - 15.6) / 0.9) * Math.PI) * 0.58;
    }
  } else {
    // Ending Beat 1 (endSec 0.0..1.5s): Pip nervously holds up "OFFICIAL ID — PERFECT", then beams with relief when General nods!
    const relieved = endSec >= 1.05;
    const pipEndPose = evaluateCharacterPose({
      frame: globalFrame,
      fps,
      action: "sit_admire_photo",
      expression: relieved ? "happy" : "worried",
      facing: -0.35,
      gazeOverride: { x: -0.78, y: -0.08 },
      heldProp: "photo_perfect",
      sparkleIntensity: relieved ? 0.95 : 0.4,
    });
    // Smooth blend from terminal Main pose into holding photo up toward the General on left
    const blendIn = interpolate(endSec, [0, 0.25], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    pipPose = blendCharacterPoses(mainState.pipPose, pipEndPose, blendIn);
    pipPos = [0.0, 0.02, -0.06];
    pipFluIntensity = 0.42;
    pipSweatDrop = relieved ? 0 : 0.85;
  }

  // ==================== 4. RUTHLESS GENERAL (HOOK SHOT 1 + FULL-CIRCLE ENDING PAYOFF!) ====================
  const showGeneral = (isHook && globalSec < 2.5) || isEnding;
  let generalPos: [number, number, number] = [-4.18, 0, 0.96];
  let generalFacing = 0.52;
  let generalWalk = 0;
  let generalSlam = 0;
  let generalTalkOpen = 0;
  let generalFury = 0.92;
  let generalMood: GeneralMood = "furious";
  let generalBlink = 0;
  let generalHeadNod = 0;
  let generalPointLeft = false;

  if (isHook && globalSec < 2.5) {
    const genPaceU = interpolate(globalSec, [0, 0.94], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    });
    generalPos = [
      interpolate(genPaceU, [0, 1], [-4.85, -4.18]),
      0,
      interpolate(genPaceU, [0, 1], [1.18, 0.96]),
    ];
    generalWalk = interpolate(globalSec, [0, 0.85, 0.98], [1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    generalSlam = interpolate(globalSec, [0.96, 1.08, 1.48, 2.15, 2.5], [0, 1, 0.78, 0.95, 0.85], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    generalTalkOpen = evaluateGeneralHookTalk(globalSec);
  } else if (isEnding) {
    if (endSec < 1.52) {
      // Ending Beat 1: General steps briskly into foreground left-of-Pip, inspects ID photo, double-blinks in disbelief, gives stern approving nod!
      const enterU = interpolate(endSec, [0, 0.42], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      generalPos = [interpolate(enterU, [0, 1], [-2.55, -1.16]), 0, 1.08];
      generalFacing = 0.56;
      generalWalk = interpolate(endSec, [0, 0.34, 0.44], [1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      generalFury = 0.1;
      generalTalkOpen = 0;
      generalPointLeft = false;

      if (endSec < 0.96) {
        generalMood = "inspect_blink";
        // Crisp stunned double-blink at 0.56s & 0.80s!
        const b1 = Math.max(0, 1 - Math.abs(endSec - 0.56) / 0.08);
        const b2 = Math.max(0, 1 - Math.abs(endSec - 0.8) / 0.08);
        generalBlink = Math.max(b1, b2);
      } else {
        generalMood = "approving_nod";
        // Decisive stern approving downward nod (0.98s..1.42s)!
        const nodP = interpolate(endSec, [0.98, 1.18, 1.44], [0, 1, 0.25], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.inOut(Easing.quad),
        });
        generalHeadNod = nodP * 0.24;
      }
    } else {
      // Ending Beat 2: General whips around left, spots the Prankster's 2 incriminating feathers, jabs pointing finger LEFT & barks "NEXT!"
      const turnU = interpolate(endSec, [1.52, 1.76], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      generalPos = [
        interpolate(turnU, [0, 1], [-1.45, -1.82]),
        0,
        interpolate(turnU, [0, 1], [1.18, 1.46]),
      ];
      generalFacing = -0.62;
      generalPointLeft = true;
      generalMood = "furious";
      generalFury = 1.0;
      generalWalk = 0;
      generalSlam = interpolate(endSec, [1.82, 1.94, 2.35, 3.0], [0, 1, 0.92, 0.98], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      // Syncs mouth roar directly to `general_next.wav` (endSec 1.95s..2.32s)!
      generalTalkOpen =
        endSec >= 1.94 && endSec <= 2.36
          ? Math.sin(((endSec - 1.94) / 0.42) * Math.PI) * 0.98
          : 0.14;
    }
  }

  // ==================== 5. PRANKSTER SOLDIER & CROWD QUEUE MODE ====================
  // Use live `PranksterSoldier25D` + `HookSoldierQueue` during:
  // - Hook Shots 1–3 (0.0s..5.8s)
  // - Main Hairdryer Trap Snicker (mainSec 24.0s..27.0s)
  // - Ending Payoff Tag (endSec 0.0s..3.0s)
  // Use untouched `<SoldierQueue25D>` everywhere else for zero overhead & 100% original fidelity!
  const isTrapSnickerWindow = isMain && mainSec >= 24.0 && mainSec < 27.0;
  const useLivePranksterQueue = (isHook && globalSec < 5.8) || isTrapSnickerWindow || isEnding;

  let pranksterMode: PranksterMode = "terrified_line";
  let pranksterModeP = 0;
  let pranksterPos: [number, number, number] = [-3.55, 0, -0.15];
  let pranksterFacing = 0.56;
  let pranksterIncriminatingFeathers = false;

  if (isHook && globalSec < 5.8) {
    if (globalSec < 2.5) {
      pranksterMode = "terrified_line";
      pranksterModeP = globalSec / 2.5;
      pranksterPos = [-3.55, 0, -0.15];
      pranksterFacing = 0.56;
    } else if (globalSec < 4.0) {
      pranksterMode = "watching_smirk";
      pranksterModeP = (globalSec - 2.5) / 1.5;
      const creepU = interpolate(globalSec, [3.35, 3.98], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      pranksterPos = [-3.55, 0, interpolate(creepU, [0, 1], [-0.15, 0.55])];
      pranksterFacing = 0.68;
    } else if (globalSec < 4.28) {
      pranksterMode = "sneak_glance";
      pranksterModeP = (globalSec - 4.0) / 0.28;
      pranksterPos = [-3.55, 0, 1.26];
      pranksterFacing = 0.72;
    } else if (globalSec < 4.98) {
      pranksterMode = "stuff_feathers";
      pranksterModeP = (globalSec - 4.28) / 0.7;
      pranksterPos = [-3.55, 0, 1.26];
      pranksterFacing = 0.78;
    } else if (globalSec < 5.58) {
      pranksterMode = "blow_feather";
      pranksterModeP = (globalSec - 4.98) / 0.6;
      pranksterPos = [-3.55, 0, 1.26];
      pranksterFacing = 0.76;
    } else {
      pranksterMode = "zip_back";
      pranksterModeP = (globalSec - 5.58) / 0.22;
      const zipE = Easing.inOut(Easing.quad)(pranksterModeP);
      pranksterPos = [-3.55, 0, interpolate(zipE, [0, 1], [1.26, -0.15])];
      pranksterFacing = 0.56;
    }
  } else if (isTrapSnickerWindow) {
    // Sly suppressed snicker right behind the "1 MIN MAX!" sign as Pip walks out & grabs his sabotaged red hairdryer!
    pranksterMode = "snicker_trap";
    pranksterModeP = (mainSec - 24.0) / 3.0;
    pranksterPos = [-3.55, 0, -0.15];
    pranksterFacing = 0.65;
  } else if (isEnding) {
    // Busted in total jaw-dropped shock with 2 incriminating white feathers sticking out of his hat & chest pocket!
    pranksterMode = "busted_shock";
    pranksterModeP = endSec / 3.0;
    pranksterPos = [-3.55, 0, 0.22];
    pranksterFacing = 0.58;
    pranksterIncriminatingFeathers = true;
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#DCE8F7",
        overflow: "hidden",
        scale: 0.998,
        translate: "2px 0px",
      }}
    >
      {/* SINGLE UNIFIED 3D/2.5D CANVAS ACROSS ALL 69 SECONDS (ZERO BLACK FRAMES / ZERO CONTEXT RESETS!) */}
      <ThreeCanvas width={width} height={height}>
        <CameraRig25D
          position={cameraPos}
          lookAt={cameraLookAt}
          fov={cameraFov}
          handheld={cameraHandheld}
          roll={cameraRoll}
        />

        {/* Continuous Outdoor Military Camp Environment */}
        <WorldDressing />

        {/* Live Prankster + Queue in Hook, Trap Snicker (00:24 Main), & Ending Payoff; untouched SoldierQueue25D elsewhere */}
        {useLivePranksterQueue ? (
          <>
            <HookSoldierQueue
              sec={globalSec}
              terror={isHook && globalSec < 2.5 ? 1 : isEnding && endSec > 1.75 ? 0.65 : 0.08}
              slamImpact={isHook ? hookSlamImpact : endNextSlam}
            />
            <PranksterSoldier25D
              position={pranksterPos}
              facing={pranksterFacing}
              mode={pranksterMode}
              modeProgress={pranksterModeP}
              incriminatingFeathers={pranksterIncriminatingFeathers}
              sec={globalSec}
            />
          </>
        ) : (
          <SoldierQueue25D frame={isHook ? 0 : mainFrame} fps={fps} />
        )}

        {/* Olive-Green "CAMP ID PHOTOS" Tent, Red Swivel Stool, Tripod Camera & Wooden Prep Table */}
        <PhotoBoothSet
          screenState={boothScreenState}
          flashIntensity={isMain ? mainState.flashIntensity : 0}
          curtainFlyProgress={isHook ? 0 : mainState.curtainFlyProgress}
          backWallFall={isHook ? 0 : mainState.backWallFall}
          damage={isHook ? 0 : mainState.boothDamage}
          showHairDryerOnShelf={showStaticDryerOnShelf}
          buttonPress={isMain ? mainState.buttonPress : 0}
          stoolSpin={isMain ? mainState.stoolSpin : 0}
          stoolWobble={isMain ? mainState.stoolWobble : 0}
          stoolSpinFx={isMain ? mainState.stoolSpinFx : 0}
          printPhotoProgress={isMain ? mainState.printPhotoProgress : 0}
          showPrintedPhotoInSlot={isMain ? mainState.showPrintedPhotoInSlot : false}
        />

        {/* Ruthless General (Act 1 Hook Ultimatum & Act 3 Full-Circle Payoff Ending!) */}
        {showGeneral && (
          <General25D
            position={generalPos}
            facing={generalFacing}
            stridePhase={globalSec * 11.5}
            walkAmount={generalWalk}
            slamAmount={generalSlam}
            talkOpen={generalTalkOpen}
            fury={generalFury}
            mood={generalMood}
            blink={generalBlink}
            headNod={generalHeadNod}
            pointLeft={generalPointLeft}
            sec={globalSec}
          />
        )}

        {/* Adult Soldier Pip with Continuous Flu Cues across all 69s (hidden during first-person POV frames) */}
        {!(isMain && mainState.hidePipForPov) && (
          <PipFlu25D
            position={pipPos}
            worldHeight={3.52}
            pose={pipPose}
            fluIntensity={pipFluIntensity}
            runnyDrop={pipRunnyDrop}
            sweatDrop={pipSweatDrop}
            tissueAlpha={pipTissueAlpha}
            suppressWiggle={pipSuppressWiggle}
          />
        )}

        {/* Hook Shot 3 Sabotaged Hairdryer Feather-Stuffing Animation */}
        {isHook && <SabotagedHairDryer3D sec={globalSec} />}

        {/* Unified Bait Feather #1 Trajectory + 20 Sabotaged Feathers Blasting Straight Out of Red Hairdryer Nozzle! */}
        <UnifiedFeathers3D globalSec={globalSec} mainSec={mainSec} />

        {/* Scene 4 Dynamic Multi-Angle Hair Dryer Wind Cone */}
        {isMain && (
          <WindBlast3D
            frame={mainFrame}
            fps={fps}
            origin={mainState.windOrigin}
            worldAngle={mainState.windAngle}
            strength={mainState.windStrength}
          />
        )}

        {/* Dropped Smoking Hair Dryer on Tent Floor + Splat & Wall-Crash Dust Clouds (stays visible on floor in Ending!) */}
        {!isHook && <WreckageFX3D frame={mainFrame} fps={fps} />}
      </ThreeCanvas>

      {/* Main Story 2D Printed ID Photo Cards & Flashes */}
      {isMain && (
        <>
          <PrintedPhotoCardOverlay
            variant="bad"
            progress={mainState.badPhotoProgress}
            sec={mainSec}
            povMode={true}
            povTime={mainState.badPhotoPovTime}
          />
          <PrintedPhotoCardOverlay
            variant="perfect"
            progress={mainState.perfectPhotoProgress}
            sec={mainSec}
          />
          <CameraFlashOverlay
            intensity={mainState.flashIntensity}
            golden={mainState.flashGolden}
          />
        </>
      )}

      {/* Top-Right 1-Minute Timer HUD (Strictly HIDDEN during Hook; pops crisply in at 00:06.00!) */}
      <UnifiedPopInTimerHUD globalSec={globalSec} />

      {/* Story-Connected Unified Captions (Zero Overlaps across 00:00 – 01:09) */}
      <UnifiedCaptionsOverlay globalSec={globalSec} />

      {/* Synchronized Audio Mix: Continuous Ducked BGM + General Voiceovers + Foley + Main SFX */}
      <UnifiedAudioMix />
    </AbsoluteFill>
  );
};
