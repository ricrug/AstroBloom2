import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Eclipse,
  FlaskConical,
  Globe,
  Layers,
  Moon,
  Scale,
  Thermometer,
  Waves,
  Zap,
} from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar';
import { CELESTIAL_BODIES, getPlanetById } from '../data/solarSystemData';
import { ChibiExpression, ChibiProfile } from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface LabsScreenProps {
  chibiProfile: ChibiProfile;
  userWeightKg: number;
  userAgeYears: number;
  onUserWeightChange: (weight: number) => void;
  onUserAgeChange: (age: number) => void;
}

type LabId = 'jump' | 'moon' | 'light' | 'bathtub' | 'orbits' | 'weather' | 'weight_age';

const LAB_ITEMS: Array<{
  id: LabId;
  title: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'jump', title: 'Salto', accent: '#2CEAA3', icon: ArrowUp },
  { id: 'moon', title: 'Fasi & Eclissi', accent: '#FFB703', icon: Moon },
  { id: 'light', title: 'Velocità Luce', accent: '#00E5FF', icon: Zap },
  { id: 'bathtub', title: 'Vasca Cosmica', accent: '#00E5FF', icon: Waves },
  { id: 'orbits', title: 'Orbite & Stagioni', accent: '#FF4D8D', icon: Globe },
  { id: 'weather', title: 'Termometro', accent: '#FFB703', icon: Thermometer },
  { id: 'weight_age', title: 'Peso & Età', accent: '#2CEAA3', icon: Scale },
];

