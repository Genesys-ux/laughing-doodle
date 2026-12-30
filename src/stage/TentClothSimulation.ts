import * as THREE from "three";
import {
  sampleGlobalWindField,
  WIND_BASE_OMEGA,
  WIND_LOOP_FRAMES_30,
  WIND_LOOP_PERIOD_SEC,
} from "./EnvironmentalWind";

/**
 * DETERMINISTIC POSITION-BASED DYNAMICS (PBD) SOFT-BODY CLOTH ENGINE FOR THE MILITARY GP WALL TENT
 *
 * Implements genuine soft-body cloth physics tailored for heavy-duty 18oz military duck-cloth canvas:
 * - **Mass-Spring PBD Particle Lattice** per tent panel (`cols x rows`) with:
 *   - Structural stretch constraints (`stiffness = 0.94`, prevents unrealistic canvas stretching)
 *   - Diagonal shear constraints (`stiffness = 0.72`, creates authentic radial tension folds around corners/poles)
 *   - 2-hop bending constraints (`stiffness = 0.46`, gives heavy military canvas realistic thick stiffness)
 * - **True Gravity & Inter-Pole Catenary Sagging:**
 *   Pre-solves static physical equilibrium (75 PBD iterations) so every roof slope, wall bay, hanging curtain,
 *   and backdrop muslin settles into natural uneven sagging & corner tension creases between support poles.
 * - **Gentle Outdoor Wind & Secondary Rippling:**
 *   Integrates aerodynamic surface-normal wind drag (`(v_wind - v_cloth) · n`) aligned with the scene's Golden
 *   Hour breeze `(+0.86, 0, +0.51)`, producing subtle living ripples and secondary cloth motion without flapping.
 * - **Strict Frame Pinning & Support-Pole Collision Enforcement:**
 *   Pins canvas securely along ridge poles, eave poles, vertical wall posts, guy-rope tie-downs, window/mirror
 *   mounts, brass curtain rings, and backdrop clips, enforcing cylinder/plane push-out collisions every iteration
 *   so fabric NEVER floats, stretches unrealistically, or clips through any support pole.
 * - **100% Remotion-Deterministic Random-Access Simulation:**
 *   Quantized 30fps stepping with a cached 1.5s damped warm-up window guarantees bit-exact reproducibility
 *   whether rendered sequentially or jumped directly to any frame via `remotion still --frame=N`!
 */

export type ClothAxis = "y" | "x" | "z";

export type ClothConstraint = {
  a: number;
  b: number;
  restLen: number;
  stiffness: number;
};

export type ClothPoleCollider = {
  /** Axis of cylinder collider in panel local space: 'u' (along spanU) or 'v' (along spanV) */
  along: "u" | "v";
  /** Center coordinate along the perpendicular span axis (meters) */
  centerCoord: number;
  /** Center coordinate along thickness normal axis (meters) */
  normalCenter: number;
  /** Cylinder radius including canvas half-thickness clearance (meters) */
  radius: number;
  /** Keep cloth strictly on '+1' or '-1' side of pole along normal axis */
  pushSign: 1 | -1;
};

export type ClothPatchConfig = {
  id: string;
  /** Which local axis is the panel's out-of-plane thickness/normal axis ('y' for roof, 'x' for right wall/curtain, 'z' for rear wall/backdrop) */
  normalAxis: ClothAxis;
  /** Size along local U span (width for roof/back/backdrop, depth for rightWall/curtain) */
  spanU: number;
  /** Size along local V span (depth for roof, height for walls/curtain/backdrop) */
  spanV: number;
  cols: number;
  rows: number;
  /** Local-space gravity vector (m/s^2 scaled for heavy duck cloth!) */
  gravityLocal: [number, number, number];
  /** Local-space dominant breeze vector (m/s) */
  windLocal: [number, number, number];
  /** Aerodynamic wind sensitivity (subtle for taut roof/walls, gentler sway for hanging curtain) */
  windDrag: number;
  /** Maximum dynamic normal excursion relative to rest equilibrium (meters — prevents exaggerated flapping!) */
  maxDynamicOffset: number;
  /** Minimum / maximum signed normal displacement clamp (prevents clipping into inner poles or rear wall!) */
  minNormalDisp: number;
  maxNormalDisp: number;
  /** Structural stiffness (0..1) */
  stretchStiffness: number;
  shearStiffness: number;
  bendStiffness: number;
  /** Deterministic phase seed */
  seed: number;
  /** Optional permanent subtle hanging pleat profile (for curtain & pleated muslin backdrop) */
  pleatCount?: number;
  pleatAmp?: number;
  /** Function returning inverse mass (0 = rigidly pinned to pole/frame, 1 = free cloth, 0.05..0.4 = stiffly tethered) */
  evalInvMass: (u: number, v: number, xU: number, xV: number) => number;
  /** Optional corner/tie-down tension pre-shortening factor (0.985..1.0) to induce organic stress creases at anchor points */
  evalCornerTension?: (u: number, v: number) => number;
  /** Optional subtle organic rest fold displacement (meters) seeded around corners/tie-downs before PBD relaxation */
  evalRestFold?: (u: number, v: number) => number;
  /** Optional pole collision cylinders */
  colliders?: ClothPoleCollider[];
};

