import React, { useCallback, useEffect, useState } from 'react';
import { GraduationCap, Maximize2, Rocket, Sparkles } from 'lucide-react';
import { enterFullscreen } from '../platform/bridge';
import { assetUrl, handleAssetImageError } from '../utils/assetUrl';

interface SplashScreenProps {
  onSplashFinished: () => void;
}

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: ((i * 73 + 17) % 100),
  y: ((i * 139 + 31) % 100),
  size: 1.5 + (i % 3) * 1.1,
  opacity: 0.25 + (i % 5) * 0.14,
}));

export const SplashScreen: React.FC<SplashScreenProps> = ({ onSplashFinished }) => {
  const [progress, setProgress] = useState(0);

  const handleLaunchFullscreen = useCallback(() => {
    void enterFullscreen();
    onSplashFinished();
  }, [onSplashFinished]);

  useEffect(() => {
    const start = performance.now();
    const duration = 2600;
    let frameId = 0;

    const tick = (now: number) => {
      const pct = Math.min(1, (now - start) / duration);
      setProgress(pct);
      if (pct < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        onSplashFinished();
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [onSplashFinished]);

  return (
    <div
      onClick={handleLaunchFullscreen}
      className="relative flex min-h-[100dvh] w-full cursor-pointer flex-col items-center justify-between gap-3 overflow-hidden bg-[#070B19] px-5 py-5 text-[#F6F8FF] pt-safe pb-safe px-safe sm:py-8"
    >
      {/* Radial nebula glow & starfield */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(26, 35, 82, 0.92) 0%, rgba(10, 15, 41, 0.95) 48%, #070B19 82%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {STARS.map((s, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-white"
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: s.size,
              height: s.size,
              opacity: s.opacity,
            }}
          />
        ))}
      </div>

      {/* Top School Header */}
      <div className="relative z-10 inline-flex items-center gap-2 rounded-2xl border border-[#00E5FF]/60 bg-[#0F1733]/90 px-3.5 py-1.5 text-xs font-bold text-[#F6F8FF] sm:px-4 sm:py-2 sm:text-sm">
        <GraduationCap className="h-4 w-4 text-[#FFB703]" aria-hidden="true" />
        <span>Scuola Re David · Bari</span>
      </div>

      {/* Center School Logo + Title + AstroBloom Credits */}
      <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-3 text-center sm:gap-5">
        <div className="w-3/4 max-w-[240px] overflow-hidden rounded-3xl border-[3px] border-[#FFB703] bg-white p-2.5 shadow-2xl sm:w-4/5 sm:max-w-[300px] sm:p-3 [@media(max-height:540px)]:max-w-[155px] [@media(max-height:540px)]:p-2">
          <img
            src={assetUrl('/assets/branding/img_school_logo.png')}
            alt="Logo della Scuola Primaria Re David di Bari"
            onError={(e) => handleAssetImageError(e, '/assets/branding/img_school_logo.png')}
            className="w-full rounded-2xl object-contain"
          />
        </div>

        <div>
          <div className="flex items-center justify-center gap-2">
            <Rocket className="h-7 w-7 text-[#FFB703] sm:h-8 sm:w-8" aria-hidden="true" />
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#F6F8FF] sm:text-4xl">
              AstroViaggio
            </h1>
          </div>
          <p className="mt-1 text-xs font-semibold text-[#00E5FF] sm:text-sm">
            Esplora il Sistema Solare · Scuola Primaria Re David (Bari)
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#FF4D8D]/70 bg-[#17224A]/95 px-3.5 py-2 text-left sm:px-4 sm:py-2.5">
          <img
            src={assetUrl('/assets/branding/img_chibi_portrait.png')}
            alt="AstroBloom"
            onError={(e) => handleAssetImageError(e, '/assets/branding/img_chibi_portrait.png')}
            className="h-9 w-9 rounded-full border-2 border-[#FFB703] object-cover sm:h-10 sm:w-10"
          />
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFB703]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Credits: AstroBloom</span>
            </div>
            <p className="text-[11px] text-[#B7C3E8] sm:text-xs">
              Ideazione, guida spaziale &amp; laboratori
            </p>
          </div>
        </div>
      </div>

      {/* Launch Progress + Fullscreen Entry */}
      <div className="relative z-10 flex w-full max-w-xs flex-col items-center gap-2">
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#0F1733]">
          <div
            className="h-full rounded-full bg-[#2CEAA3] transition-[width] duration-75"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="flex items-center gap-3 text-xs text-[#B7C3E8]">
          <span>Tocca per avviare...</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleLaunchFullscreen();
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#00E5FF]/15 px-3 py-1 font-bold text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/25 whitespace-nowrap"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Schermo intero</span>
          </button>
        </div>
      </div>
    </div>
  );
};
