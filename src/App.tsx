import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Compass,
  FlaskConical,
  Globe,
  HelpCircle,
  Info,
  Maximize2,
  Minimize2,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import { ChibiCustomizerSheet } from './components/ChibiAvatar';
import { InfoSourcesModal } from './components/InfoSourcesModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  enableNativeFullscreen,
  enterFullscreen,
  enterImmersiveLandscape,
  enterImmersivePortrait,
  getPlatformInfo,
  isEdgeIos,
  isFullscreenActive,
  isFullscreenSupported,
  isIosDevice,
  isStandaloneDisplayMode,
  lockLandscapeOrientation,
  lockPortraitOrientation,
  registerAndroidBackHandler,
  subscribeFullscreenChange,
  syncStatusBarTheme,
  toggleFullscreen,
} from './platform/bridge';
import { AsteroidDodgeScreen } from './screens/AsteroidDodgeScreen';
import { CuriositiesScreen } from './screens/CuriositiesScreen';
import { FirstPersonSimulatorScreen } from './screens/FirstPersonSimulatorScreen';
import { FreeExploreScreen } from './screens/FreeExploreScreen';
import { LabsScreen } from './screens/LabsScreen';
import { LandingSimulatorScreen } from './screens/LandingSimulatorScreen';
import { PlanetDetailScreen } from './screens/PlanetDetailScreen';
import { PlanetsHomeScreen } from './screens/PlanetsHomeScreen';
import { QuizScreen } from './screens/QuizScreen';
import { SplashScreen } from './screens/SplashScreen';
import { SurfaceExplorationScreen } from './screens/SurfaceExplorationScreen';
import { AstroStoreProvider, useAstroStore } from './store/useAstroStore';

type TabRoute = 'planets' | 'free_explore' | 'labs' | 'curiosities' | 'quiz';

type ActiveRoute =
  | { type: 'tab'; tab: TabRoute }
  | { type: 'planet_detail'; planetId: string }
  | { type: 'landing_sim'; planetId: string }
  | { type: 'surface_explore'; planetId: string }
  | { type: 'first_person_sim' }
  | { type: 'asteroid_dodge' };

const TABS: Array<{
  id: TabRoute;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'planets', label: 'Pianeti', mobileLabel: 'Pianeti', icon: Globe },
  { id: 'free_explore', label: 'Esplora 3D', mobileLabel: '3D', icon: Compass },
  { id: 'labs', label: 'Laboratori', mobileLabel: 'Lab', icon: FlaskConical },
  { id: 'curiosities', label: 'Curiosità', mobileLabel: 'Curiosità', icon: Sparkles },
  { id: 'quiz', label: 'Quiz', mobileLabel: 'Quiz', icon: HelpCircle },
];

