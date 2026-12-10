import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Info,
  Orbit,
  Pause,
  PlaneLanding,
  Play,
  Rocket,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar';
import {
  OrbitVec3,
  advanceOrbitAngles,
  bodyWorldPositionAtAngles,
  createInitialOrbitAngles,
  sampleOrbitLoopAtAngles,
  vec3,
  vec3Add,
  vec3Dot,
  vec3Len,
  vec3Norm,
  vec3Scale,
  vec3Sub,
} from '../data/orbitalMechanics';
import { CELESTIAL_BODIES, getPlanetById } from '../data/solarSystemData';
import { CelestialBody, ChibiExpression, ChibiProfile } from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface FreeExploreScreenProps {
  chibiProfile: ChibiProfile;
  onOpenPlanetDetail: (planetId: string) => void;
  onOpenLandingSimulator: (planetId: string) => void;
  onOpenFirstPersonCockpit: () => void;
  onOpenAsteroidDodge: () => void;
}

interface ProjectedPlanet {
  body: CelestialBody;
  sx: number;
  sy: number;
  depth: number;
  radiusPx: number;
  worldPos: OrbitVec3;
}

const ORBITAL_INCLINATION_DEG: Record<string, string> = {
  sun: '0.0°',
  mercury: '7.0°',
  venus: '3.4°',
  earth: '0.0°',
  moon: '5.1°',
  mars: '1.85°',
  jupiter: '1.3°',
  saturn: '2.5°',
  uranus: '0.8°',
  neptune: '1.8°',
  pluto: '17.2°',
};

