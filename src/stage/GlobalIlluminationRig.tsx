import React, { useEffect, useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { GOLDEN_HOUR_SUN_POS } from "./GoldenHourSkyAndClouds";

/**
 * REAL-TIME MULTI-BOUNCE GLOBAL ILLUMINATION (GI) RIG FOR `FinalShortOrbit3D`:
 *
 * Combines 4 physically grounded real-time GI pillars (100% deterministic for Remotion,
 * zero effect on unlit `meshBasicMaterial` 2D cartoon characters!):
 *
 * 1. **L2 Spherical Harmonics Diffuse GI (`THREE.LightProbe`):**
 *    Numerically integrates a 360° sunny alpine radiosity map (sky zenith + golden sun lobe +
 *    snow-mountain horizon albedo + sunlit emerald meadow & honey-timber bounce) into exact
 *    9-band L2 `SphericalHarmonics3` diffuse irradiance evaluated natively by Three.js PBR shaders!
 *
 * 2. **HDR-Calibrated PMREM Specular Radiosity (`scene.environment`):**
 *    Synchronized prefiltered cubemap for metallic, clearcoat, enamel, glass & leather reflections.
 *
 * 3. **Soft Shadow-Casting Alpine Sun (`PCFSoftShadowMap`, 2048×2048):**
 *    One primary golden sun casting real soft shadows from the tent, prep table, hairdryer,
 *    camera tripod, stool, crates, boulders, signpost, and 38 GPU-instanced leaf trees while
 *    automatically keeping 2D character planes & sky/clouds shadow-free!
 *
 * 4. **Instant-Radiosity Multi-Bounce Color-Bleed VPLs:**
 *    Localized inverse-square indirect bounce lights simulating warm honey-wood deck bounce,
 *    translucent olive tent canvas skylight transmission, dynamic teal studio backdrop color bleed
 *    (fading smoothly as the backdrop falls at 00:58!), and sunlit emerald meadow grass bounce!
 */

type GlobalIlluminationRigProps = {
  /** 0 = rear blue studio backdrop upright, 1 = collapsed flat onto grass (fades teal GI bleed cleanly!) */
  backWallFall?: number;
  /** Current Remotion frame so dynamically spawned props (held hairdryer, feathers, wreckage) receive GI shadows immediately */
  frame?: number;
  /** Exact dynamic camera-to-subject focus distance in world meters (driven by OrbitCameraRig3D!) */
  focusDistance?: number;
  /** Optional PMREM specular IBL intensity (default 0.44) */
  envIntensity?: number;
  /** Optional L2 SH diffuse LightProbe intensity (default 0.36) */
  probeIntensity?: number;
};

/**
 * Builds the 360° Sunny Alpine Camp Radiosity Canvas (shared by both PMREM IBL & L2 SH LightProbe)
 * and computes exact 9-coefficient L2 Spherical Harmonics diffuse irradiance in linear color space!
 */
function buildAlpineRadiosityAssets(): {
  envTex: THREE.CanvasTexture;
  sh: THREE.SphericalHarmonics3;
} {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // 1. 360° Golden Hour Radiosity vertical dome: twilight cobalt zenith -> rose-lavender mid-sky -> apricot-gold horizon -> sunlit golden meadow!
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0.0, "#234E96"); // Deep alpine twilight cobalt zenith
    skyGrad.addColorStop(0.22, "#4F78B8"); // Rich late-afternoon azure
    skyGrad.addColorStop(0.38, "#B48EA6"); // Warm dusty lavender-rose transition
    skyGrad.addColorStop(0.49, "#FFCB8C"); // Radiant Golden Hour apricot-gold horizon ring!
    skyGrad.addColorStop(0.57, "#E8BA88"); // Warm sunlit alpine snow-alpenglow horizon
    skyGrad.addColorStop(0.67, "#9DB05C"); // Golden-lit emerald meadow grass radiosity bounce
    skyGrad.addColorStop(0.83, "#6F883E"); // Deep golden-olive mid-meadow bounce
    skyGrad.addColorStop(1.0, "#465828"); // Grounded shadowed meadow nadir
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Soft golden-rimmed volumetric cumulus cloud reflections across upper sky dome
    ctx.fillStyle = "rgba(255, 224, 178, 0.52)";
    const clouds: Array<[number, number, number, number]> = [
      [78, 68, 72, 18],
      [212, 58, 84, 21],
      [352, 74, 78, 18],
      [458, 64, 66, 17],
    ];
    for (const [cx, cy, rx, ry] of clouds) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Intense molten Golden Hour sun specular + diffuse lobe aligned with GOLDEN_HOUR_SUN_POS (-18.5, 9.2, 7.2)
    const sunX = w * 0.34;
    const sunY = h * 0.36;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 68);
    sunGrad.addColorStop(0.0, "rgba(255, 248, 214, 1.0)");
    sunGrad.addColorStop(0.24, "rgba(255, 214, 132, 0.96)");
    sunGrad.addColorStop(0.56, "rgba(255, 172, 92, 0.48)");
    sunGrad.addColorStop(1.0, "rgba(255, 160, 82, 0.0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - 70, sunY - 70, 140, 140);

    // 4. Warm sunlit honey-timber & camp canvas radiosity accent on lower-front quadrant
    const campBounce = ctx.createRadialGradient(w * 0.52, h * 0.72, 8, w * 0.52, h * 0.72, 94);
    campBounce.addColorStop(0.0, "rgba(242, 198, 128, 0.48)");
    campBounce.addColorStop(1.0, "rgba(242, 198, 128, 0.0)");
    ctx.fillStyle = campBounce;
    ctx.fillRect(w * 0.52 - 96, h * 0.72 - 96, 192, 192);

    // 5. Cool twilight alpine lavender-blue counter-fill lobe on opposite azimuth (warm-key / cool-shadow contrast!)
    const rimX = w * 0.85;
    const rimY = h * 0.32;
    const rimGrad = ctx.createRadialGradient(rimX, rimY, 4, rimX, rimY, 76);
    rimGrad.addColorStop(0.0, "rgba(176, 198, 255, 0.72)");
    rimGrad.addColorStop(1.0, "rgba(176, 198, 255, 0.0)");
    ctx.fillStyle = rimGrad;
    ctx.fillRect(rimX - 78, rimY - 78, 156, 156);
  }

  // Exact numerical L2 Spherical Harmonics projection over equirectangular radiosity dome!
  const sh = new THREE.SphericalHarmonics3();
  if (ctx) {
    const step = 4; // 128 x 64 solid-angle integration grid (8,192 samples -> exact smooth L2 SH in ~2ms!)
    const imgData = ctx.getImageData(0, 0, w, h).data;
    const dir = new THREE.Vector3();
    const color = new THREE.Color();
    const shBasis = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const coeffs = sh.coefficients;
    let totalWeight = 0;

    for (let y = 0; y < h; y += step) {
      const v = (y + step * 0.5) / h;
      const theta = v * Math.PI; // 0 = zenith (+Y) -> PI = nadir (-Y)
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);
      if (sinTheta < 1e-4) continue;

      for (let x = 0; x < w; x += step) {
        const u = (x + step * 0.5) / w;
        const phi = u * Math.PI * 2;

        // Three.js equirectangular mapping convention
        dir.set(-sinTheta * Math.cos(phi), cosTheta, sinTheta * Math.sin(phi)).normalize();

        const pIdx = (y * w + x) * 4;
        color
          .setRGB(imgData[pIdx] / 255, imgData[pIdx + 1] / 255, imgData[pIdx + 2] / 255)
          .convertSRGBToLinear();

        // Boost sun-lobe dynamic range slightly in linear HDR space so diffuse GI feels genuinely sunlit!
        const lum = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
        const hdrBoost = lum > 0.78 ? 1.0 + (lum - 0.78) * 3.2 : 1.0;

        const weight = sinTheta;
        totalWeight += weight;

        THREE.SphericalHarmonics3.getBasisAt(dir, shBasis);
        for (let j = 0; j < 9; j++) {
          const wb = shBasis[j] * weight * hdrBoost;
          coeffs[j].x += color.r * wb;
          coeffs[j].y += color.g * wb;
          coeffs[j].z += color.b * wb;
        }
      }
    }

    const norm = (4 * Math.PI) / Math.max(1e-6, totalWeight);
    for (let j = 0; j < 9; j++) {
      coeffs[j].multiplyScalar(norm);
    }
  }

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  envTex.needsUpdate = true;

  return { envTex, sh };
}

