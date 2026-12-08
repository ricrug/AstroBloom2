import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Edit3,
  Rocket,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar';
import { MiniPlanet3DOrb } from '../components/Interactive3DPlanetCanvas';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { CELESTIAL_BODIES } from '../data/solarSystemData';
import { ChibiExpression, ChibiProfile } from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface PlanetsHomeScreenProps {
  chibiProfile: ChibiProfile;
  exploredPlanetIds: Set<string>;
  totalExplorationXp: number;
  bestAsteroidDodgeScore: number;
  onOpenPlanetDetail: (planetId: string) => void;
  onOpenFreeExplore: () => void;
  onOpenChibiCustomizer: () => void;
  onOpenAsteroidDodge: () => void;
}

export const PlanetsHomeScreen: React.FC<PlanetsHomeScreenProps> = ({
  chibiProfile,
  exploredPlanetIds,
  totalExplorationXp,
  bestAsteroidDodgeScore,
  onOpenPlanetDetail,
  onOpenFreeExplore,
  onOpenChibiCustomizer,
  onOpenAsteroidDodge,
}) => {
  const exploredCount = exploredPlanetIds.size;
  const totalBodies = CELESTIAL_BODIES.length;
  const progressPct = Math.round((exploredCount / totalBodies) * 100);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-8 pt-4 sm:px-6 lg:px-8">
      {/* Explorer Hero Card */}
      <section className="rounded-3xl border border-[#394D8F] bg-[#0F1733] p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('light');
                onOpenChibiCustomizer();
              }}
              className="group relative shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]"
              aria-label="Personalizza esploratore"
            >
              <ChibiAvatar
                profile={chibiProfile}
                expression={ChibiExpression.HAPPY}
                size={84}
              />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#00E5FF]">
                Scuola Re David · Bari · Guida AstroBloom
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-[#F6F8FF] sm:text-3xl">
                Ciao, {chibiProfile.name}!
              </h1>
              <p className="mt-1 text-sm text-[#B7C3E8]">
                Scegli un pianeta da esplorare in 3D, decolla nello spazio aperto o sbarca sulla superficie.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('light');
                onOpenChibiCustomizer();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#394D8F] bg-[#17224A] px-4 py-2 text-xs font-bold text-[#F6F8FF] transition-colors hover:bg-[#202F63] whitespace-nowrap"
            >
              <Edit3 className="h-4 w-4 text-[#FFB703]" />
              <span>Personalizza Profilo</span>
            </button>
            <PWAInstallButton />
          </div>
        </div>

        {/* Mission Progress Strip */}
        <div className="mt-5 grid gap-4 border-t border-[#394D8F]/50 pt-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#B7C3E8]">Mondi esplorati nel Sistema Solare</span>
              <span className="font-mono tabular-nums text-[#2CEAA3]">
                {exploredCount}/{totalBodies} ({progressPct}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#070B19]">
              <div
                className="h-full rounded-full bg-[#2CEAA3] transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#17224A] px-4 py-2.5">
            <div>
              <p className="text-[11px] text-[#B7C3E8]">XP Superficie</p>
              <p className="font-mono text-lg font-bold tabular-nums text-[#FFB703]">
                {totalExplorationXp}
              </p>
            </div>
            <div className="h-8 w-px bg-[#394D8F]/60" />
            <div>
              <p className="text-[11px] text-[#B7C3E8]">Record Asteroidi</p>
              <p className="flex items-center gap-1 font-mono text-lg font-bold tabular-nums text-[#FF4D8D]">
                <Trophy className="h-4 w-4" />
                {bestAsteroidDodgeScore}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Two Action Banners: 3D Free Explore & Asteroid Dodge Arcade */}
      <section className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => {
            void triggerHaptic('medium');
            onOpenFreeExplore();
          }}
          className="group flex w-full items-center justify-between gap-4 rounded-3xl border-2 border-[#00E5FF]/70 bg-gradient-to-r from-[#142861] to-[#281652] p-5 text-left transition-transform active:scale-[0.99]"
        >
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-bold tracking-wide text-[#00E5FF]">
              Modalità 3D Libera · Sistema Solare
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#F6F8FF]">
              Naviga nello Spazio!
            </h2>
            <p className="mt-1 text-sm text-[#B7C3E8]">
              Guida la navicella tra orbite kepleriane 3D, pianeti in movimento e cabina di pilotaggio.
            </p>
          </div>
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#121629] bg-[#FFB703] text-[#121629] transition-transform group-hover:scale-105">
            <Compass className="h-7 w-7" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            void triggerHaptic('medium');
            onOpenAsteroidDodge();
          }}
          className="group flex w-full items-center justify-between gap-4 rounded-3xl border-2 border-[#FF4D8D]/80 bg-gradient-to-r from-[#3B1238] to-[#1B1440] p-5 text-left transition-transform active:scale-[0.99]"
        >
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-bold tracking-wide text-[#FF4D8D]">
              Minigioco Arcade · Record {bestAsteroidDodgeScore} pt
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#F6F8FF]">
              Corsa Spaziale: Scansa Asteroidi!
            </h2>
            <p className="mt-1 text-sm text-[#B7C3E8]">
              Volo a scorrimento verticale! Schiva rocce spaziali, raccogli power-up e spara ai meteoriti.
            </p>
          </div>
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#121629] bg-[#FF4D8D] text-white transition-transform group-hover:scale-105">
            <Rocket className="h-7 w-7" />
          </div>
        </button>
      </section>

      {/* Catalog of All 11 Solar System Worlds */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#FFB703]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold text-[#F6F8FF]">
              I Mondi del Sistema Solare
            </h2>
          </div>
          <p className="font-mono text-xs text-[#B7C3E8] tabular-nums">
            {totalBodies} corpi celesti
          </p>
        </div>

        <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {CELESTIAL_BODIES.map((body) => {
            const isExplored = exploredPlanetIds.has(body.id);
            return (
              <button
                key={body.id}
                type="button"
                onClick={() => {
                  void triggerHaptic('light');
                  onOpenPlanetDetail(body.id);
                }}
                className={`group flex w-full items-center gap-3.5 rounded-3xl border bg-[#17224A] p-3.5 text-left transition-colors hover:bg-[#202F63] ${
                  isExplored ? 'border-[#2CEAA3]/70' : 'border-[#394D8F]'
                }`}
              >
                <div className="flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-2xl bg-[#0F1733]">
                  <MiniPlanet3DOrb body={body} size={66} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span style={{ color: body.accentColor }}>{body.category}</span>
                    {isExplored && (
                      <>
                        <span className="text-[#394D8F]">·</span>
                        <span className="inline-flex items-center gap-1 text-[#2CEAA3]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Esplorato
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-0.5 truncate font-display text-lg font-bold text-[#F6F8FF]">
                    {body.name}
                  </h3>
                  <p className="truncate text-xs font-bold text-[#FFB703]">{body.nickname}</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#B7C3E8]">
                    {body.quickHook}
                  </p>
                </div>

                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#202F63] text-[#00E5FF] transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="h-4 w-4" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
