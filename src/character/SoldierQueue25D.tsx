import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  DEFAULT_APPEARANCE,
  drawDetailedMilitaryBeanOutfit,
  drawDotHand,
  drawLimb,
  drawLineFoot,
  type BeanGeometry,
  type CharacterAppearance,
} from "./drawCharacter";
import {
  drawDynamicStroke,
  sampleCubicBezier,
  sampleQuadBezier,
  traceClosedPolygon,
  type Vec2,
} from "./dynamicStroke";
import { organicWave } from "./motionEngine";

type BodyShape =
  | "tall_lanky"
  | "short_stout"
  | "broad_buff"
  | "round_plump"
  | "compact_slim"
  | "blocky_sturdy";

type HeadShape =
  | "tall_oval"
  | "wide_round"
  | "square_jaw"
  | "pear_cheek"
  | "bean_soft"
  | "capsule_long";

type HairStyle =
  | "flat_top"
  | "pompadour"
  | "spiky"
  | "curly_afro"
  | "side_part"
  | "high_bun"
  | "bob_cut"
  | "bald_shine"
  | "beret"
  | "pot_helmet";

type FacialHair = "none" | "handlebar" | "walrus" | "goatee" | "short_beard";

type QueueExpression =
  | "impatient"
  | "watch_check"
  | "bored"
  | "yawn"
  | "cheerful"
  | "nervous"
  | "skeptical"
  | "grumpy";

type ArmPose = "hips" | "watch" | "crossed" | "relaxed" | "scratch_head" | "paperwork";

type QueueSoldierSpec = {
  id: number;
  position: [number, number, number];
  worldHeight: number;
  facing: number; // +0.35 right, -0.35 left
  body: BodyShape;
  head: HeadShape;
  hair: HairStyle;
  hairColor: string;
  hairHighlight: string;
  facialHair: FacialHair;
  glasses?: boolean;
  expression: QueueExpression;
  armPose: ArmPose;
  beretColor?: string;
  bobPhase: number;
  impatience: number;
};

/**
 * 26 distinct queuing soldiers arranged in a natural, generously spaced single-file line
 * starting directly IN FRONT OF THE TENT ENTRANCE (`x = -3.55, z = -0.15`, right behind the
 * painted waiting line & "1 MIN MAX!" signpost), extending cleanly outward to the left with
 * zero head-stacking, curving broadly around the left meadow (`x = -9.22`), sweeping smoothly
 * across the field cleanly behind the collapsible rear tent wall (`z <= -6.1`, never standing on
 * the fallen wall!), and winding up across the far rolling hills!
 */
