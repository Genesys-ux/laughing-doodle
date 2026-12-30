import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { GOLDEN_HOUR_SUN_POS } from "./GoldenHourSkyAndClouds";

/**
 * REAL-TIME VOLUMETRIC LIGHTING RIG FOR `FinalShortOrbit3D`:
 *
 * 100% deterministic (driven strictly by Remotion `sec`, zero `useFrame` animation!),
 * aligned physically to the exact shadow-casting Golden Alpine Sun (`[-16.5, 11.8, 7.5]`)
 * and the Overhead Tent Camp Lantern (`[0, 4.55, -0.10]`):
 *
 * 1. **Outdoor Golden Alpine Sun God Rays:** 6 broad crepuscular light shafts streaming down
 *    parallel to the exact sun vector through the 38-tree woodland canopy & camp valley.
 * 2. **Tent Doorway Volumetric Sunbeam:** Focused golden sunbeam slanting diagonally through
 *    the open olive vestibule doorway into the shaded photo-booth interior!
 * 3. **Overhead Tent Lantern Volumetric Cone:** Soft warm tungsten-amber volumetric cone
 *    radiating downward from the enamel lantern shade rim onto the stool & wooden floor,
 *    plus an energetic camera-flash volumetric burst cone synchronized with `flashIntensity`.
 * 4. **Sunlit Floating Atmospheric Dust Motes:** Soft bokeh golden dust particles drifting
 *    gently inside the tent doorway sunbeam & sunlit camp clearing!
 *
 * All shaders include view-angle Fresnel soft edge dissolve, smooth longitudinal end fades,
 * procedural ray-streak fluting, and camera-proximity near-fade so 360° orbits stay silky!
 */

const VOLUMETRIC_BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const VOLUMETRIC_BEAM_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;
  uniform float uSeed;
  uniform float uNearFadeStart;
  uniform float uNearFadeEnd;
  uniform float uEdgePower;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    // Soft Fresnel edge dissolve so cylinder silhouettes melt seamlessly into air from every 360° angle!
    // Clamp bases strictly > 0 before pow() because 4x MSAA edge extrapolation can push vUv.y slightly negative -> NaN!
    float ndv = clamp(abs(dot(normalize(vWorldNormal), viewDir)), 0.0, 1.0);
    float edgeSoft = pow(max(0.0001, ndv), uEdgePower) * step(0.0005, ndv);

    float uvY = clamp(vUv.y, 0.0, 1.0);
    // Smooth longitudinal entry & floor-touch attenuation (uvY: 1 = top source -> 0 = bottom end)
    float topFade = smoothstep(1.0, 0.80, uvY);
    float bottomFade = smoothstep(0.0, 0.28, uvY);
    // Natural inverse-distance brightness concentration near the light source (strictly NaN-safe at uvY == 0!)
    float sourceFalloff = mix(0.48, 1.0, pow(max(0.0001, uvY), 0.72));

    // Organic crepuscular ray-fluting & drifting atmospheric mist shimmer
    float anglePhase = vUv.x * 6.2831853;
    float fluteA = sin(anglePhase * 3.0 + uSeed * 4.1 + uTime * 0.16) * 0.5 + 0.5;
    float fluteB = sin(anglePhase * 6.0 - uSeed * 2.7 - uTime * 0.22 + uvY * 2.0) * 0.5 + 0.5;
    float mist = sin(uvY * 6.5 - uTime * 0.35 + uSeed * 5.3) * 0.14 + 0.86;
    float rayTexture = mix(0.52, 1.32, fluteA * 0.65 + fluteB * 0.35) * mist;

    // Smooth camera-proximity fade so orbital passes through a sunbeam never clip harshly
    float camDist = length(vWorldPos - cameraPosition);
    float camFade = smoothstep(uNearFadeStart, uNearFadeEnd, camDist);

    float alpha = edgeSoft * topFade * bottomFade * sourceFalloff * rayTexture * camFade * uIntensity;
    // NaN-safe inverted discard guard: if alpha is tiny OR non-finite, discard cleanly before HalfFloat additive blend!
    if (!(alpha >= 0.001)) discard;
    alpha = clamp(alpha, 0.0, 1.0);

    // AdditiveBlending multiplies rgb by srcAlpha on GPU — output straight uColor with linear alpha!
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const DUST_MOTES_VERT = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vTwinkle;
  varying float vCamFade;

  void main() {
    vec3 p = position;
    // Gentle slow convective drift inside the warm sunbeams & tent lantern cone
    p.x += sin(uTime * 0.42 + aPhase * 6.2831) * 0.16;
    p.y += sin(uTime * 0.31 + aPhase * 9.4247) * 0.12 + mod(uTime * 0.04 + aPhase, 1.0) * 0.18 - 0.09;
    p.z += cos(uTime * 0.37 + aPhase * 5.13) * 0.16;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    float dist = max(0.8, -mvPos.z);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((aScale * 34.0 * uPixelRatio) / dist, 2.0, 14.0);

    vTwinkle = 0.55 + 0.45 * sin(uTime * 1.45 + aPhase * 18.8495);
    vCamFade = smoothstep(0.9, 2.4, dist) * smoothstep(22.0, 12.0, dist);
  }
