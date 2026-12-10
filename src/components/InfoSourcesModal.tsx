import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  ExternalLink,
  Info,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { OFFICIAL_PHOTOS } from '../data/surfaceExplorationData';
import { assetUrl, handleAssetImageError } from '../utils/assetUrl';

interface InfoSourcesModalProps {
  explorerName: string;
  onDismiss: () => void;
  onOpenChibiCustomizer: () => void;
}

const PLANET_FILTER_ORDER: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Tutti' },
  { id: 'sun', label: 'Sole' },
  { id: 'mercury', label: 'Mercurio' },
  { id: 'venus', label: 'Venere' },
  { id: 'earth', label: 'Terra' },
  { id: 'moon', label: 'Luna' },
  { id: 'mars', label: 'Marte' },
  { id: 'jupiter', label: 'Giove / Europa' },
  { id: 'saturn', label: 'Saturno / Titano' },
  { id: 'uranus', label: 'Urano / Ariel' },
  { id: 'neptune', label: 'Nettuno / Tritone' },
  { id: 'pluto', label: 'Plutone' },
];

const PLANET_LABEL_MAP: Record<string, string> = Object.fromEntries(
  PLANET_FILTER_ORDER.filter((p) => p.id !== 'all').map((p) => [p.id, p.label]),
);

const AUTHORITATIVE_REPOSITORIES = [
  {
    name: 'NASA Image and Video Library',
    url: 'https://images.nasa.gov/',
    note: 'Archivio ufficiale NASA (Pubblico Dominio / NASA Media Usage Guidelines)',
  },
  {
    name: 'NASA / JPL Photojournal',
    url: 'https://photojournal.jpl.nasa.gov/',
    note: 'Catalogo PIA ufficiale delle missioni planetarie JPL-Caltech',
  },
  {
    name: 'NASA Media Usage Guidelines',
    url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    note: 'Linee guida ufficiali sul libero utilizzo didattico e divulgativo',
  },
  {
    name: 'ESA Standard & Open Access Licence',
    url: 'https://www.esa.int/ESA_Multimedia/Terms_and_Conditions',
    note: 'Condizioni ESA Open Access (CC BY-SA 3.0 IGO) per missioni congiunte',
  },
];

