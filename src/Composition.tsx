import React from "react";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill,
  Composition,
  Easing,
  Folder,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Character25D } from "./character/Character25D";
import { SoldierQueue25D } from "./character/SoldierQueue25D";
import { CameraRig25D } from "./stage/Stage25D";
import { PhotoBoothSet } from "./stage/PhotoBoothStage";
import { WorldDressing } from "./stage/WorldDressing";
import { TheSneezeButtonShort } from "./story/TheSneezeButton";

/**
 * Dedicated 3D Environment & Blockout Showcase (10s @ 30fps = 300 frames).
 */
export const EnvironmentShowcaseComposition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const camX = interpolate(frame, [0, 90, 180, 299], [-0.55, -4.6, 2.2, -0.45], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const camY = interpolate(frame, [0, 90, 180, 299], [2.35, 3.15, 3.05, 2.75], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const camZ = interpolate(frame, [0, 90, 180, 299], [6.4, 14.5, 11.2, 10.9], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const lookX = interpolate(frame, [0, 90, 180, 299], [0, -2.9, 0.2, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });

  const curtainFlyProgress = interpolate(frame, [205, 240], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const backWallFall = interpolate(frame, [235, 275], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.quad),
  });
  const damage = interpolate(frame, [205, 250], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#DCE8F7" }}>
      <ThreeCanvas width={width} height={height}>
        <CameraRig25D
          position={[camX, camY, camZ]}
          lookAt={[lookX, 2.25, -0.5]}
          fov={48}
          handheld={0.2}
        />

        <WorldDressing />

        <SoldierQueue25D frame={frame} fps={fps} />

        <PhotoBoothSet
          screenState={frame < 180 ? { kind: "countdown", value: "3" } : { kind: "timing_clue" }}
          curtainFlyProgress={curtainFlyProgress}
          backWallFall={backWallFall}
          damage={damage}
          showHairDryerOnShelf={true}
        />

        <Character25D
          position={[0.0, 0.02, -0.06]}
          worldHeight={3.52}
          action={frame > 235 ? "sit_surprised_storm" : "sit_idle"}
          expression={frame > 235 ? "surprised" : "happy"}
          facing={0.28}
        />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

export const ShortCompositions: React.FC = () => {
  return (
    <>
      {/* Main 60-Second 9:16 Animation: "The Sneeze Button" */}
      <Composition
        id="MainShort60s"
        component={TheSneezeButtonShort}
        durationInFrames={1800}
        fps={30}
        width={1080}
        height={1920}
      />
      <Folder name="Blockout">
        <Composition
          id="EnvironmentShowcase"
          component={EnvironmentShowcaseComposition}
          durationInFrames={300}
          fps={30}
          width={1080}
          height={1920}
        />
      </Folder>
    </>
  );
};