const QUEUE_SOLDIERS: QueueSoldierSpec[] = [
  // ---- FRONT OF LINE: Clean, side-by-side single-file straight in front of the left tent entrance! ----
  {
    id: 0,
    position: [-3.55, 0, -0.15],
    worldHeight: 3.68,
    facing: 0.56,
    body: "tall_lanky",
    head: "tall_oval",
    hair: "flat_top",
    hairColor: "#261B15",
    hairHighlight: "#543C30",
    facialHair: "handlebar",
    expression: "watch_check",
    armPose: "watch",
    bobPhase: 0.2,
    impatience: 1.45,
  },
  {
    id: 1,
    position: [-4.68, 0, -0.26],
    worldHeight: 3.04,
    facing: 0.52,
    body: "short_stout",
    head: "wide_round",
    hair: "bald_shine",
    hairColor: "#5E3C29",
    hairHighlight: "#8E6044",
    facialHair: "walrus",
    expression: "impatient",
    armPose: "hips",
    bobPhase: 1.4,
    impatience: 1.35,
  },
  {
    id: 2,
    position: [-5.82, 0, -0.45],
    worldHeight: 3.44,
    facing: 0.48,
    body: "compact_slim",
    head: "pear_cheek",
    hair: "high_bun",
    hairColor: "#A84E27",
    hairHighlight: "#D47849",
    facialHair: "none",
    glasses: true,
    expression: "skeptical",
    armPose: "crossed",
    bobPhase: 2.3,
    impatience: 1.0,
  },
  {
    id: 3,
    position: [-6.95, 0, -0.78],
    worldHeight: 3.66,
    facing: 0.44,
    body: "broad_buff",
    head: "square_jaw",
    hair: "pompadour",
    hairColor: "#1D1A24",
    hairHighlight: "#484259",
    facialHair: "none",
    expression: "grumpy",
    armPose: "crossed",
    bobPhase: 3.1,
    impatience: 1.2,
  },
  {
    id: 4,
    position: [-8.0, 0, -1.34],
    worldHeight: 3.18,
    facing: 0.38,
    body: "round_plump",
    head: "bean_soft",
    hair: "curly_afro",
    hairColor: "#241914",
    hairHighlight: "#523B30",
    facialHair: "none",
    expression: "yawn",
    armPose: "scratch_head",
    bobPhase: 4.0,
    impatience: 0.78,
  },

  // ---- WIDE SMOOTH FAR-LEFT MEADOW BEND (no vertical head-stacking behind front line!) ----
  {
    id: 5,
    position: [-8.82, 0, -2.2],
    worldHeight: 3.38,
    facing: 0.24,
    body: "blocky_sturdy",
    head: "capsule_long",
    hair: "beret",
    hairColor: "#D6A348",
    hairHighlight: "#F5CA78",
    beretColor: "#9E3540",
    facialHair: "goatee",
    expression: "bored",
    armPose: "hips",
    bobPhase: 0.8,
    impatience: 0.9,
  },
  {
    id: 6,
    position: [-9.22, 0, -3.32],
    worldHeight: 3.62,
    facing: 0.04,
    body: "tall_lanky",
    head: "tall_oval",
    hair: "spiky",
    hairColor: "#4D3022",
    hairHighlight: "#7E533E",
    facialHair: "none",
    glasses: true,
    expression: "nervous",
    armPose: "paperwork",
    bobPhase: 1.9,
    impatience: 1.5,
  },
  {
    id: 7,
    position: [-8.95, 0, -4.48],
    worldHeight: 2.98,
    facing: -0.22,
    body: "short_stout",
    head: "wide_round",
    hair: "pot_helmet",
    hairColor: "#2B1E17",
    hairHighlight: "#5A4234",
    facialHair: "short_beard",
    expression: "grumpy",
    armPose: "crossed",
    bobPhase: 2.7,
    impatience: 1.15,
  },
  {
    id: 8,
    position: [-8.12, 0, -5.36],
    worldHeight: 3.42,
    facing: -0.36,
    body: "compact_slim",
    head: "pear_cheek",
    hair: "bob_cut",
    hairColor: "#1E1B26",
    hairHighlight: "#49435A",
    facialHair: "none",
    expression: "watch_check",
    armPose: "watch",
    bobPhase: 3.6,
    impatience: 1.4,
  },

  // ---- BACK-MEADOW SWEEP BEHIND TENT (cleanly behind collapsed rear wall z = -5.1!) ----
  {
    id: 9,
    position: [-6.98, 0, -5.88],
    worldHeight: 3.72,
    facing: -0.42,
    body: "broad_buff",
    head: "square_jaw",
    hair: "side_part",
    hairColor: "#C89542",
    hairHighlight: "#EBC070",
    facialHair: "handlebar",
    expression: "impatient",
    armPose: "hips",
    bobPhase: 4.5,
    impatience: 1.25,
  },
  {
    id: 10,
    position: [-5.78, 0.02, -6.18],
    worldHeight: 3.14,
    facing: -0.44,
    body: "round_plump",
    head: "wide_round",
    hair: "spiky",
    hairColor: "#B3562B",
    hairHighlight: "#DF8050",
    facialHair: "none",
    expression: "cheerful",
    armPose: "relaxed",
    bobPhase: 5.2,
    impatience: 0.85,
  },
  {
    id: 11,
    position: [-4.56, 0.04, -6.36],
    worldHeight: 3.5,
    facing: -0.44,
    body: "blocky_sturdy",
    head: "capsule_long",
    hair: "flat_top",
    hairColor: "#898E99",
    hairHighlight: "#B8BDC7",
    facialHair: "walrus",
    glasses: true,
    expression: "bored",
    armPose: "crossed",
    bobPhase: 0.5,
    impatience: 0.72,
  },
  {
    id: 12,
    position: [-3.35, 0.06, -6.48],
    worldHeight: 3.3,
    facing: -0.44,
    body: "compact_slim",
    head: "bean_soft",
    hair: "beret",
    hairColor: "#3A251C",
    hairHighlight: "#694739",
    beretColor: "#3E5438",
    facialHair: "none",
    expression: "skeptical",
    armPose: "paperwork",
    bobPhase: 1.6,
    impatience: 1.1,
  },
  {
    id: 13,
    position: [-2.14, 0.08, -6.56],
    worldHeight: 3.64,
    facing: -0.44,
    body: "tall_lanky",
    head: "tall_oval",
    hair: "curly_afro",
    hairColor: "#1F1815",
    hairHighlight: "#4C3C35",
    facialHair: "goatee",
    expression: "yawn",
    armPose: "scratch_head",
    bobPhase: 2.4,
    impatience: 0.82,
  },
  {
    id: 14,
    position: [-0.92, 0.09, -6.62],
    worldHeight: 3.04,
    facing: -0.44,
    body: "short_stout",
    head: "pear_cheek",
    hair: "pompadour",
    hairColor: "#543424",
    hairHighlight: "#865840",
    facialHair: "none",
    expression: "impatient",
    armPose: "hips",
    bobPhase: 3.3,
    impatience: 1.3,
  },
  {
    id: 15,
    position: [0.3, 0.09, -6.65],
    worldHeight: 3.52,
    facing: -0.44,
    body: "broad_buff",
    head: "square_jaw",
    hair: "pot_helmet",
    hairColor: "#261B15",
    hairHighlight: "#523C30",
    facialHair: "short_beard",
    expression: "grumpy",
    armPose: "crossed",
    bobPhase: 4.1,
    impatience: 1.0,
  },
  {
    id: 16,
    position: [1.52, 0.08, -6.68],
    worldHeight: 3.34,
    facing: -0.42,
    body: "compact_slim",
    head: "bean_soft",
    hair: "high_bun",
    hairColor: "#211C24",
    hairHighlight: "#4D4354",
    facialHair: "none",
    expression: "watch_check",
    armPose: "watch",
    bobPhase: 4.9,
    impatience: 1.38,
  },
  {
    id: 17,
    position: [2.74, 0.06, -6.78],
    worldHeight: 3.16,
    facing: -0.38,
    body: "round_plump",
    head: "wide_round",
    hair: "bald_shine",
    hairColor: "#8A8E98",
    hairHighlight: "#BABEC7",
    facialHair: "handlebar",
    glasses: true,
    expression: "bored",
    armPose: "relaxed",
    bobPhase: 5.7,
    impatience: 0.72,
  },

  // ---- FAR-RIGHT MEADOW LOOP & ROLLING HILL S-CURVE TAIL ----
  {
    id: 18,
    position: [3.92, 0.05, -7.12],
    worldHeight: 3.7,
    facing: -0.26,
    body: "tall_lanky",
    head: "capsule_long",
    hair: "side_part",
    hairColor: "#B8592C",
    hairHighlight: "#E08253",
    facialHair: "none",
    expression: "nervous",
    armPose: "paperwork",
    bobPhase: 0.9,
    impatience: 1.45,
  },
  {
    id: 19,
    position: [4.94, 0.08, -7.78],
    worldHeight: 3.4,
    facing: -0.04,
    body: "blocky_sturdy",
    head: "square_jaw",
    hair: "beret",
    hairColor: "#3D271E",
    hairHighlight: "#6E493A",
    beretColor: "#2F465E",
    facialHair: "walrus",
    expression: "skeptical",
    armPose: "hips",
    bobPhase: 1.8,
    impatience: 1.05,
  },
  {
    id: 20,
    position: [5.28, 0.16, -8.88],
    worldHeight: 3.02,
    facing: 0.24,
    body: "short_stout",
    head: "pear_cheek",
    hair: "bob_cut",
    hairColor: "#D9A84C",
    hairHighlight: "#F5CF7E",
    facialHair: "none",
    expression: "cheerful",
    armPose: "relaxed",
    bobPhase: 2.6,
    impatience: 0.92,
  },
  {
    id: 21,
    position: [4.35, 0.28, -9.46],
    worldHeight: 3.55,
    facing: 0.42,
    body: "broad_buff",
    head: "wide_round",
    hair: "spiky",
    hairColor: "#221B18",
    hairHighlight: "#4E3F39",
    facialHair: "goatee",
    expression: "impatient",
    armPose: "crossed",
    bobPhase: 3.5,
    impatience: 1.25,
  },
  {
    id: 22,
    position: [3.1, 0.4, -9.58],
    worldHeight: 3.48,
    facing: 0.44,
    body: "blocky_sturdy",
    head: "tall_oval",
    hair: "pot_helmet",
    hairColor: "#3A261E",
    hairHighlight: "#684638",
    facialHair: "none",
    expression: "bored",
    armPose: "relaxed",
    bobPhase: 4.2,
    impatience: 0.85,
  },
  {
    id: 23,
    position: [1.82, 0.5, -9.66],
    worldHeight: 3.72,
    facing: 0.44,
    body: "tall_lanky",
    head: "capsule_long",
    hair: "pompadour",
    hairColor: "#1C1A24",
    hairHighlight: "#474259",
    facialHair: "none",
    expression: "yawn",
    armPose: "scratch_head",
    bobPhase: 5.0,
    impatience: 0.78,
  },
  {
    id: 24,
    position: [0.54, 0.55, -9.74],
    worldHeight: 3.08,
    facing: 0.44,
    body: "round_plump",
    head: "wide_round",
    hair: "curly_afro",
    hairColor: "#4D3122",
    hairHighlight: "#7D543D",
    facialHair: "short_beard",
    expression: "impatient",
    armPose: "hips",
    bobPhase: 0.4,
    impatience: 1.22,
  },
  {
    id: 25,
    position: [-0.74, 0.52, -9.82],
    worldHeight: 3.42,
    facing: 0.44,
    body: "compact_slim",
    head: "bean_soft",
    hair: "flat_top",
    hairColor: "#D19E45",
    hairHighlight: "#F2C672",
    facialHair: "none",
    glasses: true,
    expression: "watch_check",
    armPose: "watch",
    bobPhase: 1.3,
    impatience: 1.35,
  },
];

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function computeNpcBlink(t: number, seed: number): number {
  const cycleLen = 2.9 + (seed % 5) * 0.35;
  const cycleIdx = Math.floor((t + seed * 1.9) / cycleLen);
  const localT = (((t + seed * 1.9) % cycleLen) + cycleLen) % cycleLen;
  const blinkCenter = 0.5 + hash01(cycleIdx + seed * 17) * (cycleLen - 1.0);
  const dt = Math.abs(localT - blinkCenter);
  if (dt > 0.085) return 0;
  const u = 1 - dt / 0.085;
  return Math.sin(u * Math.PI * 0.5) ** 1.5;
}

function computeNpcSaccade(t: number, seed: number, facing: number): Vec2 {
  const stepLen = 1.45 + (seed % 4) * 0.25;
  const idx = Math.floor((t + seed * 2.1) / stepLen);
  const frac = ((t + seed * 2.1) % stepLen) / stepLen;
  const dart = frac < 0.86 ? 0 : (frac - 0.86) / 0.14;
  const s = dart * dart * (3 - 2 * dart);
  const cx0 = (hash01(idx * 13 + seed) - 0.5) * 0.72 + facing * 0.4;
  const cx1 = (hash01((idx + 1) * 13 + seed) - 0.5) * 0.72 + facing * 0.4;
  const cy0 = (hash01(idx * 29 + seed) - 0.5) * 0.38;
  const cy1 = (hash01((idx + 1) * 29 + seed) - 0.5) * 0.38;
  return { x: cx0 + (cx1 - cx0) * s, y: cy0 + (cy1 - cy0) * s };
}

