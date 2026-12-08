import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Sparkles,
} from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar';
import { CURIOSITIES, getPlanetById } from '../data/solarSystemData';
import {
  CURIOSITY_CATEGORY_LABELS,
  ChibiExpression,
  ChibiProfile,
  CuriosityCategory,
} from '../models/solarModels';

interface CuriositiesScreenProps {
  chibiProfile: ChibiProfile;
  onOpenPlanetDetail: (planetId: string) => void;
  onOpenLabs: () => void;
}

export const CuriositiesScreen: React.FC<CuriositiesScreenProps> = ({
  chibiProfile,
  onOpenPlanetDetail,
  onOpenLabs,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CuriosityCategory>(
    CuriosityCategory.ALL
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const filtered = useMemo(() => {
    if (selectedCategory === CuriosityCategory.ALL) return CURIOSITIES;
    return CURIOSITIES.filter((c) => c.category === selectedCategory);
  }, [selectedCategory]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-8 pt-4 sm:px-6 lg:px-8">
      {/* Nebula Hero Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#FF4D8D]/65 bg-gradient-to-r from-[#191B4B] via-[#3A144D] to-[#0E2954] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ChibiAvatar
              profile={chibiProfile}
              expression={ChibiExpression.AMAZED}
              size={80}
            />
            <div>
              <p className="font-mono text-xs font-bold text-[#FFB703]">
                Angolo delle Meraviglie · {CURIOSITIES.length} Curiosità
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-[#F6F8FF] sm:text-3xl">
                I Segreti più Assurdi del Cosmo
              </h1>
              <p className="mt-1 text-sm text-[#B7C3E8]">
                Piogge di diamanti, giorni più lunghi di un anno e vulcani giganteschi raccontati da {chibiProfile.name}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenLabs}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#2CEAA3] px-4 py-2.5 text-xs font-bold text-[#121629] hover:bg-[#49f0b2] whitespace-nowrap shrink-0"
          >
            <FlaskConical className="h-4 w-4" />
            <span>Vai ai 7 Laboratori</span>
          </button>
        </div>
      </section>

      {/* Category Filter Buttons */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {Object.values(CuriosityCategory).map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#FFB703] text-[#121629]'
                  : 'border border-[#394D8F] bg-[#17224A] text-[#F6F8FF] hover:bg-[#202F63]'
              }`}
            >
              {CURIOSITY_CATEGORY_LABELS[cat]}
            </button>
          );
        })}
      </div>

      {/* Curiosities Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((item) => {
          const isOpen = expandedIds.has(item.id);
          const relatedPlanet = item.relatedPlanetId
            ? getPlanetById(item.relatedPlanetId)
            : null;
          return (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-3xl border border-[#394D8F] bg-[#17224A] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span style={{ color: item.accentColor }}>{item.badgeTag}</span>
                  <span className="text-[#B7C3E8]">
                    {CURIOSITY_CATEGORY_LABELS[item.category]}
                  </span>
                </div>

                <h2 className="mt-2 font-display text-xl font-bold text-[#F6F8FF]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#B7C3E8]">
                  {item.summary}
                </p>

                {isOpen && (
                  <div className="mt-4 space-y-3 border-t border-[#394D8F]/60 pt-4">
                    <p className="text-sm leading-relaxed text-[#F6F8FF]">
                      {item.deepDive}
                    </p>
                    <div className="rounded-2xl border border-[#121629] bg-[#FFFDF5] p-3 text-xs leading-relaxed text-[#121629]">
                      <span className="font-bold text-[#9A4E00]">
                        {chibiProfile.name} dice:{' '}
                      </span>
                      {item.chibiReaction}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#394D8F]/40 pt-3">
                <button
                  type="button"
                  onClick={() => toggleExpand(item.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F1733] px-3.5 py-2 text-xs font-bold text-[#00E5FF] hover:bg-[#202F63] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isOpen ? 'Nascondi dettagli' : 'Scopri di più'}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {relatedPlanet && (
                  <button
                    type="button"
                    onClick={() => onOpenPlanetDetail(relatedPlanet.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#394D8F] px-3.5 py-2 text-xs font-bold text-[#FFB703] hover:bg-[#202F63] whitespace-nowrap"
                  >
                    <span>Esplora {relatedPlanet.name}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
