import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { loadFont } from "@remotion/google-fonts/Fredoka";
import { OneMinuteTimerHUD } from "../ui/StoryOverlays";

const { fontFamily } = loadFont("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin"],
});

export type UnifiedCaptionCue = {
  startSec: number;
  endSec: number;
  text: string;
};

/**
 * Full 69-second story-connected caption timeline (zero overlaps, zero redundant text):
 * - Hook (0.0s – 6.0s)
 * - Main (6.0s – 66.0s, mainSec = globalSec - 6.0s)
 * - Ending Payoff Tag (66.0s – 69.0s)
 */
export const UNIFIED_CAPTIONS: UnifiedCaptionCue[] = [
  // HOOK (0.0s – 6.0s)
  { startSec: 0.0, endSec: 2.5, text: "Fail the 1-minute ID photo = 1 month of punishment." },
  { startSec: 2.5, endSec: 5.8, text: "Pip has the flu... and a terrible friend." },

  // MAIN STORY-CONNECTED BEATS (6.0s – 66.0s)
  { startSec: 6.4, endSec: 11.2, text: "Clock’s ticking. Pip has no idea." },
  { startSec: 12.8, endSec: 17.2, text: "Bait feather #1: right on target." },
  { startSec: 21.3, endSec: 26.6, text: "Plan A: hold it in. Terrible plan." },
  { startSec: 30.5, endSec: 39.0, text: "Plan B: grab the hairdryer. Big mistake." },
  { startSec: 42.6, endSec: 48.6, text: "Wait. After every sneeze comes one quiet second." },
  { startSec: 50.0, endSec: 54.6, text: "So Pip sneezed first." },
  { startSec: 58.5, endSec: 64.8, text: "Just in time. Nobody look behind it." },

  // FULL-CIRCLE ENDING PAYOFF TAG (66.0s – 69.0s)
  { startSec: 65.8, endSec: 69.0, text: "Pip survived. Karma’s up next." },
];

/**
 * Unified 9:16 Safe-Area Subtitle Pill Overlay matching the exact styling of `StoryOverlays.tsx`.
 */
export const UnifiedCaptionsOverlay: React.FC<{ globalSec: number }> = ({ globalSec }) => {
  const active = UNIFIED_CAPTIONS.find(
    (c) => globalSec >= c.startSec && globalSec < c.endSec,
  );
  if (!active) return null;

  const fadeIn =
    active.startSec === 0
      ? interpolate(globalSec, [0, 0.12], [0.3, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        })
      : interpolate(globalSec, [active.startSec, active.startSec + 0.16], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });

  const fadeOut =
    active.endSec >= 68.9
      ? 1
      : interpolate(globalSec, [active.endSec - 0.16, active.endSec], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  const opacity = Math.min(fadeIn, fadeOut);
  const yOffset = interpolate(fadeIn, [0, 1], [15, 0]);

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        boxSizing: "border-box",
        paddingLeft: 80,
        paddingRight: 80,
        paddingBottom: 145,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontFamily,
          fontSize: 46,
          lineHeight: 1.24,
          fontWeight: 700,
          color: "#FFFDF9",
          textAlign: "center",
          backgroundColor: "rgba(23, 28, 48, 0.84)",
          padding: "20px 36px",
          borderRadius: 28,
          border: "4px solid rgba(255, 255, 255, 0.22)",
          boxShadow: "0 14px 36px rgba(15, 20, 40, 0.35)",
          opacity,
          transform: `translateY(${yOffset}px)`,
          maxWidth: 920,
        }}
      >
        {active.text}
      </div>
    </AbsoluteFill>
  );
};

/**
 * Top-Right 1-Minute Timer HUD:
 * - Strictly HIDDEN during the 6-second Hook (`globalSec < 6.0`).
 * - Snaps/pops crisply in at `globalSec = 6.0` right as the main sequence begins (paired with stopwatch click SFX!).
 * - Holds at `00:00.0 | TIME'S UP! · NEXT!` cleanly throughout the 3-second Ending Payoff Tag.
 */
export const UnifiedPopInTimerHUD: React.FC<{ globalSec: number }> = ({ globalSec }) => {
  if (globalSec < 6.0) return null;

  const mainSec = Math.max(0, globalSec - 6.0);
  const popScale = interpolate(mainSec, [0, 0.18], [0.48, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(2.0)),
  });
  const popOpacity = interpolate(mainSec, [0, 0.08], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Start slightly into 00:59 at mainSec = 0.04 so it visibly ticks cleanly right from snap-in!
  const hudSec = Math.min(60, Math.max(0.04, mainSec));

  return (
    <AbsoluteFill
      style={{
        opacity: popOpacity,
        transform: `scale(${popScale})`,
        transformOrigin: "top right",
        pointerEvents: "none",
      }}
    >
      <OneMinuteTimerHUD sec={hudSec} />
    </AbsoluteFill>
  );
};