`;

const DUST_MOTES_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;

  varying float vTwinkle;
  varying float vCamFade;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float r = length(c) * 2.0;
    if (r >= 0.999) discard;
    float glow = pow(max(0.0001, 1.0 - r), 2.2);
    float a = glow * vTwinkle * vCamFade * uOpacity;
    if (!(a >= 0.001)) discard;
    gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0));
  }
`;

const BULB_HALO_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BULB_HALO_FRAG = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uOuterColor;
  uniform float uIntensity;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    // Smooth spherical radial falloff (1.0 dead center -> 0.0 softly at sphere edge; strictly NaN-safe!)
    float ndv = clamp(abs(dot(normalize(vWorldNormal), viewDir)), 0.0, 1.0);
    float radial = pow(max(0.0001, ndv), 2.8) * step(0.001, ndv);
    float core = pow(max(0.0001, ndv), 6.2) * step(0.001, ndv);

    // Smooth camera proximity attenuation so close orbital passes never blow out
    float camDist = length(vWorldPos - cameraPosition);
    float camFade = smoothstep(0.45, 1.35, camDist);

    float alpha = (radial * 0.72 + core * 0.52) * camFade * uIntensity;
    if (!(alpha >= 0.001)) discard;
    vec3 col = mix(uOuterColor, uCoreColor, clamp(core * 1.4, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

type BeamSpec = {
  position: [number, number, number];
  topRadius: number;
  bottomRadius: number;
  length: number;
  intensity: number;
  color: string;
  seed: number;
  nearStart?: number;
  nearEnd?: number;
  edgePower?: number;
};

const VolumetricBeamMesh: React.FC<{
  spec: BeamSpec;
  quaternion: THREE.Quaternion;
  sec: number;
}> = ({ spec, quaternion, sec }) => {
  const geo = useMemo(
    () => new THREE.CylinderGeometry(spec.topRadius, spec.bottomRadius, spec.length, 24, 1, true),
    [spec.topRadius, spec.bottomRadius, spec.length],
  );

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VOLUMETRIC_BEAM_VERT,
        fragmentShader: VOLUMETRIC_BEAM_FRAG,
        uniforms: {
          uColor: { value: new THREE.Color(spec.color) },
          uIntensity: { value: spec.intensity },
          uTime: { value: 0 },
          uSeed: { value: spec.seed },
          uNearFadeStart: { value: spec.nearStart ?? 1.6 },
          uNearFadeEnd: { value: spec.nearEnd ?? 4.2 },
          uEdgePower: { value: spec.edgePower ?? 2.3 },
        },
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        toneMapped: false,
      }),
    [spec.color, spec.intensity, spec.seed, spec.nearStart, spec.nearEnd, spec.edgePower],
  );

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  mat.uniforms.uTime.value = sec;
  mat.uniforms.uIntensity.value = spec.intensity;

  return <mesh geometry={geo} material={mat} position={spec.position} quaternion={quaternion} />;
};

