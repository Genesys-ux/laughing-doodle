import React, { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Procedural PBR Material & Texture Library for the 3D Military Camp Environment.
 *
 * - 100% deterministic offline generation (zero external network textures, zero frame jitter).
 * - Every material family provides synchronized tileable:
 *   1. `map` (neutral-white anchored albedo micro-detail in sRGB so base hex colors stay 100% true)
 *   2. `normalMap` (Sobel heightfield-derived tangent-space normal map in linear space)
 *   3. `roughnessMap` (calibrated physical roughness range in linear space; use with `roughness={1}`)
 * - Also exports `<CampPBREnvironment />` which generates a Sunny Alpine Sky + Meadow Bounce
 *   PMREM IBL cubemap onto `scene.environment` so brass, chrome, cast iron, clearcoat enamel,
 *   leather, and glass surfaces render with authentic physical reflections (zero effect on unlit 2D characters!).
 */

export type PBRMaterialKind =
  | "woodPlank"
  | "mahogany"
  | "canvas"
  | "canvasPanel"
  | "fabricFine"
  | "burlap"
  | "leather"
  | "brass"
  | "knurledBrass"
  | "chrome"
  | "castIron"
  | "enamel"
  | "rubber"
  | "glassSubtle"
  | "alpineRock"
  | "concrete"
  | "pineBark"
  | "pineFoliage"
  | "treeLeaf"
  | "grassBlade"
  | "flowerPetal"
  | "grassMeadow"
  | "featherVane"
  | "alpineMountain";

export type PBRTextureSet = {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  aoIntensity: number;
  displacementMap: THREE.DataTexture;
  normalScale: THREE.Vector2;
  clearcoatNormalScale: THREE.Vector2;
};

// ==================== DETERMINISTIC TILEABLE NOISE HELPERS ====================

function hash2Periodic(ix: number, iy: number, period: number, seed: number): number {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  const n = Math.sin(px * 127.1 + py * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoisePeriodic(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const a = hash2Periodic(ix, iy, freq, seed);
  const b = hash2Periodic(ix + 1, iy, freq, seed);
  const c = hash2Periodic(ix, iy + 1, freq, seed);
  const d = hash2Periodic(ix + 1, iy + 1, freq, seed);

  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function fbmPeriodic(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoisePeriodic(u, v, freq, seed + o * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/**
 * Tileable periodic 2D Domain-Warped fBM (organic swirls, wood grain flow, weathered canvas patina & alpine turf!).
 */
function domainWarpFbm(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  warpAmp: number,
  seed: number,
): number {
  const wx = fbmPeriodic(u, v, baseFreq, 2, seed + 37) - 0.5;
  const wy = fbmPeriodic(u + 0.37, v + 0.61, baseFreq, 2, seed + 73) - 0.5;
  return fbmPeriodic(u + wx * warpAmp, v + wy * warpAmp, baseFreq, octaves, seed);
}

/**
 * Tileable periodic 2D Voronoi / Worley Cellular Noise.
 * Returns nearest center distance `f1`, cellular seam distance `edge = f2 - f1`, and per-cell `cellId` (0..1)
 * for leather pores, granite mineral flecks, hammered cast iron dimples, bark plates & concrete aggregate!
 */
function voronoiPeriodic(
  u: number,
  v: number,
  freqX: number,
  freqY: number,
  seed: number,
): { f1: number; edge: number; cellId: number } {
  const x = u * freqX;
  const y = v * freqY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;

  let minD1 = 9.0;
  let minD2 = 9.0;
  let bestId = 0.0;

  for (let oy = -1; oy <= 1; oy++) {
    const ny = iy + oy;
    const py = ((ny % freqY) + freqY) % freqY;
    for (let ox = -1; ox <= 1; ox++) {
      const nx = ix + ox;
      const px = ((nx % freqX) + freqX) % freqX;
      const jx = hash2Periodic(px, py, Math.max(freqX, freqY), seed);
      const jy = hash2Periodic(px, py, Math.max(freqX, freqY), seed + 53);
      const dx = ox + jx - fx;
      const dy = oy + jy - fy;
      const d = Math.hypot(dx, dy);
      if (d < minD1) {
        minD2 = minD1;
        minD1 = d;
        bestId = hash2Periodic(px, py, Math.max(freqX, freqY), seed + 109);
      } else if (d < minD2) {
        minD2 = d;
      }
    }
  }

  return {
    f1: clamp01(minD1),
    edge: clamp01(minD2 - minD1),
    cellId: bestId,
  };
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstepVal(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function configureDataTexture(
  data: Uint8Array,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeatX = 1,
  repeatY = 1,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds synchronized tileable Albedo-Detail, Tangent Normal, and Roughness maps from
 * a procedural per-pixel evaluator `(u, v) => { height, albedoMul, roughness }`.
 */
function synthesizePBRMaps(
  size: number,
  normalStrength: number,
  normalScaleAmt: number,
  evalPixel: (u: number, v: number) => {
    height: number;
    albedoR: number;
    albedoG: number;
    albedoB: number;
    roughness: number;
  },
): PBRTextureSet {
  const heights = new Float32Array(size * size);
  const albedoData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);
  const dispData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const p = evalPixel(u, v);
      heights[idx] = p.height;

      const i4 = idx * 4;
      albedoData[i4] = Math.round(clamp01(p.albedoR) * 255);
      albedoData[i4 + 1] = Math.round(clamp01(p.albedoG) * 255);
      albedoData[i4 + 2] = Math.round(clamp01(p.albedoB) * 255);
      albedoData[i4 + 3] = 255;

      const rByte = Math.round(clamp01(p.roughness) * 255);
      roughData[i4] = rByte;
      roughData[i4 + 1] = rByte;
      roughData[i4 + 2] = rByte;
      roughData[i4 + 3] = 255;

      const dByte = Math.round(clamp01(p.height) * 255);
      dispData[i4] = dByte;
      dispData[i4 + 1] = dByte;
      dispData[i4 + 2] = dByte;
      dispData[i4 + 3] = 255;
    }
  }

  // Wrapping Dual-Scale Scharr (3x3 isotropic micro + 5x5 macro relief) height-to-normal pass
  const sampleH = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      // Rotationally isotropic 3x3 Scharr kernel (normalized to match Sobel scale)
      const dxFine = (3 * tr + 10 * r + 3 * br - (3 * tl + 10 * l + 3 * bl)) * 0.25;
      const dyFine = (3 * bl + 10 * b + 3 * br - (3 * tl + 10 * t + 3 * tr)) * 0.25;

      // Broader 5x5 macro slope tap for richer sunlight & IBL catching across wood/rock/cloth forms
      const dxMacro = (sampleH(x + 2, y) - sampleH(x - 2, y)) * 1.1;
      const dyMacro = (sampleH(x, y + 2) - sampleH(x, y - 2)) * 1.1;

      const dx = (dxFine * 0.72 + dxMacro * 0.28) * normalStrength;
      const dy = (dyFine * 0.72 + dyMacro * 0.28) * normalStrength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = dz * invLen;

      const i4 = (y * size + x) * 4;
      normalData[i4] = Math.round((nx * 0.5 + 0.5) * 255);
      normalData[i4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalData[i4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalData[i4 + 3] = 255;

      // Multi-ring heightfield cavity Ambient Occlusion (occludes indirect GI inside pores, cracks, knots & grooves!)
      const hCenter = heights[y * size + x];
      const ringNear =
        (sampleH(x + 2, y) +
          sampleH(x - 2, y) +
          sampleH(x, y + 2) +
          sampleH(x, y - 2) +
          sampleH(x + 2, y + 2) +
          sampleH(x - 2, y - 2) +
          sampleH(x + 2, y - 2) +
          sampleH(x - 2, y + 2)) *
        0.125;
      const ringFar =
        (sampleH(x + 5, y) +
          sampleH(x - 5, y) +
          sampleH(x, y + 5) +
          sampleH(x, y - 5)) *
        0.25;
      const cavity = Math.max(0, ringNear - hCenter) * 1.45 + Math.max(0, ringFar - hCenter) * 1.05;
      const aoVal = clamp01(1.0 - cavity * 1.35 - (1 - hCenter) * 0.22);
      const aoByte = Math.round((0.32 + aoVal * 0.68) * 255);
      aoData[i4] = aoByte;
      aoData[i4 + 1] = aoByte;
      aoData[i4 + 2] = aoByte;
      aoData[i4 + 3] = 255;
    }
  }

  const mapTex = configureDataTexture(albedoData, size, THREE.SRGBColorSpace);
  const aoTex = configureDataTexture(aoData, size, THREE.NoColorSpace);
  aoTex.channel = 0; // Read primary UV0 natively across all geometries (Three.js r151+!)
  const aoIntensity = clamp01(0.18 + normalScaleAmt * 0.72);
  mapTex.userData.__aoMap = aoTex;
  mapTex.userData.__aoIntensity = aoIntensity;

  return {
    map: mapTex,
    normalMap: configureDataTexture(normalData, size, THREE.NoColorSpace),
    roughnessMap: configureDataTexture(roughData, size, THREE.NoColorSpace),
    aoMap: aoTex,
    aoIntensity,
    displacementMap: configureDataTexture(dispData, size, THREE.NoColorSpace),
    normalScale: new THREE.Vector2(normalScaleAmt, normalScaleAmt),
    clearcoatNormalScale: new THREE.Vector2(normalScaleAmt * 0.44, normalScaleAmt * 0.44),
  };
}

// ==================== BASE TEXTURE SYNTHESIZERS (CACHED ONCE) ====================

const baseCache = new Map<PBRMaterialKind, PBRTextureSet>();
const repeatCache = new Map<string, PBRTextureSet>();

function buildBasePBRSet(kind: PBRMaterialKind): PBRTextureSet {
  const existing = baseCache.get(kind);
  if (existing) return existing;

  let built: PBRTextureSet;

  switch (kind) {
    case "woodPlank": {
      // Domain-warped camp timber planks: organic growth rings, swirling procedural wood knots, fine pores & dust!
      const knots: Array<{ ku: number; kv: number; rx: number; ry: number }> = [
        { ku: 0.28, kv: 0.34, rx: 0.13, ry: 0.048 },
        { ku: 0.76, kv: 0.74, rx: 0.11, ry: 0.042 },
      ];
      built = synthesizePBRMaps(256, 2.85, 0.74, (u, v) => {
        // Compute grain deflection & heartwood darkening around seamless tileable wood knots
        let knotDeflect = 0;
        let knotCore = 0;
        for (const k of knots) {
          let du = u - k.ku;
          if (du > 0.5) du -= 1;
          if (du < -0.5) du += 1;
          let dv = v - k.kv;
          if (dv > 0.5) dv -= 1;
          if (dv < -0.5) dv += 1;
          const nd = Math.hypot(du / k.rx, dv / k.ry);
          knotDeflect += Math.exp(-nd * nd * 1.4) * 0.18 * (dv >= 0 ? 1 : -1);
          knotCore = Math.max(knotCore, Math.exp(-nd * nd * 3.8));
        }

        const warp = domainWarpFbm(u, v, 4, 3, 0.18, 11) * 0.16;
        const ringPhase = (v * 13 + warp * 7.5 + knotDeflect * 4.5) * Math.PI * 2;
        const ringRaw = Math.sin(ringPhase) * 0.5 + 0.5;
        const ring = Math.pow(ringRaw, 0.72);
        const streak = fbmPeriodic(u * 0.5, v * 3.5, 8, 3, 17);
        const pore = valueNoisePeriodic(u, v, 36, 23);
        const h = clamp01(ring * 0.44 + streak * 0.36 + pore * 0.14 - knotCore * 0.26);
        const shade = (0.76 + ring * 0.19 + streak * 0.12 - (1 - pore) * 0.04) * (1 - knotCore * 0.32);
        return {
          height: h,
          albedoR: clamp01(shade * (1.02 - knotCore * 0.05)),
          albedoG: clamp01(shade * (0.985 - knotCore * 0.11)),
          albedoB: clamp01(shade * (0.93 - knotCore * 0.16)),
          roughness: clamp01(0.84 - ring * 0.16 - streak * 0.08 + (1 - pore) * 0.05 + knotCore * 0.08),
        };
      });
      break;
    }

    case "mahogany": {
      // Domain-warped satin hand-rubbed vintage mahogany: rich ribbon figure & fine hardwood pores (zero corrugation!)
      built = synthesizePBRMaps(256, 0.96, 0.36, (u, v) => {
        const warp = domainWarpFbm(u, v, 4, 2, 0.16, 31);
        const ribbon = Math.sin((v * 7.5 + warp * 4.2) * Math.PI * 2) * 0.5 + 0.5;
        const fiber = fbmPeriodic(u * 0.25, v * 4.5, 8, 3, 37);
        const finePore = valueNoisePeriodic(u * 0.5, v * 4, 24, 41);
        const h = clamp01(ribbon * 0.34 + fiber * 0.52 + finePore * 0.14);
        const shade = 0.8 + ribbon * 0.13 + fiber * 0.11 - (1 - finePore) * 0.04;
        return {
          height: h,
          albedoR: clamp01(shade * 1.04),
          albedoG: clamp01(shade * 0.95),
          albedoB: clamp01(shade * 0.9),
          roughness: clamp01(0.36 + (1 - h) * 0.16),
        };
      });
      break;
    }

    case "canvas": {
      // Heavy-duty 18oz military cotton duck-cloth canvas (512x512): tight fine 1x1 plain-weave fibers,
      // organic linear cotton yarn slubs, sun-weathered patina & matte roughness (zero wicker blocks, zero moiré!)
      built = synthesizePBRMaps(512, 1.15, 0.34, (u, v) => {
        // Tight fine plain-weave warp & weft threads (4 texels/thread -> authentic woven cotton duck!)
        const freq = 128;
        const warpThread = 0.5 + 0.5 * Math.sin(u * freq * Math.PI * 2);
        const weftThread = 0.5 + 0.5 * Math.sin(v * freq * Math.PI * 2);
        const plainCrimp = Math.sin(u * freq * Math.PI) * Math.sin(v * freq * Math.PI);
        const plainWeave = clamp01(0.5 * (warpThread + weftThread) + 0.14 * plainCrimp);

        // Authentic organic woven cotton yarn slubs (subtle thickness/tone variations along warp & weft strands)
        const warpSlub =
          valueNoisePeriodic(u, 0.13, 64, 47) * 0.6 + valueNoisePeriodic(u, 0.57, 128, 49) * 0.4;
        const weftSlub =
          valueNoisePeriodic(0.31, v, 64, 53) * 0.6 + valueNoisePeriodic(0.73, v, 128, 55) * 0.4;
        const yarnSlub = (warpSlub + weftSlub) * 0.5;

        // Soft cotton micro-grain & weathered field patina
        const fiberGrain = fbmPeriodic(u, v, 28, 2, 57);
        const patina = domainWarpFbm(u, v, 3, 3, 0.24, 43);
        const wearMottle = fbmPeriodic(u, v, 9, 3, 51);
        const waterStreak = fbmPeriodic(u * 2, v * 0.5, 5, 2, 59);

        const h = clamp01(
          plainWeave * 0.2 + yarnSlub * 0.24 + fiberGrain * 0.14 + wearMottle * 0.18 + patina * 0.24,
        );
        const shade =
          0.81 +
          patina * 0.13 +
          wearMottle * 0.045 +
          waterStreak * 0.03 +
          (yarnSlub - 0.5) * 0.075 +
          (plainWeave - 0.5) * 0.035;
        return {
          height: h,
          albedoR: clamp01(shade * (0.99 + patina * 0.03)),
          albedoG: clamp01(shade * 1.01),
          albedoB: clamp01(shade * (0.955 - (1 - patina) * 0.02)),
          // Strictly matte woven cotton duck (0.84..0.96) — zero plastic/rubber speculars!
          roughness: clamp01(0.84 + (1 - plainWeave) * 0.05 + (1 - patina) * 0.07),
        };
      });
      break;
    }

    case "canvasPanel": {
      // Dedicated 512x512 UV-mapped Military GP Wall Tent Canvas Panel (use with repeat 1x1!):
      // Fine tight heavy-duty cotton duck-cloth weave + organic linear yarn slubs + wide flat-felled panel-join
      // seams + reinforced folded perimeter hems + crisp twin-row waxed double stitching & needle dimples +
      // stitched corner reinforcement patches + natural corner-tension puckers & field weathering!
      built = synthesizePBRMaps(512, 1.65, 0.48, (u, v) => {
        // 1. Fine tight 1x1 plain-weave military cotton duck fibers (zero coarse wicker checkerboard!)
        const freq = 160;
        const warpThread = 0.5 + 0.5 * Math.sin(u * freq * Math.PI * 2);
        const weftThread = 0.5 + 0.5 * Math.sin(v * freq * Math.PI * 2);
        const plainCrimp = Math.sin(u * freq * Math.PI) * Math.sin(v * freq * Math.PI);
        const weave = clamp01(0.5 * (warpThread + weftThread) + 0.14 * plainCrimp);

        // Authentic directional cotton yarn slubbing (subtle organic variations along individual warp/weft threads)
        const warpSlub =
          valueNoisePeriodic(u, 0.17, 72, 61) * 0.6 + valueNoisePeriodic(u, 0.63, 144, 63) * 0.4;
        const weftSlub =
          valueNoisePeriodic(0.29, v, 72, 67) * 0.6 + valueNoisePeriodic(0.79, v, 144, 69) * 0.4;
        const yarnSlub = (warpSlub + weftSlub) * 0.5;

        // 2. Organic sun-weathering patina, upper-edge fade, lower-hem field dust & subtle natural folds
        const patina = domainWarpFbm(u, v, 3, 3, 0.28, 71);
        const grain = fbmPeriodic(u, v, 20, 3, 73);
        const bayMask = Math.abs(Math.sin(u * 3.0 * Math.PI));
        const softFold = Math.sin((u * 3.5 + v * 2.1 + patina * 1.1) * Math.PI) * bayMask * 0.5;
        const bottomDust = clamp01((0.2 - v) / 0.2) * (0.42 + 0.58 * patina);
        const topSunFade = clamp01((v - 0.62) / 0.38) * (0.45 + 0.55 * patina);

        // 3. Reinforced folded perimeter hem binding along all 4 panel borders
        const edgeU = Math.min(u, 1 - u);
        const edgeV = Math.min(v, 1 - v);
        const edgeDist = Math.min(edgeU, edgeV);
        const isHem = edgeDist < 0.05;
        const hemStep = smoothstepVal(0.054, 0.042, edgeDist);
        const hemGroove = Math.exp(-Math.pow((edgeDist - 0.05) / 0.0042, 2));

        // 4. Two wide flat-felled sewn panel-join seams (u = 0.333 & u = 0.667 -> authentic 3-strip GP tent!)
        const seamDist = Math.min(Math.abs(u - 0.3333), Math.abs(u - 0.6667));
        const seamBand = smoothstepVal(0.022, 0.013, seamDist);
        const seamFoldCrease = Math.exp(-Math.pow((seamDist - 0.019) / 0.0034, 2));

        // 5. Reinforced corner gusset patches at all 4 pole corners + organic radial tension puckers!
        const cDist = Math.hypot(edgeU, edgeV);
        const cornerPatch = smoothstepVal(0.13, 0.112, cDist);
        const cornerEdgeGroove = Math.exp(-Math.pow((cDist - 0.12) / 0.0042, 2));
        const cornerAngle = Math.atan2(edgeV + 0.001, edgeU + 0.001);
        const cornerPucker =
          (Math.sin(cornerAngle * 7.0 + patina * 1.4) * 0.65 +
            Math.sin(cornerAngle * 13.0 - 0.8) * 0.35) *
          smoothstepVal(0.32, 0.08, cDist) *
          smoothstepVal(0.02, 0.09, cDist);

        // 6. Crisp twin-row double stitching (clearly readable heavy waxed thread dashes + dark needle dimples!)
        const evalDoubleStitch = (
          perpDist: number,
          alongCoord: number,
          rowA: number,
          rowB: number,
          dashFreq: number,
        ) => {
          const dRow = Math.min(Math.abs(perpDist - rowA), Math.abs(perpDist - rowB));
          const rowMask = Math.exp(-Math.pow(dRow / 0.0029, 2));
          if (rowMask < 0.02) return { thread: 0, hole: 0 };
          const phase = (alongCoord * dashFreq) % 1;
          const dash = phase < 0.62 ? Math.sin((phase / 0.62) * Math.PI) : 0;
          const hole = phase >= 0.62 && phase < 0.82 ? Math.sin(((phase - 0.62) / 0.2) * Math.PI) : 0;
          return { thread: rowMask * dash, hole: rowMask * hole };
        };

        // Twin parallel double-stitch rows along internal flat-felled panel seams (u = 0.333 & 0.667)
        const sJoin = evalDoubleStitch(seamDist, v, 0.0048, 0.0135, 54);
        // Twin parallel double-stitch rows along reinforced folded perimeter hems
        const sEdgeU = evalDoubleStitch(edgeU, v, 0.016, 0.036, 54);
        const sEdgeV = evalDoubleStitch(edgeV, u, 0.016, 0.036, 54);
        // Twin stitched arcs sealing the 4 reinforced corner patches
        const sCorner = evalDoubleStitch(cDist, cornerAngle / Math.PI, 0.104, 0.114, 20);

        const stitchThread = clamp01(Math.max(sJoin.thread, sEdgeU.thread, sEdgeV.thread, sCorner.thread));
        const stitchHole = clamp01(Math.max(sJoin.hole, sEdgeU.hole, sEdgeV.hole, sCorner.hole));

        // Layered fabric heightfield: crisp seams/hems/stitches/puckers over fine tight woven cotton grain!
        const extraThickness = Math.max(hemStep * 0.2, seamBand * 0.19, cornerPatch * 0.17);
        const grooves =
          hemGroove * 0.28 + seamFoldCrease * 0.3 + cornerEdgeGroove * 0.26 + stitchHole * 0.3;
        const h = clamp01(
          0.38 +
            weave * 0.11 +
            yarnSlub * 0.13 +
            grain * 0.08 +
            patina * 0.08 +
            softFold * 0.06 +
            cornerPucker * 0.09 +
            extraThickness -
            grooves +
            stitchThread * 0.26,
        );

        // Authentic heavy military duck-cloth albedo modulation (strictly preserves original sage-olive palette!)
        const reinforceDarken = (isHem ? 0.065 : 0) + seamBand * 0.06 + cornerPatch * 0.075;
        const grooveAO =
          hemGroove * 0.16 + seamFoldCrease * 0.18 + cornerEdgeGroove * 0.15 + stitchHole * 0.22;
        const shade =
          0.83 +
          patina * 0.11 +
          topSunFade * 0.045 +
          grain * 0.035 +
          (yarnSlub - 0.5) * 0.065 +
          (weave - 0.5) * 0.03 +
          softFold * 0.035 +
          cornerPucker * 0.055 -
          reinforceDarken -
          grooveAO;

        // Warm bleached-khaki heavy waxed military stitch thread clearly readable on close-ups & mid shots!
        let rCol = shade * (0.99 + patina * 0.025 + bottomDust * 0.045);
        let gCol = shade * (1.01 - bottomDust * 0.015);
        let bCol = shade * (0.955 - bottomDust * 0.05);

        if (stitchThread > 0.01) {
          const st = stitchThread * 0.88;
          rCol = rCol * (1 - st) + 0.96 * st;
          gCol = gCol * (1 - st) + 0.92 * st;
          bCol = bCol * (1 - st) + 0.77 * st;
        }

        // Strictly matte heavy military cotton duck roughness (0.84..0.96), slightly drier in lower dust,
        // subtly smoother along waxed thread stitches — zero plastic/rubber specular sheen!
        const rough = clamp01(
          0.84 +
            (1 - weave) * 0.04 +
            (1 - patina) * 0.06 +
            bottomDust * 0.045 -
            stitchThread * 0.14,
        );

        return {
          height: h,
          albedoR: clamp01(rCol),
          albedoG: clamp01(gCol),
          albedoB: clamp01(bCol),
          roughness: rough,
        };
      });
      break;
    }

    case "fabricFine": {
      // Vintage hand-dyed studio muslin backdrop, floor mat & pennant fabric: soft domain-warped cloud mottling (zero moiré!)
      built = synthesizePBRMaps(256, 0.78, 0.2, (u, v) => {
        const diag = Math.sin((u * 12 + v * 12) * Math.PI * 2) * 0.5 + 0.5;
        const cloudMottle = domainWarpFbm(u, v, 3, 3, 0.26, 61);
        const micro = fbmPeriodic(u, v, 14, 2, 67);
        const h = clamp01(diag * 0.05 + micro * 0.35 + cloudMottle * 0.6);
        const shade = 0.86 + cloudMottle * 0.14 + micro * 0.035;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade),
          albedoB: clamp01(shade * 1.01),
          roughness: clamp01(0.85 + (1 - h) * 0.11),
        };
      });
      break;
    }

    case "burlap": {
      // Coarse stitched jute burlap sandbags & twisted hemp rope fibers with organic straw flecks & dust shading
      built = synthesizePBRMaps(256, 3.7, 0.9, (u, v) => {
        const strandU = Math.sin(u * 26 * Math.PI * 2) * 0.5 + 0.5;
        const strandV = Math.sin(v * 26 * Math.PI * 2) * 0.5 + 0.5;
        const basket = Math.max(strandU * (1 - strandV * 0.38), strandV * (1 - strandU * 0.38));
        const fuzz = fbmPeriodic(u, v, 16, 3, 71);
        const dirt = domainWarpFbm(u, v, 4, 3, 0.2, 79);
        const strawFleck = valueNoisePeriodic(u, v, 32, 81) > 0.84 ? 0.09 : 0;
        const h = clamp01(basket * 0.68 + fuzz * 0.22 + dirt * 0.1);
        const shade = 0.74 + basket * 0.2 + dirt * 0.1 + strawFleck;
        return {
          height: h,
          albedoR: clamp01(shade * 1.02),
          albedoG: clamp01(shade * 0.99),
          albedoB: clamp01(shade * 0.92),
          roughness: clamp01(0.88 + (1 - basket) * 0.09),
        };
      });
      break;
    }

    case "leather": {
      // Authentic Voronoi cellular pebble-grain leather (stool upholstery & accordion camera bellows!)
      built = synthesizePBRMaps(256, 1.75, 0.52, (u, v) => {
        const cell = voronoiPeriodic(u, v, 24, 24, 83);
        // Smooth plump pebble dome separated by crisp darkened pore creases (`cell.edge`)!
        const poreCrease = clamp01(cell.edge * 3.8);
        const pebble = Math.pow(poreCrease, 0.55) * (0.85 + 0.15 * cell.cellId);
        const fold = domainWarpFbm(u, v, 5, 3, 0.18, 97);
        const h = clamp01(pebble * 0.68 + fold * 0.32);
        const shade = 0.84 + pebble * 0.13 + fold * 0.07;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade * 0.99),
          albedoB: clamp01(shade * 0.985),
          roughness: clamp01(0.28 + (1 - pebble) * 0.24 + (1 - fold) * 0.06),
        };
      });
      break;
    }

    case "brass": {
      // Silky satin-brushed vintage brass with domain-warped antique patina tarnish & subtle directional polish
      built = synthesizePBRMaps(256, 0.76, 0.26, (u, v) => {
        const brush = fbmPeriodic(u * 0.25, v * 3.5, 12, 3, 101);
        const patina = domainWarpFbm(u, v, 4, 3, 0.22, 107);
        const tarnishSpot = clamp01((0.36 - patina) * 2.5);
        const h = clamp01(brush * 0.56 + patina * 0.44);
        const shade = 0.88 + patina * 0.12 + brush * 0.04 - tarnishSpot * 0.14;
        return {
          height: h,
          albedoR: clamp01(shade * 1.01),
          albedoG: clamp01(shade * (0.99 - tarnishSpot * 0.04)),
          albedoB: clamp01(shade * (0.95 - tarnishSpot * 0.06)),
          roughness: clamp01(0.17 + (1 - brush) * 0.09 + tarnishSpot * 0.22),
        };
      });
      break;
    }

    case "knurledBrass": {
      // Precision diamond-knurled vintage brass with crisp dark crevice occlusion between machined pyramids!
      built = synthesizePBRMaps(256, 3.5, 0.94, (u, v) => {
        const diagA = Math.abs(Math.sin((u + v) * 20 * Math.PI));
        const diagB = Math.abs(Math.sin((u - v) * 20 * Math.PI));
        const diamond = Math.min(diagA, diagB);
        const patina = fbmPeriodic(u, v, 6, 2, 109);
        const h = clamp01(diamond * 0.85 + patina * 0.15);
        const shade = 0.74 + diamond * 0.28;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade * 0.985),
          albedoB: clamp01(shade * 0.94),
          roughness: clamp01(0.2 + (1 - diamond) * 0.32),
        };
      });
      break;
    }

    case "chrome": {
      // Smooth mirror-polished & spun chrome steel with subtle micro-brushed directional streaks
      built = synthesizePBRMaps(256, 0.34, 0.12, (u, v) => {
        const streak = fbmPeriodic(u * 0.25, v * 2.5, 8, 2, 113);
        const smudge = fbmPeriodic(u, v, 4, 2, 127);
        const h = streak * 0.55 + smudge * 0.45;
        const shade = 0.95 + h * 0.05;
        return {
          height: h,
          albedoR: shade,
          albedoG: shade,
          albedoB: shade,
          roughness: 0.09 + (1 - streak) * 0.06 + (1 - smudge) * 0.05,
        };
      });
      break;
    }

    case "castIron": {
      // Voronoi hammered forged cast iron & gunmetal brackets: real hammer-blow dimples + micro-pitting!
      built = synthesizePBRMaps(256, 3.2, 0.76, (u, v) => {
        const hammer = voronoiPeriodic(u, v, 14, 14, 131);
        const dimple = 1 - Math.pow(hammer.f1, 1.35);
        const pit = fbmPeriodic(u, v, 18, 3, 137);
        const scaleWear = domainWarpFbm(u, v, 5, 2, 0.2, 141);
        const h = clamp01(dimple * 0.44 + pit * 0.38 + scaleWear * 0.18);
        const shade = 0.78 + dimple * 0.14 + pit * 0.1 + hammer.edge * 0.06;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade),
          albedoB: clamp01(shade * 1.03),
          roughness: clamp01(0.4 + (1 - dimple) * 0.16 + (1 - pit) * 0.14),
        };
      });
      break;
    }

    case "enamel": {
      // Glossy retro baked enamel with subtle metallic pigment speckle & organic tonal depth
      built = synthesizePBRMaps(256, 1.25, 0.3, (u, v) => {
        const orangePeel = fbmPeriodic(u, v, 12, 2, 149);
        const tonal = domainWarpFbm(u, v, 4, 3, 0.22, 151);
        const microFlake = valueNoisePeriodic(u, v, 48, 155);
        const h = clamp01(orangePeel * 0.58 + tonal * 0.34 + microFlake * 0.08);
        const shade = 0.9 + tonal * 0.09 + microFlake * 0.04;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade),
          albedoB: clamp01(shade),
          roughness: clamp01(0.2 + (1 - tonal) * 0.16 + (1 - orangePeel) * 0.06),
        };
      });
      break;
    }

    case "rubber": {
      // Vulcanized matte rubber with molded pebble micro-stipple & light camp-dust scuffing
      built = synthesizePBRMaps(256, 2.35, 0.5, (u, v) => {
        const cell = voronoiPeriodic(u, v, 28, 28, 157);
        const stipple = clamp01(cell.edge * 3.0);
        const scuff = domainWarpFbm(u, v, 6, 3, 0.2, 161);
        const h = clamp01(stipple * 0.56 + scuff * 0.44);
        const shade = 0.84 + stipple * 0.1 + scuff * 0.09;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade),
          albedoB: clamp01(shade * 1.01),
          roughness: clamp01(0.76 + (1 - stipple) * 0.18),
        };
      });
      break;
    }

    case "glassSubtle": {
      // Ultra-subtle vintage blown-glass & silvered mirror micro-ripple
      built = synthesizePBRMaps(256, 0.28, 0.06, (u, v) => {
        const ripple = fbmPeriodic(u, v, 4, 2, 165);
        return {
          height: ripple,
          albedoR: 0.985 + ripple * 0.015,
          albedoG: 0.99 + ripple * 0.01,
          albedoB: 1.0,
          roughness: 0.05 + ripple * 0.04,
        };
      });
      break;
    }

    case "alpineRock": {
      // Voronoi crystalline alpine granite (quartz/feldspar/biotite mica mineral grains!) + strata veins & sage lichen!
      built = synthesizePBRMaps(256, 3.6, 0.9, (u, v) => {
        const grain = voronoiPeriodic(u, v, 18, 18, 169);
        const strata = domainWarpFbm(u * 0.5, v * 2.0, 6, 4, 0.25, 163);
        const crack = Math.pow(clamp01(Math.abs(domainWarpFbm(u, v, 6, 3, 0.22, 167) - 0.5) * 2.4), 0.72);
        const grit = valueNoisePeriodic(u, v, 36, 173);

        // Realistic mineral crystal speckling: dark mica flecks (<0.18), pale quartz crystals (>0.82)
        const mineralTint = grain.cellId < 0.18 ? -0.14 : grain.cellId > 0.82 ? 0.1 : (grain.cellId - 0.5) * 0.08;
        const lichen = clamp01((domainWarpFbm(u, v, 5, 2, 0.25, 177) - 0.66) * 3.8);

        const h = clamp01(strata * 0.44 + crack * 0.32 + clamp01(grain.edge * 2.4) * 0.14 + grit * 0.1);
        const baseShade = 0.76 + strata * 0.16 + crack * 0.11 + mineralTint;
        return {
          height: h,
          albedoR: clamp01(baseShade * (1 - lichen * 0.08)),
          albedoG: clamp01(baseShade * (1 + lichen * 0.08)),
          albedoB: clamp01(baseShade * (1.02 - lichen * 0.14)),
          roughness: clamp01(0.74 + (1 - crack) * 0.15 + grit * 0.07 + lichen * 0.06),
        };
      });
      break;
    }

    case "concrete": {
      // Voronoi mineral-aggregate poured concrete plinth with air-void pits & weathered staining
      built = synthesizePBRMaps(256, 2.95, 0.78, (u, v) => {
        const agg = voronoiPeriodic(u, v, 20, 20, 179);
        const stain = domainWarpFbm(u, v, 4, 3, 0.24, 181);
        const pit = valueNoisePeriodic(u, v, 36, 191) < 0.14 ? -0.18 : 0;
        const pebbleBright = (agg.cellId - 0.5) * 0.12;
        const h = clamp01(0.5 + clamp01(agg.edge * 2.2) * 0.25 + (stain - 0.5) * 0.25 + pit);
        const shade = 0.8 + stain * 0.14 + pebbleBright + pit * 0.5;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade),
          albedoB: clamp01(shade * 0.99),
          roughness: clamp01(0.84 + (1 - clamp01(agg.edge * 2.2)) * 0.12),
        };
      });
      break;
    }

    case "pineBark": {
      // Anisotropically stretched Voronoi bark plates + deep dark vertical fissures, warm amber inner bark & moss specks!
      built = synthesizePBRMaps(256, 4.0, 0.98, (u, v) => {
        const plates = voronoiPeriodic(u, v, 12, 4, 197);
        const fissure = clamp01(plates.edge * 3.6);
        const ridge = Math.sin((u * 13 + domainWarpFbm(u, v, 4, 2, 0.18, 199) * 3.2) * Math.PI * 2) * 0.5 + 0.5;
        const moss = clamp01((domainWarpFbm(u, v, 6, 2, 0.24, 203) - 0.69) * 4.0) * fissure;
        const h = clamp01(fissure * 0.56 + ridge * 0.34 + plates.cellId * 0.1);
        const shade = 0.64 + fissure * 0.26 + ridge * 0.14 + (plates.cellId - 0.5) * 0.08;
        return {
          height: h,
          albedoR: clamp01(shade * (1.03 - moss * 0.18)),
          albedoG: clamp01(shade * (0.97 + moss * 0.14)),
          albedoB: clamp01(shade * (0.9 - moss * 0.16)),
          roughness: clamp01(0.84 + (1 - h) * 0.13),
        };
      });
      break;
    }

    case "pineFoliage": {
      // Voronoi multi-leaf cluster shading & organic dappled alpine bush texture
      built = synthesizePBRMaps(256, 3.0, 0.78, (u, v) => {
        const cell = voronoiPeriodic(u, v, 14, 14, 211);
        const cluster = domainWarpFbm(u, v, 8, 3, 0.2, 223);
        const leafCrown = clamp01(cell.edge * 2.8);
        const h = clamp01(leafCrown * 0.54 + cluster * 0.46);
        const shade = 0.8 + leafCrown * 0.12 + cluster * 0.1 + (cell.cellId - 0.5) * 0.09;
        return {
          height: h,
          albedoR: clamp01(shade * 0.97),
          albedoG: clamp01(shade * 1.03),
          albedoB: clamp01(shade * 0.94),
          roughness: clamp01(0.6 + (1 - leafCrown) * 0.22 + (1 - cluster) * 0.06),
        };
      });
      break;
    }

    case "treeLeaf": {
      // Botanical detailed leaf PBR texture: tapered central midrib, 7 pairs of curving pinnate lateral veins,
      // puffed inter-vein lamina cells & rich sunlit chlorophyll texture (aligned to u=length, v=width!)
      built = synthesizePBRMaps(256, 2.85, 0.84, (u, v) => {
        const distMid = Math.abs(v - 0.5) * 2;
        const midWidth = 0.065 * (1 - u * 0.72) + 0.013;
        const midrib = Math.exp(-Math.pow(distMid / midWidth, 2));

        const veinPhase = u * 7.2 - Math.pow(distMid, 0.86) * 2.05;
        const sinV = Math.sin(veinPhase * Math.PI);
        const lateralVein = Math.pow(1 - Math.abs(sinV), 8.2) * (1 - distMid * 0.3) * (0.35 + 0.65 * Math.sin(u * Math.PI));

        const interVeinPillow = sinV * sinV * 0.15 * (1 - midrib) * (1 - distMid * 0.35);
        const cells = fbmPeriodic(u * 2, v * 2, 14, 3, 271);
        const veinlet = Math.pow(1 - Math.abs(fbmPeriodic(u * 3, v * 3, 20, 2, 277) * 2 - 1), 3.0) * 0.12;

        const h = clamp01(0.26 + midrib * 0.5 + lateralVein * 0.3 + interVeinPillow + cells * 0.12 + veinlet);
        const veinBright = clamp01(midrib * 0.92 + lateralVein * 0.62);
        const edgeDeep = distMid * distMid * 0.11;
        const baseShade = 0.86 + cells * 0.14 - edgeDeep;

        return {
          height: h,
          albedoR: clamp01(baseShade * (0.98 + veinBright * 0.2)),
          albedoG: clamp01(baseShade * (1.02 + veinBright * 0.17)),
          albedoB: clamp01(baseShade * (0.93 - veinBright * 0.1)),
          roughness: clamp01(0.34 + veinBright * 0.24 + (1 - cells) * 0.12),
        };
      });
      break;
    }

    case "grassBlade": {
      // Crisp parallel longitudinal monocot grass-blade veins & waxy silica cuticle sheen (u=length, v=width)
      built = synthesizePBRMaps(256, 2.5, 0.74, (u, v) => {
        const distMid = Math.abs(v - 0.5) * 2;
        const centralKeel = Math.exp(-Math.pow(distMid / 0.14, 2));
        const parallelRibs = Math.sin(v * 14 * Math.PI * 2) * 0.5 + 0.5;
        const cells = fbmPeriodic(u * 2, v * 4, 16, 2, 281);
        const h = clamp01(0.26 + centralKeel * 0.38 + parallelRibs * 0.26 + cells * 0.1);
        const shade = 0.87 + centralKeel * 0.1 + parallelRibs * 0.05;
        return {
          height: h,
          albedoR: clamp01(shade * (0.99 + centralKeel * 0.04)),
          albedoG: clamp01(shade * 1.03),
          albedoB: clamp01(shade * 0.94),
          roughness: clamp01(0.36 + (1 - parallelRibs) * 0.18 + (1 - u) * 0.1),
        };
      });
      break;
    }

    case "flowerPetal": {
      // Silky radial botanical petal striations, soft throat warmth & velvety micro-papillae sheen
      built = synthesizePBRMaps(256, 1.95, 0.58, (u, v) => {
        const radialVeins = Math.sin((v * 11 + Math.sin(u * Math.PI) * 0.4) * Math.PI * 2) * 0.5 + 0.5;
        const centerFold = Math.exp(-Math.pow((Math.abs(v - 0.5) * 2) / 0.18, 2));
        const velvet = fbmPeriodic(u * 2, v * 2, 18, 2, 293);
        const h = clamp01(0.3 + radialVeins * 0.36 + centerFold * 0.2 + velvet * 0.14);
        const shade = 0.91 + radialVeins * 0.06 + centerFold * 0.04;
        return {
          height: h,
          albedoR: clamp01(shade),
          albedoG: clamp01(shade),
          albedoB: clamp01(shade),
          roughness: clamp01(0.42 + (1 - velvet) * 0.18),
        };
      });
      break;
    }

    case "grassMeadow": {
      // Rich domain-warped sunlit alpine meadow turf: organic emerald & warm clover patches, swirling turf blades & fine soil dappling!
      built = synthesizePBRMaps(256, 2.75, 0.68, (u, v) => {
        const turfPatch = domainWarpFbm(u, v, 3, 3, 0.28, 233);
        const cloverCluster = voronoiPeriodic(u, v, 14, 14, 239);
        const blades = fbmPeriodic(u * 2, v * 2, 18, 3, 229);
        const microBlade = valueNoisePeriodic(u, v, 44, 241);
        const warmEarth = clamp01((0.32 - turfPatch) * 2.8) * (1 - blades) * 0.45;
        const sunPatch = clamp01((turfPatch - 0.55) * 2.2);

        const h = clamp01(blades * 0.54 + microBlade * 0.2 + turfPatch * 0.16 + clamp01(cloverCluster.edge * 2.2) * 0.1);
        const shade = 0.78 + turfPatch * 0.15 + blades * 0.11 + (cloverCluster.cellId - 0.5) * 0.07;
        return {
          height: h,
          albedoR: clamp01(shade * (0.95 + sunPatch * 0.1 + warmEarth * 0.22)),
          albedoG: clamp01(shade * (1.03 + sunPatch * 0.04 - warmEarth * 0.14)),
          albedoB: clamp01(shade * (0.9 - warmEarth * 0.16)),
          roughness: clamp01(0.76 + (1 - blades) * 0.15 + warmEarth * 0.08),
        };
      });
      break;
    }

    case "featherVane": {
      // Anatomical diagonal avian feather barbs & micro-barbules radiating outward from central rachis (v = 0.5)!
      built = synthesizePBRMaps(256, 1.95, 0.58, (u, v) => {
        const distFromShaft = Math.abs(v - 0.5) * 2;
        const barbPhase = u * 44 - distFromShaft * 15;
        const primaryBarb = Math.sin(barbPhase * Math.PI * 2) * 0.5 + 0.5;
        const fineBarbule = Math.sin((u * 128 + distFromShaft * 26) * Math.PI * 2) * 0.5 + 0.5;
        const bundle = fbmPeriodic(u * 2, distFromShaft * 0.5, 8, 2, 251);
        const h = primaryBarb * 0.58 + fineBarbule * 0.18 + bundle * 0.24;
        const shade = 0.89 + primaryBarb * 0.09 + bundle * 0.03;
        return {
          height: h,
          albedoR: clamp01(shade * (0.97 + primaryBarb * 0.03)),
          albedoG: clamp01(shade * (0.985 + primaryBarb * 0.015)),
          albedoB: clamp01(shade * 1.01),
          roughness: clamp01(0.36 + (1 - primaryBarb) * 0.2 + (1 - u) * 0.14),
        };
      });
      break;
    }

    case "alpineMountain": {
      // Dedicated 512x512 ridged-multifractal alpine mountain displacement + geological rock strata & snow-drift albedo!
      const smooth01 = (edge0: number, edge1: number, x: number) => {
        const t = clamp01((x - edge0) / (edge1 - edge0));
        return t * t * (3 - 2 * t);
      };
      built = synthesizePBRMaps(512, 4.5, 1.18, (u, v) => {
        const n1 = fbmPeriodic(u, v, 6, 4, 307);
        const ridge1 = Math.pow(1 - Math.abs(n1 * 2 - 1), 1.65);

        const n2 = fbmPeriodic(u + v * 0.35, v, 12, 3, 313);
        const ridge2 = Math.pow(1 - Math.abs(n2 * 2 - 1), 1.4);

        const strata = Math.sin((v * 11 + n1 * 1.8) * Math.PI * 2) * 0.5 + 0.5;
        const ledgeStep = Math.pow(strata, 0.65);

        const crag = fbmPeriodic(u, v, 24, 3, 331);
        const mineral = valueNoisePeriodic(u, v, 48, 337);

        const rawH = clamp01(ridge1 * 0.44 + ridge2 * 0.24 + ledgeStep * 0.18 + crag * 0.14);
        const vertMask = smooth01(0.0, 0.08, v) * smooth01(1.0, 0.87, v);
        const dispH = 0.5 + (rawH - 0.5) * vertMask;

        const snowCapSoft = smooth01(0.64, 0.78, v);
        const strataTint = (ledgeStep - 0.5) * 0.12 + (mineral - 0.5) * 0.05;
        const cavityAO = 0.72 + rawH * 0.3 + strataTint;
        const shade = cavityAO * (1 - snowCapSoft * 0.42) + snowCapSoft * 0.42 * (0.93 + rawH * 0.09);

        return {
          height: dispH,
          albedoR: clamp01(shade * (0.96 + snowCapSoft * 0.04)),
          albedoG: clamp01(shade * (0.985 + snowCapSoft * 0.015)),
          albedoB: clamp01(shade * 1.03),
          roughness: clamp01(0.72 + (1 - rawH) * 0.22 - snowCapSoft * 0.07),
        };
      });
      break;
    }
  }

  baseCache.set(kind, built);
  return built;
}

