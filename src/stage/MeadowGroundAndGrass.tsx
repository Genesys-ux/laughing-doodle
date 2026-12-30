import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getMeadowTerrainHeight, noise2D } from "./ProceduralEnvironmentGeometry";
import type { PBRTextureSet } from "./ProceduralPBRMaterials";
import { ENVIRONMENTAL_WIND_GLSL } from "./EnvironmentalWind";

/**
 * UNIFIED SEAMLESS MEADOW GROUND + 3-LAYER GPU-INSTANCED GRASS ECOSYSTEM
 *
 * Designed so every single blade looks like it genuinely grows out of the earth rather than sitting
 * on top of a green carpet:
 * 1. **One Shared World-Position Noise Palette (`#3F6B1F` -> `#5F8F28`):**
 *    Identical GLSL domain-warped multi-scale world-XZ noise function runs on BOTH the meadow terrain
 *    AND the base of every grass blade so every root pixel matches the ground color directly beneath it 1:1.
 * 2. **Root-to-Tip Botanical Gradient:**
 *    Every blade smoothly transitions from its exact local ground color at `uv.x = 0` to sunlit `#8DBB3A`
 *    at `uv.x = 1`, with matching matte roughness at the root (`0.84`) tapering to waxy sunlit sheen (`0.54`).
 * 3. **3 Distinct GPU `InstancedMesh` Grass Layers:**
 *    - Layer 1 (`InstancedGrassLayer1Short`): Short, dense stratified ground-cover tufts + perimeter/prop collar tufts.
 *    - Layer 2 (`InstancedGrassLayer2Medium`): Medium arching clumps clustered organically in noise-driven patches.
 *    - Layer 3 (`InstancedGrassLayer3Tall`): Sparse slender tall wild-grass accent blades near rocks, borders & framing corners.
 * 4. **Randomized Position, Yaw Rotation & Scale (`0.6 – 1.3`):**
 *    100% deterministic hash-driven placement with stratified inner-basin coverage (zero unintended bare spots).
 * 5. **Upward Ground-Matched Normals (Both Front & Back Sides):**
 *    Vertex normals point straight upward `(0, 1, 0)` and fragment shader skips double-sided normal inversion so
 *    both sides of every blade catch Golden Hour sunlight, shadow maps & GI identically to the ground beneath them.
 * 6. **Perimeter Edge Tufts, Contact Shadows & Strict Wooden-Deck Clearance:**
 *    Snug tufts + grounded contact shadows hug the wooden deck perimeter, rocks, prep table legs, tent stakes,
 *    signpost, stanchion posts, and tripod legs (both deck-mounted tripod feet contact shadows + corner-adjacent
 *    edge tufts), with a hard mathematical deck-footprint guard so zero blades ever poke through the deck.
 * 7. **Subtle Deterministic Wind Sway:**
 *    Travelling Golden Hour breeze waves driven purely by Remotion `sec`, anchored strictly at `0` at blade roots.
 */

export const MEADOW_PALETTE = {
  dark: "#3F6B1F",
  light: "#5F8F28",
  tip: "#8DBB3A",
} as const;

export type GroundRockAnchor = {
  x: number;
  y: number;
  z: number;
  radius: number;
  isBoulder: boolean;
};

// Shared canonical GLSL world-position noise & palette evaluator used identically by Ground AND all 3 Grass Layers!
const SHARED_MEADOW_PALETTE_GLSL = /* glsl */ `
uniform vec3 uMeadowDark;
uniform vec3 uMeadowLight;
uniform vec3 uMeadowTip;

float meadowHash2(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float meadowNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = meadowHash2(i);
  float b = meadowHash2(i + vec2(1.0, 0.0));
  float c = meadowHash2(i + vec2(0.0, 1.0));
  float d = meadowHash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float meadowFbm2(vec2 p) {
  float v = 0.0;
  float a = 0.54;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * meadowNoise2(p);
    p = rot * p * 2.07 + vec2(7.3, -4.1);
    a *= 0.46;
  }
  return v;
}

vec3 evalSharedMeadowColor(vec2 worldXZ) {
  vec2 warp = vec2(
    meadowFbm2(worldXZ * 0.092 + vec2(2.1, -3.4)),
    meadowFbm2(worldXZ * 0.092 + vec2(-5.7, 4.2))
  ) - 0.5;
  float macro = meadowFbm2(worldXZ * 0.135 + warp * 1.18);
  float mid = meadowFbm2(worldXZ * 0.42 + vec2(11.3, -7.9));
  float fine = meadowNoise2(worldXZ * 1.38 + vec2(-3.7, 9.2));

  float blendT = clamp(macro * 0.58 + mid * 0.30 + fine * 0.12, 0.0, 1.0);
  float smoothT = smoothstep(0.24, 0.76, blendT);
  vec3 col = mix(uMeadowDark, uMeadowLight, smoothT);

  // Subtle organic moss/clover micro-richness staying squarely inside the shared palette
  float richness = (mid - 0.5) * 0.085;
  col *= vec3(1.0 + richness * 0.55, 1.0 + richness * 0.85, 1.0 - richness * 0.45);
  return col;
}
`;

/**
 * Creates the Ground Terrain `MeshStandardMaterial` driven by the exact shared world-position
 * `#3F6B1F -> #5F8F28` noise palette, gentle turf micro-detail, soft normal relief, and matte soil/turf roughness!
 */
