import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { BeveledBoxGeo, BeveledCylinderGeo } from "../stage/BeveledPrimitives";
import {
  getCatenaryTubeGeo,
  getMeadowTerrainHeight,
  getProceduralCanvasPanelGeo,
  getProceduralDetailedFlowerArchetype,
  getProceduralDetailedLeafGeo,
  getProceduralDetailedRockGeo,
  getProceduralDetailedTreeArchetype,
  getProceduralMeadowTerrainGeo,
  getProceduralOrganicBlobGeo,
  getProceduralSandbagGeo,
} from "../stage/ProceduralEnvironmentGeometry";
import { getPBRTextures } from "../stage/ProceduralPBRMaterials";
import { GoldenHourSkyAndClouds } from "../stage/GoldenHourSkyAndClouds";
import { DistantMountainRanges } from "../stage/DistantMountainRanges";
import {
  createSharedMeadowGroundMaterial,
  MeadowGrassAndContactShadows,
  type GroundRockAnchor,
} from "../stage/MeadowGroundAndGrass";
import {
  ENVIRONMENTAL_WIND_GLSL,
  GLOBAL_WIND_DIR_X,
  GLOBAL_WIND_DIR_Z,
  sampleGlobalWindField,
} from "../stage/EnvironmentalWind";
import {
  createFlagClothGeometry,
  createFlagClothState,
  evaluateFlagClothAtSec,
  sampleFlagClothAnchor,
  syncFlagGeometryFromState,
} from "../stage/FlagClothSimulation";

// Shared GPU GLSL helper computing exact world-space tree trunk + hierarchical outer-branch sway!
// Evaluated identically on wooden branches AND all 65,284 attached leaves so zero leaves ever detach!
const TREE_SKELETON_WIND_GLSL = /* glsl */ `
${ENVIRONMENTAL_WIND_GLSL}

vec3 evalTreeSkeletonWind(vec4 treeWind, float trunkFlex, float branchFlex, float branchPhase, float sec) {
  vec2 treeXZ = treeWind.xy;
  float treeScale = treeWind.z;
  float treeSeed = treeWind.w;

  vec4 wind = evalGlobalWind(treeXZ, sec);
  vec2 wDir = wind.xy;
  float wStr = wind.z;
  float wWave = wind.w;
  float t = mod(sec, WIND_LOOP_PERIOD);
  float om = WIND_BASE_OMEGA;

  // 1. Thick trunk slow organic lean & elastic return (unique phase per tree via treeSeed!)
  float trunkOsc = 0.72 + 0.24 * sin(t * om * 5.0 + treeSeed * 6.2831853 + wWave * 0.85)
                        + 0.12 * sin(t * om * 8.0 - treeSeed * 4.13);
  vec2 trunkDisp = wDir * (trunkFlex * 0.15 * treeScale * trunkOsc);

  // 2. Thinner outer branches & twigs: noticeably more sway + overlapping secondary elastic oscillation!
  float brOscA = sin(t * om * 9.0 + branchPhase + treeSeed * 6.2831853);
  float brOscB = sin(t * om * 14.0 - branchPhase * 1.65 + treeSeed * 3.7) * 0.45;
  float brWave = 0.62 + 0.38 * (brOscA + brOscB);
  vec2 crossDir = vec2(-wDir.y, wDir.x);
  vec2 branchDisp = wDir * (branchFlex * 0.14 * treeScale * brWave)
                  + crossDir * (branchFlex * 0.042 * treeScale * brOscA * (0.45 + 0.55 * wStr));

  vec2 totalXZ = trunkDisp + branchDisp;
  // Smooth arc-length downward bend prevents vertical stretching on flexible branches!
  float horizMag = length(totalXZ);
  float droopY = -horizMag * horizMag * 0.22 - abs(brOscB) * branchFlex * 0.015 * treeScale * wStr;
  return vec3(totalXZ.x, droopY, totalXZ.y);
}
`;

type ForestTreeSpec = {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  shade: "sunlit" | "fresh" | "emerald" | "deep" | "birch";
};

/**
 * GPU-INSTANCED DETAILED-LEAF FOREST:
 * - ONE master high-detail 3D sculpted leaf geometry (`getProceduralDetailedLeafGeo`: curved petiole,
 *   serrated toothed blade margin, 3D midrib crease, cupped laminar wings & aligned pinnate vein UVs)
 * - ONE GPU `InstancedMesh` rendering ALL 1,718 detailed leaves × 38 duplicated trees = 65,284 leaves
 *   in a single draw call, sharing the exact same botanical detail & `"treeLeaf"` PBR normal/clearcoat maps!
 * - ONE GPU `InstancedMesh` rendering ALL 38 duplicated branching wooden trunks & forked limbs!
 */
