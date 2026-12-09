import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Navigation,
  OctagonX,
  Pause,
  PlaneLanding,
  Play,
  Rocket,
  RotateCcw,
  RotateCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar';
import {
  OrbitVec3,
  advanceOrbitAngles,
  bodyWorldPositionAtAngles,
  createInitialOrbitAngles,
  rotateAroundAxis,
  sampleOrbitLoopAtAngles,
  vec3,
  vec3Add,
  vec3Cross,
  vec3Dot,
  vec3Len,
  vec3Norm,
  vec3Scale,
  vec3Sub,
} from '../data/orbitalMechanics';
import { CELESTIAL_BODIES, getPlanetById } from '../data/solarSystemData';
import { ChibiExpression, ChibiProfile } from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface FirstPersonSimulatorScreenProps {
  chibiProfile: ChibiProfile;
  onOpenPlanetDetail: (planetId: string) => void;
  onOpenLandingSimulator: (planetId: string) => void;
  onExitSimulator: () => void;
  onOpenAsteroidDodge: () => void;
}

export const FirstPersonSimulatorScreen: React.FC<FirstPersonSimulatorScreenProps> = ({
  chibiProfile,
  onOpenPlanetDetail,
  onOpenLandingSimulator,
  onExitSimulator,
  onOpenAsteroidDodge,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [targetId, setTargetId] = useState<string>('jupiter');
  const [controlMode, setControlMode] = useState<'cloche' | 'dpad'>('cloche');
  const [pitchArcade, setPitchArcade] = useState(true);
  const [fineSens, setFineSens] = useState(true);
  const [orbitMode, setOrbitMode] = useState<'sim' | 'real' | 'paused'>('sim');
  const [warpActive, setWarpActive] = useState(false);
  const [autopilotActive, setAutopilotActive] = useState(false);
  const [throttleUI, setThrottleUI] = useState(0.25); // gentle forward cruise on entry
  const [stickUI, setStickUI] = useState({ x: 0, y: 0 });
  const [telemetry, setTelemetry] = useState({
    speedKms: 24000,
    headingDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nearestName: 'La Terra',
    nearestId: 'earth',
    nearestKmK: 42000,
    hullTempC: -18,
    hullStatus: 'NOMINALE',
    approachingId: null as string | null,
    approachingName: '',
    approachingKmK: 0,
    canLandTarget: false,
    landTargetId: 'jupiter',
    landTargetName: 'Giove',
    dialogue:
      'Sistemi di bordo attivi! Usa la cloche o trascina il cielo per virare, e spingi la manetta o WARP per volare tra i pianeti!',
  });

  // Start in open interplanetary space near Earth's orbit (152) looking toward Sun & Jupiter
  const initialAngles = createInitialOrbitAngles(CELESTIAL_BODIES, 26);
  const initialEarth = bodyWorldPositionAtAngles(getPlanetById('earth'), initialAngles);
  const initialPos = vec3(initialEarth.x + 58, 26, initialEarth.z + 72);
  const initialForward = vec3Norm(vec3Sub(vec3(0, 0, 0), initialPos));

  const shipRef = useRef({
    orbitAngles: initialAngles,
    pos: initialPos,
    forward: initialForward,
    up: vec3(0, 1, 0),
    vel: vec3Scale(initialForward, 22),
    throttle: 0.25,
    stickX: 0,
    stickY: 0,
    rollCmd: 0,
    dragStick: false,
    dragThrottle: false,
    dragLook: false,
    lastLookX: 0,
    lastLookY: 0,
    approachingId: null as string | null,
    approachingDistKmK: 0,
    visualBank: 0,
  });

  const targetIdRef = useRef(targetId);
  const pitchArcadeRef = useRef(pitchArcade);
  const fineSensRef = useRef(fineSens);
  const orbitModeRef = useRef(orbitMode);
  const warpRef = useRef(warpActive);
  const autopilotRef = useRef(autopilotActive);
  const keysRef = useRef<Record<string, boolean>>({});

  targetIdRef.current = targetId;
  pitchArcadeRef.current = pitchArcade;
  fineSensRef.current = fineSens;
  orbitModeRef.current = orbitMode;
  warpRef.current = warpActive;
  autopilotRef.current = autopilotActive;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      keysRef.current[k] = true;
      if (k === 'shift') setWarpActive(true);
      if (k === ' ') {
        shipRef.current.throttle = 0;
        shipRef.current.vel = vec3(0, 0, 0);
        setThrottleUI(0);
        setWarpActive(false);
        setAutopilotActive(false);
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = false;
      if (k === 'shift') setWarpActive(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const jumpToPlanetFocus = (planetId: string, engageCruise = true) => {
    void triggerHaptic('light');
    setTargetId(planetId);
    const body = getPlanetById(planetId);
    const p = bodyWorldPositionAtAngles(body, shipRef.current.orbitAngles);
    const toPlanet = vec3Norm(vec3Sub(p, shipRef.current.pos));
    shipRef.current.forward = toPlanet;
    const worldUp = vec3(0, 1, 0);
    const right = vec3Norm(vec3Cross(toPlanet, worldUp));
    shipRef.current.up = vec3Norm(vec3Cross(right, toPlanet));
    if (engageCruise) {
      setAutopilotActive(true);
      if (shipRef.current.throttle < 0.45) {
        shipRef.current.throttle = 0.65;
        setThrottleUI(0.65);
      }
    }
  };

  const levelHorizon = () => {
    void triggerHaptic('light');
    const st = shipRef.current;
    const flatFwd = vec3Norm(vec3(st.forward.x, 0, st.forward.z));
    st.forward = flatFwd;
    st.up = vec3(0, 1, 0);
  };

  const emergencyStop = () => {
    void triggerHaptic('heavy');
    shipRef.current.throttle = 0;
    shipRef.current.vel = vec3(0, 0, 0);
    setThrottleUI(0);
    setWarpActive(false);
    setAutopilotActive(false);
  };

  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    // 240 3D sphere-distributed stars
    const stars = Array.from({ length: 240 }, (_, i) => {
      const theta = (i * 2.399963) % (Math.PI * 2);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 240);
      return {
        v: vec3(
          Math.sin(phi) * Math.cos(theta) * 90,
          Math.cos(phi) * 90,
          Math.sin(phi) * Math.sin(theta) * 90
        ),
        bright: 0.35 + (i % 5) * 0.14,
        tint: i % 11 === 0 ? '#93C5FD' : i % 13 === 0 ? '#FDE68A' : '#F6F8FF',
      };
    });

    // Main Asteroid Belt properly scaled between Mars (195) and Jupiter (258)
    const marsDist = getPlanetById('mars').orbitDistanceScene;
    const jupiterDist = getPlanetById('jupiter').orbitDistanceScene;
    const beltRocks = Array.from({ length: 220 }, (_, i) => {
      const ang = (i / 220) * Math.PI * 2 + (i % 7) * 0.09;
      const dist = marsDist + 14 + (((i * 37) % 100) / 100) * (jupiterDist - marsDist - 28);
      const y = ((((i * 53) % 100) / 100) - 0.5) * 18;
      return vec3(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
    });

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const st = shipRef.current;

      if (orbitModeRef.current === 'sim') {
        advanceOrbitAngles(st.orbitAngles, CELESTIAL_BODIES, dt, 'sim', 0.28);
      } else if (orbitModeRef.current === 'real') {
        advanceOrbitAngles(st.orbitAngles, CELESTIAL_BODIES, dt, 'real', 1);
      }

      const k = keysRef.current;
      const sens = fineSensRef.current ? 1.05 : 1.75;
      const yawIn =
        st.stickX + (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0);
      const rawPitch =
        st.stickY + (k['s'] || k['arrowdown'] ? 1 : 0) - (k['w'] || k['arrowup'] ? 1 : 0);
      const pitchIn = pitchArcadeRef.current ? -rawPitch : rawPitch;
      const rollIn = st.rollCmd + (k['e'] ? 1 : 0) - (k['q'] ? 1 : 0);

      // Manual steering cancels autopilot smoothly
      if (Math.abs(yawIn) > 0.05 || Math.abs(pitchIn) > 0.05 || st.dragLook) {
        if (autopilotRef.current) {
          autopilotRef.current = false;
          setAutopilotActive(false);
        }
      }

      if (Math.abs(yawIn) > 0.02) {
        st.forward = vec3Norm(rotateAroundAxis(st.forward, st.up, -yawIn * sens * dt));
      }
      const rightTmp = vec3Norm(vec3Cross(st.forward, st.up));
      if (Math.abs(pitchIn) > 0.02) {
        st.forward = vec3Norm(rotateAroundAxis(st.forward, rightTmp, pitchIn * sens * 0.92 * dt));
        st.up = vec3Norm(vec3Cross(rightTmp, st.forward));
      }
      if (Math.abs(rollIn) > 0.02) {
        st.up = vec3Norm(rotateAroundAxis(st.up, st.forward, rollIn * 1.6 * dt));
      }

      // Smooth visual cockpit nose banking response to yaw/roll inputs
      const targetBank = Math.max(-0.28, Math.min(0.28, (yawIn + rollIn * 0.8) * 0.24));
      st.visualBank += (targetBank - st.visualBank) * Math.min(1, dt * 8);

      // Keyboard throttle adjustments (R/F or +/-)
      if (k['r'] || k['+'] || k['=']) {
        st.throttle = Math.min(1, st.throttle + dt * 0.85);
        setThrottleUI(st.throttle);
      } else if (k['f'] || k['-']) {
        st.throttle = Math.max(-0.5, st.throttle - dt * 0.85);
        setThrottleUI(st.throttle);
      }

      // Autopilot smooth heading alignment & orbital arrival braking
      if (autopilotRef.current) {
        const targetBody = getPlanetById(targetIdRef.current);
        const wp = bodyWorldPositionAtAngles(targetBody, st.orbitAngles);
        const toTarget = vec3Sub(wp, st.pos);
        const dist = vec3Len(toTarget);
        const stopDist = targetBody.sceneVisualRadius * 2.5 + 16;

        if (dist > 0.1) {
          const desiredDir = vec3Norm(toTarget);
          const blend = Math.min(1, dt * 3.8);
          st.forward = vec3Norm(
            vec3(
              st.forward.x + (desiredDir.x - st.forward.x) * blend,
              st.forward.y + (desiredDir.y - st.forward.y) * blend,
              st.forward.z + (desiredDir.z - st.forward.z) * blend
            )
          );
          const rVec = vec3Norm(vec3Cross(st.forward, vec3(0, 1, 0)));
          st.up = vec3Norm(vec3Cross(rVec, st.forward));
        }

        if (dist <= stopDist) {
          // Arrived in scenic orbit!
          st.throttle = 0;
          setThrottleUI(0);
          setWarpActive(false);
          autopilotRef.current = false;
          setAutopilotActive(false);
        }
      }

      // Properly scaled speed for Solar System distances (0..500 units)
      const effectiveThrottle = warpRef.current ? 2.4 : st.throttle;
      const targetSpeed = effectiveThrottle * 98;
      const desiredVel = vec3Scale(st.forward, targetSpeed);
      const damping = 1 - Math.exp(-3.6 * dt);
      st.vel = vec3(
        st.vel.x + (desiredVel.x - st.vel.x) * damping,
        st.vel.y + (desiredVel.y - st.vel.y) * damping,
        st.vel.z + (desiredVel.z - st.vel.z) * damping
      );
      st.pos = vec3Add(st.pos, vec3Scale(st.vel, dt));

      // Keep ship within outer Solar System boundary (750 units) and outside planet interiors
      const posDist = vec3Len(st.pos);
      if (posDist > 760) {
        st.pos = vec3Scale(vec3Norm(st.pos), 760);
      }
      for (const body of CELESTIAL_BODIES) {
        const wp = bodyWorldPositionAtAngles(body, st.orbitAngles);
        const minSafe = body.sceneVisualRadius * 1.45 + 6;
        const delta = vec3Sub(st.pos, wp);
        const d = vec3Len(delta);
        if (d < minSafe && d > 0.001) {
          st.pos = vec3Add(wp, vec3Scale(vec3Norm(delta), minSafe));
        }
      }

      const right = vec3Norm(vec3Cross(st.forward, st.up));
      const up = vec3Norm(vec3Cross(right, st.forward));

      const toCam = (pt: OrbitVec3): OrbitVec3 => {
        const rel = vec3Sub(pt, st.pos);
        return vec3(vec3Dot(rel, right), vec3Dot(rel, up), vec3Dot(rel, st.forward));
      };

      const headingRad = Math.atan2(st.forward.x, -st.forward.z);
      const headingDeg = ((Math.round((headingRad * 180) / Math.PI) % 360) + 360) % 360;
      const pitchDeg = Math.round(
        (Math.asin(Math.max(-1, Math.min(1, st.forward.y))) * 180) / Math.PI
      );
      const worldUpProj = vec3Sub(
        vec3(0, 1, 0),
        vec3Scale(st.forward, vec3Dot(vec3(0, 1, 0), st.forward))
      );
      const rollRad =
        vec3Len(worldUpProj) > 0.05
          ? Math.atan2(vec3Dot(right, vec3Norm(worldUpProj)), vec3Dot(up, vec3Norm(worldUpProj)))
          : 0;
      const rollDeg = Math.round((rollRad * 180) / Math.PI);

      // Detect approaching planet every frame (closest in proximity OR directly ahead)
      let nearBody = CELESTIAL_BODIES[3];
      let nearDist = Infinity;
      let approachBody: typeof CELESTIAL_BODIES[number] | null = null;
      let approachScore = Infinity;
      let approachSurfaceDist = Infinity;

      for (const b of CELESTIAL_BODIES) {
        const wp = bodyWorldPositionAtAngles(b, st.orbitAngles);
        const toPlanet = vec3Sub(wp, st.pos);
        const centerDist = vec3Len(toPlanet);
        const surfaceDist = Math.max(0, centerDist - b.sceneVisualRadius);
        if (surfaceDist < nearDist) {
          nearDist = surfaceDist;
          nearBody = b;
        }
        const forwardAlign = centerDist > 0.1 ? vec3Dot(vec3Norm(toPlanet), st.forward) : 1;
        const isClose = surfaceDist < b.sceneVisualRadius * 4.5 + 80;
        const isAhead = forwardAlign > 0.9 && surfaceDist < 240;
        if (isClose || isAhead) {
          const score = surfaceDist - Math.max(0, forwardAlign) * 75;
          if (score < approachScore) {
            approachScore = score;
            approachBody = b;
            approachSurfaceDist = surfaceDist;
          }
        }
      }
      st.approachingId = approachBody?.id ?? null;
      st.approachingDistKmK = Math.round(approachSurfaceDist * 980);

      // Update React HUD at ~10 Hz
      hudTimer += dt;
      if (hudTimer > 0.1) {
        hudTimer = 0;

        // Realistic inverse-square hull temperature scaled to Earth orbit = 152 units
        const sunDist = Math.max(45, vec3Len(st.pos));
        const auRatio = sunDist / 152;
        const hullTempC = Math.round(
          Math.max(-255, Math.min(1380, 290 / Math.sqrt(auRatio) - 273))
        );
        const hullStatus =
          hullTempC > 160
            ? 'SCUDO TERMICO'
            : hullTempC < -115
              ? 'GELO COSMICO'
              : 'NOMINALE';

        const speedKms = Math.round(vec3Len(st.vel) * 380);
        const targetBody = getPlanetById(targetIdRef.current);
        const targetDist = vec3Len(vec3Sub(bodyWorldPositionAtAngles(targetBody, st.orbitAngles), st.pos));
        const canLandTarget =
          targetBody.id !== 'sun' &&
          targetBody.id !== 'earth' &&
          targetDist < targetBody.sceneVisualRadius * 4.5 + 55;

        const canLandNearest =
          nearBody.id !== 'sun' &&
          nearBody.id !== 'earth' &&
          nearDist < nearBody.sceneVisualRadius * 4.2 + 52;

        const landableBody = canLandNearest ? nearBody : canLandTarget ? targetBody : null;

        let dialogue = `Tutti i sistemi nominali, Comandante ${chibiProfile.name}! Trascina il cielo o usa la Cloche per esplorare lo spazio.`;
        if (autopilotRef.current) {
          dialogue = `Pilota automatico attivo: rotta diretta verso ${targetBody.name}!`;
        } else if (warpRef.current) {
          dialogue = `Motore WARP inserito! Stiamo piegando lo spazio verso ${targetBody.name}!`;
        } else if (landableBody) {
          dialogue = `Avvicinamento orbitale completato su ${landableBody.name}! Premi ATTERRA per iniziare la discesa!`;
        } else if (approachBody) {
          dialogue = `Ci stiamo avvicinando a ${approachBody.name} (${st.approachingDistKmK.toLocaleString('it-IT')} mila km)!`;
        } else if (hullTempC > 180) {
          dialogue = `Attenzione! Vicinissimi al Sole (+${hullTempC} °C): scudi termici al massimo!`;
        } else if (speedKms > 4000) {
          dialogue = `Velocità di crociera ${speedKms.toLocaleString('it-IT')} km/s. Pianeta più vicino: ${nearBody.name}.`;
        }

        setTelemetry({
          speedKms,
          headingDeg,
          pitchDeg,
          rollDeg,
          nearestName: nearBody.name,
          nearestId: nearBody.id,
          nearestKmK: Math.round(nearDist * 980),
          hullTempC,
          hullStatus,
          approachingId: approachBody?.id ?? null,
          approachingName: approachBody?.name ?? '',
          approachingKmK: st.approachingDistKmK,
          canLandTarget: Boolean(landableBody),
          landTargetId: landableBody?.id ?? targetBody.id,
          landTargetName: landableBody?.name ?? targetBody.name,
          dialogue,
        });
      }

      // Draw Full-Screen 3D Cockpit Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(300, Math.round(rect.width));
        const h = Math.max(240, Math.round(rect.height));
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Deep Space Nebula Backdrop
          const bg = ctx.createRadialGradient(
            w * 0.5,
            h * 0.48,
            30,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.85
          );
          bg.addColorStop(0, '#0C1430');
          bg.addColorStop(0.55, '#070B19');
          bg.addColorStop(1, '#03050C');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          const focal = Math.min(w, h) * 0.92;
          const speedMag = vec3Len(st.vel);

          // 1. Stars + Warp Velocity Streaks
          for (const star of stars) {
            const c = vec3(
              vec3Dot(star.v, right),
              vec3Dot(star.v, up),
              vec3Dot(star.v, st.forward)
            );
            if (c.z <= 0.6) continue;
            const sx = w * 0.5 + (c.x / c.z) * focal;
            const sy = h * 0.5 - (c.y / c.z) * focal;
            if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;

            if (speedMag > 40) {
              const streak = Math.min(48, (speedMag / 16) * (warpRef.current ? 3.2 : 1.4));
              const dx = sx - w * 0.5;
              const dy = sy - h * 0.5;
              const len = Math.max(1, Math.hypot(dx, dy));
              ctx.strokeStyle = warpRef.current
                ? 'rgba(0,229,255,0.78)'
                : `rgba(246,248,255,${star.bright})`;
              ctx.lineWidth = warpRef.current ? 1.8 : 1.2;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(sx + (dx / len) * streak, sy + (dy / len) * streak);
              ctx.stroke();
            } else {
              ctx.fillStyle = star.tint;
              ctx.globalAlpha = star.bright;
              ctx.beginPath();
              ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
              ctx.fill();
              ctx.globalAlpha = 1;
            }
          }

          // 2. Subtle 3D Keplerian Orbit Arcs
          for (const body of CELESTIAL_BODIES) {
            if (body.orbitDistanceScene <= 0) continue;
            const loop = sampleOrbitLoopAtAngles(body, st.orbitAngles, 64);
            ctx.beginPath();
            let started = false;
            for (const pt of loop) {
              const c = toCam(pt);
              if (c.z <= 4) {
                started = false;
                continue;
              }
              const sx = w * 0.5 + (c.x / c.z) * focal;
              const sy = h * 0.5 - (c.y / c.z) * focal;
              if (!started) {
                ctx.moveTo(sx, sy);
                started = true;
              } else {
                ctx.lineTo(sx, sy);
              }
            }
            ctx.strokeStyle =
              body.id === st.approachingId
                ? 'rgba(44, 234, 163, 0.72)'
                : body.id === targetIdRef.current
                  ? 'rgba(0, 229, 255, 0.42)'
                  : 'rgba(148, 163, 184, 0.16)';
            ctx.lineWidth =
              body.id === st.approachingId ? 2.2 : body.id === targetIdRef.current ? 1.6 : 1;
            ctx.stroke();
          }

          // 3. Asteroid Belt Dots (between Mars & Jupiter)
          ctx.fillStyle = 'rgba(203, 213, 225, 0.6)';
          for (const rock of beltRocks) {
            const c = toCam(rock);
            if (c.z <= 5) continue;
            const sx = w * 0.5 + (c.x / c.z) * focal;
            const sy = h * 0.5 - (c.y / c.z) * focal;
            if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
            const rr = Math.max(1, Math.min(4.2, 260 / c.z));
            ctx.beginPath();
            ctx.arc(sx, sy, rr, 0, Math.PI * 2);
            ctx.fill();
          }

          // 4. 3D Planets with directional Sun illumination & rings
          const sunPos = vec3(0, 0, 0);
          const projectedBodies = CELESTIAL_BODIES.map((body) => {
            const wp = bodyWorldPositionAtAngles(body, st.orbitAngles);
            const c = toCam(wp);
            return { body, wp, c };
          })
            .filter((item) => item.c.z > 4)
            .sort((a, b) => b.c.z - a.c.z);

          for (const { body, wp, c } of projectedBodies) {
            const sx = w * 0.5 + (c.x / c.z) * focal;
            const sy = h * 0.5 - (c.y / c.z) * focal;
            const rPx = Math.max(
              4.5,
              Math.min(w * 0.42, (body.sceneVisualRadius * 0.9 * focal) / c.z)
            );
            if (
              sx + rPx * 2.5 < 0 ||
              sx - rPx * 2.5 > w ||
              sy + rPx * 2.5 < 0 ||
              sy - rPx * 2.5 > h
            ) {
              continue;
            }

            if (body.id === 'sun') {
              const corona = ctx.createRadialGradient(sx, sy, rPx * 0.25, sx, sy, rPx * 2.6);
              corona.addColorStop(0, '#FFFBE0');
              corona.addColorStop(0.35, 'rgba(255, 196, 46, 0.78)');
              corona.addColorStop(0.7, 'rgba(251, 133, 0, 0.24)');
              corona.addColorStop(1, 'rgba(251, 133, 0, 0)');
              ctx.fillStyle = corona;
              ctx.beginPath();
              ctx.arc(sx, sy, rPx * 2.6, 0, Math.PI * 2);
              ctx.fill();
            }

            // Back half of rings
            if (body.hasRings) {
              ctx.save();
              ctx.translate(sx, sy);
              ctx.rotate(body.id === 'uranus' ? 1.35 : 0.28);
              ctx.strokeStyle = body.ringColor || '#E5C687';
              ctx.lineWidth = Math.max(2, rPx * 0.22);
              ctx.globalAlpha = 0.72;
              ctx.beginPath();
              ctx.ellipse(0, 0, rPx * 1.95, rPx * 0.48, 0, Math.PI, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Directional sunlight shading relative to Sun at (0,0,0)
            const toSun = vec3Norm(vec3Sub(sunPos, wp));
            const lx = vec3Dot(toSun, right);
            const ly = -vec3Dot(toSun, up);

            const grad =
              body.id === 'sun'
                ? ctx.createRadialGradient(sx, sy, rPx * 0.1, sx, sy, rPx)
                : ctx.createRadialGradient(
                    sx + lx * rPx * 0.42,
                    sy + ly * rPx * 0.42,
                    rPx * 0.12,
                    sx - lx * rPx * 0.15,
                    sy - ly * rPx * 0.15,
                    rPx * 1.15
                  );

            if (body.id === 'sun') {
              grad.addColorStop(0, '#FFFDF0');
              grad.addColorStop(0.65, '#FFB703');
              grad.addColorStop(1, '#FB8500');
            } else {
              grad.addColorStop(0, body.accentColor);
              grad.addColorStop(0.5, body.primaryColor);
              grad.addColorStop(0.84, body.secondaryColor);
              grad.addColorStop(1, '#070B19');
            }

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
            ctx.fill();

            if (body.atmosphereColor && body.id !== 'sun') {
              ctx.strokeStyle = body.atmosphereColor;
              ctx.globalAlpha = 0.42;
              ctx.lineWidth = Math.max(1.5, rPx * 0.06);
              ctx.beginPath();
              ctx.arc(sx, sy, rPx + 1, 0, Math.PI * 2);
              ctx.stroke();
              ctx.globalAlpha = 1;
            }

            // Front half of rings
            if (body.hasRings) {
              ctx.save();
              ctx.translate(sx, sy);
              ctx.rotate(body.id === 'uranus' ? 1.35 : 0.28);
              ctx.strokeStyle = body.ringColor || '#E5C687';
              ctx.lineWidth = Math.max(2, rPx * 0.22);
              ctx.globalAlpha = 0.85;
              ctx.beginPath();
              ctx.ellipse(0, 0, rPx * 1.95, rPx * 0.48, 0, 0, Math.PI);
              ctx.stroke();
              ctx.restore();
            }

            // Approaching planet emerald proximity lock OR selected target dashed ring
            const isApproachingBody = body.id === st.approachingId;
            if (isApproachingBody) {
              const lockR = rPx + 12 + Math.sin(now * 0.008) * 3;
              const aura = ctx.createRadialGradient(sx, sy, rPx * 0.85, sx, sy, lockR + 18);
              aura.addColorStop(0, 'rgba(44, 234, 163, 0.28)');
              aura.addColorStop(1, 'rgba(44, 234, 163, 0)');
              ctx.fillStyle = aura;
              ctx.beginPath();
              ctx.arc(sx, sy, lockR + 18, 0, Math.PI * 2);
              ctx.fill();

              // 4 aerospace corner lock brackets
              const bHalf = Math.max(22, lockR);
              const bLen = Math.min(18, bHalf * 0.42);
              ctx.strokeStyle = '#2CEAA3';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              // Top-left
              ctx.moveTo(sx - bHalf, sy - bHalf + bLen);
              ctx.lineTo(sx - bHalf, sy - bHalf);
              ctx.lineTo(sx - bHalf + bLen, sy - bHalf);
              // Top-right
              ctx.moveTo(sx + bHalf - bLen, sy - bHalf);
              ctx.lineTo(sx + bHalf, sy - bHalf);
              ctx.lineTo(sx + bHalf, sy - bHalf + bLen);
              // Bottom-right
              ctx.moveTo(sx + bHalf, sy + bHalf - bLen);
              ctx.lineTo(sx + bHalf, sy + bHalf);
              ctx.lineTo(sx + bHalf - bLen, sy + bHalf);
              // Bottom-left
              ctx.moveTo(sx - bHalf + bLen, sy + bHalf);
              ctx.lineTo(sx - bHalf, sy + bHalf);
              ctx.lineTo(sx - bHalf, sy + bHalf - bLen);
              ctx.stroke();

              // Highlighted proximity tag
              const tag = `★ ${body.name.toUpperCase()} · ${st.approachingDistKmK.toLocaleString('it-IT')}k km`;
              ctx.font = '700 11px "Space Mono", monospace';
              const tw = ctx.measureText(tag).width + 16;
              const ty = sy + bHalf + 18;
              ctx.fillStyle = 'rgba(7, 11, 25, 0.88)';
              ctx.strokeStyle = '#2CEAA3';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.roundRect(sx - tw / 2, ty - 11, tw, 20, 7);
              ctx.fill();
              ctx.stroke();
              ctx.textAlign = 'center';
              ctx.fillStyle = '#2CEAA3';
              ctx.fillText(tag, sx, ty + 3);
            } else {
              if (body.id === targetIdRef.current) {
                ctx.strokeStyle = '#00E5FF';
                ctx.lineWidth = 1.6;
                ctx.setLineDash([6, 4]);
                ctx.beginPath();
                ctx.arc(sx, sy, rPx + 9, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
              }

              ctx.font = '700 12px "Nunito", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = body.id === targetIdRef.current ? '#00E5FF' : '#E2E8F0';
              ctx.fillText(body.name, sx, sy + rPx + 16);
            }
          }

          // 5. Cockpit Canopy Diagonal Metal Struts & Responsive Banking Nose Cone
          ctx.strokeStyle = 'rgba(30, 46, 94, 0.85)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.34);
          ctx.lineTo(w * 0.11, 0);
          ctx.moveTo(w, h * 0.34);
          ctx.lineTo(w * 0.89, 0);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.34);
          ctx.lineTo(w * 0.11, 0);
          ctx.moveTo(w, h * 0.34);
          ctx.lineTo(w * 0.89, 0);
          ctx.stroke();

          // Ship nose silhouette banking naturally with steering orientation
          ctx.save();
          ctx.translate(w * 0.5, h * 0.82);
          ctx.rotate(st.visualBank);
          ctx.fillStyle = 'rgba(15, 23, 51, 0.52)';
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -h * 0.1);
          ctx.lineTo(w * 0.045, h * 0.05);
          ctx.lineTo(-w * 0.045, h * 0.05);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // 6. Holographic Center Flight HUD (Pitch Ladder + Roll + SPD/HDG)
          const cx = w * 0.5;
          const cy = h * 0.46;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-rollRad);

          ctx.strokeStyle = 'rgba(0, 229, 255, 0.62)';
          ctx.fillStyle = 'rgba(0, 229, 255, 0.82)';
          ctx.font = '700 10px "Space Mono", monospace';
          for (let deg = -30; deg <= 30; deg += 10) {
            const py = -(deg - pitchDeg) * 3.1;
            if (Math.abs(py) > 68) continue;
            const halfW = deg === 0 ? 54 : 30;
            ctx.lineWidth = deg === 0 ? 2 : 1.2;
            ctx.beginPath();
            ctx.moveTo(-halfW, py);
            ctx.lineTo(-14, py);
            ctx.moveTo(14, py);
            ctx.lineTo(halfW, py);
            ctx.stroke();
            if (deg !== 0) {
              ctx.textAlign = 'right';
              ctx.fillText(`${Math.abs(deg)}°`, -halfW - 5, py + 3);
            }
          }
          ctx.restore();

          // Fixed Center Reticle Ring & Boresight Dot
          ctx.strokeStyle = '#00E5FF';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#FFB703';
          ctx.beginPath();
          ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
          ctx.fill();

          // Left SPD Box & Right HDG/PIT Box
          ctx.fillStyle = 'rgba(7, 11, 25, 0.72)';
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(cx - 108, cy - 22, 70, 40, 8);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(cx + 38, cy - 22, 74, 40, 8);
          ctx.fill();
          ctx.stroke();

          ctx.font = '700 11px "Space Mono", monospace';
          ctx.fillStyle = '#F6F8FF';
          ctx.textAlign = 'center';
          ctx.fillText(`SPD ${Math.round(speedMag * 3.8)}`, cx - 73, cy - 4);
          ctx.fillStyle = '#00E5FF';
          ctx.font = '400 9px "Space Mono", monospace';
          ctx.fillText('x100 KM/S', cx - 73, cy + 10);

          ctx.font = '700 11px "Space Mono", monospace';
          ctx.fillStyle = '#F6F8FF';
          ctx.fillText(`HDG ${headingDeg}°`, cx + 75, cy - 4);
          ctx.fillStyle = '#00E5FF';
          ctx.font = '400 9px "Space Mono", monospace';
          ctx.fillText(`PIT ${pitchDeg}°`, cx + 75, cy + 10);

          // Mode Tag beneath reticle
          ctx.fillStyle = 'rgba(7, 11, 25, 0.72)';
          ctx.beginPath();
          ctx.roundRect(cx - 104, cy + 36, 208, 22, 6);
          ctx.fill();
          ctx.stroke();
          ctx.font = '700 10px "Space Mono", monospace';
          ctx.fillStyle = autopilotRef.current ? '#2CEAA3' : '#00E5FF';
          ctx.fillText(
            autopilotRef.current
              ? `AUTOPILOTA -> ${getPlanetById(targetIdRef.current).name.toUpperCase()}`
              : warpRef.current
                ? 'PROPULSIONE WARP ATTIVA'
                : 'MODALITÀ MANUALE · ATT RCS',
            cx,
            cy + 51
          );

          // Top Compass Tape
          const tapeW = 180;
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx - tapeW * 0.5, 16);
          ctx.lineTo(cx + tapeW * 0.5, 16);
          ctx.stroke();
          ctx.fillStyle = '#FFB703';
          ctx.beginPath();
          ctx.arc(cx, 16, 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [chibiProfile.name]);

  // Drag directly on the space windshield to steer smoothly!
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    shipRef.current.dragLook = true;
    shipRef.current.lastLookX = e.clientX;
    shipRef.current.lastLookY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!shipRef.current.dragLook) return;
    const dx = e.clientX - shipRef.current.lastLookX;
    const dy = e.clientY - shipRef.current.lastLookY;
    shipRef.current.lastLookX = e.clientX;
    shipRef.current.lastLookY = e.clientY;

    const st = shipRef.current;
    const dragSens = fineSensRef.current ? 0.0042 : 0.0068;
    if (Math.abs(dx) > 0.2) {
      st.forward = vec3Norm(rotateAroundAxis(st.forward, st.up, -dx * dragSens));
    }
    if (Math.abs(dy) > 0.2) {
      const rightTmp = vec3Norm(vec3Cross(st.forward, st.up));
      const pitchDelta = (pitchArcadeRef.current ? -dy : dy) * dragSens;
      st.forward = vec3Norm(rotateAroundAxis(st.forward, rightTmp, pitchDelta));
      st.up = vec3Norm(vec3Cross(rightTmp, st.forward));
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    shipRef.current.dragLook = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleStickPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const len = Math.hypot(nx, ny);
    const scale = len > 1 ? 1 / len : 1;
    const x = nx * scale;
    const y = ny * scale;
    shipRef.current.stickX = x;
    shipRef.current.stickY = y;
    setStickUI({ x, y });
  };

  const resetStick = () => {
    shipRef.current.dragStick = false;
    shipRef.current.stickX = 0;
    shipRef.current.stickY = 0;
    setStickUI({ x: 0, y: 0 });
  };

  const handleThrottlePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = 1 - (e.clientY - rect.top) / rect.height; // 0 bottom .. 1 top
    const mapped = Math.max(-0.5, Math.min(1, rel * 1.5 - 0.5));
    shipRef.current.throttle = mapped;
    setThrottleUI(mapped);
    setWarpActive(false);
  };

  const targetBody = getPlanetById(targetId);

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#040712] text-[#F6F8FF] select-none">
      {/* Full-Screen 3D Space Canvas with direct drag-to-steer */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />

      {/* Top Overlay Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-2.5 pt-safe px-safe sm:p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExitSimulator}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl bg-[#E11D48] px-3.5 py-1.5 text-xs font-bold text-white shadow-lg hover:bg-[#f43f5e]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Esci</span>
            </button>

            {/* Hull & Proximity Telemetry Card */}
            <div
              className={`rounded-2xl border bg-[#070B19]/82 px-3.5 py-2 font-mono text-[11px] leading-tight transition-colors ${
                telemetry.approachingId
                  ? 'border-[#2CEAA3] shadow-[0_0_18px_rgba(44,234,163,0.22)]'
                  : 'border-[#00E5FF]/60'
              }`}
            >
              <p className="font-bold text-[#FFB703]">
                PROPULSIONE: {telemetry.speedKms.toLocaleString('it-IT')} km/s
              </p>
              {telemetry.approachingId ? (
                <p className="font-bold text-[#2CEAA3]">
                  ★ IN AVVICINAMENTO: {telemetry.approachingName} ({telemetry.approachingKmK.toLocaleString('it-IT')} mila km)
                </p>
              ) : (
                <p className="text-[#F6F8FF]">
                  Prossimità: {telemetry.nearestName} ({telemetry.nearestKmK.toLocaleString('it-IT')} mila km)
                </p>
              )}
              <p className="text-[#00E5FF]">
                Scafo: {telemetry.hullTempC} °C [{telemetry.hullStatus}]
              </p>
            </div>
          </div>

          {/* Top-Right Flight Toggles */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAsteroidDodge}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-[#FF4D8D] bg-[#FF4D8D] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Scansa Asteroidi</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setOrbitMode((m) => (m === 'sim' ? 'real' : m === 'real' ? 'paused' : 'sim'))
              }
              title="Cambia velocità orbite: Simulata, Reale 1× o Pausa"
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                orbitMode === 'real'
                  ? 'border-[#2CEAA3] bg-[#2CEAA3] text-[#070B19]'
                  : orbitMode === 'paused'
                    ? 'border-[#394D8F] bg-[#070B19]/82 text-[#B7C3E8]'
                    : 'border-[#FFB703]/70 bg-[#070B19]/82 text-[#FFB703]'
              }`}
            >
              {orbitMode === 'paused' ? (
                <Play className="h-3.5 w-3.5" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
              <span>
                {orbitMode === 'real'
                  ? '1× Reale'
                  : orbitMode === 'paused'
                    ? 'Pausa'
                    : 'Orbite: Sim'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPitchArcade((v) => !v)}
              className="hidden min-h-[38px] items-center gap-1.5 rounded-2xl border border-[#00E5FF]/60 bg-[#070B19]/82 px-3 py-1.5 text-xs font-bold text-[#00E5FF] sm:inline-flex"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Pitch: {pitchArcade ? 'Arcade' : 'Sim'}</span>
            </button>
            <button
              type="button"
              onClick={levelHorizon}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-[#FFB703]/70 bg-[#070B19]/82 px-3 py-1.5 text-xs font-bold text-[#FFB703]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Orizzonte</span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Planet Auto-Nav Ribbon (visible below lg where bottom strip hides) */}
        <div className="pointer-events-auto flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar lg:hidden">
          {CELESTIAL_BODIES.map((b) => {
            const isApproaching = b.id === telemetry.approachingId;
            const isTarget = b.id === targetId;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => jumpToPlanetFocus(b.id, true)}
                className={`min-h-[30px] shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
                  isApproaching
                    ? 'border-[#2CEAA3] bg-[#2CEAA3] text-[#070B19] shadow-[0_0_12px_rgba(44,234,163,0.45)]'
                    : isTarget
                      ? 'border-[#00E5FF] bg-[#00E5FF] text-[#121629]'
                      : 'border-[#394D8F] bg-[#070B19]/84 text-[#F6F8FF]'
                }`}
              >
                {isApproaching ? `★ ${b.name}` : b.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile/Tablet Floating Approach Quick Banner */}
      {telemetry.approachingId && (
        <div className="pointer-events-auto absolute inset-x-3 top-36 z-20 flex items-center justify-between gap-2 rounded-2xl border border-[#2CEAA3] bg-[#070B19]/88 px-3 py-2 shadow-[0_0_20px_rgba(44,234,163,0.28)] md:hidden">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2CEAA3]">
              ★ Pianeta in avvicinamento
            </p>
            <p className="truncate text-xs font-bold text-[#F6F8FF]">
              {telemetry.approachingName} · {telemetry.approachingKmK.toLocaleString('it-IT')} mila km
            </p>
          </div>
          {telemetry.canLandTarget ? (
            <button
              type="button"
              onClick={() => onOpenLandingSimulator(telemetry.landTargetId)}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl bg-[#2CEAA3] px-2.5 py-1 text-[11px] font-bold text-[#070B19]"
            >
              <PlaneLanding className="h-3.5 w-3.5" />
              <span>Atterra</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenPlanetDetail(telemetry.approachingId!)}
              className="inline-flex min-h-[34px] shrink-0 items-center rounded-xl border border-[#2CEAA3]/70 bg-[#0F1733] px-2.5 py-1 text-[11px] font-bold text-[#2CEAA3]"
            >
              Scheda
            </button>
          )}
        </div>
      )}

      {/* Right Co-Pilot SpaceBloom Telemetry Dialogue */}
      <div
        className={`pointer-events-none absolute right-3 top-24 z-20 hidden w-64 rounded-2xl border bg-[#0F1733]/82 p-3 transition-colors md:block ${
          telemetry.approachingId
            ? 'border-[#2CEAA3] shadow-[0_0_20px_rgba(44,234,163,0.24)]'
            : 'border-[#00E5FF]/60'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <ChibiAvatar profile={chibiProfile} expression={ChibiExpression.ROCKET} size={36} />
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-bold text-[#FFB703]">
              CO-PILOTA {chibiProfile.name.toUpperCase()}
            </p>
            {telemetry.approachingId && (
              <p className="truncate font-mono text-[10px] font-bold text-[#2CEAA3]">
                ★ VICINO A {telemetry.approachingName.toUpperCase()}
              </p>
            )}
          </div>
        </div>
        <p className="mt-2 rounded-xl border border-[#394D8F]/60 bg-[#070B19]/80 p-2.5 text-xs leading-relaxed text-[#F6F8FF]">
          {telemetry.dialogue}
        </p>
        {telemetry.canLandTarget && (
          <button
            type="button"
            onClick={() => onOpenLandingSimulator(telemetry.landTargetId)}
            className="pointer-events-auto mt-2 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#2CEAA3] px-3 py-1.5 text-xs font-bold text-[#121629] hover:bg-[#4ef2b6]"
          >
            <PlaneLanding className="h-4 w-4" />
            <span>Atterra su {telemetry.landTargetName}</span>
          </button>
        )}
      </div>

      {/* Bottom-Left Floating Cloche / D-Pad Control Console */}
      <div className="absolute bottom-[calc(0.75rem+var(--safe-bottom))] left-[calc(0.75rem+var(--safe-left))] z-20 w-[144px] rounded-2xl border border-[#00E5FF]/70 bg-[#070B19]/84 p-2 sm:w-40 sm:p-2.5">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setControlMode('cloche')}
            className={`min-h-[28px] rounded-lg text-[10px] font-bold ${
              controlMode === 'cloche' ? 'bg-[#00E5FF] text-[#121629]' : 'bg-[#17224A] text-[#B7C3E8]'
            }`}
          >
            CLOCHE
          </button>
          <button
            type="button"
            onClick={() => setControlMode('dpad')}
            className={`min-h-[28px] rounded-lg text-[10px] font-bold ${
              controlMode === 'dpad' ? 'bg-[#00E5FF] text-[#121629]' : 'bg-[#17224A] text-[#B7C3E8]'
            }`}
          >
            D-PAD
          </button>
        </div>

        {controlMode === 'cloche' ? (
          <div
            onPointerDown={(e) => {
              shipRef.current.dragStick = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              handleStickPointer(e);
            }}
            onPointerMove={(e) => {
              if (shipRef.current.dragStick) handleStickPointer(e);
            }}
            onPointerUp={(e) => {
              resetStick();
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={resetStick}
            className="relative mx-auto mt-2.5 flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-[#00E5FF]/75 bg-[#0A1128]"
          >
            <div className="pointer-events-none h-12 w-12 rounded-full border border-[#394D8F]/60" />
            <div
              className="pointer-events-none absolute h-8 w-8 rounded-full border-2 border-[#FFF8D6] bg-gradient-to-br from-[#FFB703] to-[#FB8500] shadow-lg"
              style={{
                transform: `translate(${stickUI.x * 28}px, ${stickUI.y * 28}px)`,
              }}
            />
          </div>
        ) : (
          <div className="mt-2.5 grid grid-cols-3 gap-1">
            <div />
            <button
              type="button"
              onPointerDown={() => (shipRef.current.stickY = -0.85)}
              onPointerUp={() => (shipRef.current.stickY = 0)}
              onPointerLeave={() => (shipRef.current.stickY = 0)}
              onPointerCancel={() => (shipRef.current.stickY = 0)}
              className="flex h-8 items-center justify-center rounded-lg bg-[#17224A] text-xs font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629]"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => (shipRef.current.stickX = -0.85)}
              onPointerUp={() => (shipRef.current.stickX = 0)}
              onPointerLeave={() => (shipRef.current.stickX = 0)}
              onPointerCancel={() => (shipRef.current.stickX = 0)}
              className="flex h-8 items-center justify-center rounded-lg bg-[#17224A] text-xs font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629]"
            >
              ◀
            </button>
            <button
              type="button"
              onClick={levelHorizon}
              className="flex h-8 items-center justify-center rounded-lg bg-[#FFB703]/20 text-[10px] font-bold text-[#FFB703]"
            >
              ●
            </button>
            <button
              type="button"
              onPointerDown={() => (shipRef.current.stickX = 0.85)}
              onPointerUp={() => (shipRef.current.stickX = 0)}
              onPointerLeave={() => (shipRef.current.stickX = 0)}
              onPointerCancel={() => (shipRef.current.stickX = 0)}
              className="flex h-8 items-center justify-center rounded-lg bg-[#17224A] text-xs font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629]"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => (shipRef.current.stickY = 0.85)}
              onPointerUp={() => (shipRef.current.stickY = 0)}
              onPointerLeave={() => (shipRef.current.stickY = 0)}
              onPointerCancel={() => (shipRef.current.stickY = 0)}
              className="flex h-8 items-center justify-center rounded-lg bg-[#17224A] text-xs font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629]"
            >
              ▼
            </button>
            <div />
          </div>
        )}

        <p className="mt-1.5 text-center font-mono text-[10px] text-[#00E5FF] tabular-nums">
          {stickUI.x < -0.05 ? `SX ${Math.round(-stickUI.x * 100)}%` : stickUI.x > 0.05 ? `DX ${Math.round(stickUI.x * 100)}%` : 'C 0%'} ·{' '}
          {stickUI.y < -0.05 ? `SU ${Math.round(-stickUI.y * 100)}%` : stickUI.y > 0.05 ? `GIÙ ${Math.round(stickUI.y * 100)}%` : '0%'}
        </p>

        <div className="mt-1.5 grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setPitchArcade((v) => !v)}
            className="min-h-[26px] rounded-lg border border-[#00E5FF]/50 bg-[#0F1733] text-[9px] font-bold text-[#00E5FF]"
          >
            {pitchArcade ? 'ARCADE' : 'SIM'}
          </button>
          <button
            type="button"
            onClick={() => setFineSens((v) => !v)}
            className="min-h-[26px] rounded-lg border border-[#00E5FF]/50 bg-[#0F1733] text-[9px] font-bold text-[#00E5FF]"
          >
            SENS: {fineSens ? 'FINE' : 'ALTA'}
          </button>
        </div>
      </div>

      {/* Bottom-Center Floating Planet Selector Strip (Desktop / Wide Landscape) */}
      <div
        className={`absolute bottom-[calc(0.75rem+var(--safe-bottom))] left-44 right-48 z-20 hidden rounded-2xl border bg-[#070B19]/84 px-3 py-2 transition-colors lg:block ${
          telemetry.approachingId ? 'border-[#2CEAA3]/80' : 'border-[#00E5FF]/60'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#00E5FF]">
            <Navigation className="h-3 w-3" />
            {telemetry.approachingId ? (
              <span className="text-[#2CEAA3]">
                ★ IN AVVICINAMENTO A {telemetry.approachingName.toUpperCase()} ({telemetry.approachingKmK.toLocaleString('it-IT')} MILA KM)
              </span>
            ) : (
              'ROTTA AUTOMATICA (TOCCA UN PIANETA PER VOLARE VERSO DI LUI)'
            )}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenPlanetDetail(telemetry.approachingId ?? targetBody.id)}
              className="rounded-lg border border-[#394D8F] px-2 py-0.5 text-[10px] font-bold text-[#FFB703] hover:bg-[#17224A]"
            >
              Scheda {telemetry.approachingId ? telemetry.approachingName : targetBody.name}
            </button>
            {telemetry.canLandTarget ? (
              <button
                type="button"
                onClick={() => onOpenLandingSimulator(telemetry.landTargetId)}
                className="rounded-lg bg-[#2CEAA3] px-2.5 py-0.5 text-[10px] font-bold text-[#121629]"
              >
                Atterra su {telemetry.landTargetName}
              </button>
            ) : (
              targetBody.id !== 'sun' &&
              targetBody.id !== 'earth' && (
                <button
                  type="button"
                  onClick={() => onOpenLandingSimulator(targetBody.id)}
                  className="rounded-lg bg-[#2CEAA3] px-2.5 py-0.5 text-[10px] font-bold text-[#121629]"
                >
                  Atterra
                </button>
              )
            )}
          </div>
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {CELESTIAL_BODIES.map((b) => {
            const isApproaching = b.id === telemetry.approachingId;
            const isTarget = b.id === targetId;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => jumpToPlanetFocus(b.id, true)}
                className={`min-h-[30px] rounded-xl border px-3 py-1 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  isApproaching
                    ? 'border-[#2CEAA3] bg-[#2CEAA3] text-[#070B19] shadow-[0_0_12px_rgba(44,234,163,0.45)]'
                    : isTarget
                      ? 'border-[#00E5FF] bg-[#00E5FF] text-[#121629]'
                      : 'border-[#394D8F] bg-[#0F1733] text-[#F6F8FF] hover:border-[#00E5FF]'
                }`}
              >
                {isApproaching ? `★ ${b.name}` : b.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom-Right Floating Engine / Throttle / STOP / WARP Console */}
      <div className="absolute bottom-[calc(0.75rem+var(--safe-bottom))] right-[calc(0.75rem+var(--safe-right))] z-20 w-[158px] rounded-2xl border border-[#FFB703]/75 bg-[#070B19]/86 p-2 sm:w-44 sm:p-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={levelHorizon}
            className="min-h-[28px] flex-1 rounded-lg border border-[#FFB703]/60 bg-[#17224A] text-[10px] font-bold text-[#FFB703]"
          >
            LIVELLA
          </button>
          <button
            type="button"
            aria-label="Roll sinistra"
            onPointerDown={() => (shipRef.current.rollCmd = -1)}
            onPointerUp={() => (shipRef.current.rollCmd = 0)}
            onPointerLeave={() => (shipRef.current.rollCmd = 0)}
            onPointerCancel={() => (shipRef.current.rollCmd = 0)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#00E5FF]/60 bg-[#17224A] text-[#00E5FF]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Roll destra"
            onPointerDown={() => (shipRef.current.rollCmd = 1)}
            onPointerUp={() => (shipRef.current.rollCmd = 0)}
            onPointerLeave={() => (shipRef.current.rollCmd = 0)}
            onPointerCancel={() => (shipRef.current.rollCmd = 0)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#00E5FF]/60 bg-[#17224A] text-[#00E5FF]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2 grid grid-cols-12 gap-2">
          {/* Vertical Analog Throttle Track */}
          <div
            onPointerDown={(e) => {
              shipRef.current.dragThrottle = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              handleThrottlePointer(e);
            }}
            onPointerMove={(e) => {
              if (shipRef.current.dragThrottle) handleThrottlePointer(e);
            }}
            onPointerUp={(e) => {
              shipRef.current.dragThrottle = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={() => {
              shipRef.current.dragThrottle = false;
            }}
            className="relative col-span-5 flex h-24 touch-none flex-col justify-between rounded-xl border border-[#FF4D8D]/70 bg-[#0F1733] p-1 font-mono text-[8px] text-[#B7C3E8]"
          >
            <span className="text-right text-[#FF4D8D]">MAX</span>
            <span className="text-right text-[#00E5FF]">0</span>
            <span className="text-right text-[#FFB703]">REV</span>
            <div
              className="pointer-events-none absolute inset-x-1 h-4 rounded-md border border-[#00E5FF] bg-[#00E5FF]/35"
              style={{
                top: `${Math.max(4, Math.min(80, (1 - (throttleUI + 0.5) / 1.5) * 80))}%`,
              }}
            />
          </div>

          {/* STOP & WARP Buttons */}
          <div className="col-span-7 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={emergencyStop}
              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#E11D48] text-xs font-bold text-white shadow active:scale-95"
            >
              <OctagonX className="h-4 w-4" />
              <span>STOP</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('medium');
                setWarpActive((v) => !v);
              }}
              className={`flex flex-1 items-center justify-center gap-1 rounded-xl border text-xs font-bold transition-colors ${
                warpActive
                  ? 'border-[#00E5FF] bg-[#6366F1] text-white shadow-lg'
                  : 'border-[#6366F1] bg-[#252668] text-[#C7D2FE]'
              }`}
            >
              <Zap className="h-4 w-4 text-[#FF4D8D]" />
              <span>WARP</span>
            </button>
          </div>
        </div>

        <p className="mt-1.5 text-center font-mono text-[10px] font-bold text-[#FFB703] tabular-nums">
          {warpActive
            ? 'WARP 240%'
            : Math.abs(throttleUI) < 0.04
              ? 'FERMO (0%)'
              : `SPINTA ${Math.round(throttleUI * 100)}%`}
        </p>
      </div>
    </div>
  );
};
