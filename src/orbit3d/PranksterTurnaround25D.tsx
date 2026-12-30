import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  DEFAULT_APPEARANCE,
  drawDotHand,
  drawLimb,
  type BeanGeometry,
} from "../character/drawCharacter";
import {
  drawDynamicStroke,
  sampleCubicBezier,
  sampleQuadBezier,
  traceClosedPolygon,
  type Vec2,
} from "../character/dynamicStroke";
import type { PranksterMode } from "../hook_v1/PranksterSoldier25D";
import {
  computeCharacterDirectionalShadow,
  computeTurnaroundView,
  drawLineFoot360,
  drawMilitaryBeanOutfit360,
  drawWhiteCartoonFeather2D,
  getDirectionalCastShadowTexture,
  getSharedContactShadowTexture,
  getSupportFloorY,
  getTightContactAOTexture,
  projectLocalXZ,
  visualArmSide,
  type TurnaroundView,
} from "./turnaroundMath";

export type PranksterTurnaround25DProps = {
  position: [number, number, number];
  rotationY?: number;
  cameraPosition: [number, number, number];
  worldHeight?: number;
  mode: PranksterMode;
  modeProgress: number;
  incriminatingFeathers?: boolean;
  sec: number;
};

function buildPranksterBean360(
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  frontShift: number,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 302;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;

  const beanCurve = spineBend + frontShift * 0.08;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 30,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 30,
  };

  const profileSlim = 1 - 0.08 * Math.abs(frontShift);
  const baseHalfW = (84 + breath * 4.5) * squashX * profileSlim;
  const baseHalfH = height * 0.55;

  const toWorld = (u: number, v: number): Vec2 => {
    const chestBroad = 1 + 0.08 * Math.exp(-((v - 0.52) ** 2) * 2.8);
    const topCapTaper = 1 - 0.07 * Math.max(0, v - 0.55);
    const hipCurve = 1 + 0.02 * Math.max(0, -v - 0.22);
    const waistShape = 1 - 0.09 * Math.exp(-((v + 0.16) ** 2) * 4.4);
    const curveShift = beanCurve * 24 * (1 - v * v);
    const localRight =
      u * baseHalfW * chestBroad * topCapTaper * hipCurve * waistShape + curveShift;
    const localUp = v * baseHalfH;
    return {
      x: spineMid.x + rx * localRight + ux * localUp,
      y: spineMid.y + ry * localRight + uy * localUp,
    };
  };

  const outline: Vec2[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const v = -sa;
    const round = 1 + 0.05 * Math.sin(2 * a) ** 2;
    outline.push(toWorld(ca * round, v));
  }
  return { outline, spineMid, toWorld };
}

