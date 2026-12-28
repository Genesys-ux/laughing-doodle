import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { organicWave } from "../character/motionEngine";

export type CameraRigProps = {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
  /** Subtle organic handheld camera breathing (0 = locked tripod, 1 = lively handheld) */
  handheld?: number;
  /** Optional Dutch roll tilt in radians */
  roll?: number;
};

/**
 * Deterministic 2.5D Cinematic Camera Rig driven solely by `useCurrentFrame()`.
 * Never uses `useFrame()` so every Remotion frame renders identically with zero flicker.
 */
export const CameraRig25D: React.FC<CameraRigProps> = ({
  position,
  lookAt,
  fov = 38,
  handheld = 0.35,
  roll = 0,
}) => {
  const { camera } = useThree();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const driftX = organicWave(t * 0.55, 1.7) * 0.055 * handheld;
  const driftY = organicWave(t * 0.68, 4.3) * 0.04 * handheld;
  const driftRoll = organicWave(t * 0.42, 8.1) * 0.008 * handheld;

  camera.position.set(position[0] + driftX, position[1] + driftY, position[2]);
  camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
  if (roll !== 0 || driftRoll !== 0) {
    camera.rotation.z += roll + driftRoll;
  }

  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  return null;
};

export type StageBackdropProps = {
  skyTop?: string;
  skyBottom?: string;
  floorColor?: string;
  accentColor?: string;
};

/**
 * Clean 2.5D Studio Diorama Stage with layered parallax geometry, warm lighting,
 * glossy rounded 3D props, and gentle floating atmospheric dust motes.
 */
export const StageDiorama25D: React.FC<StageBackdropProps> = ({
  skyTop = "#FFF4E6",
  skyBottom = "#DCE9FF",
  floorColor = "#F4EFE9",
  accentColor = "#4D88FF",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Gradient sky backdrop texture
  const skyTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, skyTop);
      grad.addColorStop(0.65, skyBottom);
      grad.addColorStop(1, "#EEF2F9");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 512);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [skyTop, skyBottom]);

  // Subtle floor radial warmth + clean studio horizon line
  const floorTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = floorColor;
      ctx.fillRect(0, 0, 512, 512);

      // Soft central warm spotlight pool on the floor
      const pool = ctx.createRadialGradient(256, 256, 20, 256, 256, 240);
      pool.addColorStop(0, "rgba(255, 255, 255, 0.72)");
      pool.addColorStop(0.65, "rgba(255, 248, 238, 0.25)");
      pool.addColorStop(1, "rgba(180, 195, 225, 0.12)");
      ctx.fillStyle = pool;
      ctx.fillRect(0, 0, 512, 512);

      // Crisp subtle perspective grid lines for clear 2.5D spatial depth
      ctx.strokeStyle = "rgba(95, 115, 155, 0.08)";
      ctx.lineWidth = 2;
      for (let i = 0; i <= 512; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [floorColor]);

  // Deterministic floating bokeh/dust particles at multiple Z-depths for 2.5D parallax
  const motes = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        x: ((i * 1.73) % 7.2) - 3.6,
        y: 0.7 + ((i * 1.29) % 4.6),
        z: -4.2 + ((i * 0.97) % 6.2),
        r: 0.035 + (i % 4) * 0.015,
        speed: 0.4 + (i % 5) * 0.16,
        phase: i * 1.9,
      })),
    [],
  );

  return (
    <>
      {/* Three-point stylized diorama lighting */}
      <ambientLight intensity={0.75} color="#FFF8F2" />
      <directionalLight position={[-4.5, 7.5, 5.5]} intensity={1.35} color="#FFF3E0" />
      <directionalLight position={[5.5, 4.0, -3.0]} intensity={0.55} color="#B8D8FF" />

      {/* Distant sky wall */}
      <mesh position={[0, 4.5, -9.5]}>
        <planeGeometry args={[28, 24]} />
        <meshBasicMaterial map={skyTexture} toneMapped={false} depthWrite={false} />
      </mesh>

      {/* Grounded 3D Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshStandardMaterial map={floorTexture} roughness={0.85} metalness={0.02} />
      </mesh>

      {/* 2.5D Background architectural depth props (rounded stylized pillars/blocks) */}
      <group position={[-2.4, 0, -3.4]}>
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.55, 0.62, 2.7, 32]} />
          <meshStandardMaterial color="#E6EEFA" roughness={0.45} metalness={0.05} />
        </mesh>
        <mesh position={[0, 2.85, 0]}>
          <sphereGeometry args={[0.52, 24, 24]} />
          <meshStandardMaterial color={accentColor} roughness={0.22} metalness={0.1} />
        </mesh>
      </group>

      <group position={[2.55, 0, -4.1]}>
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[1.35, 1.8, 1.1]} />
          <meshStandardMaterial color="#F7E4D0" roughness={0.5} />
        </mesh>
        <mesh position={[0.15, 2.15, 0.1]} rotation={[0, t * 0.35, 0]}>
          <dodecahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial color="#FFB84D" roughness={0.2} metalness={0.12} />
        </mesh>
      </group>

      {/* Subtle foreground depth framing silhouette (soft parallax edge) */}
      <mesh position={[-2.15, 0.32, 2.15]} rotation={[0, 0.4, 0]}>
        <sphereGeometry args={[0.42, 24, 24]} />
        <meshStandardMaterial color="#D8E5F8" roughness={0.35} />
      </mesh>

      {/* Floating 2.5D atmospheric motes */}
      {motes.map((m, idx) => (
        <mesh
          key={idx}
          position={[
            m.x + Math.sin(t * m.speed + m.phase) * 0.22,
            m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 0.18,
            m.z,
          ]}
        >
          <sphereGeometry args={[m.r, 12, 12]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.55} />
        </mesh>
      ))}
    </>
  );
};
