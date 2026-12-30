import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BeveledBoxGeo, BeveledCylinderGeo } from "./BeveledPrimitives";
import {
  getCatenaryTubeGeo,
  getProceduralAccordionBellowsGeo,
  getProceduralBrassLensGeo,
  getProceduralCombGeo,
  getProceduralFlashDishGeo,
  getProceduralGroomingBottleGeo,
  getProceduralHairDryerBarrelGeo,
  getProceduralHairDryerHandleGeo,
  getProceduralRolledCanvasGeo,
  getProceduralStoolBaseGeo,
  getProceduralTentStakeGeo,
  getProceduralTuftedStoolCushionGeo,
} from "./ProceduralEnvironmentGeometry";
import { getPBRTextures } from "./ProceduralPBRMaterials";
import {
  createMilitaryTentClothRig,
  createThickClothSlabGeometry,
  evaluateClothPatchAtSec,
  syncThickClothSlabFromPatch,
} from "./TentClothSimulation";

export type BoothScreenState =
  | { kind: "ready" }
  | { kind: "countdown"; value: "3" | "2" | "1" }
  | { kind: "flash" }
  | { kind: "timing_clue" }
  | { kind: "printing" };

export type PhotoBoothProps = {
  /** Current timeline time in seconds driving deterministic soft-body tent cloth physics (default 0) */
  sec?: number;
  /** 0 = intact upright, 1 = completely fallen flat backward onto meadow grass */
  backWallFall?: number;
  /** 0 = hanging inside vestibule entrance, 1 = blown off & tumbled out onto the grassy field */
  curtainFlyProgress?: number;
  /** 0..1 dynamic flash intensity illuminating interior */
  flashIntensity?: number;
  /** Current camera countdown timer display graphic */
  screenState?: BoothScreenState;
  /** 0 = pristine tent, 1 = wrecked crooked camp banner / bent rod / tilted mirror */
  damage?: number;
  /** Whether the blocky retro hair dryer sits on the outside camp prep table */
  showHairDryerOnShelf?: boolean;
  /** Subtle red start button press depth (0..1) */
  buttonPress?: number;
  /** Swivel stool cushion spin rotation (radians around Y) */
  stoolSpin?: number;
  /** Swivel stool comedic tilt wobble (radians around Z) */
  stoolWobble?: number;
  /** 0..1 cartoon spin swoosh intensity around the swivel cushion */
  stoolSpinFx?: number;
  /** 0..1 progress of printed photo sliding out of the field photo printer slot */
  printPhotoProgress?: number;
  /** Whether the emerged printed photo is still sitting in the printer slot (false once Pip plucks it) */
  showPrintedPhotoInSlot?: boolean;
  /** Optional 0..1 opacity fade on tent walls/roof for unobstructed 360° orbital camera passes (default 0) */
  leftWallFade?: number;
  rightWallFade?: number;
  backWallFade?: number;
  roofFade?: number;
};

/**
 * Simple-block 3D retro hair dryer prop (reusable on outside camp table, in Pip's hand, or smoking on deck).
 */
export const HairDryerBlock: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}> = ({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) => {
  const barrelGeo = useMemo(() => getProceduralHairDryerBarrelGeo(), []);
  const handleGeo = useMemo(() => getProceduralHairDryerHandleGeo(), []);
  const cordGeo = useMemo(
    () => getCatenaryTubeGeo([-0.055, -0.14, 0], [-0.14, -0.18, 0.03], 0.02, 0.011, 10, 6),
    [],
  );
  const pbr = useMemo(
    () => ({
      enamel: getPBRTextures("enamel", 1.5, 1.5),
      chrome: getPBRTextures("chrome", 2, 1),
      iron: getPBRTextures("castIron", 1.6, 1.6),
      brass: getPBRTextures("brass", 2, 1),
      knurled: getPBRTextures("knurledBrass", 2, 1),
      rubber: getPBRTextures("rubber", 1.8, 1.8),
    }),
    [],
  );

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Procedurally sculpted aerodynamic 1950s retro hairdryer shell — glossy clearcoat retro enamel! */}
      <mesh geometry={barrelGeo} position={[0, 0.14, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <meshPhysicalMaterial
          color="#FF6B7A"
          map={pbr.enamel.map}
          normalMap={pbr.enamel.normalMap}
          normalScale={pbr.enamel.normalScale}
          clearcoatNormalMap={pbr.enamel.normalMap}
          clearcoatNormalScale={pbr.enamel.clearcoatNormalScale}
          roughnessMap={pbr.enamel.roughnessMap}
          roughness={1}
          metalness={0.18}
          clearcoat={0.85}
          clearcoatRoughness={0.14}
          envMapIntensity={1.25}
        />
      </mesh>
      {/* Decorative brushed chrome waist band ring + chrome nameplate medallion */}
      <mesh position={[0.09, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.1, 0.01, 10, 26]} />
        <meshStandardMaterial
          color="#E5ECF5"
          map={pbr.chrome.map}
          normalMap={pbr.chrome.normalMap}
          normalScale={pbr.chrome.normalScale}
          roughnessMap={pbr.chrome.roughnessMap}
          roughness={1}
          metalness={0.94}
          envMapIntensity={1.35}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[-0.03, 0.14, side * 0.114]}>
          <mesh>
            <BeveledBoxGeo args={[0.11, 0.034, 0.012]} radius={0.005} smoothness={2} />
            <meshStandardMaterial
              color="#E5ECF5"
              map={pbr.chrome.map}
              normalMap={pbr.chrome.normalMap}
              normalScale={pbr.chrome.normalScale}
              roughnessMap={pbr.chrome.roughnessMap}
              roughness={1}
              metalness={0.94}
              envMapIntensity={1.35}
            />
          </mesh>
          <mesh position={[0, 0, side * 0.005]}>
            <BeveledBoxGeo args={[0.072, 0.014, 0.006]} radius={0.002} smoothness={2} />
            <meshPhysicalMaterial color="#C93D4D" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughness={0.28} clearcoat={0.7} clearcoatRoughness={0.16} />
          </mesh>
        </group>
      ))}
      {/* Stepped dark concentrator nozzle tip + cooling collar ridge */}
      <mesh position={[0.21, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
        <BeveledCylinderGeo args={[0.072, 0.088, 0.082, 24]} bevel={0.014} />
        <meshStandardMaterial
          color="#2C2A3B"
          map={pbr.iron.map}
          normalMap={pbr.iron.normalMap}
          normalScale={pbr.iron.normalScale}
          roughnessMap={pbr.iron.roughnessMap}
          roughness={0.85}
          metalness={0.62}
          envMapIntensity={1.1}
        />
      </mesh>
      <mesh position={[0.175, 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.088, 0.008, 8, 24]} />
        <meshStandardMaterial
          color="#1B1926"
          map={pbr.iron.map}
          normalMap={pbr.iron.normalMap}
          normalScale={pbr.iron.normalScale}
          roughnessMap={pbr.iron.roughnessMap}
          roughness={0.85}
          metalness={0.68}
        />
      </mesh>
      {/* Recessed turbine nozzle bore */}
      <mesh position={[0.248, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.055, 0.055, 0.016, 18]} />
        <meshStandardMaterial color="#151420" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
      </mesh>
      {/* Rounded yellow rear intake cap with knurled louvered intake grille rings & cross-guard */}
      <mesh position={[-0.19, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
        <BeveledCylinderGeo args={[0.102, 0.094, 0.056, 24]} bevel={0.016} />
        <meshPhysicalMaterial
          color="#FFD166"
          map={pbr.enamel.map}
          normalMap={pbr.enamel.normalMap}
          normalScale={pbr.enamel.normalScale}
          clearcoatNormalMap={pbr.enamel.normalMap}
          clearcoatNormalScale={pbr.enamel.clearcoatNormalScale}
          roughnessMap={pbr.enamel.roughnessMap}
          roughness={1}
          metalness={0.26}
          clearcoat={0.62}
          clearcoatRoughness={0.2}
          envMapIntensity={1.2}
        />
      </mesh>
      <mesh position={[-0.22, 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.062, 0.008, 8, 20]} />
        <meshStandardMaterial color="#594622" map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.62} />
      </mesh>
      <mesh position={[-0.22, 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.032, 0.006, 8, 16]} />
        <meshStandardMaterial color="#594622" map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.62} />
      </mesh>
      {[0, Math.PI / 2].map((ang, idx) => (
        <mesh key={idx} position={[-0.22, 0.14, 0]} rotation={[ang, 0, 0]}>
          <BeveledBoxGeo args={[0.008, 0.13, 0.009]} radius={0.003} smoothness={2} />
          <meshStandardMaterial color="#594622" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.62} />
        </mesh>
      ))}
      {/* Ergonomic contoured ivory Bakelite pistol-grip handle + brass hanging ring loop */}
      <mesh geometry={handleGeo} position={[-0.03, -0.02, 0]} rotation={[0, 0, 0.22]}>
        <meshPhysicalMaterial
          color="#FFF5EB"
          map={pbr.enamel.map}
          normalMap={pbr.enamel.normalMap}
          normalScale={pbr.enamel.normalScale}
          clearcoatNormalMap={pbr.enamel.normalMap}
          clearcoatNormalScale={pbr.enamel.clearcoatNormalScale}
          roughnessMap={pbr.enamel.roughnessMap}
          roughness={1}
          clearcoat={0.55}
          clearcoatRoughness={0.22}
          envMapIntensity={1.1}
        />
      </mesh>
      <mesh position={[-0.058, -0.145, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.022, 0.0055, 8, 16]} />
        <meshStandardMaterial
          color="#E7B455"
          map={pbr.brass.map}
          normalMap={pbr.brass.normalMap}
          normalScale={pbr.brass.normalScale}
          roughnessMap={pbr.brass.roughnessMap}
          roughness={1}
          metalness={0.88}
          envMapIntensity={1.25}
        />
      </mesh>
      {/* Recessed glossy blue rocker power switch */}
      <mesh position={[0.018, 0.012, 0]} rotation={[0, 0, 0.22]}>
        <BeveledBoxGeo args={[0.038, 0.052, 0.076]} radius={0.01} smoothness={3} />
        <meshPhysicalMaterial color="#2B74F7" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughness={0.22} clearcoat={0.78} clearcoatRoughness={0.14} />
      </mesh>
      {/* Rubber strain-relief collar & short trailing power cord stub */}
      <mesh geometry={cordGeo}>
        <meshStandardMaterial color="#252433" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
      </mesh>
    </group>
  );
};

/**
 * Iconic 4-pane square military tent mesh window with a rolled-up olive canvas shade & straps.
 */
const MilitaryTentWindow: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}> = ({ position, rotation = [0, 0, 0], scale = 1 }) => {
  const canvasPBR = useMemo(() => getPBRTextures("canvas", 1.6, 1.6), []);
  const glassPBR = useMemo(() => getPBRTextures("glassSubtle", 1.2, 1.2), []);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Outer stitched canvas window trim (soft canvas bevel) */}
      <mesh>
        <BeveledBoxGeo args={[0.68, 0.68, 0.05]} radius={0.016} smoothness={3} />
        <meshStandardMaterial
          color="#586747"
          map={canvasPBR.map}
          normalMap={canvasPBR.normalMap}
          normalScale={canvasPBR.normalScale}
          roughnessMap={canvasPBR.roughnessMap}
          roughness={1}
        />
      </mesh>
      {/* Dark 4-pane military mesh glass / screen backing */}
      <mesh position={[0, 0, 0.018]}>
        <BeveledBoxGeo args={[0.56, 0.56, 0.04]} radius={0.01} smoothness={2} />
        <meshStandardMaterial color="#343D31" map={canvasPBR.map} normalMap={canvasPBR.normalMap} normalScale={canvasPBR.normalScale} roughness={0.82} />
      </mesh>
      {/* Physical sky-tinted mesh glass reflection squares (2x2 grid) */}
      {[
        [-0.13, 0.13],
        [0.13, 0.13],
        [-0.13, -0.13],
        [0.13, -0.13],
      ].map(([px, py], idx) => (
        <mesh key={idx} position={[px, py, 0.042]}>
          <BeveledBoxGeo args={[0.21, 0.21, 0.012]} radius={0.004} smoothness={2} />
          <meshPhysicalMaterial
            color="#4D5F4E"
            map={glassPBR.map}
            normalMap={glassPBR.normalMap}
            normalScale={glassPBR.normalScale}
            clearcoatNormalMap={glassPBR.normalMap}
            clearcoatNormalScale={glassPBR.clearcoatNormalScale}
            roughness={0.14}
            metalness={0.22}
            clearcoat={0.9}
            clearcoatRoughness={0.1}
            envMapIntensity={1.3}
          />
        </mesh>
      ))}
      {/* Beveled cross-mullion grid bars */}
      <mesh position={[0, 0, 0.048]}>
        <BeveledBoxGeo args={[0.58, 0.055, 0.02]} radius={0.006} smoothness={2} />
        <meshStandardMaterial color="#879871" map={canvasPBR.map} normalMap={canvasPBR.normalMap} normalScale={canvasPBR.normalScale} roughnessMap={canvasPBR.roughnessMap} roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0.048]}>
        <BeveledBoxGeo args={[0.055, 0.58, 0.02]} radius={0.006} smoothness={2} />
        <meshStandardMaterial color="#879871" map={canvasPBR.map} normalMap={canvasPBR.normalMap} normalScale={canvasPBR.normalScale} roughnessMap={canvasPBR.roughnessMap} roughness={1} />
      </mesh>
      {/* Soft-ended rolled-up canvas shade cylinder strapped cleanly above the window */}
      <mesh position={[0, 0.39, 0.065]} rotation={[0, 0, Math.PI / 2]}>
        <BeveledCylinderGeo args={[0.075, 0.075, 0.74, 16]} bevel={0.018} />
        <meshStandardMaterial color="#8A9B74" map={canvasPBR.map} normalMap={canvasPBR.normalMap} normalScale={canvasPBR.normalScale} roughnessMap={canvasPBR.roughnessMap} roughness={1} />
      </mesh>
      {/* Dark rolled-spiral end caps */}
      {[-0.372, 0.372].map((cx, idx) => (
        <mesh key={idx} position={[cx, 0.39, 0.065]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.052, 0.052, 0.01, 12]} />
          <meshStandardMaterial color="#465439" map={canvasPBR.map} normalMap={canvasPBR.normalMap} normalScale={canvasPBR.normalScale} roughnessMap={canvasPBR.roughnessMap} roughness={1} />
        </mesh>
      ))}
      {/* Two rounded dark canvas tie-up straps */}
      {[-0.21, 0.21].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.39, 0.07]}>
          <BeveledBoxGeo args={[0.05, 0.17, 0.165]} radius={0.012} smoothness={3} />
          <meshStandardMaterial color="#3A4433" map={canvasPBR.map} normalMap={canvasPBR.normalMap} normalScale={canvasPBR.normalScale} roughnessMap={canvasPBR.roughnessMap} roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Simple-Block Outdoor Military GP Wall Tent + Vintage Tripod Camera & Field Photo Printer.
 *
 * Matches the classic sage-olive military wall tent reference:
 * - Gently flared sloped sage-olive canvas walls & steeply pitched gable canvas roof
 * - Protruding left canvas vestibule entrance hood with a thick rolled-up canvas top cylinder & tie straps
 * - 4-pane square military mesh windows with rolled-up canvas shades
 * - Long outward-angled guy-ropes tied to pointed wooden/iron tent stakes
 * - Collapsible rear canvas wall (with clipped teal ID backdrop cloth) that falls flat at 57.95s
 * - Old-fashioned mahogany bellows camera on a tall 3-legged wooden tripod + countdown timer + cabled field printer
 */
