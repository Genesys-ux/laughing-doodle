import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  DEFAULT_APPEARANCE,
  drawDotHand,
  drawLimb,
  type BeanGeometry,
  type CharacterAppearance,
} from "../character/drawCharacter";
import {
  drawDynamicStroke,
  sampleCubicBezier,
  sampleQuadBezier,
  solveHumanArmIK,
  traceClosedPolygon,
  type Vec2,
} from "../character/dynamicStroke";
import type { CharacterPose } from "../character/motionEngine";
import {
  applySubtleTentLampReflection,
  computeCharacterDirectionalShadow,
  computeTurnaroundView,
  drawLineFoot360,
  drawMilitaryBeanOutfit360,
  drawOfficerCap360,
  getDirectionalCastShadowTexture,
  getSharedContactShadowTexture,
  getSupportFloorY,
  getTightContactAOTexture,
  projectLocalXZ,
  visualArmSide,
  type TurnaroundView,
} from "./turnaroundMath";
import { HairDryerBlock } from "../stage/PhotoBoothStage";

type HeldDryer3DAnchor = {
  handCanvas: Vec2;
  useLeft: boolean;
  armInFront: boolean;
};

export type PipTurnaround25DProps = {
  position: [number, number, number];
  /** World Y yaw rotation in radians (0 = facing +Z toward camera/tripod) */
  rotationY?: number;
  /** World-space camera position from OrbitCameraRig3D (drives cylindrical billboard + 360° turnaround!) */
  cameraPosition: [number, number, number];
  worldHeight?: number;
  pose: CharacterPose;
  fluIntensity?: number;
  runnyDrop?: number;
  sweatDrop?: number;
  tissueAlpha?: number;
  suppressWiggle?: number;
  sec: number;
};

function buildPipBeanTorso360(
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  frontShift: number,
  segments = 84,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 268;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;

  const beanCurve = spineBend + frontShift * 0.08;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 32,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 32,
  };

  // Slight organic slenderizing in pure side profile (~0.92x width) while preserving bold bean volume!
  const profileSlim = 1 - 0.08 * Math.abs(frontShift);
  const baseHalfW = (106 + breath * 5) * squashX * profileSlim;
  const baseHalfH = height * 0.55;

  const toWorld = (u: number, v: number): Vec2 => {
    const chestBroad = 1 + 0.15 * Math.exp(-((v - 0.52) ** 2) * 3.0);
    const topCapTaper = 1 - 0.08 * Math.max(0, v - 0.52);
    const hipCurve = 1 + 0.06 * Math.max(0, -v - 0.25);
    const athleticWaist = 1 - 0.11 * Math.exp(-((v + 0.16) ** 2) * 4.8);
    const curveShift = beanCurve * 26 * (1 - v * v);

    const localRight =
      u * baseHalfW * chestBroad * topCapTaper * hipCurve * athleticWaist + curveShift;
    const localUp = v * baseHalfH;

    return {
      x: spineMid.x + rx * localRight + ux * localUp,
      y: spineMid.y + ry * localRight + uy * localUp,
    };
  };

  const outline: Vec2[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const v = -sa;
    const plumpRound = 1 + 0.065 * Math.sin(2 * a) ** 2;
    outline.push(toWorld(ca * plumpRound, v));
  }

  return { outline, spineMid, toWorld };
}

function buildPipPotatoHead360(
  rx: number,
  ry: number,
  frontShift: number,
  swell: number,
  wobble: number,
  timeSec: number,
  segments = 80,
): Vec2[] {
  const pts: Vec2[] = [];
  const swellScaleX = 1 + swell * 0.42;
  const swellScaleY = 1 + swell * 0.28;

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cheekFullness = 1 + (0.145 + swell * 0.14) * sa - 0.05 * Math.cos(2 * a);
    const potatoWave =
      0.032 * Math.sin(2 * a + 0.5) +
      0.02 * Math.cos(3 * a - 0.35) +
      frontShift * 0.045 * ca * Math.max(0, sa + 0.3);
    const wobbleRip =
      wobble > 0.01
        ? wobble * (0.05 * Math.sin(5 * a + timeSec * 28) + 0.032 * Math.cos(3 * a - timeSec * 21))
        : 0;
    pts.push({
      x: ca * rx * swellScaleX * (cheekFullness + potatoWave + wobbleRip),
      y: sa * ry * swellScaleY * (1 + 0.04 * sa - 0.025 * Math.cos(2 * a) + wobbleRip * 0.65),
    });
  }
  return pts;
}