export const LabsScreen: React.FC<LabsScreenProps> = ({
  chibiProfile,
  userWeightKg,
  userAgeYears,
  onUserWeightChange,
  onUserAgeChange,
}) => {
  const [selectedLab, setSelectedLab] = useState<LabId>('jump');
  const [showAll, setShowAll] = useState(false);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-8 pt-4 sm:px-6">
      {/* Hero Header */}
      <section className="rounded-3xl border border-[#2CEAA3]/60 bg-[#0F1733] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ChibiAvatar
              profile={chibiProfile}
              expression={ChibiExpression.CHEERING}
              size={78}
            />
            <div>
              <p className="font-mono text-xs font-bold text-[#2CEAA3]">
                7 Esperimenti Spaziali Interattivi
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-[#F6F8FF] sm:text-3xl">
                Laboratori di {chibiProfile.name}
              </h1>
              <p className="mt-1 text-sm text-[#B7C3E8]">
                Tocca un laboratorio per sperimentare gravità, fasi lunari, luce, densità e stagioni!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 ${
              showAll
                ? 'bg-[#FFB703] text-[#121629]'
                : 'border border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:bg-[#202F63]'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>{showAll ? 'Mostra 1 alla volta' : 'Mostra tutti (7)'}</span>
          </button>
        </div>

        {!showAll && (
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {LAB_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = selectedLab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setSelectedLab(item.id);
                  }}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-[#121629]'
                      : 'border border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:bg-[#202F63]'
                  }`}
                  style={active ? { backgroundColor: item.accent } : undefined}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Labs */}
      <div className="space-y-6">
        {(showAll || selectedLab === 'jump') && <SpaceJumpLab chibiProfile={chibiProfile} />}
        {(showAll || selectedLab === 'moon') && <MoonPhasesAndEclipseLab />}
        {(showAll || selectedLab === 'light') && <LightSpeedLab />}
        {(showAll || selectedLab === 'bathtub') && <CosmicBathtubLab />}
        {(showAll || selectedLab === 'orbits') && <OrbitsAndSeasonsLab />}
        {(showAll || selectedLab === 'weather') && <SpaceThermometerLab />}
        {(showAll || selectedLab === 'weight_age') && (
          <SpaceWeightAndAgeLab
            weightKg={userWeightKg}
            ageYears={userAgeYears}
            onWeightChange={onUserWeightChange}
            onAgeChange={onUserAgeChange}
          />
        )}
      </div>
    </div>
  );
};

/* --- 1. SALTO SPAZIALE (5-Planet Simultaneous Physics Jump Comparison) --- */
const JUMP_WORLD_SPECS = [
  { id: 'earth', name: 'Terra', gMs2: 9.81, ratio: 1.0, color: '#22C55E', dotColor: '#38BDF8' },
  { id: 'moon', name: 'Luna', gMs2: 1.62, ratio: 0.165, color: '#CBD5E1', dotColor: '#F8FAFC' },
  { id: 'mars', name: 'Marte', gMs2: 3.72, ratio: 0.379, color: '#EA580C', dotColor: '#FB923C' },
  { id: 'jupiter', name: 'Giove', gMs2: 24.79, ratio: 2.527, color: '#D97706', dotColor: '#FBBF24' },
  { id: 'pluto', name: 'Plutone', gMs2: 0.62, ratio: 0.063, color: '#A855F7', dotColor: '#C084FC' },
];

const formatJumpHeight = (meters: number) => {
  if (meters < 1) return `${Math.round(meters * 100)}cm`;
  return `${meters.toFixed(1).replace('.', ',')}m`;
};

const SpaceJumpLab: React.FC<{ chibiProfile: ChibiProfile }> = ({ chibiProfile }) => {
  const [earthJumpCm, setEarthJumpCm] = useState(40);
  const [jumpSeq, setJumpSeq] = useState(1);
  const [heightsM, setHeightsM] = useState<number[]>([0, 0, 0, 0, 0]);
  const rafRef = useRef<number>(0);

  const earthJumpM = earthJumpCm / 100;
  // Real initial take-off velocity v0 = sqrt(2 * g_earth * h_earth)
  const v0 = Math.sqrt(2 * 9.81 * earthJumpM);
  const maxHeights = JUMP_WORLD_SPECS.map((w) => (v0 * v0) / (2 * w.gMs2));
  const chartMaxM = Math.max(4.5, Math.ceil(Math.max(...maxHeights) * 1.15));

  // Parabolic real-gravity animation across all 5 planets simultaneously
  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    const startMs = performance.now();
    const maxFlightSec = Math.max(...JUMP_WORLD_SPECS.map((w) => (2 * v0) / w.gMs2));

    const tick = (now: number) => {
      const elapsedSec = (now - startMs) / 1000;
      const nextHeights = JUMP_WORLD_SPECS.map((w) => {
        const y = v0 * elapsedSec - 0.5 * w.gMs2 * elapsedSec * elapsedSec;
        return Math.max(0, y);
      });
      setHeightsM(nextHeights);

      if (elapsedSec < maxFlightSec + 0.08) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setHeightsM([0, 0, 0, 0, 0]);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [earthJumpCm, jumpSeq, v0]);

  const triggerJumpAll = () => {
    void triggerHaptic('medium');
    setJumpSeq((n) => n + 1);
  };

  const nbaPctFromBottom = (3.05 / chartMaxM) * 100;

  return (
    <section className="rounded-3xl border border-[#2CEAA3]/60 bg-[#17224A] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#2CEAA3]">
          <FlaskConical className="h-5 w-5" />
          <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
            1. Laboratorio del Salto Spaziale
          </h2>
        </div>
        <span className="rounded-full border border-[#2CEAA3]/40 bg-[#0F1733] px-3 py-1 font-mono text-[11px] font-bold text-[#2CEAA3]">
          Fisica Parabolica Reale · 5 Mondi
        </span>
      </div>

      <p className="mt-1 text-sm text-[#B7C3E8]">
        Regola quanto salti sulla Terra e osserva i 5 salti contemporanei: su Plutone resti in aria quasi 10 secondi!
      </p>

      {/* Earth Jump Slider */}
      <div className="mt-4 rounded-2xl border border-[#394D8F]/70 bg-[#0F1733] p-3.5">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-[#B7C3E8]">Il tuo salto sulla Terra</span>
          <span className="font-mono text-sm text-[#2CEAA3]">{earthJumpCm} cm</span>
        </div>
        <input
          type="range"
          min={20}
          max={90}
          step={5}
          value={earthJumpCm}
          onChange={(e) => setEarthJumpCm(Number(e.target.value))}
          aria-label="Altezza salto sulla Terra in centimetri"
          className="mt-2 w-full accent-[#2CEAA3]"
        />
      </div>

      {/* 5-Planet Simultaneous Animated Jump Chart */}
      <div className="relative mt-4 h-80 overflow-hidden rounded-3xl border border-[#394D8F] bg-gradient-to-b from-[#060A18] via-[#0A1128] to-[#0E1838] px-3 pb-4 pt-6 sm:h-96 sm:px-6">
        {/* Background subtle meter grid lines */}
        <div className="pointer-events-none absolute inset-x-0 bottom-14 top-6">
          {[1, 2, 4, 6].map((m) => {
            if (m >= chartMaxM) return null;
            const bottomPct = (m / chartMaxM) * 100;
            return (
              <div
                key={m}
                style={{ bottom: `${bottomPct}%` }}
                className="absolute inset-x-0 border-t border-[#394D8F]/25"
              >
                <span className="ml-2 font-mono text-[9px] text-[#B7C3E8]/50">{m}m</span>
              </div>
            );
          })}

          {/* Golden Dashed NBA Hoop Line (3.05 m) */}
          {nbaPctFromBottom <= 96 && (
            <div
              style={{ bottom: `${nbaPctFromBottom}%` }}
              className="absolute inset-x-0 flex items-center justify-end border-t-2 border-dashed border-[#FFB703]/85 pr-3"
            >
              <span className="-mt-5 rounded-md bg-[#070B19]/90 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FFB703]">
                Canestro NBA (3,05 m)
              </span>
            </div>
          )}
        </div>

        {/* 5 Planet Columns */}
        <div className="relative z-10 grid h-full grid-cols-5 gap-2">
          {JUMP_WORLD_SPECS.map((world, idx) => {
            const peakM = maxHeights[idx];
            const peakPct = Math.min(96, (peakM / chartMaxM) * 100);
            const currentPct = Math.min(96, (heightsM[idx] / chartMaxM) * 100);
            return (
              <div key={world.id} className="flex h-full flex-col items-center">
                {/* Vertical jump track */}
                <div className="relative flex w-full flex-1 justify-center">
                  {/* Peak height marker bar */}
                  <div
                    style={{ height: `${peakPct}%`, borderColor: `${world.color}55` }}
                    className="absolute bottom-0 w-px border-l-2 border-dashed"
                  />
                  {/* Peak label */}
                  <div
                    style={{ bottom: `calc(${peakPct}% + 10px)` }}
                    className="absolute rounded-md bg-[#070B19]/90 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#F6F8FF] shadow"
                  >
                    {formatJumpHeight(peakM)}
                  </div>

                  {/* Real-time animated jumper */}
                  <div
                    style={{ bottom: `${currentPct}%` }}
                    className="absolute flex flex-col items-center"
                  >
                    <div
                      className="flex items-center justify-center rounded-full shadow-[0_0_12px_rgba(255,255,255,0.4)]"
                      style={{ boxShadow: `0 0 0 2px ${world.dotColor}` }}
                    >
                      <ChibiAvatar
                        profile={chibiProfile}
                        expression={ChibiExpression.CHEERING}
                        size={32}
                        showBadge={false}
                      />
                    </div>
                  </div>
                </div>

                {/* Planet Ground Pad */}
                <div
                  className="mt-1 h-2 w-full max-w-[72px] rounded-full"
                  style={{ backgroundColor: world.color }}
                />
                <p className="mt-1.5 font-display text-xs font-bold text-[#F6F8FF]">
                  {world.name}
                </p>
                <p className="font-mono text-[9px] text-[#B7C3E8]">{world.ratio}g</p>
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={triggerJumpAll}
        className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2CEAA3] px-5 py-3 text-sm font-bold text-[#121629] shadow-lg hover:bg-[#49f0b2] active:scale-[0.99]"
      >
        <ArrowUp className="h-5 w-5" />
        <span>Salta di nuovo su tutti i 5 mondi!</span>
      </button>
    </section>
  );
};

/* --- 2. FASI LUNARI & ECLISSI (True Elliptical Terminator + Dual Panel) --- */
const buildMoonLitPath = (angleDeg: number, cx: number, cy: number, r: number): string => {
  // angleDeg: 0 = New Moon (dark), 90 = First Quarter (right half lit),
  // 180 = Full Moon (all lit), 270 = Last Quarter (left half lit)
  const norm = ((angleDeg % 360) + 360) % 360;
  if (norm < 1 || norm > 359) return '';
  if (Math.abs(norm - 180) < 1) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }

  const rad = (norm * Math.PI) / 180;
  const termRx = Math.max(0.5, Math.abs(Math.cos(rad)) * r);

  if (norm < 180) {
    // Waxing: right limb is lit
    const sweepTerm = norm < 90 ? 0 : 1;
    return `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${termRx} ${r} 0 0 ${sweepTerm} ${cx} ${cy - r} Z`;
  } else {
    // Waning: left limb is lit
    const sweepTerm = norm < 270 ? 0 : 1;
    return `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${termRx} ${r} 0 0 ${sweepTerm} ${cx} ${cy - r} Z`;
  }
};

const MoonPhasesAndEclipseLab: React.FC = () => {
  const [angleDeg, setAngleDeg] = useState(125);
  const [eclipseMode, setEclipseMode] = useState(true);

  const isSolarEclipse = eclipseMode && (angleDeg <= 9 || angleDeg >= 351);
  const isLunarEclipse = eclipseMode && angleDeg >= 171 && angleDeg <= 189;

  const phaseName = isSolarEclipse
    ? 'Eclissi Solare Totale!'
    : isLunarEclipse
      ? 'Eclissi Lunare (Luna di Sangue!)'
      : angleDeg < 18 || angleDeg >= 342
        ? 'Luna Nuova'
        : angleDeg < 75
          ? 'Falce Crescente'
          : angleDeg < 105
            ? 'Primo Quarto'
            : angleDeg < 162
              ? 'Gibbosa Crescente'
              : angleDeg < 198
                ? 'Luna Piena'
                : angleDeg < 255
                  ? 'Gibbosa Calante'
                  : angleDeg < 285
                    ? 'Ultimo Quarto'
                    : 'Falce Calante';

  const illumination = Math.round(((1 - Math.cos((angleDeg * Math.PI) / 180)) / 2) * 100);
  const lunarDay = ((angleDeg / 360) * 29.53).toFixed(1);

  const rad = (angleDeg * Math.PI) / 180;
  const orbitCx = 152;
  const orbitCy = 100;
  const orbitR = 64;
  // 0° puts Moon between Sun (left) and Earth (center)
  const moonX = orbitCx - Math.cos(rad) * orbitR;
  const moonY = orbitCy - Math.sin(rad) * orbitR;

  const litPath = buildMoonLitPath(angleDeg, 80, 80, 56);

  return (
    <section className="rounded-3xl border border-[#FFB703]/60 bg-[#17224A] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
          2. Fasi Lunari ed Eclissi
        </h2>
        <button
          type="button"
          onClick={() => {
            void triggerHaptic('light');
            setEclipseMode((v) => !v);
          }}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 font-mono text-[11px] font-bold transition-colors ${
            eclipseMode
              ? 'border-[#FF4D8D] bg-[#FF4D8D]/20 text-[#FF4D8D]'
              : 'border-[#394D8F] bg-[#0F1733] text-[#B7C3E8]'
          }`}
        >
          <Eclipse className="h-3.5 w-3.5" />
          <span>
            {eclipseMode ? 'Modalità Eclissi Attiva (0° / 180°)' : 'Modalità Eclissi Spenta'}
          </span>
        </button>
      </div>

      <p className="mt-1 text-sm text-[#B7C3E8]">
        Confronta la vista dall&apos;alto dell&apos;orbita con ciò che vediamo dal giardino sulla Terra!
      </p>

      {/* Dual Visual Panels matching original 09_lab_moon_phases_eclipses.jpeg */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {/* LEFT PANEL: Top-Down Orbital Geometry */}
        <div className="rounded-2xl border border-[#394D8F] bg-[#060A18] p-3">
          <p className="mb-1 text-center font-mono text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
            Vista dallo Spazio (Raggi Solari da Sinistra)
          </p>
          <svg viewBox="0 0 260 200" className="mx-auto h-52 w-full">
            <defs>
              <radialGradient id="sunLabGlow" cx="0%" cy="50%" r="85%">
                <stop offset="0%" stopColor="#FFF7CC" />
                <stop offset="45%" stopColor="#FFB703" />
                <stop offset="100%" stopColor="#FFB703" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Sun limb on left + parallel golden rays */}
            <circle cx="-10" cy="100" r="56" fill="url(#sunLabGlow)" />
            <circle cx="-18" cy="100" r="32" fill="#FFE066" />
            {[36, 68, 100, 132, 164].map((ry) => (
              <line
                key={ry}
                x1="20"
                y1={ry}
                x2="66"
                y2={ry}
                stroke="#FFB703"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
            ))}

            {/* Earth Umbra Shadow Cone to the right */}
            <polygon
              points={`${orbitCx},82 256,88 256,112 ${orbitCx},118`}
              fill={eclipseMode ? 'rgba(220, 38, 38, 0.22)' : 'rgba(15, 23, 42, 0.45)'}
            />

            {/* Lunar Orbit Circle */}
            <circle
              cx={orbitCx}
              cy={orbitCy}
              r={orbitR}
              fill="none"
              stroke="#394D8F"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />

            {/* Earth (Lit left, Night right) */}
            <circle cx={orbitCx} cy={orbitCy} r="18" fill="#1D4ED8" />
            <path
              d={`M ${orbitCx} ${orbitCy - 18} A 18 18 0 0 0 ${orbitCx} ${orbitCy + 18} Z`}
              fill="#38BDF8"
            />
            <circle cx={orbitCx - 6} cy={orbitCy - 4} r="5" fill="#22C55E" opacity="0.85" />
            <path
              d={`M ${orbitCx} ${orbitCy - 18} A 18 18 0 0 1 ${orbitCx} ${orbitCy + 18} Z`}
              fill="#040714"
              opacity="0.62"
            />

            {/* Moon shadow cone on Earth during Solar Eclipse */}
            {isSolarEclipse && (
              <polygon
                points={`${moonX},${moonY - 8} ${orbitCx},${orbitCy - 5} ${orbitCx},${orbitCy + 5} ${moonX},${moonY + 8}`}
                fill="rgba(0, 229, 255, 0.35)"
              />
            )}

            {/* Orbiting Moon (always sunlit on its left side!) */}
            <g transform={`translate(${moonX}, ${moonY})`}>
              <circle r="9" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
              <path
                d="M 0 -9 A 9 9 0 0 0 0 9 Z"
                fill={isLunarEclipse ? '#DC2626' : '#F8FAFC'}
              />
            </g>

            <text x="152" y="190" textAnchor="middle" fill="#B7C3E8" fontSize="10" fontFamily="monospace">
              Terra · Orbita Lunare (29,5 giorni)
            </text>
          </svg>
        </div>

        {/* RIGHT PANEL: True Elliptical Terminator View from Earth */}
        <div className="flex flex-col items-center justify-between rounded-2xl border border-[#394D8F] bg-[#060A18] p-3">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FFB703]">
            Vista dalla Terra
          </p>

          <svg viewBox="0 0 160 160" className="my-1 h-44 w-44">
            <defs>
              <clipPath id="moonDiscClip">
                <circle cx="80" cy="80" r="56" />
              </clipPath>
              <radialGradient id="solarCorona" cx="50%" cy="50%" r="50%">
                <stop offset="65%" stopColor="#FFE066" stopOpacity="0.95" />
                <stop offset="82%" stopColor="#FB8500" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#FB8500" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Solar Eclipse Corona Ring */}
            {isSolarEclipse && <circle cx="80" cy="80" r="76" fill="url(#solarCorona)" />}

            {/* Dark Unlit Lunar Side */}
            <circle
              cx="80"
              cy="80"
              r="56"
              fill={isSolarEclipse ? '#050814' : isLunarEclipse ? '#450A0A' : '#111827'}
              stroke={isSolarEclipse ? '#FFE066' : '#334155'}
              strokeWidth={isSolarEclipse ? '2.5' : '1.5'}
            />

            {/* Mathematically Accurate Lit Phase Terminator */}
            {!isSolarEclipse && litPath && (
              <path
                d={litPath}
                fill={isLunarEclipse ? '#B91C1C' : '#F1F5F9'}
              />
            )}

            {/* Subtle Lunar Maria Craters clipped to disc */}
            <g clipPath="url(#moonDiscClip)" opacity={isSolarEclipse ? 0.08 : 0.24}>
              <circle cx="62" cy="60" r="14" fill="#475569" />
              <circle cx="96" cy="54" r="11" fill="#475569" />
              <circle cx="86" cy="96" r="16" fill="#475569" />
              <circle cx="56" cy="94" r="9" fill="#475569" />
              <circle cx="106" cy="82" r="8" fill="#475569" />
            </g>
          </svg>

          <div className="text-center">
            <p className="font-display text-lg font-bold text-[#F6F8FF]">{phaseName}</p>
            <p className="font-mono text-[11px] text-[#B7C3E8]">
              Illuminazione: <span className="font-bold text-[#FFB703]">{illumination}%</span> · Giorno{' '}
              <span className="font-bold text-[#00E5FF]">{lunarDay}</span> · {angleDeg}°
            </p>
          </div>
        </div>
      </div>

      {/* Orbital Slider + Presets */}
      <div className="mt-4 space-y-3 rounded-2xl bg-[#0F1733] p-4">
        <input
          type="range"
          min={0}
          max={360}
          value={angleDeg}
          onChange={(e) => setAngleDeg(Number(e.target.value))}
          aria-label="Angolo orbitale della Luna"
          className="w-full accent-[#FFB703]"
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: 'Nuova (0°)', deg: 0 },
            { label: '1° Quarto (90°)', deg: 90 },
            { label: 'Piena (180°)', deg: 180 },
            { label: 'Ultimo Q. (270°)', deg: 270 },
          ].map((preset) => (
            <button
              key={preset.deg}
              type="button"
              onClick={() => {
                void triggerHaptic('light');
                setAngleDeg(preset.deg);
              }}
              className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                Math.abs(angleDeg - preset.deg) <= 6
                  ? 'border-[#FFB703] bg-[#FFB703] text-[#121629]'
                  : 'border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:border-[#FFB703]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {(isSolarEclipse || isLunarEclipse) && (
          <p
            className={`rounded-xl px-3 py-2 text-xs font-bold ${
              isSolarEclipse
                ? 'bg-[#00E5FF]/15 text-[#00E5FF]'
                : 'bg-[#FF4D8D]/15 text-[#FF4D8D]'
            }`}
          >
            {isSolarEclipse
              ? 'Allineamento Sole-Luna-Terra: la Luna proietta la sua ombra sulla Terra creando una spettacolare corona solare!'
              : "Allineamento Sole-Terra-Luna: l'atmosfera terrestre filtra la luce rossa e tinge la Luna di rosso rame!"}
          </p>
        )}
      </div>
    </section>
  );
};