export const InfoSourcesModal: React.FC<InfoSourcesModalProps> = ({
  explorerName,
  onDismiss,
  onOpenChibiCustomizer,
}) => {
  const [selectedPlanet, setSelectedPlanet] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return OFFICIAL_PHOTOS.filter((photo) => {
      if (selectedPlanet !== 'all' && photo.planetId !== selectedPlanet) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        photo.title,
        photo.mission,
        photo.agency,
        photo.credit,
        photo.catalogId ?? '',
        photo.license ?? '',
        PLANET_LABEL_MAP[photo.planetId] ?? photo.planetId,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [selectedPlanet, searchQuery]);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-sources-title"
      onClick={onDismiss}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#394D8F] bg-[#0B1228] text-[#F6F8FF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#394D8F]/60 bg-[#0F1733] px-5 py-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#00E5FF]">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Informazioni, Fonti &amp; Licenze</span>
            </p>
            <h2
              id="info-sources-title"
              className="mt-0.5 font-display text-xl font-bold text-[#F6F8FF] sm:text-2xl"
            >
              AstroViaggio · Crediti e Archivi Ufficiali
            </h2>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Chiudi informazioni e fonti"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#394D8F]/80 bg-[#17224A] text-[#B7C3E8] transition-colors hover:bg-[#202F63] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Project & Explorer Row */}
          <section className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#394D8F]/70 bg-[#0F1733] p-4 md:col-span-2">
              <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#FFB703]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Il Progetto Educativo</span>
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#E2E8F0] sm:text-sm">
                <strong className="text-white">AstroViaggio</strong> è un&apos;esperienza didattica
                interattiva sul Sistema Solare sviluppata per la{' '}
                <strong className="text-[#00E5FF]">Scuola Primaria Re David (Bari)</strong> ·{' '}
                <em>AstroBloom</em>. I pianeti 3D procedurali, i manufatti di superficie, gli
                avatar Chibi e i laboratori sono grafiche originali dell&apos;app; le fotografie
                reali nella modalità Esplorazione provengono esclusivamente da archivi spaziali
                ufficiali di libero utilizzo.
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#394D8F]/70 bg-[#0F1733] p-4">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase text-[#B7C3E8]">
                  Profilo Esploratore
                </p>
                <p className="mt-1 font-display text-base font-bold text-[#F6F8FF] truncate">
                  {explorerName}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#B7C3E8]">
                  Puoi personalizzare nome, tuta e avatar in qualsiasi momento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenChibiCustomizer();
                }}
                className="mt-3 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#FFB703]/70 bg-[#17224A] px-3 py-1.5 text-xs font-bold text-[#FFB703] transition-colors hover:bg-[#202F63]"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Personalizza Esploratore</span>
              </button>
            </div>
          </section>

          {/* License Verification Banner */}
          <section className="rounded-2xl border border-[#2CEAA3]/60 bg-[#04231F]/80 p-4">
            <p className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-[#2CEAA3]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Verifica Licenze e Libero Utilizzo ({OFFICIAL_PHOTOS.length} fotografie)</span>
            </p>
            <div className="mt-2.5 grid gap-3 text-xs leading-relaxed text-[#D8F5EC] sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2CEAA3]" aria-hidden="true" />
                <p>
                  <strong className="text-white">Pubblico Dominio (NASA / NARA / USGS):</strong>{' '}
                  le opere del governo federale USA sono libere da copyright (17 U.S.C. § 105) e
                  liberamente riutilizzabili con citazione della fonte secondo le{' '}
                  <em>NASA Media Usage Guidelines</em>.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2CEAA3]" aria-hidden="true" />
                <p>
                  <strong className="text-white">NASA/JPL Photojournal &amp; Missioni Congiunte:</strong>{' '}
                  rilasciate per uso educativo, informativo e pubblico con attribuzione dei crediti
                  (senza implicare approvazione ufficiale da parte di NASA, JPL o ESA).
                </p>
              </div>
            </div>
          </section>

          {/* Authoritative Portals */}
          <section>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F8FF] sm:text-base">
              <BookOpen className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
              <span>Archivi Ufficiali di Riferimento</span>
            </h3>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
              {AUTHORITATIVE_REPOSITORIES.map((repo) => (
                <a
                  key={repo.url}
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-2 rounded-2xl border border-[#394D8F]/70 bg-[#111A3B] p-3 transition-colors hover:border-[#00E5FF]/80 hover:bg-[#17224A]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#00E5FF] group-hover:underline">
                      {repo.name}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#B7C3E8]">{repo.note}</p>
                  </div>
                  <ExternalLink
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B7C3E8] group-hover:text-[#00E5FF]"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </section>

          {/* Complete Photo Credits Catalog */}
          <section className="space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F8FF] sm:text-base">
                <Camera className="h-4 w-4 text-[#FFB703]" aria-hidden="true" />
                <span>
                  Indice Completo Fonti Fotografiche ({filteredPhotos.length}/{OFFICIAL_PHOTOS.length})
                </span>
              </h3>

              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#B7C3E8]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca missione, PIA, pianeta..."
                  aria-label="Filtra fotografie e fonti"
                  className="w-full rounded-xl border border-[#394D8F] bg-[#0F1733] py-1.5 pl-8 pr-3 text-xs text-[#F6F8FF] placeholder:text-[#8E9CC6] focus:border-[#00E5FF] focus:outline-none"
                />
              </div>
            </div>

            {/* Planet Filter Bar */}
            <div className="flex flex-wrap gap-1.5">
              {PLANET_FILTER_ORDER.map((planet) => {
                const active = selectedPlanet === planet.id;
                return (
                  <button
                    key={planet.id}
                    type="button"
                    onClick={() => setSelectedPlanet(planet.id)}
                    className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'border-[#FFB703] bg-[#FFB703] text-[#121629]'
                        : 'border-[#394D8F]/70 bg-[#111A3B] text-[#B7C3E8] hover:border-[#00E5FF]/70 hover:text-white'
                    }`}
                  >
                    {planet.label}
                  </button>
                );
              })}
            </div>

            {/* Photo Credits List */}
            {filteredPhotos.length === 0 ? (
              <div className="rounded-2xl border border-[#394D8F]/60 bg-[#0F1733] p-6 text-center text-xs text-[#B7C3E8]">
                Nessuna fonte fotografica corrisponde al filtro selezionato.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredPhotos.map((photo) => (
                  <article
                    key={photo.id}
                    className="flex gap-3 rounded-2xl border border-[#394D8F]/70 bg-[#0F1733] p-3"
                  >
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-[#394D8F]/60 bg-[#070B19]">
                      {(photo.photoAsset || photo.imageUrl) && (
                        <img
                          src={assetUrl(photo.photoAsset || photo.imageUrl || '')}
                          alt={photo.title}
                          loading="lazy"
                          onError={(e) =>
                            handleAssetImageError(e, photo.photoAsset, photo.imageUrl)
                          }
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase text-[#00E5FF]">
                          {PLANET_LABEL_MAP[photo.planetId] ?? photo.planetId}
                        </span>
                        {photo.catalogId && (
                          <span className="truncate font-mono text-[10px] text-[#FFB703]">
                            {photo.catalogId}
                          </span>
                        )}
                      </div>

                      <h4 className="line-clamp-2 text-xs font-bold leading-snug text-[#F6F8FF]">
                        {photo.title}
                      </h4>

                      <p className="text-[11px] leading-snug text-[#B7C3E8]">
                        <strong className="text-[#E2E8F0]">{photo.mission}</strong> · {photo.captureDate}
                      </p>

                      <p className="text-[10px] leading-snug text-[#9AA8D1]">
                        Crediti: {photo.credit}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                        <span className="font-mono text-[10px] text-[#2CEAA3]">
                          {photo.license || 'Pubblico Dominio / Uso Libero'}
                        </span>
                        {photo.sourceUrl && (
                          <a
                            href={photo.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#00E5FF] hover:underline"
                          >
                            <span>Fonte</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#394D8F]/60 bg-[#0F1733] px-5 py-3">
          <p className="text-[11px] text-[#B7C3E8]">
            Dati scientifici e fotografie: archivi ufficiali NASA, JPL-Caltech, ESA, ASI, NARA, USGS.
          </p>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[38px] shrink-0 rounded-xl bg-[#FFB703] px-4 py-1.5 text-xs font-bold text-[#121629] transition-colors hover:bg-[#ffc633]"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