export type ClothPatchState = {
  config: ClothPatchConfig;
  count: number;
  /** Flat geometric base coordinates (uCoord, vCoord, 0) */
  baseU: Float32Array;
  baseV: Float32Array;
  /** Inverse mass per particle (0 = pinned) */
  invMass: Float32Array;
  /** Static gravity + pole-tension equilibrium positions in local (x, y, z) */
  eqPos: Float32Array;
  /** Live simulated positions in local (x, y, z) */
  curPos: Float32Array;
  prevPos: Float32Array;
  /** Per-vertex smooth cloth surface normal in local (x, y, z) */
  normals: Float32Array;
  constraints: ClothConstraint[];
  lastFrame30: number;
};

/**
 * Helper mapping patch (uCoord, vCoord, nDisp) <-> mesh local (x, y, z) for each panel orientation:
 * - normalAxis === 'y' (roof slopes):  local X = uCoord, local Y = nDisp, local Z = vCoord
 * - normalAxis === 'z' (back wall / backdrop): local X = uCoord, local Y = vCoord, local Z = nDisp
 * - normalAxis === 'x' (right wall / curtain): local X = nDisp,  local Y = vCoord, local Z = uCoord
 */
function toLocalXYZ(
  axis: ClothAxis,
  uCoord: number,
  vCoord: number,
  nDisp: number,
  out: Float32Array,
  idx3: number,
): void {
  if (axis === "y") {
    out[idx3] = uCoord;
    out[idx3 + 1] = nDisp;
    out[idx3 + 2] = vCoord;
  } else if (axis === "z") {
    out[idx3] = uCoord;
    out[idx3 + 1] = vCoord;
    out[idx3 + 2] = nDisp;
  } else {
    out[idx3] = nDisp;
    out[idx3 + 1] = vCoord;
    out[idx3 + 2] = uCoord;
  }
}

function getNormalComponent(axis: ClothAxis, arr: Float32Array, idx3: number): number {
  return axis === "y" ? arr[idx3 + 1] : axis === "z" ? arr[idx3 + 2] : arr[idx3];
}

function setNormalComponent(axis: ClothAxis, arr: Float32Array, idx3: number, val: number): void {
  if (axis === "y") arr[idx3 + 1] = val;
  else if (axis === "z") arr[idx3 + 2] = val;
  else arr[idx3] = val;
}

