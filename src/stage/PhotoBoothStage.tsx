import React, { useEffect, useMemo } from "react";
import * as THREE from "three";

export type BoothScreenState =
  | { kind: "ready" }
  | { kind: "countdown"; value: "3" | "2" | "1" }
  | { kind: "flash" }
  | { kind: "timing_clue" }
  | { kind: "printing" };

export type PhotoBoothProps = {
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
  /** Optional 0..1 opacity fade on the front-left tent doorway jamb/curtain for smooth one-take Steadicam entry (default 0) */
  leftWallFade?: number;
};

/**
 * Simple-block 3D retro hair dryer prop (reusable on outside camp table, in Pip's hand, or smoking on deck).
 */
export const HairDryerBlock: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}> = ({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) => {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Barrel */}
      <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.09, 0.11, 0.36, 16]} />
        <meshStandardMaterial color="#FF6B7A" roughness={0.25} metalness={0.12} />
      </mesh>
      {/* Nozzle tip */}
      <mesh position={[0.21, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.09, 0.08, 16]} />
        <meshStandardMaterial color="#2C2A3B" roughness={0.4} metalness={0.3} />
      </mesh>
      {/* Rear intake cap */}
      <mesh position={[-0.19, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.105, 0.095, 0.05, 16]} />
        <meshStandardMaterial color="#FFD166" roughness={0.3} metalness={0.2} />
      </mesh>
      {/* Handle grip */}
      <mesh position={[-0.03, -0.02, 0]} rotation={[0, 0, 0.22]}>
        <boxGeometry args={[0.09, 0.24, 0.08]} />
        <meshStandardMaterial color="#FFF5EB" roughness={0.4} />
      </mesh>
      {/* Power toggle nub */}
      <mesh position={[0.015, 0.01, 0]}>
        <boxGeometry args={[0.04, 0.05, 0.095]} />
        <meshStandardMaterial color="#2B74F7" roughness={0.3} />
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
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Outer stitched canvas window trim */}
      <mesh>
        <boxGeometry args={[0.68, 0.68, 0.05]} />
        <meshStandardMaterial color="#586747" roughness={0.86} />
      </mesh>
      {/* Dark 4-pane military mesh glass / screen backing */}
      <mesh position={[0, 0, 0.018]}>
        <boxGeometry args={[0.56, 0.56, 0.04]} />
        <meshStandardMaterial color="#343D31" roughness={0.78} />
      </mesh>
      {/* Soft sky-tinted mesh reflection squares (2x2 grid) */}
      {[
        [-0.13, 0.13],
        [0.13, 0.13],
        [-0.13, -0.13],
        [0.13, -0.13],
      ].map(([px, py], idx) => (
        <mesh key={idx} position={[px, py, 0.042]}>
          <boxGeometry args={[0.21, 0.21, 0.012]} />
          <meshStandardMaterial color="#4D5F4E" roughness={0.55} />
        </mesh>
      ))}
      {/* Cross-mullion grid bars */}
      <mesh position={[0, 0, 0.048]}>
        <boxGeometry args={[0.58, 0.055, 0.02]} />
        <meshStandardMaterial color="#879871" roughness={0.84} />
      </mesh>
      <mesh position={[0, 0, 0.048]}>
        <boxGeometry args={[0.055, 0.58, 0.02]} />
        <meshStandardMaterial color="#879871" roughness={0.84} />
      </mesh>
      {/* Rolled-up canvas shade cylinder strapped cleanly above the window */}
      <mesh position={[0, 0.39, 0.065]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 0.74, 12]} />
        <meshStandardMaterial color="#8A9B74" roughness={0.84} />
      </mesh>
      {/* Dark rolled-spiral end caps */}
      {[-0.372, 0.372].map((cx, idx) => (
        <mesh key={idx} position={[cx, 0.39, 0.065]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.052, 0.052, 0.01, 10]} />
          <meshStandardMaterial color="#465439" roughness={0.88} />
        </mesh>
      ))}
      {/* Two dark canvas tie-up straps */}
      {[-0.21, 0.21].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.39, 0.07]}>
          <boxGeometry args={[0.05, 0.17, 0.165]} />
          <meshStandardMaterial color="#3A4433" roughness={0.86} />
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

  // Subtle military stenciled canvas banner pinned cleanly to the tent gable ("CAMP ID PHOTOS")
  const marqueeTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#D8D2B8";
      ctx.fillRect(0, 0, 512, 112);
      ctx.strokeStyle = "#4A593C";
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 496, 96);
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

  // Exact triangular gable wall geometry matching the 38° pitched roof (base width 3.64, height 1.44)
  const gableGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-1.82, 0);
    shape.lineTo(1.82, 0);
    shape.lineTo(0, 1.44);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  }, []);

  useEffect(() => {
    return () => {
      screenTexture.dispose();
      marqueeTexture.dispose();
      boothShadowTex.dispose();
      printedBadPhotoTex.dispose();
      gableGeo.dispose();
    };
  }, [screenTexture, marqueeTexture, boothShadowTex, printedBadPhotoTex, gableGeo]);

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
  const leftDoorOpacity = Math.max(0.14, 1 - leftWallFade * 0.84);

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
        {/* Heavy dark timber sleeper base */}
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[3.86, 0.12, 2.94]} />
          <meshStandardMaterial color={woodDark} roughness={0.8} />
        </mesh>
        {/* Warm wooden camp deck floorboards (top at y = 0.14) */}
        <mesh position={[0, 0.13, 0]}>
          <boxGeometry args={[3.66, 0.04, 2.74]} />
          <meshStandardMaterial color={woodDeck} roughness={0.78} />
        </mesh>
        {/* Crisp plank seam lines */}
        {[-1.0, -0.5, 0, 0.5, 1.0].map((pz, idx) => (
          <mesh key={idx} position={[0, 0.149, pz]}>
            <boxGeometry args={[3.62, 0.008, 0.022]} />
            <meshStandardMaterial color="#986D44" roughness={0.86} />
          </mesh>
        ))}
        {/* Woven khaki-olive canvas groundsheet rug */}
        <mesh position={[0, 0.154, -0.08]}>
          <boxGeometry args={[2.56, 0.014, 1.88]} />
          <meshStandardMaterial color="#B5AE90" roughness={0.9} />
        </mesh>
      </group>

      {/* ==================== 2. HINGED COLLAPSIBLE REAR TENT WALL & GABLE ==================== */}
      {/* Pivot placed cleanly at base edge (y = 0.14, z = -1.46) — collapses flat to reveal mountains! */}
      <group position={[0, 0.14, -1.46]} rotation={[backWallTilt, 0, 0]}>
        {/* Interior sage-khaki tent canvas wall (lower rectangle up to eave height 3.55) */}
        <mesh position={[0, 1.8, 0]}>
          <boxGeometry args={[3.66, 3.6, 0.1]} />
          <meshStandardMaterial color={tentInterior} roughness={0.86} />
        </mesh>

        {/* Upper pitched triangular gable canvas wall fitting razor-sharp beneath the roof slopes! */}
        <mesh geometry={gableGeo} position={[0, 3.55, -0.05]}>
          <meshStandardMaterial color={tentInterior} roughness={0.86} />
        </mesh>
        <mesh geometry={gableGeo} position={[0, 3.55, -0.095]}>
          <meshStandardMaterial color={tentSage} roughness={0.88} />
        </mesh>

        {/* Exterior sage-olive military canvas back wall + subtle vertical tension fold seams */}
        <mesh position={[0, 1.8, -0.07]}>
          <boxGeometry args={[3.74, 3.62, 0.05]} />
          <meshStandardMaterial color={tentSage} roughness={0.88} />
        </mesh>
        {[-1.25, 0, 1.25].map((rx, idx) => (
          <mesh key={idx} position={[rx, 1.8, -0.1]}>
            <boxGeometry args={[0.06, 3.58, 0.025]} />
            <meshStandardMaterial color={tentSageDark} roughness={0.88} />
          </mesh>
        ))}

        {/* Two Iconic 4-Pane Military Mesh Windows on exterior rear canvas (visible when wall collapses!) */}
        <MilitaryTentWindow position={[-0.95, 1.95, -0.11]} rotation={[0, Math.PI, 0]} scale={0.95} />
        <MilitaryTentWindow position={[0.95, 1.95, -0.11]} rotation={[0, Math.PI, 0]} scale={0.95} />

        {/* Hung Studio Teal Military ID Portrait Backdrop Cloth clipped to interior canvas wall */}
        <mesh position={[0, 2.34, 0.068]}>
          <boxGeometry args={[2.9, 2.42, 0.032]} />
          <meshStandardMaterial color={wallTeal} roughness={0.74} />
        </mesh>
        {[-1.1, -0.55, 0, 0.55, 1.1].map((sx, idx) => (
          <mesh key={idx} position={[sx, 2.34, 0.088]}>
            <boxGeometry args={[0.04, 2.36, 0.014]} />
            <meshStandardMaterial color="#4D92A3" roughness={0.78} />
          </mesh>
        ))}
        {/* Wooden backdrop hanger rod & brass clips */}
        <mesh position={[0, 3.56, 0.085]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 3.08, 10]} />
          <meshStandardMaterial color={woodTimber} roughness={0.7} />
        </mesh>
        {[-1.22, -0.44, 0.44, 1.22].map((cx, idx) => (
          <mesh key={idx} position={[cx, 3.55, 0.105]}>
            <boxGeometry args={[0.08, 0.11, 0.04]} />
            <meshStandardMaterial color={brass} roughness={0.35} metalness={0.45} />
          </mesh>
        ))}

        {/* Lower olive canvas skirt hem + wooden camp base brace */}
        <mesh position={[0, 0.56, 0.072]}>
          <boxGeometry args={[3.5, 1.08, 0.04]} />
          <meshStandardMaterial color="#8E9C77" roughness={0.86} />
        </mesh>
        <mesh position={[0, 1.12, 0.09]}>
          <boxGeometry args={[3.56, 0.075, 0.055]} />
          <meshStandardMaterial color={woodTimber} roughness={0.72} />
        </mesh>
      </group>

      {/* ==================== 3. FLARED SLOPED RIGHT MILITARY CANVAS WALL & 4-PANE WINDOWS ==================== */}
      {/* Flared gently outward from eave (x=1.74, y=3.68) down to ground skirt (x=2.12, y=0.0) just like reference! */}
      <group position={[1.92, 1.88, -0.15]} rotation={[0, 0, 0.115]}>
        {/* Interior sage canvas wall */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.1, 3.74, 2.86]} />
          <meshStandardMaterial color={tentInterior} roughness={0.86} />
        </mesh>
        {/* Exterior sage-olive military canvas wall with stitched tension ribs */}
        <mesh position={[0.07, 0, 0]}>
          <boxGeometry args={[0.05, 3.76, 2.9]} />
          <meshStandardMaterial color={tentSage} roughness={0.88} />
        </mesh>
        {[-1.26, 0, 1.26].map((pz, idx) => (
          <mesh key={idx} position={[-0.04, 0, pz]}>
            <cylinderGeometry args={[0.065, 0.075, 3.72, 10]} />
            <meshStandardMaterial color={woodTimber} roughness={0.74} />
          </mesh>
        ))}

        {/* TWO Iconic 4-Pane Square Military Tent Windows with Rolled-Up Canvas Shades! */}
        {/* Visible BOTH from inside the tent (above mirror/camera) AND from exterior 3/4 view! */}
        <MilitaryTentWindow position={[0.1, 0.32, -0.78]} rotation={[0, Math.PI / 2, 0]} scale={0.92} />
        <MilitaryTentWindow position={[0.1, 0.32, 0.42]} rotation={[0, Math.PI / 2, 0]} scale={0.92} />
        {/* Matching interior 4-pane window frame visible inside tent */}
        <MilitaryTentWindow position={[-0.06, 0.32, -0.78]} rotation={[0, -Math.PI / 2, 0]} scale={0.88} />

        {/* CAMP DRESSING: Framed Wooden Grooming Mirror & Field Tissue Ledge */}
        <group position={[-0.08, 0.42, 0.08]} rotation={[0, 0, damage * 0.1]}>
          <mesh>
            <boxGeometry args={[0.055, 1.12, 0.74]} />
            <meshStandardMaterial color={woodTimber} roughness={0.64} />
          </mesh>
          <mesh position={[-0.022, 0, 0]}>
            <boxGeometry args={[0.028, 0.96, 0.6]} />
            <meshStandardMaterial color="#CBE8FA" roughness={0.12} metalness={0.28} />
          </mesh>
        </group>
        <group position={[-0.22, -0.46, -0.22]} rotation={[0, 0, -0.115]}>
          <mesh>
            <boxGeometry args={[0.32, 0.06, 0.92]} />
            <meshStandardMaterial color={woodTimber} roughness={0.64} />
          </mesh>
          <group position={[0.02, 0.1, 0.1]}>
            <mesh>
              <boxGeometry args={[0.17, 0.13, 0.26]} />
              <meshStandardMaterial color="#80D4C8" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.095, 0]} rotation={[0.1, 0.2, 0.12]}>
              <boxGeometry args={[0.075, 0.075, 0.055]} />
              <meshStandardMaterial color="#FFFDF9" roughness={0.75} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ==================== 4. FLARED LEFT WALL, PROTRUDING VESTIBULE HOOD & ROLLED-UP CANVAS FLAP ==================== */}
      {/* Iconic protruding box entrance hood with thick rolled-up canvas top cylinder straight from the reference! */}
      <group position={[-1.74, 0.14, -0.15]}>
        {/* Sloped rear-left & front-left wooden tent corner poles (matching flared wall-tent angle!) */}
        <mesh position={[-0.14, 1.78, -1.24]} rotation={[0, 0, -0.11]}>
          <cylinderGeometry args={[0.075, 0.085, 3.66, 10]} />
          <meshStandardMaterial color={woodTimber} roughness={0.74} />
        </mesh>
        <mesh position={[-0.14, 1.78, 1.24]} rotation={[0, 0, -0.11]}>
          <cylinderGeometry args={[0.08, 0.09, 3.66, 10]} />
          <meshStandardMaterial color={woodTimber} roughness={0.74} />
        </mesh>

        {/* Upper left canvas header fascia above the vestibule doorway (y = 2.98..3.58) */}
        <mesh position={[-0.02, 3.28, 0]} rotation={[0, 0, -0.11]}>
          <boxGeometry args={[0.1, 0.66, 2.66]} />
          <meshStandardMaterial color={tentSage} roughness={0.86} />
        </mesh>
        {/* Left side flanking canvas panels framing the vestibule doorway */}
        <mesh position={[-0.18, 1.48, -1.08]} rotation={[0, 0, -0.11]}>
          <boxGeometry args={[0.1, 3.04, 0.56]} />
          <meshStandardMaterial color={tentSageDark} roughness={0.88} />
        </mesh>
        <mesh position={[-0.18, 1.48, 1.08]} rotation={[0, 0, -0.11]}>
          <boxGeometry args={[0.1, 3.04, 0.56]} />
          <meshStandardMaterial
            color={tentSage}
            roughness={0.86}
            transparent={isFadingLeftDoor}
            opacity={leftDoorOpacity}
            depthWrite={!isFadingLeftDoor}
          />
        </mesh>

        {/* PROTRUDING MILITARY VESTIBULE ENTRANCE HOOD (matching the reference photo's iconic entrance!) */}
        <group position={[-0.2, 0, 0]}>
          {/* Vestibule canvas roof canopy sloping gently outward overhead */}
          <mesh position={[-0.12, 2.94, 0]} rotation={[0, 0, 0.08]}>
            <boxGeometry args={[0.56, 0.09, 1.72]} />
            <meshStandardMaterial color={tentSageLight} roughness={0.84} />
          </mesh>
          {/* Vestibule rear canvas side wall */}
          <mesh position={[-0.1, 1.44, -0.82]}>
            <boxGeometry args={[0.48, 2.94, 0.08]} />
            <meshStandardMaterial color={tentSageDark} roughness={0.88} />
          </mesh>
          {/* Vestibule front slim canvas doorjamb (kept slim so Pip is 100% clear standing at camp table!) */}
          <mesh position={[-0.02, 1.44, 0.82]}>
            <boxGeometry args={[0.22, 2.94, 0.08]} />
            <meshStandardMaterial
              color={tentSage}
              roughness={0.86}
              transparent={isFadingLeftDoor}
              opacity={leftDoorOpacity}
              depthWrite={!isFadingLeftDoor}
            />
          </mesh>
          {/* THICK ROLLED-UP OLIVE CANVAS FLAP CYLINDER strapped across top lintel of vestibule! */}
          <mesh position={[-0.36, 2.88, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 1.78, 16]} />
            <meshStandardMaterial color={tentSageLight} roughness={0.84} />
          </mesh>
          {/* Spiral roll inner end caps on front & back of the rolled canvas cylinder */}
          {[-0.895, 0.895].map((ez, idx) => (
            <group key={idx} position={[-0.36, 2.88, ez]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.12, 0.12, 0.012, 12]} />
                <meshStandardMaterial color={tentSageDark} roughness={0.88} />
              </mesh>
              <mesh position={[0, 0, idx === 0 ? -0.008 : 0.008]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.012, 10]} />
                <meshStandardMaterial color={tentSageLight} roughness={0.85} />
              </mesh>
            </group>
          ))}
          {/* Two dark canvas buckle straps holding the rolled-up flap */}
          {[-0.48, 0.48].map((sz, idx) => (
            <mesh key={idx} position={[-0.36, 2.88, sz]}>
              <boxGeometry args={[0.37, 0.37, 0.065]} />
              <meshStandardMaterial color={strapDark} roughness={0.86} />
            </mesh>
          ))}
        </group>

        {/* Brass/Wood Inner Doorway Crossbar */}
        <group position={[0.02, 2.92, -0.01]} rotation={[rodTilt, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 1.85, 12]} />
            <meshStandardMaterial color={brass} roughness={0.32} metalness={0.48} />
          </mesh>
        </group>

        {/* DETACHABLE OLIVE CANVAS ENTRANCE CURTAIN (blasts out onto the meadow grass during Plan A mega-sneeze!) */}
        <group
          position={[0.0 + curtainOffsetX, 1.54 + curtainOffsetY, -0.08 + curtainOffsetZ]}
          rotation={[curtainRotX, 0, curtainRotZ]}
        >
          {[-0.56, -0.38, -0.2, -0.02, 0.16, 0.34, 0.52].map((cz, idx) => (
            <group key={idx} position={[idx % 2 === 0 ? -0.032 : 0.032, 0, cz]}>
              <mesh>
                <boxGeometry args={[0.09, 2.68, 0.19]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? tentSage : tentSageDark}
                  roughness={0.88}
                  transparent={isFadingLeftDoor && curtainFlyProgress < 0.05}
                  opacity={curtainFlyProgress < 0.05 ? leftDoorOpacity : 1}
                  depthWrite={!(isFadingLeftDoor && curtainFlyProgress < 0.05)}
                />
              </mesh>
              <mesh position={[0, 1.38, 0]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.046, 0.014, 8, 14]} />
                <meshStandardMaterial color={brass} roughness={0.32} metalness={0.5} />
              </mesh>
            </group>
          ))}
          {/* Dark olive canvas tie-back strap */}
          <mesh position={[0, -0.18, -0.02]}>
            <boxGeometry args={[0.14, 0.09, 1.24]} />
            <meshStandardMaterial color={strapDark} roughness={0.84} />
          </mesh>
        </group>
      </group>

      {/* ==================== 4B. OUTSIDE LEFT WOODEN MILITARY CAMP PREP TABLE ==================== */}
      {/* Compact slatted prep stand tucked cleanly against the front-left tent corner — 100% clear of the entrance queue! */}
      <group position={[-2.62, 0, 1.38]}>
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.18, 1.08]} />
          <meshBasicMaterial map={boothShadowTex} transparent depthWrite={false} />
        </mesh>

        {/* Warm wooden slatted camp tabletop (top surface at y = 1.02) */}
        <mesh position={[0, 0.98, 0]}>
          <boxGeometry args={[0.78, 0.08, 0.66]} />
          <meshStandardMaterial color={woodDeck} roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.89, 0]}>
          <boxGeometry args={[0.7, 0.1, 0.58]} />
          <meshStandardMaterial color={woodTimber} roughness={0.7} />
        </mesh>

        {/* Four sturdy olive-steel military camp table legs */}
        {[
          [-0.31, -0.25],
          [0.31, -0.25],
          [-0.31, 0.25],
          [0.31, 0.25],
        ].map(([lx, lz], idx) => (
          <mesh key={idx} position={[lx, 0.47, lz]}>
            <boxGeometry args={[0.07, 0.94, 0.07]} />
            <meshStandardMaterial color={steelOlive} roughness={0.58} />
          </mesh>
        ))}

        {/* Lower slatted camp supply shelf with folded camp towel */}
        <mesh position={[0, 0.3, 0]}>
          <boxGeometry args={[0.66, 0.05, 0.54]} />
          <meshStandardMaterial color={woodTimber} roughness={0.7} />
        </mesh>
        <mesh position={[-0.12, 0.39, 0.02]}>
          <boxGeometry args={[0.28, 0.13, 0.32]} />
          <meshStandardMaterial color="#7BC3D1" roughness={0.8} />
        </mesh>

        {/* Field enamel grooming tray & comb */}
        <group position={[-0.18, 1.03, -0.05]}>
          <mesh>
            <boxGeometry args={[0.28, 0.025, 0.36]} />
            <meshStandardMaterial color="#F5EBD6" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.016, 0]}>
            <boxGeometry args={[0.22, 0.01, 0.3]} />
            <meshStandardMaterial color={tentSage} roughness={0.74} />
          </mesh>
          <mesh position={[0, 0.036, 0.03]} rotation={[0, 0.35, 0]}>
            <boxGeometry args={[0.055, 0.024, 0.2]} />
            <meshStandardMaterial color="#FFD166" roughness={0.35} />
          </mesh>
        </group>

        {/* Circular rest pad where the retro hair dryer sits */}
        <mesh position={[0.2, 1.03, 0.0]}>
          <cylinderGeometry args={[0.13, 0.14, 0.022, 20]} />
          <meshStandardMaterial color={steelOlive} roughness={0.48} />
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
      {/* Iconic steeply pitched gable tent roof rising smoothly from eave shoulders (y=3.68) to peak ridge (y=5.06)! */}
      <group position={[0, 3.68, -0.15]}>
        {/* Interior wooden ridge pole (horizontal front-to-back along roof peak!) & eave tension beams */}
        <mesh position={[0, 1.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.075, 3.06, 10]} />
          <meshStandardMaterial color={woodTimber} roughness={0.74} />
        </mesh>
        <mesh position={[-1.74, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 3.04, 10]} />
          <meshStandardMaterial color={woodTimber} roughness={0.74} />
        </mesh>
        <mesh position={[1.74, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 3.04, 10]} />
          <meshStandardMaterial color={woodTimber} roughness={0.74} />
        </mesh>

        {/* Left & right steeply pitched sage-olive canvas roof slopes (38° authentic wall-tent pitch!) */}
        <mesh position={[-0.92, 0.68, 0]} rotation={[0, 0, 0.66]}>
          <boxGeometry args={[2.38, 0.1, 3.12]} />
          <meshStandardMaterial color={tentSageLight} roughness={0.84} />
        </mesh>
        <mesh position={[0.92, 0.68, 0]} rotation={[0, 0, -0.66]}>
          <boxGeometry args={[2.38, 0.1, 3.12]} />
          <meshStandardMaterial color={tentSage} roughness={0.86} />
        </mesh>
        {/* Interior warm canvas underside slopes so the pitched tent ceiling reads clearly from inside! */}
        <mesh position={[-0.9, 0.63, 0]} rotation={[0, 0, 0.66]}>
          <boxGeometry args={[2.32, 0.04, 3.02]} />
          <meshStandardMaterial color={tentInterior} roughness={0.86} />
        </mesh>
        <mesh position={[0.9, 0.63, 0]} rotation={[0, 0, -0.66]}>
          <boxGeometry args={[2.32, 0.04, 3.02]} />
          <meshStandardMaterial color="#9BA782" roughness={0.86} />
        </mesh>

        {/* Soft canvas ridge seam cap running down the peak */}
        <mesh position={[0, 1.38, 0]}>
          <boxGeometry args={[0.26, 0.11, 3.14]} />
          <meshStandardMaterial color={tentSageLight} roughness={0.82} />
        </mesh>

        {/* Warm Hanging Military Camp Lantern suspended cleanly from the high tent ridge peak */}
        <group position={[0, 1.02, 0.05]}>
          {/* Hanging cord */}
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.34, 8]} />
            <meshStandardMaterial color={strapDark} roughness={0.8} />
          </mesh>
          {/* Vintage enameled olive camp lamp shade */}
          <mesh position={[0, -0.02, 0]}>
            <cylinderGeometry args={[0.16, 0.42, 0.18, 16]} />
            <meshStandardMaterial color={steelOlive} roughness={0.5} />
          </mesh>
          {/* Glowing warm bulb */}
          <mesh position={[0, -0.14, 0]}>
            <sphereGeometry args={[0.14, 14, 14]} />
            <meshBasicMaterial color="#FFF6DF" toneMapped={false} />
          </mesh>
        </group>

        {/* Subtle Stenciled Military Canvas Banner pinned neatly across the front gable peak */}
        <group position={[0, 0.94, 1.56]} rotation={[0, 0, signTilt]}>
          <mesh>
            <boxGeometry args={[2.22, 0.5, 0.06]} />
            <meshStandardMaterial color={tentSageDark} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0, 0.036]}>
            <planeGeometry args={[2.12, 0.44]} />
            <meshBasicMaterial map={marqueeTexture} toneMapped={false} />
          </mesh>
          {/* Brass canvas grommets at corners */}
          {[-0.98, 0.98].map((lx, idx) => (
            <mesh key={idx} position={[lx, 0.16, 0.042]}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshStandardMaterial color={brass} roughness={0.35} metalness={0.5} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Long Outward-Angled Guy-Ropes & Pointed Tent Stakes radiating cleanly into the meadow grass (entrance walkway & queue 100% clear!) */}
      {[
        [-1.82, 3.68, -1.45, -2.95, 0.12, -3.05],
        [-1.82, 3.68, -1.35, -3.35, 0.12, -2.45],
        [1.82, 3.68, -1.45, 3.55, 0.12, -2.05],
        [1.82, 3.68, -0.15, 3.72, 0.12, -0.15],
        [1.82, 3.68, 1.15, 3.55, 0.12, 1.85],
      ].map(([x0, y0, z0, x1, y1, z1], idx) => {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dy, dz);
        const dir = new THREE.Vector3(dx, dy, dz).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          dir,
        );
        const euler = new THREE.Euler().setFromQuaternion(quat);
        return (
          <group key={idx}>
            <mesh
              position={[(x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5]}
              rotation={[euler.x, euler.y, euler.z]}
            >
              <cylinderGeometry args={[0.018, 0.018, len, 6]} />
              <meshStandardMaterial color="#8A7658" roughness={0.85} />
            </mesh>
            {/* Pointed military wooden tent stake with rope-tie collar */}
            <group position={[x1, 0.18, z1]}>
              <mesh>
                <cylinderGeometry args={[0.055, 0.018, 0.42, 8]} />
                <meshStandardMaterial color={woodDark} roughness={0.84} />
              </mesh>
              <mesh position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.072, 0.072, 0.06, 8]} />
                <meshStandardMaterial color="#9E8866" roughness={0.82} />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* ==================== 6. SWIVEL CAMP PHOTO STOOL ==================== */}
      <group position={[0.0, 0.14, -0.52]}>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.34, 0.4, 0.08, 24]} />
          <meshStandardMaterial color="#343D56" roughness={0.35} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <cylinderGeometry args={[0.055, 0.065, 0.68, 16]} />
          <meshStandardMaterial color="#D5DCE6" roughness={0.22} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.26, 0.02, 10, 24]} />
          <meshStandardMaterial color="#D5DCE6" roughness={0.25} metalness={0.6} />
        </mesh>
        <group position={[0, 0.78, 0]} rotation={[0, stoolSpin, stoolWobble]}>
          <mesh>
            <cylinderGeometry args={[0.38, 0.36, 0.16, 28]} />
            <meshStandardMaterial color="#E65C6B" roughness={0.45} />
          </mesh>
          {[0, Math.PI * 0.5].map((ang, idx) => (
            <mesh key={idx} position={[0, 0.081, 0]} rotation={[0, ang, 0]}>
              <boxGeometry args={[0.72, 0.008, 0.036]} />
              <meshStandardMaterial color="#FFF4E4" roughness={0.5} />
            </mesh>
          ))}
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const a = (idx / 6) * Math.PI * 2;
            return (
              <mesh
                key={idx}
                position={[Math.cos(a) * 0.372, 0.0, Math.sin(a) * 0.372]}
                rotation={[0, -a, 0]}
              >
                <boxGeometry args={[0.022, 0.125, idx % 2 === 0 ? 0.09 : 0.045]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? "#FFF4E4" : "#C93D4D"}
                  roughness={0.35}
                />
              </mesh>
            );
          })}
          <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.375, 0.017, 10, 28]} />
            <meshStandardMaterial color="#FFF4E4" roughness={0.5} />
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
        {/* ---- A. TALL VINTAGE WOODEN TRIPOD (planted solidly onto wooden tent deck at local y = -1.74!) ---- */}
        <group position={[0, 0, 0.08]}>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.16, 0.14, 0.1, 14]} />
            <meshStandardMaterial color={brass} roughness={0.35} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.08, 12]} />
            <meshStandardMaterial color="#252B36" roughness={0.45} metalness={0.4} />
          </mesh>

          {[
            { angleY: 0.35, lean: 0.22 },
            { angleY: 2.45, lean: 0.22 },
            { angleY: 4.55, lean: 0.22 },
          ].map((leg, idx) => (
            <group key={idx} position={[0, 0.36, 0]} rotation={[0, leg.angleY, 0]}>
              <group rotation={[leg.lean, 0, 0]}>
                <mesh position={[0, -1.08, 0]}>
                  <boxGeometry args={[0.078, 2.18, 0.078]} />
                  <meshStandardMaterial color={woodTimber} roughness={0.62} />
                </mesh>
                <mesh position={[0, -1.24, 0]}>
                  <boxGeometry args={[0.1, 0.12, 0.1]} />
                  <meshStandardMaterial color={brass} roughness={0.32} metalness={0.52} />
                </mesh>
                <mesh position={[0, -2.14, 0]}>
                  <cylinderGeometry args={[0.048, 0.036, 0.12, 10]} />
                  <meshStandardMaterial color="#1F242E" roughness={0.55} />
                </mesh>
              </group>
            </group>
          ))}
          <mesh position={[0, -1.12, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.06, 12]} />
            <meshStandardMaterial color={brass} roughness={0.35} metalness={0.5} />
          </mesh>
          {[0.35, 2.45, 4.55].map((ang, idx) => (
            <mesh
              key={idx}
              position={[Math.sin(ang) * 0.16, -1.12, Math.cos(ang) * 0.16]}
              rotation={[0, ang, 0]}
            >
              <boxGeometry args={[0.035, 0.035, 0.34]} />
              <meshStandardMaterial color="#252B36" roughness={0.48} metalness={0.4} />
            </mesh>
          ))}
        </group>

        {/* ---- B. OLD-FASHIONED WOOD & BELLOWS STUDIO CAMERA ---- */}
        <group position={[0, 0.68, 0.02]}>
          <mesh position={[0, -0.22, -0.02]}>
            <boxGeometry args={[0.56, 0.07, 0.56]} />
            <meshStandardMaterial color={woodDark} roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.02, 0.14]}>
            <boxGeometry args={[0.56, 0.46, 0.24]} />
            <meshStandardMaterial color="#6D3F26" roughness={0.52} />
          </mesh>
          {[
            [-0.27, 0.24],
            [0.27, 0.24],
            [-0.27, -0.2],
            [0.27, -0.2],
          ].map(([bx, by], idx) => (
            <mesh key={idx} position={[bx, by, 0.14]}>
              <boxGeometry args={[0.06, 0.06, 0.26]} />
              <meshStandardMaterial color={brass} roughness={0.32} metalness={0.5} />
            </mesh>
          ))}
          <mesh position={[0.31, -0.08, 0.04]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.06, 14]} />
            <meshStandardMaterial color={brass} roughness={0.3} metalness={0.55} />
          </mesh>

          <mesh position={[0, 0.02, -0.02]}>
            <boxGeometry args={[0.46, 0.38, 0.1]} />
            <meshStandardMaterial color="#252836" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.02, -0.1]}>
            <boxGeometry args={[0.4, 0.33, 0.09]} />
            <meshStandardMaterial color="#1B1E2A" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.02, -0.17]}>
            <boxGeometry args={[0.35, 0.29, 0.08]} />
            <meshStandardMaterial color="#252836" roughness={0.78} />
          </mesh>

          <mesh position={[0, 0.02, -0.22]}>
            <boxGeometry args={[0.38, 0.34, 0.05]} />
            <meshStandardMaterial color="#6D3F26" roughness={0.52} />
          </mesh>

          <group position={[0, 0.02, -0.27]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.125, 0.14, 0.1, 20]} />
              <meshStandardMaterial color={brass} roughness={0.28} metalness={0.58} />
            </mesh>
            <mesh position={[0, 0, -0.04]}>
              <sphereGeometry args={[0.098, 16, 16]} />
              <meshStandardMaterial color="#101626" roughness={0.08} metalness={0.68} />
            </mesh>
          </group>

          <group position={[0, 0.36, -0.06]}>
            <mesh position={[0, -0.08, 0.06]}>
              <cylinderGeometry args={[0.026, 0.03, 0.2, 10]} />
              <meshStandardMaterial color={brass} roughness={0.3} metalness={0.55} />
            </mesh>
            <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.21, 0.08, 0.1, 18]} />
              <meshStandardMaterial color="#D5DDE8" roughness={0.24} metalness={0.65} />
            </mesh>
            <mesh position={[0, 0.08, -0.05]}>
              <sphereGeometry args={[0.09, 14, 14]} />
              <meshBasicMaterial
                color={flashIntensity > 0.05 ? "#FFFFFF" : "#FFF3D6"}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>

        {/* ---- C. ATTACHED RETRO COUNTDOWN TIMER DISPLAY + RED START TRIGGER BUTTON ---- */}
        <group position={[0, 0.14, -0.14]}>
          <mesh>
            <boxGeometry args={[0.64, 0.5, 0.14]} />
            <meshStandardMaterial color={steelOlive} roughness={0.48} />
          </mesh>
          {[-0.22, 0.22].map((bx, idx) => (
            <mesh key={idx} position={[bx, 0.28, 0.02]}>
              <boxGeometry args={[0.06, 0.12, 0.08]} />
              <meshStandardMaterial color={brass} roughness={0.35} metalness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 0, -0.075]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.56, 0.42]} />
            <meshBasicMaterial map={screenTexture} toneMapped={false} />
          </mesh>
        </group>

        <group position={[0, -0.22, -0.2]} rotation={[0.26, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.44, 0.13, 0.22]} />
            <meshStandardMaterial color={brass} roughness={0.35} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.072 - buttonPress * 0.03, -0.02]}>
            <cylinderGeometry args={[0.098, 0.108, 0.08, 18]} />
            <meshStandardMaterial
              color="#FF3B4F"
              emissive="#FF2A40"
              emissiveIntensity={0.5}
              roughness={0.22}
            />
          </mesh>
        </group>

        {/* ---- D. PAIRED VINTAGE FIELD PHOTO PRINTER + SYNC CABLE + EMERGING PHOTO SLOT ---- */}
        <group position={[0.31, -0.05, 0.0]}>
          <mesh position={[0, 0.34, 0.06]}>
            <boxGeometry args={[0.04, 0.36, 0.04]} />
            <meshStandardMaterial color="#1A1E28" roughness={0.7} />
          </mesh>
          <mesh position={[0.04, -0.08, 0.04]} rotation={[0, 0, 0.14]}>
            <boxGeometry args={[0.04, 0.56, 0.04]} />
            <meshStandardMaterial color="#1A1E28" roughness={0.7} />
          </mesh>
          <mesh position={[-0.04, -0.44, 0.02]}>
            <boxGeometry args={[0.18, 0.04, 0.04]} />
            <meshStandardMaterial color="#1A1E28" roughness={0.7} />
          </mesh>
        </group>

        <group position={[0, -0.78, -0.04]}>
          <mesh>
            <boxGeometry args={[0.64, 0.065, 0.46]} />
            <meshStandardMaterial color={woodTimber} roughness={0.66} />
          </mesh>
          <mesh position={[-0.31, 0, 0]}>
            <boxGeometry args={[0.04, 0.085, 0.48]} />
            <meshStandardMaterial color={brass} roughness={0.35} metalness={0.48} />
          </mesh>
          <mesh position={[0.31, 0, 0]}>
            <boxGeometry args={[0.04, 0.085, 0.48]} />
            <meshStandardMaterial color={brass} roughness={0.35} metalness={0.48} />
          </mesh>
        </group>

        <group position={[0, -0.58, -0.04]}>
          <mesh>
            <boxGeometry args={[0.6, 0.36, 0.42]} />
            <meshStandardMaterial color={steelOlive} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.2, 0.04]}>
            <boxGeometry args={[0.48, 0.05, 0.3]} />
            <meshStandardMaterial color="#B8C4D4" roughness={0.35} metalness={0.42} />
          </mesh>
          <mesh position={[-0.31, 0.02, 0]}>
            <boxGeometry args={[0.04, 0.14, 0.18]} />
            <meshStandardMaterial color={brass} roughness={0.35} metalness={0.5} />
          </mesh>
        </group>

        <group position={[0, -0.56, -0.25]}>
          <mesh>
            <boxGeometry args={[0.5, 0.14, 0.055]} />
            <meshStandardMaterial color="#B8C4D4" roughness={0.32} metalness={0.45} />
          </mesh>
          <mesh position={[0, -0.005, -0.022]}>
            <boxGeometry args={[0.38, 0.04, 0.032]} />
            <meshStandardMaterial color="#101420" roughness={0.85} />
          </mesh>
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
                      <meshStandardMaterial color="#FFFDF9" roughness={0.35} />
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

      {/* ==================== 8. CAMP TENT LANTERN & FLASH LIGHTING ==================== */}
      <pointLight position={[0, 4.35, 0.1]} intensity={2.6} distance={9} color="#FFF0D2" />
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
