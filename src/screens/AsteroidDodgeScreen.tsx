import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar';
import { ChibiExpression, ChibiProfile } from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface AsteroidDodgeScreenProps {
  chibiProfile: ChibiProfile;
  bestScore: number;
  onSaveHighScore: (score: number) => void;
  onExitGame: () => void;
}

interface Asteroid {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  rot: number;
  vrot: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  vertices: number[];
  shade: string;
}

interface Laser {
  x: number;
  y: number;
  vx: number;
}

interface PowerUp {
  x: number;
  y: number;
  kind: 'shield' | 'bonus' | 'triple';
  pulse: number;
}

interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface JourneyStage {
  from: string;
  to: string;
  planetPrimary: string;
  planetSecondary: string;
  planetHalo: string;
  hasRings?: boolean;
  ringColor?: string;
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    from: 'Terra',
    to: 'Marte',
    planetPrimary: '#D95D39',
    planetSecondary: '#6E2514',
    planetHalo: 'rgba(235, 114, 72, 0.35)',
  },
  {
    from: 'Marte',
    to: 'Giove',
    planetPrimary: '#D6A46E',
    planetSecondary: '#6A4728',
    planetHalo: 'rgba(232, 187, 134, 0.30)',
  },
  {
    from: 'Giove',
    to: 'Saturno',
    planetPrimary: '#E3C37A',
    planetSecondary: '#7A6330',
    planetHalo: 'rgba(235, 206, 132, 0.28)',
    hasRings: true,
    ringColor: '#E8D5A3',
  },
  {
    from: 'Saturno',
    to: 'Urano',
    planetPrimary: '#76D7EA',
    planetSecondary: '#206878',
    planetHalo: 'rgba(118, 215, 234, 0.34)',
    hasRings: true,
    ringColor: '#B5EDF7',
  },
  {
    from: 'Urano',
    to: 'Nettuno',
    planetPrimary: '#3B82F6',
    planetSecondary: '#172554',
    planetHalo: 'rgba(59, 130, 246, 0.36)',
  },
  {
    from: 'Nettuno',
    to: 'Plutone',
    planetPrimary: '#C4B5A0',
    planetSecondary: '#52473D',
    planetHalo: 'rgba(196, 181, 160, 0.26)',
  },
];

const POINTS_PER_STAGE = 420;
const MAX_LIVES = 4;

