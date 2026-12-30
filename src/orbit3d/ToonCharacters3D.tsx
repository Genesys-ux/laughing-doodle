import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { HairDryerBlock } from "../stage/PhotoBoothStage";
import { FeatherMesh } from "../stage/SceneProps3D";
import type { CharacterPose } from "../character/motionEngine";
import type { GeneralMood } from "../hook_v1/General25D";
import type { PranksterMode } from "../hook_v1/PranksterSoldier25D";

const INK = "#1A1526";

/**
 * Shared crisp 3-step cel-shading gradient map for stylized 3D toon materials matching our 2D palette!
 */
let cachedToonGradient: THREE.DataTexture | null = null;
export function getToonGradientMap(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  const data = new Uint8Array([
    158, 158, 158, 255,
    220, 220, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

/**
 * Draws a crisp 3D cylindrical segment between two 3D points `a` and `b`.
 */
export const Segment3D: React.FC<{
  a: [number, number, number];
  b: [number, number, number];
  radius?: number;
  color?: string;
}> = ({ a, b, radius = 0.044, color = INK }) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.max(0.001, Math.hypot(dx, dy, dz));
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const euler = new THREE.Euler().setFromQuaternion(quat);

  return (
    <mesh
      position={[(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5]}
      rotation={[euler.x, euler.y, euler.z]}
    >
      <cylinderGeometry args={[radius, radius, len, 10]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
};

/**
 * True 3D 2-bone articulated dark-ink stick limb with knee/elbow cap & optional white gloved sphere hand!
 */
export const StickLimb3D: React.FC<{
  root: [number, number, number];
  target: [number, number, number];
  bendDir: [number, number, number];
  radius?: number;
  hand?: "glove" | "pointing" | "boot" | "none";
  pointDir?: [number, number, number];
}> = ({ root, target, bendDir, radius = 0.044, hand = "none", pointDir = [0, 0, 1] }) => {
  const mid: [number, number, number] = [
    (root[0] + target[0]) * 0.5 + bendDir[0] * 0.14,
    (root[1] + target[1]) * 0.5 + bendDir[1] * 0.14,
    (root[2] + target[2]) * 0.5 + bendDir[2] * 0.14,
  ];

  const pointEuler = useMemo(() => {
    const d = new THREE.Vector3(pointDir[0], pointDir[1], pointDir[2]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    return new THREE.Euler().setFromQuaternion(q);
  }, [pointDir]);

  return (
    <group>
      <Segment3D a={root} b={mid} radius={radius} />
      <Segment3D a={mid} b={target} radius={radius} />
      {/* Smooth joint cap */}
      <mesh position={mid}>
        <sphereGeometry args={[radius * 1.05, 8, 8]} />
        <meshBasicMaterial color={INK} />
      </mesh>

      {hand === "glove" && (
        <group position={target}>
          <mesh>
            <sphereGeometry args={[0.105, 14, 14]} />
            <meshToonMaterial color="#FFFDF9" gradientMap={getToonGradientMap()} />
          </mesh>
          <mesh scale={1.2}>
            <sphereGeometry args={[0.105, 14, 14]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>
        </group>
      )}

      {hand === "pointing" && (
        <group position={target}>
          <mesh>
            <sphereGeometry args={[0.11, 14, 14]} />
            <meshToonMaterial color="#FFFDF9" gradientMap={getToonGradientMap()} />
          </mesh>
          <mesh scale={1.2}>
            <sphereGeometry args={[0.11, 14, 14]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>
          {/* Extended 3D white-gloved pointing index finger! */}
          <group rotation={[pointEuler.x, pointEuler.y, pointEuler.z]}>
            <mesh position={[0, 0.15, 0]}>
              <capsuleGeometry args={[0.042, 0.16, 6, 10]} />
              <meshToonMaterial color="#FFFDF9" gradientMap={getToonGradientMap()} />
            </mesh>
            <mesh position={[0, 0.15, 0]} scale={[1.28, 1.12, 1.28]}>
              <capsuleGeometry args={[0.042, 0.16, 6, 10]} />
              <meshBasicMaterial color={INK} side={THREE.BackSide} />
            </mesh>
          </group>
        </group>
      )}

      {hand === "boot" && (
        <mesh position={[target[0], target[1] + 0.03, target[2] + 0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.055, 0.11, 6, 10]} />
          <meshBasicMaterial color={INK} />
        </mesh>
      )}
    </group>
  );
};

/**
 * Shared 3D Ground Contact Shadow Disc.
 */
export const GroundShadow3D: React.FC<{ radius?: number; opacity?: number }> = ({
  radius = 0.62,
  opacity = 0.36,
}) => (
  <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
    <circleGeometry args={[radius, 20]} />
    <meshBasicMaterial color="#162218" transparent opacity={opacity} depthWrite={false} />
  </mesh>
);

/**
 * Real 3D Peaked Military Officer Cap (looks volumetric & iconic from front, 3/4, profile & 180° rear!)
 */
export const OfficerCap3D: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  crownColor?: string;
  bandStripeColor?: string;
  goldVisorTrim?: boolean;
}> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  crownColor = "#4D6D45",
  bandStripeColor,
  goldVisorTrim = false,
}) => {
  const grad = getToonGradientMap();
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Flared 3D Olive Crown */}
      <mesh position={[0, 0.16, -0.02]}>
        <cylinderGeometry args={[0.48, 0.39, 0.24, 22]} />
        <meshToonMaterial color={crownColor} gradientMap={grad} />
      </mesh>
      <mesh position={[0, 0.16, -0.02]} scale={[1.07, 1.12, 1.07]}>
        <cylinderGeometry args={[0.48, 0.39, 0.24, 22]} />
        <meshBasicMaterial color={INK} side={THREE.BackSide} />
      </mesh>
      {/* Rounded dome cap top */}
      <mesh position={[0, 0.26, -0.02]} scale={[1, 0.25, 1]}>
        <sphereGeometry args={[0.48, 22, 12]} />
        <meshToonMaterial color={crownColor} gradientMap={grad} />
      </mesh>

      {/* Dark Structured 360° Hatband */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.405, 0.405, 0.12, 22]} />
        <meshToonMaterial color="#1F2622" gradientMap={grad} />
      </mesh>
      {bandStripeColor && (
        <mesh position={[0, 0.055, 0]}>
          <cylinderGeometry args={[0.412, 0.412, 0.04, 22]} />
          <meshBasicMaterial color={bandStripeColor} />
        </mesh>
      )}

      {/* Braided Gold Chinstrap Cord wrapping across front above visor */}
      <mesh position={[0, 0.005, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.385, 0.022, 8, 24, Math.PI]} />
        <meshStandardMaterial color="#F5C449" roughness={0.3} metalness={0.45} />
      </mesh>

      {/* Front Gleaming Gold Star Crest Badge */}
      <group position={[0, 0.17, 0.425]} rotation={[-0.18, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.095, 0.095, 0.024, 16]} />
          <meshBasicMaterial color="#181F1A" />
        </mesh>
        <mesh position={[0, 0, 0.015]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.068, 0.068, 0.02, 5]} />
          <meshStandardMaterial color="#FFE26A" roughness={0.25} metalness={0.5} />
        </mesh>
      </group>

      {/* Ultra-Glossy Protruding Black Patent Visor Brim (+Z front!) */}
      <group position={[0, -0.02, 0.28]} rotation={[0.26, 0, 0]}>
        <mesh scale={[1.04, 0.16, 0.85]}>
          <sphereGeometry args={[0.37, 20, 12]} />
          <meshStandardMaterial color="#181624" roughness={0.14} metalness={0.45} />
        </mesh>
        {goldVisorTrim && (
          <mesh position={[0, 0.02, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.28, 0.018, 8, 20, Math.PI]} />
            <meshStandardMaterial color="#F5C449" roughness={0.28} metalness={0.5} />
          </mesh>
        )}
      </group>
    </group>
  );
};

/**
 * Real 3D Volumetric Bean Military Torso (full 360° tunic, belt, buckle, epaulets, medals, tie, back seam!).
 */
const MilitaryBeanTorso3D: React.FC<{
  tunicColor?: string;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  isGeneral?: boolean;
  incriminatingPocketFeather?: boolean;
  sec?: number;
}> = ({
  tunicColor = "#4D6D45",
  scaleX = 0.46,
  scaleY = 0.62,
  scaleZ = 0.39,
  isGeneral = false,
  incriminatingPocketFeather = false,
  sec = 0,
}) => {
  const grad = getToonGradientMap();
  return (
    <group>
      {/* Main 3D Sculpted Bean Capsule Tunic + Bold 360° Comic Outline Shell */}
      <mesh scale={[scaleX, scaleY, scaleZ]}>
        <sphereGeometry args={[1, 26, 22]} />
        <meshToonMaterial color={tunicColor} gradientMap={grad} />
      </mesh>
      <mesh scale={[scaleX * 1.075, scaleY * 1.06, scaleZ * 1.075]}>
        <sphereGeometry args={[1, 26, 22]} />
        <meshBasicMaterial color={INK} side={THREE.BackSide} />
      </mesh>

      {/* 360° Wrapped Polished Brown Leather Waist Belt + Gleaming Front Brass Buckle */}
      <mesh position={[0, -0.14 * scaleY, 0]} scale={[scaleX * 1.048, 1, scaleZ * 1.048]}>
        <cylinderGeometry args={[1.01, 1.01, 0.135, 28]} />
        <meshToonMaterial color={isGeneral ? "#2C1B14" : "#462C22"} gradientMap={grad} />
      </mesh>
      <mesh position={[0, -0.14 * scaleY, scaleZ * 1.055]}>
        <boxGeometry args={[0.17, 0.145, 0.06]} />
        <meshStandardMaterial color="#F5C449" roughness={0.25} metalness={0.55} />
      </mesh>
      <mesh position={[0, -0.14 * scaleY, scaleZ * 1.09]}>
        <boxGeometry args={[0.09, 0.08, 0.02]} />
        <meshBasicMaterial color="#2C1B14" />
      </mesh>

      {/* General Diagonal Sam Browne Leather Cross-Belt (wraps 360° front & back!) */}
      {isGeneral && (
        <mesh
          position={[0, 0.12 * scaleY, 0]}
          rotation={[0, 0, -0.68]}
          scale={[scaleX * 0.94, 0.94, scaleZ * 1.02]}
        >
          <torusGeometry args={[0.76, 0.055, 8, 28]} />
          <meshToonMaterial color="#2C1B14" gradientMap={grad} />
        </mesh>
      )}

      {/* Front Ivory Dress Shirt V + Dark Tie */}
      <mesh position={[0, 0.56 * scaleY, scaleZ * 0.72]} rotation={[-0.42, 0, 0]}>
        <boxGeometry args={[0.24, 0.28, 0.08]} />
        <meshToonMaterial color="#F8F1E1" gradientMap={grad} />
      </mesh>
      <mesh position={[0, 0.5 * scaleY, scaleZ * 0.78]} rotation={[-0.38, 0, 0]}>
        <boxGeometry args={[0.065, 0.25, 0.05]} />
        <meshBasicMaterial color="#1E281C" />
      </mesh>

      {/* Glossy Brass Front Buttons */}
      {(isGeneral ? [-0.07, 0.07] : [0]).map((bx, cIdx) =>
        [0.24, 0.04, -0.36, -0.54].map((by, rIdx) => (
          <mesh
            key={`${cIdx}-${rIdx}`}
            position={[bx, by * scaleY, scaleZ * (by < -0.3 ? 0.88 : 0.96)]}
          >
            <sphereGeometry args={[0.028, 10, 10]} />
            <meshStandardMaterial color="#FFE06E" roughness={0.25} metalness={0.5} />
          </mesh>
        )),
      )}

      {/* Colorful Service Medal Ribbon Rack + Gold Star Medal on Front-Left Chest */}
      <group position={[0.19, 0.26 * scaleY, scaleZ * 0.86]} rotation={[-0.18, 0.32, 0]}>
        {[
          { x: -0.065, col: "#E04556" },
          { x: 0.0, col: "#FFD55A" },
          { x: 0.065, col: "#2C6EE8" },
        ].map((r, i) => (
          <mesh key={i} position={[r.x, 0.03, 0]}>
            <boxGeometry args={[0.062, 0.048, 0.032]} />
            <meshBasicMaterial color={r.col} />
          </mesh>
        ))}
        {[
          { x: -0.065, col: "#2E9E6E" },
          { x: 0.0, col: "#FFF7E6" },
          { x: 0.065, col: "#D94052" },
        ].map((r, i) => (
          <mesh key={`b-${i}`} position={[r.x, -0.02, 0]}>
            <boxGeometry args={[0.062, 0.048, 0.032]} />
            <meshBasicMaterial color={r.col} />
          </mesh>
        ))}
        {/* Dangling Gold Star Medal */}
        <mesh position={[-0.03, -0.095, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.044, 0.044, 0.02, 5]} />
          <meshStandardMaterial color="#FFE06E" roughness={0.25} metalness={0.55} />
        </mesh>
        <mesh position={[0.055, -0.09, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.038, 0.038, 0.02, 12]} />
          <meshStandardMaterial color="#F5C449" roughness={0.25} metalness={0.55} />
        </mesh>
      </group>

      {/* Gold-Trimmed 3D Shoulder Epaulets (+ Hanging Gold Bullion Tassels on the General!) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          position={[side * scaleX * 0.72, 0.68 * scaleY, 0]}
          rotation={[0, 0, side * -0.42]}
        >
          <mesh>
            <boxGeometry args={[0.24, 0.06, 0.15]} />
            <meshStandardMaterial
              color={isGeneral ? "#F5C449" : "#344D2F"}
              roughness={0.32}
              metalness={isGeneral ? 0.5 : 0.15}
            />
          </mesh>
          <mesh scale={[1.14, 1.35, 1.18]}>
            <boxGeometry args={[0.24, 0.06, 0.15]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>
          {isGeneral && (
            <group position={[side * 0.11, -0.08, 0]} rotation={[0, 0, Math.sin(sec * 11) * 0.08 * side]}>
              {[-0.045, 0, 0.045].map((tz, ti) => (
                <mesh key={ti} position={[0, -0.05, tz]}>
                  <cylinderGeometry args={[0.018, 0.02, 0.16, 6]} />
                  <meshStandardMaterial color="#FFE26A" roughness={0.3} metalness={0.5} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      ))}

      {/* Back Coat Center Seam Detail (gives rear 180° orbit rich visual finish!) */}
      <mesh position={[0, 0.0, -scaleZ * 0.96]}>
        <boxGeometry args={[0.032, scaleY * 1.35, 0.025]} />
        <meshBasicMaterial color="#1F2E1C" />
      </mesh>

      {/* Prankster's Incriminating White Feather Sticking Out of Chest Pocket! */}
      {incriminatingPocketFeather && (
        <FeatherMesh
          position={[-0.22, 0.24 * scaleY, scaleZ * 0.92]}
          rotation={[0.25, -0.35, 0.52 + Math.sin(sec * 16) * 0.08]}
          scale={0.85}
        />
      )}
    </group>
  );
};

/**
 * Renders a dynamic 2D Cartoon Face Canvas wrapped onto the FRONT (+Z) hemisphere of a 3D head sphere!
 * Note: In Three.js SphereGeometry, phi=PI/2 already points directly toward +Z (x=-cos(phi), z=sin(phi)),
 * so rotation=[0,0,0] centers the face directly on +Z behind the 3D nose/mustache with left-to-right U!
 */
const CurvedFacePatch3D: React.FC<{
  texture: THREE.CanvasTexture;
  rx: number;
  ry: number;
  rz: number;
}> = ({ texture, rx, ry, rz }) => (
  <mesh scale={[rx * 1.032, ry * 1.032, rz * 1.032]} rotation={[0, 0, 0]} renderOrder={2}>
    <sphereGeometry args={[1, 22, 16, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.2, Math.PI * 0.62]} />
    <meshBasicMaterial map={texture} transparent alphaTest={0.02} toneMapped={false} depthWrite={false} />
  </mesh>
);

// ==================== 1. TRUE 3D VOLUMETRIC PIP (`PipToon3D`) ====================
export type PipToon3DProps = {
  position: [number, number, number];
  /** World Y yaw rotation in radians (0 = facing +Z toward front/camera, +PI/2 = facing +X right, -PI/2 = facing -X left) */
  rotationY?: number;
  pose: CharacterPose;
  fluIntensity?: number;
  runnyDrop?: number;
  sweatDrop?: number;
  tissueAlpha?: number;
  /** Optional 3D world-space hairdryer sweep aim angle when standing on stool */
  dryerWorldAim?: number;
  sec: number;
};

export const PipToon3D: React.FC<PipToon3DProps> = ({
  position,
  rotationY = 0,
  pose,
  fluIntensity = 0.6,
  runnyDrop = 0,
  sweatDrop = 0,
  tissueAlpha = 0,
  sec,
}) => {
  const grad = getToonGradientMap();

  // Live dynamic face texture for Pip's 3D head front hemisphere
  const { canvas, ctx, tex } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const context = c.getContext("2d");
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, ctx: context, tex: texture };
  }, []);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle blush & strain flush
    const flush = Math.max(pose.blush * 0.6, pose.faceFlush * 0.85, fluIntensity * 0.38);
    if (flush > 0.04) {
      ctx.fillStyle = `rgba(255, 118, 140, ${0.42 * flush})`;
      ctx.beginPath();
      ctx.ellipse(76, 152, 26, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(180, 152, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyes (squeezed, crossed, blinking, or wide glossy cartoon eyes!)
    for (const side of [-1, 1] as const) {
      const ex = 128 + side * 42;
      const ey = 112;
      if (pose.eyesSqueezed > 0.5) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(ex - side * 18, ey - 14);
        ctx.lineTo(ex + side * 14, ey);
        ctx.lineTo(ex - side * 18, ey + 14);
        ctx.stroke();
      } else if (pose.blink > 0.7) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ex - 16, ey + 2);
        ctx.quadraticCurveTo(ex, ey + 10, ex + 16, ey + 2);
        ctx.stroke();
      } else {
        const crossShift = pose.eyesCrossed > 0.2 ? -side * 10 * pose.eyesCrossed : 0;
        const gx = pose.gaze.x * 8 + crossShift;
        const gy = pose.gaze.y * 6;
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(ex + gx, ey + gy, 17, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        // Specular catchlights
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.ellipse(ex + gx - 5, ey + gy - 7, 6, 7, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + gx + 5, ey + gy + 6, 3, 0, Math.PI * 2);
        ctx.fill();
        // Watery flu tear rim under eyes!
        if (fluIntensity > 0.2) {
          ctx.fillStyle = `rgba(165, 232, 255, ${0.72 * fluIntensity})`;
          ctx.beginPath();
          ctx.ellipse(ex, ey + 18, 17, 7, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Dynamic expressive eyebrows
      const by = ey - 32 - pose.browRaise * 10;
      const tilt = pose.browTilt * 10 * side;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - 18, by - tilt * 0.5);
      ctx.quadraticCurveTo(ex, by - 5, ex + 18, by + tilt * 0.5);
      ctx.stroke();
    }

    // Expressive Mouth (sneeze/surprise O, sneaky grin, serious, or happy smile!)
    const my = 168;
    if (pose.mouthOpen > 0.25 || pose.expression === "sneeze" || pose.expression === "surprised") {
      const mrx = 22 + pose.mouthOpen * 12;
      const mry = 14 + pose.mouthOpen * 18;
      ctx.fillStyle = "#572235";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(128, my, mrx, mry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F06E85";
      ctx.beginPath();
      ctx.ellipse(128, my + mry * 0.45, mrx * 0.65, mry * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pose.expression === "sneaky_grin") {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(96, my + 2);
      ctx.quadraticCurveTo(132, my + 22, 166, my - 10);
      ctx.stroke();
    } else {
      const smileCurve = pose.mouthSmile * 18;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(104, my);
      ctx.quadraticCurveTo(128, my + smileCurve, 152, my);
      ctx.stroke();
    }

    // Nervous temple sweat drop
    if (sweatDrop > 0.1) {
      ctx.fillStyle = "#8CE0FF";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(46, 68);
      ctx.quadraticCurveTo(58, 92, 46, 100);
      ctx.quadraticCurveTo(34, 92, 46, 68);
      ctx.fill();
      ctx.stroke();
    }

    tex.needsUpdate = true;
  }

  // Convert 2D logical pose cues cleanly into true 3D volumetric articulation!
  const pxScale = 0.0029;
  const seated = pose.seated;
  const hipY = 0.86 + seated * 0.16 - pose.hipOffset.y * 0.0018;
  const torsoLeanZ = -pose.torsoLean * 0.72;
  const headSwellScale = 1 + pose.headSwell * 0.34;
  const facingYaw = rotationY + pose.facing * 0.55;

  // 3D Hand targets in Pip's local space (relative to torso center y = hipY + 0.58)
  const shoulderY = hipY + 0.92;
  const lHand: [number, number, number] = [
    Math.max(-0.92, Math.min(0.65, pose.leftHand.x * pxScale)),
    shoulderY - pose.leftHand.y * pxScale,
    pose.handsInFrontOfHead ? 0.44 : 0.24,
  ];
  const rHand: [number, number, number] = [
    Math.max(-0.65, Math.min(0.92, pose.rightHand.x * pxScale)),
    shoulderY - pose.rightHand.y * pxScale,
    pose.handsInFrontOfHead ? 0.46 : 0.24,
  ];

  // 3D Foot targets (seated cleanly over front edge of red swivel stool vs striding on floor!)
  const lFoot: [number, number, number] = seated > 0.5
    ? [-0.2, 0.34, 0.24]
    : [-0.2 + (pose.leftFoot.x + 48) * 0.0018, Math.max(0.02, -pose.leftFoot.y * 0.0024), (pose.leftFoot.x + 48) * 0.0015];
  const rFoot: [number, number, number] = seated > 0.5
    ? [0.2, 0.34, 0.24]
    : [0.2 + (pose.rightFoot.x - 48) * 0.0018, Math.max(0.02, -pose.rightFoot.y * 0.0024), -(pose.rightFoot.x - 48) * 0.0015];

  const dryerInLeft = pose.heldProp === "hair_dryer" && pose.facing < 0;
  const dryerHand = dryerInLeft ? lHand : rHand;

  return (
    <group position={position} rotation={[0, facingYaw, 0]}>
      <GroundShadow3D radius={0.62} opacity={seated > 0.5 ? 0.18 : 0.38} />

      {/* 3D Articulated Stick Legs & Boots */}
      <StickLimb3D
        root={[-0.2, hipY, 0.02]}
        target={lFoot}
        bendDir={[0, 0.15, seated > 0.5 ? 1.4 : 0.7]}
        hand="boot"
      />
      <StickLimb3D
        root={[0.2, hipY, 0.02]}
        target={rFoot}
        bendDir={[0, 0.15, seated > 0.5 ? 1.4 : 0.7]}
        hand="boot"
      />

      {/* Articulated Upper Body (Torso + Head + Officer Cap) */}
      <group position={[0, hipY + 0.54, 0]} rotation={[0, 0, torsoLeanZ]}>
        <MilitaryBeanTorso3D tunicColor="#4D6D45" sec={sec} />

        {/* 3D Porcelain Oval Head + Sculpted Beard + Red Flu Nose + Peaked Military Cap! */}
        <group
          position={[pose.headOffsetX * 0.0016, 0.96 - pose.headBobY * 0.0018, 0.02]}
          rotation={[0, 0, -pose.headTilt * 0.75]}
          scale={headSwellScale}
        >
          {/* Main 3D White Potato Head + Bold Comic Outline */}
          <mesh scale={[0.42, 0.45, 0.4]}>
            <sphereGeometry args={[1, 24, 20]} />
            <meshToonMaterial color="#FFFDF9" gradientMap={grad} />
          </mesh>
          <mesh scale={[0.455, 0.485, 0.435]}>
            <sphereGeometry args={[1, 24, 20]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>

          {/* Expressive Dynamic Cartoon Eyes/Brows/Mouth on Front Hemisphere */}
          <CurvedFacePatch3D texture={tex} rx={0.42} ry={0.45} rz={0.4} />

          {/* Real 3D Sculpted Dark-Brown Soldier Beard hugging Lower Jaw & Chin (360° solid!) */}
          <mesh position={[0, -0.2, -0.028]} scale={[0.432, 0.275, 0.398]}>
            <sphereGeometry args={[1, 22, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]} />
            <meshToonMaterial color="#3A261E" gradientMap={grad} />
          </mesh>
          <mesh position={[0, -0.2, -0.028]} scale={[0.464, 0.305, 0.428]}>
            <sphereGeometry args={[1, 22, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>
          {/* 3D Sculpted Mustache */}
          <mesh position={[0, -0.075, 0.395]} scale={[1.28, 0.4, 0.55]}>
            <sphereGeometry args={[0.105, 14, 10]} />
            <meshToonMaterial color="#3A261E" gradientMap={grad} />
          </mesh>

          {/* Real 3D Short Sculpted Military Hair covering Crown & Back Nape (visible on 180° rear orbit!) */}
          <mesh position={[0, 0.06, -0.055]} scale={[0.432, 0.415, 0.415]}>
            <sphereGeometry args={[1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
            <meshToonMaterial color="#3A261E" gradientMap={grad} />
          </mesh>

          {/* Real 3D Protruding Glossy Red Flu Nose + Optional Runny Sniffle Droplet! */}
          {fluIntensity > 0.05 && (
            <group position={[0, -0.025, 0.405]}>
              <mesh scale={[1.15, 0.9, 0.9]}>
                <sphereGeometry args={[0.068 * (0.75 + 0.3 * fluIntensity), 14, 14]} />
                <meshToonMaterial color="#FF526B" gradientMap={grad} />
              </mesh>
              <mesh scale={[1.34, 1.08, 1.08]}>
                <sphereGeometry args={[0.068 * (0.75 + 0.3 * fluIntensity), 14, 14]} />
                <meshBasicMaterial color={INK} side={THREE.BackSide} />
              </mesh>
              {runnyDrop > 0.06 && (
                <mesh position={[0.025, -0.065 * runnyDrop, 0.03]} scale={[0.55, 1.15, 0.55]}>
                  <sphereGeometry args={[0.04 * runnyDrop, 10, 10]} />
                  <meshBasicMaterial color="#B8F0FF" />
                </mesh>
              )}
            </group>
          )}

          {/* Real 3D Peaked Military Officer Cap (tilts, pops up, or flies off on mega-sneeze!) */}
          {pose.hatOnHeadAlpha > 0.08 && (
            <OfficerCap3D
              position={[
                pose.hatOffsetX * 0.003,
                0.35 - pose.hatOffsetY * 0.0035,
                0.02,
              ]}
              rotation={[0.04, 0, -pose.hatTilt]}
              scale={1.04}
              crownColor="#4D6D45"
            />
          )}
        </group>
      </group>

      {/* 3D Articulated Stick Arms & White Gloved Sphere Hands */}
      <StickLimb3D
        root={[-0.44, shoulderY, 0.02]}
        target={lHand}
        bendDir={[-0.6, -0.3, -0.25]}
        hand="glove"
      />
      <StickLimb3D
        root={[0.44, shoulderY, 0.02]}
        target={rHand}
        bendDir={[0.6, -0.3, -0.25]}
        hand="glove"
      />

      {/* Real 3D Handheld Props gripped cleanly in Pip's 3D gloved hands! */}
      {tissueAlpha > 0.05 && (
        <mesh position={[rHand[0] - 0.05, rHand[1] + 0.04, rHand[2] + 0.08]} scale={tissueAlpha}>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshToonMaterial color="#FFFFFF" gradientMap={grad} />
        </mesh>
      )}

      {pose.heldProp === "hair_dryer" && (
        <group
          position={[dryerHand[0], dryerHand[1] + 0.06, dryerHand[2] + 0.08]}
          rotation={[0, dryerInLeft ? Math.PI : 0, -pose.propAimAngle]}
        >
          <HairDryerBlock scale={1.15} />
        </group>
      )}

      {pose.heldProp === "feather" && (
        <FeatherMesh
          position={[rHand[0] - 0.06, rHand[1] + 0.14, rHand[2] + 0.1]}
          rotation={[0.2, 0.4, 0.8 + pose.propMotion * 0.25]}
          scale={0.95}
        />
      )}

      {(pose.heldProp === "photo_perfect" || pose.heldProp === "photo_bad") && (
        <group
          position={[
            (lHand[0] + rHand[0]) * 0.5,
            (lHand[1] + rHand[1]) * 0.5 + 0.04,
            Math.max(lHand[2], rHand[2]) + 0.06,
          ]}
          rotation={[0, 0, pose.propMotion * 0.08]}
        >
          <mesh>
            <boxGeometry args={[0.38, 0.46, 0.024]} />
            <meshBasicMaterial color="#FFFDF9" />
          </mesh>
          <mesh position={[0, 0.04, 0.015]}>
            <planeGeometry args={[0.32, 0.32]} />
            <meshBasicMaterial
              color={pose.heldProp === "photo_perfect" ? "#5BA4B5" : "#4E899B"}
            />
          </mesh>
          <mesh position={[0, -0.17, 0.015]}>
            <planeGeometry args={[0.26, 0.045]} />
            <meshBasicMaterial
              color={pose.heldProp === "photo_perfect" ? "#2E9E6E" : "#D94052"}
            />
          </mesh>
        </group>
      )}

      {/* Detached 3D Fallen Officer Cap resting visibly on booth deck after Mega-Sneeze! */}
      {pose.detachedHat && (
        <OfficerCap3D
          position={[-0.72, 0.16, 0.28]}
          rotation={[0.22, 0.4, -0.24]}
          scale={0.96}
          crownColor="#4D6D45"
        />
      )}
    </group>
  );
};

// ==================== 2. TRUE 3D VOLUMETRIC RUTHLESS GENERAL (`GeneralToon3D`) ====================
export type GeneralToon3DProps = {
  position: [number, number, number];
  /** World Y yaw rotation in radians (0 = +Z front, +PI/2 = +X right, -PI/2 = -X left) */
  rotationY?: number;
  stridePhase?: number;
  walkAmount?: number;
  slamAmount?: number;
  talkOpen?: number;
  fury?: number;
  mood?: GeneralMood;
  blink?: number;
  headNod?: number;
  sec: number;
};

export const GeneralToon3D: React.FC<GeneralToon3DProps> = ({
  position,
  rotationY = 0,
  stridePhase = 0,
  walkAmount = 0,
  slamAmount = 0,
  talkOpen = 0,
  fury = 0.9,
  mood = "furious",
  blink = 0,
  headNod = 0,
  sec,
}) => {
  const grad = getToonGradientMap();

  const { canvas, ctx, tex } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const context = c.getContext("2d");
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, ctx: context, tex: texture };
  }, []);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Brooding shadow band cast by oversized General visor across upper brow!
    const sh = ctx.createLinearGradient(0, 20, 0, 130);
    sh.addColorStop(0, "rgba(18, 16, 34, 0.72)");
    sh.addColorStop(0.65, "rgba(22, 20, 42, 0.36)");
    sh.addColorStop(1, "rgba(22, 20, 42, 0)");
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, 256, 135);

    if (fury > 0.35) {
      // Soft radial angry flush (no hard rectangle edges!) + popping crimson anger cross-vein!
      const fg = ctx.createRadialGradient(128, 124, 14, 128, 124, 108);
      fg.addColorStop(0, `rgba(255, 88, 106, ${0.32 * fury})`);
      fg.addColorStop(0.68, `rgba(255, 88, 106, ${0.18 * fury})`);
      fg.addColorStop(1, "rgba(255, 88, 106, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(128, 124, 108, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#D9324B";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      for (const [dx, dy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(54 + dx * 12, 86 + dy * 4);
        ctx.quadraticCurveTo(54 + dx * 4, 86 + dy * 4, 54 + dx * 4, 86 + dy * 12);
        ctx.stroke();
      }
    }

    // Eyes & Heavy Furrowed Brows
    for (const side of [-1, 1] as const) {
      const ex = 128 + side * 44;
      const ey = 112;
      if (blink > 0.65) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ex - 18, ey + 2);
        ctx.lineTo(ex + 18, ey + 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 17, mood === "inspect_blink" ? 21 : 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(ex - 5, ey - 4, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Thick heavy dark eyebrows
      ctx.strokeStyle = "#201E28";
      ctx.lineWidth = 14;
      ctx.lineCap = "butt";
      ctx.beginPath();
      const outY = mood === "inspect_blink" ? ey - 32 : mood === "approving_nod" ? ey - 26 : ey - 24;
      const inY = mood === "inspect_blink" ? ey - 28 : mood === "approving_nod" ? ey - 22 : ey - 8;
      ctx.moveTo(ex + side * 24, outY);
      ctx.lineTo(ex - side * 24, inY);
      ctx.stroke();
    }

    // Roaring Barking Mouth / Stern Approving Line
    const my = 178;
    if (mood !== "furious" && talkOpen < 0.08) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(96, my);
      ctx.quadraticCurveTo(128, my + (mood === "approving_nod" ? 10 : -4), 160, my);
      ctx.stroke();
    } else {
      const openH = 14 + talkOpen * 32;
      ctx.fillStyle = "#4A1828";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(128, my, 34, openH * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(102, my - openH * 0.55, 52, 11);
    }

    tex.needsUpdate = true;
  }

  const strideSin = Math.sin(stridePhase) * walkAmount;
  const strideCos = Math.cos(stridePhase) * walkAmount;
  const bounce = Math.abs(strideSin) * 0.07;

  const lFoot: [number, number, number] = [-0.22, 0.02 + Math.max(0, strideSin) * 0.2, -strideCos * 0.36];
  const rFoot: [number, number, number] = [0.22, 0.02 + Math.max(0, -strideSin) * 0.2, strideCos * 0.36 + slamAmount * 0.16];

  const isInspect = mood === "inspect_blink" || mood === "approving_nod";
  const lHand: [number, number, number] = isInspect
    ? [-0.56, 1.38, 0.14]
    : [-0.62, 1.56 + Math.sin(sec * 10) * 0.08, 0.24];
  const rHand: [number, number, number] = isInspect
    ? [0.56, 1.38, 0.14]
    : [0.32, 1.72 + slamAmount * 0.14, 0.48 + slamAmount * 0.44];

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={1.16}>
      <GroundShadow3D radius={0.74} opacity={0.42} />

      <StickLimb3D root={[-0.22, 0.88 + bounce, 0]} target={lFoot} bendDir={[0, 0.1, 0.7]} radius={0.052} hand="boot" />
      <StickLimb3D root={[0.22, 0.88 + bounce, 0]} target={rFoot} bendDir={[0, 0.1, 0.7]} radius={0.052} hand="boot" />

      {/* Broad Imposing Barrel Commander Torso + Head */}
      <group position={[0, 1.44 + bounce, 0]} rotation={[slamAmount * 0.14 + (mood === "inspect_blink" ? 0.12 : 0), 0, 0]}>
        <MilitaryBeanTorso3D
          tunicColor="#2F4429"
          scaleX={0.54}
          scaleY={0.66}
          scaleZ={0.45}
          isGeneral={true}
          sec={sec}
        />

        {/* 3D Square-Jawed General Head + Oversized Peaked Commander Cap */}
        <group position={[0, 1.02, 0.04]} rotation={[headNod, 0, 0]}>
          <mesh scale={[0.45, 0.46, 0.43]}>
            <sphereGeometry args={[1, 24, 20]} />
            <meshToonMaterial color="#FFFDF9" gradientMap={grad} />
          </mesh>
          <mesh scale={[0.485, 0.495, 0.465]}>
            <sphereGeometry args={[1, 24, 20]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>

          <CurvedFacePatch3D texture={tex} rx={0.45} ry={0.46} rz={0.43} />

          {/* Thick Bristling 3D General Command Mustache */}
          <mesh position={[0, -0.065, 0.435]} scale={[1.85, 0.54, 0.65]}>
            <sphereGeometry args={[0.118, 14, 10]} />
            <meshToonMaterial color="#282630" gradientMap={grad} />
          </mesh>
          <mesh position={[0, -0.065, 0.435]} scale={[2.02, 0.66, 0.76]}>
            <sphereGeometry args={[0.118, 14, 10]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>

          {/* Back hair shave */}
          <mesh position={[0, 0.065, -0.06]} scale={[0.462, 0.43, 0.44]}>
            <sphereGeometry args={[1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshToonMaterial color="#282630" gradientMap={grad} />
          </mesh>

          {/* Oversized High-Peak Commander Officer Cap! */}
          <OfficerCap3D
            position={[0, 0.36, 0.04]}
            rotation={[0.08, 0, 0]}
            scale={1.26}
            crownColor="#2F4429"
            bandStripeColor="#B8293D"
            goldVisorTrim={true}
          />
        </group>
      </group>

      {/* Left Arm + 3D Leather & Brass Riding Crop */}
      <StickLimb3D root={[-0.52, 1.82 + bounce, 0]} target={lHand} bendDir={[-0.6, -0.3, -0.25]} radius={0.05} hand="glove" />
      <group position={lHand} rotation={[0.45 - slamAmount * 0.35, 0.25, 0.45]}>
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.018, 0.026, 0.85, 8]} />
          <meshStandardMaterial color="#4A2C20" roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <sphereGeometry args={[0.036, 10, 10]} />
          <meshStandardMaterial color="#F5C449" roughness={0.3} metalness={0.55} />
        </mesh>
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[0.07, 0.14, 0.025]} />
          <meshBasicMaterial color="#24150F" />
        </mesh>
      </group>

      {/* Right Arm: Aggressive 3D Pointing Gloved Hand + Comic 3D Impact Sparks! */}
      <StickLimb3D
        root={[0.52, 1.82 + bounce, 0]}
        target={rHand}
        bendDir={[0.6, -0.25, -0.2]}
        radius={0.05}
        hand={isInspect ? "glove" : "pointing"}
        pointDir={[0, -0.1, 1]}
      />
      {!isInspect && slamAmount > 0.55 && (
        <group position={[rHand[0], rHand[1] + 0.02, rHand[2] + 0.34]}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.06]}
                rotation={[0, 0, a]}
              >
                <boxGeometry args={[0.18, 0.032, 0.032]} />
                <meshBasicMaterial color={i % 2 === 0 ? "#FFE270" : "#FF5A6B"} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};

// ==================== 3. TRUE 3D VOLUMETRIC PRANKSTER SOLDIER (`PranksterToon3D`) ====================
export type PranksterToon3DProps = {
  position: [number, number, number];
  rotationY?: number;
  mode: PranksterMode;
  modeProgress: number;
  incriminatingFeathers?: boolean;
  sec: number;
};

export const PranksterToon3D: React.FC<PranksterToon3DProps> = ({
  position,
  rotationY = 0,
  mode,
  modeProgress,
  incriminatingFeathers = false,
  sec,
}) => {
  const grad = getToonGradientMap();

  const { canvas, ctx, tex } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const context = c.getContext("2d");
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, ctx: context, tex: texture };
  }, []);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  const isBusted = mode === "busted_shock";
  const isTerrified = mode === "terrified_line";
  const isBlowing = mode === "blow_feather" && modeProgress > 0.25;

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Cheek blush (intensifies when puffing cheeks to blow!)
    ctx.fillStyle = `rgba(255, 138, 158, ${isBlowing ? 0.56 : 0.28})`;
    ctx.beginPath();
    ctx.ellipse(72, 152, isBlowing ? 32 : 22, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(184, 152, isBlowing ? 32 : 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    const shiftyX =
      mode === "sneak_glance" ? (modeProgress < 0.45 ? -10 : 10) : 0;
    for (const side of [-1, 1] as const) {
      const ex = 128 + side * 40;
      const ey = 112;
      if (isBusted) {
        // Huge white shocked cartoon eyes with trembling pinprick pupils!
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 24, 28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + Math.sin(sec * 42 + side) * 3, ey, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(ex + shiftyX, ey, 16, isTerrified ? 22 : 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(ex + shiftyX - 4, ey - 5, 5, 0, Math.PI * 2);
        ctx.fill();
        // Sly mischievous half-lids!
        if (!isTerrified) {
          ctx.fillStyle = "#FFFDF9";
          ctx.fillRect(ex - 20, ey - 24, 40, 14);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(ex - 19, ey - 10 + side * 4);
          ctx.lineTo(ex + 19, ey - 10 - side * 4);
          ctx.stroke();
        }
      }

      // Sly asymmetrical mischievous brows (or sky-high panic brows!)
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      const by = ey - 30 - (isBusted ? 18 : side === 1 ? 5 : 0);
      const tilt = isBusted ? -10 * side : isTerrified ? -7 * side : 9 * side;
      ctx.beginPath();
      ctx.moveTo(ex - 18, by - tilt * 0.5);
      ctx.lineTo(ex + 18, by + tilt * 0.5);
      ctx.stroke();
    }

    // Mouth: Busted huge O-jaw-drop / Pursed blow O / Wicked toothy smirk!
    const my = 178;
    if (isBusted) {
      ctx.fillStyle = "#5B2336";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(128, my + 8, 28, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F06E85";
      ctx.beginPath();
      ctx.ellipse(128, my + 24, 18, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // Frantic flying panic sweat drops on BOTH sides!
      for (const sSide of [-1, 1] as const) {
        const sx = 128 + sSide * 86;
        const sy = 88 + ((sec * 42 + (sSide > 0 ? 18 : 0)) % 36);
        ctx.fillStyle = "#8CE0FF";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 16);
        ctx.quadraticCurveTo(sx + 12, sy + 4, sx, sy + 10);
        ctx.quadraticCurveTo(sx - 12, sy + 4, sx, sy - 16);
        ctx.fill();
        ctx.stroke();
      }
    } else if (isBlowing) {
      ctx.fillStyle = "#5B2336";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(128, my + 4, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isTerrified) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(100, my + 4);
      ctx.quadraticCurveTo(128, my - 6 + Math.sin(sec * 24) * 5, 156, my + 4);
      ctx.stroke();
    } else {
      // Wide wicked mischievous white-toothed grin!
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(92, my - 2);
      ctx.quadraticCurveTo(132, my + 26, 168, my - 10);
      ctx.quadraticCurveTo(132, my + 8, 92, my - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    tex.needsUpdate = true;
  }

  const crouch =
    mode === "stuff_feathers" || mode === "sneak_glance"
      ? 0.16
      : mode === "snicker_trap"
        ? Math.abs(Math.sin(sec * 18)) * 0.06
        : 0;
  const leanX =
    mode === "stuff_feathers" ? 0.24 : mode === "busted_shock" ? -0.18 : mode === "blow_feather" ? 0.14 : 0;
  const tremble = isBusted ? Math.sin(sec * 48) * 0.045 : isTerrified ? Math.sin(sec * 36) * 0.02 : 0;

  let lHand: [number, number, number] = [-0.46, 1.32, 0.16];
  let rHand: [number, number, number] = [0.46, 1.32, 0.16];

  if (mode === "watching_smirk") {
    const rub = Math.sin(sec * 16) * 0.05;
    lHand = [-0.14, 1.56 + rub, 0.44];
    rHand = [0.14, 1.56 - rub, 0.44];
  } else if (mode === "sneak_glance") {
    lHand = [-0.28, 1.48, 0.42];
    rHand = [0.22, 1.48, 0.56];
  } else if (mode === "stuff_feathers") {
    const cram = Math.sin(modeProgress * Math.PI * 7) * 0.14;
    lHand = [-0.22, 1.36, 0.52];
    rHand = [0.1, 1.38, 0.68 + cram];
  } else if (mode === "blow_feather") {
    lHand = [-0.45, 1.32, 0.18];
    rHand = [0.06, 2.22, 0.56];
  } else if (mode === "snicker_trap") {
    const ch = Math.sin(sec * 18) * 0.04;
    lHand = [-0.44, 1.42, 0.15];
    rHand = [0.06, 2.22 + ch, 0.46];
  } else if (mode === "busted_shock") {
    const sh = Math.sin(sec * 36) * 0.06;
    lHand = [-0.66, 2.52 + sh, 0.26];
    rHand = [0.66, 2.52 - sh, 0.26];
  }

  return (
    <group position={[position[0] + tremble, position[1], position[2]]} rotation={[0, rotationY, 0]} scale={1.04}>
      <GroundShadow3D radius={0.6} opacity={0.36} />

      <StickLimb3D root={[-0.18, 0.94 - crouch, 0]} target={[-0.2, 0.02, 0]} bendDir={[0, 0.1, 0.6]} hand="boot" />
      <StickLimb3D root={[0.18, 0.94 - crouch, 0]} target={[0.2, 0.02, 0]} bendDir={[0, 0.1, 0.6]} hand="boot" />

      {/* Tall Lanky 3D Military Bean Torso + Head */}
      <group position={[0, 1.54 - crouch, 0]} rotation={[leanX, 0, 0]}>
        <MilitaryBeanTorso3D
          tunicColor="#4D6D45"
          scaleX={0.4}
          scaleY={0.66}
          scaleZ={0.36}
          incriminatingPocketFeather={incriminatingFeathers}
          sec={sec}
        />

        {/* Tall Oval 3D Head + Tall Dark-Brown Flat-Top Hair + Handlebar Mustache! */}
        <group position={[0, 1.06, 0.02]}>
          <mesh scale={[0.39, 0.49, 0.38]}>
            <sphereGeometry args={[1, 22, 18]} />
            <meshToonMaterial color="#FFFDF9" gradientMap={grad} />
          </mesh>
          <mesh scale={[0.425, 0.525, 0.415]}>
            <sphereGeometry args={[1, 22, 18]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>

          <CurvedFacePatch3D texture={tex} rx={0.39} ry={0.49} rz={0.38} />

          {/* 3D Signature Handlebar Mustache */}
          <mesh position={[0, -0.09, 0.37]} scale={[1.75, 0.42, 0.55]}>
            <sphereGeometry args={[0.1, 14, 10]} />
            <meshToonMaterial color="#261B15" gradientMap={grad} />
          </mesh>

          {/* Signature Tall Dark-Brown 3D Flat-Top Hair Block (iconic silhouette from all 360°!) */}
          <mesh position={[0, 0.44, -0.02]}>
            <boxGeometry args={[0.78, 0.36, 0.72]} />
            <meshToonMaterial color="#261B15" gradientMap={grad} />
          </mesh>
          <mesh position={[0, 0.44, -0.02]} scale={[1.08, 1.14, 1.08]}>
            <boxGeometry args={[0.78, 0.36, 0.72]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>

          {/* INCRIMINATING 3D WHITE FEATHER sticking blatantly out of his tall brown hat/flat-top! */}
          {incriminatingFeathers && (
            <FeatherMesh
              position={[0.24, 0.68, 0.05]}
              rotation={[0.15, 0.3, -0.45 + Math.sin(sec * 18) * 0.08]}
              scale={1.05}
            />
          )}
        </group>
      </group>

      {/* Arms + White Gloved Sphere Hands */}
      <StickLimb3D root={[-0.39, 1.94 - crouch, 0]} target={lHand} bendDir={[-0.5, -0.25, -0.2]} hand="glove" />
      <StickLimb3D root={[0.39, 1.94 - crouch, 0]} target={rHand} bendDir={[0.5, -0.25, -0.2]} hand="glove" />

      {/* Real 3D Bunch of White Feathers held while sneaking/stuffing red hairdryer! */}
      {(mode === "sneak_glance" || (mode === "stuff_feathers" && modeProgress < 0.85)) && (
        <group position={[rHand[0], rHand[1] + 0.05, rHand[2] + 0.1]}>
          {[-0.4, 0, 0.4].map((ang, i) => (
            <FeatherMesh key={i} position={[ang * 0.14, 0.06, 0.08]} rotation={[0.3, 0, ang]} scale={0.85} />
          ))}
        </group>
      )}

      {/* Single 3D Bait Feather held delicately before blowing! */}
      {mode === "blow_feather" && modeProgress < 0.56 && (
        <FeatherMesh
          position={[rHand[0], rHand[1] + 0.12, rHand[2] + 0.12]}
          rotation={[0.2, 0.4, -0.35]}
          scale={0.95}
        />
      )}
    </group>
  );
};
