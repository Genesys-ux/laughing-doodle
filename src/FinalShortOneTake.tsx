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
import { PhotoBoothSet, type BoothScreenState } from "./stage/PhotoBoothStage";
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
import {
  evaluateOneTakeCamera,
  OneTakeCameraRig,
} from "./onetake/OneTakeCameraRig";
import { OneTakeWorldDressing } from "./onetake/OneTakeWorldDressing";
import {
  FINAL_SHORT_UNIFIED_FRAMES,
  UNIFIED_HOOK_FRAMES,
  UNIFIED_MAIN_FRAMES,
} from "./FinalShortUnified";

export const FINAL_SHORT_ONE_TAKE_FRAMES = FINAL_SHORT_UNIFIED_FRAMES; // 2070 frames (69.0s @ 30fps)

function evaluateGeneralHookTalk(sec: number): number {
  if (sec < 0.03 || sec > 2.48) return 0;
  if (sec >= 0.98 && sec < 1.05) return 0.08;
  if (sec >= 1.05 && sec < 1.3) return 0.85 + 0.15 * Math.sin((sec - 1.05) * 28);
  if (sec >= 2.18 && sec <= 2.46) return 0.78 + 0.22 * Math.sin((sec - 2.18) * 24);
  const raw = Math.abs(Math.sin(sec * 23.5) * 0.7 + Math.sin(sec * 13.2 + 0.8) * 0.3);
  return Math.max(0.14, Math.min(0.92, raw));
}

