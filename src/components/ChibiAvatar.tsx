import React, { useId, useState } from 'react';
import { Check, RotateCcw, Sparkles, X } from 'lucide-react';
import { EYE_COLORS, HAIR_COLORS, SKIN_TONES, SUIT_COLORS } from '../data/solarSystemData';
import {
  ChibiExpression,
  ChibiProfile,
  DEFAULT_CHIBI_PROFILE,
  GLASSES_STYLE_LABELS,
  GlassesStyle,
  HAIR_STYLE_LABELS,
  HEAD_ACCESSORY_LABELS,
  HairStyle,
  HeadAccessory,
  SUIT_PATCH_LABELS,
  SuitPatch,
} from '../models/solarModels';

interface ChibiAvatarProps {
  profile: ChibiProfile;
  expression?: ChibiExpression;
  size?: number;
  showBadge?: boolean;
  className?: string;
}

const EXPRESSION_BADGE: Record<ChibiExpression, { symbol: string; bg: string }> = {
  [ChibiExpression.HAPPY]: { symbol: '★', bg: '#FFB703' },
  [ChibiExpression.AMAZED]: { symbol: '✦', bg: '#00E5FF' },
  [ChibiExpression.THINKING]: { symbol: '?', bg: '#FF4D8D' },
  [ChibiExpression.CHEERING]: { symbol: '!', bg: '#2CEAA3' },
  [ChibiExpression.ROCKET]: { symbol: '▲', bg: '#FB8500' },
};

const SUIT_LABELS = ['Celeste', 'Arancione', 'Blu Spazio', 'Viola', 'Verde', 'Rosa'];
const HAIR_COLOR_LABELS = ['Rosso', 'Castano', 'Biondo', 'Nero', 'Blu', 'Rosa'];
const SKIN_LABELS = ['Chiaro', 'Pesca', 'Ambrato', 'Bronzo', 'Scuro'];
const EYE_LABELS = ['Smeraldo', 'Azzurro', 'Nocciola', 'Scuro', 'Viola'];

function starPolygonPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export const ChibiAvatar: React.FC<ChibiAvatarProps> = ({
  profile,
  expression = ChibiExpression.HAPPY,
  size = 76,
  showBadge = true,
  className = '',
}) => {
  const uid = useId();
  const clipId = `chibi-clip-${uid.replace(/:/g, '')}`;

  const suitColor =
    SUIT_COLORS[Math.abs(profile.suitColorIndex) % SUIT_COLORS.length] || SUIT_COLORS[0];
  const hairColor =
    HAIR_COLORS[Math.abs(profile.hairColorIndex) % HAIR_COLORS.length] || HAIR_COLORS[0];
  const skinTone =
    SKIN_TONES[Math.abs(profile.skinToneIndex) % SKIN_TONES.length] || SKIN_TONES[0];
  const eyeColor =
    EYE_COLORS[Math.abs(profile.eyeColorIndex ?? 0) % EYE_COLORS.length] || EYE_COLORS[0];
  const glassesStyle: GlassesStyle =
    profile.glassesStyle ?? (profile.hasGlasses ? GlassesStyle.ROUND : GlassesStyle.NONE);
  const accessory: HeadAccessory = profile.accessory ?? HeadAccessory.NONE;
  const suitPatch: SuitPatch = profile.suitPatch ?? SuitPatch.RADAR;
  const badge = EXPRESSION_BADGE[expression];

  return (
    <div
      className={`relative shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      aria-label={profile.name}
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full overflow-visible drop-shadow-md"
        role="img"
        aria-label={`Avatar di ${profile.name}`}
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="60" cy="60" r="55" />
          </clipPath>
        </defs>

        {/* Outer Suit-Tinted Space Rim */}
        <circle cx="60" cy="60" r="58" fill={suitColor} />
        <circle cx="60" cy="60" r="55" fill="#0B132B" />

        <g clipPath={`url(#${clipId})`}>
          {/* Cosmic Star Backdrop */}
          <circle cx="24" cy="26" r="1.8" fill="#FFF8D6" opacity="0.85" />
          <circle cx="96" cy="24" r="1.4" fill="#00E5FF" opacity="0.85" />
          <circle cx="102" cy="48" r="1.6" fill="#FFFFFF" opacity="0.65" />
          <circle cx="18" cy="54" r="1.3" fill="#FFB703" opacity="0.7" />

          {/* Spacesuit Torso & Collar */}
          <path
            d="M 18 122 C 20 94, 34 86, 60 86 C 86 86, 100 94, 102 122 Z"
            fill="#F8FAFC"
            stroke="#121629"
            strokeWidth="2.5"
          />
          {/* Suit Colored Shoulder Panels & Chest Stripe */}
          <path d="M 18 122 C 21 100, 30 92, 42 90 L 42 122 Z" fill={suitColor} />
          <path d="M 102 122 C 99 100, 90 92, 78 90 L 78 122 Z" fill={suitColor} />

          {/* Customizable Chest Mission Emblem */}
          {suitPatch === SuitPatch.RADAR && (
            <g>
              <rect
                x="48"
                y="99"
                width="24"
                height="14"
                rx="4"
                fill="#17224A"
                stroke="#121629"
                strokeWidth="1.8"
              />
              <circle cx="54.5" cy="106" r="2.4" fill="#00E5FF" />
              <rect x="60" y="104" width="8" height="4" rx="1.5" fill="#FFB703" />
            </g>
          )}
          {suitPatch === SuitPatch.STAR && (
            <g>
              <circle cx="60" cy="106" r="9.5" fill="#17224A" stroke="#121629" strokeWidth="1.6" />
              <polygon
                points={starPolygonPoints(60, 106, 6.8, 3.1)}
                fill="#FFB703"
                stroke="#121629"
                strokeWidth="1.1"
              />
            </g>
          )}
          {suitPatch === SuitPatch.PLANET && (
            <g>
              <circle cx="60" cy="106" r="9.5" fill="#17224A" stroke="#121629" strokeWidth="1.6" />
              <circle cx="60" cy="106" r="4.8" fill={suitColor} stroke="#121629" strokeWidth="1.1" />
              <ellipse
                cx="60"
                cy="106"
                rx="8.5"
                ry="2.6"
                transform="rotate(-18 60 106)"
                fill="none"
                stroke="#FFB703"
                strokeWidth="1.7"
              />
            </g>
          )}
          {suitPatch === SuitPatch.ROCKET && (
            <g>
              <circle cx="60" cy="106" r="9.5" fill="#17224A" stroke="#121629" strokeWidth="1.6" />
              <path
                d="M 60 99 C 63 102, 63.5 106, 62.5 109.5 L 57.5 109.5 C 56.5 106, 57 102, 60 99 Z"
                fill="#FFFFFF"
                stroke="#121629"
                strokeWidth="1"
              />
              <path d="M 57.5 107.5 L 54.8 110.5 L 58 110 Z" fill="#FF4D8D" />
              <path d="M 62.5 107.5 L 65.2 110.5 L 62 110 Z" fill="#FF4D8D" />
              <circle cx="60" cy="104.5" r="1.4" fill="#00E5FF" />
              <path d="M 58.6 110 L 60 113.5 L 61.4 110 Z" fill="#FFB703" />
            </g>
          )}

          {/* Suit Neck Collar Ring */}
          <ellipse
            cx="60"
            cy="88"
            rx="24"
            ry="6.5"
            fill={suitColor}
            stroke="#121629"
            strokeWidth="2.2"
          />

          {/* Back Hair Layer (depends visibly on HairStyle + HairColor) */}
          {profile.hairStyle === HairStyle.LUNGO && (
            <path
              d="M 25 56 C 22 76, 23 95, 31 104 L 89 104 C 97 95, 98 76, 95 56 C 95 30, 80 18, 60 18 C 40 18, 25 30, 25 56 Z"
              fill={hairColor}
              stroke="#121629"
              strokeWidth="2.4"
            />
          )}

          {profile.hairStyle === HairStyle.RICCIO && (
            <g fill={hairColor} stroke="#121629" strokeWidth="2.2">
              <circle cx="29" cy="45" r="14.5" />
              <circle cx="91" cy="45" r="14.5" />
              <circle cx="26" cy="61" r="12.5" />
              <circle cx="94" cy="61" r="12.5" />
              <circle cx="32" cy="74" r="10" />
              <circle cx="88" cy="74" r="10" />
              <circle cx="41" cy="28" r="15" />
              <circle cx="60" cy="23" r="16.5" />
              <circle cx="79" cy="28" r="15" />
            </g>
          )}

          {profile.hairStyle === HairStyle.CODINI && (
            <g>
              {/* Twin High Space Puffs */}
              <circle cx="24" cy="34" r="14" fill={hairColor} stroke="#121629" strokeWidth="2.4" />
              <circle cx="96" cy="34" r="14" fill={hairColor} stroke="#121629" strokeWidth="2.4" />
              {/* Matching Suit-Colored Hair Ties */}
              <circle cx="33" cy="41" r="4.2" fill={suitColor} stroke="#121629" strokeWidth="1.6" />
              <circle cx="87" cy="41" r="4.2" fill={suitColor} stroke="#121629" strokeWidth="1.6" />
            </g>
          )}

          {profile.hairStyle === HairStyle.CRESTA && (
            <path
              d="M 46 30 L 42 15 L 54 22 L 60 8 L 67 21 L 78 14 L 74 30 Z"
              fill={hairColor}
              stroke="#121629"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          )}

          {/* Neck */}
          <rect x="52" y="76" width="16" height="12" rx="6" fill={skinTone} />

          {/* Ears */}
          <circle cx="31" cy="59" r="6.5" fill={skinTone} stroke="#121629" strokeWidth="2" />
          <circle cx="89" cy="59" r="6.5" fill={skinTone} stroke="#121629" strokeWidth="2" />

          {/* Optional Comms Headset Earcups (under/around head) */}
          {accessory === HeadAccessory.HEADSET && (
            <g>
              <path
                d="M 27 57 C 26 24, 94 24, 93 57"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <rect
                x="22"
                y="49"
                width="10"
                height="20"
                rx="4.5"
                fill={suitColor}
                stroke="#121629"
                strokeWidth="2"
              />
              <rect
                x="88"
                y="49"
                width="10"
                height="20"
                rx="4.5"
                fill={suitColor}
                stroke="#121629"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Chibi Head */}
          <ellipse
            cx="60"
            cy="56"
            rx="28"
            ry="27"
            fill={skinTone}
            stroke="#121629"
            strokeWidth="2.4"
          />

          {/* Rosy Cheeks */}
          <ellipse cx="42" cy="65" rx="5.5" ry="3.2" fill="#FF7AA2" opacity="0.45" />
          <ellipse cx="78" cy="65" rx="5.5" ry="3.2" fill="#FF7AA2" opacity="0.45" />

          {/* Optional Cute Freckles */}
          {profile.hasFreckles && (
            <g fill="#B45309" opacity="0.62">
              <circle cx="39" cy="63" r="1.15" />
              <circle cx="43.5" cy="64.5" r="1.15" />
              <circle cx="41" cy="66.5" r="1.05" />
              <circle cx="76.5" cy="64.5" r="1.15" />
              <circle cx="81" cy="63" r="1.15" />
              <circle cx="79" cy="66.5" r="1.05" />
              <circle cx="57.5" cy="63.5" r="0.95" />
              <circle cx="62.5" cy="63.5" r="0.95" />
            </g>
          )}

          {/* Expressive Chibi Eyes with Distinct Colored Iris */}
          {expression === ChibiExpression.CHEERING ? (
            <g stroke="#121629" strokeWidth="3.2" fill="none" strokeLinecap="round">
              <path d="M 41 57 Q 47 50 53 57" />
              <path d="M 67 57 Q 73 50 79 57" />
            </g>
          ) : (
            <g>
              {/* Left Eye */}
              <ellipse cx="47" cy="57" rx="5.8" ry="6.8" fill="#121629" />
              <ellipse cx="47" cy="58.2" rx="4.2" ry="4.6" fill={eyeColor} />
              <circle cx="47" cy="57.6" r="2.3" fill="#121629" />
              <circle cx="44.8" cy="54.5" r="2.1" fill="#FFFFFF" />
              <circle cx="49.2" cy="60.2" r="1.05" fill="#E0F2FE" />
              {/* Right Eye */}
              <ellipse cx="73" cy="57" rx="5.8" ry="6.8" fill="#121629" />
              <ellipse cx="73" cy="58.2" rx="4.2" ry="4.6" fill={eyeColor} />
              <circle cx="73" cy="57.6" r="2.3" fill="#121629" />
              <circle cx="70.8" cy="54.5" r="2.1" fill="#FFFFFF" />
              <circle cx="75.2" cy="60.2" r="1.05" fill="#E0F2FE" />
            </g>
          )}

          {/* Expressive Mouth */}
          {expression === ChibiExpression.AMAZED ? (
            <ellipse
              cx="60"
              cy="70"
              rx="4.2"
              ry="5"
              fill="#991B1B"
              stroke="#121629"
              strokeWidth="1.8"
            />
          ) : expression === ChibiExpression.THINKING ? (
            <path
              d="M 55 70 Q 60 68 65 71"
              fill="none"
              stroke="#121629"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          ) : expression === ChibiExpression.CHEERING ? (
            <path
              d="M 51 67 Q 60 77 69 67 Z"
              fill="#E11D48"
              stroke="#121629"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="M 53 68 Q 60 75 67 68"
              fill="none"
              stroke="#121629"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}

          {/* Front Hair Layer (5 distinct, unmistakable silhouettes!) */}
          {profile.hairStyle === HairStyle.CORTO && (
            <g fill={hairColor} stroke="#121629" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M 30 52 C 29 31, 43 20, 62 20 C 79 20, 91 31, 90 52 C 84 44, 77 41, 69 43 C 62 36, 51 37, 43 45 C 37 43, 33 46, 30 52 Z" />
              <path d="M 54 22 C 56 12, 70 11, 74 20 C 67 19, 62 21, 58 24 Z" />
            </g>
          )}

          {profile.hairStyle === HairStyle.RICCIO && (
            <g>
              <g fill={hairColor} stroke="#121629" strokeWidth="2">
                <circle cx="37" cy="40" r="9.5" />
                <circle cx="49" cy="34" r="10.5" />
                <circle cx="62" cy="33" r="10.8" />
                <circle cx="75" cy="36" r="10" />
                <circle cx="85" cy="43" r="8.5" />
              </g>
              {/* Soft curl sheen highlights */}
              <path
                d="M 46 29 A 5 5 0 0 1 53 29"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.32"
              />
              <path
                d="M 60 28 A 5 5 0 0 1 67 29"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.32"
              />
            </g>
          )}

          {profile.hairStyle === HairStyle.LUNGO && (
            <g fill={hairColor} stroke="#121629" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M 28 56 C 28 29, 43 19, 60 19 C 77 19, 92 29, 92 56 C 85 45, 76 40, 62 39 C 47 40, 36 45, 28 56 Z" />
              <path d="M 28 50 C 26 67, 29 82, 36 90 C 37 76, 36 62, 36 52 Z" />
              <path d="M 92 50 C 94 67, 91 82, 84 90 C 83 76, 84 62, 84 52 Z" />
            </g>
          )}

          {profile.hairStyle === HairStyle.CODINI && (
            <path
              d="M 30 50 C 30 28, 43 19, 60 19 C 77 19, 90 28, 90 50 C 82 42, 72 39, 60 40 C 48 39, 38 42, 30 50 Z"
              fill={hairColor}
              stroke="#121629"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          )}

          {profile.hairStyle === HairStyle.CRESTA && (
            <g fill={hairColor} stroke="#121629" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M 32 48 C 33 32, 45 24, 60 24 C 75 24, 87 32, 88 48 C 80 41, 71 39, 60 39 C 49 39, 40 41, 32 48 Z" />
              <path d="M 52 38 L 50 22 L 59 31 L 63 18 L 69 32 L 73 25 L 70 39 Z" />
            </g>
          )}

          {/* Optional Glasses / Visor Variants (clearly visible over eyes!) */}
          {glassesStyle === GlassesStyle.ROUND && (
            <g>
              <circle
                cx="47"
                cy="57"
                r="10.4"
                fill="rgba(224, 242, 254, 0.24)"
                stroke="#1E293B"
                strokeWidth="2.8"
              />
              <circle
                cx="73"
                cy="57"
                r="10.4"
                fill="rgba(224, 242, 254, 0.24)"
                stroke="#1E293B"
                strokeWidth="2.8"
              />
              <circle
                cx="47"
                cy="57"
                r="10.4"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.2"
                opacity="0.8"
              />
              <circle
                cx="73"
                cy="57"
                r="10.4"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.2"
                opacity="0.8"
              />
              <line x1="57.4" y1="57" x2="62.6" y2="57" stroke="#1E293B" strokeWidth="2.6" />
              <line x1="33" y1="55" x2="36.6" y2="56" stroke="#1E293B" strokeWidth="2.4" />
              <line x1="83.4" y1="56" x2="87" y2="55" stroke="#1E293B" strokeWidth="2.4" />
              <path
                d="M 41 52 L 45 50"
                stroke="#FFFFFF"
                strokeWidth="1.9"
                strokeLinecap="round"
                opacity="0.85"
              />
              <path
                d="M 67 52 L 71 50"
                stroke="#FFFFFF"
                strokeWidth="1.9"
                strokeLinecap="round"
                opacity="0.85"
              />
            </g>
          )}

          {glassesStyle === GlassesStyle.SQUARE && (
            <g>
              <rect
                x="36"
                y="49"
                width="21.5"
                height="15.5"
                rx="4"
                fill="rgba(0, 229, 255, 0.18)"
                stroke="#0F172A"
                strokeWidth="2.7"
              />
              <rect
                x="62.5"
                y="49"
                width="21.5"
                height="15.5"
                rx="4"
                fill="rgba(0, 229, 255, 0.18)"
                stroke="#0F172A"
                strokeWidth="2.7"
              />
              <line x1="57.5" y1="56" x2="62.5" y2="56" stroke="#0F172A" strokeWidth="2.6" />
              <line x1="32" y1="54" x2="36" y2="55" stroke="#0F172A" strokeWidth="2.4" />
              <line x1="84" y1="55" x2="88" y2="54" stroke="#0F172A" strokeWidth="2.4" />
              <path d="M 39.5 52.5 L 44.5 51.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
              <path d="M 66 52.5 L 71 51.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
            </g>
          )}

          {glassesStyle === GlassesStyle.VISOR && (
            <g>
              <rect
                x="33"
                y="48"
                width="54"
                height="17"
                rx="8.5"
                fill="rgba(0, 229, 255, 0.34)"
                stroke="#FFB703"
                strokeWidth="2.6"
              />
              <line
                x1="39"
                y1="54"
                x2="58"
                y2="54"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.7"
              />
              <circle cx="80" cy="56.5" r="2.1" fill="#FFB703" />
            </g>
          )}

          {glassesStyle === GlassesStyle.STAR && (
            <g>
              <polygon
                points={starPolygonPoints(47, 57, 13.5, 7)}
                fill="rgba(255, 183, 3, 0.24)"
                stroke="#FFB703"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <polygon
                points={starPolygonPoints(73, 57, 13.5, 7)}
                fill="rgba(255, 183, 3, 0.24)"
                stroke="#FFB703"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <line x1="55.5" y1="57" x2="64.5" y2="57" stroke="#FFB703" strokeWidth="2.4" />
            </g>
          )}

          {/* Comms Headset Microphone Boom (in front of cheek) */}
          {accessory === HeadAccessory.HEADSET && (
            <g>
              <path
                d="M 27 65 Q 34 74 48 72"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <circle cx="49" cy="72" r="2.7" fill="#00E5FF" stroke="#121629" strokeWidth="1.2" />
            </g>
          )}

          {/* Top / Hair Space Accessories */}
          {accessory === HeadAccessory.ANTENNA && (
            <g>
              <path
                d="M 60 22 Q 62 12 70 10"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <circle cx="71" cy="10" r="4.5" fill="#00E5FF" stroke="#121629" strokeWidth="1.6" />
              <circle cx="69.5" cy="8.5" r="1.4" fill="#FFFFFF" />
            </g>
          )}

          {accessory === HeadAccessory.STAR_CLIP && (
            <polygon
              points={starPolygonPoints(79, 34, 8.8, 4.1)}
              fill="#FFB703"
              stroke="#121629"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          )}

          {accessory === HeadAccessory.CROWN && (
            <path
              d="M 46 25 L 44 12 L 53 19 L 60 9 L 67 19 L 76 12 L 74 25 Z"
              fill="#FFB703"
              stroke="#121629"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          )}

          {/* Space Helmet Glass Reflection Arc */}
          <path
            d="M 22 44 A 42 42 0 0 1 56 16"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.28"
          />
        </g>
      </svg>

      {showBadge && (
        <div
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border-2 border-[#121629] font-display font-bold text-[#121629] shadow-sm"
          style={{
            width: Math.max(20, Math.round(size * 0.3)),
            height: Math.max(20, Math.round(size * 0.3)),
            backgroundColor: badge.bg,
            fontSize: Math.max(10, Math.round(size * 0.16)),
          }}
          aria-hidden="true"
        >
          {badge.symbol}
        </div>
      )}
    </div>
  );
};

interface ChibiComicBubbleProps {
  profile: ChibiProfile;
  expression: ChibiExpression;
  badgeText?: string;
  headline: string;
  dialogue: string;
  footer?: React.ReactNode;
  className?: string;
}

export const ChibiComicBubble: React.FC<ChibiComicBubbleProps> = ({
  profile,
  expression,
  badgeText,
  headline,
  dialogue,
  footer,
  className = '',
}) => {
  return (
    <div
      className={`rounded-3xl border-2 border-[#121629] bg-[#FFFDF5] p-4 text-[#121629] shadow-[0_6px_0_rgba(18,22,41,0.55)] ${className}`}
    >
      <div className="flex items-start gap-3.5">
        <ChibiAvatar profile={profile} expression={expression} size={68} />
        <div className="min-w-0 flex-1">
          {badgeText && (
            <p className="font-mono text-[11px] font-bold tracking-wide text-[#9A4E00]">
              {badgeText} · {profile.name}
            </p>
          )}
          <h3 className="mt-0.5 font-display text-lg font-bold leading-snug text-[#121629]">
            {headline}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#2A3152]">
            {dialogue}
          </p>
        </div>
      </div>
      {footer && (
        <div className="mt-3.5 border-t border-[#121629]/12 pt-3">
          {footer}
        </div>
      )}
    </div>
  );
};

interface ChibiCustomizerSheetProps {
  profile: ChibiProfile;
  onDismiss: () => void;
  onSave: (profile: ChibiProfile) => void;
}

export const ChibiCustomizerSheet: React.FC<ChibiCustomizerSheetProps> = ({
  profile,
  onDismiss,
  onSave,
}) => {
  const [draft, setDraft] = useState<ChibiProfile>(profile);
  const [previewExpr, setPreviewExpr] = useState<ChibiExpression>(ChibiExpression.HAPPY);

  const handleSave = () => {
    onSave({
      ...draft,
      name: draft.name.trim() || 'SpaceBloom',
      hasGlasses: draft.glassesStyle !== GlassesStyle.NONE,
    });
    onDismiss();
  };

  const resetToDefault = () => {
    setDraft({
      ...DEFAULT_CHIBI_PROFILE,
      name: draft.name.trim() || DEFAULT_CHIBI_PROFILE.name,
    });
  };

  const cyclePreviewExpression = () => {
    const order = [
      ChibiExpression.HAPPY,
      ChibiExpression.AMAZED,
      ChibiExpression.CHEERING,
      ChibiExpression.ROCKET,
    ];
    const next = order[(order.indexOf(previewExpr) + 1) % order.length];
    setPreviewExpr(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chibi-customizer-title"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#394D8F] bg-[#0F1733] p-4 pb-safe text-[#F6F8FF] shadow-2xl sm:rounded-3xl sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#394D8F]/60 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#FFB703]" aria-hidden="true" />
            <h2 id="chibi-customizer-title" className="font-display text-lg font-bold">
              Il tuo Esploratore
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetToDefault}
              title="Ripristina avatar predefinito"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#394D8F] bg-[#17224A] px-2.5 text-xs font-bold text-[#B7C3E8] transition-colors hover:bg-[#202F63] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Default</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Chiudi"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#17224A] text-[#B7C3E8] transition-colors hover:bg-[#202F63] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Live Avatar Preview */}
        <div className="mt-3.5 flex items-center gap-4 rounded-2xl border border-[#394D8F]/60 bg-[#17224A] p-3.5">
          <button
            type="button"
            onClick={cyclePreviewExpression}
            title="Tocca per cambiare espressione"
            className="shrink-0 rounded-full transition-transform active:scale-95"
          >
            <ChibiAvatar profile={draft} expression={previewExpr} size={88} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
              Anteprima Live · Tocca per espressione
            </p>
            <p className="truncate font-display text-xl font-bold text-[#FFB703]">
              {draft.name.trim() || 'SpaceBloom'}
            </p>
            <p className="mt-0.5 text-xs text-[#B7C3E8]">
              {HAIR_STYLE_LABELS[draft.hairStyle]} {HAIR_COLOR_LABELS[draft.hairColorIndex % HAIR_COLOR_LABELS.length]} · Tuta{' '}
              {SUIT_LABELS[draft.suitColorIndex % SUIT_LABELS.length]}
              {draft.glassesStyle !== GlassesStyle.NONE
                ? ` · ${GLASSES_STYLE_LABELS[draft.glassesStyle]}`
                : ''}
            </p>
          </div>
        </div>

        {/* Customization Controls — Every Choice Immediately Updates the SVG */}
        <div className="mt-4 space-y-4">
          {/* 1. Nome */}
          <div>
            <label
              htmlFor="explorer-name-input"
              className="block text-xs font-bold text-[#00E5FF]"
            >
              Nome Esploratore
            </label>
            <input
              id="explorer-name-input"
              type="text"
              maxLength={20}
              value={draft.name}
              onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
              placeholder="SpaceBloom"
              className="mt-1.5 w-full rounded-xl border border-[#394D8F] bg-[#070B19] px-3.5 py-2 text-sm font-semibold text-[#F6F8FF] outline-none focus:border-[#00E5FF]"
            />
          </div>

          {/* 2. Tuta Spaziale & Emblema */}
          <div>
            <p className="text-xs font-bold text-[#00E5FF]">Colore Tuta &amp; Emblema</p>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {SUIT_COLORS.map((hex, idx) => (
                <button
                  key={hex}
                  type="button"
                  title={SUIT_LABELS[idx]}
                  onClick={() => setDraft((p) => ({ ...p, suitColorIndex: idx }))}
                  aria-label={`Tuta ${SUIT_LABELS[idx]}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform ${
                    draft.suitColorIndex === idx
                      ? 'scale-110 border-white ring-2 ring-[#FFB703]'
                      : 'border-[#121629]'
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {draft.suitColorIndex === idx && <Check className="h-4 w-4 text-[#121629]" />}
                </button>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {Object.values(SuitPatch).map((patch) => {
                const active = draft.suitPatch === patch;
                return (
                  <button
                    key={patch}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, suitPatch: patch }))}
                    className={`min-h-[34px] rounded-xl px-2 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[#00E5FF] text-[#121629]'
                        : 'border border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:bg-[#202F63]'
                    }`}
                  >
                    {SUIT_PATCH_LABELS[patch]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Capelli (5 Stili + 6 Colori) */}
          <div>
            <p className="text-xs font-bold text-[#00E5FF]">Capelli</p>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {Object.values(HairStyle).map((style) => {
                const active = draft.hairStyle === style;
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, hairStyle: style }))}
                    className={`min-h-[36px] rounded-xl px-1.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[#FFB703] text-[#121629]'
                        : 'border border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:bg-[#202F63]'
                    }`}
                  >
                    {HAIR_STYLE_LABELS[style]}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
              {HAIR_COLORS.map((hex, idx) => (
                <button
                  key={hex}
                  type="button"
                  title={HAIR_COLOR_LABELS[idx]}
                  onClick={() => setDraft((p) => ({ ...p, hairColorIndex: idx }))}
                  aria-label={`Capelli ${HAIR_COLOR_LABELS[idx]}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform ${
                    draft.hairColorIndex === idx
                      ? 'scale-110 border-white ring-2 ring-[#00E5FF]'
                      : 'border-[#121629]'
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {draft.hairColorIndex === idx && (
                    <Check
                      className={`h-3.5 w-3.5 ${idx === 2 ? 'text-[#121629]' : 'text-white'}`}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Incarnato, Colore Occhi & Lentiggini */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold text-[#00E5FF]">Incarnato</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {SKIN_TONES.map((hex, idx) => (
                  <button
                    key={hex}
                    type="button"
                    title={SKIN_LABELS[idx]}
                    onClick={() => setDraft((p) => ({ ...p, skinToneIndex: idx }))}
                    aria-label={`Incarnato ${SKIN_LABELS[idx]}`}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform ${
                      draft.skinToneIndex === idx
                        ? 'scale-110 border-white ring-2 ring-[#00E5FF]'
                        : 'border-[#121629]'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {draft.skinToneIndex === idx && (
                      <Check className={`h-3.5 w-3.5 ${idx >= 3 ? 'text-white' : 'text-[#121629]'}`} />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#00E5FF]">Colore Occhi</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {EYE_COLORS.map((hex, idx) => (
                  <button
                    key={hex}
                    type="button"
                    title={EYE_LABELS[idx]}
                    onClick={() => setDraft((p) => ({ ...p, eyeColorIndex: idx }))}
                    aria-label={`Occhi ${EYE_LABELS[idx]}`}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform ${
                      draft.eyeColorIndex === idx
                        ? 'scale-110 border-white ring-2 ring-[#FFB703]'
                        : 'border-[#121629]'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {draft.eyeColorIndex === idx && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 5. Occhiali & Visiera + Lentiggini */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#00E5FF]">Occhiali &amp; Visiera</p>
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, hasFreckles: !p.hasFreckles }))}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  draft.hasFreckles
                    ? 'border-[#FFB703] bg-[#FFB703]/20 text-[#FFB703]'
                    : 'border-[#394D8F] bg-[#17224A] text-[#B7C3E8]'
                }`}
              >
                Lentiggini: {draft.hasFreckles ? 'Sì' : 'No'}
              </button>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {Object.values(GlassesStyle).map((gStyle) => {
                const active = draft.glassesStyle === gStyle;
                return (
                  <button
                    key={gStyle}
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        glassesStyle: gStyle,
                        hasGlasses: gStyle !== GlassesStyle.NONE,
                      }))
                    }
                    className={`min-h-[34px] rounded-xl px-1.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[#00E5FF] text-[#121629]'
                        : 'border border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:bg-[#202F63]'
                    }`}
                  >
                    {GLASSES_STYLE_LABELS[gStyle]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Accessori Spaziali */}
          <div>
            <p className="text-xs font-bold text-[#00E5FF]">Accessorio Spaziale</p>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {Object.values(HeadAccessory).map((acc) => {
                const active = draft.accessory === acc;
                return (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, accessory: acc }))}
                    className={`min-h-[34px] rounded-xl px-1.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[#2CEAA3] text-[#121629]'
                        : 'border border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:bg-[#202F63]'
                    }`}
                  >
                    {HEAD_ACCESSORY_LABELS[acc]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3 border-t border-[#394D8F]/50 pt-4">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[42px] rounded-xl border border-[#394D8F] bg-[#17224A] px-4 py-2 text-sm font-bold text-[#F6F8FF] hover:bg-[#202F63]"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[42px] rounded-xl bg-[#FFB703] px-5 py-2 text-sm font-bold text-[#121629] hover:bg-[#ffc633]"
          >
            Salva Profilo
          </button>
        </div>
      </div>
    </div>
  );
};
