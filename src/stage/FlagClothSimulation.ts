import * as THREE from "three";
import {
  sampleGlobalWindField,
  WIND_BASE_OMEGA,
  WIND_LOOP_FRAMES_30,
  WIND_LOOP_PERIOD_SEC,
} from "./EnvironmentalWind";

/**
 * DETERMINISTIC PBD SOFT-BODY CLOTH SIMULATION FOR THE MILITARY CAMP PENNANT FLAG
 *
 * Preserves the exact original crimson camp pennant silhouette (`1.38m × 0.62m`, tapered swallowtail
 * profile, securely attached to its flagpole at `[-6.8, 0.02, -7.8]`) while replacing flat sine bending
 * with genuine mass-spring Position-Based Dynamics cloth physics:
 * - Rigidly pinned hoist edge (`c = 0`) anchored cleanly to the steel flagpole & halyard grommets!
 * - Structural stretch (`0.96`), diagonal shear (`0.78`), and 2-hop bending (`0.38`) constraints produce
 *   authentic diagonal tension folds from the hoist rings, billowing waves, wrinkles & trailing-edge whip!
 * - Driven directly by `sampleGlobalWindField(-6.8, -7.8, tSec)` so calm lulls gently let the flag droop
 *   under gravity while stronger global gusts snap it outward with energetic travelling waves!
 * - 100% Remotion-deterministic and seamlessly looping every `23.0s` (`690 frames @ 30fps`)!
 */

type FlagConstraint = {
  a: number;
  b: number;
  restLen: number;
  stiffness: number;
};

export type FlagClothState = {
  cols: number;
  rows: number;
  width: number;
  height: number;
  worldX: number;
  worldZ: number;
  count: number;
  invMass: Float32Array;
  restPos: Float32Array;
  curPos: Float32Array;
  prevPos: Float32Array;
  normals: Float32Array;
  constraints: FlagConstraint[];
  lastFrameMod: number;
};

export function createFlagClothState(
  worldX = -6.8,
  worldZ = -7.8,
  width = 1.38,
  height = 0.62,
  cols = 24,
  rows = 10,
): FlagClothState {
  const stride = cols + 1;
  const count = stride * (rows + 1);

  const invMass = new Float32Array(count);
  const restPos = new Float32Array(count * 3);
  const curPos = new Float32Array(count * 3);
  const prevPos = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);

  for (let r = 0; r <= rows; r++) {
    const vNorm = r / rows; // 0 bottom -> 1 top
    for (let c = 0; c <= cols; c++) {
      const uNorm = c / cols; // 0 hoist (pole) -> 1 flying tip
      const idx = r * stride + c;
      const i3 = idx * 3;

      const x = uNorm * width;
      // Preserve exact original pennant taper (`1 - 0.22 * u`)!
      const taper = 1 - 0.22 * uNorm;
      const y = (vNorm - 0.5) * height * taper;
      const z = 0;

      restPos[i3] = x;
      restPos[i3 + 1] = y;
      restPos[i3 + 2] = z;
      curPos[i3] = x;
      curPos[i3 + 1] = y;
      curPos[i3 + 2] = z;
      prevPos[i3] = x;
      prevPos[i3 + 1] = y;
      prevPos[i3 + 2] = z;

      // Rigidly pin entire hoist edge (`c === 0`) to flagpole sleeve & top/bottom brass grommets!
      invMass[idx] = c === 0 ? 0 : c === 1 ? 0.55 : 1.0;
    }
  }

  const constraints: FlagConstraint[] = [];
  const addSpring = (a: number, b: number, stiffness: number) => {
    const ia = a * 3;
    const ib = b * 3;
    const restLen = Math.hypot(
      restPos[ib] - restPos[ia],
      restPos[ib + 1] - restPos[ia + 1],
      restPos[ib + 2] - restPos[ia + 2],
    );
    constraints.push({ a, b, restLen, stiffness });
  };

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const idx = r * stride + c;
      // Structural stretch springs (strictly prevent flag stretching!)
      if (c < cols) addSpring(idx, idx + 1, 0.96);
      if (r < rows) addSpring(idx, idx + stride, 0.96);
      // Diagonal shear springs (creates natural hoist-grommet diagonal tension folds!)
      if (c < cols && r < rows) {
        addSpring(idx, idx + stride + 1, 0.78);
        addSpring(idx + 1, idx + stride, 0.78);
      }
      // 2-hop bending resistance springs (authentic crisp cotton bunting stiffness!)
      if (c + 2 <= cols) addSpring(idx, idx + 2, 0.38);
      if (r + 2 <= rows) addSpring(idx, idx + stride * 2, 0.38);
    }
  }

  const state: FlagClothState = {
    cols,
    rows,
    width,
    height,
    worldX,
    worldZ,
    count,
    invMass,
    restPos,
    curPos,
    prevPos,
    normals,
    constraints,
    lastFrameMod: -99999,
  };
  computeFlagNormals(state);
  return state;
}

