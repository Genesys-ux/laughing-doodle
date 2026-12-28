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

type HookQueueSoldier = {
  id: number;
  position: [number, number, number];
  worldHeight: number;
  facing: number;
  body: BodyShape;
  head: HeadShape;
  hair: HairStyle;
  hairColor: string;
  hairHighlight: string;
  facialHair: FacialHair;
  glasses?: boolean;
  beretColor?: string;
  bobPhase: number;
};

/**
 * Exact mirror of Soldiers #1..#25 from `SoldierQueue25D.tsx` (Soldier #0 is played live
 * by `PranksterSoldier25D` during Shots 1-3, then Shot 4 switches directly to untouched
 * `<SoldierQueue25D frame={0} />` for a pixel-exact match-cut into `MainShort60s`!).
 */
const HOOK_QUEUE_SOLDIERS: HookQueueSoldier[] = [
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
    bobPhase: 1.4,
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
    bobPhase: 2.3,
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
    bobPhase: 3.1,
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
    bobPhase: 4.0,
  },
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
    bobPhase: 0.8,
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
    bobPhase: 1.9,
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
    bobPhase: 2.7,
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
    bobPhase: 3.6,
  },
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
    bobPhase: 4.5,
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
    bobPhase: 5.2,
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
    bobPhase: 0.5,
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
    bobPhase: 1.6,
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
    bobPhase: 2.4,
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
    bobPhase: 3.3,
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
    bobPhase: 4.1,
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
    bobPhase: 4.9,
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
    bobPhase: 5.7,
  },
];

function buildBean(
  body: BodyShape,
  hip: Vec2,
  shoulder: Vec2,
  facing: number,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 260;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;
  const spineMid: Vec2 = { x: (hip.x + shoulder.x) * 0.5, y: (hip.y + shoulder.y) * 0.5 };
  const params: Record<BodyShape, { w: number; cm: number; wm: number }> = {
    tall_lanky: { w: 84, cm: 0.08, wm: -0.09 },
    short_stout: { w: 132, cm: -0.02, wm: 0.14 },
    broad_buff: { w: 114, cm: 0.32, wm: -0.2 },
    round_plump: { w: 134, cm: 0.04, wm: 0.14 },
    compact_slim: { w: 88, cm: 0.07, wm: -0.14 },
    blocky_sturdy: { w: 114, cm: 0.08, wm: -0.02 },
  };
  const sp = params[body];
  const halfH = height * 0.55;
  const toWorld = (u: number, v: number): Vec2 => {
    const chest = 1 + sp.cm * Math.exp(-((v - 0.52) ** 2) * 2.8);
    const waist = 1 + sp.wm * Math.exp(-((v + 0.16) ** 2) * 4.4);
    return {
      x: spineMid.x + rx * (u * sp.w * chest * waist + facing * 12 * (1 - v * v)) + ux * v * halfH,
      y: spineMid.y + ry * (u * sp.w * chest * waist + facing * 12 * (1 - v * v)) + uy * v * halfH,
    };
  };
  const outline: Vec2[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    outline.push(toWorld(Math.cos(a), -Math.sin(a)));
  }
  return { outline, spineMid, toWorld };
}

