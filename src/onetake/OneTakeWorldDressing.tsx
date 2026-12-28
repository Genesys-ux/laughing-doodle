import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { FeatherMesh } from "../stage/SceneProps3D";

const SimpleBlockPine: React.FC<{
  position: [number, number, number];
  scale?: number;
  shade?: "light" | "mid" | "dark";
}> = ({ position, scale = 1, shade = "mid" }) => {
  const palette =
    shade === "light"
      ? ["#5FB05D", "#4E9C4D", "#408742"]
      : shade === "dark"
        ? ["#3D7E45", "#326B3A", "#285830"]
        : ["#4D9650", "#3F8244", "#336E39"];

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[0.24, 1.1, 0.24]} />
        <meshStandardMaterial color="#7C5338" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.45, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.92, 1.35, 4]} />
        <meshStandardMaterial color={palette[2]} roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.25, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.72, 1.25, 4]} />
        <meshStandardMaterial color={palette[1]} roughness={0.76} />
      </mesh>
      <mesh position={[0, 2.95, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.48, 1.05, 4]} />
        <meshStandardMaterial color={palette[0]} roughness={0.74} />
      </mesh>
    </group>
  );
};

const DistantCampTent: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}> = ({ position, rotationY = 0, scale = 1 }) => {
  const sageMain = "#7B8C66";
  const sageShadow = "#647451";
  const sageLight = "#8B9C74";

  const endGableGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.88, 0);
    shape.lineTo(0.88, 0);
    shape.lineTo(0, 0.76);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  }, []);

  useEffect(() => {
    return () => {
      endGableGeo.dispose();
    };
  }, [endGableGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh position={[0, 0.68, 0.88]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[2.9, 1.42, 0.08]} />
        <meshStandardMaterial color={sageMain} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.68, -0.88]} rotation={[0.22, 0, 0]}>
        <boxGeometry args={[2.9, 1.42, 0.08]} />
        <meshStandardMaterial color={sageShadow} roughness={0.88} />
      </mesh>
      {[-1.42, 1.42].map((ex, idx) => (
        <group key={idx} position={[ex, 0, 0]}>
          <mesh position={[0, 0.66, 0]}>
            <boxGeometry args={[0.08, 1.32, 1.78]} />
            <meshStandardMaterial color={idx === 0 ? sageShadow : sageMain} roughness={0.87} />
          </mesh>
          <mesh geometry={endGableGeo} position={[-0.04, 1.3, 0]} rotation={[0, Math.PI / 2, 0]}>
            <meshStandardMaterial color={idx === 0 ? sageShadow : sageMain} roughness={0.87} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.68, 0.44]} rotation={[0.68, 0, 0]}>
        <boxGeometry args={[2.96, 0.08, 1.18]} />
        <meshStandardMaterial color={sageLight} roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.68, -0.44]} rotation={[-0.68, 0, 0]}>
        <boxGeometry args={[2.96, 0.08, 1.18]} />
        <meshStandardMaterial color={sageMain} roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.04, 0]}>
        <boxGeometry args={[2.98, 0.07, 0.1]} />
        <meshStandardMaterial color={sageLight} roughness={0.82} />
      </mesh>
    </group>
  );
};

const MeadowBush: React.FC<{
  position: [number, number, number];
  scale?: number;
  flowerColor?: string;
}> = ({ position, scale = 1, flowerColor = "#FFE26A" }) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.24, 0]}>
      <boxGeometry args={[0.78, 0.48, 0.64]} />
      <meshStandardMaterial color="#56A451" roughness={0.8} />
    </mesh>
    <mesh position={[0.26, 0.34, 0.12]}>
      <boxGeometry args={[0.42, 0.44, 0.44]} />
      <meshStandardMaterial color="#67B85E" roughness={0.78} />
    </mesh>
    <mesh position={[-0.24, 0.28, -0.1]}>
      <boxGeometry args={[0.38, 0.36, 0.42]} />
      <meshStandardMaterial color="#489246" roughness={0.82} />
    </mesh>
    {[
      [-0.14, 0.5, 0.16],
      [0.24, 0.58, 0.14],
    ].map(([fx, fy, fz], idx) => (
      <mesh key={idx} position={[fx, fy, fz]}>
        <boxGeometry args={[0.09, 0.09, 0.09]} />
        <meshStandardMaterial color={flowerColor} roughness={0.5} />
      </mesh>
    ))}
  </group>
);

