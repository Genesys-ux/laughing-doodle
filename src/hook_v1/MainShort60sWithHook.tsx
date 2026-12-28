import React from "react";
import { Series, useRemotionEnvironment } from "remotion";
import { TheSneezeButtonShort } from "../story/TheSneezeButton";
import { HOOK_DURATION_FRAMES, HookIntro } from "./HookIntro";

export const MAIN_WITH_HOOK_DURATION_FRAMES = HOOK_DURATION_FRAMES + 1800; // 1980 frames (66s @ 30fps)

/**
 * Non-destructive combined composition:
 * Plays the 6-second pre-intro hook (`HookIntro`) followed seamlessly via `<Series>`
 * by the untouched original `TheSneezeButtonShort` (`MainShort60s`) with only its
 * 00:00 opening caption updated so it doesn't repeat the hook.
 */
export const MainShort60sWithHook: React.FC = () => {
  const { isStudio } = useRemotionEnvironment();

  return (
    <Series>
      <Series.Sequence
        key="hook-intro-sequence"
        name="Pre-Intro Hook (6s)"
        durationInFrames={HOOK_DURATION_FRAMES}
        postmountFor={isStudio ? 1800 : 0}
      >
        <HookIntro />
      </Series.Sequence>
      <Series.Sequence
        key="main-short-sequence"
        name="Main Short (60s)"
        durationInFrames={1800}
      >
        <TheSneezeButtonShort
          hideOpeningCaption={true}
          openingCaptionReplacement="Timer starts now. Hold that sneeze."
        />
      </Series.Sequence>
    </Series>
  );
};
