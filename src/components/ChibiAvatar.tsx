import React, { useId, useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { HAIR_COLORS, SKIN_TONES, SUIT_COLORS } from '../data/solarSystemData';
import {
  ChibiExpression,
  ChibiProfile,
  HAIR_STYLE_LABELS,
  HairStyle,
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

const SUIT_LABELS = ['Arancione', 'Blu', 'Viola', 'Verde'];
const HAIR_COLOR_LABELS = ['Castano', 'Biondo', 'Rosso', 'Blu'];
const SKIN_LABELS = ['Chiaro', 'Ambrato', 'Scuro'];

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
          <circle cx="24" cy="26" r="1.8" fill="#FFF8D6" opacity="0.8" />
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
          <path
            d="M 18 122 C 21 100, 30 92, 42 90 L 42 122 Z"
            fill={suitColor}
          />
          <path
            d="M 102 122 C 99 100, 90 92, 78 90 L 78 122 Z"
            fill={suitColor}
          />
          {/* Chest Mission Control Panel */}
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
              <circle cx="31" cy="46" r="14" />
              <circle cx="89" cy="46" r="14" />
              <circle cx="28" cy="62" r="12" />
              <circle cx="92" cy="62" r="12" />
              <circle cx="42" cy="29" r="15" />
              <circle cx="60" cy="24" r="16" />
              <circle cx="78" cy="29" r="15" />
            </g>
          )}

          {/* Neck */}
          <rect x="52" y="76" width="16" height="12" rx="6" fill={skinTone} />

          {/* Ears */}
          <circle cx="31" cy="59" r="6.5" fill={skinTone} stroke="#121629" strokeWidth="2" />
          <circle cx="89" cy="59" r="6.5" fill={skinTone} stroke="#121629" strokeWidth="2" />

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

          {/* Expressive Chibi Eyes */}
          {expression === ChibiExpression.CHEERING ? (
            <g stroke="#121629" strokeWidth="3.2" fill="none" strokeLinecap="round">
              <path d="M 41 57 Q 47 50 53 57" />
              <path d="M 67 57 Q 73 50 79 57" />
            </g>
          ) : (
            <g>
              {/* Left Eye */}
              <ellipse cx="47" cy="57" rx="5.5" ry="6.5" fill="#121629" />
              <circle cx="45" cy="54.5" r="2.2" fill="#FFFFFF" />
              <circle cx="49" cy="59.5" r="1.1" fill="#00E5FF" />
              {/* Right Eye */}
              <ellipse cx="73" cy="57" rx="5.5" ry="6.5" fill="#121629" />
              <circle cx="71" cy="54.5" r="2.2" fill="#FFFFFF" />
              <circle cx="75" cy="59.5" r="1.1" fill="#00E5FF" />
            </g>
          )}

          {/* Expressive Mouth */}
          {expression === ChibiExpression.AMAZED ? (
            <ellipse cx="60" cy="70" rx="4.2" ry="5" fill="#991B1B" stroke="#121629" strokeWidth="1.8" />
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

          {/* Front Hair Style (3 distinct, unmistakable silhouettes!) */}
          {profile.hairStyle === HairStyle.CORTO && (
            <g fill={hairColor} stroke="#121629" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M 30 52 C 29 31, 43 20, 62 20 C 79 20, 91 31, 90 52 C 84 44, 77 41, 69 43 C 62 36, 51 37, 43 45 C 37 43, 33 46, 30 52 Z" />
              {/* Dynamic Explorer Top Tuft */}
              <path d="M 54 22 C 56 12, 70 11, 74 20 C 67 19, 62 21, 58 24 Z" />
            </g>
          )}

          {profile.hairStyle === HairStyle.RICCIO && (
            <g fill={hairColor} stroke="#121629" strokeWidth="2">
              <circle cx="38" cy="39" r="9.5" />
              <circle cx="50" cy="34" r="10.5" />
              <circle cx="63" cy="33" r="10.5" />
              <circle cx="76" cy="36" r="10" />
              <circle cx="85" cy="43" r="8.5" />
            </g>
          )}

          {profile.hairStyle === HairStyle.LUNGO && (
            <g fill={hairColor} stroke="#121629" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M 28 56 C 28 29, 43 19, 60 19 C 77 19, 92 29, 92 56 C 85 45, 76 40, 62 39 C 47 40, 36 45, 28 56 Z" />
              {/* Side framing locks */}
              <path d="M 28 50 C 26 67, 29 82, 36 90 C 37 76, 36 62, 36 52 Z" />
              <path d="M 92 50 C 94 67, 91 82, 84 90 C 83 76, 84 62, 84 52 Z" />
            </g>
          )}

          {/* Optional Space Glasses (clearly visible over eyes!) */}
          {profile.hasGlasses && (
            <g>
              <circle
                cx="47"
                cy="57"
                r="10.5"
                fill="rgba(0, 229, 255, 0.18)"
                stroke="#00E5FF"
                strokeWidth="2.6"
              />
              <circle
                cx="73"
                cy="57"
                r="10.5"
                fill="rgba(0, 229, 255, 0.18)"
                stroke="#00E5FF"
                strokeWidth="2.6"
              />
              <line x1="57.5" y1="57" x2="62.5" y2="57" stroke="#00E5FF" strokeWidth="2.6" />
              <line x1="33" y1="55" x2="36.5" y2="56" stroke="#00E5FF" strokeWidth="2.4" />
              <line x1="83.5" y1="56" x2="87" y2="55" stroke="#00E5FF" strokeWidth="2.4" />
              {/* Lens glare */}
              <path
                d="M 41 52 L 45 50"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.8"
              />
              <path
                d="M 67 52 L 71 50"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.8"
              />
            </g>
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

  const handleSave = () => {
    onSave({ ...draft, name: draft.name.trim() || 'SpaceBloom' });
    onDismiss();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chibi-customizer-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#394D8F] bg-[#0F1733] p-5 text-[#F6F8FF] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#394D8F]/60 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#FFB703]" aria-hidden="true" />
            <h2 id="chibi-customizer-title" className="font-display text-lg font-bold">
              Il tuo Esploratore
            </h2>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Chiudi"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#17224A] text-[#B7C3E8] transition-colors hover:bg-[#202F63] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Avatar Preview */}
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-[#394D8F]/60 bg-[#17224A] p-3.5">
          <ChibiAvatar profile={draft} expression={ChibiExpression.HAPPY} size={86} />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
              Anteprima Live
            </p>
            <p className="truncate font-display text-xl font-bold text-[#FFB703]">
              {draft.name.trim() || 'SpaceBloom'}
            </p>
            <p className="mt-0.5 text-xs text-[#B7C3E8]">
              Capelli {HAIR_STYLE_LABELS[draft.hairStyle]} · Tuta{' '}
              {SUIT_LABELS[draft.suitColorIndex % SUIT_LABELS.length]}
              {draft.hasGlasses ? ' · Occhiali' : ''}
            </p>
          </div>
        </div>

        {/* Streamlined 4-Section Controls — Every Choice Immediately Updates the Avatar */}
        <div className="mt-4 space-y-4">
          {/* 1. Nome */}
          <div>
            <label
              htmlFor="explorer-name-input"
              className="block text-xs font-bold text-[#00E5FF]"
            >
              Nome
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

          {/* 2. Tuta Spaziale */}
          <div>
            <p className="text-xs font-bold text-[#00E5FF]">Colore Tuta</p>
            <div className="mt-2 flex items-center gap-3">
              {SUIT_COLORS.map((hex, idx) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, suitColorIndex: idx }))}
                  aria-label={`Tuta ${SUIT_LABELS[idx]}`}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-transform ${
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
          </div>

          {/* 3. Capelli (3 Stili + 4 Colori) */}
          <div>
            <p className="text-xs font-bold text-[#00E5FF]">Capelli</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {Object.values(HairStyle).map((style) => {
                const active = draft.hairStyle === style;
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, hairStyle: style }))}
                    className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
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
            <div className="mt-2.5 flex items-center gap-3">
              {HAIR_COLORS.map((hex, idx) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, hairColorIndex: idx }))}
                  aria-label={`Capelli ${HAIR_COLOR_LABELS[idx]}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform ${
                    draft.hairColorIndex === idx
                      ? 'scale-110 border-white ring-2 ring-[#00E5FF]'
                      : 'border-[#121629]'
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {draft.hairColorIndex === idx && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Viso & Occhiali */}
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[#00E5FF]">Viso</p>
              <div className="mt-2 flex items-center gap-2.5">
                {SKIN_TONES.map((hex, idx) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, skinToneIndex: idx }))}
                    aria-label={`Viso ${SKIN_LABELS[idx]}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform ${
                      draft.skinToneIndex === idx
                        ? 'scale-110 border-white ring-2 ring-[#00E5FF]'
                        : 'border-[#121629]'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {draft.skinToneIndex === idx && <Check className="h-3.5 w-3.5 text-[#121629]" />}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, hasGlasses: !p.hasGlasses }))}
              className={`min-h-[40px] rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                draft.hasGlasses
                  ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                  : 'border-[#394D8F] bg-[#17224A] text-[#B7C3E8]'
              }`}
            >
              Occhiali: {draft.hasGlasses ? 'Sì' : 'No'}
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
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
