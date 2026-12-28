import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  DEFAULT_APPEARANCE,
  drawDotHand,
  drawLimb,
  drawLineFoot,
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

export type GeneralMood = "furious" | "inspect_blink" | "approving_nod";

export type General25DProps = {
  position: [number, number, number];
  rotationY?: number;
  /** Taller, more imposing silhouette than Pip (3.52) */
  worldHeight?: number;
  facing?: number;
  /** Stride cycle phase for brisk pacing + heavy boot stomps */
  stridePhase?: number;
  /** 0..1 intensity of pacing walk motion (0 = planted imposing stance) */
  walkAmount?: number;
  /** 0..1 aggressive finger slam toward sign or busted Prankster */
  slamAmount?: number;
  /** 0..1 mouth barking intensity synced to dialogue */
  talkOpen?: number;
  /** 0..1 fury level (vein pop, brow furrow, crimson flush) */
  fury?: number;
  /** Optional acting mood (default "furious" preserves HookIntro pixel-for-pixel) */
  mood?: GeneralMood;
  /** 0..1 crisp blink factor (used during disbelief double-blink) */
  blink?: number;
  /** Extra head nod pitch offset in radians (positive = approving nod down) */
  headNod?: number;
  /** Mirror pointing slam to LEFT side (used when pointing furiously at busted Prankster) */
  pointLeft?: boolean;
  /** Local seconds */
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

function drawBrassButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  ink: string,
): void {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, "#FFFFEB");
  g.addColorStop(0.35, "#FFE06E");
  g.addColorStop(0.75, "#C98216");
  g.addColorStop(1, "#6E3E07");
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.8, r * 0.36);
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.restore();
}

function buildGeneralBeanTorso(
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  facing: number,
  segments = 80,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 296;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;

  const beanCurve = spineBend + facing * 0.1;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 34,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 34,
  };

  // Imposing broad-chested barrel military commander bean silhouette
  const baseHalfW = (128 + breath * 7) * squashX;
  const baseHalfH = height * 0.56;

  const toWorld = (u: number, v: number): Vec2 => {
    const chestBroad = 1 + 0.25 * Math.exp(-((v - 0.55) ** 2) * 2.6);
    const topCapTaper = 1 - 0.05 * Math.max(0, v - 0.62);
    const hipCurve = 1 + 0.08 * Math.max(0, -v - 0.28);
    const waistCinch = 1 - 0.16 * Math.exp(-((v + 0.16) ** 2) * 4.5);
    const curveShift = beanCurve * 26 * (1 - v * v);

    const localRight =
      u * baseHalfW * chestBroad * topCapTaper * hipCurve * waistCinch + curveShift;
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
    const squircle = 1 + 0.11 * Math.sin(2 * a) ** 2;
    outline.push(toWorld(ca * squircle, v));
  }

  return { outline, spineMid, toWorld };
}