/**
 * Stylized low-poly foreground meadow grass tuft (1.25x parallax accent passing softly along bottom edge!).
 */
const ForegroundGrassTuft: React.FC<{
  position: [number, number, number];
  scale?: number;
  sway: number;
}> = ({ position, scale = 1, sway }) => (
  <group position={position} scale={scale} rotation={[0, 0, sway * 0.08]}>
    <mesh position={[-0.08, 0.18, 0]} rotation={[0, 0, 0.28]}>
      <boxGeometry args={[0.07, 0.38, 0.04]} />
      <meshStandardMaterial color="#4FA34B" roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.24, 0.02]} rotation={[0, 0, -0.05]}>
      <boxGeometry args={[0.08, 0.5, 0.04]} />
      <meshStandardMaterial color="#62BA58" roughness={0.82} />
    </mesh>
    <mesh position={[0.09, 0.16, -0.01]} rotation={[0, 0, -0.32]}>
      <boxGeometry args={[0.07, 0.34, 0.04]} />
      <meshStandardMaterial color="#459142" roughness={0.86} />
    </mesh>
  </group>
);

/**
 * Extended Wide Continuous World Stage with explicit 2.5D Multi-Layer Parallax Depth & ZERO exposed edges!
 *
 * Parallax Horizontal Movement Multipliers relative to `cameraX` (shifted by `cameraX * (1 - mult)`):
 * - Sky & Clouds: `0.15x` camera movement
 * - Snow-Capped Mountains: `0.35x` camera movement
 * - Pine Trees, Hills & Distant Camp Elements: `0.65x` camera movement
 * - Main Action Stage (Ground, Crates, Pennant, Soldiers, Tent, Pip): `1.0x` camera movement
 * - Foreground Accents (grass tufts + close-up drifting bokeh/feathers): `1.25x` camera movement
 */
