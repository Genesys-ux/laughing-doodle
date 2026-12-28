import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  DEFAULT_APPEARANCE,
  drawCharacterToCanvas,
} from "../character/drawCharacter";
import type { CharacterPose } from "../character/motionEngine";
import type { Vec2 } from "../character/dynamicStroke";

export type PipFlu25DProps = {
  position: [number, number, number];
  worldHeight?: number;
  pose: CharacterPose;
  /** 0..1 intensity of red irritated nose + watery eyes */
  fluIntensity?: number;
  /** 0..1 visibility of runny nose sniffle droplet */
  runnyDrop?: number;
  /** 0..1 visibility of nervous temple sweat drop */
  sweatDrop?: number;
  /** 0..1 visibility of crumpled white handkerchief in right hand while wiping nose */
  tissueAlpha?: number;
  /** 0..1 comic wiggle lines during suppressed half-sneeze */
  suppressWiggle?: number;
};

/**
 * Computes Pip's exact logical head center in 1024x1536 space matching `drawCharacter.ts`
 * (read-only mirror of geometry so flu overlays lock pixel-perfect onto Pip's face!).
 */
function computePipHeadCenter(pose: CharacterPose): {
  headCenter: Vec2;
  rightHandWorld: Vec2;
} {
  const groundY = 1368;
  const centerX = 512;
  const sqY = pose.squashY;
  const sqX = 1 / Math.sqrt(Math.max(0.5, sqY));
  const seatedLiftY = pose.seated * 64;

  const hip: Vec2 = {
    x: centerX + pose.hipOffset.x,
    y: groundY - 262 * sqY - seatedLiftY + pose.hipOffset.y,
  };
  const torsoLen = 268 * sqY;
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(pose.torsoLean) * torsoLen,
    y: hip.y - Math.cos(pose.torsoLean) * torsoLen,
  };

  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 276;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;
  const beanCurve = pose.spineBend + pose.facing * 0.12;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 34,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 34,
  };
  const baseHalfW = (106 + pose.breath * 5) * sqX;
  const baseHalfH = height * 0.55;
  const v = 0.96;
  const curveShift = beanCurve * 28 * (1 - v * v);
  const neckTop: Vec2 = {
    x: spineMid.x + rx * curveShift + ux * v * baseHalfH,
    y: spineMid.y + ry * curveShift + uy * v * baseHalfH,
  };

  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(pose.torsoLean + pose.spineBend * 0.25) * 94 + pose.headOffsetX,
    y: neckTop.y - 94 + pose.headBobY,
  };

  const rightHandWorld: Vec2 = {
    x: shoulder.x + pose.rightHand.x,
    y: shoulder.y + pose.rightHand.y,
  };

  void baseHalfW;
  return { headCenter, rightHandWorld };
}

function drawFluOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  props: PipFlu25DProps,
): void {
  const {
    pose,
    fluIntensity = 1,
    runnyDrop = 0,
    sweatDrop = 0,
    tissueAlpha = 0,
    suppressWiggle = 0,
  } = props;
  if (fluIntensity <= 0.01 && tissueAlpha <= 0.01 && suppressWiggle <= 0.01) return;

  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const { headCenter, rightHandWorld } = computePipHeadCenter(pose);
  const ink = DEFAULT_APPEARANCE.outfit.inkColor;
  const perspScale = 1 - Math.abs(pose.facing) * 0.16;
  const faceX = pose.facing * 30;
  const faceY = 12;

  // 1. Facial Flu Cues (red irritated nose + glistening watery eyes + runny droplet + nervous sweat)
  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);
  ctx.rotate(pose.headTilt);

  if (fluIntensity > 0.02) {
    const noseX = faceX + pose.facing * 4;
    const noseY = faceY + 14;

    // Soft flushed red flu glow across bridge of nose & upper cheeks
    const noseGlow = ctx.createRadialGradient(noseX, noseY, 2, noseX, noseY, 34);
    noseGlow.addColorStop(0, `rgba(255, 78, 102, ${0.78 * fluIntensity})`);
    noseGlow.addColorStop(0.55, `rgba(255, 102, 122, ${0.42 * fluIntensity})`);
    noseGlow.addColorStop(1, "rgba(255, 102, 122, 0)");
    ctx.fillStyle = noseGlow;
    ctx.beginPath();
    ctx.ellipse(noseX, noseY, 34 * perspScale, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute distinct rosy-red irritated cartoon nose tip + glossy sheen!
    ctx.save();
    ctx.globalAlpha = 0.92 * fluIntensity;
    const tipGrad = ctx.createRadialGradient(noseX - 4, noseY - 4, 2, noseX, noseY, 15);
    tipGrad.addColorStop(0, "#FF98A6");
    tipGrad.addColorStop(0.45, "#FF526B");
    tipGrad.addColorStop(1, "#CC2B46");
    ctx.fillStyle = tipGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(noseX, noseY, 13.5 * perspScale, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.ellipse(noseX - 4, noseY - 3, 4.2, 2.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Watery glistening tear rim under BOTH eyes (when eyes aren't squeezed shut)
    if (pose.eyesSqueezed < 0.45 && pose.blink < 0.55) {
      const eyeSpacing = 33 * perspScale;
      const eyeY = faceY - 4;
      for (const side of [-1, 1] as const) {
        const ex = faceX + side * eyeSpacing;
        ctx.save();
        ctx.globalAlpha = 0.76 * fluIntensity;
        // Pale glistening tear meniscus pooling cleanly at bottom of eye
        ctx.fillStyle = "#B8EEFF";
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 14, 15 * perspScale, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 12, 11 * perspScale, 0.25, Math.PI - 0.25);
        ctx.stroke();
        // Tiny glistening corner teardrop bead
        ctx.fillStyle = "#9BE6FF";
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(ex + side * 14 * perspScale, eyeY + 14, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Animated glistening runny-nose sniffle droplet!
    if (runnyDrop > 0.04) {
      const dropLen = 18 * runnyDrop;
      const dx = noseX + 6 * perspScale;
      const dy = noseY + 7;
      ctx.save();
      ctx.globalAlpha = 0.9 * runnyDrop;
      ctx.fillStyle = "#C9F3FF";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.quadraticCurveTo(dx + 7, dy + dropLen * 0.72, dx + 1, dy + dropLen);
      ctx.quadraticCurveTo(dx - 6, dy + dropLen * 0.72, dx, dy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(dx - 1, dy + dropLen * 0.65, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Nervous animated temple sweat drop
  if (sweatDrop > 0.05) {
    const sx = faceX - 78 * perspScale;
    const sy = -22 + (1 - sweatDrop) * 26;
    ctx.save();
    ctx.globalAlpha = Math.min(1, sweatDrop * 1.25);
    ctx.fillStyle = "#8CE0FF";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 16);
    ctx.quadraticCurveTo(sx + 11, sy + 2, sx, sy + 9);
    ctx.quadraticCurveTo(sx - 11, sy + 2, sx, sy - 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(sx - 3, sy + 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Suppressed half-sneeze comic shiver ticks around his nose!
  if (suppressWiggle > 0.05) {
    ctx.save();
    ctx.globalAlpha = suppressWiggle * 0.88;
    ctx.strokeStyle = "#FF5A6B";
    ctx.lineWidth = 4.6;
    ctx.lineCap = "round";
    for (const side of [-1, 1] as const) {
      const bx = faceX + side * 62 * perspScale;
      const by = faceY + 4;
      ctx.beginPath();
      ctx.moveTo(bx, by - 14);
      ctx.quadraticCurveTo(bx + side * 12, by, bx, by + 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx + side * 14, by - 10);
      ctx.quadraticCurveTo(bx + side * 24, by, bx + side * 14, by + 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // 2. Crumpled white handkerchief tucked cleanly in Pip's wiping hand (offset slightly so red nose stays visible!)
  if (tissueAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = tissueAlpha;
    ctx.translate(rightHandWorld.x + 8, rightHandWorld.y + 4);
    ctx.rotate(-0.22);
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-20, -10);
    ctx.quadraticCurveTo(-6, -24, 14, -15);
    ctx.quadraticCurveTo(25, -6, 17, 11);
    ctx.quadraticCurveTo(3, 18, -14, 12);
    ctx.quadraticCurveTo(-24, 4, -20, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#C6D8EB";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.quadraticCurveTo(0, -1, 8, -4);
    ctx.moveTo(-6, 5);
    ctx.quadraticCurveTo(2, 1, 10, 6);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Exact Pip character component (reusing untouched `drawCharacterToCanvas`) layered with
 * subtle, readable flu cues (red runny nose, watery eyes, nervous sweat, handkerchief wipe).
 */
export const PipFlu25D: React.FC<PipFlu25DProps> = (props) => {
  const { position, worldHeight = 3.52, pose } = props;

  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 1536;
    const context = c.getContext("2d");
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    return { canvas: c, ctx: context, texture: tex };
  }, []);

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

  if (ctx) {
    drawCharacterToCanvas(ctx, canvas.width, canvas.height, pose, DEFAULT_APPEARANCE);
    drawFluOverlay(ctx, canvas.width, canvas.height, props);
    texture.needsUpdate = true;
  }

  const aspect = 1024 / 1536;
  const planeHeight = worldHeight / 0.72;
  const planeWidth = planeHeight * aspect;
  const groundNormFromBottom = 1 - 1368 / 1536;
  const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

  const shadowScale = Math.max(0.55, 1 - pose.groundClearance * 0.45);
  const shadowOpacity = Math.max(0, 1 - pose.groundClearance * 1.75) * (1 - pose.seated * 0.55);

  return (
    <group position={position}>
      {shadowOpacity > 0.05 && (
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
