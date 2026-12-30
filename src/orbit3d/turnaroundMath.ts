import * as THREE from "three";
import {
  drawGlossyBrassButton,
  drawMetallicGlint,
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

export type TurnaroundView = {
  /** World Y rotation for cylindrical Y-axis billboard facing camera horizontally */
  billboardYaw: number;
  /** Relative azimuth in [-PI, +PI]: 0 = Dead Front, ±PI/2 = Side Profile, ±PI = Dead Back */
  relativeAngle: number;
  /** Math.sin(relativeAngle) */
  sinA: number;
  /** Math.cos(relativeAngle) */
  cosA: number;
  /** Horizontal shift for FRONT features (-sinA): < 0 shifts left, > 0 shifts right */
  frontShift: number;
  /** Horizontal shift for BACK features (+sinA) */
  backShift: number;
  /** Smooth 0..1 visibility of FRONT details (visible when cosA > -0.15) */
  frontAlpha: number;
  /** Smooth 0..1 visibility of BACK details (visible when cosA < 0.15) */
  backAlpha: number;
  /** Smooth horizontal foreshortening factor in [0.25, 1.0] */
  horizForeshorten: number;
  /** Which anatomical side ("L" or "R" in front view) is FAR from camera (draw BEHIND torso) */
  farSide: "L" | "R";
  /** Which anatomical side ("L" or "R" in front view) is NEAR camera (draw IN FRONT of torso) */
  nearSide: "L" | "R";
};

export function normalizeAngleToPi(angle: number): number {
  let r = (angle + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Computes exact cylindrical Y-axis billboarding & parametric 360° turnaround parameters
 * purely from camera world position, character world position, and character world yaw.
 */
export function computeTurnaroundView(
  charPos: [number, number, number],
  charYaw: number,
  camPos: [number, number, number],
): TurnaroundView {
  const dx = camPos[0] - charPos[0];
  const dz = camPos[2] - charPos[2];
  const billboardYaw = Math.atan2(dx, dz);
  const relativeAngle = normalizeAngleToPi(billboardYaw - charYaw);
  const sinA = Math.sin(relativeAngle);
  const cosA = Math.cos(relativeAngle);

  const frontShift = -sinA;
  const backShift = sinA;
  // Keep front 2D ink 100% crisp & solid through 0° -> 90° side profile, fading cleanly as features wrap behind (92° -> 103°)
  const frontAlpha = clamp01((cosA + 0.22) / 0.2);
  const backAlpha = clamp01((0.12 - cosA) / 0.28);
  const horizForeshorten = Math.max(0.25, Math.abs(cosA));

  // Local "L" is at lx = -W (depth = -W * sinA), local "R" is at lx = +W (depth = +W * sinA)
  const farSide: "L" | "R" = sinA >= 0 ? "L" : "R";
  const nearSide: "L" | "R" = sinA >= 0 ? "R" : "L";

  return {
    billboardYaw,
    relativeAngle,
    sinA,
    cosA,
    frontShift,
    backShift,
    frontAlpha,
    backAlpha,
    horizForeshorten,
    farSide,
    nearSide,
  };
}

/**
 * Projects a character-local 3D offset (lx = +right in front view, lz = +forward toward face)
 * onto the Y-cylindrical billboard's 2D canvas X axis and camera-facing depth axis!
 */
export function projectLocalXZ(
  lx: number,
  lz: number,
  view: TurnaroundView,
): { screenX: number; depth: number } {
  return {
    screenX: lx * view.cosA - lz * view.sinA,
    depth: lx * view.sinA + lz * view.cosA,
  };
}

/**
 * Maps anatomical arm side ("L" | "R") to visual screen-side for `solveHumanArmIK`
 * so elbows ALWAYS bend naturally outward even when viewing the character from behind (cosA < 0)!
 */
export function visualArmSide(side: "L" | "R", view: TurnaroundView): "L" | "R" {
  if (view.cosA >= 0) return side;
  return side === "L" ? "R" : "L";
}

/**
 * Draws a crisp 2D cartoon foot adapted smoothly across all 360° (foreshortens cleanly at dead back
 * and points decisively left/right in profile along `view.frontShift`!).
 */
export function drawLineFoot360(
  ctx: CanvasRenderingContext2D,
  ankle: Vec2,
  side: "L" | "R",
  angle: number,
  inkColor: string,
  view: TurnaroundView,
): void {
  // Determine horizontal toe projection direction:
  // At profile (|frontShift| ~ 1), both feet point strongly along frontShift!
  // At front (cosA ~ 1), feet point slightly outward (L left, R right) or in facing direction.
  // At dead back (cosA ~ -1), heels point back slightly outward and shorter.
  const outward = (side === "L" ? -1 : 1) * (view.cosA >= 0 ? 1 : -1);
  const toeProj = view.frontShift * 32 + outward * 9 * Math.abs(view.cosA);
  const footLen = Math.max(11, Math.min(34, Math.abs(toeProj) + (view.cosA < -0.5 ? 4 : 10)));
  const dir = Math.abs(toeProj) > 2 ? Math.sign(toeProj) : outward;
  const cosAng = Math.cos(angle);
  const sinAng = Math.sin(angle);

  const heel: Vec2 = { x: ankle.x - dir * 5 * cosAng, y: ankle.y - 2 };
  const mid: Vec2 = {
    x: ankle.x + dir * footLen * 0.45 * cosAng,
    y: ankle.y + footLen * 0.45 * sinAng + 1,
  };
  const tip: Vec2 = {
    x: ankle.x + dir * footLen * cosAng,
    y: ankle.y + footLen * sinAng - 1,
  };
  const curve = sampleQuadBezier(heel, mid, tip, 14);
  drawDynamicStroke(ctx, curve, {
    baseWidth: 11.5,
    minWidthRatio: 0.72,
    maxWidthRatio: 1.25,
    taper: (t) => 1.04 - 0.2 * t,
    color: inkColor,
  });
}

/**
 * Draws a crisp white cartoon feather in Canvas2D (matching `PranksterSoldier25D.tsx`).
 */
export function drawWhiteCartoonFeather2D(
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

/** World-space position of the practical incandescent ceiling lamp bulb inside the military tent. */
export const TENT_CEILING_LAMP_POS: readonly [number, number, number] = [0.0, 4.285, -0.1];

/**
 * Shared flat/soft dark 2D contact shadow CanvasTexture for grounding 2D characters on the 3D floor/stool.
 */
let cachedShadowTex: THREE.CanvasTexture | null = null;
export function getSharedContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const sc = document.createElement("canvas");
  sc.width = 256;
  sc.height = 256;
  const sctx = sc.getContext("2d");
  if (sctx) {
    const grad = sctx.createRadialGradient(128, 128, 14, 128, 128, 120);
    grad.addColorStop(0, "rgba(14, 18, 12, 0.56)");
    grad.addColorStop(0.42, "rgba(16, 22, 14, 0.34)");
    grad.addColorStop(0.75, "rgba(18, 24, 16, 0.12)");
    grad.addColorStop(1, "rgba(18, 24, 16, 0)");
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(sc);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedShadowTex = tex;
  return tex;
}

/**
 * Crisp-core, soft-penumbra Contact Ambient Occlusion texture for planted feet, stool bases,
 * tripod rubber feet, table legs, and dropped props touching solid surfaces.
 */
let cachedTightAoTex: THREE.CanvasTexture | null = null;
export function getTightContactAOTexture(): THREE.CanvasTexture {
  if (cachedTightAoTex) return cachedTightAoTex;
  const sc = document.createElement("canvas");
  sc.width = 256;
  sc.height = 256;
  const sctx = sc.getContext("2d");
  if (sctx) {
    const grad = sctx.createRadialGradient(128, 128, 10, 128, 128, 122);
    grad.addColorStop(0.0, "rgba(10, 14, 9, 0.76)");
    grad.addColorStop(0.32, "rgba(12, 17, 11, 0.48)");
    grad.addColorStop(0.64, "rgba(16, 22, 14, 0.18)");
    grad.addColorStop(1.0, "rgba(16, 22, 14, 0.0)");
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(sc);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTightAoTex = tex;
  return tex;
}

/**
 * Soft directional cast-shadow silhouette texture projected onto the tent floor (from the ceiling lamp)
 * or meadow grass (from the low Golden Hour sun).
 */
let cachedCastShadowTex: THREE.CanvasTexture | null = null;
export function getDirectionalCastShadowTexture(): THREE.CanvasTexture {
  if (cachedCastShadowTex) return cachedCastShadowTex;
  const sc = document.createElement("canvas");
  sc.width = 256;
  sc.height = 256;
  const sctx = sc.getContext("2d");
  if (sctx) {
    const grad = sctx.createRadialGradient(128, 128, 16, 128, 128, 120);
    grad.addColorStop(0.0, "rgba(14, 18, 12, 0.48)");
    grad.addColorStop(0.45, "rgba(16, 21, 14, 0.28)");
    grad.addColorStop(0.78, "rgba(18, 24, 16, 0.09)");
    grad.addColorStop(1.0, "rgba(18, 24, 16, 0.0)");
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(sc);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCastShadowTex = tex;
  return tex;
}

/**
 * Returns smooth 0..1 indoor illumination factor for a world position inside the military tent
 * (feathers seamlessly across the doorway & front opening so walking in/out never pops).
 */
export function computeTentLampFactor(pos: [number, number, number]): number {
  const [x, , z] = pos;
  const inX = clamp01((2.12 - Math.abs(x)) / 0.56);
  const inZFront = clamp01((1.62 - z) / 0.58);
  const inZBack = clamp01((z + 1.82) / 0.48);
  return inX * inZFront * inZBack;
}

/**
 * Resolves exact physical floor elevation beneath a character/prop at world (x, z) so contact & cast
 * shadows always hug the exact surface (canvas mat, wooden duckboard planks, or meadow grass) with zero floating!
 */
export function getSupportFloorY(x: number, z: number): number {
  const onDeck = Math.abs(x) <= 1.84 && z >= -1.52 && z <= 1.28;
  if (!onDeck) return 0.015;
  const onRug = Math.abs(x) <= 1.26 && z >= -1.12 && z <= 0.7;
  return onRug ? 0.168 : 0.155;
}

export type DirectionalShadowTransform = {
  worldX: number;
  worldY: number;
  worldZ: number;
  yaw: number;
  scaleX: number;
  scaleZ: number;
  opacity: number;
};

/**
 * Computes a physically grounded directional cast shadow on the floor directly driven by:
 * - Inside tent: the overhead ceiling lamp `[0, 4.285, -0.10]` ray-projected through the character's torso!
 * - Outside tent: the low Golden Hour sun `[-18.5, 9.2, 7.2]`!
 * Seamlessly blends across the tent threshold and clamps within deck boundaries so shadows never float off edges!
 */
export function computeCharacterDirectionalShadow(
  pos: [number, number, number],
  torsoHeight: number,
  radiusScale = 1.0,
  elevationAboveFloor = 0,
): DirectionalShadowTransform {
  const [px, , pz] = pos;
  const floorY = getSupportFloorY(px, pz);
  const tentFactor = computeTentLampFactor(pos);

  // 1. Ceiling-lamp ray projection onto tent floor
  const dxL = px - TENT_CEILING_LAMP_POS[0];
  const dzL = pz - TENT_CEILING_LAMP_POS[2];
  const lampDrop = Math.max(0.9, TENT_CEILING_LAMP_POS[1] - (floorY + torsoHeight));
  const lampProj = Math.min(1.45, Math.max(0.18, (TENT_CEILING_LAMP_POS[1] - floorY) / lampDrop - 1.0));
  const lampOffX = dxL * lampProj * 0.76;
  const lampOffZ = dzL * lampProj * 0.76;

  // 2. Outdoor low Golden Hour sun projection (away from [-18.5, 9.2, 7.2] -> (+0.932, -0.362))
  const sunLen = 0.64 * radiusScale;
  const sunOffX = 0.932 * sunLen;
  const sunOffZ = -0.362 * sunLen;

  // Smooth blend between outdoor sun shadow and indoor ceiling-lamp shadow
  const offX = sunOffX * (1 - tentFactor) + lampOffX * tentFactor;
  const offZ = sunOffZ * (1 - tentFactor) + lampOffZ * tentFactor;
  const offLen = Math.hypot(offX, offZ);
  const yaw = offLen > 0.005 ? Math.atan2(offX, offZ) : 0;

  // Keep shadow strictly grounded inside wooden deck bounds when character is on the deck (never floating past lip!)
  let worldX = px + offX;
  let worldZ = pz + offZ;
  if (floorY > 0.08) {
    worldX = Math.max(-1.66, Math.min(1.66, worldX));
    worldZ = Math.max(-1.38, Math.min(1.12, worldZ));
  }

  // Penumbra softens and widens smoothly with elevation (e.g., standing atop the red swivel stool!)
  const elevBlur = 1 + Math.max(0, elevationAboveFloor) * 0.3;
  const baseWidth = (1.02 + tentFactor * 0.1) * radiusScale * elevBlur;
  const baseLen = (1.08 + Math.min(1.05, offLen * 1.25)) * radiusScale * elevBlur;
  const opacity = clamp01((0.58 + tentFactor * 0.16) / (1 + Math.max(0, elevationAboveFloor) * 0.24));

  return {
    worldX,
    worldY: floorY,
    worldZ,
    yaw,
    scaleX: baseWidth,
    scaleZ: baseLen,
    opacity,
  };
}

/**
 * Composites a subtle, physically aligned warm incandescent top-down lamp reflection onto an already-drawn
 * 2D character canvas using `source-atop` ONLY when the character is inside the illuminated tent interior.
 * Strictly preserves 100% of the character's original 2D cartoon design, outlines, and flat shading!
 */
export function applySubtleTentLampReflection(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pos: [number, number, number],
  view: TurnaroundView,
): void {
  const tentFactor = computeTentLampFactor(pos);
  if (tentFactor <= 0.01) return;

  // Project horizontal offset from character to ceiling lamp onto the camera-facing billboard's +X right axis
  const toLampX = TENT_CEILING_LAMP_POS[0] - pos[0];
  const toLampZ = TENT_CEILING_LAMP_POS[2] - pos[2];
  const lampRight = toLampX * Math.cos(view.billboardYaw) - toLampZ * Math.sin(view.billboardYaw);
  const gx = width * (0.5 + Math.max(-0.26, Math.min(0.26, lampRight / 3.0)));
  const gy = height * 0.24;

  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const warmGrad = ctx.createRadialGradient(gx, gy, width * 0.06, gx, height * 0.44, height * 0.64);
  warmGrad.addColorStop(0.0, `rgba(255, 240, 186, ${(0.15 * tentFactor).toFixed(3)})`);
  warmGrad.addColorStop(0.45, `rgba(255, 224, 150, ${(0.075 * tentFactor).toFixed(3)})`);
  warmGrad.addColorStop(1.0, "rgba(255, 210, 128, 0.0)");
  ctx.fillStyle = warmGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * TRUE 360° PARAMETRIC 2D MILITARY BEAN DRESS UNIFORM (100% original flat/2D cartoon style!):
 * - Front details (shirt V, tie, lapels, medals, chest pockets, front buttons, brass buckle) shift
 *   smoothly across the bean torso by `view.frontShift`, foreshorten by `view.horizForeshorten`,
 *   clip cleanly to the torso outline, and vanish cleanly past `cosA <= -0.15`.
 * - Back details (tailored center back seam, rear coat vent, rear collar band, rear belt loops,
 *   and optional Prankster incriminating back-pocket white feather!) emerge cleanly for `cosA < 0.15`!
 * - Shoulder epaulets project smoothly in 3D space around the shoulders!
 */
export function drawMilitaryBeanOutfit360(
  ctx: CanvasRenderingContext2D,
  bean: BeanGeometry,
  view: TurnaroundView,
  timeSec: number,
  appearance: CharacterAppearance,
  opts?: {
    incriminatingFeathers?: boolean;
  },
): void {
  const { outfit } = appearance;
  const { outline, toWorld } = bean;
  const ink = outfit.inkColor;
  const fx = view.horizForeshorten;
  const frontU = view.frontShift * 0.72;
  const backU = view.backShift * 0.72;

  ctx.save();
  traceClosedPolygon(ctx, outline);
  ctx.clip();

  // 1. EXACT ORIGINAL 2D OLIVE WOOL CARTOON FILL + SOFT CEL VOLUME SHADOW
  const g0 = toWorld(-0.78, 0.92);
  const g1 = toWorld(0.92, -0.94);
  const bodyGrad = ctx.createLinearGradient(g0.x, g0.y, g1.x, g1.y);
  bodyGrad.addColorStop(0, "#7AA06C");
  bodyGrad.addColorStop(0.24, "#5E8354");
  bodyGrad.addColorStop(0.52, outfit.primary);
  bodyGrad.addColorStop(0.8, outfit.primaryShadow);
  bodyGrad.addColorStop(1, "#1A2918");
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  const keyCenter = toWorld(-0.46, 0.44);
  const keyGrad = ctx.createRadialGradient(keyCenter.x, keyCenter.y, 12, keyCenter.x, keyCenter.y, 155);
  keyGrad.addColorStop(0, "rgba(218, 245, 198, 0.3)");
  keyGrad.addColorStop(0.55, "rgba(182, 220, 160, 0.1)");
  keyGrad.addColorStop(1, "rgba(182, 220, 160, 0)");
  ctx.fillStyle = keyGrad;
  ctx.fillRect(-200, 0, 1400, 1500);

  // Subtle right-side cel shadow + rim light (keeps original 2D graphic readability!)
  const shTop = toWorld(0.28, 1.06);
  const shMid = toWorld(0.42, 0.04);
  const shBot = toWorld(-0.16, -1.06);
  ctx.beginPath();
  ctx.moveTo(shTop.x, shTop.y);
  ctx.quadraticCurveTo(shMid.x, shMid.y, shBot.x, shBot.y);
  ctx.lineTo(toWorld(1.45, -1.2).x, toWorld(1.45, -1.2).y);
  ctx.lineTo(toWorld(1.45, 1.2).x, toWorld(1.45, 1.2).y);
  ctx.closePath();
  ctx.fillStyle = "rgba(18, 30, 16, 0.34)";
  ctx.fill();

  const rimPts = sampleCubicBezier(
    toWorld(0.88, 0.72),
    toWorld(0.96, 0.22),
    toWorld(0.94, -0.34),
    toWorld(0.74, -0.82),
    20,
  );
  ctx.save();
  ctx.globalAlpha = 0.58;
  drawDynamicStroke(ctx, rimPts, {
    baseWidth: 8.0,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: outfit.rimLight,
  });
  ctx.restore();

  // ==================== A. FRONT UNIFORM DETAILS (cosA > -0.15) ====================
  if (view.frontAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;

    // Ivory dress shirt V + dark necktie + brass tie bar
    const vLeft = toWorld(frontU - 0.34 * fx, 0.96);
    const vBot = toWorld(frontU, 0.42);
    const vRight = toWorld(frontU + 0.34 * fx, 0.96);
    ctx.beginPath();
    ctx.moveTo(vLeft.x, vLeft.y);
    ctx.lineTo(vBot.x, vBot.y);
    ctx.lineTo(vRight.x, vRight.y);
    ctx.lineTo(toWorld(frontU + 0.44 * fx, 1.18).x, toWorld(frontU + 0.44 * fx, 1.18).y);
    ctx.lineTo(toWorld(frontU - 0.44 * fx, 1.18).x, toWorld(frontU - 0.44 * fx, 1.18).y);
    ctx.closePath();
    ctx.fillStyle = outfit.accent;
    ctx.fill();

    // Necktie blade + Windsor knot + gold tie bar
    const tieTop = toWorld(frontU, 0.84);
    const tieKnotBot = toWorld(frontU, 0.74);
    const tieL = toWorld(frontU - 0.1 * fx, 0.56);
    const tieR = toWorld(frontU + 0.1 * fx, 0.56);
    const tieTip = toWorld(frontU, 0.41);

    ctx.beginPath();
    ctx.moveTo(tieKnotBot.x - 7 * fx, tieKnotBot.y);
    ctx.lineTo(tieKnotBot.x + 7 * fx, tieKnotBot.y);
    ctx.lineTo(tieR.x, tieR.y);
    ctx.lineTo(tieTip.x, tieTip.y);
    ctx.lineTo(tieL.x, tieL.y);
    ctx.closePath();
    ctx.fillStyle = outfit.tieColor;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(tieTop.x - 10 * fx, tieTop.y);
    ctx.lineTo(tieTop.x + 10 * fx, tieTop.y);
    ctx.lineTo(tieKnotBot.x + 7 * fx, tieKnotBot.y);
    ctx.lineTo(tieKnotBot.x - 7 * fx, tieKnotBot.y);
    ctx.closePath();
    ctx.fillStyle = "#2E402D";
    ctx.fill();
    ctx.stroke();

    const tieBarPt = toWorld(frontU, 0.57);
    ctx.save();
    ctx.translate(tieBarPt.x, tieBarPt.y);
    ctx.fillStyle = "#FFE270";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-12 * fx, -3, 24 * fx, 6, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Braided gold aiguillette shoulder cord
    const cordPts = sampleCubicBezier(
      toWorld(frontU + 0.72 * fx, 0.8),
      toWorld(frontU + 0.62 * fx, 0.56),
      toWorld(frontU + 0.36 * fx, 0.5),
      toWorld(frontU + 0.14 * fx, 0.58),
      14,
    );
    drawDynamicStroke(ctx, cordPts, { baseWidth: 8.0, lightModulation: 0.15, color: ink });
    drawDynamicStroke(ctx, cordPts, { baseWidth: 4.8, lightModulation: 0.1, color: "#F5C449" });

    // Tailored notched lapels + brass collar pins
    for (const side of [-1, 1] as const) {
      const lpOuter = toWorld(frontU + side * 0.52 * fx, 0.73);
      const lpNotch = toWorld(frontU + side * 0.4 * fx, 0.61);
      const lpTop = toWorld(frontU + side * 0.34 * fx, 0.96);

      ctx.beginPath();
      ctx.moveTo(lpTop.x, lpTop.y);
      ctx.lineTo(lpOuter.x, lpOuter.y);
      ctx.lineTo(lpNotch.x, lpNotch.y);
      ctx.lineTo(vBot.x, vBot.y);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? "#6A915D" : "#496941";
      ctx.fill();
      drawDynamicStroke(ctx, [lpTop, lpOuter, lpNotch, vBot], {
        baseWidth: 3.8,
        color: ink,
      });

      const pinPt = toWorld(frontU + side * 0.33 * fx, 0.72);
      drawGlossyBrassButton(ctx, pinPt.x, pinPt.y, 4.4 * Math.max(0.6, fx), ink);
    }

    // Center placket seam
    const placketLine = sampleQuadBezier(
      vBot,
      toWorld(frontU, -0.2),
      toWorld(frontU * 0.92, -0.98),
      18,
    );
    drawDynamicStroke(ctx, placketLine, { baseWidth: 3.4, color: ink });

    // Dual pleated chest flap pockets + lower hip pockets
    for (const side of [-1, 1] as const) {
      const pu = frontU + side * 0.45 * fx;
      const topV = side < 0 ? 0.28 : 0.14;
      const botV = side < 0 ? -0.02 : -0.11;
      const midV = topV - 0.11;
      const pTL = toWorld(pu - 0.22 * fx, topV);
      const pTR = toWorld(pu + 0.22 * fx, topV);
      const pBR = toWorld(pu + 0.2 * fx, botV);
      const pBL = toWorld(pu - 0.2 * fx, botV);
      const pFlap = toWorld(pu, midV);

      ctx.beginPath();
      ctx.moveTo(pTL.x, pTL.y);
      ctx.lineTo(pTR.x, pTR.y);
      ctx.lineTo(pBR.x, pBR.y);
      ctx.lineTo(pBL.x, pBL.y);
      ctx.closePath();
      ctx.fillStyle = "rgba(18, 32, 16, 0.26)";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = ink;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pTL.x, pTL.y);
      ctx.lineTo(pTR.x, pTR.y);
      ctx.lineTo(pFlap.x, pFlap.y);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? "#5F8354" : "#3E5B38";
      ctx.fill();
      drawDynamicStroke(ctx, [pTL, pTR, pFlap, pTL], { baseWidth: 2.8, color: ink });

      const pBtn = toWorld(pu, midV + 0.045);
      drawGlossyBrassButton(ctx, pBtn.x, pBtn.y, 3.8 * Math.max(0.6, fx), ink);
    }

    // Two-row colorful service medal ribbon rack + dangling gold star & round brass medal
    const medalU = frontU + 0.44 * fx;
    const rows: Array<{ topV: number; botV: number; colors: string[] }> = [
      { topV: 0.49, botV: 0.41, colors: ["#E04556", "#FFD55A", "#2C6EE8"] },
      { topV: 0.41, botV: 0.33, colors: ["#2E9E6E", "#FFF7E6", "#D94052", "#4080F5"] },
    ];
    for (const row of rows) {
      const n = row.colors.length;
      for (let i = 0; i < n; i++) {
        const u0 = medalU + (-0.26 + (i * 0.52) / n) * fx;
        const u1 = u0 + (0.52 / n) * fx;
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
    const rTL = toWorld(medalU - 0.26 * fx, 0.49);
    const rTR = toWorld(medalU + 0.26 * fx, 0.49);
    const rBR = toWorld(medalU + 0.26 * fx, 0.33);
    const rBL = toWorld(medalU - 0.26 * fx, 0.33);
    ctx.beginPath();
    ctx.moveTo(rTL.x, rTL.y);
    ctx.lineTo(rTR.x, rTR.y);
    ctx.lineTo(rBR.x, rBR.y);
    ctx.lineTo(rBL.x, rBL.y);
    ctx.closePath();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Dangling star medal + round brass medallion
    const m1Top = toWorld(medalU - 0.1 * fx, 0.33);
    const m1Pos = toWorld(medalU - 0.1 * fx, 0.21);
    ctx.save();
    ctx.fillStyle = "#D9384A";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.fillRect(m1Top.x - 5.5 * fx, m1Top.y, 11 * fx, m1Pos.y - m1Top.y - 6);
    ctx.strokeRect(m1Top.x - 5.5 * fx, m1Top.y, 11 * fx, m1Pos.y - m1Top.y - 6);
    ctx.translate(m1Pos.x, m1Pos.y);
    ctx.scale(Math.max(0.45, fx), 1);
    ctx.fillStyle = "#FFE36E";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 12.5 : 5.5;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawMetallicGlint(ctx, -3, -5, 6.5 * (0.55 + 0.45 * Math.sin(timeSec * 4.2)));
    ctx.restore();

    const m2Top = toWorld(medalU + 0.13 * fx, 0.33);
    const m2Pos = toWorld(medalU + 0.13 * fx, 0.22);
    ctx.save();
    ctx.fillStyle = "#2E6CE6";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.fillRect(m2Top.x - 5 * fx, m2Top.y, 10 * fx, m2Pos.y - m2Top.y - 5);
    ctx.strokeRect(m2Top.x - 5 * fx, m2Top.y, 10 * fx, m2Pos.y - m2Top.y - 5);
    ctx.restore();
    drawGlossyBrassButton(ctx, m2Pos.x, m2Pos.y, 9.0 * Math.max(0.55, fx), ink);

    // Front brass buttons
    for (const bv of [0.32, 0.06, -0.45, -0.73]) {
      const bp = toWorld(frontU + 0.08 * fx, bv);
      drawGlossyBrassButton(ctx, bp.x, bp.y, 7.0 * Math.max(0.55, fx), ink);
    }

    ctx.restore();
  }

  // ==================== B. BACK UNIFORM DETAILS (cosA < 0.15) ====================
  if (view.backAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.backAlpha;

    // Rear standing olive collar band across nape
    const colL = toWorld(backU - 0.56 * fx, 0.88);
    const colM = toWorld(backU, 0.82);
    const colR = toWorld(backU + 0.56 * fx, 0.88);
    drawDynamicStroke(ctx, sampleQuadBezier(colL, colM, colR, 14), {
      baseWidth: 5.0,
      color: ink,
    });

    // Rear upper-back yoke seam
    const yL = toWorld(-1.05, 0.58);
    const yM = toWorld(backU, 0.52);
    const yR = toWorld(1.05, 0.58);
    ctx.save();
    ctx.globalAlpha = view.backAlpha * 0.45;
    drawDynamicStroke(ctx, sampleQuadBezier(yL, yM, yR, 14), {
      baseWidth: 3.4,
      color: outfit.primaryDeep,
    });
    ctx.restore();

    // Crisp tailored vertical center BACK seam + lower rear coat vent split!
    const backSeam = sampleQuadBezier(
      toWorld(backU, 0.84),
      toWorld(backU, 0.02),
      toWorld(backU * 0.94, -0.96),
      18,
    );
    drawDynamicStroke(ctx, backSeam, { baseWidth: 4.4, color: ink });

    // Tailored rear side princess seams
    for (const s of [-1, 1] as const) {
      const sPts = sampleQuadBezier(
        toWorld(backU + s * 0.48 * fx, 0.65),
        toWorld(backU + s * 0.36 * fx, -0.15),
        toWorld(backU + s * 0.46 * fx, -0.88),
        14,
      );
      ctx.save();
      ctx.globalAlpha = view.backAlpha * 0.32;
      drawDynamicStroke(ctx, sPts, { baseWidth: 3.0, color: outfit.primaryDeep });
      ctx.restore();
    }

    // Back trouser/coat pocket flap (used by Prankster to stash incriminating feathers from behind!)
    if (opts?.incriminatingFeathers) {
      const bpU = backU + 0.38 * fx;
      const pL = toWorld(bpU - 0.22 * fx, -0.5);
      const pR = toWorld(bpU + 0.22 * fx, -0.5);
      const pTip = toWorld(bpU, -0.62);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.lineTo(pTip.x, pTip.y);
      ctx.closePath();
      ctx.fillStyle = "#3E5B38";
      ctx.fill();
      drawDynamicStroke(ctx, [pL, pR, pTip, pL], { baseWidth: 3.0, color: ink });
    }

    ctx.restore();
  }

  // ==================== C. 360° WRAPPED LEATHER WAIST BELT (ALWAYS VISIBLE!) ====================
  const beltTopL = toWorld(-1.12, -0.14);
  const beltTopM = toWorld(0, -0.2);
  const beltTopR = toWorld(1.12, -0.14);
  const beltBotL = toWorld(-1.12, -0.32);
  const beltBotM = toWorld(0, -0.38);
  const beltBotR = toWorld(1.12, -0.32);

  // Belt cast shadow
  ctx.beginPath();
  ctx.moveTo(beltBotL.x, beltBotL.y);
  ctx.quadraticCurveTo(beltBotM.x, beltBotM.y, beltBotR.x, beltBotR.y);
  ctx.lineTo(beltBotR.x, beltBotR.y + 13);
  ctx.quadraticCurveTo(beltBotM.x, beltBotM.y + 15, beltBotL.x, beltBotL.y + 13);
  ctx.closePath();
  ctx.fillStyle = "rgba(10, 18, 9, 0.38)";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(beltTopL.x, beltTopL.y);
  ctx.quadraticCurveTo(beltTopM.x, beltTopM.y, beltTopR.x, beltTopR.y);
  ctx.lineTo(beltBotR.x, beltBotR.y);
  ctx.quadraticCurveTo(beltBotM.x, beltBotM.y, beltBotL.x, beltBotL.y);
  ctx.closePath();
  const beltGrad = ctx.createLinearGradient(beltTopM.x, beltTopM.y, beltBotM.x, beltBotM.y);
  beltGrad.addColorStop(0, "#7A503E");
  beltGrad.addColorStop(0.28, "#523226");
  beltGrad.addColorStop(0.75, "#361F17");
  beltGrad.addColorStop(1, "#21120D");
  ctx.fillStyle = beltGrad;
  ctx.fill();

  drawDynamicStroke(ctx, sampleQuadBezier(beltTopL, beltTopM, beltTopR, 18), {
    baseWidth: 3.8,
    color: ink,
  });
  drawDynamicStroke(ctx, sampleQuadBezier(beltBotL, beltBotM, beltBotR, 18), {
    baseWidth: 4.4,
    color: ink,
  });

  // Front Brass Buckle (wraps smoothly around waist and hides when behind!)
  if (view.frontAlpha > 0.01) {
    const bCenter = toWorld(frontU, -0.29);
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;
    ctx.translate(bCenter.x, bCenter.y);
    ctx.scale(Math.max(0.32, fx), 1);

    const buckleGrad = ctx.createLinearGradient(-24, -16, 24, 16);
    buckleGrad.addColorStop(0, "#8C5109");
    buckleGrad.addColorStop(0.28, "#FFE680");
    buckleGrad.addColorStop(0.52, "#F2B632");
    buckleGrad.addColorStop(1, "#7C4708");
    ctx.fillStyle = buckleGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.roundRect(-24, -16, 48, 32, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2E1A13";
    ctx.beginPath();
    ctx.roundRect(-13, -8, 26, 16, 3);
    ctx.fill();
    ctx.restore();
  }

  // Back Leather Belt Loops (visible when orbiting behind!)
  if (view.backAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.backAlpha;
    for (const s of [-0.36, 0.36]) {
      const lp = toWorld(backU + s * fx, -0.29);
      ctx.save();
      ctx.translate(lp.x, lp.y);
      ctx.fillStyle = "#3E5B38";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-7 * Math.max(0.5, fx), -17, 14 * Math.max(0.5, fx), 34, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Cast shadow from head onto upper collar
  const castPt = toWorld(0.04, 0.92);
  const castGrad = ctx.createRadialGradient(castPt.x, castPt.y, 12, castPt.x, castPt.y + 16, 94);
  castGrad.addColorStop(0, "rgba(14, 18, 12, 0.45)");
  castGrad.addColorStop(1, "rgba(14, 18, 12, 0)");
  ctx.fillStyle = castGrad;
  ctx.beginPath();
  ctx.ellipse(castPt.x, castPt.y + 10, 94, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // ==================== D. BOLD CALLIGRAPHIC OUTER TORSO INK CONTOUR ====================
  drawDynamicStroke(ctx, outline, {
    baseWidth: 13.4,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.78,
    lightModulation: 0.68,
    color: ink,
    closed: true,
  });

  // ==================== E. 3D-PROJECTED GOLD-TRIMMED SHOULDER EPAULETS ====================
  const sidesOrder: Array<"L" | "R"> = [view.farSide, view.nearSide];
  for (const s of sidesOrder) {
    const sideSign = s === "L" ? -1 : 1;
    // Project shoulder anchor across cosA so epaulets stay solidly on the left/right edges of shoulders
    const projSign = sideSign * (view.cosA >= 0 ? 1 : -1);
    const epSpread = 0.45 + 0.55 * Math.abs(view.cosA);
    const inner = toWorld(projSign * 0.42 * epSpread, 0.9);
    const outer = toWorld(projSign * 0.96 * epSpread, 0.78);
    const ang = Math.atan2(outer.y - inner.y, outer.x - inner.x);
    const len = Math.max(36, Math.hypot(outer.x - inner.x, outer.y - inner.y));

    ctx.save();
    ctx.translate((inner.x + outer.x) * 0.5, (inner.y + outer.y) * 0.5);
    ctx.rotate(ang);
    ctx.fillStyle = "#3B5735";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.8;
    ctx.beginPath();
    ctx.roundRect(-len * 0.52, -12, len * 1.04, 24, 9);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#F2B632";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.roundRect(-len * 0.44, -7.5, len * 0.88, 15, 5);
    ctx.stroke();

    drawGlossyBrassButton(ctx, -len * 0.16, 0, 4.8, ink);
    drawGlossyBrassButton(ctx, len * 0.16, 0, 4.8, ink);
    ctx.restore();
  }

  // Incriminating white feather sticking out of Prankster's pocket (front chest OR rear pocket!)
  if (opts?.incriminatingFeathers) {
    if (view.frontAlpha > 0.15) {
      const pocketPt = toWorld(frontU - 0.42 * fx, 0.28);
      ctx.save();
      ctx.globalAlpha = view.frontAlpha;
      drawWhiteCartoonFeather2D(
        ctx,
        pocketPt.x - 4,
        pocketPt.y + 6,
        -2.05 + Math.sin(timeSec * 18) * 0.07,
        1.1,
        ink,
      );
      ctx.restore();
    }
    if (view.backAlpha > 0.15) {
      const bpPt = toWorld(backU + 0.36 * fx, -0.5);
      ctx.save();
      ctx.globalAlpha = view.backAlpha;
      drawWhiteCartoonFeather2D(
        ctx,
        bpPt.x,
        bpPt.y - 4,
        -1.15 + Math.sin(timeSec * 18) * 0.08,
        1.14,
        ink,
      );
      ctx.restore();
    }
  }
}

/**
 * TRUE 360° PARAMETRIC 2D MILITARY PEAKED OFFICER CAP!
 * - Front (cosA > 0): Iconic wide flared olive crown, front gold star crest, gold chinstrap, curved glossy black visor.
 * - Side Profile (|sinA| high): Glossy black visor projects decisively SIDEWAYS left/right past the crown!
 * - Rear (cosA < 0): Visor tucks cleanly BEHIND the crown (peeking slightly on rear-3/4, hidden at 180°),
 *   revealing the clean back of the olive crown, dark rear hatband, and rear sizing buckle strap!
 */
export function drawOfficerCap360(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  view: TurnaroundView,
  scale = 1,
  opts?: {
    isGeneral?: boolean;
  },
): void {
  const { outfit } = appearance;
  const ink = outfit.inkColor;
  const isGeneral = opts?.isGeneral ?? false;
  const fx = view.horizForeshorten;
  const fs = view.frontShift; // -1 = faces LEFT, +1 = faces RIGHT

  ctx.save();
  ctx.scale(scale * (isGeneral ? 1.24 : 1.0), scale * (isGeneral ? 1.22 : 1.0));

  // Helper to draw the glossy patent black visor projecting smoothly in 3D direction!
  const drawVisor = () => {
    // At front (cosA=1, fs=0): centered brim spanning [-86..+86] curving down to y=+46
    // At profile (cosA=0, fs=±1): brim sticks cleanly OUTWARD on the facing side up to ±146px!
    // At rear (cosA=-1, fs=0): hidden completely behind the crown!
    const sideExtend = fs * 62;
    const leftX = -86 * (0.42 + 0.58 * Math.max(0, view.cosA)) + Math.min(0, sideExtend) * 1.45 - Math.max(0, -fs) * 12;
    const rightX = 86 * (0.42 + 0.58 * Math.max(0, view.cosA)) + Math.max(0, sideExtend) * 1.45 + Math.max(0, fs) * 12;
    const peakX = fs * 86;
    const peakDrop = (isGeneral ? 54 : 44) * Math.max(0.32, (view.cosA + 1) * 0.55);

    const brimPts = sampleQuadBezier(
      { x: leftX, y: 12 },
      { x: peakX, y: 12 + peakDrop },
      { x: rightX, y: 12 },
      20,
    ).concat(
      sampleQuadBezier(
        { x: rightX, y: 12 },
        { x: peakX * 0.65, y: 20 + peakDrop * 0.25 },
        { x: leftX, y: 12 },
        16,
      ).slice(1),
    );

    ctx.save();
    traceClosedPolygon(ctx, brimPts);
    const brimGrad = ctx.createLinearGradient(leftX, 10, rightX, 12 + peakDrop);
    brimGrad.addColorStop(0, "#3A374C");
    brimGrad.addColorStop(0.4, "#1C1929");
    brimGrad.addColorStop(1, "#0C0A15");
    ctx.fillStyle = brimGrad;
    ctx.fill();
    ctx.clip();

    if (isGeneral) {
      const goldTrim = sampleQuadBezier(
        { x: leftX * 0.8, y: 20 },
        { x: peakX * 0.85, y: 16 + peakDrop * 0.72 },
        { x: rightX * 0.8, y: 20 },
        16,
      );
      drawDynamicStroke(ctx, goldTrim, { baseWidth: 6.2, lightModulation: 0, color: "#F5C449" });
    }

    const brimGloss = sampleQuadBezier(
      { x: leftX * 0.65 + peakX * 0.2, y: 19 },
      { x: peakX * 0.65, y: 22 + peakDrop * 0.34 },
      { x: rightX * 0.65 + peakX * 0.2, y: 21 },
      14,
    );
    ctx.globalAlpha = 0.85;
    drawDynamicStroke(ctx, brimGloss, {
      baseWidth: 6.5,
      lightModulation: 0,
      taper: (t) => Math.sin(t * Math.PI),
      color: "#FFFFFF",
    });
    ctx.restore();

    drawDynamicStroke(ctx, brimPts, {
      baseWidth: 7.8,
      color: ink,
      closed: true,
    });
  };

  // When camera is BEHIND (cosA < -0.08), draw the tucked visor BEHIND the crown first!
  const visorInBack = view.cosA < -0.08;
  if (visorInBack && view.cosA > -0.92) {
    drawVisor();
  }

  // 1. Structured olive officer cap crown (gently skews forward in profile just like a real peaked cap!)
  const peakTilt = fs * 16;
  const crownH = isGeneral ? -96 : -78;
  const crownW = isGeneral ? 90 : 84;
  const flareW = isGeneral ? 132 : 114;

  const crownPts = sampleCubicBezier(
    { x: -crownW, y: 12 },
    { x: -flareW + peakTilt * 0.5, y: crownH * 0.48 },
    { x: -crownW * 0.85 + peakTilt, y: crownH * 0.94 },
    { x: peakTilt, y: crownH },
    18,
  ).concat(
    sampleCubicBezier(
      { x: peakTilt, y: crownH },
      { x: crownW * 0.85 + peakTilt, y: crownH * 0.94 },
      { x: flareW + peakTilt * 0.5, y: crownH * 0.48 },
      { x: crownW, y: 12 },
      18,
    ).slice(1),
  );
  crownPts.push({ x: 0, y: 18 }, { x: -crownW, y: 12 });

  ctx.save();
  traceClosedPolygon(ctx, crownPts);
  ctx.clip();

  const capGrad = ctx.createLinearGradient(-crownW, crownH, crownW, 18);
  capGrad.addColorStop(0, outfit.primaryLit);
  capGrad.addColorStop(0.45, outfit.primary);
  capGrad.addColorStop(0.85, outfit.primaryShadow);
  capGrad.addColorStop(1, outfit.primaryDeep);
  ctx.fillStyle = capGrad;
  ctx.fill();

  // Soft cel shadow on crown
  ctx.fillStyle = outfit.primaryDeep;
  ctx.globalAlpha = 0.36;
  ctx.beginPath();
  ctx.ellipse(66, -34, 58, 56, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Glossy crown top highlight curve
  const crownGloss = sampleQuadBezier(
    { x: -78 + peakTilt * 0.5, y: crownH * 0.55 },
    { x: -32 + peakTilt * 0.8, y: crownH * 0.84 },
    { x: 28 + peakTilt * 0.8, y: crownH * 0.8 },
    14,
  );
  ctx.save();
  ctx.globalAlpha = 0.68;
  drawDynamicStroke(ctx, crownGloss, {
    baseWidth: 10,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: outfit.glossHighlight,
  });
  ctx.restore();

  // Structured dark 360° hatband (+ crimson stripe for General!)
  ctx.fillStyle = "#1F2622";
  ctx.fillRect(-115, -16, 230, 36);
  if (isGeneral) {
    ctx.fillStyle = "#B8293D";
    ctx.fillRect(-115, -13, 230, 10);
  }

  // Front braided gold chinstrap cord (visible on front/side!)
  if (view.frontAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;
    const cL = fs * 52 - 84 * fx;
    const cR = fs * 52 + 84 * fx;
    const cord = sampleQuadBezier({ x: cL, y: 8 }, { x: fs * 62, y: 18 }, { x: cR, y: 8 }, 16);
    drawDynamicStroke(ctx, cord, { baseWidth: isGeneral ? 8.8 : 7.4, color: "#F5C449" });
    drawDynamicStroke(
      ctx,
      cord.map((p) => ({ x: p.x, y: p.y - 4.2 })),
      { baseWidth: 2.6, color: ink },
    );
    ctx.restore();
  }

  // Back leather sizing strap & center crown seam (visible when orbiting behind!)
  if (view.backAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = view.backAlpha;
    const bx = view.backShift * 68;
    // Vertical back crown seam
    drawDynamicStroke(
      ctx,
      [
        { x: bx, y: crownH + 6 },
        { x: bx, y: -14 },
      ],
      { baseWidth: 3.4, color: outfit.primaryDeep },
    );
    // Back dark hatband cinch buckle
    ctx.fillStyle = "#3A3646";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bx - 16 * fx, -6, 32 * fx, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Front Gold Star Crest Emblem (shifts cleanly around front of crown & clips to crown edge!)
  if (view.frontAlpha > 0.01) {
    const cx = fs * 74;
    const cy = isGeneral ? -48 : -36;
    ctx.save();
    ctx.globalAlpha = view.frontAlpha;
    ctx.translate(cx, cy);
    ctx.scale(Math.max(0.28, fx), 1);

    ctx.fillStyle = "#161B17";
    ctx.strokeStyle = isGeneral ? "#F5C449" : "#B87A18";
    ctx.lineWidth = isGeneral ? 3.8 : 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, isGeneral ? 26 : 20, isGeneral ? 22 : 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFE270";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const rOut = isGeneral ? 18 : 15.5;
    const rIn = isGeneral ? 7.6 : 6.6;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? rOut : rIn;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Bold dynamic outer ink contour of crown
  drawDynamicStroke(ctx, crownPts, {
    baseWidth: isGeneral ? 10.6 : 10.2,
    minWidthRatio: 0.46,
    maxWidthRatio: 1.66,
    lightModulation: 0.62,
    color: ink,
    closed: true,
  });

  // When camera is in FRONT or PROFILE (cosA >= -0.08), draw the glossy black visor IN FRONT of crown!
  if (!visorInBack) {
    drawVisor();
  }

  ctx.restore();
}
