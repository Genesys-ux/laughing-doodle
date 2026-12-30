/**
 * UNIFIED SEAMLESS-LOOPING GLOBAL ENVIRONMENTAL WIND FIELD
 *
 * Single source of truth for primary wind direction, travelling spatial gust waves, smooth calm-to-gust
 * transitions, and cross-wind swirl shared identically across:
 * 1. GPU GLSL shaders (3-layer meadow grass, 540 alpine wildflowers, 38 branching trees & 65,284 individual leaves)
 * 2. CPU PBD soft-body cloth physics (camp pennant flag & 6-panel military GP wall tent)
 * 3. Secondary camp foliage (meadow bushes)
 *
 * Seamless Looping Guarantee:
 * - Every temporal oscillator uses exact integer harmonics of `WIND_LOOP_PERIOD_SEC = 23.0s`
 *   (`690 frames @ 30fps`, which evenly divides the `2070-frame / 69.0s` composition into 3 exact loops!).
 * - Zero discontinuities, zero jitter, and 100% deterministic for Remotion random-access rendering!
 */

/** Exact seamless loop period in seconds (23.0s * 3 = 69.0s = 2070 frames @ 30fps!) */
export const WIND_LOOP_PERIOD_SEC = 23.0;
export const WIND_LOOP_FRAMES_30 = 690;
export const WIND_BASE_OMEGA = (Math.PI * 2) / WIND_LOOP_PERIOD_SEC;

/** Primary horizontal wind unit direction blowing naturally across the alpine clearing (-X/-Z -> +X/+Z) */
export const GLOBAL_WIND_DIR_X = 0.86;
export const GLOBAL_WIND_DIR_Z = 0.51;

/** Perpendicular cross-wind unit axis */
export const GLOBAL_WIND_CROSS_X = -0.51;
export const GLOBAL_WIND_CROSS_Z = 0.86;

export type WindFieldSample = {
  /** World-space local wind vector X (normalized direction * strength) */
  vx: number;
  /** World-space local wind vector Z (normalized direction * strength) */
  vz: number;
  /** Normalized local wind direction X (includes subtle organic swirl) */
  dirX: number;
  /** Normalized local wind direction Z (includes subtle organic swirl) */
  dirZ: number;
  /** Instantaneous combined wind speed/strength multiplier (calm ~0.35 -> strong gust ~1.55) */
  strength: number;
  /** Smooth 0..1 gust intensity factor (0 = calm breeze, 1 = peak rolling gust surge) */
  gustIntensity: number;
  /** Signed primary travelling wave phase [-1..+1] for rolling meadow/canopy waves */
  wavePrimary: number;
  /** Signed high-frequency turbulent micro-eddy [-1..+1] for fine flutter */
  turbulence: number;
};

/**
 * Evaluates the deterministic, seamlessly looping global environmental wind field at any world `(x, z)` and time `sec`.
 * Mathematically identical to `ENVIRONMENTAL_WIND_GLSL` below so CPU cloth physics and GPU foliage move in 100% harmony!
 */
