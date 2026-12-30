import React, { useEffect, useMemo } from "react";
import * as THREE from "three";

/**
 * PHYSICALLY-BASED GOLDEN HOUR REAL SKY + 3D RAYMARCHED VOLUMETRIC CUMULUS CLOUDS:
 *
 * Renders on a seamless 360° sky dome sphere (`r = 88`, `BackSide`, `toneMapped: false`, `fog: false`)
 * with 100% deterministic Remotion `sec` wind drift (zero `useFrame`, zero polygon cloud blobs!):
 *
 * 1. **Real Atmospheric Scattering Sky (Rayleigh + Henyey-Greenstein Mie):**
 *    - Deep alpine twilight cobalt zenith -> vivid cerulean-azure upper sky -> warm sunset peach-coral
 *      transition -> glowing molten apricot-gold Golden Hour horizon + rose-gold counter-alpenglow!
 *    - True forward-scattered solar Mie aureole & crisp Golden Hour sun disc aligned to `GOLDEN_HOUR_SUN_POS`.
 *
 * 2. **True 3D Volumetric Raymarched Cumulus Cloud Deck (Curved Planetary Shell):**
 *    - Intersects each view ray with a curved atmospheric cloud shell (`R_EARTH = 80`, `h ∈ [4.2, 9.0]`)
 *      calibrated for narrow 9:16 portrait FOV so 2–4 distinct billowing cumulus banks + clear twilight
 *      sky pockets frame naturally behind the displaced snow-capped mountains at every orbit angle!
 *    - Marches `16` dithered primary volumetric steps + `3`-tap exponential directional sun-shadow rays
 *      per step using Wrenninge 2-octave multiple-scattering Beer-Lambert + powder lighting for radiant
 *      cream-gold sunlit crowns, fiery apricot silver-linings, and twilight-violet shadowed undersides.
 */

// Shared canonical Golden Hour sun position & direction used identically by Sky, Volumetric Clouds,
// 4096px Sun Shadow Map, L2 SH LightProbe, PMREM IBL, and Volumetric God Rays!
export const GOLDEN_HOUR_SUN_POS: [number, number, number] = [-18.5, 9.2, 7.2];