const GPUInstancedDetailedForest: React.FC<{ sec: number }> = ({ sec }) => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const rootAoRef = useRef<THREE.InstancedMesh>(null);

  const archetype = useMemo(() => getProceduralDetailedTreeArchetype(), []);
  // Clone cached geometries cleanly so per-instance GPU wind attributes never mutate shared caches!
  const instancedTrunkGeo = useMemo(() => archetype.trunkGeo.clone(), [archetype]);
  const instancedLeafGeo = useMemo(() => getProceduralDetailedLeafGeo().clone(), []);

  // Soft radial canopy-understory & flared-root Contact Ambient Occlusion disc shared across all 38 trees!
  const rootAoTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0.0, "rgba(18, 36, 14, 0.56)");
      g.addColorStop(0.35, "rgba(22, 42, 16, 0.34)");
      g.addColorStop(0.72, "rgba(26, 48, 18, 0.12)");
      g.addColorStop(1.0, "rgba(26, 48, 18, 0.0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const rootAoGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(3.1, 3.1);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const pbr = useMemo(
    () => ({
      bark: getPBRTextures("pineBark", 1.8, 2.4),
      leaf: getPBRTextures("treeLeaf", 1.0, 1.0),
    }),
    [],
  );

  // GPU-accelerated hierarchical tree branch + independent individual leaf flutter shaders (100% seamless loop!)
  const { trunkMat, leafMat, treeTimeUniform } = useMemo(() => {
    const timeUniform = { value: 0 };

    const tMat = new THREE.MeshStandardMaterial({
      map: pbr.bark.map,
      normalMap: pbr.bark.normalMap,
      normalScale: pbr.bark.normalScale,
      roughnessMap: pbr.bark.roughnessMap,
      roughness: 1,
    });
    tMat.customProgramCacheKey = () => "wind_tree_trunk_v1";
    tMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          /* glsl */ `
          #include <common>
          uniform float uTime;
          attribute vec4 aBranchFlex;
          attribute vec4 aTreeWind;
          ${TREE_SKELETON_WIND_GLSL}
          `,
        )
        .replace(
          "#include <project_vertex>",
          /* glsl */ `
          vec4 trWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            trWp = instanceMatrix * trWp;
          #endif
          trWp = modelMatrix * trWp;
          trWp.xyz += evalTreeSkeletonWind(aTreeWind, aBranchFlex.x, aBranchFlex.y, aBranchFlex.z, uTime);
          vec4 mvPosition = viewMatrix * trWp;
          gl_Position = projectionMatrix * mvPosition;
          `,
        )
        .replace(
          "#include <worldpos_vertex>",
          /* glsl */ `
          #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
            vec4 worldPosition = trWp;
          #endif
          `,
        );
    };

    const lMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      map: pbr.leaf.map,
      normalMap: pbr.leaf.normalMap,
      normalScale: pbr.leaf.normalScale,
      clearcoatNormalMap: pbr.leaf.normalMap,
      clearcoatNormalScale: pbr.leaf.clearcoatNormalScale,
      roughnessMap: pbr.leaf.roughnessMap,
      roughness: 1,
      metalness: 0.0,
      clearcoat: 0.28,
      clearcoatRoughness: 0.34,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    });
    lMat.customProgramCacheKey = () => "wind_tree_leaf_v1";
    lMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          /* glsl */ `
          #include <common>
          uniform float uTime;
          attribute vec4 aTreeWind;
          attribute vec4 aLeafWind;
          ${TREE_SKELETON_WIND_GLSL}
          `,
        )
        .replace(
          "#include <project_vertex>",
          /* glsl */ `
          vec4 lfWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            lfWp = instanceMatrix * lfWp;
          #endif
          lfWp = modelMatrix * lfWp;

          // 1. Exact locked parent trunk + branch sway (zero detached/floating leaves!)
          lfWp.xyz += evalTreeSkeletonWind(aTreeWind, aLeafWind.x, aLeafWind.y, aLeafWind.z, uTime);

          // 2. Independent individual leaf flutter anchored strictly at petiole (uv.x = 0 -> tip uv.x = 1)!
          float leafTip = clamp(uv.x, 0.0, 1.0);
          float tipMask = leafTip * leafTip;
          vec4 wLeaf = evalGlobalWind(aTreeWind.xy, uTime);
          float gust = clamp((wLeaf.z - 0.32) / 1.05, 0.0, 1.0);
          float tLoop = mod(uTime, WIND_LOOP_PERIOD);
          float lSeed = aLeafWind.w;
          float flA = sin(tLoop * WIND_BASE_OMEGA * 23.0 + lSeed * 62.83185 + aLeafWind.z * 2.1);
          float flB = cos(tLoop * WIND_BASE_OMEGA * 34.0 - lSeed * 41.2 + dot(aTreeWind.xy, vec2(0.7, 0.5)));
          float flutterAmp = (0.018 + 0.042 * gust) * (0.55 + 0.45 * clamp(aLeafWind.y, 0.0, 1.3)) * aTreeWind.z;

          lfWp.x += (wLeaf.x * 0.022 + flA * flutterAmp) * tipMask;
          lfWp.y += (flB * 0.85 + flA * 0.35) * flutterAmp * tipMask;
          lfWp.z += (wLeaf.y * 0.022 + flB * flutterAmp * 0.85) * tipMask;

          vec4 mvPosition = viewMatrix * lfWp;
          gl_Position = projectionMatrix * mvPosition;
          `,
        )
        .replace(
          "#include <worldpos_vertex>",
          /* glsl */ `
          #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
            vec4 worldPosition = lfWp;
          #endif
          `,
        );
    };

    return { trunkMat: tMat, leafMat: lMat, treeTimeUniform: timeUniform };
  }, [pbr]);

  treeTimeUniform.value = sec;

  useEffect(() => {
    return () => {
      rootAoTex.dispose();
      rootAoGeo.dispose();
      instancedTrunkGeo.dispose();
      instancedLeafGeo.dispose();
      trunkMat.dispose();
      leafMat.dispose();
    };
  }, [rootAoTex, rootAoGeo, instancedTrunkGeo, instancedLeafGeo, trunkMat, leafMat]);

  // 38 Duplicated Trees arranged in a lush 360° multi-depth alpine woodland (14 inner scenic + 24 outer foothills)!
  // Every tree is strictly clear of the tent, queue path, distant tents, flagpole, crates, bushes, boulders & orbit camera!
  const trees = useMemo<ForestTreeSpec[]>(() => {
    const h = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const innerGrove: Array<{ x: number; z: number; scale: number; shade: ForestTreeSpec["shade"] }> = [
      { x: -12.2, z: -13.2, scale: 1.24, shade: "deep" },
      { x: -9.8, z: -11.4, scale: 1.12, shade: "emerald" },
      { x: -2.8, z: -12.0, scale: 1.16, shade: "sunlit" },
      { x: 2.8, z: -12.4, scale: 1.22, shade: "fresh" },
      { x: 10.8, z: -10.8, scale: 1.18, shade: "sunlit" },
      { x: 12.6, z: -5.6, scale: 1.24, shade: "emerald" },
      { x: 13.2, z: 2.2, scale: 1.16, shade: "deep" },
      { x: 12.8, z: 10.6, scale: 1.2, shade: "sunlit" },
      { x: 5.6, z: 13.8, scale: 1.18, shade: "fresh" },
      { x: -1.6, z: 14.4, scale: 1.26, shade: "deep" },
      { x: -7.4, z: 13.8, scale: 1.14, shade: "birch" },
      { x: -13.8, z: 6.2, scale: 1.28, shade: "fresh" },
      { x: -14.8, z: -2.8, scale: 1.22, shade: "deep" },
      { x: -13.0, z: -7.8, scale: 1.1, shade: "birch" },
    ];

    const shades: ForestTreeSpec["shade"][] = ["sunlit", "fresh", "emerald", "deep", "birch"];
    const result: ForestTreeSpec[] = [];

    innerGrove.forEach((t, idx) => {
      result.push({
        x: t.x,
        z: t.z,
        scale: t.scale,
        rotY: h(idx * 3.7 + 1) * Math.PI * 2,
        tiltX: (h(idx * 5.3 + 2) - 0.5) * 0.06,
        tiltZ: (h(idx * 7.1 + 3) - 0.5) * 0.06,
        shade: t.shade,
      });
    });

    // Outer duplicated forest belt: 24 trees layered in staggered mid-outer (r≈17.4m) & deep-valley (r≈22.8m) 360° rings!
    const outerCount = 24;
    for (let i = 0; i < outerCount; i++) {
      const angle = (i / outerCount) * Math.PI * 2 + (h(i * 4.1 + 19) - 0.5) * 0.16;
      let ringDist = i % 2 === 0 ? 17.6 + h(i * 2.9 + 7) * 2.4 : 22.2 + h(i * 6.3 + 11) * 3.4;
      let x = Math.sin(angle) * ringDist;
      let z = Math.cos(angle) * ringDist - 0.8;

      // Guarantee generous trunk-to-trunk spacing (>= 3.6m) so duplicated trees never intersect!
      for (let attempt = 0; attempt < 3; attempt++) {
        const tooClose = result.some((other) => Math.hypot(other.x - x, other.z - z) < 3.6);
        if (!tooClose) break;
        ringDist += 3.4;
        x = Math.sin(angle) * ringDist;
        z = Math.cos(angle) * ringDist - 0.8;
      }

      result.push({
        x,
        z,
        scale: 1.02 + h(i * 8.7 + 5) * 0.52,
        rotY: h(i * 9.3 + 13) * Math.PI * 2,
        tiltX: (h(i * 11.1 + 2) - 0.5) * 0.08,
        tiltZ: (h(i * 13.7 + 4) - 0.5) * 0.08,
        shade: shades[(i * 2 + 1) % shades.length],
      });
    }

    return result;
  }, []);

  const totalLeaves = trees.length * archetype.leafSockets.length;

  useLayoutEffect(() => {
    const treeDummy = new THREE.Object3D();
    const leafDummy = new THREE.Object3D();
    const leafWorldMatrix = new THREE.Matrix4();

    const palettes: Record<
      ForestTreeSpec["shade"],
      { core: THREE.Color; mid: THREE.Color; tip: THREE.Color; bark: THREE.Color }
    > = {
      sunlit: {
        core: new THREE.Color("#2D6B33"),
        mid: new THREE.Color("#52A648"),
        tip: new THREE.Color("#8CD656"),
        bark: new THREE.Color("#7E553A"),
      },
      fresh: {
        core: new THREE.Color("#255E30"),
        mid: new THREE.Color("#439644"),
        tip: new THREE.Color("#72C554"),
        bark: new THREE.Color("#744D34"),
      },
      emerald: {
        core: new THREE.Color("#1E522B"),
        mid: new THREE.Color("#36823F"),
        tip: new THREE.Color("#5FB251"),
        bark: new THREE.Color("#6D4831"),
      },
      deep: {
        core: new THREE.Color("#194626"),
        mid: new THREE.Color("#2C6D37"),
        tip: new THREE.Color("#4F9B48"),
        bark: new THREE.Color("#63402A"),
      },
      birch: {
        core: new THREE.Color("#367632"),
        mid: new THREE.Color("#64B248"),
        tip: new THREE.Color("#A8DF5B"),
        bark: new THREE.Color("#8B6448"),
      },
    };

    const tmpColor = new THREE.Color();
    const trunkWindArr = new Float32Array(trees.length * 4);
    const leafTreeWindArr = new Float32Array(totalLeaves * 4);
    const leafFlexArr = new Float32Array(totalLeaves * 4);
    let leafIdx = 0;

    trees.forEach((tree, tIdx) => {
      const groundY = getMeadowTerrainHeight(tree.x, tree.z);
      const treeSeed = ((Math.sin(tIdx * 78.233 + tree.x * 12.9898) * 43758.5453) % 1 + 1) % 1;
      treeDummy.position.set(tree.x, groundY - 0.08, tree.z);
      treeDummy.rotation.set(tree.tiltX, tree.rotY, tree.tiltZ);
      treeDummy.scale.setScalar(tree.scale);
      treeDummy.updateMatrix();

      const pal = palettes[tree.shade];

      trunkWindArr[tIdx * 4] = tree.x;
      trunkWindArr[tIdx * 4 + 1] = tree.z;
      trunkWindArr[tIdx * 4 + 2] = tree.scale;
      trunkWindArr[tIdx * 4 + 3] = treeSeed;

      if (trunkRef.current) {
        trunkRef.current.setMatrixAt(tIdx, treeDummy.matrix);
        trunkRef.current.setColorAt(tIdx, pal.bark);
      }

      if (rootAoRef.current) {
        leafDummy.position.set(tree.x, groundY + 0.016, tree.z);
        leafDummy.rotation.set(0, tree.rotY, 0);
        leafDummy.scale.setScalar(tree.scale);
        leafDummy.updateMatrix();
        rootAoRef.current.setMatrixAt(tIdx, leafDummy.matrix);
      }

      if (leafRef.current) {
        for (let sIdx = 0; sIdx < archetype.leafSockets.length; sIdx++) {
          const sock = archetype.leafSockets[sIdx];
          leafDummy.position.set(sock.position[0], sock.position[1], sock.position[2]);
          leafDummy.rotation.set(sock.rotation[0], sock.rotation[1], sock.rotation[2]);
          leafDummy.scale.setScalar(sock.scale);
          leafDummy.updateMatrix();

          // Compose tree world transform × local branch-anchored leaf transform on CPU once!
          leafWorldMatrix.multiplyMatrices(treeDummy.matrix, leafDummy.matrix);
          leafRef.current.setMatrixAt(leafIdx, leafWorldMatrix);

          // Store exact parent tree wind anchor + exact parent branch flexibility & individual leaf seed!
          leafTreeWindArr[leafIdx * 4] = tree.x;
          leafTreeWindArr[leafIdx * 4 + 1] = tree.z;
          leafTreeWindArr[leafIdx * 4 + 2] = tree.scale;
          leafTreeWindArr[leafIdx * 4 + 3] = treeSeed;

          leafFlexArr[leafIdx * 4] = sock.trunkFlex;
          leafFlexArr[leafIdx * 4 + 1] = sock.branchFlex;
          leafFlexArr[leafIdx * 4 + 2] = sock.branchPhase;
          leafFlexArr[leafIdx * 4 + 3] = sock.variation;

          // Volumetric botanical canopy shading: shaded interior core -> rich mid-canopy -> sunlit crown tips!
          const lightGrad = Math.max(0, Math.min(1, sock.hNorm * 0.48 + sock.sunExposure * 0.44 + (sock.variation - 0.5) * 0.22));
          if (lightGrad < 0.5) {
            tmpColor.lerpColors(pal.core, pal.mid, lightGrad * 2);
          } else {
            tmpColor.lerpColors(pal.mid, pal.tip, (lightGrad - 0.5) * 2);
          }
          leafRef.current.setColorAt(leafIdx, tmpColor);
          leafIdx++;
        }
      }
    });

    instancedTrunkGeo.setAttribute("aTreeWind", new THREE.InstancedBufferAttribute(trunkWindArr, 4));
    instancedLeafGeo.setAttribute("aTreeWind", new THREE.InstancedBufferAttribute(leafTreeWindArr, 4));
    instancedLeafGeo.setAttribute("aLeafWind", new THREE.InstancedBufferAttribute(leafFlexArr, 4));

    if (trunkRef.current) {
      trunkRef.current.instanceMatrix.needsUpdate = true;
      if (trunkRef.current.instanceColor) trunkRef.current.instanceColor.needsUpdate = true;
    }
    if (leafRef.current) {
      leafRef.current.instanceMatrix.needsUpdate = true;
      if (leafRef.current.instanceColor) leafRef.current.instanceColor.needsUpdate = true;
    }
    if (rootAoRef.current) {
      rootAoRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [trees, archetype, totalLeaves, instancedTrunkGeo, instancedLeafGeo]);

  return (
    <group name="GPUInstancedDetailedForest">
      {/* Grounded Macro Contact Ambient Occlusion discs beneath all 38 tree root flares & canopies */}
      <instancedMesh
        name="TreeRootContactAO3D"
        ref={rootAoRef}
        args={[rootAoGeo, undefined, trees.length]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          map={rootAoTex}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
      {/* Draw Call 1: All 38 duplicated sculpted branching tree trunks & flexing outer limbs */}
      <instancedMesh
        ref={trunkRef}
        args={[instancedTrunkGeo, trunkMat, trees.length]}
        frustumCulled={false}
      />

      {/* Draw Call 2: All 65,284 detailed 3D leaves riding their exact swaying twigs + independent flutter! */}
      <instancedMesh
        ref={leafRef}
        args={[instancedLeafGeo, leafMat, totalLeaves]}
        frustumCulled={false}
      />
    </group>
  );
};

/**
 * Procedural Neighboring Military GP Wall Tent with draped catenary roof slopes,
 * beveled gable walls, wooden doorway poles & catenary guy-ropes!
 */
const ProceduralDistantCampTent: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}> = ({ position, rotationY = 0, scale = 1 }) => {
  const sageMain = "#7B8C66";
  const sageShadow = "#647451";
  const sageLight = "#8B9C74";

  const endGableGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.86, 0);
    shape.lineTo(0.86, 0);
    shape.lineTo(0, 0.74);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 3,
    });
  }, []);

  const tentGeos = useMemo(
    () => ({
      roofSlope: getProceduralCanvasPanelGeo(2.96, 0.08, 1.18, { sagAxis: "y", sagAmount: -0.045, pleatCount: 2, pleatAmp: 0.012, segsX: 12, segsY: 2, segsZ: 10, seed: 8 }),
      sideWall: getProceduralCanvasPanelGeo(2.9, 1.42, 0.08, { sagAxis: "z", sagAmount: -0.025, pleatCount: 2, pleatAmp: 0.01, segsX: 12, segsY: 8, segsZ: 2, seed: 9 }),
      ropeFL: getCatenaryTubeGeo([-1.42, 1.32, 0.88], [-1.95, 0.06, 1.45], 0.07, 0.014, 10, 6),
      ropeFR: getCatenaryTubeGeo([1.42, 1.32, 0.88], [1.95, 0.06, 1.45], 0.07, 0.014, 10, 6),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      endGableGeo.dispose();
    };
  }, [endGableGeo]);

  const pbr = useMemo(
    () => ({
      canvas: getPBRTextures("canvas", 3.4, 2.6),
      wood: getPBRTextures("woodPlank", 1.4, 1.4),
      rope: getPBRTextures("burlap", 6, 1),
    }),
    [],
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh geometry={tentGeos.sideWall} position={[0, 0.68, 0.88]} rotation={[-0.22, 0, 0]}>
        <meshStandardMaterial color={sageMain} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.normalScale} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
      </mesh>
      <mesh geometry={tentGeos.sideWall} position={[0, 0.68, -0.88]} rotation={[0.22, 0, 0]}>
        <meshStandardMaterial color={sageShadow} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.normalScale} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
      </mesh>
      {[-1.42, 1.42].map((ex, idx) => (
        <group key={idx} position={[ex, 0, 0]}>
          <mesh position={[0, 0.66, 0]}>
            <BeveledBoxGeo args={[0.08, 1.32, 1.78]} radius={0.022} smoothness={3} />
            <meshStandardMaterial color={idx === 0 ? sageShadow : sageMain} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
          </mesh>
          <mesh geometry={endGableGeo} position={[-0.03, 1.3, 0]} rotation={[0, Math.PI / 2, 0]}>
            <meshStandardMaterial color={idx === 0 ? sageShadow : sageMain} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
          </mesh>
        </group>
      ))}
      <mesh geometry={tentGeos.roofSlope} position={[0, 1.68, 0.44]} rotation={[0.68, 0, 0]}>
        <meshStandardMaterial color={sageLight} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.normalScale} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
      </mesh>
      <mesh geometry={tentGeos.roofSlope} position={[0, 1.68, -0.44]} rotation={[-0.68, 0, 0]}>
        <meshStandardMaterial color={sageMain} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.normalScale} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
      </mesh>
      <mesh position={[0, 2.04, 0]}>
        <BeveledBoxGeo args={[2.98, 0.08, 0.12]} radius={0.028} smoothness={3} />
        <meshStandardMaterial color={sageLight} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.normalScale} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
      </mesh>
      {/* Protruding wooden ridge pole finials + miniature side window + rolled doorway flap */}
      {[-1.55, 1.55].map((rx, idx) => (
        <mesh key={`fp_${idx}`} position={[rx, 2.04, 0]} rotation={[0, 0, Math.PI / 2]}>
          <BeveledCylinderGeo args={[0.045, 0.045, 0.24, 10]} bevel={0.01} />
          <meshStandardMaterial color="#7B573B" map={pbr.wood.map} normalMap={pbr.wood.normalMap} normalScale={pbr.wood.normalScale} roughnessMap={pbr.wood.roughnessMap} roughness={1} />
        </mesh>
      ))}
      <group position={[0, 0.78, 0.94]} rotation={[-0.22, 0, 0]}>
        <mesh>
          <BeveledBoxGeo args={[0.52, 0.48, 0.04]} radius={0.012} smoothness={2} />
          <meshStandardMaterial color="#4D5B3E" map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.normalScale} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0, 0, 0.016]}>
          <BeveledBoxGeo args={[0.4, 0.36, 0.02]} radius={0.006} smoothness={2} />
          <meshPhysicalMaterial color="#343D31" map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.clearcoatNormalScale} roughness={0.18} metalness={0.22} clearcoat={0.85} envMapIntensity={1.2} />
        </mesh>
        <mesh position={[0, 0.27, 0.04]} rotation={[0, 0, Math.PI / 2]}>
          <BeveledCylinderGeo args={[0.055, 0.055, 0.56, 12]} bevel={0.012} />
          <meshStandardMaterial color={sageLight} map={pbr.canvas.map} normalMap={pbr.canvas.normalMap} normalScale={pbr.canvas.normalScale} roughnessMap={pbr.canvas.roughnessMap} roughness={1} />
        </mesh>
      </group>
      <mesh geometry={tentGeos.ropeFL}>
        <meshStandardMaterial color="#8A7658" map={pbr.rope.map} normalMap={pbr.rope.normalMap} roughnessMap={pbr.rope.roughnessMap} roughness={1} />
      </mesh>
      <mesh geometry={tentGeos.ropeFR}>
        <meshStandardMaterial color="#8A7658" map={pbr.rope.map} normalMap={pbr.rope.normalMap} roughnessMap={pbr.rope.roughnessMap} roughness={1} />
      </mesh>
    </group>
  );
};