export const OneTakeWorldDressing: React.FC<{
  cameraX: number;
  /** Subtle extra drifting close-up foreground feathers during/after hairdryer feather explosion */
  showForegroundFeathers?: boolean;
}> = ({ cameraX, showForegroundFeathers = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Explicit parallax layer X shifts (relative to cameraX!)
  const skyShiftX = cameraX * (1 - 0.15); // 0.15x camera movement
  const mountainShiftX = cameraX * (1 - 0.35); // 0.35x camera movement
  const midCampShiftX = cameraX * (1 - 0.65); // 0.65x camera movement
  const foregroundShiftX = cameraX * (1 - 1.25); // 1.25x camera movement

  const grassTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#78BE62";
      ctx.fillRect(0, 0, 512, 512);
      const stripe = 64;
      for (let y = 0; y < 512; y += stripe) {
        if ((y / stripe) % 2 === 0) {
          ctx.fillStyle = "rgba(155, 214, 114, 0.35)";
          ctx.fillRect(0, y, 512, stripe);
        }
      }
      for (let i = 0; i < 24; i++) {
        const gx = ((i * 97) % 440) + 16;
        const gy = ((i * 151) % 440) + 16;
        ctx.fillStyle = i % 2 === 0 ? "rgba(96, 166, 78, 0.26)" : "rgba(182, 228, 128, 0.24)";
        ctx.fillRect(gx, gy, 54, 32);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 16);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const skyTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0.0, "#6AB2F5");
      g.addColorStop(0.42, "#A8D8FF");
      g.addColorStop(0.74, "#DCF0FF");
      g.addColorStop(1.0, "#FFF4DD");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 512);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      grassTexture.dispose();
      skyTexture.dispose();
    };
  }, [grassTexture, skyTexture]);

  // Extended clouds spanning x = -45..+45 (ZERO exposed edges!)
  const clouds = useMemo(
    () => [
      { x: -42, y: 16.2, z: -34, s: 1.6, speed: 0.11 },
      { x: -29, y: 17.5, z: -36, s: 1.7, speed: 0.09 },
      { x: -16, y: 15.8, z: -32, s: 1.5, speed: 0.14 },
      { x: -5.5, y: 17.6, z: -35, s: 1.75, speed: 0.1 },
      { x: 9.5, y: 16.4, z: -33, s: 1.6, speed: 0.12 },
      { x: 22, y: 17.8, z: -35, s: 1.45, speed: 0.09 },
      { x: 36, y: 16.1, z: -34, s: 1.65, speed: 0.11 },
    ],
    [],
  );

  // Extended snow-capped mountain range spanning x = -52..+52!
  const mountains = useMemo(
    () => [
      { x: -48, z: -37, r: 11.5, h: 19.0, col: "#9AB4D2", snow: 0.32, rot: 0.2 },
      { x: -36, z: -38, r: 11.0, h: 18.5, col: "#93AECB", snow: 0.34, rot: 0.5 },
      { x: -25, z: -37, r: 10.5, h: 17.5, col: "#9AB4D2", snow: 0.32, rot: 0.35 },
      { x: -13, z: -39, r: 12.0, h: 21.0, col: "#93AECB", snow: 0.34, rot: 0.65 },
      { x: 1.5, z: -40, r: 13.5, h: 23.0, col: "#8EAAC8", snow: 0.36, rot: 0.18 },
      { x: 16, z: -38, r: 11.5, h: 19.5, col: "#96B1CF", snow: 0.33, rot: 0.52 },
      { x: 28, z: -36, r: 10.5, h: 17.5, col: "#9DB7D4", snow: 0.3, rot: 0.4 },
      { x: 42, z: -37, r: 12.0, h: 20.0, col: "#94B0CE", snow: 0.33, rot: 0.6 },
      // Mid-far alpine peaks
      { x: -32, z: -29, r: 9.0, h: 15.0, col: "#7696B8", snow: 0.3, rot: 0.3 },
      { x: -19, z: -28, r: 8.4, h: 13.8, col: "#7696B8", snow: 0.3, rot: 0.48 },
      { x: -7.5, z: -30, r: 9.2, h: 15.6, col: "#6F8FB2", snow: 0.32, rot: 0.25 },
      { x: 6.5, z: -29, r: 9.6, h: 16.4, col: "#7292B5", snow: 0.33, rot: 0.72 },
      { x: 19.5, z: -28, r: 8.6, h: 14.2, col: "#7A9ABC", snow: 0.29, rot: 0.12 },
      { x: 33, z: -29, r: 9.2, h: 15.2, col: "#7494B7", snow: 0.31, rot: 0.55 },
    ],
    [],
  );

  // Extended rolling meadow hills spanning x = -42..+42!
  const hills = useMemo(
    () => [
      { x: -34, y: -1.7, z: -21, sx: 16.0, sy: 5.0, sz: 7.5, col: "#8ECA7C" },
      { x: -16, y: -1.8, z: -21, sx: 15.0, sy: 4.8, sz: 7.5, col: "#8ECA7C" },
      { x: -1.5, y: -1.4, z: -22, sx: 16.5, sy: 5.4, sz: 8.0, col: "#96D184" },
      { x: 14.5, y: -1.7, z: -20, sx: 15.5, sy: 5.0, sz: 7.5, col: "#89C478" },
      { x: 32, y: -1.6, z: -21, sx: 16.0, sy: 5.0, sz: 7.5, col: "#8ECA7C" },
      { x: -25, y: -1.6, z: -14.5, sx: 12.0, sy: 3.7, sz: 6.2, col: "#76BD62" },
      { x: -11.5, y: -1.6, z: -14.5, sx: 11.5, sy: 3.6, sz: 6.2, col: "#76BD62" },
      { x: 3.2, y: -1.5, z: -15.2, sx: 12.2, sy: 3.9, sz: 6.4, col: "#81C76C" },
      { x: 16.5, y: -1.6, z: -13.8, sx: 10.8, sy: 3.5, sz: 6.0, col: "#72B85F" },
      { x: 29, y: -1.6, z: -14.4, sx: 12.0, sy: 3.6, sz: 6.2, col: "#76BD62" },
      { x: -17.5, y: -1.4, z: -9.0, sx: 8.4, sy: 2.35, sz: 4.8, col: "#66B054" },
      { x: -8.6, y: -1.4, z: -8.8, sx: 7.4, sy: 2.35, sz: 4.8, col: "#66B054" },
      { x: 0.4, y: -1.65, z: -10.5, sx: 8.6, sy: 2.25, sz: 4.5, col: "#72BC5E" },
      { x: 8.8, y: -1.45, z: -9.2, sx: 7.8, sy: 2.45, sz: 4.8, col: "#6BB559" },
      { x: 18.0, y: -1.45, z: -9.2, sx: 8.4, sy: 2.4, sz: 4.8, col: "#66B054" },
    ],
    [],
  );

  // Foreground grass tufts sweeping across lower foreground at 1.25x parallax!
  const fgTufts = useMemo(
    () => [
      { x: -7.2, z: 2.75, s: 0.92, ph: 0.2 },
      { x: -5.4, z: 2.95, s: 1.05, ph: 1.4 },
      { x: -3.6, z: 3.1, s: 0.88, ph: 2.6 },
      { x: -1.6, z: 3.05, s: 0.94, ph: 3.5 },
      { x: 0.8, z: 2.9, s: 0.85, ph: 4.3 },
      { x: 2.6, z: 2.85, s: 1.02, ph: 5.1 },
    ],
    [],
  );

  // Floating sunlit pollen motes
  const motes = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        x: ((i * 2.71) % 18.0) - 9.0,
        y: 0.8 + ((i * 1.43) % 4.6),
        z: -6.5 + ((i * 1.21) % 8.4),
        r: 0.032 + (i % 3) * 0.014,
        speed: 0.4 + (i % 4) * 0.16,
        phase: i * 1.63,
      })),
    [],
  );

  return (
    <group name="OneTakeWorldDressingRoot">
      <fog attach="fog" args={["#DCEEFF", 32, 86]} />

      {/* Identical Sunlit Outdoor Lighting */}
      <hemisphereLight args={["#FFF9EC", "#7CB86A", 1.05]} />
      <directionalLight position={[-8, 13, 9]} intensity={1.42} color="#FFF3D6" />
      <directionalLight position={[9, 7, -6]} intensity={0.58} color="#B4DCFF" />

      {/* ==================== PARALLAX LAYER 1 (0.15x): SKY, SUN & CLOUDS ==================== */}
      <group name="ParallaxLayer_Sky_015x" position={[skyShiftX, 0, 0]}>
        <mesh position={[0, 18, -48]}>
          <planeGeometry args={[240, 110]} />
          <meshBasicMaterial map={skyTexture} toneMapped={false} fog={false} />
        </mesh>
        <mesh position={[-14, 16.5, -43]}>
          <sphereGeometry args={[2.1, 18, 18]} />
          <meshBasicMaterial color="#FFF7C8" toneMapped={false} fog={false} />
        </mesh>
        {clouds.map((cl, idx) => (
          <group key={idx} position={[cl.x + t * cl.speed, cl.y, cl.z]} scale={cl.s}>
            <mesh>
              <boxGeometry args={[2.8, 0.85, 0.9]} />
              <meshBasicMaterial color="#FFFFFF" toneMapped={false} fog={false} />
            </mesh>
            <mesh position={[-0.7, 0.48, 0.05]}>
              <boxGeometry args={[1.35, 0.72, 0.82]} />
              <meshBasicMaterial color="#FFFDF9" toneMapped={false} fog={false} />
            </mesh>
            <mesh position={[0.62, 0.38, -0.04]}>
              <boxGeometry args={[1.15, 0.58, 0.78]} />
              <meshBasicMaterial color="#F7FBFF" toneMapped={false} fog={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== PARALLAX LAYER 2 (0.35x): SNOW-CAPPED MOUNTAINS ==================== */}
      <group name="ParallaxLayer_Mountains_035x" position={[mountainShiftX, 0, 0]}>
        {mountains.map((m, idx) => {
          const snowH = m.h * m.snow;
          const snowR = m.r * m.snow * 1.03;
          return (
            <group key={idx} position={[m.x, -0.5, m.z]} rotation={[0, m.rot, 0]}>
              <mesh position={[0, m.h * 0.5, 0]}>
                <coneGeometry args={[m.r, m.h, 5]} />
                <meshStandardMaterial color={m.col} roughness={0.92} flatShading />
              </mesh>
              <mesh position={[0, m.h - snowH * 0.5 + 0.04, 0]}>
                <coneGeometry args={[snowR, snowH, 5]} />
                <meshStandardMaterial color="#F5F9FF" roughness={0.78} flatShading />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* ==================== PARALLAX LAYER 3 (0.65x): HILLS, PINE TREES & DISTANT CAMP ==================== */}
      <group name="ParallaxLayer_MidCamp_065x" position={[midCampShiftX, 0, 0]}>
        {hills.map((h, idx) => (
          <mesh key={idx} position={[h.x, h.y, h.z]} scale={[h.sx, h.sy, h.sz]}>
            <sphereGeometry args={[1, 18, 12]} />
            <meshStandardMaterial color={h.col} roughness={0.88} />
          </mesh>
        ))}

        {/* Extended stylized pine trees across the entire horizontal horizon */}
        <SimpleBlockPine position={[-18.5, 0.55, -13.0]} scale={1.32} shade="dark" />
        <SimpleBlockPine position={[-14.2, 0.35, -10.8]} scale={1.15} shade="mid" />
        <SimpleBlockPine position={[-11.2, 0.85, -15.2]} scale={1.4} shade="mid" />
        <SimpleBlockPine position={[-7.6, 0.35, -10.8]} scale={1.15} shade="dark" />
        <SimpleBlockPine position={[-5.9, 0.15, -9.2]} scale={0.92} shade="mid" />
        <SimpleBlockPine position={[-2.4, 0.45, -12.6]} scale={1.08} shade="light" />
        <SimpleBlockPine position={[2.8, 0.52, -13.2]} scale={1.18} shade="mid" />
        <SimpleBlockPine position={[5.6, 0.25, -10.2]} scale={0.98} shade="dark" />
        <SimpleBlockPine position={[7.8, 0.4, -11.4]} scale={1.25} shade="light" />
        <SimpleBlockPine position={[10.4, 0.78, -14.8]} scale={1.35} shade="dark" />
        <SimpleBlockPine position={[15.2, 0.45, -11.5]} scale={1.22} shade="mid" />

        {/* Distant neighboring military tents */}
        <DistantCampTent position={[-13.5, 0.2, -9.8]} rotationY={0.35} scale={0.9} />
        <DistantCampTent position={[-6.4, 0.14, -9.2]} rotationY={0.48} scale={0.95} />
        <DistantCampTent position={[7.4, 0.16, -8.8]} rotationY={-0.52} scale={0.98} />
        <DistantCampTent position={[2.2, 0.48, -12.8]} rotationY={0.22} scale={0.85} />
      </group>

      {/* ==================== PARALLAX LAYER 4 (1.0x): MAIN ACTION STAGE GROUND & PROPS ==================== */}
      <group name="ParallaxLayer_MainStage_100x">
        {/* Vast sunlit meadow floor extending far beyond all camera edges! */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]}>
          <planeGeometry args={[220, 160]} />
          <meshStandardMaterial map={grassTexture} roughness={0.88} />
        </mesh>

        {/* Waving Military Camp Pennant Flagpole */}
        <group position={[-6.8, 0.06, -7.8]}>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.32, 0.38, 0.32, 10]} />
            <meshStandardMaterial color="#8E969E" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.7, 0]}>
            <cylinderGeometry args={[0.055, 0.075, 5.4, 10]} />
            <meshStandardMaterial color="#C8D0DC" roughness={0.4} metalness={0.35} />
          </mesh>
          <mesh position={[0, 5.45, 0]}>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshStandardMaterial color="#F2C14E" roughness={0.3} metalness={0.45} />
          </mesh>
          <group
            position={[0.06, 4.95, 0]}
            rotation={[0, Math.sin(t * 3.8) * 0.28, Math.cos(t * 2.9) * 0.05]}
          >
            <mesh position={[0.45, 0, 0]}>
              <boxGeometry args={[0.92, 0.56, 0.05]} />
              <meshStandardMaterial color="#D94052" roughness={0.68} />
            </mesh>
            <mesh position={[1.05, 0, Math.sin(t * 3.8 - 0.8) * 0.06]}>
              <boxGeometry args={[0.42, 0.36, 0.05]} />
              <meshStandardMaterial color="#E65263" roughness={0.68} />
            </mesh>
            <mesh position={[0.42, 0, 0.032]}>
              <boxGeometry args={[0.2, 0.2, 0.02]} />
              <meshStandardMaterial color="#FFD166" roughness={0.4} />
            </mesh>
          </group>
        </group>

        {/* Supply crates & bushes anchoring the main stage ground */}
        <group position={[-10.6, 0, -1.6]} rotation={[0, 0.32, 0]}>
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[1.05, 0.88, 0.92]} />
            <meshStandardMaterial color="#7B8B56" roughness={0.76} />
          </mesh>
          <mesh position={[0.1, 1.16, -0.05]} rotation={[0, -0.22, 0]}>
            <boxGeometry args={[0.76, 0.56, 0.72]} />
            <meshStandardMaterial color="#C8935B" roughness={0.72} />
          </mesh>
        </group>

        <group position={[3.05, 0, -2.1]} rotation={[0, -0.28, 0]}>
          <mesh position={[0, 0.38, 0]}>
            <boxGeometry args={[0.92, 0.76, 0.84]} />
            <meshStandardMaterial color="#C8935B" roughness={0.72} />
          </mesh>
          <mesh position={[0.1, 1.02, 0.06]}>
            <cylinderGeometry args={[0.14, 0.16, 0.4, 12]} />
            <meshStandardMaterial color="#E7B455" roughness={0.35} metalness={0.45} />
          </mesh>
        </group>

        <MeadowBush position={[-10.4, 0, -4.8]} scale={1.1} flowerColor="#FFE26A" />
        <MeadowBush position={[5.6, 0, -4.6]} scale={1.15} flowerColor="#FFFFFF" />
        <MeadowBush position={[-6.8, 0, 2.25]} scale={0.95} flowerColor="#FF96A8" />
        <MeadowBush position={[3.6, 0, 0.95]} scale={0.92} flowerColor="#FFE26A" />

        {motes.map((m, idx) => (
          <mesh
            key={idx}
            position={[
              m.x + Math.sin(t * m.speed + m.phase) * 0.28,
              m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 0.18,
              m.z,
            ]}
          >
            <sphereGeometry args={[m.r, 10, 10]} />
            <meshBasicMaterial color="#FFFDF5" transparent opacity={0.5} />
          </mesh>
        ))}
      </group>

      {/* ==================== PARALLAX LAYER 5 (1.25x): FOREGROUND ACCENTS ==================== */}
      <group name="ParallaxLayer_Foreground_125x" position={[foregroundShiftX, 0, 0]}>
        {/* Stylized grass blade tufts sweeping smoothly along bottom foreground as camera trucks! */}
        {fgTufts.map((g, idx) => (
          <ForegroundGrassTuft
            key={idx}
            position={[g.x, 0, g.z]}
            scale={g.s}
            sway={Math.sin(t * 2.4 + g.ph)}
          />
        ))}

        {/* Close-up drifting foreground white feathers sweeping across depth plane after hairdryer blast! */}
        {showForegroundFeathers &&
          [
            { x: -1.4, y: 1.55, z: 2.35, ph: 0.4, s: 0.9 },
            { x: 0.65, y: 2.85, z: 2.25, ph: 2.1, s: 0.85 },
            { x: -2.4, y: 2.25, z: 2.5, ph: 3.9, s: 0.82 },
          ].map((f, idx) => (
            <FeatherMesh
              key={idx}
              position={[
                f.x + Math.sin(t * 1.1 + f.ph) * 0.55,
                f.y + Math.cos(t * 1.4 + f.ph) * 0.28,
                f.z,
              ]}
              rotation={[Math.sin(t * 2 + f.ph) * 0.5, t * 1.6 + f.ph, Math.cos(t * 1.8 + f.ph) * 0.6]}
              scale={f.s}
              opacity={0.78}
            />
          ))}
      </group>
    </group>
  );
};