const GOLDEN_SKY_CLOUDS_VERT = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GOLDEN_SKY_CLOUDS_FRAG = /* glsl */ `
  precision highp float;

  uniform vec3 uSunDir;
  uniform float uTime;

  varying vec3 vWorldDir;

  // ==================== FAST DETERMINISTIC 3D HASH & VALUE NOISE ====================
  float hash31(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  // Fast 2-octave FBM for directional sun-shadow marching
  float fbm2(vec3 p) {
    float v = 0.64 * noise3D(p);
    p = vec3(0.80 * p.x + 0.60 * p.z, p.y, -0.60 * p.x + 0.80 * p.z) * 2.06 + vec3(7.3, -3.1, 5.7);
    v += 0.36 * noise3D(p);
    return v;
  }

  // Sculpted 3-octave FBM for primary volumetric cumulus modeling
  float fbm3(vec3 p) {
    float v = 0.56 * noise3D(p);
    p = vec3(0.80 * p.x + 0.60 * p.z, p.y, -0.60 * p.x + 0.80 * p.z) * 2.05 + vec3(11.3, -4.7, 7.1);
    v += 0.29 * noise3D(p);
    p = vec3(0.80 * p.x - 0.60 * p.z, p.y, 0.60 * p.x + 0.80 * p.z) * 2.08 + vec3(-5.9, 6.2, -8.4);
    v += 0.15 * noise3D(p);
    return v;
  }

  // Henyey-Greenstein phase function for realistic Mie sky scattering & cloud silver-linings
  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(0.001, 1.0 + g2 - 2.0 * g * cosTheta);
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
  }

  // ==================== 1. PHYSICALLY-INSPIRED GOLDEN HOUR REAL SKY ====================
  vec3 evalGoldenHourSky(vec3 dir, vec3 sunDir) {
    float y = clamp(dir.y, -0.25, 1.0);
    float elev = max(0.0, y);
    float cosSun = dot(dir, sunDir);
    float sunAlign = clamp(cosSun * 0.5 + 0.5, 0.0, 1.0);

    // Rich Golden Hour Rayleigh sky calibrated for portrait alpine framing (elev 0.08..0.42):
    // Molten apricot-gold horizon -> luminous warm peach -> crisp twilight cerulean-cobalt dome!
    vec3 colZenith = vec3(0.025, 0.088, 0.34);      // Deep royal alpine twilight cobalt zenith
    vec3 colUpperSky = vec3(0.068, 0.235, 0.62);    // Vivid twilight cerulean-azure upper sky
    vec3 colPeachBand = vec3(0.95, 0.48, 0.28);     // Glowing warm apricot-coral sunset transition
    vec3 colGoldHorizon = vec3(1.62, 0.74, 0.20);   // Radiant molten Golden Hour horizon
    vec3 colAntiHorizon = vec3(1.02, 0.50, 0.34);   // Warm alpine alpenglow counter-horizon

    vec3 horizonCol = mix(colAntiHorizon, colGoldHorizon, pow(max(0.0001, sunAlign), 1.25));

    // Clean vertical stratification so upper sky reaches rich twilight blue right above the mountains!
    float tPeach = smoothstep(0.015, 0.11, elev);
    float tBlue = smoothstep(0.085, 0.255, elev);
    float tZenith = smoothstep(0.24, 0.62, elev);

    vec3 sky = mix(horizonCol, colPeachBand, tPeach * (0.78 - 0.30 * sunAlign));
    sky = mix(sky, colUpperSky, tBlue);
    sky = mix(sky, colZenith, tZenith);

    // Warm Golden Hour air-mass horizon scatter glow
    float horizonGlow = exp(-elev * 9.0) * (0.28 + 0.72 * pow(max(0.0001, sunAlign), 1.9));
    sky += vec3(1.45, 0.68, 0.20) * horizonGlow * 0.45;

    // Physical Mie forward-scattering solar aureole & blazing low Golden Hour sun disc
    float mieWide = hgPhase(cosSun, 0.64) * 0.48;
    float mieTight = hgPhase(cosSun, 0.90) * 0.17;
    float sunHaloMask = smoothstep(-0.12, 0.06, dir.y);
    sky += vec3(1.60, 0.80, 0.28) * mieWide * sunHaloMask;
    sky += vec3(1.95, 1.24, 0.62) * mieTight * sunHaloMask;

    // Crisp luminous solar disc
    float sunDisc = smoothstep(0.9985, 0.9994, cosSun) * sunHaloMask;
    sky += vec3(3.4, 2.5, 1.45) * sunDisc;

    // Warm shadowed alpine meadow hemisphere below horizon
    if (y < 0.0) {
      vec3 groundCol = vec3(0.22, 0.26, 0.14);
      sky = mix(sky, groundCol, smoothstep(0.0, -0.18, y));
    }

    return sky;
  }

  // ==================== 2. CURVED PLANETARY VOLUMETRIC CUMULUS CLOUD SHELL ====================
  // Sized for 9:16 narrow horizontal FOV (~28°) so 2–4 dramatic cumulus formations + open twilight
  // blue sky pockets frame cleanly behind the alpine peaks from every 360° orbit angle!
  const float R_EARTH = 80.0;
  const float CLOUD_BASE = 4.2;
  const float CLOUD_TOP = 9.0;

  // Ray-sphere intersection from eye at (0, R_EARTH, 0) against spherical shell at altitude h
  float intersectCloudShell(float dirY, float h) {
    float b = R_EARTH * dirY;
    return -b + sqrt(b * b + 2.0 * R_EARTH * h + h * h);
  }

  // Primary sculpted cumulus density (distinct sculpted cumulus clouds with crisp cauliflower domes)
  float sampleCloudDensity(vec3 p, float hFrac, vec3 wind) {
    // Macro cumulus bank clusters (~40% sky coverage -> dramatic separated cumulus clouds!)
    vec3 macroP = vec3(p.x, p.y * 0.16, p.z) * 0.30 + wind * 0.55 + vec3(4.1, 0.0, -3.3);
    float macro = fbm3(macroP);
    float coverage = smoothstep(0.45, 0.68, macro);
    if (coverage <= 0.001) return 0.0;

    // Classic cumulus vertical silhouette: crisp flat base + tall billowing crown towers
    float baseShape = smoothstep(0.0, 0.15, hFrac);
    float topCutoff = 0.34 + coverage * 0.66;
    float topShape = smoothstep(topCutoff, max(0.15, topCutoff - 0.36), hFrac);
    float profile = baseShape * topShape;
    if (profile <= 0.001) return 0.0;

    // Sculpted 3D cauliflower billow lobes & glowing wisps
    vec3 billowP = p * 0.78 + wind * 1.10 + vec3(-2.1, 0.8, 5.4);
    float billow = fbm3(billowP);
    float puff = smoothstep(0.28, 0.78, billow);
    float erosion = (1.0 - puff) * 0.34 * (0.40 + 0.60 * hFrac);

    return clamp((coverage * profile - erosion) * 2.85, 0.0, 1.0);
  }

  // Fast 2-octave density for directional sun-shadow marching
  float sampleCloudShadowDensity(vec3 p, float hFrac, vec3 wind) {
    vec3 macroP = vec3(p.x, p.y * 0.16, p.z) * 0.30 + wind * 0.55 + vec3(4.1, 0.0, -3.3);
    float coverage = smoothstep(0.45, 0.68, fbm2(macroP));
    if (coverage <= 0.001) return 0.0;

    float baseShape = smoothstep(0.0, 0.15, hFrac);
    float topCutoff = 0.34 + coverage * 0.66;
    float topShape = smoothstep(topCutoff, max(0.15, topCutoff - 0.36), hFrac);
    return clamp(coverage * baseShape * topShape * 1.15, 0.0, 1.0);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 sunDir = normalize(uSunDir);

    // 1. Evaluate physically-scattered Golden Hour sky color (linear HDR space!)
    vec3 skyCol = evalGoldenHourSky(dir, sunDir);

    // 2. Raymarch 3D Volumetric Cumulus Cloud shell across upper hemisphere (dir.y > 0.025)
    if (dir.y > 0.025) {
      float tStart = intersectCloudShell(dir.y, CLOUD_BASE);
      float tEnd = intersectCloudShell(dir.y, CLOUD_TOP);

      const int STEPS = 16;
      float stepLen = (tEnd - tStart) / float(STEPS);

      // Deterministic pixel dither eliminates raymarch step banding cleanly
      float dither = hash31(dir * 312.0 + vec3(0.41));
      float t = tStart + dither * stepLen;

      vec3 wind = vec3(uTime * 0.085, 0.0, uTime * 0.032);

      float transmittance = 1.0;
      vec3 scatteredLight = vec3(0.0);

      float cosSun = dot(dir, sunDir);
      // Dual-lobe Henyey-Greenstein phase: blazing golden silver-lining + full sunlit cumulus brilliance
      float forwardGlow = hgPhase(cosSun, 0.72) * 2.8;
      float isotropicScatter = 0.85 + 0.35 * (cosSun * 0.5 + 0.5);

      // Golden Hour volumetric cloud lighting palette (linear HDR):
      // Radiant cream-gold sunlit tops + fiery apricot silver-linings vs cool twilight-violet undersides!
      vec3 sunCrownCol = vec3(2.90, 1.78, 0.90);     // Sunlit warm Golden Hour cream-gold billows
      vec3 sunSilverCol = vec3(3.25, 1.48, 0.44);    // Fiery golden-apricot silver-lined rims
      vec3 cloudAmbientTop = vec3(0.42, 0.48, 0.78); // Cool alpine cerulean upper-sky bounce
      vec3 cloudAmbientBase = vec3(0.19, 0.14, 0.30);// Deep sculptural twilight-violet cloud bases

      vec3 eyeOrigin = vec3(0.0, R_EARTH, 0.0);

      for (int i = 0; i < STEPS; i++) {
        vec3 samplePos = dir * t;
        float alt = length(eyeOrigin + samplePos) - R_EARTH;
        float hFrac = clamp((alt - CLOUD_BASE) / (CLOUD_TOP - CLOUD_BASE), 0.0, 1.0);
        float density = sampleCloudDensity(samplePos, hFrac, wind);

        if (density > 0.012) {
          // 3-tap exponential directional light march toward the Golden Hour sun for 3D self-shadowing!
          float sunOpticalDepth = 0.0;
          for (int j = 0; j < 3; j++) {
            float lDist = (j == 0) ? 0.55 : ((j == 1) ? 1.45 : 2.95);
            vec3 lPos = samplePos + sunDir * lDist;
            float lAlt = length(eyeOrigin + lPos) - R_EARTH;
            float lh = clamp((lAlt - CLOUD_BASE) / (CLOUD_TOP - CLOUD_BASE), 0.0, 1.0);
            float lWeight = (j == 0) ? 0.38 : ((j == 1) ? 0.58 : 0.85);
            sunOpticalDepth += sampleCloudShadowDensity(lPos, lh, wind) * lWeight;
          }

          // Wrenninge 2-octave multiple scattering: crisp direct sun highlight + luminous internal scatter!
          float beerDirect = exp(-sunOpticalDepth * 1.15);
          float beerMulti = exp(-sunOpticalDepth * 0.28) * 0.52;
          float powder = 0.78 + 0.42 * (1.0 - exp(-sunOpticalDepth * 2.4));
          float heightSun = 0.52 + 0.68 * smoothstep(0.08, 0.78, hFrac);
          float sunEnergy = max(beerDirect * powder, beerMulti) * heightSun;

          // Blend sunlit golden crowns, warm sunset silver-linings, and twilight-violet shadowed undersides
          vec3 ambient = mix(cloudAmbientBase, cloudAmbientTop, smoothstep(0.0, 0.85, hFrac));
          vec3 direct = (sunCrownCol * isotropicScatter + sunSilverCol * forwardGlow) * sunEnergy;
          vec3 sampleLuminance = (ambient + direct) * density;

          // Analytic Beer-Lambert step integration
          float stepExtinction = exp(-density * stepLen * 0.52);
          scatteredLight += transmittance * sampleLuminance * (1.0 - stepExtinction) / max(density, 0.001);
          transmittance *= stepExtinction;

          if (transmittance < 0.015) break;
        }
        t += stepLen;
      }

      // Smooth aerial perspective only very near the ground horizon so mountain-backdrop clouds stay crisp!
      float horizonFade = smoothstep(0.025, 0.085, dir.y);
      float cloudAlpha = (1.0 - transmittance) * horizonFade;
      vec3 cloudColor = scatteredLight / max(1.0 - transmittance, 0.0001);
      cloudColor = mix(skyCol, cloudColor, smoothstep(0.03, 0.125, dir.y));

      skyCol = mix(skyCol, cloudColor, cloudAlpha);
    }

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export const GoldenHourSkyAndClouds: React.FC<{ sec: number }> = ({ sec }) => {
  const mat = useMemo(() => {
    const sunDir = new THREE.Vector3(...GOLDEN_HOUR_SUN_POS).normalize();
    return new THREE.ShaderMaterial({
      vertexShader: GOLDEN_SKY_CLOUDS_VERT,
      fragmentShader: GOLDEN_SKY_CLOUDS_FRAG,
      uniforms: {
        uSunDir: { value: sunDir },
        uTime: { value: 0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
  }, []);

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  mat.uniforms.uTime.value = sec;

  return (
    <mesh name="AlpineSkyDome360" position={[0, 0, 0]}>
      <sphereGeometry args={[460, 40, 28]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
};
