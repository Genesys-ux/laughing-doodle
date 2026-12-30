import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  DEFAULT_APPEARANCE,
  drawDotHand,
  drawGlossyBrassButton,
  drawLimb,
  type BeanGeometry,
  type CharacterAppearance,
} from "../character/drawCharacter";
import {
  drawDynamicStroke,
  sampleCubicBezier,
  sampleQuadBezier,
  traceClosedPolygon,
  type Vec2,
} from "../character/dynamicStroke";
import type { GeneralMood } from "../hook_v1/General25D";
import {
  applySubtleTentLampReflection,
  computeCharacterDirectionalShadow,
  computeTurnaroundView,
  drawLineFoot360,
  drawOfficerCap360,
  getDirectionalCastShadowTexture,
  getSharedContactShadowTexture,
  getSupportFloorY,
  getTightContactAOTexture,
  projectLocalXZ,
  visualArmSide,
  type TurnaroundView,
} from "./turnaroundMath";

export type GeneralTurnaround25DProps = {
  position: [number, number, number];
  rotationY?: number;
  cameraPosition: [number, number, number];
  worldHeight?: number;
  stridePhase?: number;
  walkAmount?: number;
  slamAmount?: number;
  talkOpen?: number;
  fury?: number;
  mood?: GeneralMood;
  blink?: number;
  headNod?: number;
  sec: number;
};

const GENERAL_APPEARANCE: CharacterAppearance = {
  ...DEFAULT_APPEARANCE,
  outfit: {
    ...DEFAULT_APPEARANCE.outfit,
    primary: "#2F4429",
    primaryLit: "#4A6641",
    primaryShadow: "#1D2C19",
    primaryDeep: "#101B0D",
    glossHighlight: "#A8C994",
    rimLight: "#82B56E",
    accent: "#F8F1E1",
    tieColor: "#1A2218",
    detail: "#F5C449",
    beltColor: "#2C1B14",
    hairBase: "#2C2B33",
    hairHighlight: "#5C5B69",
    inkColor: "#1A1526",
  },
};

function buildGeneralBeanTorso360(
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  frontShift: number,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 286;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;

  const beanCurve = spineBend + frontShift * 0.08;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 32,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 32,
  };

  const profileSlim = 1 - 0.09 * Math.abs(frontShift);
  const baseHalfW = (128 + breath * 7) * squashX * profileSlim;
  const baseHalfH = height * 0.56;

  const toWorld = (u: number, v: number): Vec2 => {
    const chestBroad = 1 + 0.25 * Math.exp(-((v - 0.55) ** 2) * 2.6);
    const topCapTaper = 1 - 0.05 * Math.max(0, v - 0.62);
    const hipCurve = 1 + 0.08 * Math.max(0, -v - 0.28);
    const waistCinch = 1 - 0.16 * Math.exp(-((v + 0.16) ** 2) * 4.5);
    const curveShift = beanCurve * 24 * (1 - v * v);
    const localRight =
      u * baseHalfW * chestBroad * topCapTaper * hipCurve * waistCinch + curveShift;
    const localUp = v * baseHalfH;
    return {
      x: spineMid.x + rx * localRight + ux * localUp,
      y: spineMid.y + ry * localRight + uy * localUp,
    };
  };

  const outline: Vec2[] = [];
  for (let i = 0; i < 76; i++) {
    const a = (i / 76) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const v = -sa;
    const squircle = 1 + 0.11 * Math.sin(2 * a) ** 2;
    outline.push(toWorld(ca * squircle, v));
  }
  return { outline, spineMid, toWorld };
}

