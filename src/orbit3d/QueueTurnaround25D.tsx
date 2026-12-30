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
  traceClosedPolygon,
  type Vec2,
} from "../character/dynamicStroke";
import { organicWave } from "../character/motionEngine";
import {
  computeCharacterDirectionalShadow,
  computeTurnaroundView,
  drawLineFoot360,
  drawMilitaryBeanOutfit360,
  getDirectionalCastShadowTexture,
  getSharedContactShadowTexture,
  getTightContactAOTexture,
  projectLocalXZ,
  visualArmSide,
  type TurnaroundView,
} from "./turnaroundMath";
import { BeveledBoxGeo } from "../stage/BeveledPrimitives";
import {
  getCatenaryTubeGeo,
  getProceduralStanchionPostGeo,
} from "../stage/ProceduralEnvironmentGeometry";
import { getPBRTextures } from "../stage/ProceduralPBRMaterials";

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

type QueueSoldierTurnaroundSpec = {
  id: number;
  position: [number, number, number];
  worldHeight: number;
  /** World facing Y yaw (radians: 0 = +Z, +PI/2 = +X toward tent) */
  yaw: number;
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
 * All 26 exact original queuing soldiers from `SoldierQueue25D.tsx` upgraded with true 3D world yaw
 * so every single soldier turns organically in 360° as the orbital camera revolves around the camp!
 */
const QUEUE_SOLDIERS_360: QueueSoldierTurnaroundSpec[] = [
  { id: 0, position: [-3.55, 0, -0.15], worldHeight: 3.68, yaw: 0.72, body: "tall_lanky", head: "tall_oval", hair: "flat_top", hairColor: "#261B15", hairHighlight: "#543C30", facialHair: "handlebar", expression: "watch_check", armPose: "watch", bobPhase: 0.2, impatience: 1.45 },
  { id: 1, position: [-4.68, 0, -0.26], worldHeight: 3.04, yaw: 0.65, body: "short_stout", head: "wide_round", hair: "bald_shine", hairColor: "#5E3C29", hairHighlight: "#8E6044", facialHair: "walrus", expression: "impatient", armPose: "hips", bobPhase: 1.4, impatience: 1.35 },
  { id: 2, position: [-5.82, 0, -0.45], worldHeight: 3.44, yaw: 0.58, body: "compact_slim", head: "pear_cheek", hair: "high_bun", hairColor: "#A84E27", hairHighlight: "#D47849", facialHair: "none", glasses: true, expression: "skeptical", armPose: "crossed", bobPhase: 2.3, impatience: 1.0 },
  { id: 3, position: [-6.95, 0, -0.78], worldHeight: 3.66, yaw: 0.52, body: "broad_buff", head: "square_jaw", hair: "pompadour", hairColor: "#1D1A24", hairHighlight: "#484259", facialHair: "none", expression: "grumpy", armPose: "crossed", bobPhase: 3.1, impatience: 1.2 },
  { id: 4, position: [-8.0, 0, -1.34], worldHeight: 3.18, yaw: 0.42, body: "round_plump", head: "bean_soft", hair: "curly_afro", hairColor: "#241914", hairHighlight: "#523B30", facialHair: "none", expression: "yawn", armPose: "scratch_head", bobPhase: 4.0, impatience: 0.78 },
  { id: 5, position: [-8.82, 0, -2.2], worldHeight: 3.38, yaw: 0.25, body: "blocky_sturdy", head: "capsule_long", hair: "beret", hairColor: "#D6A348", hairHighlight: "#F5CA78", beretColor: "#9E3540", facialHair: "goatee", expression: "bored", armPose: "hips", bobPhase: 0.8, impatience: 0.9 },
  { id: 6, position: [-9.22, 0, -3.32], worldHeight: 3.62, yaw: 0.05, body: "tall_lanky", head: "tall_oval", hair: "spiky", hairColor: "#4D3022", hairHighlight: "#7E533E", facialHair: "none", glasses: true, expression: "nervous", armPose: "paperwork", bobPhase: 1.9, impatience: 1.5 },
  { id: 7, position: [-8.95, 0, -4.48], worldHeight: 2.98, yaw: -0.25, body: "short_stout", head: "wide_round", hair: "pot_helmet", hairColor: "#2B1E17", hairHighlight: "#5A4234", facialHair: "short_beard", expression: "grumpy", armPose: "crossed", bobPhase: 2.7, impatience: 1.15 },
  { id: 8, position: [-8.12, 0, -5.36], worldHeight: 3.42, yaw: -0.42, body: "compact_slim", head: "pear_cheek", hair: "bob_cut", hairColor: "#1E1B26", hairHighlight: "#49435A", facialHair: "none", expression: "watch_check", armPose: "watch", bobPhase: 3.6, impatience: 1.4 },
  { id: 9, position: [-6.98, 0, -5.88], worldHeight: 3.72, yaw: -0.48, body: "broad_buff", head: "square_jaw", hair: "side_part", hairColor: "#C89542", hairHighlight: "#EBC070", facialHair: "handlebar", expression: "impatient", armPose: "hips", bobPhase: 4.5, impatience: 1.25 },
  { id: 10, position: [-5.78, 0.02, -6.18], worldHeight: 3.14, yaw: -0.5, body: "round_plump", head: "wide_round", hair: "spiky", hairColor: "#B3562B", hairHighlight: "#DF8050", facialHair: "none", expression: "cheerful", armPose: "relaxed", bobPhase: 5.2, impatience: 0.85 },
  { id: 11, position: [-4.56, 0.04, -6.36], worldHeight: 3.5, yaw: -0.5, body: "blocky_sturdy", head: "capsule_long", hair: "flat_top", hairColor: "#898E99", hairHighlight: "#B8BDC7", facialHair: "walrus", glasses: true, expression: "bored", armPose: "crossed", bobPhase: 0.5, impatience: 0.72 },
  { id: 12, position: [-3.35, 0.06, -6.48], worldHeight: 3.3, yaw: -0.5, body: "compact_slim", head: "bean_soft", hair: "beret", hairColor: "#3A251C", hairHighlight: "#694739", beretColor: "#3E5438", facialHair: "none", expression: "skeptical", armPose: "paperwork", bobPhase: 1.6, impatience: 1.1 },
  { id: 13, position: [-2.14, 0.08, -6.56], worldHeight: 3.64, yaw: -0.5, body: "tall_lanky", head: "tall_oval", hair: "curly_afro", hairColor: "#1F1815", hairHighlight: "#4C3C35", facialHair: "goatee", expression: "yawn", armPose: "scratch_head", bobPhase: 2.4, impatience: 0.82 },
  { id: 14, position: [-0.92, 0.09, -6.62], worldHeight: 3.04, yaw: -0.5, body: "short_stout", head: "pear_cheek", hair: "pompadour", hairColor: "#543424", hairHighlight: "#865840", facialHair: "none", expression: "impatient", armPose: "hips", bobPhase: 3.3, impatience: 1.3 },
  { id: 15, position: [0.3, 0.09, -6.65], worldHeight: 3.52, yaw: -0.5, body: "broad_buff", head: "square_jaw", hair: "pot_helmet", hairColor: "#261B15", hairHighlight: "#523C30", facialHair: "short_beard", expression: "grumpy", armPose: "crossed", bobPhase: 4.1, impatience: 1.0 },
  { id: 16, position: [1.52, 0.08, -6.68], worldHeight: 3.34, yaw: -0.46, body: "compact_slim", head: "bean_soft", hair: "high_bun", hairColor: "#211C24", hairHighlight: "#4D4354", facialHair: "none", expression: "watch_check", armPose: "watch", bobPhase: 4.9, impatience: 1.38 },
  { id: 17, position: [2.74, 0.06, -6.78], worldHeight: 3.16, yaw: -0.4, body: "round_plump", head: "wide_round", hair: "bald_shine", hairColor: "#8A8E98", hairHighlight: "#BABEC7", facialHair: "handlebar", glasses: true, expression: "bored", armPose: "relaxed", bobPhase: 5.7, impatience: 0.72 },
  { id: 18, position: [3.92, 0.05, -7.12], worldHeight: 3.7, yaw: -0.25, body: "tall_lanky", head: "capsule_long", hair: "side_part", hairColor: "#B8592C", hairHighlight: "#E08253", facialHair: "none", expression: "nervous", armPose: "paperwork", bobPhase: 0.9, impatience: 1.45 },
  { id: 19, position: [4.94, 0.08, -7.78], worldHeight: 3.4, yaw: 0.0, body: "blocky_sturdy", head: "square_jaw", hair: "beret", hairColor: "#3D271E", hairHighlight: "#6E493A", beretColor: "#2F465E", facialHair: "walrus", expression: "skeptical", armPose: "hips", bobPhase: 1.8, impatience: 1.05 },
  { id: 20, position: [5.28, 0.16, -8.88], worldHeight: 3.02, yaw: 0.28, body: "short_stout", head: "pear_cheek", hair: "bob_cut", hairColor: "#D9A84C", hairHighlight: "#F5CF7E", facialHair: "none", expression: "cheerful", armPose: "relaxed", bobPhase: 2.6, impatience: 0.92 },
  { id: 21, position: [4.35, 0.28, -9.46], worldHeight: 3.55, yaw: 0.45, body: "broad_buff", head: "wide_round", hair: "spiky", hairColor: "#221B18", hairHighlight: "#4E3F39", facialHair: "goatee", expression: "impatient", armPose: "crossed", bobPhase: 3.5, impatience: 1.25 },
  { id: 22, position: [3.1, 0.4, -9.58], worldHeight: 3.48, yaw: 0.48, body: "blocky_sturdy", head: "tall_oval", hair: "pot_helmet", hairColor: "#3A261E", hairHighlight: "#684638", facialHair: "none", expression: "bored", armPose: "relaxed", bobPhase: 4.2, impatience: 0.85 },
  { id: 23, position: [1.82, 0.5, -9.66], worldHeight: 3.72, yaw: 0.48, body: "tall_lanky", head: "capsule_long", hair: "pompadour", hairColor: "#1C1A24", hairHighlight: "#474259", facialHair: "none", expression: "yawn", armPose: "scratch_head", bobPhase: 5.0, impatience: 0.78 },
  { id: 24, position: [0.54, 0.55, -9.74], worldHeight: 3.08, yaw: 0.48, body: "round_plump", head: "wide_round", hair: "curly_afro", hairColor: "#4D3122", hairHighlight: "#7D543D", facialHair: "short_beard", expression: "impatient", armPose: "hips", bobPhase: 0.4, impatience: 1.22 },
  { id: 25, position: [-0.74, 0.52, -9.82], worldHeight: 3.42, yaw: 0.48, body: "compact_slim", head: "bean_soft", hair: "flat_top", hairColor: "#D19E45", hairHighlight: "#F2C672", facialHair: "none", glasses: true, expression: "watch_check", armPose: "watch", bobPhase: 1.3, impatience: 1.35 },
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
  return Math.sin((1 - dt / 0.085) * Math.PI * 0.5) ** 1.5;
}

function buildVariedBean360(
  body: BodyShape,
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  frontShift: number,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 260;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;
  const beanCurve = spineBend + frontShift * 0.08;
  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 28,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 28,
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
  const baseHalfW = (sp.baseHalfW + breath * 4.5) * squashX * (1 - 0.08 * Math.abs(frontShift));
  const baseHalfH = height * 0.55;

  const toWorld = (u: number, v: number): Vec2 => {
    const chestBroad = 1 + sp.chestMod * Math.exp(-((v - 0.52) ** 2) * 2.8);
    const topCapTaper = 1 - 0.07 * Math.max(0, v - 0.55);
    const hipCurve = 1 + sp.hipMod * Math.max(0, -v - 0.22);
    const waistShape = 1 + sp.waistMod * Math.exp(-((v + 0.16) ** 2) * 4.4);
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
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const round = 1 + sp.squircle * Math.sin(2 * a) ** 2;
    outline.push(toWorld(ca * round, -sa));
  }
  return { outline, spineMid, toWorld };
}

function drawNpcHead360(
  ctx: CanvasRenderingContext2D,
  spec: QueueSoldierTurnaroundSpec,
  headCenter: Vec2,
  headTilt: number,
  view: TurnaroundView,
  blink: number,
  terror: number,
  sec: number,
  appearance: CharacterAppearance,
): void {
  const ink = appearance.outfit.inkColor;
  const dims: Record<HeadShape, { rx: number; ry: number; cheek: number; squircle: number }> = {
    tall_oval: { rx: 94, ry: 128, cheek: 0.04, squircle: 0.02 },
    wide_round: { rx: 128, ry: 108, cheek: 0.14, squircle: 0.02 },
    square_jaw: { rx: 114, ry: 112, cheek: 0.1, squircle: 0.18 },
    pear_cheek: { rx: 112, ry: 114, cheek: 0.24, squircle: 0.04 },
    bean_soft: { rx: 108, ry: 118, cheek: 0.12, squircle: 0.03 },
    capsule_long: { rx: 98, ry: 132, cheek: 0.04, squircle: 0.12 },
  };
  const d = dims[spec.head];
  const { rx, ry } = d;
  const fx = view.horizForeshorten;
  const fs = view.frontShift;
  const faceX = fs * rx * 0.72;
  const faceY = 8;

  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);
  ctx.rotate(headTilt);

  const headPts: Vec2[] = [];
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cheekFullness = 1 + d.cheek * Math.max(0, sa) - 0.04 * Math.cos(2 * a);
    const squircle = 1 + d.squircle * Math.sin(2 * a) ** 2;
    headPts.push({ x: ca * rx * cheekFullness * squircle, y: sa * ry * squircle });
  }

  // 1. Clipped Head Fill + Back Hair + Front Facial Features
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  ctx.clip();

  const skinGrad = ctx.createRadialGradient(-rx * 0.28, -ry * 0.34, rx * 0.12, 0, 0, Math.max(rx, ry) * 1.24);
  skinGrad.addColorStop(0, "#FFFFFF");
  skinGrad.addColorStop(0.66, "#FFFDF9");
  skinGrad.addColorStop(1, "#EAE0D9");
  ctx.fillStyle = skinGrad;
  ctx.fill();

  // Exact spherical meridian hairline wrap for back-of-head hair (except bald_shine / pot_helmet)
  if (view.cosA < 0.78 && spec.hair !== "bald_shine" && spec.hair !== "pot_helmet") {
    const backDir = fs >= 0 ? -1 : 1;
    const hairEdgeX = backDir * rx * (view.cosA * 1.15);
    const napeY = spec.hair === "bob_cut" ? ry * 0.8 : ry * (0.36 + 0.18 * Math.max(0, -view.cosA));
    ctx.save();
    ctx.fillStyle = spec.hairColor;
    ctx.beginPath();
    ctx.moveTo(hairEdgeX, -180);
    ctx.lineTo(backDir * 165, -180);
    ctx.lineTo(backDir * 165, napeY);
    ctx.quadraticCurveTo((hairEdgeX + backDir * 115) * 0.5, napeY + 18, hairEdgeX, napeY * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.4;
    ctx.stroke();
    ctx.restore();
  }

  if (view.frontAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;

    // Rosy cheek blush
    ctx.fillStyle = "#FF92A5";
    ctx.globalAlpha = view.frontAlpha * 0.24;
    ctx.beginPath();
    ctx.ellipse(faceX - 46 * fx, faceY + 26, 20 * fx, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(faceX + 46 * fx, faceY + 26, 20 * fx, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = view.frontAlpha;

    // Beard/Goatee
    if (spec.facialHair === "short_beard") {
      ctx.fillStyle = spec.hairColor;
      ctx.beginPath();
      ctx.ellipse(faceX, ry * 0.65, rx * 0.85 * Math.max(0.5, fx), ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.facialHair === "goatee") {
      ctx.fillStyle = spec.hairColor;
      ctx.beginPath();
      ctx.ellipse(faceX, ry * 0.72, 26 * fx, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyes & Brows
    const eyeSpacing = 33 * fx;
    const eyeY = faceY - 6;
    const isTerrified = terror > 0.45;
    for (const side of [-1, 1] as const) {
      const ex = faceX + side * eyeSpacing;
      const ew = Math.max(0.32, fx);

      if (blink > 0.7 && !isTerrified) {
        drawDynamicStroke(ctx, [{ x: ex - 13 * ew, y: eyeY + 2 }, { x: ex + 13 * ew, y: eyeY + 2 }], { baseWidth: 5.2, color: ink });
      } else {
        const eyeRx = (isTerrified ? 15 : 13) * ew;
        const eyeRy = isTerrified ? 21 : 17.5;
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.ellipse(ex - eyeRx * 0.28, eyeY - eyeRy * 0.3, eyeRx * 0.34, eyeRy * 0.26, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      const by = eyeY - 28 - (isTerrified ? 10 : 0);
      const tilt = isTerrified ? -7 * side : spec.expression === "grumpy" || spec.expression === "impatient" ? 8 * side : 0;
      drawDynamicStroke(
        ctx,
        sampleQuadBezier({ x: ex - 15 * ew, y: by - tilt * 0.5 }, { x: ex, y: by - 4 }, { x: ex + 15 * ew, y: by + tilt * 0.5 }, 10),
        { baseWidth: 5.2, color: ink },
      );
    }

    // Glasses
    if (spec.glasses) {
      ctx.strokeStyle = "#2A2438";
      ctx.lineWidth = 6.0;
      for (const side of [-1, 1] as const) {
        const gx = faceX + side * eyeSpacing;
        ctx.fillStyle = "rgba(215, 240, 255, 0.24)";
        ctx.beginPath();
        ctx.ellipse(gx, eyeY, 23 * Math.max(0.35, fx), 23, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Mustache
    const my = faceY + 32;
    if (spec.facialHair === "handlebar" || spec.facialHair === "walrus") {
      const mw = 44 * fx;
      ctx.fillStyle = spec.hairColor;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.ellipse(faceX, my - 6, mw, spec.facialHair === "walrus" ? 16 : 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Mouth
    const w = 19 * fx;
    if (isTerrified) {
      ctx.fillStyle = "#5B2336";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(faceX, my + 8, 16 * fx, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const smile = spec.expression === "cheerful" ? 14 : spec.expression === "grumpy" || spec.expression === "impatient" ? -9 : -2;
      drawDynamicStroke(
        ctx,
        sampleQuadBezier({ x: faceX - w, y: my + 4 }, { x: faceX, y: my + 4 + smile }, { x: faceX + w, y: my + 4 }, 12),
        { baseWidth: 5.0, color: ink },
      );
    }

    ctx.restore();
  }

  ctx.restore(); // end head clip!

  // 2. Bold outer dynamic ink contour
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 12.6,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.74,
    lightModulation: 0.66,
    color: ink,
    closed: true,
  });

  // 3. Iconic 2D Hairstyles & Headgear (smoothly projected for all 360°!)
  const hairSway = Math.sin(sec * 2.8 + spec.bobPhase) * 3.0;
  const hairGrad = ctx.createLinearGradient(-rx, -ry - 45, rx, -ry * 0.2);
  hairGrad.addColorStop(0, spec.hairHighlight);
  hairGrad.addColorStop(0.55, spec.hairColor);
  hairGrad.addColorStop(1, "#18100D");

  const fillHair = (pts: Vec2[], fill: string | CanvasGradient = hairGrad) => {
    ctx.save();
    traceClosedPolygon(ctx, pts);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, pts, { baseWidth: 9.0, color: ink, closed: true });
  };

  switch (spec.hair) {
    case "flat_top":
      fillHair([
        { x: -rx * 0.94, y: -ry * 0.46 },
        { x: -rx * 0.98, y: -ry - 34 },
        { x: rx * 0.98, y: -ry - 34 },
        { x: rx * 0.94, y: -ry * 0.46 },
        { x: 0, y: -ry * 0.62 },
      ]);
      break;
    case "pompadour": {
      const dir = Math.abs(fs) > 0.2 ? Math.sign(fs) : 1;
      fillHair([
        ...sampleCubicBezier({ x: -rx * 0.92, y: -ry * 0.42 }, { x: -rx * 1.15, y: -ry - 68 + hairSway }, { x: rx * 1.35 * dir, y: -ry - 90 - hairSway }, { x: rx * 0.98, y: -ry * 0.48 }, 20),
        ...sampleQuadBezier({ x: rx * 0.98, y: -ry * 0.48 }, { x: 0, y: -ry * 0.68 }, { x: -rx * 0.92, y: -ry * 0.42 }, 12),
      ]);
      break;
    }
    case "spiky":
      fillHair([
        { x: -rx * 0.96, y: -ry * 0.36 },
        { x: -rx * 0.95 + hairSway * 0.6, y: -ry - 42 },
        { x: -rx * 0.42, y: -ry - 6 },
        { x: -8 + hairSway, y: -ry - 66 },
        { x: rx * 0.36, y: -ry - 10 },
        { x: rx * 0.92 + hairSway * 0.6, y: -ry - 48 },
        { x: rx * 0.96, y: -ry * 0.36 },
        { x: 0, y: -ry * 0.64 },
      ]);
      break;
    case "curly_afro": {
      const puffs: Array<[number, number, number]> = [
        [-rx * 0.78, -ry * 0.62, 46],
        [-rx * 0.42, -ry - 18, 52],
        [4, -ry - 32, 56],
        [rx * 0.46, -ry - 18, 52],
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
      puffs.forEach(([px, py, r]) => {
        ctx.beginPath();
        ctx.arc(px, py, r - 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      break;
    }
    case "side_part":
      fillHair([
        ...sampleQuadBezier({ x: -rx * 0.98, y: -ry * 0.28 }, { x: -rx * 0.45, y: -ry - 48 }, { x: rx * 0.98, y: -ry * 0.36 }, 20),
        ...sampleQuadBezier({ x: rx * 0.98, y: -ry * 0.36 }, { x: rx * 0.15, y: -ry * 0.72 }, { x: -rx * 0.98, y: -ry * 0.28 }, 14),
      ]);
      break;
    case "high_bun": {
      // Bun sits slightly toward back of crown so it shifts smoothly with view.backShift!
      const bunX = view.backShift * 36;
      const bunPts: Vec2[] = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        bunPts.push({ x: bunX + Math.cos(a) * 40, y: -ry - 30 + Math.sin(a) * 38 });
      }
      fillHair(bunPts);
      fillHair([
        ...sampleQuadBezier({ x: -rx * 0.98, y: -ry * 0.32 }, { x: 0, y: -ry - 34 }, { x: rx * 0.98, y: -ry * 0.32 }, 20),
        ...sampleQuadBezier({ x: rx * 0.98, y: -ry * 0.32 }, { x: 0, y: -ry * 0.62 }, { x: -rx * 0.98, y: -ry * 0.32 }, 14),
      ]);
      break;
    }
    case "bob_cut":
      fillHair([
        ...sampleCubicBezier({ x: -rx * 1.08, y: 38 }, { x: -rx * 1.18, y: -ry - 40 }, { x: rx * 1.18, y: -ry - 40 }, { x: rx * 1.08, y: 38 }, 24),
        { x: rx * 0.86, y: 32 },
        ...sampleQuadBezier({ x: rx * 0.86, y: 32 }, { x: rx * 0.78, y: -ry * 0.62 }, { x: 0, y: -ry * 0.58 }, 10),
        ...sampleQuadBezier({ x: 0, y: -ry * 0.58 }, { x: -rx * 0.78, y: -ry * 0.62 }, { x: -rx * 0.86, y: 32 }, 10),
      ]);
      break;
    case "bald_shine":
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.ellipse(-rx * 0.3, -ry * 0.62, 28, 13, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "beret": {
      const tiltDir = view.cosA >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(0, -ry * 0.78);
      ctx.rotate(tiltDir * -0.18);
      const bPts: Vec2[] = [];
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        bPts.push({ x: tiltDir * -16 + Math.cos(a) * rx * 1.22, y: -12 + Math.sin(a) * 52 });
      }
      const beretGrad = ctx.createLinearGradient(-rx, -60, rx, 35);
      beretGrad.addColorStop(0, spec.beretColor ?? "#54734B");
      beretGrad.addColorStop(1, "#1F2622");
      fillHair(bPts, beretGrad);
      ctx.fillStyle = "#1F2622";
      ctx.fillRect(-rx * 0.94, 14, rx * 1.88, 20);
      if (view.frontAlpha > 0.1) {
        ctx.save();
        ctx.globalAlpha = view.frontAlpha;
        ctx.fillStyle = "#F5C449";
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(fs * 65 + 32 * fx, -8, 15 * Math.max(0.35, fx), 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }
    case "pot_helmet": {
      const hPts: Vec2[] = [];
      for (let i = 0; i <= 22; i++) {
        const a = Math.PI + (i / 22) * Math.PI;
        hPts.push({ x: Math.cos(a) * rx * 1.16, y: -ry * 0.34 + Math.sin(a) * ry * 0.96 });
      }
      hPts.push(...sampleQuadBezier({ x: rx * 1.16, y: -ry * 0.34 }, { x: 0, y: -ry * 0.12 }, { x: -rx * 1.16, y: -ry * 0.34 }, 14));
      const helmGrad = ctx.createLinearGradient(-rx, -ry * 1.2, rx, -ry * 0.1);
      helmGrad.addColorStop(0, "#7AA06C");
      helmGrad.addColorStop(0.55, "#4D6D45");
      helmGrad.addColorStop(1, "#22341E");
      fillHair(hPts, helmGrad);
      break;
    }
  }

  ctx.restore();
}

function drawNpcTurnaroundCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: QueueSoldierTurnaroundSpec,
  view: TurnaroundView,
  sec: number,
  terror: number,
  slamJump: number,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const appearance = DEFAULT_APPEARANCE;
  const ink = appearance.outfit.inkColor;
  const limbHi = appearance.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const seed = spec.id * 3.17 + spec.bobPhase;
  const breath = 0.5 + 0.5 * Math.sin(sec * 2.4 * spec.impatience + seed);
  const weightShift = organicWave(sec * 0.82 * spec.impatience, seed);
  const jumpPx = slamJump * (spec.id % 2 === 0 ? 78 : 44);
  const shiver = terror > 0.15 ? Math.sin(sec * 34 + spec.bobPhase * 4) * 7 * terror : 0;

  const bodyLens: Record<BodyShape, { legH: number; torsoLen: number; armLen: number }> = {
    tall_lanky: { legH: 294, torsoLen: 302, armLen: 148 },
    short_stout: { legH: 214, torsoLen: 228, armLen: 124 },
    broad_buff: { legH: 264, torsoLen: 282, armLen: 144 },
    round_plump: { legH: 230, torsoLen: 248, armLen: 130 },
    compact_slim: { legH: 246, torsoLen: 238, armLen: 128 },
    blocky_sturdy: { legH: 258, torsoLen: 268, armLen: 138 },
  };
  const bl = bodyLens[spec.body];
  const sqY = 1 + (breath - 0.5) * 0.025 + jumpPx * 0.0014;
  const sqX = 1 / Math.sqrt(Math.max(0.65, sqY));

  const hip: Vec2 = { x: centerX + weightShift * 12 + shiver, y: groundY - bl.legH * sqY - jumpPx };
  const torsoLean = weightShift * 0.045;
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(torsoLean) * bl.torsoLen * sqY,
    y: hip.y - Math.cos(torsoLean) * bl.torsoLen * sqY,
  };

  const bean = buildVariedBean360(spec.body, hip, shoulder, weightShift * 0.07, breath, sqX, view.frontShift);

  const lShProj = projectLocalXZ(-0.82, 0, view);
  const rShProj = projectLocalXZ(0.82, 0, view);
  const lHipProj = projectLocalXZ(-0.42, 0, view);
  const rHipProj = projectLocalXZ(0.42, 0, view);

  const leftShoulder = bean.toWorld(lShProj.screenX, 0.64);
  const rightShoulder = bean.toWorld(rShProj.screenX, 0.64);
  const leftHip = bean.toWorld(lHipProj.screenX, -0.78);
  const rightHip = bean.toWorld(rHipProj.screenX, -0.78);

  const lFootProj = projectLocalXZ(-46, 0, view);
  const rFootProj = projectLocalXZ(46, 0, view);
  const leftFootTarget: Vec2 = { x: centerX + lFootProj.screenX, y: groundY - jumpPx * 0.7 };
  const rightFootTarget: Vec2 = { x: centerX + rFootProj.screenX, y: groundY - jumpPx * 0.7 };

  let lLocal = { x: -124, y: 172, z: 22 };
  let rLocal = { x: 124, y: 172, z: 22 };
  if (slamJump > 0.25) {
    lLocal = { x: -172, y: -68, z: 42 };
    rLocal = { x: 172, y: -68, z: 42 };
  } else if (spec.armPose === "hips") {
    lLocal = { x: -102, y: 174, z: 26 };
    rLocal = { x: 102, y: 174, z: 26 };
  } else if (spec.armPose === "crossed") {
    lLocal = { x: 34, y: 114, z: 86 };
    rLocal = { x: -34, y: 124, z: 86 };
  } else if (spec.armPose === "watch") {
    lLocal = { x: -120, y: 166, z: 22 };
    rLocal = { x: 52, y: 66 + Math.sin(sec * 8.5 + seed) * 10, z: 105 };
  } else if (spec.armPose === "paperwork") {
    lLocal = { x: -50, y: 118, z: 105 };
    rLocal = { x: 50, y: 118, z: 105 };
  } else if (spec.armPose === "scratch_head") {
    lLocal = { x: -126, y: 174, z: 20 };
    rLocal = { x: 88, y: -116 + Math.sin(sec * 8.5 + seed) * 10, z: 32 };
  }

  const lHandProj = projectLocalXZ(lLocal.x, lLocal.z, view);
  const rHandProj = projectLocalXZ(rLocal.x, rLocal.z, view);
  const leftHandTarget: Vec2 = { x: shoulder.x + lHandProj.screenX, y: shoulder.y + lLocal.y };
  const rightHandTarget: Vec2 = { x: shoulder.x + rHandProj.screenX, y: shoulder.y + rLocal.y };

  const neckTop = bean.toWorld(0, 0.96);
  const headCenter: Vec2 = { x: neckTop.x + Math.sin(torsoLean) * 90, y: neckTop.y - 90 };

  const legSegLen = bl.legH * 0.58;
  const lArmFront = lShProj.depth * 90 + lHandProj.depth * 0.5 >= 0;
  const rArmFront = rShProj.depth * 90 + rHandProj.depth * 0.5 >= 0;

  const drawLeg = (side: "L" | "R") => {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = view.frontShift >= 0 ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 13.0, ink, limbHi);
    drawLineFoot360(ctx, end, side, 0, ink, view);
  };

  const drawArm = (side: "L" | "R") => {
    const root = side === "L" ? leftShoulder : rightShoulder;
    const target = side === "L" ? leftHandTarget : rightHandTarget;
    const vSide = visualArmSide(side, view);
    const { end } = drawLimb(ctx, root, target, bl.armLen, bl.armLen, vSide === "L" ? 1 : -1, 12.6, ink, limbHi, vSide);
    drawDotHand(ctx, end, 19.0, appearance);
  };

  // LAYER 1: Legs & FAR Arms
  drawLeg(view.farSide);
  drawLeg(view.nearSide);
  if (!lArmFront) drawArm("L");
  if (!rArmFront) drawArm("R");

  // LAYER 2: Exact 2D Deluxe Military Dress Uniform (360°!)
  drawMilitaryBeanOutfit360(ctx, bean, view, sec + spec.bobPhase, appearance);

  // LAYER 3: Exact 2D Varied Head, Face & Hairstyle/Hat (360°!)
  drawNpcHead360(ctx, spec, headCenter, -weightShift * 0.05, view, computeNpcBlink(sec, seed), terror, sec, appearance);

  // LAYER 4: NEAR Foreground Arms
  if (lArmFront) drawArm("L");
  if (rArmFront) drawArm("R");

  ctx.restore();
}

/**
 * All 26 Exact Original 2D Queuing Soldiers upgraded to Y-Axis Cylindrical Billboards + True 360° Turnaround!
 * Plus the wooden "1 MIN MAX! WAIT IN LINE ->" signpost, dirt footpath, chalk line, and stanchions!
 */
export const QueueTurnaround25D: React.FC<{
  sec: number;
  cameraPosition: [number, number, number];
  hideSoldierZero?: boolean;
  terror?: number;
  slamImpact?: number;
}> = ({ sec, cameraPosition, hideSoldierZero = false, terror = 0, slamImpact = 0 }) => {
  const resources = useMemo(() => {
    return QUEUE_SOLDIERS_360.map(() => {
      const c = document.createElement("canvas");
      c.width = 448;
      c.height = 672;
      const ctx = c.getContext("2d");
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      return { canvas: c, ctx, tex };
    });
  }, []);

  const queueSignTex = useMemo(() => {
    const sc = document.createElement("canvas");
    sc.width = 256;
    sc.height = 144;
    const ctx = sc.getContext("2d");
    if (ctx) {
      // Warm weathered painted-timber signboard surface with horizontal wood fibers & patina vignette
      const bg = ctx.createLinearGradient(0, 0, 0, 144);
      bg.addColorStop(0, "#F8F0DC");
      bg.addColorStop(0.5, "#F2E6CC");
      bg.addColorStop(1, "#E7D7B7");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 144);

      for (let i = 0; i < 240; i++) {
        const s1 = Math.sin(i * 127.1 + 19.3) * 43758.5453;
        const r1 = s1 - Math.floor(s1);
        const s2 = Math.sin(i * 269.5 + 97.1) * 43758.5453;
        const r2 = s2 - Math.floor(s2);
        ctx.fillStyle = i % 3 === 0 ? "rgba(116, 86, 46, 0.065)" : "rgba(255, 252, 240, 0.08)";
        ctx.fillRect(r1 * 256, r2 * 144, 18 + (i % 5) * 9, 1.4);
      }
      const vig = ctx.createRadialGradient(128, 72, 42, 128, 72, 150);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(92, 74, 42, 0.16)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, 256, 144);

      ctx.strokeStyle = "#4A593C";
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, 244, 132);
      ctx.strokeStyle = "rgba(74, 89, 60, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(15, 15, 226, 114);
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
      queueSignTex.dispose();
    };
  }, [resources, queueSignTex]);

  // Compute turnaround view & draw each visible soldier cleanly on every frame (zero stale angles during 360° orbits!)
  const views = QUEUE_SOLDIERS_360.map((spec, idx) => {
    const view = computeTurnaroundView(spec.position, spec.yaw, cameraPosition);
    if (!(hideSoldierZero && spec.id === 0) && resources[idx].ctx) {
      drawNpcTurnaroundCanvas(
        resources[idx].ctx!,
        resources[idx].canvas.width,
        resources[idx].canvas.height,
        spec,
        view,
        sec,
        terror,
        slamImpact,
      );
      resources[idx].tex.needsUpdate = true;
    }
    return view;
  });

  const signWobbleZ = Math.sin(sec * 52) * slamImpact * 0.085;
  const shadowTex = getSharedContactShadowTexture();

  const queuePropGeos = useMemo(() => {
    const posts: Array<[number, number]> = [
      [-2.72, -0.92],
      [-4.02, -1.04],
      [-5.26, -1.24],
      [-6.48, -1.58],
      [-7.58, -2.14],
    ];
    const ropes = posts.slice(0, -1).map(([sx, sz], idx) => {
      const [nx, nz] = posts[idx + 1];
      return getCatenaryTubeGeo([sx, 0.78, sz], [nx, 0.78, nz], 0.16, 0.024, 16, 8);
    });
    return {
      postGeo: getProceduralStanchionPostGeo(),
      ropes,
      posts,
    };
  }, []);

  const propPBR = useMemo(
    () => ({
      wood: getPBRTextures("woodPlank", 1.5, 1.5),
      brass: getPBRTextures("brass", 1.4, 1.4),
      iron: getPBRTextures("castIron", 1.5, 1.5),
      rope: getPBRTextures("burlap", 7, 1),
      dirt: getPBRTextures("alpineRock", 1.6, 1.6),
    }),
    [],
  );

  return (
    <group name="QueueTurnaround25DRoot">
      {/* Worn dirt queue footpath with matte earthy PBR relief */}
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
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0.008, pz]} rotation={[-Math.PI / 2, 0, idx * 0.25]}>
          <circleGeometry args={[0.74, 12]} />
          <meshStandardMaterial color="#B5A47A" map={propPBR.dirt.map} normalMap={propPBR.dirt.normalMap} roughnessMap={propPBR.dirt.roughnessMap} roughness={1} transparent opacity={0.56} />
        </mesh>
      ))}

      {/* Painted waiting threshold chalk line (soft beveled bar) */}
      <mesh position={[-3.06, 0.015, -0.15]}>
        <BeveledBoxGeo args={[0.12, 0.022, 1.06]} radius={0.008} smoothness={2} />
        <meshStandardMaterial color="#F5EED8" map={propPBR.dirt.map} normalMap={propPBR.dirt.normalMap} normalScale={propPBR.dirt.normalScale} roughnessMap={propPBR.dirt.roughnessMap} roughness={1} />
      </mesh>

      {/* Procedurally Turned Wooden Stanchion Posts & Gravity-Sagging Twisted-Hemp Catenary Guide Ropes! */}
      {queuePropGeos.posts.map(([sx, sz], idx) => (
        <group key={idx}>
          {idx > 0 && (
            <group position={[sx, 0, sz]}>
              <mesh geometry={queuePropGeos.postGeo}>
                <meshStandardMaterial color="#7B573B" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
              </mesh>
              <mesh position={[0, 0.91, 0]}>
                <sphereGeometry args={[0.056, 12, 12]} />
                <meshStandardMaterial color="#E7B455" map={propPBR.brass.map} normalMap={propPBR.brass.normalMap} normalScale={propPBR.brass.normalScale} roughnessMap={propPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
              </mesh>
              <mesh position={[0, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.056, 0.012, 8, 16]} />
                <meshStandardMaterial color="#E7B455" map={propPBR.brass.map} normalMap={propPBR.brass.normalMap} normalScale={propPBR.brass.normalScale} roughnessMap={propPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
              </mesh>
            </group>
          )}
          {queuePropGeos.ropes[idx] && (
            <mesh geometry={queuePropGeos.ropes[idx]}>
              <meshStandardMaterial color="#DFCFA8" map={propPBR.rope.map} normalMap={propPBR.rope.normalMap} normalScale={propPBR.rope.normalScale} roughnessMap={propPBR.rope.roughnessMap} roughness={1} />
            </mesh>
          )}
        </group>
      ))}

      {/* Detailed Carved Wooden "1 MIN MAX! WAIT IN LINE ->" Signpost with Knee-Braces, Rain Hood & Forged-Iron Footing */}
      <group position={[-2.72, 0, -0.92]} rotation={[0, 0.14, signWobbleZ]}>
        {/* Turned wooden base footing collar + forged-iron anchor shoe */}
        <mesh position={[0, 0.05, 0]}>
          <BeveledBoxGeo args={[0.17, 0.1, 0.17]} radius={0.022} smoothness={3} />
          <meshStandardMaterial color="#563822" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0, 0.125, 0]}>
          <BeveledBoxGeo args={[0.135, 0.055, 0.135]} radius={0.012} smoothness={2} />
          <meshStandardMaterial color="#2C3238" map={propPBR.iron.map} normalMap={propPBR.iron.normalMap} normalScale={propPBR.iron.normalScale} roughnessMap={propPBR.iron.roughnessMap} roughness={1} metalness={0.78} envMapIntensity={1.15} />
        </mesh>
        <mesh position={[0, 0.88, 0]}>
          <BeveledBoxGeo args={[0.095, 1.72, 0.095]} radius={0.018} smoothness={3} />
          <meshStandardMaterial color="#7B573B" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
        </mesh>
        {/* Brushed brass guide-rope attachment ring on signpost */}
        <mesh position={[0, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.068, 0.013, 8, 16]} />
          <meshStandardMaterial color="#E7B455" map={propPBR.brass.map} normalMap={propPBR.brass.normalMap} normalScale={propPBR.brass.normalScale} roughnessMap={propPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
        </mesh>
        {/* Diagonal carved wooden knee-braces supporting signboard underside! */}
        {[-1, 1].map((side) => (
          <mesh key={`kb_${side}`} position={[side * 0.16, 1.24, 0.035]} rotation={[0, 0, side * -0.78]}>
            <BeveledBoxGeo args={[0.048, 0.28, 0.048]} radius={0.01} smoothness={2} />
            <meshStandardMaterial color="#6D492E" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
          </mesh>
        ))}
        {/* Top carved weather finial cap + brushed brass peak button */}
        <mesh position={[0, 1.76, 0]}>
          <BeveledBoxGeo args={[0.14, 0.055, 0.14]} radius={0.016} smoothness={3} />
          <meshStandardMaterial color="#563822" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0, 1.805, 0]}>
          <sphereGeometry args={[0.03, 10, 10]} />
          <meshStandardMaterial color="#E7B455" map={propPBR.brass.map} normalMap={propPBR.brass.normalMap} normalScale={propPBR.brass.normalScale} roughnessMap={propPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
        </mesh>
        {/* Double-molded framed signboard + pitched wooden rain-hood ledge + brass mounting bolts */}
        <mesh position={[0, 1.56, 0.04]}>
          <BeveledBoxGeo args={[0.88, 0.52, 0.065]} radius={0.02} smoothness={3} />
          <meshStandardMaterial color="#563822" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0, 1.56, 0.058]}>
          <BeveledBoxGeo args={[0.82, 0.46, 0.036]} radius={0.012} smoothness={2} />
          <meshStandardMaterial color="#7B573B" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0, 1.835, 0.055]} rotation={[0.18, 0, 0]}>
          <BeveledBoxGeo args={[0.96, 0.045, 0.14]} radius={0.012} smoothness={3} />
          <meshStandardMaterial color="#6D492E" map={propPBR.wood.map} normalMap={propPBR.wood.normalMap} normalScale={propPBR.wood.normalScale} roughnessMap={propPBR.wood.roughnessMap} roughness={1} />
        </mesh>
        {[
          [-0.39, 1.76],
          [0.39, 1.76],
          [-0.39, 1.36],
          [0.39, 1.36],
        ].map(([bx, by], bIdx) => (
          <mesh key={bIdx} position={[bx, by, 0.078]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color="#E7B455" map={propPBR.brass.map} normalMap={propPBR.brass.normalMap} normalScale={propPBR.brass.normalScale} roughnessMap={propPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
          </mesh>
        ))}
        <mesh position={[0, 1.56, 0.079]}>
          <planeGeometry args={[0.78, 0.42]} />
          <meshBasicMaterial map={queueSignTex} toneMapped={false} />
        </mesh>
      </group>

      {/* All 26 Crisp Original 2D Cartoon Soldiers with Y-Axis Cylindrical Billboards + 360° Turnaround! */}
      {QUEUE_SOLDIERS_360.map((s, idx) => {
        if (hideSoldierZero && s.id === 0) return null;
        const aspect = 448 / 672;
        const planeHeight = s.worldHeight / 0.72;
        const planeWidth = planeHeight * aspect;
        const groundNormFromBottom = 1 - 1368 / 1536;
        const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;
        const castSh = computeCharacterDirectionalShadow(s.position, 1.56, 0.94, 0);

        return (
          <group key={s.id}>
            <mesh
              position={[castSh.worldX, castSh.worldY, castSh.worldZ]}
              rotation={[-Math.PI / 2, 0, castSh.yaw]}
              scale={[castSh.scaleX, castSh.scaleZ, 1]}
            >
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial
                map={getDirectionalCastShadowTexture()}
                transparent
                opacity={castSh.opacity * 0.85}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[s.position[0], 0.016, s.position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.18, 0.62]} />
              <meshBasicMaterial
                map={shadowTex}
                transparent
                opacity={0.76}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[s.position[0], 0.017, s.position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.74, 0.34]} />
              <meshBasicMaterial
                map={getTightContactAOTexture()}
                transparent
                opacity={0.58}
                depthWrite={false}
              />
            </mesh>
            <group position={s.position} rotation={[0, views[idx].billboardYaw, 0]}>
              <mesh position={[0, planeCenterY, 0]} renderOrder={2}>
                <planeGeometry args={[planeWidth, planeHeight]} />
                <meshBasicMaterial
                  map={resources[idx].tex}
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
      })}
    </group>
  );
};