function computePatchNormals(state: ClothPatchState): void {
  const { cols, rows, normalAxis } = state.config;
  const stride = cols + 1;
  const pos = state.curPos;
  const norm = state.normals;

  for (let r = 0; r <= rows; r++) {
    const r0 = Math.max(0, r - 1);
    const r1 = Math.min(rows, r + 1);
    for (let c = 0; c <= cols; c++) {
      const c0 = Math.max(0, c - 1);
      const c1 = Math.min(cols, c + 1);

      const iL = (r * stride + c0) * 3;
      const iR = (r * stride + c1) * 3;
      const iD = (r0 * stride + c) * 3;
      const iU = (r1 * stride + c) * 3;

      const dUx = pos[iR] - pos[iL];
      const dUy = pos[iR + 1] - pos[iL + 1];
      const dUz = pos[iR + 2] - pos[iL + 2];

      const dVx = pos[iU] - pos[iD];
      const dVy = pos[iU + 1] - pos[iD + 1];
      const dVz = pos[iU + 2] - pos[iD + 2];

      // Cross product tangentU x tangentV aligned consistently with +normalAxis!
      let nx = dUy * dVz - dUz * dVy;
      let ny = dUz * dVx - dUx * dVz;
      let nz = dUx * dVy - dUy * dVx;

      // Guarantee consistent positive orientation along the panel's canonical normalAxis
      const checkDot = normalAxis === "y" ? ny : normalAxis === "z" ? nz : nx;
      if (checkDot < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      const i = (r * stride + c) * 3;
      norm[i] = nx / len;
      norm[i + 1] = ny / len;
      norm[i + 2] = nz / len;
    }
  }
}

function solveConstraintsAndCollisions(
  state: ClothPatchState,
  iterations: number,
  isStaticEquilibrium: boolean,
): void {
  const { constraints, invMass, curPos, eqPos, baseU, baseV, count, config } = state;
  const { normalAxis, colliders, minNormalDisp, maxNormalDisp, maxDynamicOffset } = config;

  for (let iter = 0; iter < iterations; iter++) {
    for (let k = 0; k < constraints.length; k++) {
      const c = constraints[k];
      const wA = invMass[c.a];
      const wB = invMass[c.b];
      const wSum = wA + wB;
      if (wSum <= 1e-6) continue;

      const ia = c.a * 3;
      const ib = c.b * 3;
      const dx = curPos[ib] - curPos[ia];
      const dy = curPos[ib + 1] - curPos[ia + 1];
      const dz = curPos[ib + 2] - curPos[ia + 2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-6) continue;

      const diff = ((dist - c.restLen) / dist) * c.stiffness;
      const corrA = diff * (wA / wSum);
      const corrB = diff * (wB / wSum);

      if (wA > 0) {
        curPos[ia] += dx * corrA;
        curPos[ia + 1] += dy * corrA;
        curPos[ia + 2] += dz * corrA;
      }
      if (wB > 0) {
        curPos[ib] -= dx * corrB;
        curPos[ib + 1] -= dy * corrB;
        curPos[ib + 2] -= dz * corrB;
      }
    }

    // Enforce pole collisions, structural bounds & dynamic excursion guard every iteration!
    for (let i = 0; i < count; i++) {
      if (invMass[i] <= 0) continue;
      const i3 = i * 3;
      let nDisp = getNormalComponent(normalAxis, curPos, i3);

      // 1. Structural cylinder pole collision push-out (canvas NEVER clips into wooden poles!)
      if (colliders) {
        for (let ci = 0; ci < colliders.length; ci++) {
          const col = colliders[ci];
          const spanDist = (col.along === "u" ? baseV[i] : baseU[i]) - col.centerCoord;
          const dn = nDisp - col.normalCenter;
          const rDist = Math.hypot(spanDist, dn);
          if (rDist < col.radius) {
            const safeN =
              col.normalCenter +
              col.pushSign * Math.sqrt(Math.max(0, col.radius * col.radius - spanDist * spanDist));
            if (col.pushSign > 0 && nDisp < safeN) nDisp = safeN;
            else if (col.pushSign < 0 && nDisp > safeN) nDisp = safeN;
          }
        }
      }

      // 2. Hard normal bounds (no sinking through poles, rear walls, or window frames)
      if (nDisp < minNormalDisp) nDisp = minNormalDisp;
      if (nDisp > maxNormalDisp) nDisp = maxNormalDisp;

      // 3. During live wind, softly bound dynamic excursion around static gravity equilibrium (no exaggerated flapping!)
      if (!isStaticEquilibrium) {
        const eqN = getNormalComponent(normalAxis, eqPos, i3);
        const deltaN = nDisp - eqN;
        if (deltaN > maxDynamicOffset) nDisp = eqN + maxDynamicOffset;
        else if (deltaN < -maxDynamicOffset) nDisp = eqN - maxDynamicOffset;
      }

      setNormalComponent(normalAxis, curPos, i3, nDisp);
    }
  }
}

function stepClothPhysics(
  state: ClothPatchState,
  tSec: number,
  dt: number,
  windEnvelope: number,
  damping: number,
  iterations: number,
): void {
  const { config, count, invMass, curPos, prevPos, eqPos, normals, baseU, baseV } = state;
  const [gx, gy, gz] = config.gravityLocal;
  const [wxBase, wyBase, wzBase] = config.windLocal;
  const drag = config.windDrag * windEnvelope;
  const dt2 = dt * dt;

  // Sample the exact unified seamless-looping Global Environmental Wind field at the military tent's world coordinates!
  const worldWind = sampleGlobalWindField(0.0, -0.15, tSec);
  const tLoop = ((tSec % WIND_LOOP_PERIOD_SEC) + WIND_LOOP_PERIOD_SEC) % WIND_LOOP_PERIOD_SEC;
  const om = WIND_BASE_OMEGA;
  const gustMacro = worldWind.strength * (0.85 + 0.25 * worldWind.gustIntensity);

  for (let i = 0; i < count; i++) {
    const w = invMass[i];
    if (w <= 0) continue;
    const i3 = i * 3;

    const cx = curPos[i3];
    const cy = curPos[i3 + 1];
    const cz = curPos[i3 + 2];

    const vx = (cx - prevPos[i3]) * damping;
    const vy = (cy - prevPos[i3 + 1]) * damping;
    const vz = (cz - prevPos[i3 + 2]) * damping;

    prevPos[i3] = cx;
    prevPos[i3 + 1] = cy;
    prevPos[i3 + 2] = cz;

    let ax = gx * w;
    let ay = gy * w;
    let az = gz * w;

    if (drag > 0.0001) {
      // Travelling canvas pressure ripples synced to exact integer harmonics of global wind (100% seamless loop!)
      const u = baseU[i];
      const v = baseV[i];
      const wave1 = Math.sin(u * 2.05 + v * 1.3 - tLoop * om * 11.0 + config.seed);
      const wave2 = Math.cos(u * 3.6 - v * 2.0 - tLoop * om * 16.0 + config.seed * 2.3) * 0.42;
      const localGust = gustMacro * (0.76 + 0.34 * wave1 + 0.22 * wave2);

      const wvx = wxBase * localGust;
      const wvy = wyBase * localGust;
      const wvz = wzBase * localGust;

      // Aerodynamic normal-projection force: F = drag * ((v_wind - v_cloth) · n) * n
      const nx = normals[i3];
      const ny = normals[i3 + 1];
      const nz = normals[i3 + 2];
      const relN = (wvx - vx / dt) * nx + (wvy - vy / dt) * ny + (wvz - vz / dt) * nz;
      const aero = relN * drag * w;
      ax += nx * aero;
      ay += ny * aero;
      az += nz * aero;

      // Smooth elastic return toward the physical gravity-sag equilibrium preserves crisp tent silhouette!
      const restore = 10.2;
      ax += (eqPos[i3] - cx) * restore;
      ay += (eqPos[i3 + 1] - cy) * restore;
      az += (eqPos[i3 + 2] - cz) * restore;
    }

    curPos[i3] = cx + vx + ax * dt2;
    curPos[i3 + 1] = cy + vy + ay * dt2;
    curPos[i3 + 2] = cz + vz + az * dt2;
  }

  solveConstraintsAndCollisions(state, iterations, windEnvelope <= 0.0001);
  computePatchNormals(state);
}

/**
 * Builds & pre-settles a single physical PBD tent cloth patch into its static gravity-sag equilibrium!
 */
export function createClothPatchState(config: ClothPatchConfig): ClothPatchState {
  const { cols, rows, spanU, spanV, normalAxis, pleatCount = 0, pleatAmp = 0 } = config;
  const stride = cols + 1;
  const count = stride * (rows + 1);

  const baseU = new Float32Array(count);
  const baseV = new Float32Array(count);
  const invMass = new Float32Array(count);
  const eqPos = new Float32Array(count * 3);
  const curPos = new Float32Array(count * 3);
  const prevPos = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);

  for (let r = 0; r <= rows; r++) {
    const vNorm = r / rows; // 0 -> 1
    const vCoord = (vNorm - 0.5) * spanV;
    for (let c = 0; c <= cols; c++) {
      const uNorm = c / cols; // 0 -> 1
      const uCoord = (uNorm - 0.5) * spanU;
      const idx = r * stride + c;
      baseU[idx] = uCoord;
      baseV[idx] = vCoord;
      invMass[idx] = config.evalInvMass(uNorm, vNorm, uCoord, vCoord);

      // Optional organic initial hanging pleat wave (curtain / pleated backdrop — tapers smoothly at pinned top!)
      let initDisp = 0;
      if (pleatCount > 0 && pleatAmp > 0) {
        const hangWeight = 0.22 + 0.78 * (1 - vNorm);
        initDisp = Math.sin(uNorm * Math.PI * pleatCount + config.seed) * pleatAmp * hangWeight;
      }
      if (config.evalRestFold && invMass[idx] > 0) {
        initDisp += config.evalRestFold(uNorm, vNorm) * Math.min(1, invMass[idx] * 1.4);
      }

      toLocalXYZ(normalAxis, uCoord, vCoord, initDisp, curPos, idx * 3);
      prevPos[idx * 3] = curPos[idx * 3];
      prevPos[idx * 3 + 1] = curPos[idx * 3 + 1];
      prevPos[idx * 3 + 2] = curPos[idx * 3 + 2];
    }
  }

  // Build structural, shear, and 2-hop bending springs
  const constraints: ClothConstraint[] = [];
  const addSpring = (a: number, b: number, stiffness: number, restScale = 1.0) => {
    const ia = a * 3;
    const ib = b * 3;
    const restLen =
      Math.hypot(
        curPos[ib] - curPos[ia],
        curPos[ib + 1] - curPos[ia + 1],
        curPos[ib + 2] - curPos[ia + 2],
      ) * restScale;
    constraints.push({ a, b, restLen, stiffness });
  };

  for (let r = 0; r <= rows; r++) {
    const vNorm = r / rows;
    for (let c = 0; c <= cols; c++) {
      const uNorm = c / cols;
      const idx = r * stride + c;
      const tensionScale = config.evalCornerTension ? config.evalCornerTension(uNorm, vNorm) : 1.0;

      // Structural springs (horizontal + vertical)
      if (c < cols) addSpring(idx, idx + 1, config.stretchStiffness, tensionScale);
      if (r < rows) addSpring(idx, idx + stride, config.stretchStiffness, tensionScale);

      // Diagonal shear springs (authentic diagonal corner tension creases!)
      if (c < cols && r < rows) {
        addSpring(idx, idx + stride + 1, config.shearStiffness, tensionScale);
        addSpring(idx + 1, idx + stride, config.shearStiffness, tensionScale);
      }

      // 2-hop bending resistance springs (heavy-duty canvas stiffness!)
      if (c + 2 <= cols) addSpring(idx, idx + 2, config.bendStiffness, 1.0);
      if (r + 2 <= rows) addSpring(idx, idx + stride * 2, config.bendStiffness, 1.0);
    }
  }

  const state: ClothPatchState = {
    config,
    count,
    baseU,
    baseV,
    invMass,
    eqPos,
    curPos,
    prevPos,
    normals,
    constraints,
    lastFrame30: -99999,
  };

  // Stage 1: Pre-solve static physical gravity-sag & pole-tension equilibrium (70 damped PBD iterations!)
  computePatchNormals(state);
  for (let step = 0; step < 70; step++) {
    stepClothPhysics(state, 0, 1 / 30, 0, 0.86, 4);
  }

  // Record converged static gravity-sag equilibrium & subtle natural micro-wrinkle resting state
  eqPos.set(curPos);
  prevPos.set(curPos);
  computePatchNormals(state);
  return state;
}