function drawGeneralCoat360(
  ctx: CanvasRenderingContext2D,
  bean: BeanGeometry,
  view: TurnaroundView,
  sec: number,
  appearance: CharacterAppearance,
): void {
  const { outline, toWorld } = bean;
  const { outfit } = appearance;
  const ink = outfit.inkColor;
  const fx = view.horizForeshorten;
  const frontU = view.frontShift * 0.72;
  const backU = view.backShift * 0.72;

  ctx.save();
  traceClosedPolygon(ctx, outline);
  ctx.clip();

  // 1. Rich dark-olive commander greatcoat gradient (exact original General25D style!)
  const topLeft = toWorld(-1, 1);
  const botRight = toWorld(1, -1);
  const coatGrad = ctx.createLinearGradient(topLeft.x, topLeft.y, botRight.x, botRight.y);
  coatGrad.addColorStop(0, outfit.primaryLit);
  coatGrad.addColorStop(0.42, outfit.primary);
  coatGrad.addColorStop(0.8, outfit.primaryShadow);
  coatGrad.addColorStop(1, outfit.primaryDeep);
  ctx.fillStyle = coatGrad;
  ctx.fill();

  const shCenter = toWorld(0.66, -0.06);
  ctx.fillStyle = outfit.primaryDeep;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.ellipse(shCenter.x, shCenter.y, 115, 190, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // ==================== A. FRONT GENERAL COAT DETAILS (cosA > -0.15) ====================
  if (view.frontAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;

    // Ivory shirt V + dark tie
    const vL = toWorld(frontU - 0.34 * fx, 0.96);
    const vR = toWorld(frontU + 0.34 * fx, 0.96);
    const vBot = toWorld(frontU, 0.46);
    ctx.beginPath();
    ctx.moveTo(vL.x, vL.y);
    ctx.lineTo(vR.x, vR.y);
    ctx.lineTo(vBot.x, vBot.y);
    ctx.closePath();
    ctx.fillStyle = outfit.accent;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = ink;
    ctx.stroke();

    const tieTop = toWorld(frontU, 0.9);
    const tieL = toWorld(frontU - 0.08 * fx, 0.62);
    const tieR = toWorld(frontU + 0.08 * fx, 0.62);
    ctx.beginPath();
    ctx.moveTo(tieTop.x - 10 * fx, tieTop.y);
    ctx.lineTo(tieTop.x + 10 * fx, tieTop.y);
    ctx.lineTo(tieR.x, tieR.y);
    ctx.lineTo(vBot.x, vBot.y);
    ctx.lineTo(tieL.x, tieL.y);
    ctx.closePath();
    ctx.fillStyle = outfit.tieColor;
    ctx.fill();
    ctx.stroke();

    // Broad lapels + crimson commander collar tabs + gold stars
    for (const side of [-1, 1] as const) {
      const lpTop = toWorld(frontU + side * 0.34 * fx, 0.96);
      const lpOut = toWorld(frontU + side * 0.62 * fx, 0.72);
      const lpNotch = toWorld(frontU + side * 0.46 * fx, 0.56);
      ctx.beginPath();
      ctx.moveTo(lpTop.x, lpTop.y);
      ctx.lineTo(lpOut.x, lpOut.y);
      ctx.lineTo(lpNotch.x, lpNotch.y);
      ctx.lineTo(vBot.x, vBot.y);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? "#425E3A" : "#273A22";
      ctx.fill();
      drawDynamicStroke(ctx, [lpTop, lpOut, lpNotch, vBot], { baseWidth: 4.5, color: ink });

      const tabPt = toWorld(frontU + side * 0.4 * fx, 0.74);
      ctx.save();
      ctx.translate(tabPt.x, tabPt.y);
      ctx.scale(Math.max(0.45, fx), 1);
      ctx.rotate(side * 0.28);
      ctx.fillStyle = "#B8293D";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-12, -7, 24, 14, 3);
      ctx.fill();
      ctx.stroke();
      drawGlossyBrassButton(ctx, 0, 0, 4.0, ink);
      ctx.restore();
    }

    // Diagonal Sam Browne cross-belt across front chest!
    const sbTop = toWorld(frontU - 0.76 * fx, 0.86);
    const sbBot = toWorld(frontU + 0.68 * fx, -0.26);
    drawDynamicStroke(ctx, [sbTop, sbBot], { baseWidth: 22, lightModulation: 0, color: ink });
    drawDynamicStroke(ctx, [sbTop, sbBot], { baseWidth: 15, lightModulation: 0, color: "#3A2219" });

    // Double-loop braided gold aiguillette!
    for (const depth of [0, 1]) {
      const cordPts = sampleCubicBezier(
        toWorld(frontU + 0.8 * fx, 0.82),
        toWorld(frontU + 0.68 * fx, 0.48 - depth * 0.16),
        toWorld(frontU + 0.36 * fx, 0.42 - depth * 0.18),
        toWorld(frontU + 0.12 * fx, 0.56 - depth * 0.08),
        16,
      );
      drawDynamicStroke(ctx, cordPts, { baseWidth: 10.0, lightModulation: 0.15, color: ink });
      drawDynamicStroke(ctx, cordPts, { baseWidth: 6.2, lightModulation: 0.1, color: "#F5C449" });
    }

    // Massive 3-row decorated general medal rack + 3 dangling gold medals!
    const medalU = frontU + 0.44 * fx;
    const rows = [
      { topV: 0.52, botV: 0.45, colors: ["#E04556", "#FFD55A", "#2C6EE8", "#E04556"] },
      { topV: 0.45, botV: 0.38, colors: ["#2E9E6E", "#FFF7E6", "#D94052", "#FFD55A"] },
      { topV: 0.38, botV: 0.31, colors: ["#4080F5", "#E04556", "#5CE6A0", "#2C6EE8"] },
    ];
    for (const row of rows) {
      const n = row.colors.length;
      for (let i = 0; i < n; i++) {
        const u0 = medalU + (-0.3 + (i * 0.6) / n) * fx;
        const u1 = u0 + (0.6 / n) * fx;
        const p0 = toWorld(u0, row.topV);
        const p1 = toWorld(u1, row.topV);
        const p2 = toWorld(u1, row.botV);
        const p3 = toWorld(u0, row.botV);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = row.colors[i];
        ctx.fill();
      }
    }
    const rTL = toWorld(medalU - 0.3 * fx, 0.52);
    const rTR = toWorld(medalU + 0.3 * fx, 0.52);
    const rBR = toWorld(medalU + 0.3 * fx, 0.31);
    const rBL = toWorld(medalU - 0.3 * fx, 0.31);
    ctx.beginPath();
    ctx.moveTo(rTL.x, rTL.y);
    ctx.lineTo(rTR.x, rTR.y);
    ctx.lineTo(rBR.x, rBR.y);
    ctx.lineTo(rBL.x, rBL.y);
    ctx.closePath();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = ink;
    ctx.stroke();

    for (const m of [
      { du: -0.18, ribbon: "#D9384A", star: true },
      { du: 0, ribbon: "#2E6CE6", star: false },
      { du: 0.18, ribbon: "#2E9E6E", star: true },
    ]) {
      const rt = toWorld(medalU + m.du * fx, 0.31);
      const mp = toWorld(medalU + m.du * fx, 0.19);
      ctx.fillStyle = m.ribbon;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.fillRect(rt.x - 5 * fx, rt.y, 10 * fx, mp.y - rt.y - 5);
      ctx.strokeRect(rt.x - 5 * fx, rt.y, 10 * fx, mp.y - rt.y - 5);
      drawGlossyBrassButton(ctx, mp.x, mp.y, (m.star ? 10 : 8.8) * Math.max(0.5, fx), ink);
    }

    // Double-breasted brass buttons
    for (const bv of [0.32, 0.06, -0.48, -0.74]) {
      for (const side of [-0.14, 0.14]) {
        const bp = toWorld(frontU + side * fx, bv);
        drawGlossyBrassButton(ctx, bp.x, bp.y, 7.2 * Math.max(0.5, fx), ink);
      }
    }

    ctx.restore();
  }

  // ==================== B. BACK GENERAL COAT DETAILS (cosA < 0.15) ====================
  if (view.backAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.backAlpha;

    // Back high crimson-trimmed commander collar rim
    const cL = toWorld(backU - 0.56 * fx, 0.88);
    const cM = toWorld(backU, 0.82);
    const cR = toWorld(backU + 0.56 * fx, 0.88);
    drawDynamicStroke(ctx, sampleQuadBezier(cL, cM, cR, 14), { baseWidth: 9, color: "#B8293D" });
    drawDynamicStroke(ctx, sampleQuadBezier(cL, cM, cR, 14), { baseWidth: 4, color: ink });

    // Back diagonal Sam Browne cross-belt crossing OPPOSITE diagonal across his broad back!
    const sbBackTop = toWorld(backU + 0.72 * fx, 0.86);
    const sbBackBot = toWorld(backU - 0.68 * fx, -0.26);
    drawDynamicStroke(ctx, [sbBackTop, sbBackBot], { baseWidth: 22, lightModulation: 0, color: ink });
    drawDynamicStroke(ctx, [sbBackTop, sbBackBot], { baseWidth: 15, lightModulation: 0, color: "#3A2219" });

    // Center tailored coat back seam + rear vent
    const backSeam = sampleQuadBezier(
      toWorld(backU, 0.82),
      toWorld(backU, 0.02),
      toWorld(backU * 0.94, -0.96),
      16,
    );
    drawDynamicStroke(ctx, backSeam, { baseWidth: 4.6, color: ink });

    ctx.restore();
  }

  // ==================== C. 360° HEAVY LEATHER SAM BROWNE WAIST BELT ====================
  const beltTopL = toWorld(-1.12, -0.14);
  const beltTopM = toWorld(0, -0.21);
  const beltTopR = toWorld(1.12, -0.14);
  const beltBotL = toWorld(-1.12, -0.35);
  const beltBotM = toWorld(0, -0.42);
  const beltBotR = toWorld(1.12, -0.35);
  ctx.beginPath();
  ctx.moveTo(beltTopL.x, beltTopL.y);
  ctx.quadraticCurveTo(beltTopM.x, beltTopM.y, beltTopR.x, beltTopR.y);
  ctx.lineTo(beltBotR.x, beltBotR.y);
  ctx.quadraticCurveTo(beltBotM.x, beltBotM.y, beltBotL.x, beltBotL.y);
  ctx.closePath();
  ctx.fillStyle = "#2C1B14";
  ctx.fill();
  drawDynamicStroke(ctx, sampleQuadBezier(beltTopL, beltTopM, beltTopR, 16), { baseWidth: 4.2, color: ink });
  drawDynamicStroke(ctx, sampleQuadBezier(beltBotL, beltBotM, beltBotR, 16), { baseWidth: 4.6, color: ink });

  if (view.frontAlpha > 0.01) {
    const bCenter = toWorld(frontU, -0.31);
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;
    ctx.translate(bCenter.x, bCenter.y);
    ctx.scale(Math.max(0.32, fx), 1);
    const bGrad = ctx.createLinearGradient(-28, -20, 28, 20);
    bGrad.addColorStop(0, "#A86612");
    bGrad.addColorStop(0.32, "#FFF4B8");
    bGrad.addColorStop(0.55, "#F2B632");
    bGrad.addColorStop(1, "#784407");
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.roundRect(-28, -19, 56, 38, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1F120D";
    ctx.beginPath();
    ctx.roundRect(-14, -9, 28, 18, 3);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Outer bold dynamic ink contour of coat
  drawDynamicStroke(ctx, outline, {
    baseWidth: 14.4,
    minWidthRatio: 0.44,
    maxWidthRatio: 1.82,
    lightModulation: 0.68,
    color: ink,
    closed: true,
  });

  // HEAVY GOLD SHOULDER EPAULETS + SWAYING HANGING GOLD BULLION FRINGE TASSELS (visible from ALL 360°!)
  const tasselSway = Math.sin(sec * 12) * 0.08;
  for (const s of [view.farSide, view.nearSide] as const) {
    const sideSign = s === "L" ? -1 : 1;
    const projSign = sideSign * (view.cosA >= 0 ? 1 : -1);
    const epSpread = 0.48 + 0.52 * Math.abs(view.cosA);
    const inner = toWorld(projSign * 0.42 * epSpread, 0.92);
    const outer = toWorld(projSign * 1.02 * epSpread, 0.78);
    const ang = Math.atan2(outer.y - inner.y, outer.x - inner.x);
    const len = Math.max(40, Math.hypot(outer.x - inner.x, outer.y - inner.y));

    ctx.save();
    ctx.translate(outer.x, outer.y + 8);
    ctx.rotate(tasselSway * projSign);
    for (let ti = 0; ti < 6; ti++) {
      const tx = -projSign * (ti * 7.5 - 12);
      const tLen = 30 + (ti % 2) * 5;
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx + projSign * 4, tLen);
      ctx.lineWidth = 8.5;
      ctx.lineCap = "round";
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = ti % 2 === 0 ? "#FFE270" : "#E5A928";
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate((inner.x + outer.x) * 0.5, (inner.y + outer.y) * 0.5);
    ctx.rotate(ang);
    const epGrad = ctx.createLinearGradient(0, -16, 0, 16);
    epGrad.addColorStop(0, "#FFF099");
    epGrad.addColorStop(0.45, "#F2B632");
    epGrad.addColorStop(1, "#8A520B");
    ctx.fillStyle = epGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.roundRect(-len * 0.54, -15, len * 1.08, 30, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#9C2133";
    ctx.beginPath();
    ctx.roundRect(-len * 0.42, -8, len * 0.84, 16, 5);
    ctx.fill();
    drawGlossyBrassButton(ctx, -len * 0.22, 0, 4.4, ink);
    drawGlossyBrassButton(ctx, 0, 0, 4.4, ink);
    drawGlossyBrassButton(ctx, len * 0.22, 0, 4.4, ink);
    ctx.restore();
  }
}

function drawGeneralHead360(
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  tilt: number,
  view: TurnaroundView,
  talkOpen: number,
  fury: number,
  mood: GeneralMood,
  blink: number,
  sec: number,
  appearance: CharacterAppearance,
): void {
  const ink = appearance.outfit.inkColor;
  const rx = 112;
  const ry = 114;
  const fx = view.horizForeshorten;
  const fs = view.frontShift;
  const faceX = fs * rx * 0.72;
  const faceY = 14;

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(tilt);

  const headPts: Vec2[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const jawSquircle = sa > 0 ? 1 + 0.2 * Math.sin(2 * a) ** 2 : 1 + 0.05 * Math.sin(2 * a) ** 2;
    const cheek = 1 + 0.1 * Math.max(0, sa);
    headPts.push({
      x: ca * rx * cheek * jawSquircle,
      y: sa * ry * (sa > 0 ? 1.03 : 0.98),
    });
  }

  // 1. Clipped Head Fill + Back Hair / Front Scowl / Visor Shadow / Anger Flush!
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  ctx.clip();

  const skinGrad = ctx.createRadialGradient(-32, -32, 16, 8, 18, 158);
  skinGrad.addColorStop(0, "#FFFFFF");
  skinGrad.addColorStop(0.65, "#FFFDF9");
  skinGrad.addColorStop(1, "#E5D8D0");
  ctx.fillStyle = skinGrad;
  ctx.fill();

  // Exact spherical hairline meridian wrap for high-and-tight military back hair!
  if (view.cosA < 0.82) {
    const backDir = fs >= 0 ? -1 : 1;
    const hairEdgeX = backDir * rx * (view.cosA * 1.15);
    const napeY = ry * (0.34 + 0.18 * Math.max(0, -view.cosA));
    ctx.save();
    ctx.fillStyle = "#2A2833";
    ctx.beginPath();
    ctx.moveTo(hairEdgeX, -170);
    ctx.lineTo(backDir * 170, -170);
    ctx.lineTo(backDir * 170, napeY);
    ctx.quadraticCurveTo((hairEdgeX + backDir * 120) * 0.5, napeY + 18, hairEdgeX, napeY * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.restore();
  }

  if (view.frontAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;

    // Soft radial fury heat flush
    if (fury > 0.05) {
      const fg = ctx.createRadialGradient(faceX, -10, 12, faceX, 12, 136);
      fg.addColorStop(0, `rgba(255, 88, 102, ${0.38 * fury})`);
      fg.addColorStop(1, "rgba(255, 88, 102, 0)");
      ctx.fillStyle = fg;
      ctx.fillRect(-160, -160, 320, 320);
    }

    // Brooding shadow cast by oversized officer cap across upper brow & eyes!
    const shadowGrad = ctx.createLinearGradient(0, -ry, 0, faceY + 12);
    shadowGrad.addColorStop(0, "rgba(18, 16, 34, 0.72)");
    shadowGrad.addColorStop(0.65, "rgba(22, 20, 42, 0.44)");
    shadowGrad.addColorStop(1, "rgba(22, 20, 42, 0.0)");
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(-160, -150, 320, 172);

    // Popping crimson anger cross-vein on temple
    if (fury > 0.45) {
      const vx = faceX - 70 * fx;
      const vy = -6;
      const pulse = 1 + Math.sin(sec * 24) * 0.14;
      ctx.save();
      ctx.translate(vx, vy);
      ctx.scale(pulse * Math.max(0.5, fx), pulse);
      ctx.strokeStyle = "#D9324B";
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      for (const [dx, dy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(dx * 13, dy * 4.5);
        ctx.quadraticCurveTo(dx * 4.5, dy * 4.5, dx * 4.5, dy * 13);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Eyes & heavy dark furrowed eyebrows
    const eyeSpacing = 36 * fx;
    const eyeY = faceY - 8;
    const throb = mood === "furious" ? Math.sin(sec * 22) * fury * 2.5 : 0;

    for (const side of [-1, 1] as const) {
      const ex = faceX + side * eyeSpacing;
      const ey = eyeY;
      const ew = Math.max(0.32, fx);

      if (blink > 0.65) {
        drawDynamicStroke(
          ctx,
          sampleQuadBezier({ x: ex - 16 * ew, y: ey + 2 }, { x: ex, y: ey + 7 }, { x: ex + 16 * ew, y: ey + 2 }, 10),
          { baseWidth: 5.5, color: ink },
        );
      } else {
        const openScale = Math.max(0.25, 1 - blink * 0.85);
        const eyeRy = (mood === "inspect_blink" ? 18 : 14) * openScale;
        ctx.fillStyle = "#1A1526";
        ctx.beginPath();
        ctx.ellipse(ex, ey, 16 * ew, eyeRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.ellipse(ex - 4 * ew, ey - 3, 5.0 * ew, 4.4 * openScale, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      const bxOuter = ex + side * 24 * ew;
      const bxInner = ex - side * 22 * ew;
      const byOuter = mood === "inspect_blink" ? ey - 30 : mood === "approving_nod" ? ey - 24 : ey - 22 + throb;
      const byInner = mood === "inspect_blink" ? ey - 28 : mood === "approving_nod" ? ey - 18 : ey - 4 + fury * 4 + throb;
      const browPoly: Vec2[] = [
        { x: bxOuter, y: byOuter - 10 },
        { x: bxInner, y: byInner - 9 },
        { x: bxInner, y: byInner + 6 },
        { x: bxOuter, y: byOuter + 5 },
      ];
      ctx.save();
      traceClosedPolygon(ctx, browPoly);
      ctx.fillStyle = "#24222B";
      ctx.fill();
      ctx.restore();
      drawDynamicStroke(ctx, browPoly, { baseWidth: 4.4, color: ink, closed: true });
    }

    // Roaring / scowling / approving mouth
    const mx = faceX;
    const my = faceY + 42;
    if (mood !== "furious" && talkOpen < 0.08) {
      const mW = 24 * fx;
      const curve = mood === "approving_nod" ? 6 : -3;
      drawDynamicStroke(
        ctx,
        sampleQuadBezier({ x: mx - mW, y: my + 8 }, { x: mx, y: my + 8 + curve }, { x: mx + mW, y: my + 8 }, 12),
        { baseWidth: 5.4, color: ink },
      );
    } else {
      const openH = 14 + talkOpen * 34;
      const mouthW = (32 + talkOpen * 12) * fx;
      const poly = [
        ...sampleQuadBezier({ x: mx - mouthW, y: my + 8 }, { x: mx, y: my - 10 - talkOpen * 4 }, { x: mx + mouthW, y: my + 8 }, 14),
        ...sampleQuadBezier({ x: mx + mouthW, y: my + 8 }, { x: mx, y: my + openH + 10 }, { x: mx - mouthW, y: my + 8 }, 14).slice(1),
      ];
      ctx.save();
      traceClosedPolygon(ctx, poly);
      ctx.clip();
      ctx.fillStyle = "#4A1828";
      ctx.fill();
      ctx.fillStyle = "#E85C75";
      ctx.beginPath();
      ctx.ellipse(mx, my + openH * 0.72, mouthW * 0.65, openH * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(mx - mouthW * 0.9, my - 14, mouthW * 1.8, 17);
      ctx.restore();
      drawDynamicStroke(ctx, poly, { baseWidth: 5.2, color: ink, closed: true });
    }

    ctx.restore();
  }

  ctx.restore(); // end head clip!

  // 2. Bold outer calligraphic head contour
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 13.8,
    minWidthRatio: 0.44,
    maxWidthRatio: 1.82,
    lightModulation: 0.68,
    color: ink,
    closed: true,
  });

  // 3. Thick bristling General mustache (drawn OUTSIDE head clip so it protrudes boldly in profile!)
  if (view.cosA > -0.2) {
    const mVis = Math.max(0, Math.min(1, (view.cosA + 0.2) / 0.32));
    const mx = fs * rx * 0.84;
    const my = faceY + 42;
    const mw = 58 * Math.max(0.42, fx);
    const sy = my - 12 - talkOpen * 4 + Math.sin(sec * 28) * talkOpen * 2.5;
    const stachePts: Vec2[] = [
      { x: mx, y: sy - 16 },
      ...sampleQuadBezier({ x: mx, y: sy - 16 }, { x: mx + mw * 0.65, y: sy - 18 }, { x: mx + mw, y: sy + 16 }, 12).slice(1),
      ...sampleQuadBezier({ x: mx + mw, y: sy + 16 }, { x: mx + mw * 0.45, y: sy + 18 }, { x: mx, y: sy + 4 }, 10).slice(1),
      ...sampleQuadBezier({ x: mx, y: sy + 4 }, { x: mx - mw * 0.45, y: sy + 18 }, { x: mx - mw, y: sy + 16 }, 10).slice(1),
      ...sampleQuadBezier({ x: mx - mw, y: sy + 16 }, { x: mx - mw * 0.65, y: sy - 18 }, { x: mx, y: sy - 16 }, 12).slice(1),
    ];
    ctx.save();
    ctx.globalAlpha = mVis;
    traceClosedPolygon(ctx, stachePts);
    ctx.fillStyle = "#2A2833";
    ctx.fill();
    drawDynamicStroke(ctx, stachePts, { baseWidth: 5.4, color: ink, closed: true });
    ctx.restore();
  }

  // 4. Oversized Peaked Commander Officer Cap (true 360° visor & rear strap!)
  ctx.save();
  ctx.translate(0, -ry * 0.72);
  ctx.rotate(fs * 0.04);
  drawOfficerCap360(ctx, appearance, view, 1.0, { isGeneral: true });
  ctx.restore();

  ctx.restore();
}

function drawPointingGlove2D(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  angle: number,
  ink: string,
): void {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);
  ctx.fillStyle = "#FFFDF9";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFFDF9";
  ctx.beginPath();
  ctx.roundRect(4, -14, 44, 15, 7.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRidingCrop2D(
  ctx: CanvasRenderingContext2D,
  handPos: Vec2,
  angle: number,
  ink: string,
): void {
  ctx.save();
  ctx.translate(handPos.x, handPos.y);
  ctx.rotate(angle);
  ctx.fillStyle = "#F5C449";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-28, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawDynamicStroke(ctx, [{ x: -24, y: 0 }, { x: 165, y: 0 }], { baseWidth: 11, taper: (t) => 1.15 - t * 0.45, color: ink });
  drawDynamicStroke(ctx, [{ x: -24, y: 0 }, { x: 165, y: 0 }], { baseWidth: 5.5, taper: (t) => 1.0 - t * 0.45, color: "#523226" });
  ctx.fillStyle = "#2C1B14";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.roundRect(156, -9, 30, 18, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGeneralTurnaroundCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  props: GeneralTurnaround25DProps,
  view: TurnaroundView,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const {
    stridePhase = 0,
    walkAmount = 0,
    slamAmount = 0,
    talkOpen = 0,
    fury = 0.85,
    mood = "furious",
    blink = 0,
    headNod = 0,
    sec,
  } = props;

  const ink = GENERAL_APPEARANCE.outfit.inkColor;
  const limbHi = GENERAL_APPEARANCE.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const breath = 0.5 + 0.5 * Math.sin(sec * 5.2);
  const strideSin = Math.sin(stridePhase);
  const strideCos = Math.cos(stridePhase);
  const stompBounce = Math.abs(strideSin) * 18 * walkAmount;
  const sqY = 1 + (breath - 0.5) * 0.025 - slamAmount * 0.045 + walkAmount * Math.abs(strideCos) * 0.03;
  const sqX = 1 / Math.sqrt(Math.max(0.7, sqY));

  const hip: Vec2 = {
    x: centerX + view.frontShift * slamAmount * 22,
    y: groundY - 252 * sqY - stompBounce + slamAmount * 18,
  };
  const torsoLen = 286 * sqY;
  const torsoLean = view.frontShift * (0.06 + slamAmount * 0.16);
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(torsoLean) * torsoLen,
    y: hip.y - Math.cos(torsoLean) * torsoLen,
  };

  const bean = buildGeneralBeanTorso360(
    hip,
    shoulder,
    slamAmount * 0.1 * view.frontShift,
    breath,
    sqX,
    view.frontShift,
  );

  // 3D-projected shoulders & hips
  const lShProj = projectLocalXZ(-0.86, 0, view);
  const rShProj = projectLocalXZ(0.86, 0, view);
  const lHipProj = projectLocalXZ(-0.44, 0, view);
  const rHipProj = projectLocalXZ(0.44, 0, view);

  const leftShoulder = bean.toWorld(lShProj.screenX, 0.66);
  const rightShoulder = bean.toWorld(rShProj.screenX, 0.66);
  const leftHip = bean.toWorld(lHipProj.screenX, -0.78);
  const rightHip = bean.toWorld(rHipProj.screenX, -0.78);

  // Marching feet projected along General's 3D stride forward Z!
  const strideLen = 96 * walkAmount;
  const leftLift = Math.max(0, strideSin) * 56 * walkAmount;
  const rightLift = Math.max(0, -strideSin) * 56 * walkAmount;
  const lFootProj = projectLocalXZ(-54, -strideCos * strideLen, view);
  const rFootProj = projectLocalXZ(54, strideCos * strideLen + slamAmount * 42, view);

  const leftFootTarget: Vec2 = { x: centerX + lFootProj.screenX, y: groundY - leftLift };
  const rightFootTarget: Vec2 = { x: centerX + rFootProj.screenX, y: groundY - rightLift };

  // 3D Hand targets: Left holds Riding Crop (`lx = -165, lz = +55`), Right Points Aggressively Forward (`lx = +155, lz = +245`!)
  const isInspect = mood === "inspect_blink" || mood === "approving_nod";
  const cropJab = Math.sin(sec * 10) * 18 * (0.4 + 0.6 * fury);
  const pointJab = Math.sin(sec * 15) * 16 * (0.3 + 0.7 * fury);

  const lHandLocal = isInspect
    ? { x: -145, y: 132, z: 32 }
    : { x: -165 + slamAmount * 28, y: 82 - slamAmount * 46 + cropJab, z: 58 };
  const rHandLocal = isInspect
    ? { x: 130, y: 156, z: 32 }
    : { x: 145 + slamAmount * 45, y: 42 + slamAmount * 10 + pointJab * 0.35, z: 145 + slamAmount * 125 + pointJab };

  const lHandProj = projectLocalXZ(lHandLocal.x, lHandLocal.z, view);
  const rHandProj = projectLocalXZ(rHandLocal.x, rHandLocal.z, view);
  const leftHandTarget: Vec2 = { x: shoulder.x + lHandProj.screenX, y: shoulder.y + lHandLocal.y };
  const rightHandTarget: Vec2 = { x: shoulder.x + rHandProj.screenX, y: shoulder.y + rHandLocal.y };

  const neckTop = bean.toWorld(0, 0.95);
  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(torsoLean) * 86,
    y: neckTop.y - 88 - talkOpen * 5 + Math.max(0, headNod) * 32,
  };
  const headTilt = torsoLean * 0.45 + headNod * view.cosA + Math.sin(sec * 18) * talkOpen * 0.04;

  const armSegLen = 152;
  const legSegLen = 148;

  // Depth sort arms accurately relative to torso center!
  const lArmFront = lShProj.depth * 110 + lHandProj.depth * 0.55 >= 0;
  const rArmFront = rShProj.depth * 110 + rHandProj.depth * 0.55 >= 0;

  const drawLeg = (side: "L" | "R") => {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = view.frontShift >= 0 ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 15.5, ink, limbHi);
    drawLineFoot360(ctx, end, side, side === "L" ? -leftLift * 0.005 : -rightLift * 0.005, ink, view);
  };

  const drawLeftCropArm = () => {
    const vSide = visualArmSide("L", view);
    const { end } = drawLimb(ctx, leftShoulder, leftHandTarget, armSegLen, armSegLen, vSide === "L" ? 1 : -1, 14.5, ink, limbHi, vSide);
    const cropAng =
      view.cosA >= 0
        ? -2.35 + slamAmount * 0.65 + Math.sin(sec * 10) * 0.14
        : -0.78 - slamAmount * 0.35 + Math.sin(sec * 10) * 0.14;
    drawRidingCrop2D(ctx, end, cropAng, ink);
    drawDotHand(ctx, end, 21.5, GENERAL_APPEARANCE);
  };

  const drawRightPointArm = () => {
    const vSide = visualArmSide("R", view);
    const { end } = drawLimb(ctx, rightShoulder, rightHandTarget, armSegLen, armSegLen, vSide === "L" ? 1 : -1, 14.5, ink, limbHi, vSide);
    if (isInspect) {
      drawDotHand(ctx, end, 21.5, GENERAL_APPEARANCE);
      return;
    }
    // Point gloved index finger cleanly along the 3D forward vector on screen!
    const pointRight = Math.abs(view.frontShift) > 0.16 ? view.frontShift > 0 : true;
    const pointAng = pointRight ? 0.06 + slamAmount * 0.12 : Math.PI - 0.08 - slamAmount * 0.1;
    drawPointingGlove2D(ctx, end, pointAng, ink);

    if (slamAmount > 0.55) {
      const burstA = Math.min(1, (slamAmount - 0.55) / 0.35);
      const dir = pointRight ? 1 : -1;
      ctx.save();
      ctx.translate(end.x + dir * 56, end.y + 6);
      ctx.globalAlpha = burstA * 0.94;
      for (let i = 0; i < 6; i++) {
        const baseA = pointRight ? 0 : Math.PI;
        const a = baseA - 0.85 + (i / 5) * 1.7;
        ctx.strokeStyle = i % 2 === 0 ? "#FFE270" : "#FF5A6B";
        ctx.lineWidth = 7.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.lineTo(Math.cos(a) * (44 + burstA * 22), Math.sin(a) * (44 + burstA * 22));
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  // LAYER 1: Legs + Back/Far Arms
  drawLeg(view.farSide);
  drawLeg(view.nearSide);
  if (!lArmFront) drawLeftCropArm();
  if (!rArmFront) drawRightPointArm();

  // LAYER 2: Imposing Dark-Olive Commander Coat + Hanging Gold Tassels!
  drawGeneralCoat360(ctx, bean, view, sec, GENERAL_APPEARANCE);

  // LAYER 3: Scowling / Approving General Head + Oversized Peaked Commander Cap!
  drawGeneralHead360(ctx, headCenter, headTilt, view, talkOpen, fury, mood, blink, sec, GENERAL_APPEARANCE);

  // LAYER 4: Near/Foreground Arms (strictly IN FRONT of torso!)
  if (lArmFront) drawLeftCropArm();
  if (rArmFront) drawRightPointArm();

  ctx.restore();
}

/**
 * Exact Original 2D Cartoon Ruthless General with Y-Axis Cylindrical Billboarding + True 360° Parametric Turnaround!
 */
export const GeneralTurnaround25D: React.FC<GeneralTurnaround25DProps> = (props) => {
  const { position, rotationY = 0, cameraPosition, worldHeight = 4.18 } = props;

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

  if (ctx) {
    drawGeneralTurnaroundCanvas(ctx, canvas.width, canvas.height, props, view);
    applySubtleTentLampReflection(ctx, canvas.width, canvas.height, position, view);
    texture.needsUpdate = true;
  }

  const aspect = 1024 / 1536;
  const planeHeight = worldHeight / 0.72;
  const planeWidth = planeHeight * aspect;
  const groundNormFromBottom = 1 - 1368 / 1536;
  const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

  const floorY = getSupportFloorY(position[0], position[2]);
  const castShadow = computeCharacterDirectionalShadow(position, 1.88, 1.22, 0);
  const cosYaw = Math.cos(rotationY);
  const sinYaw = Math.sin(rotationY);

  return (
    <group name="GeneralTurnaroundRoot">
      {/* World-anchored directional cast shadow (Golden Hour sun outside / tent ceiling lamp when stepping inside!) */}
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
      {/* Broad under-coat contact AO pool + dual boot contact AO pads */}
      <mesh position={[position[0], floorY + 0.001, position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.64, 0.88]} />
        <meshBasicMaterial
          map={getSharedContactShadowTexture()}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>
      {[-0.22, 0.22].map((fx, idx) => (
        <mesh
          key={idx}
          position={[position[0] + fx * cosYaw, floorY + 0.002, position[2] - fx * sinYaw]}
          rotation={[-Math.PI / 2, 0, rotationY]}
        >
          <planeGeometry args={[0.34, 0.24]} />
          <meshBasicMaterial
            map={getTightContactAOTexture()}
            transparent
            opacity={0.76}
            depthWrite={false}
          />
        </mesh>
      ))}
      <group position={position} rotation={[0, view.billboardYaw, 0]}>
        <mesh position={[0, planeCenterY, 0]} renderOrder={5}>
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