export function createSharedMeadowGroundMaterial(grassMeadowPBR: PBRTextureSet): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: grassMeadowPBR.map,
    normalMap: grassMeadowPBR.normalMap,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.84,
    metalness: 0.0,
  });

  // Skip mismatched procedural aoMap auto-binding so ground and grass roots match 1:1 in linear irradiance!
  mat.userData.skipAutoAoMap = true;
  mat.customProgramCacheKey = () => "shared_meadow_ground_v1";

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMeadowDark = { value: new THREE.Color(MEADOW_PALETTE.dark) };
    shader.uniforms.uMeadowLight = { value: new THREE.Color(MEADOW_PALETTE.light) };
    shader.uniforms.uMeadowTip = { value: new THREE.Color(MEADOW_PALETTE.tip) };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec2 vMeadowWorldXZ;
        varying float vMeadowWorldY;
        `,
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 meadowWp = modelMatrix * vec4(transformed, 1.0);
        vMeadowWorldXZ = meadowWp.xz;
        vMeadowWorldY = meadowWp.y;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec2 vMeadowWorldXZ;
        varying float vMeadowWorldY;
        ${SHARED_MEADOW_PALETTE_GLSL}
        `,
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        vec3 sharedBase = evalSharedMeadowColor(vMeadowWorldXZ);
        // Subtle sunlit crest lift on distant outer hills (strictly 0 inside flat central camp r <= 11.8!)
        sharedBase = mix(sharedBase, uMeadowTip * 0.82, smoothstep(0.45, 3.2, vMeadowWorldY) * 0.24);
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D(map, vMapUv);
          float detailLuma = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          // Keep mean texture luminance centered cleanly at 1.0 so ground hue matches grass bases 1:1!
          float turfMicro = clamp(mix(1.0, detailLuma / 0.84, 0.34), 0.82, 1.18);
          diffuseColor.rgb *= sharedBase * turfMicro;
        #else
          diffuseColor.rgb *= sharedBase;
        #endif
        `,
      );
  };

  return mat;
}

type GrassLayerMaterialBundle = {
  material: THREE.MeshStandardMaterial;
  timeUniform: { value: number };
};

/**
 * Creates a GPU-Instanced Grass Layer `MeshStandardMaterial` sharing the EXACT same world-position
 * ground palette at blade roots (`uv.x = 0`), brightening to `#8DBB3A` toward blade tips (`uv.x = 1`),
 * forcing strictly upward normals on BOTH front & back faces, and applying deterministic wind sway!
 */
function createSharedGrassLayerMaterial(
  grassBladePBR: PBRTextureSet,
  layerKey: string,
  windAmp: number,
  tipLiftBoost: number,
): GrassLayerMaterialBundle {
  const timeUniform = { value: 0 };

  const mat = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: grassBladePBR.map,
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  mat.userData.skipAutoAoMap = true;
  mat.customProgramCacheKey = () => `shared_meadow_grass_${layerKey}_v2`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMeadowDark = { value: new THREE.Color(MEADOW_PALETTE.dark) };
    shader.uniforms.uMeadowLight = { value: new THREE.Color(MEADOW_PALETTE.light) };
    shader.uniforms.uMeadowTip = { value: new THREE.Color(MEADOW_PALETTE.tip) };
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uWindAmp = { value: windAmp };
    shader.uniforms.uTipBoost = { value: tipLiftBoost };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uWindAmp;
        varying vec2 vGrassBaseXZ;
        varying float vHeightFrac;
        varying float vBladeVar;
        float grassHash2V(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.53);
          return fract(p.x * p.y);
        }
        ${ENVIRONMENTAL_WIND_GLSL}
        `,
      )
      .replace(
        "#include <defaultnormal_vertex>",
        /* glsl */ `
        // Point EVERY grass blade normal straight upward so lighting matches the ground directly underneath!
        vec3 transformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        `,
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec4 grassLocal = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          vec4 grassWorldPos = modelMatrix * instanceMatrix * grassLocal;
          vec2 clumpRootXZ = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        #else
          vec4 grassWorldPos = modelMatrix * grassLocal;
          vec2 clumpRootXZ = grassWorldPos.xz;
        #endif

        vGrassBaseXZ = clumpRootXZ;
        vHeightFrac = clamp(uv.x, 0.0, 1.0);
        vec2 bladeSeedKey = floor(clumpRootXZ * 17.3) + vec2(position.x * 13.0, position.z * 19.0);
        vBladeVar = grassHash2V(bladeSeedKey);
        float bladeRandB = grassHash2V(bladeSeedKey + vec2(43.7, 19.1));

        // Unified seamless-looping Global Environmental Wind with wave-like field ripples, per-blade
        // randomized bending directions & stiffness, smooth bend & natural elastic return!
        float hSq = vHeightFrac * vHeightFrac;
        float nearDeckX = step(-2.26, clumpRootXZ.x) * step(clumpRootXZ.x, 2.26);
        float nearDeckZ = step(-1.96, clumpRootXZ.y) * step(clumpRootXZ.y, 1.66);
        float deckWindDamp = mix(1.0, 0.34, nearDeckX * nearDeckZ);

        vec4 gWind = evalGlobalWind(clumpRootXZ, uTime);
        float tLoop = mod(uTime, WIND_LOOP_PERIOD);
        float bladePhase = vBladeVar * 6.2831853;
        float bladeFlex = 0.72 + 0.62 * bladeRandB;

        // Per-blade randomized bending direction jitter (±0.42 rad) -> completely organic, non-synchronized sway!
        float dirJitter = (vBladeVar - 0.5) * 0.84;
        float cJ = cos(dirJitter);
        float sJ = sin(dirJitter);
        vec2 bladeDir = vec2(
          gWind.x * cJ - gWind.y * sJ,
          gWind.x * sJ + gWind.y * cJ
        );

        // Smooth rolling field wave + individualized secondary spring-back oscillation (all integer harmonics!)
        float fieldWave = 0.58 + 0.42 * sin(dot(clumpRootXZ, vec2(0.54, 0.32)) - tLoop * WIND_BASE_OMEGA * 9.0 + bladePhase * 0.35);
        float elasticFlutter = sin(tLoop * WIND_BASE_OMEGA * 17.0 + bladePhase + dot(clumpRootXZ, vec2(2.3, 1.7))) * 0.24
                             + cos(tLoop * WIND_BASE_OMEGA * 26.0 - bladePhase * 1.3) * 0.10;
        float swayMag = (fieldWave + elasticFlutter * (0.45 + 0.55 * gWind.z)) * uWindAmp * bladeFlex * deckWindDamp * hSq;

        vec2 dispXZ = bladeDir * swayMag;
        // Subtle lateral flutter perpendicular to wind for realistic 3D blade shimmer
        vec2 bladeCross = vec2(-bladeDir.y, bladeDir.x);
        dispXZ += bladeCross * (elasticFlutter * uWindAmp * 0.32 * bladeFlex * deckWindDamp * hSq);

        grassWorldPos.x += dispXZ.x;
        grassWorldPos.z += dispXZ.y;
        // Arc-length-preserving natural downward curvature as blades bend smoothly in gusts!
        grassWorldPos.y -= min(0.06, length(dispXZ) * 0.34 * vHeightFrac);

        // Hard mathematical deck exclusion guard: guarantees ZERO blades can ever poke into or through the wooden deck!
        if (grassWorldPos.x > -1.975 && grassWorldPos.x < 1.975 && grassWorldPos.z > -1.675 && grassWorldPos.z < 1.375) {
          float dxL = abs(grassWorldPos.x - (-1.975));
          float dxR = abs(1.975 - grassWorldPos.x);
          float dzB = abs(grassWorldPos.z - (-1.675));
          float dzF = abs(1.375 - grassWorldPos.z);
          float mD = min(min(dxL, dxR), min(dzB, dzF));
          if (mD == dxL) grassWorldPos.x = -1.985;
          else if (mD == dxR) grassWorldPos.x = 1.985;
          else if (mD == dzB) grassWorldPos.z = -1.685;
          else grassWorldPos.z = 1.385;
        }

        vec4 mvPosition = viewMatrix * grassWorldPos;
        gl_Position = projectionMatrix * mvPosition;
        `,
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
          vec4 worldPosition = grassWorldPos;
        #endif
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        uniform float uTipBoost;
        varying vec2 vGrassBaseXZ;
        varying float vHeightFrac;
        varying float vBladeVar;
        ${SHARED_MEADOW_PALETTE_GLSL}
        `,
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        // Base of each blade matches the exact ground color at (vGrassBaseXZ), lightening smoothly to #8DBB3A at the tip!
        vec3 rootGroundCol = evalSharedMeadowColor(vGrassBaseXZ);
        vec3 tipCol = uMeadowTip * (0.93 + 0.14 * vBladeVar) * uTipBoost;
        float tipGrad = smoothstep(0.05, 0.96, vHeightFrac);
        vec3 bladeCol = mix(rootGroundCol, tipCol, pow(max(0.0001, tipGrad), 1.12) * step(0.0005, tipGrad));

        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D(map, vMapUv);
          float veinLuma = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          // Fade micro-vein contrast cleanly to 0 right at the soil root so base melts seamlessly into the earth!
          float veinMod = mix(1.0, clamp(veinLuma / 0.87, 0.85, 1.15), 0.24 * vHeightFrac);
          diffuseColor.rgb *= bladeCol * veinMod;
        #else
          diffuseColor.rgb *= bladeCol;
        #endif
        `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        // Match matte ground roughness (0.84) at blade roots, lightening gently to natural waxy blade sheen (0.54) at tips!
        float roughnessFactor = mix(0.84, 0.54, vHeightFrac);
        `,
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
        // CRITICAL: Never flip normal on gl_FrontFacing == false so BOTH front and back sides of every blade
        // remain pointed straight upward and lit identically to the ground beneath them!
        float faceDirection = 1.0;
        vec3 normal = normalize(vNormal);
        vec3 nonPerturbedNormal = normal;
        `,
      );
  };

  return { material: mat, timeUniform };
}

