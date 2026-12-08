import React, { useEffect, useRef, useState } from 'react';
import { Globe, Pause, Play, RotateCcw, Scale } from 'lucide-react';
import { getPlanetById } from '../data/solarSystemData';
import { CelestialBody, PlanetSurfaceStyle } from '../models/solarModels';

function drawPlanetSphere2D(
  ctx: CanvasRenderingContext2D,
  body: CelestialBody,
  cx: number,
  cy: number,
  radius: number,
  rotRad: number,
  tiltDeg = 0,
  showAxis = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  const tiltRad = (tiltDeg * Math.PI) / 180;

  // Back half of rings
  if (body.hasRings && body.ringColor && body.ringColor !== 'transparent') {
    ctx.save();
    ctx.rotate(tiltRad);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.85, radius * 0.45, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = body.ringColor;
    ctx.lineWidth = Math.max(2, radius * 0.24);
    ctx.globalAlpha = 0.72;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.5, radius * 0.36, 0, Math.PI, Math.PI * 2);
    ctx.lineWidth = Math.max(1.5, radius * 0.08);
    ctx.globalAlpha = 0.45;
    ctx.stroke();
    ctx.restore();
  }

  // Atmosphere / solar corona outer glow
  if (body.atmosphereColor || body.surfaceStyle === PlanetSurfaceStyle.SUN) {
    const glowR = body.surfaceStyle === PlanetSurfaceStyle.SUN ? radius * 1.48 : radius * 1.2;
    const glow = ctx.createRadialGradient(0, 0, radius * 0.78, 0, 0, glowR);
    glow.addColorStop(0, body.atmosphereColor || body.accentColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clip sphere for surface patterns
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  // Base gradient
  const grad = ctx.createRadialGradient(
    -radius * 0.32,
    -radius * 0.32,
    radius * 0.1,
    0,
    0,
    radius * 1.15
  );
  if (body.surfaceStyle === PlanetSurfaceStyle.SUN) {
    grad.addColorStop(0, '#FFF8D6');
    grad.addColorStop(0.55, body.primaryColor);
    grad.addColorStop(1, body.secondaryColor);
  } else {
    grad.addColorStop(0, body.accentColor);
    grad.addColorStop(0.55, body.primaryColor);
    grad.addColorStop(1, body.secondaryColor);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

  // Surface features rotated with rotRad
  ctx.rotate(tiltRad);
  const shiftX = ((rotRad / (Math.PI * 2)) % 1) * radius * 2;

  if (
    body.surfaceStyle === PlanetSurfaceStyle.JUPITER ||
    body.surfaceStyle === PlanetSurfaceStyle.SATURN
  ) {
    const bands = [-0.62, -0.34, -0.06, 0.22, 0.5];
    bands.forEach((b, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? body.secondaryColor : body.accentColor;
      ctx.globalAlpha = 0.42;
      ctx.fillRect(-radius * 1.2, b * radius, radius * 2.4, radius * 0.18);
    });
    if (body.surfaceStyle === PlanetSurfaceStyle.JUPITER) {
      const spotX = Math.sin(rotRad) * radius * 0.55;
      if (Math.cos(rotRad) > -0.2) {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#D95D39';
        ctx.beginPath();
        ctx.ellipse(spotX, radius * 0.24, radius * 0.22, radius * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  } else if (body.surfaceStyle === PlanetSurfaceStyle.EARTH) {
    // Rotating stylized continents + polar caps + clouds
    ctx.fillStyle = '#2CEAA3';
    ctx.globalAlpha = 0.72;
    for (let k = -1; k <= 1; k++) {
      const ox = shiftX + k * radius * 2;
      ctx.beginPath();
      ctx.ellipse(ox - radius * 0.35, -radius * 0.15, radius * 0.36, radius * 0.26, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ox + radius * 0.4, radius * 0.18, radius * 0.28, radius * 0.34, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ice caps
    ctx.fillStyle = '#F6F8FF';
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 0.18);
    ctx.fillRect(-radius, radius * 0.84, radius * 2, radius * 0.18);
    ctx.globalAlpha = 1;
  } else if (
    body.surfaceStyle === PlanetSurfaceStyle.MOON ||
    body.surfaceStyle === PlanetSurfaceStyle.MERCURY ||
    body.surfaceStyle === PlanetSurfaceStyle.MARS ||
    body.surfaceStyle === PlanetSurfaceStyle.PLUTO
  ) {
    const craters = [
      { x: -0.35, y: -0.25, r: 0.2 },
      { x: 0.28, y: 0.15, r: 0.25 },
      { x: -0.1, y: 0.42, r: 0.14 },
      { x: 0.45, y: -0.32, r: 0.13 },
    ];
    craters.forEach((c, idx) => {
      const ang = rotRad + idx * 1.45;
      const sx = Math.sin(ang) * radius * 0.65;
      if (Math.cos(ang) > -0.15) {
        ctx.fillStyle = body.secondaryColor;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(sx, c.y * radius, c.r * radius, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    if (body.surfaceStyle === PlanetSurfaceStyle.MARS) {
      ctx.fillStyle = '#FFF7ED';
      ctx.globalAlpha = 0.72;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 0.14);
    }
    ctx.globalAlpha = 1;
  } else if (
    body.surfaceStyle === PlanetSurfaceStyle.VENUS ||
    body.surfaceStyle === PlanetSurfaceStyle.URANUS ||
    body.surfaceStyle === PlanetSurfaceStyle.NEPTUNE
  ) {
    ctx.strokeStyle = body.accentColor;
    ctx.lineWidth = Math.max(2, radius * 0.12);
    ctx.globalAlpha = 0.3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-radius, i * radius * 0.34);
      ctx.quadraticCurveTo(
        Math.sin(rotRad + i) * radius * 0.4,
        i * radius * 0.34 + radius * 0.12,
        radius,
        i * radius * 0.34
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Night terminator shading (skip for Sun)
  if (body.surfaceStyle !== PlanetSurfaceStyle.SUN) {
    ctx.rotate(-tiltRad);
    const shade = ctx.createRadialGradient(
      -radius * 0.38,
      -radius * 0.35,
      radius * 0.2,
      radius * 0.12,
      radius * 0.12,
      radius * 1.15
    );
    shade.addColorStop(0, 'rgba(255,255,255,0.16)');
    shade.addColorStop(0.58, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(4,7,18,0.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  }
  ctx.restore();

  // Axial tilt rod
  if (showAxis) {
    ctx.save();
    ctx.rotate(tiltRad);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, -radius * 1.32);
    ctx.lineTo(0, radius * 1.32);
    ctx.stroke();
    ctx.restore();
  }

  // Front half of rings
  if (body.hasRings && body.ringColor && body.ringColor !== 'transparent') {
    ctx.save();
    ctx.rotate(tiltRad);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.85, radius * 0.45, 0, 0, Math.PI);
    ctx.strokeStyle = body.ringColor;
    ctx.lineWidth = Math.max(2, radius * 0.24);
    ctx.globalAlpha = 0.88;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export const MiniPlanet3DOrb: React.FC<{
  body: CelestialBody;
  size?: number;
}> = ({ body, size = 64 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);
    const radius = body.hasRings ? size * 0.26 : size * 0.38;
    drawPlanetSphere2D(ctx, body, size / 2, size / 2, radius, 0.45, Math.min(body.axialTiltDeg, 35) * 0.5, false);
  }, [body, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      aria-hidden="true"
      className="shrink-0"
    />
  );
};

export const Interactive3DPlanetCanvas: React.FC<{
  body: CelestialBody;
}> = ({ body }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showAxis, setShowAxis] = useState(true);
  const [compareEarth, setCompareEarth] = useState(false);

  const rotRef = useRef({ yaw: 0.4, dragActive: false, lastX: 0 });

  useEffect(() => {
    let animId = 0;
    let lastTime = performance.now();
    const earth = getPlanetById('earth');

    const stars = Array.from({ length: 65 }, (_, i) => ({
      x: ((i * 73 + 17) % 100) / 100,
      y: ((i * 139 + 29) % 100) / 100,
      r: 0.8 + (i % 3) * 0.65,
      a: 0.25 + (i % 5) * 0.14,
    }));

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (autoRotate && !rotRef.current.dragActive) {
        rotRef.current.yaw += dt * 0.55;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(200, Math.round(rect.width));
        const h = Math.max(200, Math.round(rect.height));
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Deep cosmic backdrop
          const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
          bg.addColorStop(0, '#16214D');
          bg.addColorStop(1, '#070B19');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Stars
          stars.forEach((s) => {
            ctx.fillStyle = `rgba(246, 248, 255, ${s.a})`;
            ctx.beginPath();
            ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
            ctx.fill();
          });

          const baseRadius = Math.min(w, h) * (body.hasRings ? 0.25 : 0.31);
          const tiltVisual = Math.min(Math.max(body.axialTiltDeg, -45), 45) * 0.65;

          if (compareEarth && body.id !== 'earth') {
            // Side-by-side Earth scale comparison
            const ratio = body.earthSizeRatio;
            const maxR = Math.min(w * 0.21, h * 0.3);
            let bodyR = maxR;
            let earthR = maxR;
            if (ratio >= 1) {
              bodyR = maxR;
              earthR = Math.max(8, maxR / Math.min(ratio, 12));
            } else {
              earthR = maxR;
              bodyR = Math.max(10, maxR * ratio);
            }
            drawPlanetSphere2D(ctx, body, w * 0.36, h * 0.5, bodyR, rotRef.current.yaw, tiltVisual, showAxis);
            drawPlanetSphere2D(ctx, earth, w * 0.74, h * 0.5, earthR, rotRef.current.yaw * 1.1, 15, false);

            ctx.font = '700 12px "Space Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#F6F8FF';
            ctx.fillText(`${body.name} (${body.diameterKm.toLocaleString('it-IT')} km)`, w * 0.36, h - 18);
            ctx.fillStyle = '#00E5FF';
            ctx.fillText('Terra (12.742 km)', w * 0.74, h - 18);
          } else {
            // Orbiting moons
            const moonSlots = Math.min(body.moonsCount, 3);
            for (let m = 0; m < moonSlots; m++) {
              const ang = rotRef.current.yaw * (1.2 + m * 0.35) + m * 2.1;
              const mx = w * 0.5 + Math.cos(ang) * baseRadius * (1.42 + m * 0.24);
              const my = h * 0.5 + Math.sin(ang) * baseRadius * 0.38;
              if (Math.sin(ang) < 0) {
                ctx.fillStyle = '#CBD5E1';
                ctx.beginPath();
                ctx.arc(mx, my, 4 + m * 0.8, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            drawPlanetSphere2D(ctx, body, w * 0.5, h * 0.5, baseRadius, rotRef.current.yaw, tiltVisual, showAxis);

            for (let m = 0; m < moonSlots; m++) {
              const ang = rotRef.current.yaw * (1.2 + m * 0.35) + m * 2.1;
              const mx = w * 0.5 + Math.cos(ang) * baseRadius * (1.42 + m * 0.24);
              const my = h * 0.5 + Math.sin(ang) * baseRadius * 0.38;
              if (Math.sin(ang) >= 0) {
                ctx.fillStyle = '#E2E8F0';
                ctx.beginPath();
                ctx.arc(mx, my, 4.5 + m * 0.8, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          ctx.restore();
        }
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [body, autoRotate, showAxis, compareEarth]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    rotRef.current.dragActive = true;
    rotRef.current.lastX = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!rotRef.current.dragActive) return;
    const dx = e.clientX - rotRef.current.lastX;
    rotRef.current.lastX = e.clientX;
    rotRef.current.yaw += dx * 0.012;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    rotRef.current.dragActive = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-[#394D8F] bg-[#0F1733]">
      <div className="relative h-64 w-full sm:h-72">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        />
        <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-[#070B19]/75 px-2.5 py-1 font-mono text-[11px] text-[#B7C3E8] backdrop-blur-sm">
          Trascina per ruotare · Asse {body.axialTiltDeg.toFixed(1)}°
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#394D8F]/60 bg-[#0F1733] px-3.5 py-2.5">
        <p className="text-xs text-[#B7C3E8]">{body.sizeAnalogy}</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#394D8F] bg-[#17224A] px-3 py-1.5 text-xs font-bold text-[#F6F8FF] hover:bg-[#202F63] whitespace-nowrap"
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{autoRotate ? 'Pausa' : 'Ruota'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAxis((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              showAxis
                ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                : 'border-[#394D8F] bg-[#17224A] text-[#B7C3E8]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Asse</span>
          </button>
          {body.id !== 'earth' && (
            <button
              type="button"
              onClick={() => setCompareEarth((v) => !v)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                compareEarth
                  ? 'border-[#FFB703] bg-[#FFB703] text-[#121629]'
                  : 'border-[#394D8F] bg-[#17224A] text-[#F6F8FF]'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Confronta Terra</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              rotRef.current.yaw = 0.4;
              setCompareEarth(false);
            }}
            aria-label="Reimposta vista"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#394D8F] bg-[#17224A] text-[#B7C3E8] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
