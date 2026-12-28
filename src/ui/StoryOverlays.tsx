import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { loadFont } from "@remotion/google-fonts/Fredoka";

const { fontFamily } = loadFont("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin"],
});

/**
 * Full-screen blinding camera flash overlay (pure white or warm golden triumph flash).
 */
export const CameraFlashOverlay: React.FC<{
  intensity: number;
  golden?: boolean;
}> = ({ intensity, golden = false }) => {
  if (intensity <= 0.01) return null;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: golden ? "#FFF6D6" : "#FFFFFF",
        opacity: Math.min(0.95, intensity),
        pointerEvents: "none",
      }}
    />
  );
};

/**
 * Crisp 2D Printed ID Photo Card Cutaway Overlay.
 * - "bad" (Scene 2, 11.2s–15.0s): hilarious motion-blurred sneeze smear + flying white dot hands!
 * - "perfect" (Scene 7, 52.0s–55.6s): studio-lit, dignified, flawless regal ID portrait of Pip!
 */
export const PrintedPhotoCardOverlay: React.FC<{
  variant: "bad" | "perfect";
  /** 0..1 entrance/exit visibility */
  progress: number;
  /** Local seconds for subtle shine sweep */
  sec: number;
  /** True for first-person Character POV examining the photo in Pip's own hands */
  povMode?: boolean;
  /** 0..1 normalized progress through the POV examination beat */
  povTime?: number;
}> = ({ variant, progress, sec, povMode = false, povTime = 0 }) => {
  if (progress <= 0.01) return null;

  const povTilt = povMode
    ? -3.2 + Math.sin(povTime * Math.PI * 1.55) * 4.2 - Math.max(0, povTime - 0.72) * 3.5
    : variant === "bad"
      ? -4.5
      : 2.2;
  const povZoom = povMode ? 0.94 + povTime * 0.13 : 1;
  const povTrembleX =
    povMode && povTime > 0.42 ? Math.sin(sec * 28) * 2.4 * Math.min(1, (povTime - 0.42) * 3) : 0;
  const povTrembleY =
    povMode && povTime > 0.42 ? Math.cos(sec * 23) * 1.8 * Math.min(1, (povTime - 0.42) * 3) : 0;

  const scale =
    interpolate(progress, [0, 1], [povMode ? 0.84 : 0.72, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) * povZoom;
  const translateY =
    interpolate(progress, [0, 1], [povMode ? 460 : 180, povMode ? 28 : 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) + povTrembleY;
  const rotateDeg = povTilt;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        pointerEvents: "none",
        opacity: povMode ? 1 : Math.min(1, progress * 1.45),
        background: povMode
          ? "radial-gradient(circle at 50% 48%, rgba(16, 22, 40, 0.06) 36%, rgba(12, 16, 30, 0.52) 100%)"
          : undefined,
      }}
    >
      <div
        style={{
          width: 620,
          backgroundColor: "#FFFDF9",
          borderRadius: 24,
          padding: "28px 28px 44px 28px",
          border: "8px solid #1A1526",
          boxShadow: "0 34px 70px rgba(18, 22, 42, 0.46)",
          transform: `translate(${povTrembleX}px, ${translateY}px) scale(${scale}) rotate(${rotateDeg}deg)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
          position: "relative",
          overflow: "visible",
        }}
      >
        {/* Inner Photo Viewport */}
        <div
          style={{
            width: 548,
            height: 620,
            borderRadius: 12,
            border: "5px solid #1A1526",
            background:
              variant === "bad"
                ? "linear-gradient(135deg, #62A9BA 0%, #468394 100%)"
                : "linear-gradient(160deg, #69B5C7 0%, #4E96A8 100%)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {variant === "bad" ? (
            /* HILARIOUS PURE BLUR & FLYING DOT HANDS DISASTER PHOTO */
            <svg viewBox="0 0 548 620" width="548" height="620">
              <defs>
                <filter id="sneezeMotionBlur" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="14 3" />
                </filter>
                <filter id="softSmear" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="8 2" />
                </filter>
              </defs>
              {/* Diagonal comic blur streaks */}
              <g opacity="0.28" stroke="#FFFFFF" strokeWidth="14" strokeLinecap="round">
                <line x1="40" y1="120" x2="490" y2="155" />
                <line x1="20" y1="270" x2="530" y2="295" />
                <line x1="60" y1="430" x2="510" y2="455" />
              </g>
              {/* Smeared olive military uniform torso */}
              <g filter="url(#sneezeMotionBlur)">
                <ellipse cx="290" cy="545" rx="145" ry="125" fill="#4D6D45" stroke="#1A1526" strokeWidth="10" />
                <ellipse cx="215" cy="530" rx="22" ry="70" fill="#FFFFFF" opacity="0.65" />
                <rect x="260" y="455" width="60" height="32" fill="#F8F1E1" />
                <polygon points="282,462 298,462 294,505 286,505" fill="#243123" />
              </g>
              {/* Double-exposed violent motion-blurred potato head mid-sneeze! */}
              <g filter="url(#sneezeMotionBlur)" opacity="0.6">
                <ellipse cx="235" cy="305" rx="130" ry="122" fill="#FFFDF9" stroke="#1A1526" strokeWidth="9" />
              </g>
              <g filter="url(#softSmear)">
                <ellipse cx="322" cy="318" rx="135" ry="114" fill="#FFFDF9" stroke="#1A1526" strokeWidth="10" />
                {/* Messy chestnut hair tuft */}
                <path d="M 218 272 Q 280 186 420 264 Q 350 235 280 250 Z" fill="#3A261E" stroke="#1A1526" strokeWidth="7" />
                {/* Smeared Soldier Beard framing jaw */}
                <path d="M 192 330 Q 210 434 322 436 Q 434 434 452 330 Q 415 352 375 370 Q 322 406 270 370 Q 230 352 192 330 Z" fill="#3A261E" stroke="#1A1526" strokeWidth="7" />
                {/* Skewed squeezed sneeze eyes & wild mouth */}
                <path d="M 255 286 L 285 300 L 252 316" fill="none" stroke="#1A1526" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M 385 290 L 355 304 L 388 320" fill="none" stroke="#1A1526" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
                <ellipse cx="325" cy="364" rx="44" ry="30" fill="#572235" stroke="#1A1526" strokeWidth="8" />
                <ellipse cx="325" cy="380" rx="26" ry="13" fill="#F06E85" />
              </g>
              {/* FLYING MILITARY OFFICER CAP LAUNCHED SIDEWAYS OFF HEAD! */}
              <g filter="url(#softSmear)" transform="translate(360, 140) rotate(26)">
                <path d="M -95 16 Q -110 -45 0 -55 Q 110 -45 95 16 Z" fill="#4D6D45" stroke="#1A1526" strokeWidth="9" />
                <rect x="-88" y="-2" width="176" height="20" fill="#1F2622" />
                <ellipse cx="0" cy="22" rx="90" ry="18" fill="#1A1526" />
                <circle cx="0" cy="-22" r="14" fill="#F5C449" stroke="#1A1526" strokeWidth="4" />
              </g>
              {/* FLYING LINE ARMS & WHITE DOT HANDS EVERYWHERE! */}
              <g filter="url(#softSmear)">
                <path d="M 190 480 Q 85 360 112 185" fill="none" stroke="#1A1526" strokeWidth="18" strokeLinecap="round" />
                <circle cx="112" cy="185" r="34" fill="#FFFDF9" stroke="#1A1526" strokeWidth="9" />
                <path d="M 390 485 Q 480 350 455 170" fill="none" stroke="#1A1526" strokeWidth="18" strokeLinecap="round" />
                <circle cx="455" cy="170" r="34" fill="#FFFDF9" stroke="#1A1526" strokeWidth="9" />
              </g>
              {/* Smudge feather right across lens! */}
              <ellipse cx="265" cy="235" rx="48" ry="14" transform="rotate(-24 265 235)" fill="#FFFFFF" opacity="0.88" filter="url(#softSmear)" />
            </svg>
          ) : (
            /* FLAWLESS, STUDIO-LIT, DIGNIFIED MILITARY ID PORTRAIT OF SOLDIER PIP */
            <svg viewBox="0 0 548 620" width="548" height="620">
              <defs>
                <radialGradient id="studioHalo" cx="50%" cy="44%" r="58%">
                  <stop offset="0%" stopColor="#A6E4F2" stopOpacity="0.85" />
                  <stop offset="65%" stopColor="#5BA4B5" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#3B798A" stopOpacity="0.65" />
                </radialGradient>
                <linearGradient id="glossUniform" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6D9361" />
                  <stop offset="45%" stopColor="#4D6D45" />
                  <stop offset="85%" stopColor="#324A2D" />
                  <stop offset="100%" stopColor="#1E2E1B" />
                </linearGradient>
                <radialGradient id="potatoPorcelain" cx="35%" cy="30%" r="72%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="65%" stopColor="#FFFDF9" />
                  <stop offset="100%" stopColor="#EAE0D9" />
                </radialGradient>
                <radialGradient id="brassMetal" cx="32%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFFFEB" />
                  <stop offset="28%" stopColor="#FFE375" />
                  <stop offset="60%" stopColor="#D6901A" />
                  <stop offset="88%" stopColor="#6E3E07" />
                  <stop offset="100%" stopColor="#F0B93A" />
                </radialGradient>
              </defs>

              <rect width="548" height="620" fill="url(#studioHalo)" />

              {/* Subtle golden perfection radiance rays */}
              <g opacity="0.24" fill="#FFF4B8">
                <polygon points="274,270 140,0 215,0" />
                <polygon points="274,270 335,0 410,0" />
                <polygon points="274,270 548,140 548,225" />
                <polygon points="274,270 0,140 0,225" />
              </g>

              {/* Immaculate Broad Glossy Olive Military Dress Uniform Torso */}
              <path
                d="M 118 620 C 110 492 162 428 274 428 C 386 428 438 492 430 620 Z"
                fill="url(#glossUniform)"
                stroke="#1A1526"
                strokeWidth="16"
              />
              {/* Soft natural chest key light & right core shadow */}
              <ellipse cx="205" cy="520" rx="75" ry="72" fill="#D5F0C2" opacity="0.24" />
              <path d="M 332 438 C 392 460 428 525 424 620 L 348 620 C 354 545 344 480 332 438 Z" fill="#182716" opacity="0.34" />
              {/* Gold Braided Shoulder Cord (Aiguillette) */}
              <path d="M 378 462 Q 362 515 292 500" fill="none" stroke="#1A1526" strokeWidth="14" strokeLinecap="round" />
              <path d="M 378 462 Q 362 515 292 500" fill="none" stroke="#F5C449" strokeWidth="8" strokeLinecap="round" />
              {/* Deluxe Gold-Trimmed Shoulder Epaulets */}
              <rect x="122" y="436" width="84" height="24" rx="10" transform="rotate(-14 164 448)" fill="#324A2D" stroke="#1A1526" strokeWidth="6" />
              <rect x="130" y="441" width="68" height="14" rx="5" transform="rotate(-14 164 448)" fill="none" stroke="#F5C449" strokeWidth="3.5" />
              <circle cx="150" cy="451" r="6" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="2.5" />
              <circle cx="176" cy="445" r="6" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="2.5" />
              <rect x="342" y="436" width="84" height="24" rx="10" transform="rotate(14 384 448)" fill="#324A2D" stroke="#1A1526" strokeWidth="6" />
              <rect x="350" y="441" width="68" height="14" rx="5" transform="rotate(14 384 448)" fill="none" stroke="#F5C449" strokeWidth="3.5" />
              <circle cx="372" cy="445" r="6" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="2.5" />
              <circle cx="398" cy="451" r="6" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="2.5" />
              {/* Crisp Ivory Dress Shirt V, Dark Tie & Gold Tie Bar */}
              <polygon points="222,438 274,515 326,438" fill="#F8F1E1" stroke="#1A1526" strokeWidth="7" />
              <polygon points="264,442 284,442 290,486 274,512 258,486" fill="#243123" stroke="#1A1526" strokeWidth="4" />
              <rect x="259" y="476" width="30" height="7" rx="2" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="2" />
              {/* Two-Row Glossy Service Medal Ribbon Rack & Mirror-Gold Star Medal */}
              <rect x="316" y="502" width="18" height="14" fill="#E04556" />
              <rect x="334" y="502" width="18" height="14" fill="#FFD55A" />
              <rect x="352" y="502" width="18" height="14" fill="#2C6EE8" />
              <rect x="316" y="516" width="14" height="14" fill="#2E9E6E" />
              <rect x="330" y="516" width="13" height="14" fill="#FFF7E6" />
              <rect x="343" y="516" width="14" height="14" fill="#D94052" />
              <rect x="357" y="516" width="13" height="14" fill="#4080F5" />
              <rect x="316" y="502" width="54" height="28" fill="none" stroke="#1A1526" strokeWidth="4" />
              <rect x="326" y="530" width="12" height="18" fill="#D9384A" stroke="#1A1526" strokeWidth="2.5" />
              <polygon
                points="332,542 336,552 347,552 338,559 342,570 332,563 322,570 326,559 317,552 328,552"
                fill="url(#brassMetal)"
                stroke="#1A1526"
                strokeWidth="3"
              />
              <rect x="352" y="530" width="11" height="16" fill="#2E6CE6" stroke="#1A1526" strokeWidth="2.5" />
              <circle cx="357" cy="556" r="11" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="3" />
              {/* Center seam & convex glossy brass buttons */}
              <line x1="274" y1="514" x2="274" y2="620" stroke="#1A1526" strokeWidth="6" />
              <circle cx="290" cy="548" r="11" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="3.5" />
              <circle cx="286" cy="544" r="3" fill="#FFFFFF" />
              <circle cx="290" cy="596" r="11" fill="url(#brassMetal)" stroke="#1A1526" strokeWidth="3.5" />
              <circle cx="286" cy="592" r="3" fill="#FFFFFF" />
              {/* Natural soft uniform shoulder highlight */}
              <path
                d="M 156 492 Q 146 546 164 602"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="12"
                strokeLinecap="round"
                opacity="0.45"
              />

              {/* Flawless Luminous White Potato Head */}
              <path
                d="M 274 176 C 356 176 404 252 396 344 C 388 426 338 452 274 452 C 210 452 160 426 152 344 C 144 252 192 176 274 176 Z"
                fill="url(#potatoPorcelain)"
                stroke="#1A1526"
                strokeWidth="16"
              />
              {/* Neat Short Sculpted Military Hair peeking beneath visor */}
              <path
                d="M 158 292 Q 168 188 274 180 Q 380 188 390 292 L 372 288 Q 360 242 308 248 L 284 232 L 246 254 L 210 238 Q 180 250 176 288 Z"
                fill="#3A261E"
                stroke="#1A1526"
                strokeWidth="9"
              />
              {/* Handsome Sculpted Soldier Beard & Mustache framing chin & smile! */}
              <path
                d="M 154 340 C 162 436 212 460 274 460 C 336 460 386 436 394 340 C 370 356 346 376 318 394 Q 274 410 230 394 C 202 376 178 356 154 340 Z"
                fill="#3A261E"
                stroke="#1A1526"
                strokeWidth="12"
              />
              <path
                d="M 274 342 Q 302 344 322 360 Q 296 364 274 355 Q 252 364 226 360 Q 246 344 274 342 Z"
                fill="#3A261E"
                stroke="#1A1526"
                strokeWidth="5"
              />
              {/* Warm rosy blush */}
              <ellipse cx="208" cy="346" rx="28" ry="16" fill="#FF92A5" opacity="0.28" />
              <ellipse cx="340" cy="346" rx="28" ry="16" fill="#FF92A5" opacity="0.28" />

              {/* Serene, Dignified, Composed Soldier Eyes */}
              <g>
                <ellipse cx="228" cy="304" rx="18" ry="24" fill="#1A1526" />
                <ellipse cx="222" cy="295" rx="6.5" ry="7.5" fill="#FFFFFF" />
                <circle cx="234" cy="312" r="3.2" fill="#FFFFFF" />
                <ellipse cx="320" cy="304" rx="18" ry="24" fill="#1A1526" />
                <ellipse cx="314" cy="295" rx="6.5" ry="7.5" fill="#FFFFFF" />
                <circle cx="326" cy="312" r="3.2" fill="#FFFFFF" />
                <path d="M 205 288 Q 228 282 251 288" fill="none" stroke="#1A1526" strokeWidth="5.5" strokeLinecap="round" />
                <path d="M 297 288 Q 320 282 343 288" fill="none" stroke="#1A1526" strokeWidth="5.5" strokeLinecap="round" />
                <path d="M 204 260 Q 228 253 252 260" fill="none" stroke="#1A1526" strokeWidth="7" strokeLinecap="round" />
                <path d="M 296 260 Q 320 253 344 260" fill="none" stroke="#1A1526" strokeWidth="7" strokeLinecap="round" />
                <path d="M 250 368 Q 274 380 298 368" fill="none" stroke="#1A1526" strokeWidth="7.2" strokeLinecap="round" />
              </g>

              {/* Immaculate Glossy Peaked Military Officer Cap! */}
              <g transform="translate(274, 186)">
                <path
                  d="M -112 18 C -156 -48 -98 -96 0 -102 C 98 -96 156 -48 112 18 Z"
                  fill="url(#glossUniform)"
                  stroke="#1A1526"
                  strokeWidth="10"
                />
                {/* Crown specular highlight */}
                <path d="M -98 -50 Q -36 -84 36 -80" fill="none" stroke="#CFEAB9" strokeWidth="14" strokeLinecap="round" opacity="0.72" />
                {/* Dark hatband + gold chinstrap cord */}
                <rect x="-112" y="-12" width="224" height="32" fill="#1F2622" />
                <path d="M -108 14 Q 0 28 108 14" fill="none" stroke="#F5C449" strokeWidth="10" strokeLinecap="round" />
                {/* Gleaming gold crest star emblem */}
                <circle cx="0" cy="-46" r="22" fill="#1F2622" />
                <polygon
                  points="0,-66 6,-52 21,-52 9,-42 14,-28 0,-36 -14,-28 -9,-42 -21,-52 -6,-52"
                  fill="#F5C449"
                  stroke="#1A1526"
                  strokeWidth="3.5"
                />
                {/* Ultra-glossy patent black visor + white reflection */}
                <path d="M -114 18 Q 0 64 114 18 Q 0 34 -114 18 Z" fill="#1D1A26" stroke="#1A1526" strokeWidth="8" />
                <path d="M -72 30 Q -18 44 40 34" fill="none" stroke="#FFFFFF" strokeWidth="8.5" strokeLinecap="round" opacity="0.88" />
              </g>

              {/* Sparkling golden 4-point glints */}
              {[
                [86, 112, 26],
                [466, 128, 22],
                [452, 405, 18],
              ].map(([sx, sy, sr], idx) => (
                <path
                  key={idx}
                  d={`M ${sx} ${sy - sr} Q ${sx + 4} ${sy - 4} ${sx + sr} ${sy} Q ${sx + 4} ${sy + 4} ${sx} ${sy + sr} Q ${sx - 4} ${sy + 4} ${sx - sr} ${sy} Q ${sx - 4} ${sy - 4} ${sx} ${sy - sr} Z`}
                  fill="#FFE680"
                  stroke="#1A1526"
                  strokeWidth="3.5"
                />
              ))}
            </svg>
          )}

          {/* Glossy animated photo card sheen sweep */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.42) 48%, transparent 64%)",
              transform: `translateX(${((sec * 160) % 700) - 350}px)`,
            }}
          />
        </div>

        {/* Bottom Polaroid Caption Label */}
        <div
          style={{
            fontFamily,
            fontSize: 38,
            fontWeight: 700,
            color: variant === "bad" ? "#D94052" : "#1D2847",
            letterSpacing: "0.04em",
          }}
        >
          {variant === "bad" ? "ATTEMPT #1 — BLURRED!" : "OFFICIAL ID — PERFECT"}
        </div>

        {/* First-person Character POV Arms & Glossy White Dot Hands gripping both card borders! */}
        {povMode && (
          <svg
            viewBox="0 0 620 790"
            width="620"
            height="790"
            style={{
              position: "absolute",
              inset: 0,
              overflow: "visible",
              pointerEvents: "none",
            }}
          >
            <defs>
              <radialGradient id="povHandGradL" cx="35%" cy="32%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="66%" stopColor="#FFFDF9" />
                <stop offset="100%" stopColor="#E6DAD2" />
              </radialGradient>
              <radialGradient id="povHandGradR" cx="35%" cy="32%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="66%" stopColor="#FFFDF9" />
                <stop offset="100%" stopColor="#E6DAD2" />
              </radialGradient>
            </defs>

            {/* Left POV black-inked line arm rising from bottom-left to grip the left Polaroid edge */}
            <path
              d="M -210 1240 Q -120 820 -4 520"
              fill="none"
              stroke="#1A1526"
              strokeWidth="36"
              strokeLinecap="round"
            />
            <path
              d="M -204 1236 Q -114 818 -10 518"
              fill="none"
              stroke="#A6D98B"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.22"
            />
            {/* Left gripping white dot hand */}
            <ellipse
              cx="6"
              cy="515"
              rx="62"
              ry="56"
              fill="url(#povHandGradL)"
              stroke="#1A1526"
              strokeWidth="12"
            />
            <ellipse
              cx="-12"
              cy="494"
              rx="18"
              ry="11"
              transform="rotate(-24 -12 494)"
              fill="#FFFFFF"
              opacity="0.92"
            />

            {/* Right POV black-inked line arm rising from bottom-right to grip the right Polaroid edge */}
            <path
              d="M 830 1240 Q 740 820 624 520"
              fill="none"
              stroke="#1A1526"
              strokeWidth="36"
              strokeLinecap="round"
            />
            <path
              d="M 824 1236 Q 734 818 618 518"
              fill="none"
              stroke="#A6D98B"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.22"
            />
            {/* Right gripping white dot hand */}
            <ellipse
              cx="614"
              cy="515"
              rx="62"
              ry="56"
              fill="url(#povHandGradR)"
              stroke="#1A1526"
              strokeWidth="12"
            />
            <ellipse
              cx="596"
              cy="494"
              rx="18"
              ry="11"
              transform="rotate(-24 596 494)"
              fill="#FFFFFF"
              opacity="0.92"
            />
          </svg>
        )}
      </div>
    </AbsoluteFill>
  );
};

export type CaptionCue = {
  startSec: number;
  endSec: number;
  text: string;
};

export const STORY_CAPTIONS: CaptionCue[] = [
  { startSec: 0.4, endSec: 5.2, text: "1 minute for one serious ID photo. Dozens waiting outside." },
  { startSec: 7.2, endSec: 11.2, text: "The feather had other plans." },
  { startSec: 15.3, endSec: 20.6, text: "Plan A: hold it in. Terrible plan." },
  { startSec: 24.5, endSec: 33.0, text: "Plan B made… friends." },
  { startSec: 36.6, endSec: 42.6, text: "Wait. After every sneeze comes one quiet second." },
  { startSec: 44.0, endSec: 48.6, text: "So Pip sneezed first." },
  { startSec: 52.5, endSec: 58.8, text: "Just in time. Nobody look behind it." },
];

/**
 * Live 1-Minute Camp ID Photo Time-Limit HUD (counts down 01:00 -> 00:00 in real time!).
 */
export const OneMinuteTimerHUD: React.FC<{ sec: number }> = ({ sec }) => {
  // Starts at exact 01:00 and hits exact 00:00.0 right as the rear tent wall crashes flat at 58.45s!
  const remaining = Math.max(0, 60 * (1 - sec / 58.45));
  const mins = Math.floor(remaining / 60);
  const secsWhole = Math.floor(remaining % 60);
  const tenths = Math.floor((remaining * 10) % 10);

  const timeText =
    remaining >= 10
      ? `${String(mins).padStart(2, "0")}:${String(secsWhole).padStart(2, "0")}`
      : `00:0${secsWhole}.${tenths}`;

  const photoCaptured = sec >= 49.65;
  const timesUp = remaining <= 0.05;
  const isUrgent = !photoCaptured && remaining <= 20;
  const isCritical = !photoCaptured && remaining <= 12;

  const pulseScale = isCritical
    ? 1 + Math.abs(Math.sin(sec * 7.5)) * 0.06
    : photoCaptured && sec < 51.2
      ? 1 + Math.sin(((sec - 49.65) / 1.55) * Math.PI) * 0.1
      : 1;

  const accentColor = timesUp
    ? "#FF5A6B"
    : photoCaptured
      ? "#5CE6A0"
      : isCritical
        ? "#FF5A6B"
        : isUrgent
          ? "#FFD166"
          : "#88F0D2";

  const statusText = timesUp
    ? "TIME'S UP! · NEXT!"
    : photoCaptured
      ? "✓ PHOTO OK · 26 IN LINE"
      : isCritical
        ? "HURRY! · 26 WAITING"
        : "1-MIN LIMIT · 26 IN LINE";

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-start",
        alignItems: "flex-end",
        paddingTop: 58,
        paddingRight: 44,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 6,
          transform: `scale(${pulseScale})`,
          transformOrigin: "top right",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            backgroundColor: "rgba(22, 32, 24, 0.88)",
            border: `4px solid ${accentColor}`,
            borderRadius: 22,
            padding: "10px 22px",
            boxShadow: "0 10px 26px rgba(14, 20, 16, 0.36)",
          }}
        >
          {/* Crisp SVG stopwatch icon */}
          <svg width="32" height="32" viewBox="0 0 32 32">
            <circle cx="16" cy="18" r="11" fill="none" stroke={accentColor} strokeWidth="3.2" />
            <line x1="16" y1="18" x2="16" y2="11" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
            <line x1="16" y1="18" x2="21" y2="18" stroke="#FFFDF9" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="12" y="3" width="8" height="3.2" rx="1.5" fill={accentColor} />
          </svg>
          <span
            style={{
              fontFamily,
              fontSize: 44,
              fontWeight: 700,
              color: "#FFFDF9",
              fontVariantNumeric: "tabular-nums",
              letterSpacing: "0.03em",
              lineHeight: 1,
            }}
          >
            {timeText}
          </span>
        </div>

        <div
          style={{
            fontFamily,
            fontSize: 22,
            fontWeight: 700,
            color: accentColor,
            backgroundColor: "rgba(22, 32, 24, 0.82)",
            padding: "5px 14px",
            borderRadius: 12,
            letterSpacing: "0.05em",
            border: "2px solid rgba(255,255,255,0.16)",
          }}
        >
          {statusText}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Clean 9:16 Safe-Area Narrator Captions (bottom safe margin >= 135px, side padding >= 80px).
 */
export const NarratorCaptionsOverlay: React.FC<{
  sec: number;
  hideOpeningCaption?: boolean;
  openingCaptionReplacement?: string;
}> = ({ sec, hideOpeningCaption = false, openingCaptionReplacement }) => {
  const active = STORY_CAPTIONS.find((c) => sec >= c.startSec && sec <= c.endSec);
  if (!active) return null;

  const isOpeningCue = active === STORY_CAPTIONS[0];
  if (isOpeningCue && hideOpeningCaption && !openingCaptionReplacement) {
    return null;
  }
  const displayText =
    isOpeningCue && hideOpeningCaption && openingCaptionReplacement
      ? openingCaptionReplacement
      : active.text;

  const fadeIn = interpolate(sec, [active.startSec, active.startSec + 0.22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const fadeOut = interpolate(sec, [active.endSec - 0.25, active.endSec], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(fadeIn, fadeOut);
  const yOffset = interpolate(fadeIn, [0, 1], [18, 0]);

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
        {displayText}
      </div>
    </AbsoluteFill>
  );
};