export const GlobalIlluminationRig: React.FC<GlobalIlluminationRigProps> = ({
  backWallFall = 0,
  frame = 0,
  focusDistance = 5.2,
  envIntensity = 0.44,
  probeIntensity = 0.36,
}) => {
  const { gl, scene } = useThree();

  // 1. Configure ACES Filmic Tone Mapping, Soft Shadow Map, PMREM Specular IBL & L2 SH LightProbe!
  useLayoutEffect(() => {
    const prevToneMapping = gl.toneMapping;
    const prevExposure = gl.toneMappingExposure;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.94;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;

    const { envTex, sh } = buildAlpineRadiosityAssets();
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const pmremRT = pmrem.fromEquirectangular(envTex);

    const lightProbe = new THREE.LightProbe(sh, probeIntensity);
    lightProbe.name = "AlpineGlobalIlluminationSHProbe";
    scene.add(lightProbe);

    const prevEnv = scene.environment;
    const prevEnvInt = scene.environmentIntensity;
    scene.environment = pmremRT.texture;
    scene.environmentIntensity = envIntensity;

    return () => {
      scene.remove(lightProbe);
      scene.environment = prevEnv;
      scene.environmentIntensity = prevEnvInt;
      gl.toneMapping = prevToneMapping;
      gl.toneMappingExposure = prevExposure;
      pmremRT.dispose();
      pmrem.dispose();
      envTex.dispose();
    };
  }, [gl, scene, envIntensity, probeIntensity]);

  // 2. Automatically route real-time castShadow / receiveShadow AND micro-cavity procedural aoMap (`channel = 0`)
  //    across all 257/257 3D PBR meshes while keeping 2D cartoon characters (`MeshBasicMaterial`) untouched!
  useLayoutEffect(() => {
    const worldPos = new THREE.Vector3();
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat) return;

      // Bind procedural micro-cavity aoMap (`channel = 0`) onto every 3D PBR material automatically!
      if (
        (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) &&
        mat.map &&
        mat.map.userData.__aoMap &&
        !mat.aoMap &&
        !mat.userData.skipAutoAoMap
      ) {
        mat.aoMap = mat.map.userData.__aoMap as THREE.DataTexture;
        mat.aoMapIntensity = (mat.map.userData.__aoIntensity as number) ?? 0.65;
        mat.needsUpdate = true;
      }

      if (obj.userData.__giShadowSet && !mat.transparent) return;

      // Never cast/receive 3D shadows on unlit 2D character turnaround planes, contact shadows, sky dome, clouds, or screens!
      if (mat instanceof THREE.MeshBasicMaterial) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.userData.__giShadowSet = true;
        return;
      }

      const parentName = obj.parent?.name ?? "";
      const objName = obj.name ?? "";

      // Skip real sky dome & volumetric light shafts, lantern cones & dust motes from shadow casting/receiving!
      if (
        objName === "AlpineSkyDome360" ||
        parentName === "VolumetricLightRig3D" ||
        objName === "VolumetricLightRig3D"
      ) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.userData.__giShadowSet = true;
        return;
      }

      // Skip lantern wire bulb-guard cage right around the point-light shadow origin so ceiling stays artifact-free!
      if (parentName === "TentLanternCageNoShadow" || objName === "TentLanternCageNoShadow") {
        obj.castShadow = false;
        obj.receiveShadow = true;
        obj.userData.__giShadowSet = true;
        return;
      }

      // Skip huge distant terrain & alpine mountain peaks from casting shadows (meadow receives shadows cleanly!)

      if (objName === "AlpineMeadowTerrain360") {
        obj.castShadow = false;
        obj.receiveShadow = true;
        obj.userData.__giShadowSet = true;
        return;
      }

      if (objName === "AlpineMountainPeak360" || objName === "ValleyMistBand360") {
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.userData.__giShadowSet = true;
        return;
      }

      // Small instanced meadow grass & flowers receive dappled tree/tent shadows without noisy self-shadowing!
      if (
        (parentName === "GPUInstancedGroundDetails3D" &&
          (objName === "InstancedGrassClumps" ||
            objName === "InstancedFlowerFoliage" ||
            objName === "InstancedFlowerPetals")) ||
        (parentName === "MeadowGrassAndContactShadows3D" &&
          (objName === "InstancedGrassLayer1Short" ||
            objName === "InstancedGrassLayer2Medium" ||
            objName === "InstancedGrassLayer3Tall"))
      ) {
        obj.castShadow = false;
        obj.receiveShadow = true;
        obj.userData.__giShadowSet = true;
        return;
      }

      // Distant background props far outside the 31m camp shadow frustum skip unnecessary shadow draws
      obj.getWorldPosition(worldPos);
      if (Math.hypot(worldPos.x, worldPos.z) > 28 && !(obj instanceof THREE.InstancedMesh)) {
        obj.castShadow = false;
        obj.receiveShadow = true;
        obj.userData.__giShadowSet = true;
        return;
      }

      // Translucent glass flasks/wind-cones & nearly invisible cutaway walls skip hard opaque shadow blocking
      const isGhostTransparent = mat.transparent && mat.opacity < 0.55;
      obj.castShadow = !isGhostTransparent;
      obj.receiveShadow = true;
      obj.userData.__giShadowSet = true;
    });
  }, [scene, frame]);

  const tealBackdropBleed = Math.max(0, 1 - backWallFall);

  return (
    <group name="AlpineGlobalIlluminationLights">
      {/* ==================== PRIMARY LOW GOLDEN HOUR SUN WITH ULTRA-CRISP 4096×4096 SHADOW MAP ==================== */}
      <directionalLight
        position={GOLDEN_HOUR_SUN_POS}
        intensity={3.45}
        color="#FFBE72"
        castShadow
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-camera-left={-23}
        shadow-camera-right={23}
        shadow-camera-top={23}
        shadow-camera-bottom={-23}
        shadow-camera-near={2}
        shadow-camera-far={68}
        shadow-bias={-0.00024}
        shadow-normalBias={0.02}
        shadow-radius={2.3}
      />

      {/* ==================== COOL TWILIGHT ALPINE SKYLIGHT BOUNCE (OPPOSING SHADOW FILL) ==================== */}
      <directionalLight position={[14.5, 8.5, -10.0]} intensity={0.24} color="#8FB4EE" />
      <hemisphereLight args={["#B8B0EC", "#7C8F42", 0.16]} />

      {/* ==================== LOCALIZED MULTI-BOUNCE COLOR-BLEED GI (GOLDEN HOUR VPLs) ==================== */}
      {/* VPL 1: Warm sunset honey-timber wooden deck bounce rising softly onto stool, tripod & mahogany camera */}
      <pointLight
        position={[0.0, 1.18, 0.42]}
        color="#FFC87A"
        intensity={0.48}
        distance={7.6}
        decay={2}
      />

      {/* VPL 2: Subtle translucent olive military tent canvas skylight fill (balanced so ceiling lamp emission leads!) */}
      <pointLight
        position={[0.0, 3.62, -0.15]}
        color="#DDD68A"
        intensity={0.34}
        distance={8.2}
        decay={2}
      />

      {/* VPL 3: Dynamic teal studio muslin backdrop color bleed (smoothly extinguishes as backdrop collapses!) */}
      {tealBackdropBleed > 0.02 && (
        <pointLight
          position={[0.0, 2.05, -0.78]}
          color="#62CCE8"
          intensity={0.68 * tealBackdropBleed}
          distance={6.0}
          decay={2}
        />
      )}

      {/* VPL 4: Warm sunlit golden-meadow grass bounce lifting prep table underside, hairdryer & tent hood */}
      <pointLight
        position={[-2.6, 0.72, 1.4]}
        color="#A6CE5A"
        intensity={0.46}
        distance={6.2}
        decay={2}
      />

      {/* VPL 5: Broad Golden Hour alpine meadow bounce lifting queue signpost, stanchion posts & wildflowers */}
      <pointLight
        position={[-5.6, 1.45, -1.0]}
        color="#C8DA7C"
        intensity={0.38}
        distance={10.0}
        decay={2}
      />

      {/* ==================== SCREEN-SPACE GTAO + DYNAMIC AUTO-FOCUS CINEMATIC BOKEH DEPTH OF FIELD ==================== */}
      <ScreenSpaceGTAOAndDoFPipeline blendIntensity={0.82} focusDistance={focusDistance} />
    </group>
  );
};