function drawPipHead360(
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  headTilt: number,
  pose: CharacterPose,
  view: TurnaroundView,
  flu: {
    fluIntensity: number;
    runnyDrop: number;
    sweatDrop: number;
    suppressWiggle: number;
  },
  appearance: CharacterAppearance,
): void {
  const { outfit } = appearance;
  const ink = outfit.inkColor;
  const rx = 100;
  const ry = 106;
  const sx = 1 + pose.headSwell * 0.42;
  const sy = 1 + pose.headSwell * 0.28;
  const fx = view.horizForeshorten;
  const fs = view.frontShift;

  // Combine camera orbit frontShift with Pip's subtle pose head-look (only when front is facing!)
  const combinedFrontShift = Math.max(-1, Math.min(1, fs + pose.facing * 0.24 * Math.max(0, view.cosA)));
  const faceX = combinedFrontShift * rx * 0.72 * sx;
  const faceY = 12;

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(headTilt);

  const headPts = buildPipPotatoHead360(
    rx,
    ry,
    combinedFrontShift,
    pose.headSwell,
    pose.headWobble,
    pose.timeSec,
  );

  // 1. CLIPPED HEAD FILL + FRONT FACE / BEARD / FLU CUES + BACK HAIR COVERAGE!
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  ctx.clip();

  // Exact original porcelain potato head gradient
  const skinGrad = ctx.createRadialGradient(-34, -40, 14, 10, 16, 148 * (1 + pose.headSwell * 0.35));
  skinGrad.addColorStop(0, appearance.skinHighlight);
  skinGrad.addColorStop(0.62, appearance.skinBase);
  skinGrad.addColorStop(0.88, "#F7EFEA");
  skinGrad.addColorStop(1, appearance.skinShadow);
  ctx.fillStyle = skinGrad;
  ctx.fill();

  if (pose.faceFlush > 0.02) {
    const flushGrad = ctx.createRadialGradient(faceX, -8, 10, faceX, 10, 160);
    flushGrad.addColorStop(0, `rgba(255, 118, 138, ${0.58 * pose.faceFlush})`);
    flushGrad.addColorStop(0.7, `rgba(255, 92, 118, ${0.42 * pose.faceFlush})`);
    flushGrad.addColorStop(1, `rgba(220, 65, 95, ${0.28 * pose.faceFlush})`);
    ctx.fillStyle = flushGrad;
    ctx.fillRect(-240, -240, 480, 480);
  }

  // Soft cheek shadow + highlight
  ctx.beginPath();
  ctx.ellipse(64 * sx, 48, 84, 96, 0.35, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(212, 192, 184, 0.26)";
  ctx.fill();

  // ---- A. 360° SCULPTED SHORT MILITARY HAIR (exact spherical meridian wrap: 0° front -> 90° 50/50 profile -> 180° full nape!) ----
  const hGrad = ctx.createLinearGradient(-rx * 0.6, -ry, rx * 0.6, ry * 0.6);
  hGrad.addColorStop(0, outfit.hairHighlight);
  hGrad.addColorStop(0.55, outfit.hairBase);
  hGrad.addColorStop(1, "#221510");

  // Exact spherical boundary between white porcelain face and cropped dark-brown back hair:
  // At 0° (cosA=+1): edge at ±1.15*rx (100% white face); at 90° (cosA=0): edge at 0 (crisp 50/50 profile!); at 180° (cosA=-1): 100% cropped back hair down to nape!
  const backDir = fs >= 0 ? -1 : 1; // Opposite side of head from where Pip is facing
  const hairEdgeX = backDir * rx * (view.cosA * 1.12) * sx;
  const napeY = ry * (0.48 + 0.14 * Math.max(0, -view.cosA)) * sy;
  if (view.cosA < 0.88) {
    ctx.save();
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(hairEdgeX, -ry * 1.25 * sy);
    ctx.lineTo(backDir * rx * 1.35 * sx, -ry * 1.25 * sy);
    ctx.lineTo(backDir * rx * 1.35 * sx, napeY);
    ctx.quadraticCurveTo(
      (hairEdgeX + backDir * rx * 1.15 * sx) * 0.5,
      napeY + 20,
      hairEdgeX - backDir * 8,
      napeY * 0.72,
    );
    ctx.quadraticCurveTo(hairEdgeX + backDir * 10, 0, hairEdgeX, -ry * 0.5 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.4;
    ctx.stroke();
    ctx.restore();
  }

  // Top forehead bangs & sideburns (visible on front/3/4!)
  if (view.frontAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;
    const bangsPts: Vec2[] = [
      { x: -rx * 1.15 * sx, y: -ry * 0.15 * sy },
      { x: -rx * 1.15 * sx, y: -ry * 1.25 * sy },
      { x: rx * 1.15 * sx, y: -ry * 1.25 * sy },
      { x: rx * 1.15 * sx, y: -ry * 0.15 * sy },
      { x: faceX + 76 * fx * sx, y: -ry * 0.48 * sy },
      { x: faceX + 26 * fx * sx, y: -ry * 0.44 * sy },
      { x: faceX + 8 * fx * sx, y: -ry * 0.62 * sy },
      { x: faceX - 24 * fx * sx, y: -ry * 0.42 * sy },
      { x: faceX - 66 * fx * sx, y: -ry * 0.52 * sy },
    ];
    traceClosedPolygon(ctx, bangsPts);
    ctx.fillStyle = hGrad;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.2;
    ctx.stroke();
    ctx.restore();
  }

  // ---- B. 360° SCULPTED SOLDIER BEARD (wraps cleanly around jawline across front, profile & chin!) ----
  const bGrad = ctx.createLinearGradient(-rx * 0.7, faceY + 20, rx * 0.7, ry * 1.1);
  bGrad.addColorStop(0, outfit.hairHighlight);
  bGrad.addColorStop(0.45, outfit.hairBase);
  bGrad.addColorStop(1, "#211410");

  if (view.frontAlpha > 0.02 || Math.abs(fs) > 0.3) {
    const mx = faceX;
    const my = faceY + 34;
    const beardTopY = view.cosA < -0.2 ? ry * 0.65 * sy : faceY + 28;
    ctx.save();
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(-rx * 1.2 * sx, ry * 1.3 * sy);
    ctx.lineTo(-rx * 1.2 * sx, beardTopY);
    if (view.frontAlpha > 0.05) {
      // Sculpted jawline dipping cleanly around mouth opening!
      ctx.bezierCurveTo(
        -rx * 0.85 * sx,
        faceY + 26,
        mx - 44 * fx * sx,
        my - 4,
        mx - 30 * fx * sx,
        my + 24,
      );
      ctx.quadraticCurveTo(mx, my + 36, mx + 30 * fx * sx, my + 24);
      ctx.bezierCurveTo(
        mx + 44 * fx * sx,
        my - 4,
        rx * 0.85 * sx,
        faceY + 26,
        rx * 1.2 * sx,
        beardTopY,
      );
    } else {
      ctx.quadraticCurveTo(0, beardTopY + 18, rx * 1.2 * sx, beardTopY);
    }
    ctx.lineTo(rx * 1.2 * sx, ry * 1.3 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.4;
    ctx.stroke();
    ctx.restore();
  }

  // ---- C. FRONT FACIAL FEATURES (BLUSH, EYES, BROWS, MUSTACHE, MOUTH, FLU NOSE & TEARS — clipped inside head!) ----
  if (view.frontAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;

    // Cheek blush
    const effBlush = Math.max(pose.blush, pose.faceFlush * 0.9, flu.fluIntensity * 0.35);
    if (effBlush > 0.02) {
      for (const side of [-1, 1] as const) {
        const cx = faceX + side * 44 * fx * sx;
        const cy = faceY + 24;
        const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
        bg.addColorStop(0, `rgba(255, 132, 152, ${0.55 * effBlush})`);
        bg.addColorStop(1, "rgba(255, 132, 152, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 24 * fx, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Eyes & Eyebrows
    const eyeSpacing = 33 * fx;
    const eyeY = faceY - 4;
    for (const side of [-1, 1] as const) {
      const ex = faceX + side * eyeSpacing;
      const ey = eyeY;
      const eyeW = Math.max(0.32, fx);

      if (pose.eyesSqueezed > 0.5) {
        drawDynamicStroke(
          ctx,
          [
            { x: ex - side * 14 * eyeW, y: ey - 10 },
            { x: ex + side * 10 * eyeW, y: ey + 1 },
            { x: ex - side * 14 * eyeW, y: ey + 12 },
          ],
          { baseWidth: 6.0, color: ink },
        );
      } else if (pose.blink > 0.72) {
        drawDynamicStroke(
          ctx,
          sampleQuadBezier(
            { x: ex - 14 * eyeW, y: ey + 2 },
            { x: ex, y: ey + 7 },
            { x: ex + 14 * eyeW, y: ey + 2 },
            12,
          ),
          { baseWidth: 5.2, color: ink },
        );
      } else {
        const openScale = Math.max(0.18, 1 - pose.blink * 0.92);
        const eyeRx = (pose.expression === "surprised" ? 14.5 : 12.8) * eyeW;
        const eyeRy = (pose.expression === "surprised" ? 20 : 17.5) * openScale;
        const crossShiftX = -side * pose.eyesCrossed * 10 * eyeW;
        const gx = pose.gaze.x * 4.5 * eyeW * (1 - pose.eyesCrossed * 0.8) + crossShiftX;
        const gy = pose.gaze.y * 3.8 * (1 - pose.eyesCrossed * 0.8) + pose.eyesCrossed * 4;

        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx, eyeRy, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.ellipse(
          ex + gx * 0.6 - eyeRx * 0.28,
          ey + gy * 0.6 - eyeRy * 0.32,
          eyeRx * 0.36,
          eyeRy * 0.28,
          -0.3,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.beginPath();
        ctx.arc(
          ex + gx * 0.6 + eyeRx * 0.28,
          ey + gy * 0.6 + eyeRy * 0.24,
          Math.max(1.6, eyeRx * 0.16),
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Watery glistening flu tear rim under eyes!
        if (flu.fluIntensity > 0.15) {
          ctx.save();
          ctx.globalAlpha = view.frontAlpha * 0.78 * flu.fluIntensity;
          ctx.fillStyle = "#B8EEFF";
          ctx.beginPath();
          ctx.ellipse(ex, ey + 14, 15 * eyeW, 6.0, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#9BE6FF";
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(ex + side * 13 * eyeW, ey + 14, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Eyelid droop (sneaky grin / serious / sad)
        if (pose.eyelidDroop > 0.04) {
          const lidDropY = ey - eyeRy + eyeRy * 1.45 * pose.eyelidDroop;
          const lidSlant =
            pose.expression === "sneaky_grin" || pose.expression === "serious"
              ? side * 4.2
              : pose.expression === "sad" || pose.expression === "dazed"
                ? -side * 4.5
                : 0;
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx + 2.5, eyeRy + 2.5, 0, 0, Math.PI * 2);
          ctx.clip();
          ctx.fillStyle = appearance.skinBase;
          ctx.fillRect(ex - eyeRx - 8, ey - eyeRy - 12, (eyeRx + 8) * 2, lidDropY - (ey - eyeRy - 12) + Math.abs(lidSlant));
          ctx.restore();
          drawDynamicStroke(
            ctx,
            sampleQuadBezier(
              { x: ex - eyeRx - 2, y: lidDropY + lidSlant },
              { x: ex, y: lidDropY },
              { x: ex + eyeRx + 2, y: lidDropY - lidSlant },
              10,
            ),
            { baseWidth: 4.2, color: ink },
          );
        }
      }

      // Expressive brows
      const asymRaise =
        (pose.expression === "sneaky_grin" || pose.expression === "smirk") && side === 1 ? 7 : 0;
      const by = eyeY - 28 - pose.browRaise * 9.5 - asymRaise;
      const tiltDelta = pose.browTilt * 8.5 * side;
      drawDynamicStroke(
        ctx,
        sampleQuadBezier(
          { x: ex - 15 * eyeW, y: by - tiltDelta * 0.5 },
          { x: ex, y: by - 4.5 - pose.browRaise * 2.5 },
          { x: ex + 15 * eyeW, y: by + tiltDelta * 0.5 },
          12,
        ),
        { baseWidth: 5.2, color: ink },
      );
    }

    // Mouth + Mustache
    const mx = faceX;
    const my = faceY + 32;
    const mw = 34 * fx * (1 + pose.headSwell * 0.16);
    const stacheY = my - 11;

    if (pose.expression === "sneeze" && pose.mouthOpen > 0.35) {
      const w = 28 * fx;
      const h = 30 * pose.mouthOpen;
      const poly = [
        ...sampleQuadBezier({ x: mx - w, y: my + 5 }, { x: mx, y: my - 10 }, { x: mx + w, y: my + 5 }, 14),
        ...sampleQuadBezier({ x: mx + w, y: my + 5 }, { x: mx, y: my + h + 14 }, { x: mx - w, y: my + 5 }, 14).slice(1),
      ];
      ctx.save();
      traceClosedPolygon(ctx, poly);
      ctx.clip();
      ctx.fillStyle = "#572235";
      ctx.fill();
      ctx.fillStyle = "#F06E85";
      ctx.beginPath();
      ctx.ellipse(mx, my + h * 0.7, w * 0.64, h * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawDynamicStroke(ctx, poly, { baseWidth: 5.0, color: ink, closed: true });
    } else if (pose.mouthOpen > 0.14) {
      const w = (17 + Math.abs(pose.mouthSmile) * 10) * fx;
      const h = 9 + pose.mouthOpen * 22;
      const poly = [
        ...sampleQuadBezier({ x: mx - w, y: my }, { x: mx, y: my - pose.mouthSmile * 4 }, { x: mx + w, y: my }, 12),
        ...sampleQuadBezier({ x: mx + w, y: my }, { x: mx, y: my + h * 1.45 }, { x: mx - w, y: my }, 12).slice(1),
      ];
      ctx.save();
      traceClosedPolygon(ctx, poly);
      ctx.fillStyle = "#572235";
      ctx.fill();
      ctx.restore();
      drawDynamicStroke(ctx, poly, { baseWidth: 4.6, color: ink, closed: true });
    } else if (pose.expression === "sneaky_grin") {
      const w = 25 * fx;
      drawDynamicStroke(
        ctx,
        sampleCubicBezier(
          { x: mx - w, y: my + 2 },
          { x: mx - w * 0.25, y: my + 15 },
          { x: mx + w * 0.55, y: my + 13 },
          { x: mx + w * 1.15, y: my - 9 },
          18,
        ),
        { baseWidth: 5.2, color: ink },
      );
    } else {
      const w = 17 * fx;
      const curveY = pose.expression === "serious" ? -2 : pose.mouthSmile * 15;
      drawDynamicStroke(
        ctx,
        sampleQuadBezier({ x: mx - w, y: my }, { x: mx, y: my + curveY }, { x: mx + w, y: my }, 14),
        { baseWidth: 5.0, color: ink },
      );
    }

    // Neatly trimmed mustache sitting above mouth
    const stachePts: Vec2[] = [
      { x: mx, y: stacheY - 8 },
      ...sampleQuadBezier({ x: mx, y: stacheY - 8 }, { x: mx + mw * 0.62, y: stacheY - 6 }, { x: mx + mw, y: stacheY + 7 }, 10).slice(1),
      ...sampleQuadBezier({ x: mx + mw, y: stacheY + 7 }, { x: mx + mw * 0.45, y: stacheY + 11 }, { x: mx, y: stacheY + 4 }, 10).slice(1),
      ...sampleQuadBezier({ x: mx, y: stacheY + 4 }, { x: mx - mw * 0.45, y: stacheY + 11 }, { x: mx - mw, y: stacheY + 7 }, 10).slice(1),
      ...sampleQuadBezier({ x: mx - mw, y: stacheY + 7 }, { x: mx - mw * 0.62, y: stacheY - 6 }, { x: mx, y: stacheY - 8 }, 10).slice(1),
    ];
    ctx.save();
    traceClosedPolygon(ctx, stachePts);
    ctx.fillStyle = outfit.hairBase;
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, stachePts, { baseWidth: 3.8, color: ink, closed: true });

    // Nervous temple sweat drop
    if (flu.sweatDrop > 0.05) {
      const sxDrop = faceX - 72 * fx;
      const syDrop = -22 + (1 - flu.sweatDrop) * 26;
      ctx.save();
      ctx.globalAlpha = view.frontAlpha * Math.min(1, flu.sweatDrop * 1.25);
      ctx.fillStyle = "#8CE0FF";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sxDrop, syDrop - 16);
      ctx.quadraticCurveTo(sxDrop + 11, syDrop + 2, sxDrop, syDrop + 9);
      ctx.quadraticCurveTo(sxDrop - 11, syDrop + 2, sxDrop, syDrop - 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore(); // end head clip!

  // 2. BOLD OUTER DYNAMIC INK CONTOUR OF POTATO HEAD (always razor-sharp across all 360°!)
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 12.8 + pose.headSwell * 2.2,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.76,
    lightModulation: 0.68,
    color: ink,
    closed: true,
  });

  // 3. PROTRUDING RED IRRITATED FLU NOSE + RUNNY DROP (drawn OUTSIDE head clip so it pokes adorably past silhouette in profile!!)
  if (flu.fluIntensity > 0.05 && view.cosA > -0.22) {
    const noseVis = Math.max(0, Math.min(1, (view.cosA + 0.22) / 0.35));
    const noseX = combinedFrontShift * (rx * 0.98 * sx);
    const noseY = faceY + 14;
    ctx.save();
    ctx.globalAlpha = 0.94 * flu.fluIntensity * noseVis;
    const tipGrad = ctx.createRadialGradient(noseX - 4, noseY - 4, 2, noseX, noseY, 15);
    tipGrad.addColorStop(0, "#FF98A6");
    tipGrad.addColorStop(0.45, "#FF526B");
    tipGrad.addColorStop(1, "#CC2B46");
    ctx.fillStyle = tipGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(noseX, noseY, 13.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(noseX - 4, noseY - 3, 4.2, 2.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    if (flu.runnyDrop > 0.05) {
      const dropLen = 18 * flu.runnyDrop;
      const dx = noseX + 5;
      const dy = noseY + 7;
      ctx.fillStyle = "#C9F3FF";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.quadraticCurveTo(dx + 7, dy + dropLen * 0.72, dx + 1, dy + dropLen);
      ctx.quadraticCurveTo(dx - 6, dy + dropLen * 0.72, dx, dy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Cute bouncing cowlick tuft on crown (visible from all 360° whenever cap pops up/off!)
  const bounceY = -Math.abs(pose.hairBounce) * 6;
  const cowlick = sampleQuadBezier(
    { x: -8, y: -ry * 0.98 * sy },
    { x: 14 + pose.hairBounce * 12, y: -ry * 1.24 * sy + bounceY },
    { x: 34 + pose.hairBounce * 16, y: -ry * 1.06 * sy + bounceY * 0.6 },
    10,
  );
  drawDynamicStroke(ctx, cowlick, {
    baseWidth: 9.2,
    taper: (t) => Math.max(0.2, 1.1 - t * 0.95),
    color: outfit.hairBase,
  });
  drawDynamicStroke(ctx, cowlick, {
    baseWidth: 3.0,
    taper: (t) => Math.max(0.2, 1 - t * 0.8),
    color: ink,
  });

  // 5. TRUE 360° PEAKED MILITARY OFFICER CAP!
  if (pose.hatOnHeadAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = pose.hatOnHeadAlpha;
    ctx.translate(pose.hatOffsetX * Math.max(0.4, Math.abs(view.cosA)), -ry * 0.78 + pose.hatOffsetY);
    ctx.rotate(pose.hatTilt * (view.cosA >= 0 ? 1 : -1));
    drawOfficerCap360(ctx, appearance, view, 1.0);
    ctx.restore();
  }

  ctx.restore();
}

function drawPipHeldProp360(
  ctx: CanvasRenderingContext2D,
  pose: CharacterPose,
  leftHandEnd: Vec2,
  rightHandEnd: Vec2,
  view: TurnaroundView,
  tissueAlpha: number,
  appearance: CharacterAppearance,
): void {
  const ink = appearance.outfit.inkColor;

  if (tissueAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = tissueAlpha;
    ctx.translate(rightHandEnd.x + 8, rightHandEnd.y + 4);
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
    ctx.restore();
  }

  if (pose.heldProp === "none") return;

  if (pose.heldProp === "hat") {
    const useLeft = pose.facing < 0;
    const hand = useLeft ? leftHandEnd : rightHandEnd;
    ctx.save();
    ctx.translate(hand.x, hand.y - 6);
    ctx.rotate(pose.propMotion * 0.22);
    drawOfficerCap360(ctx, appearance, view, 0.96);
    ctx.restore();
    return;
  }

  if (pose.heldProp === "hair_dryer") {
    // Rendered as the true 3D procedural PBR `<HairDryerBlock />` attached to Pip's 3D hand anchor
    // so it retains identical 3D geometry & PBR materials from table -> hand -> floor!
    return;
  }

  if (pose.heldProp === "feather") {
    ctx.save();
    ctx.translate(rightHandEnd.x - 10, rightHandEnd.y - 8);
    ctx.rotate(-2.25 + pose.propMotion * 0.22);
    const shaft = sampleQuadBezier({ x: 0, y: 0 }, { x: 42, y: -12 }, { x: 96, y: -4 }, 14);
    drawDynamicStroke(ctx, shaft, { baseWidth: 4.2, color: ink });
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(28, -6);
    ctx.quadraticCurveTo(64, -30, 106, -4);
    ctx.quadraticCurveTo(64, 20, 28, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (pose.heldProp === "photo_perfect" || pose.heldProp === "photo_bad") {
    const cx = (leftHandEnd.x + rightHandEnd.x) * 0.5;
    const cy = (leftHandEnd.y + rightHandEnd.y) * 0.5 - 12;
    const isPerfect = pose.heldProp === "photo_perfect";
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(0.35, view.horizForeshorten), 1);
    ctx.rotate(pose.propMotion * 0.06);
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-50, -60, 100, 120, 8);
    ctx.fill();
    ctx.stroke();

    if (view.cosA > -0.15) {
      ctx.fillStyle = isPerfect ? "#5BA4B5" : "#569BAE";
      ctx.fillRect(-40, -50, 80, 80);
      ctx.fillStyle = "#4D6D45";
      ctx.beginPath();
      ctx.ellipse(0, 22, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFDF9";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(isPerfect ? 0 : 8, -4, 18, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3A261E";
      ctx.beginPath();
      ctx.arc(isPerfect ? 0 : 8, 0, 17, 0.25, Math.PI - 0.25);
      ctx.fill();
      if (!isPerfect) {
        ctx.fillStyle = "#D94052";
        ctx.fillRect(-26, 36, 52, 8);
      }
    } else {
      // Crisp white Polaroid back when viewed from behind!
      ctx.fillStyle = "#EAE6DC";
      ctx.fillRect(-38, -48, 76, 96);
    }
    ctx.restore();
  }
}

function drawPipTurnaroundCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pose: CharacterPose,
  view: TurnaroundView,
  flu: {
    fluIntensity: number;
    runnyDrop: number;
    sweatDrop: number;
    tissueAlpha: number;
    suppressWiggle: number;
  },
): HeldDryer3DAnchor | null {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const appearance = DEFAULT_APPEARANCE;
  const ink = appearance.outfit.inkColor;
  const limbHi = appearance.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const sqY = pose.squashY;
  const sqX = 1 / Math.sqrt(Math.max(0.5, sqY));
  const seatedLiftY = pose.seated * 64;

  const hip: Vec2 = {
    x: centerX + pose.hipOffset.x * view.cosA,
    y: groundY - 262 * sqY - seatedLiftY + pose.hipOffset.y,
  };
  const torsoLen = 268 * sqY;
  const effLean = pose.torsoLean * view.cosA;
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(effLean) * torsoLen,
    y: hip.y - Math.cos(effLean) * torsoLen,
  };

  const bean = buildPipBeanTorso360(
    hip,
    shoulder,
    pose.spineBend * view.cosA,
    pose.breath,
    sqX,
    view.frontShift,
  );

  // Project anatomical shoulders & hips smoothly in 3D space!
  const lShProj = projectLocalXZ(-0.82, 0, view);
  const rShProj = projectLocalXZ(0.82, 0, view);
  const lHipProj = projectLocalXZ(-0.42, 0, view);
  const rHipProj = projectLocalXZ(0.42, 0, view);

  const leftShoulder = bean.toWorld(lShProj.screenX, 0.64);
  const rightShoulder = bean.toWorld(rShProj.screenX, 0.64);
  const leftHip = bean.toWorld(lHipProj.screenX, -0.78);
  const rightHip = bean.toWorld(rHipProj.screenX, -0.78);

  // Project hand targets in 3D: forward props / wiping nose / handsInFrontOfHead reach along +Z!
  const dryerHold = pose.heldProp === "hair_dryer";
  const forwardReach =
    dryerHold
      ? 145
      : pose.handsInFrontOfHead ||
          pose.heldProp === "photo_perfect" ||
          pose.heldProp === "photo_bad" ||
          pose.heldProp === "feather" ||
          flu.tissueAlpha > 0.1
        ? 115
        : 24;

  const lHandLocalZ = pose.heldProp === "hair_dryer" && pose.facing >= 0 ? 35 : forwardReach;
  const rHandLocalZ = pose.heldProp === "hair_dryer" && pose.facing < 0 ? 35 : forwardReach;

  const lHandProj = projectLocalXZ(pose.leftHand.x, lHandLocalZ, view);
  const rHandProj = projectLocalXZ(pose.rightHand.x, rHandLocalZ, view);

  const leftHandTarget: Vec2 = {
    x: shoulder.x + lHandProj.screenX,
    y: shoulder.y + pose.leftHand.y,
  };
  const rightHandTarget: Vec2 = {
    x: shoulder.x + rHandProj.screenX,
    y: shoulder.y + pose.rightHand.y,
  };

  // Project feet smoothly in 3D (seated knees project gently forward along +Z!)
  const footZ = pose.seated > 0.5 ? 58 : 0;
  const lFootProj = projectLocalXZ(pose.leftFoot.x, footZ, view);
  const rFootProj = projectLocalXZ(pose.rightFoot.x, footZ, view);
  const leftFootTarget: Vec2 = {
    x: centerX + lFootProj.screenX,
    y: groundY + pose.leftFoot.y,
  };
  const rightFootTarget: Vec2 = {
    x: centerX + rFootProj.screenX,
    y: groundY + pose.rightFoot.y,
  };

  const neckTop = bean.toWorld(0, 0.96);
  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(effLean) * 94 + pose.headOffsetX * view.cosA,
    y: neckTop.y - 94 + pose.headBobY,
  };

  const armSegLen = 140;
  const legSegLen = 152 + pose.seated * 22;

  // Determine exact per-limb depth relative to torso center (depth >= 0 -> IN FRONT of torso, depth < 0 -> BEHIND torso!)
  const lArmDepth = lShProj.depth * 95 + lHandProj.depth * 0.45;
  const rArmDepth = rShProj.depth * 95 + rHandProj.depth * 0.45;
  const lArmFront = view.cosA >= 0 ? (pose.handsInFrontOfHead ? true : lArmDepth >= -18) : lArmDepth > 18;
  const rArmFront = view.cosA >= 0 ? (pose.handsInFrontOfHead ? true : rArmDepth >= -18) : rArmDepth > 18;

  const dryerGripSide: "L" | "R" | null =
    pose.heldProp === "hair_dryer" ? (pose.facing < 0 ? "L" : "R") : null;
  const propBehindHands = pose.heldProp === "photo_perfect" || pose.heldProp === "photo_bad";

  let leftHandEnd = leftHandTarget;
  let rightHandEnd = rightHandTarget;

  const drawArm = (side: "L" | "R", withDryer = false) => {
    const root = side === "L" ? leftShoulder : rightShoulder;
    const target = side === "L" ? leftHandTarget : rightHandTarget;
    const vSide = visualArmSide(side, view);
    const { end } = drawLimb(ctx, root, target, armSegLen, armSegLen, vSide === "L" ? 1 : -1, 13.0, ink, limbHi, vSide);
    if (side === "L") leftHandEnd = end;
    else rightHandEnd = end;
    if (withDryer) {
      drawPipHeldProp360(ctx, pose, leftHandEnd, rightHandEnd, view, flu.tissueAlpha, appearance);
    }
    drawDotHand(ctx, end, 19.5, appearance);
  };

  const drawLeg = (side: "L" | "R") => {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = view.frontShift >= 0 ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 13.5, ink, limbHi);
    drawLineFoot360(
      ctx,
      end,
      side,
      side === "L" ? pose.leftFootAngle : pose.rightFootAngle,
      ink,
      view,
    );
  };

  // LAYER 1: FAR-SIDE ARM (strictly BEHIND torso!) + FAR-SIDE LEG
  if (view.farSide === "L" && !lArmFront) drawArm("L", dryerGripSide === "L");
  if (view.farSide === "R" && !rArmFront) drawArm("R", dryerGripSide === "R");
  // Also draw nearSide arm behind if both hands reach deeply behind torso at 180° dead back!
  if (view.nearSide === "L" && !lArmFront) drawArm("L", dryerGripSide === "L");
  if (view.nearSide === "R" && !rArmFront) drawArm("R", dryerGripSide === "R");

  // If holding photo/feather while viewed from behind (cosA < -0.15), draw prop behind torso!
  if (view.cosA < -0.15 && (propBehindHands || pose.heldProp === "feather" || pose.heldProp === "hat")) {
    const lIK = solveHumanArmIK(visualArmSide("L", view), leftShoulder, leftHandTarget, armSegLen, armSegLen);
    const rIK = solveHumanArmIK(visualArmSide("R", view), rightShoulder, rightHandTarget, armSegLen, armSegLen);
    drawPipHeldProp360(ctx, pose, lIK.end, rIK.end, view, flu.tissueAlpha, appearance);
  }

  drawLeg(view.farSide);
  drawLeg(view.nearSide);

  // LAYER 2: TRUE 360° 2D MILITARY BEAN UNIFORM TORSO!
  drawMilitaryBeanOutfit360(ctx, bean, view, pose.timeSec, appearance);

  // LAYER 3: TRUE 360° 2D POTATO HEAD + BEARD + RED FLU NOSE + HAIR + OFFICER CAP!
  drawPipHead360(ctx, headCenter, pose.headTilt * view.cosA, pose, view, flu, appearance);

  // LAYER 4: NEAR-SIDE FOREGROUND ARMS & HAND-HELD PROPS (strictly IN FRONT of torso!)
  if (view.cosA >= -0.15 && propBehindHands) {
    const lIK = solveHumanArmIK(visualArmSide("L", view), leftShoulder, leftHandTarget, armSegLen, armSegLen);
    const rIK = solveHumanArmIK(visualArmSide("R", view), rightShoulder, rightHandTarget, armSegLen, armSegLen);
    drawPipHeldProp360(ctx, pose, lIK.end, rIK.end, view, 0, appearance);
  }

  if (view.farSide === "L" && lArmFront) drawArm("L", dryerGripSide === "L");
  if (view.farSide === "R" && rArmFront) drawArm("R", dryerGripSide === "R");
  if (view.nearSide === "L" && lArmFront) drawArm("L", dryerGripSide === "L");
  if (view.nearSide === "R" && rArmFront) drawArm("R", dryerGripSide === "R");

  if (view.cosA >= -0.15 && !propBehindHands && !dryerGripSide) {
    drawPipHeldProp360(ctx, pose, leftHandEnd, rightHandEnd, view, flu.tissueAlpha, appearance);
  }

  // LAYER 5: Detached fallen officer cap on booth floor
  if (pose.detachedHat) {
    const dh = pose.detachedHat;
    ctx.save();
    ctx.translate(centerX + (dh.x - centerX) * view.cosA, dh.y);
    ctx.rotate(dh.rotation * (view.cosA >= 0 ? 1 : -1));
    drawOfficerCap360(ctx, appearance, view, 0.96);
    ctx.restore();
  }

  // LAYER 6: Comic Sneeze Shockwaves & Sparkles
  if (pose.sneezeBurst > 0.02 && pose.sneezeBurst < 0.98) {
    const b = pose.sneezeBurst;
    ctx.save();
    ctx.translate(headCenter.x + view.frontShift * 42, headCenter.y + 34);
    ctx.globalAlpha = Math.max(0, 1 - b);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 10 * (1 - b * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, 48 + b * 230, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (pose.sparkleIntensity > 0.05) {
    const stars: Array<[number, number, number, number]> = [
      [-148, -118, 22, 0],
      [152, -96, 18, 1.6],
      [-132, 34, 15, 3.1],
      [146, 22, 20, 4.4],
    ];
    ctx.save();
    for (const [ox, oy, size, ph] of stars) {
      const r = size * (0.45 + 0.55 * Math.sin(pose.timeSec * 6.5 + ph)) * pose.sparkleIntensity;
      if (r < 2) continue;
      const sxS = headCenter.x + ox;
      const syS = headCenter.y + oy;
      ctx.fillStyle = "#FFE57F";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sxS, syS - r);
      ctx.quadraticCurveTo(sxS + r * 0.16, syS - r * 0.16, sxS + r, syS);
      ctx.quadraticCurveTo(sxS + r * 0.16, syS + r * 0.16, sxS, syS + r);
      ctx.quadraticCurveTo(sxS - r * 0.16, syS + r * 0.16, sxS - r, syS);
      ctx.quadraticCurveTo(sxS - r * 0.16, syS - r * 0.16, sxS, syS - r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  if (dryerGripSide) {
    return {
      handCanvas: dryerGripSide === "L" ? leftHandEnd : rightHandEnd,
      useLeft: dryerGripSide === "L",
      armInFront: dryerGripSide === "L" ? lArmFront : rArmFront,
    };
  }
  return null;
}

/**
 * Exact Original 2D Cartoon Soldier Pip with Y-Axis Cylindrical Billboarding + Full 360° Parametric Turnaround!
 */
export const PipTurnaround25D: React.FC<PipTurnaround25DProps> = ({
  position,
  rotationY = 0,
  cameraPosition,
  worldHeight = 3.45,
  pose,
  fluIntensity = 0.6,
  runnyDrop = 0,
  sweatDrop = 0,
  tissueAlpha = 0,
  suppressWiggle = 0,
}) => {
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

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  const view = computeTurnaroundView(position, rotationY, cameraPosition);

  let dryerAnchor: HeldDryer3DAnchor | null = null;
  if (ctx) {
    dryerAnchor = drawPipTurnaroundCanvas(ctx, canvas.width, canvas.height, pose, view, {
      fluIntensity,
      runnyDrop,
      sweatDrop,
      tissueAlpha,
      suppressWiggle,
    });
    // Subtle physically aligned warm top-down lamp reflection when Pip is beneath the illuminated tent ceiling lamp
    applySubtleTentLampReflection(ctx, canvas.width, canvas.height, position, view);
    texture.needsUpdate = true;
  }

  const aspect = 1024 / 1536;
  const planeHeight = worldHeight / 0.72;
  const planeWidth = planeHeight * aspect;
  const groundNormFromBottom = 1 - 1368 / 1536;
  const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

  // Seated clearance offset toward camera so the cylindrical billboard sits cleanly over the red stool cushion without slicing!
  const seatedCameraClearance = pose.seated * 0.39;

  // ==================== REALISTIC DIRECTIONAL LAMP SHADOW + FOOT & STOOL CONTACT AO ====================
  const floorY = getSupportFloorY(position[0], position[2]);
  const nearStool = Math.hypot(position[0] - 0.0, position[2] - -0.52) < 0.42;
  const isStandingOnStool = nearStool && position[1] > 0.52;
  const isSeatedOnStool = nearStool && !isStandingOnStool && pose.seated > 0.25;
  const elevAboveFloor = Math.max(0, position[1] - floorY) + pose.groundClearance * 0.45;
  const torsoHeightWorld = (isStandingOnStool ? 2.38 : isSeatedOnStool ? 1.65 : 1.52) + pose.groundClearance * 0.3;

  // Ceiling-lamp (inside tent) or Golden-Hour-sun (outside tent) directional cast shadow on the floor!
  const castShadow = computeCharacterDirectionalShadow(position, torsoHeightWorld, 1.0, elevAboveFloor);

  // Under-body soft floor ambient occlusion pool (follows Pip continuously, softening naturally with height!)
  const floorBodyAoOpacity = Math.max(0.22, 0.74 - elevAboveFloor * 0.34);

  // Dual-foot tight contact AO pads (projected cleanly from Pip's live pose foot coordinates & world yaw!)
  const cosYaw = Math.cos(rotationY);
  const sinYaw = Math.sin(rotationY);
  const footScaleWorld = planeWidth / 1024;
  const lFootLocalX = pose.leftFoot.x * footScaleWorld;
  const rFootLocalX = pose.rightFoot.x * footScaleWorld;
  const lFootLift = Math.max(0, -pose.leftFoot.y / 85);
  const rFootLift = Math.max(0, -pose.rightFoot.y / 85);
  const lFootOpacity = Math.max(0, 0.78 - lFootLift * 0.55) * Math.max(0, 1 - pose.groundClearance * 1.4);
  const rFootOpacity = Math.max(0, 0.78 - rFootLift * 0.55) * Math.max(0, 1 - pose.groundClearance * 1.4);

  const lFootWorldX = position[0] + lFootLocalX * cosYaw;
  const lFootWorldZ = position[2] - lFootLocalX * sinYaw;
  const rFootWorldX = position[0] + rFootLocalX * cosYaw;
  const rFootWorldZ = position[2] - rFootLocalX * sinYaw;

  // Compute exact 3D hand-grip position & true 3D yaw/pitch for the held procedural PBR HairDryerBlock!
  let heldDryerTransform: {
    pos: [number, number, number];
    rot: [number, number, number];
  } | null = null;

  if (dryerAnchor) {
    const localX = (dryerAnchor.handCanvas.x / 1024 - 0.5) * planeWidth;
    const localY = planeCenterY + (0.5 - dryerAnchor.handCanvas.y / 1536) * planeHeight;

    // Blend cleanly between forward-aligned aiming when Pip is physically turned sideways in 3D
    // (picking up off table / dashing back) and left/right sweeping on the swivel stool!
    const sideTurnBlend = Math.min(1, Math.abs(rotationY) / 1.05);
    const stoolYaw = dryerAnchor.useLeft ? Math.PI + 0.16 : -0.16;
    const forwardYaw = -Math.PI * 0.5;
    // Shortest-arc angular blend from stoolYaw to forwardYaw
    let deltaYaw = forwardYaw - stoolYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    const charAimYaw = stoolYaw + deltaYaw * sideTurnBlend;

    const dryerYawY = charAimYaw - view.relativeAngle;
    const dryerPitchZ = -pose.propAimAngle * 0.88;

    // Dynamic Z-clearance accounts for oblique barrel protrusion so neither the nozzle nor yellow rear cap ever pokes through Pip's 2D plane!
    const barrelZExtent = Math.abs(Math.sin(dryerYawY)) * 0.24;
    const localZ =
      seatedCameraClearance +
      (dryerAnchor.armInFront ? 0.13 + barrelZExtent * 0.72 : -(0.16 + barrelZExtent));

    heldDryerTransform = {
      pos: [localX, localY, localZ],
      rot: [0, dryerYawY, dryerPitchZ],
    };
  }

  return (
    <group name="PipTurnaroundRoot">
      {/* 1. WORLD-ANCHORED DIRECTIONAL CAST SHADOW (CEILING LAMP INSIDE TENT / SUN OUTSIDE TENT) */}
      <mesh
        position={[castShadow.worldX, castShadow.worldY, castShadow.worldZ]}
        rotation={[-Math.PI / 2, 0, castShadow.yaw]}
        scale={[castShadow.scaleX, castShadow.scaleZ, 1]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={getDirectionalCastShadowTexture()}
          transparent
          opacity={castShadow.opacity}
          depthWrite={false}
        />
      </mesh>

      {/* 2. SOFT UNDER-BODY FLOOR AMBIENT OCCLUSION POOL */}
      <mesh
        position={[position[0], floorY + 0.001, position[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[1.18 + elevAboveFloor * 0.22, 0.82 + elevAboveFloor * 0.18, 1]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={getSharedContactShadowTexture()}
          transparent
          opacity={floorBodyAoOpacity}
          depthWrite={false}
        />
      </mesh>

      {/* 3A. PLANTED DUAL-FOOT CONTACT AO ON FLOOR/GRASS (STANDING / WALKING / RUNNING) */}
      {!isSeatedOnStool && !isStandingOnStool && (
        <>
          {lFootOpacity > 0.04 && (
            <mesh
              position={[lFootWorldX, floorY + 0.002, lFootWorldZ]}
              rotation={[-Math.PI / 2, 0, rotationY]}
              scale={[0.3, 0.22, 1]}
            >
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial
                map={getTightContactAOTexture()}
                transparent
                opacity={lFootOpacity}
                depthWrite={false}
              />
            </mesh>
          )}
          {rFootOpacity > 0.04 && (
            <mesh
              position={[rFootWorldX, floorY + 0.002, rFootWorldZ]}
              rotation={[-Math.PI / 2, 0, rotationY]}
              scale={[0.3, 0.22, 1]}
            >
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial
                map={getTightContactAOTexture()}
                transparent
                opacity={rFootOpacity}
                depthWrite={false}
              />
            </mesh>
          )}
        </>
      )}

      {/* 3B. STOOL CUSHION CONTACT AO WHEN SEATED ON RED SWIVEL STOOL */}
      {isSeatedOnStool && (
        <mesh
          position={[0.0, 1.036, -0.52]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.64, 0.58, 1]}
          renderOrder={3}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={getTightContactAOTexture()}
            transparent
            opacity={0.62 * pose.seated}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* 3C. DUAL-FOOT CONTACT AO DIRECTLY ATOP THE RED STOOL CUSHION WHEN STANDING ON STOOL */}
      {isStandingOnStool && (
        <>
          <mesh
            position={[0.0, 1.035, -0.52]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[0.6, 0.54, 1]}
            renderOrder={3}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={getSharedContactShadowTexture()}
              transparent
              opacity={0.5}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[Math.max(-0.24, Math.min(0.24, lFootWorldX)), 1.038, -0.52]}
            rotation={[-Math.PI / 2, 0, rotationY]}
            scale={[0.26, 0.2, 1]}
            renderOrder={3}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={getTightContactAOTexture()}
              transparent
              opacity={0.82}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[Math.max(-0.24, Math.min(0.24, rFootWorldX)), 1.038, -0.52]}
            rotation={[-Math.PI / 2, 0, rotationY]}
            scale={[0.26, 0.2, 1]}
            renderOrder={3}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={getTightContactAOTexture()}
              transparent
              opacity={0.82}
              depthWrite={false}
            />
          </mesh>
        </>
      )}

      {/* 4. Y-AXIS CYLINDRICAL BILLBOARD CHARACTER + HELD 3D PROCEDURAL HAIRDRYER */}
      <group position={position} rotation={[0, view.billboardYaw, 0]}>
        <mesh position={[0, planeCenterY, seatedCameraClearance]} renderOrder={4}>
          <planeGeometry args={[planeWidth, planeHeight]} />
          <meshBasicMaterial
            map={texture}
            transparent
            alphaTest={0.08}
            toneMapped={false}
            side={THREE.DoubleSide}
            depthWrite={true}
          />
        </mesh>
        {/* Exact same 3D procedural PBR HairDryerBlock from the prep table, gripped dead-center by Pip's gloved hand! */}
        {heldDryerTransform && (
          <group position={heldDryerTransform.pos} rotation={heldDryerTransform.rot}>
            <HairDryerBlock position={[0.03, -0.025, 0]} scale={1.06} />
          </group>
        )}
      </group>
    </group>
  );
};
