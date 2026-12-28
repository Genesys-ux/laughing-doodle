export type Vec2 = {
  x: number;
  y: number;
};

export type DynamicStrokeOptions = {
  baseWidth: number;
  minWidthRatio?: number;
  maxWidthRatio?: number;
  /** Normalized direction pointing TOWARD the shadow side (lines thicken here). */
  shadowDir?: Vec2;
  /** Strength of light-direction modulation (0 = uniform, 0.5 = strong calligraphic shift). */
  lightModulation?: number;
  /** Optional custom width multiplier along t in [0, 1]. */
  taper?: (t: number) => number;
  color: string;
  closed?: boolean;
};

const DEFAULT_SHADOW_DIR: Vec2 = { x: 0.62, y: 0.78 };

export function sampleCubicBezier(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  steps = 24,
): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    pts.push({
      x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
      y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
    });
  }
  return pts;
}

export function sampleQuadBezier(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  steps = 24,
): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push({
      x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
      y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    });
  }
  return pts;
}

/**
 * Renders a crisp variable-width hand-inked stroke by generating offset polygon
 * ribbons along the sampled curve with directional light weight modulation.
 */
export function drawDynamicStroke(
  ctx: CanvasRenderingContext2D,
  points: Vec2[],
  options: DynamicStrokeOptions,
): void {
  const n = points.length;
  if (n < 2) return;

  const {
    baseWidth,
    minWidthRatio = 0.55,
    maxWidthRatio = 1.48,
    shadowDir = DEFAULT_SHADOW_DIR,
    lightModulation = 0.38,
    taper,
    color,
    closed = false,
  } = options;

  const sLen = Math.hypot(shadowDir.x, shadowDir.y) || 1;
  const sdx = shadowDir.x / sLen;
  const sdy = shadowDir.y / sLen;

  const left: Vec2[] = new Array(n);
  const right: Vec2[] = new Array(n);
  const radii: number[] = new Array(n);
  const tangents: Vec2[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const prev = closed
      ? points[(i - 1 + n) % n]
      : points[Math.max(0, i - 1)];
    const next = closed
      ? points[(i + 1) % n]
      : points[Math.min(n - 1, i + 1)];

    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty);
    if (tLen < 1e-5) {
      tx = 1;
      ty = 0;
    } else {
      tx /= tLen;
      ty /= tLen;
    }
    tangents[i] = { x: tx, y: ty };

    // Outward normal for CW loops in screen Y-down coords: (ty, -tx) points outward
    const nx = ty;
    const ny = -tx;

    const t = n > 1 ? i / (n - 1) : 0;
    const taperMult = taper ? taper(t) : 1;

    // Directional light modulation: shadow side gets bolder line weight
    const shadowDot = nx * sdx + ny * sdy;
    const lightMult = 1 + shadowDot * lightModulation;

    const clampedRatio = Math.max(
      minWidthRatio,
      Math.min(maxWidthRatio, taperMult * lightMult),
    );
    const halfW = (baseWidth * clampedRatio) * 0.5;
    radii[i] = halfW;

    left[i] = { x: points[i].x + nx * halfW, y: points[i].y + ny * halfW };
    right[i] = { x: points[i].x - nx * halfW, y: points[i].y - ny * halfW };
  }

  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();

  if (closed) {
    // Outer ring CW
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < n; i++) {
      ctx.lineTo(left[i].x, left[i].y);
    }
    ctx.closePath();

    // Inner ring CCW (reverse winding creates clean hollow variable-width contour)
    ctx.moveTo(right[n - 1].x, right[n - 1].y);
    for (let i = n - 2; i >= 0; i--) {
      ctx.lineTo(right[i].x, right[i].y);
    }
    ctx.closePath();
    ctx.fill("evenodd");
  } else {
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < n; i++) {
      ctx.lineTo(left[i].x, left[i].y);
    }

    // Smooth semicircular end cap at points[n - 1]
    const endPt = points[n - 1];
    const endT = tangents[n - 1];
    const endR = radii[n - 1];
    const endAngleStart = Math.atan2(-endT.x, endT.y); // angle of +N = (ty, -tx)
    const capSteps = 8;
    for (let k = 1; k < capSteps; k++) {
      const a = endAngleStart + (Math.PI * k) / capSteps;
      ctx.lineTo(endPt.x + Math.cos(a) * endR, endPt.y + Math.sin(a) * endR);
    }

    for (let i = n - 1; i >= 0; i--) {
      ctx.lineTo(right[i].x, right[i].y);
    }

    // Smooth semicircular start cap at points[0]
    const startPt = points[0];
    const startT = tangents[0];
    const startR = radii[0];
    const startAngleRight = Math.atan2(startT.x, -startT.y); // angle of -N = (-ty, tx)
    for (let k = 1; k < capSteps; k++) {
      const a = startAngleRight + (Math.PI * k) / capSteps;
      ctx.lineTo(startPt.x + Math.cos(a) * startR, startPt.y + Math.sin(a) * startR);
    }

    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Trace a smooth closed polygon onto a canvas path (for fills and clipping masks).
 */
export function traceClosedPolygon(
  ctx: CanvasRenderingContext2D,
  points: Vec2[],
): void {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
}

/**
 * Analytical 2-bone IK solver in 2D space.
 * Returns the middle joint (elbow or knee) position for smooth, non-stiff human limbs.
 */
export function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendSign: 1 | -1,
): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = (len1 + len2) * 0.992;
  const minReach = Math.abs(len1 - len2) + 2;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const dirX = rawDist > 1e-4 ? dx / rawDist : 0;
  const dirY = rawDist > 1e-4 ? dy / rawDist : 1;

  const end: Vec2 = {
    x: root.x + dirX * dist,
    y: root.y + dirY * dist,
  };

  // Law of cosines for angle at root
  const cosAngle = Math.max(
    -1,
    Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)),
  );
  const angle = Math.acos(cosAngle);
  const baseAngle = Math.atan2(dirY, dirX);
  const jointAngle = baseAngle + bendSign * angle;

  const mid: Vec2 = {
    x: root.x + Math.cos(jointAngle) * len1,
    y: root.y + Math.sin(jointAngle) * len1,
  };

  return { mid, end };
}

/**
 * Biomechanical human arm IK solver: evaluates both elbow solutions (+1 and -1)
 * and automatically selects the natural outward-and-downward elbow so line arms
 * NEVER cross inward like pretzels across the chest.
 */
export function solveHumanArmIK(
  side: "L" | "R",
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
): { mid: Vec2; end: Vec2 } {
  const pos = solveTwoBoneIK(root, target, len1, len2, 1);
  const neg = solveTwoBoneIK(root, target, len1, len2, -1);

  const score = (m: Vec2) => {
    const outward = side === "L" ? root.x - m.x : m.x - root.x;
    const downward = (m.y - root.y) * 0.55;
    return outward + downward;
  };

  return score(pos.mid) >= score(neg.mid) ? pos : neg;
}
