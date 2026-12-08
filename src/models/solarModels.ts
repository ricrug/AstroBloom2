export enum PlanetSurfaceStyle {
  SUN = 'SUN',
  MERCURY = 'MERCURY',
  VENUS = 'VENUS',
  EARTH = 'EARTH',
  MOON = 'MOON',
  MARS = 'MARS',
  JUPITER = 'JUPITER',
  SATURN = 'SATURN',
  URANUS = 'URANUS',
  NEPTUNE = 'NEPTUNE',
  PLUTO = 'PLUTO',
}

export enum ChibiExpression {
  HAPPY = 'HAPPY',
  AMAZED = 'AMAZED',
  THINKING = 'THINKING',
  CHEERING = 'CHEERING',
  ROCKET = 'ROCKET',
}

export enum HairStyle {
  CORTO = 'CORTO',
  RICCIO = 'RICCIO',
  LUNGO = 'LUNGO',
}

export const HAIR_STYLE_LABELS: Record<HairStyle, string> = {
  [HairStyle.CORTO]: 'Corto',
  [HairStyle.RICCIO]: 'Riccio',
  [HairStyle.LUNGO]: 'Lungo',
};

export interface ChibiProfile {
  name: string;
  hairStyle: HairStyle;
  hairColorIndex: number;
  skinToneIndex: number;
  suitColorIndex: number;
  hasGlasses: boolean;
}

export const DEFAULT_CHIBI_PROFILE: ChibiProfile = {
  name: 'SpaceBloom',
  hairStyle: HairStyle.CORTO,
  hairColorIndex: 0,
  skinToneIndex: 0,
  suitColorIndex: 0,
  hasGlasses: false,
};

export interface ComicPanel {
  badge: string;
  title: string;
  dialogue: string;
  expression: ChibiExpression;
}

export interface CelestialBody {
  id: string;
  name: string;
  nickname: string;
  category: string;
  orderIndex: number;
  diameterKm: number;
  earthSizeRatio: number;
  distanceFromSunLabel: string;
  dayLengthLabel: string;
  yearLengthLabel: string;
  yearLengthEarthYears: number;
  temperatureLabel: string;
  moonsCount: number;
  notableMoons: string[];
  gravityRatio: number;
  axialTiltDeg: number;
  orbitDistanceScene: number;
  orbitSpeedDegPerSec: number;
  sceneVisualRadius: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  atmosphereColor: string | null;
  hasRings?: boolean;
  ringColor?: string;
  surfaceStyle: PlanetSurfaceStyle;
  quickHook: string;
  sizeAnalogy: string;
  comicStories: ComicPanel[];
}

export enum CuriosityCategory {
  ALL = 'ALL',
  EXTREME_PLANETS = 'EXTREME_PLANETS',
  COSMIC_RECORDS = 'COSMIC_RECORDS',
  MOONS = 'MOONS',
  WEIRD_SPACE = 'WEIRD_SPACE',
  MYSTERIES = 'MYSTERIES',
}

export const CURIOSITY_CATEGORY_LABELS: Record<CuriosityCategory, string> = {
  [CuriosityCategory.ALL]: 'Tutte',
  [CuriosityCategory.EXTREME_PLANETS]: 'Pianeti Estremi',
  [CuriosityCategory.COSMIC_RECORDS]: 'Record del Cosmo',
  [CuriosityCategory.MOONS]: 'Sulle Lune',
  [CuriosityCategory.WEIRD_SPACE]: 'Bizzarrie Spaziali',
  [CuriosityCategory.MYSTERIES]: 'Misteri e Stelle',
};

export interface CuriosityItem {
  id: string;
  title: string;
  category: CuriosityCategory;
  badgeTag: string;
  summary: string;
  deepDive: string;
  chibiReaction: string;
  relatedPlanetId: string | null;
  accentColor: string;
}

export interface QuizQuestion {
  id: string;
  planetId: string | null;
  isTrueFalse?: boolean;
  question: string;
  options: string[];
  correctIndex: number;
  chibiRightComment: string;
  chibiWrongHint: string;
}

export interface SpaceBadge {
  id: string;
  title: string;
  description: string;
  accentColor: string;
}

export enum QuizMode {
  GALACTIC_CHALLENGE = 'GALACTIC_CHALLENGE',
  TRUE_OR_FALSE = 'TRUE_OR_FALSE',
  PLANET_SPECIAL = 'PLANET_SPECIAL',
}

export const QUIZ_MODE_INFO: Record<QuizMode, { title: string; subtitle: string }> = {
  [QuizMode.GALACTIC_CHALLENGE]: {
    title: 'Sfida Galattica',
    subtitle: '8 domande miste su tutto il Sistema Solare',
  },
  [QuizMode.TRUE_OR_FALSE]: {
    title: 'Vero o Falso Lampo',
    subtitle: 'Rispondi a raffica alle bizzarrie spaziali',
  },
  [QuizMode.PLANET_SPECIAL]: {
    title: 'Quiz sul Pianeta',
    subtitle: 'Domande mirate sul pianeta scelto',
  },
};

export interface QuizUiState {
  isPlaying: boolean;
  mode: QuizMode;
  targetPlanetName: string | null;
  questions: QuizQuestion[];
  currentIndex: number;
  selectedOptionIndex: number | null;
  score: number;
  currentStreak: number;
  maxStreak: number;
  isFinished: boolean;
}

export interface OfficialPhotoRecord {
  id: string;
  planetId: string;
  title: string;
  mission: string;
  agency: string;
  captureDate: string;
  imageUrl?: string;
  photoAsset?: string;
  caption: string;
  scientificTip: string;
  category: string;
  credit: string;
}

export type SurfaceArtifactKind =
  | 'rover'
  | 'drone'
  | 'lander'
  | 'probe'
  | 'reflector'
  | 'impactor'
  | 'artifact'
  | 'geology';

export interface SurfacePoi {
  id: string;
  planetId: string;
  name: string;
  poiType: string;
  posX: number;
  posZ: number;
  description: string;
  curiosityFact?: string;
  isHumanArtifact?: boolean;
  artifactKind?: SurfaceArtifactKind;
  missionYear?: string;
  associatedPhotoId?: string | null;
  xpValue?: number;
}

export interface SurfaceSample {
  id: string;
  planetId: string;
  name: string;
  mineralClass: string;
  posX: number;
  posZ: number;
  spectrometryFormula: string;
  scientificDiscovery: string;
  rarity: string;
  xpValue: number;
  associatedPhotoId?: string | null;
}

export interface PlanetEnvironmentConfig {
  planetId: string;
  planetName: string;
  gravityMs2: number;
  gravityRatio: number;
  avgTempCelsius: number;
  pressureAtm: number;
  atmosphereComposition: string;
  skyTopColor: string;
  skyHorizonColor: string;
  terrainPrimaryColor: string;
  terrainSecondaryColor: string;
  rockColor: string;
  sunScale: number;
  dustDensity: number;
  visibilityMeters: number;
  landscapeFeature: string;
  suitWarningText: string | null;
}