// ==================== 3 LIGHTWEIGHT SCULPTED GRASS CLUMP GEOMETRIES (ALL UPWARD NORMALS!) ====================

type BladeSpec = {
  yaw: number;
  h: number;
  w: number;
  arch: number;
  twist: number;
  ox: number;
  oz: number;
};

function buildUpwardNormalClumpGeo(blades: BladeSpec[], segs: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let vOffset = 0;

  for (const b of blades) {
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const yawAt = b.yaw + t * b.twist;
      const cy = Math.cos(yawAt);
      const sy = Math.sin(yawAt);

      const rx = cy;
      const rz = -sy;
      const fx = sy;
      const fz = cy;

      const y = t * b.h * (1 - 0.14 * t * t);
      const bend = Math.pow(t, 1.78) * b.arch;
      const halfW = b.w * 0.5 * Math.max(0.03, 1 - Math.pow(t, 1.38) * 0.96);

      const cx = b.ox + fx * bend;
      const cz = b.oz + fz * bend;

      // Left edge & right edge of tapered curved blade
      positions.push(cx - rx * halfW, y, cz - rz * halfW);
      positions.push(cx + rx * halfW, y, cz + rz * halfW);

      // Strictly upward normals (0, 1, 0) so geometry-level passes (GTAO) and lighting match the flat ground!
      normals.push(0, 1, 0, 0, 1, 0);

      // uv.x = normalized root-to-tip height (0..1), uv.y = blade width (0..1)
      uvs.push(t, 0, t, 1);
    }

    for (let s = 0; s < segs; s++) {
      const r0 = vOffset + s * 2;
      const r1 = r0 + 2;
      indices.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
    }
    vOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Layer 1: Short, wide, dense 11-blade plush ground-cover turf tuft (44 tris/instance)
function buildShortGroundCoverGeo(): THREE.BufferGeometry {
  return buildUpwardNormalClumpGeo(
    [
      { yaw: 0.0, h: 0.17, w: 0.046, arch: 0.12, twist: 0.16, ox: 0.0, oz: 0.0 },
      { yaw: 0.62, h: 0.15, w: 0.044, arch: 0.13, twist: -0.18, ox: 0.048, oz: 0.036 },
      { yaw: 1.28, h: 0.18, w: 0.046, arch: 0.135, twist: 0.14, ox: 0.06, oz: -0.024 },
      { yaw: 1.94, h: 0.14, w: 0.042, arch: 0.115, twist: -0.2, ox: 0.022, oz: -0.064 },
      { yaw: 2.58, h: 0.165, w: 0.044, arch: 0.125, twist: 0.18, ox: -0.048, oz: -0.046 },
      { yaw: 3.24, h: 0.15, w: 0.042, arch: 0.13, twist: -0.15, ox: -0.064, oz: 0.014 },
      { yaw: 3.92, h: 0.19, w: 0.047, arch: 0.125, twist: 0.16, ox: -0.034, oz: 0.058 },
      { yaw: 4.58, h: 0.135, w: 0.04, arch: 0.11, twist: -0.16, ox: 0.026, oz: 0.06 },
      { yaw: 5.24, h: 0.16, w: 0.043, arch: 0.12, twist: 0.18, ox: 0.064, oz: 0.018 },
      { yaw: 5.82, h: 0.125, w: 0.04, arch: 0.1, twist: -0.2, ox: -0.016, oz: -0.022 },
      { yaw: 2.25, h: 0.13, w: 0.04, arch: 0.095, twist: 0.22, ox: 0.018, oz: 0.016 },
    ],
    2,
  );
}

// Layer 2: Medium lush arching 7-blade meadow clump (42 tris/instance)
function buildMediumPatchClumpGeo(): THREE.BufferGeometry {
  return buildUpwardNormalClumpGeo(
    [
      { yaw: 0.1, h: 0.34, w: 0.042, arch: 0.19, twist: 0.18, ox: 0.0, oz: 0.0 },
      { yaw: 1.05, h: 0.3, w: 0.04, arch: 0.21, twist: -0.2, ox: 0.032, oz: 0.018 },
      { yaw: 2.08, h: 0.32, w: 0.041, arch: 0.2, twist: 0.16, ox: 0.026, oz: -0.028 },
      { yaw: 3.12, h: 0.27, w: 0.038, arch: 0.18, twist: -0.18, ox: -0.028, oz: -0.024 },
      { yaw: 4.18, h: 0.29, w: 0.039, arch: 0.21, twist: 0.2, ox: -0.034, oz: 0.02 },
      { yaw: 5.24, h: 0.24, w: 0.035, arch: 0.17, twist: -0.22, ox: 0.014, oz: 0.036 },
      { yaw: 2.62, h: 0.22, w: 0.034, arch: 0.15, twist: 0.15, ox: -0.016, oz: 0.012 },
    ],
    3,
  );
}

// Layer 3: Slender graceful tall 4-blade accent reed/meadow tuft (32 tris/instance)
function buildTallAccentClumpGeo(): THREE.BufferGeometry {
  return buildUpwardNormalClumpGeo(
    [
      { yaw: 0.0, h: 0.54, w: 0.03, arch: 0.28, twist: 0.22, ox: 0.0, oz: 0.0 },
      { yaw: 1.65, h: 0.47, w: 0.028, arch: 0.26, twist: -0.24, ox: 0.024, oz: 0.018 },
      { yaw: 3.35, h: 0.5, w: 0.029, arch: 0.29, twist: 0.2, ox: -0.022, oz: -0.016 },
      { yaw: 4.92, h: 0.41, w: 0.026, arch: 0.23, twist: -0.18, ox: 0.015, oz: -0.024 },
    ],
    4,
  );
}

type GrassInstanceSpec = {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
};

type ContactShadowSpec = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sz: number;
  rotY: number;
};