/**
 * Returns a cached PBR texture set for `kind` with exact tile repeat `(rx, ry)`.
 * Cloned repeat variants share the underlying pixel buffer with zero extra CPU generation.
 */
export function getPBRTextures(kind: PBRMaterialKind, rx = 1, ry = 1): PBRTextureSet {
  const key = `${kind}_${Math.round(rx * 100)}_${Math.round(ry * 100)}`;
  const cached = repeatCache.get(key);
  if (cached) return cached;

  const base = buildBasePBRSet(kind);
  if (Math.abs(rx - 1) < 0.001 && Math.abs(ry - 1) < 0.001) {
    repeatCache.set(key, base);
    return base;
  }

  const cloneWithRepeat = (src: THREE.DataTexture): THREE.DataTexture => {
    const tex = src.clone();
    tex.repeat.set(rx, ry);
    tex.needsUpdate = true;
    return tex;
  };

  const mapClone = cloneWithRepeat(base.map);
  const aoClone = cloneWithRepeat(base.aoMap);
  aoClone.channel = 0;
  mapClone.userData.__aoMap = aoClone;
  mapClone.userData.__aoIntensity = base.aoIntensity;

  const variant: PBRTextureSet = {
    map: mapClone,
    normalMap: cloneWithRepeat(base.normalMap),
    roughnessMap: cloneWithRepeat(base.roughnessMap),
    aoMap: aoClone,
    aoIntensity: base.aoIntensity,
    displacementMap: cloneWithRepeat(base.displacementMap),
    normalScale: base.normalScale,
    clearcoatNormalScale: base.clearcoatNormalScale,
  };
  repeatCache.set(key, variant);
  return variant;
}