export const AsteroidDodgeScreen: React.FC<AsteroidDodgeScreenProps> = ({
  chibiProfile,
  bestScore,
  onSaveHighScore,
  onExitGame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [stageBanner, setStageBanner] = useState<string | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    lives: MAX_LIVES,
    shieldSec: 0,
    tripleSec: 0,
    stageIdx: 0,
    stagePct: 0,
  });

  const gameRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    shipX: 0.5,
    shipY: 0.84,
    shipVelX: 0,
    score: 0,
    lives: MAX_LIVES,
    shieldSec: 0,
    tripleSec: 0,
    invulnSec: 0,
    spawnTimer: 0.3,
    powerTimer: 5.5,
    autoFireTimer: 0,
    lastStageIdx: 0,
    screenShake: 0,
    asteroids: [] as Asteroid[],
    lasers: [] as Laser[],
    powerUps: [] as PowerUp[],
    particles: [] as DebrisParticle[],
    dragging: false,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const saveHighScoreRef = useRef(onSaveHighScore);
  saveHighScoreRef.current = onSaveHighScore;

  const startGame = () => {
    void triggerHaptic('medium');
    gameRef.current = {
      phase: 'playing',
      shipX: 0.5,
      shipY: 0.84,
      shipVelX: 0,
      score: 0,
      lives: MAX_LIVES,
      shieldSec: 0,
      tripleSec: 0,
      invulnSec: 0,
      spawnTimer: 0.35,
      powerTimer: 6,
      autoFireTimer: 0.12,
      lastStageIdx: 0,
      screenShake: 0,
      asteroids: [],
      lasers: [],
      powerUps: [],
      particles: [],
      dragging: false,
    };
    setStageBanner(null);
    setHud({
      score: 0,
      lives: MAX_LIVES,
      shieldSec: 0,
      tripleSec: 0,
      stageIdx: 0,
      stagePct: 0,
    });
    setPhase('playing');
  };

  const spawnBlasterVolley = () => {
    const g = gameRef.current;
    if (g.phase !== 'playing') return;
    if (g.tripleSec > 0) {
      g.lasers.push(
        { x: g.shipX - 0.025, y: g.shipY - 0.03, vx: -0.14 },
        { x: g.shipX, y: g.shipY - 0.045, vx: 0 },
        { x: g.shipX + 0.025, y: g.shipY - 0.03, vx: 0.14 }
      );
    } else {
      g.lasers.push(
        { x: g.shipX - 0.022, y: g.shipY - 0.028, vx: 0 },
        { x: g.shipX + 0.022, y: g.shipY - 0.028, vx: 0 }
      );
    }
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (k === ' ') {
        e.preventDefault();
        spawnBlasterVolley();
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const stars = Array.from({ length: 110 }, (_, i) => ({
      x: ((i * 83 + 11) % 1000) / 1000,
      y: ((i * 47 + 29) % 1000) / 1000,
      speed: 0.14 + (i % 5) * 0.14,
      size: 0.9 + (i % 3) * 0.65,
      alpha: 0.35 + (i % 4) * 0.17,
    }));

    const spawnExplosion = (x: number, y: number, count: number, palette: string[]) => {
      const g = gameRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.14 + Math.random() * 0.52;
        g.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.28 + Math.random() * 0.35,
          maxLife: 0.63,
          size: 2.2 + Math.random() * 3.8,
          color: palette[i % palette.length],
        });
      }
    };

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const g = gameRef.current;

      const starBoost = g.phase === 'playing' ? 1.35 : 0.45;
      for (const st of stars) {
        st.y = (st.y + st.speed * starBoost * dt) % 1;
      }

      if (g.screenShake > 0) {
        g.screenShake = Math.max(0, g.screenShake - dt * 2.8);
      }

      if (g.phase === 'playing') {
        const k = keysRef.current;
        const dx = (k['arrowright'] || k['d'] ? 1 : 0) - (k['arrowleft'] || k['a'] ? 1 : 0);
        const dy = (k['arrowdown'] || k['s'] ? 1 : 0) - (k['arrowup'] || k['w'] ? 1 : 0);

        const prevX = g.shipX;
        g.shipX = Math.max(0.07, Math.min(0.93, g.shipX + dx * 0.78 * dt));
        g.shipY = Math.max(0.66, Math.min(0.89, g.shipY + dy * 0.5 * dt));
        g.shipVelX = (g.shipX - prevX) / Math.max(dt, 0.008);

        g.score += dt * 22;
        g.shieldSec = Math.max(0, g.shieldSec - dt);
        g.tripleSec = Math.max(0, g.tripleSec - dt);
        g.invulnSec = Math.max(0, g.invulnSec - dt);

        // Interplanetary stage progression
        const rawStageIdx = Math.floor(g.score / POINTS_PER_STAGE);
        const clampedStageIdx = Math.min(JOURNEY_STAGES.length - 1, rawStageIdx);
        if (clampedStageIdx > g.lastStageIdx) {
          g.lastStageIdx = clampedStageIdx;
          const reached = JOURNEY_STAGES[clampedStageIdx - 1]?.to ?? 'Marte';
          const next = JOURNEY_STAGES[clampedStageIdx].to;
          setStageBanner(`Raggiunto ${reached}! Rotta verso ${next}`);
          void triggerHaptic('success');
          window.setTimeout(() => setStageBanner(null), 2600);
        }

        // Auto-firing twin plasma cannons
        g.autoFireTimer -= dt;
        if (g.autoFireTimer <= 0) {
          g.autoFireTimer = g.tripleSec > 0 ? 0.16 : 0.21;
          spawnBlasterVolley();
        }

        // Spawn craggy asteroids
        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0) {
          const difficulty = Math.min(2.1, 1 + g.score / 1100);
          g.spawnTimer = Math.max(0.24, 0.72 / difficulty);
          const isLarge = Math.random() > 0.68;
          const r = isLarge
            ? 0.046 + Math.random() * 0.022
            : 0.026 + Math.random() * 0.02;
          const verts = Array.from({ length: 9 }, () => 0.74 + Math.random() * 0.34);
          g.asteroids.push({
            x: 0.08 + Math.random() * 0.84,
            y: -0.07,
            r,
            vy: (0.26 + Math.random() * 0.24) * difficulty,
            vx: (Math.random() - 0.5) * 0.11,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 3.4,
            hp: isLarge ? 2 : 1,
            maxHp: isLarge ? 2 : 1,
            hitFlash: 0,
            vertices: verts,
            shade: isLarge ? '#5A4A42' : '#64748B',
          });
        }

        // Spawn glowing power-up orbs
        g.powerTimer -= dt;
        if (g.powerTimer <= 0) {
          g.powerTimer = 6.5 + Math.random() * 4.5;
          const roll = Math.random();
          g.powerUps.push({
            x: 0.12 + Math.random() * 0.76,
            y: -0.05,
            kind: roll < 0.38 ? 'shield' : roll < 0.7 ? 'triple' : 'bonus',
            pulse: 0,
          });
        }

        // Move lasers
        g.lasers = g.lasers
          .map((l) => ({
            ...l,
            x: l.x + l.vx * dt,
            y: l.y - 1.38 * dt,
          }))
          .filter((l) => l.y > -0.06 && l.x > -0.05 && l.x < 1.05);

        // Update asteroids & collisions
        const surviving: Asteroid[] = [];
        for (const a of g.asteroids) {
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          a.rot += a.vrot * dt;
          a.hitFlash = Math.max(0, a.hitFlash - dt * 5);

          // Check blaster hits
          const hitIdx = g.lasers.findIndex(
            (l) => Math.hypot(l.x - a.x, l.y - a.y) < a.r + 0.022
          );
          if (hitIdx >= 0) {
            g.lasers.splice(hitIdx, 1);
            a.hp -= 1;
            a.hitFlash = 1;
            if (a.hp <= 0) {
              g.score += a.maxHp > 1 ? 65 : 35;
              spawnExplosion(a.x, a.y, a.maxHp > 1 ? 22 : 14, [
                '#FFFBEB',
                '#FFB703',
                '#FB8500',
                '#FF4D8D',
              ]);
              void triggerHaptic('light');
              continue;
            } else {
              spawnExplosion(a.x, a.y, 6, ['#00E5FF', '#FFFBEB']);
            }
          }

          // Check ship collision
          if (Math.hypot(a.x - g.shipX, a.y - g.shipY) < a.r + 0.038) {
            if (g.shieldSec > 0) {
              g.score += 40;
              spawnExplosion(a.x, a.y, 16, ['#00E5FF', '#7DD3FC', '#FFFFFF']);
              void triggerHaptic('light');
              continue;
            } else if (g.invulnSec <= 0) {
              g.lives -= 1;
              g.invulnSec = 1.5;
              g.screenShake = 1;
              spawnExplosion(a.x, a.y, 20, ['#FF4D8D', '#FFB703', '#FFFFFF']);
              void triggerHaptic('heavy');
              if (g.lives <= 0) {
                g.phase = 'gameover';
                const finalScore = Math.round(g.score);
                saveHighScoreRef.current(finalScore);
                setHud((prev) => ({ ...prev, score: finalScore, lives: 0 }));
                setPhase('gameover');
              }
              continue;
            }
          }

          if (a.y < 1.12) surviving.push(a);
        }
        g.asteroids = surviving;

        // Powerups
        g.powerUps = g.powerUps
          .map((p) => ({ ...p, y: p.y + 0.25 * dt, pulse: p.pulse + dt * 6 }))
          .filter((p) => {
            if (Math.hypot(p.x - g.shipX, p.y - g.shipY) < 0.068) {
              if (p.kind === 'shield') g.shieldSec = 7;
              else if (p.kind === 'triple') g.tripleSec = 7;
              else g.score += 140;
              spawnExplosion(p.x, p.y, 14, ['#FFE066', '#00E5FF', '#FFFFFF']);
              void triggerHaptic('success');
              return false;
            }
            return p.y < 1.08;
          });

        hudTimer += dt;
        if (hudTimer > 0.07) {
          hudTimer = 0;
          const stageIdx = Math.min(
            JOURNEY_STAGES.length - 1,
            Math.floor(g.score / POINTS_PER_STAGE)
          );
          const stagePct = Math.min(
            100,
            Math.round(((g.score % POINTS_PER_STAGE) / POINTS_PER_STAGE) * 100)
          );
          setHud({
            score: Math.round(g.score),
            lives: g.lives,
            shieldSec: Math.ceil(g.shieldSec),
            tripleSec: Math.ceil(g.tripleSec),
            stageIdx,
            stagePct,
          });
        }
      }

      // Update particles always (so explosion finishes smoothly)
      g.particles = g.particles
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          life: p.life - dt,
        }))
        .filter((p) => p.life > 0);

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(260, Math.round(rect.width));
        const h = Math.max(320, Math.round(rect.height));
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Screen shake on damage
          if (g.screenShake > 0) {
            ctx.translate(
              (Math.random() - 0.5) * 10 * g.screenShake,
              (Math.random() - 0.5) * 10 * g.screenShake
            );
          }

          // 1. Deep space gradient
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, '#030612');
          bg.addColorStop(0.55, '#070D24');
          bg.addColorStop(1, '#040816');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // 2. Parallax warp starfield streaks
          for (const st of stars) {
            ctx.fillStyle = `rgba(246, 248, 255, ${st.alpha})`;
            const streakH = st.size * (g.phase === 'playing' ? 4.2 : 1.6);
            ctx.fillRect(st.x * w, st.y * h, st.size, streakH);
          }

          // 3. Giant Approaching Destination Planet in Background!
          const stageIdx = Math.min(
            JOURNEY_STAGES.length - 1,
            Math.floor(g.score / POINTS_PER_STAGE)
          );
          const stage = JOURNEY_STAGES[stageIdx];
          const progress = (g.score % POINTS_PER_STAGE) / POINTS_PER_STAGE;
          const minDim = Math.min(w, h);
          const planetR = minDim * (0.19 + progress * 0.24);
          const planetX = w * 0.72 - progress * w * 0.16;
          const planetY = h * 0.16 + progress * h * 0.24;

          // Atmospheric halo
          const halo = ctx.createRadialGradient(
            planetX,
            planetY,
            planetR * 0.72,
            planetX,
            planetY,
            planetR * 1.42
          );
          halo.addColorStop(0, stage.planetHalo);
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(planetX, planetY, planetR * 1.42, 0, Math.PI * 2);
          ctx.fill();

          // Back ring if ringed destination
          if (stage.hasRings) {
            ctx.save();
            ctx.translate(planetX, planetY);
            ctx.rotate(-0.28);
            ctx.strokeStyle = stage.ringColor ?? '#E8D5A3';
            ctx.lineWidth = planetR * 0.22;
            ctx.globalAlpha = 0.5;
            ctx.beginPath();
            ctx.ellipse(0, 0, planetR * 1.95, planetR * 0.44, 0, Math.PI, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Planet lit body
          const pGrad = ctx.createRadialGradient(
            planetX - planetR * 0.35,
            planetY - planetR * 0.32,
            planetR * 0.12,
            planetX,
            planetY,
            planetR
          );
          pGrad.addColorStop(0, stage.planetPrimary);
          pGrad.addColorStop(0.65, stage.planetSecondary);
          pGrad.addColorStop(1, '#040816');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(planetX, planetY, planetR, 0, Math.PI * 2);
          ctx.fill();

          // Front ring if ringed
          if (stage.hasRings) {
            ctx.save();
            ctx.translate(planetX, planetY);
            ctx.rotate(-0.28);
            ctx.strokeStyle = stage.ringColor ?? '#E8D5A3';
            ctx.lineWidth = planetR * 0.22;
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            ctx.ellipse(0, 0, planetR * 1.95, planetR * 0.44, 0, 0, Math.PI);
            ctx.stroke();
            ctx.restore();
          }

          // 4. Glowing Power-Up Orbs
          for (const p of g.powerUps) {
            const px = p.x * w;
            const py = p.y * h;
            const pulseR = 16 + Math.sin(p.pulse) * 3;
            const orbColor =
              p.kind === 'shield' ? '#00E5FF' : p.kind === 'triple' ? '#FF4D8D' : '#FFB703';
            const glow = ctx.createRadialGradient(px, py, 2, px, py, pulseR * 1.8);
            glow.addColorStop(0, orbColor);
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(px, py, pulseR * 1.8, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = orbColor;
            ctx.beginPath();
            ctx.arc(px, py, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = '700 11px "Space Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#070B19';
            ctx.fillText(p.kind === 'shield' ? 'S' : p.kind === 'triple' ? '3X' : '+', px, py + 4);
          }

          // 5. Twin Cyan Plasma Bolts with Light Bloom
          for (const l of g.lasers) {
            const lx = l.x * w;
            const ly = l.y * h;
            ctx.fillStyle = 'rgba(0, 229, 255, 0.32)';
            ctx.fillRect(lx - 5, ly - 16, 10, 26);
            ctx.fillStyle = '#00E5FF';
            ctx.fillRect(lx - 2.2, ly - 14, 4.4, 22);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(lx - 1, ly - 12, 2, 16);
          }

          // 6. Craggy Shaded Asteroids
          for (const a of g.asteroids) {
            const ax = a.x * w;
            const ay = a.y * h;
            const ar = a.r * minDim;
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(a.rot);

            const rockGrad = ctx.createRadialGradient(-ar * 0.3, -ar * 0.3, ar * 0.1, 0, 0, ar);
            if (a.hitFlash > 0.2) {
              rockGrad.addColorStop(0, '#FFFFFF');
              rockGrad.addColorStop(1, '#FFB703');
            } else {
              rockGrad.addColorStop(0, '#94A3B8');
              rockGrad.addColorStop(0.55, a.shade);
              rockGrad.addColorStop(1, '#1E293B');
            }

            ctx.fillStyle = rockGrad;
            ctx.strokeStyle = a.hitFlash > 0.2 ? '#FFFFFF' : '#CBD5E1';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            a.vertices.forEach((factor, idx) => {
              const ang = (idx / a.vertices.length) * Math.PI * 2;
              const rad = ar * factor;
              if (idx === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
              else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Surface craters
            ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
            ctx.beginPath();
            ctx.arc(-ar * 0.22, -ar * 0.1, ar * 0.2, 0, Math.PI * 2);
            ctx.arc(ar * 0.25, ar * 0.2, ar * 0.14, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 7. Exploding Ember Debris Particles
          for (const p of g.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x * w, p.y * h, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // 8. Sleek Starfighter Spaceship with Dual Ion Thrusters
          const sx = g.shipX * w;
          const sy = g.shipY * h;
          const bankAngle = Math.max(-0.24, Math.min(0.24, g.shipVelX * 0.18));

          if (g.invulnSec <= 0 || Math.floor(now / 75) % 2 === 0) {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(bankAngle);

            // Plasma Shield Bubble
            if (g.shieldSec > 0) {
              const shieldGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, 38);
              shieldGrad.addColorStop(0, 'rgba(0, 229, 255, 0.05)');
              shieldGrad.addColorStop(0.8, 'rgba(0, 229, 255, 0.22)');
              shieldGrad.addColorStop(1, 'rgba(0, 229, 255, 0.75)');
              ctx.fillStyle = shieldGrad;
              ctx.beginPath();
              ctx.arc(0, 0, 38, 0, Math.PI * 2);
              ctx.fill();
            }

            // Dual glowing blue ion thrusters
            const thrustLen = 16 + Math.random() * 11;
            for (const tx of [-9, 9]) {
              const ion = ctx.createLinearGradient(tx, 16, tx, 16 + thrustLen);
              ion.addColorStop(0, '#FFFFFF');
              ion.addColorStop(0.4, '#00E5FF');
              ion.addColorStop(1, 'rgba(0, 229, 255, 0)');
              ctx.fillStyle = ion;
              ctx.beginPath();
              ctx.moveTo(tx - 4.5, 16);
              ctx.lineTo(tx + 4.5, 16);
              ctx.lineTo(tx, 18 + thrustLen);
              ctx.closePath();
              ctx.fill();
            }

            // Swept Fighter Wings (dark metallic blue + cyan trim)
            ctx.fillStyle = '#1E3A8A';
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, -28);
            ctx.lineTo(25, 15);
            ctx.lineTo(13, 18);
            ctx.lineTo(6, 12);
            ctx.lineTo(-6, 12);
            ctx.lineTo(-13, 18);
            ctx.lineTo(-25, 15);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Central Fuselage
            ctx.fillStyle = '#E2E8F0';
            ctx.beginPath();
            ctx.moveTo(0, -30);
            ctx.lineTo(8, 12);
            ctx.lineTo(0, 16);
            ctx.lineTo(-8, 12);
            ctx.closePath();
            ctx.fill();

            // Cyan Wingtip Blasters
            ctx.fillStyle = '#00E5FF';
            ctx.fillRect(-20, 4, 3, 10);
            ctx.fillRect(17, 4, 3, 10);

            // Illuminated Canopy Cockpit
            ctx.fillStyle = '#00E5FF';
            ctx.beginPath();
            ctx.ellipse(0, -6, 4.5, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.beginPath();
            ctx.ellipse(-1.2, -9, 1.5, 3.5, 0, 0, Math.PI * 2);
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

  const updateShipFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    gameRef.current.shipX = Math.max(0.07, Math.min(0.93, nx));
    gameRef.current.shipY = Math.max(0.66, Math.min(0.89, ny));
  };

  const currentStage = JOURNEY_STAGES[hud.stageIdx] ?? JOURNEY_STAGES[0];

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#030612] text-[#F6F8FF] select-none">
      {/* Edge-to-Edge Arcade Space Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          gameRef.current.dragging = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateShipFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (gameRef.current.dragging) updateShipFromPointer(e);
        }}
        onPointerUp={(e) => {
          gameRef.current.dragging = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={(e) => {
          gameRef.current.dragging = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        className="block h-full w-full touch-none"
      />

      {/* TOP FLOATING ARCADE HUD + INTERPLANETARY ROUTE BAR */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 pt-safe px-safe">
        <div className="mx-auto flex max-w-4xl flex-col gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-5 sm:py-2.5">
          {/* Row 1: Exit, Score Capsule & 4 Hearts */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2">
            <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onExitGame}
                aria-label="Esci dal gioco"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#394D8F] bg-[#070B19]/84 text-[#00E5FF] hover:bg-[#17224A] sm:h-10 sm:w-10"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 items-center gap-1.5 rounded-full border border-[#FFB703]/70 bg-[#070B19]/85 px-2.5 py-1 font-mono text-[10px] font-bold shadow-lg sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-xs">
                <span className="text-[#FFB703] tabular-nums whitespace-nowrap">
                  <span className="sm:hidden">PTS:</span>
                  <span className="hidden sm:inline">PUNTI:</span> {hud.score}
                </span>
                <span className="text-[#394D8F]">·</span>
                <span className="inline-flex items-center gap-0.5 text-[#2CEAA3] tabular-nums whitespace-nowrap sm:gap-1">
                  <Trophy className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span>{Math.max(bestScore, hud.score)}</span>
                </span>
              </div>
            </div>

            {/* 4 Heart Icons */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-[#394D8F]/80 bg-[#070B19]/84 px-2 py-1 sm:gap-1 sm:px-2.5 sm:py-1.5">
              {Array.from({ length: MAX_LIVES }, (_, idx) => {
                const active = idx < hud.lives;
                return (
                  <Heart
                    key={idx}
                    className={`h-3.5 w-3.5 transition-transform sm:h-4 sm:w-4 ${
                      active
                        ? 'scale-100 fill-[#FF4D8D] text-[#FF4D8D]'
                        : 'scale-90 text-[#394D8F]'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Row 2: Interplanetary Journey Progress Bar */}
          <div className="flex items-center gap-2 rounded-xl border border-[#394D8F]/70 bg-[#070B19]/80 px-2.5 py-1 sm:gap-2.5 sm:rounded-2xl sm:px-3 sm:py-1.5">
            <span className="font-mono text-[10px] font-bold text-[#00E5FF] whitespace-nowrap sm:text-[11px]">
              {currentStage.from}
            </span>
            <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-[#121C3E] sm:h-2.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] via-[#2CEAA3] to-[#FFB703] transition-all duration-150"
                style={{ width: `${Math.max(4, hud.stagePct)}%` }}
              />
            </div>
            <span className="font-mono text-[10px] font-bold text-[#FFB703] whitespace-nowrap sm:text-[11px]">
              {currentStage.to}
            </span>
          </div>

          {/* Row 3: Active Buff Pills & Stage Milestone Toast (in-flow so they never overlap HUD) */}
          {(hud.shieldSec > 0 || hud.tripleSec > 0 || stageBanner) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {hud.shieldSec > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#00E5FF] bg-[#070B19]/88 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00E5FF] tabular-nums sm:px-2.5 sm:py-1 sm:text-xs">
                  <Shield className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  {hud.shieldSec}s
                </span>
              )}
              {hud.tripleSec > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FF4D8D] bg-[#070B19]/88 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FF4D8D] tabular-nums sm:px-2.5 sm:py-1 sm:text-xs">
                  <Zap className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  3X {hud.tripleSec}s
                </span>
              )}
              {stageBanner && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB703] bg-[#070B19]/92 px-3 py-1 font-display text-xs font-bold text-[#FFB703] shadow-xl sm:px-4 sm:py-1.5 sm:text-sm">
                  <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>{stageBanner}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Ready / Game Over Modal */}
      {phase !== 'playing' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#030612]/78 p-4 pt-safe pb-safe px-safe">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[#00E5FF]/70 bg-[#0F1733] p-5 text-center shadow-2xl sm:p-6">
            <div className="mx-auto mb-2 flex items-center justify-center gap-2.5">
              <ChibiAvatar
                profile={chibiProfile}
                expression={ChibiExpression.ROCKET}
                size={52}
                showBadge={false}
              />
              <div className="text-left">
                <p className="font-mono text-[11px] font-bold text-[#00E5FF]">
                  VIAGGIO INTERPLANETARIO · {chibiProfile.name}
                </p>
                <h1 className="font-display text-2xl font-bold text-[#F6F8FF]">
                  {phase === 'ready' ? 'Scansa gli Asteroidi!' : 'Missione Terminata!'}
                </h1>
              </div>
            </div>

            <p className="mt-2 text-sm text-[#B7C3E8]">
              {phase === 'ready'
                ? 'Trascina la navicella ovunque sullo schermo (o usa Frecce/WASD). I doppi cannoni al plasma sparano automaticamente mentre voli dalla Terra fino a Plutone!'
                : `Hai percorso lo spazio fino a ${currentStage.to} totalizzando ${hud.score} punti! Record: ${Math.max(
                    bestScore,
                    hud.score
                  )} punti.`}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-[#394D8F]/60 bg-[#070B19] p-3 font-mono text-[11px]">
              <div className="text-[#00E5FF]">
                <p className="font-bold">S</p>
                <p className="text-[#B7C3E8]">Scudo 7s</p>
              </div>
              <div className="text-[#FF4D8D]">
                <p className="font-bold">3X</p>
                <p className="text-[#B7C3E8]">Triplo Laser</p>
              </div>
              <div className="text-[#FFB703]">
                <p className="font-bold">+</p>
                <p className="text-[#B7C3E8]">+140 Punti</p>
              </div>
            </div>

            <button
              type="button"
              onClick={startGame}
              className="mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF4D8D] px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-[#ff669d]"
            >
              {phase === 'ready' ? <Play className="h-5 w-5" /> : <RotateCcw className="h-5 w-5" />}
              <span>{phase === 'ready' ? 'Decolla verso Marte!' : 'Vola Ancora'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
