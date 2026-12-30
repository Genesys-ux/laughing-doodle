import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { GOLDEN_HOUR_SUN_POS } from "./GoldenHourSkyAndClouds";

/**
 * 3-LAYER DISTANT ALPINE MOUNTAIN RIDGES + WARM GOLDEN HOUR VALLEY MIST BAND:
 *
 * Replaces oversized close-up cones (`r = 36m`) with 3 continuous, sculpted 360° overlapping alpine ridge
 * ranges pushed far back (`108m`, `158m`, `222m`) so they genuinely shrink in perspective and read as
 * vast distant mountain ranges:
 *
 * - **Layer 1 (`R = 108m`, Near-Mid Alpine Ridge):** Soft low-contrast muted dusty slate-blue ridges with
 *   subtle alpenglow upper ridge highlights; varied multi-peak skyline with deep interlocking valleys so
 *   farther ridge layers peek clearly behind it.
 * - **Layer 2 (`R = 158m`, Mid-Far Overlapping Ridge):** Smaller apparent scale, paler, cooler lavender-blue
 *   & softer contrast, rising gracefully behind Layer 1's alpine passes.
 * - **Layer 3 (`R = 222m`, Far Horizon Silhouette Range):** Smallest on screen, palest & bluest ethereal
 *   horizon silhouette fading gently into atmospheric distance.
 * - **Valley Mist Band (`R = 46m` & `R = 84m`):** Two layered translucent Golden Hour valley haze bands
 *   sitting strictly BETWEEN the outer treeline (`26m`) and the mountain bases (`108m`), matched 1:1
 *   to the azimuth-aware warm Golden Hour horizon sky color in `GoldenHourSkyAndClouds.tsx` with ZERO
 *   washout on the booth, characters, grass, or foreground trees!
 */

// ==================== DETERMINISTIC PERIODIC 1D/2D RIDGE NOISE (ZERO SEAMS IN 360°) ====================

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

// Seamless circular 1D ridged multifractal evaluated on unit circle (cos a, sin a) -> 100% seam-free in 360°!
function circularRidgedFbm(angle: number, freq: number, octaves: number, seedX: number, seedZ: number): number {
  const cx = Math.cos(angle);
  const sz = Math.sin(angle);
  let sum = 0;
  let amp = 0.54;
  let norm = 0;
  let f = freq;
  for (let i = 0; i < octaves; i++) {
    const n = noise2(cx * f + seedX + i * 4.3, sz * f + seedZ - i * 3.1);
    // Sharp-crested alpine ridge fold (0 in valley -> 1 along triangular peak crest)
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += ridge * ridge * amp;
    norm += amp;
    f *= 2.08;
    amp *= 0.48;
  }
  return sum / norm;
}

function circularSmoothFbm(angle: number, freq: number, octaves: number, seedX: number, seedZ: number): number {
  const cx = Math.cos(angle);
  const sz = Math.sin(angle);
  let sum = 0;
  let amp = 0.56;
  let norm = 0;
  let f = freq;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(cx * f + seedX + i * 7.1, sz * f + seedZ + i * 5.3) * amp;
    norm += amp;
    f *= 2.02;
    amp *= 0.46;
  }
  return sum / norm;
}

