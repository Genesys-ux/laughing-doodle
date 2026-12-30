import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getToonGradientMap, GroundShadow3D, StickLimb3D } from "./ToonCharacters3D";

const INK = "#1A1526";

type QueueSoldier3DSpec = {
  id: number;
  position: [number, number, number];
  scale: number;
  yaw: number;
  bodyScaleX: number;
  bodyScaleY: number;
  headScaleX: number;
  headScaleY: number;
  hair: "flat_top" | "pompadour" | "spiky" | "curly_afro" | "high_bun" | "bald" | "beret" | "pot_helmet";
  hairColor: string;
  beretColor?: string;
  mustache?: boolean;
  glasses?: boolean;
  phase: number;
};

/**
 * All 26 unique soldiers arranged cleanly in 3D space (mirroring `SoldierQueue25D.tsx` positions!).
 * Each soldier is a true 3D volumetric toon-shaded outlined bean character that looks solid from
 * rear-3/4, side profile, and front orbital angles!
 */
const SOLDIERS_3D: QueueSoldier3DSpec[] = [
  { id: 0, position: [-3.55, 0, -0.15], scale: 1.04, yaw: 0.72, bodyScaleX: 0.4, bodyScaleY: 0.66, headScaleX: 0.39, headScaleY: 0.49, hair: "flat_top", hairColor: "#261B15", mustache: true, phase: 0.2 },
  { id: 1, position: [-4.68, 0, -0.26], scale: 0.88, yaw: 0.65, bodyScaleX: 0.54, bodyScaleY: 0.54, headScaleX: 0.48, headScaleY: 0.41, hair: "bald", hairColor: "#5E3C29", mustache: true, phase: 1.4 },
  { id: 2, position: [-5.82, 0, -0.45], scale: 0.98, yaw: 0.58, bodyScaleX: 0.41, bodyScaleY: 0.6, headScaleX: 0.42, headScaleY: 0.44, hair: "high_bun", hairColor: "#A84E27", glasses: true, phase: 2.3 },
  { id: 3, position: [-6.95, 0, -0.78], scale: 1.04, yaw: 0.52, bodyScaleX: 0.52, bodyScaleY: 0.64, headScaleX: 0.44, headScaleY: 0.44, hair: "pompadour", hairColor: "#1D1A24", phase: 3.1 },
  { id: 4, position: [-8.0, 0, -1.34], scale: 0.92, yaw: 0.42, bodyScaleX: 0.54, bodyScaleY: 0.58, headScaleX: 0.42, headScaleY: 0.45, hair: "curly_afro", hairColor: "#241914", phase: 4.0 },
  { id: 5, position: [-8.82, 0, -2.2], scale: 0.96, yaw: 0.25, bodyScaleX: 0.48, bodyScaleY: 0.6, headScaleX: 0.4, headScaleY: 0.48, hair: "beret", hairColor: "#D6A348", beretColor: "#9E3540", phase: 0.8 },
  { id: 6, position: [-9.22, 0, -3.32], scale: 1.03, yaw: 0.05, bodyScaleX: 0.4, bodyScaleY: 0.66, headScaleX: 0.39, headScaleY: 0.49, hair: "spiky", hairColor: "#4D3022", glasses: true, phase: 1.9 },
  { id: 7, position: [-8.95, 0, -4.48], scale: 0.86, yaw: -0.25, bodyScaleX: 0.54, bodyScaleY: 0.54, headScaleX: 0.48, headScaleY: 0.41, hair: "pot_helmet", hairColor: "#4D6D45", mustache: true, phase: 2.7 },
  { id: 8, position: [-8.12, 0, -5.36], scale: 0.96, yaw: -0.42, bodyScaleX: 0.41, bodyScaleY: 0.6, headScaleX: 0.42, headScaleY: 0.44, hair: "high_bun", hairColor: "#1E1B26", phase: 3.6 },
  { id: 9, position: [-6.98, 0, -5.88], scale: 1.05, yaw: -0.48, bodyScaleX: 0.52, bodyScaleY: 0.64, headScaleX: 0.44, headScaleY: 0.44, hair: "pompadour", hairColor: "#C89542", mustache: true, phase: 4.5 },
  { id: 10, position: [-5.78, 0.02, -6.18], scale: 0.9, yaw: -0.5, bodyScaleX: 0.54, bodyScaleY: 0.56, headScaleX: 0.46, headScaleY: 0.42, hair: "spiky", hairColor: "#B3562B", phase: 5.2 },
  { id: 11, position: [-4.56, 0.04, -6.36], scale: 1.0, yaw: -0.5, bodyScaleX: 0.48, bodyScaleY: 0.62, headScaleX: 0.4, headScaleY: 0.48, hair: "flat_top", hairColor: "#898E99", glasses: true, mustache: true, phase: 0.5 },
  { id: 12, position: [-3.35, 0.06, -6.48], scale: 0.94, yaw: -0.5, bodyScaleX: 0.42, bodyScaleY: 0.58, headScaleX: 0.42, headScaleY: 0.45, hair: "beret", hairColor: "#3A251C", beretColor: "#3E5438", phase: 1.6 },
  { id: 13, position: [-2.14, 0.08, -6.56], scale: 1.03, yaw: -0.5, bodyScaleX: 0.4, bodyScaleY: 0.66, headScaleX: 0.39, headScaleY: 0.49, hair: "curly_afro", hairColor: "#1F1815", phase: 2.4 },
  { id: 14, position: [-0.92, 0.09, -6.62], scale: 0.88, yaw: -0.5, bodyScaleX: 0.52, bodyScaleY: 0.54, headScaleX: 0.44, headScaleY: 0.44, hair: "pompadour", hairColor: "#543424", phase: 3.3 },
  { id: 15, position: [0.3, 0.09, -6.65], scale: 1.0, yaw: -0.5, bodyScaleX: 0.52, bodyScaleY: 0.62, headScaleX: 0.44, headScaleY: 0.44, hair: "pot_helmet", hairColor: "#4D6D45", mustache: true, phase: 4.1 },
  { id: 16, position: [1.52, 0.08, -6.68], scale: 0.94, yaw: -0.46, bodyScaleX: 0.42, bodyScaleY: 0.58, headScaleX: 0.42, headScaleY: 0.45, hair: "high_bun", hairColor: "#211C24", phase: 4.9 },
  { id: 17, position: [2.74, 0.06, -6.78], scale: 0.9, yaw: -0.4, bodyScaleX: 0.54, bodyScaleY: 0.56, headScaleX: 0.46, headScaleY: 0.42, hair: "bald", hairColor: "#8A8E98", glasses: true, mustache: true, phase: 5.7 },
  { id: 18, position: [3.92, 0.05, -7.12], scale: 1.04, yaw: -0.25, bodyScaleX: 0.4, bodyScaleY: 0.66, headScaleX: 0.39, headScaleY: 0.49, hair: "spiky", hairColor: "#B8592C", phase: 0.9 },
  { id: 19, position: [4.94, 0.08, -7.78], scale: 0.96, yaw: 0.0, bodyScaleX: 0.48, bodyScaleY: 0.6, headScaleX: 0.44, headScaleY: 0.44, hair: "beret", hairColor: "#3D271E", beretColor: "#2F465E", mustache: true, phase: 1.8 },
  { id: 20, position: [5.28, 0.16, -8.88], scale: 0.88, yaw: 0.28, bodyScaleX: 0.52, bodyScaleY: 0.54, headScaleX: 0.44, headScaleY: 0.44, hair: "high_bun", hairColor: "#D9A84C", phase: 2.6 },
  { id: 21, position: [4.35, 0.28, -9.46], scale: 1.0, yaw: 0.45, bodyScaleX: 0.52, bodyScaleY: 0.62, headScaleX: 0.46, headScaleY: 0.42, hair: "spiky", hairColor: "#221B18", phase: 3.5 },
  { id: 22, position: [3.1, 0.4, -9.58], scale: 0.98, yaw: 0.48, bodyScaleX: 0.48, bodyScaleY: 0.6, headScaleX: 0.39, headScaleY: 0.49, hair: "pot_helmet", hairColor: "#4D6D45", phase: 4.2 },
  { id: 23, position: [1.82, 0.5, -9.66], scale: 1.05, yaw: 0.48, bodyScaleX: 0.4, bodyScaleY: 0.66, headScaleX: 0.4, headScaleY: 0.48, hair: "pompadour", hairColor: "#1C1A24", phase: 5.0 },
  { id: 24, position: [0.54, 0.55, -9.74], scale: 0.9, yaw: 0.48, bodyScaleX: 0.54, bodyScaleY: 0.56, headScaleX: 0.46, headScaleY: 0.42, hair: "curly_afro", hairColor: "#4D3122", mustache: true, phase: 0.4 },
  { id: 25, position: [-0.74, 0.52, -9.82], scale: 0.96, yaw: 0.48, bodyScaleX: 0.42, bodyScaleY: 0.58, headScaleX: 0.42, headScaleY: 0.45, hair: "flat_top", hairColor: "#D19E45", glasses: true, phase: 1.3 },
];