/**
 * Procedural Organic Leafy Meadow Bush with Multi-Lobe Displaced Foliage & Wildflower Blossoms!
 */
const ProceduralMeadowBush: React.FC<{
  position: [number, number, number];
  scale?: number;
  flowerColor?: string;
  seed?: number;
  sec?: number;
}> = ({ position, scale = 1, flowerColor = "#FFE26A", seed = 1, sec = 0 }) => {
  const blobs = useMemo(
    () => ({
      main: getProceduralOrganicBlobGeo(0.46, seed, true, 0.24, 2),
      right: getProceduralOrganicBlobGeo(0.34, seed + 5, true, 0.22, 2),
      left: getProceduralOrganicBlobGeo(0.3, seed + 9, true, 0.22, 2),
    }),
    [seed],
  );

  const leafPBR = useMemo(() => getPBRTextures("pineFoliage", 1.8, 1.8), []);
  const w = sampleGlobalWindField(position[0], position[2], sec);
  const bushLeanZ = -w.vx * 0.036 * (0.75 + 0.25 * Math.sin(seed * 2.1 + w.wavePrimary * 1.4));
  const bushLeanX = w.vz * 0.036 * (0.75 + 0.25 * Math.cos(seed * 1.7 + w.wavePrimary * 1.2));

  return (
    <group position={position} rotation={[bushLeanX, 0, bushLeanZ]} scale={scale}>
      <mesh geometry={blobs.main} position={[0, 0.26, 0]}>
        <meshStandardMaterial color="#56A451" map={leafPBR.map} normalMap={leafPBR.normalMap} normalScale={leafPBR.normalScale} roughnessMap={leafPBR.roughnessMap} roughness={1} />
      </mesh>
      <mesh geometry={blobs.right} position={[0.28, 0.28, 0.14]}>
        <meshStandardMaterial color="#68BA5E" map={leafPBR.map} normalMap={leafPBR.normalMap} normalScale={leafPBR.normalScale} roughnessMap={leafPBR.roughnessMap} roughness={1} />
      </mesh>
      <mesh geometry={blobs.left} position={[-0.26, 0.22, -0.1]}>
        <meshStandardMaterial color="#469044" map={leafPBR.map} normalMap={leafPBR.normalMap} normalScale={leafPBR.normalScale} roughnessMap={leafPBR.roughnessMap} roughness={1} />
      </mesh>
      {[
        [-0.14, 0.56, 0.22],
        [0.24, 0.54, 0.18],
        [0.04, 0.62, -0.08],
      ].map(([fx, fy, fz], idx) => (
        <mesh key={idx} position={[fx, fy, fz]}>
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshStandardMaterial color={flowerColor} map={leafPBR.map} normalMap={leafPBR.normalMap} normalScale={leafPBR.clearcoatNormalScale} roughness={0.44} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Procedural Framed Wooden Military Cargo Crate:
 * Recessed slatted timber body framed by chamfered perimeter battens, diagonal braces & dark iron corner brackets!
 */
const ProceduralMilitaryCrate: React.FC<{
  position: [number, number, number];
  size: [number, number, number];
  rotationY?: number;
  color: string;
  trimColor: string;
}> = ({ position, size, rotationY = 0, color, trimColor }) => {
  const [w, h, d] = size;
  const b = 0.068;
  const pbr = useMemo(
    () => ({
      wood: getPBRTextures("woodPlank", 1.6, 1.6),
      brass: getPBRTextures("brass", 1.4, 1.4),
      iron: getPBRTextures("castIron", 1.6, 1.6),
      rope: getPBRTextures("burlap", 3, 1),
    }),
    [],
  );
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Recessed inner timber panel core */}
      <mesh>
        <BeveledBoxGeo args={[w - 0.06, h - 0.06, d - 0.06]} radius={0.018} smoothness={2} />
        <meshStandardMaterial color={color} map={pbr.wood.map} normalMap={pbr.wood.normalMap} normalScale={pbr.wood.normalScale} roughnessMap={pbr.wood.roughnessMap} roughness={1} />
      </mesh>
      {/* Top & bottom chamfered frame rails (X) */}
      {[-1, 1].map((sy) =>
        [-1, 1].map((sz) => (
          <mesh key={`x_${sy}_${sz}`} position={[0, sy * (h * 0.5 - b * 0.5), sz * (d * 0.5 - b * 0.45)]}>
            <BeveledBoxGeo args={[w, b, b]} radius={0.014} smoothness={2} />
            <meshStandardMaterial color={trimColor} map={pbr.wood.map} normalMap={pbr.wood.normalMap} roughnessMap={pbr.wood.roughnessMap} roughness={1} />
          </mesh>
        )),
      )}
      {/* Top & bottom chamfered frame rails (Z) */}
      {[-1, 1].map((sy) =>
        [-1, 1].map((sx) => (
          <mesh key={`z_${sy}_${sx}`} position={[sx * (w * 0.5 - b * 0.45), sy * (h * 0.5 - b * 0.5), 0]}>
            <BeveledBoxGeo args={[b, b, d]} radius={0.014} smoothness={2} />
            <meshStandardMaterial color={trimColor} map={pbr.wood.map} normalMap={pbr.wood.normalMap} roughnessMap={pbr.wood.roughnessMap} roughness={1} />
          </mesh>
        )),
      )}
      {/* Four vertical corner battens */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`v_${sx}_${sz}`} position={[sx * (w * 0.5 - b * 0.45), 0, sz * (d * 0.5 - b * 0.45)]}>
            <BeveledBoxGeo args={[b, h, b]} radius={0.014} smoothness={2} />
            <meshStandardMaterial color={trimColor} map={pbr.wood.map} normalMap={pbr.wood.normalMap} roughnessMap={pbr.wood.roughnessMap} roughness={1} />
          </mesh>
        )),
      )}
      {/* Diagonal front & back reinforcing struts + forged-iron corner brackets, brass lid latches & side rope handles */}
      {[-1, 1].map((sz) => (
        <group key={`diag_${sz}`}>
          <mesh
            position={[0, 0, sz * (d * 0.5 - b * 0.35)]}
            rotation={[0, 0, Math.atan2(h - b * 2, w - b * 2) * sz]}
          >
            <BeveledBoxGeo args={[Math.hypot(w - b * 2, h - b * 2) * 0.94, b * 0.78, b * 0.55]} radius={0.01} smoothness={2} />
            <meshStandardMaterial color={trimColor} map={pbr.wood.map} normalMap={pbr.wood.normalMap} roughnessMap={pbr.wood.roughnessMap} roughness={1} />
          </mesh>
          {/* Pair of brushed brass crate lid clasps */}
          {[-w * 0.24, w * 0.24].map((lx, lIdx) => (
            <mesh key={lIdx} position={[lx, h * 0.5 - b * 0.65, sz * (d * 0.5 + 0.008)]}>
              <BeveledBoxGeo args={[0.055, 0.085, 0.022]} radius={0.006} smoothness={2} />
              <meshStandardMaterial color="#E7B455" map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Forged dark-iron corner armor caps */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sy) =>
          [-1, 1].map((sz) => (
            <mesh key={`ic_${sx}_${sy}_${sz}`} position={[sx * (w * 0.5 - 0.02), sy * (h * 0.5 - 0.02), sz * (d * 0.5 - 0.02)]}>
              <BeveledBoxGeo args={[0.095, 0.095, 0.095]} radius={0.012} smoothness={2} />
              <meshStandardMaterial color="#2C3238" map={pbr.iron.map} normalMap={pbr.iron.normalMap} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.78} envMapIntensity={1.15} />
            </mesh>
          )),
        ),
      )}
      {/* Side carrying rope handle cleats draping naturally downward */}
      {[-1, 1].map((sx) => (
        <mesh key={`rh_${sx}`} position={[sx * (w * 0.5 + 0.01), 0.04, 0]} rotation={[0, Math.PI / 2, Math.PI]}>
          <torusGeometry args={[0.1, 0.018, 8, 16, Math.PI]} />
          <meshStandardMaterial color="#DFCFA8" map={pbr.rope.map} normalMap={pbr.rope.normalMap} roughnessMap={pbr.rope.roughnessMap} roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Detailed Olive-Drab Painted-Steel Military Jerrycan with X-embossed Side Panel, Triple Handles & Angled Spout!
 */
const DetailedMilitaryJerrycan: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => {
  const pbr = useMemo(
    () => ({
      enamel: getPBRTextures("enamel", 1.8, 1.8),
      iron: getPBRTextures("castIron", 1.6, 1.6),
      brass: getPBRTextures("brass", 1.4, 1.4),
    }),
    [],
  );
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.26, 0]}>
        <BeveledBoxGeo args={[0.36, 0.48, 0.19]} radius={0.032} smoothness={3} />
        <meshPhysicalMaterial color="#4D5F3D" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.44} clearcoat={0.42} clearcoatRoughness={0.28} />
      </mesh>
      {/* Iconic embossed X-stiffening ribs on both flat flanks */}
      {[-0.095, 0.095].map((rz, sIdx) => (
        <group key={sIdx} position={[0, 0.24, rz]}>
          <mesh rotation={[0, 0, 0.78]}>
            <BeveledBoxGeo args={[0.26, 0.032, 0.018]} radius={0.006} smoothness={2} />
            <meshPhysicalMaterial color="#3E4E30" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.44} clearcoat={0.38} />
          </mesh>
          <mesh rotation={[0, 0, -0.78]}>
            <BeveledBoxGeo args={[0.26, 0.032, 0.018]} radius={0.006} smoothness={2} />
            <meshPhysicalMaterial color="#3E4E30" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.44} clearcoat={0.38} />
          </mesh>
        </group>
      ))}
      {/* Triple top steel carry handle rails */}
      {[-0.052, 0, 0.052].map((hz, idx) => (
        <mesh key={idx} position={[-0.04, 0.54, hz]}>
          <BeveledBoxGeo args={[0.22, 0.026, 0.022]} radius={0.007} smoothness={2} />
          <meshPhysicalMaterial color="#3D4C2F" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.48} clearcoat={0.36} />
        </mesh>
      ))}
      {/* Angled fuel spout & hinged brushed brass cap */}
      <mesh position={[0.12, 0.53, 0]} rotation={[0, 0, -0.45]}>
        <BeveledCylinderGeo args={[0.034, 0.038, 0.1, 14]} bevel={0.008} />
        <meshStandardMaterial color="#2D3824" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.72} />
      </mesh>
      <mesh position={[0.145, 0.57, 0]} rotation={[0, 0, -0.45]}>
        <BeveledCylinderGeo args={[0.042, 0.042, 0.028, 14]} bevel={0.008} />
        <meshStandardMaterial color="#E7B455" map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
      </mesh>
    </group>
  );
};

