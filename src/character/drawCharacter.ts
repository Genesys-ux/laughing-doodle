import {
  drawDynamicStroke,
  sampleCubicBezier,
  sampleQuadBezier,
  solveHumanArmIK,
  solveTwoBoneIK,
  traceClosedPolygon,
  type Vec2,
} from "./dynamicStroke";
import type { CharacterPose } from "./motionEngine";

export type OutfitStyle = {
  /** Main olive/khaki military dress tunic base */
  primary: string;
  /** Mid-lit military fabric tone */
  primaryLit: string;
  /** Darker military shadow tone */
  primaryShadow: string;
  /** Deepest fold/occlusion tone */
  primaryDeep: string;
  /** Bright specular highlight sheen color */
  glossHighlight: string;
  /** Warm olive-lime rim light along back-shadow edge */
  rimLight: string;
  /** Crisp inner dress shirt color */
  accent: string;
  /** Necktie / dark leather visor tone */
  tieColor: string;
  /** Brass gold buttons, epaulets, belt buckle & cap crest */
  detail: string;
  /** Polished leather belt color */
  beltColor: string;
  /** Sculpted hair base & highlight */
  hairBase: string;
  hairHighlight: string;
  /** Dynamic line-weight ink color */
  inkColor: string;
  variant?: "military_dress" | "glossy_jacket";
};

export const MILITARY_OUTFIT: OutfitStyle = {
  primary: "#4D6D45",
  primaryLit: "#6D9361",
  primaryShadow: "#324A2D",
  primaryDeep: "#1E2E1B",
  glossHighlight: "#CFEAB9",
  rimLight: "#A6D98B",
  accent: "#F8F1E1",
  tieColor: "#243123",
  detail: "#F5C449",
  beltColor: "#462C22",
  hairBase: "#3A261E",
  hairHighlight: "#6B4A3B",
  inkColor: "#1A1526",
  variant: "military_dress",
};

export type CharacterAppearance = {
  skinBase: string;
  skinShadow: string;
  skinHighlight: string;
  blushColor: string;
  outfit: OutfitStyle;
};

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  skinBase: "#FFFDF9",
  skinShadow: "#EAE0D9",
  skinHighlight: "#FFFFFF",
  blushColor: "#FF92A5",
  outfit: MILITARY_OUTFIT,
};

export type BeanGeometry = {
  outline: Vec2[];
  spineMid: Vec2;
  toWorld: (u: number, v: number) => Vec2;
};

function buildPotatoHeadPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  facing: number,
  swell: number,
  wobble: number,
  timeSec: number,
  segments = 84,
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
      0.036 * Math.sin(2 * a + 0.5) +
      0.024 * Math.cos(3 * a - 0.35) +
      facing * 0.052 * ca * Math.max(0, sa + 0.3);

    const wobbleRip =
      wobble > 0.01
        ? wobble *
          (0.055 * Math.sin(5 * a + timeSec * 28) +
            0.038 * Math.cos(3 * a - timeSec * 21))
        : 0;

    const x = cx + ca * rx * swellScaleX * (cheekFullness + potatoWave + wobbleRip);
    const y =
      cy +
      sa *
        ry *
        swellScaleY *
        (1 + 0.04 * Math.sin(a) - 0.025 * Math.cos(2 * a) + wobbleRip * 0.7);
    pts.push({ x, y });
  }
  return pts;
}

/**
 * Generates a TALLER ADULT-PROPORTIONED bean torso silhouette along a curved spine:
 * confident adult shoulders, subtle tapered waist, plush lower bean hem, seamless bend!
 */
function buildBeanTorso(
  hip: Vec2,
  shoulder: Vec2,
  spineBend: number,
  breath: number,
  squashX: number,
  facing: number,
  segments = 88,
): BeanGeometry {
  const vx = shoulder.x - hip.x;
  const vy = shoulder.y - hip.y;
  const height = Math.hypot(vx, vy) || 276;
  const ux = vx / height;
  const uy = vy / height;
  const rx = -uy;
  const ry = ux;

  const beanCurve = spineBend + facing * 0.12;

  const spineMid: Vec2 = {
    x: (hip.x + shoulder.x) * 0.5 + rx * beanCurve * 34,
    y: (hip.y + shoulder.y) * 0.5 + ry * beanCurve * 34,
  };

  // Broad, heroic athletic adult army bean torso (proud shoulders, sturdy tapered waist, plush rounded bean hem!)
  const baseHalfW = (106 + breath * 5) * squashX;
  const baseHalfH = height * 0.55;

  const toWorld = (u: number, v: number): Vec2 => {
    // Broad heroic soldier chest/shoulders (v > 0.15), athletic belt taper (v ≈ -0.18), solid seated bean hips (v < -0.45)
    const chestBroad = 1 + 0.15 * Math.exp(-((v - 0.52) ** 2) * 3.0);
    const topCapTaper = 1 - 0.08 * Math.max(0, v - 0.52);
    const hipCurve = 1 + 0.06 * Math.max(0, -v - 0.25);
    const athleticWaist = 1 - 0.11 * Math.exp(-((v + 0.16) ** 2) * 4.8);
    const curveShift = beanCurve * 28 * (1 - v * v);
    const indentDir = facing >= 0 ? 1 : -1;
    const beanAsym = -0.045 * Math.exp(-v * v * 4.0) * (u * indentDir > 0 ? 1 : -0.35);

    const localRight =
      u * baseHalfW * chestBroad * topCapTaper * hipCurve * athleticWaist * (1 + beanAsym) +
      curveShift;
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
    // Gentle squircle fullness gives crisp rounded adult shoulders & hem while keeping true bean warmth
    const plumpRound = 1 + 0.065 * Math.sin(2 * a) ** 2;
    outline.push(toWorld(ca * plumpRound, v));
  }

  return { outline, spineMid, toWorld };
}

export function drawLimb(
  ctx: CanvasRenderingContext2D,
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendSign: 1 | -1,
  baseWidth: number,
  inkColor: string,
  highlightColor?: string,
  armSide?: "L" | "R",
): { mid: Vec2; end: Vec2 } {
  const { mid, end } = armSide
    ? solveHumanArmIK(armSide, root, target, len1, len2)
    : solveTwoBoneIK(root, target, len1, len2, bendSign);

  const ctrl: Vec2 = {
    x: mid.x * 1.12 - (root.x + end.x) * 0.06,
    y: mid.y * 1.12 - (root.y + end.y) * 0.06,
  };
  const curve = sampleQuadBezier(root, ctrl, end, 28);

  drawDynamicStroke(ctx, curve, {
    baseWidth,
    minWidthRatio: 0.68,
    maxWidthRatio: 1.28,
    lightModulation: 0.28,
    taper: (t) => 1.14 - 0.26 * t,
    color: inkColor,
  });

  if (highlightColor) {
    ctx.save();
    ctx.strokeStyle = highlightColor;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = Math.max(1.6, baseWidth * 0.18);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(curve[2].x - 1.5, curve[2].y - 1.5);
    for (let i = 3; i < curve.length - 3; i++) {
      ctx.lineTo(curve[i].x - 1.5, curve[i].y - 1.5);
    }
    ctx.stroke();
    ctx.restore();
  }

  return { mid, end };
}

