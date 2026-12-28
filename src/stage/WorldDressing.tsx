import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Simple-block stylized pine tree for rolling hills & distant camp treeline.
 */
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
      {/* Simple block trunk */}
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[0.24, 1.1, 0.24]} />
        <meshStandardMaterial color="#7C5338" roughness={0.85} />
      </mesh>
      {/* Stacked tiered simple-block foliage pyramids */}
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

/**
 * Distant simple-block military GP wall tent matching the classic flared-wall command tent silhouette:
 * pitched gable roof, flared sloped walls, protruding vestibule hood with rolled-up flap,
 * 3 four-pane mesh windows with rolled-up shades, and angled guy-ropes with ground stakes!
 */
const DistantCampTent: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}> = ({ position, rotationY = 0, scale = 1 }) => {
  const sageMain = "#7B8C66";
  const sageShadow = "#647451";
  const sageLight = "#8B9C74";
  const darkPane = "#363E32";
  const strapDark = "#3E4736";
  const stakeWood = "#6C523B";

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
      {/* Main sloped-wall tent hull (2.8 long along X, flared wider at base along Z) */}
      {/* Front & back sloped canvas walls flaring outward toward ground */}
      <mesh position={[0, 0.68, 0.88]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[2.9, 1.42, 0.08]} />
        <meshStandardMaterial color={sageMain} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.68, -0.88]} rotation={[0.22, 0, 0]}>
        <boxGeometry args={[2.9, 1.42, 0.08]} />
        <meshStandardMaterial color={sageShadow} roughness={0.88} />
      </mesh>

      {/* Left & right solid end walls filling the lower box + razor-sharp pitched gable triangles */}
      {[-1.42, 1.42].map((ex, idx) => (
        <group key={idx} position={[ex, 0, 0]}>
          <mesh position={[0, 0.66, 0]}>
            <boxGeometry args={[0.08, 1.32, 1.78]} />
            <meshStandardMaterial color={idx === 0 ? sageShadow : sageMain} roughness={0.87} />
          </mesh>
          <mesh
            geometry={endGableGeo}
            position={[-0.04, 1.3, 0]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <meshStandardMaterial color={idx === 0 ? sageShadow : sageMain} roughness={0.87} />
          </mesh>
        </group>
      ))}

      {/* Pitched olive-sage gable roof slopes meeting at high ridge peak */}
      <mesh position={[0, 1.68, 0.44]} rotation={[0.68, 0, 0]}>
        <boxGeometry args={[2.96, 0.08, 1.18]} />
        <meshStandardMaterial color={sageLight} roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.68, -0.44]} rotation={[-0.68, 0, 0]}>
        <boxGeometry args={[2.96, 0.08, 1.18]} />
        <meshStandardMaterial color={sageMain} roughness={0.86} />
      </mesh>
      {/* Ridge seam cap */}
      <mesh position={[0, 2.04, 0]}>
        <boxGeometry args={[2.98, 0.07, 0.1]} />
        <meshStandardMaterial color={sageLight} roughness={0.82} />
      </mesh>

      {/* 3 Iconic 4-Pane Military Mesh Windows with Rolled-Up Canvas Shades along front sloped wall */}
      {[-0.86, 0, 0.86].map((wx, idx) => (
        <group key={idx} position={[wx, 0.78, 0.91]} rotation={[-0.22, 0, 0]}>
          {/* Dark 4-pane window frame */}
          <mesh>
            <boxGeometry args={[0.42, 0.42, 0.04]} />
            <meshStandardMaterial color={darkPane} roughness={0.9} />
          </mesh>
          {/* Crossbar mullions (2x2 grid) */}
          <mesh position={[0, 0, 0.024]}>
            <boxGeometry args={[0.42, 0.04, 0.015]} />
            <meshStandardMaterial color={sageLight} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0, 0.024]}>
            <boxGeometry args={[0.04, 0.42, 0.015]} />
            <meshStandardMaterial color={sageLight} roughness={0.82} />
          </mesh>
          {/* Rolled-up canvas shade cylinder above window + 2 tie straps */}
          <mesh position={[0, 0.25, 0.04]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.048, 0.048, 0.48, 10]} />
            <meshStandardMaterial color={sageLight} roughness={0.84} />
          </mesh>
          {[-0.14, 0.14].map((sx, sIdx) => (
            <mesh key={sIdx} position={[sx, 0.25, 0.045]}>
              <boxGeometry args={[0.035, 0.11, 0.11]} />
              <meshStandardMaterial color={strapDark} roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Protruding Canvas Entrance Vestibule Hood on left end with Rolled-Up Top Flap! */}
      <group position={[-1.66, 0, 0]}>
        {/* Vestibule top roof & side curtains */}
        <mesh position={[0, 1.18, 0]}>
          <boxGeometry args={[0.56, 0.07, 0.78]} />
          <meshStandardMaterial color={sageLight} roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.58, 0.36]}>
          <boxGeometry args={[0.54, 1.18, 0.06]} />
          <meshStandardMaterial color={sageMain} roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.58, -0.36]}>
          <boxGeometry args={[0.54, 1.18, 0.06]} />
          <meshStandardMaterial color={sageShadow} roughness={0.88} />
        </mesh>
        {/* Dark recessed doorway interior */}
        <mesh position={[0.18, 0.56, 0]}>
          <boxGeometry args={[0.08, 1.12, 0.64]} />
          <meshStandardMaterial color="#232B1F" roughness={0.92} />
        </mesh>
        {/* Thick cylindrical rolled-up canvas flap along front top lintel of vestibule! */}
        <mesh position={[-0.28, 1.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.82, 12]} />
          <meshStandardMaterial color={sageLight} roughness={0.84} />
        </mesh>
        {[-0.22, 0.22].map((sz, sIdx) => (
          <mesh key={sIdx} position={[-0.28, 1.15, sz]}>
            <boxGeometry args={[0.24, 0.24, 0.04]} />
            <meshStandardMaterial color={strapDark} roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Long angled guy-ropes & pointed wooden tent stakes radiating from eave corners */}
      {[
        [-1.4, 1.32, 0.74, -2.35, 0.08, 1.35],
        [1.4, 1.32, 0.74, 2.35, 0.08, 1.35],
        [0.0, 1.32, 0.74, 0.0, 0.08, 1.65],
        [-1.4, 1.32, -0.74, -2.35, 0.08, -1.35],
        [1.4, 1.32, -0.74, 2.35, 0.08, -1.35],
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
              <cylinderGeometry args={[0.015, 0.015, len, 6]} />
              <meshStandardMaterial color="#7C6A52" roughness={0.85} />
            </mesh>
            <mesh position={[x1, 0.14, z1]}>
              <cylinderGeometry args={[0.04, 0.012, 0.28, 6]} />
              <meshStandardMaterial color={stakeWood} roughness={0.82} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/**
 * Simple-block grassy shrub with cheerful meadow wildflower dots.
 */
const MeadowBush: React.FC<{
  position: [number, number, number];
  scale?: number;
  flowerColor?: string;
}> = ({ position, scale = 1, flowerColor = "#FFE26A" }) => {
  return (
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
      {/* Tiny simple-block wildflower accents */}
      {[
        [-0.14, 0.5, 0.16],
        [0.24, 0.58, 0.14],
        [0.08, 0.48, -0.14],
      ].map(([fx, fy, fz], idx) => (
        <mesh key={idx} position={[fx, fy, fz]}>
          <boxGeometry args={[0.09, 0.09, 0.09]} />
          <meshStandardMaterial color={flowerColor} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Expansive Outdoor Simple-Block World Dressing:
 * Sunlit hilly green meadow, distant layered snow-capped mountains, drifting simple-block clouds,
 * neighboring military camp tents, pine trees, waving camp pennant, and floating pollen motes.
 */
export const WorldDressing: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Stylized sunlit meadow grass ground texture (clean broad simple-block mowing/patch tones)
  const grassTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#78BE62";
      ctx.fillRect(0, 0, 512, 512);

      // Soft wide alternating sunlit meadow bands for clean simple-block depth readability
      const stripe = 64;
      for (let y = 0; y < 512; y += stripe) {
        if ((y / stripe) % 2 === 0) {
          ctx.fillStyle = "rgba(155, 214, 114, 0.35)";
          ctx.fillRect(0, y, 512, stripe);
        }
      }
      // Subtle geometric grass patches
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
    tex.repeat.set(9, 9);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Crisp bright outdoor sky gradient backdrop (high lightness for 5-layer depth readability)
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

  // Gentle sunlit dandelion / meadow pollen motes drifting in the outdoor breeze
  const motes = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        x: ((i * 2.37) % 12.5) - 6.25,
        y: 0.8 + ((i * 1.43) % 4.6),
        z: -6.5 + ((i * 1.21) % 8.4),
        r: 0.032 + (i % 3) * 0.014,
        speed: 0.4 + (i % 4) * 0.16,
        phase: i * 1.63,
      })),
    [],
  );

  // Simple-block distant mountain range peaks (far misty ridge + mid alpine peaks with snow caps!)
  const mountains = useMemo(
    () => [
      // Far atmospheric misty peaks (z ~ -36)
      { x: -25, z: -37, r: 10.5, h: 17.5, col: "#9AB4D2", snow: 0.32, rot: 0.35 },
      { x: -13, z: -39, r: 12.0, h: 21.0, col: "#93AECB", snow: 0.34, rot: 0.65 },
      { x: 1.5, z: -40, r: 13.5, h: 23.0, col: "#8EAAC8", snow: 0.36, rot: 0.18 },
      { x: 16, z: -38, r: 11.5, h: 19.5, col: "#96B1CF", snow: 0.33, rot: 0.52 },
      { x: 28, z: -36, r: 10.0, h: 16.5, col: "#9DB7D4", snow: 0.3, rot: 0.4 },
      // Mid-far bolder alpine peaks (z ~ -27..-30)
      { x: -19, z: -28, r: 8.4, h: 13.8, col: "#7696B8", snow: 0.3, rot: 0.48 },
      { x: -7.5, z: -30, r: 9.2, h: 15.6, col: "#6F8FB2", snow: 0.32, rot: 0.25 },
      { x: 6.5, z: -29, r: 9.6, h: 16.4, col: "#7292B5", snow: 0.33, rot: 0.72 },
      { x: 19.5, z: -28, r: 8.6, h: 14.2, col: "#7A9ABC", snow: 0.29, rot: 0.12 },
    ],
    [],
  );

  // Rolling simple-block meadow hills layered from back to mid-ground
  const hills = useMemo(
    () => [
      // Distant sun-washed sage rolling hills (z ~ -20)
      { x: -16, y: -1.8, z: -21, sx: 15.0, sy: 4.8, sz: 7.5, col: "#8ECA7C" },
      { x: -1.5, y: -1.4, z: -22, sx: 16.5, sy: 5.4, sz: 8.0, col: "#96D184" },
      { x: 14.5, y: -1.7, z: -20, sx: 15.5, sy: 5.0, sz: 7.5, col: "#89C478" },
      // Mid-background lush rolling hills (z ~ -13..-15)
      { x: -11.5, y: -1.6, z: -14.5, sx: 11.5, sy: 3.6, sz: 6.2, col: "#76BD62" },
      { x: 3.2, y: -1.5, z: -15.2, sx: 12.2, sy: 3.9, sz: 6.4, col: "#81C76C" },
      { x: 16.5, y: -1.6, z: -13.8, sx: 10.8, sy: 3.5, sz: 6.0, col: "#72B85F" },
      // Closer gentle grassy field swells framing left & right (z ~ -8.5)
      { x: -8.6, y: -1.4, z: -8.8, sx: 7.4, sy: 2.35, sz: 4.8, col: "#66B054" },
      { x: 8.8, y: -1.45, z: -9.2, sx: 7.8, sy: 2.45, sz: 4.8, col: "#6BB559" },
      { x: 0.4, y: -1.65, z: -10.5, sx: 8.6, sy: 2.25, sz: 4.5, col: "#72BC5E" },
    ],
    [],
  );

  // Fluffy simple-block clouds drifting gently high across the sky (clear of tent peak & mountain snow caps!)
  const clouds = useMemo(
    () => [
      { x: -16, y: 15.8, z: -32, s: 1.5, speed: 0.14 },
      { x: -5.5, y: 17.6, z: -35, s: 1.75, speed: 0.1 },
      { x: 9.5, y: 16.4, z: -33, s: 1.6, speed: 0.12 },
      { x: 20.5, y: 17.8, z: -35, s: 1.4, speed: 0.09 },
    ],
    [],
  );

  return (
    <group name="WorldDressingRoot">
      {/* Subtle bright sky-haze distance fog separating mountains from mid-hills */}
      <fog attach="fog" args={["#DCEEFF", 28, 72]} />

      {/* ==================== OUTDOOR SUNLIT LIGHTING ==================== */}
      <hemisphereLight args={["#FFF9EC", "#7CB86A", 1.05]} />
      <directionalLight position={[-8, 13, 9]} intensity={1.42} color="#FFF3D6" />
      <directionalLight position={[9, 7, -6]} intensity={0.58} color="#B4DCFF" />

      {/* ==================== LAYER 1: SKY BACKDROP, SUN & SIMPLE-BLOCK CLOUDS ==================== */}
      <mesh position={[0, 14, -46]}>
        <planeGeometry args={[120, 56]} />
        <meshBasicMaterial map={skyTexture} toneMapped={false} fog={false} />
      </mesh>

      {/* Warm glowing outdoor sun disc upper-left */}
      <mesh position={[-12, 16.5, -42]}>
        <sphereGeometry args={[2.1, 18, 18]} />
        <meshBasicMaterial color="#FFF7C8" toneMapped={false} fog={false} />
      </mesh>

      {/* Drifting simple-block clouds */}
      {clouds.map((cl, idx) => (
        <group
          key={idx}
          position={[cl.x + t * cl.speed, cl.y, cl.z]}
          scale={cl.s}
        >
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

      {/* ==================== LAYER 2: DISTANT MOUNTAIN RANGE ==================== */}
      {mountains.map((m, idx) => {
        const snowH = m.h * m.snow;
        const snowR = m.r * m.snow * 1.03;
        return (
          <group key={idx} position={[m.x, -0.5, m.z]} rotation={[0, m.rot, 0]}>
            {/* Faceted simple-block mountain peak */}
            <mesh position={[0, m.h * 0.5, 0]}>
              <coneGeometry args={[m.r, m.h, 5]} />
              <meshStandardMaterial color={m.col} roughness={0.92} flatShading />
            </mesh>
            {/* Crisp white simple-block snow cap */}
            <mesh position={[0, m.h - snowH * 0.5 + 0.04, 0]}>
              <coneGeometry args={[snowR, snowH, 5]} />
              <meshStandardMaterial color="#F5F9FF" roughness={0.78} flatShading />
            </mesh>
          </group>
        );
      })}

      {/* ==================== LAYER 3: EXPANSIVE HILLY GREEN FIELD ==================== */}
      {/* Main flat sunny camp meadow floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]}>
        <planeGeometry args={[96, 86]} />
        <meshStandardMaterial map={grassTexture} roughness={0.88} />
      </mesh>

      {/* Layered rolling simple-block hills */}
      {hills.map((h, idx) => (
        <mesh key={idx} position={[h.x, h.y, h.z]} scale={[h.sx, h.sy, h.sz]}>
          <sphereGeometry args={[1, 18, 12]} />
          <meshStandardMaterial color={h.col} roughness={0.88} />
        </mesh>
      ))}

      {/* ==================== LAYER 4: OUTDOOR MILITARY CAMP & FIELD SET DRESSING ==================== */}
      {/* Simple-block pine trees dotting the rolling hills */}
      <SimpleBlockPine position={[-7.6, 0.35, -10.8]} scale={1.15} shade="dark" />
      <SimpleBlockPine position={[-5.9, 0.15, -9.2]} scale={0.92} shade="mid" />
      <SimpleBlockPine position={[-2.4, 0.45, -12.6]} scale={1.08} shade="light" />
      <SimpleBlockPine position={[2.8, 0.52, -13.2]} scale={1.18} shade="mid" />
      <SimpleBlockPine position={[5.6, 0.25, -10.2]} scale={0.98} shade="dark" />
      <SimpleBlockPine position={[7.8, 0.4, -11.4]} scale={1.25} shade="light" />
      <SimpleBlockPine position={[-11.2, 0.85, -15.2]} scale={1.4} shade="mid" />
      <SimpleBlockPine position={[10.4, 0.78, -14.8]} scale={1.35} shade="dark" />

      {/* Neighboring military pup tents out on the sunlit camp hills! */}
      <DistantCampTent position={[-6.4, 0.14, -9.2]} rotationY={0.48} scale={0.95} />
      <DistantCampTent position={[7.4, 0.16, -8.8]} rotationY={-0.52} scale={0.98} />
      <DistantCampTent position={[2.2, 0.48, -12.8]} rotationY={0.22} scale={0.85} />

      {/* Waving Military Camp Pennant Flagpole (left-back hill, clear of serpentine soldier queue!) */}
      <group position={[-6.8, 0.06, -7.8]}>
        {/* Wooden pole & stone ring base */}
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
        {/* Simple-block crimson & gold camp pennant fluttering in the outdoor breeze! */}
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
          {/* Gold star block on pennant */}
          <mesh position={[0.42, 0, 0.032]}>
            <boxGeometry args={[0.2, 0.2, 0.02]} />
            <meshStandardMaterial color="#FFD166" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* Stacked Military Wooden Supply Crates (tucked cleanly far-left, clear of the natural entrance queue!) */}
      <group position={[-10.6, 0, -1.6]} rotation={[0, 0.32, 0]}>
        <mesh position={[0, 0.44, 0]}>
          <boxGeometry args={[1.05, 0.88, 0.92]} />
          <meshStandardMaterial color="#7B8B56" roughness={0.76} />
        </mesh>
        {/* Crate trim ribs */}
        <mesh position={[0, 0.44, 0.47]}>
          <boxGeometry args={[1.08, 0.14, 0.04]} />
          <meshStandardMaterial color="#58673C" roughness={0.75} />
        </mesh>
        <mesh position={[0.1, 1.16, -0.05]} rotation={[0, -0.22, 0]}>
          <boxGeometry args={[0.76, 0.56, 0.72]} />
          <meshStandardMaterial color="#C8935B" roughness={0.72} />
        </mesh>
      </group>

      {/* Wooden Camp Crate & Gear Lantern Post (right-back, revealed on wide pullback!) */}
      <group position={[3.05, 0, -2.1]} rotation={[0, -0.28, 0]}>
        <mesh position={[0, 0.38, 0]}>
          <boxGeometry args={[0.92, 0.76, 0.84]} />
          <meshStandardMaterial color="#C8935B" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <boxGeometry args={[0.96, 0.08, 0.88]} />
          <meshStandardMaterial color="#9E6E40" roughness={0.68} />
        </mesh>
        {/* Brass camp lantern sitting on the right supply crate */}
        <mesh position={[0.1, 1.02, 0.06]}>
          <cylinderGeometry args={[0.14, 0.16, 0.4, 12]} />
          <meshStandardMaterial color="#E7B455" roughness={0.35} metalness={0.45} />
        </mesh>
        <mesh position={[0.1, 1.02, 0.06]}>
          <cylinderGeometry args={[0.11, 0.11, 0.24, 12]} />
          <meshBasicMaterial color="#FFF3C4" toneMapped={false} />
        </mesh>
      </group>

      {/* Low wooden camp fence posts framing far-left field edge (clear of queue) */}
      {[-11.8, -10.6, -9.4].map((fx, idx) => (
        <mesh key={idx} position={[fx, 0.48, -7.2]}>
          <boxGeometry args={[0.12, 0.96, 0.12]} />
          <meshStandardMaterial color="#8B6141" roughness={0.82} />
        </mesh>
      ))}
      <mesh position={[-10.6, 0.74, -7.2]}>
        <boxGeometry args={[2.55, 0.09, 0.06]} />
        <meshStandardMaterial color="#9E714D" roughness={0.8} />
      </mesh>
      <mesh position={[-10.6, 0.44, -7.2]}>
        <boxGeometry args={[2.55, 0.09, 0.06]} />
        <meshStandardMaterial color="#9E714D" roughness={0.8} />
      </mesh>

      {/* Cheerful simple-block meadow bushes & wildflower clusters (kept clear of soldier queue!) */}
      <MeadowBush position={[-10.4, 0, -4.8]} scale={1.1} flowerColor="#FFE26A" />
      <MeadowBush position={[5.6, 0, -4.6]} scale={1.15} flowerColor="#FFFFFF" />
      <MeadowBush position={[-6.8, 0, 2.25]} scale={0.95} flowerColor="#FF96A8" />
      <MeadowBush position={[3.6, 0, 0.95]} scale={0.92} flowerColor="#FFE26A" />
      <MeadowBush position={[7.0, 0.22, -10.2]} scale={1.25} flowerColor="#FFFFFF" />

      {/* ==================== FLOATING SUNLIT MEADOW POLLEN MOTES ==================== */}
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
  );
};