/**
 * Generates a curved BeanGeometry tailored to each NPC's unique BodyShape so Pip's exact
 * `drawDetailedMilitaryBeanOutfit` (all 16 uniform layers + dynamic line weight!) conforms natively!
 */
function buildVariedBeanTorso(
  body: BodyShape,
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  facing: number,
  segments = 64,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 260;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;

  const beanCurve = spineBend + facing * 0.11;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 32,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 32,
  };

  const shapeParams: Record<
    BodyShape,
    { baseHalfW: number; chestMod: number; waistMod: number; hipMod: number; squircle: number }
  > = {
    tall_lanky: { baseHalfW: 84, chestMod: 0.08, waistMod: -0.09, hipMod: 0.02, squircle: 0.05 },
    short_stout: { baseHalfW: 132, chestMod: -0.02, waistMod: 0.14, hipMod: 0.16, squircle: 0.07 },
    broad_buff: { baseHalfW: 114, chestMod: 0.32, waistMod: -0.2, hipMod: -0.06, squircle: 0.08 },
    round_plump: { baseHalfW: 134, chestMod: 0.04, waistMod: 0.14, hipMod: 0.08, squircle: 0.02 },
    compact_slim: { baseHalfW: 88, chestMod: 0.07, waistMod: -0.14, hipMod: 0.05, squircle: 0.05 },
    blocky_sturdy: { baseHalfW: 114, chestMod: 0.08, waistMod: -0.02, hipMod: 0.06, squircle: 0.16 },
  };
  const sp = shapeParams[body];
  const baseHalfW = (sp.baseHalfW + breath * 4.5) * squashX;
  const baseHalfH = height * 0.55;

  const toWorld = (u: number, v: number): Vec2 => {
    const chestBroad = 1 + sp.chestMod * Math.exp(-((v - 0.52) ** 2) * 2.8);
    const topCapTaper = 1 - 0.07 * Math.max(0, v - 0.55);
    const hipCurve = 1 + sp.hipMod * Math.max(0, -v - 0.22);
    const waistShape = 1 + sp.waistMod * Math.exp(-((v + 0.16) ** 2) * 4.4);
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
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const v = -sa;
    const round = 1 + sp.squircle * Math.sin(2 * a) ** 2;
    outline.push(toWorld(ca * round, v));
  }

  return { outline, spineMid, toWorld };
}

/**
 * Generates varied 64-point head contours in 1024x1536 logical space matching Pip's organic line-art craft.
 */
function buildNpcHeadPoints(
  head: HeadShape,
  cx: number,
  cy: number,
  facing: number,
  segments = 64,
): { pts: Vec2[]; rx: number; ry: number } {
  const dims: Record<HeadShape, { rx: number; ry: number; cheek: number; squircle: number }> = {
    tall_oval: { rx: 94, ry: 128, cheek: 0.04, squircle: 0.02 },
    wide_round: { rx: 128, ry: 108, cheek: 0.14, squircle: 0.02 },
    square_jaw: { rx: 114, ry: 112, cheek: 0.1, squircle: 0.18 },
    pear_cheek: { rx: 112, ry: 114, cheek: 0.24, squircle: 0.04 },
    bean_soft: { rx: 108, ry: 118, cheek: 0.12, squircle: 0.03 },
    capsule_long: { rx: 98, ry: 132, cheek: 0.04, squircle: 0.12 },
  };
  const d = dims[head];
  const pts: Vec2[] = [];

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cheekFullness = 1 + d.cheek * Math.max(0, sa) - 0.04 * Math.cos(2 * a);
    const squircle = 1 + d.squircle * Math.sin(2 * a) ** 2;
    const wave = 0.022 * Math.sin(2 * a + 0.4) + facing * 0.045 * ca * Math.max(0, sa + 0.3);
    pts.push({
      x: cx + ca * d.rx * (cheekFullness * squircle + wave),
      y: cy + sa * d.ry * squircle,
    });
  }
  return { pts, rx: d.rx, ry: d.ry };
}

