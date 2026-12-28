import React, { useMemo } from "react";
import { Easing, interpolate } from "remotion";
import { evaluateHairDryerSweep } from "../character/motionEngine";
import { FeatherMesh } from "../stage/SceneProps3D";

/**
 * Computes exact 3D world position & aim angle of Pip's sweeping red hairdryer nozzle
 * at any `mainSec` in [27.05, 29.58] (exact read-only mirror of `timeline.ts` math so
 * every sabotaged feather launches right from inside the dark nozzle opening!).
 */
function computeNozzleAtMainSec(mainSec: number): {
  origin: [number, number, number];
  angle: number;
} {
  const clamped = Math.max(27.05, Math.min(29.55, mainSec));
  const sweepP = (clamped - 27.05) / 2.5;
  const sw = evaluateHairDryerSweep(sweepP);

  const pxToWorld = 3.52 / 0.72 / 1536;
  const shoulderX = 512 + Math.sin(sw.torsoLean) * 268;
  const shoulderY = 1368 - 262 - Math.cos(sw.torsoLean) * 268;
  const handX = shoulderX + sw.aimHand.x;
  const handY = shoulderY + sw.aimHand.y;

  const ca = Math.cos(sw.aimAngle);
  const sa = Math.sin(sw.aimAngle);
  const lx = 84 * ca - -45 * sa;
  const ly = 84 * sa + -45 * ca;
  const nozzleCanvasX = handX + (sw.useLeft ? -lx : lx);
  const nozzleCanvasY = handY + ly;

  // Pip stands atop the red swivel stool at [0.0, 0.96, -0.28] during 27.05..29.55s
  return {
    origin: [
      (nozzleCanvasX - 512) * pxToWorld,
      0.96 + 0.035 + (1368 - nozzleCanvasY) * pxToWorld,
      -0.28 + 0.1,
    ],
    angle: sw.useLeft ? Math.PI + sw.aimAngle : -sw.aimAngle,
  };
}

/**
 * Unified 69-Second 3D Feather Choreography (`globalSec = 0..69`, `mainSec = globalSec - 6`):
 *
 * 1. **Bait Feather #1 Continuity (`globalSec 5.16s -> mainSec 11.4s`)**:
 *    Flies continuously from the Prankster's pursed lips (`5.18s`), through the olive tent entrance,
 *    hovers mischievously high near the left tent doorway during `mainSec 0..6.8s`, and dips straight
 *    from the tent entrance onto Pip's flu-sensitive nose at `mainSec 6.8..8.7s`!
 *
 * 2. **Red Hairdryer Sabotage Payoff (`mainSec 27.15s -> 63.0s`)**:
 *    - `27.15s`: 3 teaser white feathers puff right out of the red hairdryer nozzle the moment Pip turns it on!
 *    - `28.05s – 29.55s`: All 20 stuffed white feathers ERUPT directly out of the red hairdryer's dark nozzle
 *      in a sudden cartoon blast along the wind cone, exploding into a swirling tent-wide blizzard right as
 *      Pip slips off the spinning stool!
 *    - `33.8s – 63.0s`: Drifts calmly through Discovery, blasts outward on Pip's tactical pre-sneeze (`47.5s`),
 *      and lingers scattered around the wrecked tent floor into the 3-second Ending Payoff Tag!
 */