/* --- 3. VELOCITÀ DELLA LUCE --- */
const LIGHT_DESTINATIONS = [
  { id: 'mercury', name: 'Mercurio', minutes: 3.2, kmLabel: '58 milioni km' },
  { id: 'venus', name: 'Venere', minutes: 6.0, kmLabel: '108 milioni km' },
  { id: 'earth', name: 'Terra', minutes: 8.3, kmLabel: '150 milioni km' },
  { id: 'mars', name: 'Marte', minutes: 12.6, kmLabel: '228 milioni km' },
  { id: 'jupiter', name: 'Giove', minutes: 43.2, kmLabel: '778 milioni km' },
  { id: 'saturn', name: 'Saturno', minutes: 79.3, kmLabel: '1,43 miliardi km' },
  { id: 'neptune', name: 'Nettuno', minutes: 249.0, kmLabel: '4,5 miliardi km' },
  { id: 'pluto', name: 'Plutone', minutes: 328.0, kmLabel: '5,9 miliardi km' },
];

const LightSpeedLab: React.FC = () => {
  const [destIdx, setDestIdx] = useState(2);
  const [beamPct, setBeamPct] = useState(100);
  const dest = LIGHT_DESTINATIONS[destIdx];

  useEffect(() => {
    setBeamPct(0);
    const start = performance.now();
    const duration = Math.min(2600, Math.max(500, dest.minutes * 12));
    let id = 0;
    const step = (now: number) => {
      const p = Math.min(100, ((now - start) / duration) * 100);
      setBeamPct(p);
      if (p < 100) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [dest.minutes, destIdx]);

  const timeFormatted =
    dest.minutes >= 60
      ? `${Math.floor(dest.minutes / 60)} h ${Math.round(dest.minutes % 60)} min`
      : `${dest.minutes.toFixed(1)} minuti`;

  return (
    <section className="rounded-3xl border border-[#00E5FF]/60 bg-[#17224A] p-5">
      <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
        3. Laboratorio della Velocità della Luce
      </h2>
      <p className="mt-1 text-sm text-[#B7C3E8]">
        La luce viaggia a <span className="font-mono font-bold text-[#00E5FF]">299.792 km/s</span>!
        Scegli un pianeta per lanciare un raggio fotonico dal Sole.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {LIGHT_DESTINATIONS.map((d, idx) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setDestIdx(idx)}
            className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold ${
              destIdx === idx
                ? 'bg-[#00E5FF] text-[#121629]'
                : 'border border-[#394D8F] bg-[#0F1733] text-[#F6F8FF]'
            }`}
          >
            {d.name}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-[#394D8F] bg-[#070B19] p-4">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-[#FFB703]">Sole</span>
          <span className="font-mono text-[#00E5FF]">{dest.kmLabel}</span>
          <span className="text-[#F6F8FF]">{dest.name}</span>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#0F1733]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FFB703] to-[#00E5FF]"
            style={{ width: `${beamPct}%` }}
          />
        </div>
        <p className="mt-3 font-mono text-sm font-bold text-[#F6F8FF]">
          Tempo di viaggio della luce: <span className="text-[#2CEAA3]">{timeFormatted}</span>
        </p>
      </div>
    </section>
  );
};

/* --- 4. VASCA COSMICA (DENSITÀ) --- */
const DENSITY_BODIES = [
  { id: 'saturn', name: 'Saturno', density: 0.69, note: 'Galleggia! È meno denso dell’acqua!' },
  { id: 'uranus', name: 'Urano', density: 1.27, note: 'Affonda piano: è un gigante di ghiaccio.' },
  { id: 'jupiter', name: 'Giove', density: 1.33, note: 'Affonda lentamente: quasi tutto gas.' },
  { id: 'mars', name: 'Marte', density: 3.93, note: 'Affonda velocemente: roccia e ferro!' },
  { id: 'earth', name: 'Terra', density: 5.51, note: 'Il pianeta più denso del Sistema Solare!' },
];

const CosmicBathtubLab: React.FC = () => {
  const [selected, setSelected] = useState(DENSITY_BODIES[0]);
  const floats = selected.density < 1.0;

  return (
    <section className="rounded-3xl border border-[#00E5FF]/60 bg-[#17224A] p-5">
      <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
        4. La Vasca Cosmica (Galleggia o Affonda?)
      </h2>
      <p className="mt-1 text-sm text-[#B7C3E8]">
        L&apos;acqua ha densità <span className="font-mono font-bold text-[#00E5FF]">1,00 g/cm³</span>.
        Immergi i pianeti nella nostra vasca gigante!
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {DENSITY_BODIES.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setSelected(b)}
            className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold ${
              selected.id === b.id
                ? 'bg-[#00E5FF] text-[#121629]'
                : 'border border-[#394D8F] bg-[#0F1733] text-[#F6F8FF]'
            }`}
          >
            {b.name}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-center">
        <div className="relative h-44 overflow-hidden rounded-2xl border border-[#394D8F] bg-[#070B19]">
          <div className="absolute inset-x-0 bottom-0 h-28 border-t-2 border-[#00E5FF] bg-[#0284C7]/45" />
          <div
            className="absolute left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border-2 border-white/50 font-display text-xs font-bold text-[#121629] transition-all duration-500"
            style={{
              backgroundColor: getPlanetById(selected.id).primaryColor,
              top: floats ? '36px' : '102px',
            }}
          >
            {selected.name}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0F1733] p-4">
          <p className="font-mono text-xs text-[#00E5FF]">
            Densità di {selected.name}: {selected.density.toFixed(2)} g/cm³
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-[#FFB703]">
            {floats ? 'GALLEGGIA!' : 'AFFONDA!'}
          </p>
          <p className="mt-1.5 text-sm text-[#B7C3E8]">{selected.note}</p>
        </div>
      </div>
    </section>
  );
};

/* --- 5. ORBITE & STAGIONI --- */
const MONTHS = ['Dicembre', 'Marzo', 'Giugno', 'Settembre'];
const OrbitsAndSeasonsLab: React.FC = () => {
  const [monthIdx, setMonthIdx] = useState(2);
  const [tiltDeg, setTiltDeg] = useState(23.5);

  const northSeason =
    tiltDeg < 5
      ? 'Nessuna stagione (sempre uguale!)'
      : monthIdx === 2
        ? 'Estate (giorni lunghi e caldi)'
        : monthIdx === 0
          ? 'Inverno (raggi solari inclinati)'
          : monthIdx === 1
            ? 'Primavera'
            : 'Autunno';

  const southSeason =
    tiltDeg < 5
      ? 'Nessuna stagione'
      : monthIdx === 2
        ? 'Inverno'
        : monthIdx === 0
          ? 'Estate'
          : monthIdx === 1
            ? 'Autunno'
            : 'Primavera';

  return (
    <section className="rounded-3xl border border-[#FF4D8D]/60 bg-[#17224A] p-5">
      <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
        5. Orbite &amp; Stagioni
      </h2>
      <p className="mt-1 text-sm text-[#B7C3E8]">
        Le stagioni nascono dall&apos;inclinazione dell&apos;asse terrestre (23,5°), non dalla vicinanza al Sole!
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {MONTHS.map((m, idx) => (
          <button
            key={m}
            type="button"
            onClick={() => setMonthIdx(idx)}
            className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold ${
              monthIdx === idx
                ? 'bg-[#FF4D8D] text-white'
                : 'border border-[#394D8F] bg-[#0F1733] text-[#F6F8FF]'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3 rounded-2xl bg-[#0F1733] p-4">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-[#B7C3E8]">Inclinazione assiale simulata</span>
          <span className="font-mono text-[#FFB703]">{tiltDeg.toFixed(1)}°</span>
        </div>
        <input
          type="range"
          min={0}
          max={90}
          step={0.5}
          value={tiltDeg}
          onChange={(e) => setTiltDeg(Number(e.target.value))}
          aria-label="Inclinazione assiale"
          className="w-full accent-[#FF4D8D]"
        />
        <div className="grid gap-3 pt-1 sm:grid-cols-2">
          <div className="rounded-xl bg-[#17224A] p-3">
            <p className="text-xs text-[#00E5FF]">Emisfero Nord (Italia)</p>
            <p className="mt-0.5 font-display text-base font-bold text-[#F6F8FF]">{northSeason}</p>
          </div>
          <div className="rounded-xl bg-[#17224A] p-3">
            <p className="text-xs text-[#2CEAA3]">Emisfero Sud (Australia)</p>
            <p className="mt-0.5 font-display text-base font-bold text-[#F6F8FF]">{southSeason}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

/* --- 6. TERMOMETRO SPAZIALE --- */
const WEATHER_DATA = [
  { id: 'venus', name: 'Venere', temp: 465, note: 'Effetto serra estremo: fonde il piombo!' },
  { id: 'mercury', name: 'Mercurio', temp: 167, note: 'Da +430°C di giorno a -180°C di notte.' },
  { id: 'earth', name: 'Terra', temp: 15, note: 'Clima perfetto per acqua liquida e vita.' },
  { id: 'mars', name: 'Marte', temp: -63, note: 'Deserto rosso gelido con tempeste di sabbia.' },
  { id: 'jupiter', name: 'Giove', temp: -110, note: 'Uragani giganti grandi come la Terra!' },
  { id: 'neptune', name: 'Nettuno', temp: -214, note: 'Venti supersonici oltre i 2.100 km/h!' },
];

const SpaceThermometerLab: React.FC = () => {
  const [idx, setIdx] = useState(0);
  const w = WEATHER_DATA[idx];
  const pct = Math.max(4, Math.min(100, ((w.temp + 240) / 720) * 100));

  return (
    <section className="rounded-3xl border border-[#FFB703]/60 bg-[#17224A] p-5">
      <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
        6. Termometro &amp; Meteo Spaziale
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {WEATHER_DATA.map((item, i) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setIdx(i)}
            className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold ${
              idx === i
                ? 'bg-[#FFB703] text-[#121629]'
                : 'border border-[#394D8F] bg-[#0F1733] text-[#F6F8FF]'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl bg-[#0F1733] p-4">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-lg font-bold text-[#F6F8FF]">{w.name}</span>
          <span
            className={`font-mono text-3xl font-bold tabular-nums ${
              w.temp > 50 ? 'text-[#FF4D8D]' : w.temp < 0 ? 'text-[#00E5FF]' : 'text-[#2CEAA3]'
            }`}
          >
            {w.temp > 0 ? `+${w.temp}°C` : `${w.temp}°C`}
          </span>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#070B19]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] via-[#2CEAA3] to-[#FF4D8D] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2.5 text-sm text-[#B7C3E8]">{w.note}</p>
      </div>
    </section>
  );
};

/* --- 7. PESO & ETÀ SUI PIANETI --- */
const SpaceWeightAndAgeLab: React.FC<{
  weightKg: number;
  ageYears: number;
  onWeightChange: (w: number) => void;
  onAgeChange: (a: number) => void;
}> = ({ weightKg, ageYears, onWeightChange, onAgeChange }) => {
  const planets = CELESTIAL_BODIES.filter((b) => b.id !== 'sun');

  return (
    <section className="rounded-3xl border border-[#2CEAA3]/60 bg-[#17224A] p-5">
      <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
        7. Il tuo Peso e la tua Età nello Spazio
      </h2>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#0F1733] p-4">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-[#B7C3E8]">Peso sulla Terra</span>
            <span className="font-mono text-[#FFB703]">{Math.round(weightKg)} kg</span>
          </div>
          <input
            type="range"
            min={15}
            max={120}
            value={weightKg}
            onChange={(e) => onWeightChange(Number(e.target.value))}
            aria-label="Peso sulla Terra"
            className="mt-2 w-full accent-[#FFB703]"
          />
        </div>

        <div className="rounded-2xl bg-[#0F1733] p-4">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-[#B7C3E8]">Età sulla Terra</span>
            <span className="font-mono text-[#00E5FF]">{Math.round(ageYears)} anni</span>
          </div>
          <input
            type="range"
            min={5}
            max={99}
            value={ageYears}
            onChange={(e) => onAgeChange(Number(e.target.value))}
            aria-label="Età sulla Terra"
            className="mt-2 w-full accent-[#00E5FF]"
          />
        </div>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {planets.map((b) => {
          const w = (weightKg * b.gravityRatio).toFixed(1);
          const ageOnPlanet =
            b.id === 'moon'
              ? `${Math.round(ageYears * 12.37)} mesi lunari`
              : `${(ageYears / Math.max(b.yearLengthEarthYears, 0.05)).toFixed(1)} anni`;
          return (
            <div key={b.id} className="rounded-2xl bg-[#0F1733] p-3">
              <p className="font-display text-sm font-bold text-[#F6F8FF]">{b.name}</p>
              <p className="mt-1 font-mono text-xs tabular-nums text-[#FFB703]">Peso: {w} kg</p>
              <p className="font-mono text-xs tabular-nums text-[#00E5FF]">Età: {ageOnPlanet}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
};
