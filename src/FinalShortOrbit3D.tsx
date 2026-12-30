import React, { useMemo } from "react";
import * as THREE from "three";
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
import { PhotoBoothSet, type BoothScreenState } from "./stage/PhotoBoothStage";
import { GlobalIlluminationRig } from "./stage/GlobalIlluminationRig";
import { VolumetricLightRig } from "./stage/VolumetricLightRig";
import { FeatherMesh, WindBlast3D, WreckageFX3D } from "./stage/SceneProps3D";
import { CameraFlashOverlay, PrintedPhotoCardOverlay } from "./ui/StoryOverlays";
import { evaluateStoryState } from "./story/timeline";
import type { GeneralMood } from "./hook_v1/General25D";
import type { PranksterMode } from "./hook_v1/PranksterSoldier25D";
import { SabotagedHairDryer3D } from "./hook_v1/HookProps3D";
import { UnifiedFeathers3D } from "./unified/UnifiedFeathers3D";
import { UnifiedCaptionsOverlay, UnifiedPopInTimerHUD } from "./unified/UnifiedOverlays";
import { evaluateOrbitCamera3D, OrbitCameraRig3D } from "./orbit3d/OrbitCameraRig3D";
import { OrbitWorld360 } from "./orbit3d/OrbitWorld360";
import { PipTurnaround25D } from "./orbit3d/PipTurnaround25D";
import { GeneralTurnaround25D } from "./orbit3d/GeneralTurnaround25D";
import { PranksterTurnaround25D } from "./orbit3d/PranksterTurnaround25D";
import { QueueTurnaround25D } from "./orbit3d/QueueTurnaround25D";
import {
  FINAL_SHORT_UNIFIED_FRAMES,
  UNIFIED_HOOK_FRAMES,
  UNIFIED_MAIN_FRAMES,
} from "./FinalShortUnified";

export const FINAL_SHORT_ORBIT_3D_FRAMES = FINAL_SHORT_UNIFIED_FRAMES; // 2070 frames (69.0s @ 30fps)

function evaluateGeneralHookTalk(sec: number): number {
  if (sec < 0.03 || sec > 2.48) return 0;
  if (sec >= 0.98 && sec < 1.05) return 0.08;
  if (sec >= 1.05 && sec < 1.3) return 0.85 + 0.15 * Math.sin((sec - 1.05) * 28);
  if (sec >= 2.18 && sec <= 2.46) return 0.78 + 0.22 * Math.sin((sec - 2.18) * 24);
  const raw = Math.abs(Math.sin(sec * 23.5) * 0.7 + Math.sin(sec * 13.2 + 0.8) * 0.3);
  return Math.max(0.14, Math.min(0.92, raw));
}

