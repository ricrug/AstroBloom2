import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CELESTIAL_BODIES,
  EYE_COLORS,
  HAIR_COLORS,
  QUIZ_QUESTIONS,
  SKIN_TONES,
  SUIT_COLORS,
  getPlanetById,
} from '../data/solarSystemData';
import {
  ChibiProfile,
  DEFAULT_CHIBI_PROFILE,
  GlassesStyle,
  HairStyle,
  HeadAccessory,
  QuizMode,
  QuizUiState,
  SuitPatch,
} from '../models/solarModels';

const STORAGE_KEY = 'astro_explorer_prefs_v1';
const PROFILE_SCHEMA_VERSION = 2;

interface PersistedExplorerData {
  profileSchemaVersion: number;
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
  profileSchemaVersion: PROFILE_SCHEMA_VERSION,
  chibiProfile: DEFAULT_CHIBI_PROFILE,
  exploredPlanetIds: [],
  bestQuizScore: 0,
  quizStarUnlocked: false,
  bestAsteroidDodgeScore: 0,
  totalExplorationXp: 0,
  discoveredPoiIds: [],
  collectedSampleIds: [],
};

const VALID_HAIR_STYLES = new Set<string>(Object.values(HairStyle));
const VALID_GLASSES_STYLES = new Set<string>(Object.values(GlassesStyle));
const VALID_ACCESSORIES = new Set<string>(Object.values(HeadAccessory));
const VALID_SUIT_PATCHES = new Set<string>(Object.values(SuitPatch));

function clampIndex(value: unknown, maxLen: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(maxLen - 1, Math.floor(value)));
}

function loadPersistedData(): PersistedExplorerData {
  if (typeof window === 'undefined') return DEFAULT_PERSISTED;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedExplorerData>;
    const rawProfile = parsed.chibiProfile as Partial<ChibiProfile> | undefined;
    const schemaVersion = typeof parsed.profileSchemaVersion === 'number' ? parsed.profileSchemaVersion : 1;

    let chibiProfile: ChibiProfile = DEFAULT_CHIBI_PROFILE;

    if (rawProfile) {
      const isUntouchedV1Default =
        schemaVersion < 2 &&
        (rawProfile.name?.trim() || 'SpaceBloom') === 'SpaceBloom' &&
        (rawProfile.hairStyle === HairStyle.CORTO || !rawProfile.hairStyle) &&
        (rawProfile.hairColorIndex ?? 0) === 0 &&
        (rawProfile.skinToneIndex ?? 0) === 0 &&
        (rawProfile.suitColorIndex ?? 0) === 0 &&
        !rawProfile.hasGlasses;

      if (!isUntouchedV1Default) {
        const rawHair = String(rawProfile.hairStyle ?? '');
        const validHair: HairStyle = VALID_HAIR_STYLES.has(rawHair)
          ? (rawHair as HairStyle)
          : DEFAULT_CHIBI_PROFILE.hairStyle;

        // Map v1 palette indices cleanly if upgrading a customized v1 profile
        const v1HairMap = [1, 2, 0, 4]; // Castano->1, Biondo->2, Rosso->0, Blu->4
        const v1SkinMap = [0, 2, 4]; // Chiaro->0, Ambrato->2, Scuro->4
        const v1SuitMap = [1, 0, 3, 4]; // Arancione->1, Blu/Celeste->0, Viola->3, Verde->4

        const hairColorIndex =
          schemaVersion < 2
            ? v1HairMap[clampIndex(rawProfile.hairColorIndex, v1HairMap.length, 0)]
            : clampIndex(rawProfile.hairColorIndex, HAIR_COLORS.length, DEFAULT_CHIBI_PROFILE.hairColorIndex);

        const skinToneIndex =
          schemaVersion < 2
            ? v1SkinMap[clampIndex(rawProfile.skinToneIndex, v1SkinMap.length, 0)]
            : clampIndex(rawProfile.skinToneIndex, SKIN_TONES.length, DEFAULT_CHIBI_PROFILE.skinToneIndex);

        const suitColorIndex =
          schemaVersion < 2
            ? v1SuitMap[clampIndex(rawProfile.suitColorIndex, v1SuitMap.length, 0)]
            : clampIndex(rawProfile.suitColorIndex, SUIT_COLORS.length, DEFAULT_CHIBI_PROFILE.suitColorIndex);

        const eyeColorIndex = clampIndex(
          rawProfile.eyeColorIndex,
          EYE_COLORS.length,
          DEFAULT_CHIBI_PROFILE.eyeColorIndex
        );

        const rawGlasses = String(rawProfile.glassesStyle ?? '');
        const glassesStyle: GlassesStyle = VALID_GLASSES_STYLES.has(rawGlasses)
          ? (rawGlasses as GlassesStyle)
          : rawProfile.hasGlasses
            ? GlassesStyle.ROUND
            : GlassesStyle.NONE;

        const rawAcc = String(rawProfile.accessory ?? '');
        const accessory: HeadAccessory = VALID_ACCESSORIES.has(rawAcc)
          ? (rawAcc as HeadAccessory)
          : DEFAULT_CHIBI_PROFILE.accessory;

        const rawPatch = String(rawProfile.suitPatch ?? '');
        const suitPatch: SuitPatch = VALID_SUIT_PATCHES.has(rawPatch)
          ? (rawPatch as SuitPatch)
          : DEFAULT_CHIBI_PROFILE.suitPatch;

        chibiProfile = {
          name: rawProfile.name?.trim() || 'SpaceBloom',
          hairStyle: validHair,
          hairColorIndex,
          skinToneIndex,
          suitColorIndex,
          eyeColorIndex,
          hasGlasses: glassesStyle !== GlassesStyle.NONE,
          glassesStyle,
          accessory,
          suitPatch,
          hasFreckles: Boolean(rawProfile.hasFreckles),
        };
      }
    }

    return {
      profileSchemaVersion: PROFILE_SCHEMA_VERSION,
      chibiProfile,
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