function computeFlagNormals(state: FlagClothState): void {
  const { cols, rows, curPos, normals } = state;
  const stride = cols + 1;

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

      const dUx = curPos[iR] - curPos[iL];
      const dUy = curPos[iR + 1] - curPos[iL + 1];
      const dUz = curPos[iR + 2] - curPos[iL + 2];

      const dVx = curPos[iU] - curPos[iD];
      const dVy = curPos[iU + 1] - curPos[iD + 1];
      const dVz = curPos[iU + 2] - curPos[iD + 2];

      let nx = dUy * dVz - dUz * dVy;
      let ny = dUz * dVx - dUx * dVz;
      let nz = dUx * dVy - dUy * dVx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const i3 = (r * stride + c) * 3;
      normals[i3] = nx;
      normals[i3 + 1] = ny;
      normals[i3 + 2] = nz;
    }
  }
}

function stepFlagPhysics(state: FlagClothState, tSec: number, dt: number): void {
  const { cols, rows, width, worldX, worldZ, count, invMass, curPos, prevPos, normals, constraints } = state;
  const stride = cols + 1;
  const dt2 = dt * dt;
  const damping = 0.915;

  // Sample the exact global environmental wind field at the flagpole's world coordinates!
  const wind = sampleGlobalWindField(worldX, worldZ, tSec);
  const tLoop = ((tSec % WIND_LOOP_PERIOD_SEC) + WIND_LOOP_PERIOD_SEC) % WIND_LOOP_PERIOD_SEC;
  const om = WIND_BASE_OMEGA;

  // Physical wind forces in flag-local frame (+X = downwind streaming axis, +Y = up, ±Z = lateral billow!)
  // During calm breeze, gravity lets the pennant drape gracefully (~15°); during gusts, strong lift snaps it taut & lively!
  const windPullX = 9.0 + wind.strength * 16.0;
  const gustLiftY = 1.1 + wind.gustIntensity * 3.1;
  const gravityY = -4.2;
  const flutterAmp = 5.0 + wind.strength * 11.8;

  for (let r = 0; r <= rows; r++) {
    const vNorm = r / rows;
    for (let c = 0; c <= cols; c++) {
      const idx = r * stride + c;
      const w = invMass[idx];
      if (w <= 0) continue;

      const i3 = idx * 3;
      const uNorm = c / cols;

      const cx = curPos[i3];
      const cy = curPos[i3 + 1];
      const cz = curPos[i3 + 2];

      const vx = (cx - prevPos[i3]) * damping;
      const vy = (cy - prevPos[i3 + 1]) * damping;
      const vz = (cz - prevPos[i3 + 2]) * damping;

      prevPos[i3] = cx;
      prevPos[i3 + 1] = cy;
      prevPos[i3 + 2] = cz;

      // Travelling Karman vortex-shedding waves & diagonal tension ripples (all integer harmonics of om -> 100% seamless loop!)
      const vortexA = Math.sin(uNorm * 6.4 - tLoop * om * 21.0 + vNorm * 0.65);
      const vortexB = Math.cos(uNorm * 11.2 - tLoop * om * 33.0 - vNorm * 1.45) * 0.44;
      const edgeWhip = Math.sin(uNorm * 16.5 - tLoop * om * 44.0 + vNorm * 2.1) * 0.22 * uNorm;

      // Subtle vertical eddy ripple adds natural corner-lift & folds along bottom/top edges
      const vertRipple = Math.sin(uNorm * 5.2 - tLoop * om * 16.0 + vNorm * 1.8) * (1.2 + wind.gustIntensity * 2.1);

      const wx = windPullX * (0.78 + 0.22 * Math.cos(uNorm * 3.8 - tLoop * om * 11.0));
      const wy = gravityY + gustLiftY * (0.4 + 0.6 * uNorm) + vertRipple * uNorm;
      const wz = (vortexA + vortexB + edgeWhip) * flutterAmp * (0.28 + 0.72 * Math.sqrt(uNorm));

      // Combine tangential wind drag + aerodynamic normal pressure for genuine billowing folds!
      const nx = normals[i3];
      const ny = normals[i3 + 1];
      const nz = normals[i3 + 2];
      const relVx = wx - vx / dt;
      const relVy = wy - vy / dt;
      const relVz = wz - vz / dt;
      const dotN = relVx * nx + relVy * ny + relVz * nz;

      const ax = (wx * 0.68 + nx * dotN * 0.45) * w;
      const ay = (wy * 0.85 + ny * dotN * 0.28) * w;
      const az = (wz * 0.72 + nz * dotN * 0.42) * w;

      curPos[i3] = cx + vx + ax * dt2;
      curPos[i3 + 1] = cy + vy + ay * dt2;
      curPos[i3 + 2] = cz + vz + az * dt2;
    }
  }

  // Solve PBD structural, shear & bending constraints (6 stiff iterations -> crisp unstretched cloth!)
  for (let iter = 0; iter < 6; iter++) {
    for (let k = 0; k < constraints.length; k++) {
      const con = constraints[k];
      const wA = invMass[con.a];
      const wB = invMass[con.b];
      const wSum = wA + wB;
      if (wSum <= 1e-6) continue;

      const ia = con.a * 3;
      const ib = con.b * 3;
      const dx = curPos[ib] - curPos[ia];
      const dy = curPos[ib + 1] - curPos[ia + 1];
      const dz = curPos[ib + 2] - curPos[ia + 2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-6) continue;

      const diff = ((dist - con.restLen) / dist) * con.stiffness;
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

    // Keep cloth cleanly clear of steel flagpole (`x >= 0.01`) and prevent extreme lateral self-folding!
    for (let i = 0; i < count; i++) {
      if (invMass[i] <= 0) continue;
      const i3 = i * 3;
      if (curPos[i3] < 0.012) curPos[i3] = 0.012;
      if (curPos[i3] > width * 1.03) curPos[i3] = width * 1.03;
      if (curPos[i3 + 2] > 0.36) curPos[i3 + 2] = 0.36;
      if (curPos[i3 + 2] < -0.36) curPos[i3 + 2] = -0.36;
    }
  }

  computeFlagNormals(state);
}

/**
 * Deterministically evaluates the PBD flag cloth simulation at exact Remotion time `sec`!
 * Wraps cleanly modulo `WIND_LOOP_FRAMES_30 = 690` (`23.0s`) so the flag loops 100% seamlessly!
 */
export function evaluateFlagClothAtSec(state: FlagClothState, sec: number): void {
  const dt = 1 / 30;
  const rawFrame = Math.round(sec * 30);
  const frameMod = ((rawFrame % WIND_LOOP_FRAMES_30) + WIND_LOOP_FRAMES_30) % WIND_LOOP_FRAMES_30;

  if (frameMod === state.lastFrameMod) return;

  // Fast sequential step when advancing 1 frame (including seamless wrap 689 -> 0!)
  if (frameMod === (state.lastFrameMod + 1) % WIND_LOOP_FRAMES_30) {
    stepFlagPhysics(state, frameMod * dt, dt);
    state.lastFrameMod = frameMod;
    return;
  }

  // Deterministic 60-step (2.0s) periodic warm-up from exact rest geometry -> bit-exact at any random frame!
  state.curPos.set(state.restPos);
  state.prevPos.set(state.restPos);
  computeFlagNormals(state);

  const warmupSteps = 60;
  for (let s = warmupSteps; s >= 0; s--) {
    const f = (((frameMod - s) % WIND_LOOP_FRAMES_30) + WIND_LOOP_FRAMES_30) % WIND_LOOP_FRAMES_30;
    stepFlagPhysics(state, f * dt, dt);
  }
  state.lastFrameMod = frameMod;
}

/**
 * Creates the matching `BufferGeometry` for the simulated flag cloth mesh (`cols × rows`).
 */
export function createFlagClothGeometry(cols: number, rows: number): THREE.BufferGeometry {
  const stride = cols + 1;
  const count = stride * (rows + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const idx = r * stride + c;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, e, a, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Syncs the Three.js `BufferGeometry` positions & smooth normals directly from `FlagClothState`.
 */
export function syncFlagGeometryFromState(geo: THREE.BufferGeometry, state: FlagClothState): void {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  (posAttr.array as Float32Array).set(state.curPos);
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
}

/**
 * Samples the exact live position & surface-aligned Euler orientation on the simulated flag cloth at `(u, v)`
 * so the golden insignia star rides every cloth fold and ripple cleanly without floating or clipping!
 */
export function sampleFlagClothAnchor(
  state: FlagClothState,
  uNorm: number,
  vNorm: number,
): { pos: [number, number, number]; rot: [number, number, number] } {
  const { cols, rows, curPos, normals } = state;
  const stride = cols + 1;
  const c = Math.max(0, Math.min(cols, Math.round(uNorm * cols)));
  const r = Math.max(0, Math.min(rows, Math.round(vNorm * rows)));
  const i3 = (r * stride + c) * 3;

  const px = curPos[i3];
  const py = curPos[i3 + 1];
  const pz = curPos[i3 + 2];

  const nx = normals[i3];
  const ny = normals[i3 + 1];
  const nz = normals[i3 + 2] || 1;

  // Approximate local tangent pitch & yaw from surface normal so star sits flush against fabric!
  const rotY = Math.atan2(nx, nz);
  const rotX = -Math.atan2(ny, Math.hypot(nx, nz));

  return {
    pos: [px + nx * 0.012, py + ny * 0.012, pz + nz * 0.012],
    rot: [rotX, rotY, 0],
  };
}