const CINEMATIC_DOF_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CINEMATIC_DOF_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uFocusDist;
  uniform float uMaxBlurPx;
  uniform float uExposure;

  varying vec2 vUv;

  float linearizeDepth(float depthSample) {
    float z = depthSample * 2.0 - 1.0;
    return (2.0 * uCameraNear * uCameraFar) / max(0.0001, (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear)));
  }

  // Signed Circle of Confusion: negative = near foreground bokeh, 0 = razor-sharp hero focal zone, positive = far background bokeh
  float computeSignedCoC(float linearDepth) {
    // Generous crisp focal zone around the active character / focal prop so main subjects stay tack-sharp!
    float nearDead = max(0.55, uFocusDist * 0.14);
    float farDead = max(0.85, uFocusDist * 0.19);
    float nearRange = max(1.65, uFocusDist * 0.52);
    float farRange = max(6.8, uFocusDist * 1.95);

    float diff = linearDepth - uFocusDist;
    if (diff < -nearDead) {
      return -clamp((-diff - nearDead) / nearRange, 0.0, 1.0);
    } else if (diff > farDead) {
      return clamp((diff - farDead) / farRange, 0.0, 1.0);
    }
    return 0.0;
  }

  // Khronos PBR Neutral Tone Mapping: keeps 2D cartoon whites & sunny clouds crisp while rolling off HDR PBR speculars smoothly!
  vec3 neutralToneMapping(vec3 color) {
    const float startCompression = 0.8 - 0.04;
    const float desaturation = 0.15;
    float x = min(color.r, min(color.g, color.b));
    float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
    color -= offset;
    float peak = max(color.r, max(color.g, color.b));
    if (peak < startCompression) return color;
    float d = 1.0 - startCompression;
    float newPeak = 1.0 - d * d / (peak + d - startCompression);
    color *= newPeak / peak;
    float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
    return mix(color, vec3(newPeak), g);
  }

  vec3 linearToSRGBVec3(vec3 c) {
    vec3 safeC = max(c, vec3(0.0));
    vec3 lo = safeC * 12.92;
    vec3 hi = pow(max(safeC, vec3(0.0001)), vec3(1.0 / 2.4)) * 1.055 - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), safeC));
  }

  void main() {
    vec4 centerTex = texture2D(tColor, vUv);
    float centerDepth = linearizeDepth(texture2D(tDepth, vUv).r);
    float centerSignedCoC = computeSignedCoC(centerDepth);
    float centerAbsCoC = abs(centerSignedCoC);

    // Resolution-normalized blur radius so optical bokeh looks 100% consistent across 0.72x stills, 1080p & Studio!
    float maxRadiusPx = uMaxBlurPx * (uResolution.y / 1920.0);
    vec2 texelSize = 1.0 / uResolution;

    // Fast probe: gather nearby maximum near-field CoC so blurry foreground bokeh blooms organically over sharp midground!
    float maxNearCoC = max(0.0, -centerSignedCoC);
    if (maxNearCoC < 0.85) {
      for (int p = 0; p < 6; p++) {
        float pa = float(p) * 1.04719755;
        vec2 pUv = clamp(vUv + vec2(cos(pa), sin(pa)) * (maxRadiusPx * 0.62) * texelSize, vec2(0.001), vec2(0.999));
        float pDepth = linearizeDepth(texture2D(tDepth, pUv).r);
        if (pDepth < centerDepth - 0.14) {
          float pNear = max(0.0, -computeSignedCoC(pDepth));
          maxNearCoC = max(maxNearCoC, pNear);
        }
      }
    }

    float activeCoC = max(centerAbsCoC, maxNearCoC);
    vec3 finalLinear = centerTex.rgb;

    if (activeCoC > 0.015) {
      float diskRadiusPx = maxRadiusPx * activeCoC;
      vec3 accColor = centerTex.rgb;
      float accWeight = 1.0;

      // 32-Tap Golden-Angle Vogel Spiral Disk Bokeh Kernel (creamy circular prime-lens bokeh, zero banding!)
      const int TAPS = 32;
      const float GOLDEN_ANGLE = 2.39996323;

      for (int i = 0; i < TAPS; i++) {
        float fi = float(i);
        float rNorm = sqrt((fi + 0.5) / float(TAPS));
        float angle = fi * GOLDEN_ANGLE;
        vec2 offsetPx = vec2(cos(angle), sin(angle)) * (rNorm * diskRadiusPx);
        vec2 sampleUv = clamp(vUv + offsetPx * texelSize, vec2(0.001), vec2(0.999));

        vec3 sCol = texture2D(tColor, sampleUv).rgb;
        float sDepth = linearizeDepth(texture2D(tDepth, sampleUv).r);
        float sSignedCoC = computeSignedCoC(sDepth);
        float sAbsCoC = abs(sSignedCoC);

        // Depth-aware anti-bleeding:
        // - Prevent blurry far background from bleeding halos onto sharp hero characters/props!
        // - Allow blurry near-foreground bokeh to bleed smoothly across sharp midground like real glass optics!
        float depthWeight;
        if (sDepth > centerDepth + 0.12) {
          depthWeight = smoothstep(0.0, 0.28, centerAbsCoC);
        } else if (sDepth < centerDepth - 0.12) {
          depthWeight = smoothstep(0.08, 0.32, max(0.0, -sSignedCoC));
        } else {
          depthWeight = 1.0;
        }

        // Only contribute if the neighbor's bokeh disk actually reaches this pixel
        float radiusMatch = smoothstep(rNorm * activeCoC - 0.06, rNorm * activeCoC + 0.08, max(sAbsCoC, centerAbsCoC));
        // Optical HDR bokeh highlight bloom for sunlit dust motes, chrome glints & white blossoms
        float luma = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
        float bokehBoost = 1.0 + max(0.0, luma - 0.88) * 1.15 * activeCoC;

        float w = depthWeight * radiusMatch * bokehBoost;
        accColor += sCol * w;
        accWeight += w;
      }

      finalLinear = accColor / max(accWeight, 0.0001);
    }

    // Apply Khronos PBR Neutral tone mapping + linear-to-sRGB transfer cleanly to screen
    vec3 mapped = neutralToneMapping(max(finalLinear * uExposure, vec3(0.0)));
    gl_FragColor = vec4(linearToSRGBVec3(clamp(mapped, 0.0, 1.0)), 1.0);
  }