/**
 * GPU-INSTANCED 360° DETAILED GROUND ECOSYSTEM (3-LAYER SEAMLESS GRASS + FLOWERS + ROCKS + CONTACT SHADOWS):
 * - 3 GPU `InstancedMesh` grass layers (`MeadowGrassAndContactShadows`) sharing the exact `#3F6B1F -> #5F8F28`
 *   world-position noise ground palette, upward double-sided normals, deck/rock/tripod edge tufts & subtle wind sway!
 * - ONE detailed 8-petal alpine wildflower archetype (`getProceduralDetailedFlowerArchetype`) -> ~520 GPU instances!
 * - ONE detailed 1,280-tri chiseled alpine granite rock (`getProceduralDetailedRockGeo`) -> ~420 GPU instances!
 */
const GPUInstancedGroundDetails3D: React.FC<{ sec: number }> = ({ sec }) => {
  const flowerFoliageRef = useRef<THREE.InstancedMesh>(null);
  const flowerPetalRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);

  const flowerArchetype = useMemo(() => getProceduralDetailedFlowerArchetype(), []);
  const rockGeo = useMemo(() => getProceduralDetailedRockGeo(), []);

  const { flowerData, rockData, rockAnchors } = useMemo(() => {
    const h = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const distantTents: Array<[number, number]> = [
      [-6.4, -9.8],
      [7.6, -9.2],
      [9.4, 8.8],
      [-9.2, 10.6],
    ];
    const cratesAndFlag: Array<[number, number, number]> = [
      [-6.8, -7.8, 0.85],
      [-10.6, -1.6, 1.35],
      [3.2, -2.2, 1.35],
    ];
    const pathAnchors: Array<[number, number]> = [
      [-2.75, -0.15], [-3.55, -0.15], [-4.68, -0.26], [-5.82, -0.45],
      [-6.95, -0.78], [-8.0, -1.34], [-8.82, -2.2], [-9.22, -3.32],
      [-8.95, -4.48], [-8.12, -5.36], [-6.98, -5.88], [-5.78, -6.18],
      [-4.56, -6.36], [-3.35, -6.48], [-2.14, -6.56], [-0.92, -6.62],
    ];

    const isBlocked = (x: number, z: number, extraPad = 0) => {
      // Photo booth wooden deck & open doorway threshold
      if (x > -2.42 - extraPad && x < 2.52 + extraPad && z > -2.12 - extraPad && z < 1.72 + extraPad) return true;
      // Outside wooden hairdryer prep table
      if (x > -3.15 - extraPad && x < -2.12 + extraPad && z > 0.88 - extraPad && z < 1.88 + extraPad) return true;
      // Neighboring distant GP wall tents
      for (const [tx, tz] of distantTents) {
        if (Math.hypot(x - tx, z - tz) < 2.15 + extraPad) return true;
      }
      // Flagpole plinth & cargo crate stacks
      for (const [cx, cz, cr] of cratesAndFlag) {
        if (Math.hypot(x - cx, z - cz) < cr + extraPad) return true;
      }
      return false;
    };

    const nearFootpathCenter = (x: number, z: number, clearRadius: number) => {
      for (const [px, pz] of pathAnchors) {
        if (Math.hypot(x - px, z - pz) < clearRadius) return true;
      }
      return false;
    };

    // ==================== 1. DUPLICATED DETAILED 8-PETAL ALPINE WILDFLOWERS (~540 GPU instances!) ====================
    const fList: Array<{
      x: number;
      y: number;
      z: number;
      s: number;
      rotY: number;
      tiltX: number;
      tiltZ: number;
      col: THREE.Color;
    }> = [];
    const petalPalette = [
      new THREE.Color("#FFFDF7"), // Crisp Alpine Daisy White
      new THREE.Color("#FFE24A"), // Sunlit Buttercup Gold
      new THREE.Color("#FF8EB0"), // Alpine Rose Pink
      new THREE.Color("#86D2FF"), // Mountain Forget-Me-Not Blue
      new THREE.Color("#D3A8FF"), // Wild Alpine Lavender
    ];

    // Scenic botanical flower clusters blooming organically in patches across inner camp & outer foothills!
    const clusterCount = 135;
    for (let c = 0; c < clusterCount; c++) {
      const isInner = c < 76;
      const a = h(c * 5.17 + 13.4) * Math.PI * 2;
      const dist = isInner
        ? 2.7 + Math.pow(h(c * 3.83 + 7.2), 0.72) * 9.1
        : 12.1 + h(c * 4.29 + 41.1) * 10.4;
      const cx = Math.cos(a) * dist;
      const cz = Math.sin(a) * dist - 0.5;
      if (isBlocked(cx, cz, 0.25) || nearFootpathCenter(cx, cz, 0.56)) continue;

      // Each wildflower patch blooms with 3–5 clustered sister blossoms of harmonious alpine color!
      const blossomsInPatch = 3 + (c % 3);
      const patchColor = petalPalette[c % petalPalette.length];
      for (let b = 0; b < blossomsInPatch; b++) {
        const k = c * 11 + b;
        const oa = h(k * 7.13) * Math.PI * 2;
        const or = 0.08 + h(k * 9.21) * 0.42;
        const fx = cx + Math.cos(oa) * or;
        const fz = cz + Math.sin(oa) * or;
        if (isBlocked(fx, fz, 0.12)) continue;
        const fy = getMeadowTerrainHeight(fx, fz);
        fList.push({
          x: fx,
          y: fy - 0.015,
          z: fz,
          s: (isInner ? 0.78 : 0.94) + h(k * 6.37) * 0.46,
          rotY: h(k * 4.91) * Math.PI * 2,
          tiltX: (h(k * 8.11) - 0.5) * 0.24,
          tiltZ: (h(k * 9.73) - 0.5) * 0.24,
          col: b === blossomsInPatch - 1 && c % 2 === 0 ? petalPalette[(c + 1) % petalPalette.length] : patchColor,
        });
      }
    }

    // ==================== 3. DUPLICATED DETAILED CHISELED GRANITE ROCKS (~420 GPU instances!) ====================
    const rList: Array<{
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      col: THREE.Color;
    }> = [];
    const rockPalette = [
      new THREE.Color("#9BA3AC"), // Cool Alpine Granite
      new THREE.Color("#B2A794"), // Warm Weathered Sandstone
      new THREE.Color("#868F98"), // Deep Mountain Slate
      new THREE.Color("#A4AD9E"), // Lichen-Dusted Meadow Stone
    ];

    // 3A. Landmark scenic camp boulders + natural boulder-and-cobble cairn clusters!
    const landmarkBoulders: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rotY: number; colIdx: number }> = [
      { x: -11.8, z: -3.4, sx: 2.75, sy: 1.95, sz: 2.35, rotY: 0.4, colIdx: 0 },
      { x: 4.8, z: -3.6, sx: 2.35, sy: 1.65, sz: 2.05, rotY: 1.85, colIdx: 2 },
      { x: 6.4, z: 4.8, sx: 2.55, sy: 1.78, sz: 2.22, rotY: 3.1, colIdx: 0 },
      { x: -7.8, z: 6.2, sx: 2.4, sy: 1.68, sz: 2.18, rotY: 4.6, colIdx: 3 },
      { x: -4.4, z: -9.6, sx: 2.15, sy: 1.5, sz: 1.85, rotY: 2.2, colIdx: 1 },
      { x: 3.6, z: -8.8, sx: 2.25, sy: 1.58, sz: 1.92, rotY: 0.9, colIdx: 0 },
      { x: -1.4, z: -10.8, sx: 1.85, sy: 1.35, sz: 1.65, rotY: 5.1, colIdx: 3 },
      { x: 9.8, z: -4.2, sx: 2.45, sy: 1.72, sz: 2.15, rotY: 1.3, colIdx: 2 },
      { x: -12.6, z: 2.8, sx: 2.6, sy: 1.82, sz: 2.28, rotY: 3.7, colIdx: 0 },
      { x: 2.6, z: 11.4, sx: 2.2, sy: 1.55, sz: 1.95, rotY: 2.6, colIdx: 1 },
    ];
    landmarkBoulders.forEach((b, idx) => {
      const by = getMeadowTerrainHeight(b.x, b.z);
      rList.push({
        x: b.x,
        y: by - 0.05,
        z: b.z,
        sx: b.sx,
        sy: b.sy,
        sz: b.sz,
        rotX: (h(idx * 3.3) - 0.5) * 0.14,
        rotY: b.rotY,
        rotZ: (h(idx * 4.7) - 0.5) * 0.14,
        col: rockPalette[b.colIdx],
      });
      // Add 3 smaller satellite fractured stones nested naturally around each landmark boulder!
      for (let s = 0; s < 3; s++) {
        const sk = idx * 7 + s;
        const sa = b.rotY + s * 2.1 + h(sk * 2.3) * 0.6;
        const sr = 0.52 + h(sk * 3.7) * 0.42;
        const sx = b.x + Math.cos(sa) * sr;
        const sz = b.z + Math.sin(sa) * sr;
        const sy = getMeadowTerrainHeight(sx, sz);
        const sc = 0.65 + h(sk * 5.1) * 0.65;
        rList.push({
          x: sx,
          y: sy - 0.02,
          z: sz,
          sx: sc * (0.85 + h(sk * 6.3) * 0.35),
          sy: sc * (0.58 + h(sk * 7.1) * 0.32),
          sz: sc * (0.85 + h(sk * 8.9) * 0.35),
          rotX: (h(sk * 9.3) - 0.5) * 0.22,
          rotY: h(sk * 4.1) * Math.PI * 2,
          rotZ: (h(sk * 11.2) - 0.5) * 0.22,
          col: rockPalette[(b.colIdx + s + 1) % rockPalette.length],
        });
      }
    });

    // 3B. Detailed chiseled border stones & cobbles lining the winding dirt queue trail & tent apron (165 rocks!)
    for (let i = 0; i < 165; i++) {
      const anchor = pathAnchors[i % pathAnchors.length];
      const ang = h(i * 9.31 + 2.4) * Math.PI * 2;
      const rad = 0.56 + h(i * 11.17) * 0.65;
      const x = anchor[0] + Math.cos(ang) * rad;
      const z = anchor[1] + Math.sin(ang) * rad;
      if (isBlocked(x, z, 0.08)) continue;
      const y = getMeadowTerrainHeight(x, z);
      const baseS = 0.34 + h(i * 2.19) * 0.52;
      rList.push({
        x,
        y: y - 0.012,
        z,
        sx: baseS * (0.85 + h(i * 3.3) * 0.45),
        sy: baseS * (0.48 + h(i * 4.1) * 0.36),
        sz: baseS * (0.82 + h(i * 5.7) * 0.42),
        rotX: (h(i * 6.1) - 0.5) * 0.24,
        rotY: h(i * 5.93) * Math.PI * 2,
        rotZ: (h(i * 7.3) - 0.5) * 0.24,
        col: rockPalette[i % rockPalette.length],
      });
    }

    // 3C. Duplicated 360° meadow stones & alpine foothill rocky outcrops (215 rocks across r = 3.5..25m!)
    for (let i = 0; i < 215; i++) {
      const isOuterBoulder = i >= 145;
      const ang = h(i * 3.71 + 55.2) * Math.PI * 2;
      const dist = isOuterBoulder
        ? 13.0 + h(i * 4.83 + 19.1) * 12.2
        : 3.4 + Math.pow(h(i * 2.97 + 8.7), 0.75) * 10.6;
      const x = Math.sin(ang) * dist;
      const z = Math.cos(ang) * dist - 0.6;
      if (isBlocked(x, z, isOuterBoulder ? 0.5 : 0.16) || nearFootpathCenter(x, z, 0.65)) continue;
      const y = getMeadowTerrainHeight(x, z);
      const baseS = isOuterBoulder
        ? 1.15 + h(i * 6.41) * 2.15
        : 0.4 + h(i * 5.29) * 0.68;
      rList.push({
        x,
        y: y - (isOuterBoulder ? 0.05 : 0.015),
        z,
        sx: baseS * (0.85 + h(i * 7.7) * 0.45),
        sy: baseS * (0.55 + h(i * 8.3) * 0.42),
        sz: baseS * (0.82 + h(i * 9.1) * 0.42),
        rotX: (h(i * 10.7) - 0.5) * 0.2,
        rotY: h(i * 11.9) * Math.PI * 2,
        rotZ: (h(i * 12.3) - 0.5) * 0.2,
        col: rockPalette[(i * 3 + 1) % rockPalette.length],
      });
    }

    const anchors: GroundRockAnchor[] = rList.map((r) => ({
      x: r.x,
      y: getMeadowTerrainHeight(r.x, r.z),
      z: r.z,
      radius: Math.max(r.sx, r.sz) * 0.21,
      isBoulder: r.sx > 1.3,
    }));

    return { flowerData: fList, rockData: rList, rockAnchors: anchors };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    if (flowerFoliageRef.current && flowerPetalRef.current) {
      flowerData.forEach((f, idx) => {
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(f.tiltX, f.rotY, f.tiltZ);
        dummy.scale.setScalar(f.s);
        dummy.updateMatrix();
        // Both InstancedMeshes share the exact matrix so petals lock 1:1 onto each stem, calyx & golden center!
        flowerFoliageRef.current!.setMatrixAt(idx, dummy.matrix);
        flowerPetalRef.current!.setMatrixAt(idx, dummy.matrix);
        flowerPetalRef.current!.setColorAt(idx, f.col);
      });
      flowerFoliageRef.current.instanceMatrix.needsUpdate = true;
      flowerPetalRef.current.instanceMatrix.needsUpdate = true;
      if (flowerPetalRef.current.instanceColor) flowerPetalRef.current.instanceColor.needsUpdate = true;
    }

    if (rockRef.current) {
      rockData.forEach((r, idx) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(r.rotX, r.rotY, r.rotZ);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        rockRef.current!.setMatrixAt(idx, dummy.matrix);
        rockRef.current!.setColorAt(idx, r.col);
      });
      rockRef.current.instanceMatrix.needsUpdate = true;
      if (rockRef.current.instanceColor) rockRef.current.instanceColor.needsUpdate = true;
    }
  }, [flowerData, rockData]);

  const groundPBR = useMemo(
    () => ({
      grass: getPBRTextures("grassBlade", 1.0, 1.0),
      petal: getPBRTextures("flowerPetal", 1.0, 1.0),
      rock: getPBRTextures("alpineRock", 1.8, 1.8),
    }),
    [],
  );

  // Synchronized GPU wind sway materials for wildflower stems AND 8-petal blossoms (locked 1:1 to global meadow wind!)
  const { flowerFoliageMat, flowerPetalMat, flowerTimeUniform } = useMemo(() => {
    const timeUniform = { value: 0 };

    const injectFlowerWind = (mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial, key: string) => {
      mat.customProgramCacheKey = () => `meadow_flower_wind_${key}_v1`;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = timeUniform;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            /* glsl */ `
            #include <common>
            uniform float uTime;
            ${ENVIRONMENTAL_WIND_GLSL}
            `,
          )
          .replace(
            "#include <project_vertex>",
            /* glsl */ `
            vec4 flLocal = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              vec4 flWp = modelMatrix * instanceMatrix * flLocal;
              vec2 flRootXZ = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
            #else
              vec4 flWp = modelMatrix * flLocal;
              vec2 flRootXZ = flWp.xz;
            #endif
            float flH = clamp(max(0.0, transformed.y) / 0.28, 0.0, 1.0);
            float flBend = flH * flH;
            vec4 flW = evalGlobalWind(flRootXZ, uTime);
            float tLoop = mod(uTime, WIND_LOOP_PERIOD);
            float fSeed = fract(sin(dot(flRootXZ, vec2(127.1, 311.7))) * 43758.5453);
            float flOsc = 0.65 + 0.35 * sin(tLoop * WIND_BASE_OMEGA * 13.0 + fSeed * 6.2831853);
            vec2 flDisp = flW.xy * (0.044 * flOsc * flBend);
            flWp.x += flDisp.x;
            flWp.z += flDisp.y;
            flWp.y -= min(0.025, length(flDisp) * 0.28 * flH);
            vec4 mvPosition = viewMatrix * flWp;
            gl_Position = projectionMatrix * mvPosition;
            `,
          )
          .replace(
            "#include <worldpos_vertex>",
            /* glsl */ `
            #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
              vec4 worldPosition = flWp;
            #endif
            `,
          );
      };
    };

    const fMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: groundPBR.grass.map,
      normalMap: groundPBR.grass.normalMap,
      normalScale: groundPBR.grass.normalScale,
      roughnessMap: groundPBR.grass.roughnessMap,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    injectFlowerWind(fMat, "foliage");

    const pMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      map: groundPBR.petal.map,
      normalMap: groundPBR.petal.normalMap,
      normalScale: groundPBR.petal.normalScale,
      clearcoatNormalMap: groundPBR.petal.normalMap,
      clearcoatNormalScale: groundPBR.petal.clearcoatNormalScale,
      roughnessMap: groundPBR.petal.roughnessMap,
      roughness: 1,
      sheen: 0.45,
      sheenRoughness: 0.62,
      clearcoat: 0.18,
      clearcoatRoughness: 0.42,
      side: THREE.DoubleSide,
    });
    injectFlowerWind(pMat, "petals");

    return { flowerFoliageMat: fMat, flowerPetalMat: pMat, flowerTimeUniform: timeUniform };
  }, [groundPBR]);

  flowerTimeUniform.value = sec;

  useEffect(() => {
    return () => {
      flowerFoliageMat.dispose();
      flowerPetalMat.dispose();
    };
  }, [flowerFoliageMat, flowerPetalMat]);

  return (
    <group name="GPUInstancedGroundDetails3D">
      {/* 3-Layer Seamless Grass (Short Ground Cover + Medium Patched Clumps + Tall Accents) + Edge Tufts + Contact Shadows */}
      <MeadowGrassAndContactShadows
        sec={sec}
        grassBladePBR={groundPBR.grass}
        rockAnchors={rockAnchors}
      />

      {/* Draw Call 2: All ~540 duplicated detailed flower stems, basal leaves, 5-point sepals & golden pollen domes */}
      <instancedMesh
        name="InstancedFlowerFoliage"
        ref={flowerFoliageRef}
        args={[flowerArchetype.foliageAndCenterGeo, flowerFoliageMat, flowerData.length]}
        frustumCulled={false}
      />

      {/* Draw Call 3: All ~540 duplicated detailed 8-petal cupped silky flower blossoms (wind-synced 1:1 to stems!) */}
      <instancedMesh
        name="InstancedFlowerPetals"
        ref={flowerPetalRef}
        args={[flowerArchetype.petalsGeo, flowerPetalMat, flowerData.length]}
        frustumCulled={false}
      />

      {/* Draw Call 4: All ~420 duplicated detailed 1,280-tri chiseled alpine granite cobbles, stones & scenic boulders */}
      <instancedMesh
        name="InstancedGraniteRocks"
        ref={rockRef}
        args={[rockGeo, undefined, rockData.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          vertexColors
          map={groundPBR.rock.map}
          normalMap={groundPBR.rock.normalMap}
          normalScale={groundPBR.rock.normalScale}
          roughnessMap={groundPBR.rock.roughnessMap}
          roughness={1}
        />
      </instancedMesh>
    </group>
  );
};

/**
 * Realistic PBD Soft-Body Cloth Camp Pennant Flag driven by the unified seamless-looping global wind field!
 * Preserves the exact original crimson camp pennant silhouette (`1.38m × 0.62m`), brass hoist grommets,
 * and golden insignia star stitched dynamically onto the billowing cloth surface!
 */
const ProceduralWavingFlag: React.FC<{ t: number }> = ({ t }) => {
  const flagState = useMemo(() => createFlagClothState(-6.8, -7.8, 1.38, 0.62, 24, 10), []);
  const flagGeo = useMemo(() => createFlagClothGeometry(flagState.cols, flagState.rows), [flagState]);

  useEffect(() => {
    return () => {
      flagGeo.dispose();
    };
  }, [flagGeo]);

  // Deterministically step PBD soft-body flag physics synced to global environmental wind & gusts!
  evaluateFlagClothAtSec(flagState, t);
  syncFlagGeometryFromState(flagGeo, flagState);

  // Align flag cleanly with global primary wind direction (+0.86, +0.51) + subtle wind-vane yaw swirl!
  const windSample = sampleGlobalWindField(-6.8, -7.8, t);
  const baseWindYaw = -Math.atan2(GLOBAL_WIND_DIR_Z, GLOBAL_WIND_DIR_X);
  const liveWindYaw = -Math.atan2(windSample.dirZ, windSample.dirX);
  const flagYaw = baseWindYaw + (liveWindYaw - baseWindYaw) * 0.45;

  // Anchor golden insignia star directly onto the live billowing cloth surface at (u=0.28, v=0.50)!
  const starAnchor = sampleFlagClothAnchor(flagState, 0.28, 0.5);

  const flagPBR = useMemo(
    () => ({
      cloth: getPBRTextures("fabricFine", 2.2, 1.2),
      brass: getPBRTextures("brass", 1.2, 1.2),
    }),
    [],
  );

  return (
    <group position={[0.04, 4.95, 0]} rotation={[0, flagYaw, 0]}>
      {/* Brass flagpole hoist attachment grommet rings securing top & bottom corners to halyard */}
      {[-0.28, 0.28].map((gy, idx) => (
        <mesh key={idx} position={[-0.01, gy, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.032, 0.009, 8, 16]} />
          <meshStandardMaterial color="#E7B455" map={flagPBR.brass.map} normalMap={flagPBR.brass.normalMap} normalScale={flagPBR.brass.normalScale} roughnessMap={flagPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
        </mesh>
      ))}
      <mesh geometry={flagGeo}>
        <meshPhysicalMaterial
          color="#D94052"
          map={flagPBR.cloth.map}
          normalMap={flagPBR.cloth.normalMap}
          normalScale={flagPBR.cloth.normalScale}
          roughnessMap={flagPBR.cloth.roughnessMap}
          roughness={1}
          sheen={0.52}
          sheenRoughness={0.76}
          sheenColor="#FF94A1"
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Golden star insignia stitched onto the live simulated flag cloth surface */}
      <mesh position={starAnchor.pos} rotation={starAnchor.rot}>
        <BeveledBoxGeo args={[0.18, 0.18, 0.022]} radius={0.006} smoothness={2} />
        <meshStandardMaterial color="#FFD166" map={flagPBR.brass.map} normalMap={flagPBR.brass.normalMap} normalScale={flagPBR.brass.normalScale} roughnessMap={flagPBR.brass.roughnessMap} roughness={1} metalness={0.86} envMapIntensity={1.25} />
      </mesh>
    </group>
  );
};

/**
 * TRUE 360-DEGREE PROCEDURALLY MODELLED OUTDOOR MILITARY CAMP WORLD!
 * - Seamless 360° Sky Dome Sphere + Sun
 * - Procedural 360° Undulating Meadow Terrain (100% flat inside central camp core r <= 11.8!)
 * - 20 Procedurally Eroded Multi-Ridge Alpine Mountains with organic vertex-colored snowlines
 * - Procedurally Scalloped Multi-Tier Alpine Pine Trees with flared lathe trunks
 * - Procedural Puffy Multi-Lobe Cumulus Clouds, Leafy Bushes, Weathered Granite Boulders,
 *   Framed Wooden Military Cargo Crates, Distant Draped GP Tents & Rippling Cloth Flag!
 */
export const OrbitWorld360: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const worldPBR = useMemo(
    () => ({
      grass: getPBRTextures("grassMeadow", 26, 26),
      concrete: getPBRTextures("concrete", 2.2, 1.4),
      iron: getPBRTextures("castIron", 1.5, 1.5),
      chrome: getPBRTextures("chrome", 1.5, 6),
      brass: getPBRTextures("brass", 1.5, 1.5),
      rope: getPBRTextures("burlap", 1, 10),
      sandbag: getPBRTextures("burlap", 2.6, 1.8),
    }),
    [],
  );

  const terrainGeo = useMemo(() => getProceduralMeadowTerrainGeo(), []);
  const meadowGroundMat = useMemo(
    () => createSharedMeadowGroundMaterial(worldPBR.grass),
    [worldPBR.grass],
  );

  useEffect(() => {
    return () => {
      meadowGroundMat.dispose();
    };
  }, [meadowGroundMat]);

  const sandbagGeos = useMemo(
    () => [getProceduralSandbagGeo(1), getProceduralSandbagGeo(2), getProceduralSandbagGeo(3)],
    [],
  );

  return (
    <group name="OrbitWorld360Root">
      {/* Warm Golden Hour Horizon Fog starting cleanly past the outer treeline (40..112m) — zero washout on booth, characters, or trees! */}
      <fog attach="fog" args={["#EAB88C", 40, 112]} />

      {/* Physically-Based Real Golden Hour Sky (Rayleigh + Mie Scattering) + 3D Raymarched Volumetric Cumulus Clouds! */}
      <GoldenHourSkyAndClouds sec={t} />

      {/* 3 Overlapping Distant 360° Alpine Ridge Ranges (108m -> 158m -> 222m) + Warm Valley Mist Band (46m & 84m)! */}
      <DistantMountainRanges sec={t} />

      {/* Procedural 360° Undulating Meadow Terrain (shared world-position #3F6B1F -> #5F8F28 noise palette) + 3-Layer Grass! */}
      <mesh
        name="AlpineMeadowTerrain360"
        geometry={terrainGeo}
        material={meadowGroundMat}
        position={[0, 0, 0]}
      />
      <GPUInstancedGroundDetails3D sec={t} />

      {/* 360° GPU-Instanced Detailed-Leaf Alpine Forest (38 swaying trees × 1,718 independently fluttering leaves = 65,284 GPU instances!) */}
      <GPUInstancedDetailedForest sec={t} />

      {/* Procedural Distant Military GP Wall Tents in all 360° directions */}
      <ProceduralDistantCampTent position={[-6.4, 0.02, -9.8]} rotationY={0.48} scale={0.95} />
      <ProceduralDistantCampTent position={[7.6, 0.02, -9.2]} rotationY={-0.52} scale={0.98} />
      <ProceduralDistantCampTent position={[9.4, 0.02, 8.8]} rotationY={-2.4} scale={0.94} />
      <ProceduralDistantCampTent position={[-9.2, 0.02, 10.6]} rotationY={2.55} scale={0.92} />

      {/* Detailed Waving Camp Pennant Flagpole (pitted concrete plinth, bolted iron, brushed steel pole, brass finial!) */}
      <group position={[-6.8, 0.02, -7.8]}>
        <mesh position={[0, 0.14, 0]}>
          <BeveledCylinderGeo args={[0.38, 0.44, 0.28, 8]} bevel={0.036} />
          <meshStandardMaterial color="#8E969E" map={worldPBR.concrete.map} normalMap={worldPBR.concrete.normalMap} normalScale={worldPBR.concrete.normalScale} roughnessMap={worldPBR.concrete.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <BeveledCylinderGeo args={[0.24, 0.3, 0.14, 8]} bevel={0.024} />
          <meshStandardMaterial color="#7C858E" map={worldPBR.concrete.map} normalMap={worldPBR.concrete.normalMap} roughnessMap={worldPBR.concrete.roughnessMap} roughness={1} />
        </mesh>
        {/* 4 forged-iron anchor bolts on concrete pedestal */}
        {[0.78, 2.35, 3.92, 5.5].map((ang, idx) => (
          <mesh key={`fb_${idx}`} position={[Math.cos(ang) * 0.29, 0.3, Math.sin(ang) * 0.29]}>
            <cylinderGeometry args={[0.024, 0.024, 0.04, 6]} />
            <meshStandardMaterial color="#383F48" map={worldPBR.iron.map} normalMap={worldPBR.iron.normalMap} normalScale={worldPBR.iron.normalScale} roughnessMap={worldPBR.iron.roughnessMap} roughness={1} metalness={0.78} />
          </mesh>
        ))}
        <mesh position={[0, 2.75, 0]}>
          <BeveledCylinderGeo args={[0.052, 0.074, 5.4, 16]} bevel={0.012} />
          <meshStandardMaterial color="#C8D0DC" map={worldPBR.chrome.map} normalMap={worldPBR.chrome.normalMap} normalScale={worldPBR.chrome.normalScale} roughnessMap={worldPBR.chrome.roughnessMap} roughness={1} metalness={0.86} envMapIntensity={1.25} />
        </mesh>
        {/* Vertical twisted-hemp halyard rope line & brushed brass tie-off cleat */}
        <mesh position={[0.085, 3.3, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 3.8, 6]} />
          <meshStandardMaterial color="#DFCFA8" map={worldPBR.rope.map} normalMap={worldPBR.rope.normalMap} normalScale={worldPBR.rope.normalScale} roughnessMap={worldPBR.rope.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0.085, 1.48, 0]} rotation={[0, 0, 0.22]}>
          <BeveledBoxGeo args={[0.04, 0.22, 0.036]} radius={0.008} smoothness={2} />
          <meshStandardMaterial color="#E7B455" map={worldPBR.brass.map} normalMap={worldPBR.brass.normalMap} normalScale={worldPBR.brass.normalScale} roughnessMap={worldPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
        </mesh>
        {/* Brass truck pulley collar beneath polished brass finial orb */}
        <mesh position={[0, 5.32, 0]}>
          <BeveledCylinderGeo args={[0.082, 0.068, 0.09, 14]} bevel={0.014} />
          <meshStandardMaterial color="#E7B455" map={worldPBR.brass.map} normalMap={worldPBR.brass.normalMap} normalScale={worldPBR.brass.normalScale} roughnessMap={worldPBR.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
        </mesh>
        <mesh position={[0, 5.48, 0]}>
          <sphereGeometry args={[0.115, 14, 14]} />
          <meshStandardMaterial color="#F2C14E" map={worldPBR.brass.map} normalMap={worldPBR.brass.normalMap} normalScale={worldPBR.brass.normalScale} roughnessMap={worldPBR.brass.roughnessMap} roughness={1} metalness={0.94} envMapIntensity={1.35} />
        </mesh>
        <ProceduralWavingFlag t={t} />
      </group>

      {/* Detailed Framed Military Wooden Cargo Crates, Enamel Jerrycan, Burlap Sandbags & Brass Canister */}
      <group position={[-10.6, 0, -1.6]} rotation={[0, 0.32, 0]}>
        <ProceduralMilitaryCrate position={[0, 0.44, 0]} size={[1.05, 0.88, 0.92]} color="#6E7E4C" trimColor="#546338" />
        <ProceduralMilitaryCrate position={[0.1, 1.16, -0.05]} size={[0.76, 0.56, 0.72]} rotationY={-0.22} color="#C8935B" trimColor="#9B6D3D" />
        <DetailedMilitaryJerrycan position={[0.82, 0, 0.26]} rotationY={-0.55} />
      </group>
      <group position={[3.2, 0, -2.2]} rotation={[0, -0.28, 0]}>
        <ProceduralMilitaryCrate position={[0, 0.38, 0]} size={[0.92, 0.76, 0.84]} color="#C8935B" trimColor="#9B6D3D" />
        <mesh position={[0.1, 0.96, 0.06]}>
          <BeveledCylinderGeo args={[0.14, 0.16, 0.4, 20]} bevel={0.022} />
          <meshStandardMaterial color="#E7B455" map={worldPBR.brass.map} normalMap={worldPBR.brass.normalMap} roughnessMap={worldPBR.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
        </mesh>
        {/* Stacked coarse-burlap military sandbags beside supply crate */}
        <group position={[0.96, 0, 0.22]} rotation={[0, 0.42, 0]}>
          <mesh geometry={sandbagGeos[0]} position={[0, 0.1, 0]}>
            <meshStandardMaterial color="#C5B48C" map={worldPBR.sandbag.map} normalMap={worldPBR.sandbag.normalMap} normalScale={worldPBR.sandbag.normalScale} roughnessMap={worldPBR.sandbag.roughnessMap} roughness={1} />
          </mesh>
          <mesh geometry={sandbagGeos[1]} position={[0.04, 0.1, 0.34]} rotation={[0, -0.08, 0]}>
            <meshStandardMaterial color="#BCA980" map={worldPBR.sandbag.map} normalMap={worldPBR.sandbag.normalMap} normalScale={worldPBR.sandbag.normalScale} roughnessMap={worldPBR.sandbag.roughnessMap} roughness={1} />
          </mesh>
          <mesh geometry={sandbagGeos[2]} position={[0.02, 0.27, 0.17]} rotation={[0, 0.14, 0]}>
            <meshStandardMaterial color="#CEBE96" map={worldPBR.sandbag.map} normalMap={worldPBR.sandbag.normalMap} normalScale={worldPBR.sandbag.normalScale} roughnessMap={worldPBR.sandbag.roughnessMap} roughness={1} />
          </mesh>
        </group>
      </group>

      {/* Procedural Organic Leafy Meadow Bushes (wind-synced to global breeze!) */}
      <ProceduralMeadowBush position={[-10.4, 0, -4.8]} scale={1.1} flowerColor="#FFE26A" seed={1} sec={t} />
      <ProceduralMeadowBush position={[5.6, 0, -4.6]} scale={1.15} flowerColor="#FFFFFF" seed={2} sec={t} />
      <ProceduralMeadowBush position={[5.2, 0, 6.2]} scale={1.05} flowerColor="#FFE26A" seed={3} sec={t} />
      <ProceduralMeadowBush position={[-6.8, 0, 7.2]} scale={1.0} flowerColor="#FF96A8" seed={4} sec={t} />
    </group>
  );
};
