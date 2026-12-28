import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  DEFAULT_APPEARANCE,
  drawDetailedMilitaryBeanOutfit,
  drawDotHand,
  drawLimb,
  drawLineFoot,
  type BeanGeometry,
} from "../character/drawCharacter";
import {
  drawDynamicStroke,
  sampleCubicBezier,
  sampleQuadBezier,
  traceClosedPolygon,
  type Vec2,
} from "../character/dynamicStroke";

export type PranksterMode =
  | "terrified_line"
  | "watching_smirk"
  | "sneak_glance"
  | "stuff_feathers"
  | "blow_feather"
  | "zip_back"
  | "snicker_trap"
  | "busted_shock";

export type PranksterSoldier25DProps = {
  position: [number, number, number];
  /** Matches Soldier #0's exact worldHeight (3.68) right behind the "1 MIN MAX!" sign */
  worldHeight?: number;
  facing?: number;
  mode: PranksterMode;
  /** 0..1 local progress inside current mode */
  modeProgress: number;
  /** Show 2 unmistakable incriminating white feathers sticking out of his hat/hair & chest pocket! */
  incriminatingFeathers?: boolean;
  sec: number;
};

/**
 * Exact tall_lanky BeanGeometry matching Soldier #0 in `SoldierQueue25D.tsx`.
 */