/**
 * Sunny Alpine Camp Image-Based Lighting (PMREM Environment Map).
 * Mount inside `<ThreeCanvas>` so all PBR metallic, clearcoat, enamel, leather, and glass
 * surfaces reflect bright alpine sky, warm golden sun, and sunlit meadow bounce!
 * Completely ignores unlit `meshBasicMaterial` (so 2D characters stay 100% untouched).
 */
export const CampPBREnvironment: React.FC<{ intensity?: number }> = ({ intensity = 0.72 }) => {
  const { gl, scene } = useThree();

  useLayoutEffect(() => {
    const w = 512;
    const h = 256;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      // Equirectangular sunny sky-to-meadow dome with neutral silver-warm horizon band
      // so vertical chrome cylinders & silvered mirror glass reflect crisp bright sky/sun without green cast!
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0.0, "#5AA4EC");
      skyGrad.addColorStop(0.24, "#94CEFC");
      skyGrad.addColorStop(0.42, "#DCEEFF");
      skyGrad.addColorStop(0.5, "#FFF9EE");
      skyGrad.addColorStop(0.58, "#D4DCE2");
      skyGrad.addColorStop(0.68, "#94AE86");
      skyGrad.addColorStop(0.84, "#678A58");
      skyGrad.addColorStop(1.0, "#46633C");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Soft sunlit cumulus cloud bands across upper sky for realistic chrome/glass reflections
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      const clouds: Array<[number, number, number, number]> = [
        [80, 68, 66, 18],
        [210, 56, 78, 20],
        [350, 74, 72, 16],
        [455, 62, 62, 17],
      ];
      for (const [cx, cy, rx, ry] of clouds) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bright warm golden sun specular hotspot aligned with directional sunlight (-10, 15, 11)
      const sunX = w * 0.36;
      const sunY = h * 0.24;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 54);
      sunGrad.addColorStop(0.0, "rgba(255, 253, 240, 1.0)");
      sunGrad.addColorStop(0.22, "rgba(255, 244, 200, 0.95)");
      sunGrad.addColorStop(0.55, "rgba(255, 236, 185, 0.35)");
      sunGrad.addColorStop(1.0, "rgba(255, 236, 185, 0.0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(sunX - 56, sunY - 56, 112, 112);

      // Secondary cool sky fill highlight on opposite azimuth
      const rimX = w * 0.84;
      const rimY = h * 0.32;
      const rimGrad = ctx.createRadialGradient(rimX, rimY, 4, rimX, rimY, 64);
      rimGrad.addColorStop(0.0, "rgba(210, 238, 255, 0.65)");
      rimGrad.addColorStop(1.0, "rgba(210, 238, 255, 0.0)");
      ctx.fillStyle = rimGrad;
      ctx.fillRect(rimX - 66, rimY - 66, 132, 132);
    }

    const envTex = new THREE.CanvasTexture(canvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    envTex.needsUpdate = true;

    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const pmremRT = pmrem.fromEquirectangular(envTex);

    const prevEnv = scene.environment;
    const prevIntensity = scene.environmentIntensity;
    scene.environment = pmremRT.texture;
    scene.environmentIntensity = intensity;

    return () => {
      scene.environment = prevEnv;
      scene.environmentIntensity = prevIntensity;
      pmremRT.dispose();
      pmrem.dispose();
      envTex.dispose();
    };
  }, [gl, scene, intensity]);

  return null;
};
