import React from "react";
import { Easing, interpolate } from "remotion";
import { HairDryerBlock } from "../stage/PhotoBoothStage";
import { FeatherMesh } from "../stage/SceneProps3D";

/**
 * Animated 3D Red Hairdryer + Stuffed White Feathers on the wooden camp prep table
 * during Shot 3 (4.0s – 5.8s).
 *
 * Exact resting world transform in `PhotoBoothStage.tsx`:
 * - Table group: [-2.62, 0, 1.38]
 * - HairDryerBlock local: [0.2, 1.18, 0.0], rotation: [0, Math.PI, 0], scale: 1.06
 * - World resting center: [-2.42, 1.18, 1.38], dark nozzle opening pointing LEFT at [-2.685, 1.328, 1.38]!
 *
 * Returns cleanly to its EXACT resting transform by sec = 4.98s so Shot 4 & 00:00 of MainShort60s match 100%!
 */
export const SabotagedHairDryer3D: React.FC<{ sec: number }> = ({ sec }) => {
  // Active stuffing window: 4.25s .. 4.98s
  const isStuffing = sec >= 4.25 && sec < 4.98;
  const stuffP = interpolate(sec, [4.25, 4.95], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Gentle lift & tilt toward the Prankster during stuffing, settling smoothly back onto its pad at 4.95s!
  const liftEnv = Math.sin(stuffP * Math.PI);
  const cramJostle = isStuffing ? Math.sin(stuffP * Math.PI * 7) * 0.04 * liftEnv : 0;

  const dryerX = -2.42 - liftEnv * 0.05 + cramJostle;
  const dryerY = 1.18 + liftEnv * 0.14;
  const dryerZ = 1.38;
  const dryerRotZ = -liftEnv * 0.24 + cramJostle * 0.8;

  // 6 crisp white feathers visibly plunging directly into the dark red-hairdryer nozzle bore!
  const stuffedFeathers = [
    { start: 4.26, end: 4.52, dy: 0.04, dz: 0.04, rotZ: 1.15 },
    { start: 4.33, end: 4.6, dy: -0.02, dz: -0.03, rotZ: 1.55 },
    { start: 4.41, end: 4.68, dy: 0.06, dz: 0.02, rotZ: 0.95 },
    { start: 4.5, end: 4.76, dy: -0.04, dz: 0.05, rotZ: 1.8 },
    { start: 4.58, end: 4.85, dy: 0.03, dz: -0.02, rotZ: 1.25 },
    { start: 4.66, end: 4.93, dy: -0.01, dz: 0.01, rotZ: 1.5 },
  ];

  // Two cheeky white feather tips briefly sticking out of nozzle before getting tucked flush inside!
  const pokeFade = interpolate(sec, [4.86, 5.05], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Exact world coordinates of the hairdryer's dark nozzle opening as it lifts/tilts!
  const nozzleWorldX = dryerX - 0.255;
  const nozzleWorldY = dryerY + 0.14 - Math.sin(dryerRotZ) * 0.22;

  return (
    <group name="SabotagedHairDryer3D">
      {/* Only render animated hairdryer while PhotoBoothSet's static shelf dryer is hidden */}
      {isStuffing && (
        <HairDryerBlock
          position={[dryerX, dryerY, dryerZ]}
          rotation={[0, Math.PI, dryerRotZ]}
          scale={1.06}
        />
      )}

      {/* White feathers being shoved straight into the dark hairdryer nozzle opening! */}
      {sec >= 4.25 &&
        sec <= 5.05 &&
        stuffedFeathers.map((f, idx) => {
          const p = interpolate(sec, [f.start, f.end], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.in(Easing.quad),
          });
          if (p <= 0.01 || p >= 0.99) return null;

          // Plunge from Prankster's gloved cramming hand directly into the dark nozzle mouth!
          const fx = interpolate(p, [0, 1], [nozzleWorldX - 0.24, nozzleWorldX + 0.04]);
          const fy = interpolate(p, [0, 1], [nozzleWorldY + f.dy, nozzleWorldY]);
          const fz = interpolate(p, [0, 1], [1.38 + f.dz, 1.38]);
          const fScale = interpolate(p, [0, 0.72, 1], [1.18, 0.95, 0.42]);

          return (
            <FeatherMesh
              key={idx}
              position={[fx, fy, fz]}
              rotation={[0.15, sec * 2.5 + idx, f.rotZ]}
              scale={fScale}
              opacity={1 - Math.max(0, (p - 0.8) * 5)}
            />
          );
        })}

      {/* Tiny white down wisps poking playfully out of the dark nozzle tip right after cramming */}
      {sec >= 4.78 && sec <= 5.06 && pokeFade > 0.02 && (
        <group position={[nozzleWorldX - 0.02, nozzleWorldY, 1.38]}>
          <FeatherMesh
            position={[-0.03, 0.02, 0.02]}
            rotation={[0.1, 0.4, 1.25]}
            scale={0.62 * pokeFade}
            opacity={pokeFade}
          />
          <FeatherMesh
            position={[-0.02, -0.02, -0.02]}
            rotation={[-0.1, -0.3, 1.75]}
            scale={0.54 * pokeFade}
            opacity={pokeFade}
          />
        </group>
      )}
    </group>
  );
};

/**
 * The Single Loose White Bait Feather discreetly blown by the Prankster Soldier at 5.18s
 * right through the open olive tent vestibule doorway toward Pip seated inside!
 */
export const BaitFeather3D: React.FC<{ sec: number }> = ({ sec }) => {
  if (sec < 5.16) return null;

  const flightP = interpolate(sec, [5.18, 5.98], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // High-contrast flight path right from Prankster's lips [-2.88, 2.38, 1.28]
  // cleanly across the open olive tent doorway [-1.72, 2.48, 0.65]
  // into the upper-left teal backdrop inside the tent [-1.08, 3.22, 0.48]!
  const fx = interpolate(flightP, [0, 0.52, 1], [-2.88, -1.72, -1.08]);
  const fy =
    interpolate(flightP, [0, 0.52, 1], [2.36, 2.48, 3.22]) +
    Math.sin(sec * 7.5) * 0.1 * (1 - flightP * 0.4);
  const fz = interpolate(flightP, [0, 0.52, 1], [1.28, 0.68, 0.48]);

  // Delicate airy blow puff rings expanding right out of the Prankster's lips (5.18s..5.52s)
  const puffP = interpolate(sec, [5.18, 5.52], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });

  return (
    <group name="BaitFeather3D">
      <FeatherMesh
        position={[fx, fy, fz]}
        rotation={[
          0.14 + Math.sin(sec * 5.2) * 0.35,
          sec * 2.2,
          -0.68 + Math.cos(sec * 6.0) * 0.32,
        ]}
        scale={sec < 5.8 ? 1.65 : 1.18}
        opacity={1}
      />

      {/* Subtle comic air-puff rings right as Prankster goes "pffft!" */}
      {puffP > 0.01 && puffP < 0.99 && (
        <group position={[-2.95 + puffP * 0.85, 2.38 + puffP * 0.14, 1.26 - puffP * 0.28]}>
          {[0, 1].map((idx) => {
            const r = 0.05 + (puffP + idx * 0.12) * 0.22;
            const alpha = Math.max(0, (1 - puffP) * (0.65 - idx * 0.2));
            return (
              <mesh key={idx} position={[idx * -0.14, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[r, 0.014, 8, 20]} />
                <meshBasicMaterial
                  color="#FFFFFF"
                  transparent
                  opacity={alpha}
                  toneMapped={false}
                  depthWrite={false}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};