function drawPranksterHead360(
  ctx: CanvasRenderingContext2D,
  headCenter: Vec2,
  headTilt: number,
  view: TurnaroundView,
  mode: PranksterMode,
  modeProgress: number,
  sec: number,
  incriminatingFeathers: boolean,
): void {
  const ink = DEFAULT_APPEARANCE.outfit.inkColor;
  const rx = 94;
  const ry = 128;
  const fx = view.horizForeshorten;
  const fs = view.frontShift;
  const faceX = fs * rx * 0.72;
  const faceY = 8;

  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);
  ctx.rotate(headTilt);

  const puff =
    mode === "blow_feather"
      ? Math.sin(Math.min(1, modeProgress / 0.65) * Math.PI) * (modeProgress < 0.65 ? 1 : 0.35)
      : 0;
  const headPts: Vec2[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cheekFullness = 1 + (0.04 + puff * 0.24) * Math.max(0, sa) - 0.04 * Math.cos(2 * a);
    const squircle = 1 + 0.02 * Math.sin(2 * a) ** 2;
    const wave = 0.02 * Math.sin(2 * a + 0.4) + fs * 0.04 * ca * Math.max(0, sa + 0.3);
    headPts.push({
      x: ca * rx * (cheekFullness * squircle + wave),
      y: sa * ry * squircle,
    });
  }

  // 1. Clipped Head Fill + Back Hair Nape + Front Mischievous Face
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  ctx.clip();

  const skinGrad = ctx.createRadialGradient(-rx * 0.28, -ry * 0.34, rx * 0.12, 0, 0, ry * 1.24);
  skinGrad.addColorStop(0, "#FFFFFF");
  skinGrad.addColorStop(0.66, "#FFFDF9");
  skinGrad.addColorStop(1, "#EAE0D9");
  ctx.fillStyle = skinGrad;
  ctx.fill();

  ctx.fillStyle = "rgba(180, 165, 168, 0.22)";
  ctx.beginPath();
  ctx.ellipse(rx * 0.45, ry * 0.48, rx * 0.9, ry * 0.78, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Exact spherical meridian hairline wrap for Prankster's dark-brown back taper hair!
  if (view.cosA < 0.78) {
    const backDir = fs >= 0 ? -1 : 1;
    const hairEdgeX = backDir * rx * (view.cosA * 1.16);
    const napeY = ry * (0.36 + 0.16 * Math.max(0, -view.cosA));
    ctx.save();
    ctx.fillStyle = "#261B15";
    ctx.beginPath();
    ctx.moveTo(hairEdgeX, -180);
    ctx.lineTo(backDir * 150, -180);
    ctx.lineTo(backDir * 150, napeY);
    ctx.quadraticCurveTo((hairEdgeX + backDir * 110) * 0.5, napeY + 18, hairEdgeX, napeY * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.4;
    ctx.stroke();
    ctx.restore();
  }

  // Front Facial Details (cosA > -0.15)
  const isTerrified = mode === "terrified_line";
  const isBusted = mode === "busted_shock";
  const lidDroop = isTerrified || isBusted ? 0 : mode === "blow_feather" ? 0.28 : 0.46;

  if (view.frontAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;

    // Rosy blush (intensifies when puffing cheeks to blow!)
    ctx.fillStyle = "#FF92A5";
    ctx.globalAlpha = view.frontAlpha * (0.24 + puff * 0.34);
    ctx.beginPath();
    ctx.ellipse(faceX - 44 * fx, faceY + 28, (22 + puff * 8) * fx, 14 + puff * 5, 0, 0, Math.PI * 2);
    ctx.ellipse(faceX + 44 * fx, faceY + 28, (22 + puff * 8) * fx, 14 + puff * 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = view.frontAlpha;

    // Shifty scheming eyes + sly half-lids / busted shocked eyes
    const eyeSpacing = 33 * fx;
    const eyeY = faceY - 6;
    let gazeX = 0;
    let gazeY = 0.08;
    if (mode === "sneak_glance") gazeX = modeProgress < 0.45 ? -0.9 : 0.9;
    else if (mode === "stuff_feathers") {
      gazeX = 0.5;
      gazeY = 0.45;
    }

    for (const side of [-1, 1] as const) {
      const ex = faceX + side * eyeSpacing;
      const ey = eyeY;
      const ew = Math.max(0.32, fx);

      if (isBusted) {
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 22 * ew, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const jitX = Math.sin(sec * 42 + side) * 2.2;
        const jitY = Math.cos(sec * 36) * 1.8;
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(ex + 5 * ew + jitX, ey + jitY, 6.0 * Math.max(0.6, ew), 0, Math.PI * 2);
        ctx.fill();
      } else {
        const eyeRx = (isTerrified ? 15 : 13.4) * ew;
        const eyeRy = isTerrified ? 21 : 17.6;
        const gx = gazeX * 5.2 * ew;
        const gy = gazeY * 4.0;
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx, eyeRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.ellipse(ex + gx * 0.6 - eyeRx * 0.28, ey + gy * 0.6 - eyeRy * 0.3, eyeRx * 0.34, eyeRy * 0.26, -0.3, 0, Math.PI * 2);
        ctx.fill();

        if (lidDroop > 0.05) {
          const lidY = ey - eyeRy + eyeRy * 1.42 * lidDroop;
          const slant = side * 4.2;
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx + 3, eyeRy + 3, 0, 0, Math.PI * 2);
          ctx.clip();
          ctx.beginPath();
          ctx.moveTo(ex - eyeRx - 8, ey - eyeRy - 12);
          ctx.lineTo(ex + eyeRx + 8, ey - eyeRy - 12);
          ctx.lineTo(ex + eyeRx + 8, lidY - slant);
          ctx.lineTo(ex - eyeRx - 8, lidY + slant);
          ctx.closePath();
          ctx.fillStyle = "#FFFDF9";
          ctx.fill();
          ctx.restore();
          drawDynamicStroke(
            ctx,
            sampleQuadBezier({ x: ex - eyeRx - 2, y: lidY + slant }, { x: ex, y: lidY }, { x: ex + eyeRx + 2, y: lidY - slant }, 10),
            { baseWidth: 4.5, color: ink },
          );
        }
      }

      const by = eyeY - 26 - (isBusted ? 18 : isTerrified ? 10 : side === 1 ? 5 : -2);
      const tiltDelta = isBusted ? -10 * side : isTerrified ? -7 * side : 8.5 * side;
      drawDynamicStroke(
        ctx,
        sampleQuadBezier({ x: ex - 16 * ew, y: by - tiltDelta * 0.5 }, { x: ex, y: by - 6 }, { x: ex + 16 * ew, y: by + tiltDelta * 0.5 }, 12),
        { baseWidth: 5.6, color: ink },
      );
    }

    // Mouth: Busted Jaw-Drop / Terrified wavy / Blow pursed O / Wicked toothy smirk
    const mx = faceX;
    const my = faceY + 34;
    if (isBusted) {
      const oRx = 27 * fx;
      const oRy = 40;
      ctx.fillStyle = "#5B2336";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.ellipse(mx, my + 24, oRx, oRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F06E85";
      ctx.beginPath();
      ctx.ellipse(mx, my + 42, oRx * 0.65, oRy * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isTerrified) {
      const waveY = Math.sin(sec * 20) * 3;
      drawDynamicStroke(
        ctx,
        sampleCubicBezier(
          { x: mx - 20 * fx, y: my + 12 },
          { x: mx - 6 * fx, y: my + 5 + waveY },
          { x: mx + 6 * fx, y: my + 19 - waveY },
          { x: mx + 20 * fx, y: my + 11 },
          14,
        ),
        { baseWidth: 5.0, color: ink },
      );
    } else if (mode === "blow_feather" && modeProgress > 0.2) {
      ctx.fillStyle = "#5B2336";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.ellipse(mx + fs * 6, my + 14, 9.5 * Math.max(0.6, fx), 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const grinW = 34 * fx;
      const poly = [
        ...sampleCubicBezier({ x: mx - grinW * 0.85, y: my + 8 }, { x: mx - grinW * 0.1, y: my + 16 }, { x: mx + grinW * 0.55, y: my + 14 }, { x: mx + grinW * 1.15, y: my - 4 }, 14),
        ...sampleQuadBezier({ x: mx + grinW * 1.15, y: my - 4 }, { x: mx + grinW * 0.25, y: my + 34 }, { x: mx - grinW * 0.85, y: my + 8 }, 14).slice(1),
      ];
      ctx.save();
      traceClosedPolygon(ctx, poly);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();
      drawDynamicStroke(ctx, poly, { baseWidth: 4.8, color: ink, closed: true });
    }

    ctx.restore();
  }

  ctx.restore(); // end head clip!

  // 2. Bold outer calligraphic head contour
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 12.6,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.74,
    lightModulation: 0.66,
    color: ink,
    closed: true,
  });

  // 3. Signature Soldier #0 Handlebar Mustache (drawn outside clip so it reads cleanly in profile!)
  if (view.cosA > -0.2) {
    const mVis = Math.max(0, Math.min(1, (view.cosA + 0.2) / 0.32));
    const mx = fs * rx * 0.82;
    const my = faceY + 34;
    const w = 48 * Math.max(0.4, fx);
    const curlUp = isBusted ? 14 : isTerrified ? 6 : -10;
    const mPts = [
      ...sampleQuadBezier({ x: mx, y: my - 16 }, { x: mx + w * 0.65, y: my - 24 }, { x: mx + w, y: my - 4 + curlUp }, 10),
      ...sampleQuadBezier({ x: mx + w, y: my - 4 + curlUp }, { x: mx + w * 0.45, y: my + 6 }, { x: mx, y: my - 4 }, 10),
      ...sampleQuadBezier({ x: mx, y: my - 4 }, { x: mx - w * 0.45, y: my + 6 }, { x: mx - w, y: my - 4 + curlUp }, 10),
      ...sampleQuadBezier({ x: mx - w, y: my - 4 + curlUp }, { x: mx - w * 0.65, y: my - 24 }, { x: mx, y: my - 16 }, 10),
    ];
    ctx.save();
    ctx.globalAlpha = mVis;
    traceClosedPolygon(ctx, mPts);
    ctx.fillStyle = "#261B15";
    ctx.fill();
    drawDynamicStroke(ctx, mPts, { baseWidth: 4.8, color: ink, closed: true });
    ctx.restore();
  }

  // Flying panic sweat drops when busted!
  if (isBusted && view.frontAlpha > 0.2) {
    for (const sSide of [-1, 1] as const) {
      const cyc = (sec * 1.6 + (sSide > 0 ? 0.4 : 0)) % 1;
      const sx = sSide * (rx * 0.92 + cyc * 24);
      const sy = -ry * 0.35 + cyc * 38;
      ctx.save();
      ctx.fillStyle = "#8CE0FF";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 18);
      ctx.quadraticCurveTo(sx + 13, sy + 4, sx, sy + 11);
      ctx.quadraticCurveTo(sx - 13, sy + 4, sx, sy - 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Signature Tall Dark-Brown Flat-Top Hair Silhouette (solid iconic block from ALL 360°!)
  const hairPts: Vec2[] = [
    { x: -rx * 0.94, y: -ry * 0.46 },
    { x: -rx * 0.98, y: -ry - 34 },
    { x: rx * 0.98, y: -ry - 34 },
    { x: rx * 0.94, y: -ry * 0.46 },
    { x: 0, y: -ry * 0.62 },
  ];
  ctx.save();
  traceClosedPolygon(ctx, hairPts);
  const hGrad = ctx.createLinearGradient(-rx, -ry - 45, rx, -ry * 0.2);
  hGrad.addColorStop(0, "#543C30");
  hGrad.addColorStop(0.55, "#261B15");
  hGrad.addColorStop(1, "#18100D");
  ctx.fillStyle = hGrad;
  ctx.fill();
  ctx.restore();
  drawDynamicStroke(ctx, hairPts, {
    baseWidth: 9.2,
    minWidthRatio: 0.45,
    maxWidthRatio: 1.55,
    lightModulation: 0.55,
    color: ink,
    closed: true,
  });

  // INCRIMINATING WHITE FEATHER #1 sticking blatantly out of his tall brown hat/flat-top (visible from ALL 360°!)
  if (incriminatingFeathers) {
    const fBob = Math.sin(sec * 16) * 0.08;
    const fProjX = (0.42 * view.cosA - 0.1 * view.sinA) * rx;
    drawWhiteCartoonFeather2D(ctx, fProjX, -ry - 24, -1.12 + fBob, 1.18, ink);
  }

  ctx.restore();
}

function drawPranksterTurnaroundCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  props: PranksterTurnaround25DProps,
  view: TurnaroundView,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const { mode, modeProgress, incriminatingFeathers = false, sec } = props;
  const ink = DEFAULT_APPEARANCE.outfit.inkColor;
  const limbHi = DEFAULT_APPEARANCE.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const breath = 0.5 + 0.5 * Math.sin(sec * 3.8);
  const legH = 294;
  const torsoLen = 302;
  const armLen = 148;

  const crouch =
    mode === "sneak_glance" || mode === "stuff_feathers"
      ? 56
      : mode === "blow_feather"
        ? 30
        : mode === "snicker_trap"
          ? 14 + Math.abs(Math.sin(sec * 18)) * 14
          : 0;
  const leanLocal =
    mode === "stuff_feathers"
      ? 0.24
      : mode === "sneak_glance"
        ? 0.16
        : mode === "blow_feather"
          ? 0.18
          : mode === "busted_shock"
            ? -0.14
            : 0.04;
  const leanScreen = leanLocal * view.frontShift;
  const trembleX =
    mode === "busted_shock"
      ? Math.sin(sec * 48) * 11
      : mode === "terrified_line"
        ? Math.sin(sec * 36) * 5
        : 0;

  const sqY = 1 - crouch * 0.0014 + (breath - 0.5) * 0.02;
  const sqX = 1 / Math.sqrt(Math.max(0.7, sqY));

  const hip: Vec2 = { x: centerX + trembleX, y: groundY - (legH - crouch) * sqY };
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(leanScreen) * torsoLen * sqY,
    y: hip.y - Math.cos(leanScreen) * torsoLen * sqY,
  };

  const bean = buildPranksterBean360(hip, shoulder, leanScreen * 0.65, breath, sqX, view.frontShift);

  const lShProj = projectLocalXZ(-0.82, 0, view);
  const rShProj = projectLocalXZ(0.82, 0, view);
  const lHipProj = projectLocalXZ(-0.42, 0, view);
  const rHipProj = projectLocalXZ(0.42, 0, view);

  const leftShoulder = bean.toWorld(lShProj.screenX, 0.64);
  const rightShoulder = bean.toWorld(rShProj.screenX, 0.64);
  const leftHip = bean.toWorld(lHipProj.screenX, -0.78);
  const rightHip = bean.toWorld(rHipProj.screenX, -0.78);

  const strideWave = mode === "zip_back" ? Math.sin(modeProgress * Math.PI * 4) * 58 : 0;
  const lFootProj = projectLocalXZ(-50, -strideWave, view);
  const rFootProj = projectLocalXZ(54, strideWave, view);
  const leftFootTarget: Vec2 = { x: centerX + lFootProj.screenX, y: groundY };
  const rightFootTarget: Vec2 = { x: centerX + rFootProj.screenX, y: groundY };

  // Local 3D hand coordinates (x = left/right in front view, y = down from shoulder, z = forward!)
  let lLocal = { x: -108, y: 178, z: 22 };
  let rLocal = { x: 114, y: 176, z: 22 };

  if (mode === "terrified_line") {
    lLocal = { x: -98, y: 195, z: 18 };
    rLocal = { x: 98, y: 195, z: 18 };
  } else if (mode === "watching_smirk") {
    const rub = Math.sin(sec * 16) * 14;
    lLocal = { x: -24, y: 112 + rub, z: 105 };
    rLocal = { x: 24, y: 116 - rub, z: 105 };
  } else if (mode === "sneak_glance") {
    lLocal = { x: -55, y: 135, z: 135 };
    rLocal = { x: 45, y: 124 + Math.sin(sec * 9) * 8, z: 165 };
  } else if (mode === "stuff_feathers") {
    const cram = Math.sin(modeProgress * Math.PI * 7) * 42;
    lLocal = { x: -45, y: 132, z: 155 };
    rLocal = { x: 32, y: 96 - Math.abs(cram) * 0.35, z: 195 + cram };
  } else if (mode === "blow_feather") {
    const rel = Math.max(0, (modeProgress - 0.52) / 0.48);
    lLocal = { x: -108, y: 185, z: 22 };
    rLocal = { x: 26, y: -46 + rel * 18, z: 168 + rel * 28 };
  } else if (mode === "snicker_trap") {
    const ch = Math.sin(sec * 18) * 10;
    lLocal = { x: -95, y: 155 + ch * 0.5, z: 25 };
    rLocal = { x: 24, y: -32 + ch, z: 128 };
  } else if (mode === "busted_shock") {
    const sh = Math.sin(sec * 36) * 14;
    lLocal = { x: -165, y: -82 + sh, z: 45 };
    rLocal = { x: 165, y: -82 - sh, z: 45 };
  } else if (mode === "zip_back") {
    lLocal = { x: -135, y: 140, z: 28 };
    rLocal = { x: 130, y: 135, z: 28 };
  }

  const lHandProj = projectLocalXZ(lLocal.x, lLocal.z, view);
  const rHandProj = projectLocalXZ(rLocal.x, rLocal.z, view);
  const leftHandTarget: Vec2 = { x: shoulder.x + lHandProj.screenX, y: shoulder.y + lLocal.y };
  const rightHandTarget: Vec2 = { x: shoulder.x + rHandProj.screenX, y: shoulder.y + rLocal.y };

  const neckTop = bean.toWorld(0, 0.96);
  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(leanScreen) * 90,
    y: neckTop.y - 92,
  };
  const headTilt =
    mode === "sneak_glance"
      ? Math.sin(modeProgress * Math.PI * 2) * 0.14
      : leanScreen * 0.35;

  const legSegLen = legH * 0.58;
  const lArmFront = lShProj.depth * 95 + lHandProj.depth * 0.55 >= 0;
  const rArmFront = rShProj.depth * 95 + rHandProj.depth * 0.55 >= 0;

  const drawLeg = (side: "L" | "R") => {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = view.frontShift >= 0 ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 13.0, ink, limbHi);
    drawLineFoot360(ctx, end, side, 0, ink, view);
  };

  const drawLeftArm = () => {
    const vSide = visualArmSide("L", view);
    const { end } = drawLimb(ctx, leftShoulder, leftHandTarget, armLen, armLen, vSide === "L" ? 1 : -1, 12.6, ink, limbHi, vSide);
    drawDotHand(ctx, end, 19.0, DEFAULT_APPEARANCE);
  };

  const drawRightArm = () => {
    const vSide = visualArmSide("R", view);
    const { end } = drawLimb(ctx, rightShoulder, rightHandTarget, armLen, armLen, vSide === "L" ? 1 : -1, 12.6, ink, limbHi, vSide);

    // Handful of white feathers gripped during sneak_glance & stuff_feathers!
    if (mode === "sneak_glance" || (mode === "stuff_feathers" && modeProgress < 0.84)) {
      const bunchScale = mode === "stuff_feathers" ? Math.max(0.35, 1 - modeProgress * 0.72) : 1.0;
      const angles = [-0.55, -0.18, 0.16, 0.52, -0.82];
      for (let i = 0; i < angles.length; i++) {
        if (mode === "stuff_feathers" && i > Math.floor((1 - modeProgress) * 5.2)) continue;
        drawWhiteCartoonFeather2D(ctx, end.x + 4, end.y - 6, angles[i] + Math.sin(sec * 18 + i) * 0.08, 0.72 * bunchScale, ink);
      }
    }

    // Single loose bait feather held delicately before blow launch!
    if (mode === "blow_feather" && modeProgress < 0.56) {
      drawWhiteCartoonFeather2D(ctx, end.x + 2, end.y - 10, -1.05, 0.84, ink);
    }

    drawDotHand(ctx, end, 19.0, DEFAULT_APPEARANCE);
  };

  // LAYER 1: Legs & FAR Arms (behind torso!)
  drawLeg(view.farSide);
  drawLeg(view.nearSide);
  if (!lArmFront) drawLeftArm();
  if (!rArmFront) drawRightArm();

  // LAYER 2: Exact Original 2D Deluxe Military Dress Uniform (with 360° Front + Back Pocket Incriminating Feather!)
  drawMilitaryBeanOutfit360(ctx, bean, view, sec, DEFAULT_APPEARANCE, {
    incriminatingFeathers,
  });

  // LAYER 3: Tall Head + Flat-Top + Handlebar Mustache + Evil Smirk / Busted Shock!
  drawPranksterHead360(ctx, headCenter, headTilt, view, mode, modeProgress, sec, incriminatingFeathers);

  // LAYER 4: NEAR Foreground Arms
  if (lArmFront) drawLeftArm();
  if (rArmFront) drawRightArm();

  // Comical white puff curls blowing straight in the Prankster's 3D facing direction!
  if (mode === "blow_feather" && modeProgress >= 0.48 && modeProgress <= 0.96 && view.cosA > -0.3) {
    const bp = (modeProgress - 0.48) / 0.48;
    const alpha = Math.sin(bp * Math.PI);
    const dir = Math.abs(view.frontShift) > 0.15 ? Math.sign(view.frontShift) : 1;
    const mouthX = headCenter.x + view.frontShift * 82 + dir * 24;
    const mouthY = headCenter.y + 52;
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    for (const dy of [-14, 0, 14]) {
      const len = (36 + bp * 95) * dir;
      ctx.beginPath();
      ctx.moveTo(mouthX + bp * 24 * dir, mouthY + dy * 0.45);
      ctx.quadraticCurveTo(
        mouthX + bp * 24 * dir + len * 0.55,
        mouthY + dy * (1.2 + bp * 0.5),
        mouthX + bp * 24 * dir + len,
        mouthY + dy * (0.7 + bp * 0.9),
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Exact Original 2D Cartoon Prankster Soldier with Y-Axis Cylindrical Billboarding + True 360° Turnaround!
 */
export const PranksterTurnaround25D: React.FC<PranksterTurnaround25DProps> = (props) => {
  const { position, rotationY = 0, cameraPosition, worldHeight = 3.68 } = props;

  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 1152;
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

  if (ctx) {
    drawPranksterTurnaroundCanvas(ctx, canvas.width, canvas.height, props, view);
    texture.needsUpdate = true;
  }

  const aspect = 768 / 1152;
  const planeHeight = worldHeight / 0.72;
  const planeWidth = planeHeight * aspect;
  const groundNormFromBottom = 1 - 1368 / 1536;
  const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

  const floorY = getSupportFloorY(position[0], position[2]);
  const castShadow = computeCharacterDirectionalShadow(position, 1.62, 1.02, 0);
  const cosYaw = Math.cos(rotationY);
  const sinYaw = Math.sin(rotationY);

  return (
    <group name="PranksterTurnaroundRoot">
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
      <mesh position={[position[0], floorY + 0.001, position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.32, 0.7]} />
        <meshBasicMaterial
          map={getSharedContactShadowTexture()}
          transparent
          opacity={0.76}
          depthWrite={false}
        />
      </mesh>
      {[-0.17, 0.17].map((fx, idx) => (
        <mesh
          key={idx}
          position={[position[0] + fx * cosYaw, floorY + 0.002, position[2] - fx * sinYaw]}
          rotation={[-Math.PI / 2, 0, rotationY]}
        >
          <planeGeometry args={[0.28, 0.2]} />
          <meshBasicMaterial
            map={getTightContactAOTexture()}
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </mesh>
      ))}
      <group position={position} rotation={[0, view.billboardYaw, 0]}>
        <mesh position={[0, planeCenterY, 0]} renderOrder={4}>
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
      </group>
    </group>
  );
};
