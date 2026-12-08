import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CELESTIAL_BODIES, QUIZ_QUESTIONS, getPlanetById } from '../data/solarSystemData';
import {
  ChibiProfile,
  DEFAULT_CHIBI_PROFILE,
  HairStyle,
  QuizMode,
  QuizUiState,
} from '../models/solarModels';

const STORAGE_KEY = 'astro_explorer_prefs_v1';

interface PersistedExplorerData {
  chibiProfile: ChibiProfile;
  exploredPlanetIds: string[];
  bestQuizScore: number;
  quizStarUnlocked: boolean;
  bestAsteroidDodgeScore: number;
  totalExplorationXp: number;
  discoveredPoiIds: string[];
  collectedSampleIds: string[];
}

const DEFAULT_PERSISTED: PersistedExplorerData = {
  chibiProfile: DEFAULT_CHIBI_PROFILE,
  exploredPlanetIds: [],
  bestQuizScore: 0,
  quizStarUnlocked: false,
  bestAsteroidDodgeScore: 0,
  totalExplorationXp: 0,
  discoveredPoiIds: [],
  collectedSampleIds: [],
};

function loadPersistedData(): PersistedExplorerData {
  if (typeof window === 'undefined') return DEFAULT_PERSISTED;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedExplorerData>;
    const rawHair = String(parsed.chibiProfile?.hairStyle ?? '');
    const validHair: HairStyle =
      rawHair === HairStyle.RICCIO
        ? HairStyle.RICCIO
        : rawHair === HairStyle.LUNGO || rawHair === 'CODINI'
          ? HairStyle.LUNGO
          : HairStyle.CORTO;
    return {
      chibiProfile: {
        name: parsed.chibiProfile?.name?.trim() || 'SpaceBloom',
        hairStyle: validHair,
        hairColorIndex: Math.max(0, Math.min(3, parsed.chibiProfile?.hairColorIndex ?? 0)),
        skinToneIndex: Math.max(0, Math.min(2, parsed.chibiProfile?.skinToneIndex ?? 0)),
        suitColorIndex: Math.max(0, Math.min(3, parsed.chibiProfile?.suitColorIndex ?? 0)),
        hasGlasses: Boolean(parsed.chibiProfile?.hasGlasses),
      },
      exploredPlanetIds: Array.isArray(parsed.exploredPlanetIds) ? parsed.exploredPlanetIds : [],
      bestQuizScore: typeof parsed.bestQuizScore === 'number' ? parsed.bestQuizScore : 0,
      quizStarUnlocked: Boolean(parsed.quizStarUnlocked),
      bestAsteroidDodgeScore:
        typeof parsed.bestAsteroidDodgeScore === 'number' ? parsed.bestAsteroidDodgeScore : 0,
      totalExplorationXp:
        typeof parsed.totalExplorationXp === 'number' ? parsed.totalExplorationXp : 0,
      discoveredPoiIds: Array.isArray(parsed.discoveredPoiIds) ? parsed.discoveredPoiIds : [],
      collectedSampleIds: Array.isArray(parsed.collectedSampleIds) ? parsed.collectedSampleIds : [],
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const INITIAL_QUIZ_STATE: QuizUiState = {
  isPlaying: false,
  mode: QuizMode.GALACTIC_CHALLENGE,
  targetPlanetName: null,
  questions: [],
  currentIndex: 0,
  selectedOptionIndex: null,
  score: 0,
  currentStreak: 0,
  maxStreak: 0,
  isFinished: false,
};

interface AstroContextValue {
  chibiProfile: ChibiProfile;
  exploredPlanetIds: Set<string>;
  bestQuizScore: number;
  bestAsteroidDodgeScore: number;
  totalExplorationXp: number;
  discoveredPoiIds: Set<string>;
  collectedSampleIds: Set<string>;
  unlockedBadgeIds: Set<string>;
  quizState: QuizUiState;
  userWeightKg: number;
  userAgeYears: number;
  updateChibiProfile: (profile: ChibiProfile) => void;
  markPlanetExplored: (planetId: string) => void;
  recordPoiDiscovered: (poiId: string, xp: number) => void;
  recordSampleCollected: (sampleId: string, xp: number) => void;
  saveAsteroidDodgeScore: (score: number) => void;
  setUserWeightKg: (weight: number) => void;
  setUserAgeYears: (age: number) => void;
  startGalacticQuiz: () => void;
  startTrueFalseQuiz: () => void;
  startPlanetQuiz: (planetId: string) => void;
  selectQuizAnswer: (optionIndex: number) => void;
  nextQuizQuestion: () => void;
  exitQuiz: () => void;
}

const AstroContext = createContext<AstroContextValue | null>(null);

export const AstroStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [persisted, setPersisted] = useState<PersistedExplorerData>(() => loadPersistedData());
  const [quizState, setQuizState] = useState<QuizUiState>(INITIAL_QUIZ_STATE);
  const [userWeightKg, setUserWeightKgState] = useState<number>(35);
  const [userAgeYears, setUserAgeYearsState] = useState<number>(10);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [persisted]);

  const exploredPlanetIds = useMemo(
    () => new Set(persisted.exploredPlanetIds),
    [persisted.exploredPlanetIds]
  );
  const discoveredPoiIds = useMemo(
    () => new Set(persisted.discoveredPoiIds),
    [persisted.discoveredPoiIds]
  );
  const collectedSampleIds = useMemo(
    () => new Set(persisted.collectedSampleIds),
    [persisted.collectedSampleIds]
  );

  const unlockedBadgeIds = useMemo(() => {
    const badges = new Set<string>();
    if (exploredPlanetIds.size > 0) badges.add('badge_first_planet');
    if (
      ['mercury', 'venus', 'earth', 'mars'].every((id) => exploredPlanetIds.has(id))
    ) {
      badges.add('badge_inner_system');
    }
    if (exploredPlanetIds.size >= CELESTIAL_BODIES.length) {
      badges.add('badge_all_planets');
    }
    if (persisted.quizStarUnlocked) {
      badges.add('badge_quiz_star');
    }
    return badges;
  }, [exploredPlanetIds, persisted.quizStarUnlocked]);

  const updateChibiProfile = useCallback((profile: ChibiProfile) => {
    setPersisted((prev) => ({
      ...prev,
      chibiProfile: {
        ...profile,
        name: profile.name.trim() || 'SpaceBloom',
      },
    }));
  }, []);

  const markPlanetExplored = useCallback((planetId: string) => {
    setPersisted((prev) => {
      if (prev.exploredPlanetIds.includes(planetId)) return prev;
      return { ...prev, exploredPlanetIds: [...prev.exploredPlanetIds, planetId] };
    });
  }, []);

  const recordPoiDiscovered = useCallback((poiId: string, xp: number) => {
    setPersisted((prev) => {
      if (prev.discoveredPoiIds.includes(poiId)) return prev;
      return {
        ...prev,
        discoveredPoiIds: [...prev.discoveredPoiIds, poiId],
        totalExplorationXp: prev.totalExplorationXp + xp,
      };
    });
  }, []);

  const recordSampleCollected = useCallback((sampleId: string, xp: number) => {
    setPersisted((prev) => {
      if (prev.collectedSampleIds.includes(sampleId)) return prev;
      return {
        ...prev,
        collectedSampleIds: [...prev.collectedSampleIds, sampleId],
        totalExplorationXp: prev.totalExplorationXp + xp,
      };
    });
  }, []);

  const saveAsteroidDodgeScore = useCallback((score: number) => {
    setPersisted((prev) => {
      if (score <= prev.bestAsteroidDodgeScore) return prev;
      return { ...prev, bestAsteroidDodgeScore: score };
    });
  }, []);

  const setUserWeightKg = useCallback((weight: number) => {
    setUserWeightKgState(Math.max(15, Math.min(120, weight)));
  }, []);

  const setUserAgeYears = useCallback((age: number) => {
    setUserAgeYearsState(Math.max(5, Math.min(99, age)));
  }, []);

  const startGalacticQuiz = useCallback(() => {
    setQuizState({
      ...INITIAL_QUIZ_STATE,
      isPlaying: true,
      mode: QuizMode.GALACTIC_CHALLENGE,
      questions: shuffleArray(QUIZ_QUESTIONS).slice(0, 8),
    });
  }, []);

  const startTrueFalseQuiz = useCallback(() => {
    const tf = shuffleArray(QUIZ_QUESTIONS.filter((q) => q.isTrueFalse));
    setQuizState({
      ...INITIAL_QUIZ_STATE,
      isPlaying: true,
      mode: QuizMode.TRUE_OR_FALSE,
      questions: tf,
    });
  }, []);

  const startPlanetQuiz = useCallback((planetId: string) => {
    const body = getPlanetById(planetId);
    const planetSpecific = QUIZ_QUESTIONS.filter((q) => q.planetId === planetId);
    const fillerCount = Math.max(0, 4 - planetSpecific.length);
    const filler = shuffleArray(QUIZ_QUESTIONS.filter((q) => q.planetId !== planetId)).slice(
      0,
      fillerCount
    );
    const combined =
      planetSpecific.length + filler.length > 0
        ? [...planetSpecific, ...filler]
        : QUIZ_QUESTIONS.slice(0, 4);
    setQuizState({
      ...INITIAL_QUIZ_STATE,
      isPlaying: true,
      mode: QuizMode.PLANET_SPECIAL,
      targetPlanetName: body.name,
      questions: combined,
    });
  }, []);

  const selectQuizAnswer = useCallback((optionIndex: number) => {
    setQuizState((current) => {
      if (current.selectedOptionIndex !== null || current.isFinished) return current;
      const question = current.questions[current.currentIndex];
      if (!question) return current;
      const isCorrect = optionIndex === question.correctIndex;
      const newScore = isCorrect ? current.score + 1 : current.score;
      const newStreak = isCorrect ? current.currentStreak + 1 : 0;
      return {
        ...current,
        selectedOptionIndex: optionIndex,
        score: newScore,
        currentStreak: newStreak,
        maxStreak: Math.max(current.maxStreak, newStreak),
      };
    });
  }, []);

  const nextQuizQuestion = useCallback(() => {
    setQuizState((current) => {
      if (current.currentIndex + 1 >= current.questions.length) {
        const finalScore = current.score;
        setPersisted((prev) => ({
          ...prev,
          bestQuizScore: Math.max(prev.bestQuizScore, finalScore),
          quizStarUnlocked: prev.quizStarUnlocked || finalScore >= 6,
        }));
        return { ...current, isFinished: true };
      }
      return {
        ...current,
        currentIndex: current.currentIndex + 1,
        selectedOptionIndex: null,
      };
    });
  }, []);

  const exitQuiz = useCallback(() => {
    setQuizState(INITIAL_QUIZ_STATE);
  }, []);

  const value: AstroContextValue = {
    chibiProfile: persisted.chibiProfile,
    exploredPlanetIds,
    bestQuizScore: persisted.bestQuizScore,
    bestAsteroidDodgeScore: persisted.bestAsteroidDodgeScore,
    totalExplorationXp: persisted.totalExplorationXp,
    discoveredPoiIds,
    collectedSampleIds,
    unlockedBadgeIds,
    quizState,
    userWeightKg,
    userAgeYears,
    updateChibiProfile,
    markPlanetExplored,
    recordPoiDiscovered,
    recordSampleCollected,
    saveAsteroidDodgeScore,
    setUserWeightKg,
    setUserAgeYears,
    startGalacticQuiz,
    startTrueFalseQuiz,
    startPlanetQuiz,
    selectQuizAnswer,
    nextQuizQuestion,
    exitQuiz,
  };

  return <AstroContext.Provider value={value}>{children}</AstroContext.Provider>;
};

export function useAstroStore(): AstroContextValue {
  const ctx = useContext(AstroContext);
  if (!ctx) {
    throw new Error('useAstroStore must be used inside AstroStoreProvider');
  }
  return ctx;
}