function h01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * 3-Layer Seamless GPU-Instanced Grass + Prop-Edge Tufts + Grounded Contact Shadows.
 */
export const MeadowGrassAndContactShadows: React.FC<{
  sec: number;
  grassBladePBR: PBRTextureSet;
  rockAnchors: GroundRockAnchor[];
}> = ({ sec, grassBladePBR, rockAnchors }) => {
  const shortRef = useRef<THREE.InstancedMesh>(null);
  const mediumRef = useRef<THREE.InstancedMesh>(null);
  const tallRef = useRef<THREE.InstancedMesh>(null);
  const contactShadowRef = useRef<THREE.InstancedMesh>(null);

  const geos = useMemo(
    () => ({
      short: buildShortGroundCoverGeo(),
      medium: buildMediumPatchClumpGeo(),
      tall: buildTallAccentClumpGeo(),
      shadowDisc: (() => {
        const g = new THREE.PlaneGeometry(1, 1);
        g.rotateX(-Math.PI / 2);
        return g;
      })(),
    }),
    [],
  );

  // Soft radial contact shadow decal texture for rocks, deck edge, tripod feet, table legs, signpost & stakes!
  const contactShadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0.0, "rgba(16, 30, 10, 0.56)");
      g.addColorStop(0.45, "rgba(18, 34, 12, 0.34)");
      g.addColorStop(0.78, "rgba(22, 40, 14, 0.12)");
      g.addColorStop(1.0, "rgba(22, 40, 14, 0.0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Soft rectangular feathered contact AO collar framing the wooden deck perimeter into the grass!
  const deckCollarTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      // Soft dark ambient occlusion band hugging just outside the wooden sleeper beams
      ctx.shadowColor = "rgba(16, 28, 10, 0.62)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = "rgba(16, 28, 10, 0.48)";
      ctx.fillRect(30, 30, 196, 196);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const materials = useMemo(() => {
    const shortMat = createSharedGrassLayerMaterial(grassBladePBR, "short", 0.026, 0.96);
    const mediumMat = createSharedGrassLayerMaterial(grassBladePBR, "medium", 0.058, 1.0);
    const tallMat = createSharedGrassLayerMaterial(grassBladePBR, "tall", 0.096, 1.05);
    return { shortMat, mediumMat, tallMat };
  }, [grassBladePBR]);

  useEffect(() => {
    return () => {
      geos.short.dispose();
      geos.medium.dispose();
      geos.tall.dispose();
      geos.shadowDisc.dispose();
      contactShadowTex.dispose();
      deckCollarTex.dispose();
      materials.shortMat.material.dispose();
      materials.mediumMat.material.dispose();
      materials.tallMat.material.dispose();
    };
  }, [geos, contactShadowTex, deckCollarTex, materials]);

  // Deterministically update wind sway uniform from Remotion frame time `sec` (zero drift!)
  materials.shortMat.timeUniform.value = sec;
  materials.mediumMat.timeUniform.value = sec;
  materials.tallMat.timeUniform.value = sec;

  const { shortList, mediumList, tallList, shadowList } = useMemo(() => {
    const distantTents: Array<[number, number]> = [
      [-6.4, -9.8],
      [7.6, -9.2],
      [9.4, 8.8],
      [-9.2, 10.6],
    ];
    const cratesAndFlag: Array<[number, number, number]> = [
      [-6.8, -7.8, 0.62],
      [-10.6, -1.6, 1.25],
      [3.2, -2.2, 1.25],
    ];
    const pathAnchors: Array<[number, number]> = [
      [-2.75, -0.15], [-3.55, -0.15], [-4.68, -0.26], [-5.82, -0.45],
      [-6.95, -0.78], [-8.0, -1.34], [-8.82, -2.2], [-9.22, -3.32],
      [-8.95, -4.48], [-8.12, -5.36], [-6.98, -5.88], [-5.78, -6.18],
      [-4.56, -6.36], [-3.35, -6.48], [-2.14, -6.56], [-0.92, -6.62],
      [0.3, -6.65], [1.52, -6.68],
    ];

    // Exact wooden duckboard deck sleeper footprint: X in [-1.97, +1.97], Z in [-1.67, +1.37]
    const isInsideDeck = (x: number, z: number, pad: number) =>
      x > -1.97 - pad && x < 1.97 + pad && z > -1.67 - pad && z < 1.37 + pad;

    const isBlockedProp = (x: number, z: number, pad = 0) => {
      if (isInsideDeck(x, z, pad)) return true;
      // Distant GP wall tents
      for (const [tx, tz] of distantTents) {
        if (Math.hypot(x - tx, z - tz) < 1.95 + pad) return true;
      }
      // Flagpole concrete plinth & wooden cargo crate stacks
      for (const [cx, cz, cr] of cratesAndFlag) {
        if (Math.hypot(x - cx, z - cz) < cr + pad) return true;
      }
      return false;
    };

    const distToFootpath = (x: number, z: number) => {
      let minD = 999;
      for (const [px, pz] of pathAnchors) {
        const d = Math.hypot(x - px, z - pz);
        if (d < minD) minD = d;
      }
      return minD;
    };

    const sList: GrassInstanceSpec[] = [];
    const mList: GrassInstanceSpec[] = [];
    const tList: GrassInstanceSpec[] = [];
    const shList: ContactShadowSpec[] = [];

    // Helper: strict [0.6, 1.3] randomized scale
    const randScale = (seed: number, minS = 0.6, maxS = 1.3) =>
      minS + h01(seed) * (maxS - minS);

    // ==================== LAYER 1: SHORT, DENSE GROUND COVER ====================
    // 1A-i. Close Hero Camp Basin Ultra-Dense Stratified Grid (r <= 8.2m, step 0.225m) — zero bare gaps in close-ups!
    const addStratifiedShortRing = (
      minR: number,
      maxR: number,
      cellStep: number,
      seedOffset: number,
    ) => {
      let gridIdx = seedOffset;
      for (let gx = -maxR; gx <= maxR; gx += cellStep) {
        for (let gz = -maxR; gz <= maxR; gz += cellStep) {
          gridIdx++;
          const jx = (h01(gridIdx * 3.17 + 1.3) - 0.5) * cellStep * 0.92;
          const jz = (h01(gridIdx * 5.41 + 2.9) - 0.5) * cellStep * 0.92;
          const x = gx + jx;
          const z = gz + jz;

          const r = Math.hypot(x, z + 0.3);
          if (r < minR || r > maxR) continue;
          // Strict wooden deck exclusion (10cm margin for general cover; dense edge tufts fill right to 6cm!)
          if (isBlockedProp(x, z, 0.1)) continue;

          // Keep worn dirt footpath center lightly trodden, feathering lushly along footpath borders!
          const fpDist = distToFootpath(x, z);
          if (fpDist < 0.36) continue;
          if (fpDist < 0.58 && h01(gridIdx * 7.13) > (fpDist - 0.36) / 0.22) continue;

          // Avoid placing dense tufts right inside large solid boulder centers
          let insideBoulder = false;
          for (const rk of rockAnchors) {
            if (rk.isBoulder && Math.hypot(x - rk.x, z - rk.z) < rk.radius * 0.72) {
              insideBoulder = true;
              break;
            }
          }
          if (insideBoulder) continue;

          const y = getMeadowTerrainHeight(x, z);
          sList.push({
            x,
            y: y - 0.014,
            z,
            scale: randScale(gridIdx * 4.23, 0.64, 1.3),
            rotY: h01(gridIdx * 6.71) * Math.PI * 2,
            tiltX: (h01(gridIdx * 8.11) - 0.5) * 0.1,
            tiltZ: (h01(gridIdx * 9.37) - 0.5) * 0.1,
          });
        }
      }
    };

    addStratifiedShortRing(0, 8.2, 0.225, 1);
    addStratifiedShortRing(8.2, 12.2, 0.33, 40000);

    // 1B. Outer 360° Meadow & Alpine Foothills Short Ground Cover (r = 11.4m .. 25.0m)
    for (let i = 0; i < 1650; i++) {
      const a = h01(i * 2.13 + 71.2) * Math.PI * 2;
      const dist = 11.3 + Math.pow(h01(i * 3.41 + 29.5), 0.85) * 13.7;
      const x = Math.sin(a) * dist;
      const z = Math.cos(a) * dist - 0.5;
      if (isBlockedProp(x, z, 0.16)) continue;
      const y = getMeadowTerrainHeight(x, z);
      sList.push({
        x,
        y: y - 0.018,
        z,
        scale: randScale(i * 5.73 + 9, 0.72, 1.3),
        rotY: h01(i * 6.8 + 3) * Math.PI * 2,
        tiltX: (h01(i * 7.9 + 5) - 0.5) * 0.12,
        tiltZ: (h01(i * 8.3 + 2) - 0.5) * 0.12,
      });
    }

    // ==================== LAYER 2: MEDIUM CLUMPS IN NATURAL NOISE-DRIVEN PATCHES ====================
    // 2A. Inner & Mid Camp Patches (clustered organically where world patch noise peaks!)
    for (let i = 0; i < 2450; i++) {
      const a = h01(i * 1.91 + 17.4) * Math.PI * 2;
      const dist = 2.05 + Math.pow(h01(i * 2.77 + 31.1), 0.72) * 13.5;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist - 0.4;
      if (isBlockedProp(x, z, 0.24)) continue;
      if (distToFootpath(x, z) < 0.54) continue;

      // Natural organic meadow patch clustering (creates rich medium grass drifts & textured variety!)
      const pNoise =
        noise2D(x * 0.26 + 4.3, z * 0.26 - 2.1) * 0.65 +
        noise2D(x * 0.68 - 7.1, z * 0.68 + 5.4) * 0.35;
      if (pNoise < 0.46) continue;

      // Don't spawn inside solid boulder centers
      let inBoulder = false;
      for (const rk of rockAnchors) {
        if (rk.isBoulder && Math.hypot(x - rk.x, z - rk.z) < rk.radius * 0.8) {
          inBoulder = true;
          break;
        }
      }
      if (inBoulder) continue;

      const y = getMeadowTerrainHeight(x, z);
      mList.push({
        x,
        y: y - 0.015,
        z,
        scale: randScale(i * 4.89 + 3, 0.6, 1.3),
        rotY: h01(i * 7.31 + 1) * Math.PI * 2,
        tiltX: (h01(i * 9.13) - 0.5) * 0.12,
        tiltZ: (h01(i * 10.27) - 0.5) * 0.12,
      });
    }

    // 2B. Outer Foothill Medium Patch Clumps (r = 14..24.5m)
    for (let i = 0; i < 650; i++) {
      const a = h01(i * 3.17 + 109.2) * Math.PI * 2;
      const dist = 13.8 + h01(i * 4.11 + 43.7) * 10.6;
      const x = Math.sin(a) * dist;
      const z = Math.cos(a) * dist - 0.5;
      if (isBlockedProp(x, z, 0.26)) continue;
      const pNoise = noise2D(x * 0.22 + 4.3, z * 0.22 - 2.1);
      if (pNoise < 0.42) continue;
      const y = getMeadowTerrainHeight(x, z);
      mList.push({
        x,
        y: y - 0.018,
        z,
        scale: randScale(i * 5.19 + 11, 0.7, 1.3),
        rotY: h01(i * 8.41) * Math.PI * 2,
        tiltX: (h01(i * 9.7) - 0.5) * 0.14,
        tiltZ: (h01(i * 11.3) - 0.5) * 0.14,
      });
    }

    // ==================== LAYER 3: SPARSE TALL ACCENT BLADES ====================
    // Curated scenic accents near foreground meadow margins, boulders, bushes & outer path bends
    for (let i = 0; i < 540; i++) {
      const a = h01(i * 4.37 + 211.9) * Math.PI * 2;
      const dist = 2.45 + Math.pow(h01(i * 3.19 + 67.3), 0.78) * 14.5;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist - 0.4;
      if (isBlockedProp(x, z, 0.36)) continue;
      if (distToFootpath(x, z) < 0.74) continue;
      // Keep direct sightline in front of "1 MIN MAX!" signpost crisp & unobstructed
      if (Math.hypot(x - -2.72, z - -0.92) < 0.65) continue;
      // Cluster tall accent blades sparsely in small scenic pockets!
      const tallNoise = noise2D(x * 0.48 - 3.9, z * 0.48 + 8.2);
      if (tallNoise < 0.56) continue;

      const y = getMeadowTerrainHeight(x, z);
      tList.push({
        x,
        y: y - 0.016,
        z,
        scale: randScale(i * 6.13 + 7, 0.6, 1.3),
        rotY: h01(i * 8.91) * Math.PI * 2,
        tiltX: (h01(i * 10.7) - 0.5) * 0.12,
        tiltZ: (h01(i * 11.9) - 0.5) * 0.12,
      });
    }

    // ==================== PERIMETER EDGE TUFTS & GROUNDED CONTACT SHADOWS ====================

    // A. WOODEN DECK PERIMETER EDGE TUFTS (all 4 sides, angled strictly OUTWARD — zero blades poke through deck!)
    const addDeckEdgeTuft = (x: number, z: number, outNx: number, outNz: number, seed: number, allowMedium = true) => {
      const y = getMeadowTerrainHeight(x, z);
      // Slight outward lean away from the wooden sleeper beam so tips cascade organically into the meadow!
      const tiltX = outNz * 0.16;
      const tiltZ = -outNx * 0.16;
      sList.push({
        x,
        y: y - 0.014,
        z,
        scale: randScale(seed * 3.1, 0.64, 1.08),
        rotY: h01(seed * 5.7) * Math.PI * 2,
        tiltX,
        tiltZ,
      });
      if (allowMedium && h01(seed * 7.9) > 0.44) {
        mList.push({
          x: x + outNx * 0.09,
          y: y - 0.015,
          z: z + outNz * 0.09,
          scale: randScale(seed * 9.3, 0.6, 0.96),
          rotY: h01(seed * 11.1) * Math.PI * 2,
          tiltX: tiltX * 1.15,
          tiltZ: tiltZ * 1.15,
        });
      }
      if (allowMedium && h01(seed * 13.7) > 0.84) {
        tList.push({
          x: x + outNx * 0.18,
          y: y - 0.016,
          z: z + outNz * 0.18,
          scale: randScale(seed * 15.1, 0.6, 0.88),
          rotY: h01(seed * 17.3) * Math.PI * 2,
          tiltX: tiltX * 1.1,
          tiltZ: tiltZ * 1.1,
        });
      }
    };

    // Front deck edge (z = +1.37, x = -2.02..+2.02) — dense plush fringe hugging wooden sleeper in wide shots!
    for (let i = 0; i <= 42; i++) {
      const u = i / 42;
      const x = -2.04 + u * 4.08 + (h01(i * 2.7 + 1) - 0.5) * 0.04;
      const z = 1.425 + h01(i * 4.1 + 2) * 0.1;
      addDeckEdgeTuft(x, z, 0, 1, 1000 + i, true);
    }
    // Rear deck edge (z = -1.67, x = -2.02..+2.02)
    for (let i = 0; i <= 30; i++) {
      const u = i / 30;
      const x = -2.04 + u * 4.08 + (h01(i * 3.1 + 4) - 0.5) * 0.05;
      const z = -1.73 - h01(i * 5.3 + 6) * 0.1;
      addDeckEdgeTuft(x, z, 0, -1, 1100 + i, true);
    }
    // Right deck edge (x = +1.97, z = -1.70..+1.42) — hugging outer tent support posts & Tripod Leg 1 corner!
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const z = -1.7 + u * 3.14 + (h01(i * 3.7 + 8) - 0.5) * 0.05;
      const x = 2.035 + h01(i * 6.1 + 9) * 0.1;
      addDeckEdgeTuft(x, z, 1, 0, 1200 + i, true);
    }
    // Left deck edge (x = -1.97, z = -1.70..+1.42) — keep Pip's doorway threshold (z in [-0.46, +0.36]) low & compact!
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const z = -1.7 + u * 3.14 + (h01(i * 4.3 + 11) - 0.5) * 0.05;
      const isDoorstep = z > -0.46 && z < 0.36;
      const x = -2.035 - h01(i * 6.7 + 12) * 0.09;
      addDeckEdgeTuft(x, z, -1, 0, 1300 + i, !isDoorstep);
    }

    // Outer Tent Support Pole & Front Deck Corner Collar Tufts + Contact Shadows
    const tentEdgePoles: Array<[number, number, number, number]> = [
      [2.06, 1.11, 1, 0.3],
      [2.06, -0.15, 1, 0],
      [2.06, -1.41, 1, -0.3],
      [-2.04, 1.12, -1, 0.3],
      [-2.04, -1.4, -1, -0.3],
      [2.04, 1.44, 0.7, 0.7],
      [-2.04, 1.44, -0.7, 0.7],
    ];
    tentEdgePoles.forEach(([px, pz, nx, nz], idx) => {
      shList.push({ x: px, y: 0.011, z: pz, sx: 0.34, sz: 0.34, rotY: 0 });
      addDeckEdgeTuft(px + nx * 0.04, pz + nz * 0.04, nx, nz, 1380 + idx * 3, true);
      addDeckEdgeTuft(px + nx * 0.1, pz + nz * 0.08, nx, nz, 1381 + idx * 3, true);
    });

    // B. TRIPOD LEGS: Grounded Contact Shadows beneath all 3 vintage mahogany tripod feet + snug corner tufts!
    // Exact computed world coordinates of the 3 rubber tripod feet from PhotoBoothStage.tsx:
    const tripodFeet: Array<[number, number, number]> = [
      [1.126, 0.155, 1.02],  // Front-left tripod foot (on wooden deck planks)
      [1.905, 0.155, 0.797], // Outer-right tripod foot (right at deck right edge!)
      [1.321, 0.155, 0.237], // Inner-rear tripod foot (on wooden deck planks)
    ];
    tripodFeet.forEach(([fx, fy, fz]) => {
      shList.push({ x: fx, y: fy, z: fz, sx: 0.26, sz: 0.26, rotY: 0 });
    });
    // Extra snug accent tufts hugging right outside the wooden deck edge next to Tripod Leg 1 ([1.905, 0.797])!
    for (let k = 0; k < 6; k++) {
      const tz = 0.56 + (k / 5) * 0.52;
      const tx = 2.07 + h01(1450 + k * 3.3) * 0.12;
      addDeckEdgeTuft(tx, tz, 1, 0.15, 1450 + k, true);
    }

    // C. OUTSIDE PREP TABLE LEGS (4 olive-steel rubber feet planted directly in grass!)
    const prepTableLegs: Array<[number, number]> = [
      [-2.93, 1.13],
      [-2.31, 1.13],
      [-2.93, 1.63],
      [-2.31, 1.63],
    ];
    prepTableLegs.forEach(([lx, lz], idx) => {
      shList.push({ x: lx, y: 0.011, z: lz, sx: 0.34, sz: 0.34, rotY: 0 });
      for (let t = 0; t < 4; t++) {
        const ang = (t / 4) * Math.PI * 2 + idx * 0.7;
        const rad = 0.075 + h01(1500 + idx * 9 + t) * 0.065;
        const tx = lx + Math.cos(ang) * rad;
        const tz = lz + Math.sin(ang) * rad;
        sList.push({
          x: tx,
          y: -0.014,
          z: tz,
          scale: randScale(1520 + idx * 7 + t, 0.62, 0.98),
          rotY: h01(1550 + idx * 5 + t) * Math.PI * 2,
          tiltX: Math.sin(ang) * 0.14,
          tiltZ: -Math.cos(ang) * 0.14,
        });
      }
    });

    // D. SIGNPOST, STANCHION POSTS & TENT GUY-ROPE STAKES (snug collar tufts + contact shadows!)
    const groundedPosts: Array<[number, number, number]> = [
      [-2.72, -0.92, 0.42], // "1 MIN MAX!" wooden signpost
      [-4.02, -1.04, 0.32], // Stanchion posts
      [-5.26, -1.24, 0.32],
      [-6.48, -1.58, 0.32],
      [-7.58, -2.14, 0.32],
      [-2.95, -3.05, 0.28], // Tent guy-rope wooden stakes
      [-3.35, -2.45, 0.28],
      [3.55, -2.05, 0.28],
      [3.72, -0.15, 0.28],
      [3.55, 1.85, 0.28],
    ];
    groundedPosts.forEach(([px, pz, shSize], idx) => {
      const py = getMeadowTerrainHeight(px, pz);
      shList.push({ x: px, y: py + 0.011, z: pz, sx: shSize, sz: shSize, rotY: 0 });
      for (let t = 0; t < 4; t++) {
        const ang = (t / 4) * Math.PI * 2 + idx * 0.9;
        const rad = 0.11 + h01(1600 + idx * 11 + t) * 0.09;
        const tx = px + Math.cos(ang) * rad;
        const tz = pz + Math.sin(ang) * rad;
        if (isInsideDeck(tx, tz, 0.08)) continue;
        sList.push({
          x: tx,
          y: getMeadowTerrainHeight(tx, tz) - 0.014,
          z: tz,
          scale: randScale(1640 + idx * 9 + t, 0.65, 1.12),
          rotY: h01(1680 + idx * 5 + t) * Math.PI * 2,
          tiltX: Math.sin(ang) * 0.14,
          tiltZ: -Math.cos(ang) * 0.14,
        });
      }
    });

    // E. ROCKS & BOULDERS: Grounded Contact Shadows + Snug Perimeter Collar Tufts around every visible rock!
    rockAnchors.forEach((rk, rIdx) => {
      // Soft dark grounded contact shadow beneath every cobble, stone & scenic boulder
      const shDiam = Math.max(0.28, rk.radius * 2.55);
      shList.push({
        x: rk.x,
        y: rk.y + 0.012,
        z: rk.z,
        sx: shDiam,
        sz: shDiam * 0.94,
        rotY: h01(rIdx * 3.7) * Math.PI * 2,
      });

      // Add snug grass tufts tucked around the rock base (extra lush collars around landmark boulders & foreground stones!)
      const distFromCamp = Math.hypot(rk.x, rk.z);
      if (distFromCamp > 18.0 && !rk.isBoulder) return;

      const tuftCount = rk.isBoulder ? 11 : rk.radius > 0.16 ? 4 : 3;
      for (let t = 0; t < tuftCount; t++) {
        const seed = 2000 + rIdx * 13 + t;
        const ang = (t / tuftCount) * Math.PI * 2 + h01(seed * 2.3) * 0.9;
        const ringR = rk.radius * (0.92 + h01(seed * 3.7) * 0.28) + 0.045;
        const tx = rk.x + Math.cos(ang) * ringR;
        const tz = rk.z + Math.sin(ang) * ringR;
        if (isInsideDeck(tx, tz, 0.1)) continue;

        const ty = getMeadowTerrainHeight(tx, tz);
        const tiltX = Math.sin(ang) * 0.16;
        const tiltZ = -Math.cos(ang) * 0.16;

        sList.push({
          x: tx,
          y: ty - 0.014,
          z: tz,
          scale: randScale(seed * 5.1, 0.62, 1.18),
          rotY: h01(seed * 6.7) * Math.PI * 2,
          tiltX,
          tiltZ,
        });

        // Accent medium & occasional tall tuft hugging larger rocks & boulders!
        if ((rk.isBoulder || rk.radius > 0.18) && t % 2 === 0) {
          mList.push({
            x: tx + Math.cos(ang) * 0.06,
            y: ty - 0.015,
            z: tz + Math.sin(ang) * 0.06,
            scale: randScale(seed * 8.3, 0.62, 1.15),
            rotY: h01(seed * 9.7) * Math.PI * 2,
            tiltX,
            tiltZ,
          });
        }
        if (rk.isBoulder && t % 3 === 0) {
          tList.push({
            x: tx + Math.cos(ang) * 0.12,
            y: ty - 0.016,
            z: tz + Math.sin(ang) * 0.12,
            scale: randScale(seed * 11.3, 0.68, 1.24),
            rotY: h01(seed * 12.9) * Math.PI * 2,
            tiltX,
            tiltZ,
          });
        }
      }
    });

    return { shortList: sList, mediumList: mList, tallList: tList, shadowList: shList };
  }, [rockAnchors]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    const populateGrass = (mesh: THREE.InstancedMesh | null, list: GrassInstanceSpec[]) => {
      if (!mesh) return;
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(g.tiltX, g.rotY, g.tiltZ);
        dummy.scale.setScalar(g.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    populateGrass(shortRef.current, shortList);
    populateGrass(mediumRef.current, mediumList);
    populateGrass(tallRef.current, tallList);

    if (contactShadowRef.current) {
      for (let i = 0; i < shadowList.length; i++) {
        const sh = shadowList[i];
        dummy.position.set(sh.x, sh.y, sh.z);
        dummy.rotation.set(0, sh.rotY, 0);
        dummy.scale.set(sh.sx, 1, sh.sz);
        dummy.updateMatrix();
        contactShadowRef.current.setMatrixAt(i, dummy.matrix);
      }
      contactShadowRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [shortList, mediumList, tallList, shadowList]);

  return (
    <group name="MeadowGrassAndContactShadows3D">
      {/* Grounded Contact Shadow Collar seating the wooden duckboard deck tightly into surrounding grass */}
      <mesh name="DeckPerimeterContactAO" position={[0, 0.01, -0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.52, 3.62]} />
        <meshBasicMaterial map={deckCollarTex} transparent depthWrite={false} />
      </mesh>

      {/* GPU-Instanced Contact Shadows under ALL rocks, boulders, tripod feet, table legs, signpost & stakes! */}
      <instancedMesh
        name="InstancedPropContactAO"
        ref={contactShadowRef}
        args={[geos.shadowDisc, undefined, shadowList.length]}
        frustumCulled={false}
      >
        <meshBasicMaterial map={contactShadowTex} transparent depthWrite={false} />
      </instancedMesh>

      {/* Grass Layer 1: Short, dense ground cover + snug deck/rock/prop edge tufts */}
      <instancedMesh
        name="InstancedGrassLayer1Short"
        ref={shortRef}
        args={[geos.short, materials.shortMat.material, shortList.length]}
        frustumCulled={false}
      />

      {/* Grass Layer 2: Medium arching clumps clustered organically in meadow patches */}
      <instancedMesh
        name="InstancedGrassLayer2Medium"
        ref={mediumRef}
        args={[geos.medium, materials.mediumMat.material, mediumList.length]}
        frustumCulled={false}
      />

      {/* Grass Layer 3: Sparse slender tall accent blades */}
      <instancedMesh
        name="InstancedGrassLayer3Tall"
        ref={tallRef}
        args={[geos.tall, materials.tallMat.material, tallList.length]}
        frustumCulled={false}
      />
    </group>
  );
};