function buildPranksterBean(
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  facing: number,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 302;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;

  const beanCurve = spineBend + facing * 0.11;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 32,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 32,
  };

  const baseHalfW = (84 + breath * 4.5) * squashX;
  const baseHalfH = height * 0.55;

  const toWorld = (u: number, v: number): Vec2 => {
    const chestBroad = 1 + 0.08 * Math.exp(-((v - 0.52) ** 2) * 2.8);
    const topCapTaper = 1 - 0.07 * Math.max(0, v - 0.55);
    const hipCurve = 1 + 0.02 * Math.max(0, -v - 0.22);
    const waistShape = 1 - 0.09 * Math.exp(-((v + 0.16) ** 2) * 4.4);
    const curveShift = beanCurve * 26 * (1 - v * v);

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

function drawWhiteCartoonFeather(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  ink: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const shaft = sampleQuadBezier({ x: 0, y: 0 }, { x: 34, y: -10 }, { x: 84, y: -4 }, 14);
  drawDynamicStroke(ctx, shaft, { baseWidth: 4.0, color: ink });

  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(22, -6);
  ctx.quadraticCurveTo(54, -28, 94, -4);
  ctx.quadraticCurveTo(54, 18, 22, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(180, 218, 255, 0.5)";
  ctx.beginPath();
  ctx.moveTo(30, -2);
  ctx.quadraticCurveTo(58, 13, 86, -4);
  ctx.quadraticCurveTo(58, 2, 30, -2);
  ctx.fill();

  ctx.restore();
}

function drawPranksterHead(
  ctx: CanvasRenderingContext2D,
  headCenter: Vec2,
  headTilt: number,
  facing: number,
  mode: PranksterMode,
  modeProgress: number,
  sec: number,
  incriminatingFeathers = false,
): void {
  const ink = DEFAULT_APPEARANCE.outfit.inkColor;
  const rx = 94;
  const ry = 128;

  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);
  ctx.rotate(headTilt);

  // Exact Soldier #0 tall_oval head contour (with puffed cheeks right before blowing bait feather!)
  const puff =
    mode === "blow_feather"
      ? Math.sin(Math.min(1, modeProgress / 0.65) * Math.PI) * (modeProgress < 0.65 ? 1 : 0.35)
      : 0;
  const headPts: Vec2[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cheekFullness =
      1 + (0.04 + puff * 0.24) * Math.max(0, sa) - 0.04 * Math.cos(2 * a);
    const squircle = 1 + 0.02 * Math.sin(2 * a) ** 2;
    const wave = 0.022 * Math.sin(2 * a + 0.4) + facing * 0.045 * ca * Math.max(0, sa + 0.3);
    headPts.push({
      x: ca * rx * (cheekFullness * squircle + wave),
      y: sa * ry * squircle,
    });
  }

  const faceX = facing * rx * 0.26;
  const faceY = 8;
  const persp = 1 - Math.abs(facing) * 0.12;

  // 1. Porcelain skin fill + shading + rosy blush
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  const skinGrad = ctx.createRadialGradient(-rx * 0.28, -ry * 0.34, rx * 0.12, 0, 0, ry * 1.24);
  skinGrad.addColorStop(0, "#FFFFFF");
  skinGrad.addColorStop(0.66, "#FFFDF9");
  skinGrad.addColorStop(1, "#EAE0D9");
  ctx.fillStyle = skinGrad;
  ctx.fill();

  ctx.clip();
  ctx.fillStyle = "rgba(180, 165, 168, 0.22)";
  ctx.beginPath();
  ctx.ellipse(rx * 0.45, ry * 0.48, rx * 0.9, ry * 0.78, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Blush intensifies slightly when puffing cheeks to blow!
  ctx.fillStyle = "#FF92A5";
  ctx.globalAlpha = 0.22 + puff * 0.32;
  ctx.beginPath();
  ctx.ellipse(faceX - 46 * persp, faceY + 28, 22 + puff * 8, 14 + puff * 5, 0, 0, Math.PI * 2);
  ctx.ellipse(faceX + 46 * persp, faceY + 28, 22 + puff * 8, 14 + puff * 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Bold calligraphic head contour
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 12.6,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.74,
    lightModulation: 0.66,
    color: ink,
    closed: true,
  });

  // 3. Expressive Scheming Eyes + Wicked Mischievous Brows!
  const eyeSpacing = 33 * persp;
  const eyeY = faceY - 6;

  // Shifty left/right glancing gaze during sneak_glance
  let gazeX = facing * 0.45;
  let gazeY = 0.1;
  if (mode === "sneak_glance") {
    gazeX = modeProgress < 0.45 ? -0.95 : 0.95;
    gazeY = -0.05;
  } else if (mode === "stuff_feathers") {
    gazeX = 0.75;
    gazeY = 0.45;
  } else if (mode === "blow_feather") {
    gazeX = 0.82;
    gazeY = 0.08;
  } else if (mode === "watching_smirk") {
    gazeX = 0.78;
    gazeY = 0.14;
  }

  const isTerrified = mode === "terrified_line";
  const isBusted = mode === "busted_shock";
  const lidDroop = isTerrified || isBusted ? 0 : mode === "blow_feather" ? 0.28 : 0.46;

  for (const side of [-1, 1] as const) {
    const depthShrink = 1 - (side * facing < 0 ? Math.abs(facing) * 0.16 : 0);
    const ex = faceX + side * eyeSpacing;
    const ey = eyeY;

    if (isBusted) {
      // Huge cartoon white shocked eyes with tiny trembling pinprick pupils!
      ctx.save();
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 22 * depthShrink, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const jitX = Math.sin(sec * 42 + side) * 2.2;
      const jitY = Math.cos(sec * 36) * 1.8;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(ex + 6 + jitX, ey + jitY, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const eyeRx = (isTerrified ? 15 : 13.4) * depthShrink;
      const eyeRy = isTerrified ? 21 : 17.6;
      const gx = gazeX * 5.8;
      const gy = gazeY * 4.2;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx, eyeRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();

      // Catchlights
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(
        ex + gx * 0.6 - eyeRx * 0.28,
        ey + gy * 0.6 - eyeRy * 0.3,
        eyeRx * 0.34,
        eyeRy * 0.26,
        -0.3,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Sly mischievous half-lids!
      if (lidDroop > 0.05) {
        const lidY = ey - eyeRy + eyeRy * 1.42 * lidDroop;
        const slant = side * 4.2; // mischievous inner-down sly lid angle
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

        const lidLine = sampleQuadBezier(
          { x: ex - eyeRx - 3, y: lidY + slant },
          { x: ex, y: lidY },
          { x: ex + eyeRx + 3, y: lidY - slant },
          12,
        );
        drawDynamicStroke(ctx, lidLine, { baseWidth: 4.5, color: ink });
      }
      ctx.restore();
    }

    // Sly asymmetrical mischievous eyebrows (or launched sky-high in panicked shock!)
    const bx = faceX + side * eyeSpacing;
    const by = eyeY - 26 - (isBusted ? 18 : isTerrified ? 10 : side === 1 ? 5 : -2);
    const tiltDelta = isBusted ? -10 * side : isTerrified ? -7 * side : 8.5 * side;
    const bPts = sampleQuadBezier(
      { x: bx - 16 * depthShrink, y: by - tiltDelta * 0.5 },
      { x: bx, y: by - 6 },
      { x: bx + 16 * depthShrink, y: by + tiltDelta * 0.5 },
      14,
    );
    drawDynamicStroke(ctx, bPts, {
      baseWidth: 5.8,
      taper: (t) => 0.5 + 0.72 * Math.sin(t * Math.PI),
      color: ink,
    });
  }

  // 4. Signature Soldier #0 Handlebar Mustache (droops in horror when busted!)
  const my = faceY + 34;
  const w = 48 * persp;
  const curlUp = isBusted ? 14 : isTerrified ? 6 : -10;
  const mPts = [
    ...sampleQuadBezier(
      { x: faceX, y: my - 16 },
      { x: faceX + w * 0.65, y: my - 24 },
      { x: faceX + w, y: my - 4 + curlUp },
      12,
    ),
    ...sampleQuadBezier(
      { x: faceX + w, y: my - 4 + curlUp },
      { x: faceX + w * 0.45, y: my + 6 },
      { x: faceX, y: my - 4 },
      12,
    ),
    ...sampleQuadBezier(
      { x: faceX, y: my - 4 },
      { x: faceX - w * 0.45, y: my + 6 },
      { x: faceX - w, y: my - 4 + curlUp },
      12,
    ),
    ...sampleQuadBezier(
      { x: faceX - w, y: my - 4 + curlUp },
      { x: faceX - w * 0.65, y: my - 24 },
      { x: faceX, y: my - 16 },
      12,
    ),
  ];
  ctx.save();
  traceClosedPolygon(ctx, mPts);
  ctx.fillStyle = "#261B15";
  ctx.fill();
  ctx.restore();
  drawDynamicStroke(ctx, mPts, { baseWidth: 4.8, color: ink, closed: true });

  // 5. Mouth: Busted Jaw-Drop / Terrified wavy line / Wide Wicked Grin / Pursed "PFFFT" Blow O-Mouth!
  const mx = faceX + facing * 3;
  if (isBusted) {
    // Huge dropped jaw O-gasp in sheer shock + frantic flying panic sweat drops!
    const oRx = 28 * persp;
    const oRy = 40;
    ctx.save();
    ctx.fillStyle = "#5B2336";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.ellipse(mx, my + 24, oRx, oRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Panic tongue inside dropped jaw
    ctx.fillStyle = "#F06E85";
    ctx.beginPath();
    ctx.ellipse(mx, my + 42, oRx * 0.65, oRy * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Multiple frantic blue sweat drops shooting off BOTH temples!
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
  } else if (isTerrified) {
    const waveY = Math.sin(sec * 20) * 3;
    const mLine = sampleCubicBezier(
      { x: mx - 20, y: my + 12 },
      { x: mx - 6, y: my + 5 + waveY },
      { x: mx + 6, y: my + 19 - waveY },
      { x: mx + 20, y: my + 11 },
      16,
    );
    drawDynamicStroke(ctx, mLine, { baseWidth: 5.0, color: ink });
  } else if (mode === "blow_feather" && modeProgress > 0.2) {
    // Pursed tiny whistling/blowing O-lips!
    ctx.save();
    ctx.fillStyle = "#5B2336";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.ellipse(mx + 6, my + 14, 9.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    // Wicked mischievous curled cartoon smirk with gleaming toothy grin!
    const grinW = 34 * persp;
    const topLip = sampleCubicBezier(
      { x: mx - grinW * 0.85, y: my + 8 },
      { x: mx - grinW * 0.1, y: my + 16 },
      { x: mx + grinW * 0.55, y: my + 14 },
      { x: mx + grinW * 1.15, y: my - 4 },
      18,
    );
    const botLip = sampleQuadBezier(
      { x: mx + grinW * 1.15, y: my - 4 },
      { x: mx + grinW * 0.25, y: my + 34 },
      { x: mx - grinW * 0.85, y: my + 8 },
      18,
    );
    const grinPoly = [...topLip, ...botLip.slice(1)];
    ctx.save();
    traceClosedPolygon(ctx, grinPoly);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, grinPoly, { baseWidth: 4.8, color: ink, closed: true });
  }

  // 6. Signature Soldier #0 Tall Dark-Brown Flat-Top Silhouette!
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

  // INCRIMINATING WHITE FEATHER #1 blatantly sticking out of the Prankster's tall brown hat/hair!
  if (incriminatingFeathers) {
    const fBob = Math.sin(sec * 16) * 0.08;
    drawWhiteCartoonFeather(ctx, rx * 0.42, -ry - 24, -1.12 + fBob, 1.18, ink);
  }

  ctx.restore();
}

function drawPranksterCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  props: PranksterSoldier25DProps,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const { facing = 0.65, mode, modeProgress, incriminatingFeathers = false, sec } = props;
  const ink = DEFAULT_APPEARANCE.outfit.inkColor;
  const limbHi = DEFAULT_APPEARANCE.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const breath = 0.5 + 0.5 * Math.sin(sec * 3.8);
  const legH = 294;
  const torsoLen = 302;
  const armLen = 148;

  // Sneaky crouch & lean forward over the wooden prep table (or snicker shoulder-bounce / busted recoil!)
  const crouch =
    mode === "sneak_glance" || mode === "stuff_feathers"
      ? 56
      : mode === "blow_feather"
        ? 30
        : mode === "snicker_trap"
          ? 14 + Math.abs(Math.sin(sec * 18)) * 14
          : 0;
  const leanFwd =
    mode === "stuff_feathers"
      ? 0.24
      : mode === "sneak_glance"
        ? 0.16
        : mode === "blow_feather"
          ? 0.18
          : mode === "busted_shock"
            ? -0.18
            : mode === "zip_back"
              ? -0.22
              : 0.04;
  const trembleX =
    mode === "busted_shock"
      ? Math.sin(sec * 48) * 11
      : mode === "terrified_line"
        ? Math.sin(sec * 36) * 5
        : 0;

  const sqY = 1 - crouch * 0.0014 + (breath - 0.5) * 0.02;
  const sqX = 1 / Math.sqrt(Math.max(0.7, sqY));

  const hip: Vec2 = {
    x: centerX + trembleX,
    y: groundY - (legH - crouch) * sqY,
  };
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(leanFwd) * torsoLen * sqY,
    y: hip.y - Math.cos(leanFwd) * torsoLen * sqY,
  };

  const bean = buildPranksterBean(hip, shoulder, leanFwd * 0.7, breath, sqX, facing);
  const leftHip = bean.toWorld(-0.42, -0.78);
  const rightHip = bean.toWorld(0.42, -0.78);
  const leftShoulder = bean.toWorld(-0.82, 0.64);
  const rightShoulder = bean.toWorld(0.82, 0.64);

  const strideWave = mode === "zip_back" ? Math.sin(modeProgress * Math.PI * 4) * 58 : 0;
  const leftFootTarget: Vec2 = { x: centerX - 50 - strideWave, y: groundY };
  const rightFootTarget: Vec2 = { x: centerX + 54 + strideWave, y: groundY };

  // Dynamic Hand Targets per prank mode!
  let leftHandTarget: Vec2 = { x: shoulder.x - 108, y: shoulder.y + 178 };
  let rightHandTarget: Vec2 = { x: shoulder.x + 114, y: shoulder.y + 176 };
  let armsInFront = false;

  if (mode === "terrified_line") {
    // Stiff at terrified attention!
    leftHandTarget = { x: shoulder.x - 98, y: shoulder.y + 195 };
    rightHandTarget = { x: shoulder.x + 98, y: shoulder.y + 195 };
  } else if (mode === "watching_smirk") {
    // Rubbing gloved hands together devilishly as Pip sniffles past!
    armsInFront = true;
    const rub = Math.sin(sec * 16) * 14;
    leftHandTarget = { x: shoulder.x + 36, y: shoulder.y + 112 + rub };
    rightHandTarget = { x: shoulder.x + 76, y: shoulder.y + 116 - rub };
  } else if (mode === "sneak_glance") {
    // Holding a plump bunch of white feathers low near chest while looking around slyly!
    armsInFront = true;
    leftHandTarget = { x: shoulder.x + 88, y: shoulder.y + 135 };
    rightHandTarget = { x: shoulder.x + 158, y: shoulder.y + 124 + Math.sin(sec * 9) * 8 };
  } else if (mode === "stuff_feathers") {
    // Rapid energetic cramming motion shoving white feathers DIRECTLY into the red hairdryer nozzle!
    armsInFront = true;
    const cramPulse = Math.sin(modeProgress * Math.PI * 7);
    leftHandTarget = { x: shoulder.x + 124, y: shoulder.y + 132 };
    rightHandTarget = {
      x: shoulder.x + 176 + cramPulse * 38,
      y: shoulder.y + 92 - Math.abs(cramPulse) * 14,
    };
  } else if (mode === "blow_feather") {
    // Holds ONE single white bait feather delicately up near his pursed lips and blows it right!
    armsInFront = true;
    leftHandTarget = { x: shoulder.x - 108, y: shoulder.y + 185 };
    const blowRelease = Math.max(0, (modeProgress - 0.52) / 0.48);
    rightHandTarget = {
      x: shoulder.x + 148 + blowRelease * 28,
      y: shoulder.y - 46 + blowRelease * 18,
    };
  } else if (mode === "snicker_trap") {
    // Suppressed sly snicker covering mouth with right gloved hand as Pip grabs the sabotaged red hairdryer!
    armsInFront = true;
    const chuckle = Math.sin(sec * 18) * 10;
    leftHandTarget = { x: shoulder.x - 95, y: shoulder.y + 155 + chuckle * 0.5 };
    rightHandTarget = { x: shoulder.x + 56, y: shoulder.y - 32 + chuckle };
  } else if (mode === "busted_shock") {
    // Both white gloved hands thrown high up in total busted panic!
    armsInFront = true;
    const shake = Math.sin(sec * 36) * 14;
    leftHandTarget = { x: shoulder.x - 165, y: shoulder.y - 82 + shake };
    rightHandTarget = { x: shoulder.x + 165, y: shoulder.y - 82 - shake };
  } else if (mode === "zip_back") {
    armsInFront = false;
    leftHandTarget = { x: shoulder.x - 140, y: shoulder.y + 140 };
    rightHandTarget = { x: shoulder.x + 130, y: shoulder.y + 135 };
  }

  const neckTop = bean.toWorld(0, 0.96);
  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(leanFwd) * 90,
    y: neckTop.y - 92,
  };
  const headTilt =
    mode === "sneak_glance"
      ? Math.sin(modeProgress * Math.PI * 2) * 0.14
      : mode === "blow_feather"
        ? 0.08
        : leanFwd * 0.35;

  const legSegLen = legH * 0.58;
  const facingRight = facing >= 0;

  // LAYER 1: Legs + Back arm
  for (const side of (facingRight ? ["L", "R"] : ["R", "L"]) as Array<"L" | "R">) {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = facingRight ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 13.0, ink, limbHi);
    drawLineFoot(ctx, end, facing, 0, ink);
  }

  if (!armsInFront) {
    const { end } = drawLimb(
      ctx,
      leftShoulder,
      leftHandTarget,
      armLen,
      armLen,
      1,
      12.6,
      ink,
      limbHi,
      "L",
    );
    drawDotHand(ctx, end, 19.0, DEFAULT_APPEARANCE);
  }

  // LAYER 2: Exact Pip/Queue Deluxe Military Dress Uniform!
  drawDetailedMilitaryBeanOutfit(ctx, bean, facing, sec, DEFAULT_APPEARANCE);

  // INCRIMINATING WHITE FEATHER #2 blatantly sticking out of the Prankster's chest pocket!
  if (incriminatingFeathers) {
    const pocketPt = bean.toWorld(facing * 0.24 - 0.42, 0.28);
    drawWhiteCartoonFeather(
      ctx,
      pocketPt.x - 4,
      pocketPt.y + 6,
      -2.05 + Math.sin(sec * 18) * 0.07,
      1.12,
      ink,
    );
  }

  // LAYER 3: Soldier #0 Tall Head + Flat-Top + Handlebar Mustache + Evil Smirk / Busted Shock!
  drawPranksterHead(
    ctx,
    headCenter,
    headTilt,
    facing,
    mode,
    modeProgress,
    sec,
    incriminatingFeathers,
  );

  // LAYER 4: Foreground Arms + White Feather Props + Comical "PFFFT" Breath Puff Curls!
  if (armsInFront) {
    const { end: lEnd } = drawLimb(
      ctx,
      leftShoulder,
      leftHandTarget,
      armLen,
      armLen,
      1,
      12.6,
      ink,
      limbHi,
      "L",
    );
    drawDotHand(ctx, lEnd, 19.0, DEFAULT_APPEARANCE);
  }

  const { end: rEnd } = drawLimb(
    ctx,
    rightShoulder,
    rightHandTarget,
    armLen,
    armLen,
    -1,
    12.6,
    ink,
    limbHi,
    "R",
  );

  // Handful of white feathers gripped during sneak_glance and stuff_feathers!
  if (mode === "sneak_glance" || (mode === "stuff_feathers" && modeProgress < 0.82)) {
    const bunchScale = mode === "stuff_feathers" ? Math.max(0.35, 1 - modeProgress * 0.72) : 1.0;
    const angles = [-0.55, -0.18, 0.16, 0.52, -0.82];
    for (let i = 0; i < angles.length; i++) {
      if (mode === "stuff_feathers" && i > Math.floor((1 - modeProgress) * 5.2)) continue;
      drawWhiteCartoonFeather(
        ctx,
        rEnd.x + 4,
        rEnd.y - 6,
        angles[i] + Math.sin(sec * 18 + i) * 0.08,
        0.72 * bunchScale,
        ink,
      );
    }
  }

  // Single loose bait feather held delicately right in front of his mouth before blow launch!
  if (mode === "blow_feather" && modeProgress < 0.56) {
    drawWhiteCartoonFeather(ctx, rEnd.x + 2, rEnd.y - 10, -1.05, 0.84, ink);
  }

  drawDotHand(ctx, rEnd, 19.0, DEFAULT_APPEARANCE);

  // Cute comic airy white puff-curl lines shooting from pursed lips on "pffft!" (modeProgress 0.48..0.95)!
  if (mode === "blow_feather" && modeProgress >= 0.48 && modeProgress <= 0.96) {
    const bp = (modeProgress - 0.48) / 0.48;
    const alpha = Math.sin(bp * Math.PI);
    const mouthX = headCenter.x + facing * 34 + 30;
    const mouthY = headCenter.y + 52;
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    for (const dy of [-14, 0, 14]) {
      const len = 36 + bp * 95;
      ctx.beginPath();
      ctx.moveTo(mouthX + bp * 24, mouthY + dy * 0.45);
      ctx.quadraticCurveTo(
        mouthX + bp * 24 + len * 0.55,
        mouthY + dy * (1.2 + bp * 0.5),
        mouthX + bp * 24 + len,
        mouthY + dy * (0.7 + bp * 0.9),
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export const PranksterSoldier25D: React.FC<PranksterSoldier25DProps> = (props) => {
  const { position, worldHeight = 3.68 } = props;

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

  const shadowTex = useMemo(() => {
    const sc = document.createElement("canvas");
    sc.width = 128;
    sc.height = 128;
    const sctx = sc.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, "rgba(22, 42, 20, 0.38)");
      grad.addColorStop(0.6, "rgba(22, 42, 20, 0.14)");
      grad.addColorStop(1, "rgba(22, 42, 20, 0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(sc);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
      shadowTex.dispose();
    };
  }, [texture, shadowTex]);

  if (ctx) {
    drawPranksterCanvas(ctx, canvas.width, canvas.height, props);
    texture.needsUpdate = true;
  }

  const aspect = 768 / 1152;
  const planeHeight = worldHeight / 0.72;
  const planeWidth = planeHeight * aspect;
  const groundNormFromBottom = 1 - 1368 / 1536;
  const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

  return (
    <group position={position}>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.28, 0.6]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.8} depthWrite={false} />
      </mesh>
      <mesh position={[0, planeCenterY, 0]} renderOrder={4}>
        <planeGeometry args={[planeWidth, planeHeight]} />
        <meshBasicMaterial
          map={texture}
          transparent
          alphaTest={0.02}
          toneMapped={false}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};
