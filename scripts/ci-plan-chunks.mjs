#!/usr/bin/env node
/**
 * Computes exact, gap-free, overlap-free frame chunks for distributed GitHub Actions Remotion rendering.
 *
 * Usage:
 *   node scripts/ci-plan-chunks.mjs --bundle=build --composition=FinalShortOrbit3D --runners=30 --gl=swangle
 *   node scripts/ci-plan-chunks.mjs --duration=2070 --fps=30 --runners=30  (offline dry-run)
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function parseArgs(argv) {
  const args = {};
  for (const raw of argv) {
    if (!raw.startsWith("--")) continue;
    const eq = raw.indexOf("=");
    if (eq === -1) {
      args[raw.slice(2)] = true;
    } else {
      args[raw.slice(2, eq)] = raw.slice(eq + 1);
    }
  }
  return args;
}

function buildChunks(totalFrames, requestedRunners) {
  const runners = Math.max(1, Math.min(requestedRunners, totalFrames));
  const baseSize = Math.floor(totalFrames / runners);
  const remainder = totalFrames % runners;

  const chunks = [];
  let cursor = 0;
  for (let i = 0; i < runners; i++) {
    const count = baseSize + (i < remainder ? 1 : 0);
    const startFrame = cursor;
    const endFrame = cursor + count - 1;
    chunks.push({
      index: i,
      padded: String(i).padStart(2, "0"),
      startFrame,
      endFrame,
      frameCount: count,
    });
    cursor += count;
  }

  // Strict sanity assertion: exact coverage of [0 .. totalFrames - 1]
  if (cursor !== totalFrames) {
    throw new Error(`Chunk coverage mismatch: expected ${totalFrames}, got ${cursor}`);
  }
  for (let i = 1; i < chunks.length; i++) {
    if (chunks[i].startFrame !== chunks[i - 1].endFrame + 1) {
      throw new Error(`Non-contiguous chunk boundary at index ${i}`);
    }
  }
  return chunks;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const compositionId = String(args.composition || "FinalShortOrbit3D");
  const requestedRunners = Number(args.runners || 30);
  const gl = String(args.gl || "swangle");

  if (!Number.isInteger(requestedRunners) || requestedRunners < 1 || requestedRunners > 60) {
    throw new Error(`Invalid --runners value: ${args.runners} (expected integer 1..60)`);
  }

  let durationInFrames;
  let fps;
  let width;
  let height;

  if (args.duration) {
    durationInFrames = Number(args.duration);
    fps = Number(args.fps || 30);
    width = Number(args.width || 1080);
    height = Number(args.height || 1920);
  } else {
    const bundleDir = path.resolve(String(args.bundle || "build"));
    if (!fs.existsSync(bundleDir)) {
      throw new Error(`Remotion bundle directory not found: ${bundleDir}`);
    }
    const { selectComposition } = require("@remotion/renderer");
    const comp = await selectComposition({
      serveUrl: bundleDir,
      id: compositionId,
      chromiumOptions: { gl },
      timeoutInMilliseconds: 120000,
    });
    durationInFrames = comp.durationInFrames;
    fps = comp.fps;
    width = comp.width;
    height = comp.height;
  }

  const chunks = buildChunks(durationInFrames, requestedRunners);
  const matrix = { include: chunks };

  console.log(
    `Planned ${chunks.length} runners for "${compositionId}": ${durationInFrames} frames (${(
      durationInFrames / fps
    ).toFixed(2)}s @ ${fps}fps, ${width}x${height})`,
  );
  console.log(
    `First chunk: #${chunks[0].padded} [${chunks[0].startFrame}-${chunks[0].endFrame}] (${chunks[0].frameCount} frames)`,
  );
  const last = chunks[chunks.length - 1];
  console.log(
    `Last  chunk: #${last.padded} [${last.startFrame}-${last.endFrame}] (${last.frameCount} frames)`,
  );

  const ghOutput = process.env.GITHUB_OUTPUT;
  if (ghOutput) {
    const lines = [
      `matrix=${JSON.stringify(matrix)}`,
      `duration_in_frames=${durationInFrames}`,
      `fps=${fps}`,
      `width=${width}`,
      `height=${height}`,
      `chunk_count=${chunks.length}`,
    ];
    fs.appendFileSync(ghOutput, lines.join("\n") + "\n", "utf8");
    console.log(`Wrote workflow outputs to ${ghOutput}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
