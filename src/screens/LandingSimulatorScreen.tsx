import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Flame,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar';
import { getPlanetById } from '../data/solarSystemData';
import { getEnvironmentForPlanet } from '../data/surfaceExplorationData';
import { ChibiExpression, ChibiProfile } from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface LandingSimulatorScreenProps {
  planetId: string;
  chibiProfile: ChibiProfile;
  onMarkExplored: (planetId: string) => void;
  onBack: () => void;
  onStartSurfaceExploration: (planetId: string) => void;
}

type LandingOutcome = 'flying' | 'landed' | 'crashed';
type SteeringMode = 'cloche' | 'dpad';

interface ExhaustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'flame' | 'rcs' | 'dust';
}

const GAS_GIANT_IDS = new Set(['jupiter', 'saturn', 'uranus', 'neptune']);

export const LandingSimulatorScreen: React.FC<LandingSimulatorScreenProps> = ({
  planetId,
  chibiProfile,
  onMarkExplored,
  onBack,
  onStartSurfaceExploration,
}) => {
  const body = getPlanetById(planetId);
  const env = getEnvironmentForPlanet(planetId);
  const isGasGiant = GAS_GIANT_IDS.has(planetId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clocheRef = useRef<HTMLDivElement | null>(null);
  const leverRef = useRef<HTMLDivElement | null>(null);

  const gRatio = Number((env.gravityMs2 / 9.81).toFixed(2));
  const safeVerticalSpeed = Math.round(11 + Math.min(15, gRatio * 5.8));
  const safeHorizontalSpeed = Math.round(7 + Math.min(6, gRatio * 2.2));

  const [steeringMode, setSteeringMode] = useState<SteeringMode>('cloche');
  const [outcome, setOutcome] = useState<LandingOutcome>('flying');
  const [outcomeMsg, setOutcomeMsg] = useState<string>('');
  const [touchdownStats, setTouchdownStats] = useState({
    vSpeed: 0,
    tilt: 0,
    fuel: 100,
    onPad: false,
  });
  const [clocheKnob, setClocheKnob] = useState({ x: 0, y: 0 });
  const [leverPct, setLeverPct] = useState(0);

  const [hud, setHud] = useState({
    altitude: 320,
    vy: -4,
    vx: 0,
    fuel: 100,
    tiltDeg: 0,
    onPad: false,
    throttle: 0,
  });

  const simRef = useRef({
    x: 0, // -110..110 meters
    y: 320, // meters altitude
    vx: 6,
    vy: -4,
    tiltDeg: 0,
    fuel: 100,
    throttleLever: 0, // 0..1 analog lever
    keyThrust: false,
    clocheX: 0, // -1..1
    clochePointerId: null as number | null,
    leverPointerId: null as number | null,
    rcsLeft: false,
    rcsRight: false,
    keyLeft: false,
    keyRight: false,
    outcome: 'flying' as LandingOutcome,
    particles: [] as ExhaustParticle[],
    cloudsOffset: 0,
  });

  const resetSim = () => {
    simRef.current = {
      x: (Math.random() - 0.5) * 65,
      y: 320,
      vx: (Math.random() - 0.5) * 11,
      vy: -5.5,
      tiltDeg: 0,
      fuel: 100,
      throttleLever: 0,
      keyThrust: false,
      clocheX: 0,
      clochePointerId: null,
      leverPointerId: null,
      rcsLeft: false,
      rcsRight: false,
      keyLeft: false,
      keyRight: false,
      outcome: 'flying',
      particles: [],
      cloudsOffset: 0,
    };
    setOutcome('flying');
    setOutcomeMsg('');
    setClocheKnob({ x: 0, y: 0 });
    setLeverPct(0);
  };

  useEffect(() => {
    resetSim();
  }, [planetId]);

  // Keyboard flight controls
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        simRef.current.keyThrust = true;
      }
      if (k === 'arrowleft' || k === 'a') simRef.current.keyLeft = true;
      if (k === 'arrowright' || k === 'd') simRef.current.keyRight = true;
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w') simRef.current.keyThrust = false;
      if (k === 'arrowleft' || k === 'a') simRef.current.keyLeft = false;
      if (k === 'arrowright' || k === 'd') simRef.current.keyRight = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main physics + canvas renderer
  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    // Distinct planetary gravity feel, scaled cleanly for engaging 320m descent
    const simGravity = Math.max(2.6, Math.min(22, env.gravityMs2 * 0.92 + 1.4));
    const maxRetroAccel = simGravity * 2.35;

    const stars = Array.from({ length: 75 }, (_, i) => ({
      x: ((i * 89 + 17) % 1000) / 1000,
      y: ((i * 61 + 29) % 680) / 1000,
      r: 0.7 + (i % 3) * 0.55,
      a: 0.35 + (i % 4) * 0.16,
    }));

    const craters = Array.from({ length: 9 }, (_, i) => ({
      xFrac: 0.06 + i * 0.115 + ((i * 19) % 5) * 0.008,
      rx: 14 + (i % 4) * 11,
      ry: 4 + (i % 3) * 2.5,
      yOff: 12 + (i % 3) * 14,
    }));

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const s = simRef.current;
      s.cloudsOffset += dt * (isGasGiant ? 26 : 6);

      // Compute effective throttle & attitude input
      const targetThrottle = s.keyThrust ? 1 : s.throttleLever;
      const activeThrottle = s.fuel > 0 && s.outcome === 'flying' ? targetThrottle : 0;

      const rawSteer =
        s.clocheX +
        (s.rcsRight || s.keyRight ? 1 : 0) -
        (s.rcsLeft || s.keyLeft ? 1 : 0);
      const steer = Math.max(-1, Math.min(1, rawSteer));

      if (s.outcome === 'flying') {
        if (Math.abs(steer) > 0.06) {
          s.tiltDeg = Math.max(-38, Math.min(38, s.tiltDeg + steer * 78 * dt));
          // RCS cold-gas jets
          if (Math.random() < 0.7) {
            const side = steer > 0 ? -1 : 1;
            s.particles.push({
              x: s.x + side * 4.5,
              y: s.y + 5,
              vx: s.vx + side * 24,
              vy: s.vy + (Math.random() - 0.5) * 5,
              life: 0.22,
              maxLife: 0.22,
              size: 2.2,
              kind: 'rcs',
            });
          }
        } else {
          // Gentle gyro self-level damping
          s.tiltDeg *= Math.max(0, 1 - 1.35 * dt);
        }

        const tiltRad = (s.tiltDeg * Math.PI) / 180;
        let ax = 0;
        let ay = -simGravity;

        // Lateral RCS translation assist for precise pad alignment
        ax += steer * 5.2;

        if (activeThrottle > 0.02) {
          const thrust = activeThrottle * maxRetroAccel;
          ax += Math.sin(tiltRad) * thrust;
          ay += Math.cos(tiltRad) * thrust;
          s.fuel = Math.max(0, s.fuel - (10.5 * activeThrottle) * dt);

          // Main retro-rocket exhaust particles
          const count = activeThrottle > 0.55 ? 3 : 1;
          for (let i = 0; i < count; i++) {
            s.particles.push({
              x: s.x - Math.sin(tiltRad) * 5 + (Math.random() - 0.5) * 1.6,
              y: Math.max(1, s.y - 3),
              vx: s.vx - Math.sin(tiltRad) * (24 + activeThrottle * 24) + (Math.random() - 0.5) * 9,
              vy: s.vy - Math.cos(tiltRad) * (26 + activeThrottle * 26),
              life: 0.35 + activeThrottle * 0.2,
              maxLife: 0.55,
              size: 2.6 + activeThrottle * 2.8,
              kind: 'flame',
            });
          }

          // Ground-effect dust / cloud spray when firing near surface
          if (s.y < 52) {
            const dir = Math.random() > 0.5 ? 1 : -1;
            s.particles.push({
              x: s.x + dir * (4 + Math.random() * 8),
              y: 1.5,
              vx: dir * (16 + (1 - s.y / 52) * 32),
              vy: 4 + Math.random() * 7,
              life: 0.55,
              maxLife: 0.55,
              size: 3.5 + Math.random() * 3,
              kind: 'dust',
            });
          }
        }

        // Atmospheric drag & subtle wind on dense atmospheres
        const drag = env.pressureAtm > 0.2 ? 0.18 : 0.02;
        s.vx = (s.vx + ax * dt) * (1 - drag * dt);
        s.vy = (s.vy + ay * dt) * (1 - drag * dt);
        s.x = Math.max(-105, Math.min(105, s.x + s.vx * dt));
        s.y += s.vy * dt;

        // Touchdown check
        if (s.y <= 0) {
          s.y = 0;
          const vSpeed = Math.abs(s.vy);
          const hSpeed = Math.abs(s.vx);
          const onPad = Math.abs(s.x) <= 25;
          const mustHitPad = isGasGiant;
          const safeSpeed = vSpeed <= safeVerticalSpeed && hSpeed <= safeHorizontalSpeed;
          const safeTilt = Math.abs(s.tiltDeg) <= 18;
          const landedOk = safeSpeed && safeTilt && (!mustHitPad || onPad);

          setTouchdownStats({
            vSpeed: Number(vSpeed.toFixed(1)),
            tilt: Math.round(Math.abs(s.tiltDeg)),
            fuel: Math.round(s.fuel),
            onPad,
          });

          if (landedOk) {
            s.outcome = 'landed';
            setOutcome('landed');
            setOutcomeMsg(
              isGasGiant
                ? `Attracco impeccabile sulla piattaforma sospesa di ${body.name}!`
                : onPad
                  ? `Atterraggio da manuale al centro della zona di ${body.name}!`
                  : `Atterraggio morbido riuscito sulla superficie di ${body.name}!`
            );
            onMarkExplored(planetId);
            void triggerHaptic('success');
          } else {
            s.outcome = 'crashed';
            setOutcome('crashed');
            if (mustHitPad && !onPad) {
              setOutcomeMsg(
                `Hai mancato la piattaforma fluttuante tra le nubi di ${body.name}! Usa la cloche per allinearti al fascio ciano.`
              );
            } else if (!safeSpeed) {
              setOutcomeMsg(
                `Velocità di impatto eccessiva (${vSpeed.toFixed(1)} m/s, limite ${safeVerticalSpeed} m/s). Tira su la leva freno prima di toccare terra!`
              );
            } else {
              setOutcomeMsg(
                `Inclinazione eccessiva (${Math.round(Math.abs(s.tiltDeg))}°). Raddrizza il modulo guardando l'Orizzonte Artificiale!`
              );
            }
            void triggerHaptic('heavy');
          }
        }
      }

      // Particle simulation
      s.particles = s.particles
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: Math.max(0, p.y + p.vy * dt),
          life: p.life - dt,
        }))
        .filter((p) => p.life > 0);

      hudTimer += dt;
      if (hudTimer > 0.06) {
        hudTimer = 0;
        setHud({
          altitude: Math.max(0, Math.round(s.y)),
          vy: Number(s.vy.toFixed(1)),
          vx: Number(s.vx.toFixed(1)),
          fuel: Math.round(s.fuel),
          tiltDeg: Math.round(s.tiltDeg),
          onPad: Math.abs(s.x) <= 25,
          throttle: Math.round(activeThrottle * 100),
        });
      }

      // Draw viewport canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(260, Math.round(rect.width));
        const h = Math.max(220, Math.round(rect.height));
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // 1. Deep atmospheric gradient
          const sky = ctx.createLinearGradient(0, 0, 0, h);
          sky.addColorStop(0, '#040814');
          sky.addColorStop(0.32, env.skyTopColor);
          sky.addColorStop(0.76, env.skyHorizonColor);
          sky.addColorStop(1, env.terrainPrimaryColor);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, h);

          // 2. Stars in upper atmosphere
          const starVisibility = isGasGiant ? 0.55 : env.pressureAtm < 0.3 ? 0.95 : 0.45;
          for (const st of stars) {
            ctx.fillStyle = `rgba(246, 248, 255, ${st.a * starVisibility})`;
            ctx.beginPath();
            ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
            ctx.fill();
          }

          const groundY = h * 0.81;
          const worldToX = (wx: number) => w * 0.5 + (wx / 112) * (w * 0.46);
          const worldToY = (wy: number) => groundY - (wy / 345) * (groundY - 40);

          // 3. Environment surface: Gas Giant Cloud Deck OR Rocky Mountain Terrain
          if (isGasGiant) {
            // Swirling horizontal atmospheric cloud bands
            const bandColors = [
              env.skyHorizonColor,
              env.terrainPrimaryColor,
              env.terrainSecondaryColor,
              body.accentColor,
              env.terrainPrimaryColor,
            ];
            for (let i = 0; i < 6; i++) {
              const by = groundY - 12 + i * ((h - groundY + 24) / 5);
              ctx.fillStyle = bandColors[i % bandColors.length];
              ctx.globalAlpha = 0.85;
              ctx.beginPath();
              ctx.moveTo(0, by);
              for (let x = 0; x <= w; x += 28) {
                const wave =
                  Math.sin((x + s.cloudsOffset * (1 + i * 0.25)) * 0.014 + i) * (5 + i * 1.4);
                ctx.lineTo(x, by + wave);
              }
              ctx.lineTo(w, h);
              ctx.lineTo(0, h);
              ctx.closePath();
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          } else {
            // Distant mountain range silhouette
            ctx.fillStyle = env.terrainSecondaryColor;
            ctx.beginPath();
            ctx.moveTo(0, groundY);
            for (let i = 0; i <= 18; i++) {
              const px = (i / 18) * w;
              const ridge =
                Math.abs(Math.sin(i * 1.15 + 0.5)) * 28 + Math.cos(i * 2.3) * 8;
              ctx.lineTo(px, groundY - ridge);
            }
            ctx.lineTo(w, groundY + 12);
            ctx.lineTo(0, groundY + 12);
            ctx.closePath();
            ctx.fill();

            // Main foreground terrain
            const terrainGrad = ctx.createLinearGradient(0, groundY, 0, h);
            terrainGrad.addColorStop(0, env.terrainPrimaryColor);
            terrainGrad.addColorStop(1, env.terrainSecondaryColor);
            ctx.fillStyle = terrainGrad;
            ctx.fillRect(0, groundY, w, h - groundY);

            // Craters
            for (const c of craters) {
              const cx = c.xFrac * w;
              const cy = groundY + c.yOff;
              ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
              ctx.beginPath();
              ctx.ellipse(cx, cy, c.rx, c.ry, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.ellipse(cx, cy - 1, c.rx, c.ry, 0, Math.PI, Math.PI * 2);
              ctx.stroke();
            }
          }

          // 4. Glowing Landing Pad / Floating Station + Upward Beacon Light Cone
          const padLeft = worldToX(-25);
          const padRight = worldToX(25);
          const padW = padRight - padLeft;
          const padCenterX = (padLeft + padRight) * 0.5;
          const padAligned = Math.abs(s.x) <= 25;

          // Upward light guidance cone
          const coneGrad = ctx.createLinearGradient(padCenterX, groundY - 120, padCenterX, groundY);
          coneGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
          coneGrad.addColorStop(
            1,
            padAligned ? 'rgba(44, 234, 163, 0.22)' : 'rgba(0, 229, 255, 0.14)'
          );
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(padLeft + padW * 0.12, groundY - 125);
          ctx.lineTo(padRight - padW * 0.12, groundY - 125);
          ctx.lineTo(padRight, groundY);
          ctx.lineTo(padLeft, groundY);
          ctx.closePath();
          ctx.fill();

          if (isGasGiant) {
            // Hover station bottom thrusters
            const hoverPulse = 10 + Math.sin(now * 0.014) * 4;
            for (const offset of [-0.36, 0, 0.36]) {
              const tx = padCenterX + padW * offset;
              const jet = ctx.createLinearGradient(tx, groundY + 8, tx, groundY + 8 + hoverPulse);
              jet.addColorStop(0, 'rgba(0, 229, 255, 0.9)');
              jet.addColorStop(1, 'rgba(0, 229, 255, 0)');
              ctx.fillStyle = jet;
              ctx.beginPath();
              ctx.moveTo(tx - 6, groundY + 8);
              ctx.lineTo(tx + 6, groundY + 8);
              ctx.lineTo(tx, groundY + 12 + hoverPulse);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Metallic platform deck
          ctx.fillStyle = '#0F1733';
          ctx.fillRect(padLeft, groundY - 5, padW, 11);
          ctx.strokeStyle = padAligned ? '#2CEAA3' : '#00E5FF';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(padLeft, groundY - 5, padW, 11);

          // Blinking edge strobes
          const blink = Math.sin(now * 0.009) > 0;
          ctx.fillStyle = blink ? '#2CEAA3' : '#FFB703';
          ctx.beginPath();
          ctx.arc(padLeft + 5, groundY - 6, 3.2, 0, Math.PI * 2);
          ctx.arc(padRight - 5, groundY - 6, 3.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = '700 10px "Space Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = padAligned ? '#2CEAA3' : '#00E5FF';
          ctx.fillText(
            isGasGiant ? 'PIATTAFORMA FLUTTUANTE' : 'ZONA ATTERRAGGIO',
            padCenterX,
            groundY + 22
          );

          // 5. Left-edge altitude tape markings
          ctx.strokeStyle = 'rgba(183, 195, 232, 0.28)';
          ctx.fillStyle = 'rgba(183, 195, 232, 0.55)';
          ctx.font = '600 9px "Space Mono", monospace';
          ctx.textAlign = 'left';
          for (let alt = 50; alt <= 300; alt += 50) {
            const ty = worldToY(alt);
            ctx.beginPath();
            ctx.moveTo(8, ty);
            ctx.lineTo(18, ty);
            ctx.stroke();
            ctx.fillText(`${alt}m`, 22, ty + 3);
          }

          // 6. Exhaust, RCS & Ground-Effect Particles
          for (const p of s.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            if (p.kind === 'flame') {
              ctx.fillStyle = `rgba(255, ${Math.round(130 + alpha * 110)}, 24, ${alpha * 0.9})`;
            } else if (p.kind === 'rcs') {
              ctx.fillStyle = `rgba(0, 229, 255, ${alpha * 0.85})`;
            } else {
              ctx.fillStyle = `rgba(226, 232, 240, ${alpha * 0.48})`;
            }
            ctx.beginPath();
            ctx.arc(worldToX(p.x), worldToY(p.y), p.size * (0.5 + alpha * 0.6), 0, Math.PI * 2);
            ctx.fill();
          }

          // 7. Ground shadow directly below lander
          const lx = worldToX(s.x);
          const ly = worldToY(s.y) - 21;
          const shadowScale = Math.max(0.25, 1 - s.y / 280);
          ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * shadowScale})`;
          ctx.beginPath();
          ctx.ellipse(lx, groundY - 1, 22 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
          ctx.fill();

          // 8. Detailed Multi-Part Aerospace Lander
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate((s.tiltDeg * Math.PI) / 180);

          // Main analog retro-rocket flame
          if (activeThrottle > 0.03) {
            const flameLen = (14 + activeThrottle * 36) + Math.random() * 7;
            const flameW = 6 + activeThrottle * 5.5;
            const outer = ctx.createLinearGradient(0, 12, 0, 12 + flameLen);
            outer.addColorStop(0, '#FFFFFF');
            outer.addColorStop(0.28, '#FFE066');
            outer.addColorStop(0.65, '#FB8500');
            outer.addColorStop(1, 'rgba(255, 77, 141, 0)');
            ctx.fillStyle = outer;
            ctx.beginPath();
            ctx.moveTo(-flameW, 12);
            ctx.lineTo(flameW, 12);
            ctx.lineTo(0, 12 + flameLen);
            ctx.closePath();
            ctx.fill();
          }

          // Lateral RCS side jet flares
          if (steer > 0.08 && s.outcome === 'flying') {
            ctx.fillStyle = 'rgba(0, 229, 255, 0.85)';
            ctx.beginPath();
            ctx.moveTo(-13, -4);
            ctx.lineTo(-27 - Math.random() * 6, -7);
            ctx.lineTo(-27 - Math.random() * 6, -1);
            ctx.closePath();
            ctx.fill();
          }
          if (steer < -0.08 && s.outcome === 'flying') {
            ctx.fillStyle = 'rgba(0, 229, 255, 0.85)';
            ctx.beginPath();
            ctx.moveTo(13, -4);
            ctx.lineTo(27 + Math.random() * 6, -7);
            ctx.lineTo(27 + Math.random() * 6, -1);
            ctx.closePath();
            ctx.fill();
          }

          // Telescopic landing legs + footpads
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-11, 8);
          ctx.lineTo(-21, 20);
          ctx.moveTo(11, 8);
          ctx.lineTo(21, 20);
          ctx.moveTo(-14, 12);
          ctx.lineTo(-8, 12);
          ctx.moveTo(14, 12);
          ctx.lineTo(8, 12);
          ctx.stroke();

          ctx.fillStyle = '#FFB703';
          ctx.fillRect(-25, 19, 8, 2.8);
          ctx.fillRect(17, 19, 8, 2.8);

          // Main engine bell nozzle
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.moveTo(-6, 10);
          ctx.lineTo(6, 10);
          ctx.lineTo(8.5, 14);
          ctx.lineTo(-8.5, 14);
          ctx.closePath();
          ctx.fill();

          // Gold Kapton descent stage
          const goldGrad = ctx.createLinearGradient(-15, 0, 15, 0);
          goldGrad.addColorStop(0, '#B45309');
          goldGrad.addColorStop(0.45, '#FFB703');
          goldGrad.addColorStop(0.75, '#FDE047');
          goldGrad.addColorStop(1, '#92400E');
          ctx.fillStyle = goldGrad;
          ctx.beginPath();
          ctx.moveTo(-14, 1);
          ctx.lineTo(14, 1);
          ctx.lineTo(12, 11);
          ctx.lineTo(-12, 11);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 1;
          ctx.stroke();

          // White conical crew ascent cabin
          const cabinGrad = ctx.createLinearGradient(-12, -16, 12, 1);
          cabinGrad.addColorStop(0, '#FFFFFF');
          cabinGrad.addColorStop(0.65, '#E2E8F0');
          cabinGrad.addColorStop(1, '#94A3B8');
          ctx.fillStyle = cabinGrad;
          ctx.beginPath();
          ctx.moveTo(-8, -14);
          ctx.lineTo(8, -14);
          ctx.lineTo(13, 1);
          ctx.lineTo(-13, 1);
          ctx.closePath();
          ctx.fill();

          // Top antenna dish
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(0, -20);
          ctx.stroke();
          ctx.fillStyle = '#00E5FF';
          ctx.beginPath();
          ctx.arc(0, -21, 2.2, 0, Math.PI * 2);
          ctx.fill();

          // Glowing cyan porthole
          ctx.fillStyle = '#0B132B';
          ctx.beginPath();
          ctx.arc(0, -6.5, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#00E5FF';
          ctx.beginPath();
          ctx.arc(0, -6.5, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(-1.3, -7.8, 1.3, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          ctx.restore();
        }
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [body.accentColor, body.name, env, isGasGiant, onMarkExplored, planetId, safeHorizontalSpeed, safeVerticalSpeed]);

  // Cloche pointer interaction
  const updateCloche = (clientX: number, clientY: number) => {
    const el = clocheRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = dist > maxR ? maxR / dist : 1;
    const nx = (dx * clamped) / maxR;
    const ny = (dy * clamped) / maxR;
    simRef.current.clocheX = nx;
    setClocheKnob({ x: nx * maxR, y: ny * maxR * 0.45 });
  };

  const resetCloche = () => {
    simRef.current.clocheX = 0;
    simRef.current.clochePointerId = null;
    setClocheKnob({ x: 0, y: 0 });
  };

  // Vertical spring brake lever interaction
  const updateLever = (clientY: number) => {
    const el = leverRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, ratio));
    simRef.current.throttleLever = clamped;
    setLeverPct(Math.round(clamped * 100));
  };

  const resetLever = () => {
    simRef.current.throttleLever = 0;
    simRef.current.leverPointerId = null;
    setLeverPct(0);
  };

  const descentAbs = Math.abs(hud.vy);
  const speedStatus =
    descentAbs <= safeVerticalSpeed * 0.78
      ? 'text-[#2CEAA3]'
      : descentAbs <= safeVerticalSpeed
        ? 'text-[#FFB703]'
        : 'text-[#FF4D8D]';

  const tiltLabel =
    Math.abs(hud.tiltDeg) <= 3
      ? '0° RETTO'
      : `${Math.abs(hud.tiltDeg)}° ${hud.tiltDeg < 0 ? 'SX' : 'DX'}`;

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#070B19] text-[#F6F8FF] pt-safe pb-safe select-none">
      {/* Top Aerospace Header + 3 Telemetry Readout Cards */}
      <header className="z-20 border-b border-[#394D8F]/70 bg-[#0B1228] px-2 py-1 px-safe sm:px-4 sm:py-2 [@media(max-height:520px)]:py-1">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Torna indietro"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#394D8F] bg-[#17224A] text-[#00E5FF] hover:bg-[#202F63] sm:h-10 sm:w-10"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xs font-bold text-[#F6F8FF] sm:text-base">
                {isGasGiant ? `Stazione su ${body.name}` : `Atterraggio su ${body.name}`}
              </h1>
              <p className="truncate font-mono text-[9px] text-[#B7C3E8] sm:text-[11px]">
                Gravità {gRatio}x · Sicura ≤ {safeVerticalSpeed} m/s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {/* QUOTA */}
            <div className="min-w-[52px] rounded-lg border border-[#394D8F]/80 bg-[#121C3E] px-1.5 py-0.5 text-center font-mono sm:min-w-[68px] sm:rounded-xl sm:px-2.5 sm:py-1">
              <p className="text-[8px] text-[#B7C3E8] sm:text-[9px]">QUOTA</p>
              <p className="text-[11px] font-bold tabular-nums text-[#F6F8FF] sm:text-sm">
                {hud.altitude}m
              </p>
            </div>
            {/* DISCESA */}
            <div className="min-w-[58px] rounded-lg border border-[#394D8F]/80 bg-[#121C3E] px-1.5 py-0.5 text-center font-mono sm:min-w-[74px] sm:rounded-xl sm:px-2.5 sm:py-1">
              <p className="text-[8px] text-[#B7C3E8] sm:text-[9px]">DISCESA</p>
              <p className={`text-[11px] font-bold tabular-nums sm:text-sm ${speedStatus}`}>
                {descentAbs.toFixed(0)} m/s
              </p>
            </div>
            {/* CARBURANTE */}
            <div className="min-w-[60px] rounded-lg border border-[#394D8F]/80 bg-[#121C3E] px-1.5 py-0.5 font-mono sm:min-w-[76px] sm:rounded-xl sm:px-2.5 sm:py-1">
              <div className="flex items-center justify-between text-[8px] text-[#B7C3E8] sm:text-[9px]">
                <span>CARB.</span>
                <span className="font-bold text-[#FFB703]">{hud.fuel}%</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#070B19] sm:mt-1">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${hud.fuel}%`,
                    backgroundColor: hud.fuel > 25 ? '#FFB703' : '#FF4D8D',
                  }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={resetSim}
              aria-label="Riprova discesa"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#394D8F] bg-[#17224A] text-[#FFB703] hover:bg-[#202F63] sm:h-10 sm:w-10"
            >
              <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Vertical Descent Viewport */}
      <div className="relative flex-1 min-h-0">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* SpaceBloom Pilot Tip Banner */}
        <div className="pointer-events-none absolute inset-x-2 top-1.5 z-10 flex justify-center sm:inset-x-3 sm:top-2.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#FFB703]/45 bg-[#070B19]/82 px-2.5 py-1 text-[10px] leading-snug text-[#FFF9E8] shadow-lg sm:gap-2 sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-xs">
            <div className="hidden shrink-0 sm:block [@media(max-height:540px)]:hidden">
              <ChibiAvatar
                profile={chibiProfile}
                expression={ChibiExpression.ROCKET}
                size={26}
                showBadge={false}
              />
            </div>
            <span className="font-semibold">
              {isGasGiant
                ? `Atterra sulla piattaforma fluttuante di ${body.name}!`
                : hud.onPad
                  ? `Allineato! Usa la leva freno per scendere sotto ${safeVerticalSpeed} m/s.`
                  : `Allinea il lander sul fascio ciano e tieni l'Orizzonte dritto!`}
            </span>
          </div>
        </div>

        {/* Outcome Modal Overlay */}
        {outcome !== 'flying' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#040712]/78 p-4">
            <div className="w-full max-w-md rounded-3xl border-2 border-[#394D8F] bg-[#0F1733] p-6 text-center shadow-2xl">
              <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#17224A] px-3 py-1 font-mono text-xs font-bold">
                {outcome === 'landed' ? (
                  <>
                    <ShieldCheck className="h-4 w-4 text-[#2CEAA3]" />
                    <span className="text-[#2CEAA3]">MISSIONE RIUSCITA</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#FF4D8D]" />
                    <span className="text-[#FF4D8D]">IMPATTO RILEVATO</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F6F8FF]">
                {outcome === 'landed'
                  ? `Benvenuto su ${body.name}!`
                  : 'Riprova la discesa!'}
              </h2>
              <p className="mt-2 text-sm text-[#B7C3E8]">{outcomeMsg}</p>

              {/* Flight Recorder Summary */}
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-[#394D8F]/60 bg-[#070B19] p-3 font-mono text-xs">
                <div>
                  <p className="text-[10px] text-[#B7C3E8]">IMPATTO</p>
                  <p className="mt-0.5 font-bold text-[#F6F8FF]">{touchdownStats.vSpeed} m/s</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#B7C3E8]">ASSETTO</p>
                  <p className="mt-0.5 font-bold text-[#00E5FF]">{touchdownStats.tilt}°</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#B7C3E8]">CARB.</p>
                  <p className="mt-0.5 font-bold text-[#FFB703]">{touchdownStats.fuel}%</p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                {outcome === 'landed' && (
                  <button
                    type="button"
                    onClick={() => onStartSurfaceExploration(planetId)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2CEAA3] px-5 py-3 text-sm font-bold text-[#121629] hover:bg-[#49f0b2]"
                  >
                    <Compass className="h-5 w-5" />
                    <span>Sbarca ed Esplora la Superficie</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetSim}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FFB703] px-5 py-2.5 text-sm font-bold text-[#121629] hover:bg-[#ffc633]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Nuova Discesa</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Aerospace Descent Console (CONSOLE DISCESA) */}
      <footer className="z-20 border-t-2 border-[#394D8F] bg-[#0B1228] px-2 py-1.5 px-safe sm:px-5 sm:py-2.5 [@media(max-height:540px)]:py-1">
        <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-5">
          {/* LEFT: CLOCHE | D-PAD Attitude Control */}
          <div className="flex min-w-0 flex-col items-center gap-1">
            <div className="inline-flex rounded-lg border border-[#394D8F] bg-[#121C3E] p-0.5 font-mono text-[8px] font-bold sm:text-[10px]">
              <button
                type="button"
                onClick={() => setSteeringMode('cloche')}
                className={`rounded-md px-1.5 py-0.5 sm:px-2 ${
                  steeringMode === 'cloche'
                    ? 'bg-[#00E5FF] text-[#070B19]'
                    : 'text-[#B7C3E8]'
                }`}
              >
                CLOCHE
              </button>
              <button
                type="button"
                onClick={() => setSteeringMode('dpad')}
                className={`rounded-md px-1.5 py-0.5 sm:px-2 ${
                  steeringMode === 'dpad'
                    ? 'bg-[#00E5FF] text-[#070B19]'
                    : 'text-[#B7C3E8]'
                }`}
              >
                D-PAD
              </button>
            </div>

            {steeringMode === 'cloche' ? (
              <div
                ref={clocheRef}
                onPointerDown={(e) => {
                  simRef.current.clochePointerId = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateCloche(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (simRef.current.clochePointerId === e.pointerId) {
                    updateCloche(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={(e) => {
                  if (simRef.current.clochePointerId === e.pointerId) {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    resetCloche();
                  }
                }}
                onPointerCancel={resetCloche}
                onLostPointerCapture={resetCloche}
                className="relative flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-[#394D8F] bg-[#070B19] shadow-inner sm:h-26 sm:w-26 [@media(max-height:540px)]:h-15 [@media(max-height:540px)]:w-15"
              >
                <div className="pointer-events-none h-8 w-8 rounded-full border border-dashed border-[#00E5FF]/35 sm:h-11 sm:w-11" />
                <div className="pointer-events-none absolute inset-x-2 top-1/2 h-px bg-[#394D8F]/50 sm:inset-x-3" />
                <div
                  style={{
                    transform: `translate(${clocheKnob.x}px, ${clocheKnob.y}px)`,
                  }}
                  className="pointer-events-none flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#00E5FF] bg-[#17224A] shadow-[0_0_14px_rgba(0,229,255,0.45)] sm:h-11 sm:w-11"
                >
                  <div className="h-2.5 w-2.5 rounded-full bg-[#00E5FF] sm:h-3 sm:w-3" />
                </div>
              </div>
            ) : (
              <div className="flex h-16 items-center gap-1.5 sm:h-26 sm:gap-2 [@media(max-height:540px)]:h-15">
                <button
                  type="button"
                  onPointerDown={() => {
                    simRef.current.rcsLeft = true;
                  }}
                  onPointerUp={() => {
                    simRef.current.rcsLeft = false;
                  }}
                  onPointerLeave={() => {
                    simRef.current.rcsLeft = false;
                  }}
                  className="flex h-12 w-10 items-center justify-center rounded-xl border-2 border-[#394D8F] bg-[#17224A] font-mono text-sm font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#070B19] sm:h-16 sm:w-16 sm:rounded-2xl sm:text-lg"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    simRef.current.rcsRight = true;
                  }}
                  onPointerUp={() => {
                    simRef.current.rcsRight = false;
                  }}
                  onPointerLeave={() => {
                    simRef.current.rcsRight = false;
                  }}
                  className="flex h-12 w-10 items-center justify-center rounded-xl border-2 border-[#394D8F] bg-[#17224A] font-mono text-sm font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#070B19] sm:h-16 sm:w-16 sm:rounded-2xl sm:text-lg"
                >
                  ▶
                </button>
              </div>
            )}
          </div>

          {/* CENTER: Real-Time Artificial Horizon Instrument + RCS Nudges */}
          <div className="flex flex-col items-center gap-1 sm:gap-1.5">
            <span className="font-mono text-[8px] font-bold tracking-wider text-[#00E5FF] sm:text-[10px]">
              <span className="sm:hidden">{tiltLabel}</span>
              <span className="hidden sm:inline">ORIZZONTE · {tiltLabel}</span>
            </span>

            {/* Attitude Indicator Sphere */}
            <div className="relative h-14 w-14 overflow-hidden rounded-full border-2 border-[#394D8F] bg-[#070B19] shadow-inner sm:h-24 sm:w-24 [@media(max-height:540px)]:h-13 [@media(max-height:540px)]:w-13">
              <div
                className="absolute -inset-6 transition-transform duration-75"
                style={{ transform: `rotate(${-hud.tiltDeg}deg)` }}
              >
                <div className="h-1/2 w-full bg-gradient-to-b from-[#0C4A6E] to-[#0284C7]" />
                <div className="h-0.5 w-full bg-[#F6F8FF]" />
                <div className="h-1/2 w-full bg-gradient-to-b from-[#5C3A21] to-[#2B1810]" />
              </div>
              {/* Fixed Center Wings Reference */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="flex items-center gap-1">
                  <div className="h-0.5 w-3.5 bg-[#FFB703] sm:w-5" />
                  <div className="h-1.5 w-1.5 rounded-full border border-[#FFB703] bg-[#070B19] sm:h-2 sm:w-2" />
                  <div className="h-0.5 w-3.5 bg-[#FFB703] sm:w-5" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onPointerDown={() => {
                  simRef.current.rcsLeft = true;
                }}
                onPointerUp={() => {
                  simRef.current.rcsLeft = false;
                }}
                onPointerLeave={() => {
                  simRef.current.rcsLeft = false;
                }}
                className="rounded-md border border-[#394D8F] bg-[#17224A] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#B7C3E8] active:bg-[#00E5FF] active:text-[#070B19] sm:rounded-lg sm:px-2 sm:py-1 sm:text-[10px]"
              >
                ◀ RCS
              </button>
              <span
                className={`hidden rounded-lg border border-[#394D8F]/70 bg-[#070B19] px-2 py-1 font-mono text-[10px] font-bold tabular-nums sm:inline-block ${speedStatus}`}
              >
                {descentAbs.toFixed(0)} m/s
              </span>
              <button
                type="button"
                onPointerDown={() => {
                  simRef.current.rcsRight = true;
                }}
                onPointerUp={() => {
                  simRef.current.rcsRight = false;
                }}
                onPointerLeave={() => {
                  simRef.current.rcsRight = false;
                }}
                className="rounded-md border border-[#394D8F] bg-[#17224A] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#B7C3E8] active:bg-[#00E5FF] active:text-[#070B19] sm:rounded-lg sm:px-2 sm:py-1 sm:text-[10px]"
              >
                RCS ▶
              </button>
            </div>
          </div>

          {/* RIGHT: Analog Vertical Spring Brake Lever (LEVA FRENO A MOLLA) */}
          <div className="flex min-w-0 flex-col items-center gap-1 sm:gap-1.5">
            <span className="font-mono text-[8px] font-bold tracking-wider text-[#FFB703] sm:text-[10px]">
              FRENO · {hud.throttle}%
            </span>

            <div className="flex items-center gap-2">
              {/* Vertical Analog Track */}
              <div
                ref={leverRef}
                onPointerDown={(e) => {
                  simRef.current.leverPointerId = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateLever(e.clientY);
                  void triggerHaptic('light');
                }}
                onPointerMove={(e) => {
                  if (simRef.current.leverPointerId === e.pointerId) {
                    updateLever(e.clientY);
                  }
                }}
                onPointerUp={(e) => {
                  if (simRef.current.leverPointerId === e.pointerId) {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    resetLever();
                  }
                }}
                onPointerCancel={resetLever}
                onLostPointerCapture={resetLever}
                className="relative flex h-16 w-12 touch-none flex-col items-center justify-end overflow-hidden rounded-xl border-2 border-[#394D8F] bg-[#070B19] p-1 sm:h-26 sm:w-20 sm:rounded-2xl [@media(max-height:540px)]:h-15 [@media(max-height:540px)]:w-12"
              >
                {/* Live thrust fill bar */}
                <div
                  className="pointer-events-none absolute inset-x-1 bottom-1 rounded-lg bg-gradient-to-t from-[#00E5FF]/35 via-[#FFB703]/60 to-[#FF4D8D]/85 transition-all duration-75 sm:rounded-xl"
                  style={{ height: `${Math.max(6, Math.max(leverPct, hud.throttle))}%` }}
                />

                {/* Scale ticks */}
                <div className="pointer-events-none absolute inset-y-1.5 right-1 flex flex-col justify-between font-mono text-[7px] text-[#B7C3E8]/70 sm:inset-y-2 sm:right-1.5 sm:text-[8px]">
                  <span>100</span>
                  <span>50</span>
                  <span>0</span>
                </div>

                {/* Ribbed Metallic Handle */}
                <div
                  style={{
                    bottom: `${Math.max(4, Math.min(72, Math.max(leverPct, hud.throttle) * 0.72))}%`,
                  }}
                  className="pointer-events-none absolute inset-x-1 flex h-5 items-center justify-center rounded-lg border-2 border-[#FFB703] bg-[#1F2D5C] shadow-lg sm:inset-x-1.5 sm:h-7 sm:rounded-xl"
                >
                  <Flame className="h-3 w-3 text-[#FFB703] sm:h-3.5 sm:w-3.5" />
                </div>
              </div>

              {/* Quick Full-Brake Hold Button for keyboard/thumb accessibility */}
              <button
                type="button"
                onPointerDown={() => {
                  simRef.current.keyThrust = true;
                  void triggerHaptic('light');
                }}
                onPointerUp={() => {
                  simRef.current.keyThrust = false;
                }}
                onPointerLeave={() => {
                  simRef.current.keyThrust = false;
                }}
                className="hidden h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#FFB703] bg-[#FFB703] px-3 font-mono text-[10px] font-bold text-[#121629] shadow-lg active:scale-95 active:bg-[#FB8500] sm:flex sm:h-26"
              >
                <Flame className="h-5 w-5" />
                <span>MAX</span>
                <span>FRENO</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