const SingleQueueSoldier3D: React.FC<{
  spec: QueueSoldier3DSpec;
  sec: number;
  terror: number;
  slamJump: number;
}> = ({ spec, sec, terror, slamJump }) => {
  const grad = getToonGradientMap();
  const shiver = terror > 0.15 ? Math.sin(sec * 34 + spec.phase * 4) * 0.025 * terror : 0;
  const jumpY = slamJump * (spec.id % 2 === 0 ? 0.24 : 0.14);
  const breath = Math.sin(sec * 2.8 + spec.phase) * 0.015;

  return (
    <group
      position={[spec.position[0] + shiver, spec.position[1] + jumpY, spec.position[2]]}
      rotation={[0, spec.yaw, 0]}
      scale={spec.scale}
    >
      <GroundShadow3D radius={0.56} opacity={0.32} />

      {/* 3D Legs */}
      <StickLimb3D root={[-0.18, 0.86, 0]} target={[-0.18, 0.02, 0]} bendDir={[0, 0.1, 0.5]} radius={0.042} hand="boot" />
      <StickLimb3D root={[0.18, 0.86, 0]} target={[0.18, 0.02, 0]} bendDir={[0, 0.1, 0.5]} radius={0.042} hand="boot" />

      {/* 3D Arms (thrown up on slam impact, otherwise rigid/relaxed!) */}
      <StickLimb3D
        root={[-spec.bodyScaleX * 0.92, 1.82 + breath, 0]}
        target={slamJump > 0.25 ? [-0.62, 2.38, 0.18] : [-spec.bodyScaleX - 0.06, 1.24, 0.12]}
        bendDir={[-0.4, -0.2, -0.15]}
        radius={0.04}
        hand="glove"
      />
      <StickLimb3D
        root={[spec.bodyScaleX * 0.92, 1.82 + breath, 0]}
        target={slamJump > 0.25 ? [0.62, 2.38, 0.18] : [spec.bodyScaleX + 0.06, 1.24, 0.12]}
        bendDir={[0.4, -0.2, -0.15]}
        radius={0.04}
        hand="glove"
      />

      {/* 3D Outlined Bean Olive Uniform Torso + Belt + Buckle + Medals */}
      <group position={[0, 1.44 + breath, 0]}>
        <mesh scale={[spec.bodyScaleX, spec.bodyScaleY, 0.36]}>
          <sphereGeometry args={[1, 18, 14]} />
          <meshToonMaterial color="#4D6D45" gradientMap={grad} />
        </mesh>
        <mesh scale={[spec.bodyScaleX * 1.08, spec.bodyScaleY * 1.07, 0.39]}>
          <sphereGeometry args={[1, 18, 14]} />
          <meshBasicMaterial color={INK} side={THREE.BackSide} />
        </mesh>
        {/* 360° Brown Belt + Gold Buckle */}
        <mesh position={[0, -0.1, 0]} scale={[spec.bodyScaleX * 1.055, 1, 0.392]}>
          <cylinderGeometry args={[1.01, 1.01, 0.115, 20]} />
          <meshToonMaterial color="#462C22" gradientMap={grad} />
        </mesh>
        <mesh position={[0, -0.1, 0.402]}>
          <boxGeometry args={[0.14, 0.12, 0.05]} />
          <meshStandardMaterial color="#F5C449" roughness={0.3} metalness={0.5} />
        </mesh>
        {/* Colorful Medal Patch */}
        <mesh position={[0.15, 0.16, 0.34]}>
          <boxGeometry args={[0.16, 0.07, 0.03]} />
          <meshBasicMaterial color="#E04556" />
        </mesh>
        <mesh position={[0.15, 0.2, 0.345]}>
          <boxGeometry args={[0.1, 0.03, 0.03]} />
          <meshBasicMaterial color="#FFD55A" />
        </mesh>
      </group>

      {/* 3D Outlined Porcelain Head + 3D Eyes/Mouth/Hair/Helmet */}
      <group position={[0, 2.38 + breath, 0.02]}>
        <mesh scale={[spec.headScaleX, spec.headScaleY, 0.37]}>
          <sphereGeometry args={[1, 18, 14]} />
          <meshToonMaterial color="#FFFDF9" gradientMap={grad} />
        </mesh>
        <mesh scale={[spec.headScaleX * 1.09, spec.headScaleY * 1.08, 0.405]}>
          <sphereGeometry args={[1, 18, 14]} />
          <meshBasicMaterial color={INK} side={THREE.BackSide} />
        </mesh>

        {/* Simple Crisp 3D Cartoon Eyes & Nervous Mouth on Front (+Z) */}
        {([-1, 1] as const).map((side) => (
          <mesh key={side} position={[side * 0.13, 0.04, 0.35]}>
            <sphereGeometry args={[terror > 0.3 ? 0.056 : 0.046, 10, 10]} />
            <meshBasicMaterial color={INK} />
          </mesh>
        ))}
        <mesh position={[0, -0.14, 0.355]}>
          <boxGeometry args={[0.14, terror > 0.3 ? 0.06 : 0.032, 0.025]} />
          <meshBasicMaterial color={INK} />
        </mesh>

        {spec.mustache && (
          <mesh position={[0, -0.07, 0.36]} scale={[1.5, 0.42, 0.5]}>
            <sphereGeometry args={[0.09, 10, 8]} />
            <meshBasicMaterial color={spec.hairColor} />
          </mesh>
        )}

        {spec.glasses &&
          ([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * 0.13, 0.04, 0.375]}>
              <torusGeometry args={[0.075, 0.015, 6, 14]} />
              <meshBasicMaterial color="#252036" />
            </mesh>
          ))}

        {/* Unique 3D Hairstyles & Military Headgear (looks 100% volumetric from ALL 360°!) */}
        {spec.hair === "flat_top" && (
          <mesh position={[0, spec.headScaleY * 0.92, -0.02]}>
            <boxGeometry args={[spec.headScaleX * 1.9, 0.3, 0.68]} />
            <meshToonMaterial color={spec.hairColor} gradientMap={grad} />
          </mesh>
        )}
        {spec.hair === "pompadour" && (
          <mesh position={[0, spec.headScaleY * 0.9, 0.08]} rotation={[-0.25, 0, 0]} scale={[1.05, 0.72, 1.35]}>
            <sphereGeometry args={[0.38, 14, 12]} />
            <meshToonMaterial color={spec.hairColor} gradientMap={grad} />
          </mesh>
        )}
        {spec.hair === "spiky" && (
          <group position={[0, spec.headScaleY * 0.85, 0]}>
            {[-0.2, 0, 0.2].map((sx, i) => (
              <mesh key={i} position={[sx, 0.12, 0]} rotation={[0, 0, -sx * 1.2]}>
                <coneGeometry args={[0.14, 0.34, 6]} />
                <meshToonMaterial color={spec.hairColor} gradientMap={grad} />
              </mesh>
            ))}
          </group>
        )}
        {spec.hair === "curly_afro" && (
          <mesh position={[0, spec.headScaleY * 0.65, -0.05]}>
            <sphereGeometry args={[0.48, 14, 12]} />
            <meshToonMaterial color={spec.hairColor} gradientMap={grad} />
          </mesh>
        )}
        {spec.hair === "high_bun" && (
          <group>
            <mesh position={[0, 0.14, -0.04]} scale={[spec.headScaleX * 1.03, spec.headScaleY * 0.85, 0.38]}>
              <sphereGeometry args={[1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshToonMaterial color={spec.hairColor} gradientMap={grad} />
            </mesh>
            <mesh position={[0, spec.headScaleY + 0.14, -0.08]}>
              <sphereGeometry args={[0.2, 12, 12]} />
              <meshToonMaterial color={spec.hairColor} gradientMap={grad} />
            </mesh>
          </group>
        )}
        {spec.hair === "beret" && (
          <mesh position={[-0.08, spec.headScaleY * 0.82, 0]} rotation={[0, 0, 0.24]} scale={[1.25, 0.42, 1.15]}>
            <sphereGeometry args={[0.38, 16, 12]} />
            <meshToonMaterial color={spec.beretColor ?? "#9E3540"} gradientMap={grad} />
          </mesh>
        )}
        {spec.hair === "pot_helmet" && (
          <mesh position={[0, 0.1, 0]} scale={[spec.headScaleX * 1.18, spec.headScaleY * 0.98, 0.45]}>
            <sphereGeometry args={[1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshToonMaterial color="#4D6D45" gradientMap={grad} />
          </mesh>
        )}
      </group>
    </group>
  );
};

/**
 * Full 3D Queue of 26 Unique Volumetric Soldiers + Wooden "1 MIN MAX! WAIT IN LINE ->" Signpost + Stanchions!
 */
export const ToonSoldierQueue3D: React.FC<{
  sec: number;
  hideSoldierZero?: boolean;
  terror?: number;
  slamImpact?: number;
}> = ({ sec, hideSoldierZero = false, terror = 0, slamImpact = 0 }) => {
  const queueSignTex = useMemo(() => {
    const sc = document.createElement("canvas");
    sc.width = 256;
    sc.height = 144;
    const ctx = sc.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#F5EBD6";
      ctx.fillRect(0, 0, 256, 144);
      ctx.strokeStyle = "#4A593C";
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, 244, 132);
      ctx.fillStyle = "#C9434F";
      ctx.font = "900 32px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("1 MIN MAX!", 128, 50);
      ctx.fillStyle = "#263320";
      ctx.font = "800 24px sans-serif";
      ctx.fillText("WAIT IN LINE →", 128, 100);
    }
    const tex = new THREE.CanvasTexture(sc);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      queueSignTex.dispose();
    };
  }, [queueSignTex]);

  const signWobbleZ = Math.sin(sec * 52) * slamImpact * 0.085;

  return (
    <group name="ToonSoldierQueue3DRoot">
      {/* Worn dirt queue footpath */}
      {[
        [-2.75, -0.15],
        [-3.55, -0.15],
        [-4.68, -0.26],
        [-5.82, -0.45],
        [-6.95, -0.78],
        [-8.0, -1.34],
        [-8.82, -2.2],
        [-9.22, -3.32],
        [-8.95, -4.48],
        [-8.12, -5.36],
        [-6.98, -5.88],
        [-5.78, -6.18],
        [-4.56, -6.36],
        [-3.35, -6.48],
        [-2.14, -6.56],
        [-0.92, -6.62],
        [0.3, -6.65],
        [1.52, -6.68],
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0.008, pz]} rotation={[-Math.PI / 2, 0, idx * 0.25]}>
          <circleGeometry args={[0.74, 12]} />
          <meshStandardMaterial color="#B5A47A" roughness={0.94} transparent opacity={0.56} />
        </mesh>
      ))}

      {/* Painted waiting threshold chalk line */}
      <mesh position={[-3.06, 0.015, -0.15]}>
        <boxGeometry args={[0.12, 0.022, 1.06]} />
        <meshStandardMaterial color="#F5EED8" roughness={0.78} />
      </mesh>

      {/* Stanchion posts & rope */}
      {[
        [-2.72, -0.92],
        [-4.02, -1.04],
        [-5.26, -1.24],
        [-6.48, -1.58],
        [-7.58, -2.14],
      ].map(([sx, sz], idx, arr) => {
        const next = arr[idx + 1];
        return (
          <group key={idx}>
            {idx > 0 && (
              <>
                <mesh position={[sx, 0.44, sz]}>
                  <boxGeometry args={[0.085, 0.88, 0.085]} />
                  <meshStandardMaterial color="#7B573B" roughness={0.8} />
                </mesh>
                <mesh position={[sx, 0.9, sz]}>
                  <sphereGeometry args={[0.055, 8, 8]} />
                  <meshStandardMaterial color="#E7B455" roughness={0.35} metalness={0.45} />
                </mesh>
              </>
            )}
            {next &&
              (() => {
                const dx = next[0] - sx;
                const dz = next[1] - sz;
                const len = Math.hypot(dx, dz);
                const ang = Math.atan2(dx, dz);
                return (
                  <mesh
                    position={[(sx + next[0]) * 0.5, 0.72, (sz + next[1]) * 0.5]}
                    rotation={[Math.PI / 2, 0, -ang]}
                  >
                    <cylinderGeometry args={[0.024, 0.024, len, 6]} />
                    <meshStandardMaterial color="#DFCFA8" roughness={0.85} />
                  </mesh>
                );
              })()}
          </group>
        );
      })}

      {/* Wooden "1 MIN MAX! WAIT IN LINE ->" Signpost (double-sided wooden board for 360° orbit!) */}
      <group position={[-2.72, 0, -0.92]} rotation={[0, 0.14, signWobbleZ]}>
        <mesh position={[0, 0.86, 0]}>
          <boxGeometry args={[0.095, 1.72, 0.095]} />
          <meshStandardMaterial color="#7B573B" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.56, 0.04]}>
          <boxGeometry args={[0.84, 0.48, 0.06]} />
          <meshStandardMaterial color="#563822" roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.56, 0.075]}>
          <planeGeometry args={[0.78, 0.42]} />
          <meshBasicMaterial map={queueSignTex} toneMapped={false} />
        </mesh>
      </group>

      {/* All 26 True 3D Volumetric Queuing Soldiers! */}
      {SOLDIERS_3D.map((s) => {
        if (hideSoldierZero && s.id === 0) return null;
        return (
          <SingleQueueSoldier3D
            key={s.id}
            spec={s}
            sec={sec}
            terror={terror}
            slamJump={slamImpact}
          />
        );
      })}
    </group>
  );
};
