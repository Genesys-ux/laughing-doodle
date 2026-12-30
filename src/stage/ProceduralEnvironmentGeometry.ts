import * as THREE from "three";

/**
 * Deterministic 2D/3D procedural value noise & fBM utilities (pure math, zero Math.random()!).
 * Guarantees frame-exact reproducibility across Remotion renders and zero flicker.
 */
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, builder: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = builder();
    geoCache.set(key, g);
  }
  return g;
}

function q(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/**
 * 1. PROCEDURAL DRAPED / TENSIONED CANVAS PANEL GEOMETRY
 * Generates a thick, smooth-edged tent canvas slab with realistic gravity catenary sag,
 * tension seam ridges between guy-rope anchor points, and subtle cloth wave relief.
 * Oriented identically to BoxGeometry(w, h, d) so it drops cleanly into existing tent transforms!
 */
export function getProceduralCanvasPanelGeo(
  width: number,
  height: number,
  depth: number,
  opts?: {
    sagAxis?: "y" | "z" | "x";
    sagAmount?: number;
    pleatCount?: number;
    pleatAmp?: number;
    segsX?: number;
    segsY?: number;
    segsZ?: number;
    seed?: number;
  },
): THREE.BufferGeometry {
  const sagAxis = opts?.sagAxis ?? "y";
  const sagAmount = opts?.sagAmount ?? -0.055;
  const pleatCount = opts?.pleatCount ?? 3;
  const pleatAmp = opts?.pleatAmp ?? 0.016;
  const segsX = opts?.segsX ?? 16;
  const segsY = opts?.segsY ?? 12;
  const segsZ = opts?.segsZ ?? 16;
  const seed = opts?.seed ?? 1;

  const key = `canvas_${q(width)}_${q(height)}_${q(depth)}_${sagAxis}_${q(sagAmount)}_${pleatCount}_${q(pleatAmp)}_${segsX}_${segsY}_${segsZ}_${seed}`;
  return cached(key, () => {
    const geo = new THREE.BoxGeometry(width, height, depth, segsX, segsY, segsZ);
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const nx = width > 0.001 ? x / (width * 0.5) : 0; // -1..1
      const ny = height > 0.001 ? y / (height * 0.5) : 0; // -1..1
      const nz = depth > 0.001 ? z / (depth * 0.5) : 0; // -1..1

      // Soft physical edge pillowing so canvas seams never look razor sharp
      const edgeTaperX = 1 - Math.pow(Math.abs(nx), 6) * 0.14;
      const edgeTaperY = 1 - Math.pow(Math.abs(ny), 6) * 0.14;
      const edgeTaperZ = 1 - Math.pow(Math.abs(nz), 6) * 0.14;

      if (sagAxis === "y") {
        // Horizontal/sloped roof panel: sag smoothly along local Y between poles!
        const uMask = Math.max(0, 1 - nx * nx);
        const vMask = Math.max(0, 1 - nz * nz * 0.72);
        const sag = sagAmount * uMask * (0.65 + 0.35 * vMask);
        const pleats = Math.sin(nz * Math.PI * pleatCount + seed) * pleatAmp * uMask;
        const ripple = fbm2D(nx * 2.2 + seed, nz * 2.4 + seed, 2) * 0.012 * uMask;
        y = y * edgeTaperX * edgeTaperZ + sag + pleats + ripple;
      } else if (sagAxis === "z") {
        // Vertical back/backdrop panel facing Z: organic vertical hanging pleats + gentle inward bow!
        const hMask = Math.max(0, 1 - nx * nx);
        const vMask = Math.max(0, 1 - ny * ny);
        const sag = sagAmount * hMask * vMask;
        // Pleats deepen smoothly toward bottom hem like real hanging muslin / canvas!
        const bottomWeight = 0.28 + 0.72 * ((1 - ny) * 0.5);
        const pleats = Math.sin(nx * Math.PI * pleatCount + seed) * pleatAmp * bottomWeight;
        const ripple = fbm2D(nx * 2.5 + seed, ny * 2.2, 2) * 0.01;
        z = z * edgeTaperX * edgeTaperY + sag + pleats + ripple;
      } else {
        // Vertical side wall facing X: inward tension bow + vertical panel ribs
        const zMask = Math.max(0, 1 - nz * nz);
        const yMask = Math.max(0, 1 - ny * ny);
        const sag = sagAmount * zMask * yMask;
        const pleats = Math.sin(nz * Math.PI * pleatCount + seed) * pleatAmp * yMask;
        x = x * edgeTaperY * edgeTaperZ + sag + pleats;
      }

      pos.setXYZ(i, x, y, z);
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  });
}


/**
 * 2. PROCEDURAL CINCHED ROLLED CANVAS CYLINDER
 * Gently pinches inward where the two dark tie-up buckle straps squeeze the rolled canvas flap,
 * with soft pillowed roll ends!
 */
export function getProceduralRolledCanvasGeo(
  radius: number,
  length: number,
  strapOffsets: number[],
): THREE.BufferGeometry {
  const key = `rolled_${q(radius)}_${q(length)}_${strapOffsets.map(q).join("_")}`;
  return cached(key, () => {
    const segsY = 44;
    const pts: THREE.Vector2[] = [];
    const halfL = length * 0.5;
    pts.push(new THREE.Vector2(0, -halfL));
    pts.push(new THREE.Vector2(radius * 0.78, -halfL));

    for (let i = 0; i <= segsY; i++) {
      const t = i / segsY;
      const y = -halfL + t * length;
      // Soft pillowed rounding at both outer ends of roll
      const endDist = Math.min(t, 1 - t);
      const endCurve = endDist < 0.08 ? Math.sin((endDist / 0.08) * Math.PI * 0.5) : 1;
      // Realistic cloth cinch indentation under each canvas buckle strap!
      let cinch = 1;
      for (const sy of strapOffsets) {
        const d = Math.abs(y - sy);
        if (d < 0.14) {
          cinch -= 0.14 * Math.cos((d / 0.14) * Math.PI * 0.5) ** 2;
        }
      }
      // Subtle organic fabric bulge between straps
      const bulge = 1 + 0.045 * Math.sin(t * Math.PI * 3);
      const r = radius * (0.78 + 0.22 * endCurve) * cinch * bulge;
      pts.push(new THREE.Vector2(Math.max(0.01, r), y));
    }

    pts.push(new THREE.Vector2(radius * 0.78, halfL));
    pts.push(new THREE.Vector2(0, halfL));

    const geo = new THREE.LatheGeometry(pts, 24);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 3. PROCEDURAL CATENARY SAGGING ROPE / SYNC CABLE GEOMETRY
 * Generates a realistic gravity-drooping `TubeGeometry` smoothly connecting two 3D points!
 */
export function getCatenaryTubeGeo(
  p0: [number, number, number],
  p1: [number, number, number],
  sag: number,
  radius: number,
  tubularSegments = 20,
  radialSegments = 8,
  midOffset?: [number, number, number],
): THREE.BufferGeometry {
  const key = `cat_${p0.map(q).join(",")}_${p1.map(q).join(",")}_${q(sag)}_${q(radius)}_${tubularSegments}_${midOffset ? midOffset.map(q).join(",") : "0"}`;
  return cached(key, () => {
    const pts: THREE.Vector3[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = p0[0] + (p1[0] - p0[0]) * t + (midOffset ? midOffset[0] * Math.sin(t * Math.PI) : 0);
      const y =
        p0[1] +
        (p1[1] - p0[1]) * t -
        Math.sin(t * Math.PI) * sag +
        (midOffset ? midOffset[1] * Math.sin(t * Math.PI) : 0);
      const z = p0[2] + (p1[2] - p0[2]) * t + (midOffset ? midOffset[2] * Math.sin(t * Math.PI) : 0);
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  });
}

/**
 * 4. PROCEDURAL MOLDED RETRO HAIR DRYER BARREL (`LatheGeometry`)
 * Replaces raw cylinder with an authentic curved aerodynamic 1950s sculpted hairdryer shell!
 */
export function getProceduralHairDryerBarrelGeo(): THREE.BufferGeometry {
  return cached("hairdryer_barrel_lathe_v1", () => {
    // Axis Y goes from rear intake (-0.18) to front nozzle mount (+0.18)
    const profile: Array<[number, number]> = [
      [0.0, -0.185],
      [0.082, -0.185],
      [0.102, -0.172],
      [0.114, -0.14],
      [0.118, -0.07],
      [0.112, 0.01],
      [0.102, 0.09],
      [0.092, 0.155],
      [0.084, 0.178],
      [0.068, 0.182],
      [0.0, 0.182],
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 5. PROCEDURAL ERGONOMIC CURVED HAIR DRYER PISTOL HANDLE (`ExtrudeGeometry`)
 */
export function getProceduralHairDryerHandleGeo(): THREE.BufferGeometry {
  return cached("hairdryer_handle_extrude_v1", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.042, 0.12);
    s.quadraticCurveTo(0.045, 0.12, 0.046, 0.04);
    s.quadraticCurveTo(0.036, -0.05, 0.022, -0.115);
    s.quadraticCurveTo(0.0, -0.132, -0.032, -0.115);
    s.quadraticCurveTo(-0.048, -0.02, -0.042, 0.12);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.054,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 4,
    });
    geo.translate(0, 0, -0.027);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 6. PROCEDURAL PLUSH DOMED UPHOLSTERED SWIVEL STOOL CUSHION (`LatheGeometry`)
 * Real crowned leather barstool pad with rounded piping shoulder and soft domed top!
 */
export function getProceduralTuftedStoolCushionGeo(): THREE.BufferGeometry {
  return cached("stool_cushion_tufted_v1", () => {
    const profile: Array<[number, number]> = [
      [0.0, -0.08],
      [0.32, -0.08],
      [0.355, -0.072],
      [0.376, -0.045],
      [0.386, 0.0],
      [0.382, 0.048],
      [0.362, 0.074],
      [0.32, 0.086],
      [0.22, 0.095],
      [0.1, 0.098],
      [0.0, 0.096], // subtle soft center dimple!
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 36);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 7. PROCEDURAL STEPPED CAST-IRON SWIVEL STOOL BELL BASE (`LatheGeometry`)
 */
export function getProceduralStoolBaseGeo(): THREE.BufferGeometry {
  return cached("stool_bell_base_v1", () => {
    const profile: Array<[number, number]> = [
      [0.0, -0.04],
      [0.395, -0.04],
      [0.405, -0.028],
      [0.395, -0.008],
      [0.35, 0.012],
      [0.24, 0.036],
      [0.12, 0.052],
      [0.085, 0.068],
      [0.068, 0.072],
      [0.0, 0.072],
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 32);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 8. PROCEDURAL 9-PLEAT TAPERED ACCORDION CAMERA BELLOWS (`BufferGeometry`)
 * Replaces 3 blocky boxes with authentic zigzag pleated black-leather field-camera bellows!
 */
export function getProceduralAccordionBellowsGeo(
  rearW = 0.46,
  rearH = 0.38,
  frontW = 0.33,
  frontH = 0.27,
  length = 0.26,
  pleats = 6,
): THREE.BufferGeometry {
  const key = `bellows_${q(rearW)}_${q(rearH)}_${q(frontW)}_${q(frontH)}_${q(length)}_${pleats}`;
  return cached(key, () => {
    const rings = pleats * 2 + 1;
    const perRing = 12; // chamfered rectangular ring (3 verts per rounded corner -> smooth creases!)
    const positions: number[] = [];
    const indices: number[] = [];

    const ringCorners = (hw: number, hh: number, r: number): Array<[number, number]> => {
      const c = Math.min(r, hw * 0.3, hh * 0.3);
      return [
        [hw - c, hh],
        [hw, hh - c],
        [hw, -(hh - c)],
        [hw - c, -hh],
        [-(hw - c), -hh],
        [-hw, -(hh - c)],
        [-hw, hh - c],
        [-(hw - c), hh],
      ];
    };

    const ptsPerRing = 8;
    void perRing;

    for (let rIdx = 0; rIdx < rings; rIdx++) {
      const t = rIdx / (rings - 1);
      const z = length * 0.5 - t * length; // rear (+len/2) -> front (-len/2)
      const isValley = rIdx % 2 === 1;
      const pleatInset = isValley ? 0.85 : 1.0;
      const hw = (rearW * (1 - t) + frontW * t) * 0.5 * pleatInset;
      const hh = (rearH * (1 - t) + frontH * t) * 0.5 * pleatInset;
      const corners = ringCorners(hw, hh, 0.022);
      for (const [cx, cy] of corners) {
        positions.push(cx, cy, z);
      }
    }

    for (let rIdx = 0; rIdx < rings - 1; rIdx++) {
      const baseA = rIdx * ptsPerRing;
      const baseB = (rIdx + 1) * ptsPerRing;
      for (let j = 0; j < ptsPerRing; j++) {
        const nextJ = (j + 1) % ptsPerRing;
        const a0 = baseA + j;
        const a1 = baseA + nextJ;
        const b0 = baseB + j;
        const b1 = baseB + nextJ;
        indices.push(a0, a1, b1);
        indices.push(a0, b1, b0);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 9. PROCEDURAL SPUN-ALUMINUM PARABOLIC FLASH REFLECTOR DISH (`LatheGeometry`)
 */
export function getProceduralFlashDishGeo(): THREE.BufferGeometry {
  return cached("flash_dish_parabolic_v2", () => {
    // Ascending Y outer rim -> back hub -> inner mirror bowl for 100% outward normals!
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.038),
      new THREE.Vector2(0.055, 0.036),
      new THREE.Vector2(0.1, 0.02),
      new THREE.Vector2(0.165, -0.016),
      new THREE.Vector2(0.214, -0.06),
      new THREE.Vector2(0.23, -0.058),
      new THREE.Vector2(0.225, -0.045),
      new THREE.Vector2(0.175, -0.008),
      new THREE.Vector2(0.11, 0.032),
      new THREE.Vector2(0.065, 0.055),
      new THREE.Vector2(0.0, 0.055),
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 10. PROCEDURAL KNURLED MULTI-STEP BRASS CAMERA LENS BARREL (`LatheGeometry`)
 */
export function getProceduralBrassLensGeo(): THREE.BufferGeometry {
  return cached("brass_lens_barrel_v2", () => {
    // Strictly ascending Y from front lens hood (-0.062) -> rear camera flange (+0.055) for outward normals!
    const profile: Array<[number, number]> = [
      [0.0, -0.032],
      [0.098, -0.032],
      [0.104, -0.062],
      [0.126, -0.062], // smooth front lens hood lip
      [0.134, -0.048],
      [0.134, -0.02],
      [0.148, -0.01], // stepped knurled focus grip ring
      [0.148, 0.012],
      [0.142, 0.025],
      [0.152, 0.042],
      [0.148, 0.055],
      [0.0, 0.055],
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 11. PROCEDURAL TOOTHED GROOMING COMB (`ExtrudeGeometry`)
 */
export function getProceduralCombGeo(): THREE.BufferGeometry {
  return cached("grooming_comb_v1", () => {
    const s = new THREE.Shape();
    const len = 0.2;
    const spineW = 0.022;
    const toothLen = 0.032;
    const teeth = 9;
    s.moveTo(-len * 0.5, -spineW * 0.5);
    s.lineTo(len * 0.5, -spineW * 0.5);
    s.lineTo(len * 0.5, spineW * 0.5 + toothLen);
    const step = len / teeth;
    for (let i = teeth - 1; i >= 0; i--) {
      const xR = -len * 0.5 + (i + 1) * step;
      const xL = -len * 0.5 + i * step;
      const xMid = (xL + xR) * 0.5;
      s.lineTo(xR - step * 0.32, spineW * 0.5 + toothLen);
      s.lineTo(xR - step * 0.32, spineW * 0.5);
      if (i > 0) {
        s.lineTo(xMid - step * 0.12, spineW * 0.5);
        s.lineTo(xMid - step * 0.12, spineW * 0.5 + toothLen);
      }
    }
    s.lineTo(-len * 0.5, spineW * 0.5 + toothLen);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * Deterministic height evaluator matching `getProceduralMeadowTerrainGeo()` 1:1.
 * Strictly 0 inside the central camp basin (r <= 11.8), identical foothills through the entire treeline (r <= 32),
 * then gently settling into a calm misty alpine valley floor beyond r > 32m toward the distant mountain ranges!
 */
export function getMeadowTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const ramp = Math.max(0, Math.min(1, (r - 11.8) / 14.0));
  const mask = ramp * ramp * (3 - 2 * ramp);
  if (mask <= 0) return 0;

  const broadHills = fbm2D(x * 0.032 + 3.1, z * 0.032 - 1.7, 3) * 3.8;
  const microUndulation = fbm2D(x * 0.095 - 5.2, z * 0.095 + 2.4, 2) * 0.72;
  const perimeterLift = Math.max(0, Math.min(r, 32) - 22) * 0.065;

  // Smoothly ease terrain back toward a low valley floor strictly outside the treeline (r > 32m)
  // so an unmistakable open misty valley depth gap separates the forest from the distant mountain ranges!
  const valleyT = Math.max(0, Math.min(1, (r - 32.0) / 36.0));
  const valleyFade = 1 - valleyT * valleyT * (3 - 2 * valleyT) * 0.72;

  return mask * valleyFade * Math.max(-0.45, broadHills + microUndulation + perimeterLift);
}

/**
 * 12. PROCEDURAL 360° ROLLING MEADOW TERRAIN MESH WITH VERTEX COLORS
 * Strictly flat (y = 0) inside the camp action basin (r <= 11.8) so tent, table, queue & characters
 * sit 100% grounded; extends cleanly to r = 130m beneath the distant mountain valley mist!
 */
export function getProceduralMeadowTerrainGeo(): THREE.BufferGeometry {
  return cached("meadow_terrain_360_v2", () => {
    const size = 260;
    const segs = 96;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cValley = new THREE.Color("#63AE52");
    const cMeadow = new THREE.Color("#79C163");
    const cSunCrest = new THREE.Color("#96D472");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getMeadowTerrainHeight(x, z);

      pos.setY(i, y);

      // Organic sunlit meadow color variation
      const shadeT = Math.max(0, Math.min(1, 0.48 + (y * 0.14) + fbm2D(x * 0.07, z * 0.07, 2) * 0.25));
      if (shadeT < 0.5) {
        tmp.lerpColors(cValley, cMeadow, shadeT * 2);
      } else {
        tmp.lerpColors(cMeadow, cSunCrest, (shadeT - 0.5) * 2);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  });
}


/**
 * 13. PROCEDURAL SCULPTED ALPINE MOUNTAIN PEAK WITH RIDGE FLUTES & ORGANIC SNOWLINE!
 * Replaces flat cones with multi-ridge eroded alpine geometry + natural vertex-colored snow caps
 * where snow clings deeper down cool gullies and crisp granite ridges peek through!
 */
export function getProceduralMountainGeo(
  baseRadius: number,
  height: number,
  snowRatio: number,
  rockColorHex: string,
  seed: number,
): THREE.BufferGeometry {
  const key = `mtn_disp_v2_${q(baseRadius)}_${q(height)}_${q(snowRatio)}_${rockColorHex}_${seed}`;
  return cached(key, () => {
    // High-density open-ended cone grid (64 radial x 40 height = 2,560 quads/peak) tailored for crisp GPU displacement mapping!
    const radialSegs = 64;
    const heightSegs = 40;
    const geo = new THREE.ConeGeometry(baseRadius, height, radialSegs, heightSegs, true);
    geo.translate(0, height * 0.5, 0);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cRockDeep = new THREE.Color(rockColorHex).multiplyScalar(0.76);
    const cRockMid = new THREE.Color(rockColorHex);
    const cRockLight = new THREE.Color(rockColorHex).lerp(new THREE.Color("#D2E2F2"), 0.34);
    const cSnowShadow = new THREE.Color("#CFE3F8");
    const cSnowBright = new THREE.Color("#FAFDFF");
    const tmp = new THREE.Color();

    const ridgeCount = 4 + (seed % 3);

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const hNorm = Math.max(0, Math.min(1, y / height));
      const angle = Math.atan2(z, x);
      const rOrig = Math.hypot(x, z);

      // Primary alpine ridges + secondary glacial buttress flutes + fine granite crags!
      const primaryRidge = Math.abs(Math.sin(angle * ridgeCount * 0.5 + seed * 1.7 + hNorm * 1.15));
      const secondarySpur = Math.abs(Math.sin(angle * (ridgeCount + 2) + seed * 0.9 - hNorm * 1.4)) * (1 - hNorm);
      const crag = fbm2D(Math.cos(angle) * 2.6 + seed, Math.sin(angle) * 2.6 + hNorm * 3.2, 4);
      const strataLedge = Math.sin(hNorm * Math.PI * 7 + crag * 2.0) * 0.025 * (1 - hNorm * 0.5);
      const profileConcave = 1.0 + 0.22 * (1 - hNorm) * (1 - hNorm) - 0.1 * Math.sin(hNorm * Math.PI);
      const radialMod =
        profileConcave *
        (0.84 + 0.24 * primaryRidge + 0.14 * secondarySpur + 0.19 * crag * (1 - hNorm * 0.42) + strataLedge);

      if (rOrig > 0.001) {
        x *= radialMod;
        z *= radialMod;
      }
      x += Math.sin(seed * 2.3) * hNorm * baseRadius * 0.14;
      z += Math.cos(seed * 1.9) * hNorm * baseRadius * 0.14;
      if (hNorm > 0.96) {
        y -= (hNorm - 0.96) * height * 0.18;
      }

      pos.setXYZ(i, x, y, z);

      // Multi-tongue snowline clinging deeper into cool shadowed gullies
      const snowLine = 1 - snowRatio + (0.1 * (1 - primaryRidge) - 0.065 * crag);
      const snowBlend = Math.max(0, Math.min(1, (hNorm - snowLine) / 0.1));

      const rockT = Math.max(0, Math.min(1, 0.32 + hNorm * 0.46 + primaryRidge * 0.24 + strataLedge * 2.5));
      if (rockT < 0.5) {
        tmp.lerpColors(cRockDeep, cRockMid, rockT * 2);
      } else {
        tmp.lerpColors(cRockMid, cRockLight, (rockT - 0.5) * 2);
      }

      if (snowBlend > 0.01) {
        const snowCol = tmp.clone().lerpColors(cSnowShadow, cSnowBright, 0.48 + 0.52 * primaryRidge);
        tmp.lerp(snowCol, snowBlend);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    // Weld UV-wrap seam normals (ir = 0 & ir = radialSegs) & unify summit apex normals
    // so GPU vertex displacement NEVER opens a vertical seam or splits the peak!
    const norm = geo.attributes.normal;
    const rowStride = radialSegs + 1;
    for (let ih = 0; ih <= heightSegs; ih++) {
      const i0 = ih * rowStride;
      const iLast = ih * rowStride + radialSegs;
      if (ih === 0) {
        // Top summit ring: unify all apex normals cleanly upward
        for (let ir = 0; ir <= radialSegs; ir++) {
          norm.setXYZ(ih * rowStride + ir, 0, 1, 0);
        }
      } else {
        const nx = norm.getX(i0) + norm.getX(iLast);
        const ny = norm.getY(i0) + norm.getY(iLast);
        const nz = norm.getZ(i0) + norm.getZ(iLast);
        const len = Math.hypot(nx, ny, nz) || 1;
        norm.setXYZ(i0, nx / len, ny / len, nz / len);
        norm.setXYZ(iLast, nx / len, ny / len, nz / len);
      }
    }
    norm.needsUpdate = true;

    return geo;
  });
}


/**
 * 14. PROCEDURAL SCALLOPED BOUGH PINE TIER GEOMETRY
 * Generates organic drooping pine branch lobes around each tier (replacing stiff flat cones!)
 * while preserving our bright, clean stylized silhouette!
 */
export function getProceduralPineTierGeo(
  bottomRadius: number,
  height: number,
  lobes = 7,
  seed = 0,
): THREE.BufferGeometry {
  const key = `pine_tier_${q(bottomRadius)}_${q(height)}_${lobes}_${seed}`;
  return cached(key, () => {
    const radialSegs = lobes * 4;
    const heightSegs = 6;
    const geo = new THREE.ConeGeometry(bottomRadius, height, radialSegs, heightSegs, false);
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const hNorm = (y + height * 0.5) / height; // 0 bottom -> 1 top tip
      const ang = Math.atan2(z, x);
      const rOrig = Math.hypot(x, z);

      if (rOrig > 0.002) {
        // Organic scalloped pine boughs flaring out & drooping gently at outer tips!
        const lobe = Math.cos(ang * lobes + seed * 1.3);
        const boughFlare = 1.0 + (0.16 * lobe + 0.05 * Math.sin(ang * 3 + seed)) * (1 - hNorm * 0.72);
        // Gentle concave Christmas-pine bough curve
        const boughSweep = 1.0 + 0.14 * Math.pow(1 - hNorm, 1.8) - 0.06 * Math.sin(hNorm * Math.PI);
        x *= boughFlare * boughSweep;
        z *= boughFlare * boughSweep;
        // Branch tips droop softly downward
        y -= Math.max(0, lobe) * 0.12 * (1 - hNorm) * (rOrig / bottomRadius);
      } else if (hNorm > 0.95) {
        // Softly rounded pine tip
        y -= 0.04;
      }

      pos.setXYZ(i, x, y, z);
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  });
}


/**
 * 15. PROCEDURAL FLARED-ROOT PINE TRUNK (`LatheGeometry`)
 */
export function getProceduralPineTrunkGeo(height = 1.15): THREE.BufferGeometry {
  return cached(`pine_trunk_${q(height)}`, () => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.18, 0),
      new THREE.Vector2(0.155, height * 0.12),
      new THREE.Vector2(0.125, height * 0.35),
      new THREE.Vector2(0.11, height * 0.7),
      new THREE.Vector2(0.095, height),
      new THREE.Vector2(0, height),
    ];
    const geo = new THREE.LatheGeometry(pts, 12);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 16. PROCEDURAL ORGANIC LEAFY FOLIAGE CLUSTER & WEATHERS STONE BOULDER GEOMETRIES
 */
export function getProceduralOrganicBlobGeo(
  radius: number,
  seed: number,
  flatBottom = true,
  roughnessAmp = 0.22,
  detail = 2,
): THREE.BufferGeometry {
  const key = `blob_${q(radius)}_${seed}_${flatBottom ? 1 : 0}_${q(roughnessAmp)}_${detail}`;
  return cached(key, () => {
    const geo = new THREE.IcosahedronGeometry(radius, detail);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const n = fbm2D(x * 2.2 + seed * 3.1, z * 2.2 + y * 1.9 - seed, 3);
      const scale = 1 + n * roughnessAmp;
      x *= scale;
      y *= scale * (flatBottom && y < 0 ? 0.58 : 0.92);
      z *= scale;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  });
}


/**
 * 17. PROCEDURAL TURNED WOODEN STANCHION POST (`LatheGeometry`)
 */
export function getProceduralStanchionPostGeo(): THREE.BufferGeometry {
  return cached("stanchion_post_turned_v1", () => {
    const profile: Array<[number, number]> = [
      [0.0, 0.0],
      [0.072, 0.0],
      [0.072, 0.055],
      [0.052, 0.09],
      [0.044, 0.14],
      [0.042, 0.72],
      [0.054, 0.76],
      [0.045, 0.8],
      [0.048, 0.855],
      [0.036, 0.88],
      [0.0, 0.88],
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 16);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 18. PROCEDURAL NOTCHED WOODEN TENT STAKE (`LatheGeometry`)
 */
export function getProceduralTentStakeGeo(): THREE.BufferGeometry {
  return cached("tent_stake_turned_v1", () => {
    const profile: Array<[number, number]> = [
      [0.0, -0.21],
      [0.014, -0.17],
      [0.046, -0.02],
      [0.05, 0.08],
      [0.036, 0.115], // carved rope tie-notch groove!
      [0.054, 0.155],
      [0.056, 0.195],
      [0.04, 0.21],
      [0.0, 0.21],
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 12);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 19. PROCEDURAL CURVED MEADOW GRASS TUFT CLUSTER (3 gracefully arched tapered blades in 1 single draw geometry!)
 * Used via InstancedMesh to populate hundreds of crisp sunlit meadow grass tufts across the 360° camp!
 */
export function getProceduralGrassTuftGeo(): THREE.BufferGeometry {
  return cached("grass_tuft_3blade_v1", () => {
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    let vOffset = 0;

    const blades = [
      { yaw: 0.0, lean: 0.16, h: 0.34, w: 0.052, ox: 0.0, oz: 0.0 },
      { yaw: 2.15, lean: 0.2, h: 0.28, w: 0.046, ox: 0.03, oz: 0.02 },
      { yaw: 4.35, lean: 0.18, h: 0.3, w: 0.048, ox: -0.03, oz: 0.02 },
    ];

    for (const b of blades) {
      const segs = 4;
      const cy = Math.cos(b.yaw);
      const sy = Math.sin(b.yaw);
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const y = t * b.h;
        const bend = t * t * b.lean;
        const halfW = b.w * 0.5 * (1 - t * 0.92);
        const rx = cy;
        const rz = -sy;
        const fx = sy;
        const fz = cy;

        const cx = b.ox + fx * bend;
        const cz = b.oz + fz * bend;
        positions.push(cx - rx * halfW, y, cz - rz * halfW);
        positions.push(cx + rx * halfW, y, cz + rz * halfW);

        // Soft upward-tilted foliage normal so blades catch warm sunlight evenly!
        const nx = fx * 0.45;
        const ny = 0.85;
        const nz = fz * 0.45;
        normals.push(nx, ny, nz, nx, ny, nz);
      }
      for (let s = 0; s < segs; s++) {
        const i0 = vOffset + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        indices.push(i0, i1, i3, i0, i3, i2);
      }
      vOffset += (segs + 1) * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  });
}

/**
 * 20. PROCEDURAL GROOMING BOTTLE (LATHE-TURNED GLASS FLASK + STEPPED BRASS CAP)
 */
export function getProceduralGroomingBottleGeo(): THREE.BufferGeometry {
  return cached("grooming_bottle_lathe_v1", () => {
    const profile: Array<[number, number]> = [
      [0.0, 0.0],
      [0.042, 0.0],
      [0.048, 0.008],
      [0.048, 0.095],
      [0.044, 0.112],
      [0.022, 0.128],
      [0.022, 0.155],
      [0.027, 0.158],
      [0.027, 0.168],
      [0.0, 0.168],
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 20);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 21. PROCEDURAL CARVED WOODEN SANDBAG PILLOW (cinched stitched burlap sack!)
 */
export function getProceduralSandbagGeo(seed = 1): THREE.BufferGeometry {
  return cached(`sandbag_v1_${seed}`, () => {
    const geo = new THREE.BoxGeometry(0.68, 0.2, 0.34, 14, 6, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const nx = x / 0.34;
      const nz = z / 0.17;
      // Soft pillowed center bulge + pinched stitched ends!
      const bulge = Math.cos(nx * Math.PI * 0.46) * Math.cos(nz * Math.PI * 0.44);
      const n = fbm2D(nx * 2.5 + seed, nz * 2.5 - seed, 2) * 0.015;
      y = y * (0.38 + 0.78 * Math.max(0.15, bulge)) + n;
      // Subtle sag on bottom edge so sandbags settle heavily onto each other
      if (y < 0) y *= 0.84;
      z *= 0.82 + 0.22 * Math.max(0, bulge);
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 22. PROCEDURAL DETAILED 3D ANATOMICAL FEATHER (3 synchronized cached meshes):
 * - `rachis`: S-curved tapered central quill shaft with hollow calamus base & fine flexible apex
 * - `vane`: Double-curved asymmetrical 3D feather vane with real diagonal V-shaped barb notches/splits,
 *   aerodynamic helical twist, soft fluted cupping, aligned barb UVs & snow-to-sky-pearl vertex shading
 * - `down`: 10 wispy curved 3D basal plumulaceous down filaments flaring organically around lower quill
 */
export type ProceduralFeatherGeos = {
  rachis: THREE.BufferGeometry;
  vane: THREE.BufferGeometry;
  down: THREE.BufferGeometry;
};

function evalFeatherSpine(u: number): {
  pos: THREE.Vector3;
  tan: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
} {
  const sample = (t: number) =>
    new THREE.Vector3(
      Math.sin(t * Math.PI * 1.12) * 0.036 - Math.pow(t, 2.3) * 0.052,
      -0.35 + t * 0.78,
      Math.sin(t * Math.PI) * 0.044 - Math.pow(t, 2.0) * 0.03,
    );

  const pos = sample(u);
  const pPrev = sample(Math.max(0, u - 0.01));
  const pNext = sample(Math.min(1, u + 0.01));
  const tan = pNext.sub(pPrev).normalize();

  // Smooth aerodynamic helical twist along feather length
  const twist = (u - 0.32) * 0.26;
  const refForward = new THREE.Vector3(Math.sin(twist), 0, Math.cos(twist));
  const right = new THREE.Vector3().crossVectors(tan, refForward).normalize();
  const normal = new THREE.Vector3().crossVectors(right, tan).normalize();
  return { pos, tan, right, normal };
}

export function getProceduralFeatherGeos(): ProceduralFeatherGeos {
  const rachis = cached("feather_rachis_v1", () => {
    const uSegs = 26;
    const rSegs = 8;
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const colBase = new THREE.Color("#DDD0BC");
    const colMid = new THREE.Color("#F6F2EA");
    const colTip = new THREE.Color("#FFFFFF");
    const tmpCol = new THREE.Color();

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const frame = evalFeatherSpine(u);

      // Authentic calamus -> superior umbilicus collar -> sleek tapered rachis shaft
      let radius: number;
      if (u < 0.14) {
        const k = u / 0.14;
        radius = 0.0055 + Math.pow(k, 0.55) * 0.0105;
      } else {
        const k = (u - 0.14) / 0.86;
        radius = 0.0155 * Math.pow(1 - k, 1.25) + 0.002;
      }

      if (u < 0.24) {
        tmpCol.copy(colBase).lerp(colMid, u / 0.24);
      } else {
        tmpCol.copy(colMid).lerp(colTip, Math.min(1, (u - 0.24) / 0.45));
      }

      for (let ir = 0; ir <= rSegs; ir++) {
        const a = (ir / rSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        // Subtle anatomical ventral flattening along rear side of quill
        const depthMul = sa < 0 ? 0.78 : 1.05;
        const px = frame.pos.x + (frame.right.x * ca + frame.normal.x * sa * depthMul) * radius;
        const py = frame.pos.y + (frame.right.y * ca + frame.normal.y * sa * depthMul) * radius;
        const pz = frame.pos.z + (frame.right.z * ca + frame.normal.z * sa * depthMul) * radius;

        positions.push(px, py, pz);
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        uvs.push(u, ir / rSegs);
      }
    }

    const row = rSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let ir = 0; ir < rSegs; ir++) {
        const a = iu * row + ir;
        const b = a + 1;
        const c = (iu + 1) * row + ir;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });

  const vane = cached("feather_vane_v1", () => {
    const uSegs = 54;
    const vSegs = 14; // even so center column sits cleanly on rachis!
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // Real physical V-shaped barb splits carved asymmetrically into left & right vanes!
    const leftNotches: Array<{ t: number; w: number; d: number }> = [
      { t: 0.22, w: 0.038, d: 0.48 },
      { t: 0.54, w: 0.032, d: 0.42 },
      { t: 0.81, w: 0.028, d: 0.34 },
    ];
    const rightNotches: Array<{ t: number; w: number; d: number }> = [
      { t: 0.17, w: 0.04, d: 0.5 },
      { t: 0.41, w: 0.034, d: 0.46 },
      { t: 0.67, w: 0.03, d: 0.38 },
      { t: 0.87, w: 0.025, d: 0.28 },
    ];

    const evalNotchCut = (t: number, notches: Array<{ t: number; w: number; d: number }>) => {
      let cut = 0;
      for (const n of notches) {
        const dist = Math.abs(t - n.t) / n.w;
        if (dist < 1) {
          // Crisp tapered V-notch indentation along natural barb split
          const notchShape = Math.pow(1 - dist, 1.35);
          cut = Math.max(cut, notchShape * n.d);
        }
      }
      return cut;
    };

    const colCore = new THREE.Color("#FFFFFF");
    const colMid = new THREE.Color("#F5FAFF");
    const colEdge = new THREE.Color("#BBDDFC");
    const colBaseTint = new THREE.Color("#FAF6EE");
    const tmpCol = new THREE.Color();

    for (let iu = 0; iu <= uSegs; iu++) {
      const t = iu / uSegs; // 0 at vane base -> 1 at feather apex
      const uRoot = 0.15 + t * 0.85;

      // Graceful anatomical plume silhouette (full rounded mid-belly, delicate tapered tip)
      const env =
        Math.pow(Math.sin(t * Math.PI), 0.64) *
        (0.78 + 0.32 * Math.sin(t * Math.PI * 0.78));

      const leftCut = evalNotchCut(t, leftNotches);
      const rightCut = evalNotchCut(t, rightNotches);

      for (let iv = 0; iv <= vSegs; iv++) {
        const vNorm = iv / vSegs; // 0..1
        const s = vNorm * 2 - 1; // -1 (left outer edge) .. 0 (rachis) .. +1 (right outer edge)
        const absS = Math.abs(s);

        // Asymmetrical bird feather widths: narrower leading outer vane, fuller billowing trailing vane!
        const sideMaxW = s < 0 ? 0.118 : 0.156;
        const notchFactor = 1 - (s < 0 ? leftCut : rightCut) * Math.pow(absS, 0.58);
        const halfWidth = sideMaxW * env * notchFactor;

        // Barbs angle upward (~40°) as they radiate outward from the rachis!
        const uAtEdge = Math.min(1.0, uRoot + absS * 0.052 * (1 - t * 0.45));
        const frame = evalFeatherSpine(uAtEdge);

        // Local lateral spread + graceful 3D dorsal cupping + subtle barb plume undulation
        const lateral = Math.sign(s) * absS * halfWidth;
        const cupZ = -0.032 * absS * absS * env;
        const microFlute =
          Math.sin(t * Math.PI * 14 + (s < 0 ? 0.6 : 0)) * 0.0042 * absS * env;
        const normalOffset = cupZ + microFlute;

        const px = frame.pos.x + frame.right.x * lateral + frame.normal.x * normalOffset;
        const py = frame.pos.y + frame.right.y * lateral + frame.normal.y * normalOffset;
        const pz = frame.pos.z + frame.right.z * lateral + frame.normal.z * normalOffset;

        positions.push(px, py, pz);

        // Vertex shading: warm pearl base -> crisp bright snow-white core -> luminous sky-pearl edge
        if (absS < 0.55) {
          tmpCol.copy(colCore).lerp(colMid, absS / 0.55);
        } else {
          tmpCol.copy(colMid).lerp(colEdge, (absS - 0.55) / 0.45);
        }
        if (t < 0.18) {
          tmpCol.lerp(colBaseTint, (1 - t / 0.18) * 0.42);
        }
        // Darken notch creases subtly so splits read crisply in mid-shots!
        const splitAO = 1 - (s < 0 ? leftCut : rightCut) * absS * 0.16;
        colors.push(tmpCol.r * splitAO, tmpCol.g * splitAO, tmpCol.b * splitAO);
        uvs.push(t, vNorm);
      }
    }

    const row = vSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * row + iv;
        const b = a + 1;
        const c = (iu + 1) * row + iv;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });

  const down = cached("feather_down_v1", () => {
    // 10 delicate arched wispy 3D basal plumulaceous down filaments sprouting along the lower quill!
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const filaments: Array<{
      uStart: number;
      side: -1 | 1;
      len: number;
      lift: number;
      zCurl: number;
      wBase: number;
    }> = [
      { uStart: 0.12, side: -1, len: 0.095, lift: 0.055, zCurl: 0.026, wBase: 0.015 },
      { uStart: 0.155, side: -1, len: 0.112, lift: 0.072, zCurl: -0.022, wBase: 0.017 },
      { uStart: 0.19, side: -1, len: 0.105, lift: 0.082, zCurl: 0.02, wBase: 0.016 },
      { uStart: 0.225, side: -1, len: 0.092, lift: 0.075, zCurl: -0.018, wBase: 0.014 },
      { uStart: 0.26, side: -1, len: 0.08, lift: 0.068, zCurl: 0.014, wBase: 0.012 },
      { uStart: 0.115, side: 1, len: 0.102, lift: 0.058, zCurl: -0.024, wBase: 0.016 },
      { uStart: 0.15, side: 1, len: 0.125, lift: 0.078, zCurl: 0.028, wBase: 0.018 },
      { uStart: 0.185, side: 1, len: 0.118, lift: 0.088, zCurl: -0.02, wBase: 0.017 },
      { uStart: 0.22, side: 1, len: 0.102, lift: 0.082, zCurl: 0.022, wBase: 0.015 },
      { uStart: 0.255, side: 1, len: 0.088, lift: 0.072, zCurl: -0.016, wBase: 0.013 },
    ];

    const segs = 6;
    const cRoot = new THREE.Color("#F8F4EC");
    const cTip = new THREE.Color("#D6EBFF");
    const tmp = new THREE.Color();

    let vOffset = 0;
    for (const f of filaments) {
      const frame = evalFeatherSpine(f.uStart);
      for (let i = 0; i <= segs; i++) {
        const k = i / segs;
        const out = f.side * f.len * k;
        const up = f.lift * Math.pow(k, 1.25);
        const depth = f.zCurl * Math.sin(k * Math.PI * 0.85) - 0.018 * k * k;
        const halfW = f.wBase * (1 - k * 0.88);

        const cx = frame.pos.x + frame.right.x * out + frame.tan.x * up + frame.normal.x * depth;
        const cy = frame.pos.y + frame.right.y * out + frame.tan.y * up + frame.normal.y * depth;
        const cz = frame.pos.z + frame.right.z * out + frame.tan.z * up + frame.normal.z * depth;

        tmp.copy(cRoot).lerp(cTip, k);

        // Two ribbon vertices straddling the filament axis
        positions.push(
          cx - frame.tan.x * halfW,
          cy - frame.tan.y * halfW,
          cz - frame.tan.z * halfW,
        );
        positions.push(
          cx + frame.tan.x * halfW,
          cy + frame.tan.y * halfW,
          cz + frame.tan.z * halfW,
        );
        colors.push(tmp.r, tmp.g, tmp.b, tmp.r, tmp.g, tmp.b);
        uvs.push(k, 0, k, 1);
      }

      for (let i = 0; i < segs; i++) {
        const a = vOffset + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      vOffset += (segs + 1) * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });

  return { rachis, vane, down };
}

/**
 * 23. ONE MASTER DETAILED 3D BOTANICAL TREE LEAF GEOMETRY (Shared via GPU Instancing!)
 *
 * Sculpted entirely in 3D geometry (~178 crisp triangles per leaf — zero flat quads / zero alpha cards!):
 * - Tapered curved 3D woody petiole stalk anchored cleanly at origin (0, 0, 0)
 * - Ovate-lanceolate alpine birch/alder blade along +Z with real geometric serrated edge teeth (6–7 per margin!)
 * - Recessed 3D central midrib crease + upward V-cupping wings + sinusoidal pinnate lateral vein corrugation
 * - Natural longitudinal gravity arch, delicate helical twist & acuminate tapered tip
 * - Aligned vein UVs (`u` = length, `v` = width) matching our `"treeLeaf"` Dual-Scale Scharr PBR normal map!
 */
export function getProceduralDetailedLeafGeo(): THREE.BufferGeometry {
  return cached("detailed_botanical_leaf_v1", () => {
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const colStem = new THREE.Color("#C6D17B");
    const colMidrib = new THREE.Color("#FFFFEE");
    const colLamina = new THREE.Color("#FFFFFF");
    const colMargin = new THREE.Color("#E5F2E1");
    const tmpCol = new THREE.Color();

    // ---- PART A: 3D Tapered Curved Petiole Stalk (z = 0 -> 0.145) ----
    const stemSegs = 2;
    const stemRadSegs = 3;
    const stemLen = 0.145;
    for (let iu = 0; iu <= stemSegs; iu++) {
      const k = iu / stemSegs;
      const cz = k * stemLen;
      const cy = Math.sin(k * Math.PI * 0.5) * 0.042;
      const radius = 0.03 * (1 - k * 0.34);

      for (let ir = 0; ir <= stemRadSegs; ir++) {
        const a = (ir / stemRadSegs) * Math.PI * 2;
        const px = Math.cos(a) * radius;
        const py = cy + Math.sin(a) * radius * 0.85;
        positions.push(px, py, cz);
        colors.push(colStem.r, colStem.g, colStem.b);
        uvs.push(k * 0.08, 0.5);
      }
    }
    const stemRow = stemRadSegs + 1;
    for (let iu = 0; iu < stemSegs; iu++) {
      for (let ir = 0; ir < stemRadSegs; ir++) {
        const a = iu * stemRow + ir;
        const b = a + 1;
        const c = (iu + 1) * stemRow + ir;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    // ---- PART B: 3D Sculpted Serrated Leaf Blade (z = 0.135 -> 1.0) ----
    const bladeStartIdx = positions.length / 3;
    const uSegs = 14;
    const vSegs = 2; // columns: left serrated margin (-1), 3D central V-creased midrib (0), right serrated margin (+1)

    for (let iu = 0; iu <= uSegs; iu++) {
      const t = iu / uSegs; // 0 at blade base -> 1 at sharp apex tip
      const z = 0.135 + t * 0.865;

      // Full ovate-lanceolate botanical contour with rounded base & slender pointed apex
      const baseRound = Math.pow(Math.sin(Math.min(1, t * 1.18) * Math.PI * 0.5), 0.72);
      const tipTaper = Math.pow(1 - t, 0.74);
      const smoothHalfW = 0.43 * baseRound * tipTaper * (0.86 + 0.32 * Math.sin(t * Math.PI));

      // Real 3D forward-pointing sawtooth leaf margin serrations (6-7 teeth per side!)
      const toothPhase = (t * 7.2) % 1;
      const sawtooth = toothPhase < 0.72 ? toothPhase / 0.72 : (1 - toothPhase) / 0.28;
      const toothEnv = Math.sin(t * Math.PI) * (t > 0.08 && t < 0.94 ? 1 : 0);
      const serrationBoost = 1 + sawtooth * 0.19 * toothEnv;

      // Natural longitudinal gravity arch (rises gracefully from petiole, curves downward toward tip!)
      const spineY = 0.042 + Math.sin(t * Math.PI * 0.92) * 0.135 - Math.pow(t, 2.25) * 0.165;
      // Subtle organic helical twist along the blade
      const twist = (t - 0.32) * 0.15;
      const cosT = Math.cos(twist);
      const sinT = Math.sin(twist);

      for (let iv = 0; iv <= vSegs; iv++) {
        const vNorm = iv / vSegs; // 0..1
        const s = vNorm * 2 - 1; // -1..0..+1
        const absS = Math.abs(s);

        // Apply serrations strongly to outer edge so interior vein rows remain smooth
        const localHalfW = smoothHalfW * (1 + (serrationBoost - 1) * Math.pow(absS, 1.5));
        const rawX = s * localHalfW;

        // 3D V-shaped laminar wing cupping + recessed central midrib keel + pinnate vein ripple!
        const cupY = Math.pow(absS, 1.12) * 0.072 * Math.sin(t * Math.PI);
        const midribKeel = absS < 0.01 ? -0.014 * (1 - t * 0.7) : 0;
        const veinRipple =
          Math.sin((t * 7.2 - Math.pow(absS, 0.86) * 2.05) * Math.PI) *
          0.013 *
          absS *
          Math.sin(t * Math.PI);
        const localY = cupY + midribKeel + veinRipple;

        // Rotate wing cross-section by gentle organic twist around the leaf spine
        const px = rawX * cosT - localY * sinT;
        const py = spineY + rawX * sinT + localY * cosT;
        // Slight backward sweep of outer blade edges near tip for natural leaf posture
        const pz = z - absS * absS * 0.022 * Math.sin(t * Math.PI);

        positions.push(px, py, pz);

        // Vertex shading: luminous midrib -> pure white lamina (tinted cleanly by per-instance color!) -> deeper edge
        if (absS < 0.25) {
          tmpCol.copy(colMidrib).lerp(colLamina, absS / 0.25);
        } else {
          tmpCol.copy(colLamina).lerp(colMargin, (absS - 0.25) / 0.75);
        }
        if (t < 0.1) {
          tmpCol.lerp(colStem, (1 - t / 0.1) * 0.5);
        }
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        uvs.push(t, vNorm);
      }
    }

    const bladeRow = vSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = bladeStartIdx + iu * bladeRow + iv;
        const b = a + 1;
        const c = bladeStartIdx + (iu + 1) * bladeRow + iv;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 24. PROCEDURAL BRANCHING TREE ARCHETYPE + BRANCH-ANCHORED LEAF SOCKETS
 *
 * Builds ONE reusable sculpted woody tree skeleton (flared roots + sinuous trunk + 18 forked primary/secondary boughs
 * merged into a single BufferGeometry for 1-draw-call GPU instancing!) PLUS 320 exact branch-anchored leaf transforms
 * so every GPU-instanced detailed leaf grows directly from real wooden twigs & limbs!
 */
export type TreeLeafSocket = {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  hNorm: number; // 0 bottom canopy -> 1 sunlit crown top
  sunExposure: number; // 0 shaded inner core -> 1 bright sunlit outer tips
  variation: number; // deterministic 0..1 seed per leaf
  /** Hierarchical structural flexibility inherited strictly from its parent trunk & twig for locked GPU wind sway! */
  trunkFlex: number;
  branchFlex: number;
  branchPhase: number;
};

export type ProceduralTreeArchetype = {
  trunkGeo: THREE.BufferGeometry;
  leafSockets: TreeLeafSocket[];
};

let cachedTreeArchetype: ProceduralTreeArchetype | null = null;

export function getProceduralDetailedTreeArchetype(): ProceduralTreeArchetype {
  if (cachedTreeArchetype) return cachedTreeArchetype;

  const positions: number[] = [];
  const uvs: number[] = [];
  const branchFlexAttrs: number[] = [];
  const indices: number[] = [];

  const hash = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  // Canonical trunk flexibility curve (0 at base/roots -> gently increasing upper trunk sway)
  const evalTrunkFlexAtY = (y: number) => Math.pow(Math.max(0, (y - 0.65) / 3.2), 1.75) * 0.46;

  // Helper: append a smooth tapered curved woody branch tube directly into the merged skeleton buffers
  // while baking exact per-vertex structural flexibility (`aBranchFlex = vec4(trunkFlex, branchFlex, branchPhase, localY)`)!
  const appendTaperedBranch = (
    points: THREE.Vector3[],
    rStart: number,
    rEnd: number,
    uSegs: number,
    rSegs: number,
    uvLengthScale: number,
    flexSpec: {
      trunkFlexStart: number;
      trunkFlexEnd: number;
      branchFlexStart: number;
      branchFlexEnd: number;
      branchFlexPower?: number;
      phase: number;
      isMainTrunk?: boolean;
    },
  ) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const startIdx = positions.length / 3;
    const upRef = new THREE.Vector3(0, 1, 0);
    const altRef = new THREE.Vector3(1, 0, 0);
    const flexPow = flexSpec.branchFlexPower ?? 1.45;

    for (let iu = 0; iu <= uSegs; iu++) {
      const t = iu / uSegs;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const ref = Math.abs(tan.dot(upRef)) > 0.92 ? altRef : upRef;
      const right = new THREE.Vector3().crossVectors(tan, ref).normalize();
      const fwd = new THREE.Vector3().crossVectors(right, tan).normalize();

      // Natural flared collar at branch/root base transitioning smoothly to slender twig tip
      const baseFlare = t < 0.14 ? 1 + 0.24 * Math.pow(1 - t / 0.14, 2) : 1;
      const radius = (rStart * (1 - t) + rEnd * t) * baseFlare;

      const tFlex = flexSpec.isMainTrunk
        ? evalTrunkFlexAtY(p.y)
        : flexSpec.trunkFlexStart + (flexSpec.trunkFlexEnd - flexSpec.trunkFlexStart) * t;
      const bFlex =
        flexSpec.branchFlexStart +
        (flexSpec.branchFlexEnd - flexSpec.branchFlexStart) * Math.pow(t, flexPow);

      for (let ir = 0; ir <= rSegs; ir++) {
        const a = (ir / rSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = p.x + (right.x * ca + fwd.x * sa) * radius;
        const py = p.y + (right.y * ca + fwd.y * sa) * radius;
        const pz = p.z + (right.z * ca + fwd.z * sa) * radius;
        positions.push(px, py, pz);
        uvs.push(ir / rSegs, t * uvLengthScale);
        branchFlexAttrs.push(tFlex, bFlex, flexSpec.phase, py);
      }
    }

    const row = rSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let ir = 0; ir < rSegs; ir++) {
        const a = startIdx + iu * row + ir;
        const b = a + 1;
        const c = startIdx + (iu + 1) * row + ir;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  };

  // 1. Gently sinuous flared main tree trunk (y = 0 -> 3.82m; firmly rooted at base!)
  const trunkPts = [
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.03, 0.9, -0.02),
    new THREE.Vector3(-0.025, 1.85, 0.03),
    new THREE.Vector3(0.02, 2.85, -0.015),
    new THREE.Vector3(0.0, 3.82, 0.0),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
  appendTaperedBranch(trunkPts, 0.21, 0.036, 12, 10, 3.4, {
    trunkFlexStart: 0,
    trunkFlexEnd: 0.46,
    branchFlexStart: 0,
    branchFlexEnd: 0,
    phase: 0,
    isMainTrunk: true,
  });

  // 2. Five flared muscular surface root buttresses gripping the alpine meadow (strictly rigid!)
  for (let rIdx = 0; rIdx < 5; rIdx++) {
    const ang = (rIdx / 5) * Math.PI * 2 + 0.35;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    appendTaperedBranch(
      [
        new THREE.Vector3(ca * 0.08, 0.44, sa * 0.08),
        new THREE.Vector3(ca * 0.24, 0.16, sa * 0.24),
        new THREE.Vector3(ca * 0.42, -0.04, sa * 0.42),
      ],
      0.085,
      0.03,
      4,
      6,
      0.8,
      {
        trunkFlexStart: 0,
        trunkFlexEnd: 0,
        branchFlexStart: 0,
        branchFlexEnd: 0,
        phase: 0,
      },
    );
  }

  // 3. Build 18 primary boughs + forked secondary branches in golden-angle phyllotaxis & anchor 320 detailed leaves!
  const leafSockets: TreeLeafSocket[] = [];
  const goldenAngle = 2.39996323; // 137.508 deg natural phyllotaxis!
  let seedCounter = 1;

  // Helper: spray a radial botanical rosette/cluster of detailed leaves cleanly anchored around a branch point
  const addLeafCluster = (
    origin: THREE.Vector3,
    outDir: THREE.Vector3,
    count: number,
    spreadRadius: number,
    baseScale: number,
    hNorm: number,
    baseSun: number,
    trunkFlex: number,
    branchFlex: number,
    branchPhase: number,
  ) => {
    const baseYaw = Math.atan2(outDir.x, outDir.z);
    for (let i = 0; i < count; i++) {
      const k = seedCounter++;
      const r1 = hash(k * 1.37);
      const r2 = hash(k * 2.91 + 5.1);
      const r3 = hash(k * 4.13 + 11.7);
      const r4 = hash(k * 5.71 + 19.3);

      // Spread leaves outward in natural twig rosettes around branch tip/node
      const az = baseYaw + (i / count) * Math.PI * 2 + (r1 - 0.5) * 0.65;
      const rad = spreadRadius * (0.28 + 0.72 * r2);
      const dy = (r3 - 0.42) * spreadRadius * 0.85;

      const lx = origin.x + Math.sin(az) * rad;
      const ly = origin.y + dy;
      const lz = origin.z + Math.cos(az) * rad;

      // Outward radial leaf orientation with graceful natural pitch droop & organic roll!
      const leafYaw = az + (r4 - 0.5) * 0.72;
      const leafPitch = -0.34 + (1 - hNorm) * 0.46 + (r2 - 0.5) * 0.58;
      const leafRoll = (r3 - 0.5) * 0.68;

      const scale = baseScale * (0.82 + r1 * 0.42);
      const sunExposure = Math.max(0, Math.min(1, baseSun * 0.65 + (dy > 0 ? 0.25 : 0) + r4 * 0.25));

      leafSockets.push({
        position: [lx, ly, lz],
        rotation: [leafPitch, leafYaw, leafRoll],
        scale,
        hNorm: Math.max(0, Math.min(1, (ly - 1.1) / 3.2)),
        sunExposure,
        variation: r4,
        trunkFlex,
        branchFlex: branchFlex + rad * 0.14,
        branchPhase,
      });
    }
  };

  const boughCount = 22;
  for (let b = 0; b < boughCount; b++) {
    const bT = b / (boughCount - 1); // 0 bottom tier -> 1 upper crown tier
    const trunkU = 0.32 + bT * 0.62; // attaches from y ≈ 1.22m to y ≈ 3.60m
    const anchor = trunkCurve.getPoint(trunkU);
    const yaw = b * goldenAngle + (hash(b * 3.1) - 0.5) * 0.22;
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);

    // Full lush summer alpine silhouette: wide lower-mid crown tapering organically to billowy rounded top!
    const tierEnvelope = Math.sin(Math.pow(1 - bT * 0.8, 0.82) * Math.PI * 0.8);
    const reach = (0.46 + tierEnvelope * 0.98) * (0.9 + hash(b * 7.3) * 0.2);
    const rise = 0.22 + bT * 0.44 + (hash(b * 5.9) - 0.5) * 0.14;
    const rBase = 0.068 * (1 - bT * 0.56);

    const midPt = new THREE.Vector3(
      anchor.x + dirX * reach * 0.52,
      anchor.y + rise * 0.58,
      anchor.z + dirZ * reach * 0.52,
    );
    const tipPt = new THREE.Vector3(
      anchor.x + dirX * reach,
      anchor.y + rise + (bT < 0.35 ? -0.06 : 0.12),
      anchor.z + dirZ * reach,
    );

    const anchorTFlex = evalTrunkFlexAtY(anchor.y);
    const tipTFlex = anchorTFlex * 1.12;
    const boughTipBFlex = 0.42 + 0.34 * bT;
    const boughPhase = b * 1.6180339;

    appendTaperedBranch([anchor.clone(), midPt, tipPt], rBase, rBase * 0.28, 4, 5, 1.3, {
      trunkFlexStart: anchorTFlex,
      trunkFlexEnd: tipTFlex,
      branchFlexStart: 0.0,
      branchFlexEnd: boughTipBFlex,
      branchFlexPower: 1.45,
      phase: boughPhase,
    });

    const outDir = new THREE.Vector3(dirX, 0.25, dirZ).normalize();
    const innerPt = anchor.clone().lerp(midPt, 0.48);

    // Deep inner-bough shaded foliage volume (builds solid dark-emerald core density!)
    addLeafCluster(innerPt, outDir, 9, 0.36, 0.44, bT, 0.16, anchorTFlex * 1.03, boughTipBFlex * 0.15, boughPhase);

    // Mid-bough lush multi-layered foliage cluster
    addLeafCluster(midPt, outDir, 14, 0.42, 0.45, bT, 0.46, anchorTFlex * 1.06, boughTipBFlex * 0.42, boughPhase);

    // Outer primary bough dense sunlit serrated leaf bouquet!
    addLeafCluster(tipPt, outDir, 18, 0.42, 0.44, bT, 0.9, tipTFlex, boughTipBFlex, boughPhase);

    // Lower & mid boughs fork into two real woody secondary side twigs (smaller branches -> noticeably more movement!)
    if (b < 16) {
      const forkStartTFlex = anchorTFlex * 1.075;
      const forkStartBFlex = boughTipBFlex * 0.52;
      for (const side of [-1, 1] as const) {
        const forkYaw = yaw + side * (0.58 + hash(b * 11 + side) * 0.22);
        const fDirX = Math.sin(forkYaw);
        const fDirZ = Math.cos(forkYaw);
        const forkLen = reach * (0.5 + hash(b * 13 + side * 3) * 0.16);
        const forkStart = midPt.clone().lerp(tipPt, 0.22);
        const forkTip = new THREE.Vector3(
          forkStart.x + fDirX * forkLen,
          forkStart.y + 0.14 + bT * 0.14,
          forkStart.z + fDirZ * forkLen,
        );
        const forkMid = forkStart.clone().lerp(forkTip, 0.5).add(new THREE.Vector3(0, 0.06, 0));
        const twigTipBFlex = forkStartBFlex + 0.68;
        const twigPhase = boughPhase + side * 0.85;
        appendTaperedBranch(
          [forkStart, forkMid, forkTip],
          rBase * 0.54,
          rBase * 0.2,
          3,
          5,
          0.7,
          {
            trunkFlexStart: forkStartTFlex,
            trunkFlexEnd: forkStartTFlex * 1.06,
            branchFlexStart: forkStartBFlex,
            branchFlexEnd: twigTipBFlex,
            branchFlexPower: 1.35,
            phase: twigPhase,
          },
        );
        const forkOut = new THREE.Vector3(fDirX, 0.32, fDirZ).normalize();
        addLeafCluster(forkMid, forkOut, 6, 0.3, 0.42, bT + 0.03, 0.52, forkStartTFlex * 1.03, (forkStartBFlex + twigTipBFlex) * 0.5, twigPhase);
        addLeafCluster(forkTip, forkOut, 10, 0.36, 0.43, bT + 0.06, 0.84, forkStartTFlex * 1.06, twigTipBFlex, twigPhase);
      }
    }
  }

  // 4. Apical sunlit crown shoots & lush dense crown dome (finishes at y ≈ 4.55m)
  const apexBase = trunkCurve.getPoint(0.94);
  const apexTFlex = evalTrunkFlexAtY(apexBase.y);
  for (let c = 0; c < 5; c++) {
    const cYaw = (c / 5) * Math.PI * 2 + 0.35;
    const cTip = new THREE.Vector3(
      apexBase.x + Math.sin(cYaw) * 0.44,
      apexBase.y + 0.48 + (c % 2) * 0.1,
      apexBase.z + Math.cos(cYaw) * 0.44,
    );
    const shootPhase = 24.5 + c * 1.28;
    appendTaperedBranch([apexBase.clone(), cTip], 0.034, 0.012, 3, 5, 0.5, {
      trunkFlexStart: apexTFlex,
      trunkFlexEnd: apexTFlex * 1.12,
      branchFlexStart: 0.15,
      branchFlexEnd: 1.18,
      branchFlexPower: 1.35,
      phase: shootPhase,
    });
    addLeafCluster(cTip, new THREE.Vector3(Math.sin(cYaw), 0.72, Math.cos(cYaw)).normalize(), 14, 0.36, 0.42, 0.95, 0.95, apexTFlex * 1.12, 1.18, shootPhase);
  }
  // Dense rounded top crown dome bouquet
  addLeafCluster(
    new THREE.Vector3(0, 4.28, 0),
    new THREE.Vector3(0, 1, 0),
    26,
    0.38,
    0.41,
    1.0,
    1.0,
    apexTFlex * 1.1,
    1.05,
    31.0,
  );

  // 5. Organic golden-spiral inter-bough crown-volume sprays (52 nodes × 4 leaves = 208 bridging leaves!)
  // Seamlessly bridges gaps between adjacent boughs for a thick, billowy, full-summer canopy while
  // preserving natural dark-bark trunk & lower branch forks visible from beneath!
  const bridgeNodes = 52;
  for (let i = 0; i < bridgeNodes; i++) {
    const u = (i + 0.5) / bridgeNodes; // 0 bottom crown -> 1 upper crown
    const y = 1.62 + u * 2.52;
    const domeRadius = Math.sin(Math.pow(u, 0.72) * Math.PI) * 1.18 + 0.18;
    const ang = i * goldenAngle + 1.1;
    const radFrac = 0.42 + hash(i * 17.3 + 4) * 0.54;
    const bx = Math.sin(ang) * domeRadius * radFrac;
    const bz = Math.cos(ang) * domeRadius * radFrac;
    const outDir = new THREE.Vector3(Math.sin(ang), 0.25 + u * 0.5, Math.cos(ang)).normalize();
    const bTrunkFlex = evalTrunkFlexAtY(y);
    const bBranchFlex = (0.3 + radFrac * 0.65) * (0.65 + 0.45 * u);
    addLeafCluster(
      new THREE.Vector3(bx, y, bz),
      outDir,
      4,
      0.34,
      0.46,
      u,
      0.28 + radFrac * 0.52 + u * 0.2,
      bTrunkFlex,
      bBranchFlex,
      i * 1.6180339,
    );
  }

  const trunkGeo = new THREE.BufferGeometry();
  trunkGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  trunkGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  trunkGeo.setAttribute("aBranchFlex", new THREE.Float32BufferAttribute(branchFlexAttrs, 4));
  trunkGeo.setIndex(indices);
  trunkGeo.computeVertexNormals();

  cachedTreeArchetype = { trunkGeo, leafSockets };
  return cachedTreeArchetype;
}

/**
 * 25. ONE MASTER DETAILED 3D MEADOW GRASS CLUMP (Shared via GPU Instancing!)
 *
 * Sculpted 7-blade multi-tier botanical grass clump (140 folded 3D triangles):
 * - 7 organically fanned blades in golden-angle phyllotaxis (tall sunlit center blades + arching mid blades + curling basal shoots)
 * - Real 3D V-folded central midrib channel across every blade (3 vertices across width) for crisp specular ridge lighting
 * - Smooth longitudinal gravity arch, delicate twist, aligned longitudinal UVs (`"grassBlade"` PBR normal map)
 * - Root-to-tip botanical vertex color shading (deep soil-olive shadow -> crisp bright body -> sunlit chartreuse tips!)
 */
export function getProceduralDetailedGrassGeo(): THREE.BufferGeometry {
  return cached("detailed_grass_7blade_v1", () => {
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const blades: Array<{
      yaw: number;
      h: number;
      w: number;
      arch: number;
      twist: number;
      ox: number;
      oz: number;
    }> = [
      { yaw: 0.0, h: 0.42, w: 0.046, arch: 0.17, twist: 0.18, ox: 0.0, oz: 0.0 },
      { yaw: 2.38, h: 0.37, w: 0.044, arch: 0.21, twist: -0.22, ox: 0.028, oz: 0.014 },
      { yaw: 4.76, h: 0.35, w: 0.042, arch: 0.19, twist: 0.2, ox: -0.026, oz: 0.018 },
      { yaw: 1.15, h: 0.3, w: 0.04, arch: 0.22, twist: -0.15, ox: 0.022, oz: -0.025 },
      { yaw: 3.55, h: 0.28, w: 0.038, arch: 0.2, twist: 0.16, ox: -0.028, oz: -0.022 },
      { yaw: 5.72, h: 0.23, w: 0.034, arch: 0.19, twist: -0.24, ox: 0.04, oz: 0.032 },
      { yaw: 1.92, h: 0.21, w: 0.033, arch: 0.17, twist: 0.22, ox: -0.038, oz: 0.034 },
    ];

    const colRoot = new THREE.Color("#567A3E");
    const colMid = new THREE.Color("#FFFFFF");
    const colTip = new THREE.Color("#F3FFA0");
    const tmpCol = new THREE.Color();

    const segs = 5;
    let vOffset = 0;

    for (const b of blades) {
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const yawAt = b.yaw + t * b.twist;
        const cy = Math.cos(yawAt);
        const sy = Math.sin(yawAt);

        // Blade local axes: right = (cy, 0, -sy), forward(bend) = (sy, 0, cy)
        const rx = cy;
        const rz = -sy;
        const fx = sy;
        const fz = cy;

        // Smooth botanical blade arch: rises straight then gracefully bends outward & droops near pointed tip
        const y = t * b.h * (1 - 0.16 * t * t);
        const bend = Math.pow(t, 1.85) * b.arch;
        const halfW = b.w * 0.5 * Math.pow(1 - t * 0.96, 0.72);
        const keelDepth = 0.014 * (1 - t * 0.75) * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);

        const cx = b.ox + fx * bend;
        const cz = b.oz + fz * bend;

        if (t < 0.55) {
          tmpCol.copy(colRoot).lerp(colMid, t / 0.55);
        } else {
          tmpCol.copy(colMid).lerp(colTip, (t - 0.55) / 0.45);
        }

        // 3 vertices across blade width: left edge (0), recessed V-keel spine (0.5), right edge (1)
        const vCols: Array<{ sOff: number; kOff: number; vUv: number; cMul: number }> = [
          { sOff: -1, kOff: 0, vUv: 0.0, cMul: 0.95 },
          { sOff: 0, kOff: -keelDepth, vUv: 0.5, cMul: 1.04 },
          { sOff: 1, kOff: 0, vUv: 1.0, cMul: 0.95 },
        ];

        for (const vc of vCols) {
          const px = cx + rx * (vc.sOff * halfW) + fx * vc.kOff;
          const py = y;
          const pz = cz + rz * (vc.sOff * halfW) + fz * vc.kOff;
          positions.push(px, py, pz);
          colors.push(
            Math.min(1, tmpCol.r * vc.cMul),
            Math.min(1, tmpCol.g * vc.cMul),
            Math.min(1, tmpCol.b * vc.cMul),
          );
          uvs.push(t, vc.vUv);
        }
      }

      for (let s = 0; s < segs; s++) {
        const row0 = vOffset + s * 3;
        const row1 = row0 + 3;
        // Left half quad
        indices.push(row0, row0 + 1, row1 + 1, row0, row1 + 1, row1);
        // Right half quad
        indices.push(row0 + 1, row0 + 2, row1 + 2, row0 + 1, row1 + 2, row1 + 1);
      }
      vOffset += (segs + 1) * 3;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 26. ONE MASTER DETAILED 3D ALPINE WILDFLOWER ARCHETYPE (Shared via 2 Synced GPU InstancedMeshes!)
 *
 * - `foliageAndCenterGeo`: Curved cylindrical 3D green stem + 2 V-folded basal leaves + 5-pointed star sepal calyx cup
 *   + domed bumpy golden pollen stamen center!
 * - `petalsGeo`: 8 individually sculpted, overlapping, cupped 3D botanical petals radiating symmetrically around the
 *   golden stamen disc, neutral-white vertex colored so per-instance `setColorAt()` tints ONLY the petals cleanly into
 *   vibrant daisy white, buttercup gold, alpine rose pink, forget-me-not blue, or mountain lavender!
 */
export type ProceduralFlowerArchetype = {
  foliageAndCenterGeo: THREE.BufferGeometry;
  petalsGeo: THREE.BufferGeometry;
};

let cachedFlowerArchetype: ProceduralFlowerArchetype | null = null;

export function getProceduralDetailedFlowerArchetype(): ProceduralFlowerArchetype {
  if (cachedFlowerArchetype) return cachedFlowerArchetype;

  // Blossom head center & slight sunny forward tilt (~16 deg) so star blossom faces upward & outward cleanly!
  const headCenter = new THREE.Vector3(0.0, 0.31, 0.048);
  const headPitch = 0.28;
  const cosH = Math.cos(headPitch);
  const sinH = Math.sin(headPitch);
  const toHeadWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
    // Rotate around local X by headPitch, then offset to headCenter
    const ry = ly * cosH - lz * sinH;
    const rz = ly * sinH + lz * cosH;
    return [headCenter.x + lx, headCenter.y + ry, headCenter.z + rz];
  };

  // ==================== PART 1: STEM + 2 BASAL LEAVES + 5 SEPALS + GOLDEN STAMEN DISC ====================
  const fPos: number[] = [];
  const fCol: number[] = [];
  const fUv: number[] = [];
  const fIdx: number[] = [];

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.008, 0.11, 0.012),
    new THREE.Vector3(-0.005, 0.22, 0.028),
    headCenter.clone().add(new THREE.Vector3(0, -0.015, -0.004)),
  ]);

  // 1A. Curved cylindrical 3D green flower stem
  const stemU = 5;
  const stemR = 5;
  const stemStart = 0;
  const cStemBase = new THREE.Color("#427B32");
  const cStemTop = new THREE.Color("#6BB24A");
  const tmpC = new THREE.Color();

  for (let iu = 0; iu <= stemU; iu++) {
    const t = iu / stemU;
    const p = stemCurve.getPoint(t);
    const tan = stemCurve.getTangent(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(1, 0, 0)).normalize();
    const fwd = new THREE.Vector3().crossVectors(right, tan).normalize();
    const rad = 0.015 * (1 - t * 0.34);
    tmpC.copy(cStemBase).lerp(cStemTop, t);

    for (let ir = 0; ir <= stemR; ir++) {
      const a = (ir / stemR) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      fPos.push(
        p.x + (right.x * ca + fwd.x * sa) * rad,
        p.y + (right.y * ca + fwd.y * sa) * rad,
        p.z + (right.z * ca + fwd.z * sa) * rad,
      );
      fCol.push(tmpC.r, tmpC.g, tmpC.b);
      fUv.push(t, ir / stemR);
    }
  }
  const stemStride = stemR + 1;
  for (let iu = 0; iu < stemU; iu++) {
    for (let ir = 0; ir < stemR; ir++) {
      const a = stemStart + iu * stemStride + ir;
      const b = a + 1;
      const c = stemStart + (iu + 1) * stemStride + ir;
      const d = c + 1;
      fIdx.push(a, c, b, b, c, d);
    }
  }

  // 1B. Two sculpted V-creased basal leaves clasping the lower stem
  const cLeafRoot = new THREE.Color("#4B8A38");
  const cLeafTip = new THREE.Color("#7BC956");
  const basalLeaves = [
    { y0: 0.032, yaw: -1.15, len: 0.165, w: 0.062 },
    { y0: 0.068, yaw: 1.95, len: 0.15, w: 0.056 },
  ];
  for (const bl of basalLeaves) {
    const startIdx = fPos.length / 3;
    const cy = Math.cos(bl.yaw);
    const sy = Math.sin(bl.yaw);
    const lSegs = 4;
    for (let iu = 0; iu <= lSegs; iu++) {
      const t = iu / lSegs;
      const dist = t * bl.len;
      const ly = bl.y0 + Math.sin(t * Math.PI * 0.85) * 0.055 - t * t * 0.038;
      const halfW = bl.w * 0.5 * Math.sin(Math.pow(t, 0.72) * Math.PI);
      const cup = 0.015 * Math.sin(t * Math.PI);
      tmpC.copy(cLeafRoot).lerp(cLeafTip, t);

      const cols: Array<[number, number, number]> = [
        [-halfW, cup, 0.0],
        [0, -0.004, 0.5],
        [halfW, cup, 1.0],
      ];
      for (const [lx, dy, vUv] of cols) {
        const px = sy * dist + cy * lx;
        const py = ly + dy;
        const pz = cy * dist - sy * lx;
        fPos.push(px, py, pz);
        fCol.push(tmpC.r, tmpC.g, tmpC.b);
        fUv.push(t, vUv);
      }
    }
    for (let iu = 0; iu < lSegs; iu++) {
      const r0 = startIdx + iu * 3;
      const r1 = r0 + 3;
      fIdx.push(r0, r1 + 1, r0 + 1, r0, r1, r1 + 1);
      fIdx.push(r0 + 1, r1 + 2, r0 + 2, r0 + 1, r1 + 1, r1 + 2);
    }
  }

  // 1C. Five-pointed green sepal calyx cradling the flower underside
  const cSepal = new THREE.Color("#4B8B38");
  for (let s = 0; s < 5; s++) {
    const ang = (s / 5) * Math.PI * 2 + 0.32;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const sStart = fPos.length / 3;
    const pts: Array<[number, number, number]> = [
      [ca * 0.012, -0.022, sa * 0.012],
      [ca * 0.042 - sa * 0.018, -0.014, sa * 0.042 + ca * 0.018],
      [ca * 0.042 + sa * 0.018, -0.014, sa * 0.042 - ca * 0.018],
      [ca * 0.088, -0.005, sa * 0.088],
    ];
    for (const [lx, ly, lz] of pts) {
      const [wx, wy, wz] = toHeadWorld(lx, ly, lz);
      fPos.push(wx, wy, wz);
      fCol.push(cSepal.r, cSepal.g, cSepal.b);
      fUv.push(0.5, 0.5);
    }
    fIdx.push(sStart, sStart + 1, sStart + 3, sStart, sStart + 3, sStart + 2);
  }

  // 1D. Sculpted domed golden-amber pollen stamen center disc
  const discStart = fPos.length / 3;
  const dRadSegs = 10;
  const dRings = 4;
  const cPollenEdge = new THREE.Color("#DE8316");
  const cPollenTop = new THREE.Color("#FFE548");
  for (let ir = 0; ir <= dRings; ir++) {
    const v = ir / dRings; // 0 outer rim -> 1 crown apex
    const phi = v * (Math.PI * 0.5);
    const r = Math.cos(phi) * 0.048;
    const baseY = Math.sin(phi) * 0.036;
    tmpC.copy(cPollenEdge).lerp(cPollenTop, Math.pow(v, 0.72));

    for (let ia = 0; ia <= dRadSegs; ia++) {
      const a = (ia / dRadSegs) * Math.PI * 2;
      // Subtle botanical floret dimpling across pollen dome
      const floretBump = (1 - v * 0.5) * Math.sin(a * 5 + ir * 2.1) * 0.003;
      const [wx, wy, wz] = toHeadWorld(Math.cos(a) * r, baseY + floretBump, Math.sin(a) * r);
      fPos.push(wx, wy, wz);
      fCol.push(tmpC.r, tmpC.g, tmpC.b);
      fUv.push(v, ia / dRadSegs);
    }
  }
  const discRow = dRadSegs + 1;
  for (let ir = 0; ir < dRings; ir++) {
    for (let ia = 0; ia < dRadSegs; ia++) {
      const a = discStart + ir * discRow + ia;
      const b = a + 1;
      const c = discStart + (ir + 1) * discRow + ia;
      const d = c + 1;
      fIdx.push(a, b, c, b, d, c);
    }
  }

  const foliageAndCenterGeo = new THREE.BufferGeometry();
  foliageAndCenterGeo.setAttribute("position", new THREE.Float32BufferAttribute(fPos, 3));
  foliageAndCenterGeo.setAttribute("color", new THREE.Float32BufferAttribute(fCol, 3));
  foliageAndCenterGeo.setAttribute("uv", new THREE.Float32BufferAttribute(fUv, 2));
  foliageAndCenterGeo.setIndex(fIdx);
  foliageAndCenterGeo.computeVertexNormals();

  // ==================== PART 2: 8 SCULPTED OVERLAPPING 3D CUPPED PETALS ====================
  const pPos: number[] = [];
  const pCol: number[] = [];
  const pUv: number[] = [];
  const pIdx: number[] = [];

  const petalCount = 8;
  const pSegsU = 5;
  const cThroat = new THREE.Color("#FFF7D6");
  const cPetalBody = new THREE.Color("#FFFFFF");

  for (let p = 0; p < petalCount; p++) {
    const startIdx = pPos.length / 3;
    const ang = (p / petalCount) * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Subtle natural alternation between inner & outer overlapping petals
    const layerY = p % 2 === 0 ? 0.0035 : -0.0025;
    const pitchBoost = p % 2 === 0 ? 0.012 : 0.0;

    for (let iu = 0; iu <= pSegsU; iu++) {
      const t = iu / pSegsU; // 0 claw inside stamen rim -> 1 rounded petal tip
      const r = 0.032 + t * 0.132; // blossom diameter ≈ 0.33m!

      // Lush spatulate/ovate wildflower petal contour with gently rounded tip
      const halfW = 0.038 * Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.78) * (0.45 + 0.72 * t);
      // Graceful upward bloom arch with soft gentle outward recurve at tip
      const archY = layerY + Math.sin(t * Math.PI * 0.82) * (0.034 + pitchBoost) - t * t * 0.016;
      // Soft concave upward petal cupping
      const cupY = 0.014 * Math.sin(t * Math.PI);

      tmpC.copy(cThroat).lerp(cPetalBody, Math.min(1, t / 0.35));

      const span: Array<[number, number, number]> = [
        [-halfW, cupY, 0.0],
        [0, -0.003 * Math.sin(t * Math.PI), 0.5],
        [halfW, cupY, 1.0],
      ];
      for (const [sideOff, dy, vUv] of span) {
        // Local blossom coords: radial = (ca, 0, sa), tangent = (-sa, 0, ca)
        const lx = ca * r - sa * sideOff;
        const ly = archY + dy;
        const lz = sa * r + ca * sideOff;
        const [wx, wy, wz] = toHeadWorld(lx, ly, lz);
        pPos.push(wx, wy, wz);
        pCol.push(tmpC.r, tmpC.g, tmpC.b);
        pUv.push(t, vUv);
      }
    }

    for (let iu = 0; iu < pSegsU; iu++) {
      const r0 = startIdx + iu * 3;
      const r1 = r0 + 3;
      pIdx.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
      pIdx.push(r0 + 1, r0 + 2, r1 + 2, r0 + 1, r1 + 2, r1 + 1);
    }
  }

  const petalsGeo = new THREE.BufferGeometry();
  petalsGeo.setAttribute("position", new THREE.Float32BufferAttribute(pPos, 3));
  petalsGeo.setAttribute("color", new THREE.Float32BufferAttribute(pCol, 3));
  petalsGeo.setAttribute("uv", new THREE.Float32BufferAttribute(pUv, 2));
  petalsGeo.setIndex(pIdx);
  petalsGeo.computeVertexNormals();

  cachedFlowerArchetype = { foliageAndCenterGeo, petalsGeo };
  return cachedFlowerArchetype;
}

/**
 * 27. ONE MASTER DETAILED 3D CHISELED ALPINE GRANITE ROCK (Shared via GPU Instancing!)
 *
 * Sculpted from a high-density geodesic mesh (1,280 triangles) with:
 * - 6 angled crystalline cleavage fracture planes creating crisp natural stone facets & sharp ridge crests
 * - Ridged multifractal granite crags & stratified fissure grooves
 * - Grounded flat-settled bottom bedding plane so every cobble, stone & boulder sits solidly in meadow soil
 * - Geological crevice-AO, sunlit granite ridge highlights & subtle top-ledge alpine lichen vertex colors!
 */
export function getProceduralDetailedRockGeo(): THREE.BufferGeometry {
  return cached("detailed_alpine_rock_v1", () => {
    const geo = new THREE.IcosahedronGeometry(0.2, 3);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const uvs = new Float32Array(pos.count * 2);

    // 6 angular mineral fracture planes carving genuine flat granite cleavage faces!
    const planes: Array<{ n: THREE.Vector3; d: number }> = [
      { n: new THREE.Vector3(0.74, 0.58, 0.34).normalize(), d: 0.145 },
      { n: new THREE.Vector3(-0.68, 0.62, 0.39).normalize(), d: 0.152 },
      { n: new THREE.Vector3(0.22, 0.72, -0.66).normalize(), d: 0.148 },
      { n: new THREE.Vector3(-0.78, 0.18, -0.6).normalize(), d: 0.158 },
      { n: new THREE.Vector3(0.82, -0.1, -0.56).normalize(), d: 0.154 },
      { n: new THREE.Vector3(-0.14, 0.94, 0.31).normalize(), d: 0.132 },
    ];

    const cCrevice = new THREE.Color("#737B84");
    const cGranite = new THREE.Color("#CDD3D9");
    const cSunCrest = new THREE.Color("#EEF2F5");
    const cLichen = new THREE.Color("#ABB998");
    const tmp = new THREE.Color();
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i));

      // Gentle naturalistic elongated alpine boulder proportions
      v.x *= 1.24;
      v.y *= 0.84;
      v.z *= 1.06;

      // Softly bevel-clip against each mineral cleavage fracture plane (creates crisp stone facets & ridges!)
      let ridgeStrength = 0;
      for (const pl of planes) {
        const proj = v.dot(pl.n);
        if (proj > pl.d) {
          const excess = proj - pl.d;
          // Smooth crisp bevel along fracture intersection
          const cut = excess * 0.82;
          v.addScaledVector(pl.n, -cut);
          ridgeStrength = Math.max(ridgeStrength, Math.min(1, excess * 14));
        }
      }

      // Ridged multifractal granite crags & horizontal sedimentary strata chips
      const dir = v.clone().normalize();
      const crag1 = 1 - Math.abs(fbm2D(dir.x * 3.2 + 4.1, dir.z * 3.2 + dir.y * 2.8, 3));
      const strata = Math.sin(v.y * 26 + fbm2D(dir.x * 5, dir.z * 5, 2) * 2.2) * 0.008;
      const microChip = fbm2D(dir.x * 8.4 - 1.3, dir.z * 8.4 + dir.y * 7.2, 2) * 0.011;
      const radialScale = 0.92 + crag1 * 0.15;
      v.multiplyScalar(radialScale);
      v.x += dir.x * (strata + microChip);
      v.y += dir.y * microChip;
      v.z += dir.z * (strata + microChip);

      // Flat-settled lower bedding face so rock rests firmly grounded without hovering!
      if (v.y < -0.055) {
        v.y = -0.055 + (v.y + 0.055) * 0.28;
      }
      // Lift rock slightly so y = 0 sits cleanly along its natural meadow-embed collar
      v.y += 0.068;

      pos.setXYZ(i, v.x, v.y, v.z);

      // Seamless spherical UVs for `"alpineRock"` Dual-Scale Scharr tangent-space normal map
      const uCoord = 0.5 + Math.atan2(dir.z, dir.x) / (Math.PI * 2);
      const vCoord = 0.5 - Math.asin(Math.max(-1, Math.min(1, dir.y))) / Math.PI;
      uvs[i * 2] = uCoord * 2.0;
      uvs[i * 2 + 1] = vCoord * 2.0;

      // Geological vertex shading: dark shadowed underside/crevices -> sunlit granite faces -> subtle moss/lichen top!
      const hNorm = Math.max(0, Math.min(1, v.y / 0.22));
      const ao = Math.max(0, Math.min(1, 0.32 + hNorm * 0.56 + crag1 * 0.24 - (1 - ridgeStrength) * 0.1));
      if (ao < 0.55) {
        tmp.lerpColors(cCrevice, cGranite, ao / 0.55);
      } else {
        tmp.lerpColors(cGranite, cSunCrest, (ao - 0.55) / 0.45);
      }
      // Subtle alpine moss/lichen dusting on upward-facing top ledges
      const lichenMask = Math.max(0, (dir.y - 0.52) / 0.48) * Math.max(0, crag1 - 0.45) * 0.62;
      if (lichenMask > 0.01) {
        tmp.lerp(cLichen, lichenMask);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  });
}