function drawGeneralCoat(
  ctx: CanvasRenderingContext2D,
  bean: BeanGeometry,
  facing: number,
  sec: number,
  appearance: CharacterAppearance,
): void {
  const { outline, toWorld } = bean;
  const { outfit } = appearance;
  const ink = outfit.inkColor;
  const frontU = facing * 0.22;

  ctx.save();
  traceClosedPolygon(ctx, outline);
  ctx.clip();

  // 1. Rich dark-olive commander greatcoat gradient
  const topLeft = toWorld(-1, 1);
  const botRight = toWorld(1, -1);
  const coatGrad = ctx.createLinearGradient(topLeft.x, topLeft.y, botRight.x, botRight.y);
  coatGrad.addColorStop(0, outfit.primaryLit);
  coatGrad.addColorStop(0.42, outfit.primary);
  coatGrad.addColorStop(0.8, outfit.primaryShadow);
  coatGrad.addColorStop(1, outfit.primaryDeep);
  ctx.fillStyle = coatGrad;
  ctx.fill();

  // Right-side imposing core shadow
  const shCenter = toWorld(0.66, -0.06);
  ctx.fillStyle = outfit.primaryDeep;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(shCenter.x, shCenter.y, 115, 190, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 2. Crimson & gold standing high collar accent + ivory shirt V + dark tie
  const vL = toWorld(frontU - 0.34, 0.96);
  const vR = toWorld(frontU + 0.34, 0.96);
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

  // Dark tie + gold clip
  const tieTop = toWorld(frontU, 0.9);
  const tieL = toWorld(frontU - 0.08, 0.62);
  const tieR = toWorld(frontU + 0.08, 0.62);
  ctx.beginPath();
  ctx.moveTo(tieTop.x - 10, tieTop.y);
  ctx.lineTo(tieTop.x + 10, tieTop.y);
  ctx.lineTo(tieR.x, tieR.y);
  ctx.lineTo(vBot.x, vBot.y);
  ctx.lineTo(tieL.x, tieL.y);
  ctx.closePath();
  ctx.fillStyle = outfit.tieColor;
  ctx.fill();
  ctx.stroke();

  // Broad red-trimmed commander lapels with gold stars
  for (const side of [-1, 1] as const) {
    const lpTop = toWorld(frontU + side * 0.34, 0.96);
    const lpOut = toWorld(frontU + side * 0.62, 0.72);
    const lpNotch = toWorld(frontU + side * 0.46, 0.56);
    ctx.beginPath();
    ctx.moveTo(lpTop.x, lpTop.y);
    ctx.lineTo(lpOut.x, lpOut.y);
    ctx.lineTo(lpNotch.x, lpNotch.y);
    ctx.lineTo(vBot.x, vBot.y);
    ctx.closePath();
    ctx.fillStyle = side < 0 ? "#425E3A" : "#273A22";
    ctx.fill();
    drawDynamicStroke(ctx, [lpTop, lpOut, lpNotch, vBot], { baseWidth: 4.5, color: ink });

    // Crimson commander collar tab + gold star
    const tabPt = toWorld(frontU + side * 0.4, 0.74);
    ctx.save();
    ctx.translate(tabPt.x, tabPt.y);
    ctx.rotate(side * 0.28);
    ctx.fillStyle = "#B8293D";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12, -7, 24, 14, 3);
    ctx.fill();
    ctx.stroke();
    drawBrassButton(ctx, 0, 0, 4.2, ink);
    ctx.restore();
  }

  // 3. Diagonal Sam Browne dark leather cross-belt across broad chest
  const sbTop = toWorld(-0.76, 0.86);
  const sbBot = toWorld(0.68, -0.26);
  drawDynamicStroke(ctx, [sbTop, sbBot], { baseWidth: 22, lightModulation: 0, color: ink });
  drawDynamicStroke(ctx, [sbTop, sbBot], { baseWidth: 15, lightModulation: 0, color: "#3A2219" });
  drawDynamicStroke(
    ctx,
    [
      { x: sbTop.x - 2, y: sbTop.y - 2 },
      { x: sbBot.x - 2, y: sbBot.y - 2 },
    ],
    { baseWidth: 3.5, lightModulation: 0, color: "#8B5E48" },
  );

  // 4. Heavy double-loop braided GOLD AIGUILLETTE (General ceremonial cords!)
  for (const depth of [0, 1]) {
    const cordPts = sampleCubicBezier(
      toWorld(frontU + 0.8, 0.82),
      toWorld(frontU + 0.68, 0.48 - depth * 0.16),
      toWorld(frontU + 0.36, 0.42 - depth * 0.18),
      toWorld(frontU + 0.12, 0.56 - depth * 0.08),
      18,
    );
    drawDynamicStroke(ctx, cordPts, { baseWidth: 10.5, lightModulation: 0.15, color: ink });
    drawDynamicStroke(ctx, cordPts, { baseWidth: 6.4, lightModulation: 0.1, color: "#F5C449" });
    drawDynamicStroke(
      ctx,
      cordPts.map((p) => ({ x: p.x - 1, y: p.y - 1.5 })),
      { baseWidth: 2.2, lightModulation: 0, color: "#FFFBE0" },
    );
  }

  // 5. MASSIVE 3-ROW DECORATED GENERAL MEDAL RACK + 3 DANGLING GOLD MEDALS!
  const medalU = frontU + 0.44;
  const rows: Array<{ topV: number; botV: number; colors: string[] }> = [
    { topV: 0.52, botV: 0.45, colors: ["#E04556", "#FFD55A", "#2C6EE8", "#E04556"] },
    { topV: 0.45, botV: 0.38, colors: ["#2E9E6E", "#FFF7E6", "#D94052", "#FFD55A"] },
    { topV: 0.38, botV: 0.31, colors: ["#4080F5", "#E04556", "#5CE6A0", "#2C6EE8"] },
  ];
  for (const row of rows) {
    const n = row.colors.length;
    for (let i = 0; i < n; i++) {
      const u0 = medalU - 0.3 + (i * 0.6) / n;
      const u1 = u0 + 0.6 / n;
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
  const rTL = toWorld(medalU - 0.3, 0.52);
  const rTR = toWorld(medalU + 0.3, 0.52);
  const rBR = toWorld(medalU + 0.3, 0.31);
  const rBL = toWorld(medalU - 0.3, 0.31);
  ctx.beginPath();
  ctx.moveTo(rTL.x, rTL.y);
  ctx.lineTo(rTR.x, rTR.y);
  ctx.lineTo(rBR.x, rBR.y);
  ctx.lineTo(rBL.x, rBL.y);
  ctx.closePath();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Three dangling ceremonial medals
  const medalOffsets = [
    { du: -0.18, ribbon: "#D9384A", star: true },
    { du: 0.0, ribbon: "#2E6CE6", star: false },
    { du: 0.18, ribbon: "#2E9E6E", star: true },
  ];
  for (const m of medalOffsets) {
    const rt = toWorld(medalU + m.du, 0.31);
    const mp = toWorld(medalU + m.du, 0.19);
    ctx.save();
    ctx.fillStyle = m.ribbon;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.fillRect(rt.x - 5.5, rt.y, 11, mp.y - rt.y - 5);
    ctx.strokeRect(rt.x - 5.5, rt.y, 11, mp.y - rt.y - 5);
    ctx.restore();
    if (m.star) {
      ctx.save();
      ctx.translate(mp.x, mp.y);
      ctx.fillStyle = "#FFE06E";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 11.5 : 5;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      drawBrassButton(ctx, mp.x, mp.y, 9.5, ink);
    }
  }

  // 6. Double-breasted columns of shiny brass commander buttons
  for (const bv of [0.32, 0.06, -0.48, -0.74]) {
    for (const side of [-0.14, 0.14]) {
      const bp = toWorld(frontU + side, bv);
      drawBrassButton(ctx, bp.x, bp.y, 7.6, ink);
    }
  }

  // 7. Heavy dark leather Sam Browne waist belt + oversized beveled gold commander buckle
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
  drawDynamicStroke(ctx, sampleQuadBezier(beltTopL, beltTopM, beltTopR, 18), {
    baseWidth: 4.2,
    color: ink,
  });
  drawDynamicStroke(ctx, sampleQuadBezier(beltBotL, beltBotM, beltBotR, 18), {
    baseWidth: 4.6,
    color: ink,
  });

  const bCenter = toWorld(frontU, -0.31);
  ctx.save();
  ctx.translate(bCenter.x, bCenter.y);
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

  ctx.restore();

  // 8. Bold dynamic outer ink contour of imposing coat
  drawDynamicStroke(ctx, outline, {
    baseWidth: 14.4,
    minWidthRatio: 0.44,
    maxWidthRatio: 1.82,
    lightModulation: 0.68,
    color: ink,
    closed: true,
  });

  // 9. HEAVY GOLD SHOULDER EPAULETS WITH HANGING GOLD FRINGE TASSELS!
  const tasselSway = Math.sin(sec * 12) * 0.08;
  for (const side of [-1, 1] as const) {
    const inner = toWorld(side * 0.42, 0.92);
    const outer = toWorld(side * 1.02, 0.78);
    const ang = Math.atan2(outer.y - inner.y, outer.x - inner.x);
    const len = Math.hypot(outer.x - inner.x, outer.y - inner.y);

    // Cascading gold fringe tassels hanging below outer shoulder pad!
    ctx.save();
    ctx.translate(outer.x, outer.y + 8);
    ctx.rotate(tasselSway * side);
    for (let ti = 0; ti < 6; ti++) {
      const tx = -side * (ti * 7.5 - 12);
      const tLen = 30 + (ti % 2) * 5;
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx + side * 4, tLen);
      ctx.lineWidth = 8.5;
      ctx.lineCap = "round";
      ctx.strokeStyle = ink;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx + side * 4, tLen);
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = ti % 2 === 0 ? "#FFE270" : "#E5A928";
      ctx.stroke();
    }
    ctx.restore();

    // Thick gold-plated commander shoulder board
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

    // Crimson commander rank strip + 3 gold stars
    ctx.fillStyle = "#9C2133";
    ctx.beginPath();
    ctx.roundRect(-len * 0.42, -8, len * 0.84, 16, 5);
    ctx.fill();
    drawBrassButton(ctx, -len * 0.24, 0, 4.5, ink);
    drawBrassButton(ctx, 0, 0, 4.5, ink);
    drawBrassButton(ctx, len * 0.24, 0, 4.5, ink);
    ctx.restore();
  }
}