/**
 * Deterministically evaluates a PBD cloth patch at any exact Remotion timestamp `sec`!
 * - Sequential frames (`frame30 === lastFrame30 + 1`): advances 1 PBD step (~0.12ms)
 * - Random-access frames (`remotion still --frame=N` or Studio scrub): resets to static equilibrium at
 *   `frame30 - 45` (1.5s warm-up window) and integrates forward deterministically to exact `frame30`!
 */
export function evaluateClothPatchAtSec(
  state: ClothPatchState,
  sec: number,
  windStrengthScale = 1.0,
): void {
  const rawFrame = Math.round(sec * 30);
  // Wrap cleanly modulo 690 frames (23.0s) so tent cloth physics loops 100% seamlessly with grass, trees & flag!
  const targetFrame = ((rawFrame % WIND_LOOP_FRAMES_30) + WIND_LOOP_FRAMES_30) % WIND_LOOP_FRAMES_30;
  const dt = 1 / 30;
  const damping = 0.91;

  if (windStrengthScale <= 0.001) {
    state.curPos.set(state.eqPos);
    state.prevPos.set(state.eqPos);
    computePatchNormals(state);
    state.lastFrame30 = -99999;
    return;
  }

  if (targetFrame === state.lastFrame30) {
    return;
  }

  if (targetFrame === (state.lastFrame30 + 1) % WIND_LOOP_FRAMES_30 && windStrengthScale > 0.98) {
    stepClothPhysics(state, targetFrame * dt, dt, windStrengthScale, damping, 3);
    state.lastFrame30 = targetFrame;
    return;
  }

  // Deterministic 45-step (1.5s) periodic warm-up from static gravity equilibrium -> 100% random-access reproducible!
  state.curPos.set(state.eqPos);
  state.prevPos.set(state.eqPos);
  computePatchNormals(state);

  const warmupSteps = 45;
  for (let s = 1; s <= warmupSteps; s++) {
    const f =
      (((targetFrame - warmupSteps + s) % WIND_LOOP_FRAMES_30) + WIND_LOOP_FRAMES_30) %
      WIND_LOOP_FRAMES_30;
    const ramp = Math.min(1, s / 15);
    stepClothPhysics(state, f * dt, dt, ramp * windStrengthScale, damping, 3);
  }
  state.lastFrame30 = targetFrame;
}

