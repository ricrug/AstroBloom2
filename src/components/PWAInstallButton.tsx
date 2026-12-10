import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isEdgeIos } from '../platform/bridge';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const edgeOnIos = isEdgeIos();

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-[#00E5FF] px-3 py-1.5 text-xs font-bold text-[#070B19] transition-colors hover:bg-[#49eeff] whitespace-nowrap shrink-0 sm:min-h-[40px]"
      >
        <Download className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
        <span>{compact ? 'Installa' : 'Installa App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-[#394D8F] bg-[#17224A] px-2.5 py-1.5 text-xs font-bold text-[#00E5FF] transition-colors hover:bg-[#202F63] whitespace-nowrap shrink-0 sm:min-h-[40px] sm:px-3"
        >
          <Share className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{compact ? 'App iOS' : 'Installa su iOS'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-3xl border border-[#394D8F] bg-[#0F1733] p-5 text-[#F6F8FF] shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="ios-install-title"
                  className="font-display text-base font-bold text-[#FFB703]"
                >
                  Schermo intero reale su iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Chiudi finestra"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#17224A] text-[#B7C3E8] hover:bg-[#202F63] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#B7C3E8]">
                Su iPhone, Apple blocca lo schermo intero dentro i browser (Safari, Edge, Chrome). Aggiungendo AstroViaggio alla Home si aprirà a <strong className="text-white">schermo intero senza barre</strong>:
              </p>
              <ol className="mt-3.5 space-y-2 text-xs leading-relaxed text-[#F6F8FF]">
                {edgeOnIos ? (
                  <>
                    <li>
                      1. In <strong className="text-[#00E5FF]">Edge</strong> tocca il pulsante <strong className="text-[#00E5FF]">Condividi</strong> (o il menu <strong className="text-[#00E5FF]">⋯ → Condividi</strong>).
                    </li>
                    <li>
                      2. Seleziona <strong className="text-[#FFB703]">Aggiungi alla schermata Home</strong> (se non compare su Edge, apri questo link in <strong className="text-[#00E5FF]">Safari</strong> e tocca Condividi → Aggiungi alla schermata Home).
                    </li>
                    <li>
                      3. Apri <strong className="text-[#2CEAA3]">AstroViaggio</strong> dall&apos;icona sulla Home per il vero fullscreen!
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      1. Tocca il pulsante <strong className="text-[#00E5FF]">Condividi</strong> nella barra del browser.
                    </li>
                    <li>
                      2. Scorri e seleziona <strong className="text-[#FFB703]">Aggiungi alla schermata Home</strong>.
                    </li>
                    <li>
                      3. Apri <strong className="text-[#2CEAA3]">AstroViaggio</strong> dall&apos;icona sulla Home per il vero fullscreen senza barre!
                    </li>
                  </>
                )}
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#FFB703] px-4 py-2 text-sm font-bold text-[#121629] hover:bg-[#ffc633]"
              >
                Ho capito
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