export function drawDotHand(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  radius: number,
  appearance: CharacterAppearance,
): void {
  const segs = 32;
  const pts: Vec2[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push({
      x: pos.x + Math.cos(a) * radius,
      y: pos.y + Math.sin(a) * radius * 0.94,
    });
  }

  ctx.save();
  traceClosedPolygon(ctx, pts);
  const grad = ctx.createRadialGradient(
    pos.x - radius * 0.3,
    pos.y - radius * 0.34,
    radius * 0.1,
    pos.x,
    pos.y,
    radius * 1.12,
  );
  grad.addColorStop(0, appearance.skinHighlight);
  grad.addColorStop(0.68, appearance.skinBase);
  grad.addColorStop(1, appearance.skinShadow);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(
    pos.x - radius * 0.28,
    pos.y - radius * 0.3,
    radius * 0.28,
    radius * 0.18,
    -0.5,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();
  ctx.restore();

  drawDynamicStroke(ctx, pts, {
    baseWidth: 7.6,
    minWidthRatio: 0.52,
    maxWidthRatio: 1.58,
    lightModulation: 0.56,
    color: appearance.outfit.inkColor,
    closed: true,
  });
}

export function drawLineFoot(
  ctx: CanvasRenderingContext2D,
  ankle: Vec2,
  facing: number,
  angle: number,
  inkColor: string,
): void {
  const dir = facing >= 0 ? 1 : -1;
  const footLen = 28;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const heel: Vec2 = { x: ankle.x - dir * 5 * cosA, y: ankle.y - 2 };
  const mid: Vec2 = {
    x: ankle.x + dir * footLen * 0.45 * cosA,
    y: ankle.y + footLen * 0.45 * sinA + 1,
  };
  const tip: Vec2 = {
    x: ankle.x + dir * footLen * cosA,
    y: ankle.y + footLen * sinA - 1,
  };
  const curve = sampleQuadBezier(heel, mid, tip, 16);
  drawDynamicStroke(ctx, curve, {
    baseWidth: 11.5,
    minWidthRatio: 0.72,
    maxWidthRatio: 1.25,
    taper: (t) => 1.04 - 0.2 * t,
    color: inkColor,
  });
}

/**
 * Draws the detailed glossy MILITARY DRESS UNIFORM onto the taller adult bean torso:
 * - Multi-stop olive fabric shading + cel shadow + warm rim light
/**
 * Draws a convex mirror-polished brass military button with cast shadow,
 * 5-stop metallic radial reflections, crisp bezel, and double specular catchlights.
 */
export function drawGlossyBrassButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inkColor: string,
): void {
  ctx.save();
  // Soft directional drop shadow onto the olive tunic
  ctx.beginPath();
  ctx.arc(x + r * 0.34, y + r * 0.42, r * 1.05, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(10, 18, 9, 0.46)";
  ctx.fill();

  // Convex polished brass dome gradient (bright hotspot -> rich gold -> dark bronze -> warm bounce rim)
  const grad = ctx.createRadialGradient(
    x - r * 0.34,
    y - r * 0.38,
    r * 0.06,
    x,
    y,
    r * 1.08,
  );
  grad.addColorStop(0, "#FFFFEB");
  grad.addColorStop(0.24, "#FFE375");
  grad.addColorStop(0.56, "#D6901A");
  grad.addColorStop(0.84, "#6E3E07");
  grad.addColorStop(1, "#F0B93A");

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner embossed bezel ring
  ctx.beginPath();
  ctx.arc(x, y, r * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(110, 62, 7, 0.42)";
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.stroke();

  // Crisp outer ink rim
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = Math.max(1.8, r * 0.34);
  ctx.stroke();

  // Razor-bright primary specular crescent + secondary pin dot
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.34, r * 0.34, r * 0.2, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x + r * 0.28, y + r * 0.32, Math.max(1, r * 0.14), 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 245, 195, 0.85)";
  ctx.fill();
  ctx.restore();
}

/** Tiny razor-sharp pure-white 4-point metallic glint for shiny medals & buckle */
export function drawMetallicGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
): void {
  if (r < 1.2) return;
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.15, y - r * 0.15, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.15, y + r * 0.15, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.15, y + r * 0.15, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.15, y - r * 0.15, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the deluxe detailed MILITARY DRESS UNIFORM onto the broad adult bean torso:
 * - Natural 5-stop tailored olive wool shading, soft chest key-light pool, waist-cinch tension folds & depth shadows
 * - Ivory dress shirt collar points, sculpted Windsor tie knot + gleaming brass tie bar
 * - Notched lapels with underside cast shadows, topstitching, collar insignia pins & braided gold shoulder cord
 * - Dual pleated chest flap pockets & lower hip pockets with glossy brass buttons
 * - Glossy two-row 6-color enameled service ribbon rack + two mirror-gold dangling medals with glints
 * - Deep polished stitched leather dress belt + mirror-shiny beveled metallic brass belt buckle
 * - Bold dynamic calligraphic outer ink contour & deluxe double-pipped gold epaulets!
 */
export function drawDetailedMilitaryBeanOutfit(
  ctx: CanvasRenderingContext2D,
  bean: BeanGeometry,
  facing: number,
  timeSec: number,
  appearance: CharacterAppearance,
): void {
  const { outfit } = appearance;
  const { outline, toWorld } = bean;

  ctx.save();
  traceClosedPolygon(ctx, outline);
  ctx.clip();

  // 1. NATURAL 5-STOP TAILORED OLIVE WOOL VOLUMETRIC SHADING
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

  // Soft natural key-light pool across upper-left sculpted chest
  const keyCenter = toWorld(-0.46, 0.44);
  const keyGrad = ctx.createRadialGradient(keyCenter.x, keyCenter.y, 12, keyCenter.x, keyCenter.y, 155);
  keyGrad.addColorStop(0, "rgba(218, 245, 198, 0.34)");
  keyGrad.addColorStop(0.55, "rgba(182, 220, 160, 0.12)");
  keyGrad.addColorStop(1, "rgba(182, 220, 160, 0)");
  ctx.fillStyle = keyGrad;
  ctx.fillRect(-200, 0, 1400, 1500);

  // 2. DEEP SCULPTED CORE SHADOW + AMBIENT OCCLUSION VOLUME
  const shTop = toWorld(0.26, 1.06);
  const shMid = toWorld(0.4, 0.04);
  const shBot = toWorld(-0.18, -1.06);
  ctx.beginPath();
  ctx.moveTo(shTop.x, shTop.y);
  ctx.quadraticCurveTo(shMid.x, shMid.y, shBot.x, shBot.y);
  ctx.lineTo(toWorld(1.45, -1.2).x, toWorld(1.45, -1.2).y);
  ctx.lineTo(toWorld(1.45, 1.2).x, toWorld(1.45, 1.2).y);
  ctx.closePath();
  const coreShadowGrad = ctx.createLinearGradient(
    toWorld(0.18, 0).x,
    toWorld(0.18, 0).y,
    toWorld(1.02, -0.35).x,
    toWorld(1.02, -0.35).y,
  );
  coreShadowGrad.addColorStop(0, "rgba(20, 34, 18, 0.14)");
  coreShadowGrad.addColorStop(0.45, "rgba(20, 34, 18, 0.44)");
  coreShadowGrad.addColorStop(1, "rgba(12, 22, 11, 0.62)");
  ctx.fillStyle = coreShadowGrad;
  ctx.fill();

  // Subtle lower-hem under-bounce shadow grounding the bean bottom
  const botSh = toWorld(0, -0.88);
  const botGrad = ctx.createRadialGradient(botSh.x, botSh.y + 30, 10, botSh.x, botSh.y, 130);
  botGrad.addColorStop(0, "rgba(12, 22, 11, 0.48)");
  botGrad.addColorStop(1, "rgba(12, 22, 11, 0)");
  ctx.fillStyle = botGrad;
  ctx.beginPath();
  ctx.ellipse(botSh.x, botSh.y + 8, 125, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. NATURAL TAILORING DARTS & WAIST-CINCH FABRIC FOLDS (above & below the leather belt!)
  const frontU = facing * 0.24;

  // Vertical tailored princess seam lines framing chest musculature
  for (const s of [-1, 1] as const) {
    const dart = sampleQuadBezier(
      toWorld(frontU + s * 0.64, 0.72),
      toWorld(frontU + s * 0.56, 0.12),
      toWorld(frontU + s * 0.62, -0.88),
      20,
    );
    ctx.save();
    ctx.globalAlpha = 0.26;
    drawDynamicStroke(ctx, dart, {
      baseWidth: 2.8,
      lightModulation: 0,
      taper: (t) => Math.sin(t * Math.PI),
      color: outfit.primaryDeep,
    });
    ctx.restore();
  }

  // Soft fabric gather creases pulling smoothly toward the cinched waist belt
  const foldPairs: Array<[Vec2, Vec2, Vec2]> = [
    [toWorld(-0.74, -0.02), toWorld(-0.46, -0.1), toWorld(-0.22, -0.15)],
    [toWorld(0.76, -0.03), toWorld(0.48, -0.11), toWorld(0.24, -0.15)],
    [toWorld(-0.66, -0.42), toWorld(-0.42, -0.52), toWorld(-0.24, -0.68)],
    [toWorld(0.66, -0.44), toWorld(0.44, -0.55), toWorld(0.26, -0.7)],
  ];
  for (const [f0, f1, f2] of foldPairs) {
    const fPts = sampleQuadBezier(f0, f1, f2, 12);
    ctx.save();
    ctx.globalAlpha = 0.34;
    drawDynamicStroke(ctx, fPts, {
      baseWidth: 3.4,
      lightModulation: 0,
      taper: (t) => Math.sin(t * Math.PI),
      color: outfit.primaryDeep,
    });
    // Subtle lit fabric ridge right alongside fold shadow
    ctx.globalAlpha = 0.24;
    drawDynamicStroke(
      ctx,
      fPts.map((p) => ({ x: p.x - 2, y: p.y - 3 })),
      {
        baseWidth: 3.0,
        lightModulation: 0,
        taper: (t) => Math.sin(t * Math.PI),
        color: outfit.glossHighlight,
      },
    );
    ctx.restore();
  }

  // 4. SECONDARY WARM RIM LIGHT ALONG RIGHT-SHADOW EDGE
  const rimPts = sampleCubicBezier(
    toWorld(0.88, 0.72),
    toWorld(0.96, 0.22),
    toWorld(0.94, -0.34),
    toWorld(0.74, -0.82),
    24,
  );
  ctx.save();
  ctx.globalAlpha = 0.68;
  drawDynamicStroke(ctx, rimPts, {
    baseWidth: 8.5,
    minWidthRatio: 0.2,
    maxWidthRatio: 1.2,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: outfit.rimLight,
  });
  ctx.restore();

  // 5. CRISP DRESS SHIRT COLLAR, WINDSOR TIE KNOT & SHINY GOLD TIE BAR!
  const vLeft = toWorld(frontU - 0.34, 0.96);
  const vBot = toWorld(frontU, 0.42);
  const vRight = toWorld(frontU + 0.34, 0.96);
  ctx.beginPath();
  ctx.moveTo(vLeft.x, vLeft.y);
  ctx.lineTo(vBot.x, vBot.y);
  ctx.lineTo(vRight.x, vRight.y);
  ctx.lineTo(toWorld(frontU + 0.44, 1.18).x, toWorld(frontU + 0.44, 1.18).y);
  ctx.lineTo(toWorld(frontU - 0.44, 1.18).x, toWorld(frontU - 0.44, 1.18).y);
  ctx.closePath();
  const shirtGrad = ctx.createLinearGradient(vLeft.x, vLeft.y, vRight.x, vBot.y);
  shirtGrad.addColorStop(0, "#FFFFFF");
  shirtGrad.addColorStop(0.65, outfit.accent);
  shirtGrad.addColorStop(1, "#DED4C1");
  ctx.fillStyle = shirtGrad;
  ctx.fill();

  // Subtle shirt collar points flanking the tie knot
  for (const s of [-1, 1] as const) {
    const cTip = toWorld(frontU + s * 0.22, 0.74);
    const cTop = toWorld(frontU + s * 0.34, 0.96);
    const cIn = toWorld(frontU + s * 0.06, 0.86);
    drawDynamicStroke(ctx, [cIn, cTip, cTop], { baseWidth: 2.2, color: "rgba(35,30,45,0.45)" });
  }

  // Sculpted Dark Olive Silk Necktie with cast shadow + sheen + shiny gold tie bar
  const tieTop = toWorld(frontU, 0.84);
  const tieKnotBot = toWorld(frontU, 0.74);
  const tieL = toWorld(frontU - 0.1, 0.56);
  const tieR = toWorld(frontU + 0.1, 0.56);
  const tieTip = toWorld(frontU, 0.41);

  // Tie cast shadow on ivory shirt
  ctx.beginPath();
  ctx.moveTo(tieTop.x - 6, tieTop.y + 3);
  ctx.lineTo(tieTop.x + 12, tieTop.y + 3);
  ctx.lineTo(tieR.x + 4, tieR.y + 3);
  ctx.lineTo(tieTip.x + 3, tieTip.y + 3);
  ctx.lineTo(tieL.x + 3, tieL.y + 3);
  ctx.closePath();
  ctx.fillStyle = "rgba(25, 22, 32, 0.24)";
  ctx.fill();

  // Tie blade
  ctx.beginPath();
  ctx.moveTo(tieKnotBot.x - 7, tieKnotBot.y);
  ctx.lineTo(tieKnotBot.x + 7, tieKnotBot.y);
  ctx.lineTo(tieR.x, tieR.y);
  ctx.lineTo(tieTip.x, tieTip.y);
  ctx.lineTo(tieL.x, tieL.y);
  ctx.closePath();
  const tieGrad = ctx.createLinearGradient(tieL.x, tieKnotBot.y, tieR.x, tieTip.y);
  tieGrad.addColorStop(0, "#3D523B");
  tieGrad.addColorStop(0.5, outfit.tieColor);
  tieGrad.addColorStop(1, "#131C12");
  ctx.fillStyle = tieGrad;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = outfit.inkColor;
  ctx.stroke();

  // Windsor tie knot
  ctx.beginPath();
  ctx.moveTo(tieTop.x - 11, tieTop.y);
  ctx.lineTo(tieTop.x + 11, tieTop.y);
  ctx.lineTo(tieKnotBot.x + 7, tieKnotBot.y);
  ctx.lineTo(tieKnotBot.x - 7, tieKnotBot.y);
  ctx.closePath();
  ctx.fillStyle = "#2E402D";
  ctx.fill();
  ctx.stroke();

  // Gleaming Gold Brass Tie Bar / Clip across mid-tie!
  const tieBarPt = toWorld(frontU, 0.57);
  ctx.save();
  ctx.translate(tieBarPt.x, tieBarPt.y);
  ctx.fillStyle = "#FFE270";
  ctx.strokeStyle = outfit.inkColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-12, -3, 24, 6, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(-8, -1.8, 7, 2.5);
  ctx.restore();

  // 6. BRAIDED GOLD MILITARY AIGUILLETTE (shoulder dress cord looping under right lapel!)
  const cordPts = sampleCubicBezier(
    toWorld(frontU + 0.72, 0.8),
    toWorld(frontU + 0.62, 0.56),
    toWorld(frontU + 0.36, 0.5),
    toWorld(frontU + 0.14, 0.58),
    18,
  );
  // Subtle shadow beneath cord
  ctx.save();
  ctx.globalAlpha = 0.35;
  drawDynamicStroke(
    ctx,
    cordPts.map((p) => ({ x: p.x + 2, y: p.y + 4 })),
    { baseWidth: 7.5, lightModulation: 0, color: outfit.primaryDeep },
  );
  ctx.restore();
  drawDynamicStroke(ctx, cordPts, { baseWidth: 8.5, lightModulation: 0.2, color: outfit.inkColor });
  drawDynamicStroke(ctx, cordPts, { baseWidth: 5.2, lightModulation: 0.1, color: "#F5C449" });
  ctx.save();
  ctx.globalAlpha = 0.75;
  drawDynamicStroke(
    ctx,
    cordPts.map((p) => ({ x: p.x - 1, y: p.y - 1.5 })),
    { baseWidth: 2.0, lightModulation: 0, color: "#FFFBE0" },
  );
  ctx.restore();

  // 7. TAILORED NOTCHED LAPELS WITH CAST SHADOWS, TOPSTITCHING & BRASS COLLAR PINS!
  for (const side of [-1, 1] as const) {
    const lpOuter = toWorld(frontU + side * 0.52, 0.73);
    const lpNotch = toWorld(frontU + side * 0.4, 0.61);
    const lpTop = toWorld(frontU + side * 0.34, 0.96);

    // Underside depth shadow cast by lapel onto tunic chest
    ctx.beginPath();
    ctx.moveTo(lpTop.x + side * 4, lpTop.y + 4);
    ctx.lineTo(lpOuter.x + side * 6, lpOuter.y + 6);
    ctx.lineTo(lpNotch.x + side * 5, lpNotch.y + 6);
    ctx.lineTo(vBot.x + side * 4, vBot.y + 6);
    ctx.closePath();
    ctx.fillStyle = "rgba(14, 24, 12, 0.38)";
    ctx.fill();

    // Lapel fabric fill
    ctx.beginPath();
    ctx.moveTo(lpTop.x, lpTop.y);
    ctx.lineTo(lpOuter.x, lpOuter.y);
    ctx.lineTo(lpNotch.x, lpNotch.y);
    ctx.lineTo(vBot.x, vBot.y);
    ctx.closePath();
    const lapGrad = ctx.createLinearGradient(lpTop.x, lpTop.y, vBot.x, vBot.y);
    lapGrad.addColorStop(0, side < 0 ? "#7EA570" : "#5E8254");
    lapGrad.addColorStop(1, side < 0 ? "#4E7046" : "#354F30");
    ctx.fillStyle = lapGrad;
    ctx.fill();

    // Fine pale olive lapel edge topstitching
    ctx.save();
    ctx.strokeStyle = "rgba(205, 232, 186, 0.35)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(lpOuter.x - side * 4, lpOuter.y);
    ctx.lineTo(lpNotch.x - side * 3, lpNotch.y);
    ctx.lineTo(vBot.x + side * 3, vBot.y - 3);
    ctx.stroke();
    ctx.restore();

    drawDynamicStroke(ctx, [lpTop, lpOuter, lpNotch, vBot], {
      baseWidth: 4.0,
      taper: (t) => 0.65 + 0.45 * Math.sin(t * Math.PI),
      color: outfit.inkColor,
    });

    // Shiny brass collar insignia pin on each lapel!
    const pinPt = toWorld(frontU + side * 0.33, 0.72);
    drawGlossyBrassButton(ctx, pinPt.x, pinPt.y, 4.6, outfit.inkColor);
  }

  // 8. CENTER PLACKET OVERLAP SHADOW & SEAM
  const placketLine = sampleQuadBezier(
    vBot,
    toWorld(frontU, -0.2),
    toWorld(frontU * 0.88, -0.98),
    24,
  );
  // Subtle cast shadow along right edge of overlapping front button flap
  ctx.save();
  ctx.globalAlpha = 0.28;
  drawDynamicStroke(
    ctx,
    placketLine.map((p) => ({ x: p.x + 5, y: p.y })),
    { baseWidth: 6.5, lightModulation: 0, color: outfit.primaryDeep },
  );
  ctx.restore();
  drawDynamicStroke(ctx, placketLine, {
    baseWidth: 3.6,
    minWidthRatio: 0.72,
    maxWidthRatio: 1.18,
    color: outfit.inkColor,
  });

  // 9. DUAL PLEATED CHEST FLAP POCKETS (LEFT & RIGHT) WITH CAST SHADOWS & GLOSSY BRASS BUTTONS!
  for (const side of [-1, 1] as const) {
    const pu = frontU + side * 0.45;
    const topV = side < 0 ? 0.28 : 0.14; // right pocket sits cleanly below the shiny medals!
    const botV = side < 0 ? -0.02 : -0.11;
    const midV = topV - 0.11;

    const pTL = toWorld(pu - 0.22, topV);
    const pTR = toWorld(pu + 0.22, topV);
    const pBR = toWorld(pu + 0.2, botV);
    const pBL = toWorld(pu - 0.2, botV);
    const pFlapTip = toWorld(pu, midV);

    // Pocket body fill with subtle shadow depth
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.fillStyle = side < 0 ? "rgba(25, 42, 22, 0.22)" : "rgba(18, 32, 16, 0.3)";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = outfit.inkColor;
    ctx.stroke();

    // Vertical center box-pleat crease inside pocket
    const pleatTop = toWorld(pu, midV);
    const pleatBot = toWorld(pu, botV);
    ctx.beginPath();
    ctx.moveTo(pleatTop.x, pleatTop.y);
    ctx.lineTo(pleatBot.x, pleatBot.y);
    ctx.strokeStyle = "rgba(14, 24, 12, 0.45)";
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Flap underside cast shadow
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y + 4);
    ctx.lineTo(pTR.x, pTR.y + 4);
    ctx.lineTo(pFlapTip.x, pFlapTip.y + 6);
    ctx.closePath();
    ctx.fillStyle = "rgba(12, 22, 10, 0.42)";
    ctx.fill();

    // Scalloped pointed pocket flap
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pFlapTip.x, pFlapTip.y);
    ctx.closePath();
    ctx.fillStyle = side < 0 ? "#5F8354" : "#3E5B38";
    ctx.fill();
    drawDynamicStroke(ctx, [pTL, pTR, pFlapTip, pTL], { baseWidth: 3.0, color: outfit.inkColor });

    // Mini gleaming brass pocket flap button!
    const pBtn = toWorld(pu, midV + 0.045);
    drawGlossyBrassButton(ctx, pBtn.x, pBtn.y, 4.2, outfit.inkColor);
  }

  // Lower hip uniform flap pockets below the leather belt (with shadows + brass buttons)
  for (const s of [-1, 1] as const) {
    const hu = frontU + s * 0.46;
    const hL = toWorld(hu - 0.22, -0.5);
    const hR = toWorld(hu + 0.22, -0.5);
    const hB = toWorld(hu, -0.61);
    const hBoxBR = toWorld(hu + 0.19, -0.78);
    const hBoxBL = toWorld(hu - 0.19, -0.78);

    ctx.beginPath();
    ctx.moveTo(hL.x, hL.y);
    ctx.lineTo(hR.x, hR.y);
    ctx.lineTo(hBoxBR.x, hBoxBR.y);
    ctx.lineTo(hBoxBL.x, hBoxBL.y);
    ctx.closePath();
    ctx.fillStyle = "rgba(14, 24, 12, 0.24)";
    ctx.fill();

    // Flap shadow + crisp flap contour
    ctx.beginPath();
    ctx.moveTo(hL.x, hL.y + 4);
    ctx.lineTo(hR.x, hR.y + 4);
    ctx.lineTo(hB.x, hB.y + 6);
    ctx.closePath();
    ctx.fillStyle = "rgba(12, 22, 10, 0.4)";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(hL.x, hL.y);
    ctx.lineTo(hR.x, hR.y);
    ctx.lineTo(hB.x, hB.y);
    ctx.closePath();
    ctx.fillStyle = s < 0 ? "#517347" : "#344E2F";
    ctx.fill();
    drawDynamicStroke(ctx, [hL, hR, hB, hL], { baseWidth: 3.0, color: outfit.inkColor });

    const hBtn = toWorld(hu, -0.56);
    drawGlossyBrassButton(ctx, hBtn.x, hBtn.y, 4.0, outfit.inkColor);
  }

  // 10. GLOSSY TWO-ROW SERVICE MEDAL RIBBON RACK + TWO SHINY DANGLING CEREMONIAL MEDALS!
  const medalU = frontU + 0.44;
  const rows: Array<{ topV: number; botV: number; colors: string[] }> = [
    { topV: 0.49, botV: 0.41, colors: ["#E04556", "#FFD55A", "#2C6EE8"] },
    { topV: 0.41, botV: 0.33, colors: ["#2E9E6E", "#FFF7E6", "#D94052", "#4080F5"] },
  ];

  // Ribbon rack drop shadow onto tunic
  const rackTL = toWorld(medalU - 0.26, 0.49);
  const rackTR = toWorld(medalU + 0.26, 0.49);
  const rackBR = toWorld(medalU + 0.26, 0.33);
  const rackBL = toWorld(medalU - 0.26, 0.33);
  ctx.beginPath();
  ctx.moveTo(rackTL.x + 3, rackTL.y + 4);
  ctx.lineTo(rackTR.x + 3, rackTR.y + 4);
  ctx.lineTo(rackBR.x + 3, rackBR.y + 4);
  ctx.lineTo(rackBL.x + 3, rackBL.y + 4);
  ctx.closePath();
  ctx.fillStyle = "rgba(10, 18, 9, 0.45)";
  ctx.fill();

  for (const row of rows) {
    const n = row.colors.length;
    for (let i = 0; i < n; i++) {
      const u0 = medalU - 0.26 + (i * 0.52) / n;
      const u1 = u0 + 0.52 / n;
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

  // Glossy enameled glass reflection band diagonally across the ribbon rack!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(rackTL.x, rackTL.y);
  ctx.lineTo(rackTR.x, rackTR.y);
  ctx.lineTo(rackBR.x, rackBR.y);
  ctx.lineTo(rackBL.x, rackBL.y);
  ctx.closePath();
  ctx.clip();
  const rackShine = ctx.createLinearGradient(rackTL.x, rackTL.y, rackBR.x, rackBR.y);
  rackShine.addColorStop(0, "rgba(255,255,255,0.58)");
  rackShine.addColorStop(0.35, "rgba(255,255,255,0.12)");
  rackShine.addColorStop(0.55, "rgba(255,255,255,0.45)");
  rackShine.addColorStop(0.75, "rgba(0,0,0,0.15)");
  rackShine.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = rackShine;
  ctx.fillRect(rackTL.x - 10, rackTL.y - 10, 120, 80);
  ctx.restore();

  // Metallic gold divider frame around ribbon rack
  ctx.beginPath();
  ctx.moveTo(rackTL.x, rackTL.y);
  ctx.lineTo(rackTR.x, rackTR.y);
  ctx.lineTo(rackBR.x, rackBR.y);
  ctx.lineTo(rackBL.x, rackBL.y);
  ctx.closePath();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = outfit.inkColor;
  ctx.stroke();

  // Dangling Medal #1: MIRROR-GOLD 5-POINT STAR MEDAL on crimson-gold ribbon!
  const m1RibbonTop = toWorld(medalU - 0.1, 0.33);
  const m1Pos = toWorld(medalU - 0.1, 0.21);
  ctx.save();
  // Striped ribbon drape
  ctx.fillStyle = "#D9384A";
  ctx.strokeStyle = outfit.inkColor;
  ctx.lineWidth = 2;
  ctx.fillRect(m1RibbonTop.x - 6, m1RibbonTop.y, 12, m1Pos.y - m1RibbonTop.y - 6);
  ctx.fillStyle = "#FFD75E";
  ctx.fillRect(m1RibbonTop.x - 2, m1RibbonTop.y, 4, m1Pos.y - m1RibbonTop.y - 6);
  ctx.strokeRect(m1RibbonTop.x - 6, m1RibbonTop.y, 12, m1Pos.y - m1RibbonTop.y - 6);

  // Drop shadow under star medal
  ctx.translate(m1Pos.x, m1Pos.y);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 13 : 5.8;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const sx = Math.cos(a) * r + 2.5;
    const sy = Math.sin(a) * r + 3;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(10, 18, 9, 0.48)";
  ctx.fill();

  // Mirror-gold star fill
  const starGrad = ctx.createLinearGradient(-12, -12, 12, 12);
  starGrad.addColorStop(0, "#FFFFEB");
  starGrad.addColorStop(0.28, "#FFE36E");
  starGrad.addColorStop(0.58, "#D48817");
  starGrad.addColorStop(0.85, "#784407");
  starGrad.addColorStop(1, "#F7C548");
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 13 : 5.8;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const sx = Math.cos(a) * r;
    const sy = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fillStyle = starGrad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = outfit.inkColor;
  ctx.stroke();

  // Bright polished star facet highlight + pulsing metallic sparkle glint!
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(-2.5, -3.2, 2.3, 0, Math.PI * 2);
  ctx.fill();
  const medalGlintPulse = 0.55 + 0.45 * Math.sin(timeSec * 4.2);
  drawMetallicGlint(ctx, -4, -6, 8.5 * medalGlintPulse);
  ctx.restore();

  // Dangling Medal #2: GLOSSY CONVEX BRASS CREST MEDALLION on royal-blue ribbon!
  const m2RibbonTop = toWorld(medalU + 0.13, 0.33);
  const m2Pos = toWorld(medalU + 0.13, 0.22);
  ctx.save();
  ctx.fillStyle = "#2E6CE6";
  ctx.strokeStyle = outfit.inkColor;
  ctx.lineWidth = 2;
  ctx.fillRect(m2RibbonTop.x - 5.5, m2RibbonTop.y, 11, m2Pos.y - m2RibbonTop.y - 5);
  ctx.fillStyle = "#FFF7E6";
  ctx.fillRect(m2RibbonTop.x - 1.5, m2RibbonTop.y, 3, m2Pos.y - m2RibbonTop.y - 5);
  ctx.strokeRect(m2RibbonTop.x - 5.5, m2RibbonTop.y, 11, m2Pos.y - m2RibbonTop.y - 5);
  ctx.restore();
  drawGlossyBrassButton(ctx, m2Pos.x, m2Pos.y, 9.5, outfit.inkColor);

  // 11. GLEAMING CONVEX METALLIC BRASS FRONT BUTTONS
  for (const bv of [0.32, 0.06, -0.45, -0.73]) {
    const bp = toWorld(frontU + 0.08, bv);
    drawGlossyBrassButton(ctx, bp.x, bp.y, 7.2, outfit.inkColor);
  }

  // 12. DEEP POLISHED STITCHED LEATHER BELT & MIRROR-SHINY BEVELED BRASS BUCKLE!
  const beltTopL = toWorld(-1.12, -0.14);
  const beltTopM = toWorld(0, -0.2);
  const beltTopR = toWorld(1.12, -0.14);
  const beltBotL = toWorld(-1.12, -0.32);
  const beltBotM = toWorld(0, -0.38);
  const beltBotR = toWorld(1.12, -0.32);

  // Cast shadow directly UNDER the leather belt onto the lower olive coat skirt!
  ctx.beginPath();
  ctx.moveTo(beltBotL.x, beltBotL.y);
  ctx.quadraticCurveTo(beltBotM.x, beltBotM.y, beltBotR.x, beltBotR.y);
  ctx.lineTo(beltBotR.x, beltBotR.y + 15);
  ctx.quadraticCurveTo(beltBotM.x, beltBotM.y + 17, beltBotL.x, beltBotL.y + 15);
  ctx.closePath();
  ctx.fillStyle = "rgba(10, 18, 9, 0.42)";
  ctx.fill();

  // Polished 4-stop leather belt gradient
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

  // Sleek specular leather sheen across left-center curve of belt
  const beltGloss = sampleQuadBezier(
    toWorld(-0.88, -0.19),
    toWorld(-0.36, -0.25),
    toWorld(0.05, -0.25),
    16,
  );
  ctx.save();
  ctx.globalAlpha = 0.56;
  drawDynamicStroke(ctx, beltGloss, {
    baseWidth: 5.5,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: "#D4A38A",
  });
  ctx.restore();

  // Fine pale gold saddle-stitching running along belt edges
  ctx.save();
  ctx.strokeStyle = "rgba(225, 185, 145, 0.42)";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  for (const offset of [5, -5]) {
    ctx.beginPath();
    ctx.moveTo(beltTopL.x, (offset > 0 ? beltTopL.y : beltBotL.y) + offset);
    ctx.quadraticCurveTo(
      beltTopM.x,
      (offset > 0 ? beltTopM.y : beltBotM.y) + offset,
      beltTopR.x,
      (offset > 0 ? beltTopR.y : beltBotR.y) + offset,
    );
    ctx.stroke();
  }
  ctx.restore();

  drawDynamicStroke(ctx, sampleQuadBezier(beltTopL, beltTopM, beltTopR, 20), {
    baseWidth: 3.8,
    color: outfit.inkColor,
  });
  drawDynamicStroke(ctx, sampleQuadBezier(beltBotL, beltBotM, beltBotR, 20), {
    baseWidth: 4.4,
    color: outfit.inkColor,
  });

  // Brass belt keeper loop right beside the buckle
  const keeperPt = toWorld(frontU + 0.24, -0.29);
  ctx.save();
  ctx.translate(keeperPt.x, keeperPt.y);
  ctx.fillStyle = "#523226";
  ctx.strokeStyle = outfit.inkColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-6, -16, 12, 32, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // MIRROR-SHINY BEVELED METALLIC BRASS BELT BUCKLE!
  const bCenter = toWorld(frontU, -0.29);
  ctx.save();
  ctx.translate(bCenter.x, bCenter.y);

  // Deep drop shadow onto leather belt
  ctx.fillStyle = "rgba(12, 8, 6, 0.56)";
  ctx.beginPath();
  ctx.roundRect(-22, -14, 48, 34, 7);
  ctx.fill();

  // Multi-band diagonal mirror-chrome-gold reflection gradient!
  const buckleGrad = ctx.createLinearGradient(-26, -18, 26, 18);
  buckleGrad.addColorStop(0, "#8C5109");
  buckleGrad.addColorStop(0.22, "#FFE680");
  buckleGrad.addColorStop(0.36, "#FFFFFF");
  buckleGrad.addColorStop(0.52, "#F2B632");
  buckleGrad.addColorStop(0.72, "#7C4708");
  buckleGrad.addColorStop(0.88, "#FFE378");
  buckleGrad.addColorStop(1, "#A86612");

  ctx.fillStyle = buckleGrad;
  ctx.strokeStyle = outfit.inkColor;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.roundRect(-24, -16, 48, 32, 6);
  ctx.fill();
  ctx.stroke();

  // Inner beveled recessed dark leather cutout + central gleaming brass prong pin
  ctx.fillStyle = "#2E1A13";
  ctx.beginPath();
  ctx.roundRect(-13, -8, 26, 16, 3);
  ctx.fill();
  ctx.strokeStyle = "#8C5109";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Shiny metallic belt prong crossing center
  ctx.fillStyle = "#FFF4B8";
  ctx.strokeStyle = outfit.inkColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-14, -2.5, 17, 5, 2);
  ctx.fill();
  ctx.stroke();

  // Crisp top-left mirror bevel glint + animated subtle buckle sparkle!
  ctx.fillStyle = "#FFFFFF";
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.roundRect(-20, -13, 18, 4, 2);
  ctx.fill();
  const bucklePulse = 0.45 + 0.55 * Math.sin(timeSec * 3.6 + 1.4);
  drawMetallicGlint(ctx, -16, -11, 10.5 * bucklePulse);
  ctx.restore();

  // 13. NATURAL CONTOURED FABRIC SHEEN (soft sculptural chest highlight instead of stiff tube stripe)
  const glossChest = sampleCubicBezier(
    toWorld(-0.74, 0.58),
    toWorld(-0.79, 0.28),
    toWorld(-0.75, -0.04),
    toWorld(-0.62, -0.14),
    20,
  );
  ctx.save();
  ctx.globalAlpha = 0.24;
  drawDynamicStroke(ctx, glossChest, {
    baseWidth: 24,
    minWidthRatio: 0.12,
    maxWidthRatio: 1.15,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI) ** 0.75,
    color: outfit.glossHighlight,
  });
  ctx.globalAlpha = 0.44;
  drawDynamicStroke(ctx, glossChest, {
    baseWidth: 8,
    minWidthRatio: 0.1,
    maxWidthRatio: 1.1,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI) ** 1.15,
    color: "#FFFFFF",
  });
  ctx.restore();

  // Lower coat-skirt subtle sheen below belt
  const glossSkirt = sampleQuadBezier(
    toWorld(-0.7, -0.44),
    toWorld(-0.71, -0.62),
    toWorld(-0.56, -0.78),
    14,
  );
  ctx.save();
  ctx.globalAlpha = 0.26;
  drawDynamicStroke(ctx, glossSkirt, {
    baseWidth: 14,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: outfit.glossHighlight,
  });
  ctx.restore();

  // 14. DEEP CAST SHADOW FROM POTATO HEAD & BEARD ONTO UPPER TUNIC & COLLAR
  const castPt = toWorld(0.06, 0.92);
  const castGrad = ctx.createRadialGradient(castPt.x, castPt.y, 12, castPt.x, castPt.y + 16, 98);
  castGrad.addColorStop(0, "rgba(14, 18, 12, 0.52)");
  castGrad.addColorStop(0.6, "rgba(14, 18, 12, 0.2)");
  castGrad.addColorStop(1, "rgba(14, 18, 12, 0)");
  ctx.fillStyle = castGrad;
  ctx.beginPath();
  ctx.ellipse(castPt.x, castPt.y + 10, 96, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 15. BOLD OUTER DYNAMIC VARIABLE-WEIGHT INK CONTOUR ON THE ADULT ARMY BEAN TORSO
  drawDynamicStroke(ctx, outline, {
    baseWidth: 13.4,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.78,
    lightModulation: 0.68,
    color: outfit.inkColor,
    closed: true,
  });

  // 16. DELUXE GOLD-TRIMMED SHOULDER EPAULETS WITH GLOSSY METALLIC RANK PIPS!
  for (const side of [-1, 1] as const) {
    const inner = toWorld(side * 0.42, 0.9);
    const outer = toWorld(side * 0.96, 0.78);
    const ang = Math.atan2(outer.y - inner.y, outer.x - inner.x);
    const len = Math.hypot(outer.x - inner.x, outer.y - inner.y);

    ctx.save();
    ctx.translate((inner.x + outer.x) * 0.5, (inner.y + outer.y) * 0.5);
    ctx.rotate(ang);

    // Subtle cast shadow under epaulet onto shoulder
    ctx.fillStyle = "rgba(12, 20, 10, 0.42)";
    ctx.beginPath();
    ctx.roundRect(-len * 0.52, -7, len * 1.04, 24, 9);
    ctx.fill();

    // Epaulet olive wool base + bright metallic gold outer border trim
    const epGrad = ctx.createLinearGradient(0, -12, 0, 12);
    epGrad.addColorStop(0, "#4F7046");
    epGrad.addColorStop(1, "#22341E");
    ctx.fillStyle = epGrad;
    ctx.strokeStyle = outfit.inkColor;
    ctx.lineWidth = 6.0;
    ctx.beginPath();
    ctx.roundRect(-len * 0.52, -12, len * 1.04, 24, 9);
    ctx.fill();
    ctx.stroke();

    // Shiny metallic gold braid inset border
    const braidGrad = ctx.createLinearGradient(-len * 0.4, -8, len * 0.4, 8);
    braidGrad.addColorStop(0, "#FFE88A");
    braidGrad.addColorStop(0.5, "#F2B632");
    braidGrad.addColorStop(1, "#B06D10");
    ctx.strokeStyle = braidGrad;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(-len * 0.44, -7.5, len * 0.88, 15, 5);
    ctx.stroke();

    // Dual gleaming convex brass rank pips on each epaulet!
    drawGlossyBrassButton(ctx, -len * 0.16, 0, 5.2, outfit.inkColor);
    drawGlossyBrassButton(ctx, len * 0.16, 0, 5.2, outfit.inkColor);
    ctx.restore();
  }
}

