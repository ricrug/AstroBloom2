import { CelestialBody } from '../models/solarModels';
import { getPlanetById } from './solarSystemData';

export interface OrbitVec3 {
  x: number;
  y: number;
  z: number;
}

export function vec3(x: number, y: number, z: number): OrbitVec3 {
  return { x, y, z };
}

export function vec3Add(a: OrbitVec3, b: OrbitVec3): OrbitVec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vec3Sub(a: OrbitVec3, b: OrbitVec3): OrbitVec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vec3Scale(v: OrbitVec3, s: number): OrbitVec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function vec3Dot(a: OrbitVec3, b: OrbitVec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vec3Cross(a: OrbitVec3, b: OrbitVec3): OrbitVec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function vec3Len(v: OrbitVec3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

export function vec3Norm(v: OrbitVec3): OrbitVec3 {
  const len = Math.max(vec3Len(v), 1e-5);
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function rotateAroundAxis(
  v: OrbitVec3,
  axis: OrbitVec3,
  angleRad: number
): OrbitVec3 {
  const u = vec3Norm(axis);
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const dot = vec3Dot(u, v);
  const cross = vec3Cross(u, v);
  return {
    x: v.x * cosA + cross.x * sinA + u.x * dot * (1 - cosA),
    y: v.y * cosA + cross.y * sinA + u.y * dot * (1 - cosA),
    z: v.z * cosA + cross.z * sinA + u.z * dot * (1 - cosA),
  };
}

export interface OrbitElements {
  inclinationDeg: number;
  eccentricity: number;
  ascendingNodeDeg: number;
  periapsisDeg: number;
  initialMeanAnomalyDeg: number;
}

const ELEMENTS_BY_ID: Record<string, OrbitElements> = {
  sun: { inclinationDeg: 0, eccentricity: 0, ascendingNodeDeg: 0, periapsisDeg: 0, initialMeanAnomalyDeg: 0 },
  mercury: { inclinationDeg: 7.0, eccentricity: 0.206, ascendingNodeDeg: 48, periapsisDeg: 29, initialMeanAnomalyDeg: 25 },
  venus: { inclinationDeg: 3.4, eccentricity: 0.007, ascendingNodeDeg: 76, periapsisDeg: 55, initialMeanAnomalyDeg: 110 },
  earth: { inclinationDeg: 0.0, eccentricity: 0.017, ascendingNodeDeg: 0, periapsisDeg: 102, initialMeanAnomalyDeg: 200 },
  moon: { inclinationDeg: 5.15, eccentricity: 0.055, ascendingNodeDeg: 125, periapsisDeg: 18, initialMeanAnomalyDeg: 40 },
  mars: { inclinationDeg: 1.85, eccentricity: 0.093, ascendingNodeDeg: 49, periapsisDeg: 286, initialMeanAnomalyDeg: 305 },
  jupiter: { inclinationDeg: 1.3, eccentricity: 0.049, ascendingNodeDeg: 100, periapsisDeg: 273, initialMeanAnomalyDeg: 55 },
  saturn: { inclinationDeg: 2.5, eccentricity: 0.057, ascendingNodeDeg: 113, periapsisDeg: 339, initialMeanAnomalyDeg: 165 },
  uranus: { inclinationDeg: 0.8, eccentricity: 0.046, ascendingNodeDeg: 74, periapsisDeg: 97, initialMeanAnomalyDeg: 255 },
  neptune: { inclinationDeg: 1.8, eccentricity: 0.009, ascendingNodeDeg: 131, periapsisDeg: 273, initialMeanAnomalyDeg: 340 },
  pluto: { inclinationDeg: 17.2, eccentricity: 0.249, ascendingNodeDeg: 110, periapsisDeg: 113, initialMeanAnomalyDeg: 80 },
};

export function elementsFor(planetId: string): OrbitElements {
  return (
    ELEMENTS_BY_ID[planetId] ?? {
      inclinationDeg: 0,
      eccentricity: 0,
      ascendingNodeDeg: 0,
      periapsisDeg: 0,
      initialMeanAnomalyDeg: 0,
    }
  );
}

const DEG_TO_RAD = Math.PI / 180;

export function orbitPointAtAngle(
  body: CelestialBody,
  anomalyDeg: number,
  inclinationVisualBoost = 1.45
): OrbitVec3 {
  if (body.orbitDistanceScene <= 0) return vec3(0, 0, 0);
  const el = elementsFor(body.id);
  const a = body.orbitDistanceScene;
  const e = Math.max(0, Math.min(0.45, el.eccentricity));

  const mRad = anomalyDeg * DEG_TO_RAD;
  const eccentricAnomaly = mRad + e * Math.sin(mRad);
  const r = a * (1 - e * Math.cos(eccentricAnomaly));

  const trueAnomaly = mRad + 2.0 * e * Math.sin(mRad);
  const arg = trueAnomaly + el.periapsisDeg * DEG_TO_RAD;
  const xOrb = r * Math.cos(arg);
  const zOrb = r * Math.sin(arg);

  const incRad = el.inclinationDeg * inclinationVisualBoost * DEG_TO_RAD;
  const yTilted = zOrb * Math.sin(incRad);
  const zTilted = zOrb * Math.cos(incRad);

  const nodeRad = el.ascendingNodeDeg * DEG_TO_RAD;
  const cosN = Math.cos(nodeRad);
  const sinN = Math.sin(nodeRad);
  const worldX = xOrb * cosN - zTilted * sinN;
  const worldZ = xOrb * sinN + zTilted * cosN;

  return vec3(worldX, yTilted, worldZ);
}

export function realOrbitSpeedDegPerSec(body: CelestialBody): number {
  if (body.id === 'sun' || body.orbitDistanceScene <= 0) return 0;
  return 360 / (Math.max(body.yearLengthEarthYears, 0.01) * 365.25 * 86400);
}

export function createInitialOrbitAngles(
  bodies: CelestialBody[],
  initialSimTimeSec: number
): Record<string, number> {
  const angles: Record<string, number> = {};
  for (const body of bodies) {
    const el = elementsFor(body.id);
    angles[body.id] = el.initialMeanAnomalyDeg + initialSimTimeSec * body.orbitSpeedDegPerSec;
  }
  return angles;
}

export function advanceOrbitAngles(
  angles: Record<string, number>,
  bodies: CelestialBody[],
  dtSec: number,
  mode: 'real' | 'sim',
  simMultiplier = 1.0
): void {
  for (const body of bodies) {
    if (body.id === 'sun' || body.orbitDistanceScene <= 0) continue;
    const degPerSec =
      mode === 'real'
        ? realOrbitSpeedDegPerSec(body)
        : body.orbitSpeedDegPerSec * simMultiplier;
    const prev = angles[body.id] ?? elementsFor(body.id).initialMeanAnomalyDeg;
    angles[body.id] = (prev + dtSec * degPerSec) % 360;
  }
}

export function bodyWorldPositionAtAngles(
  body: CelestialBody,
  angles: Record<string, number>,
  inclinationVisualBoost = 1.45
): OrbitVec3 {
  if (body.id === 'sun' || body.orbitDistanceScene <= 0) return vec3(0, 0, 0);
  const anomalyDeg = angles[body.id] ?? elementsFor(body.id).initialMeanAnomalyDeg;
  const localOffset = orbitPointAtAngle(body, anomalyDeg, inclinationVisualBoost);

  if (body.id === 'moon') {
    const earth = getPlanetById('earth');
    return vec3Add(
      bodyWorldPositionAtAngles(earth, angles, inclinationVisualBoost),
      localOffset
    );
  }
  return localOffset;
}

export function sampleOrbitLoopAtAngles(
  body: CelestialBody,
  angles: Record<string, number>,
  segments = 64,
  inclinationVisualBoost = 1.45
): OrbitVec3[] {
  if (body.orbitDistanceScene <= 0) return [];
  const center =
    body.id === 'moon'
      ? bodyWorldPositionAtAngles(getPlanetById('earth'), angles, inclinationVisualBoost)
      : vec3(0, 0, 0);

  const pts: OrbitVec3[] = [];
  for (let i = 0; i <= segments; i++) {
    const deg = (i / segments) * 360;
    pts.push(vec3Add(center, orbitPointAtAngle(body, deg, inclinationVisualBoost)));
  }
  return pts;
}

export function bodyWorldPosition(
  body: CelestialBody,
  simTimeSec: number,
  inclinationVisualBoost = 1.45,
  useRealisticSpeed = false,
  timeScaleMultiplier = 1.0
): OrbitVec3 {
  if (body.id === 'sun' || body.orbitDistanceScene <= 0) return vec3(0, 0, 0);
  const el = elementsFor(body.id);
  const speed = useRealisticSpeed
    ? realOrbitSpeedDegPerSec(body) * timeScaleMultiplier
    : body.orbitSpeedDegPerSec;
  const anomalyDeg = el.initialMeanAnomalyDeg + simTimeSec * speed;
  const localOffset = orbitPointAtAngle(body, anomalyDeg, inclinationVisualBoost);

  if (body.id === 'moon') {
    const earth = getPlanetById('earth');
    return vec3Add(
      bodyWorldPosition(earth, simTimeSec, inclinationVisualBoost, useRealisticSpeed, timeScaleMultiplier),
      localOffset
    );
  }
  return localOffset;
}

export function sampleOrbitLoop(
  body: CelestialBody,
  simTimeSec: number,
  segments = 64,
  inclinationVisualBoost = 1.45,
  useRealisticSpeed = false,
  timeScaleMultiplier = 1.0
): OrbitVec3[] {
  if (body.orbitDistanceScene <= 0) return [];
  const center =
    body.id === 'moon'
      ? bodyWorldPosition(
          getPlanetById('earth'),
          simTimeSec,
          inclinationVisualBoost,
          useRealisticSpeed,
          timeScaleMultiplier
        )
      : vec3(0, 0, 0);

  const pts: OrbitVec3[] = [];
  for (let i = 0; i <= segments; i++) {
    const deg = (i / segments) * 360;
    pts.push(vec3Add(center, orbitPointAtAngle(body, deg, inclinationVisualBoost)));
  }
  return pts;
}