const AstroViaggioShell: React.FC = () => {
  const store = useAstroStore();
  const [showSplash, setShowSplash] = useState(true);
  const [routeStack, setRouteStack] = useState<ActiveRoute[]>([
    { type: 'tab', tab: 'planets' },
  ]);
  const [showChibiSheet, setShowChibiSheet] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());
  const [isPortraitMobile, setIsPortraitMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 768 && window.innerHeight > window.innerWidth
      : false,
  );
  const [isLandscapeMobile, setIsLandscapeMobile] = useState(() =>
    typeof window !== 'undefined'
      ? getPlatformInfo().supportsTouch &&
        window.innerHeight < 560 &&
        window.innerWidth > window.innerHeight
      : false,
  );
  const [dismissedRotateHint, setDismissedRotateHint] = useState(false);
  const [softFullscreen, setSoftFullscreen] = useState(false);
  const [showIosFullscreenTip, setShowIosFullscreenTip] = useState(false);
  const iosTipShownRef = useRef(false);
  const fullscreenSupported = isFullscreenSupported();
  const isIosBrowser = isIosDevice() && !isStandaloneDisplayMode() && !fullscreenSupported;
  const edgeOnIos = isEdgeIos();
  const userDismissedFullscreenRef = useRef(false);
  const prevFullscreenRef = useRef(false);

  const currentRoute = routeStack[routeStack.length - 1];
  const isTopLevelTab = currentRoute.type === 'tab';
  const isFreeExploreTab = currentRoute.type === 'tab' && currentRoute.tab === 'free_explore';
  // Solo le viste immersive di navigazione/esplorazione 3D usano l'orizzontale;
  // tutte le altre schermate (schede, laboratori, curiosità, quiz, atterraggio, asteroidi, splash) sono sempre portrait.
  const isLandscapeView =
    !showSplash &&
    (isFreeExploreTab ||
      currentRoute.type === 'first_person_sim' ||
      currentRoute.type === 'surface_explore');

  const applyTargetOrientation = useCallback((wantLandscape: boolean) => {
    if (wantLandscape) {
      if (!userDismissedFullscreenRef.current) {
        void enterImmersiveLandscape();
      } else {
        void lockLandscapeOrientation();
      }
    } else {
      if (!userDismissedFullscreenRef.current) {
        void enterImmersivePortrait();
      } else {
        void lockPortraitOrientation();
      }
    }
  }, []);

  const pushRoute = useCallback(
    (route: ActiveRoute) => {
      const targetIsLandscape =
        (route.type === 'tab' && route.tab === 'free_explore') ||
        route.type === 'first_person_sim' ||
        route.type === 'surface_explore';
      applyTargetOrientation(targetIsLandscape);
      setRouteStack((stack) => [...stack, route]);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [applyTargetOrientation],
  );

  const popRoute = useCallback(() => {
    setRouteStack((stack) => {
      const next = stack.length > 1 ? stack.slice(0, -1) : stack;
      const target = next[next.length - 1];
      const nextIsLandscape =
        (target.type === 'tab' && target.tab === 'free_explore') ||
        target.type === 'first_person_sim' ||
        target.type === 'surface_explore';
      applyTargetOrientation(nextIsLandscape);
      return next;
    });
  }, [applyTargetOrientation]);

  const switchTab = useCallback(
    (tab: TabRoute) => {
      applyTargetOrientation(tab === 'free_explore');
      setRouteStack([{ type: 'tab', tab }]);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [applyTargetOrientation],
  );

  // Avvio: tema scuro + tentativo immediato fullscreen nativo/web + blocco tasto destro / menu pressione lunga
  useEffect(() => {
    document.documentElement.classList.add('dark');
    void syncStatusBarTheme('dark');
    void enableNativeFullscreen();
    if (!userDismissedFullscreenRef.current) {
      void enterFullscreen();
    }

    const blockContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    const blockSecondaryButton = (e: MouseEvent | PointerEvent) => {
      if (e.button === 2) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const blockNativeDrag = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'IMG' || target.tagName === 'A' || target.tagName === 'CANVAS')) {
        e.preventDefault();
      }
    };

    window.addEventListener('contextmenu', blockContextMenu, { capture: true });
    window.addEventListener('auxclick', blockSecondaryButton, { capture: true });
    window.addEventListener('pointerdown', blockSecondaryButton, { capture: true });
    window.addEventListener('mousedown', blockSecondaryButton, { capture: true });
    window.addEventListener('dragstart', blockNativeDrag, { capture: true });

    return () => {
      window.removeEventListener('contextmenu', blockContextMenu, { capture: true });
      window.removeEventListener('auxclick', blockSecondaryButton, { capture: true });
      window.removeEventListener('pointerdown', blockSecondaryButton, { capture: true });
      window.removeEventListener('mousedown', blockSecondaryButton, { capture: true });
      window.removeEventListener('dragstart', blockNativeDrag, { capture: true });
    };
  }, []);

  // Monitora stato fullscreen
  useEffect(() => {
    return subscribeFullscreenChange((active) => {
      if (prevFullscreenRef.current && !active) {
        userDismissedFullscreenRef.current = true;
      }
      prevFullscreenRef.current = active;
      setIsFullscreen(active);
    });
  }, []);

  // Monitora orientamento schermo mobile (portrait vs landscape)
  useEffect(() => {
    const supportsTouch = getPlatformInfo().supportsTouch;
    const updateOrientation = () => {
      const portrait = window.innerWidth < 768 && window.innerHeight > window.innerWidth;
      const landscapeTouch =
        supportsTouch && window.innerHeight < 560 && window.innerWidth > window.innerHeight;
      setIsPortraitMobile(portrait);
      setIsLandscapeMobile(landscapeTouch);
      if ((isLandscapeView && !portrait) || (!isLandscapeView && !landscapeTouch)) {
        setDismissedRotateHint(false);
      }
    };
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, [isLandscapeView]);

  // Attiva sempre fullscreen + orientamento corretto al primo gesto utente se non ancora attivo
  useEffect(() => {
    if (!fullscreenSupported || isFullscreen || userDismissedFullscreenRef.current) {
      return;
    }

    const requestOnGesture = () => {
      if (userDismissedFullscreenRef.current || isFullscreenActive()) {
        return;
      }
      if (isLandscapeView) {
        void enterImmersiveLandscape();
      } else {
        void enterImmersivePortrait();
      }
    };

    window.addEventListener('pointerdown', requestOnGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', requestOnGesture, { capture: true, passive: true });
    window.addEventListener('click', requestOnGesture, { capture: true });
    window.addEventListener('keydown', requestOnGesture, { capture: true });

    return () => {
      window.removeEventListener('pointerdown', requestOnGesture, { capture: true });
      window.removeEventListener('touchstart', requestOnGesture, { capture: true });
      window.removeEventListener('click', requestOnGesture, { capture: true });
      window.removeEventListener('keydown', requestOnGesture, { capture: true });
    };
  }, [fullscreenSupported, isFullscreen, isLandscapeView, showSplash]);

  // Applica automaticamente l'orientamento richiesto dalla schermata:
  // landscape per Esplora 3D, Cabina 1ª Persona e Superficie; portrait per tutte le altre schermate.
  useEffect(() => {
    setDismissedRotateHint(false);

    const applyOrientation = async () => {
      if (!userDismissedFullscreenRef.current && !isFullscreenActive()) {
        await enterFullscreen();
      }
      if (isLandscapeView) {
        await lockLandscapeOrientation();
      } else {
        await lockPortraitOrientation();
      }
    };

    void applyOrientation();

    const retryOnTap = () => {
      void applyOrientation();
    };
    window.addEventListener('pointerdown', retryOnTap, { once: true, capture: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', retryOnTap, { capture: true });
    };
  }, [isLandscapeView]);

  const handleToggleFullscreen = useCallback(async () => {
    if (isIosBrowser) {
      setSoftFullscreen((prev) => {
        const next = !prev;
        if (next) {
          window.scrollTo(0, 1);
          if (!iosTipShownRef.current) {
            iosTipShownRef.current = true;
            setShowIosFullscreenTip(true);
          }
        }
        return next;
      });
      return;
    }

    if (isFullscreenActive()) {
      userDismissedFullscreenRef.current = true;
      await toggleFullscreen();
      return;
    }
    userDismissedFullscreenRef.current = false;
    const entered = await toggleFullscreen();
    if (entered) {
      if (isLandscapeView) {
        await lockLandscapeOrientation();
      } else {
        await lockPortraitOrientation();
      }
    }
  }, [isIosBrowser, isLandscapeView]);

  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (showInfoModal) {
        setShowInfoModal(false);
        return;
      }
      if (showChibiSheet) {
        setShowChibiSheet(false);
        return;
      }
      setRouteStack((stack) => {
        if (stack.length > 1) return stack.slice(0, -1);
        const top = stack[0];
        if (top.type === 'tab' && top.tab !== 'planets') {
          return [{ type: 'tab', tab: 'planets' }];
        }
        return stack;
      });
    });
  }, [showChibiSheet, showInfoModal]);

  if (showSplash) {
    return <SplashScreen onSplashFinished={() => setShowSplash(false)} />;
  }

  const openLanding = (planetId: string) => {
    if (planetId === 'earth' || planetId === 'sun') return;
    applyTargetOrientation(false);
    pushRoute({ type: 'landing_sim', planetId });
  };

  const openSurface = (planetId: string) => {
    if (planetId === 'earth') return;
    applyTargetOrientation(true);
    pushRoute({ type: 'surface_explore', planetId });
  };

  const openFirstPerson = () => {
    applyTargetOrientation(true);
    pushRoute({ type: 'first_person_sim' });
  };

  const openAsteroidDodge = () => {
    applyTargetOrientation(false);
    pushRoute({ type: 'asteroid_dodge' });
  };

  const renderOrientationHint = () => {
    if (dismissedRotateHint) {
      return null;
    }
    const needsLandscape = isLandscapeView && isPortraitMobile;
    const needsPortrait = !isLandscapeView && isLandscapeMobile;
    if (!needsLandscape && !needsPortrait) {
      return null;
    }
    return (
      <div className="pointer-events-auto fixed left-1/2 top-[calc(0.5rem+var(--safe-top))] z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#00E5FF]/80 bg-[#070B19]/92 px-3 py-1.5 text-[11px] font-bold text-[#F6F8FF] shadow-2xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => {
            userDismissedFullscreenRef.current = false;
            if (needsLandscape) {
              void enterImmersiveLandscape();
            } else {
              void enterImmersivePortrait();
            }
          }}
          className="inline-flex items-center gap-1.5 text-[#00E5FF] whitespace-nowrap"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{needsLandscape ? 'Ruota in orizzontale' : 'Ruota in verticale'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissedRotateHint(true)}
          aria-label="Chiudi suggerimento rotazione"
          className="rounded-full p-0.5 text-[#B7C3E8] hover:bg-[#17224A] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  // Full-screen immersive routes (Simulators, Surface Explorer, Arcade)
  if (!isTopLevelTab) {
    return (
      <div className="min-h-[100dvh] bg-[#070B19] text-[#F6F8FF]">
        {currentRoute.type === 'planet_detail' && (
          <div className="pt-safe pb-safe px-safe">
            <PlanetDetailScreen
              planetId={currentRoute.planetId}
              chibiProfile={store.chibiProfile}
              userWeightKg={store.userWeightKg}
              onUserWeightChange={store.setUserWeightKg}
              onMarkExplored={store.markPlanetExplored}
              onBack={popRoute}
              onStartPlanetQuiz={(targetId) => {
                store.startPlanetQuiz(targetId);
                switchTab('quiz');
              }}
              onOpenLandingSimulator={openLanding}
              onOpenSurfaceExploration={openSurface}
            />
          </div>
        )}

        {currentRoute.type === 'landing_sim' && (
          <LandingSimulatorScreen
            planetId={currentRoute.planetId}
            chibiProfile={store.chibiProfile}
            onMarkExplored={store.markPlanetExplored}
            onBack={popRoute}
            onStartSurfaceExploration={(targetId) => openSurface(targetId)}
          />
        )}

        {currentRoute.type === 'surface_explore' && (
          <SurfaceExplorationScreen
            planetId={currentRoute.planetId}
            chibiProfile={store.chibiProfile}
            savedTotalXp={store.totalExplorationXp}
            initialDiscoveredPoiIds={store.discoveredPoiIds}
            initialCollectedSampleIds={store.collectedSampleIds}
            onRecordPoiDiscovered={store.recordPoiDiscovered}
            onRecordSampleCollected={store.recordSampleCollected}
            onExitExploration={popRoute}
            onMarkPlanetExplored={store.markPlanetExplored}
          />
        )}

        {currentRoute.type === 'first_person_sim' && (
          <FirstPersonSimulatorScreen
            chibiProfile={store.chibiProfile}
            onOpenPlanetDetail={(planetId) => pushRoute({ type: 'planet_detail', planetId })}
            onOpenLandingSimulator={openLanding}
            onExitSimulator={popRoute}
            onOpenAsteroidDodge={openAsteroidDodge}
          />
        )}

        {currentRoute.type === 'asteroid_dodge' && (
          <AsteroidDodgeScreen
            chibiProfile={store.chibiProfile}
            bestScore={store.bestAsteroidDodgeScore}
            onSaveHighScore={store.saveAsteroidDodgeScore}
            onExitGame={popRoute}
          />
        )}

        {renderOrientationHint()}
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div
      className={
        isFreeExploreTab
          ? 'flex h-[100dvh] flex-col overflow-hidden bg-[#070B19] text-[#F6F8FF]'
          : 'min-h-[100dvh] bg-[#070B19] text-[#F6F8FF]'
      }
    >
      {/* Adaptive 3-Zone Top Bar (collapses cleanly in iOS soft-fullscreen mode) */}
      {!softFullscreen && (
        <header
          className={`z-30 shrink-0 border-b border-[#394D8F]/60 bg-[#0F1733]/92 pt-safe px-safe backdrop-blur-md ${
            isFreeExploreTab ? 'relative' : 'sticky top-0'
          }`}
        >
          <div
            className={`mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 sm:gap-6 sm:px-6 lg:px-8 ${
              isFreeExploreTab
                ? 'h-12 sm:h-14 [@media(max-height:500px)]:h-11'
                : 'h-14'
            }`}
          >
            <button
              type="button"
              onClick={() => switchTab('planets')}
              className="font-display text-base font-bold tracking-tight text-[#F6F8FF] whitespace-nowrap shrink-0 sm:text-lg"
            >
              AstroViaggio
            </button>

            <nav
              aria-label="Navigazione principale"
              className="hidden items-center gap-6 md:flex"
            >
              {TABS.map((tab) => {
                const active = currentRoute.tab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => switchTab(tab.id)}
                    className={`relative py-1 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active ? 'text-[#FFB703]' : 'text-[#B7C3E8] hover:text-[#F6F8FF]'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#FFB703]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
              <PWAInstallButton compact />

              {(fullscreenSupported || isIosBrowser) && (
                <button
                  type="button"
                  onClick={() => void handleToggleFullscreen()}
                  aria-label={
                    isFullscreen || softFullscreen
                      ? 'Esci da schermo intero'
                      : 'Attiva schermo intero'
                  }
                  title={
                    isFullscreen || softFullscreen
                      ? 'Esci da schermo intero'
                      : isIosBrowser
                        ? 'Vista espansa / Fullscreen iPhone'
                        : 'Schermo intero'
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#394D8F] bg-[#17224A] text-[#00E5FF] transition-colors hover:bg-[#202F63] shrink-0 sm:h-10 sm:w-10"
                >
                  {isFullscreen || softFullscreen ? (
                    <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowInfoModal(true)}
                aria-label="Informazioni, fonti fotografiche e licenze"
                title="Info, Fonti e Crediti"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#394D8F] bg-[#17224A] px-2.5 py-1 text-xs font-bold text-[#F6F8FF] transition-colors hover:bg-[#202F63] whitespace-nowrap shrink-0 sm:min-h-[40px] sm:gap-2 sm:px-3.5 sm:py-1.5"
              >
                <Info className="h-4 w-4 text-[#FFB703]" aria-hidden="true" />
                <span>Info</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {softFullscreen && (
        <button
          type="button"
          onClick={() => setSoftFullscreen(false)}
          aria-label="Mostra barra superiore"
          title="Esci da vista espansa"
          className="fixed right-[calc(0.6rem+var(--safe-right))] top-[calc(0.5rem+var(--safe-top))] z-50 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#00E5FF]/80 bg-[#070B19]/88 px-3 text-[11px] font-bold text-[#00E5FF] shadow-xl backdrop-blur-md"
        >
          <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Barra</span>
        </button>
      )}

      {/* Active Top-Level Tab Content */}
      <main
        className={
          isFreeExploreTab
            ? 'relative flex-1 min-h-0 overflow-hidden'
            : softFullscreen
              ? 'pb-safe px-safe'
              : 'pb-[calc(5.25rem+var(--safe-bottom))] md:pb-12 px-safe'
        }
      >
        {currentRoute.tab === 'planets' && (
          <PlanetsHomeScreen
            chibiProfile={store.chibiProfile}
            exploredPlanetIds={store.exploredPlanetIds}
            totalExplorationXp={store.totalExplorationXp}
            bestAsteroidDodgeScore={store.bestAsteroidDodgeScore}
            onOpenPlanetDetail={(planetId) => pushRoute({ type: 'planet_detail', planetId })}
            onOpenFreeExplore={() => switchTab('free_explore')}
            onOpenChibiCustomizer={() => setShowChibiSheet(true)}
            onOpenAsteroidDodge={openAsteroidDodge}
          />
        )}

        {currentRoute.tab === 'free_explore' && (
          <FreeExploreScreen
            chibiProfile={store.chibiProfile}
            onOpenPlanetDetail={(planetId) => pushRoute({ type: 'planet_detail', planetId })}
            onOpenLandingSimulator={openLanding}
            onOpenFirstPersonCockpit={openFirstPerson}
            onOpenAsteroidDodge={openAsteroidDodge}
          />
        )}

        {currentRoute.tab === 'labs' && (
          <LabsScreen
            chibiProfile={store.chibiProfile}
            userWeightKg={store.userWeightKg}
            userAgeYears={store.userAgeYears}
            onUserWeightChange={store.setUserWeightKg}
            onUserAgeChange={store.setUserAgeYears}
          />
        )}

        {currentRoute.tab === 'curiosities' && (
          <CuriositiesScreen
            chibiProfile={store.chibiProfile}
            onOpenPlanetDetail={(planetId) => pushRoute({ type: 'planet_detail', planetId })}
            onOpenLabs={() => switchTab('labs')}
          />
        )}

        {currentRoute.tab === 'quiz' && (
          <QuizScreen
            chibiProfile={store.chibiProfile}
            quizState={store.quizState}
            bestQuizScore={store.bestQuizScore}
            unlockedBadgeIds={store.unlockedBadgeIds}
            onStartGalacticQuiz={store.startGalacticQuiz}
            onStartTrueFalseQuiz={store.startTrueFalseQuiz}
            onStartPlanetQuiz={store.startPlanetQuiz}
            onSelectAnswer={store.selectQuizAnswer}
            onNextQuestion={store.nextQuizQuestion}
            onExitQuiz={store.exitQuiz}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar: in flex flow during FreeExplore so it NEVER overlaps controls */}
      {!softFullscreen && (
        <nav
          aria-label="Navigazione mobile"
          className={`z-40 shrink-0 border-t border-[#394D8F]/70 bg-[#0F1733]/96 pb-safe px-safe backdrop-blur-md md:hidden ${
            isFreeExploreTab ? 'relative' : 'fixed inset-x-0 bottom-0'
          }`}
        >
          <div
            className={`grid grid-cols-5 items-center ${
              isFreeExploreTab
                ? 'h-14 [@media(max-height:500px)]:h-11'
                : 'h-16'
            }`}
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = currentRoute.tab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                    active ? 'text-[#FFB703]' : 'text-[#B7C3E8]'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  <span className="truncate">{tab.mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {showChibiSheet && (
        <ChibiCustomizerSheet
          profile={store.chibiProfile}
          onDismiss={() => setShowChibiSheet(false)}
          onSave={store.updateChibiProfile}
        />
      )}

      {showInfoModal && (
        <InfoSourcesModal
          explorerName={store.chibiProfile.name}
          onDismiss={() => setShowInfoModal(false)}
          onOpenChibiCustomizer={() => setShowChibiSheet(true)}
        />
      )}

      {showIosFullscreenTip &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-fullscreen-tip-title"
            onClick={() => setShowIosFullscreenTip(false)}
          >
            <div
              className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-[#394D8F] bg-[#0F1733] p-5 text-[#F6F8FF] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-fullscreen-tip-title"
                  className="font-display text-base font-bold text-[#FFB703]"
                >
                  Schermo intero su iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIosFullscreenTip(false)}
                  aria-label="Chiudi avviso"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#17224A] text-[#B7C3E8] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#B7C3E8]">
                Su iPhone Apple blocca lo schermo intero dentro i browser{edgeOnIos ? ' (incluso Microsoft Edge)' : ''}. Ho attivato la <strong className="text-white">vista espansa</strong> nascondendo le barre superiore e inferiore dell&apos;app.
              </p>
              <p className="mt-2.5 text-xs leading-relaxed text-[#F6F8FF]">
                Per nascondere anche le barre del browser, apri il link in <strong className="text-[#00E5FF]">Safari</strong>, tocca <strong className="text-[#00E5FF]">Condividi → Aggiungi alla schermata Home</strong> e avvia <strong className="text-[#2CEAA3]">AstroViaggio</strong> dall&apos;icona sulla Home.
              </p>
              <button
                type="button"
                onClick={() => setShowIosFullscreenTip(false)}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#FFB703] px-4 py-2 text-sm font-bold text-[#121629] hover:bg-[#ffc633]"
              >
                Continua in vista espansa
              </button>
            </div>
          </div>,
          document.body,
        )}

      {renderOrientationHint()}
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AstroStoreProvider>
      <AstroViaggioShell />
    </AstroStoreProvider>
  );
}
