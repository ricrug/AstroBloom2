import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  FlaskConical,
  Globe,
  HelpCircle,
  Maximize2,
  Minimize2,
  Sparkles,
  User,
} from 'lucide-react';
import { ChibiCustomizerSheet } from './components/ChibiAvatar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  enableNativeFullscreen,
  enterFullscreen,
  isFullscreenActive,
  isFullscreenSupported,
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
  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());
  const fullscreenSupported = isFullscreenSupported();
  const userDismissedFullscreenRef = useRef(false);
  const prevFullscreenRef = useRef(false);

  const currentRoute = routeStack[routeStack.length - 1];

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

  useEffect(() => {
    document.documentElement.classList.add('dark');
    void syncStatusBarTheme('dark');
    void enableNativeFullscreen();
  }, []);

  useEffect(() => {
    return subscribeFullscreenChange((active) => {
      if (prevFullscreenRef.current && !active) {
        userDismissedFullscreenRef.current = true;
      }
      prevFullscreenRef.current = active;
      setIsFullscreen(active);
    });
  }, []);

  // Attiva lo schermo intero al primo gesto utente se lo splash è terminato automaticamente
  useEffect(() => {
    if (!fullscreenSupported || isFullscreen || userDismissedFullscreenRef.current) {
      return;
    }

    const requestOnFirstGesture = () => {
      if (userDismissedFullscreenRef.current || isFullscreenActive()) {
        return;
      }
      void enterFullscreen();
    };

    window.addEventListener('pointerdown', requestOnFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', requestOnFirstGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', requestOnFirstGesture);
      window.removeEventListener('keydown', requestOnFirstGesture);
    };
  }, [fullscreenSupported, isFullscreen, showSplash]);

  const handleToggleFullscreen = useCallback(async () => {
    if (isFullscreenActive()) {
      userDismissedFullscreenRef.current = true;
      await toggleFullscreen();
      return;
    }
    userDismissedFullscreenRef.current = false;
    await toggleFullscreen();
  }, []);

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

  const isTopLevelTab = currentRoute.type === 'tab';

  const openLanding = (planetId: string) => {
    if (planetId === 'earth' || planetId === 'sun') return;
    pushRoute({ type: 'landing_sim', planetId });
  };

  const openSurface = (planetId: string) => {
    if (planetId === 'earth') return;
    pushRoute({ type: 'surface_explore', planetId });
  };

  // Full-screen immersive routes (Simulators, Surface Explorer, Arcade)
  if (!isTopLevelTab) {
    return (
      <div className="min-h-screen bg-[#070B19] text-[#F6F8FF]">
        {currentRoute.type === 'planet_detail' && (
          <div className="pt-safe pb-safe">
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
            onStartSurfaceExploration={(targetId) =>
              pushRoute({ type: 'surface_explore', planetId: targetId })
            }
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
            onOpenAsteroidDodge={() => pushRoute({ type: 'asteroid_dodge' })}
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

        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070B19] text-[#F6F8FF]">
      {/* Adaptive 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#394D8F]/60 bg-[#0F1733]/92 pt-safe backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => switchTab('planets')}
            className="font-display text-lg font-bold tracking-tight text-[#F6F8FF] whitespace-nowrap shrink-0"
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

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />

            {fullscreenSupported && (
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                aria-label={isFullscreen ? 'Esci da schermo intero' : 'Attiva schermo intero'}
                title={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#394D8F] bg-[#17224A] text-[#00E5FF] transition-colors hover:bg-[#202F63] shrink-0"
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
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#394D8F] bg-[#17224A] px-3.5 py-1.5 text-xs font-bold text-[#F6F8FF] transition-colors hover:bg-[#202F63] whitespace-nowrap shrink-0"
            >
              <User className="h-4 w-4 text-[#FFB703]" />
              <span className="max-w-[110px] truncate">{store.chibiProfile.name}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Top-Level Tab Content */}
      <main
        className={
          currentRoute.tab === 'free_explore' ? 'pb-16 md:pb-0' : 'pb-24 md:pb-12'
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
            onOpenAsteroidDodge={() => pushRoute({ type: 'asteroid_dodge' })}
          />
        )}

        {currentRoute.tab === 'free_explore' && (
          <FreeExploreScreen
            chibiProfile={store.chibiProfile}
            onOpenPlanetDetail={(planetId) => pushRoute({ type: 'planet_detail', planetId })}
            onOpenLandingSimulator={openLanding}
            onOpenFirstPersonCockpit={() => pushRoute({ type: 'first_person_sim' })}
            onOpenAsteroidDodge={() => pushRoute({ type: 'asteroid_dodge' })}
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

      {/* Mobile Fixed Bottom Navigation Bar (matching Android 5-tab layout) */}
      <nav
        aria-label="Navigazione mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#394D8F]/70 bg-[#0F1733]/95 pb-safe backdrop-blur-md md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = currentRoute.tab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                  active ? 'text-[#FFB703]' : 'text-[#B7C3E8]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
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