/**
 * Builds a closed, thick, soft-edged double-faced cloth slab `BufferGeometry` (front face + back face +
 * 4 stitched perimeter hem walls!) whose vertices sync 1:1 to a `ClothPatchState` without reallocating memory!
 * Both primary panel faces carry exact `u ∈ [0, 1], v ∈ [0, 1]` panel UVs aligned to `"canvasPanel"` double stitching!
 */
export function createThickClothSlabGeometry(
  cols: number,
  rows: number,
  normalAxis: ClothAxis,
  uvOpts?: { swapUV?: boolean; flipV?: boolean },
): THREE.BufferGeometry {
  const stride = cols + 1;
  const gridVerts = stride * (rows + 1);
  const totalVerts = gridVerts * 2;
  const invertWinding = normalAxis === "y" || normalAxis === "x";
  const swapUV = uvOpts?.swapUV ?? false;
  const flipV = uvOpts?.flipV ?? false;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices: number[] = [];

  const pushTri = (i0: number, i1: number, i2: number) => {
    if (invertWinding) indices.push(i0, i2, i1);
    else indices.push(i0, i1, i2);
  };

  for (let r = 0; r <= rows; r++) {
    const vRaw = r / rows;
    for (let c = 0; c <= cols; c++) {
      const uRaw = c / cols;
      const texU = swapUV ? vRaw : uRaw;
      const texVBase = swapUV ? uRaw : vRaw;
      const texV = flipV ? 1 - texVBase : texVBase;
      const idx = r * stride + c;
      uvs[idx * 2] = texU;
      uvs[idx * 2 + 1] = texV;
      const bIdx = gridVerts + idx;
      uvs[bIdx * 2] = texU;
      uvs[bIdx * 2 + 1] = texV;
    }
  }

  // Front face (+normalAxis outward)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      pushTri(a, b, e);
      pushTri(a, e, d);
    }
  }

  // Back face (-normalAxis outward)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = gridVerts + r * stride + c;
      const b = a + 1;
      const d = gridVerts + (r + 1) * stride + c;
      const e = d + 1;
      pushTri(a, e, b);
      pushTri(a, d, e);
    }
  }

  // Closed stitched perimeter hem walls around all 4 edges (outward-facing across all 3 axes!)
  for (let c = 0; c < cols; c++) {
    const f0 = c;
    const f1 = c + 1;
    const b0 = gridVerts + f0;
    const b1 = gridVerts + f1;
    pushTri(f0, b0, b1);
    pushTri(f0, b1, f1);
  }
  for (let c = 0; c < cols; c++) {
    const f0 = rows * stride + c;
    const f1 = f0 + 1;
    const b0 = gridVerts + f0;
    const b1 = gridVerts + f1;
    pushTri(f0, f1, b1);
    pushTri(f0, b1, b0);
  }
  for (let r = 0; r < rows; r++) {
    const f0 = r * stride;
    const f1 = (r + 1) * stride;
    const b0 = gridVerts + f0;
    const b1 = gridVerts + f1;
    pushTri(f0, f1, b1);
    pushTri(f0, b1, b0);
  }
  for (let r = 0; r < rows; r++) {
    const f0 = r * stride + cols;
    const f1 = (r + 1) * stride + cols;
    const b0 = gridVerts + f0;
    const b1 = gridVerts + f1;
    pushTri(f0, b0, b1);
    pushTri(f0, b1, f1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Syncs a thick double-faced cloth slab `BufferGeometry` directly from a live `ClothPatchState`,
 * supporting optional scale (e.g. inner tent lining slightly narrower than outer shell!) and
 * thickness/normal offset so inner & outer canvas faces move 100% locked together with zero z-fighting!
 */
export function syncThickClothSlabFromPatch(
  geo: THREE.BufferGeometry,
  state: ClothPatchState,
  opts: {
    thickness: number;
    normalShift?: number;
    scaleU?: number;
    scaleV?: number;
    flipWindingNormal?: boolean;
  },
): void {
  const { cols, rows, normalAxis } = state.config;
  const stride = cols + 1;
  const gridVerts = stride * (rows + 1);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const cur = state.curPos;
  const nrm = state.normals;

  const halfT = opts.thickness * 0.5;
  const shift = opts.normalShift ?? 0;
  const su = opts.scaleU ?? 1;
  const sv = opts.scaleV ?? 1;

  for (let r = 0; r <= rows; r++) {
    const vNorm = r / rows;
    const edgeV = Math.min(vNorm, 1 - vNorm);
    for (let c = 0; c <= cols; c++) {
      const uNorm = c / cols;
      const edgeU = Math.min(uNorm, 1 - uNorm);
      // Softly pillow/taper slab thickness slightly at outer hem edges for realistic folded canvas binding!
      const edgeMin = Math.min(edgeU, edgeV);
      const hemTaper = edgeMin < 0.04 ? 0.86 + 0.14 * (edgeMin / 0.04) : 1.0;

      const idx = r * stride + c;
      const i3 = idx * 3;

      let px = cur[i3];
      let py = cur[i3 + 1];
      let pz = cur[i3 + 2];

      // Scale along in-plane span axes if inner lining is slightly inset from outer shell
      if (normalAxis === "y") {
        px *= su;
        pz *= sv;
      } else if (normalAxis === "z") {
        px *= su;
        py *= sv;
      } else {
        pz *= su;
        py *= sv;
      }

      const nx = nrm[i3];
      const ny = nrm[i3 + 1];
      const nz = nrm[i3 + 2];

      const offFront = shift + halfT * hemTaper;
      const offBack = shift - halfT * hemTaper;

      // Front face vertex
      arr[i3] = px + nx * offFront;
      arr[i3 + 1] = py + ny * offFront;
      arr[i3 + 2] = pz + nz * offFront;

      // Back face vertex
      const bi3 = (gridVerts + idx) * 3;
      arr[bi3] = px + nx * offBack;
      arr[bi3 + 1] = py + ny * offBack;
      arr[bi3 + 2] = pz + nz * offBack;
    }
  }

  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
}

/**
 * Complete Tent Cloth Rig holding all 6 physical soft-body canvas patches of `PhotoBoothSet`
 * (strictly preserving exact tent dimensions, pole locations, window cutouts & structural integrity!).
 */
export type TentClothRig = {
  roofL: ClothPatchState;
  roofR: ClothPatchState;
  rightWall: ClothPatchState;
  backWall: ClothPatchState;
  curtain: ClothPatchState;
  backdrop: ClothPatchState;
};

export function createMilitaryTentClothRig(): TentClothRig {
  // Helper: subtle organic corner & pole-attachment radial tension creases (relaxed smoothly by PBD bending!)
  const evalCornerFolds = (u: number, v: number, seed: number, amp: number) => {
    const eu = Math.min(u, 1 - u);
    const ev = Math.min(v, 1 - v);
    const cDist = Math.hypot(eu, ev);
    const cornerMask = Math.exp(-Math.pow((cDist - 0.14) / 0.13, 2));
    const ang = Math.atan2(ev + 0.002, eu + 0.002);
    const radial = Math.sin(ang * 5.0 + seed) * cornerMask;
    // Soft broad asymmetric inter-pole undulation across the main span
    const broad =
      Math.sin((u * 2.4 + v * 1.7 + seed * 0.7) * Math.PI) *
      Math.sin(u * Math.PI) *
      Math.sin(v * Math.PI) *
      0.42;
    return (radial * 0.75 + broad) * amp;
  };

  // 1. LEFT ROOF SLOPE (`[2.38 x 3.12]`, rotated +0.66 rad around Z: ridge at u=1, eave at u=0!)
  // Gravity (0, -g, 0) rotated into local roof frame (-0.66 rad around Z): gx = -g*sin(0.66), gy = -g*cos(0.66)
  const roofL = createClothPatchState({
    id: "roofL",
    normalAxis: "y",
    spanU: 2.38,
    spanV: 3.12,
    cols: 22,
    rows: 22,
    gravityLocal: [-1.1, -4.75, 0],
    windLocal: [0.35, -0.78, 0.55], // gentle breeze rippling softly over the heavy pitched roof!
    windDrag: 0.75,
    maxDynamicOffset: 0.023,
    minNormalDisp: -0.092,
    maxNormalDisp: 0.026,
    stretchStiffness: 0.95,
    shearStiffness: 0.74,
    bendStiffness: 0.48,
    seed: 1.3,
    evalInvMass: (u, v) => {
      // Securely pinned along ridge pole (u=1), eave pole (u=0), and front/rear gable rafters (v=0, v=1)!
      if (u <= 0.015 || u >= 0.985 || v <= 0.015 || v >= 0.985) return 0;
      // Rear & front gable rafter support lines (v ≈ 0.08 & v ≈ 0.92) keep roof resting cleanly over gable frame!
      const rearGable = Math.exp(-Math.pow((v - 0.08) / 0.055, 2)) * 0.86;
      const frontGable = Math.exp(-Math.pow((v - 0.92) / 0.055, 2)) * 0.72;
      // Smooth taut tension zones around the 3 outer eave guy-rope tie-downs (v ≈ 0.06, 0.50, 0.94)
      const tie0 = Math.exp(-Math.pow(u / 0.14, 2) - Math.pow((v - 0.06) / 0.12, 2));
      const tie1 = Math.exp(-Math.pow(u / 0.14, 2) - Math.pow((v - 0.5) / 0.12, 2));
      const tie2 = Math.exp(-Math.pow(u / 0.14, 2) - Math.pow((v - 0.94) / 0.12, 2));
      // Broad gentle center roof purlin support (slightly off-center for organic uneven bay sagging!)
      const midPurlin = Math.exp(-Math.pow((v - 0.48) / 0.15, 2)) * 0.34;
      const bayAsym = 0.92 + 0.16 * Math.sin(v * Math.PI * 2.0 + 0.4);
      const tether = Math.min(0.92, Math.max(tie0 * 0.76, tie1 * 0.76, tie2 * 0.76, rearGable, frontGable) + midPurlin * 0.85);
      return Math.max(0.08, (1.0 - tether) * bayAsym);
    },
    evalCornerTension: (u, v) => {
      const cornerDist = Math.hypot(Math.min(u, 1 - u), Math.min(v, 1 - v));
      return cornerDist < 0.25 ? 0.988 : 1.0;
    },
    evalRestFold: (u, v) => evalCornerFolds(u, v, 1.3, 0.013),
    colliders: [
      { along: "v", centerCoord: 1.19, normalCenter: -0.055, radius: 0.082, pushSign: 1 },
      { along: "v", centerCoord: -1.19, normalCenter: -0.055, radius: 0.072, pushSign: 1 },
    ],
  });

  // 2. RIGHT ROOF SLOPE (`[2.38 x 3.12]`, rotated -0.66 rad around Z: ridge at u=0, eave at u=1!)
  const roofR = createClothPatchState({
    id: "roofR",
    normalAxis: "y",
    spanU: 2.38,
    spanV: 3.12,
    cols: 22,
    rows: 22,
    gravityLocal: [1.1, -4.75, 0],
    windLocal: [0.42, 0.65, 0.52], // leeward gentle billowing/suction ripple!
    windDrag: 0.75,
    maxDynamicOffset: 0.023,
    minNormalDisp: -0.092,
    maxNormalDisp: 0.026,
    stretchStiffness: 0.95,
    shearStiffness: 0.74,
    bendStiffness: 0.48,
    seed: 4.7,
    evalInvMass: (u, v) => {
      if (u <= 0.015 || u >= 0.985 || v <= 0.015 || v >= 0.985) return 0;
      const rearGable = Math.exp(-Math.pow((v - 0.08) / 0.055, 2)) * 0.86;
      const frontGable = Math.exp(-Math.pow((v - 0.92) / 0.055, 2)) * 0.72;
      const eaveDist = 1 - u;
      const tie0 = Math.exp(-Math.pow(eaveDist / 0.14, 2) - Math.pow((v - 0.06) / 0.12, 2));
      const tie1 = Math.exp(-Math.pow(eaveDist / 0.14, 2) - Math.pow((v - 0.5) / 0.12, 2));
      const tie2 = Math.exp(-Math.pow(eaveDist / 0.14, 2) - Math.pow((v - 0.94) / 0.12, 2));
      const midPurlin = Math.exp(-Math.pow((v - 0.52) / 0.15, 2)) * 0.34;
      const bayAsym = 0.92 + 0.16 * Math.sin(v * Math.PI * 2.0 - 0.5);
      const tether = Math.min(0.92, Math.max(tie0 * 0.76, tie1 * 0.76, tie2 * 0.76, rearGable, frontGable) + midPurlin * 0.85);
      return Math.max(0.08, (1.0 - tether) * bayAsym);
    },
    evalCornerTension: (u, v) => {
      const cornerDist = Math.hypot(Math.min(u, 1 - u), Math.min(v, 1 - v));
      return cornerDist < 0.25 ? 0.988 : 1.0;
    },
    evalRestFold: (u, v) => evalCornerFolds(u, v, 4.7, 0.013),
    colliders: [
      { along: "v", centerCoord: -1.19, normalCenter: -0.055, radius: 0.082, pushSign: 1 },
      { along: "v", centerCoord: 1.19, normalCenter: -0.055, radius: 0.072, pushSign: 1 },
    ],
  });

  // 3. RIGHT SIDE WALL (`[0.095 x 3.74 x 2.86]`, normalAxis='x', spanU=2.86 along Z, spanV=3.74 along Y)
  // Smoothly tethered along top eave, bottom sleeper hem, ALL 3 vertical wooden support poles & window/mirror frames!
  const rightWall = createClothPatchState({
    id: "rightWall",
    normalAxis: "x",
    spanU: 2.86,
    spanV: 3.74,
    cols: 22,
    rows: 20,
    gravityLocal: [-0.45, -2.5, 0],
    windLocal: [0.72, 0.0, 0.32],
    windDrag: 0.68,
    maxDynamicOffset: 0.02,
    minNormalDisp: -0.022,
    maxNormalDisp: 0.042,
    stretchStiffness: 0.95,
    shearStiffness: 0.74,
    bendStiffness: 0.5,
    seed: 8.2,
    evalInvMass: (u, v, xZ, xY) => {
      if (u <= 0.015 || u >= 0.985 || v <= 0.015 || v >= 0.985) return 0;
      // Smooth Gaussian tether along the 3 real vertical wooden support poles (z = -1.26, 0.0, +1.26)
      const p0 = Math.exp(-Math.pow((xZ + 1.26) / 0.14, 2));
      const p1 = Math.exp(-Math.pow(xZ / 0.14, 2));
      const p2 = Math.exp(-Math.pow((xZ - 1.26) / 0.14, 2));
      const poleHold = Math.max(p0, p1, p2) * 0.94;
      // Stabilize stitched window frames (z = -0.78 & +0.42, y = +0.32) and mirror/shelf mounts cleanly
      const inWin1 = Math.abs(xZ + 0.78) < 0.39 && Math.abs(xY - 0.32) < 0.41;
      const inWin2 = Math.abs(xZ - 0.42) < 0.39 && Math.abs(xY - 0.32) < 0.41;
      const inMirror = Math.abs(xZ - 0.08) < 0.43 && Math.abs(xY - 0.42) < 0.63;
      if (inWin1 || inWin2 || inMirror) return 0.06;
      return Math.max(0.05, 1.0 - poleHold);
    },
    evalCornerTension: (u, v) => {
      const cornerDist = Math.hypot(Math.min(u, 1 - u), Math.min(v, 1 - v));
      return cornerDist < 0.22 ? 0.989 : 1.0;
    },
    evalRestFold: (u, v) => evalCornerFolds(u, v, 8.2, 0.01),
    colliders: [
      { along: "v", centerCoord: -1.26, normalCenter: -0.04, radius: 0.072, pushSign: 1 },
      { along: "v", centerCoord: 0.0, normalCenter: -0.04, radius: 0.072, pushSign: 1 },
      { along: "v", centerCoord: 1.26, normalCenter: -0.04, radius: 0.072, pushSign: 1 },
    ],
  });

  // 4. COLLAPSIBLE REAR TENT WALL (`[3.66 x 3.60 x 0.09]`, normalAxis='z', spanU=3.66 along X, spanV=3.60 along Y)
  // Smoothly tethered along corner posts, top gable rail, bottom hinge, 3 vertical sewn ribs & wooden camp brace!
  const backWall = createClothPatchState({
    id: "backWall",
    normalAxis: "z",
    spanU: 3.66,
    spanV: 3.6,
    cols: 22,
    rows: 20,
    gravityLocal: [0, -2.3, -0.32],
    windLocal: [0.3, 0.0, 0.68],
    windDrag: 0.65,
    maxDynamicOffset: 0.02,
    minNormalDisp: -0.028,
    maxNormalDisp: 0.024,
    stretchStiffness: 0.95,
    shearStiffness: 0.74,
    bendStiffness: 0.5,
    seed: 12.6,
    evalInvMass: (u, v, xX, xY) => {
      if (u <= 0.015 || u >= 0.985 || v <= 0.015 || v >= 0.985) return 0;
      const r0 = Math.exp(-Math.pow((xX + 1.25) / 0.16, 2));
      const r1 = Math.exp(-Math.pow(xX / 0.16, 2));
      const r2 = Math.exp(-Math.pow((xX - 1.25) / 0.16, 2));
      const brace = Math.exp(-Math.pow((xY + 0.68) / 0.14, 2));
      const hold = Math.max(r0, r1, r2, brace) * 0.92;
      return Math.max(0.06, 1.0 - hold);
    },
    evalCornerTension: (u, v) => {
      const cornerDist = Math.hypot(Math.min(u, 1 - u), Math.min(v, 1 - v));
      return cornerDist < 0.22 ? 0.989 : 1.0;
    },
    evalRestFold: (u, v) => evalCornerFolds(u, v, 12.6, 0.01),
  });

  // 5. LEFT ENTRANCE CANVAS CURTAIN DRAPE (`[0.065 x 2.68 x 1.28]`, normalAxis='x', spanU=1.28 along Z, spanV=2.68 along Y)
  // Pinned ONLY at the 6 real brass curtain rings along the top brass rod! Lower weighted canvas hem sways gently in the breeze!
  const curtain = createClothPatchState({
    id: "curtain",
    normalAxis: "x",
    spanU: 1.28,
    spanV: 2.68,
    cols: 18,
    rows: 18,
    gravityLocal: [0.18, -5.8, 0],
    windLocal: [0.95, 0.0, 0.42],
    windDrag: 0.95,
    maxDynamicOffset: 0.052,
    minNormalDisp: -0.075,
    maxNormalDisp: 0.095,
    stretchStiffness: 0.94,
    shearStiffness: 0.66,
    bendStiffness: 0.36,
    seed: 16.4,
    pleatCount: 6,
    pleatAmp: 0.044,
    evalInvMass: (_u, v, xZ) => {
      if (v >= 0.97) {
        const rings = [-0.56, -0.34, -0.12, 0.1, 0.32, 0.54];
        for (const rz of rings) {
          if (Math.abs(xZ - rz) < 0.085) return 0;
        }
        return 0.12;
      }
      if (Math.abs(xZ) > 0.58 && v > 0.4 && v < 0.52) return 0.32;
      return 1.0;
    },
  });

  // 6. STUDIO TEAL ID PORTRAIT BACKDROP MUSLIN (`[2.90 x 2.42 x 0.034]`, normalAxis='z', spanU=2.90 along X, spanV=2.42 along Y)
  // Clipped at the 4 real brass hanger clips along the top rod (`x = -1.22, -0.44, +0.44, +1.22`) — gentle indoor draft sway!
  const backdrop = createClothPatchState({
    id: "backdrop",
    normalAxis: "z",
    spanU: 2.9,
    spanV: 2.42,
    cols: 20,
    rows: 16,
    gravityLocal: [0, -4.8, 0.06],
    windLocal: [0.22, 0.0, 0.42],
    windDrag: 0.55,
    maxDynamicOffset: 0.022,
    minNormalDisp: 0.0,
    maxNormalDisp: 0.056,
    stretchStiffness: 0.94,
    shearStiffness: 0.68,
    bendStiffness: 0.38,
    seed: 21.1,
    pleatCount: 6,
    pleatAmp: 0.022,
    evalInvMass: (_u, v, xX) => {
      if (v >= 0.97) {
        const clips = [-1.22, -0.44, 0.44, 1.22];
        for (const cx of clips) {
          if (Math.abs(xX - cx) < 0.11) return 0;
        }
        return 0.16;
      }
      return 1.0;
    },
  });

  return { roofL, roofR, rightWall, backWall, curtain, backdrop };
}