export const FreeExploreScreen: React.FC<FreeExploreScreenProps> = ({
  chibiProfile,
  onOpenPlanetDetail,
  onOpenLandingSimulator,
  onOpenFirstPersonCockpit,
  onOpenAsteroidDodge,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const joyRef = useRef<HTMLDivElement | null>(null);

  type OrbitSpeedPreset = 'real' | 'sim' | 'fast' | 'turbo';
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [followShip, setFollowShip] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('earth');
  const [paused, setPaused] = useState(false);
  const [orbitPreset, setOrbitPreset] = useState<OrbitSpeedPreset>('sim');
  const [showOrbits, setShowOrbits] = useState(true);
  const [nearestPlanetId, setNearestPlanetId] = useState<string>('earth');
  const [approachingPlanetId, setApproachingPlanetId] = useState<string | null>('earth');
  const [approachingDistKmK, setApproachingDistKmK] = useState<number>(28);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [padMode, setPadMode] = useState<'cloche' | 'dpad'>('cloche');

  // Place ship near Earth's initial position (Earth orbitDistanceScene = 152)
  const initialAngles = createInitialOrbitAngles(CELESTIAL_BODIES, 22);
  const initialEarth = bodyWorldPositionAtAngles(getPlanetById('earth'), initialAngles);
  const initialShipPos = vec3(initialEarth.x + 28, initialEarth.y + 12, initialEarth.z + 28);
  const initialShipDir = vec3Norm(vec3Sub(initialEarth, initialShipPos));

  const simRef = useRef({
    orbitAngles: initialAngles,
    beltTime: 22,
    camYaw: 0.58,
    camPitch: 0.56,
    camZoom: 1.0,
    camTarget: vec3(0, 0, 0),
    shipPos: initialShipPos,
    shipDir: initialShipDir,
    shipMoving: false,
    shipTrail: [] as OrbitVec3[],
    approachingId: 'earth' as string | null,
    approachingSurfaceDist: 28,
    joyX: 0,
    joyY: 0,
    joyPointerId: null as number | null,
    climbDir: 0,
    dragActive: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    projected: [] as ProjectedPlanet[],
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const pausedRef = useRef(paused);
  const orbitPresetRef = useRef(orbitPreset);
  const showOrbitsRef = useRef(showOrbits);
  const selectedIdRef = useRef(selectedId);
  const focusedIdRef = useRef(focusedId);
  const followShipRef = useRef(followShip);

  pausedRef.current = paused;
  orbitPresetRef.current = orbitPreset;
  showOrbitsRef.current = showOrbits;
  selectedIdRef.current = selectedId;
  focusedIdRef.current = focusedId;
  followShipRef.current = followShip;

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      keysRef.current[k] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();
    let nearestCheckAccum = 0;
    let trailAccum = 0;

    // Deep background stars with subtle color temperatures
    const stars = Array.from({ length: 190 }, (_, i) => ({
      x: ((i * 73 + 19) % 1000) / 1000,
      y: ((i * 197 + 43) % 1000) / 1000,
      r: 0.6 + (i % 3) * 0.55,
      a: 0.25 + (i % 5) * 0.14,
      tint: i % 7 === 0 ? '#BCE3FF' : i % 11 === 0 ? '#FFE7B3' : '#F6F8FF',
    }));

    // Main Asteroid Belt properly scaled between Mars (195) and Jupiter (258)
    const marsDist = getPlanetById('mars').orbitDistanceScene;
    const jupiterDist = getPlanetById('jupiter').orbitDistanceScene;
    const beltMin = marsDist + 14;
    const beltMax = jupiterDist - 14;
    const beltRocks = Array.from({ length: 340 }, (_, i) => {
      const frac = ((i * 37) % 100) / 100;
      const r = beltMin + frac * (beltMax - beltMin);
      return {
        radius: r,
        baseAngle: ((i * 137.5) % 360) * (Math.PI / 180),
        speed: 0.045 + (1 - frac) * 0.03,
        yOff: (((i * 29) % 100) / 100 - 0.5) * 14,
        size: 1.0 + (i % 3) * 0.65,
        shade: 135 + (i % 5) * 20,
      };
    });

    const project3D = (pt: OrbitVec3, w: number, h: number) => {
      const s = simRef.current;
      const rx = pt.x - s.camTarget.x;
      const ry = pt.y - s.camTarget.y;
      const rz = pt.z - s.camTarget.z;

      const cosY = Math.cos(s.camYaw);
      const sinY = Math.sin(s.camYaw);
      const x1 = rx * cosY - rz * sinY;
      const z1 = rx * sinY + rz * cosY;

      const cosP = Math.cos(s.camPitch);
      const sinP = Math.sin(s.camPitch);
      const y2 = ry * cosP - z1 * sinP;
      const z2 = ry * sinP + z1 * cosP;

      const camDist = 660 / s.camZoom;
      const depth = z2 + camDist;
      if (depth <= 12) return null;
      const focal = Math.min(w, h) * 0.92;
      const scale = focal / depth;
      return {
        sx: w * 0.5 + x1 * scale,
        sy: h * 0.5 - y2 * scale,
        depth,
        scale,
      };
    };

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const s = simRef.current;

      if (!pausedRef.current) {
        const preset = orbitPresetRef.current;
        if (preset === 'real') {
          advanceOrbitAngles(s.orbitAngles, CELESTIAL_BODIES, dt, 'real', 1);
          s.beltTime += dt / 2_016_000;
        } else {
          const mult = preset === 'turbo' ? 5 : preset === 'fast' ? 2.5 : 1;
          advanceOrbitAngles(s.orbitAngles, CELESTIAL_BODIES, dt, 'sim', mult);
          s.beltTime += dt * mult;
        }
      }

      // Keyboard / joystick ship steering across the full 550-unit Solar System
      const k = keysRef.current;
      const moveX =
        s.joyX + (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0);
      const moveZ =
        s.joyY + (k['s'] || k['arrowdown'] ? 1 : 0) - (k['w'] || k['arrowup'] ? 1 : 0);
      const moveY =
        s.climbDir + (k['q'] || k[' '] ? 1 : 0) - (k['e'] || k['shift'] ? 1 : 0);

      const isMoving = Math.abs(moveX) > 0.04 || Math.abs(moveZ) > 0.04 || Math.abs(moveY) > 0.04;
      s.shipMoving = isMoving;

      if (isMoving) {
        if (focusedIdRef.current !== null || !followShipRef.current) {
          focusedIdRef.current = null;
          followShipRef.current = true;
          setFocusedId(null);
          setFollowShip(true);
        }
        const speed = 155 * dt;
        const cosY = Math.cos(-s.camYaw);
        const sinY = Math.sin(-s.camYaw);
        const wx = moveX * cosY - moveZ * sinY;
        const wz = moveX * sinY + moveZ * cosY;
        const wy = moveY * 0.62;

        s.shipPos = vec3(
          Math.max(-560, Math.min(560, s.shipPos.x + wx * speed)),
          Math.max(-160, Math.min(160, s.shipPos.y + moveY * 95 * dt)),
          Math.max(-560, Math.min(560, s.shipPos.z + wz * speed))
        );

        // Smoothly orient the 3D spacecraft forward vector along its true 3D travel vector
        const desiredDir = vec3Norm(vec3(wx, wy, wz));
        const turnBlend = Math.min(1, dt * 11);
        s.shipDir = vec3Norm(
          vec3(
            s.shipDir.x + (desiredDir.x - s.shipDir.x) * turnBlend,
            s.shipDir.y + (desiredDir.y - s.shipDir.y) * turnBlend,
            s.shipDir.z + (desiredDir.z - s.shipDir.z) * turnBlend
          )
        );

        trailAccum += dt;
        if (trailAccum > 0.035) {
          trailAccum = 0;
          s.shipTrail.push({ ...s.shipPos });
          if (s.shipTrail.length > 30) s.shipTrail.shift();
        }
      }

      // Smoothly lerp camera focus target (focused planet, rocket, or Sun center)
      const desiredTarget = focusedIdRef.current
        ? bodyWorldPositionAtAngles(getPlanetById(focusedIdRef.current), s.orbitAngles)
        : followShipRef.current
          ? s.shipPos
          : vec3(0, 0, 0);
      const lerpFactor = Math.min(1, dt * 4.5);
      s.camTarget = vec3(
        s.camTarget.x + (desiredTarget.x - s.camTarget.x) * lerpFactor,
        s.camTarget.y + (desiredTarget.y - s.camTarget.y) * lerpFactor,
        s.camTarget.z + (desiredTarget.z - s.camTarget.z) * lerpFactor
      );

      // Compute nearest & approaching planet every frame for responsive highlighting
      let nearestId = 'earth';
      let nearestSurfaceDist = Infinity;
      let bestApproachId: string | null = null;
      let bestApproachScore = Infinity;
      let bestApproachDist = Infinity;

      for (const b of CELESTIAL_BODIES) {
        const p = bodyWorldPositionAtAngles(b, s.orbitAngles);
        const toPlanet = vec3Sub(p, s.shipPos);
        const centerDist = vec3Len(toPlanet);
        const surfaceDist = Math.max(0, centerDist - b.sceneVisualRadius);

        if (surfaceDist < nearestSurfaceDist) {
          nearestSurfaceDist = surfaceDist;
          nearestId = b.id;
        }

        // Consider a planet "approaching" if close (< 115 units) OR ahead of the ship (< 210 units)
        const align = centerDist > 0.1 ? vec3Dot(vec3Norm(toPlanet), s.shipDir) : 1;
        const inApproachZone =
          surfaceDist < 115 || (surfaceDist < 210 && align > 0.62);
        if (inApproachZone) {
          const score = surfaceDist - Math.max(0, align) * 42;
          if (score < bestApproachScore) {
            bestApproachScore = score;
            bestApproachId = b.id;
            bestApproachDist = surfaceDist;
          }
        }
      }

      s.approachingId = bestApproachId;
      s.approachingSurfaceDist = bestApproachId ? bestApproachDist : nearestSurfaceDist;

      nearestCheckAccum += dt;
      if (nearestCheckAccum > 0.12) {
        nearestCheckAccum = 0;
        setNearestPlanetId(nearestId);
        setApproachingPlanetId(bestApproachId);
        setApproachingDistKmK(Math.round(s.approachingSurfaceDist * 1150));
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(260, Math.round(rect.width));
        const h = Math.max(260, Math.round(rect.height));
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // 1. Deep space cosmic gradient
          const bg = ctx.createRadialGradient(
            w * 0.5,
            h * 0.48,
            16,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.78
          );
          bg.addColorStop(0, '#0F1A3D');
          bg.addColorStop(0.5, '#070C1F');
          bg.addColorStop(1, '#030610');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Subtle diagonal Milky Way glow
          ctx.save();
          ctx.translate(w * 0.5, h * 0.5);
          ctx.rotate(-0.34);
          const mw = ctx.createLinearGradient(0, -h * 0.25, 0, h * 0.25);
          mw.addColorStop(0, 'rgba(59, 130, 246, 0)');
          mw.addColorStop(0.5, 'rgba(99, 102, 241, 0.08)');
          mw.addColorStop(1, 'rgba(59, 130, 246, 0)');
          ctx.fillStyle = mw;
          ctx.fillRect(-w, -h * 0.24, w * 2, h * 0.48);
          ctx.restore();

          // 2. Stars
          for (const st of stars) {
            ctx.fillStyle = st.tint;
            ctx.globalAlpha = st.a;
            ctx.beginPath();
            ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // 3. Ecliptic reference rings scaled to 100..500
          ctx.strokeStyle = 'rgba(57, 77, 143, 0.14)';
          ctx.lineWidth = 1;
          for (let ring = 100; ring <= 500; ring += 100) {
            ctx.beginPath();
            let started = false;
            for (let i = 0; i <= 64; i++) {
              const ang = (i / 64) * Math.PI * 2;
              const p = project3D(vec3(Math.cos(ang) * ring, 0, Math.sin(ang) * ring), w, h);
              if (!p) {
                started = false;
                continue;
              }
              if (!started) {
                ctx.moveTo(p.sx, p.sy);
                started = true;
              } else {
                ctx.lineTo(p.sx, p.sy);
              }
            }
            ctx.stroke();
          }

          // 4. 3D Tilted Keplerian Orbits (approaching planet glows vivid emerald!)
          if (showOrbitsRef.current) {
            for (const body of CELESTIAL_BODIES) {
              if (body.orbitDistanceScene <= 0) continue;
              const loop = sampleOrbitLoopAtAngles(body, s.orbitAngles, 84);
              const isApproaching = body.id === s.approachingId;
              const isSelected = body.id === (focusedIdRef.current ?? selectedIdRef.current);
              ctx.beginPath();
              let started = false;
              for (const pt of loop) {
                const p = project3D(pt, w, h);
                if (!p) {
                  started = false;
                  continue;
                }
                if (!started) {
                  ctx.moveTo(p.sx, p.sy);
                  started = true;
                } else {
                  ctx.lineTo(p.sx, p.sy);
                }
              }
              ctx.strokeStyle = isApproaching
                ? 'rgba(44, 234, 163, 0.88)'
                : isSelected
                  ? 'rgba(0, 229, 255, 0.8)'
                  : body.id === 'pluto'
                    ? 'rgba(196, 181, 253, 0.34)'
                    : 'rgba(183, 195, 232, 0.24)';
              ctx.lineWidth = isApproaching ? 2.4 : isSelected ? 1.8 : 1;
              ctx.stroke();
            }
          }

          // 5. Main Asteroid Belt (340 3D orbiting rocks between Mars & Jupiter)
          for (const rock of beltRocks) {
            const ang = rock.baseAngle + s.beltTime * rock.speed;
            const p = project3D(
              vec3(Math.cos(ang) * rock.radius, rock.yOff, Math.sin(ang) * rock.radius),
              w,
              h
            );
            if (!p) continue;
            if (p.sx < -10 || p.sx > w + 10 || p.sy < -10 || p.sy > h + 10) continue;
            const alpha = Math.max(0.2, Math.min(0.8, 380 / p.depth));
            ctx.fillStyle = `rgba(${rock.shade}, ${rock.shade - 8}, ${rock.shade - 22}, ${alpha})`;
            ctx.fillRect(p.sx, p.sy, rock.size, rock.size);
          }

          // 6. Project Sun & Planets and sort back-to-front
          const sunProj = project3D(vec3(0, 0, 0), w, h);
          const shipProj = project3D(s.shipPos, w, h);
          const projected: ProjectedPlanet[] = [];
          for (const body of CELESTIAL_BODIES) {
            const worldPos = bodyWorldPositionAtAngles(body, s.orbitAngles);
            const p = project3D(worldPos, w, h);
            if (!p) continue;
            const rPx = Math.max(
              body.id === 'sun' ? 18 : body.id === 'moon' ? 4 : 6,
              Math.min(body.id === 'sun' ? 74 : 52, body.sceneVisualRadius * p.scale * 0.65)
            );
            projected.push({ body, sx: p.sx, sy: p.sy, depth: p.depth, radiusPx: rPx, worldPos });
          }

          projected.sort((a, b) => b.depth - a.depth);
          s.projected = projected;

          // Draw dotted emerald guidance vector from rocket to approaching planet
          if (shipProj && s.approachingId) {
            const approachItem = projected.find((item) => item.body.id === s.approachingId);
            if (approachItem) {
              const pulseAlpha = 0.55 + Math.sin(now * 0.008) * 0.25;
              ctx.save();
              ctx.strokeStyle = `rgba(44, 234, 163, ${pulseAlpha})`;
              ctx.lineWidth = 1.8;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              ctx.moveTo(shipProj.sx, shipProj.sy);
              ctx.lineTo(approachItem.sx, approachItem.sy);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }
          }

          for (const item of projected) {
            const { body, sx, sy, radiusPx } = item;
            const isApproaching = body.id === s.approachingId;
            const isSel = body.id === (focusedIdRef.current ?? selectedIdRef.current);

            if (
              sx + radiusPx * 3.5 < 0 ||
              sx - radiusPx * 3.5 > w ||
              sy + radiusPx * 3.5 < 0 ||
              sy - radiusPx * 3.5 > h
            ) {
              continue;
            }

            // Pulsing Emerald Approach Beacon Halo behind approaching planet
            if (isApproaching) {
              const pulse = 1 + Math.sin(now * 0.007) * 0.14;
              const aura = ctx.createRadialGradient(
                sx,
                sy,
                radiusPx * 0.8,
                sx,
                sy,
                (radiusPx + 24) * pulse
              );
              aura.addColorStop(0, 'rgba(44, 234, 163, 0.42)');
              aura.addColorStop(0.55, 'rgba(0, 229, 255, 0.16)');
              aura.addColorStop(1, 'rgba(44, 234, 163, 0)');
              ctx.fillStyle = aura;
              ctx.beginPath();
              ctx.arc(sx, sy, (radiusPx + 24) * pulse, 0, Math.PI * 2);
              ctx.fill();
            }

            // Sun multi-layered corona
            if (body.id === 'sun') {
              const pulse = 1 + Math.sin(now * 0.0028) * 0.06;
              const corona = ctx.createRadialGradient(
                sx,
                sy,
                radiusPx * 0.35,
                sx,
                sy,
                radiusPx * 2.7 * pulse
              );
              corona.addColorStop(0, 'rgba(255, 250, 210, 0.98)');
              corona.addColorStop(0.28, 'rgba(255, 198, 51, 0.65)');
              corona.addColorStop(0.58, 'rgba(251, 133, 0, 0.22)');
              corona.addColorStop(1, 'rgba(251, 133, 0, 0)');
              ctx.fillStyle = corona;
              ctx.beginPath();
              ctx.arc(sx, sy, radiusPx * 2.7 * pulse, 0, Math.PI * 2);
              ctx.fill();
            }

            // Back half of planetary rings
            if (body.hasRings) {
              ctx.save();
              ctx.translate(sx, sy);
              ctx.rotate(body.id === 'uranus' ? 1.2 : 0.34);
              ctx.strokeStyle = body.ringColor || '#E5C687';
              ctx.lineWidth = Math.max(2.2, radiusPx * 0.28);
              ctx.globalAlpha = 0.68;
              ctx.beginPath();
              ctx.ellipse(0, 0, radiusPx * 2.05, radiusPx * 0.55, 0, Math.PI, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Directional sunlight vector from Sun screen position
            let lightDx = -0.35;
            let lightDy = -0.35;
            if (sunProj && body.id !== 'sun') {
              const dx = sunProj.sx - sx;
              const dy = sunProj.sy - sy;
              const dist = Math.hypot(dx, dy) || 1;
              lightDx = (dx / dist) * 0.42;
              lightDy = (dy / dist) * 0.42;
            }

            // Atmospheric halo glow
            if (body.id === 'earth' || body.id === 'venus' || body.id === 'neptune' || body.id === 'mars') {
              const halo = ctx.createRadialGradient(sx, sy, radiusPx * 0.8, sx, sy, radiusPx * 1.45);
              halo.addColorStop(0, `${body.accentColor}44`);
              halo.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = halo;
              ctx.beginPath();
              ctx.arc(sx, sy, radiusPx * 1.45, 0, Math.PI * 2);
              ctx.fill();
            }

            // Planet sphere shaded toward Sun
            const sphereGrad = ctx.createRadialGradient(
              sx + lightDx * radiusPx,
              sy + lightDy * radiusPx,
              radiusPx * 0.08,
              sx,
              sy,
              radiusPx
            );
            sphereGrad.addColorStop(0, body.id === 'sun' ? '#FFFCE1' : body.accentColor);
            sphereGrad.addColorStop(0.58, body.primaryColor);
            sphereGrad.addColorStop(1, body.id === 'sun' ? '#FB8500' : '#090D1F');
            ctx.fillStyle = sphereGrad;
            ctx.beginPath();
            ctx.arc(sx, sy, radiusPx, 0, Math.PI * 2);
            ctx.fill();

            // Front half of planetary rings
            if (body.hasRings) {
              ctx.save();
              ctx.translate(sx, sy);
              ctx.rotate(body.id === 'uranus' ? 1.2 : 0.34);
              ctx.strokeStyle = body.ringColor || '#E5C687';
              ctx.lineWidth = Math.max(2.2, radiusPx * 0.28);
              ctx.globalAlpha = 0.85;
              ctx.beginPath();
              ctx.ellipse(0, 0, radiusPx * 2.05, radiusPx * 0.55, 0, 0, Math.PI);
              ctx.stroke();
              ctx.restore();
            }

            // Approaching Target Lock Ring + Rotating Corner Brackets
            if (isApproaching) {
              const lockR = radiusPx + 10 + Math.sin(now * 0.008) * 2.5;
              ctx.save();
              ctx.translate(sx, sy);
              ctx.strokeStyle = '#2CEAA3';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(0, 0, lockR, 0, Math.PI * 2);
              ctx.stroke();

              // 4 Rotating Aerospace Lock Arcs
              ctx.rotate(now * 0.0014);
              ctx.strokeStyle = '#FFB703';
              ctx.lineWidth = 2.4;
              const outerR = lockR + 6;
              for (let q = 0; q < 4; q++) {
                const startA = q * (Math.PI / 2) - 0.32;
                const endA = q * (Math.PI / 2) + 0.32;
                ctx.beginPath();
                ctx.arc(0, 0, outerR, startA, endA);
                ctx.stroke();
              }
              ctx.restore();
            } else if (isSel) {
              ctx.strokeStyle = '#00E5FF';
              ctx.lineWidth = 1.8;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.arc(sx, sy, radiusPx + 6, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }

            // Planet label (vivid highlight badge when approaching!)
            if (isApproaching) {
              const tagText = `★ ${body.name.toUpperCase()} · VICINO`;
              ctx.font = '700 11px "Space Mono", monospace';
              const tw = ctx.measureText(tagText).width + 16;
              const ty = sy + radiusPx + 20;
              ctx.fillStyle = 'rgba(7, 11, 25, 0.9)';
              ctx.strokeStyle = '#2CEAA3';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.roundRect(sx - tw / 2, ty - 11, tw, 20, 8);
              ctx.fill();
              ctx.stroke();
              ctx.textAlign = 'center';
              ctx.fillStyle = '#2CEAA3';
              ctx.fillText(tagText, sx, ty + 3);
            } else {
              ctx.font = isSel ? '700 12px "Nunito", sans-serif' : '600 10.5px "Nunito", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = isSel ? '#00E5FF' : '#E2E8F0';
              ctx.fillText(body.name, sx, sy + radiusPx + 14);
            }
          }

          // 7. Explorer Rocket Thruster Trail
          if (s.shipTrail.length > 2) {
            for (let i = 1; i < s.shipTrail.length; i++) {
              const p0 = project3D(s.shipTrail[i - 1], w, h);
              const p1 = project3D(s.shipTrail[i], w, h);
              if (!p0 || !p1) continue;
              const frac = i / s.shipTrail.length;
              ctx.strokeStyle = `rgba(0, 229, 255, ${frac * 0.72})`;
              ctx.lineWidth = 1.2 + frac * 2.4;
              ctx.beginPath();
              ctx.moveTo(p0.sx, p0.sy);
              ctx.lineTo(p1.sx, p1.sy);
              ctx.stroke();
            }
          }

          // 8. 3D Explorer Rocket — oriented accurately along true projected 3D heading!
          if (shipProj) {
            const noseWorld = vec3Add(s.shipPos, vec3Scale(s.shipDir, 22));
            const noseProj = project3D(noseWorld, w, h);
            const screenAngle = noseProj
              ? Math.atan2(noseProj.sy - shipProj.sy, noseProj.sx - shipProj.sx) + Math.PI / 2
              : 0;

            ctx.save();
            ctx.translate(shipProj.sx, shipProj.sy);
            ctx.rotate(screenAngle);

            // Animated Ion Thruster Plume behind tail
            const flameLen = s.shipMoving ? 10 + Math.random() * 7 : 4.5;
            const jetGrad = ctx.createLinearGradient(0, 9, 0, 10 + flameLen);
            jetGrad.addColorStop(0, '#FFFFFF');
            jetGrad.addColorStop(0.45, '#00E5FF');
            jetGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
            ctx.fillStyle = jetGrad;
            ctx.beginPath();
            ctx.moveTo(-4.5, 9);
            ctx.lineTo(4.5, 9);
            ctx.lineTo(0, 11 + flameLen);
            ctx.closePath();
            ctx.fill();

            // Rocket Wings & Nose Fuselage (nose at (0, -16))
            ctx.fillStyle = '#FFB703';
            ctx.strokeStyle = '#121629';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, -16);
            ctx.lineTo(10, 10);
            ctx.lineTo(0, 6);
            ctx.lineTo(-10, 10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Nose Tip Accent & Cockpit Window
            ctx.fillStyle = '#FF4D8D';
            ctx.beginPath();
            ctx.moveTo(0, -16);
            ctx.lineTo(3.5, -7);
            ctx.lineTo(-3.5, -7);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#00E5FF';
            ctx.beginPath();
            ctx.arc(0, -1, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.restore();
        }
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    simRef.current.dragActive = true;
    simRef.current.dragMoved = false;
    simRef.current.lastX = e.clientX;
    simRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.dragActive) return;
    const dx = e.clientX - simRef.current.lastX;
    const dy = e.clientY - simRef.current.lastY;
    if (Math.hypot(dx, dy) > 3) simRef.current.dragMoved = true;
    simRef.current.lastX = e.clientX;
    simRef.current.lastY = e.clientY;
    simRef.current.camYaw += dx * 0.008;
    simRef.current.camPitch = Math.max(0.08, Math.min(1.42, simRef.current.camPitch + dy * 0.007));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasTap = !simRef.current.dragMoved;
    simRef.current.dragActive = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (wasTap) {
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hit = [...simRef.current.projected]
        .reverse()
        .find((item) => Math.hypot(item.sx - px, item.sy - py) <= Math.max(24, item.radiusPx + 12));
      if (hit) {
        focusPlanet(hit.body);
      }
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    simRef.current.camZoom = Math.max(0.45, Math.min(6.5, simRef.current.camZoom * factor));
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const nx = (dx * scale) / maxR;
    const ny = (dy * scale) / maxR;
    simRef.current.joyX = nx;
    simRef.current.joyY = ny;
    setJoyKnob({ x: nx * maxR, y: ny * maxR });
  };

  const resetJoystick = () => {
    simRef.current.joyX = 0;
    simRef.current.joyY = 0;
    simRef.current.joyPointerId = null;
    setJoyActive(false);
    setJoyKnob({ x: 0, y: 0 });
  };

  const focusPlanet = (body: CelestialBody) => {
    void triggerHaptic('light');
    setSelectedId(body.id);
    setFocusedId(body.id);
    setFollowShip(false);
    const pos = bodyWorldPositionAtAngles(body, simRef.current.orbitAngles);
    const offset = body.sceneVisualRadius * 1.9 + 14;
    const nextPos = vec3(pos.x + offset, pos.y + 10, pos.z + offset);
    simRef.current.shipPos = nextPos;
    simRef.current.shipDir = vec3Norm(vec3Sub(pos, nextPos));
    simRef.current.shipTrail = [];
    simRef.current.camZoom = body.id === 'sun' ? 1.6 : body.id === 'moon' ? 4.8 : 2.8;
  };

  const resetSystemView = () => {
    setFocusedId(null);
    setFollowShip(false);
    simRef.current.camYaw = 0.58;
    simRef.current.camPitch = 0.56;
    simRef.current.camZoom = 1.0;
  };

  const activeBody = getPlanetById(approachingPlanetId ?? focusedId ?? nearestPlanetId ?? selectedId);
  const isApproachingActive = approachingPlanetId === activeBody.id;
  const canLand = activeBody.id !== 'sun' && activeBody.id !== 'earth';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#030610] select-none">
      {/* Edge-to-Edge 3D Solar System Orrery Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onWheel={handleCanvasWheel}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />

      {/* TOP FLOATING HUD OVERLAY */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-1 p-1.5 px-safe sm:gap-2 sm:p-3 [@media(max-height:500px)]:gap-1 [@media(max-height:500px)]:p-1.5">
        {/* Row 1: Scrollable Planet Focus Chips */}
        <div className="pointer-events-auto flex gap-1 overflow-x-auto pb-0.5 no-scrollbar sm:gap-1.5">
          {CELESTIAL_BODIES.map((b) => {
            const isApproach = b.id === approachingPlanetId;
            const active = b.id === (focusedId ?? selectedId);
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => focusPlanet(b)}
                className={`inline-flex min-h-[26px] shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap transition-colors sm:min-h-[34px] sm:gap-1.5 sm:px-3 sm:py-1 sm:text-xs [@media(max-height:500px)]:min-h-[24px] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px] ${
                  isApproach
                    ? 'border-[#2CEAA3] bg-[#2CEAA3] text-[#070B19] shadow-[0_0_14px_rgba(44,234,163,0.45)]'
                    : active
                      ? 'border-[#FFB703] bg-[#FFB703] text-[#121629]'
                      : 'border-[#394D8F]/80 bg-[#070B19]/82 text-[#F6F8FF] hover:bg-[#17224A]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full sm:h-2.5 sm:w-2.5"
                  style={{ backgroundColor: isApproach ? '#070B19' : b.primaryColor }}
                />
                <span>{b.name}</span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Single-line scrollable Controls Strip (Left) + Cockpit / Asteroid CTAs (Right) */}
        <div className="pointer-events-auto flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Riprendi orbite' : 'Metti in pausa'}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#394D8F] bg-[#070B19]/84 text-[#F6F8FF] hover:bg-[#17224A] sm:h-9 sm:w-9 sm:rounded-xl [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7"
            >
              {paused ? <Play className="h-3 w-3 text-[#2CEAA3] sm:h-4 sm:w-4" /> : <Pause className="h-3 w-3 text-[#FFB703] sm:h-4 sm:w-4" />}
            </button>
            <div
              role="group"
              aria-label="Velocità orbite"
              className="inline-flex h-7 shrink-0 items-center rounded-lg border border-[#394D8F] bg-[#070B19]/88 p-0.5 font-mono text-[9px] font-bold sm:h-9 sm:rounded-xl sm:text-[11px] [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:text-[9px]"
            >
              {(
                [
                  { id: 'real', short: '1×', full: '1× Reale', title: 'Velocità orbitale reale (1×)' },
                  { id: 'sim', short: 'Sim', full: 'Sim', title: 'Velocità simulata predefinita' },
                  { id: 'fast', short: '2.5×', full: '2.5×', title: 'Simulazione veloce (2.5×)' },
                  { id: 'turbo', short: '5×', full: '5×', title: 'Simulazione turbo (5×)' },
                ] as const
              ).map((opt) => {
                const active = orbitPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.title}
                    onClick={() => {
                      void triggerHaptic('light');
                      setOrbitPreset(opt.id);
                      if (paused) setPaused(false);
                    }}
                    className={`h-full rounded-md px-1.5 transition-colors whitespace-nowrap sm:rounded-lg sm:px-2 ${
                      active
                        ? opt.id === 'real'
                          ? 'bg-[#2CEAA3] text-[#070B19]'
                          : 'bg-[#FFB703] text-[#121629]'
                        : 'text-[#B7C3E8] hover:text-white'
                    }`}
                  >
                    <span className="md:hidden">{opt.short}</span>
                    <span className="hidden md:inline">{opt.full}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowOrbits((v) => !v)}
              aria-label="Mostra o nascondi orbite"
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 text-[10px] font-bold sm:h-9 sm:rounded-xl sm:px-2.5 sm:text-xs [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:px-1.5 ${
                showOrbits
                  ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                  : 'border-[#394D8F] bg-[#070B19]/84 text-[#B7C3E8]'
              }`}
            >
              <Orbit className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Orbite</span>
            </button>
            <button
              type="button"
              onClick={resetSystemView}
              aria-label="Vista sistema solare"
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[#394D8F] bg-[#070B19]/84 px-1.5 text-[10px] font-bold text-[#F6F8FF] hover:bg-[#17224A] sm:h-9 sm:rounded-xl sm:px-2.5 sm:text-xs [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:px-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#B7C3E8]" />
              <span className="hidden md:inline">Sistema</span>
            </button>
            <button
              type="button"
              onClick={() => {
                simRef.current.camZoom = Math.max(0.45, simRef.current.camZoom * 0.8);
              }}
              aria-label="Zoom indietro"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#394D8F] bg-[#070B19]/84 text-[#F6F8FF] hover:bg-[#17224A] sm:h-9 sm:w-9 sm:rounded-xl [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7"
            >
              <ZoomOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                simRef.current.camZoom = Math.min(6.5, simRef.current.camZoom * 1.25);
              }}
              aria-label="Zoom avanti"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#394D8F] bg-[#070B19]/84 text-[#F6F8FF] hover:bg-[#17224A] sm:h-9 sm:w-9 sm:rounded-xl [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7"
            >
              <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('medium');
                onOpenFirstPersonCockpit();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#00E5FF] px-2 text-[10px] font-bold text-[#070B19] shadow-lg hover:bg-[#49eeff] whitespace-nowrap sm:h-9 sm:gap-1.5 sm:rounded-xl sm:px-3.5 sm:text-xs [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px]"
            >
              <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="md:hidden">Cabina</span>
              <span className="hidden md:inline">Cabina 1ª Persona</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('medium');
                onOpenAsteroidDodge();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#FF4D8D] px-2 text-[10px] font-bold text-white shadow-lg hover:bg-[#ff669d] whitespace-nowrap sm:h-9 sm:gap-1.5 sm:rounded-xl sm:px-3.5 sm:text-xs [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px]"
            >
              <Rocket className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="md:hidden">Asteroidi</span>
              <span className="hidden md:inline">Scansa Asteroidi</span>
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM HUD ROW: Non-Overlapping Proximity Card (Left) + 3D Flight Pad (Right) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-1.5 px-2 pb-2 px-safe sm:gap-4 sm:px-4 sm:pb-4 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:pb-1.5">
        {/* BOTTOM-LEFT: SpaceBloom Cream Proximity Card */}
        <div className="pointer-events-auto min-w-0 flex-1 max-w-[186px] sm:max-w-[290px] [@media(max-height:500px)]:max-w-[205px]">
          <div
            className={`rounded-2xl border-2 bg-[#FFF9E8]/96 p-1.5 text-[#121629] shadow-2xl transition-colors sm:rounded-3xl sm:p-3 [@media(max-height:500px)]:p-1.5 ${
              isApproachingActive
                ? 'border-[#2CEAA3] shadow-[0_0_24px_rgba(44,234,163,0.35)]'
                : 'border-[#FFB703]'
            }`}
          >
            <div className="flex items-start gap-2 sm:gap-2.5">
              <div className="hidden shrink-0 md:block [@media(max-height:500px)]:hidden">
                <ChibiAvatar
                  profile={chibiProfile}
                  expression={isApproachingActive ? ChibiExpression.AMAZED : ChibiExpression.ROCKET}
                  size={40}
                  showBadge={false}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate font-mono text-[8px] font-bold uppercase tracking-wider sm:text-[10px] [@media(max-height:500px)]:text-[8px] ${
                    isApproachingActive ? 'text-[#059669]' : 'text-[#B45309]'
                  }`}
                >
                  {isApproachingActive
                    ? `★ ${approachingDistKmK.toLocaleString('it-IT')} mila km`
                    : `Vicino · ${activeBody.category}`}
                </p>
                <h2 className="truncate font-display text-xs font-bold leading-tight text-[#121629] sm:text-base [@media(max-height:500px)]:text-xs">
                  {activeBody.name}
                </h2>
                <p className="hidden font-mono text-[11px] text-[#334155] md:block [@media(max-height:500px)]:hidden">
                  Inclinazione eclittica: {ORBITAL_INCLINATION_DEG[activeBody.id] ?? '1.5°'}
                </p>
              </div>
            </div>

            <div className="mt-1.5 flex items-center gap-1 sm:mt-2.5 sm:gap-2 [@media(max-height:500px)]:mt-1">
              <button
                type="button"
                onClick={() => onOpenPlanetDetail(activeBody.id)}
                className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#121629]/20 bg-[#121629] px-1.5 py-0.5 text-[10px] font-bold text-[#FFF9E8] hover:bg-[#1e2544] sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-xs [@media(max-height:500px)]:min-h-[26px] [@media(max-height:500px)]:text-[10px]"
              >
                <Info className="h-3 w-3 shrink-0 text-[#FFB703] sm:h-3.5 sm:w-3.5" />
                <span>Scheda</span>
              </button>
              {canLand && (
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('medium');
                    onOpenLandingSimulator(activeBody.id);
                  }}
                  className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#2CEAA3] px-1.5 py-0.5 text-[10px] font-bold text-[#121629] hover:bg-[#49f0b2] sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-xs [@media(max-height:500px)]:min-h-[26px] [@media(max-height:500px)]:text-[10px]"
                >
                  <PlaneLanding className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span>Atterra!</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Floating 3D Flight Pad (CLOCHE / D-PAD) + Altitude Buttons */}
        <div className="pointer-events-auto flex shrink-0 items-end gap-1 sm:gap-2">
          <div className="flex flex-col gap-1 sm:gap-1.5">
            <button
              type="button"
              aria-label="Sali sopra l'eclittica"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                simRef.current.climbDir = 1;
              }}
              onPointerUp={() => {
                simRef.current.climbDir = 0;
              }}
              onPointerCancel={() => {
                simRef.current.climbDir = 0;
              }}
              onLostPointerCapture={() => {
                simRef.current.climbDir = 0;
              }}
              className="flex h-7 w-7 touch-none items-center justify-center rounded-lg border border-[#394D8F] bg-[#070B19]/88 text-[#00E5FF] active:bg-[#00E5FF] active:text-[#070B19] sm:h-10 sm:w-10 sm:rounded-xl [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7"
            >
              <ArrowUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              aria-label="Scendi sotto l'eclittica"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                simRef.current.climbDir = -1;
              }}
              onPointerUp={() => {
                simRef.current.climbDir = 0;
              }}
              onPointerCancel={() => {
                simRef.current.climbDir = 0;
              }}
              onLostPointerCapture={() => {
                simRef.current.climbDir = 0;
              }}
              className="flex h-7 w-7 touch-none items-center justify-center rounded-lg border border-[#394D8F] bg-[#070B19]/88 text-[#00E5FF] active:bg-[#00E5FF] active:text-[#070B19] sm:h-10 sm:w-10 sm:rounded-xl [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7"
            >
              <ArrowDown className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-0.5 sm:gap-1">
            <div className="inline-flex rounded-md border border-[#394D8F] bg-[#070B19]/90 p-0.5 font-mono text-[8px] font-bold sm:rounded-lg sm:text-[9px]">
              <button
                type="button"
                onClick={() => {
                  resetJoystick();
                  setPadMode('cloche');
                }}
                className={`rounded px-1.5 py-0.5 transition-colors ${
                  padMode === 'cloche' ? 'bg-[#FFB703] text-[#070B19]' : 'text-[#B7C3E8]'
                }`}
              >
                PAD
              </button>
              <button
                type="button"
                onClick={() => {
                  resetJoystick();
                  setPadMode('dpad');
                }}
                className={`rounded px-1.5 py-0.5 transition-colors ${
                  padMode === 'dpad' ? 'bg-[#FFB703] text-[#070B19]' : 'text-[#B7C3E8]'
                }`}
              >
                CROCE
              </button>
            </div>

            {padMode === 'cloche' ? (
              <div
                ref={joyRef}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  simRef.current.joyPointerId = e.pointerId;
                  setJoyActive(true);
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateJoystick(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (simRef.current.joyPointerId === e.pointerId) {
                    updateJoystick(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={(e) => {
                  if (simRef.current.joyPointerId === e.pointerId) {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    resetJoystick();
                  }
                }}
                onPointerCancel={(e) => {
                  if (simRef.current.joyPointerId === e.pointerId) {
                    resetJoystick();
                  }
                }}
                onLostPointerCapture={resetJoystick}
                className={`relative flex h-[70px] w-[70px] touch-none items-center justify-center rounded-full border-2 bg-[#070B19]/88 shadow-xl transition-colors sm:h-24 sm:w-24 [@media(max-height:500px)]:h-[66px] [@media(max-height:500px)]:w-[66px] ${
                  joyActive
                    ? 'border-[#FFB703] shadow-[0_0_20px_rgba(255,183,3,0.45)]'
                    : 'border-[#394D8F]'
                }`}
              >
                <span className="pointer-events-none absolute top-0.5 text-[7px] font-bold text-[#B7C3E8]/70 sm:top-1 sm:text-[8px]">▲</span>
                <span className="pointer-events-none absolute bottom-0.5 text-[7px] font-bold text-[#B7C3E8]/70 sm:bottom-1 sm:text-[8px]">▼</span>
                <span className="pointer-events-none absolute left-1 text-[7px] font-bold text-[#B7C3E8]/70 sm:left-1.5 sm:text-[8px]">◀</span>
                <span className="pointer-events-none absolute right-1 text-[7px] font-bold text-[#B7C3E8]/70 sm:right-1.5 sm:text-[8px]">▶</span>
                <div className="pointer-events-none h-8 w-8 rounded-full border border-dashed border-[#FFB703]/45 sm:h-11 sm:w-11 [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7" />
                <div
                  style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                  className="pointer-events-none absolute flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#FFB703] bg-[#17224A] shadow-[0_0_14px_rgba(255,183,3,0.45)] sm:h-10 sm:w-10 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6"
                >
                  <div className="h-2.5 w-2.5 rounded-full bg-[#FFB703] sm:h-3 sm:w-3" />
                </div>
              </div>
            ) : (
              <div className="grid h-[70px] w-[70px] grid-cols-3 gap-0.5 rounded-xl border-2 border-[#394D8F] bg-[#070B19]/88 p-1 sm:h-24 sm:w-24 sm:gap-1 sm:rounded-2xl [@media(max-height:500px)]:h-[66px] [@media(max-height:500px)]:w-[66px]">
                <div />
                <button
                  type="button"
                  aria-label="Vola avanti"
                  onPointerDown={() => (simRef.current.joyY = -1)}
                  onPointerUp={() => (simRef.current.joyY = 0)}
                  onPointerLeave={() => (simRef.current.joyY = 0)}
                  onPointerCancel={() => (simRef.current.joyY = 0)}
                  className="flex touch-none items-center justify-center rounded-md bg-[#17224A] text-[9px] font-bold text-[#FFB703] active:bg-[#FFB703] active:text-[#070B19] sm:rounded-lg sm:text-[10px]"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  aria-label="Vola a sinistra"
                  onPointerDown={() => (simRef.current.joyX = -1)}
                  onPointerUp={() => (simRef.current.joyX = 0)}
                  onPointerLeave={() => (simRef.current.joyX = 0)}
                  onPointerCancel={() => (simRef.current.joyX = 0)}
                  className="flex touch-none items-center justify-center rounded-md bg-[#17224A] text-[9px] font-bold text-[#FFB703] active:bg-[#FFB703] active:text-[#070B19] sm:rounded-lg sm:text-[10px]"
                >
                  ◀
                </button>
                <div className="flex items-center justify-center rounded-md bg-[#0F1733] text-[7px] font-bold text-[#00E5FF] sm:rounded-lg sm:text-[8px]">
                  3D
                </div>
                <button
                  type="button"
                  aria-label="Vola a destra"
                  onPointerDown={() => (simRef.current.joyX = 1)}
                  onPointerUp={() => (simRef.current.joyX = 0)}
                  onPointerLeave={() => (simRef.current.joyX = 0)}
                  onPointerCancel={() => (simRef.current.joyX = 0)}
                  className="flex touch-none items-center justify-center rounded-md bg-[#17224A] text-[9px] font-bold text-[#FFB703] active:bg-[#FFB703] active:text-[#070B19] sm:rounded-lg sm:text-[10px]"
                >
                  ▶
                </button>
                <div />
                <button
                  type="button"
                  aria-label="Vola indietro"
                  onPointerDown={() => (simRef.current.joyY = 1)}
                  onPointerUp={() => (simRef.current.joyY = 0)}
                  onPointerLeave={() => (simRef.current.joyY = 0)}
                  onPointerCancel={() => (simRef.current.joyY = 0)}
                  className="flex touch-none items-center justify-center rounded-md bg-[#17224A] text-[9px] font-bold text-[#FFB703] active:bg-[#FFB703] active:text-[#070B19] sm:rounded-lg sm:text-[10px]"
                >
                  ▼
                </button>
                <div />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