function evaluateOrbitHookPip(frame: number, fps: number): {
  pose: CharacterPose;
  position: [number, number, number];
  rotationY: number;
  fluIntensity: number;
  runnyDrop: number;
  sweatDrop: number;
  tissueAlpha: number;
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
    return {
      pose: base,
      position: [-2.48, 0, 0.34],
      rotationY: -0.58, // Turned slightly left watching the furious General!
      fluIntensity: 0.92,
      runnyDrop: 0.75 + 0.25 * Math.sin(sec * 5),
      sweatDrop: 0.9,
      tissueAlpha: 0,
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
      facing: 0.2,
      gazeOverride: { x: -0.25 + u * 0.35, y: 0.1 },
    });
    return {
      pose: {
        ...base,
        handsInFrontOfHead: true,
        eyesSqueezed: wipeCurve > 0.6 ? 0.65 : 0,
        rightHand: {
          x: interpolate(wipeCurve, [0, 1], [128, 22]) + swipeOsc,
          y: interpolate(wipeCurve, [0, 1], [120, -68]),
        },
      },
      position: [-2.48, 0, 0.34],
      rotationY: 0.28,
      fluIntensity: 1.0,
      runnyDrop: interpolate(sec, [2.5, 2.86, 2.94], [1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }),
      sweatDrop: 0.95,
      tissueAlpha: wipeCurve,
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
      facing: 0.25,
    });
    return {
      pose: {
        ...base,
        handsInFrontOfHead: true,
        headSwell: 0.16 * holdPeak,
        faceFlush: 0.55 * holdPeak,
        eyesSqueezed: u < 0.72 ? 1 : 0.2,
        rightHand: { x: 16, y: -66 - holdPeak * 8 },
      },
      position: [-2.48, 0, 0.34],
      rotationY: 0.32,
      fluIntensity: 1.0,
      runnyDrop: 0,
      sweatDrop: 0.9,
      tissueAlpha: 0,
    };
  }

  if (sec < 4.0) {
    const u = (sec - 3.36) / 0.64;
    const walkU = Math.min(1, u / 0.84);
    const ease = Easing.inOut(Easing.quad)(walkU);
    const x = interpolate(ease, [0, 1], [-2.48, -0.05]);
    // Route Pip cleanly straight through the open side vestibule doorway (z ∈ [-0.55, +0.34]) — never clipping the front-left tent post!
    const zArc = interpolate(walkU, [0, 0.35, 0.7, 1], [0.34, 0.04, -0.22, -0.48], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const deckStep = interpolate(x, [-1.92, -1.55], [0, 0.14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const walkPose = evaluateCharacterPose({
      frame,
      fps,
      action: "run",
      expression: "worried",
      facing: 0.45,
      energy: 1.15,
    });
    const sitPose = evaluateCharacterPose({
      frame: 0,
      fps,
      action: "sit_smooth_outfit",
      expression: "worried",
      facing: 0.15,
    });
    const blendToSit = interpolate(u, [0.76, 1], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return {
      pose: blendCharacterPoses(walkPose, sitPose, blendToSit),
      position: [
        interpolate(blendToSit, [0, 1], [x, 0.0]),
        interpolate(blendToSit, [0, 1], [deckStep, 0.14]),
        interpolate(blendToSit, [0, 1], [zArc, -0.52]),
      ],
      rotationY: interpolate(blendToSit, [0, 1], [Math.PI * 0.44, 0.08]),
      fluIntensity: 0.9,
      runnyDrop: 0,
      sweatDrop: 0.72,
      tissueAlpha: 0,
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
    facing: 0.12,
  });
  const mainFrame0Pose = evaluateCharacterPose({
    frame: 0,
    fps,
    action: "sit_smooth_outfit",
    expression: "happy",
    facing: 0.16,
    actionProgress: 0,
  });

  return {
    pose: blendCharacterPoses(stiffPose, mainFrame0Pose, settleToMain),
    position: [0.0, 0.14, -0.52],
    rotationY: 0.08,
    fluIntensity: interpolate(sec, [5.5, 6.0], [0.78, 0.56], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    runnyDrop: 0,
    sweatDrop: 0,
    tissueAlpha: 0,
  };
}

/**
 * Extra 3D Spherical Volume Feather Cloud around Pip during the FULL 360° ORBIT SHOT (`main 27.6s–34.8s`)!
 * Distributed across front (+Z), sides (±X), and back (-Z) so close-up feathers sweep dramatically past
 * the revolving lens across every degree of the 360° orbit!
 */
const OrbitVolumeFeathers3D: React.FC<{ mainSec: number }> = ({ mainSec }) => {
  const cloud = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const theta = (i / 18) * Math.PI * 2;
        const r = 1.65 + (i % 4) * 0.52;
        return {
          theta,
          r,
          y: 0.95 + ((i * 0.57) % 2.85),
          speed: 0.9 + (i % 5) * 0.25,
          s: 0.88 + (i % 3) * 0.26,
          ph: i * 1.37,
        };
      }),
    [],
  );

  if (mainSec < 28.05 || mainSec > 48.8) return null;

  const envIn = interpolate(mainSec, [28.05, 28.65], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const envOut = interpolate(mainSec, [47.5, 48.6], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const alpha = Math.min(envIn, envOut);

  return (
    <group name="OrbitVolumeFeathers3D">
      {cloud.map((f, idx) => {
        const a = f.theta + mainSec * f.speed * 0.45;
        const spread = 0.25 + 0.75 * envIn;
        const fx = Math.sin(a) * f.r * spread;
        const fz = -0.22 + Math.cos(a) * f.r * spread;
        const fy = f.y + Math.sin(mainSec * 1.9 + f.ph) * 0.34;
        return (
          <FeatherMesh
            key={idx}
            position={[fx, fy, fz]}
            rotation={[Math.sin(mainSec * 2.5 + f.ph) * 0.9, mainSec * 2.2 + f.ph, Math.cos(mainSec * 2.1 + f.ph) * 0.8]}
            scale={f.s * envIn}
            opacity={alpha}
          />
        );
      })}
    </group>
  );
};

function evaluateOrbitBgmVolume(globalSec: number): number {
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

const Orbit3DAudioMix: React.FC = () => {
  const { fps } = useVideoConfig();

  return (
    <>
      <Track name="Background Music">
        <Audio
          name="Camp Comedy March BGM"
          src={staticFile("unified/camp_comedy_bgm.wav")}
          from={0}
          durationInFrames={FINAL_SHORT_ORBIT_3D_FRAMES}
          volume={(f) => evaluateOrbitBgmVolume(f / fps)}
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
        <Audio name="Tense Military Snare Hit" src={staticFile("hook_v1/military_snare.wav")} from={0} durationInFrames={Math.round(0.92 * fps)} volume={0.54} />
        <Audio name="General Sign Slam Impact" src={staticFile("hook_v1/boot_stomp.wav")} from={Math.round(1.04 * fps)} durationInFrames={Math.round(0.36 * fps)} volume={0.9} />
        <Audio name="Pip Hurries Into Tent" src="https://remotion.media/whoosh.wav" from={Math.round(3.4 * fps)} durationInFrames={Math.round(0.45 * fps)} volume={0.34} />
        <Audio name="HUD Stopwatch Pop Click" src={staticFile("unified/stopwatch_click.wav")} from={UNIFIED_HOOK_FRAMES} durationInFrames={Math.round(0.24 * fps)} volume={0.86} />
        <Audio name="Pip Flu Pre-Sneeze Sniffle" src={staticFile("hook_v1/wet_sniffle.wav")} from={Math.round(13.8 * fps)} durationInFrames={Math.round(0.5 * fps)} volume={0.52} />
        <Audio name="Prankster Trap Snicker" src={staticFile("unified/snicker.wav")} from={Math.round(31.4 * fps)} durationInFrames={Math.round(0.64 * fps)} volume={0.78} />
        <Audio name="Feather Cannon Nozzle Blast!" src={staticFile("unified/feather_cannon_poof.wav")} from={Math.round(34.05 * fps)} durationInFrames={Math.round(0.9 * fps)} volume={0.88} />
        <Audio name="General Ending Entrance Stomp" src={staticFile("hook_v1/boot_stomp.wav")} from={Math.round(66.15 * fps)} durationInFrames={Math.round(0.34 * fps)} volume={0.72} />
        <Audio name="Prankster Busted Record Scratch" src="https://remotion.media/record-scratch.wav" from={Math.round(67.68 * fps)} durationInFrames={Math.round(0.42 * fps)} volume={0.82} />
        <Audio name="Ending Comedic Brass & Final Drum" src={staticFile("unified/end_brass_drum.wav")} from={Math.round(68.18 * fps)} durationInFrames={Math.round(0.82 * fps)} volume={0.92} />
      </Track>

      <Track name="Hook Character Foley">
        <Audio name="General Boot Stomp #1" src={staticFile("hook_v1/boot_stomp.wav")} from={Math.round(0.16 * fps)} durationInFrames={Math.round(0.34 * fps)} volume={0.62} />
        <Audio name="General Boot Stomp #2" src={staticFile("hook_v1/boot_stomp.wav")} from={Math.round(0.58 * fps)} durationInFrames={Math.round(0.34 * fps)} volume={0.68} />
        <Audio name="Pip Wet Sniffle" src={staticFile("hook_v1/wet_sniffle.wav")} from={Math.round(2.68 * fps)} durationInFrames={Math.round(0.52 * fps)} volume={0.84} />
        <Audio name="Pip Nervous Gulp" src={staticFile("hook_v1/nervous_gulp.wav")} from={Math.round(3.2 * fps)} durationInFrames={Math.round(0.44 * fps)} volume={0.8} />
        <Audio name="Prankster Sneaky Rustle" src={staticFile("hook_v1/sneaky_rustle.wav")} from={Math.round(4.02 * fps)} durationInFrames={Math.round(1.08 * fps)} volume={0.76} />
        <Audio name="Comical Pffft Feather Blow" src={staticFile("hook_v1/pffft_blow.wav")} from={Math.round(5.16 * fps)} durationInFrames={Math.round(0.48 * fps)} volume={0.86} />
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
 * TRUE 3D ORBIT / ARC / 360° EDITION (`FinalShortOrbit3D`, 2070 frames / 69s @ 30fps):
 * - Polar-coordinate `<OrbitCameraRig3D>` revolving continuously around focal targets (zero hard cuts!)
 * - True 3D volumetric toon-shaded outlined bean characters (`PipToon3D`, `GeneralToon3D`, `PranksterToon3D`, `ToonSoldierQueue3D`)
 *   that hold full volume from front, 3/4, side profile, over-the-shoulder, and 180°/360° rear views!
 * - Full 360° surround camp world (`OrbitWorld360`) + automatic camera-angle tent wall cutaway fades
 * - Fixed 2D Timer HUD & Subtitle Pill strictly outside the 3D scene/camera transform
 */
export const FinalShortOrbit3D: React.FC<{ audioOnly?: boolean }> = ({ audioOnly = false }) => {
  const globalFrame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  // Fast audio-only path for distributed CI audio track extraction (skips 3D WebGL completely!)
  if (audioOnly) {
    return (
      <AbsoluteFill>
        <Orbit3DAudioMix />
      </AbsoluteFill>
    );
  }

  const globalSec = globalFrame / fps;

  const isHook = globalSec < 6.0;
  const isMain = globalSec >= 6.0 && globalSec < 66.0;
  const isEnding = globalSec >= 66.0;

  const mainFrame = Math.max(0, Math.min(UNIFIED_MAIN_FRAMES - 1, globalFrame - UNIFIED_HOOK_FRAMES));
  const mainSec = globalSec - 6.0;
  const endSec = Math.max(0, globalSec - 66.0);

  const orbitCam = evaluateOrbitCamera3D(globalSec);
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

  // ==================== 3D PIP STATE (SEATED PROPERLY ON RED STOOL AT Z = -0.46!) ====================
  let pipPose: CharacterPose;
  let pipPos: [number, number, number];
  let pipRotY = 0;
  let pipFluIntensity = 0.58;
  let pipRunnyDrop = 0;
  let pipSweatDrop = 0;
  let pipTissueAlpha = 0;

  if (isHook) {
    const hp = evaluateOrbitHookPip(globalFrame, fps);
    pipPose = hp.pose;
    pipPos = hp.position;
    pipRotY = hp.rotationY;
    pipFluIntensity = hp.fluIntensity;
    pipRunnyDrop = hp.runnyDrop;
    pipSweatDrop = hp.sweatDrop;
    pipTissueAlpha = hp.tissueAlpha;
  } else if (isMain) {
    pipPose = mainState.pipPose;
    // Align Pip dead-center onto the red swivel stool [0, 0.14, -0.52] and curve his Hairdryer Dash cleanly
    // around the wide-open front tent edge (z >= 1.54) so he NEVER clips the front-left tent post/canvas (x ∈ [-2.12,-1.80], z ∈ [0.62,1.22])!
    const isOffStoolDash = mainSec > 24.45 && mainSec < 31.35;
    if (isOffStoolDash) {
      if (mainSec < 24.72) {
        // Hop down off red swivel stool onto open front-center tent deck
        const u = (mainSec - 24.45) / 0.27;
        const ease = Easing.inOut(Easing.quad)(u);
        pipPos = [
          -0.52 * ease,
          0.14 + Math.sin(u * Math.PI) * 0.12,
          interpolate(ease, [0, 1], [-0.52, 0.28]),
        ];
        pipRotY = interpolate(ease, [0, 1], [0, -0.42]);
      } else if (mainSec < 25.32) {
        // Walk forward out the WIDE-OPEN front of the tent FIRST, then curve left beside the prep table (clear of both pole & table!)
        const u = (mainSec - 24.72) / 0.6;
        const px = interpolate(Easing.in(Easing.quad)(u), [0, 1], [-0.52, -1.82]);
        const pz = interpolate(Easing.out(Easing.cubic)(u), [0, 1], [0.28, 1.72]);
        const py = interpolate(pz, [1.22, 1.48], [0.14, 0.0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        pipPos = [px, py, pz];
        pipRotY = interpolate(u, [0, 0.5, 1], [-0.35, -0.85, -Math.PI * 0.54]);
      } else if (mainSec < 25.92) {
        // Planted cleanly on meadow grass beside the prep table (0.51m clear in front of tent canvas & 0.41m right of table!)
        pipPos = [-1.82, 0.0, 1.72];
        pipRotY = -Math.PI * 0.54;
      } else if (mainSec < 26.5) {
        // Dash back into the tent curving right FIRST while staying in front of z = 1.54, then step cleanly onto the deck!
        const u = (mainSec - 25.92) / 0.58;
        const px = interpolate(Easing.out(Easing.quad)(u), [0, 1], [-1.82, -0.58]);
        const pz = interpolate(Easing.in(Easing.cubic)(u), [0, 1], [1.72, 0.18]);
        const py = interpolate(pz, [1.22, 1.48], [0.14, 0.0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        pipPos = [px, py, pz];
        pipRotY = interpolate(u, [0, 0.55, 1], [Math.PI * 0.48, Math.PI * 0.68, 0.25]);
      } else if (mainSec < 27.05) {
        // Crouch on open deck then leap smoothly onto top of red swivel stool [0.0, 0.99, -0.52]
        const p = (mainSec - 26.5) / 0.55;
        if (p < 0.22) {
          pipPos = [-0.58, 0.14, 0.18];
        } else if (p < 0.82) {
          const u = (p - 0.22) / 0.6;
          const ease = Easing.inOut(Easing.quad)(u);
          pipPos = [
            -0.58 * (1 - ease),
            0.14 + (0.99 - 0.14) * ease + Math.sin(u * Math.PI) * 0.42,
            interpolate(ease, [0, 1], [0.18, -0.52]),
          ];
        } else {
          pipPos = [0.0, 0.99, -0.52];
        }
        pipRotY = interpolate(p, [0, 0.6, 1], [0.25, 0.08, 0]);
      } else {
        // Standing atop stool -> spinning tumble -> floor splat -> scramble back (consistent -0.24 Z alignment to 3D stool at -0.52!)
        const standingOnStool = mainSec < 29.9;
        const scrambleT = interpolate(mainSec, [30.85, 31.35], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const baseZ = mainState.pipPosition[2] - 0.24;
        pipPos = [
          mainState.pipPosition[0],
          mainState.pipPosition[1] + (standingOnStool ? 0.03 : 0.02 + scrambleT * 0.1),
          interpolate(scrambleT, [0, 1], [baseZ, -0.52]),
        ];
        pipRotY = 0;
      }
    } else {
      pipPos = [0.0, 0.14, -0.52];
      pipRotY = 0;
    }

    const sneezeBuildup =
      (mainSec >= 7.2 && mainSec < 9.5) ||
      (mainSec >= 15.8 && mainSec < 20.9) ||
      (mainSec >= 35.4 && mainSec < 36.4) ||
      (mainSec >= 46.8 && mainSec < 47.6);
    const dignifiedCalm = mainSec >= 48.5 && mainSec < 58.3;
    pipFluIntensity = sneezeBuildup ? 0.85 : dignifiedCalm ? 0.36 : 0.56;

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
      facing: -0.25,
      heldProp: "photo_perfect",
    });
    const blendIn = interpolate(endSec, [0, 0.25], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    pipPose = blendCharacterPoses(mainState.pipPose, pipEndPose, blendIn);
    pipPos = [0.0, 0.14, -0.52];
    pipRotY = -0.52; // Turned physically toward the General stepping up on the left!
    pipFluIntensity = 0.42;
    pipSweatDrop = relieved ? 0 : 0.85;
  }

  // ==================== 3D RUTHLESS GENERAL STATE ====================
  const showGeneral = (isHook && globalSec < 3.4) || isEnding;
  let generalPos: [number, number, number] = [-4.15, 0, 0.95];
  let generalRotY = 0.92; // Angled toward "1 MIN MAX!" sign & front line!
  let generalWalk = 0;
  let generalSlam = 0;
  let generalTalkOpen = 0;
  let generalFury = 0.92;
  let generalMood: GeneralMood = "furious";
  let generalBlink = 0;
  let generalHeadNod = 0;

  if (isHook && globalSec < 3.4) {
    if (globalSec < 2.48) {
      const paceU = interpolate(globalSec, [0, 0.96], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      generalPos = [
        interpolate(paceU, [0, 1], [-5.2, -3.95]),
        0,
        interpolate(paceU, [0, 1], [1.05, 0.85]),
      ];
      // Turns smoothly from pacing along line to aggressively slamming finger toward the "1 MIN MAX!" sign & low-angle camera!
      generalRotY = interpolate(paceU, [0, 0.7, 1], [Math.PI * 0.42, 0.85, 0.56]);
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
      const exitU = interpolate(globalSec, [2.48, 3.35], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.in(Easing.quad),
      });
      generalPos = [interpolate(exitU, [0, 1], [-3.95, -7.2]), 0, 1.05];
      generalRotY = -Math.PI * 0.5;
      generalWalk = 1;
      generalFury = 0.4;
    }
  } else if (isEnding) {
    // Route General cleanly THROUGH the open side vestibule doorway (z ≈ -0.08..+0.14) — never clipping the front-left tent post/canvas!
    const deckHeightAt = (gx: number) =>
      interpolate(gx, [-1.92, -1.62], [0.0, 0.14], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

    if (endSec < 1.5) {
      const enterU = interpolate(endSec, [0, 0.44], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      const gx = interpolate(enterU, [0, 1], [-2.58, -1.08]);
      const gz = interpolate(enterU, [0, 0.45, 1], [-0.08, -0.14, 0.02]);
      generalPos = [gx, deckHeightAt(gx), gz];
      generalRotY = 1.05; // Facing Pip seated on the red stool at [0, 0.14, -0.52]!
      generalWalk = interpolate(endSec, [0, 0.36, 0.46], [1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      generalFury = 0.1;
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
        generalHeadNod = nodP * 0.28;
      }
    } else {
      // Smoothly spins around and marches back OUT dead-center through the open side doorway (z ≈ -0.14 at x = -1.92) clear of both doorway jambs!
      const turnU = interpolate(endSec, [1.5, 1.88], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });
      const gx = interpolate(turnU, [0, 1], [-1.08, -2.56]);
      const gz = interpolate(turnU, [0, 0.52, 1], [0.02, -0.14, 0.14]);
      generalPos = [gx, deckHeightAt(gx), gz];
      generalWalk = Math.sin(turnU * Math.PI);
      // Physically rotates in 3D from facing right (+1.05 rad) -> 3/4 front-left (-1.05 rad) glaring straight at the busted Prankster!
      generalRotY = interpolate(turnU, [0, 1], [1.05, -1.05]);
      generalMood = "furious";
      generalFury = 1.0;
      generalSlam = interpolate(endSec, [1.84, 1.96, 2.35, 3.0], [0, 1, 0.92, 0.98], {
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

  // ==================== 3D PRANKSTER SOLDIER (SOLDIER #0 ALWAYS LIVE IN 3D!) ====================
  const isTrapSnickerWindow = isMain && mainSec >= 24.0 && mainSec < 27.0;
  let pranksterMode: PranksterMode = "watching_smirk";
  let pranksterModeP = 0;
  let pranksterPos: [number, number, number] = [-3.55, 0, -0.15];
  let pranksterRotY = 0.72;
  let pranksterFeathers = false;

  if (isHook) {
    if (globalSec < 2.5) {
      pranksterMode = "terrified_line";
      pranksterModeP = globalSec / 2.5;
      pranksterPos = [-3.55, 0, -0.15];
      pranksterRotY = 0.65;
    } else if (globalSec < 3.65) {
      pranksterMode = "watching_smirk";
      pranksterModeP = (globalSec - 2.5) / 1.15;
      const creepU = interpolate(globalSec, [3.1, 3.65], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      pranksterPos = [-3.55, 0, interpolate(creepU, [0, 1], [-0.15, 1.32])];
      pranksterRotY = interpolate(creepU, [0, 1], [0.65, Math.PI * 0.48]);
    } else if (globalSec < 4.25) {
      pranksterMode = "sneak_glance";
      pranksterModeP = (globalSec - 3.65) / 0.6;
      pranksterPos = [-3.42, 0, 1.34];
      pranksterRotY = Math.PI * 0.48; // Facing RIGHT (+X) straight toward the wooden table & open tent!
    } else if (globalSec < 4.98) {
      pranksterMode = "stuff_feathers";
      pranksterModeP = (globalSec - 4.25) / 0.73;
      pranksterPos = [-3.32, 0, 1.36];
      pranksterRotY = Math.PI * 0.48;
    } else if (globalSec < 5.58) {
      pranksterMode = "blow_feather";
      pranksterModeP = (globalSec - 4.98) / 0.6;
      pranksterPos = [-3.32, 0, 1.32];
      pranksterRotY = Math.PI * 0.56; // Angled slightly toward open tent vestibule doorway!
    } else {
      pranksterMode = "zip_back";
      pranksterModeP = (globalSec - 5.58) / 0.42;
      const zipE = Easing.inOut(Easing.quad)(Math.min(1, pranksterModeP));
      pranksterPos = [
        interpolate(zipE, [0, 1], [-3.32, -3.55]),
        0,
        interpolate(zipE, [0, 1], [1.32, -0.15]),
      ];
      pranksterRotY = interpolate(zipE, [0, 1], [Math.PI * 0.56, 0.72]);
    }
  } else if (isTrapSnickerWindow) {
    pranksterMode = "snicker_trap";
    pranksterModeP = (mainSec - 24.0) / 3.0;
    pranksterPos = [-3.55, 0, -0.15];
    pranksterRotY = 0.85;
  } else if (isEnding) {
    pranksterMode = "busted_shock";
    pranksterModeP = endSec / 3.0;
    pranksterPos = [-3.68, 0, 0.48];
    pranksterRotY = 0.62; // Angled 3/4 front-right toward BOTH the furious General & the orbiting camera!
    pranksterFeathers = true;
  } else {
    pranksterMode = "watching_smirk";
    pranksterPos = [-3.55, 0, -0.15];
    pranksterRotY = 0.72;
  }

  // Non-POV floating Polaroid blur photo inset during examine beat (keeps 3D orbit unbroken!)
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
        backgroundColor: "#7CC0FA",
        overflow: "hidden"
      }}
    >
      {/* TRUE 3D POLAR ORBIT / ARC / 360° SCENE WITH REAL-TIME GLOBAL ILLUMINATION & SOFT SHADOWS */}
      <ThreeCanvas
        width={width}
        height={height}
        shadows="soft"
        camera={{ near: 0.1, far: 1200 }}
        gl={{
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.94,
        }}
      >
        <OrbitCameraRig3D evaluated={orbitCam} />

        {/* Full 360° Surround Camp World (Sky Dome, 360° Mountain Ring, Hills, Clouds, Pines, Camp Tents) */}
        <OrbitWorld360 />

        {/* All 25 Exact Original 2D Queuing Soldiers + Signpost (Y-Cylindrical 360° Turnaround Billboards!) */}
        <QueueTurnaround25D
          sec={globalSec}
          cameraPosition={orbitCam.position}
          hideSoldierZero={true}
          terror={isHook && globalSec < 2.5 ? 1 : isEnding && endSec > 1.75 ? 0.65 : 0.05}
          slamImpact={isHook ? hookSlamImpact : endNextSlam}
        />

        {/* Exact Original 2D Prankster Soldier with Y-Axis Cylindrical Billboarding + 360° Turnaround */}
        <PranksterTurnaround25D
          position={pranksterPos}
          rotationY={pranksterRotY}
          cameraPosition={orbitCam.position}
          mode={pranksterMode}
          modeProgress={pranksterModeP}
          incriminatingFeathers={pranksterFeathers}
          sec={globalSec}
        />

        {/* Olive-Green 3D Tent with Soft-Body Cloth Simulation & Automatic Camera-Angle Cutaway Fades for 360° Orbits! */}
        <PhotoBoothSet
          sec={globalSec}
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
          leftWallFade={orbitCam.wallFades.left}
          rightWallFade={orbitCam.wallFades.right}
          backWallFade={orbitCam.wallFades.back}
          roofFade={orbitCam.wallFades.roof}
        />

        {/* Exact Original 2D Ruthless General with Y-Axis Cylindrical Billboarding + 360° Turnaround */}
        {showGeneral && (
          <GeneralTurnaround25D
            position={generalPos}
            rotationY={generalRotY}
            cameraPosition={orbitCam.position}
            stridePhase={globalSec * 11.5}
            walkAmount={generalWalk}
            slamAmount={generalSlam}
            talkOpen={generalTalkOpen}
            fury={generalFury}
            mood={generalMood}
            blink={generalBlink}
            headNod={generalHeadNod}
            sec={globalSec}
          />
        )}

        {/* Exact Original 2D Soldier Pip with Y-Axis Cylindrical Billboarding + 360° Turnaround */}
        <PipTurnaround25D
          position={pipPos}
          rotationY={pipRotY}
          cameraPosition={orbitCam.position}
          pose={pipPose}
          fluIntensity={pipFluIntensity}
          runnyDrop={pipRunnyDrop}
          sweatDrop={pipSweatDrop}
          tissueAlpha={pipTissueAlpha}
          sec={globalSec}
        />

        {/* Hook Shot 3 Sabotaged Hairdryer Feather-Stuffing */}
        {isHook && <SabotagedHairDryer3D sec={globalSec} />}

        {/* Unified Bait Feather #1 + 20 Nozzle-Blast Feathers + Extra 360° Volume Feather Cloud */}
        <UnifiedFeathers3D globalSec={globalSec} mainSec={mainSec} />
        <OrbitVolumeFeathers3D mainSec={mainSec} />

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

        {/* Dropped Smoking Hair Dryer + Dust Clouds */}
        {!isHook && <WreckageFX3D frame={mainFrame} fps={fps} />}

        {/* Cinematic Volumetric Lighting (Sun God Rays, Tent Doorway Sunbeam, Warm Lantern Cone & Floating Dust Motes) */}
        <VolumetricLightRig
          sec={globalSec}
          flashIntensity={isMain ? mainState.flashIntensity : 0}
        />

        {/* Real-Time Multi-Bounce Global Illumination + Soft Shadows + GTAO + Dynamic Auto-Focus Bokeh Depth of Field */}
        <GlobalIlluminationRig
          backWallFall={isHook ? 0 : mainState.backWallFall}
          frame={globalFrame}
          focusDistance={Math.hypot(
            orbitCam.position[0] - orbitCam.lookAt[0],
            orbitCam.position[1] - orbitCam.lookAt[1],
            orbitCam.position[2] - orbitCam.lookAt[2],
          )}
        />
      </ThreeCanvas>

      {/* ==================== FIXED 2D OVERLAYS (STRICTLY OUTSIDE 3D CAMERA TRANSFORM) ==================== */}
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

      {/* Fixed Top-Right 1-Minute Timer HUD */}
      <UnifiedPopInTimerHUD globalSec={globalSec} />

      {/* Fixed Bottom-Center Subtitle Pill */}
      <UnifiedCaptionsOverlay globalSec={globalSec} />

      {/* Continuous Ducked BGM + General Dialogue + Synced Foley & SFX */}
      <Orbit3DAudioMix />
    </AbsoluteFill>
  );
};