function drawGeneralOversizedCap(
  ctx: CanvasRenderingContext2D,
  facing: number,
  ink: string,
): void {
  ctx.save();
  ctx.scale(1.26, 1.24);

  // Tall, dramatic flared commander crown
  const crownPts = sampleCubicBezier(
    { x: -90, y: 12 },
    { x: -136, y: -48 },
    { x: -84, y: -96 },
    { x: 0, y: -102 },
    20,
  ).concat(
    sampleCubicBezier(
      { x: 0, y: -102 },
      { x: 84, y: -96 },
      { x: 136, y: -48 },
      { x: 90, y: 12 },
      20,
    ).slice(1),
  );
  crownPts.push({ x: 0, y: 20 }, { x: -90, y: 12 });

  ctx.save();
  traceClosedPolygon(ctx, crownPts);
  ctx.clip();

  const capGrad = ctx.createLinearGradient(-95, -100, 95, 20);
  capGrad.addColorStop(0, "#4A6641");
  capGrad.addColorStop(0.45, "#2F4429");
  capGrad.addColorStop(0.85, "#1B2917");
  capGrad.addColorStop(1, "#0E170C");
  ctx.fillStyle = capGrad;
  ctx.fill();

  // Specular top crown highlight
  const gloss = sampleQuadBezier({ x: -88, y: -56 }, { x: -34, y: -86 }, { x: 32, y: -82 }, 16);
  ctx.globalAlpha = 0.65;
  drawDynamicStroke(ctx, gloss, { baseWidth: 11, lightModulation: 0, color: "#A8C994" });
  ctx.globalAlpha = 1;

  // Crimson & black commander hatband + thick gold piping
  ctx.fillStyle = "#1B1E1D";
  ctx.fillRect(-108, -18, 216, 38);
  ctx.fillStyle = "#B8293D";
  ctx.fillRect(-108, -14, 216, 10);

  // Heavy gold chinstrap braid
  const cord = sampleQuadBezier({ x: -88, y: 8 }, { x: 0, y: 20 }, { x: 88, y: 8 }, 20);
  drawDynamicStroke(ctx, cord, { baseWidth: 9.2, lightModulation: 0.1, color: "#F5C449" });
  drawDynamicStroke(
    ctx,
    cord.map((p) => ({ x: p.x, y: p.y - 4.8 })),
    { baseWidth: 2.8, color: ink },
  );
  ctx.restore();

  drawDynamicStroke(ctx, crownPts, {
    baseWidth: 10.6,
    minWidthRatio: 0.48,
    maxWidthRatio: 1.68,
    lightModulation: 0.62,
    color: ink,
    closed: true,
  });

  // Oversized Gold Eagle/Star General Crest Emblem
  const cx = facing * 22;
  const cy = -48;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#161B17";
  ctx.strokeStyle = "#F5C449";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden star + laurel wreath wings
  ctx.fillStyle = "#FFE270";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 19 : 8;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Oversized ultra-glossy patent black visor with gold oak-leaf "scrambled eggs" trim
  const brimShift = facing * 14;
  const brimPts = sampleQuadBezier(
    { x: -94, y: 12 },
    { x: brimShift, y: 58 },
    { x: 94, y: 12 },
    22,
  ).concat(
    sampleQuadBezier({ x: 94, y: 12 }, { x: brimShift, y: 26 }, { x: -94, y: 12 }, 18).slice(1),
  );

  ctx.save();
  traceClosedPolygon(ctx, brimPts);
  const bGrad = ctx.createLinearGradient(-80, 10, 80, 56);
  bGrad.addColorStop(0, "#38354A");
  bGrad.addColorStop(0.35, "#191624");
  bGrad.addColorStop(1, "#0B0912");
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.clip();

  // Gold commander visor trim arc
  const goldTrim = sampleQuadBezier(
    { x: -72 + brimShift * 0.4, y: 24 },
    { x: brimShift * 0.7, y: 44 },
    { x: 72 + brimShift * 0.4, y: 24 },
    18,
  );
  drawDynamicStroke(ctx, goldTrim, { baseWidth: 6.5, lightModulation: 0, color: "#F5C449" });

  // White patent gloss streak
  const hi = sampleQuadBezier(
    { x: -56 + brimShift * 0.4, y: 19 },
    { x: -12 + brimShift * 0.6, y: 29 },
    { x: 34 + brimShift * 0.6, y: 22 },
    14,
  );
  ctx.globalAlpha = 0.85;
  drawDynamicStroke(ctx, hi, { baseWidth: 6.5, lightModulation: 0, color: "#FFFFFF" });
  ctx.restore();

  drawDynamicStroke(ctx, brimPts, {
    baseWidth: 8.2,
    color: ink,
    closed: true,
  });

  ctx.restore();
}