/**
 * Draws a sculpted, handsome adult soldier beard + neatly trimmed mustache
 * hugging the potato jaw with a crisp open frame around the mouth so every
 * expression (serious, sneaky grin, sneeze, surprise) reads with 100% clarity!
 */
function drawSoldierBeardAndMustache(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  facing: number,
  faceX: number,
  faceY: number,
  perspScale: number,
  headSwell: number,
  headWobble: number,
  timeSec: number,
  appearance: CharacterAppearance,
  mustacheWiggle = 0,
): void {
  const { outfit } = appearance;
  const ink = outfit.inkColor;
  const sx = 1 + headSwell * 0.42;
  const sy = 1 + headSwell * 0.28;

  // Build lower-jaw beard following the organic potato contour from temple to temple
  const outerJaw: Vec2[] = [];
  const startA = 0.08;
  const endA = Math.PI - 0.08;
  const jawSteps = 36;
  for (let i = 0; i <= jawSteps; i++) {
    const a = startA + (i / jawSteps) * (endA - startA);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cheekFullness = 1 + (0.145 + headSwell * 0.14) * sa - 0.05 * Math.cos(2 * a);
    const potatoWave =
      0.036 * Math.sin(2 * a + 0.5) +
      0.024 * Math.cos(3 * a - 0.35) +
      facing * 0.052 * ca * Math.max(0, sa + 0.3);
    const wobbleRip =
      headWobble > 0.01
        ? headWobble * (0.05 * Math.sin(5 * a + timeSec * 28) + 0.032 * Math.cos(3 * a - timeSec * 21))
        : 0;

    // Slight sculpted beard fullness protruding ~4px softly past chin/jawline
    const beardFluff = 1.035 + 0.04 * sa;
    outerJaw.push({
      x: ca * rx * sx * beardFluff * (cheekFullness + potatoWave + wobbleRip),
      y: sa * ry * sy * beardFluff * (1 + 0.04 * sa - 0.025 * Math.cos(2 * a) + wobbleRip * 0.65),
    });
  }

  // Sculpted upper cheekline curving smoothly down around the mouth opening
  const mx = faceX + facing * 3;
  const my = faceY + 34;
  const innerCheekLine: Vec2[] = [
    ...sampleCubicBezier(
      outerJaw[outerJaw.length - 1],
      { x: -rx * 0.88 * sx, y: faceY + 26 },
      { x: mx - 44 * perspScale * sx, y: my - 4 },
      { x: mx - 30 * perspScale * sx, y: my + 24 },
      14,
    ),
    ...sampleQuadBezier(
      { x: mx - 30 * perspScale * sx, y: my + 24 },
      { x: mx, y: my + 34 },
      { x: mx + 30 * perspScale * sx, y: my + 24 },
      12,
    ).slice(1),
    ...sampleCubicBezier(
      { x: mx + 30 * perspScale * sx, y: my + 24 },
      { x: mx + 44 * perspScale * sx, y: my - 4 },
      { x: rx * 0.88 * sx, y: faceY + 26 },
      outerJaw[0],
      14,
    ).slice(1),
  ];

  const beardPoly = [...outerJaw, ...innerCheekLine.slice(1)];

  ctx.save();
  traceClosedPolygon(ctx, beardPoly);
  const bGrad = ctx.createLinearGradient(-rx * 0.7, faceY + 20, rx * 0.7, ry * 1.1);
  bGrad.addColorStop(0, outfit.hairHighlight);
  bGrad.addColorStop(0.45, outfit.hairBase);
  bGrad.addColorStop(1, "#211410");
  ctx.fillStyle = bGrad;
  ctx.fill();

  // Subtle glossy sheen along left beard cheek
  ctx.clip();
  const beardGloss = sampleQuadBezier(
    { x: -rx * 0.72 * sx, y: faceY + 42 },
    { x: -rx * 0.45 * sx, y: ry * 0.84 * sy },
    { x: -rx * 0.08 * sx, y: ry * 0.94 * sy },
    14,
  );
  ctx.globalAlpha = 0.42;
  drawDynamicStroke(ctx, beardGloss, {
    baseWidth: 11,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: "#9A7260",
  });
  ctx.restore();

  // Crisp inner cheekline stroke + BOLD dynamic outer jaw contour matching the head silhouette!
  drawDynamicStroke(ctx, beardPoly, {
    baseWidth: 5.4,
    minWidthRatio: 0.54,
    maxWidthRatio: 1.4,
    lightModulation: 0.4,
    color: ink,
    closed: true,
  });
  drawDynamicStroke(ctx, outerJaw, {
    baseWidth: 13.2 + headSwell * 2.0,
    minWidthRatio: 0.44,
    maxWidthRatio: 1.78,
    lightModulation: 0.68,
    taper: (t) => 0.78 + 0.34 * Math.sin(t * Math.PI),
    color: ink,
  });

  // NEATLY TRIMMED SOLDIER MUSTACHE arching right above the upper lip (wiggles subtly on tickles!)
  const mw = 34 * perspScale * (1 + headSwell * 0.16);
  const stacheY = my - 11 + mustacheWiggle * 2.5;
  const stachePts: Vec2[] = [
    { x: mx, y: stacheY - 8 },
    ...sampleQuadBezier(
      { x: mx, y: stacheY - 8 },
      { x: mx + mw * 0.62, y: stacheY - 6 },
      { x: mx + mw, y: stacheY + 7 + mustacheWiggle * 3 },
      10,
    ).slice(1),
    ...sampleQuadBezier(
      { x: mx + mw, y: stacheY + 7 + mustacheWiggle * 3 },
      { x: mx + mw * 0.45, y: stacheY + 11 },
      { x: mx, y: stacheY + 4 },
      10,
    ).slice(1),
    ...sampleQuadBezier(
      { x: mx, y: stacheY + 4 },
      { x: mx - mw * 0.45, y: stacheY + 11 },
      { x: mx - mw, y: stacheY + 7 - mustacheWiggle * 3 },
      10,
    ).slice(1),
    ...sampleQuadBezier(
      { x: mx - mw, y: stacheY + 7 - mustacheWiggle * 3 },
      { x: mx - mw * 0.62, y: stacheY - 6 },
      { x: mx, y: stacheY - 8 },
      10,
    ).slice(1),
  ];

  ctx.save();
  traceClosedPolygon(ctx, stachePts);
  ctx.fillStyle = outfit.hairBase;
  ctx.fill();
  ctx.restore();

  drawDynamicStroke(ctx, stachePts, {
    baseWidth: 3.8,
    minWidthRatio: 0.55,
    maxWidthRatio: 1.35,
    color: ink,
    closed: true,
  });
}