export const UnifiedFeathers3D: React.FC<{
  globalSec: number;
  mainSec: number;
}> = ({ globalSec, mainSec }) => {
  // Deterministic specs for the 20 stuffed white feathers bursting out of the red hairdryer nozzle!
  const twentyFeathers = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => {
        const angle = (i / 20) * Math.PI * 2;
        const ring = 0.65 + ((i * 0.41) % 1.45);
        // First 3 teaser feathers puff out at 27.16s, 27.28s, 27.40s; remaining 17 erupt in a dense cannon volley at 28.05s..28.44s!
        const launchMainSec = i < 3 ? 27.16 + i * 0.14 : 28.05 + (i - 3) * 0.024;
        const { origin: launchOrigin, angle: launchAngle } = computeNozzleAtMainSec(launchMainSec);
        const spread = ((i % 7) - 3) * 0.16;
        return {
          id: i,
          angle,
          ring,
          speed: 1.4 + (i % 5) * 0.35,
          yOffset: ((i * 0.37) % 2.4) - 0.6,
          zLayer: -1.4 + ((i * 0.53) % 3.6),
          scale: 0.78 + (i % 4) * 0.16,
          spinPhase: i * 1.13,
          launchMainSec,
          launchOrigin,
          launchAngle: launchAngle + spread,
          launchSpeed: 2.4 + (i % 4) * 0.45,
          // Final scattered resting spots on/around the messy wooden tent floor during the 3s ending tag
          floorX: -1.45 + ((i * 0.67) % 2.95),
          floorY: 0.22 + (i % 5) * 0.38,
          floorZ: -0.95 + ((i * 0.49) % 2.1),
        };
      }),
    [],
  );

  // ==================== 1. BAIT FEATHER #1 (SEAMLESS FROM PRANKSTER'S BLOW INTO MAIN!) ====================
  let heroVisible = false;
  let hx = 0;
  let hy = 2.6;
  let hz = 0.2;
  let hScale = 1.15;
  let hRot: [number, number, number] = [0, 0, 0.4];

  if (globalSec >= 5.16 && mainSec < 11.4) {
    heroVisible = true;
    if (globalSec < 6.0) {
      // Hook Shot 3B -> Shot 4: blown from Prankster's lips cleanly through left tent vestibule entrance!
      const p = interpolate(globalSec, [5.18, 6.0], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      hx = interpolate(p, [0, 0.52, 1], [-2.88, -1.72, -1.24]);
      hy =
        interpolate(p, [0, 0.52, 1], [2.36, 2.52, 3.24]) +
        Math.sin(globalSec * 7.5) * 0.1 * (1 - p * 0.4);
      hz = interpolate(p, [0, 0.52, 1], [1.28, 0.68, 0.56]);
      hScale = globalSec < 5.8 ? 1.65 : 1.18;
      hRot = [
        0.14 + Math.sin(globalSec * 5.2) * 0.35,
        globalSec * 2.2,
        -0.68 + Math.cos(globalSec * 6.0) * 0.32,
      ];
    } else if (mainSec < 6.8) {
      // Main 0.0s..6.8s: drifts lazily inside upper-left tent entrance eaves, waiting to strike Pip!
      const p = interpolate(mainSec, [0, 6.8], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });
      hx = interpolate(p, [0, 0.5, 1], [-1.24, -1.38, -1.25]) + Math.sin(mainSec * 1.9) * 0.14;
      hy = interpolate(p, [0, 0.5, 1], [3.24, 3.62, 3.8]) + Math.cos(mainSec * 1.7) * 0.1;
      hz = interpolate(p, [0, 1], [0.56, 1.45]);
      hScale = 1.15;
      hRot = [0.15, mainSec * 1.2, 0.45 + Math.sin(mainSec * 2.8) * 0.25];
    } else if (mainSec < 9.35) {
      // Main 6.8s..9.35s: Bait Feather #1 swoops from tent entrance straight onto Pip's flu-red nose!
      const p = interpolate(mainSec, [6.8, 8.7], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = interpolate(p, [0, 1], [-1.25, 0.04]) + Math.sin(mainSec * 3.8) * 0.12 * (1 - p);
      hy = interpolate(p, [0, 1], [3.8, 2.26]) + Math.sin(mainSec * 5.2) * 0.025 * p;
      hz = interpolate(p, [0, 1], [1.45, 0.14]);
      hRot = [0.15, mainSec * 1.2 * (1 - p), 0.92 + Math.sin(mainSec * 7) * 0.1];
    } else {
      // Blasted wildly forward/up on ACHOO #1 (9.35s)
      const p = interpolate(mainSec, [9.35, 11.2], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      hx = 0.02 + p * 1.9;
      hy = 2.38 + Math.sin(p * Math.PI) * 1.35 + p * 0.8;
      hz = 0.18 + p * 3.4;
      hRot = [p * 6, p * 9, p * 11];
    }
  } else if (mainSec >= 15.1 && mainSec < 22.8) {
    heroVisible = true;
    if (mainSec < 20.8) {
      const p = interpolate(mainSec, [15.1, 16.7], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      const clingWiggle = mainSec > 16.8 ? Math.sin(mainSec * 24) * 0.035 : 0;
      hx = interpolate(p, [0, 1], [1.05, 0.05]) + clingWiggle;
      hy = interpolate(p, [0, 1], [3.75, 2.28]) + Math.cos(mainSec * 18) * 0.02 * p;
      hz = interpolate(p, [0, 1], [1.1, 0.16]);
      hRot = [0.1, 0, -0.78 + Math.sin(mainSec * 8) * 0.12];
    } else {
      const p = interpolate(mainSec, [20.8, 22.7], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      hx = -p * 3.5;
      hy = 2.38 + Math.sin(p * Math.PI) * 1.6;
      hz = 0.24 - p * 3.2;
      hRot = [p * 12, p * 8, p * 14];
    }
  } else if (mainSec >= 24.1 && mainSec < 30.8) {
    // Scene 4 (Plan B): Bait Feather #1 teases Pip high near ceiling while he fetches the sabotaged red hairdryer!
    heroVisible = true;
    if (mainSec < 27.05) {
      const p = interpolate(mainSec, [24.1, 25.5], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = interpolate(p, [0, 1], [-0.35, 0.84]) + Math.sin(mainSec * 3.6) * 0.14;
      hy = interpolate(p, [0, 1], [2.45, 3.36]) + Math.cos(mainSec * 3.2) * 0.14;
      hz = 0.24;
      hRot = [0.1, mainSec * 1.4, 0.45 + Math.sin(mainSec * 5) * 0.15];
    } else if (mainSec < 27.78) {
      const p = interpolate(mainSec, [27.05, 27.78], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });
      hx = interpolate(p, [0, 1], [0.84, -0.96]);
      hy = 3.36 + Math.sin(p * Math.PI) * 0.42;
      hz = 0.24;
      hRot = [p * 4, mainSec * 4.5, -0.65 + p * 2.2];
    } else if (mainSec < 28.55) {
      const p = interpolate(mainSec, [27.78, 28.55], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });
      hx = -0.96 - Math.sin(p * Math.PI) * 0.22;
      hy = interpolate(p, [0, 1], [3.38, 1.98]);
      hz = 0.26;
      hRot = [p * 5, mainSec * 5.2, 0.85 - p * 2.4];
    } else {
      const p = interpolate(mainSec, [28.55, 30.8], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = -0.96 + Math.sin(p * Math.PI * 2) * 0.9;
      hy = 2.4 + Math.cos(p * Math.PI * 2) * 0.85;
      hz = 0.26;
      hRot = [p * 10, mainSec * 7, p * 8];
    }
  } else if (mainSec >= 34.4 && mainSec < 37.6) {
    heroVisible = true;
    if (mainSec < 36.3) {
      const p = interpolate(mainSec, [34.4, 36.0], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      });
      hx = interpolate(p, [0, 1], [-0.95, 0.08]) + Math.sin(mainSec * 3.4) * 0.1 * (1 - p);
      hy = interpolate(p, [0, 1], [3.7, 2.14]);
      hz = interpolate(p, [0, 1], [0.8, 0.2]);
      hRot = [0.2, mainSec * 1.1, 0.6];
    } else {
      const p = interpolate(mainSec, [36.3, 37.5], [0, 1], {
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

  // Delicate airy blow puff rings right as Prankster goes "pffft!" in Hook Shot 3B (5.18s..5.52s)
  const blowPuffP = interpolate(globalSec, [5.18, 5.52], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });

  // Cartoon nozzle burst ring right when the sabotaged red hairdryer cannon erupts at mainSec 28.05s!
  const cannonBurstP = interpolate(mainSec, [28.05, 28.55], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const cannonOrigin = useMemo(() => computeNozzleAtMainSec(28.08), []);

  // Show the 20 sabotaged feathers from first nozzle puff (mainSec 27.15s) right through the 3s ending tag!
  const showTwenty = mainSec >= 27.15;

  return (
    <group name="UnifiedFeathers3D">
      {heroVisible && (
        <FeatherMesh position={[hx, hy, hz]} rotation={hRot} scale={hScale} />
      )}

      {/* Subtle comic air-puff rings right as Prankster blows Bait Feather #1 */}
      {blowPuffP > 0.01 && blowPuffP < 0.99 && (
        <group
          position={[
            -2.95 + blowPuffP * 0.85,
            2.38 + blowPuffP * 0.14,
            1.26 - blowPuffP * 0.28,
          ]}
        >
          {[0, 1].map((idx) => {
            const r = 0.05 + (blowPuffP + idx * 0.12) * 0.22;
            const alpha = Math.max(0, (1 - blowPuffP) * (0.65 - idx * 0.2));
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

      {/* Sudden cartoon white poof cloud puffing straight out of the red hairdryer nozzle on sabotage blast! */}
      {cannonBurstP > 0.01 && cannonBurstP < 0.99 && (
        <group position={cannonOrigin.origin}>
          {[
            { dx: 0.45, dy: 0.25, s: 0.42 },
            { dx: -0.45, dy: 0.3, s: 0.46 },
            { dx: 0.15, dy: 0.52, s: 0.38 },
            { dx: -0.18, dy: -0.22, s: 0.34 },
          ].map((b, idx) => (
            <mesh
              key={idx}
              position={[
                Math.cos(cannonOrigin.angle) * (0.25 + cannonBurstP * 0.75) + b.dx * cannonBurstP,
                Math.sin(cannonOrigin.angle) * (0.25 + cannonBurstP * 0.75) + b.dy * cannonBurstP,
                0.08,
              ]}
              scale={b.s * (0.4 + cannonBurstP * 1.35)}
            >
              <sphereGeometry args={[0.38, 12, 12]} />
              <meshBasicMaterial
                color="#FFFFFF"
                transparent
                opacity={Math.max(0, (1 - cannonBurstP) * 0.72)}
                toneMapped={false}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* 20 Sabotaged White Feathers BLASTING DIRECTLY OUT OF THE RED HAIRDRYER NOZZLE! */}
      {showTwenty &&
        twentyFeathers.map((f) => {
          const dt = mainSec - f.launchMainSec;
          if (dt <= 0) return null;

          // Phase A (dt 0..0.68s): Explosive cartoon blast directly out of the red hairdryer nozzle along wind vector!
          const blastP = Math.min(1, dt / 0.68);
          const blastEase = Easing.out(Easing.cubic)(blastP);
          const bx =
            f.launchOrigin[0] +
            Math.cos(f.launchAngle) * f.launchSpeed * blastEase * 0.72;
          const by =
            f.launchOrigin[1] +
            Math.sin(f.launchAngle) * f.launchSpeed * blastEase * 0.58 +
            Math.sin(blastP * Math.PI) * 0.38;
          const bz = f.launchOrigin[2] + Math.sin(f.spinPhase) * 0.42 * blastEase;

          // Phase B (blend into swirling tent-wide blizzard & subsequent story beats!)
          const toSwirl = interpolate(dt, [0.42, 1.15], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.inOut(Easing.quad),
          });

          const stormFactor = interpolate(mainSec, [33.3, 34.8], [1, 0.28], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const preSneezeBlow = interpolate(mainSec, [47.5, 48.6], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          });
          const ruinsDrift = interpolate(mainSec, [53.5, 56.5], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          // During the 3s Ending Payoff Tag (mainSec >= 60), settle gently over the messy tent floor!
          const endingSettle = interpolate(mainSec, [59.5, 61.2], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.quad),
          });

          const orbitAngle = f.angle + mainSec * f.speed * stormFactor;
          const baseRadius =
            0.85 + f.ring * 0.72 * (0.85 + 0.22 * Math.sin(mainSec * 1.4 + f.spinPhase));
          const blowRadius = preSneezeBlow * (1 - ruinsDrift * 0.45) * 2.55;

          const activeX = Math.cos(orbitAngle) * (baseRadius + blowRadius);
          const activeY =
            2.45 +
            f.yOffset * 0.65 +
            Math.sin(mainSec * 1.8 + f.spinPhase) * 0.32 +
            preSneezeBlow * 0.55;
          const clearFace =
            mainSec > 38 && mainSec < 47.4 && Math.abs(activeX) < 0.55
              ? activeX >= 0
                ? 0.58
                : -0.58
              : activeX;
          const activeZ =
            f.zLayer * 0.5 +
            Math.sin(orbitAngle) * 0.55 -
            preSneezeBlow * 1.2 * (1 - ruinsDrift * 0.3);

          const swirlX = interpolate(endingSettle, [0, 1], [clearFace, f.floorX]);
          const swirlY = interpolate(
            endingSettle,
            [0, 1],
            [activeY, f.floorY + Math.sin(mainSec * 1.6 + f.spinPhase) * 0.08],
          );
          const swirlZ = interpolate(endingSettle, [0, 1], [activeZ, f.floorZ]);

          const fx = bx + (swirlX - bx) * toSwirl;
          const fy = by + (swirlY - by) * toSwirl;
          const fz = bz + (swirlZ - bz) * toSwirl;

          const scalePop = interpolate(dt, [0, 0.14], [0.35, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.back(1.8)),
          });

          return (
            <FeatherMesh
              key={f.id}
              position={[fx, fy, fz]}
              rotation={[
                Math.sin(mainSec * 2.8 + f.spinPhase) * 0.85,
                mainSec * (1.4 + stormFactor * 3.0) + f.spinPhase,
                Math.cos(mainSec * 2.4 + f.spinPhase) * 0.95,
              ]}
              scale={f.scale * scalePop}
              opacity={Math.min(1, dt * 10)}
            />
          );
        })}
    </group>
  );
};