function angularDist(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

type RidgeLayerSpec = {
  radius: number;
  baseDepthSpread: number;
  baseY: number;
  minCrestY: number;
  maxCrestY: number;
  freqMacro: number;
  freqPeak: number;
  seedX: number;
  seedZ: number;
  /** Gentle alpine horizon scale-down across the high-camera wide reveal sector (azimuth ≈ -2.85 rad) so peaks stay 8-10% below top edge */
  wideSectorScale: number;
  /** Scenic pass opening cleanly beneath the top-right 00:00.0 Timer UI (azimuth ≈ -3.05 rad / -175°) */
  timerSaddleDip: number;
  /** Optional sculpted peak accent azimuth & strength so overlapping peaks stagger cleanly left-to-right! */
  accentPeaks: Array<{ az: number; width: number; boost: number }>;
};

/**
 * Builds a seamless 360° continuous sculpted alpine ridge range geometry (front-facing eroded slopes
 * sloping gently down from jagged mountain crests to broad valley foothill aprons — zero cones!).
 */
function buildContinuousAlpineRidgeGeo(spec: RidgeLayerSpec): THREE.BufferGeometry {
  const radialSegs = 220;
  const heightSegs = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ir = 0; ir <= radialSegs; ir++) {
    // Wrap exactly at ir === radialSegs so positions & seam stay watertight
    const u = ir / radialSegs;
    const angle = (ir === radialSegs ? 0 : u) * Math.PI * 2;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    // Broad massif waves + distinct crisp alpine peaks & deep interlocking passes!
    const massif = circularSmoothFbm(angle, spec.freqMacro, 2, spec.seedX, spec.seedZ);
    const peaks = circularRidgedFbm(angle, spec.freqPeak, 4, spec.seedX + 19.4, spec.seedZ - 11.7);
    const rawH = massif * 0.36 + peaks * 0.64;
    // Shape contrast so valleys carve cleanly down revealing farther overlapping ridge layers behind!
    let shapedH = Math.pow(Math.max(0, Math.min(1, (rawH - 0.14) / 0.76)), 1.18);

    // Apply optional staggered alpine summit peaks for picturesque multi-layer overlap
    for (const pk of spec.accentPeaks) {
      const dp = angularDist(angle, pk.az);
      if (dp < pk.width) {
        const k = Math.cos((dp / pk.width) * Math.PI * 0.5);
        shapedH = Math.min(1.0, shapedH + pk.boost * k * k);
      }
    }

    // Smoothly keep the high-elevation wide-reveal horizon sector (f_1945 looking toward -2.80 rad)
    // comfortably below the top edge (~8-10% headroom!) while letting lower ground shots (f_0, f_154) rise nicely above the trees!
    const dWide = angularDist(angle, -2.84);
    let sectorMult = 1.0;
    if (dWide < 0.42) {
      const kw = Math.cos((dWide / 0.42) * Math.PI * 0.5);
      sectorMult = 1.0 - (1.0 - spec.wideSectorScale) * kw * kw;
    }

    // Open a clean alpine valley saddle directly beneath the top-right 00:00.0 Timer UI (azimuth ≈ -3.05 rad / -175°)!
    const dTimer = angularDist(angle, -3.06);
    if (dTimer < 0.24) {
      const kt = Math.cos((dTimer / 0.24) * Math.PI * 0.5);
      shapedH *= 1.0 - spec.timerSaddleDip * kt * kt;
    }

    const crestY = (spec.minCrestY + shapedH * (spec.maxCrestY - spec.minCrestY)) * sectorMult;
    // Subtle natural radius meandering so the ridge curves organically in 3D depth
    const crestRadiusOffset = (circularSmoothFbm(angle, 2.4, 2, spec.seedX - 8.2, spec.seedZ + 6.5) - 0.5) * 9.0;

    for (let ih = 0; ih <= heightSegs; ih++) {
      const v = ih / heightSegs; // 0 = broad misty valley base -> 1 = alpine skyline crest
      // Concave glacial mountain flank profile (gentle foothill skirt rising steeper toward peak crest)
      const yProfile = Math.pow(v, 0.85);
      const y = spec.baseY + (crestY - spec.baseY) * yProfile;

      // Subtle eroded mountain ridge spurs & soft glacial buttress flutes (broad & distant — zero close-up grit!)
      const spurNoise = circularRidgedFbm(
        angle + (1 - v) * 0.035,
        spec.freqPeak * 1.4,
        2,
        spec.seedX + 41.2,
        spec.seedZ + 23.8,
      );
      const spurDepth = (spurNoise - 0.5) * spec.baseDepthSpread * 0.26 * Math.sin(v * Math.PI);

      // Base spreads inward toward valley floor; crest pulls back smoothly to `spec.radius`
      const rAtV = spec.radius + crestRadiusOffset - (1 - v) * spec.baseDepthSpread - spurDepth;

      positions.push(sinA * rAtV, y, cosA * rAtV);
      uvs.push(u, v);
    }
  }

  const rowStride = heightSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ih = 0; ih < heightSegs; ih++) {
      const a = ir * rowStride + ih;
      const b = a + 1;
      const c = (ir + 1) * rowStride + ih;
      const d = c + 1;
      // Winding facing INWARD toward the camp origin (0, 0, 0)!
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Softly blend normals upward & radially inward to reduce harsh close-up facet contrast on distant ranges!
  const norm = geo.attributes.normal;
  const vPos = geo.attributes.position;
  for (let i = 0; i < norm.count; i++) {
    const px = vPos.getX(i);
    const pz = vPos.getZ(i);
    const r = Math.hypot(px, pz) || 1;
    const inX = -px / r;
    const inZ = -pz / r;
    const nx = norm.getX(i) * 0.65 + inX * 0.26;
    const ny = norm.getY(i) * 0.65 + 0.24;
    const nz = norm.getZ(i) * 0.65 + inZ * 0.26;
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i, nx / len, ny / len, nz / len);
  }
  // Weld periodic seam normals cleanly at ir === 0 and ir === radialSegs
  for (let ih = 0; ih <= heightSegs; ih++) {
    const i0 = ih;
    const iLast = radialSegs * rowStride + ih;
    const nx = norm.getX(i0) + norm.getX(iLast);
    const ny = norm.getY(i0) + norm.getY(iLast);
    const nz = norm.getZ(i0) + norm.getZ(iLast);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(iLast, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;

  return geo;
}

// ==================== SHARED GOLDEN HOUR HORIZON HAZE COLOR (MATCHED 1:1 TO REAL SKY!) ====================
const SHARED_GOLDEN_HORIZON_GLSL = /* glsl */ `
vec3 evalGoldenHorizonHaze(vec3 dir, vec3 sunDir) {
  float cosSun = dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z)));
  float sunAlign = clamp(cosSun * 0.5 + 0.5, 0.0, 1.0);

  // Matches GoldenHourSkyAndClouds.tsx warm Golden Hour horizon colors (linear HDR!)
  vec3 colGoldHorizon = vec3(1.16, 0.61, 0.28);
  vec3 colAntiHorizon = vec3(0.84, 0.50, 0.42);
  vec3 horizonCol = mix(colAntiHorizon, colGoldHorizon, pow(max(0.0001, sunAlign), 1.3));

  float sunBloom = pow(max(0.0001, dot(dir, sunDir)), 4.0) * 0.30;
  return horizonCol + vec3(1.22, 0.65, 0.26) * sunBloom;
}
`;

// ==================== DISTANT ALPINE RIDGE ATMOSPHERIC SHADER (LOW-CONTRAST, PALER/BLUER BY DEPTH) ====================
const DISTANT_RIDGE_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vHeightNorm;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vHeightNorm = uv.y;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const DISTANT_RIDGE_FRAG = /* glsl */ `
  precision highp float;

  uniform vec3 uSunDir;
  uniform vec3 uShadowCol;
  uniform vec3 uLitCol;
  uniform vec3 uSnowCol;
  uniform vec3 uAerialBlue;
  uniform float uShadeContrast;
  uniform float uSnowAmount;
  uniform float uAerialMix;
  uniform float uMistHeight;
  uniform float uMistStrength;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vHeightNorm;

  ${SHARED_GOLDEN_HORIZON_GLSL}

  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 sunDir = normalize(uSunDir);
    vec3 viewDir = normalize(vWorldPos - cameraPosition);

    // Ultra-soft low-contrast distant slope shading (zero close-up rock crunch or harsh dark shadows!)
    float ndl = dot(n, sunDir) * 0.5 + 0.5;
    float softLit = smoothstep(0.16, 0.88, ndl);
    float litFactor = mix(0.42, softLit, uShadeContrast);

    vec3 rockCol = mix(uShadowCol, uLitCol, litFactor);

    // Subtle soft distant snow-dusted upper creases & sunlit alpenglow crests (fading cleanly on farther layers!)
    float upSlope = smoothstep(0.32, 0.72, n.y);
    float snowMask = smoothstep(0.64, 0.94, vHeightNorm + upSlope * 0.12) * uSnowAmount;
    vec3 snowTint = mix(uShadowCol * 1.15 + vec3(0.06, 0.09, 0.16), uSnowCol, 0.30 + 0.70 * litFactor);
    vec3 col = mix(rockCol, snowTint, snowMask);

    // Progressive cool blue-lavender Rayleigh atmospheric scattering (makes Layer 2 & 3 distinctly paler & bluer!)
    col = mix(col, uAerialBlue, uAerialMix);

    // Dissolve ONLY the lower mountain bases smoothly into the warm Golden Hour horizon mist
    // so upper overlapping blue-lavender ridge crests stay crisp, distinct & readable against the warm sky!
    vec3 horizonHaze = evalGoldenHorizonHaze(viewDir, sunDir);
    float altAboveFloor = max(0.0, vWorldPos.y + 0.4);
    float baseMist = exp(-altAboveFloor / max(1.0, uMistHeight)) * uMistStrength;
    baseMist = clamp(baseMist, 0.0, 0.92);
    col = mix(col, horizonHaze, baseMist);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ==================== VOLUMETRIC VALLEY MIST BAND SHADER (BETWEEN TREELINE 26m & MOUNTAINS 108m!) ====================
const VALLEY_MIST_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const VALLEY_MIST_FRAG = /* glsl */ `
  precision highp float;

  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uMistTopY;
  uniform float uSeed;

  varying vec3 vWorldPos;
  varying vec2 vUv;

  ${SHARED_GOLDEN_HORIZON_GLSL}

  float mHash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float mNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
      mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec3 viewDir = normalize(vWorldPos - cameraPosition);
    vec3 sunDir = normalize(uSunDir);

    // Seamless periodic azimuth wispy mist stratification (slowly drifting deterministically with Remotion uTime)
    float ang = atan(vWorldPos.x, vWorldPos.z);
    vec2 circ = vec2(cos(ang), sin(ang));
    float wisp1 = mNoise(circ * 3.4 + vec2(uTime * 0.015 + uSeed, vWorldPos.y * 0.16));
    float wisp2 = mNoise(circ * 7.8 - vec2(uTime * 0.022, vWorldPos.y * 0.28 - uSeed));
    float mistMod = 0.74 + 0.34 * (wisp1 * 0.65 + wisp2 * 0.35);

    // Concentrated glowing warm valley haze right above the tree line & mountain bases, clearing cleanly before upper peaks!
    float h = max(0.0, vWorldPos.y);
    float vertFade = exp(-h / (uMistTopY * 0.44)) * smoothstep(uMistTopY, uMistTopY * 0.16, h);

    // Exact warm Golden Hour horizon color matching the sky behind the mountains 1:1
    vec3 hazeCol = evalGoldenHorizonHaze(viewDir, sunDir);

    float alpha = clamp(vertFade * uOpacity * mistMod, 0.0, 0.78);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(hazeCol, alpha);
  }
