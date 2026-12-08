import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  HelpCircle,
  PlaneLanding,
  RefreshCw,
} from 'lucide-react';
import { ChibiComicBubble } from '../components/ChibiAvatar';
import { Interactive3DPlanetCanvas } from '../components/Interactive3DPlanetCanvas';
import { getPlanetById } from '../data/solarSystemData';
import { ChibiProfile } from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface PlanetDetailScreenProps {
  planetId: string;
  chibiProfile: ChibiProfile;
  userWeightKg: number;
  onUserWeightChange: (weight: number) => void;
  onMarkExplored: (planetId: string) => void;
  onBack: () => void;
  onStartPlanetQuiz: (planetId: string) => void;
  onOpenLandingSimulator: (planetId: string) => void;
  onOpenSurfaceExploration: (planetId: string) => void;
}

export const PlanetDetailScreen: React.FC<PlanetDetailScreenProps> = ({
  planetId,
  chibiProfile,
  userWeightKg,
  onUserWeightChange,
  onMarkExplored,
  onBack,
  onStartPlanetQuiz,
  onOpenLandingSimulator,
  onOpenSurfaceExploration,
}) => {
  const body = getPlanetById(planetId);
  const [storyIndex, setStoryIndex] = useState(0);

  useEffect(() => {
    setStoryIndex(0);
    onMarkExplored(body.id);
  }, [body.id, onMarkExplored]);

  const stories = body.comicStories;
  const activeStory = stories[storyIndex] || stories[0];
  const planetWeight = Math.round(userWeightKg * body.gravityRatio);

  const gravityNote =
    body.gravityRatio < 0.5
      ? 'Gravità leggerissima! Potresti fare salti altissimi!'
      : body.gravityRatio > 1.8
        ? 'Gravità fortissima! Ti sentiresti pesantissimo!'
        : 'Una gravità abbastanza vicina a quella della Terra!';

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-10 pt-4 sm:px-6">
      {/* Top Return Bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#394D8F] bg-[#17224A] px-4 py-2 text-sm font-bold text-[#F6F8FF] transition-colors hover:bg-[#202F63] whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#00E5FF]" />
          <span>Pianeti</span>
        </button>

        <div className="min-w-0 text-right">
          <p className="text-xs font-bold" style={{ color: body.accentColor }}>
            {body.category}
          </p>
          <h1 className="truncate font-display text-2xl font-bold text-[#F6F8FF]">
            {body.name} · <span className="text-[#FFB703]">{body.nickname}</span>
          </h1>
        </div>
      </div>

      {/* Interactive 3D Planet Sphere */}
      <Interactive3DPlanetCanvas body={body} />

      {/* Main Content Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Comic Story Pager */}
          {activeStory && (
            <ChibiComicBubble
              profile={chibiProfile}
              expression={activeStory.expression}
              badgeText={activeStory.badge}
              headline={activeStory.title}
              dialogue={activeStory.dialogue}
              footer={
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5">
                    {stories.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setStoryIndex(idx)}
                        aria-label={`Storia ${idx + 1}`}
                        className={`rounded-full transition-all ${
                          idx === storyIndex
                            ? 'h-2.5 w-6 bg-[#FF4D8D]'
                            : 'h-2.5 w-2.5 bg-[#121629]/25 hover:bg-[#121629]/50'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      void triggerHaptic('light');
                      setStoryIndex((i) => (i + 1 < stories.length ? i + 1 : 0));
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FFB703] px-4 py-2 text-xs font-bold text-[#121629] hover:bg-[#ffc633] whitespace-nowrap"
                  >
                    <span>{storyIndex + 1 < stories.length ? 'Avanti' : 'Rileggi'}</span>
                    {storyIndex + 1 < stories.length ? (
                      <ArrowRight className="h-4 w-4" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                  </button>
                </div>
              }
            />
          )}

          {/* Carta d'Identità Spaziale */}
          <section className="rounded-3xl border border-[#394D8F] bg-[#17224A] p-5">
            <h2 className="font-display text-xl font-bold text-[#00E5FF]">
              Carta d&apos;Identità Spaziale
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <StatBox label="Distanza dal Sole" value={body.distanceFromSunLabel} />
              <StatBox
                label="Diametro"
                value={`${body.diameterKm.toLocaleString('it-IT')} km`}
                mono
              />
              <StatBox label="Durata del Giorno" value={body.dayLengthLabel} />
              <StatBox label="Durata dell'Anno" value={body.yearLengthLabel} />
              <StatBox label="Temperatura" value={body.temperatureLabel} />
              <StatBox label="Lune" value={`${body.moonsCount}`} mono />
            </div>
            {body.notableMoons.length > 0 && (
              <p className="mt-3.5 text-sm font-semibold text-[#FFB703]">
                Lune famose: {body.notableMoons.join(', ')}
              </p>
            )}
          </section>
        </div>

        {/* Right Column: Gravity Calculator & Mission Launch CTAs */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-3xl border border-[#FF4D8D]/60 bg-[#17224A] p-5">
            <h2 className="font-display text-xl font-bold text-[#FF4D8D]">
              Quanto peseresti qui?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#F6F8FF]">
              Se sulla Terra pesi{' '}
              <span className="font-mono font-bold tabular-nums text-[#FFB703]">
                {Math.round(userWeightKg)} kg
              </span>
              , su {body.name} la bilancia segnerebbe{' '}
              <span className="font-mono text-base font-bold tabular-nums text-[#00E5FF]">
                {planetWeight} kg
              </span>
              !
            </p>
            <input
              type="range"
              min={20}
              max={85}
              step={1}
              value={userWeightKg}
              onChange={(e) => onUserWeightChange(Number(e.target.value))}
              aria-label="Peso sulla Terra in kg"
              className="mt-4 w-full accent-[#FF4D8D]"
            />
            <div className="mt-1 flex justify-between font-mono text-[11px] text-[#B7C3E8]">
              <span>20 kg</span>
              <span>Gravità: {body.gravityRatio}× Terra</span>
              <span>85 kg</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#B7C3E8]">{gravityNote}</p>
          </section>

          {/* Action Launch Buttons */}
          <div className="space-y-3">
            {body.id !== 'sun' && body.id !== 'earth' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('medium');
                    onOpenSurfaceExploration(body.id);
                  }}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#2CEAA3] px-5 py-3 text-sm font-bold text-[#121629] transition-colors hover:bg-[#49f0b2]"
                >
                  <Compass className="h-5 w-5" />
                  <span>Sbarca ed Esplora {body.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('medium');
                    onOpenLandingSimulator(body.id);
                  }}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#00E5FF] px-5 py-3 text-sm font-bold text-[#121629] transition-colors hover:bg-[#38ecff]"
                >
                  <PlaneLanding className="h-5 w-5" />
                  <span>Simula Atterraggio su {body.name}</span>
                </button>
              </>
            ) : body.id === 'earth' ? (
              <div className="rounded-2xl border border-[#00E5FF]/50 bg-[#17224A] p-4">
                <h3 className="font-display text-base font-bold text-[#00E5FF]">
                  Pianeta Casa &amp; Spazioporto
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#B7C3E8]">
                  La Terra è il nostro punto di partenza per l&apos;esplorazione del cosmo. Per effettuare
                  sbarchi o simulare atterraggi, seleziona la Luna, Marte o gli altri pianeti!
                </p>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => {
                void triggerHaptic('medium');
                onStartPlanetQuiz(body.id);
              }}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#FFB703] px-5 py-3 text-sm font-bold text-[#121629] transition-colors hover:bg-[#ffc633]"
            >
              <HelpCircle className="h-5 w-5" />
              <span>Fai il Quiz su {body.name}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="rounded-2xl bg-[#0F1733] p-3">
    <p className="text-[11px] font-semibold text-[#B7C3E8]">{label}</p>
    <p
      className={`mt-0.5 text-sm font-bold text-[#F6F8FF] ${
        mono ? 'font-mono tabular-nums' : ''
      }`}
    >
      {value}
    </p>
  </div>
);