function drawGeneralHead(
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  tilt: number,
  facing: number,
  talkOpen: number,
  fury: number,
  sec: number,
  appearance: CharacterAppearance,
  mood: GeneralMood = "furious",
  blink = 0,
): void {
  const ink = appearance.outfit.inkColor;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(tilt);

  const rx = 112;
  const ry = 114;

  // Stern square-jawed cartoon bean head silhouette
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

  const faceX = facing * 28;
  const faceY = 14;
  const persp = 1 - Math.abs(facing) * 0.14;

  // 1. Porcelain skin fill + angry crimson fury flush + dramatic OVERSIZED CAP VISOR SHADOW over eyes!
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  ctx.clip();

  const skinGrad = ctx.createRadialGradient(-32, -32, 16, 8, 18, 158);
  skinGrad.addColorStop(0, "#FFFFFF");
  skinGrad.addColorStop(0.65, "#FFFDF9");
  skinGrad.addColorStop(1, "#E5D8D0");
  ctx.fillStyle = skinGrad;
  ctx.fill();

  // Angry fury heat flush across upper cheeks & forehead
  if (fury > 0.05) {
    const fg = ctx.createRadialGradient(faceX, -10, 12, faceX, 12, 140);
    fg.addColorStop(0, `rgba(255, 88, 102, ${0.38 * fury})`);
    fg.addColorStop(1, "rgba(255, 88, 102, 0)");
    ctx.fillStyle = fg;
    ctx.fillRect(-160, -160, 320, 320);
  }

  // Deep brooding shadow cast by the oversized peaked officer cap across his brow & eyes!
  const shadowGrad = ctx.createLinearGradient(0, -ry, 0, faceY + 12);
  shadowGrad.addColorStop(0, "rgba(18, 16, 34, 0.72)");
  shadowGrad.addColorStop(0.65, "rgba(22, 20, 42, 0.44)");
  shadowGrad.addColorStop(1, "rgba(22, 20, 42, 0.0)");
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(-160, -150, 320, 172);

  // Stern jawline shadow
  ctx.beginPath();
  ctx.ellipse(58, 56, 82, 86, 0.28, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(185, 168, 164, 0.28)";
  ctx.fill();

  // Popping comic anger cross-vein on temple when barking!
  if (fury > 0.45) {
    const vx = faceX - 72 * persp;
    const vy = -6;
    const pulse = 1 + Math.sin(sec * 24) * 0.14;
    ctx.save();
    ctx.translate(vx, vy);
    ctx.scale(pulse, pulse);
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

  ctx.restore();

  // 2. Bold outer calligraphic head contour
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 13.8,
    minWidthRatio: 0.44,
    maxWidthRatio: 1.82,
    lightModulation: 0.68,
    color: ink,
    closed: true,
  });

  // 3. Piercing narrowed furious eyes (or stunned disbelief blink / stern approving gaze!)
  const eyeSpacing = 36 * persp;
  const eyeY = faceY - 8;
  const throb = mood === "furious" ? Math.sin(sec * 22) * fury * 2.5 : 0;

  for (const side of [-1, 1] as const) {
    const ex = faceX + side * eyeSpacing;
    const ey = eyeY;

    if (blink > 0.65) {
      // Crisp stunned disbelief blink line
      const closed = sampleQuadBezier(
        { x: ex - 16 * persp, y: ey + 2 },
        { x: ex, y: ey + 7 },
        { x: ex + 16 * persp, y: ey + 2 },
        10,
      );
      drawDynamicStroke(ctx, closed, { baseWidth: 5.5, color: ink });
    } else {
      const openScale = Math.max(0.25, 1 - blink * 0.85);
      const eyeRy = (mood === "inspect_blink" ? 18 : 14) * openScale;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, 16 * persp, eyeRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#1A1526";
      ctx.fill();
      // Glowing fierce specular catchlight
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(ex - 4, ey - 3, 5.2, 4.4 * openScale, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // HEAVY DARK EYEBROWS: furious V-scowl / raised stunned disbelief / stern approving flat!
    const bxOuter = ex + side * 24 * persp;
    const bxInner = ex - side * 22 * persp;
    const byOuter =
      mood === "inspect_blink"
        ? ey - 30
        : mood === "approving_nod"
          ? ey - 24
          : ey - 22 + throb;
    const byInner =
      mood === "inspect_blink"
        ? ey - 28
        : mood === "approving_nod"
          ? ey - 18
          : ey - 4 + fury * 4 + throb;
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
    drawDynamicStroke(ctx, browPoly, { baseWidth: 4.6, color: ink, closed: true });
  }

  // Deep vertical angry furrow lines between brows (furious mode)
  if (mood === "furious") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(faceX - 5, eyeY - 12);
    ctx.lineTo(faceX - 7, eyeY - 26);
    ctx.moveTo(faceX + 5, eyeY - 12);
    ctx.lineTo(faceX + 7, eyeY - 26);
    ctx.stroke();
  }

  // 4. BARKING / SCOWLING / APPROVING MOUTH
  const mx = faceX + facing * 3;
  const my = faceY + 42;
  if (mood !== "furious" && talkOpen < 0.08) {
    // Closed stern disbelief or slight approving grunt line under mustache
    const mW = 24 * persp;
    const curve = mood === "approving_nod" ? 6 : -3;
    const mLine = sampleQuadBezier(
      { x: mx - mW, y: my + 8 },
      { x: mx, y: my + 8 + curve },
      { x: mx + mW, y: my + 8 },
      14,
    );
    drawDynamicStroke(ctx, mLine, { baseWidth: 5.4, color: ink });
  } else {
    const openH = 14 + talkOpen * 34;
    const mouthW = (32 + talkOpen * 12) * persp;

    const mouthTop = sampleQuadBezier(
      { x: mx - mouthW, y: my + 8 },
      { x: mx, y: my - 10 - talkOpen * 4 },
      { x: mx + mouthW, y: my + 8 },
      16,
    );
    const mouthBot = sampleQuadBezier(
      { x: mx + mouthW, y: my + 8 },
      { x: mx, y: my + openH + 10 },
      { x: mx - mouthW, y: my + 8 },
      16,
    );
    const mouthPoly = [...mouthTop, ...mouthBot.slice(1)];

    ctx.save();
    traceClosedPolygon(ctx, mouthPoly);
    ctx.clip();
    ctx.fillStyle = "#4A1828";
    ctx.fill();
    // Roaring tongue
    ctx.fillStyle = "#E85C75";
    ctx.beginPath();
    ctx.ellipse(mx, my + openH * 0.72, mouthW * 0.65, openH * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bold barking upper & lower clenched teeth!
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(mx - mouthW * 0.9, my - 14, mouthW * 1.8, 17);
    if (talkOpen < 0.35) {
      ctx.fillRect(mx - mouthW * 0.85, my + openH - 6, mouthW * 1.7, 14);
    }
    ctx.restore();

    drawDynamicStroke(ctx, mouthPoly, { baseWidth: 5.4, color: ink, closed: true });
  }

  // 5. THICK STERN BRISTLING GENERAL MUSTACHE (sits right above barking mouth & twitches fiercely!)
  const mw = 58 * persp;
  const sy = my - 12 - talkOpen * 4 + Math.sin(sec * 28) * talkOpen * 2.5;
  const stachePts: Vec2[] = [
    { x: mx, y: sy - 16 },
    ...sampleQuadBezier(
      { x: mx, y: sy - 16 },
      { x: mx + mw * 0.65, y: sy - 18 },
      { x: mx + mw, y: sy + 16 },
      14,
    ).slice(1),
    ...sampleQuadBezier(
      { x: mx + mw, y: sy + 16 },
      { x: mx + mw * 0.45, y: sy + 18 },
      { x: mx, y: sy + 4 },
      12,
    ).slice(1),
    ...sampleQuadBezier(
      { x: mx, y: sy + 4 },
      { x: mx - mw * 0.45, y: sy + 18 },
      { x: mx - mw, y: sy + 16 },
      12,
    ).slice(1),
    ...sampleQuadBezier(
      { x: mx - mw, y: sy + 16 },
      { x: mx - mw * 0.65, y: sy - 18 },
      { x: mx, y: sy - 16 },
      14,
    ).slice(1),
  ];

  ctx.save();
  traceClosedPolygon(ctx, stachePts);
  const mGrad = ctx.createLinearGradient(mx - mw, sy - 16, mx + mw, sy + 18);
  mGrad.addColorStop(0, "#4B4957");
  mGrad.addColorStop(0.5, "#2A2833");
  mGrad.addColorStop(1, "#18161E");
  ctx.fillStyle = mGrad;
  ctx.fill();
  ctx.restore();
  drawDynamicStroke(ctx, stachePts, { baseWidth: 5.6, color: ink, closed: true });

  // 6. OVERSIZED PEAKED COMMANDER CAP sitting sternly low across his brow!
  ctx.save();
  ctx.translate(0, -ry * 0.72);
  ctx.rotate(facing * 0.04);
  drawGeneralOversizedCap(ctx, facing, ink);
  ctx.restore();

  ctx.restore();
}

function drawPointingGloveHand(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  angle: number,
  appearance: CharacterAppearance,
): void {
  const ink = appearance.outfit.inkColor;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);

  // Palm / fist base
  ctx.fillStyle = "#FFFDF9";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Aggressive extended pointing gloved index finger!
  ctx.fillStyle = "#FFFDF9";
  ctx.beginPath();
  ctx.roundRect(4, -14, 44, 15, 7.5);
  ctx.fill();
  ctx.stroke();

  // Subtle highlight on white glove
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.ellipse(-5, -7, 8, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawRidingCrop(
  ctx: CanvasRenderingContext2D,
  handPos: Vec2,
  angle: number,
  ink: string,
): void {
  ctx.save();
  ctx.translate(handPos.x, handPos.y);
  ctx.rotate(angle);

  // Brass pommel knob
  ctx.fillStyle = "#F5C449";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-28, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wrapped leather handle & sleek tapered riding crop shaft
  const shaft: Vec2[] = [
    { x: -24, y: 0 },
    { x: 165, y: 0 },
  ];
  drawDynamicStroke(ctx, shaft, {
    baseWidth: 11,
    taper: (t) => 1.15 - t * 0.45,
    color: ink,
  });
  drawDynamicStroke(ctx, shaft, {
    baseWidth: 5.5,
    taper: (t) => 1.0 - t * 0.45,
    color: "#523226",
  });

  // Flat leather popper flap at tip of riding crop
  ctx.fillStyle = "#2C1B14";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.roundRect(156, -9, 30, 18, 5);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawGeneralCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  props: General25DProps,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const {
    facing = 0.45,
    stridePhase = 0,
    walkAmount = 0,
    slamAmount = 0,
    talkOpen = 0,
    fury = 0.85,
    mood = "furious",
    blink = 0,
    headNod = 0,
    pointLeft = false,
    sec,
  } = props;

  const ink = GENERAL_APPEARANCE.outfit.inkColor;
  const limbHi = GENERAL_APPEARANCE.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const breath = 0.5 + 0.5 * Math.sin(sec * 5.2);
  const strideSin = Math.sin(stridePhase);
  const strideCos = Math.cos(stridePhase);
  const dirSign = pointLeft ? -1 : 1;

  // Heavy imposing stomp bounce & forward aggressive lean during finger slam!
  const stompBounce = Math.abs(strideSin) * 18 * walkAmount;
  const slamLean = slamAmount * 0.22 * dirSign;
  const inspectLean = mood === "inspect_blink" ? 0.14 : 0;
  const sqY = 1 + (breath - 0.5) * 0.025 - slamAmount * 0.045 + walkAmount * Math.abs(strideCos) * 0.03;
  const sqX = 1 / Math.sqrt(Math.max(0.7, sqY));

  const hip: Vec2 = {
    x: centerX + slamAmount * 22 * dirSign,
    y: groundY - 252 * sqY - stompBounce + slamAmount * 18,
  };
  const torsoLen = 286 * sqY;
  const torsoLean = facing * 0.08 + slamLean + inspectLean + Math.sin(sec * 14) * fury * 0.012;
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(torsoLean) * torsoLen,
    y: hip.y - Math.cos(torsoLean) * torsoLen,
  };

  const bean = buildGeneralBeanTorso(
    hip,
    shoulder,
    slamAmount * 0.14 * dirSign,
    breath,
    sqX,
    facing,
    80,
  );

  const leftHip = bean.toWorld(-0.44, -0.78);
  const rightHip = bean.toWorld(0.44, -0.78);
  const leftShoulder = bean.toWorld(-0.86, 0.66);
  const rightShoulder = bean.toWorld(0.86, 0.66);

  // Marching boots (stomping cleanly on groundY!)
  const strideLen = 96 * walkAmount;
  const leftLift = Math.max(0, strideSin) * 56 * walkAmount;
  const rightLift = Math.max(0, -strideSin) * 56 * walkAmount;
  const leftFootTarget: Vec2 = {
    x: centerX - 54 - strideCos * strideLen - (pointLeft ? slamAmount * 36 : 0),
    y: groundY - leftLift,
  };
  const rightFootTarget: Vec2 = {
    x: centerX + 54 + strideCos * strideLen + (!pointLeft ? slamAmount * 36 : 0),
    y: groundY - rightLift,
  };

  const cropJab = Math.sin(sec * 10) * 18 * (0.4 + 0.6 * fury);
  const pointJab = Math.sin(sec * 15) * 14 * (0.3 + 0.7 * fury);

  // Hand targets adapt cleanly for inspect/approve vs pointing right vs pointing LEFT at busted Prankster!
  let leftHandTarget: Vec2;
  let rightHandTarget: Vec2;
  if (mood === "inspect_blink" || mood === "approving_nod") {
    // Stern hands-on-hips / riding-crop tucked under left arm while inspecting Pip's ID photo!
    leftHandTarget = { x: shoulder.x - 148, y: shoulder.y + 132 };
    rightHandTarget = { x: shoulder.x + 128, y: shoulder.y + 158 };
  } else if (pointLeft) {
    // Pointing aggressively LEFT at the busted Prankster while barking "NEXT!", riding crop in right hand!
    leftHandTarget = {
      x: shoulder.x - 186 - slamAmount * 84 - pointJab,
      y: shoulder.y + 34 - slamAmount * 14 + pointJab * 0.3,
    };
    rightHandTarget = {
      x: shoulder.x + 158 - slamAmount * 32,
      y: shoulder.y + 88 - slamAmount * 44 + cropJab,
    };
  } else {
    leftHandTarget = {
      x: shoulder.x - 165 + slamAmount * 40,
      y: shoulder.y + 82 - slamAmount * 52 + cropJab,
    };
    rightHandTarget = {
      x: shoulder.x + 178 + slamAmount * 84 + pointJab,
      y: shoulder.y + 42 + slamAmount * 14 + pointJab * 0.35,
    };
  }

  const neckTop = bean.toWorld(0, 0.95);
  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(torsoLean) * 86,
    y: neckTop.y - 88 - talkOpen * 5 + Math.max(0, headNod) * 32,
  };
  const headTilt = torsoLean * 0.45 + headNod + Math.sin(sec * 18) * talkOpen * 0.04;

  const armSegLen = 152;
  const legSegLen = 148;
  const facingRight = facing >= 0;

  // LAYER 1: Legs + Heavy Officer Boots
  for (const side of (facingRight ? ["L", "R"] : ["R", "L"]) as Array<"L" | "R">) {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = facingRight ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 15.5, ink, limbHi);
    drawLineFoot(ctx, end, facing, side === "L" ? -leftLift * 0.005 : -rightLift * 0.005, ink);
  }

  // LAYER 2: Back arm (holding riding crop)
  if (!pointLeft) {
    const { end: leftEnd } = drawLimb(
      ctx,
      leftShoulder,
      leftHandTarget,
      armSegLen,
      armSegLen,
      1,
      14.5,
      ink,
      limbHi,
      "L",
    );
    drawRidingCrop(
      ctx,
      leftEnd,
      mood === "furious" ? -2.35 + slamAmount * 0.65 + Math.sin(sec * 10) * 0.14 : -2.6,
      ink,
    );
    drawDotHand(ctx, leftEnd, 21.5, GENERAL_APPEARANCE);
  } else {
    const { end: rightEnd } = drawLimb(
      ctx,
      rightShoulder,
      rightHandTarget,
      armSegLen,
      armSegLen,
      -1,
      14.5,
      ink,
      limbHi,
      "R",
    );
    drawRidingCrop(ctx, rightEnd, -0.75 - slamAmount * 0.55 + Math.sin(sec * 10) * 0.14, ink);
    drawDotHand(ctx, rightEnd, 21.5, GENERAL_APPEARANCE);
  }

  // LAYER 3: Heavily Decorated Dark-Olive Commander Coat + Gold Epaulet Tassels
  drawGeneralCoat(ctx, bean, facing, sec, GENERAL_APPEARANCE);

  // LAYER 4: Scowling / Inspecting / Approving General Head + Oversized Cap casting Brow Shadow
  drawGeneralHead(
    ctx,
    headCenter,
    headTilt,
    facing,
    talkOpen,
    fury,
    sec,
    GENERAL_APPEARANCE,
    mood,
    blink,
  );

  // LAYER 5: Foreground Arm (pointing right, pointing LEFT at Prankster, or resting on hip during inspect!)
  if (mood === "inspect_blink" || mood === "approving_nod") {
    const { end: rightEnd } = drawLimb(
      ctx,
      rightShoulder,
      rightHandTarget,
      armSegLen,
      armSegLen,
      -1,
      14.5,
      ink,
      limbHi,
      "R",
    );
    drawDotHand(ctx, rightEnd, 21.5, GENERAL_APPEARANCE);
  } else if (pointLeft) {
    const { end: leftEnd } = drawLimb(
      ctx,
      leftShoulder,
      leftHandTarget,
      armSegLen,
      armSegLen,
      1,
      14.5,
      ink,
      limbHi,
      "L",
    );
    drawPointingGloveHand(ctx, leftEnd, Math.PI - 0.1 - slamAmount * 0.12, GENERAL_APPEARANCE);
    if (slamAmount > 0.55) {
      const burstA = Math.min(1, (slamAmount - 0.55) / 0.35);
      ctx.save();
      ctx.translate(leftEnd.x - 56, leftEnd.y + 4);
      ctx.globalAlpha = burstA * 0.94;
      for (let i = 0; i < 6; i++) {
        const a = Math.PI - 0.85 + (i / 5) * 1.7;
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
  } else {
    const { end: rightEnd } = drawLimb(
      ctx,
      rightShoulder,
      rightHandTarget,
      armSegLen,
      armSegLen,
      -1,
      14.5,
      ink,
      limbHi,
      "R",
    );
    const pointAngle = 0.08 + slamAmount * 0.16;
    drawPointingGloveHand(ctx, rightEnd, pointAngle, GENERAL_APPEARANCE);

    if (slamAmount > 0.55) {
      const burstA = Math.min(1, (slamAmount - 0.55) / 0.35);
      ctx.save();
      ctx.translate(rightEnd.x + 56, rightEnd.y + 8);
      ctx.globalAlpha = burstA * 0.94;
      for (let i = 0; i < 6; i++) {
        const a = -0.85 + (i / 5) * 1.7;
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
  }

  ctx.restore();
}

export const General25D: React.FC<General25DProps> = (props) => {
  const { position, rotationY = 0, worldHeight = 4.18 } = props;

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

  const shadowTex = useMemo(() => {
    const sc = document.createElement("canvas");
    sc.width = 256;
    sc.height = 256;
    const sctx = sc.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 16, 128, 128, 120);
      grad.addColorStop(0, "rgba(20, 28, 18, 0.48)");
      grad.addColorStop(0.6, "rgba(20, 28, 18, 0.18)");
      grad.addColorStop(1, "rgba(20, 28, 18, 0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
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
    drawGeneralCanvas(ctx, canvas.width, canvas.height, props);
    texture.needsUpdate = true;
  }

  const aspect = 1024 / 1536;
  const planeHeight = worldHeight / 0.72;
  const planeWidth = planeHeight * aspect;
  const groundNormFromBottom = 1 - 1368 / 1536;
  const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.72, 0.78]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <mesh position={[0, planeCenterY, 0]} renderOrder={5}>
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
