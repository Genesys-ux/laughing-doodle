import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate } from "remotion";
import { HairDryerBlock } from "./PhotoBoothStage";
import { getProceduralFeatherGeos } from "./ProceduralEnvironmentGeometry";
import { getPBRTextures } from "./ProceduralPBRMaterials";

/**
 * Detailed Procedurally Modelled 3D Feather with:
 * - Tapered S-curved central rachis quill shaft & warm ivory calamus base
 * - Double-curved asymmetrical 3D feather vane with physical diagonal V-notched barb splits,
 *   aerodynamic helical twist, diagonal barb PBR normal/roughness relief & silky pearl sheen
 * - 10 wispy arched 3D basal plumulaceous down filaments sprouting around the lower quill
 */
export const FeatherMesh: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  opacity?: number;
}> = ({ position, rotation = [0, 0, 0], scale = 1, opacity = 1 }) => {
  const featherGeos = useMemo(() => getProceduralFeatherGeos(), []);
  const vanePBR = useMemo(() => getPBRTextures("featherVane", 1, 1), []);
  const quillPBR = useMemo(() => getPBRTextures("enamel", 1, 2), []);
  const isFading = opacity < 0.99;

  return (
    <group position={position} rotation={rotation} scale={scale * 0.56}>
      {/* S-curved tapered central quill shaft (ivory calamus -> bright pearl apex) */}
      <mesh geometry={featherGeos.rachis}>
        <meshPhysicalMaterial
          vertexColors
          map={quillPBR.map}
          normalMap={quillPBR.normalMap}
          normalScale={quillPBR.clearcoatNormalScale}
          clearcoatNormalMap={quillPBR.normalMap}
          clearcoatNormalScale={quillPBR.clearcoatNormalScale}
          roughness={0.34}
          clearcoat={0.45}
          clearcoatRoughness={0.22}
          emissive="#EDE6DA"
          emissiveIntensity={0.14}
          transparent={isFading}
          opacity={opacity}
        />
      </mesh>

      {/* Asymmetrical 3D-cupped feather vane with physical barb notches & diagonal barb PBR sheen */}
      <mesh geometry={featherGeos.vane}>
        <meshPhysicalMaterial
          vertexColors
          map={vanePBR.map}
          normalMap={vanePBR.normalMap}
          normalScale={vanePBR.normalScale}
          roughnessMap={vanePBR.roughnessMap}
          roughness={1}
          sheen={0.78}
          sheenRoughness={0.44}
          sheenColor="#D6EEFF"
          emissive="#DDF0FF"
          emissiveIntensity={0.22}
          side={THREE.DoubleSide}
          transparent={isFading}
          opacity={opacity}
        />
      </mesh>

      {/* Delicate 3D basal plumulaceous down filaments curling organically off the lower quill */}
      <mesh geometry={featherGeos.down}>
        <meshPhysicalMaterial
          vertexColors
          map={vanePBR.map}
          normalMap={vanePBR.normalMap}
          normalScale={vanePBR.clearcoatNormalScale}
          roughness={0.68}
          sheen={0.85}
          sheenRoughness={0.6}
          sheenColor="#FFFFFF"
          emissive="#E8F4FF"
          emissiveIntensity={0.18}
          side={THREE.DoubleSide}
          transparent={isFading}
          opacity={opacity * 0.92}
        />
      </mesh>
    </group>
  );
};

/**
 * Deterministic 3D choreography for the Hero Feather + all 20 Feather Friends
 * across the full 60-second (1800-frame) story timeline.
 */