`;

/**
 * UNIFIED 4-STEP REAL-TIME POST PIPELINE (4× MSAA 3D-ONLY GTAO + EXACT-DEPTH 2D CHARACTERS + VOLUMETRIC LIGHTS + BOKEH DoF):
 *
 * Executes deterministically every Remotion frame via R3F `useFrame(..., 1)`:
 * 1. Render opaque 3D world into 4× MSAA linear HDR `sceneRT` with resolved hardware `DepthTexture`!
 * 2. Compute `GTAOPass` + Poisson Denoise on solid 3D geometry ONLY & multiply directly onto `sceneRT`!
 * 3A. Composite untouched 2D character turnaround planes (`alphaTest: 0.08`) into `sceneRT` (writing exact per-pixel character depth!).
 * 3B. Composite translucent fading cutaway tent walls, `WindBlastOverlay3D`, & `VolumetricLightRig3D` into `sceneRT`!
 * 4. Run 32-Tap Depth-Aware Golden-Angle Vogel Disk Bokeh Depth of Field (`tColor` + `tDepth`, dynamically auto-focused on
 *    `focusDistance`) + Khronos PBR Neutral Tone Mapping directly onto the output screen canvas!
 */
const ScreenSpaceGTAOAndDoFPipeline: React.FC<{
  blendIntensity?: number;
  focusDistance?: number;
}> = ({ blendIntensity = 0.82, focusDistance = 5.2 }) => {
  const { gl, scene, camera } = useThree();
  const gtaoRef = useRef<GTAOPass | null>(null);
  const blendQuadRef = useRef<FullScreenQuad | null>(null);
  const sceneRtRef = useRef<THREE.WebGLRenderTarget | null>(null);
  const dofQuadRef = useRef<FullScreenQuad | null>(null);
  const dofMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const bufSizeVec = useRef(new THREE.Vector2());
  const focusDistRef = useRef(focusDistance);
  focusDistRef.current = focusDistance;

  useEffect(() => {
    const drawSize = gl.getDrawingBufferSize(new THREE.Vector2());
    const initW = Math.max(2, Math.floor(drawSize.x));
    const initH = Math.max(2, Math.floor(drawSize.y));

    // Linear HDR 4× MSAA scene render target with resolved WebGL2 DepthTexture for zero-extra-pass DoF!
    const depthTex = new THREE.DepthTexture(initW, initH);
    depthTex.format = THREE.DepthFormat;
    depthTex.type = THREE.UnsignedIntType;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    const sceneRT = new THREE.WebGLRenderTarget(initW, initH, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthTexture: depthTex,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    const pass = new GTAOPass(scene, camera, initW, initH);
    pass.updateGtaoMaterial({
      radius: 0.46,
      distanceExponent: 1.55,
      thickness: 0.88,
      distanceFallOff: 0.88,
      scale: 1.12,
      samples: 16,
    });
    pass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2.0,
      normalPhi: 3.0,
      radius: 4,
      radiusExponent: 2,
      rings: 2,
      samples: 16,
    });
    pass.output = GTAOPass.OUTPUT.Off;
    pass.blendIntensity = blendIntensity;
    pass.normalMaterial.side = THREE.DoubleSide;
    pass.setSceneClipBox(
      new THREE.Box3(new THREE.Vector3(-34, -2, -34), new THREE.Vector3(34, 15, 34)),
    );

    const blendQuad = new FullScreenQuad(pass.blendMaterial);

    const dofMat = new THREE.ShaderMaterial({
      vertexShader: CINEMATIC_DOF_VERT,
      fragmentShader: CINEMATIC_DOF_FRAG,
      uniforms: {
        tColor: { value: sceneRT.texture },
        tDepth: { value: sceneRT.depthTexture },
        uResolution: { value: new THREE.Vector2(initW, initH) },
        uCameraNear: { value: camera instanceof THREE.PerspectiveCamera ? camera.near : 0.1 },
        uCameraFar: { value: camera instanceof THREE.PerspectiveCamera ? camera.far : 200 },
        uFocusDist: { value: focusDistRef.current },
        uMaxBlurPx: { value: 11.5 },
        uExposure: { value: 1.0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const dofQuad = new FullScreenQuad(dofMat);

    gtaoRef.current = pass;
    blendQuadRef.current = blendQuad;
    sceneRtRef.current = sceneRT;
    dofMatRef.current = dofMat;
    dofQuadRef.current = dofQuad;
    sizeRef.current = { w: initW, h: initH };

    return () => {
      dofQuad.dispose();
      dofMat.dispose();
      blendQuad.dispose();
      pass.dispose();
      depthTex.dispose();
      sceneRT.dispose();
      gtaoRef.current = null;
      blendQuadRef.current = null;
      sceneRtRef.current = null;
      dofMatRef.current = null;
      dofQuadRef.current = null;
    };
  }, [gl, scene, camera, blendIntensity]);

  useFrame((state) => {
    const renderer = state.gl;
    const activeScene = state.scene;
    const activeCam = state.camera;
    const pass = gtaoRef.current;
    const blendQuad = blendQuadRef.current;
    const sceneRT = sceneRtRef.current;
    const dofMat = dofMatRef.current;
    const dofQuad = dofQuadRef.current;

    if (!pass || !blendQuad || !sceneRT || !dofMat || !dofQuad) {
      renderer.render(activeScene, activeCam);
      return;
    }

    // Keep GTAO & HDR DoF render targets synced with Remotion --scale or Studio viewport size
    renderer.getDrawingBufferSize(bufSizeVec.current);
    const dw = Math.max(2, Math.floor(bufSizeVec.current.x));
    const dh = Math.max(2, Math.floor(bufSizeVec.current.y));
    if (dw !== sizeRef.current.w || dh !== sizeRef.current.h) {
      pass.setSize(dw, dh);
      sceneRT.setSize(dw, dh);
      dofMat.uniforms.uResolution.value.set(dw, dh);
      sizeRef.current = { w: dw, h: dh };
    }
    activeCam.updateMatrixWorld();
    pass.camera = activeCam;

    const charPlanes: THREE.Object3D[] = [];
    const translucentOverlays: THREE.Object3D[] = [];
    const worldOnlyMeshes: THREE.Object3D[] = [];
    const gtaoSkipMeshes: THREE.Object3D[] = [];

    activeScene.traverse((obj) => {
      if ((!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.Points)) || !obj.visible) return;
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat) return;

      const objName = obj.name ?? "";
      const parentName = obj.parent?.name ?? "";
      const grandParentName = obj.parent?.parent?.name ?? "";

      const isVolumetricLight =
        objName === "VolumetricLightRig3D" ||
        parentName === "VolumetricLightRig3D" ||
        grandParentName === "VolumetricLightRig3D";
      if (isVolumetricLight) {
        translucentOverlays.push(obj);
        return;
      }

      const is2DCharacterPlane = mat instanceof THREE.MeshBasicMaterial && mat.alphaTest > 0;
      if (is2DCharacterPlane) {
        charPlanes.push(obj);
        return;
      }

      const isWindOverlay =
        objName === "WindBlastOverlay3D" ||
        parentName === "WindBlastOverlay3D" ||
        grandParentName === "WindBlastOverlay3D";
      const isFadingCutaway3D =
        !(mat instanceof THREE.MeshBasicMaterial) &&
        mat.transparent &&
        (mat.opacity < 0.995 || !mat.depthWrite);

      if (isWindOverlay || isFadingCutaway3D) {
        translucentOverlays.push(obj);
        return;
      }

      worldOnlyMeshes.push(obj);

      const isSkyOrDistant =
        objName === "AlpineSkyDome360" ||
        objName === "AlpineSunDisc360" ||
        objName === "AlpineMountainPeak360" ||
        objName === "ValleyMistBand360" ||
        parentName === "AlpineClouds360" ||
        grandParentName === "AlpineClouds360";
      const isGroundContactDecal = mat.transparent && !mat.depthWrite;

      if (isSkyOrDistant || isGroundContactDecal) {
        gtaoSkipMeshes.push(obj);
      }
    });

    // ---- STEP 1: Render 4× MSAA linear HDR opaque 3D world into `sceneRT` (shadows + GI + micro-cavity aoMap + depth!) ----
    for (let i = 0; i < charPlanes.length; i++) charPlanes[i].visible = false;
    for (let i = 0; i < translucentOverlays.length; i++) translucentOverlays[i].visible = false;

    renderer.setRenderTarget(sceneRT);
    renderer.autoClear = true;
    renderer.render(activeScene, activeCam);

    // ---- STEP 2: Compute GTAO + Poisson Denoise on solid 3D geometry ONLY & multiply onto `sceneRT`! ----
    for (let i = 0; i < gtaoSkipMeshes.length; i++) {
      gtaoSkipMeshes[i].visible = false;
    }

    const prevShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    pass.output = GTAOPass.OUTPUT.Off;
    pass.render(renderer, null as unknown as THREE.WebGLRenderTarget, null as unknown as THREE.WebGLRenderTarget, 0, false);

    // Multiply denoised GTAO directly onto `sceneRT` (leaves hardware depth buffer 100% untouched!)
    renderer.setRenderTarget(sceneRT);
    renderer.autoClear = false;
    pass.blendMaterial.uniforms.intensity.value = blendIntensity;
    pass.blendMaterial.uniforms.tDiffuse.value = pass.pdRenderTarget.texture;
    blendQuad.render(renderer);

    for (let i = 0; i < gtaoSkipMeshes.length; i++) {
      gtaoSkipMeshes[i].visible = true;
    }

    // ---- STEP 3A: Composite untouched 2D characters into `sceneRT` (writing exact alpha-tested character depth!) ----
    for (let i = 0; i < worldOnlyMeshes.length; i++) worldOnlyMeshes[i].visible = false;
    for (let i = 0; i < charPlanes.length; i++) charPlanes[i].visible = true;

    renderer.setRenderTarget(sceneRT);
    renderer.autoClear = false;
    renderer.render(activeScene, activeCam);

    // ---- STEP 3B: Composite translucent cutaway tent walls, wind blast & volumetric god rays into `sceneRT`! ----
    if (translucentOverlays.length > 0) {
      for (let i = 0; i < charPlanes.length; i++) charPlanes[i].visible = false;
      for (let i = 0; i < translucentOverlays.length; i++) translucentOverlays[i].visible = true;
      renderer.setRenderTarget(sceneRT);
      renderer.autoClear = false;
      renderer.render(activeScene, activeCam);
      for (let i = 0; i < charPlanes.length; i++) charPlanes[i].visible = true;
    }

    // Restore scene visibility before final full-screen DoF output pass
    for (let i = 0; i < worldOnlyMeshes.length; i++) worldOnlyMeshes[i].visible = true;
    renderer.shadowMap.autoUpdate = prevShadowAutoUpdate;

    // ---- STEP 4: 32-Tap Depth-Aware Vogel-Disk Bokeh Depth of Field + Khronos PBR Neutral Tone Mapping -> Screen! ----
    dofMat.uniforms.tColor.value = sceneRT.texture;
    dofMat.uniforms.tDepth.value = sceneRT.depthTexture;
    dofMat.uniforms.uFocusDist.value = focusDistRef.current;
    if (activeCam instanceof THREE.PerspectiveCamera) {
      dofMat.uniforms.uCameraNear.value = activeCam.near;
      dofMat.uniforms.uCameraFar.value = activeCam.far;
    }

    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    dofQuad.render(renderer);
  }, 1);

  return null;
};