/**
 * Draws the detailed glossy Military Peaked Officer Cap in local coordinates centered at (0, 0).
 * Reusable BOTH on Pip's potato head (tilting/bouncing/flying off!) AND gripped in Pip's dot hand!
 */
function drawMilitaryOfficerCap(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  facing: number,
  scale = 1,
): void {
  const { outfit } = appearance;
  const ink = outfit.inkColor;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. Structured olive officer cap crown (classic wide flat-sloped flared peak silhouette!)
  const crownPts = sampleCubicBezier(
    { x: -84, y: 12 },
    { x: -116, y: -38 },
    { x: -72, y: -74 },
    { x: 0, y: -78 },
    20,
  ).concat(
    sampleCubicBezier(
      { x: 0, y: -78 },
      { x: 72, y: -74 },
      { x: 116, y: -38 },
      { x: 84, y: 12 },
      20,
    ).slice(1),
  );
  crownPts.push({ x: 0, y: 18 }, { x: -84, y: 12 });

  ctx.save();
  traceClosedPolygon(ctx, crownPts);
  ctx.clip();

  const capGrad = ctx.createLinearGradient(-85, -78, 85, 18);
  capGrad.addColorStop(0, outfit.primaryLit);
  capGrad.addColorStop(0.45, outfit.primary);
  capGrad.addColorStop(0.85, outfit.primaryShadow);
  capGrad.addColorStop(1, outfit.primaryDeep);
  ctx.fillStyle = capGrad;
  ctx.fill();

  // Right-side sculpted shadow on cap crown
  ctx.fillStyle = outfit.primaryDeep;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.ellipse(66, -34, 58, 56, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Glossy crown top specular highlight curve!
  const crownGloss = sampleQuadBezier(
    { x: -78, y: -42 },
    { x: -34, y: -66 },
    { x: 26, y: -64 },
    18,
  );
  ctx.save();
  ctx.globalAlpha = 0.72;
  drawDynamicStroke(ctx, crownGloss, {
    baseWidth: 11,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: outfit.glossHighlight,
  });
  ctx.restore();

  // Dark structured hatband across bottom of crown
  ctx.fillStyle = "#1F2622";
  ctx.fillRect(-98, -14, 196, 32);

  // Braided gold chinstrap cord resting right above visor
  const cord = sampleQuadBezier({ x: -82, y: 8 }, { x: 0, y: 18 }, { x: 82, y: 8 }, 20);
  drawDynamicStroke(ctx, cord, {
    baseWidth: 7.5,
    lightModulation: 0.1,
    color: outfit.detail,
  });
  drawDynamicStroke(ctx, cord.map((p) => ({ x: p.x, y: p.y - 4.2 })), {
    baseWidth: 2.6,
    color: ink,
  });

  ctx.restore();

  // Bold dynamic line-weight ink contour around cap crown
  drawDynamicStroke(ctx, crownPts, {
    baseWidth: 10.2,
    minWidthRatio: 0.46,
    maxWidthRatio: 1.66,
    lightModulation: 0.62,
    color: ink,
    closed: true,
  });

  // 2. Mirror-Gold Military Crest Badge + Brass Side Cord Buttons!
  const crestX = facing * 22;
  const crestY = -36;
  ctx.save();
  ctx.translate(crestX, crestY);
  ctx.fillStyle = "#1B221D";
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#B87A18";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Mirror-gold 5-point crest star
  const crestGrad = ctx.createLinearGradient(-15, -15, 15, 15);
  crestGrad.addColorStop(0, "#FFFFEB");
  crestGrad.addColorStop(0.3, "#FFE370");
  crestGrad.addColorStop(0.6, "#D68E1A");
  crestGrad.addColorStop(0.88, "#7D4908");
  crestGrad.addColorStop(1, "#F7C84A");
  ctx.fillStyle = crestGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 16 : 6.8;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawMetallicGlint(ctx, -4, -6, 8);
  ctx.restore();

  // Glossy brass cord-pin side buttons holding both ends of the gold chinstrap
  drawGlossyBrassButton(ctx, -80, 9, 5.2, ink);
  drawGlossyBrassButton(ctx, 80, 9, 5.2, ink);

  // 3. ULTRA-GLOSSY PATENT LEATHER VISOR / BRIM!
  const brimShift = facing * 12;
  const brimPts = sampleQuadBezier(
    { x: -86, y: 12 },
    { x: brimShift, y: 46 },
    { x: 86, y: 12 },
    22,
  ).concat(
    sampleQuadBezier(
      { x: 86, y: 12 },
      { x: brimShift, y: 24 },
      { x: -86, y: 12 },
      18,
    ).slice(1),
  );

  ctx.save();
  traceClosedPolygon(ctx, brimPts);
  const brimGrad = ctx.createLinearGradient(-70, 10, 70, 44);
  brimGrad.addColorStop(0, "#3A374C");
  brimGrad.addColorStop(0.35, "#1E1B2B");
  brimGrad.addColorStop(1, "#0E0C17");
  ctx.fillStyle = brimGrad;
  ctx.fill();
  ctx.clip();

  // Razor-sharp curved white patent-leather glossy reflection across the visor!
  const brimGloss = sampleQuadBezier(
    { x: -58 + brimShift * 0.4, y: 20 },
    { x: -16 + brimShift * 0.6, y: 31 },
    { x: 32 + brimShift * 0.6, y: 24 },
    16,
  );
  ctx.globalAlpha = 0.88;
  drawDynamicStroke(ctx, brimGloss, {
    baseWidth: 7.5,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: "#FFFFFF",
  });
  ctx.restore();

  drawDynamicStroke(ctx, brimPts, {
    baseWidth: 7.6,
    minWidthRatio: 0.54,
    maxWidthRatio: 1.54,
    lightModulation: 0.5,
    color: ink,
    closed: true,
  });

  ctx.restore();
}

/**
 * Draws Pip's sculpted short military hair + cute side-swept bangs & bouncing cowlick tuft
 * (neatly peeks under the visor and steals the scene whenever the cap blasts off!).
 */
function drawCharacterHair(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  facing: number,
  headSwell: number,
  hairBounce: number,
  appearance: CharacterAppearance,
): void {
  const { outfit } = appearance;
  const ink = outfit.inkColor;
  const sx = 1 + headSwell * 0.42;
  const sy = 1 + headSwell * 0.28;
  const bounceY = -Math.abs(hairBounce) * 6;

  // Hair cap hugging the upper potato crown + stylish short side-swept fringe bangs
  const hairPts: Vec2[] = [
    ...sampleQuadBezier(
      { x: -rx * 0.93 * sx, y: -ry * 0.12 * sy },
      { x: -rx * 0.86 * sx, y: -ry * 0.96 * sy },
      { x: 0, y: -ry * 1.04 * sy + bounceY * 0.3 },
      18,
    ),
    ...sampleQuadBezier(
      { x: 0, y: -ry * 1.04 * sy + bounceY * 0.3 },
      { x: rx * 0.86 * sx, y: -ry * 0.96 * sy },
      { x: rx * 0.93 * sx, y: -ry * 0.12 * sy },
      18,
    ).slice(1),
    // Cropped right temple / sideburn tuck
    { x: rx * 0.82 * sx, y: -ry * 0.16 * sy },
    { x: rx * 0.74 * sx, y: -ry * 0.48 * sy },
    // Stylish sweeping bangs across forehead!
    { x: (32 + facing * 14) * sx, y: -ry * 0.46 * sy },
    { x: (12 + facing * 16) * sx, y: -ry * 0.62 * sy },
    { x: (-18 + facing * 14) * sx, y: -ry * 0.42 * sy },
    { x: (-48 + facing * 10) * sx, y: -ry * 0.56 * sy },
    { x: -rx * 0.76 * sx, y: -ry * 0.42 * sy },
    { x: -rx * 0.82 * sx, y: -ry * 0.16 * sy },
  ];

  ctx.save();
  traceClosedPolygon(ctx, hairPts);
  const hGrad = ctx.createLinearGradient(-rx * 0.6, -ry, rx * 0.6, -ry * 0.1);
  hGrad.addColorStop(0, outfit.hairHighlight);
  hGrad.addColorStop(0.55, outfit.hairBase);
  hGrad.addColorStop(1, "#221510");
  ctx.fillStyle = hGrad;
  ctx.fill();

  // Glossy hair highlight arc
  ctx.clip();
  const hGloss = sampleQuadBezier(
    { x: -rx * 0.52 * sx, y: -ry * 0.72 * sy },
    { x: -rx * 0.12 * sx, y: -ry * 0.82 * sy },
    { x: rx * 0.28 * sx, y: -ry * 0.72 * sy },
    14,
  );
  ctx.globalAlpha = 0.55;
  drawDynamicStroke(ctx, hGloss, {
    baseWidth: 11,
    lightModulation: 0,
    taper: (t) => Math.sin(t * Math.PI),
    color: "#A47B68",
  });
  ctx.restore();

  drawDynamicStroke(ctx, hairPts, {
    baseWidth: 7.4,
    minWidthRatio: 0.48,
    maxWidthRatio: 1.58,
    lightModulation: 0.56,
    color: ink,
    closed: true,
  });

  // Cute bouncing cowlick tuft on top (springs playfully whenever the officer cap flies off!)
  const cowlick = sampleQuadBezier(
    { x: -8, y: -ry * 0.98 * sy },
    { x: 14 + hairBounce * 12, y: -ry * 1.24 * sy + bounceY },
    { x: 34 + hairBounce * 16, y: -ry * 1.06 * sy + bounceY * 0.6 },
    12,
  );
  drawDynamicStroke(ctx, cowlick, {
    baseWidth: 9.5,
    taper: (t) => Math.max(0.2, 1.1 - t * 0.95),
    color: outfit.hairBase,
  });
  drawDynamicStroke(ctx, cowlick, {
    baseWidth: 3.2,
    taper: (t) => Math.max(0.2, 1 - t * 0.8),
    color: ink,
  });
}

function drawPotatoHeadAndFace(
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  headTilt: number,
  pose: CharacterPose,
  appearance: CharacterAppearance,
): void {
  const {
    facing,
    blink,
    eyesCrossed,
    eyesSqueezed,
    eyelidDroop,
    gaze,
    browRaise,
    browTilt,
    mouthOpen,
    mouthSmile,
    blush,
    faceFlush,
    headSwell,
    headWobble,
    hatOffsetX,
    hatOffsetY,
    hatTilt,
    hatOnHeadAlpha,
    hairBounce,
    expression,
    timeSec,
  } = pose;
  const ink = appearance.outfit.inkColor;

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(headTilt);

  // Balanced adult proportion potato head paired with the taller adult bean torso
  const rx = 100;
  const ry = 106;
  const headPts = buildPotatoHeadPoints(0, 0, rx, ry, facing, headSwell, headWobble, timeSec, 84);

  const faceX = facing * 30;
  const faceY = 12; // sits cleanly below bangs & visor
  const perspScale = 1 - Math.abs(facing) * 0.16;

  // 1. White-tone potato skin fill + shading + strain flush
  ctx.save();
  traceClosedPolygon(ctx, headPts);
  ctx.clip();

  const skinGrad = ctx.createRadialGradient(-34, -40, 14, 10, 16, 148 * (1 + headSwell * 0.35));
  skinGrad.addColorStop(0, appearance.skinHighlight);
  skinGrad.addColorStop(0.62, appearance.skinBase);
  skinGrad.addColorStop(0.88, "#F7EFEA");
  skinGrad.addColorStop(1, appearance.skinShadow);
  ctx.fillStyle = skinGrad;
  ctx.fill();

  if (faceFlush > 0.02) {
    const flushGrad = ctx.createRadialGradient(0, -8, 10, 0, 10, 160);
    flushGrad.addColorStop(0, `rgba(255, 118, 138, ${0.58 * faceFlush})`);
    flushGrad.addColorStop(0.7, `rgba(255, 92, 118, ${0.42 * faceFlush})`);
    flushGrad.addColorStop(1, `rgba(220, 65, 95, ${0.28 * faceFlush})`);
    ctx.fillStyle = flushGrad;
    ctx.fillRect(-240, -240, 480, 480);
  }

  ctx.beginPath();
  ctx.ellipse(64 * (1 + headSwell * 0.35), 48, 84, 96, 0.35, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(212, 192, 184, 0.26)";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(-38, -46, 32, 16, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.fill();

  // Subtle visor shadow cast across upper forehead when officer cap is worn!
  if (hatOnHeadAlpha > 0.5 && Math.abs(hatOffsetY) < 40) {
    ctx.beginPath();
    ctx.ellipse(hatOffsetX, -ry * 0.45 + hatOffsetY * 0.4, rx * 0.92, 22, hatTilt * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(25, 22, 42, 0.14)";
    ctx.fill();
  }

  const effBlush = Math.max(blush, faceFlush * 0.9);
  if (effBlush > 0.02) {
    const leftCheekX = faceX - 44 * perspScale * (1 + headSwell * 0.25);
    const rightCheekX = faceX + 44 * perspScale * (1 + headSwell * 0.25);
    const cheekY = faceY + 24;
    for (const cx of [leftCheekX, rightCheekX]) {
      const bGrad = ctx.createRadialGradient(cx, cheekY, 2, cx, cheekY, 24);
      bGrad.addColorStop(0, `rgba(255, 132, 152, ${0.55 * effBlush})`);
      bGrad.addColorStop(1, "rgba(255, 132, 152, 0)");
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cheekY, 24, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (faceFlush > 0.45) {
    ctx.save();
    ctx.strokeStyle = "#C93B55";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.globalAlpha = (faceFlush - 0.45) * 1.5;
    const vx = -48;
    const vy = -28;
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(vx + dx * 11, vy + dy * 4);
      ctx.quadraticCurveTo(vx + dx * 4, vy + dy * 4, vx + dx * 4, vy + dy * 11);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // 2. BOLD dynamic line-weight potato head contour (crisp sunlit edge -> thick graphic shadow contour!)
  drawDynamicStroke(ctx, headPts, {
    baseWidth: 12.8 + headSwell * 2.2,
    minWidthRatio: 0.42,
    maxWidthRatio: 1.76,
    lightModulation: 0.68,
    color: ink,
    closed: true,
  });

  // 2.5 SCULPTED SOLDIER BEARD & MUSTACHE (drawn right on the potato jaw behind mouth so every mouth shape stays crystal clear!)
  const stacheWiggle =
    eyesCrossed > 0.3 ? Math.sin(timeSec * 22) * eyesCrossed : expression === "sneeze" ? Math.sin(timeSec * 30) : 0;
  drawSoldierBeardAndMustache(
    ctx,
    rx,
    ry,
    facing,
    faceX,
    faceY,
    perspScale,
    headSwell,
    headWobble,
    timeSec,
    appearance,
    stacheWiggle,
  );

  // 3. EXPRESSIVE EYES, EYELIDS, BROWS & MOUTH
  const eyeSpacing = 33 * perspScale;
  const eyeY = faceY - 4;

  const drawEye = (side: -1 | 1) => {
    const depthShrink = 1 - (side * facing < 0 ? Math.abs(facing) * 0.16 : 0);
    const ex = faceX + side * eyeSpacing;
    const ey = eyeY;

    if (eyesSqueezed > 0.5) {
      const s = side;
      drawDynamicStroke(
        ctx,
        [
          { x: ex - s * 14 * depthShrink, y: ey - 10 },
          { x: ex + s * 10 * depthShrink, y: ey + 1 },
          { x: ex - s * 14 * depthShrink, y: ey + 12 },
        ],
        {
          baseWidth: 6.0,
          taper: (t) => 0.65 + 0.55 * Math.sin(t * Math.PI),
          color: ink,
        },
      );
      return;
    }

    if ((expression === "laugh" || (expression === "excited" && blink > 0.1)) && blink < 0.8) {
      const arc = sampleQuadBezier(
        { x: ex - 15 * depthShrink, y: ey + 4 },
        { x: ex, y: ey - 15 },
        { x: ex + 15 * depthShrink, y: ey + 4 },
        16,
      );
      drawDynamicStroke(ctx, arc, {
        baseWidth: 6.0,
        taper: (t) => 0.55 + 0.65 * Math.sin(t * Math.PI),
        color: ink,
      });
      return;
    }

    if (blink > 0.72) {
      const closedArc = sampleQuadBezier(
        { x: ex - 14 * depthShrink, y: ey + 2 },
        { x: ex, y: ey + 7 },
        { x: ex + 14 * depthShrink, y: ey + 2 },
        14,
      );
      drawDynamicStroke(ctx, closedArc, {
        baseWidth: 5.2,
        taper: (t) => 0.55 + 0.65 * Math.sin(t * Math.PI),
        color: ink,
      });
      return;
    }

    const openScale = Math.max(0.18, 1 - blink * 0.92);
    const sadBoost = expression === "sad" ? 1.09 : 1;
    const eyeRx = (expression === "surprised" ? 14.5 : 12.8 * sadBoost) * depthShrink;
    const eyeRy = (expression === "surprised" ? 20 : 17.5 * sadBoost) * openScale;

    const crossShiftX = -side * eyesCrossed * 11 * perspScale;
    const crossShiftY = eyesCrossed * 4.5;
    const gx = gaze.x * 5.0 * (1 - eyesCrossed * 0.8) + crossShiftX;
    const gy = gaze.y * 4.0 * (1 - eyesCrossed * 0.8) + crossShiftY;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.fill();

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

    // Watery glistening tear rim & shimmer when deeply sorrowful!
    if (expression === "sad" && openScale > 0.45) {
      const shimmer = 0.72 + 0.28 * Math.sin(timeSec * 5.2 + side);
      ctx.beginPath();
      ctx.ellipse(
        ex + gx * 0.55,
        ey + gy * 0.55 + eyeRy * 0.78,
        eyeRx * 0.88,
        eyeRy * 0.28,
        0,
        0.1,
        Math.PI - 0.1,
      );
      ctx.fillStyle = `rgba(175, 228, 255, ${0.78 * shimmer})`;
      ctx.fill();

      // Tiny glossy tear bead at outer lower eye corner
      ctx.beginPath();
      ctx.arc(
        ex + side * eyeRx * 0.74,
        ey + eyeRy * 0.72,
        2.8 + shimmer * 0.7,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = `rgba(210, 242, 255, ${0.9 * shimmer})`;
      ctx.fill();
    }

    if (eyelidDroop > 0.04) {
      const lidDropY = ey - eyeRy + eyeRy * 1.45 * eyelidDroop;
      const lidSlant =
        expression === "sneaky_grin" || expression === "serious"
          ? side * 4.2
          : expression === "sad" || expression === "dazed"
            ? -side * 4.5
            : 0;
      // Clip eyelid skin mask strictly to the eye oval so there is zero faint seam on extreme face close-ups!
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex + gx * 0.55, ey + gy * 0.55, eyeRx + 2.5, eyeRy + 2.5, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(ex - eyeRx - 8, ey - eyeRy - 12);
      ctx.lineTo(ex + eyeRx + 8, ey - eyeRy - 12);
      ctx.lineTo(ex + eyeRx + 8, lidDropY - lidSlant);
      ctx.lineTo(ex - eyeRx - 8, lidDropY + lidSlant);
      ctx.closePath();
      ctx.fillStyle = appearance.skinBase;
      ctx.fill();
      ctx.restore();

      const lidLine = sampleQuadBezier(
        { x: ex - eyeRx - 3, y: lidDropY + lidSlant },
        { x: ex, y: lidDropY + (expression === "sneaky_grin" ? 2.2 : -1) },
        { x: ex + eyeRx + 3, y: lidDropY - lidSlant },
        12,
      );
      drawDynamicStroke(ctx, lidLine, {
        baseWidth: 4.2,
        taper: (t) => 0.55 + 0.65 * Math.sin(t * Math.PI),
        color: ink,
      });
    }

    ctx.restore();
  };

  drawEye(-1);
  drawEye(1);

  for (const side of [-1, 1] as const) {
    const depthShrink = 1 - (side * facing < 0 ? Math.abs(facing) * 0.14 : 0);
    const bx = faceX + side * eyeSpacing;
    const asymRaise = (expression === "sneaky_grin" || expression === "smirk") && side === 1 ? 7 : 0;
    const by = eyeY - 28 - browRaise * 9.5 - asymRaise;
    const tiltDelta = browTilt * 8.5 * side;

    const bPts = sampleQuadBezier(
      { x: bx - 15 * depthShrink, y: by - tiltDelta * 0.5 },
      { x: bx, y: by - 4.5 - browRaise * 2.5 },
      { x: bx + 15 * depthShrink, y: by + tiltDelta * 0.5 },
      14,
    );
    drawDynamicStroke(ctx, bPts, {
      baseWidth: 5.2,
      minWidthRatio: 0.45,
      maxWidthRatio: 1.25,
      taper: (t) => 0.48 + 0.72 * Math.sin(t * Math.PI),
      color: ink,
    });
  }

  const mx = faceX + facing * 3;
  const my = faceY + 32;

  if (expression === "surprised" && mouthOpen > 0.4) {
    const oPts: Vec2[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      oPts.push({
        x: mx + Math.cos(a) * 14 * perspScale,
        y: my + 4 + Math.sin(a) * (15 + mouthOpen * 6),
      });
    }
    ctx.save();
    traceClosedPolygon(ctx, oPts);
    ctx.fillStyle = "#5B2336";
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, oPts, { baseWidth: 5, color: ink, closed: true });
  } else if (expression === "sneeze" && mouthOpen > 0.35) {
    const w = 29 * perspScale;
    const h = 31 * mouthOpen;
    const topEdge = sampleQuadBezier(
      { x: mx - w, y: my + 5 },
      { x: mx, y: my - 10 },
      { x: mx + w, y: my + 5 },
      16,
    );
    const botEdge = sampleQuadBezier(
      { x: mx + w, y: my + 5 },
      { x: mx, y: my + h + 14 },
      { x: mx - w, y: my + 5 },
      16,
    );
    const poly = [...topEdge, ...botEdge.slice(1)];
    ctx.save();
    traceClosedPolygon(ctx, poly);
    ctx.clip();
    ctx.fillStyle = "#572235";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(mx, my + h * 0.7, w * 0.64, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#F06E85";
    ctx.fill();
    ctx.restore();
    drawDynamicStroke(ctx, poly, { baseWidth: 5, color: ink, closed: true });
  } else if (mouthOpen > 0.14) {
    const w = (17 + Math.abs(mouthSmile) * 11) * perspScale;
    const h = 9 + mouthOpen * 23;
    const topSag = -mouthSmile * 4.5;
    const botDip = mouthSmile >= 0 ? h : -h * 0.4;

    const topEdge = sampleQuadBezier(
      { x: mx - w, y: my },
      { x: mx, y: my + topSag },
      { x: mx + w, y: my },
      14,
    );
    const botEdge = sampleQuadBezier(
      { x: mx + w, y: my },
      { x: mx, y: my + botDip + h * 0.65 },
      { x: mx - w, y: my },
      16,
    );
    const mouthPoly = [...topEdge, ...botEdge.slice(1)];

    ctx.save();
    traceClosedPolygon(ctx, mouthPoly);
    ctx.clip();
    ctx.fillStyle = "#572235";
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(mx, my + h * 0.78, w * 0.68, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#F06E85";
    ctx.fill();

    if (mouthSmile > 0.55 && mouthOpen > 0.45) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(mx - w * 0.85, my - 4, w * 1.7, 8);
    }
    ctx.restore();

    drawDynamicStroke(ctx, mouthPoly, {
      baseWidth: 4.6,
      minWidthRatio: 0.62,
      maxWidthRatio: 1.35,
      color: ink,
      closed: true,
    });
  } else if (expression === "sneaky_grin") {
    const w = 26 * perspScale;
    const mPts = sampleCubicBezier(
      { x: mx - w, y: my + 2 },
      { x: mx - w * 0.25, y: my + 15 },
      { x: mx + w * 0.55, y: my + 13 },
      { x: mx + w * 1.15, y: my - 9 },
      22,
    );
    drawDynamicStroke(ctx, mPts, {
      baseWidth: 5.4,
      taper: (t) => 0.48 + 0.78 * Math.sin(t * Math.PI),
      color: ink,
    });
  } else if (expression === "serious" || expression === "dignified") {
    const w = (expression === "serious" ? 20 : 16) * perspScale;
    const dip = expression === "serious" ? -2 : 4;
    const mPts = sampleQuadBezier(
      { x: mx - w, y: my + 2 },
      { x: mx, y: my + 2 + dip },
      { x: mx + w, y: my + 2 },
      16,
    );
    drawDynamicStroke(ctx, mPts, {
      baseWidth: 5.0,
      taper: (t) => 0.55 + 0.6 * Math.sin(t * Math.PI),
      color: ink,
    });
  } else {
    const w = 17 * perspScale;
    const curveY = mouthSmile * 15;
    const smirkShift = expression === "smirk" ? 7 * (facing >= 0 ? 1 : -1) : 0;
    const mPts = sampleQuadBezier(
      { x: mx - w, y: my + (expression === "smirk" ? 3 : 0) },
      { x: mx + smirkShift * 0.5, y: my + curveY },
      { x: mx + w, y: my - (expression === "smirk" ? 5 : 0) },
      18,
    );
    drawDynamicStroke(ctx, mPts, {
      baseWidth: 5.0,
      minWidthRatio: 0.5,
      maxWidthRatio: 1.3,
      taper: (t) => 0.5 + 0.72 * Math.sin(t * Math.PI),
      color: ink,
    });
  }

  // 4. SCULPTED MILITARY HAIR + BOUNCING COWLICK
  drawCharacterHair(ctx, rx, ry, facing, headSwell, hairBounce, appearance);

  // 5. COMEDIC MILITARY PEAKED OFFICER CAP (tilts sideways, pops up, or blasts right off!)
  if (hatOnHeadAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = hatOnHeadAlpha;
    ctx.translate(hatOffsetX, -ry * 0.78 + hatOffsetY);
    ctx.rotate(hatTilt);
    drawMilitaryOfficerCap(ctx, appearance, facing, 1.0);
    ctx.restore();
  }

  ctx.restore();
}

function drawHeldProp(
  ctx: CanvasRenderingContext2D,
  pose: CharacterPose,
  leftHandEnd: Vec2,
  rightHandEnd: Vec2,
  appearance: CharacterAppearance,
): void {
  const inkColor = appearance.outfit.inkColor;
  if (pose.heldProp === "none") return;

  if (pose.heldProp === "hat") {
    // Pip gripping the recovered military cap cleanly by its brim/crown as they lift it off the left floor back to head!
    const useLeft = pose.facing < 0;
    const hand = useLeft ? leftHandEnd : rightHandEnd;
    ctx.save();
    ctx.translate(hand.x + (useLeft ? 10 : -10), hand.y - 6);
    ctx.rotate((useLeft ? -1 : 1) * pose.propMotion * 0.22);
    drawMilitaryOfficerCap(ctx, appearance, pose.facing, 0.98);
    ctx.restore();
    return;
  }

  if (pose.heldProp === "hair_dryer") {
    const useLeft = pose.facing < 0;
    const hand = useLeft ? leftHandEnd : rightHandEnd;
    ctx.save();
    // Center the cream handle right inside the gripping white dot hand, with the barrel sitting cleanly ABOVE!
    ctx.translate(hand.x, hand.y);
    if (useLeft) {
      ctx.scale(-1, 1);
    }
    ctx.rotate(pose.propAimAngle);

    // Cream handle grip (protrudes cleanly below the gripping white fist!)
    ctx.fillStyle = "#FFF5EB";
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-14, -24, 28, 62, 11);
    ctx.fill();
    ctx.stroke();

    // Glossy coral-pink barrel positioned cleanly ABOVE the hand
    const barrelGrad = ctx.createLinearGradient(0, -78, 0, -14);
    barrelGrad.addColorStop(0, "#FF9CA8");
    barrelGrad.addColorStop(0.45, "#FF5E73");
    barrelGrad.addColorStop(1, "#C9324B");
    ctx.fillStyle = barrelGrad;
    ctx.beginPath();
    ctx.roundRect(-48, -74, 114, 58, 22);
    ctx.fill();
    ctx.stroke();

    // Glossy specular strip along top of barrel
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.beginPath();
    ctx.roundRect(-30, -66, 74, 11, 5.5);
    ctx.fill();

    // Dark front nozzle tip
    ctx.fillStyle = "#29273A";
    ctx.beginPath();
    ctx.roundRect(62, -67, 24, 44, 6);
    ctx.fill();
    ctx.stroke();

    // Yellow rear intake cap
    ctx.fillStyle = "#FFD166";
    ctx.beginPath();
    ctx.roundRect(-62, -69, 18, 48, 8);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (pose.heldProp === "feather") {
    ctx.save();
    ctx.translate(rightHandEnd.x - 10, rightHandEnd.y - 8);
    ctx.rotate(-2.25 + pose.propMotion * 0.22);

    const shaft = sampleQuadBezier({ x: 0, y: 0 }, { x: 42, y: -12 }, { x: 96, y: -4 }, 16);
    drawDynamicStroke(ctx, shaft, { baseWidth: 4.2, color: inkColor });

    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(28, -6);
    ctx.quadraticCurveTo(64, -30, 106, -4);
    ctx.quadraticCurveTo(64, 20, 28, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(180, 218, 255, 0.45)";
    ctx.beginPath();
    ctx.moveTo(38, -2);
    ctx.quadraticCurveTo(68, 14, 98, -4);
    ctx.quadraticCurveTo(68, 2, 38, -2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (pose.heldProp === "photo_bad") {
    // Miniature printed blurred-sneeze ID photo held in right hand (pluck) or both hands (examine/sorrow)!
    const twoHandDist = Math.hypot(rightHandEnd.x - leftHandEnd.x, rightHandEnd.y - leftHandEnd.y);
    const twoHands = twoHandDist < 175;
    const cx = twoHands ? (leftHandEnd.x + rightHandEnd.x) * 0.5 : rightHandEnd.x + 12;
    const cy = twoHands ? (leftHandEnd.y + rightHandEnd.y) * 0.5 - 10 : rightHandEnd.y - 24;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(twoHands ? pose.propMotion * 0.06 : -0.18 + pose.propMotion * 0.08);

    ctx.fillStyle = "#FFFDF9";
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-48, -58, 96, 116, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#569BAE";
    ctx.fillRect(-38, -48, 76, 78);

    // Motion-blur white streaks & smeared sneeze silhouette inside miniature card
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-32, -24);
    ctx.lineTo(32, -18);
    ctx.moveTo(-34, 4);
    ctx.lineTo(34, 10);
    ctx.stroke();

    ctx.fillStyle = "#4D6D45";
    ctx.beginPath();
    ctx.ellipse(4, 24, 24, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,253,249,0.55)";
    ctx.beginPath();
    ctx.ellipse(-8, -6, 17, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFDF9";
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(8, -4, 18, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#3A261E";
    ctx.beginPath();
    ctx.arc(8, -2, 16, 0.25, Math.PI - 0.25);
    ctx.fill();
    // Flying crooked cap in bad photo
    ctx.save();
    ctx.translate(16, -28);
    ctx.rotate(0.45);
    ctx.fillStyle = "#4D6D45";
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Red error caption strip on polaroid bottom
    ctx.fillStyle = "#D94052";
    ctx.fillRect(-26, 38, 52, 8);

    ctx.restore();
    return;
  }

  if (pose.heldProp === "photo_perfect") {
    // Crisp miniature framed MILITARY ID photo held proudly in BOTH dot hands!
    const cx = (leftHandEnd.x + rightHandEnd.x) * 0.5;
    const cy = (leftHandEnd.y + rightHandEnd.y) * 0.5 - 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(pose.propMotion * 0.06);

    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-52, -62, 104, 124, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#5BA4B5";
    ctx.fillRect(-42, -52, 84, 84);

    // Tiny dignified bearded soldier Pip inside held photo!
    ctx.fillStyle = "#4D6D45";
    ctx.beginPath();
    ctx.ellipse(0, 24, 28, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFDF9";
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -4, 19, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tiny sculpted beard on held photo
    ctx.fillStyle = "#3A261E";
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0.25, Math.PI - 0.25);
    ctx.fill();
    // Tiny peaked military cap inside held photo!
    ctx.fillStyle = "#4D6D45";
    ctx.beginPath();
    ctx.ellipse(0, -24, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1D1A26";
    ctx.fillRect(-18, -19, 36, 5);
    // Tiny serious calm eyes & dignified line smile
    ctx.fillStyle = inkColor;
    ctx.beginPath();
    ctx.arc(-6, -6, 2.5, 0, Math.PI * 2);
    ctx.arc(6, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5, 4);
    ctx.quadraticCurveTo(0, 7, 5, 4);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.moveTo(-42, -52);
    ctx.lineTo(-10, -52);
    ctx.lineTo(-42, -10);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawComicVFX(
  ctx: CanvasRenderingContext2D,
  headCenter: Vec2,
  pose: CharacterPose,
  inkColor: string,
): void {
  if (pose.sneezeBurst > 0.02 && pose.sneezeBurst < 0.98) {
    const b = pose.sneezeBurst;
    const alpha = Math.max(0, 1 - b);
    ctx.save();
    ctx.translate(headCenter.x + 36, headCenter.y + 34);
    ctx.globalAlpha = alpha;

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 10 * (1 - b * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, 48 + b * 240, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 56 + b * 245, -0.7, 1.4);
    ctx.stroke();

    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.25;
      const r0 = 70 + b * 120;
      const r1 = 125 + b * 240;
      ctx.strokeStyle = i % 2 === 0 ? "#FFFFFF" : "#FFE07D";
      ctx.lineWidth = 7 * (1 - b * 0.4);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
      ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.stroke();
    }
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
      const pulse = 0.45 + 0.55 * Math.sin(pose.timeSec * 6.5 + ph);
      const r = size * pulse * pose.sparkleIntensity;
      if (r < 2) continue;
      const sx = headCenter.x + ox;
      const sy = headCenter.y + oy;

      ctx.fillStyle = "#FFE57F";
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.quadraticCurveTo(sx + r * 0.16, sy - r * 0.16, sx + r, sy);
      ctx.quadraticCurveTo(sx + r * 0.16, sy + r * 0.16, sx, sy + r);
      ctx.quadraticCurveTo(sx - r * 0.16, sy + r * 0.16, sx - r, sy);
      ctx.quadraticCurveTo(sx - r * 0.16, sy - r * 0.16, sx, sy - r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Draws Adult Soldier Pip (potato head + sculpted hair + comedic military peaked cap +
 * taller adult glossy military dress uniform bean torso + dynamic line weight +
 * line arms/legs + white dot hands) onto a high-DPI Canvas2D.
 *
 * Logical canvas space: 1024 x 1536, ground line at y = 1368.
 */
export function drawCharacterToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pose: CharacterPose,
  appearance: CharacterAppearance = DEFAULT_APPEARANCE,
): void {
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  ctx.scale(width / 1024, height / 1536);

  const groundY = 1368;
  const centerX = 512;

  const sqY = pose.squashY;
  const sqX = 1 / Math.sqrt(Math.max(0.5, sqY));

  const seatedLiftY = pose.seated * 64;

  const hip: Vec2 = {
    x: centerX + pose.hipOffset.x,
    y: groundY - 262 * sqY - seatedLiftY + pose.hipOffset.y,
  };

  // BROAD, TALL ADULT ARMY BEAN TORSO
  const torsoLen = 268 * sqY;
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(pose.torsoLean) * torsoLen,
    y: hip.y - Math.cos(pose.torsoLean) * torsoLen,
  };

  const bean = buildBeanTorso(hip, shoulder, pose.spineBend, pose.breath, sqX, pose.facing, 88);

  const leftHip = bean.toWorld(-0.42, -0.78);
  const rightHip = bean.toWorld(0.42, -0.78);
  const leftShoulder = bean.toWorld(-0.82, 0.64);
  const rightShoulder = bean.toWorld(0.82, 0.64);

  const leftFootTarget: Vec2 = {
    x: centerX + pose.leftFoot.x,
    y: groundY + pose.leftFoot.y,
  };
  const rightFootTarget: Vec2 = {
    x: centerX + pose.rightFoot.x,
    y: groundY + pose.rightFoot.y,
  };

  const leftHandTarget: Vec2 = {
    x: shoulder.x + pose.leftHand.x,
    y: shoulder.y + pose.leftHand.y,
  };
  const rightHandTarget: Vec2 = {
    x: shoulder.x + pose.rightHand.x,
    y: shoulder.y + pose.rightHand.y,
  };

  const neckTop = bean.toWorld(0, 0.96);
  const headCenter: Vec2 = {
    x: neckTop.x + Math.sin(pose.torsoLean + pose.spineBend * 0.25) * 94 + pose.headOffsetX,
    y: neckTop.y - 94 + pose.headBobY,
  };

  const ink = appearance.outfit.inkColor;
  const limbHi = appearance.outfit.rimLight;
  const armSegLen = 140; // proportional adult line arms matching broad army torso
  const legSegLen = 152 + pose.seated * 22;

  const facingRight = pose.facing >= 0;
  const backSide: "L" | "R" = facingRight ? "L" : "R";
  const frontSide: "L" | "R" = facingRight ? "R" : "L";

  let leftHandEnd = leftHandTarget;
  let rightHandEnd = rightHandTarget;

  const drawOneArm = (side: "L" | "R", drawDryerBehindHand = false) => {
    const root = side === "L" ? leftShoulder : rightShoulder;
    const target = side === "L" ? leftHandTarget : rightHandTarget;
    const bend = side === "L" ? pose.leftElbowSign : pose.rightElbowSign;
    const { end } = drawLimb(ctx, root, target, armSegLen, armSegLen, bend, 13.0, ink, limbHi, side);
    if (side === "L") leftHandEnd = end;
    else rightHandEnd = end;
    if (drawDryerBehindHand) {
      drawHeldProp(ctx, pose, leftHandEnd, rightHandEnd, appearance);
    }
    drawDotHand(ctx, end, 19.5, appearance);
  };

  const drawOneLeg = (side: "L" | "R") => {
    const root = side === "L" ? leftHip : rightHip;
    const target = side === "L" ? leftFootTarget : rightFootTarget;
    const kneeBend: 1 | -1 = facingRight ? -1 : 1;
    const { end } = drawLimb(ctx, root, target, legSegLen, legSegLen, kneeBend, 13.5, ink, limbHi);
    drawLineFoot(
      ctx,
      end,
      pose.facing,
      side === "L" ? pose.leftFootAngle : pose.rightFootAngle,
      ink,
    );
  };

  // LAYER 1: Back leg & back arm
  if (!pose.handsInFrontOfHead) {
    drawOneArm(backSide);
  }
  drawOneLeg(backSide);

  // LAYER 2: Front leg
  drawOneLeg(frontSide);

  // LAYER 3: Deluxe Detailed Military Dress Uniform Bean Torso
  drawDetailedMilitaryBeanOutfit(ctx, bean, pose.facing, pose.timeSec, appearance);

  // LAYER 4: Potato Head + Hair + Comedic Peaked Military Cap
  drawPotatoHeadAndFace(ctx, headCenter, pose.headTilt, pose, appearance);

  // LAYER 5: Foreground Arms, Dot Hands & Held Props (including picked-up hat & cleanly gripped hair dryer!)
  const dryerGripSide: "L" | "R" | null =
    pose.heldProp === "hair_dryer" ? (pose.facing < 0 ? "L" : "R") : null;

  if (pose.handsInFrontOfHead) {
    const propBehindHands =
      pose.heldProp === "photo_perfect" || pose.heldProp === "photo_bad";
    if (propBehindHands) {
      const lIK = solveHumanArmIK("L", leftShoulder, leftHandTarget, armSegLen, armSegLen);
      const rIK = solveHumanArmIK("R", rightShoulder, rightHandTarget, armSegLen, armSegLen);
      drawHeldProp(ctx, pose, lIK.end, rIK.end, appearance);
      drawOneArm("L");
      drawOneArm("R");
    } else if (dryerGripSide) {
      drawOneArm(backSide, backSide === dryerGripSide);
      drawOneArm(frontSide, frontSide === dryerGripSide);
    } else {
      drawOneArm(backSide);
      drawOneArm(frontSide);
      drawHeldProp(ctx, pose, leftHandEnd, rightHandEnd, appearance);
    }
  } else {
    if (dryerGripSide === frontSide) {
      drawOneArm(frontSide, true);
    } else {
      drawOneArm(frontSide);
      drawHeldProp(ctx, pose, leftHandEnd, rightHandEnd, appearance);
    }
  }

  // LAYER 5.5: Detached Canvas-Space Military Officer Cap (falling ballistically, bouncing & resting on booth floor!)
  if (pose.detachedHat) {
    const dh = pose.detachedHat;
    // Soft grounded floor contact shadow directly under the falling/resting hat!
    if (dh.floorShadowAlpha > 0.02) {
      ctx.save();
      const sScale = 0.55 + 0.45 * dh.floorShadowAlpha;
      const shGrad = ctx.createRadialGradient(dh.x, 1340, 8, dh.x, 1340, 96 * sScale);
      shGrad.addColorStop(0, `rgba(18, 16, 34, ${0.42 * dh.floorShadowAlpha})`);
      shGrad.addColorStop(0.65, `rgba(18, 16, 34, ${0.16 * dh.floorShadowAlpha})`);
      shGrad.addColorStop(1, "rgba(18, 16, 34, 0)");
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(dh.x, 1340, 96 * sScale, 26 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(dh.x, dh.y);
    ctx.rotate(dh.rotation);
    drawMilitaryOfficerCap(ctx, appearance, pose.facing, 0.98);
    ctx.restore();
  }

  // LAYER 6: Comic Sneeze Shockwaves & Golden Sparkles
  drawComicVFX(ctx, headCenter, pose, ink);

  ctx.restore();
}