export const StoryFeathers3D: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const sec = frame / fps;

  // Deterministic parameters for the 20 feather friends introduced in Plan B (24–33s)
  const twentyFeathers = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => {
        const angle = (i / 20) * Math.PI * 2;
        const ring = 0.65 + ((i * 0.41) % 1.45);
        return {
          id: i,
          angle,
          ring,
          speed: 1.4 + (i % 5) * 0.35,
          yOffset: ((i * 0.37) % 2.4) - 0.6,
          zLayer: -1.4 + ((i * 0.53) % 3.6), // spans foreground, Pip plane & background!
          scale: 0.72 + (i % 4) * 0.16,
          spinPhase: i * 1.13,
          delay: (i % 7) * 0.12,
        };
      }),
    [],
  );

  // ---------- HERO FEATHER TRAJECTORY (Scenes 2, 3, 4, 5) ----------
  let heroVisible = false;
  let hx = 0;
  let hy = 2.6;
  let hz = 0.2;
  let hRot: [number, number, number] = [0, 0, 0.4];

  if (sec >= 6.8 && sec < 11.4) {
    // Scene 2: Drifts gracefully from upper-left foreground straight onto Pip's potato face (y≈2.55, z≈0.12)
    heroVisible = true;
    if (sec < 9.35) {
      const p = interpolate(sec, [6.8, 8.7], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = interpolate(p, [0, 1], [-1.25, 0.04]) + Math.sin(sec * 3.8) * 0.12 * (1 - p);
      hy = interpolate(p, [0, 1], [3.8, 2.26]) + Math.sin(sec * 5.2) * 0.025 * p;
      hz = interpolate(p, [0, 1], [1.45, 0.14]);
      hRot = [0.15, sec * 1.2 * (1 - p), 0.92 + Math.sin(sec * 7) * 0.1];
    } else {
      // Blasted wildly forward/up on ACHOO! (9.35s)
      const p = interpolate(sec, [9.35, 11.2], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      hx = 0.02 + p * 1.9;
      hy = 2.38 + Math.sin(p * Math.PI) * 1.35 + p * 0.8;
      hz = 0.18 + p * 3.4;
      hRot = [p * 6, p * 9, p * 11];
    }
  } else if (sec >= 15.1 && sec < 22.8) {
    // Scene 3: Drifts smugly right back onto Pip's face -> gets launched into orbit at 20.8s mega-sneeze!
    heroVisible = true;
    if (sec < 20.8) {
      const p = interpolate(sec, [15.1, 16.7], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      const clingWiggle = sec > 16.8 ? Math.sin(sec * 24) * 0.035 : 0;
      hx = interpolate(p, [0, 1], [1.05, 0.05]) + clingWiggle;
      hy = interpolate(p, [0, 1], [3.75, 2.28]) + Math.cos(sec * 18) * 0.02 * p;
      hz = interpolate(p, [0, 1], [1.1, 0.16]);
      hRot = [0.1, 0, -0.78 + Math.sin(sec * 8) * 0.12];
    } else {
      const p = interpolate(sec, [20.8, 22.7], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      hx = -p * 3.5;
      hy = 2.38 + Math.sin(p * Math.PI) * 1.6;
      hz = 0.24 - p * 3.2;
      hRot = [p * 12, p * 8, p * 14];
    }
  } else if (sec >= 24.1 && sec < 31.5) {
    // Scene 4 (Plan B): Floats teasingly HIGH near ceiling while Pip fetches hair dryer & climbs stool,
    // dodges Pip's 4 multi-directional sweeps, then rockets into hallway & loops back with 20 friends!
    heroVisible = true;
    if (sec < 27.05) {
      // Floats high near upper-right ceiling — tempting Pip to climb onto the swivel stool!
      const p = interpolate(sec, [24.1, 25.5], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = interpolate(p, [0, 1], [-0.35, 0.84]) + Math.sin(sec * 3.6) * 0.14;
      hy = interpolate(p, [0, 1], [2.45, 3.36]) + Math.cos(sec * 3.2) * 0.14;
      hz = 0.24;
      hRot = [0.1, sec * 1.4, 0.45 + Math.sin(sec * 5) * 0.15];
    } else if (sec < 27.78) {
      // Dodges Sweep 1 (UP-RIGHT blast) -> zips high across to UPPER-LEFT!
      const p = interpolate(sec, [27.05, 27.78], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });
      hx = interpolate(p, [0, 1], [0.84, -0.96]);
      hy = 3.36 + Math.sin(p * Math.PI) * 0.42;
      hz = 0.24;
      hRot = [p * 4, sec * 4.5, -0.65 + p * 2.2];
    } else if (sec < 28.55) {
      // Dodges Sweep 2 (UP-LEFT blast) -> dives down to LOW-LEFT in wide-open left space!
      const p = interpolate(sec, [27.78, 28.55], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });
      hx = -0.96 - Math.sin(p * Math.PI) * 0.22;
      hy = interpolate(p, [0, 1], [3.38, 1.98]);
      hz = 0.26;
      hRot = [p * 5, sec * 5.2, 0.85 - p * 2.4];
    } else if (sec < 29.05) {
      // Dodges Sweep 3 (LOW-LEFT blast) -> shoots high diagonally UP-RIGHT above console into Sweep 4!
      const p = interpolate(sec, [28.55, 29.05], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = interpolate(p, [0, 1], [-0.96, 0.88]);
      hy = interpolate(p, [0, 1], [1.98, 3.24]) + Math.sin(p * Math.PI) * 0.35;
      hz = 0.26;
      hRot = [p * 4, sec * 6, 0.5];
    } else if (sec < 30.35) {
      // Caught DEAD-ON by Sweep 4! Blasted violently deep into the hallway!
      const p = interpolate(sec, [29.05, 30.35], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = 0.88 + Math.sin(p * Math.PI) * 1.1 - p * 3.2;
      hy = 3.24 + Math.sin(p * Math.PI) * 0.85;
      hz = 0.26 - p * 4.3;
      hRot = [p * 11, p * 15, p * 10];
    } else {
      // Loops dramatically around left doorway back toward Pip with 20 friends!
      const p = interpolate(sec, [30.35, 31.5], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });
      const arcAngle = p * Math.PI;
      hx = -2.35 + Math.sin(arcAngle) * -1.1 + p * 2.45;
      hy = 2.45 + Math.sin(arcAngle) * 1.05;
      hz = -4.02 + p * 4.4;
      hRot = [p * 6, p * 12, p * 8];
    }
  } else if (sec >= 34.4 && sec < 37.6) {
    // Scene 5 (Discovery): One cheeky feather drifts right onto defeated Pip's face -> triggers resigned ACHOO at 36.3s!
    heroVisible = true;
    if (sec < 36.3) {
      const p = interpolate(sec, [34.4, 36.0], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = interpolate(p, [0, 1], [-0.95, 0.08]) + Math.sin(sec * 3.4) * 0.1 * (1 - p);
      hy = interpolate(p, [0, 1], [3.7, 2.14]); // lower because Pip is slumped defeated!
      hz = interpolate(p, [0, 1], [0.8, 0.2]);
      hRot = [0.2, sec * 1.1, 0.6];
    } else {
      const p = interpolate(sec, [36.3, 37.5], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      hx = 0.08 + p * 1.8;
      hy = 2.08 + p * 1.4;
      hz = 0.22 + p * 2.2;
      hRot = [p * 8, p * 9, p * 10];
    }
  }

  // ---------- 20 FEATHER FRIENDS (Scenes 4 -> 7: 30.75s to 60s) ----------
  const showTwenty = sec >= 30.75;

  return (
    <group name="StoryFeathers3D">
      {heroVisible && (
        <FeatherMesh position={[hx, hy, hz]} rotation={hRot} scale={1.15} />
      )}

      {showTwenty &&
        twentyFeathers.map((f) => {
          // Entry swirl from left-back hallway right after Pip tumbles & scrambles back up (30.8s -> 32.7s)
          const enterP = interpolate(sec, [30.8 + f.delay, 32.5 + f.delay], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          });
          if (enterP <= 0.01) return null;

          // Swirling storm motion in Scene 4 (31-33.8s), calmer snowfall drift in Scene 5 (33.8-47.5s)
          const stormFactor = interpolate(sec, [33.3, 34.8], [1, 0.28], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });

          // Radial blow-away ring when Pip executes the deliberate pre-sneeze at 47.5s!
          const preSneezeBlow = interpolate(sec, [47.5, 48.6], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          });

          // Drift gently back into the wide ruined booth ruins during Scene 7 payoff (53-60s)
          const ruinsDrift = interpolate(sec, [53.5, 56.5], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });

          const orbitAngle = f.angle + sec * f.speed * stormFactor;
          const baseRadius = 0.85 + f.ring * 0.72 * (0.85 + 0.22 * Math.sin(sec * 1.4 + f.spinPhase));
          const blowRadius = preSneezeBlow * (1 - ruinsDrift * 0.45) * 2.55;

          const startX = -3.4;
          const startY = 3.2;
          const startZ = -3.6;

          const activeX = Math.cos(orbitAngle) * (baseRadius + blowRadius);
          const activeY =
            2.45 +
            f.yOffset * 0.65 +
            Math.sin(sec * 1.8 + f.spinPhase) * 0.32 +
            preSneezeBlow * 0.55;
          // Push feathers gently away from directly obscuring Pip's face during sneaky grin (38..47s)
          const clearFace =
            sec > 38 && sec < 47.4 && Math.abs(activeX) < 0.55 ? (activeX >= 0 ? 0.58 : -0.58) : activeX;
          const activeZ =
            f.zLayer * 0.5 +
            Math.sin(orbitAngle) * 0.55 -
            preSneezeBlow * 1.2 * (1 - ruinsDrift * 0.3);

          const fx = startX + (clearFace - startX) * enterP;
          const fy = startY + (activeY - startY) * enterP;
          const fz = startZ + (activeZ - startZ) * enterP;

          return (
            <FeatherMesh
              key={f.id}
              position={[fx, fy, fz]}
              rotation={[
                Math.sin(sec * 2.4 + f.spinPhase) * 0.8,
                sec * (1.2 + stormFactor * 2.5) + f.spinPhase,
                Math.cos(sec * 2.1 + f.spinPhase) * 0.9,
              ]}
              scale={f.scale}
              opacity={enterP}
            />
          );
        })}
    </group>
  );
};

/**
 * Stylized translucent 3D Wind Cone + Swirling Airflow Rings dynamically anchored
 * to the exact hair dryer nozzle position & multi-directional sweep angle!
 */
export const WindBlast3D: React.FC<{
  frame: number;
  fps: number;
  origin: [number, number, number];
  worldAngle: number;
  strength: number;
}> = ({ frame, fps, origin, worldAngle, strength }) => {
  const sec = frame / fps;
  if (strength <= 0.02) return null;

  return (
    <group name="WindBlastOverlay3D" position={origin} rotation={[0, 0, worldAngle - Math.PI / 2]}>
      {/* Soft luminous wind cone flaring cleanly OUTWARD from narrow nozzle (y=0) to wide blast (y=1.85) */}
      <mesh position={[0, 0.92, 0]} scale={[strength, 1, strength]}>
        <cylinderGeometry args={[0.56, 0.08, 1.85, 20, 1, true]} />
        <meshBasicMaterial
          color="#C8EEFF"
          transparent
          opacity={0.3 * strength}
          toneMapped={false}
          side={2}
          depthWrite={false}
        />
      </mesh>
      {/* Animated airflow rush rings shooting straight out of the hair dryer nozzle */}
      {[0, 1, 2, 3].map((idx) => {
        const cycle = (sec * 4.8 + idx * 0.25) % 1;
        const y = 0.08 + cycle * 1.72;
        const r = 0.08 + cycle * 0.44;
        return (
          <mesh key={idx} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.022, 8, 24]} />
            <meshBasicMaterial
              color="#FFFFFF"
              transparent
              opacity={(1 - cycle) * 0.68 * strength}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Flying-then-dropped smoking Hair Dryer (launches from Pip's slipping hand at 29.90s!) +
 * Floor-Splat Comic Dust Puff (30.38s) + Back-Wall Crash Dust Cloud (58.2s–60s).
 */
export const WreckageFX3D: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const sec = frame / fps;
  const showDroppedDryer = sec >= 29.9;

  // Parabolic comedic tumble of the hair dryer flying out of Pip's hand during the stool-spin fall!
  let dryerX = 0.92;
  let dryerY = 0.24;
  let dryerZ = 0.12;
  let dryerRot: [number, number, number] = [1.38, 0.42, 0.3];

  if (sec >= 29.9 && sec < 30.48) {
    if (sec < 30.32) {
      const u = (sec - 29.9) / 0.42;
      dryerX = 0.42 + (0.86 - 0.42) * u;
      dryerY = 2.38 * (1 - u * u) + 0.24 * (u * u) + Math.sin(u * Math.PI) * 0.62;
      dryerZ = 0.14 - 0.02 * u;
      dryerRot = [u * 5.2, u * 4.1, u * 6.8];
    } else {
      // Crisp floor bounce settle at [0.92, 0.24, 0.12]!
      const u = (sec - 30.32) / 0.16;
      dryerX = 0.86 + (0.92 - 0.86) * u;
      dryerY = 0.24 + Math.sin(u * Math.PI) * 0.26;
      dryerZ = 0.12;
      dryerRot = [
        1.38 + (1 - u) * 0.8,
        0.42 + (1 - u) * 0.6,
        0.3 + (1 - u) * 0.9,
      ];
    }
  }

  // Comedic dust burst when Pip splats onto the booth floor off the spinning stool (30.38s)!
  const splatDustP = interpolate(sec, [30.38, 31.02], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Dust puff cloud bursting up behind the booth right when the last wall slams flat (58.45s)!
  const dustP = interpolate(sec, [58.42, 59.95], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const dustPuffs = useMemo(
    () => [
      { x: -1.65, z: -2.6, s: 0.65, vx: -0.7, vy: 0.9 },
      { x: -0.85, z: -3.2, s: 0.85, vx: -0.35, vy: 1.25 },
      { x: 0.0, z: -3.4, s: 0.95, vx: 0.05, vy: 1.45 },
      { x: 0.92, z: -3.1, s: 0.82, vx: 0.42, vy: 1.2 },
      { x: 1.68, z: -2.5, s: 0.62, vx: 0.72, vy: 0.85 },
      { x: -0.4, z: -2.0, s: 0.58, vx: -0.2, vy: 0.95 },
      { x: 0.55, z: -1.9, s: 0.6, vx: 0.25, vy: 0.9 },
    ],
    [],
  );

  const dryerShadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0.0, "rgba(12, 16, 10, 0.72)");
      grad.addColorStop(0.45, "rgba(14, 19, 12, 0.38)");
      grad.addColorStop(1.0, "rgba(16, 22, 14, 0.0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      dryerShadowTex.dispose();
    };
  }, [dryerShadowTex]);

  const dryerFloorContactOpacity = Math.max(0, Math.min(1, 1 - (dryerY - 0.24) * 1.15)) * 0.76;

  return (
    <group name="WreckageFX3D">
      {/* Grounded contact AO shadow beneath the dropped red hairdryer on the tent floor */}
      {showDroppedDryer && dryerFloorContactOpacity > 0.02 && (
        <mesh
          position={[dryerX, 0.168, dryerZ]}
          rotation={[-Math.PI / 2, 0, 0.42]}
        >
          <planeGeometry args={[0.64, 0.44]} />
          <meshBasicMaterial
            map={dryerShadowTex}
            transparent
            opacity={dryerFloorContactOpacity}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* Flying / dropped hair dryer lying askew on the booth floor with lazy rising smoke puffs */}
      {showDroppedDryer && (
        <group position={[dryerX, dryerY, dryerZ]}>
          <HairDryerBlock rotation={dryerRot} scale={0.95} />
          {sec >= 52 &&
            [0, 1, 2].map((idx) => {
              const p = (sec * 0.7 + idx * 0.33) % 1;
              return (
                <mesh
                  key={idx}
                  position={[
                    0.18 + Math.sin(sec * 2 + idx) * 0.08,
                    0.15 + p * 0.85,
                    0.05,
                  ]}
                  scale={0.5 + p * 1.1}
                >
                  <sphereGeometry args={[0.09, 10, 10]} />
                  <meshBasicMaterial
                    color="#E8EDF5"
                    transparent
                    opacity={(1 - p) * 0.48}
                    depthWrite={false}
                  />
                </mesh>
              );
            })}
        </group>
      )}

      {/* Comedic floor-splat dust puff right when Pip tumbles off the spinning stool! */}
      {splatDustP > 0.01 && splatDustP < 0.99 && (
        <group position={[-0.68, 0.24, 0.14]}>
          {[
            { vx: -0.65, vy: 0.32, s: 0.34 },
            { vx: -0.32, vy: 0.52, s: 0.42 },
            { vx: 0.28, vy: 0.48, s: 0.38 },
            { vx: 0.62, vy: 0.28, s: 0.32 },
          ].map((p, idx) => (
            <mesh
              key={idx}
              position={[p.vx * splatDustP, p.vy * splatDustP, 0]}
              scale={p.s * (0.45 + splatDustP * 1.1)}
            >
              <sphereGeometry args={[0.42, 12, 12]} />
              <meshBasicMaterial
                color="#FFF8EE"
                transparent
                opacity={Math.max(0, (1 - splatDustP) * 0.78)}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Dramatic comic dust burst when the back wall slams flat at 58.45s */}
      {dustP > 0.01 && dustP < 0.99 && (
        <group>
          {dustPuffs.map((d, idx) => (
            <mesh
              key={idx}
              position={[
                d.x + d.vx * dustP,
                0.28 + d.vy * dustP,
                d.z - dustP * 0.5,
              ]}
              scale={d.s * (0.45 + dustP * 1.25)}
            >
              <sphereGeometry args={[0.55, 14, 14]} />
              <meshBasicMaterial
                color="#F7F1E8"
                transparent
                opacity={Math.max(0, (1 - dustP) * 0.82)}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};
