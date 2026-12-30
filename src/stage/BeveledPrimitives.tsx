import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Shared GPU-friendly cache for real-size beveled Three.js geometries.
 * Prevents per-frame geometry allocation/disposal churn across Remotion timeline renders.
 */
const roundedBoxCache = new Map<string, THREE.BufferGeometry>();
const beveledCylinderCache = new Map<string, THREE.BufferGeometry>();

function q(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/**
 * Computes a physically grounded real-size bevel radius from object dimensions (w, h, d).
 * Small machined hardware gets crisp micro-chamfers; timber/furniture gets soft tactile fillets;
 * large panels get clean architectural edge softness — strictly clamped so bevels never pinch.
 */
export function computeRealSizeBevel(w: number, h: number, d: number, requested?: number): number {
  const minDim = Math.max(0.004, Math.min(w, h, d));
  const maxSafe = minDim * 0.44;
  if (requested !== undefined) {
    return Math.max(0.002, Math.min(requested, maxSafe));
  }
  const autoRadius = Math.min(0.032, Math.max(0.005, minDim * 0.14));
  return Math.min(autoRadius, maxSafe);
}

export function getCachedRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius?: number,
  smoothness = 3,
): THREE.BufferGeometry {
  const safeR = computeRealSizeBevel(width, height, depth, radius);
  const segs = Math.max(2, Math.min(6, Math.round(smoothness)));
  const key = `${q(width)}_${q(height)}_${q(depth)}_${q(safeR)}_${segs}`;
  let geo = roundedBoxCache.get(key);
  if (!geo) {
    geo = new RoundedBoxGeometry(width, height, depth, segs, safeR);
    roundedBoxCache.set(key, geo);
  }
  return geo;
}

/**
 * Builds a smooth beveled cylinder / frustum (chamfered & filleted top and bottom rims!)
 * centered from y = -height/2 to y = +height/2, matching Three.js CylinderGeometry proportions 1:1.
 */
export function getCachedBeveledCylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments = 20,
  bevel?: number,
  bevelSegments = 3,
): THREE.BufferGeometry {
  const minR = Math.max(0.005, Math.min(radiusTop, radiusBottom));
  const autoB = Math.min(0.028, Math.max(0.004, Math.min(minR * 0.22, height * 0.18)));
  const targetB = bevel ?? autoB;
  const safeTopB = Math.max(0.002, Math.min(targetB, height * 0.36, radiusTop * 0.48));
  const safeBotB = Math.max(0.002, Math.min(targetB, height * 0.36, radiusBottom * 0.48));
  const segs = Math.max(4, Math.round(radialSegments));
  const bSegs = Math.max(2, Math.min(5, Math.round(bevelSegments)));
  const key = `${q(radiusTop)}_${q(radiusBottom)}_${q(height)}_${segs}_${q(safeTopB)}_${q(safeBotB)}_${bSegs}`;

  let geo = beveledCylinderCache.get(key);
  if (!geo) {
    const halfH = height * 0.5;
    const pts: THREE.Vector2[] = [];

    // Bottom center -> bottom flat inner rim
    pts.push(new THREE.Vector2(0, -halfH));
    const botInnerR = Math.max(0.001, radiusBottom - safeBotB);
    pts.push(new THREE.Vector2(botInnerR, -halfH));

    // Smooth curved bottom fillet arc (-PI/2 -> 0)
    for (let i = 1; i <= bSegs; i++) {
      const a = -Math.PI * 0.5 + (i / bSegs) * (Math.PI * 0.5);
      pts.push(
        new THREE.Vector2(
          botInnerR + safeBotB * Math.cos(a),
          -halfH + safeBotB + safeBotB * Math.sin(a),
        ),
      );
    }

    // Smooth curved top fillet arc (0 -> +PI/2)
    const topInnerR = Math.max(0.001, radiusTop - safeTopB);
    for (let i = 0; i <= bSegs; i++) {
      const a = (i / bSegs) * (Math.PI * 0.5);
      pts.push(
        new THREE.Vector2(
          topInnerR + safeTopB * Math.cos(a),
          halfH - safeTopB + safeTopB * Math.sin(a),
        ),
      );
    }

    // Top flat inner rim -> top center
    pts.push(new THREE.Vector2(0, halfH));

    geo = new THREE.LatheGeometry(pts, segs);
    geo.computeVertexNormals();
    beveledCylinderCache.set(key, geo);
  }
  return geo;
}

/**
 * Drop-in R3F replacement for `<boxGeometry>` with real-size soft beveled edges!
 */
export const BeveledBoxGeo: React.FC<{
  args: [number, number, number];
  radius?: number;
  smoothness?: number;
}> = ({ args, radius, smoothness = 3 }) => {
  const [w, h, d] = args;
  const geo = useMemo(
    () => getCachedRoundedBoxGeometry(w, h, d, radius, smoothness),
    [w, h, d, radius, smoothness],
  );
  return <primitive object={geo} attach="geometry" />;
};

/**
 * Drop-in R3F replacement for `<cylinderGeometry>` with smoothly filleted top & bottom rims!
 */
export const BeveledCylinderGeo: React.FC<{
  args: [number, number, number, number?];
  bevel?: number;
  bevelSegments?: number;
}> = ({ args, bevel, bevelSegments = 3 }) => {
  const [rt, rb, h, segs = 20] = args;
  const geo = useMemo(
    () => getCachedBeveledCylinderGeometry(rt, rb, h, segs, bevel, bevelSegments),
    [rt, rb, h, segs, bevel, bevelSegments],
  );
  return <primitive object={geo} attach="geometry" />;
};