function drawTerrifiedSoldier(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: HookQueueSoldier,
  sec: number,
  terror: number,
  jumpBoost: number,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const ink = DEFAULT_APPEARANCE.outfit.inkColor;
  const limbHi = DEFAULT_APPEARANCE.outfit.rimLight;
  const groundY = 1368;
  const centerX = 512;

  const lens: Record<BodyShape, { legH: number; torsoLen: number; armLen: number }> = {
    tall_lanky: { legH: 294, torsoLen: 302, armLen: 148 },
    short_stout: { legH: 214, torsoLen: 228, armLen: 124 },
    broad_buff: { legH: 264, torsoLen: 282, armLen: 144 },
    round_plump: { legH: 230, torsoLen: 248, armLen: 130 },
    compact_slim: { legH: 246, torsoLen: 238, armLen: 128 },
    blocky_sturdy: { legH: 258, torsoLen: 268, armLen: 138 },
  };
  const bl = lens[spec.body];

  const shiverX = terror > 0.1 ? Math.sin(sec * 34 + spec.bobPhase * 5) * 6.5 * terror : 0;
  const jumpY = jumpBoost * (spec.id % 2 === 0 ? 48 : 32);

  const hip: Vec2 = { x: centerX + shiverX, y: groundY - bl.legH - jumpY };
  const shoulder: Vec2 = { x: hip.x - terror * 10, y: hip.y - bl.torsoLen };
  const bean = buildBean(spec.body, hip, shoulder, spec.facing);

  const leftHip = bean.toWorld(-0.42, -0.78);
  const rightHip = bean.toWorld(0.42, -0.78);
  const leftShoulder = bean.toWorld(-0.82, 0.64);
  const rightShoulder = bean.toWorld(0.82, 0.64);

  // Legs
  for (const side of ["L", "R"] as const) {
    const root = side === "L" ? leftHip : rightHip;
    const target: Vec2 = { x: centerX + (side === "L" ? -44 : 44), y: groundY - jumpY * 0.7 };
    const { end } = drawLimb(ctx, root, target, bl.legH * 0.58, bl.legH * 0.58, -1, 13, ink, limbHi);
    drawLineFoot(ctx, end, spec.facing, 0, ink);
  }

  // Arms rigid at terrified attention (or startled up on slam!)
  const leftTarget: Vec2 =
    jumpBoost > 0.25
      ? { x: shoulder.x - 155, y: shoulder.y - 24 }
      : { x: shoulder.x - 102, y: shoulder.y + 185 };
  const rightTarget: Vec2 =
    jumpBoost > 0.25
      ? { x: shoulder.x + 155, y: shoulder.y - 24 }
      : { x: shoulder.x + 102, y: shoulder.y + 185 };

  const { end: lEnd } = drawLimb(ctx, leftShoulder, leftTarget, bl.armLen, bl.armLen, 1, 12.6, ink, limbHi, "L");
  drawDotHand(ctx, lEnd, 19, DEFAULT_APPEARANCE);

  drawDetailedMilitaryBeanOutfit(ctx, bean, spec.facing, sec + spec.bobPhase, DEFAULT_APPEARANCE);

  // Head
  const neckTop = bean.toWorld(0, 0.96);
  const headCenter: Vec2 = { x: neckTop.x, y: neckTop.y - 92 };
  const dims: Record<HeadShape, { rx: number; ry: number }> = {
    tall_oval: { rx: 94, ry: 128 },
    wide_round: { rx: 128, ry: 108 },
    square_jaw: { rx: 114, ry: 112 },
    pear_cheek: { rx: 112, ry: 114 },
    bean_soft: { rx: 108, ry: 118 },
    capsule_long: { rx: 98, ry: 132 },
  };
  const { rx, ry } = dims[spec.head];

  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);

  const headPts: Vec2[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    headPts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
  }
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  ctx.fillStyle = "#FFFDF9";
  ctx.fill();
  ctx.restore();
  drawDynamicStroke(ctx, headPts, { baseWidth: 12.6, color: ink, closed: true });

  // Wide terrified eyes staring toward the General!
  const faceX = spec.facing * rx * 0.24;
  const eyeY = 2;
  for (const side of [-1, 1] as const) {
    const ex = faceX + side * 32;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(ex + 3, eyeY, terror > 0.2 ? 14.5 : 12, terror > 0.2 ? 20 : 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(ex, eyeY - 5, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Worried raised inner eyebrows
    const bPts = sampleQuadBezier(
      { x: ex - 15, y: eyeY - 26 - (terror > 0.2 ? side * -6 : 0) },
      { x: ex, y: eyeY - 34 },
      { x: ex + 15, y: eyeY - 26 + (terror > 0.2 ? side * -6 : 0) },
      10,
    );
    drawDynamicStroke(ctx, bPts, { baseWidth: 5.2, color: ink });
  }

  // Mustache / beard
  if (spec.facialHair === "walrus" || spec.facialHair === "handlebar") {
    ctx.fillStyle = spec.hairColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(faceX, 34, 42, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Nervous quivering mouth + animated sweat drop when terrified!
  const waveY = Math.sin(sec * 24 + spec.bobPhase) * 3.5 * terror;
  const mPts = sampleCubicBezier(
    { x: faceX - 20, y: 46 },
    { x: faceX - 7, y: 40 + waveY },
    { x: faceX + 7, y: 52 - waveY },
    { x: faceX + 20, y: 46 },
    14,
  );
  drawDynamicStroke(ctx, mPts, { baseWidth: 5.0, color: ink });

  if (terror > 0.25) {
    const dropY = -ry * 0.42 + ((sec * 0.9 + spec.bobPhase) % 1) * 44;
    ctx.fillStyle = "#8CE0FF";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(rx * 0.78, dropY - 16);
    ctx.quadraticCurveTo(rx * 0.92, dropY + 4, rx * 0.78, dropY + 10);
    ctx.quadraticCurveTo(rx * 0.64, dropY + 4, rx * 0.78, dropY - 16);
    ctx.fill();
    ctx.stroke();
  }

  // Glasses
  if (spec.glasses) {
    ctx.strokeStyle = "#2A2438";
    ctx.lineWidth = 6;
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.arc(faceX + side * 32, eyeY, 23, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Hair / Headgear silhouette
  if (spec.hair !== "bald_shine") {
    ctx.fillStyle = spec.hair === "beret" ? spec.beretColor ?? "#54734B" : spec.hair === "pot_helmet" ? "#4D6D45" : spec.hairColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(0, -ry * 0.84, rx * 0.96, 44, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (spec.hair === "high_bun") {
      ctx.beginPath();
      ctx.arc(-14, -ry - 26, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();

  // Front arm
  const { end: rEnd } = drawLimb(ctx, rightShoulder, rightTarget, bl.armLen, bl.armLen, -1, 12.6, ink, limbHi, "R");
  drawDotHand(ctx, rEnd, 19, DEFAULT_APPEARANCE);

  ctx.restore();
}

export const HookSoldierQueue: React.FC<{
  sec: number;
  /** 0..1 terror/sweating reaction to General's ultimatum */
  terror?: number;
  /** 0..1 startled hop & sign shudder when General slams finger toward the sign */
  slamImpact?: number;
}> = ({ sec, terror = 0, slamImpact = 0 }) => {
  const resources = useMemo(() => {
    return HOOK_QUEUE_SOLDIERS.map(() => {
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 480;
      const ctx = c.getContext("2d");
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      return { canvas: c, ctx, tex };
    });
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

  // Exact match to SoldierQueue25D's "1 MIN MAX! WAIT IN LINE ->" wooden signpost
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

  for (let i = 0; i < HOOK_QUEUE_SOLDIERS.length; i++) {
    if (resources[i].ctx) {
      drawTerrifiedSoldier(
        resources[i].ctx!,
        resources[i].canvas.width,
        resources[i].canvas.height,
        HOOK_QUEUE_SOLDIERS[i],
        sec,
        terror,
        slamImpact,
      );
      resources[i].tex.needsUpdate = true;
    }
  }

  // Subtle reactive shudder on the wooden "1 MIN MAX!" signpost when General slams his pointing finger toward it!
  const signWobbleZ = Math.sin(sec * 52) * slamImpact * 0.085;

  return (
    <group name="HookSoldierQueueRoot">
      {/* Worn-dirt meadow footpath matching SoldierQueue25D */}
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
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0.008, pz]} rotation={[-Math.PI / 2, 0, idx * 0.25]}>
          <circleGeometry args={[0.74, 12]} />
          <meshStandardMaterial color="#B5A47A" roughness={0.94} transparent opacity={0.56} />
        </mesh>
      ))}

      {/* Painted chalk-cream waiting threshold bar */}
      <mesh position={[-3.06, 0.015, -0.15]}>
        <boxGeometry args={[0.12, 0.022, 1.06]} />
        <meshStandardMaterial color="#F5EED8" roughness={0.78} />
      </mesh>

      {/* Stanchion posts & guide rope */}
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

      {/* Exact Wooden "1 MIN MAX! WAIT IN LINE ->" Signpost */}
      <group position={[-2.72, 0, -0.92]} rotation={[0, 0.14, signWobbleZ]}>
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

      {/* Terrified Queuing Soldiers #1..#17 */}
      {HOOK_QUEUE_SOLDIERS.map((s, idx) => {
        const aspect = 320 / 480;
        const planeHeight = s.worldHeight / 0.72;
        const planeWidth = planeHeight * aspect;
        const groundNormFromBottom = 1 - 1368 / 1536;
        const planeCenterY = planeHeight * (0.5 - groundNormFromBottom) + 0.035;

        return (
          <group key={s.id} position={s.position}>
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.22, 0.58]} />
              <meshBasicMaterial map={shadowTex} transparent opacity={0.78} depthWrite={false} />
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