`;

export const DistantMountainRanges: React.FC<{ sec: number }> = ({ sec }) => {
  const { layerGeos, layerMats, mistGeoNear, mistGeoFar, mistMatNear, mistMatFar } = useMemo(() => {
    const sunDir = new THREE.Vector3(...GOLDEN_HOUR_SUN_POS).normalize();

    // 3 Overlapping Continuous 360° Distant Alpine Ridge Ranges (`108m` -> `158m` -> `222m`):
    // - Genuinely shrunk in perspective (pushed 3x–6x farther back than old 36m cones!)
    // - Varied interlocking multi-peak ridgelines & deep passes revealing Layer 2 & Layer 3 behind Layer 1!
    // - Highest peak in wide reveal (`f_1945`) sits center-left (`-2.66 rad`) ~8–10% below top edge;
    //   all 3 layers dip into a scenic valley pass under the top-right `00:00.0` Timer HUD (`-3.06 rad`)!
    // - Ground-level views (`f_0` at `+2.09 rad`, `f_154` at `-2.46 rad`, `f_1101` at `+0.22 rad`)
    //   display clear, distinct, overlapping blue-haze mountain ridges cleanly above the treeline with big sky above!
    const specs: RidgeLayerSpec[] = [
      // Layer 1 (R = 108m): Near-Mid Alpine Foothill-Peak Range — boldest of the 3 distant layers, soft muted blue-slate
      {
        radius: 108,
        baseDepthSpread: 18,
        baseY: -2.0,
        minCrestY: 11.5,
        maxCrestY: 25.5,
        freqMacro: 2.6,
        freqPeak: 6.2,
        seedX: 3.7,
        seedZ: -2.4,
        wideSectorScale: 0.73, // places f_1945 highest peak cleanly ~8.5–9.5% below top edge!
        timerSaddleDip: 0.56,  // opens clean sky beneath top-right 00:00.0 Timer UI!
        accentPeaks: [
          { az: -2.65, width: 0.14, boost: 0.24 }, // Center-left hero peak in f_1945 (~9% below top!)
          { az: 2.18, width: 0.18, boost: 0.28 },  // Crisp distant ridge peak rising above trees in f_0!
          { az: -2.42, width: 0.16, boost: 0.22 }, // Clean distant ridge crest rising above trees in f_154!
        ],
      },
      // Layer 2 (R = 158m): Mid-Far Overlapping Alpine Range — smaller angular scale, paler & bluer, staggered behind Layer 1!
      {
        radius: 158,
        baseDepthSpread: 24,
        baseY: -2.5,
        minCrestY: 14.5,
        maxCrestY: 29.0,
        freqMacro: 3.1,
        freqPeak: 7.4,
        seedX: -14.2,
        seedZ: 9.1,
        wideSectorScale: 0.74, // strictly smaller angular height than Layer 1 in f_1945!
        timerSaddleDip: 0.48,
        accentPeaks: [
          { az: -2.85, width: 0.15, boost: 0.38 }, // Center-right overlapping paler-blue peak in f_1945!
          { az: 1.96, width: 0.18, boost: 0.35 },  // Overlapping paler-blue ridge behind Layer 1 in f_0!
          { az: -2.26, width: 0.15, boost: 0.32 }, // Overlapping paler-blue peak behind Layer 1 in f_154!
          { az: 0.18, width: 0.18, boost: 0.34 },  // Overlapping paler-blue peak framed in f_1101 doorway!
        ],
      },
      // Layer 3 (R = 222m): Far Horizon Mountain Silhouette — smallest on screen, palest & bluest atmospheric blue!
      {
        radius: 222,
        baseDepthSpread: 30,
        baseY: -3.0,
        minCrestY: 17.5,
        maxCrestY: 32.0,
        freqMacro: 3.5,
        freqPeak: 8.2,
        seedX: 27.6,
        seedZ: -18.5,
        wideSectorScale: 0.68, // smallest, palest, bluest horizon ridge!
        timerSaddleDip: 0.4,
        accentPeaks: [
          { az: -2.74, width: 0.18, boost: 0.32 }, // Distant pale blue pass summit peeking between L1 & L2 in f_1945!
          { az: 2.06, width: 0.2, boost: 0.32 },   // Far pale blue horizon peak in f_0!
          { az: -2.52, width: 0.16, boost: 0.28 }, // Far pale blue horizon peak in f_154!
          { az: 0.34, width: 0.2, boost: 0.3 },    // Far pale blue silhouette in f_1101!
        ],
      },
    ];

    const geos = specs.map((s) => buildContinuousAlpineRidgeGeo(s));

    // Progressive cool blue-lavender aerial perspective:
    // Layer 1 (muted dusty slate-blue) -> Layer 2 (paler, bluer, softer) -> Layer 3 (palest, bluest horizon silhouette!)
    const matConfigs = [
      {
        shadowCol: new THREE.Color("#3D5170"), // Muted cool alpine blue-slate shadow
        litCol: new THREE.Color("#6B7D96"),    // Soft distant hazy grey-blue sunlit slope
        snowCol: new THREE.Color("#E8CCB6"),   // Subtle muted Golden Hour alpenglow crest dusting
        aerialBlue: new THREE.Color("#6D86B0"),// Cool distant mountain haze tint
        shadeContrast: 0.46,
        snowAmount: 0.36,
        aerialMix: 0.22,
        mistHeight: 5.8,
        mistStrength: 0.84,
      },
      {
        shadowCol: new THREE.Color("#56709A"), // Clearly paler & bluer mid-far ridge!
        litCol: new THREE.Color("#7E95B8"),    // Soft misty blue-lavender sunlit flank
        snowCol: new THREE.Color("#DFC8BD"),   // Very faint rose-cream upper glaze
        aerialBlue: new THREE.Color("#88A2CC"),// Pale atmospheric periwinkle-blue
        shadeContrast: 0.26,
        snowAmount: 0.14,
        aerialMix: 0.48,
        mistHeight: 7.4,
        mistStrength: 0.86,
      },
      {
        shadowCol: new THREE.Color("#728EBC"), // Palest, bluest farthest horizon silhouette!
        litCol: new THREE.Color("#93ACD0"),    // Ultra-soft distant horizon cerulean-lavender
        snowCol: new THREE.Color("#D4C8CE"),   // Whisper-soft crest tone
        aerialBlue: new THREE.Color("#A0B8DC"),// Ethereal pale horizon blue mist
        shadeContrast: 0.12,
        snowAmount: 0.04,
        aerialMix: 0.68,
        mistHeight: 9.2,
        mistStrength: 0.88,
      },
    ];

    const mats = matConfigs.map(
      (cfg) =>
        new THREE.ShaderMaterial({
          vertexShader: DISTANT_RIDGE_VERT,
          fragmentShader: DISTANT_RIDGE_FRAG,
          uniforms: {
            uSunDir: { value: sunDir },
            uShadowCol: { value: cfg.shadowCol },
            uLitCol: { value: cfg.litCol },
            uSnowCol: { value: cfg.snowCol },
            uAerialBlue: { value: cfg.aerialBlue },
            uShadeContrast: { value: cfg.shadeContrast },
            uSnowAmount: { value: cfg.snowAmount },
            uAerialMix: { value: cfg.aerialMix },
            uMistHeight: { value: cfg.mistHeight },
            uMistStrength: { value: cfg.mistStrength },
          },
          side: THREE.FrontSide,
          fog: false,
          toneMapped: false,
        }),
    );

    // 2 Translucent Valley Mist Skirts strictly BETWEEN the outer treeline (26m) & Mountain Layer 1 (108m)!
    // Open-ended cylinders viewed from inside (`BackSide`) so depthTest cleanly skips booth, characters & trees!
    const buildMistBandGeo = (radius: number, height: number) => {
      const g = new THREE.CylinderGeometry(radius, radius, height, 96, 1, true);
      g.translate(0, height * 0.5 - 1.5, 0);
      return g;
    };

    const nearMistG = buildMistBandGeo(46, 13);
    const farMistG = buildMistBandGeo(84, 17);

    const makeMistMat = (opacity: number, mistTopY: number, seed: number) =>
      new THREE.ShaderMaterial({
        vertexShader: VALLEY_MIST_VERT,
        fragmentShader: VALLEY_MIST_FRAG,
        uniforms: {
          uSunDir: { value: sunDir },
          uTime: { value: 0 },
          uOpacity: { value: opacity },
          uMistTopY: { value: mistTopY },
          uSeed: { value: seed },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        fog: false,
        toneMapped: false,
      });

    return {
      layerGeos: geos,
      layerMats: mats,
      mistGeoNear: nearMistG,
      mistGeoFar: farMistG,
      mistMatNear: makeMistMat(0.36, 10.2, 1.4),
      mistMatFar: makeMistMat(0.42, 13.8, 7.9),
    };
  }, []);

  useEffect(() => {
    return () => {
      layerGeos.forEach((g) => g.dispose());
      layerMats.forEach((m) => m.dispose());
      mistGeoNear.dispose();
      mistGeoFar.dispose();
      mistMatNear.dispose();
      mistMatFar.dispose();
    };
  }, [layerGeos, layerMats, mistGeoNear, mistGeoFar, mistMatNear, mistMatFar]);

  mistMatNear.uniforms.uTime.value = sec;
  mistMatFar.uniforms.uTime.value = sec;

  return (
    <group name="DistantMountainRanges360">
      {/* 3 Overlapping Continuous 360° Distant Alpine Ridge Layers (108m -> 158m -> 222m) */}
      {layerGeos.map((geo, idx) => (
        <mesh
          key={`ridge_${idx}`}
          name="AlpineMountainPeak360"
          geometry={geo}
          material={layerMats[idx]}
          frustumCulled={false}
        />
      ))}

      {/* Warm Golden Hour Valley Mist Band strictly between the tree line (26m) & mountain bases (108m) */}
      <mesh
        name="ValleyMistBand360"
        geometry={mistGeoNear}
        material={mistMatNear}
        frustumCulled={false}
      />
      <mesh
        name="ValleyMistBand360"
        geometry={mistGeoFar}
        material={mistMatFar}
        frustumCulled={false}
      />
    </group>
  );
};
