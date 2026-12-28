import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Track, useCurrentFrame, useVideoConfig } from "remotion";
import { Character25D } from "../character/Character25D";
import { SoldierQueue25D } from "../character/SoldierQueue25D";
import { CameraRig25D } from "../stage/Stage25D";
import { PhotoBoothSet } from "../stage/PhotoBoothStage";
import { WorldDressing } from "../stage/WorldDressing";
import { StoryFeathers3D, WindBlast3D, WreckageFX3D } from "../stage/SceneProps3D";
import {
  CameraFlashOverlay,
  NarratorCaptionsOverlay,
  OneMinuteTimerHUD,
  PrintedPhotoCardOverlay,
} from "../ui/StoryOverlays";
import { evaluateStoryState } from "./timeline";

/**
 * Timed SFX Layer for "The Sneeze Button" (non-overlapping tracks using Remotion media SFX).
 */
const StorySFX: React.FC = () => {
  const { fps } = useVideoConfig();

  return (
    <>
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
          volume={0.7}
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
          name="20 Feathers Swarm"
          src="https://remotion.media/whoosh.wav"
          from={Math.round(31.05 * fps)}
          durationInFrames={Math.round(1.5 * fps)}
          volume={0.75}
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
    </>
  );
};

export type TheSneezeButtonShortProps = {
  hideOpeningCaption?: boolean;
  openingCaptionReplacement?: string;
};

/**
 * Full 60-Second 9:16 2.5D Animation: "The Sneeze Button" (1080x1920 @ 30fps = 1800 frames).
 */
export const TheSneezeButtonShort: React.FC<TheSneezeButtonShortProps> = ({
  hideOpeningCaption = false,
  openingCaptionReplacement,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const sec = frame / fps;

  const state = evaluateStoryState(frame, fps);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#DCE8F7",
        overflow: "hidden",
        scale: 0.998,
        translate: "2px 0px"
      }}
    >
      {/* 2.5D Three.js Stage + Living 2D Character Rig */}
      <ThreeCanvas width={width} height={height}>
        <CameraRig25D
          position={state.cameraPos}
          lookAt={state.cameraLookAt}
          fov={state.cameraFov}
          handheld={0.28}
          roll={state.cameraRoll}
        />

        <WorldDressing />

        {/* Dozens of unique soldiers queuing outside the military camp tent! */}
        <SoldierQueue25D frame={frame} fps={fps} />

        <PhotoBoothSet
          screenState={state.screenState}
          flashIntensity={state.flashIntensity}
          curtainFlyProgress={state.curtainFlyProgress}
          backWallFall={state.backWallFall}
          damage={state.boothDamage}
          showHairDryerOnShelf={state.showHairDryerOnShelf}
          buttonPress={state.buttonPress}
          stoolSpin={state.stoolSpin}
          stoolWobble={state.stoolWobble}
          stoolSpinFx={state.stoolSpinFx}
          printPhotoProgress={state.printPhotoProgress}
          showPrintedPhotoInSlot={state.showPrintedPhotoInSlot}
        />

        {/* Adult Soldier Pip (hidden during pure first-person Character POV frames!) */}
        {!state.hidePipForPov && (
          <Character25D
            position={state.pipPosition}
            worldHeight={3.52}
            poseOverride={state.pipPose}
          />
        )}

        {/* Dynamic 3D Hero Feather + 20 Feather Friends */}
        <StoryFeathers3D frame={frame} fps={fps} />

        {/* Scene 4 Dynamic Multi-Angle Hair Dryer Wind Cone + Swirling Rings */}
        <WindBlast3D
          frame={frame}
          fps={fps}
          origin={state.windOrigin}
          worldAngle={state.windAngle}
          strength={state.windStrength}
        />

        {/* Dropped Smoking Hair Dryer + Final Wall Crash Dust Cloud */}
        <WreckageFX3D frame={frame} fps={fps} />
      </ThreeCanvas>

      {/* Foreground 2D Printed ID Photos (First-Person Character POV for Blur Disaster & Cutaway for Flawless Portrait) */}
      <PrintedPhotoCardOverlay
        variant="bad"
        progress={state.badPhotoProgress}
        sec={sec}
        povMode={true}
        povTime={state.badPhotoPovTime}
      />
      <PrintedPhotoCardOverlay
        variant="perfect"
        progress={state.perfectPhotoProgress}
        sec={sec}
      />

      {/* Camera Flash Whiteout / Golden Triumph Bloom */}
      <CameraFlashOverlay
        intensity={state.flashIntensity}
        golden={state.flashGolden}
      />

      {/* Live 1-Minute Camp ID Photo Limit Countdown HUD */}
      <OneMinuteTimerHUD sec={sec} />

      {/* Safe-Area 9:16 Narrator Captions */}
      <NarratorCaptionsOverlay
        sec={sec}
        hideOpeningCaption={hideOpeningCaption}
        openingCaptionReplacement={openingCaptionReplacement}
      />

      {/* Synchronized SFX Track */}
      <StorySFX />
    </AbsoluteFill>
  );
};