export const PhotoBoothSet: React.FC<PhotoBoothProps> = ({
  sec = 0,
  backWallFall = 0,
  curtainFlyProgress = 0,
  flashIntensity = 0,
  screenState = { kind: "ready" },
  damage = 0,
  showHairDryerOnShelf = true,
  buttonPress = 0,
  stoolSpin = 0,
  stoolWobble = 0,
  stoolSpinFx = 0,
  printPhotoProgress = 0,
  showPrintedPhotoInSlot = false,
  leftWallFade = 0,
  rightWallFade = 0,
  backWallFade = 0,
  roofFade = 0,
}) => {
  // Dynamic crisp camera countdown timer display texture
  const screenTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#162420";
      ctx.fillRect(0, 0, 256, 192);
      ctx.strokeStyle = "#5B8E6E";
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 240, 176);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      if (screenState.kind === "ready") {
        ctx.fillStyle = "#88F0D2";
        ctx.font = "bold 32px sans-serif";
        ctx.fillText("ID PHOTO", 128, 66);
        ctx.fillStyle = "#FFD166";
        ctx.font = "bold 24px sans-serif";
        ctx.fillText("PRESS START", 128, 122);
      } else if (screenState.kind === "countdown") {
        ctx.fillStyle = "#FF6B7A";
        ctx.font = "bold 112px sans-serif";
        ctx.fillText(screenState.value, 128, 102);
      } else if (screenState.kind === "flash") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, 256, 192);
        ctx.fillStyle = "#1B1726";
        ctx.font = "bold 38px sans-serif";
        ctx.fillText("SNAP!", 128, 96);
      } else if (screenState.kind === "timing_clue") {
        ctx.fillStyle = "#FF8FA3";
        ctx.font = "bold 24px sans-serif";
        ctx.fillText("SNEEZE", 68, 72);
        ctx.fillStyle = "#7CE8FF";
        ctx.fillText("1s CALM", 184, 72);
        ctx.fillStyle = "#FF6B7A";
        ctx.fillRect(28, 112, 86, 20);
        ctx.fillStyle = "#5CE6A0";
        ctx.fillRect(122, 112, 106, 20);
      } else if (screenState.kind === "printing") {
        ctx.fillStyle = "#5CE6A0";
        ctx.font = "bold 30px sans-serif";
        ctx.fillText("PRINTING...", 128, 96);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [screenState]);

  // Procedurally weathered military stenciled canvas banner pinned cleanly to the tent gable ("CAMP ID PHOTOS")
  const marqueeTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext("2d");
    if (ctx) {
      // Warm weathered canvas gradient base
      const bg = ctx.createLinearGradient(0, 0, 512, 112);
      bg.addColorStop(0, "#DFD8BE");
      bg.addColorStop(0.5, "#D6CFB4");
      bg.addColorStop(1, "#CBC3A6");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 112);

      // Deterministic procedural canvas slub threads & organic sun-weathered patina blotches
      for (let i = 0; i < 420; i++) {
        const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
        const r1 = s1 - Math.floor(s1);
        const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
        const r2 = s2 - Math.floor(s2);
        const s3 = Math.sin(i * 419.2 + 71.1) * 43758.5453;
        const r3 = s3 - Math.floor(s3);
        ctx.fillStyle = r3 > 0.5 ? "rgba(92, 84, 58, 0.06)" : "rgba(255, 250, 232, 0.08)";
        ctx.fillRect(r1 * 512, r2 * 112, 14 + r3 * 36, 1.5 + (i % 2));
      }
      // Subtle stitched inner seam & corner weathering vignette
      const vig = ctx.createRadialGradient(256, 56, 90, 256, 56, 285);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(74, 68, 44, 0.16)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, 512, 112);

      ctx.strokeStyle = "#4A593C";
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 496, 96);
      ctx.strokeStyle = "rgba(74, 89, 60, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(18, 18, 476, 76);
      ctx.setLineDash([]);

      ctx.fillStyle = "#293422";
      ctx.font = "900 44px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CAMP ID PHOTOS", 256, 58);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Soft grass contact shadow texture under the camp tent & outside table
  const boothShadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 122);
      grad.addColorStop(0, "rgba(22, 42, 20, 0.38)");
      grad.addColorStop(0.7, "rgba(22, 42, 20, 0.16)");
      grad.addColorStop(1, "rgba(22, 42, 20, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Crisp-core soft-penumbra Contact Ambient Occlusion texture for grounding furniture (stool base, tripod feet, table legs & props!)
  const furnitureAoTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
      grad.addColorStop(0.0, "rgba(10, 14, 9, 0.72)");
      grad.addColorStop(0.36, "rgba(13, 18, 11, 0.42)");
      grad.addColorStop(0.7, "rgba(16, 22, 14, 0.14)");
      grad.addColorStop(1.0, "rgba(16, 22, 14, 0.0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Crisp 3D miniature printed blurred-sneeze photo texture emerging from the field printer slot
  const printedBadPhotoTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#FFFDF9";
      ctx.fillRect(0, 0, 256, 320);
      ctx.strokeStyle = "#1A1526";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 312);

      ctx.fillStyle = "#569BAE";
      ctx.fillRect(20, 20, 216, 228);
      ctx.strokeStyle = "#1A1526";
      ctx.lineWidth = 5;
      ctx.strokeRect(20, 20, 216, 228);

      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(34, 72);
      ctx.lineTo(222, 84);
      ctx.moveTo(28, 148);
      ctx.lineTo(228, 160);
      ctx.stroke();

      ctx.fillStyle = "#4D6D45";
      ctx.beginPath();
      ctx.ellipse(134, 224, 60, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,253,249,0.55)";
      ctx.beginPath();
      ctx.ellipse(110, 134, 48, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFDF9";
      ctx.strokeStyle = "#1A1526";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(144, 140, 50, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3A261E";
      ctx.beginPath();
      ctx.arc(144, 145, 44, 0.25, Math.PI - 0.25);
      ctx.fill();
      ctx.save();
      ctx.translate(160, 74);
      ctx.rotate(0.42);
      ctx.fillStyle = "#4D6D45";
      ctx.beginPath();
      ctx.ellipse(0, 0, 38, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#D94052";
      ctx.fillRect(46, 272, 164, 16);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Exact triangular gable wall geometry reaching cleanly into the ridge pole (zero sky gap & strictly behind roofInnerL/R!)
  const gableGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-1.78, 0);
    shape.lineTo(1.78, 0);
    shape.lineTo(0, 1.36);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
  }, []);

  // Deterministic PBD Soft-Body Tent Cloth Physics Rig + Thick Double-Faced Cloth Slab Geometries!
  const clothRig = useMemo(() => createMilitaryTentClothRig(), []);
  const clothGeos = useMemo(
    () => ({
      // Roof panels use swapUV so flat-felled double-stitched seams run UP the roof pitch from eave to ridge!
      roofOuterL: createThickClothSlabGeometry(clothRig.roofL.config.cols, clothRig.roofL.config.rows, "y", {
        swapUV: true,
        flipV: false,
      }),
      roofOuterR: createThickClothSlabGeometry(clothRig.roofR.config.cols, clothRig.roofR.config.rows, "y", {
        swapUV: true,
        flipV: true,
      }),
      roofInnerL: createThickClothSlabGeometry(clothRig.roofL.config.cols, clothRig.roofL.config.rows, "y", {
        swapUV: true,
        flipV: false,
      }),
      roofInnerR: createThickClothSlabGeometry(clothRig.roofR.config.cols, clothRig.roofR.config.rows, "y", {
        swapUV: true,
        flipV: true,
      }),
      backCanvasIn: createThickClothSlabGeometry(clothRig.backWall.config.cols, clothRig.backWall.config.rows, "z"),
      backCanvasOut: createThickClothSlabGeometry(clothRig.backWall.config.cols, clothRig.backWall.config.rows, "z"),
      rightCanvasIn: createThickClothSlabGeometry(clothRig.rightWall.config.cols, clothRig.rightWall.config.rows, "x"),
      rightCanvasOut: createThickClothSlabGeometry(clothRig.rightWall.config.cols, clothRig.rightWall.config.rows, "x"),
      curtainDrape: createThickClothSlabGeometry(clothRig.curtain.config.cols, clothRig.curtain.config.rows, "x"),
      tealBackdrop: createThickClothSlabGeometry(clothRig.backdrop.config.cols, clothRig.backdrop.config.rows, "z"),
    }),
    [clothRig],
  );

  // Evaluate deterministic PBD soft-body physics at exact Remotion time `sec` & sync inner/outer canvas slabs in lockstep!
  const backWallWindScale = Math.max(0, 1 - backWallFall * 1.4);
  const curtainWindScale = Math.max(0, 1 - curtainFlyProgress * 2.0);

  evaluateClothPatchAtSec(clothRig.roofL, sec, 1.0);
  evaluateClothPatchAtSec(clothRig.roofR, sec, 1.0);
  evaluateClothPatchAtSec(clothRig.rightWall, sec, 1.0);
  evaluateClothPatchAtSec(clothRig.backWall, sec, backWallWindScale);
  evaluateClothPatchAtSec(clothRig.curtain, sec, curtainWindScale);
  evaluateClothPatchAtSec(clothRig.backdrop, sec, backWallWindScale);

  syncThickClothSlabFromPatch(clothGeos.roofOuterL, clothRig.roofL, { thickness: 0.068 });
  syncThickClothSlabFromPatch(clothGeos.roofOuterR, clothRig.roofR, { thickness: 0.068 });
  syncThickClothSlabFromPatch(clothGeos.roofInnerL, clothRig.roofL, { thickness: 0.032, scaleU: 0.975, scaleV: 0.895 });
  syncThickClothSlabFromPatch(clothGeos.roofInnerR, clothRig.roofR, { thickness: 0.032, scaleU: 0.975, scaleV: 0.895 });
  syncThickClothSlabFromPatch(clothGeos.backCanvasIn, clothRig.backWall, { thickness: 0.064 });
  syncThickClothSlabFromPatch(clothGeos.backCanvasOut, clothRig.backWall, { thickness: 0.044, scaleU: 1.022, scaleV: 1.005 });
  syncThickClothSlabFromPatch(clothGeos.rightCanvasIn, clothRig.rightWall, { thickness: 0.064 });
  syncThickClothSlabFromPatch(clothGeos.rightCanvasOut, clothRig.rightWall, { thickness: 0.044, scaleU: 1.014, scaleV: 1.005 });
  syncThickClothSlabFromPatch(clothGeos.curtainDrape, clothRig.curtain, { thickness: 0.046 });
  syncThickClothSlabFromPatch(clothGeos.tealBackdrop, clothRig.backdrop, { thickness: 0.028 });

  // Cached procedural rolled flap, stool, camera, grooming & guy-rope geometries!
  const proceduralGeos = useMemo(() => {
    return {
      rolledVestibule: getProceduralRolledCanvasGeo(0.175, 1.78, [-0.48, 0.48]),
      stoolCushion: getProceduralTuftedStoolCushionGeo(),
      stoolBase: getProceduralStoolBaseGeo(),
      cameraBellows: getProceduralAccordionBellowsGeo(0.46, 0.38, 0.33, 0.27, 0.24, 6),
      brassLens: getProceduralBrassLensGeo(),
      flashDish: getProceduralFlashDishGeo(),
      syncCable: getCatenaryTubeGeo([0.27, 0.62, 0.1], [0.27, -0.52, -0.02], 0.04, 0.018, 22, 8, [0.16, -0.06, 0.08]),
      groomingComb: getProceduralCombGeo(),
      groomingBottle: getProceduralGroomingBottleGeo(),
      tentStake: getProceduralTentStakeGeo(),
      guyRopes: [
        [-1.82, 3.68, -1.45, -2.95, 0.22, -3.05],
        [-1.82, 3.68, -1.35, -3.35, 0.22, -2.45],
        [1.82, 3.68, -1.45, 3.55, 0.22, -2.05],
        [1.82, 3.68, -0.15, 3.72, 0.22, -0.15],
        [1.82, 3.68, 1.15, 3.55, 0.22, 1.85],
      ].map(([x0, y0, z0, x1, y1, z1]) => ({
        anchorPos: [x0, y0, z0] as [number, number, number],
        tube: getCatenaryTubeGeo([x0, y0, z0], [x1, y1, z1], 0.11, 0.018, 16, 6),
        stakePos: [x1, 0.18, z1] as [number, number, number],
        stakeTiltX: (z1 - z0) * 0.06,
        stakeTiltZ: -(x1 - x0) * 0.06,
      })),
    };
  }, []);

  useEffect(() => {
    return () => {
      screenTexture.dispose();
      marqueeTexture.dispose();
      boothShadowTex.dispose();
      furnitureAoTex.dispose();
      printedBadPhotoTex.dispose();
      gableGeo.dispose();
      Object.values(clothGeos).forEach((g) => g.dispose());
    };
  }, [screenTexture, marqueeTexture, boothShadowTex, furnitureAoTex, printedBadPhotoTex, gableGeo, clothGeos]);

  // Cached procedural PBR texture maps (albedo detail, tangent normal, physical roughness)
  const pbr = useMemo(
    () => ({
      deckPlank: getPBRTextures("woodPlank", 2.8, 0.7),
      timber: getPBRTextures("woodPlank", 1.5, 1.5),
      mahogany: getPBRTextures("mahogany", 1.6, 1.6),
      canvasPanel: getPBRTextures("canvasPanel", 1.0, 1.0),
      canvasLg: getPBRTextures("canvas", 2.4, 2.2),
      canvasMd: getPBRTextures("canvas", 1.5, 1.5),
      backdrop: getPBRTextures("fabricFine", 4.2, 3.4),
      rug: getPBRTextures("fabricFine", 3.6, 2.8),
      rope: getPBRTextures("burlap", 8, 1),
      towel: getPBRTextures("burlap", 3, 3),
      leather: getPBRTextures("leather", 2.2, 2.2),
      bellows: getPBRTextures("leather", 3.2, 2.0),
      brass: getPBRTextures("brass", 1.6, 1.6),
      knurled: getPBRTextures("knurledBrass", 2.0, 1.0),
      chrome: getPBRTextures("chrome", 1.8, 1.8),
      iron: getPBRTextures("castIron", 1.8, 1.8),
      enamel: getPBRTextures("enamel", 1.6, 1.6),
      rubber: getPBRTextures("rubber", 1.8, 1.8),
      glass: getPBRTextures("glassSubtle", 1.2, 1.2),
    }),
    [],
  );

  // Rear tent wall collapse angle (hinges backward cleanly from 0 to -90 deg flat onto the grass!)
  const backWallTilt = -backWallFall * (Math.PI * 0.5);

  // Canvas entrance flap rip-off trajectory (detaches left/back out onto the grassy field!)
  const curtainOffsetX = -curtainFlyProgress * 2.4;
  const curtainOffsetY = Math.sin(curtainFlyProgress * Math.PI) * 0.85 - curtainFlyProgress * 1.45;
  const curtainOffsetZ = -curtainFlyProgress * 2.1;
  const curtainRotZ = curtainFlyProgress * 1.35;
  const curtainRotX = -curtainFlyProgress * 0.75;

  // Subtle damage tilt for wrecked camp payoff look
  const signTilt = damage * -0.18;
  const rodTilt = damage * 0.14;
  const isFadingLeftDoor = leftWallFade > 0.01;
  const leftDoorOpacity = Math.max(0.08, 1 - leftWallFade * 0.92);
  const showRightWallBody = rightWallFade < 0.72;
  const isFadingRight = rightWallFade > 0.01;
  const rightOpacity = Math.max(0.08, 1 - rightWallFade);
  const showBackWallBody = backWallFade < 0.72;
  const isFadingBack = backWallFade > 0.01;
  const backOpacity = Math.max(0.08, 1 - backWallFade);
  const showRoofCanvas = roofFade < 0.72;
  const isFadingRoof = roofFade > 0.01;
  const roofOpacity = Math.max(0.1, 1 - roofFade);

  // Authentic Sage-Olive GP Military Wall Tent Simple-Block Palette (from reference photo!)
  const tentSageLight = "#8A9C72";
  const tentSage = "#768860";
  const tentSageDark = "#5D6E4B";
  const tentInterior = "#A4B08C";
  const strapDark = "#3B4433";
  const wallTeal = "#5BA4B5";
  const woodDeck = "#C49766";
  const woodTimber = "#7B573B";
  const woodDark = "#563822";
  const steelOlive = "#3A4935";
  const brass = "#E7B455";

  return (
    <group name="PhotoBoothRoot">
      {/* Grounded meadow contact shadow under entire military wall tent */}
      <mesh position={[0, 0.008, -0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.6, 4.4]} />
        <meshBasicMaterial map={boothShadowTex} transparent depthWrite={false} />
      </mesh>

      {/* ==================== 1. WOODEN CAMP DUCKBOARD FLOOR DECK ==================== */}
      <group position={[0, 0, -0.15]}>
        {/* Heavy dark timber sleeper base with iron corner reinforcement brackets */}
        <mesh position={[0, 0.06, 0]}>
          <BeveledBoxGeo args={[3.86, 0.12, 2.94]} radius={0.024} smoothness={3} />
          <meshStandardMaterial color={woodDark} map={pbr.timber.map} normalMap={pbr.timber.normalMap} normalScale={pbr.timber.normalScale} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>
        {[
          [-1.92, -1.46],
          [1.92, -1.46],
          [-1.92, 1.46],
          [1.92, 1.46],
        ].map(([cx, cz], idx) => (
          <mesh key={`br_${idx}`} position={[cx, 0.065, cz]}>
            <BeveledBoxGeo args={[0.11, 0.125, 0.11]} radius={0.012} smoothness={2} />
            <meshStandardMaterial color="#2D333B" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.76} envMapIntensity={1.15} />
          </mesh>
        ))}
        {/* Exposed under-deck sleeper joist ends */}
        {[-1.2, 0, 1.2].map((jx, idx) => (
          <mesh key={`jt_${idx}`} position={[jx, 0.058, 0]}>
            <BeveledBoxGeo args={[0.14, 0.1, 3.02]} radius={0.016} smoothness={2} />
            <meshStandardMaterial color="#4A2F1C" map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
          </mesh>
        ))}
        {/* Warm wooden camp deck floorboards (individual chamfered planks with iron deck bolt heads!) */}
        {[-1.14, -0.684, -0.228, 0.228, 0.684, 1.14].map((pz, idx) => (
          <group key={idx} position={[0, 0.128 + (idx % 3 - 1) * 0.0025, pz]}>
            <mesh>
              <BeveledBoxGeo args={[3.66, 0.042, 0.442]} radius={0.012} smoothness={3} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? woodDeck : "#BD9060"}
                map={pbr.deckPlank.map}
                normalMap={pbr.deckPlank.normalMap}
                normalScale={pbr.deckPlank.normalScale}
                roughnessMap={pbr.deckPlank.roughnessMap}
                roughness={1}
              />
            </mesh>
            {[-1.62, -0.62, 0.62, 1.62].map((bx, bIdx) => (
              <mesh key={bIdx} position={[bx, 0.022, 0]}>
                <cylinderGeometry args={[0.02, 0.022, 0.008, 8]} />
                <meshStandardMaterial color="#4A3628" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.72} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Woven khaki-olive canvas groundsheet rug with stitched trim & brass corner grommets */}
        <mesh position={[0, 0.154, -0.08]}>
          <BeveledBoxGeo args={[2.56, 0.016, 1.88]} radius={0.006} smoothness={2} />
          <meshStandardMaterial color="#B5AE90" map={pbr.rug.map} normalMap={pbr.rug.normalMap} normalScale={pbr.rug.normalScale} roughnessMap={pbr.rug.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0, 0.156, -0.08]}>
          <BeveledBoxGeo args={[2.38, 0.015, 1.7]} radius={0.005} smoothness={2} />
          <meshStandardMaterial color="#A8A182" map={pbr.rug.map} normalMap={pbr.rug.normalMap} normalScale={pbr.rug.normalScale} roughnessMap={pbr.rug.roughnessMap} roughness={1} />
        </mesh>
        {[
          [-1.18, -0.92],
          [1.18, -0.92],
          [-1.18, 0.76],
          [1.18, 0.76],
        ].map(([gx, gz], idx) => (
          <mesh key={`rg_${idx}`} position={[gx, 0.164, gz]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.036, 0.01, 8, 16]} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.88} envMapIntensity={1.25} />
          </mesh>
        ))}
      </group>

      {/* ==================== 2. HINGED COLLAPSIBLE REAR TENT WALL & GABLE ==================== */}
      {/* Pivot placed cleanly at base edge (y = 0.14, z = -1.46) — collapses flat to reveal mountains! */}
      <group
        position={[0, 0.14, -1.46]}
        rotation={[backWallTilt, 0, 0]}
        visible={showBackWallBody || backWallFall > 0.25}
      >
        {/* Soft-body simulated heavy woven interior sage-khaki tent canvas wall with double-stitched seams */}
        <mesh geometry={clothGeos.backCanvasIn} position={[0, 1.8, 0]}>
          <meshPhysicalMaterial
            color={tentInterior}
            map={pbr.canvasPanel.map}
            normalMap={pbr.canvasPanel.normalMap}
            normalScale={pbr.canvasPanel.normalScale}
            roughnessMap={pbr.canvasPanel.roughnessMap}
            roughness={1}
            sheen={0.34}
            sheenRoughness={0.88}
            sheenColor="#D2DCBA"
            transparent={isFadingBack && backWallFall < 0.25}
            opacity={backWallFall < 0.25 ? backOpacity : 1}
            depthWrite={!(isFadingBack && backWallFall < 0.25)}
          />
        </mesh>

        {/* Upper pitched triangular gable canvas wall sealing flush behind the inner roof lining (zero sky gap or poke-through!) */}
        <mesh geometry={gableGeo} position={[0, 3.52, -0.095]}>
          <meshPhysicalMaterial
            color={tentInterior}
            map={pbr.canvasMd.map}
            normalMap={pbr.canvasMd.normalMap}
            normalScale={pbr.canvasMd.normalScale}
            roughnessMap={pbr.canvasMd.roughnessMap}
            roughness={1}
            sheen={0.32}
            sheenRoughness={0.88}
            sheenColor="#D2DCBA"
            transparent={isFadingBack && backWallFall < 0.25}
            opacity={backWallFall < 0.25 ? backOpacity : 1}
            depthWrite={!(isFadingBack && backWallFall < 0.25)}
          />
        </mesh>
        <mesh geometry={gableGeo} position={[0, 3.52, -0.125]}>
          <meshPhysicalMaterial
            color={tentSage}
            map={pbr.canvasMd.map}
            normalMap={pbr.canvasMd.normalMap}
            normalScale={pbr.canvasMd.normalScale}
            roughnessMap={pbr.canvasMd.roughnessMap}
            roughness={1}
            sheen={0.32}
            sheenRoughness={0.88}
            sheenColor="#BAC89B"
            transparent={isFadingBack && backWallFall < 0.25}
            opacity={backWallFall < 0.25 ? backOpacity : 1}
            depthWrite={!(isFadingBack && backWallFall < 0.25)}
          />
        </mesh>

        {/* Soft-body simulated exterior sage-olive military duck-cloth back wall with stitched hems & seams */}
        <mesh geometry={clothGeos.backCanvasOut} position={[0, 1.8, -0.07]}>
          <meshPhysicalMaterial
            color={tentSage}
            map={pbr.canvasPanel.map}
            normalMap={pbr.canvasPanel.normalMap}
            normalScale={pbr.canvasPanel.normalScale}
            roughnessMap={pbr.canvasPanel.roughnessMap}
            roughness={1}
            sheen={0.36}
            sheenRoughness={0.88}
            sheenColor="#BAC89B"
            transparent={isFadingBack && backWallFall < 0.25}
            opacity={backWallFall < 0.25 ? backOpacity : 1}
            depthWrite={!(isFadingBack && backWallFall < 0.25)}
          />
        </mesh>
        {[-1.25, 0, 1.25].map((rx, idx) => (
          <mesh key={idx} position={[rx, 1.8, -0.1]}>
            <BeveledBoxGeo args={[0.06, 3.58, 0.025]} radius={0.008} smoothness={2} />
            <meshStandardMaterial color={tentSageDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} />
          </mesh>
        ))}

        {/* Two Iconic 4-Pane Military Mesh Windows on exterior rear canvas (visible when wall collapses!) */}
        <MilitaryTentWindow position={[-0.95, 1.95, -0.11]} rotation={[0, Math.PI, 0]} scale={0.95} />
        <MilitaryTentWindow position={[0.95, 1.95, -0.11]} rotation={[0, Math.PI, 0]} scale={0.95} />

        {/* Soft-body simulated studio teal ID portrait backdrop muslin clipped cleanly in front of rear camp brace! */}
        <mesh geometry={clothGeos.tealBackdrop} position={[0, 2.34, 0.105]}>
          <meshPhysicalMaterial
            color={wallTeal}
            map={pbr.backdrop.map}
            normalMap={pbr.backdrop.normalMap}
            normalScale={pbr.backdrop.normalScale}
            roughnessMap={pbr.backdrop.roughnessMap}
            roughness={1}
            sheen={0.48}
            sheenRoughness={0.78}
            sheenColor="#9CE4F2"
          />
        </mesh>
        {/* Wooden backdrop hanger rod & beveled brass clips */}
        <mesh position={[0, 3.56, 0.085]} rotation={[0, 0, Math.PI / 2]}>
          <BeveledCylinderGeo args={[0.032, 0.032, 3.08, 12]} bevel={0.008} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>
        {[-1.22, -0.44, 0.44, 1.22].map((cx, idx) => (
          <mesh key={idx} position={[cx, 3.55, 0.105]}>
            <BeveledBoxGeo args={[0.08, 0.11, 0.04]} radius={0.012} smoothness={3} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.88} envMapIntensity={1.25} />
          </mesh>
        ))}

        {/* Lower olive canvas skirt hem + chamfered wooden camp base brace */}
        <mesh position={[0, 0.56, 0.072]}>
          <BeveledBoxGeo args={[3.5, 1.08, 0.04]} radius={0.014} smoothness={2} />
          <meshPhysicalMaterial color="#8E9C77" map={pbr.canvasLg.map} normalMap={pbr.canvasLg.normalMap} normalScale={pbr.canvasLg.normalScale} roughnessMap={pbr.canvasLg.roughnessMap} roughness={1} sheen={0.32} sheenRoughness={0.88} sheenColor="#C8D2B0" />
        </mesh>
        <mesh position={[0, 1.12, 0.09]}>
          <BeveledBoxGeo args={[3.56, 0.075, 0.055]} radius={0.014} smoothness={3} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>
      </group>

      {/* ==================== 3. FLARED SLOPED RIGHT MILITARY CANVAS WALL & 4-PANE WINDOWS ==================== */}
      <group position={[1.92, 1.88, -0.15]} rotation={[0, 0, 0.115]}>
        {/* Beveled wooden right support posts with steel joiner sleeves & base collars */}
        {[-1.26, 0, 1.26].map((pz, idx) => (
          <group key={idx} position={[-0.04, 0, pz]}>
            <mesh>
              <BeveledCylinderGeo args={[0.065, 0.075, 3.72, 14]} bevel={0.016} />
              <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
            </mesh>
            {/* Mid-pole forged-steel splice sleeve & anchor collar */}
            <mesh position={[0, 0.1, 0]}>
              <BeveledCylinderGeo args={[0.08, 0.082, 0.22, 16]} bevel={0.012} />
              <meshStandardMaterial color="#343B42" map={pbr.iron.map} normalMap={pbr.iron.normalMap} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.78} envMapIntensity={1.15} />
            </mesh>
            <mesh position={[0, -1.72, 0]}>
              <BeveledCylinderGeo args={[0.095, 0.1, 0.12, 14]} bevel={0.014} />
              <meshStandardMaterial color="#2C3238" map={pbr.iron.map} normalMap={pbr.iron.normalMap} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.78} envMapIntensity={1.15} />
            </mesh>
          </group>
        ))}

        {/* Cutaway-aware soft-body simulated right military canvas wall (pinned cleanly to all 3 wooden poles!) */}
        <group visible={showRightWallBody}>
          <mesh geometry={clothGeos.rightCanvasIn} position={[0, 0, 0]}>
            <meshPhysicalMaterial
              color={tentInterior}
              map={pbr.canvasPanel.map}
              normalMap={pbr.canvasPanel.normalMap}
              normalScale={pbr.canvasPanel.normalScale}
              roughnessMap={pbr.canvasPanel.roughnessMap}
              roughness={1}
              sheen={0.34}
              sheenRoughness={0.88}
              sheenColor="#D2DCBA"
              transparent={isFadingRight}
              opacity={rightOpacity}
              depthWrite={!isFadingRight}
            />
          </mesh>
          <mesh geometry={clothGeos.rightCanvasOut} position={[0.07, 0, 0]}>
            <meshPhysicalMaterial
              color={tentSage}
              map={pbr.canvasPanel.map}
              normalMap={pbr.canvasPanel.normalMap}
              normalScale={pbr.canvasPanel.normalScale}
              roughnessMap={pbr.canvasPanel.roughnessMap}
              roughness={1}
              sheen={0.36}
              sheenRoughness={0.88}
              sheenColor="#BAC89B"
              transparent={isFadingRight}
              opacity={rightOpacity}
              depthWrite={!isFadingRight}
            />
          </mesh>

          <MilitaryTentWindow position={[0.1, 0.32, -0.78]} rotation={[0, Math.PI / 2, 0]} scale={0.92} />
          <MilitaryTentWindow position={[0.1, 0.32, 0.42]} rotation={[0, Math.PI / 2, 0]} scale={0.92} />
          <MilitaryTentWindow position={[-0.06, 0.32, -0.78]} rotation={[0, -Math.PI / 2, 0]} scale={0.88} />

          {/* CAMP DRESSING: Mitred Varnished Mahogany Grooming Mirror with Silvered Glass + Corbelled Tissue Shelf */}
          <group position={[-0.08, 0.42, 0.08]} rotation={[0, 0, damage * 0.1]}>
            <mesh>
              <BeveledBoxGeo args={[0.055, 1.12, 0.74]} radius={0.016} smoothness={3} />
              <meshPhysicalMaterial color={woodTimber} map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.28} clearcoatRoughness={0.32} />
            </mesh>
            {/* Inner brass fillet bezel */}
            <mesh position={[-0.018, 0, 0]}>
              <BeveledBoxGeo args={[0.032, 1.0, 0.64]} radius={0.008} smoothness={2} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
            </mesh>
            {/* Real reflective silvered mirror glass with micro-ripple normal map catching alpine sky IBL! */}
            <mesh position={[-0.028, 0, 0]}>
              <BeveledBoxGeo args={[0.024, 0.94, 0.58]} radius={0.006} smoothness={2} />
              <meshPhysicalMaterial color="#D8EEFC" map={pbr.glass.map} normalMap={pbr.glass.normalMap} normalScale={pbr.glass.normalScale} clearcoatNormalMap={pbr.glass.normalMap} clearcoatNormalScale={pbr.glass.clearcoatNormalScale} roughness={0.05} metalness={0.92} clearcoat={0.85} clearcoatRoughness={0.05} envMapIntensity={1.45} />
            </mesh>
            {/* Top & bottom brass wall mounting cleats */}
            {[-0.57, 0.57].map((my, mIdx) => (
              <mesh key={mIdx} position={[0, my, 0]}>
                <BeveledBoxGeo args={[0.06, 0.045, 0.12]} radius={0.008} smoothness={2} />
                <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
              </mesh>
            ))}
          </group>
          <group position={[-0.22, -0.46, -0.22]} rotation={[0, 0, -0.115]}>
            <mesh>
              <BeveledBoxGeo args={[0.32, 0.06, 0.92]} radius={0.015} smoothness={3} />
              <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} normalScale={pbr.timber.normalScale} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
            </mesh>
            {/* Under-shelf angled wooden corbel brackets */}
            {[-0.32, 0.32].map((cz, cIdx) => (
              <mesh key={cIdx} position={[0.06, -0.11, cz]} rotation={[0, 0, 0.58]}>
                <BeveledBoxGeo args={[0.05, 0.22, 0.055]} radius={0.01} smoothness={2} />
                <meshStandardMaterial color={woodDark} map={pbr.timber.map} normalMap={pbr.timber.normalMap} normalScale={pbr.timber.normalScale} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
              </mesh>
            ))}
            <group position={[0.02, 0.1, 0.1]}>
              <mesh>
                <BeveledBoxGeo args={[0.17, 0.13, 0.26]} radius={0.022} smoothness={3} />
                <meshPhysicalMaterial color="#80D4C8" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} clearcoat={0.35} clearcoatRoughness={0.35} />
              </mesh>
              <mesh position={[0, 0.095, 0]} rotation={[0.1, 0.2, 0.12]}>
                <BeveledBoxGeo args={[0.075, 0.075, 0.055]} radius={0.018} smoothness={3} />
                <meshStandardMaterial color="#FFFDF9" map={pbr.backdrop.map} normalMap={pbr.backdrop.normalMap} normalScale={pbr.backdrop.normalScale} roughnessMap={pbr.backdrop.roughnessMap} roughness={1} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* ==================== 4. FLARED LEFT WALL, PROTRUDING VESTIBULE HOOD & ROLLED-UP CANVAS FLAP ==================== */}
      <group position={[-1.74, 0.14, -0.15]}>
        <mesh position={[-0.14, 1.78, -1.24]} rotation={[0, 0, -0.11]}>
          <BeveledCylinderGeo args={[0.075, 0.085, 3.66, 14]} bevel={0.016} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[-0.14, 1.78, 1.24]} rotation={[0, 0, -0.11]}>
          <BeveledCylinderGeo args={[0.08, 0.09, 3.66, 14]} bevel={0.018} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>

        <mesh position={[-0.02, 3.28, 0]} rotation={[0, 0, -0.11]}>
          <BeveledBoxGeo args={[0.1, 0.66, 2.66]} radius={0.024} smoothness={3} />
          <meshPhysicalMaterial color={tentSage} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.34} sheenRoughness={0.88} sheenColor="#BAC89B" />
        </mesh>
        <mesh position={[-0.18, 1.48, -1.08]} rotation={[0, 0, -0.11]}>
          <BeveledBoxGeo args={[0.1, 3.04, 0.56]} radius={0.024} smoothness={3} />
          <meshPhysicalMaterial color={tentSageDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.32} sheenRoughness={0.9} sheenColor="#9EAD80" />
        </mesh>
        <mesh position={[-0.18, 1.48, 1.08]} rotation={[0, 0, -0.11]}>
          <BeveledBoxGeo args={[0.1, 3.04, 0.56]} radius={0.024} smoothness={3} />
          <meshPhysicalMaterial
            color={tentSage}
            map={pbr.canvasMd.map}
            normalMap={pbr.canvasMd.normalMap}
            normalScale={pbr.canvasMd.normalScale}
            roughnessMap={pbr.canvasMd.roughnessMap}
            roughness={1}
            sheen={0.34}
            sheenRoughness={0.88}
            sheenColor="#BAC89B"
            transparent={isFadingLeftDoor}
            opacity={leftDoorOpacity}
            depthWrite={!isFadingLeftDoor}
          />
        </mesh>

        {/* PROTRUDING MILITARY VESTIBULE ENTRANCE HOOD */}
        <group position={[-0.2, 0, 0]}>
          <mesh position={[-0.12, 2.94, 0]} rotation={[0, 0, 0.08]}>
            <BeveledBoxGeo args={[0.56, 0.09, 1.72]} radius={0.024} smoothness={3} />
            <meshPhysicalMaterial color={tentSageLight} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.36} sheenRoughness={0.88} sheenColor="#C6D4A7" />
          </mesh>
          <mesh position={[-0.1, 1.44, -0.82]}>
            <BeveledBoxGeo args={[0.48, 2.94, 0.08]} radius={0.02} smoothness={3} />
            <meshPhysicalMaterial color={tentSageDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.32} sheenRoughness={0.9} sheenColor="#9EAD80" />
          </mesh>
          <mesh position={[-0.02, 1.44, 0.82]}>
            <BeveledBoxGeo args={[0.22, 2.94, 0.08]} radius={0.02} smoothness={3} />
            <meshPhysicalMaterial
              color={tentSage}
              map={pbr.canvasMd.map}
              normalMap={pbr.canvasMd.normalMap}
              normalScale={pbr.canvasMd.normalScale}
              roughnessMap={pbr.canvasMd.roughnessMap}
              roughness={1}
              sheen={0.34}
              sheenRoughness={0.88}
              sheenColor="#BAC89B"
              transparent={isFadingLeftDoor}
              opacity={leftDoorOpacity}
              depthWrite={!isFadingLeftDoor}
            />
          </mesh>
          {/* Procedurally cinched rolled-up olive canvas flap (pinched realistically under both buckle straps!) */}
          <mesh geometry={proceduralGeos.rolledVestibule} position={[-0.36, 2.88, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <meshPhysicalMaterial color={tentSageLight} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.36} sheenRoughness={0.88} sheenColor="#C6D4A7" />
          </mesh>
          {[-0.895, 0.895].map((ez, idx) => (
            <group key={idx} position={[-0.36, 2.88, ez]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.12, 0.12, 0.012, 14]} />
                <meshStandardMaterial color={tentSageDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} />
              </mesh>
              <mesh position={[0, 0, idx === 0 ? -0.008 : 0.008]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.012, 12]} />
                <meshStandardMaterial color={tentSageLight} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} />
              </mesh>
            </group>
          ))}
          {[-0.48, 0.48].map((sz, idx) => (
            <group key={idx} position={[-0.36, 2.88, sz]}>
              <mesh>
                <torusGeometry args={[0.158, 0.028, 10, 24]} />
                <meshStandardMaterial color={strapDark} map={pbr.leather.map} normalMap={pbr.leather.normalMap} normalScale={pbr.leather.normalScale} roughnessMap={pbr.leather.roughnessMap} roughness={1} />
              </mesh>
              <mesh position={[-0.17, -0.02, 0]}>
                <BeveledBoxGeo args={[0.04, 0.09, 0.075]} radius={0.01} smoothness={2} />
                <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
              </mesh>
            </group>
          ))}
        </group>

        <group position={[0.02, 2.92, -0.01]} rotation={[rodTilt, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <BeveledCylinderGeo args={[0.032, 0.032, 1.85, 14]} bevel={0.008} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
        </group>

        {/* Soft-Body Simulated Hanging Olive Military Canvas Entrance Curtain + 6 Brass Curtain Rings! */}
        <group
          position={[0.0 + curtainOffsetX, 1.54 + curtainOffsetY, -0.08 + curtainOffsetZ]}
          rotation={[curtainRotX, 0, curtainRotZ]}
        >
          <mesh geometry={clothGeos.curtainDrape}>
            <meshPhysicalMaterial
              color={tentSage}
              map={pbr.canvasPanel.map}
              normalMap={pbr.canvasPanel.normalMap}
              normalScale={pbr.canvasPanel.normalScale}
              roughnessMap={pbr.canvasPanel.roughnessMap}
              roughness={1}
              sheen={0.36}
              sheenRoughness={0.88}
              sheenColor="#BAC89B"
              transparent={isFadingLeftDoor && curtainFlyProgress < 0.05}
              opacity={curtainFlyProgress < 0.05 ? leftDoorOpacity : 1}
              depthWrite={!(isFadingLeftDoor && curtainFlyProgress < 0.05)}
            />
          </mesh>
          {[-0.56, -0.34, -0.12, 0.1, 0.32, 0.54].map((cz, idx) => (
            <mesh key={idx} position={[0, 1.38, cz]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.046, 0.014, 8, 16]} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
            </mesh>
          ))}
          <mesh position={[0, -0.18, -0.02]}>
            <BeveledBoxGeo args={[0.14, 0.09, 1.28]} radius={0.024} smoothness={3} />
            <meshStandardMaterial color={strapDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} />
          </mesh>
        </group>
      </group>

      {/* ==================== 4B. OUTSIDE LEFT PROCEDURAL SLATTED WOODEN CAMP PREP TABLE ==================== */}
      <group position={[-2.62, 0, 1.38]}>
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.18, 1.08]} />
          <meshBasicMaterial map={boothShadowTex} transparent depthWrite={false} />
        </mesh>
        {/* Crisp grounded contact AO pads directly underneath all 4 rubber prep-table legs */}
        {[
          [-0.31, -0.25],
          [0.31, -0.25],
          [-0.31, 0.25],
          [0.31, 0.25],
        ].map(([lx, lz], idx) => (
          <mesh key={`tlao_${idx}`} position={[lx, 0.011, lz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.25, 0.25]} />
            <meshBasicMaterial map={furnitureAoTex} transparent opacity={0.82} depthWrite={false} />
          </mesh>
        ))}
        {/* Subtle tabletop contact AO shadows grounding the grooming tray & hairdryer rest pad */}
        <mesh position={[-0.18, 1.022, -0.05]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.36, 0.44]} />
          <meshBasicMaterial map={furnitureAoTex} transparent opacity={0.44} depthWrite={false} />
        </mesh>
        <mesh position={[0.2, 1.022, 0.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.34, 0.34]} />
          <meshBasicMaterial map={furnitureAoTex} transparent opacity={0.48} depthWrite={false} />
        </mesh>

        {/* 5 Individual Slatted Timber Tabletop Planks with Brass Carriage Bolts! */}
        {[-0.256, -0.128, 0, 0.128, 0.256].map((tz, idx) => (
          <group key={idx} position={[0, 0.985, tz]}>
            <mesh>
              <BeveledBoxGeo args={[0.78, 0.07, 0.118]} radius={0.014} smoothness={3} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? woodDeck : "#BC8F5E"}
                map={pbr.timber.map}
                normalMap={pbr.timber.normalMap}
                normalScale={pbr.timber.normalScale}
                roughnessMap={pbr.timber.roughnessMap}
                roughness={1}
              />
            </mesh>
            {[-0.31, 0.31].map((bx, bIdx) => (
              <mesh key={bIdx} position={[bx, 0.036, 0]}>
                <cylinderGeometry args={[0.013, 0.015, 0.008, 8]} />
                <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Apron rail frame + steel corner gusset brackets + hanging brass utility hook */}
        <mesh position={[0, 0.89, 0]}>
          <BeveledBoxGeo args={[0.7, 0.1, 0.58]} radius={0.016} smoothness={3} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} normalScale={pbr.timber.normalScale} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[-0.365, 0.88, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.028, 0.007, 8, 16, Math.PI * 1.4]} />
          <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
        </mesh>

        {/* Four chamfered olive-steel camp table legs with corner gussets, rubber feet & cross-stretchers */}
        {[
          [-0.31, -0.25],
          [0.31, -0.25],
          [-0.31, 0.25],
          [0.31, 0.25],
        ].map(([lx, lz], idx) => (
          <group key={idx} position={[lx, 0, lz]}>
            <mesh position={[0, 0.47, 0]}>
              <BeveledBoxGeo args={[0.068, 0.94, 0.068]} radius={0.014} smoothness={3} />
              <meshPhysicalMaterial color={steelOlive} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.36} clearcoat={0.32} clearcoatRoughness={0.34} />
            </mesh>
            {/* Upper steel corner mounting bracket collar */}
            <mesh position={[0, 0.88, 0]}>
              <BeveledBoxGeo args={[0.09, 0.11, 0.09]} radius={0.012} smoothness={2} />
              <meshStandardMaterial color="#2C3428" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.74} />
            </mesh>
            <mesh position={[0, 0.025, 0]}>
              <BeveledCylinderGeo args={[0.044, 0.048, 0.05, 14]} bevel={0.01} />
              <meshStandardMaterial color="#1F2329" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
            </mesh>
          </group>
        ))}
        {/* Side & rear steel cross-braces */}
        {[-0.31, 0.31].map((lx, idx) => (
          <mesh key={idx} position={[lx, 0.29, 0]}>
            <BeveledBoxGeo args={[0.036, 0.036, 0.5]} radius={0.008} smoothness={2} />
            <meshStandardMaterial color={steelOlive} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.36} />
          </mesh>
        ))}
        <mesh position={[0, 0.29, -0.25]}>
          <BeveledBoxGeo args={[0.62, 0.036, 0.036]} radius={0.008} smoothness={2} />
          <meshStandardMaterial color={steelOlive} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.36} />
        </mesh>

        {/* Slatted lower camp supply shelf with multi-fold plush camp towel */}
        {[-0.19, -0.065, 0.065, 0.19].map((sz, idx) => (
          <mesh key={idx} position={[0, 0.3, sz]}>
            <BeveledBoxGeo args={[0.66, 0.044, 0.112]} radius={0.01} smoothness={2} />
            <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} normalScale={pbr.timber.normalScale} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
          </mesh>
        ))}
        {/* Stacked 3-layer folded plush blue terrycloth towel with soft cloth sheen! */}
        <group position={[-0.12, 0.33, 0.02]}>
          {[0.025, 0.068, 0.11].map((ty, idx) => (
            <mesh key={idx} position={[idx * 0.006, ty, (idx - 1) * 0.005]} rotation={[0, (idx - 1) * 0.03, 0]}>
              <BeveledBoxGeo args={[0.28 - idx * 0.01, 0.044, 0.32 - idx * 0.01]} radius={0.02} smoothness={4} />
              <meshPhysicalMaterial
                color={idx === 1 ? "#6EB8C7" : "#7BC3D1"}
                map={pbr.towel.map}
                normalMap={pbr.towel.normalMap}
                normalScale={pbr.towel.normalScale}
                roughnessMap={pbr.towel.roughnessMap}
                roughness={1}
                sheen={0.68}
                sheenRoughness={0.82}
                sheenColor="#C8F4FC"
              />
            </mesh>
          ))}
        </group>

        {/* Detailed 4-Walled Porcelain-Enamel Grooming Tray + Toothed Comb + Translucent Glass Hair-Tonic Flask! */}
        <group position={[-0.18, 1.03, -0.05]}>
          {/* Recessed tray floor + 4 raised glossy porcelain enamel walls */}
          <mesh>
            <BeveledBoxGeo args={[0.28, 0.018, 0.36]} radius={0.006} smoothness={2} />
            <meshPhysicalMaterial color="#F5EBD6" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} clearcoat={0.85} clearcoatRoughness={0.14} />
          </mesh>
          {[-0.132, 0.132].map((rx, idx) => (
            <mesh key={`twx_${idx}`} position={[rx, 0.014, 0]}>
              <BeveledBoxGeo args={[0.022, 0.028, 0.36]} radius={0.008} smoothness={2} />
              <meshPhysicalMaterial color="#F5EBD6" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} clearcoat={0.85} clearcoatRoughness={0.14} />
            </mesh>
          ))}
          {[-0.172, 0.172].map((rz, idx) => (
            <mesh key={`twz_${idx}`} position={[0, 0.014, rz]}>
              <BeveledBoxGeo args={[0.28, 0.028, 0.022]} radius={0.008} smoothness={2} />
              <meshPhysicalMaterial color="#F5EBD6" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} clearcoat={0.85} clearcoatRoughness={0.14} />
            </mesh>
          ))}
          <mesh position={[0, 0.011, 0]}>
            <BeveledBoxGeo args={[0.23, 0.008, 0.31]} radius={0.003} smoothness={2} />
            <meshStandardMaterial color={tentSage} map={pbr.rug.map} normalMap={pbr.rug.normalMap} normalScale={pbr.rug.normalScale} roughnessMap={pbr.rug.roughnessMap} roughness={1} />
          </mesh>
          {/* Procedurally toothed glossy tortoiseshell/yellow grooming comb */}
          <mesh geometry={proceduralGeos.groomingComb} position={[0.02, 0.02, 0.04]} rotation={[0, 0.38, 0]}>
            <meshPhysicalMaterial color="#FFD166" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughness={0.22} clearcoat={0.78} clearcoatRoughness={0.14} />
          </mesh>
          {/* Lathe-turned vintage translucent teal glass hair-tonic flask + brushed brass stopper cap! */}
          <group position={[-0.065, 0.015, -0.085]}>
            <mesh geometry={proceduralGeos.groomingBottle}>
              <meshPhysicalMaterial
                color="#4FAEC2"
                map={pbr.glass.map}
                normalMap={pbr.glass.normalMap}
                normalScale={pbr.glass.normalScale}
                clearcoatNormalMap={pbr.glass.normalMap}
                clearcoatNormalScale={pbr.glass.clearcoatNormalScale}
                roughness={0.06}
                metalness={0.08}
                clearcoat={1.0}
                clearcoatRoughness={0.05}
                ior={1.52}
                transparent
                opacity={0.84}
                envMapIntensity={1.6}
              />
            </mesh>
            <mesh position={[0, 0.172, 0]}>
              <BeveledCylinderGeo args={[0.026, 0.026, 0.028, 14]} bevel={0.006} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
            </mesh>
            <mesh position={[0, 0.058, 0.0485]}>
              <planeGeometry args={[0.054, 0.056]} />
              <meshStandardMaterial color="#FFF6E2" map={pbr.backdrop.map} normalMap={pbr.backdrop.normalMap} normalScale={pbr.backdrop.normalScale} roughness={0.82} />
            </mesh>
          </group>
        </group>

        {/* Beveled circular enamel rest pad where the retro hair dryer sits */}
        <mesh position={[0.2, 1.03, 0.0]}>
          <BeveledCylinderGeo args={[0.13, 0.14, 0.024, 24]} bevel={0.008} />
          <meshPhysicalMaterial color={steelOlive} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.35} clearcoat={0.45} clearcoatRoughness={0.26} />
        </mesh>

        {/* Retro Hair Dryer resting visibly on the outside camp prep table (world: [-2.42, 1.18, 1.38]) */}
        {showHairDryerOnShelf && (
          <HairDryerBlock
            position={[0.2, 1.18, 0.0]}
            rotation={[0, Math.PI, 0]}
            scale={1.06}
          />
        )}
      </group>

      {/* ==================== 5. STEEPLY PITCHED GP MILITARY GABLE CANVAS ROOF & GUY-ROPES ==================== */}
      <group position={[0, 3.68, -0.15]}>
        <mesh position={[0, 1.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <BeveledCylinderGeo args={[0.075, 0.075, 3.06, 14]} bevel={0.016} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[-1.74, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <BeveledCylinderGeo args={[0.06, 0.06, 3.04, 14]} bevel={0.014} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[1.74, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <BeveledCylinderGeo args={[0.06, 0.06, 3.04, 14]} bevel={0.014} />
          <meshStandardMaterial color={woodTimber} map={pbr.timber.map} normalMap={pbr.timber.normalMap} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
        </mesh>

        {/* Soft-Body Simulated Heavy Military Duck-Cloth Tent Roof Slopes (gravity sag + wind ripples + stitched seams!) */}
        <group visible={showRoofCanvas}>
          <mesh geometry={clothGeos.roofOuterL} position={[-0.92, 0.68, 0]} rotation={[0, 0, 0.66]}>
            <meshPhysicalMaterial
              color={tentSageLight}
              map={pbr.canvasPanel.map}
              normalMap={pbr.canvasPanel.normalMap}
              normalScale={pbr.canvasPanel.normalScale}
              roughnessMap={pbr.canvasPanel.roughnessMap}
              roughness={1}
              sheen={0.36}
              sheenRoughness={0.88}
              sheenColor="#C6D4A7"
              transparent={isFadingRoof}
              opacity={roofOpacity}
              depthWrite={!isFadingRoof}
            />
          </mesh>
          <mesh geometry={clothGeos.roofOuterR} position={[0.92, 0.68, 0]} rotation={[0, 0, -0.66]}>
            <meshPhysicalMaterial
              color={tentSage}
              map={pbr.canvasPanel.map}
              normalMap={pbr.canvasPanel.normalMap}
              normalScale={pbr.canvasPanel.normalScale}
              roughnessMap={pbr.canvasPanel.roughnessMap}
              roughness={1}
              sheen={0.36}
              sheenRoughness={0.88}
              sheenColor="#BAC89B"
              transparent={isFadingRoof}
              opacity={roofOpacity}
              depthWrite={!isFadingRoof}
            />
          </mesh>
          <mesh geometry={clothGeos.roofInnerL} position={[-0.87, 0.61, 0.06]} rotation={[0, 0, 0.66]}>
            <meshPhysicalMaterial
              color={tentInterior}
              map={pbr.canvasPanel.map}
              normalMap={pbr.canvasPanel.normalMap}
              normalScale={pbr.canvasPanel.normalScale}
              roughnessMap={pbr.canvasPanel.roughnessMap}
              roughness={1}
              sheen={0.32}
              sheenRoughness={0.88}
              sheenColor="#D2DCBA"
              transparent={isFadingRoof}
              opacity={roofOpacity}
              depthWrite={!isFadingRoof}
            />
          </mesh>
          <mesh geometry={clothGeos.roofInnerR} position={[0.87, 0.61, 0.06]} rotation={[0, 0, -0.66]}>
            <meshPhysicalMaterial
              color="#9BA782"
              map={pbr.canvasPanel.map}
              normalMap={pbr.canvasPanel.normalMap}
              normalScale={pbr.canvasPanel.normalScale}
              roughnessMap={pbr.canvasPanel.roughnessMap}
              roughness={1}
              sheen={0.32}
              sheenRoughness={0.88}
              sheenColor="#CAD4B2"
              transparent={isFadingRoof}
              opacity={roofOpacity}
              depthWrite={!isFadingRoof}
            />
          </mesh>
        </group>

        {/* Reinforced stitched canvas ridge seam cap + twin folded seam binding welts running down the peak */}
        <mesh position={[0, 1.38, 0]}>
          <BeveledBoxGeo args={[0.26, 0.11, 3.14]} radius={0.036} smoothness={3} />
          <meshPhysicalMaterial color={tentSageLight} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.36} sheenRoughness={0.88} sheenColor="#C6D4A7" />
        </mesh>
        {[-0.125, 0.125].map((rx, idx) => (
          <mesh key={`rw_${idx}`} position={[rx, 1.35, 0]}>
            <BeveledBoxGeo args={[0.032, 0.038, 3.15]} radius={0.01} smoothness={2} />
            <meshPhysicalMaterial color={tentSageDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.3} sheenRoughness={0.9} />
          </mesh>
        ))}

        {/* Detailed Hanging Military Camp Lantern: Brass Ridge-Pole Saddle Clamp, Clear Suspension Cord, Enamel Reflector Shade & Glowing Tungsten Bulb! */}
        {/* Mounted cleanly beneath ridge pole (y=1.26) with >31cm clearance from sagging roofInnerL/R fabric (zero clipping!) */}
        <group position={[0, 0.72, 0.05]}>
          {/* Brass ridge-pole saddle clamp gripping underside of wooden ridge beam (`roof local y = 1.245`) */}
          <mesh position={[0, 0.545, 0]}>
            <BeveledBoxGeo args={[0.148, 0.058, 0.135]} radius={0.014} smoothness={2} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
          {/* Turned brass ceiling rosette & wire strain-relief collar */}
          <mesh position={[0, 0.5, 0]}>
            <BeveledCylinderGeo args={[0.064, 0.044, 0.052, 16]} bevel={0.01} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
          <mesh position={[0, 0.462, 0]}>
            <BeveledCylinderGeo args={[0.028, 0.024, 0.032, 12]} bevel={0.006} />
            <meshStandardMaterial color={brass} map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
          </mesh>
          {/* Braided cloth-sheathed suspension cord dropping cleanly clear of sloped tent roof canvas */}
          <mesh position={[0, 0.275, 0]}>
            <cylinderGeometry args={[0.017, 0.017, 0.39, 10]} />
            <meshStandardMaterial color={strapDark} map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
          </mesh>
          {/* Ventilated brass socket neck & canopy collar */}
          <mesh position={[0, 0.125, 0]}>
            <BeveledCylinderGeo args={[0.036, 0.042, 0.046, 14]} bevel={0.008} />
            <meshStandardMaterial color={brass} map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
          </mesh>
          <mesh position={[0, 0.082, 0]}>
            <BeveledCylinderGeo args={[0.062, 0.082, 0.056, 16]} bevel={0.012} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
          {/* Military olive-enamel outer reflector shade (bottom rim at world y = 4.318, >31cm clear of sloped roof!) */}
          <mesh position={[0, -0.005, 0]}>
            <BeveledCylinderGeo args={[0.138, 0.35, 0.155, 28]} bevel={0.018} />
            <meshPhysicalMaterial color={steelOlive} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.28} clearcoat={0.72} clearcoatRoughness={0.18} />
          </mesh>
          {/* Rolled enamel shade rim bead */}
          <mesh position={[0, -0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.346, 0.014, 10, 28]} />
            <meshPhysicalMaterial color="#273223" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughness={0.24} metalness={0.38} clearcoat={0.65} clearcoatRoughness={0.18} />
          </mesh>
          {/* Warm cream-white inner reflective enamel liner + brass guard cage + glowing tungsten bulb (excluded from shadow casting!) */}
          <group name="TentLanternCageNoShadow">
            <mesh position={[0, -0.018, 0]}>
              <cylinderGeometry args={[0.122, 0.334, 0.132, 28, 1, true]} />
              <meshStandardMaterial
                color="#FFF5D6"
                emissive="#FFDC92"
                emissiveIntensity={0.68}
                roughness={0.26}
                metalness={0.06}
                side={THREE.BackSide}
              />
            </mesh>
            {/* Protective brass wire bulb-guard cage cradling glowing incandescent bulb */}
            <mesh position={[0, -0.118, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.155, 0.007, 6, 20]} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
            </mesh>
            {[0, Math.PI / 3, (Math.PI * 2) / 3].map((ang, idx) => (
              <mesh key={idx} position={[0, -0.112, 0]} rotation={[0, ang, Math.PI]}>
                <torusGeometry args={[0.155, 0.0065, 6, 18, Math.PI]} />
                <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
              </mesh>
            ))}
            {/* Frosted warm yellow-white emissive tungsten glass bulb (world center: [0, 4.285, -0.10]) */}
            <mesh position={[0, -0.115, 0]}>
              <sphereGeometry args={[0.118, 20, 20]} />
              <meshStandardMaterial
                color="#FFF8E6"
                emissive="#FFE8AC"
                emissiveIntensity={1.65}
                roughness={0.18}
                metalness={0.0}
                toneMapped={false}
              />
            </mesh>
            {/* Soft hot incandescent filament core */}
            <mesh position={[0, -0.105, 0]}>
              <sphereGeometry args={[0.048, 12, 12]} />
              <meshBasicMaterial color="#FFFDF2" toneMapped={false} />
            </mesh>
          </group>
        </group>

        {/* Beveled Stenciled Military Canvas Banner pinned neatly across the front gable peak */}
        <group position={[0, 0.94, 1.56]} rotation={[0, 0, signTilt]}>
          <mesh>
            <BeveledBoxGeo args={[2.22, 0.5, 0.06]} radius={0.02} smoothness={3} />
            <meshStandardMaterial color={tentSageDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} />
          </mesh>
          <mesh position={[0, 0, 0.036]}>
            <planeGeometry args={[2.12, 0.44]} />
            <meshBasicMaterial map={marqueeTexture} toneMapped={false} />
          </mesh>
          {[-0.98, 0.98].map((lx, idx) => (
            <mesh key={idx} position={[lx, 0.16, 0.042]}>
              <sphereGeometry args={[0.035, 10, 10]} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Procedural Catenary Sagging Twisted-Hemp Guy-Ropes, Reinforced Eave Brass Grommets & Notched Wooden Tent Stakes */}
      {proceduralGeos.guyRopes.map((gr, idx) => (
        <group key={idx}>
          {/* Reinforced heavy canvas tie-down tab & brushed brass grommet eye anchored cleanly to tent eave! */}
          <group position={gr.anchorPos}>
            <mesh>
              <BeveledBoxGeo args={[0.11, 0.085, 0.12]} radius={0.014} smoothness={2} />
              <meshPhysicalMaterial color={tentSageDark} map={pbr.canvasMd.map} normalMap={pbr.canvasMd.normalMap} normalScale={pbr.canvasMd.normalScale} roughnessMap={pbr.canvasMd.roughnessMap} roughness={1} sheen={0.3} sheenRoughness={0.9} />
            </mesh>
            <mesh position={[gr.anchorPos[0] > 0 ? 0.045 : -0.045, -0.01, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.032, 0.009, 8, 16]} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
            </mesh>
          </group>
          <mesh geometry={gr.tube}>
            <meshStandardMaterial color="#8A7658" map={pbr.rope.map} normalMap={pbr.rope.normalMap} normalScale={pbr.rope.normalScale} roughnessMap={pbr.rope.roughnessMap} roughness={1} />
          </mesh>
          <group position={gr.stakePos} rotation={[gr.stakeTiltX, 0, gr.stakeTiltZ]}>
            <mesh geometry={proceduralGeos.tentStake}>
              <meshStandardMaterial color={woodDark} map={pbr.timber.map} normalMap={pbr.timber.normalMap} normalScale={pbr.timber.normalScale} roughnessMap={pbr.timber.roughnessMap} roughness={1} />
            </mesh>
            <mesh position={[0, 0.115, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.044, 0.013, 8, 14]} />
              <meshStandardMaterial color="#9E8866" map={pbr.rope.map} normalMap={pbr.rope.normalMap} normalScale={pbr.rope.normalScale} roughnessMap={pbr.rope.roughnessMap} roughness={1} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ==================== 6. PROCEDURAL UPHOLSTERED SWIVEL CAMP PHOTO STOOL ==================== */}
      <group position={[0.0, 0.14, -0.52]}>
        {/* Grounded cast-iron base Contact Ambient Occlusion discs resting flush on the khaki canvas groundsheet */}
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.42, 1.42]} />
          <meshBasicMaterial map={furnitureAoTex} transparent opacity={0.42} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.04, 1.04]} />
          <meshBasicMaterial map={furnitureAoTex} transparent opacity={0.82} depthWrite={false} />
        </mesh>
        {/* Lathe-turned stepped forged cast-iron bell base with radial ribs & rubber floor gasket */}
        <mesh geometry={proceduralGeos.stoolBase} position={[0, 0.04, 0]}>
          <meshStandardMaterial color="#343D56" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.78} envMapIntensity={1.15} />
        </mesh>
        <mesh position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.402, 0.012, 8, 30]} />
          <meshStandardMaterial color="#1A1E28" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
        </mesh>
        {[0, Math.PI / 3, (Math.PI * 2) / 3].map((ang, idx) => (
          <mesh key={`sb_${idx}`} position={[0, 0.068, 0]} rotation={[0, ang, 0]}>
            <BeveledBoxGeo args={[0.56, 0.022, 0.032]} radius={0.008} smoothness={2} />
            <meshStandardMaterial color="#2A3248" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.78} />
          </mesh>
        ))}
        {/* Under-seat cast-iron swivel spider & chrome pneumatic height-adjust lever with rubber ball knob */}
        <group position={[0, 0.69, 0]}>
          <mesh>
            <BeveledBoxGeo args={[0.32, 0.042, 0.32]} radius={0.01} smoothness={2} />
            <meshStandardMaterial color="#252B38" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.76} />
          </mesh>
          <mesh position={[0.21, -0.015, 0]} rotation={[0, 0, Math.PI / 2 - 0.14]}>
            <cylinderGeometry args={[0.011, 0.011, 0.2, 8]} />
            <meshStandardMaterial color="#CBD4E0" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.94} envMapIntensity={1.3} />
          </mesh>
          <mesh position={[0.31, -0.03, 0]}>
            <sphereGeometry args={[0.026, 10, 10]} />
            <meshStandardMaterial color="#1C1F26" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
          </mesh>
        </group>
        {/* Multi-stepped hydraulic polished chrome pedestal column + matte collar */}
        <mesh position={[0, 0.25, 0]}>
          <BeveledCylinderGeo args={[0.072, 0.078, 0.34, 20]} bevel={0.014} />
          <meshStandardMaterial color="#9CA6B8" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
        </mesh>
        <mesh position={[0, 0.54, 0]}>
          <BeveledCylinderGeo args={[0.048, 0.052, 0.42, 20]} bevel={0.01} />
          <meshStandardMaterial color="#DDE4EE" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.96} envMapIntensity={1.35} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <BeveledCylinderGeo args={[0.088, 0.088, 0.052, 20]} bevel={0.012} />
          <meshStandardMaterial color="#252B36" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.65} />
        </mesh>
        {/* Welded 3-spoke polished chrome footrest ring */}
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.26, 0.02, 12, 28]} />
          <meshStandardMaterial color="#D5DCE6" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.94} envMapIntensity={1.3} />
        </mesh>
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, idx) => (
          <mesh
            key={idx}
            position={[Math.sin(ang) * 0.14, 0.28, Math.cos(ang) * 0.14]}
            rotation={[Math.PI / 2, 0, -ang]}
          >
            <cylinderGeometry args={[0.013, 0.013, 0.24, 8]} />
            <meshStandardMaterial color="#C8D2DE" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.25} />
          </mesh>
        ))}
        {/* Procedurally Domed Tufted Pebble-Grain Upholstered Red Leather Cushion */}
        <group position={[0, 0.78, 0]} rotation={[0, stoolSpin, stoolWobble]}>
          <mesh geometry={proceduralGeos.stoolCushion}>
            <meshPhysicalMaterial
              color="#E65C6B"
              map={pbr.leather.map}
              normalMap={pbr.leather.normalMap}
              normalScale={pbr.leather.normalScale}
              clearcoatNormalMap={pbr.leather.normalMap}
              clearcoatNormalScale={pbr.leather.clearcoatNormalScale}
              roughnessMap={pbr.leather.roughnessMap}
              roughness={1}
              clearcoat={0.34}
              clearcoatRoughness={0.28}
              envMapIntensity={1.1}
            />
          </mesh>
          {/* Decorative cream leather piping straps & center button tuft */}
          {[0, Math.PI * 0.5].map((ang, idx) => (
            <mesh key={idx} position={[0, 0.094, 0]} rotation={[0, ang, 0]}>
              <BeveledBoxGeo args={[0.64, 0.012, 0.032]} radius={0.004} smoothness={2} />
              <meshStandardMaterial color="#FFF4E4" map={pbr.leather.map} normalMap={pbr.leather.normalMap} normalScale={pbr.leather.normalScale} roughnessMap={pbr.leather.roughnessMap} roughness={1} />
            </mesh>
          ))}
          <mesh position={[0, 0.098, 0]}>
            <sphereGeometry args={[0.028, 12, 10]} />
            <meshPhysicalMaterial color="#FFF4E4" map={pbr.leather.map} normalMap={pbr.leather.normalMap} normalScale={pbr.leather.normalScale} clearcoatNormalMap={pbr.leather.normalMap} clearcoatNormalScale={pbr.leather.clearcoatNormalScale} roughnessMap={pbr.leather.roughnessMap} roughness={1} clearcoat={0.3} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const a = (idx / 6) * Math.PI * 2;
            return (
              <mesh
                key={idx}
                position={[Math.cos(a) * 0.376, 0.0, Math.sin(a) * 0.376]}
                rotation={[0, -a, 0]}
              >
                <BeveledBoxGeo args={[0.022, 0.098, idx % 2 === 0 ? 0.088 : 0.044]} radius={0.008} smoothness={2} />
                <meshPhysicalMaterial
                  color={idx % 2 === 0 ? "#FFF4E4" : "#C93D4D"}
                  map={pbr.leather.map}
                  normalMap={pbr.leather.normalMap}
                  normalScale={pbr.leather.normalScale}
                  clearcoatNormalMap={pbr.leather.normalMap}
                  clearcoatNormalScale={pbr.leather.clearcoatNormalScale}
                  roughnessMap={pbr.leather.roughnessMap}
                  roughness={1}
                  clearcoat={0.28}
                  clearcoatRoughness={0.3}
                />
              </mesh>
            );
          })}
          {/* Polished brass upholstery tacks around red leather cushion band */}
          {Array.from({ length: 12 }, (_, idx) => {
            const a = (idx / 12) * Math.PI * 2 + Math.PI / 12;
            return (
              <mesh key={`rv_${idx}`} position={[Math.cos(a) * 0.384, -0.01, Math.sin(a) * 0.384]}>
                <sphereGeometry args={[0.012, 8, 8]} />
                <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.068, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.365, 0.017, 10, 32]} />
            <meshStandardMaterial color="#FFF4E4" map={pbr.leather.map} normalMap={pbr.leather.normalMap} normalScale={pbr.leather.normalScale} roughnessMap={pbr.leather.roughnessMap} roughness={1} />
          </mesh>
          <mesh position={[0, -0.056, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.362, 0.014, 8, 30]} />
            <meshStandardMaterial color="#FFF4E4" map={pbr.leather.map} normalMap={pbr.leather.normalMap} normalScale={pbr.leather.normalScale} roughnessMap={pbr.leather.roughnessMap} roughness={1} />
          </mesh>

          {stoolSpinFx > 0.04 && (
            <group position={[0, 0.02, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.49, 0.022, 8, 28, Math.PI * 1.15]} />
                <meshBasicMaterial
                  color="#FFFFFF"
                  transparent
                  opacity={stoolSpinFx * 0.85}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, Math.PI]}>
                <torusGeometry args={[0.56, 0.018, 8, 28, Math.PI * 0.95]} />
                <meshBasicMaterial
                  color="#FFE07D"
                  transparent
                  opacity={stoolSpinFx * 0.78}
                  toneMapped={false}
                />
              </mesh>
            </group>
          )}
        </group>
      </group>

      {/* ==================== 7. OLD-FASHIONED TRIPOD CAMERA + COUNTDOWN TIMER + FIELD PHOTO PRINTER ==================== */}
      <group position={[1.38, 1.88, 0.72]} rotation={[0, 2.02, 0]}>
        {/* ---- A. TALL VINTAGE VARNISHED MAHOGANY & BRASS TRIPOD ---- */}
        <group position={[0, 0, 0.08]}>
          {/* Grounded under-tripod deck AO pool + 3 tight rubber-foot contact AO pads flush on wooden floorboards */}
          <mesh position={[0, -1.724, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.38, 1.38]} />
            <meshBasicMaterial map={furnitureAoTex} transparent opacity={0.54} depthWrite={false} />
          </mesh>
          {[0.35, 2.45, 4.55].map((ang, idx) => (
            <mesh
              key={`trp_ao_${idx}`}
              position={[Math.sin(ang) * 0.467, -1.722, Math.cos(ang) * 0.467]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.26, 0.26]} />
              <meshBasicMaterial map={furnitureAoTex} transparent opacity={0.82} depthWrite={false} />
            </mesh>
          ))}
          <mesh position={[0, 0.42, 0]}>
            <BeveledCylinderGeo args={[0.16, 0.14, 0.1, 18]} bevel={0.018} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <BeveledCylinderGeo args={[0.11, 0.11, 0.08, 16]} bevel={0.014} />
            <meshStandardMaterial color="#252B36" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.76} />
          </mesh>

          {/* Split-Rail Vintage Varnished Mahogany Tripod Legs with Brushed Brass Hinge Yokes & Knurled Clamps! */}
          {[
            { angleY: 0.35, lean: 0.22 },
            { angleY: 2.45, lean: 0.22 },
            { angleY: 4.55, lean: 0.22 },
          ].map((leg, idx) => (
            <group key={idx} position={[0, 0.36, 0]} rotation={[0, leg.angleY, 0]}>
              {/* Top brass hinge clevis yoke */}
              <mesh position={[0, 0.02, 0.06]}>
                <BeveledBoxGeo args={[0.12, 0.075, 0.09]} radius={0.012} smoothness={2} />
                <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
              </mesh>
              <group rotation={[leg.lean, 0, 0]}>
                {/* Dual upper split-rail varnished mahogany struts */}
                {[-0.036, 0.036].map((rx, rIdx) => (
                  <mesh key={rIdx} position={[rx, -0.56, 0]} rotation={[0, 0, rx * 0.45]}>
                    <BeveledBoxGeo args={[0.036, 1.18, 0.054]} radius={0.008} smoothness={2} />
                    <meshPhysicalMaterial color={woodTimber} map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.34} clearcoatRoughness={0.28} />
                  </mesh>
                ))}
                {/* Lower telescoping center mahogany leg section */}
                <mesh position={[0, -1.62, 0]}>
                  <BeveledBoxGeo args={[0.062, 1.08, 0.062]} radius={0.014} smoothness={3} />
                  <meshPhysicalMaterial color={woodDark} map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.28} clearcoatRoughness={0.32} />
                </mesh>
                {/* Brass locking collar + diamond-knurled side thumb-screw clamp */}
                <mesh position={[0, -1.16, 0]}>
                  <BeveledBoxGeo args={[0.115, 0.11, 0.1]} radius={0.016} smoothness={3} />
                  <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
                </mesh>
                <mesh position={[0.085, -1.16, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <BeveledCylinderGeo args={[0.026, 0.026, 0.04, 12]} bevel={0.006} />
                  <meshStandardMaterial color={brass} map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
                </mesh>
                <mesh position={[0, -2.14, 0]}>
                  <BeveledCylinderGeo args={[0.048, 0.032, 0.14, 14]} bevel={0.01} />
                  <meshStandardMaterial color="#1F242E" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
                </mesh>
              </group>
            </group>
          ))}
          <mesh position={[0, -1.12, 0]}>
            <BeveledCylinderGeo args={[0.12, 0.12, 0.06, 16]} bevel={0.014} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
          {[0.35, 2.45, 4.55].map((ang, idx) => (
            <mesh
              key={idx}
              position={[Math.sin(ang) * 0.16, -1.12, Math.cos(ang) * 0.16]}
              rotation={[0, ang, 0]}
            >
              <BeveledBoxGeo args={[0.035, 0.035, 0.34]} radius={0.008} smoothness={2} />
              <meshStandardMaterial color="#252B36" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.76} />
            </mesh>
          ))}
        </group>

        {/* ---- B. DETAILED VINTAGE VARNISHED MAHOGANY & BRASS BELLOWS STUDIO CAMERA ---- */}
        <group position={[0, 0.68, 0.02]}>
          {/* Camera mahogany bed plate + dual brass focusing rack-and-pinion track rails */}
          <mesh position={[0, -0.22, -0.02]}>
            <BeveledBoxGeo args={[0.56, 0.07, 0.56]} radius={0.016} smoothness={3} />
            <meshPhysicalMaterial color={woodDark} map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.38} clearcoatRoughness={0.26} />
          </mesh>
          {[-0.19, 0.19].map((rx, idx) => (
            <mesh key={`rail_${idx}`} position={[rx, -0.178, -0.05]}>
              <BeveledBoxGeo args={[0.026, 0.022, 0.46]} radius={0.005} smoothness={2} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
            </mesh>
          ))}
          {/* Main satin-varnished mahogany rear camera box */}
          <mesh position={[0, 0.02, 0.14]}>
            <BeveledBoxGeo args={[0.56, 0.46, 0.24]} radius={0.028} smoothness={3} />
            <meshPhysicalMaterial color="#6D3F26" map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.42} clearcoatRoughness={0.24} />
          </mesh>
          {/* Rear ground-glass dark-slide tab & brass pull loop */}
          <mesh position={[0, 0.02, 0.268]}>
            <BeveledBoxGeo args={[0.42, 0.34, 0.024]} radius={0.008} smoothness={2} />
            <meshPhysicalMaterial color="#4A2918" map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.3} clearcoatRoughness={0.3} />
          </mesh>
          <mesh position={[0, 0.252, 0.25]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.038, 0.008, 8, 16, Math.PI]} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
          </mesh>
          {/* Top optical viewfinder housing with coated physical glass window! */}
          <group position={[-0.16, 0.285, 0.11]}>
            <mesh>
              <BeveledBoxGeo args={[0.14, 0.088, 0.16]} radius={0.014} smoothness={3} />
              <meshStandardMaterial color="#252936" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.78} />
            </mesh>
            <mesh position={[0, 0, -0.082]}>
              <BeveledBoxGeo args={[0.095, 0.056, 0.016]} radius={0.004} smoothness={2} />
              <meshPhysicalMaterial color="#8BD0FF" map={pbr.glass.map} normalMap={pbr.glass.normalMap} normalScale={pbr.glass.normalScale} clearcoatNormalMap={pbr.glass.normalMap} clearcoatNormalScale={pbr.glass.clearcoatNormalScale} roughness={0.04} metalness={0.28} clearcoat={1.0} clearcoatRoughness={0.04} ior={1.55} envMapIntensity={1.8} />
            </mesh>
          </group>
          {[
            [-0.27, 0.24],
            [0.27, 0.24],
            [-0.27, -0.2],
            [0.27, -0.2],
          ].map(([bx, by], idx) => (
            <mesh key={idx} position={[bx, by, 0.14]}>
              <BeveledBoxGeo args={[0.06, 0.06, 0.26]} radius={0.012} smoothness={3} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
            </mesh>
          ))}
          {/* Dual diamond-knurled brass focusing thumbwheels on both sides of camera bed! */}
          {[-0.31, 0.31].map((kx, idx) => (
            <group key={`kn_${idx}`} position={[kx, -0.08, 0.04]} rotation={[0, 0, Math.PI / 2]}>
              <mesh>
                <BeveledCylinderGeo args={[0.068, 0.068, 0.056, 20]} bevel={0.014} />
                <meshStandardMaterial color={brass} map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
              </mesh>
              <mesh position={[0, idx === 0 ? 0.025 : -0.025, 0]}>
                <cylinderGeometry args={[0.036, 0.036, 0.02, 14]} />
                <meshStandardMaterial color="#3A2816" map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} />
              </mesh>
            </group>
          ))}

          {/* Procedurally Sculpted 6-Pleat Tapered Pebble-Grain Leather Accordion Camera Bellows! */}
          <mesh geometry={proceduralGeos.cameraBellows} position={[0, 0.02, -0.09]}>
            <meshStandardMaterial color="#202330" map={pbr.bellows.map} normalMap={pbr.bellows.normalMap} normalScale={pbr.bellows.normalScale} roughnessMap={pbr.bellows.roughnessMap} roughness={1} />
          </mesh>

          {/* Front mahogany lens standard + vertical brass rise-and-fall yoke struts */}
          <mesh position={[0, 0.02, -0.22]}>
            <BeveledBoxGeo args={[0.38, 0.34, 0.05]} radius={0.015} smoothness={3} />
            <meshPhysicalMaterial color="#6D3F26" map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.4} clearcoatRoughness={0.24} />
          </mesh>
          {[-0.21, 0.21].map((sx, idx) => (
            <mesh key={`std_${idx}`} position={[sx, -0.06, -0.22]}>
              <BeveledBoxGeo args={[0.028, 0.26, 0.036]} radius={0.006} smoothness={2} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
            </mesh>
          ))}

          {/* Procedurally Turned Multi-Step Brass Lens Barrel + Coated Optical Glass Objective! */}
          <group position={[0, 0.02, -0.28]}>
            <mesh geometry={proceduralGeos.brassLens} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.35} />
            </mesh>
            {/* Red glossy enamel mechanical shutter index dot & forged shutter lever */}
            <mesh position={[0, 0.145, -0.015]}>
              <sphereGeometry args={[0.016, 10, 10]} />
              <meshPhysicalMaterial color="#E63946" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughness={0.2} clearcoat={0.85} />
            </mesh>
            <mesh position={[0.145, 0.06, -0.01]} rotation={[0, 0, -0.55]}>
              <BeveledBoxGeo args={[0.085, 0.018, 0.018]} radius={0.004} smoothness={2} />
              <meshStandardMaterial color="#232833" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.8} />
            </mesh>
            {/* Deep multi-coated physical optical glass lens objective catching real sky reflections! */}
            <mesh position={[0, 0, -0.032]}>
              <sphereGeometry args={[0.098, 20, 20]} />
              <meshPhysicalMaterial color="#0D162B" map={pbr.glass.map} normalMap={pbr.glass.normalMap} normalScale={pbr.glass.normalScale} clearcoatNormalMap={pbr.glass.normalMap} clearcoatNormalScale={pbr.glass.clearcoatNormalScale} roughness={0.03} metalness={0.24} clearcoat={1.0} clearcoatRoughness={0.03} ior={1.58} envMapIntensity={1.9} />
            </mesh>
          </group>

          {/* Procedurally Spun-Aluminum Parabolic Flash Reflector Dish + Chrome Battery Tube! */}
          <group position={[0, 0.36, -0.06]}>
            <mesh position={[0, -0.08, 0.06]}>
              <BeveledCylinderGeo args={[0.038, 0.042, 0.22, 16]} bevel={0.008} />
              <meshStandardMaterial color="#C8D2DE" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.94} envMapIntensity={1.35} />
            </mesh>
            <mesh position={[0, -0.02, 0.06]}>
              <BeveledCylinderGeo args={[0.048, 0.048, 0.036, 16]} bevel={0.008} />
              <meshStandardMaterial color={brass} map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.3} />
            </mesh>
            <mesh position={[0.042, -0.08, 0.06]}>
              <sphereGeometry args={[0.018, 10, 10]} />
              <meshPhysicalMaterial color="#E63946" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} roughness={0.22} clearcoat={0.85} />
            </mesh>
            <mesh geometry={proceduralGeos.flashDish} position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#DCE4EE" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.96} envMapIntensity={1.4} />
            </mesh>
            <mesh position={[0, 0.08, -0.045]}>
              <sphereGeometry args={[0.088, 16, 16]} />
              <meshBasicMaterial
                color={flashIntensity > 0.05 ? "#FFFFFF" : "#FFF3D6"}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>

        {/* ---- C. DETAILED CRINKLE-ENAMEL COUNTDOWN TIMER DISPLAY + HOOD + RED START TRIGGER BUTTON ---- */}
        <group position={[0, 0.14, -0.14]}>
          <mesh>
            <BeveledBoxGeo args={[0.64, 0.5, 0.14]} radius={0.028} smoothness={3} />
            <meshPhysicalMaterial color={steelOlive} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.38} clearcoat={0.44} clearcoatRoughness={0.26} />
          </mesh>
          {/* Recessed CRT sun-hood overhang + diamond-knurled side rotary brass dial + faceplate screws */}
          <mesh position={[0, 0.23, -0.095]} rotation={[0.14, 0, 0]}>
            <BeveledBoxGeo args={[0.62, 0.036, 0.1]} radius={0.009} smoothness={2} />
            <meshPhysicalMaterial color="#2C3828" map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.38} clearcoat={0.38} />
          </mesh>
          <mesh position={[-0.335, 0.0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <BeveledCylinderGeo args={[0.046, 0.052, 0.04, 16]} bevel={0.01} />
            <meshStandardMaterial color={brass} map={pbr.knurled.map} normalMap={pbr.knurled.normalMap} normalScale={pbr.knurled.normalScale} roughnessMap={pbr.knurled.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
          </mesh>
          {[
            [-0.27, 0.2],
            [0.27, 0.2],
            [-0.27, -0.2],
            [0.27, -0.2],
          ].map(([sx, sy], idx) => (
            <mesh key={`sc_${idx}`} position={[sx, sy, -0.072]}>
              <sphereGeometry args={[0.012, 8, 8]} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
            </mesh>
          ))}
          {[-0.22, 0.22].map((bx, idx) => (
            <mesh key={idx} position={[bx, 0.28, 0.02]}>
              <BeveledBoxGeo args={[0.06, 0.12, 0.08]} radius={0.014} smoothness={3} />
              <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
            </mesh>
          ))}
          <mesh position={[0, 0, -0.075]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.56, 0.42]} />
            <meshBasicMaterial map={screenTexture} toneMapped={false} />
          </mesh>
        </group>

        <group position={[0, -0.22, -0.2]} rotation={[0.26, 0, 0]}>
          <mesh>
            <BeveledBoxGeo args={[0.44, 0.13, 0.22]} radius={0.024} smoothness={3} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.86} envMapIntensity={1.2} />
          </mesh>
          {/* Stepped protective polished chrome collar ring around the red start plunger */}
          <mesh position={[0, 0.062, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.115, 0.016, 10, 24]} />
            <meshStandardMaterial color="#CBD4E0" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.94} envMapIntensity={1.35} />
          </mesh>
          <mesh position={[0, 0.072 - buttonPress * 0.03, -0.02]}>
            <BeveledCylinderGeo args={[0.098, 0.108, 0.08, 22]} bevel={0.026} />
            <meshPhysicalMaterial
              color="#FF3B4F"
              emissive="#FF2A40"
              emissiveIntensity={0.48}
              map={pbr.enamel.map}
              normalMap={pbr.enamel.normalMap}
              normalScale={pbr.enamel.clearcoatNormalScale}
              clearcoatNormalMap={pbr.enamel.normalMap}
              clearcoatNormalScale={pbr.enamel.clearcoatNormalScale}
              roughness={0.14}
              clearcoat={0.92}
              clearcoatRoughness={0.08}
            />
          </mesh>
        </group>

        {/* ---- D. CURVED PROCEDURAL SYNC CABLE WITH BRASS PLUG BOOTS + DETAILED ENAMEL FIELD PHOTO PRINTER ---- */}
        <mesh geometry={proceduralGeos.syncCable}>
          <meshStandardMaterial color="#1A1E28" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
        </mesh>
        <mesh position={[0.27, 0.62, 0.1]} rotation={[0, 0, Math.PI / 2]}>
          <BeveledCylinderGeo args={[0.028, 0.032, 0.065, 12]} bevel={0.008} />
          <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.25} />
        </mesh>
        <mesh position={[0.27, -0.52, -0.02]} rotation={[0, 0, Math.PI / 2]}>
          <BeveledCylinderGeo args={[0.028, 0.032, 0.065, 12]} bevel={0.008} />
          <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.25} />
        </mesh>

        <group position={[0, -0.78, -0.04]}>
          <mesh>
            <BeveledBoxGeo args={[0.64, 0.065, 0.46]} radius={0.016} smoothness={3} />
            <meshPhysicalMaterial color={woodTimber} map={pbr.mahogany.map} normalMap={pbr.mahogany.normalMap} normalScale={pbr.mahogany.normalScale} clearcoatNormalMap={pbr.mahogany.normalMap} clearcoatNormalScale={pbr.mahogany.clearcoatNormalScale} roughnessMap={pbr.mahogany.roughnessMap} roughness={1} clearcoat={0.3} clearcoatRoughness={0.3} />
          </mesh>
          <mesh position={[-0.31, 0, 0]}>
            <BeveledBoxGeo args={[0.04, 0.085, 0.48]} radius={0.012} smoothness={2} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
          <mesh position={[0.31, 0, 0]}>
            <BeveledBoxGeo args={[0.04, 0.085, 0.48]} radius={0.012} smoothness={2} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
        </group>

        <group position={[0, -0.58, -0.04]}>
          <mesh>
            <BeveledBoxGeo args={[0.6, 0.36, 0.42]} radius={0.032} smoothness={3} />
            <meshPhysicalMaterial color={steelOlive} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughnessMap={pbr.enamel.roughnessMap} roughness={1} metalness={0.38} clearcoat={0.44} clearcoatRoughness={0.26} />
          </mesh>
          {/* Side cooling louver vent slats */}
          {[-0.08, -0.02, 0.04, 0.1].map((vy, idx) => (
            <mesh key={`lv_${idx}`} position={[0.305, vy, 0.02]}>
              <BeveledBoxGeo args={[0.018, 0.02, 0.24]} radius={0.005} smoothness={2} />
              <meshStandardMaterial color="#1F281C" map={pbr.iron.map} normalMap={pbr.iron.normalMap} normalScale={pbr.iron.normalScale} roughnessMap={pbr.iron.roughnessMap} roughness={1} metalness={0.45} />
            </mesh>
          ))}
          <mesh position={[0, 0.2, 0.04]}>
            <BeveledBoxGeo args={[0.48, 0.05, 0.3]} radius={0.014} smoothness={3} />
            <meshStandardMaterial color="#B8C4D4" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.84} envMapIntensity={1.2} />
          </mesh>
          {/* Top paper-hatch brass clasp */}
          <mesh position={[0, 0.205, -0.115]}>
            <BeveledBoxGeo args={[0.1, 0.045, 0.035]} radius={0.008} smoothness={2} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.92} envMapIntensity={1.28} />
          </mesh>
          <mesh position={[-0.31, 0.02, 0]}>
            <BeveledBoxGeo args={[0.04, 0.14, 0.18]} radius={0.012} smoothness={2} />
            <meshStandardMaterial color={brass} map={pbr.brass.map} normalMap={pbr.brass.normalMap} normalScale={pbr.brass.normalScale} roughnessMap={pbr.brass.roughnessMap} roughness={1} metalness={0.9} envMapIntensity={1.25} />
          </mesh>
        </group>

        <group position={[0, -0.56, -0.25]}>
          <mesh>
            <BeveledBoxGeo args={[0.5, 0.14, 0.055]} radius={0.016} smoothness={3} />
            <meshStandardMaterial color="#B8C4D4" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.86} envMapIntensity={1.2} />
          </mesh>
          <mesh position={[0, -0.005, -0.022]}>
            <BeveledBoxGeo args={[0.38, 0.04, 0.032]} radius={0.008} smoothness={2} />
            <meshStandardMaterial color="#101420" map={pbr.rubber.map} normalMap={pbr.rubber.normalMap} normalScale={pbr.rubber.normalScale} roughnessMap={pbr.rubber.roughnessMap} roughness={1} />
          </mesh>
          {/* Polished steel feed roller bar inside printer slot + status control buttons */}
          <mesh position={[0, -0.005, -0.028]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.011, 0.011, 0.35, 10]} />
            <meshStandardMaterial color="#DCE4EE" map={pbr.chrome.map} normalMap={pbr.chrome.normalMap} normalScale={pbr.chrome.normalScale} roughnessMap={pbr.chrome.roughnessMap} roughness={1} metalness={0.95} envMapIntensity={1.35} />
          </mesh>
          {[-0.21, -0.165].map((bx, idx) => (
            <mesh key={`pb_${idx}`} position={[bx, 0.035, -0.028]}>
              <BeveledBoxGeo args={[0.028, 0.022, 0.018]} radius={0.005} smoothness={2} />
              <meshPhysicalMaterial color={idx === 0 ? "#4D5E70" : "#FFD166"} map={pbr.enamel.map} normalMap={pbr.enamel.normalMap} normalScale={pbr.enamel.normalScale} clearcoatNormalMap={pbr.enamel.normalMap} clearcoatNormalScale={pbr.enamel.clearcoatNormalScale} roughness={0.24} clearcoat={0.7} />
            </mesh>
          ))}
          <mesh position={[0.21, 0.035, -0.03]}>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshBasicMaterial
              color={
                printPhotoProgress > 0.01 && printPhotoProgress < 0.99
                  ? "#5CE6A0"
                  : "#3C4F6E"
              }
              toneMapped={false}
            />
          </mesh>

          {showPrintedPhotoInSlot &&
            printPhotoProgress > 0.01 &&
            (() => {
              const p = Math.max(0, Math.min(1, printPhotoProgress));
              const feed = Math.min(1, p + Math.sin(p * Math.PI * 8) * 0.015 * (1 - p));
              const sheetZ = 0.15 - feed * 0.28;
              return (
                <group rotation={[-0.44 - feed * 0.12, 0, 0]}>
                  <group position={[0, -0.005, sheetZ]}>
                    <mesh>
                      <boxGeometry args={[0.26, 0.008, 0.3]} />
                      <meshPhysicalMaterial color="#FFFDF9" map={pbr.glass.map} normalMap={pbr.glass.normalMap} normalScale={pbr.glass.normalScale} clearcoatNormalMap={pbr.glass.normalMap} clearcoatNormalScale={pbr.glass.clearcoatNormalScale} roughness={0.18} clearcoat={0.85} clearcoatRoughness={0.12} />
                    </mesh>
                    <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, Math.PI]}>
                      <planeGeometry args={[0.255, 0.295]} />
                      <meshBasicMaterial map={printedBadPhotoTex} toneMapped={false} />
                    </mesh>
                  </group>
                </group>
              );
            })()}
        </group>
      </group>

      {/* ==================== 8. PRACTICAL CEILING LAMP EMISSION (WARM FALLOFF + SOFT SHADOWS) & CAMERA FLASH ==================== */}
      {/* Primary warm yellow-white practical incandescent lamp emission aligned directly beneath bulb `[0, 4.285, -0.10]` */}
      {/* shadow-camera-near={0.12} keeps the full circular enamel shade inside the shadow frustum (zero clipped shadow lobes!) */}
      <pointLight
        position={[0, 4.14, -0.1]}
        intensity={5.4}
        distance={9.4}
        decay={2}
        color="#FFE9BA"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.12}
        shadow-camera-far={9.2}
        shadow-bias={-0.0004}
        shadow-normalBias={0.022}
        shadow-radius={4.6}
      />
      {/* Soft warm indirect ceiling & tent-fabric radiosity fill reflecting off enamel shade, mat & floor */}
      <pointLight
        position={[0, 3.65, -0.1]}
        intensity={1.85}
        distance={7.6}
        decay={2}
        color="#FFEAC0"
      />
      {flashIntensity > 0.01 && (
        <pointLight
          position={[0.7, 2.55, 0.85]}
          intensity={flashIntensity * 28}
          distance={14}
          color="#FFFFFF"
        />
      )}
    </group>
  );
};
