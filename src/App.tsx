import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  FlaskConical,
  Globe,
  HelpCircle,
  Maximize2,
  Minimize2,
  RotateCw,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { ChibiCustomizerSheet } from './components/ChibiAvatar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  enableNativeFullscreen,
  enterFullscreen,
  enterImmersiveLandscape,
  isFullscreenActive,
  isFullscreenSupported,
  lockLandscapeOrientation,
  registerAndroidBackHandler,
  subscribeFullscreenChange,
  syncStatusBarTheme,
  toggleFullscreen,
  unlockScreenOrientation,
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
  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());
  const [isPortraitMobile, setIsPortraitMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 768 && window.innerHeight > window.innerWidth
      : false,
  );
  const [dismissedRotateHint, setDismissedRotateHint] = useState(false);
  const fullscreenSupported = isFullscreenSupported();
  const userDismissedFullscreenRef = useRef(false);
  const prevFullscreenRef = useRef(false);

  const currentRoute = routeStack[routeStack.length - 1];
  const isTopLevelTab = currentRoute.type === 'tab';
  const isFreeExploreTab = currentRoute.type === 'tab' && currentRoute.tab === 'free_explore';
  const isImmersiveView =
    !showSplash &&
    (isFreeExploreTab ||
      currentRoute.type === 'first_person_sim' ||
      currentRoute.type === 'landing_sim' ||
      currentRoute.type === 'surface_explore' ||
      currentRoute.type === 'asteroid_dodge');

  const pushRoute = useCallback((route: ActiveRoute) => {
    setRouteStack((stack) => [...stack, route]);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const popRoute = useCallback(() => {
    setRouteStack((stack) => (stack.length > 1 ? stack.slice(0, -1) : stack));
  }, []);

  const switchTab = useCallback((tab: TabRoute) => {
    setRouteStack([{ type: 'tab', tab }]);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Avvio: tema scuro + tentativo immediato fullscreen nativo/web
  useEffect(() => {
    document.documentElement.classList.add('dark');
    void syncStatusBarTheme('dark');
    void enableNativeFullscreen();
    if (!userDismissedFullscreenRef.current) {
      void enterFullscreen();
    }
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
    const updateOrientation = () => {
      const portrait = window.innerWidth < 768 && window.innerHeight > window.innerWidth;
      setIsPortraitMobile(portrait);
      if (!portrait) {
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
  }, []);

  // Attiva sempre fullscreen al primo gesto utente se non ancora attivo (e non chiuso manualmente)
  useEffect(() => {
    if (!fullscreenSupported || isFullscreen || userDismissedFullscreenRef.current) {
      return;
    }

    const requestOnGesture = () => {
      if (userDismissedFullscreenRef.current || isFullscreenActive()) {
        return;
      }
      if (isImmersiveView) {
        void enterImmersiveLandscape();
      } else {
        void enterFullscreen();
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
  }, [fullscreenSupported, isFullscreen, isImmersiveView, showSplash]);

  // Orientamento orizzontale automatico nelle viste immersive (3D, Cabina, Atterraggio, Superficie, Asteroidi)
  useEffect(() => {
    if (!isImmersiveView) {
      unlockScreenOrientation();
      setDismissedRotateHint(false);
      return;
    }

    const applyLandscape = async () => {
      if (!userDismissedFullscreenRef.current && !isFullscreenActive()) {
        await enterFullscreen();
      }
      await lockLandscapeOrientation();
    };

    void applyLandscape();

    // Se il browser richiede un gesto utente per il lock orizzontale, ritenta al primo tocco nella vista immersiva
    const retryOnTap = () => {
      void applyLandscape();
    };
    window.addEventListener('pointerdown', retryOnTap, { once: true, capture: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', retryOnTap, { capture: true });
    };
  }, [isImmersiveView]);

  const handleToggleFullscreen = useCallback(async () => {
    if (isFullscreenActive()) {
      userDismissedFullscreenRef.current = true;
      await toggleFullscreen();
      return;
    }
    userDismissedFullscreenRef.current = false;
    const entered = await toggleFullscreen();
    if (entered && isImmersiveView) {
      await lockLandscapeOrientation();
    }
  }, [isImmersiveView]);

  useEffect(() => {
    return registerAndroidBackHandler(() => {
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
  }, [showChibiSheet]);

  if (showSplash) {
    return <SplashScreen onSplashFinished={() => setShowSplash(false)} />;
  }

  const openLanding = (planetId: string) => {
    if (planetId === 'earth' || planetId === 'sun') return;
    if (!userDismissedFullscreenRef.current) {
      void enterImmersiveLandscape();
    } else {
      void lockLandscapeOrientation();
    }
    pushRoute({ type: 'landing_sim', planetId });
  };

  const openSurface = (planetId: string) => {
    if (planetId === 'earth') return;
    if (!userDismissedFullscreenRef.current) {
      void enterImmersiveLandscape();
    } else {
      void lockLandscapeOrientation();
    }
    pushRoute({ type: 'surface_explore', planetId });
  };

  const openFirstPerson = () => {
    if (!userDismissedFullscreenRef.current) {
      void enterImmersiveLandscape();
    } else {
      void lockLandscapeOrientation();
    }
    pushRoute({ type: 'first_person_sim' });
  };

  const openAsteroidDodge = () => {
    if (!userDismissedFullscreenRef.current) {
      void enterImmersiveLandscape();
    } else {
      void lockLandscapeOrientation();
    }
    pushRoute({ type: 'asteroid_dodge' });
  };

  const renderLandscapeHint = () => {
    if (!isImmersiveView || !isPortraitMobile || dismissedRotateHint) {
      return null;
    }
    return (
      <div className="pointer-events-auto fixed left-1/2 top-[calc(0.5rem+var(--safe-top))] z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#00E5FF]/80 bg-[#070B19]/92 px-3 py-1.5 text-[11px] font-bold text-[#F6F8FF] shadow-2xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => {
            userDismissedFullscreenRef.current = false;
            void enterImmersiveLandscape();
          }}
          className="inline-flex items-center gap-1.5 text-[#00E5FF] whitespace-nowrap"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ruota in orizzontale</span>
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

        {renderLandscapeHint()}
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
      {/* Adaptive 3-Zone Top Bar */}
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
                  onClick={() => {
                    if (tab.id === 'free_explore' && !userDismissedFullscreenRef.current) {
                      void enterImmersiveLandscape();
                    }
                    switchTab(tab.id);
                  }}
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

            {fullscreenSupported && (
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                aria-label={isFullscreen ? 'Esci da schermo intero' : 'Attiva schermo intero'}
                title={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#394D8F] bg-[#17224A] text-[#00E5FF] transition-colors hover:bg-[#202F63] shrink-0 sm:h-10 sm:w-10"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowChibiSheet(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#394D8F] bg-[#17224A] px-2.5 py-1 text-xs font-bold text-[#F6F8FF] transition-colors hover:bg-[#202F63] whitespace-nowrap shrink-0 sm:min-h-[40px] sm:gap-2 sm:px-3.5 sm:py-1.5"
            >
              <User className="h-4 w-4 text-[#FFB703]" />
              <span className="max-w-[90px] truncate sm:max-w-[110px]">
                {store.chibiProfile.name}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Top-Level Tab Content */}
      <main
        className={
          isFreeExploreTab
            ? 'relative flex-1 min-h-0 overflow-hidden'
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
            onOpenFreeExplore={() => {
              if (!userDismissedFullscreenRef.current) {
                void enterImmersiveLandscape();
              }
              switchTab('free_explore');
            }}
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
                onClick={() => {
                  if (tab.id === 'free_explore' && !userDismissedFullscreenRef.current) {
                    void enterImmersiveLandscape();
                  }
                  switchTab(tab.id);
                }}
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

      {showChibiSheet && (
        <ChibiCustomizerSheet
          profile={store.chibiProfile}
          onDismiss={() => setShowChibiSheet(false)}
          onSave={store.updateChibiProfile}
        />
      )}

      {renderLandscapeHint()}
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