function drawNpcHeadAndFace(
  ctx: CanvasRenderingContext2D,
  spec: QueueSoldierSpec,
  headCenter: Vec2,
  headTilt: number,
  liveFacing: number,
  blink: number,
  gaze: Vec2,
  yawnAmount: number,
  talkOpen: number,
  shockAmount: number,
  skepticalLook: number,
  sec: number,
  appearance: CharacterAppearance,
): void {
  const ink = appearance.outfit.inkColor;
  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);
  ctx.rotate(headTilt);

  const { pts: headPts, rx, ry } = buildNpcHeadPoints(spec.head, 0, 0, liveFacing, 64);

  // 1. LUMINOUS PORCELAIN HEAD FILL + VOLUME SHADOW + ROSY BLUSH (exact Pip shader quality!)
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  const skinGrad = ctx.createRadialGradient(-rx * 0.28, -ry * 0.34, rx * 0.12, 0, 0, Math.max(rx, ry) * 1.24);
  skinGrad.addColorStop(0, "#FFFFFF");
  skinGrad.addColorStop(0.66, "#FFFDF9");
  skinGrad.addColorStop(1, "#EAE0D9");
  ctx.fillStyle = skinGrad;
  ctx.fill();

  ctx.clip();
  // Soft lower-right volume shadow crescent
  ctx.fillStyle = "rgba(180, 165, 168, 0.22)";
  ctx.beginPath();
  ctx.ellipse(rx * 0.45, ry * 0.48, rx * 0.9, ry * 0.78, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Warm rosy cheek blush
  const faceX = liveFacing * rx * 0.26;
  const faceY = 8;
  const perspScale = 1 - Math.abs(liveFacing) * 0.12;
  ctx.fillStyle = "#FF92A5";
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.ellipse(faceX - 48 * perspScale, faceY + 26, 22, 13, 0, 0, Math.PI * 2);
  ctx.ellipse(faceX + 48 * perspScale, faceY + 26, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. BOLD DYNAMIC CALLIGRAPHIC HEAD CONTOUR (exact Pip weight modulation!)
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 12.6,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.74,
    lightModulation: 0.66,
    color: ink,
    closed: true,
  });

  // 3. FACIAL HAIR (Short Beard / Goatee with dynamic stroke!)
  if (spec.facialHair === "short_beard") {
    const jawPts: Vec2[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = 0.14 + (i / 24) * (Math.PI - 0.28);
      jawPts.push({ x: Math.cos(a) * rx * 0.99, y: Math.sin(a) * ry * 1.02 });
    }
    const innerPts = sampleQuadBezier(
      { x: -rx * 0.94, y: ry * 0.18 },
      { x: faceX, y: ry * 0.56 },
      { x: rx * 0.94, y: ry * 0.18 },
      18,
    );
    const poly = [...jawPts, ...innerPts];
    ctx.save();
    traceClosedPolygon(ctx, poly);
    const bg = ctx.createLinearGradient(0, 0, 0, ry);
    bg.addColorStop(0, spec.hairHighlight);
    bg.addColorStop(0.55, spec.hairColor);
    bg.addColorStop(1, "#18100D");
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, poly, { baseWidth: 7.4, color: ink, closed: true });
  } else if (spec.facialHair === "goatee") {
    const gPts: Vec2[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      gPts.push({ x: faceX + Math.cos(a) * 28, y: ry * 0.72 + Math.sin(a) * 24 });
    }
    ctx.save();
    traceClosedPolygon(ctx, gPts);
    ctx.fillStyle = spec.hairColor;
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, gPts, { baseWidth: 5.8, color: ink, closed: true });
  }

  // 4. LIVING GLOSSY EYES, BLINKING, DYNAMIC EYELIDS & EXPRESSIVE BROWS!
  const eyeSpacing = 33 * perspScale;
  const eyeY = faceY - 6;

  const isShocked = shockAmount > 0.35;
  const isYawning = yawnAmount > 0.35;
  const baseLidDroop = isShocked
    ? 0
    : isYawning
      ? 0.85
      : spec.expression === "bored"
        ? 0.52
        : spec.expression === "impatient" ||
            spec.expression === "grumpy" ||
            spec.expression === "watch_check"
          ? 0.34
          : spec.expression === "skeptical" || skepticalLook > 0.3
            ? 0.24
            : 0;

  for (const side of [-1, 1] as const) {
    const depthShrink = 1 - (side * liveFacing < 0 ? Math.abs(liveFacing) * 0.16 : 0);
    const ex = faceX + side * eyeSpacing;
    const ey = eyeY;

    if (isYawning) {
      const arc = sampleQuadBezier(
        { x: ex - 15 * depthShrink, y: ey + 4 },
        { x: ex, y: ey - 13 },
        { x: ex + 15 * depthShrink, y: ey + 4 },
        14,
      );
      drawDynamicStroke(ctx, arc, {
        baseWidth: 5.8,
        taper: (t) => 0.55 + 0.65 * Math.sin(t * Math.PI),
        color: ink,
      });
    } else if (blink > 0.7) {
      const closed = sampleQuadBezier(
        { x: ex - 14 * depthShrink, y: ey + 2 },
        { x: ex, y: ey + 7 },
        { x: ex + 14 * depthShrink, y: ey + 2 },
        12,
      );
      drawDynamicStroke(ctx, closed, {
        baseWidth: 5.2,
        taper: (t) => 0.55 + 0.65 * Math.sin(t * Math.PI),
        color: ink,
      });
    } else {
      const openScale = Math.max(0.2, 1 - blink * 0.9);
      const eyeRx = (isShocked ? 15.2 : 13.0) * depthShrink;
      const eyeRy = (isShocked ? 21.5 : 17.8) * openScale;
      const gx = gaze.x * 5.2;
      const gy = gaze.y * 4.2;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx, eyeRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();

      // Violet-indigo lower iris bounce glow (exact Pip eye shader!)
      ctx.beginPath();
      ctx.ellipse(
        ex + gx * 0.62,
        ey + gy * 0.62 + eyeRy * 0.34,
        eyeRx * 0.58,
        eyeRy * 0.34,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = "rgba(110, 100, 180, 0.42)";
      ctx.fill();

      // Double white specular catchlights
      ctx.beginPath();
      ctx.ellipse(
        ex + gx * 0.62 - eyeRx * 0.28,
        ey + gy * 0.62 - eyeRy * 0.32,
        eyeRx * 0.36,
        eyeRy * 0.28,
        -0.3,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(
        ex + gx * 0.62 + eyeRx * 0.28,
        ey + gy * 0.62 + eyeRy * 0.24,
        Math.max(1.8, eyeRx * 0.16),
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.fill();

      if (baseLidDroop > 0.05) {
        const lidDropY = ey - eyeRy + eyeRy * 1.42 * baseLidDroop;
        const slant =
          spec.expression === "impatient" || spec.expression === "grumpy" ? side * 4.4 : 0;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx + 2.5, eyeRy + 2.5, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(ex - eyeRx - 8, ey - eyeRy - 12);
        ctx.lineTo(ex + eyeRx + 8, ey - eyeRy - 12);
        ctx.lineTo(ex + eyeRx + 8, lidDropY - slant);
        ctx.lineTo(ex - eyeRx - 8, lidDropY + slant);
        ctx.closePath();
        ctx.fillStyle = "#FFFDF9";
        ctx.fill();
        ctx.restore();

        const lidLine = sampleQuadBezier(
          { x: ex - eyeRx - 3, y: lidDropY + slant },
          { x: ex, y: lidDropY },
          { x: ex + eyeRx + 3, y: lidDropY - slant },
          12,
        );
        drawDynamicStroke(ctx, lidLine, {
          baseWidth: 4.2,
          taper: (t) => 0.55 + 0.65 * Math.sin(t * Math.PI),
          color: ink,
        });
      }
      ctx.restore();
    }

    // Dynamic calligraphic eyebrows reacting live!
    let browRaise = 0.08;
    let browTilt = 0;
    if (isShocked) {
      browRaise = 0.92;
      browTilt = -0.15;
    } else if (skepticalLook > 0.3 || spec.expression === "skeptical") {
      browRaise = side === 1 ? 0.65 : -0.15;
      browTilt = side === 1 ? -0.1 : 0.45;
    } else if (spec.expression === "impatient" || spec.expression === "grumpy") {
      browRaise = -0.25;
      browTilt = 0.85;
    } else if (spec.expression === "watch_check") {
      browRaise = -0.12;
      browTilt = 0.55;
    } else if (spec.expression === "nervous") {
      browRaise = 0.36;
      browTilt = -0.75;
    } else if (spec.expression === "cheerful") {
      browRaise = 0.35;
      browTilt = 0.05;
    }

    const bx = faceX + side * eyeSpacing;
    const by = eyeY - 28 - browRaise * 10;
    const tiltDelta = browTilt * 9 * side;
    const bPts = sampleQuadBezier(
      { x: bx - 15 * depthShrink, y: by - tiltDelta * 0.5 },
      { x: bx, y: by - 4.5 - browRaise * 2.4 },
      { x: bx + 15 * depthShrink, y: by + tiltDelta * 0.5 },
      14,
    );
    drawDynamicStroke(ctx, bPts, {
      baseWidth: 5.4,
      minWidthRatio: 0.45,
      maxWidthRatio: 1.28,
      taper: (t) => 0.48 + 0.72 * Math.sin(t * Math.PI),
      color: ink,
    });
  }

  // Optional Round Military Spectacles with glossy glass glint
  if (spec.glasses) {
    ctx.save();
    for (const side of [-1, 1] as const) {
      const gx = faceX + side * eyeSpacing;
      ctx.fillStyle = "rgba(215, 240, 255, 0.24)";
      ctx.beginPath();
      ctx.arc(gx, eyeY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2A2438";
      ctx.lineWidth = 6.2;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(gx - 12, eyeY - 12);
      ctx.lineTo(gx - 4, eyeY - 16);
      ctx.stroke();
    }
    ctx.strokeStyle = "#2A2438";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(faceX - eyeSpacing + 24, eyeY);
    ctx.lineTo(faceX + eyeSpacing - 24, eyeY);
    ctx.stroke();
    ctx.restore();
  }

  // Mustaches (Handlebar / Walrus with dynamic outlines!)
  const my = faceY + 32;
  if (spec.facialHair === "handlebar") {
    const w = 48 * perspScale;
    const mPts = [
      ...sampleQuadBezier({ x: faceX, y: my - 16 }, { x: faceX + w * 0.65, y: my - 24 }, { x: faceX + w, y: my - 4 }, 12),
      ...sampleQuadBezier({ x: faceX + w, y: my - 4 }, { x: faceX + w * 0.45, y: my + 6 }, { x: faceX, y: my - 4 }, 12),
      ...sampleQuadBezier({ x: faceX, y: my - 4 }, { x: faceX - w * 0.45, y: my + 6 }, { x: faceX - w, y: my - 4 }, 12),
      ...sampleQuadBezier({ x: faceX - w, y: my - 4 }, { x: faceX - w * 0.65, y: my - 24 }, { x: faceX, y: my - 16 }, 12),
    ];
    ctx.save();
    traceClosedPolygon(ctx, mPts);
    ctx.fillStyle = spec.hairColor;
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, mPts, { baseWidth: 4.8, color: ink, closed: true });
  } else if (spec.facialHair === "walrus") {
    const w = 46 * perspScale;
    const mPts = [
      ...sampleQuadBezier({ x: faceX - w, y: my + 6 }, { x: faceX, y: my - 24 }, { x: faceX + w, y: my + 6 }, 14),
      ...sampleQuadBezier({ x: faceX + w, y: my + 6 }, { x: faceX, y: my + 20 }, { x: faceX - w, y: my + 6 }, 14),
    ];
    ctx.save();
    traceClosedPolygon(ctx, mPts);
    ctx.fillStyle = spec.hairColor;
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, mPts, { baseWidth: 5.2, color: ink, closed: true });
  }

  // 5. ANIMATED LIVING MOUTHS (Shocked O-Gasp, Big Yawn, Talking/Grumbling Syllables, Smiles, Scowls!)
  const mx = faceX + liveFacing * 3;
  if (isShocked || isYawning) {
    const oRx = (isShocked ? 17 : 21 * yawnAmount) * perspScale;
    const oRy = isShocked ? 22 : 28 * yawnAmount;
    const oPts: Vec2[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      oPts.push({ x: mx + Math.cos(a) * oRx, y: my + 5 + Math.sin(a) * oRy });
    }
    ctx.save();
    traceClosedPolygon(ctx, oPts);
    ctx.clip();
    ctx.fillStyle = "#5B2336";
    ctx.fill();
    ctx.fillStyle = "#F06E85";
    ctx.beginPath();
    ctx.ellipse(mx, my + 5 + oRy * 0.55, oRx * 0.72, oRy * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, oPts, { baseWidth: 5.2, color: ink, closed: true });
  } else if (talkOpen > 0.16) {
    const w = 21 * perspScale;
    const h = 10 + talkOpen * 18;
    const topE = sampleQuadBezier({ x: mx - w, y: my }, { x: mx, y: my - 3 }, { x: mx + w, y: my }, 12);
    const botE = sampleQuadBezier({ x: mx + w, y: my }, { x: mx, y: my + h + 8 }, { x: mx - w, y: my }, 12);
    const poly = [...topE, ...botE.slice(1)];
    ctx.save();
    traceClosedPolygon(ctx, poly);
    ctx.clip();
    ctx.fillStyle = "#572235";
    ctx.fill();
    ctx.fillStyle = "#F06E85";
    ctx.beginPath();
    ctx.ellipse(mx, my + h * 0.72, w * 0.65, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, poly, { baseWidth: 4.8, color: ink, closed: true });
  } else if (spec.expression === "nervous") {
    const w = 22 * perspScale;
    const waveY = Math.sin(sec * 16 + spec.bobPhase) * 2.5;
    const mPts = sampleCubicBezier(
      { x: mx - w, y: my + 4 },
      { x: mx - w * 0.3, y: my - 4 + waveY },
      { x: mx + w * 0.3, y: my + 12 - waveY },
      { x: mx + w, y: my + 2 },
      18,
    );
    drawDynamicStroke(ctx, mPts, { baseWidth: 5.0, color: ink });
    // Animated glistening blue nervous sweat drop sliding down temple!
    const dropCycle = (sec * 0.55 + spec.bobPhase) % 1;
    const dy = -ry * 0.45 + dropCycle * 42;
    const dAlpha = dropCycle < 0.8 ? 0.92 : (1 - dropCycle) * 4.5;
    ctx.save();
    ctx.globalAlpha = dAlpha;
    ctx.fillStyle = "#8CE0FF";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rx * 0.84, dy - 18);
    ctx.quadraticCurveTo(rx * 0.96, dy + 2, rx * 0.84, dy + 8);
    ctx.quadraticCurveTo(rx * 0.72, dy + 2, rx * 0.84, dy - 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    const w = 20 * perspScale;
    const smile =
      spec.expression === "cheerful"
        ? 15
        : spec.expression === "impatient" || spec.expression === "grumpy"
          ? -10
          : spec.expression === "skeptical"
            ? 3
            : -2;
    const mPts = sampleQuadBezier(
      { x: mx - w, y: my + (smile < 0 ? 4 : 0) },
      { x: mx + (spec.expression === "skeptical" ? 8 : 0), y: my + smile },
      { x: mx + w, y: my - (spec.expression === "skeptical" ? 5 : 0) },
      16,
    );
    drawDynamicStroke(ctx, mPts, {
      baseWidth: 5.2,
      taper: (t) => 0.5 + 0.72 * Math.sin(t * Math.PI),
      color: ink,
    });
  }

  // 6. DYNAMIC-STROKE HAIRSTYLES & MILITARY HEADGEAR (with subtle organic wind/bounce!)
  const hairSway = Math.sin(sec * 2.8 + spec.bobPhase) * 3.5;
  ctx.save();
  const hairGrad = ctx.createLinearGradient(-rx, -ry - 45, rx, -ry * 0.2);
  hairGrad.addColorStop(0, spec.hairHighlight);
  hairGrad.addColorStop(0.55, spec.hairColor);
  hairGrad.addColorStop(1, "#18100D");

  const fillAndInkHair = (pts: Vec2[], fill: string | CanvasGradient = hairGrad) => {
    ctx.save();
    traceClosedPolygon(ctx, pts);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, pts, {
      baseWidth: 9.2,
      minWidthRatio: 0.45,
      maxWidthRatio: 1.55,
      lightModulation: 0.55,
      color: ink,
      closed: true,
    });
  };

  switch (spec.hair) {
    case "flat_top": {
      const pts: Vec2[] = [
        { x: -rx * 0.94, y: -ry * 0.46 },
        { x: -rx * 0.98, y: -ry - 34 },
        { x: rx * 0.98, y: -ry - 34 },
        { x: rx * 0.94, y: -ry * 0.46 },
        { x: 0, y: -ry * 0.62 },
      ];
      fillAndInkHair(pts);
      break;
    }
    case "pompadour": {
      const dir = liveFacing >= 0 ? 1 : -1;
      const pts = [
        ...sampleCubicBezier(
          { x: -rx * 0.92, y: -ry * 0.42 },
          { x: -rx * 1.15, y: -ry - 68 + hairSway },
          { x: rx * 1.38 * dir, y: -ry - 92 - hairSway },
          { x: rx * 0.98, y: -ry * 0.48 },
          26,
        ),
        ...sampleQuadBezier(
          { x: rx * 0.98, y: -ry * 0.48 },
          { x: 0, y: -ry * 0.68 },
          { x: -rx * 0.92, y: -ry * 0.42 },
          16,
        ),
      ];
      fillAndInkHair(pts);
      // Glossy pompadour highlight arc
      const hi = sampleQuadBezier(
        { x: -rx * 0.55, y: -ry - 24 },
        { x: dir * rx * 0.2, y: -ry - 52 },
        { x: dir * rx * 0.72, y: -ry - 24 },
        14,
      );
      ctx.save();
      ctx.globalAlpha = 0.5;
      drawDynamicStroke(ctx, hi, { baseWidth: 7, lightModulation: 0, color: "#FFFFFF" });
      ctx.restore();
      break;
    }
    case "spiky": {
      const pts: Vec2[] = [
        { x: -rx * 0.96, y: -ry * 0.36 },
        { x: -rx * 0.95 + hairSway * 0.6, y: -ry - 42 },
        { x: -rx * 0.42, y: -ry - 6 },
        { x: -8 + hairSway, y: -ry - 66 },
        { x: rx * 0.36, y: -ry - 10 },
        { x: rx * 0.92 + hairSway * 0.6, y: -ry - 48 },
        { x: rx * 0.96, y: -ry * 0.36 },
        { x: 0, y: -ry * 0.64 },
      ];
      fillAndInkHair(pts);
      break;
    }
    case "curly_afro": {
      const puffs: Array<[number, number, number]> = [
        [-rx * 0.78, -ry * 0.62, 46],
        [-rx * 0.42, -ry - 18 + hairSway * 0.4, 52],
        [4, -ry - 32 - hairSway * 0.4, 56],
        [rx * 0.46, -ry - 18 + hairSway * 0.4, 52],
        [rx * 0.82, -ry * 0.58, 44],
      ];
      ctx.save();
      ctx.fillStyle = hairGrad;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 10;
      puffs.forEach(([px, py, r]) => {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      // Soft interior merge fill
      puffs.forEach(([px, py, r]) => {
        ctx.beginPath();
        ctx.arc(px, py, r - 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      break;
    }
    case "side_part": {
      const pts = [
        ...sampleQuadBezier(
          { x: -rx * 0.98, y: -ry * 0.28 },
          { x: -rx * 0.45, y: -ry - 48 },
          { x: rx * 0.98, y: -ry * 0.36 },
          24,
        ),
        ...sampleQuadBezier(
          { x: rx * 0.98, y: -ry * 0.36 },
          { x: rx * 0.15, y: -ry * 0.72 },
          { x: -rx * 0.98, y: -ry * 0.28 },
          18,
        ),
      ];
      fillAndInkHair(pts);
      break;
    }
    case "high_bun": {
      const bunPts: Vec2[] = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        bunPts.push({
          x: -liveFacing * 18 + Math.cos(a) * 40,
          y: -ry - 30 + Math.sin(a) * 38,
        });
      }
      fillAndInkHair(bunPts);
      const capPts = [
        ...sampleQuadBezier(
          { x: -rx * 0.98, y: -ry * 0.32 },
          { x: 0, y: -ry - 34 },
          { x: rx * 0.98, y: -ry * 0.32 },
          24,
        ),
        ...sampleQuadBezier(
          { x: rx * 0.98, y: -ry * 0.32 },
          { x: 0, y: -ry * 0.62 },
          { x: -rx * 0.98, y: -ry * 0.32 },
          16,
        ),
      ];
      fillAndInkHair(capPts);
      break;
    }
    case "bob_cut": {
      const pts = [
        ...sampleCubicBezier(
          { x: -rx * 1.08, y: 38 },
          { x: -rx * 1.18, y: -ry - 40 },
          { x: rx * 1.18, y: -ry - 40 },
          { x: rx * 1.08, y: 38 },
          28,
        ),
        { x: rx * 0.86, y: 32 },
        ...sampleQuadBezier(
          { x: rx * 0.86, y: 32 },
          { x: rx * 0.78, y: -ry * 0.62 },
          { x: 0, y: -ry * 0.58 },
          12,
        ),
        ...sampleQuadBezier(
          { x: 0, y: -ry * 0.58 },
          { x: -rx * 0.78, y: -ry * 0.62 },
          { x: -rx * 0.86, y: 32 },
          12,
        ),
      ];
      fillAndInkHair(pts);
      break;
    }
    case "bald_shine": {
      // Gleaming bald specular highlight arcs
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.beginPath();
      ctx.ellipse(-rx * 0.3, -ry * 0.62, 28, 13, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-rx * 0.04, -ry * 0.76, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "beret": {
      const dir = liveFacing >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(0, -ry * 0.78);
      ctx.rotate(dir * -0.18 + hairSway * 0.004);
      const bPts: Vec2[] = [];
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        bPts.push({ x: dir * -16 + Math.cos(a) * rx * 1.22, y: -12 + Math.sin(a) * 52 });
      }
      const beretGrad = ctx.createLinearGradient(-rx, -60, rx, 35);
      beretGrad.addColorStop(0, spec.beretColor ?? "#54734B");
      beretGrad.addColorStop(1, "#1F2622");
      fillAndInkHair(bPts, beretGrad);
      // Dark leather beret band + gold flash badge
      ctx.fillStyle = "#1F2622";
      ctx.fillRect(-rx * 0.94, 14, rx * 1.88, 20);
      ctx.fillStyle = "#F5C449";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(dir * 38, -8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case "pot_helmet": {
      const hPts: Vec2[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI + (i / 24) * Math.PI;
        hPts.push({ x: Math.cos(a) * rx * 1.16, y: -ry * 0.34 + Math.sin(a) * ry * 0.96 });
      }
      hPts.push(
        ...sampleQuadBezier(
          { x: rx * 1.16, y: -ry * 0.34 },
          { x: 0, y: -ry * 0.12 },
          { x: -rx * 1.16, y: -ry * 0.34 },
          16,
        ),
      );
      const helmGrad = ctx.createLinearGradient(-rx, -ry * 1.2, rx, -ry * 0.1);
      helmGrad.addColorStop(0, "#7AA06C");
      helmGrad.addColorStop(0.55, "#4D6D45");
      helmGrad.addColorStop(1, "#22341E");
      fillAndInkHair(hPts, helmGrad);
      // Glossy helmet dome highlight
      const hi = sampleQuadBezier(
        { x: -rx * 0.78, y: -ry * 0.72 },
        { x: -rx * 0.28, y: -ry * 1.06 },
        { x: rx * 0.22, y: -ry * 0.98 },
        14,
      );
      ctx.save();
      ctx.globalAlpha = 0.55;
      drawDynamicStroke(ctx, hi, { baseWidth: 11, lightModulation: 0, color: "#D6F2C2" });
      ctx.restore();
      break;
    }
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Draws a single living 2.5D queuing soldier at the exact Remotion `sec` timestamp using Pip's
 * exact deluxe military uniform (`drawDetailedMilitaryBeanOutfit`), dynamic line weight,
 * 2-bone IK limbs, blinking, saccades, and story-reactive expressions!
 */
function drawLivingNpcSoldier(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: QueueSoldierSpec,
  sec: number,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const appearance: CharacterAppearance = DEFAULT_APPEARANCE;
  const ink = appearance.outfit.inkColor;
  const limbHi = appearance.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const t = sec;
  const tLag = t - 0.08;
  const seed = spec.id * 3.17 + spec.bobPhase;

  // Story reaction envelopes!
  const flapShock =
    spec.id < 10 && sec >= 20.82 && sec < 22.5
      ? Math.sin(Math.min(1, (sec - 20.82) / 0.35) * Math.PI * 0.5) *
        Math.max(0, 1 - Math.max(0, sec - 21.6) / 0.9)
      : 0;
  const dryerGawk =
    spec.id < 9 && sec >= 24.4 && sec < 26.8
      ? Math.min(1, (sec - 24.4) / 0.35) * Math.min(1, (26.8 - sec) / 0.35)
      : 0;
  const wallCrashShock =
    sec >= 58.42
      ? Math.min(1, (sec - 58.42) / 0.16) * (spec.id % 2 === 0 ? 1 : 0.25)
      : 0;
  const shockAmount = Math.max(flapShock, wallCrashShock);
  const wallJump =
    sec >= 58.42 && sec < 59.1
      ? Math.sin(((sec - 58.42) / 0.68) * Math.PI) * (spec.id % 2 === 0 ? 64 : 26)
      : 0;
  const flapJump =
    spec.id < 8 && sec >= 20.84 && sec < 21.52
      ? Math.sin(((sec - 20.84) / 0.68) * Math.PI) * 48
      : 0;

  // Periodic yawn cycle for yawning soldiers
  let yawnAmount = 0;
  if (spec.expression === "yawn" && shockAmount < 0.2) {
    const yc = ((t + spec.bobPhase) % 5.4) / 5.4;
    if (yc > 0.45 && yc < 0.85) {
      yawnAmount = Math.sin(((yc - 0.45) / 0.4) * Math.PI);
    }
  }

  // Periodic grumbling / chatting syllables for grumpy, impatient, cheerful soldiers!
  let talkOpen = 0;
  if (
    shockAmount < 0.2 &&
    yawnAmount < 0.2 &&
    (spec.expression === "grumpy" || spec.expression === "impatient" || spec.expression === "cheerful")
  ) {
    const burst = Math.sin(t * 0.85 + seed);
    if (burst > 0.25) {
      talkOpen = Math.abs(Math.sin(t * 11.5 + seed) * Math.cos(t * 4.8 + seed)) * 0.68;
    }
  }

  // Continuous living human breathing, weight shift & head lag!
  const breath = 0.5 + 0.5 * Math.sin(t * 2.4 * spec.impatience + seed);
  const weightShift = organicWave(t * 0.82 * spec.impatience, seed) * 1.0;
  const lagWave = organicWave(tLag * 0.82 * spec.impatience, seed);

  // Body proportions per BodyShape
  const bodyLens: Record<BodyShape, { legH: number; torsoLen: number; armLen: number }> = {
    tall_lanky: { legH: 294, torsoLen: 302, armLen: 148 },
    short_stout: { legH: 214, torsoLen: 228, armLen: 124 },
    broad_buff: { legH: 264, torsoLen: 282, armLen: 144 },
    round_plump: { legH: 230, torsoLen: 248, armLen: 130 },
    compact_slim: { legH: 246, torsoLen: 238, armLen: 128 },
    blocky_sturdy: { legH: 258, torsoLen: 268, armLen: 138 },
  };
  const bl = bodyLens[spec.body];

  const liveFacing =
    dryerGawk > 0.2
      ? Math.abs(spec.facing) + 0.14 * dryerGawk
      : sec >= 58.42
        ? spec.position[0] < 0
          ? 0.28
          : -0.28
        : spec.facing;

  const sqY =
    1 +
    (breath - 0.5) * 0.028 +
    yawnAmount * 0.055 +
    (wallJump + flapJump) * 0.0014;
  const sqX = 1 / Math.sqrt(Math.max(0.65, sqY));

  const hipOffsetX = weightShift * 14 - flapShock * 26;
  const hipOffsetY =
    -breath * 5 - wallJump - flapJump + Math.abs(weightShift) * 3 - yawnAmount * 14;
  const torsoLean =
    weightShift * 0.055 - flapShock * 0.18 + dryerGawk * 0.09 - yawnAmount * 0.12;
  const spineBend = weightShift * 0.09 + (breath - 0.5) * 0.045 - flapShock * 0.14;
  const headTilt =
    -lagWave * 0.075 +
    organicWave(t * 1.15, seed + 5) * 0.04 -
    yawnAmount * 0.18 +
    dryerGawk * 0.12;
  const headBobY = -breath * 3.5 - yawnAmount * 10;

  const hip: Vec2 = { x: centerX + hipOffsetX, y: groundY - bl.legH * sqY + hipOffsetY };
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(torsoLean) * bl.torsoLen * sqY,
    y: hip.y - Math.cos(torsoLean) * bl.torsoLen * sqY,
  };

  const bean = buildVariedBeanTorso(
    spec.body,
    hip,
    shoulder,
    spineBend,
    breath,
    sqX,
    liveFacing,
    64,
  );

  const leftHip = bean.toWorld(-0.42, -0.78);
  const rightHip = bean.toWorld(0.42, -0.78);
  const leftShoulder = bean.toWorld(-0.82, 0.64);
  const rightShoulder = bean.toWorld(0.82, 0.64);

  // Impatient foot tapping for impatient / watch_check / grumpy soldiers!
  const footTap =
    (spec.expression === "impatient" || spec.expression === "watch_check" || spec.expression === "grumpy") &&
    shockAmount < 0.2
      ? Math.max(0, Math.sin(t * 7.2 * spec.impatience + seed)) * 22
      : 0;
  const leftFootTarget: Vec2 = { x: centerX - 46, y: groundY - (wallJump + flapJump) * 0.7 };
  const rightFootTarget: Vec2 = {
    x: centerX + 46,
    y: groundY - footTap - (wallJump + flapJump) * 0.7,
  };

  // Living animated arm poses (hands on hips, checking watch, scratching head, crossed, paperwork, shock throw-up!)
  const armWave = Math.sin(t * 2.6 * spec.impatience + seed);
  let leftHandTarget: Vec2 = { x: shoulder.x - 134, y: shoulder.y + 172 + armWave * 8 };
  let rightHandTarget: Vec2 = { x: shoulder.x + 134, y: shoulder.y + 172 - armWave * 8 };
  let armsInFront = false;

  if (shockAmount > 0.35) {
    // Both arms thrown wide up in startled shock!
    armsInFront = true;
    leftHandTarget = { x: shoulder.x - 178, y: shoulder.y - 68 + Math.sin(t * 16) * 12 };
    rightHandTarget = { x: shoulder.x + 178, y: shoulder.y - 72 - Math.sin(t * 16) * 12 };
  } else if (spec.armPose === "watch" || (sec >= 58.42 && spec.id % 2 === 1)) {
    // Checking wristwatch & tapping it impatiently!
    armsInFront = true;
    const tap = Math.sin(t * 8.5 + seed) * 10;
    leftHandTarget = { x: shoulder.x - 122, y: shoulder.y + 166 };
    rightHandTarget = { x: shoulder.x + 56, y: shoulder.y + 62 + tap };
  } else if (spec.armPose === "hips") {
    leftHandTarget = { x: shoulder.x - 104, y: shoulder.y + 176 + breath * 5 };
    rightHandTarget = { x: shoulder.x + 104, y: shoulder.y + 176 + breath * 5 };
  } else if (spec.armPose === "crossed") {
    armsInFront = true;
    leftHandTarget = { x: shoulder.x + 36, y: shoulder.y + 114 + breath * 5 };
    rightHandTarget = { x: shoulder.x - 36, y: shoulder.y + 124 + breath * 5 };
  } else if (spec.armPose === "scratch_head") {
    armsInFront = true;
    const scratch = Math.sin(t * 9.0 + seed) * 12;
    leftHandTarget = { x: shoulder.x - 128, y: shoulder.y + 174 };
    rightHandTarget = {
      x: shoulder.x + 92 + scratch * 0.4,
      y: shoulder.y - 118 + scratch * 0.6 - yawnAmount * 22,
    };
  } else if (spec.armPose === "paperwork") {
    armsInFront = true;
    const fidget = Math.sin(t * 6.5 + seed) * 6;
    leftHandTarget = { x: shoulder.x - 52, y: shoulder.y + 118 + fidget };
    rightHandTarget = { x: shoulder.x + 52, y: shoulder.y + 118 - fidget };
  } else if (spec.expression === "cheerful") {
    // Periodic cheerful idle bounce / friendly small wave!
    const waveCycle = Math.sin(t * 1.1 + seed);
    if (waveCycle > 0.35) {
      armsInFront = true;
      rightHandTarget = {
        x: shoulder.x + 162 + Math.sin(t * 9.5 + seed) * 26,
        y: shoulder.y - 52,
      };
    }
  }

  const neckTop = bean.toWorld(0, 0.96);
  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(torsoLean + spineBend * 0.25) * 92,
    y: neckTop.y - 92 + headBobY,
  };

  const legSegLen = bl.legH * 0.58;
  const facingRight = liveFacing >= 0;
  const backSide: "L" | "R" = facingRight ? "L" : "R";
  const frontSide: "L" | "R" = facingRight ? "R" : "L";

  const drawOneArm = (side: "L" | "R") => {
    const root = side === "L" ? leftShoulder : rightShoulder;
    const target = side === "L" ? leftHandTarget : rightHandTarget;
    const bend: 1 | -1 = side === "L" ? 1 : -1;
    const { end } = drawLimb(ctx, root, target, bl.armLen, bl.armLen, bend, 12.6, ink, limbHi, side);
    drawDotHand(ctx, end, 19.0, appearance);
    if (side === "R" && (spec.armPose === "watch" || (sec >= 58.42 && spec.id % 2 === 1))) {
      // Crisp tiny gold wristwatch right on the wrist!
      ctx.save();
      ctx.fillStyle = "#F5C449";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(end.x + 10, end.y - 8, 16, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawOneLeg = (side: "L" | "R") => {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = facingRight ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 13.0, ink, limbHi);
    drawLineFoot(ctx, end, liveFacing, side === "R" ? -footTap * 0.012 : 0, ink);
  };

  // LAYER 1: Back arm & legs
  if (!armsInFront) drawOneArm(backSide);
  drawOneLeg(backSide);
  drawOneLeg(frontSide);

  // LAYER 2: PIP'S EXACT DELUXE MILITARY DRESS UNIFORM (all 16 layers + dynamic line weight!)
  drawDetailedMilitaryBeanOutfit(ctx, bean, liveFacing, sec + spec.bobPhase, appearance);

  // LAYER 3: Varied Head Shape, Dynamic Calligraphic Line Weight, Living Blinking/Expressive Face & Hair!
  const blink = computeNpcBlink(t, seed);
  let gaze = computeNpcSaccade(t, seed, liveFacing);
  if (dryerGawk > 0.2) {
    gaze = { x: 0.72, y: 0.26 };
  } else if (sec >= 58.42) {
    gaze = { x: spec.position[0] < 0 ? 0.52 : -0.52, y: 0.12 };
  } else if (spec.armPose === "watch") {
    gaze = { x: 0.25, y: 0.65 };
  }

  drawNpcHeadAndFace(
    ctx,
    spec,
    headCenter,
    headTilt,
    liveFacing,
    blink,
    gaze,
    yawnAmount,
    talkOpen,
    shockAmount,
    dryerGawk,
    sec,
    appearance,
  );

  // LAYER 4: Foreground Arms, Official Paperwork Sheet & White Dot Hands!
  if (spec.armPose === "paperwork" && shockAmount < 0.35) {
    // Draw crisp ID paperwork sheet cleanly behind hands
    const px = shoulder.x;
    const py = shoulder.y + 110;
    ctx.save();
    ctx.fillStyle = "#FFFDF9";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.roundRect(px - 44, py - 52, 88, 108, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5BA4B5";
    ctx.fillRect(px - 32, py - 38, 28, 32);
    ctx.fillStyle = "#7B8C9E";
    ctx.fillRect(px + 4, py - 34, 28, 8);
    ctx.fillRect(px + 4, py - 18, 22, 8);
    ctx.fillRect(px - 32, py + 8, 64, 8);
    ctx.fillRect(px - 32, py + 26, 48, 8);
    ctx.restore();
  }

  if (armsInFront) {
    drawOneArm(backSide);
    drawOneArm(frontSide);
  } else {
    drawOneArm(frontSide);
  }

  ctx.restore();
}

/**
 * 26 living, expressive 2.5D queuing soldiers outside the military camp tent.
 * Every soldier features Pip's exact deluxe military dress uniform, dynamic calligraphic line weight,
 * blinking, gaze saccades, animated mouths/gestures, and live reactions to Pip's chaos!
 */
export const SoldierQueue25D: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const sec = frame / fps;

  // Allocate reusable offscreen 384x576 canvases & THREE.CanvasTextures once
  const resources = useMemo(() => {
    return QUEUE_SOLDIERS.map(() => {
      const c = document.createElement("canvas");
      c.width = 384;
      c.height = 576;
      const ctx = c.getContext("2d");
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      return { canvas: c, ctx, tex };
    });
  }, []);

  const initializedRef = useRef<boolean[]>(QUEUE_SOLDIERS.map(() => false));

  // Shared soft grounded contact shadow texture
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

  // Wooden military queue rule signpost beside Soldier #1
  const queueSignTex = useMemo(() => {
    const sc = document.createElement("canvas");
    sc.width = 256;
    sc.height = 144;
    const ctx = sc.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#F5EBD6";
      ctx.fillRect(0, 0, 256, 144);
      ctx.strokeStyle = "#4A593C";
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, 244, 132);
      ctx.fillStyle = "#C9434F";
      ctx.font = "900 32px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("1 MIN MAX!", 128, 50);
      ctx.fillStyle = "#263320";
      ctx.font = "800 24px sans-serif";
      ctx.fillText("WAIT IN LINE →", 128, 100);
    }
    const tex = new THREE.CanvasTexture(sc);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      resources.forEach((r) => r.tex.dispose());
      shadowTex.dispose();
      queueSignTex.dispose();
    };
  }, [resources, shadowTex, queueSignTex]);

  // Smart visibility-aware live redraw: draws all visible soldiers live at full 30fps!
  const allVisibleWindow = sec < 3.6 || (sec >= 20.4 && sec <= 27.4) || sec >= 53.2;

  for (let i = 0; i < QUEUE_SOLDIERS.length; i++) {
    const shouldRedraw = allVisibleWindow || i < 4 || !initializedRef.current[i];
    if (shouldRedraw && resources[i].ctx) {
      drawLivingNpcSoldier(
        resources[i].ctx!,
        resources[i].canvas.width,
        resources[i].canvas.height,
        QUEUE_SOLDIERS[i],
        sec,
      );
      resources[i].tex.needsUpdate = true;
      initializedRef.current[i] = true;
    }
  }

  return (
    <group name="SoldierQueue25DRoot">
      {/* Subtle worn-dirt meadow footpath tracing the natural queue line right up to the tent entrance! */}
      {[
        [-2.75, -0.15],
        [-3.55, -0.15],
        [-4.68, -0.26],
        [-5.82, -0.45],
        [-6.95, -0.78],
        [-8.0, -1.34],
        [-8.82, -2.2],
        [-9.22, -3.32],
        [-8.95, -4.48],
        [-8.12, -5.36],
        [-6.98, -5.88],
        [-5.78, -6.18],
        [-4.56, -6.36],
        [-3.35, -6.48],
        [-2.14, -6.56],
        [-0.92, -6.62],
        [0.3, -6.65],
        [1.52, -6.68],
        [2.74, -6.78],
        [3.92, -7.12],
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0.008, pz]} rotation={[-Math.PI / 2, 0, idx * 0.25]}>
          <circleGeometry args={[0.74, 12]} />
          <meshStandardMaterial color="#B5A47A" roughness={0.94} transparent opacity={0.56} />
        </mesh>
      ))}

      {/* Painted chalk-cream military "WAIT BEHIND LINE" threshold bar right in front of Soldier #0! */}
      <mesh position={[-3.06, 0.015, -0.15]}>
        <boxGeometry args={[0.12, 0.022, 1.06]} />
        <meshStandardMaterial color="#F5EED8" roughness={0.78} />
      </mesh>

      {/* Low wooden camp queue stanchion posts & guide rope framing the front entrance line */}
      {[
        [-2.72, -0.92],
        [-4.02, -1.04],
        [-5.26, -1.24],
        [-6.48, -1.58],
        [-7.58, -2.14],
      ].map(([sx, sz], idx, arr) => {
        const next = arr[idx + 1];
        return (
          <group key={idx}>
            {idx > 0 && (
              <>
                <mesh position={[sx, 0.44, sz]}>
                  <boxGeometry args={[0.085, 0.88, 0.085]} />
                  <meshStandardMaterial color="#7B573B" roughness={0.8} />
                </mesh>
                <mesh position={[sx, 0.9, sz]}>
                  <sphereGeometry args={[0.055, 8, 8]} />
                  <meshStandardMaterial color="#E7B455" roughness={0.35} metalness={0.45} />
                </mesh>
              </>
            )}
            {next &&
              (() => {
                const dx = next[0] - sx;
                const dz = next[1] - sz;
                const len = Math.hypot(dx, dz);
                const ang = Math.atan2(dx, dz);
                return (
                  <mesh
                    position={[(sx + next[0]) * 0.5, 0.72, (sz + next[1]) * 0.5]}
                    rotation={[Math.PI / 2, 0, -ang]}
                  >
                    <cylinderGeometry args={[0.024, 0.024, len, 6]} />
                    <meshStandardMaterial color="#DFCFA8" roughness={0.85} />
                  </mesh>
                );
              })()}
          </group>
        );
      })}

      {/* Wooden Camp Queue Rule Signpost standing cleanly in the open entrance gap (100% readable!) */}
      <group position={[-2.72, 0, -0.92]} rotation={[0, 0.14, 0]}>
        <mesh position={[0, 0.86, 0]}>
          <boxGeometry args={[0.095, 1.72, 0.095]} />
          <meshStandardMaterial color="#7B573B" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.56, 0.04]}>
          <boxGeometry args={[0.84, 0.48, 0.06]} />
          <meshStandardMaterial color="#563822" roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.56, 0.075]}>
          <planeGeometry args={[0.78, 0.42]} />
          <meshBasicMaterial map={queueSignTex} toneMapped={false} />
        </mesh>
      </group>

      {/* 26 Living, Expressive, Dynamic-Ink Queuing Soldiers */}
      {QUEUE_SOLDIERS.map((s, idx) => {
        const aspect = 384 / 576;
        const planeHeight = s.worldHeight / 0.72;
        const planeWidth = planeHeight * aspect;
        const groundNormFromBottom = 1 - 1368 / 1536;
        const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

        return (
          <group key={s.id} position={s.position}>
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.22, 0.58]} />
              <meshBasicMaterial
                map={shadowTex}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>

            <mesh position={[0, planeCenterY, 0]} renderOrder={2}>
              <planeGeometry args={[planeWidth, planeHeight]} />
              <meshBasicMaterial
                map={resources[idx].tex}
                transparent
                alphaTest={0.05}
                toneMapped={false}
                side={THREE.DoubleSide}
                depthWrite={true}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