export const VolumetricLightRig: React.FC<{
  sec: number;
  flashIntensity?: number;
}> = ({ sec, flashIntensity = 0 }) => {
  // Exact orientation quaternion aligning cylinder +Y axis (top -> bottom) along GOLDEN_HOUR_SUN_POS!
  const { sunQuat, verticalQuat, flashQuat } = useMemo(() => {
    const toSun = new THREE.Vector3(...GOLDEN_HOUR_SUN_POS).normalize();
    const qSun = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), toSun);
    const qVert = new THREE.Quaternion();
    // Flash shoots horizontally forward from camera reflector (+Z -> -Z toward Pip on stool!)
    const qFlash = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0.08, 1).normalize(),
    );
    return { sunQuat: qSun, verticalQuat: qVert, flashQuat: qFlash };
  }, []);

  // 1. Outdoor Crepuscular Golden Hour Sun God Rays + Focused Tent Doorway Sunbeam (100% parallel to GOLDEN_HOUR_SUN_POS!)
  const sunBeams = useMemo<BeamSpec[]>(
    () => [
      // Focused Hero Golden Hour Sunbeam streaming right through the open left vestibule doorway into the shaded tent!
      {
        position: [-0.72, 1.98, -0.36],
        topRadius: 0.44,
        bottomRadius: 0.98,
        length: 4.55,
        intensity: 0.11,
        color: "#FFC26E",
        seed: 1.3,
        nearStart: 0.75,
        nearEnd: 2.1,
        edgePower: 1.9,
      },
      // Inner molten-gold core shaft slanting cleanly across the tent doorway & studio backdrop
      {
        position: [-0.78, 2.02, -0.32],
        topRadius: 0.22,
        bottomRadius: 0.52,
        length: 4.25,
        intensity: 0.095,
        color: "#FFD98E",
        seed: 2.1,
        nearStart: 0.75,
        nearEnd: 2.1,
        edgePower: 1.75,
      },
      // Outdoor Crepuscular Sun Shaft #1: Front-left clearing past prep table & General (visible in f_0!)
      {
        position: [-4.6, 4.7, 0.8],
        topRadius: 0.72,
        bottomRadius: 1.78,
        length: 14.2,
        intensity: 0.15,
        color: "#FFC572",
        seed: 3.9,
        nearStart: 1.8,
        nearEnd: 4.5,
        edgePower: 1.9,
      },
      // Outdoor Crepuscular Sun Shaft #2A (Broad Mist) + #2B (Slender Core Ray): Slicing across woodland behind tent (f_1101!)
      {
        position: [-1.4, 5.1, -7.8],
        topRadius: 0.85,
        bottomRadius: 2.18,
        length: 15.8,
        intensity: 0.2,
        color: "#FFC97A",
        seed: 5.1,
        nearStart: 1.8,
        nearEnd: 4.8,
        edgePower: 1.85,
      },
      {
        position: [1.5, 4.9, -8.6],
        topRadius: 0.45,
        bottomRadius: 1.25,
        length: 15.0,
        intensity: 0.23,
        color: "#FFDC94",
        seed: 5.8,
        nearStart: 1.8,
        nearEnd: 4.8,
        edgePower: 1.7,
      },
      // Outdoor Crepuscular Sun Shaft #3: Filtering diagonally past right alpine trees & distant tent
      {
        position: [4.6, 5.4, -9.0],
        topRadius: 0.72,
        bottomRadius: 1.85,
        length: 16.0,
        intensity: 0.19,
        color: "#FFCC80",
        seed: 6.4,
        nearStart: 1.8,
        nearEnd: 4.8,
        edgePower: 1.85,
      },
      // Outdoor Crepuscular Sun Shaft #4A + #4B: Back-left woodland god rays behind Prankster & queue (visible in f_154!)
      {
        position: [-9.2, 5.0, -6.2],
        topRadius: 0.75,
        bottomRadius: 1.9,
        length: 15.2,
        intensity: 0.21,
        color: "#FFC470",
        seed: 7.8,
        nearStart: 1.8,
        nearEnd: 4.8,
        edgePower: 1.85,
      },
      {
        position: [-6.6, 4.8, -7.4],
        topRadius: 0.42,
        bottomRadius: 1.15,
        length: 14.5,
        intensity: 0.22,
        color: "#FFDA90",
        seed: 8.5,
        nearStart: 1.8,
        nearEnd: 4.8,
        edgePower: 1.7,
      },
      // Outdoor Crepuscular Sun Shaft #5: Sweeping diagonally across tent gable & wide-reveal meadow (visible in f_1945!)
      {
        position: [1.8, 5.2, -2.6],
        topRadius: 0.65,
        bottomRadius: 1.65,
        length: 14.8,
        intensity: 0.16,
        color: "#FFCE84",
        seed: 9.2,
        nearStart: 2.0,
        nearEnd: 5.0,
        edgePower: 1.9,
      },
    ],
    [],
  );

  // 2. Warm Overhead Camp Tent Lantern Volumetric Light Cone aligned strictly to repositioned shade rim `[0, 4.318, -0.10]`!
  const lanternOuterBeam = useMemo<BeamSpec>(
    () => ({
      position: [0.0, 2.28, -0.1],
      topRadius: 0.31,
      bottomRadius: 1.72,
      length: 4.04,
      intensity: 0.11,
      color: "#FFE098",
      seed: 11.4,
      nearStart: 0.85,
      nearEnd: 2.2,
      edgePower: 1.9,
    }),
    [],
  );
  const lanternInnerBeam = useMemo<BeamSpec>(
    () => ({
      position: [0.0, 2.65, -0.1],
      topRadius: 0.15,
      bottomRadius: 0.88,
      length: 3.3,
      intensity: 0.095,
      color: "#FFF0C2",
      seed: 12.8,
      nearStart: 0.85,
      nearEnd: 2.2,
      edgePower: 1.75,
    }),
    [],
  );

  // Subtle soft visible glow halo hugging the incandescent ceiling lamp bulb `[0, 4.285, -0.10]` (zero excessive bloom!)
  const { bulbHaloGeo, bulbHaloMat } = useMemo(() => {
    const geo = new THREE.SphereGeometry(0.42, 24, 24);
    const mat = new THREE.ShaderMaterial({
      vertexShader: BULB_HALO_VERT,
      fragmentShader: BULB_HALO_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color("#FFF6D2") },
        uOuterColor: { value: new THREE.Color("#FFD47E") },
        uIntensity: { value: 0.44 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      toneMapped: false,
    });
    return { bulbHaloGeo: geo, bulbHaloMat: mat };
  }, []);

  // 3. Synchronized Vintage Camera Flash Volumetric Pulse Cone (fires on every camera snap!)
  const flashBeam = useMemo<BeamSpec>(
    () => ({
      position: [0.46, 2.52, -0.05],
      topRadius: 0.2,
      bottomRadius: 1.38,
      length: 2.15,
      intensity: Math.min(0.65, flashIntensity * 0.58),
      color: "#FFFBF0",
      seed: 15.2,
      nearStart: 0.5,
      nearEnd: 1.5,
      edgePower: 1.9,
    }),
    [flashIntensity],
  );

  // 4. Floating Golden Sunlit Dust Motes inside the tent doorway sunbeam, lantern cone & sunlit camp clearing!
  const { dustGeo, dustMat } = useMemo(() => {
    const h = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const count = 165;
    const pos = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      let z: number;
      if (i < 65) {
        // Concentrated floating dust motes dancing inside the tent doorway sunbeam & overhead lantern cone!
        x = (h(i * 3.1 + 1) - 0.58) * 3.1;
        y = 0.65 + h(i * 5.7 + 2) * 3.25;
        z = (h(i * 7.3 + 3) - 0.52) * 2.4;
      } else {
        // Warm golden pollen & dust motes drifting across the sunlit alpine meadow & prep table clearing!
        const ang = h(i * 2.9 + 11) * Math.PI * 2;
        const rad = 2.2 + h(i * 4.3 + 17) * 9.5;
        x = Math.cos(ang) * rad - 1.2;
        y = 0.55 + h(i * 6.1 + 23) * 4.2;
        z = Math.sin(ang) * rad - 1.8;
      }
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      scales[i] = 0.75 + h(i * 9.1 + 5) * 1.45;
      phases[i] = h(i * 11.7 + 7);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: DUST_MOTES_VERT,
      fragmentShader: DUST_MOTES_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1.5 },
        uColor: { value: new THREE.Color("#FFDE8A") },
        uOpacity: { value: 0.72 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    return { dustGeo: geo, dustMat: mat };
  }, []);

  useEffect(() => {
    return () => {
      dustGeo.dispose();
      dustMat.dispose();
      bulbHaloGeo.dispose();
      bulbHaloMat.dispose();
    };
  }, [dustGeo, dustMat, bulbHaloGeo, bulbHaloMat]);

  dustMat.uniforms.uTime.value = sec;

  return (
    <group name="VolumetricLightRig3D">
      {/* 1. Golden Hour Alpine Sun God Rays & Tent Doorway Volumetric Sunbeam */}
      {sunBeams.map((spec, idx) => (
        <VolumetricBeamMesh key={`sb_${idx}`} spec={spec} quaternion={sunQuat} sec={sec} />
      ))}

      {/* 2. Subtle Warm Soft Visible Halo Around Overhead Tent Lamp Bulb + Volumetric Lamp Light Cone */}
      <mesh geometry={bulbHaloGeo} material={bulbHaloMat} position={[0, 4.285, -0.1]} />
      <VolumetricBeamMesh spec={lanternOuterBeam} quaternion={verticalQuat} sec={sec} />
      <VolumetricBeamMesh spec={lanternInnerBeam} quaternion={verticalQuat} sec={sec} />

      {/* 3. Synchronized Camera Flash Volumetric Burst Cone */}
      {flashIntensity > 0.02 && (
        <VolumetricBeamMesh spec={flashBeam} quaternion={flashQuat} sec={sec} />
      )}

      {/* 4. Floating Golden Hour Sunlit Atmospheric Dust Motes */}
      <points geometry={dustGeo} material={dustMat} frustumCulled={false} />
    </group>
  );
};
