import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  DEFAULT_APPEARANCE,
  drawCharacterToCanvas,
  type CharacterAppearance,
} from "./drawCharacter";
import {
  evaluateCharacterPose,
  type CharacterAction,
  type CharacterExpression,
  type CharacterPose,
} from "./motionEngine";
import type { Vec2 } from "./dynamicStroke";

export type Character25DProps = {
  /** World-space position of the character's base on the 3D floor */
  position?: [number, number, number];
  /** World-space Y rotation (radians) for subtle 2.5D card angling */
  rotationY?: number;
  /** World-space character height in Three.js units (default 3.2) */
  worldHeight?: number;
  /** Optional pre-computed / blended CharacterPose (takes priority over action/expression props) */
  poseOverride?: CharacterPose;
  action?: CharacterAction;
  expression?: CharacterExpression;
  facing?: number;
  gazeOverride?: Vec2;
  talkIntensity?: number;
  seed?: number;
  energy?: number;
  appearance?: CharacterAppearance;
  tintColor?: string;
  showContactShadow?: boolean;
  texWidth?: number;
  texHeight?: number;
};

/**
 * 2D Expressive Character living natively inside a 3D Three.js 2.5D scene.
 * Supports both simple declarative action props AND pre-blended `poseOverride`
 * for seamless multi-beat storytelling choreography. Zero `useFrame()`.
 */
export const Character25D: React.FC<Character25DProps> = ({
  position = [0, 0, 0],
  rotationY = 0,
  worldHeight = 3.2,
  poseOverride,
  action = "idle",
  expression = "happy",
  facing = 0.52,
  gazeOverride,
  talkIntensity = 0,
  seed = 0,
  energy = 1,
  appearance = DEFAULT_APPEARANCE,
  tintColor = "#ffffff",
  showContactShadow = true,
  texWidth = 1024,
  texHeight = 1536,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = texWidth;
    c.height = texHeight;
    const context = c.getContext("2d");
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    return { canvas: c, ctx: context, texture: tex };
  }, [texWidth, texHeight]);

  const shadowTexture = useMemo(() => {
    const sc = document.createElement("canvas");
    sc.width = 256;
    sc.height = 256;
    const sctx = sc.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 12, 128, 128, 120);
      grad.addColorStop(0, "rgba(20, 18, 42, 0.42)");
      grad.addColorStop(0.55, "rgba(20, 18, 42, 0.18)");
      grad.addColorStop(1, "rgba(20, 18, 42, 0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const stex = new THREE.CanvasTexture(sc);
    stex.colorSpace = THREE.SRGBColorSpace;
    return stex;
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
      shadowTexture.dispose();
    };
  }, [texture, shadowTexture]);

  const pose =
    poseOverride ??
    evaluateCharacterPose({
      frame,
      fps,
      action,
      expression,
      facing,
      gazeOverride,
      talkIntensity,
      seed,
      energy,
    });

  if (ctx) {
    drawCharacterToCanvas(ctx, canvas.width, canvas.height, pose, appearance);
    texture.needsUpdate = true;
  }

  const aspect = texWidth / texHeight;
  const planeHeight = worldHeight / 0.72;
  const planeWidth = planeHeight * aspect;
  const groundNormFromBottom = 1 - 1368 / 1536;
  const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

  const shadowScale = Math.max(0.55, 1 - pose.groundClearance * 0.45);
  const shadowOpacity = Math.max(0, 1 - pose.groundClearance * 1.75) * (1 - pose.seated * 0.55);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {showContactShadow && shadowOpacity > 0.05 && (
        <mesh
          position={[pose.hipOffset.x * 0.002, 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.42 * shadowScale, 0.68 * shadowScale, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={shadowTexture}
            transparent
            opacity={shadowOpacity}
            depthWrite={false}
          />
        </mesh>
      )}

      <mesh position={[0, planeCenterY, 0]} renderOrder={4}>
        <planeGeometry args={[planeWidth, planeHeight]} />
        <meshBasicMaterial
          map={texture}
          color={tintColor}
          transparent
          alphaTest={0.01}
          toneMapped={false}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};