export function sampleGlobalWindField(worldX: number, worldZ: number, sec: number): WindFieldSample {
  // Wrap smoothly into [0, WIND_LOOP_PERIOD_SEC) for floating-point stability and bit-exact looping
  const t = ((sec % WIND_LOOP_PERIOD_SEC) + WIND_LOOP_PERIOD_SEC) % WIND_LOOP_PERIOD_SEC;
  const w = WIND_BASE_OMEGA;

  // Spatial projections along & across the primary wind vector
  const proj = worldX * GLOBAL_WIND_DIR_X + worldZ * GLOBAL_WIND_DIR_Z;
  const cross = worldX * GLOBAL_WIND_CROSS_X + worldZ * GLOBAL_WIND_CROSS_Z;

  // 1. Macro calm-to-gust breathing envelope + occasional rolling strong gusts (all integer harmonics of w!)
  const breathA = Math.sin(t * w * 2.0 + 0.45);
  const breathB = Math.sin(t * w * 3.0 + 2.15);
  const breathC = Math.sin(t * w * 5.0 - 0.85);
  // Two distinct smooth cubic gust surges per 23s loop (~6 organic gusts across the 69s film!)
  const surgeWaveA = Math.max(0, 0.5 + 0.5 * Math.sin(t * w * 2.0 - 1.05 - proj * 0.055));
  const surgeWaveB = Math.max(0, 0.5 + 0.5 * Math.sin(t * w * 3.0 + 0.85 - proj * 0.048));
  const gustSurge = surgeWaveA * surgeWaveA * surgeWaveA * 0.58 + surgeWaveB * surgeWaveB * surgeWaveB * 0.24;
  const macroEnvelope = 0.64 + breathA * 0.18 + breathB * 0.12 + breathC * 0.07 + gustSurge;

  // 2. Overlapping travelling spatial wind-wave fronts gliding organically across the meadow & forest!
  const wave1 = Math.sin(proj * 0.24 + cross * 0.06 - t * w * 7.0);
  const wave2 = Math.sin(proj * 0.41 - cross * 0.19 - t * w * 11.0 + 1.35);
  const turb = Math.sin(proj * 0.86 + cross * 0.62 - t * w * 19.0 + 2.7);

  // 3. Gentle organic wind-direction swirl (±0.22 rad) so vegetation doesn't oscillate on a rigid 1D rail
  const swirl = Math.sin(proj * 0.18 - cross * 0.22 - t * w * 4.0 + 0.9) * 0.22;
  const cs = Math.cos(swirl);
  const sn = Math.sin(swirl);
  const dirX = GLOBAL_WIND_DIR_X * cs - GLOBAL_WIND_DIR_Z * sn;
  const dirZ = GLOBAL_WIND_DIR_X * sn + GLOBAL_WIND_DIR_Z * cs;

  const strength = Math.max(0.18, macroEnvelope * (0.78 + 0.22 * wave1 + 0.13 * wave2) + 0.08 * turb);
  const gustIntensity = Math.max(0, Math.min(1, (strength - 0.42) / 1.05));

  return {
    vx: dirX * strength,
    vz: dirZ * strength,
    dirX,
    dirZ,
    strength,
    gustIntensity,
    wavePrimary: wave1 * 0.68 + wave2 * 0.32,
    turbulence: turb,
  };
}

/**
 * Shared GLSL snippet matching `sampleGlobalWindField()` 1:1 on the GPU!
 * Exposes `evalGlobalWind(vec2 worldXZ, float sec)` returning:
 * - `.xy`: local directional wind vector `(vx, vz)`
 * - `.z`: scalar local wind strength (`~0.25 .. 1.55`)
 * - `.w`: signed travelling wave crest (`-1 .. +1`) for overlapping secondary motion!
 */
export const ENVIRONMENTAL_WIND_GLSL = /* glsl */ `
const float WIND_LOOP_PERIOD = 23.0;
const float WIND_BASE_OMEGA = 0.2731819698773733; // 2*PI / 23.0
const vec2 GLOBAL_WIND_DIR = vec2(0.86, 0.51);
const vec2 GLOBAL_WIND_CROSS = vec2(-0.51, 0.86);

vec4 evalGlobalWind(vec2 worldXZ, float sec) {
  float t = mod(sec, WIND_LOOP_PERIOD);
  float w = WIND_BASE_OMEGA;

  float proj = dot(worldXZ, GLOBAL_WIND_DIR);
  float crossP = dot(worldXZ, GLOBAL_WIND_CROSS);

  float breathA = sin(t * w * 2.0 + 0.45);
  float breathB = sin(t * w * 3.0 + 2.15);
  float breathC = sin(t * w * 5.0 - 0.85);
  float surgeA = max(0.0, 0.5 + 0.5 * sin(t * w * 2.0 - 1.05 - proj * 0.055));
  float surgeB = max(0.0, 0.5 + 0.5 * sin(t * w * 3.0 + 0.85 - proj * 0.048));
  float gustSurge = surgeA * surgeA * surgeA * 0.58 + surgeB * surgeB * surgeB * 0.24;
  float macroEnv = 0.64 + breathA * 0.18 + breathB * 0.12 + breathC * 0.07 + gustSurge;

  float wave1 = sin(proj * 0.24 + crossP * 0.06 - t * w * 7.0);
  float wave2 = sin(proj * 0.41 - crossP * 0.19 - t * w * 11.0 + 1.35);
  float turb = sin(proj * 0.86 + crossP * 0.62 - t * w * 19.0 + 2.7);

  float swirl = sin(proj * 0.18 - crossP * 0.22 - t * w * 4.0 + 0.9) * 0.22;
  float cs = cos(swirl);
  float sn = sin(swirl);
  vec2 localDir = vec2(
    GLOBAL_WIND_DIR.x * cs - GLOBAL_WIND_DIR.y * sn,
    GLOBAL_WIND_DIR.x * sn + GLOBAL_WIND_DIR.y * cs
  );

  float strength = max(0.18, macroEnv * (0.78 + 0.22 * wave1 + 0.13 * wave2) + 0.08 * turb);
  return vec4(localDir * strength, strength, wave1 * 0.68 + wave2 * 0.32);
}
`;