function evaluateOneTakeHookPip(frame: number, fps: number): {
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

function evaluateOneTakeBgmVolume(globalSec: number): number {
  if (globalSec < 2.55) {
    return interpolate(globalSec, [0, 0.15, 2.35, 2.55], [0.1, 0.1, 0.1, 0.22], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (globalSec >= 67.55) {
    return interpolate(globalSec, [67.55, 67.72], [0.2, 0.02], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  let base = 0.21;
  const mainSec = globalSec - 6.0;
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

const OneTakeAudioMix: React.FC = () => {
  const { fps } = useVideoConfig();

  return (
    <>
      <Track name="Background Music">
        <Audio
          name="Camp Comedy March BGM"
          src={staticFile("unified/camp_comedy_bgm.wav")}
          from={0}
          durationInFrames={FINAL_SHORT_ONE_TAKE_FRAMES}
          volume={(f) => evaluateOneTakeBgmVolume(f / fps)}
        />
      </Track>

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

      <Sequence name="Main Story SFX" from={UNIFIED_HOOK_FRAMES} durationInFrames={UNIFIED_MAIN_FRAMES}>
        <Track name="Booth UI & Flashes">
          <Audio name="Countdown 3" src="https://remotion.media/switch.wav" from={Math.round(4.8 * fps)} durationInFrames={Math.round(0.4 * fps)} volume={0.45} />
          <Audio name="Countdown 2" src="https://remotion.media/switch.wav" from={Math.round(6.0 * fps)} durationInFrames={Math.round(0.4 * fps)} volume={0.45} />
          <Audio name="Flash #1 (Blur)" src="https://remotion.media/shutter-modern.wav" from={Math.round(9.7 * fps)} durationInFrames={Math.round(0.8 * fps)} volume={0.75} />
          <Audio name="Print Blur Photo" src="https://remotion.media/page-turn.wav" from={Math.round(10.9 * fps)} durationInFrames={Math.round(0.85 * fps)} volume={0.55} />
          <Audio name="Flash #2 (1s Quiet Discovery)" src="https://remotion.media/shutter-modern.wav" from={Math.round(37.3 * fps)} durationInFrames={Math.round(0.8 * fps)} volume={0.72} />
          <Audio name="Eureka Ding" src="https://remotion.media/ding.wav" from={Math.round(38.5 * fps)} durationInFrames={Math.round(1.1 * fps)} volume={0.65} />
          <Audio name="Slap Start Button" src="https://remotion.media/mouse-click.wav" from={Math.round(43.7 * fps)} durationInFrames={Math.round(0.35 * fps)} volume={0.7} />
          <Audio name="Solution Count 3" src="https://remotion.media/switch.wav" from={Math.round(44.2 * fps)} durationInFrames={Math.round(0.4 * fps)} volume={0.48} />
          <Audio name="Solution Count 2" src="https://remotion.media/switch.wav" from={Math.round(46.0 * fps)} durationInFrames={Math.round(0.4 * fps)} volume={0.48} />
          <Audio name="Flash #3 (Golden Triumph)" src="https://remotion.media/shutter-modern.wav" from={Math.round(49.6 * fps)} durationInFrames={Math.round(0.9 * fps)} volume={0.85} />
          <Audio name="Print Perfect Photo" src="https://remotion.media/page-turn.wav" from={Math.round(52.0 * fps)} durationInFrames={Math.round(0.8 * fps)} volume={0.6} />
        </Track>

        <Track name="Sneezes, Wind & Impacts">
          <Audio name="Sneeze #1" src="https://remotion.media/whip.wav" from={Math.round(9.35 * fps)} durationInFrames={Math.round(0.8 * fps)} volume={0.8} />
          <Audio name="Plan A Mega-Sneeze Blast" src="https://remotion.media/vine-boom.wav" from={Math.round(20.8 * fps)} durationInFrames={Math.round(1.5 * fps)} volume={0.85} />
          <Audio name="Hair Dryer Blast" src="https://remotion.media/whoosh.wav" from={Math.round(27.05 * fps)} durationInFrames={Math.round(2.35 * fps)} volume={0.68} />
          <Audio name="Swivel Stool Spin Slip" src="https://remotion.media/whip.wav" from={Math.round(29.55 * fps)} durationInFrames={Math.round(0.55 * fps)} volume={0.78} />
          <Audio name="Comedic Floor Splat" src="https://remotion.media/vine-boom.wav" from={Math.round(30.35 * fps)} durationInFrames={Math.round(0.62 * fps)} volume={0.62} />
          <Audio name="Defeated Sneeze" src="https://remotion.media/whip.wav" from={Math.round(36.3 * fps)} durationInFrames={Math.round(0.7 * fps)} volume={0.65} />
          <Audio name="Tactical Pre-Sneeze" src="https://remotion.media/whip.wav" from={Math.round(47.5 * fps)} durationInFrames={Math.round(0.8 * fps)} volume={0.82} />
          <Audio name="Perfect Photo Sparkle" src="https://remotion.media/ding.wav" from={Math.round(52.35 * fps)} durationInFrames={Math.round(1.2 * fps)} volume={0.5} />
          <Audio name="Last Wall Crash" src="https://remotion.media/vine-boom.wav" from={Math.round(58.42 * fps)} durationInFrames={Math.round(1.5 * fps)} volume={0.88} />
        </Track>
      </Sequence>
    </>
  );
};

/**
 * Continuous One-Take Tracking Camera Edition (`FinalShortOneTake`, 2070 frames / 69s @ 30fps):
 * - ZERO hard cuts across the entire 69-second timeline (Hook -> Main -> Ending Payoff)
 * - Smooth Steadicam lateral trucking, dolly push/pull, feather tracking, & whip-tracks via `<OneTakeCameraRig>`
 * - 5-layer 2.5D parallax depth (Sky 0.15x, Mountains 0.35x, Pines/Camp 0.65x, Stage 1.0x, Foreground 1.25x)
 * - Auto-fading tent entrance jamb when Steadicam crosses from outside to inside so Pip is never occluded
 * - Anchored top-right Timer HUD & bottom-center Captions strictly outside the camera transform
 */
export const FinalShortOneTake: React.FC = () => {
  const globalFrame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const globalSec = globalFrame / fps;

  const isHook = globalSec < 6.0;
  const isMain = globalSec >= 6.0 && globalSec < 66.0;
  const isEnding = globalSec >= 66.0;

  const mainFrame = Math.max(0, Math.min(UNIFIED_MAIN_FRAMES - 1, globalFrame - UNIFIED_HOOK_FRAMES));
  const mainSec = globalSec - 6.0;
  const endSec = Math.max(0, globalSec - 66.0);

  // Single continuous one-take camera evaluation (zero cuts, shared with parallax layers & tent entry fade!)
  const cam = evaluateOneTakeCamera(globalSec);
  const mainState = evaluateStoryState(isHook ? 0 : mainFrame, fps);

  const hookSlamDt = globalSec - 1.04;
  const hookSlamImpact =
    isHook && hookSlamDt >= 0 && hookSlamDt < 0.42
      ? Math.exp((-hookSlamDt / 0.42) * 3.8)
      : 0;
  const endSlamDt = endSec - 1.92;
  const endNextSlam =
    isEnding && endSlamDt >= 0 && endSlamDt < 0.42
      ? Math.exp((-endSlamDt / 0.42) * 3.8)
      : 0;

  const showStaticDryerOnShelf = isHook
    ? !(globalSec >= 4.25 && globalSec < 4.98)
    : mainState.showHairDryerOnShelf;
  const boothScreenState: BoothScreenState = isHook ? { kind: "ready" } : mainState.screenState;

  // ==================== PIP (ALWAYS VISIBLE — NO POV HARD CUT!) ====================
  let pipPose: CharacterPose;
  let pipPos: [number, number, number];
  let pipFluIntensity = 0.56;
  let pipRunnyDrop = 0;
  let pipSweatDrop = 0;
  let pipTissueAlpha = 0;
  let pipSuppressWiggle = 0;

  if (isHook) {
    const hp = evaluateOneTakeHookPip(globalFrame, fps);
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

    const sneezeBuildup =
      (mainSec >= 7.2 && mainSec < 9.5) ||
      (mainSec >= 15.8 && mainSec < 20.9) ||
      (mainSec >= 35.4 && mainSec < 36.4) ||
      (mainSec >= 46.8 && mainSec < 47.6);
    const dignifiedCalm = mainSec >= 48.5 && mainSec < 58.3;
    pipFluIntensity = sneezeBuildup ? 0.84 : dignifiedCalm ? 0.36 : 0.55;

    if (mainSec >= 7.4 && mainSec <= 8.55) {
      pipRunnyDrop = Math.sin(((mainSec - 7.4) / 1.15) * Math.PI) * 0.72;
    } else if (mainSec >= 15.6 && mainSec <= 16.5) {
      pipRunnyDrop = Math.sin(((mainSec - 15.6) / 0.9) * Math.PI) * 0.58;
    }
  } else {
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
    const blendIn = interpolate(endSec, [0, 0.25], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    pipPose = blendCharacterPoses(mainState.pipPose, pipEndPose, blendIn);
    pipPos = [0.0, 0.02, -0.06];
    pipFluIntensity = 0.42;
    pipSweatDrop = relieved ? 0 : 0.85;
  }

  // ==================== RUTHLESS GENERAL (CONTINUOUS EXIT IN HOOK + FULL-CIRCLE ENDING!) ====================
  // Keeps General visibly marching off-left (2.35s..3.20s) so he never pops out of thin air while camera glides right!
  const showGeneral = (isHook && globalSec < 3.2) || isEnding;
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

  if (isHook && globalSec < 3.2) {
    if (globalSec < 2.48) {
      const genPaceU = interpolate(globalSec, [0, 0.96], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      generalPos = [
        interpolate(genPaceU, [0, 1], [-5.35, -4.18]),
        0,
        interpolate(genPaceU, [0, 1], [1.15, 0.96]),
      ];
      generalWalk = interpolate(globalSec, [0, 0.86, 0.98], [1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      generalSlam = interpolate(globalSec, [0.96, 1.08, 1.48, 2.15, 2.48], [0, 1, 0.78, 0.95, 0.72], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      generalTalkOpen = evaluateGeneralHookTalk(globalSec);
    } else {
      // Smoothly marches off-left as camera trucks right onto Pip!
      const exitU = interpolate(globalSec, [2.48, 3.18], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.in(Easing.quad),
      });
      generalPos = [interpolate(exitU, [0, 1], [-4.18, -7.2]), 0, 1.05];
      generalFacing = -0.55;
      generalWalk = 1;
      generalSlam = 0;
      generalTalkOpen = 0;
      generalFury = 0.5;
    }
  } else if (isEnding) {
    if (endSec < 1.52) {
      const enterU = interpolate(endSec, [0, 0.44], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      generalPos = [interpolate(enterU, [0, 1], [-2.55, -1.16]), 0, 1.08];
      generalFacing = 0.56;
      generalWalk = interpolate(endSec, [0, 0.36, 0.46], [1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      generalFury = 0.1;
      generalTalkOpen = 0;
      generalPointLeft = false;

      if (endSec < 0.96) {
        generalMood = "inspect_blink";
        const b1 = Math.max(0, 1 - Math.abs(endSec - 0.56) / 0.08);
        const b2 = Math.max(0, 1 - Math.abs(endSec - 0.8) / 0.08);
        generalBlink = Math.max(b1, b2);
      } else {
        generalMood = "approving_nod";
        const nodP = interpolate(endSec, [0.98, 1.18, 1.44], [0, 1, 0.25], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.inOut(Easing.quad),
        });
        generalHeadNod = nodP * 0.24;
      }
    } else {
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
      generalTalkOpen =
        endSec >= 1.94 && endSec <= 2.36
          ? Math.sin(((endSec - 1.94) / 0.42) * Math.PI) * 0.98
          : 0.14;
    }
  }

  // ==================== PRANKSTER & CROWD QUEUE ====================
  const isTrapSnickerWindow = isMain && mainSec >= 24.0 && mainSec < 27.0;
  const useLivePranksterQueue = (isHook && globalSec < 5.85) || isTrapSnickerWindow || isEnding;

  let pranksterMode: PranksterMode = "terrified_line";
  let pranksterModeP = 0;
  let pranksterPos: [number, number, number] = [-3.55, 0, -0.15];
  let pranksterFacing = 0.56;
  let pranksterIncriminatingFeathers = false;

  if (isHook && globalSec < 5.85) {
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
      pranksterPos = [-3.55, 0, interpolate(creepU, [0, 1], [-0.15, 1.12])];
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
      pranksterModeP = (globalSec - 5.58) / 0.27;
      const zipE = Easing.inOut(Easing.quad)(Math.min(1, pranksterModeP));
      pranksterPos = [-3.55, 0, interpolate(zipE, [0, 1], [1.26, -0.15])];
      pranksterFacing = 0.56;
    }
  } else if (isTrapSnickerWindow) {
    pranksterMode = "snicker_trap";
    pranksterModeP = (mainSec - 24.0) / 3.0;
    pranksterPos = [-3.55, 0, -0.15];
    pranksterFacing = 0.65;
  } else if (isEnding) {
    pranksterMode = "busted_shock";
    pranksterModeP = endSec / 3.0;
    pranksterPos = [-3.55, 0, 0.22];
    pranksterFacing = 0.58;
    pranksterIncriminatingFeathers = true;
  }

  // Smooth non-POV inset progress for blurred photo card (no hard POV cut — Pip stays live!)
  const badPhotoInsetProgress =
    isMain && mainSec >= 12.25 && mainSec <= 14.2
      ? interpolate(mainSec, [12.25, 12.52, 13.85, 14.2], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        })
      : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#DCE8F7",
        overflow: "hidden",
      }}
    >
      {/* SINGLE UNIFIED CONTINUOUS ONE-TAKE 3D/2.5D STAGE */}
      <ThreeCanvas width={width} height={height}>
        <OneTakeCameraRig evaluated={cam} />

        {/* Extended Wide World with explicit 0.15x / 0.35x / 0.65x / 1.0x / 1.25x 2.5D Parallax! */}
        <OneTakeWorldDressing
          cameraX={cam.parallaxX}
          showForegroundFeathers={mainSec >= 28.15}
        />

        {/* Crowd Queue + Live Prankster */}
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

        {/* Olive-Green "CAMP ID PHOTOS" Tent with smooth auto-fading front doorway flap as Steadicam enters! */}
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
          leftWallFade={cam.tentEntryFade}
        />

        {/* Ruthless General */}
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

        {/* Pip (100% continuous presence across the entire 69s one-take — never vanishes for a POV cut!) */}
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

        {/* Hook Shot 3 Sabotaged Hairdryer Feather-Stuffing */}
        {isHook && <SabotagedHairDryer3D sec={globalSec} />}

        {/* Unified Bait Feather #1 + 20 Sabotaged Feathers Blasting Straight Out of Red Hairdryer Nozzle */}
        <UnifiedFeathers3D globalSec={globalSec} mainSec={mainSec} />

        {/* Dynamic Hair Dryer Wind Cone */}
        {isMain && (
          <WindBlast3D
            frame={mainFrame}
            fps={fps}
            origin={mainState.windOrigin}
            worldAngle={mainState.windAngle}
            strength={mainState.windStrength}
          />
        )}

        {/* Dropped Smoking Hair Dryer + Dust Bursts */}
        {!isHook && <WreckageFX3D frame={mainFrame} fps={fps} />}
      </ThreeCanvas>

      {/* ==================== ANCHORED UI LAYER (STRICTLY OUTSIDE CAMERA TRANSFORM) ==================== */}
      {/* Sleek Floating Blur Photo Inset Card (replaces hard POV cut so the 3D Steadicam never breaks!) */}
      {badPhotoInsetProgress > 0.01 && (
        <AbsoluteFill
          style={{
            transform: "translate(-210px, -370px) scale(0.52)",
            pointerEvents: "none",
          }}
        >
          <PrintedPhotoCardOverlay
            variant="bad"
            progress={badPhotoInsetProgress}
            sec={mainSec}
            povMode={false}
          />
        </AbsoluteFill>
      )}

      {/* Celebratory Perfect Portrait Card & Camera Flashes */}
      {isMain && (
        <>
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

      {/* Anchored Top-Right 1-Minute Timer HUD (hidden during Hook; pops cleanly in at 00:06.00) */}
      <UnifiedPopInTimerHUD globalSec={globalSec} />

      {/* Anchored Bottom-Center Captions (fixed & crisp while 2.5D world glides behind) */}
      <UnifiedCaptionsOverlay globalSec={globalSec} />

      {/* Continuous Ducked BGM + General Dialogue + Synced Foley & SFX */}
      <OneTakeAudioMix />
    </AbsoluteFill>
  );
};
