import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Bot,
  Camera,
  CheckCircle2,
  Compass,
  FlaskConical,
  Info,
  ListChecks,
  MapPin,
  Navigation,
  Rocket,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  getEnvironmentForPlanet,
  getPhotoById,
  getPhotosForPlanet,
  getPoisForPlanet,
  getSamplesForPlanet,
} from '../data/surfaceExplorationData';
import {
  ChibiProfile,
  OfficialPhotoRecord,
  SurfacePoi,
  SurfaceSample,
} from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';
import { assetUrl, handleAssetImageError } from '../utils/assetUrl';

interface SurfaceExplorationScreenProps {
  planetId: string;
  chibiProfile: ChibiProfile;
  savedTotalXp: number;
  initialDiscoveredPoiIds: Set<string>;
  initialCollectedSampleIds: Set<string>;
  onRecordPoiDiscovered: (poiId: string, xp: number) => void;
  onRecordSampleCollected: (sampleId: string, xp: number) => void;
  onExitExploration: () => void;
  onMarkPlanetExplored: (planetId: string) => void;
}

interface EdgeMarker {
  id: string;
  label: string;
  dist: number;
  side: 'left' | 'right';
  kind: 'base' | 'poi' | 'sample';
}

export const SurfaceExplorationScreen: React.FC<SurfaceExplorationScreenProps> = ({
  planetId,
  chibiProfile,
  savedTotalXp,
  initialDiscoveredPoiIds,
  initialCollectedSampleIds,
  onRecordPoiDiscovered,
  onRecordSampleCollected,
  onExitExploration,
  onMarkPlanetExplored,
}) => {
  const env = useMemo(() => getEnvironmentForPlanet(planetId), [planetId]);
  const pois = useMemo(() => getPoisForPlanet(planetId), [planetId]);
  const samples = useMemo(() => getSamplesForPlanet(planetId), [planetId]);
  const photos = useMemo(() => getPhotosForPlanet(planetId), [planetId]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [controlMode, setControlMode] = useState<'cloche' | 'dpad'>('cloche');
  const [stickUI, setStickUI] = useState({ x: 0, y: 0 });
  const [selectedPhoto, setSelectedPhoto] = useState<OfficialPhotoRecord | null>(null);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [showSitesDrawer, setShowSitesDrawer] = useState(false);
  const [activePoi, setActivePoi] = useState<SurfacePoi | null>(null);
  const [activeSample, setActiveSample] = useState<SurfaceSample | null>(null);
  const [headingDegUI, setHeadingDegUI] = useState(0);
  const [eyeHeightUI, setEyeHeightUI] = useState(1.85);
  const [motionUI, setMotionUI] = useState({
    speedMs: 0,
    altitudeM: 0,
    vyMs: 0,
    airborne: false,
    rcsActive: false,
  });
  const [siteDistances, setSiteDistances] = useState<Record<string, number>>({});
  const [edgeMarkers, setEdgeMarkers] = useState<EdgeMarker[]>([]);
  const [nearbyPrompt, setNearbyPrompt] = useState<{
    type: 'poi' | 'sample' | 'lander';
    id: string;
    label: string;
    dist: number;
  } | null>(null);

  const playerRef = useRef({
    x: 4,
    z: 14,
    y: 0, // jump altitude above ground (meters)
    vx: 0, // horizontal inertia velocity X (m/s)
    vz: 0, // horizontal inertia velocity Z (m/s)
    vy: 0, // vertical velocity (m/s)
    yaw: 0.25, // radians (0 = +Z)
    yawVel: 0, // smooth angular velocity (rad/s)
    grounded: true,
    coyoteTimer: 0.14,
    jumpBufferTimer: 0,
    landingDip: 0,
    landingDipVel: 0,
    bobAmp: 0,
    walkBob: 0,
    rcsActive: false,
    joyX: 0,
    joyY: 0,
    dragLook: false,
    lastX: 0,
    dragJoy: false,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const discoveredRef = useRef(initialDiscoveredPoiIds);
  const collectedRef = useRef(initialCollectedSampleIds);
  discoveredRef.current = initialDiscoveredPoiIds;
  collectedRef.current = initialCollectedSampleIds;

  useEffect(() => {
    onMarkPlanetExplored(planetId);
  }, [planetId, onMarkPlanetExplored]);

  const triggerEvaJump = () => {
    // Buffer jump input for 160ms so tapping slightly before touchdown launches smoothly
    playerRef.current.jumpBufferTimer = 0.16;
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (k === ' ') {
        e.preventDefault();
        triggerEvaJump();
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
    let uiTimer = 0;
    let elapsed = 0;

    // Procedural rock spires & surface craters
    const spires = Array.from({ length: 48 }, (_, i) => {
      const ang = i * 2.39996;
      const dist = 12 + ((i * 19) % 115);
      return {
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * dist,
        h: 1.4 + (i % 5) * 0.9,
        w: 0.65 + (i % 3) * 0.4,
      };
    });

    const craters = Array.from({ length: 24 }, (_, i) => {
      const ang = i * 1.91 + 0.6;
      const dist = 16 + ((i * 27) % 105);
      return {
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * dist,
        r: 2.2 + (i % 4) * 1.45,
      };
    });

    const hasGeysers = planetId === 'jupiter' || planetId === 'neptune' || planetId === 'saturn';
    const geyserVents = pois.map((p) => ({ x: p.posX, z: p.posZ }));

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      const pl = playerRef.current;

      // Progressive analog shaping with deadzone for precise EVA control
      const shapeAxis = (raw: number) => {
        const clamped = Math.max(-1, Math.min(1, raw));
        const abs = Math.abs(clamped);
        if (abs < 0.08) return 0;
        const norm = (abs - 0.08) / 0.92;
        return Math.sign(clamped) * Math.pow(norm, 1.35);
      };

      const k = keysRef.current;
      const keyFwd = (k['w'] || k['arrowup'] ? 1 : 0) - (k['s'] || k['arrowdown'] ? 1 : 0);
      const keyTurn = (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0);
      const keyStrafe = (k['e'] ? 1 : 0) - (k['q'] ? 1 : 0);

      const fwdInput = Math.max(-1, Math.min(1, shapeAxis(-pl.joyY) + keyFwd));
      const turnInput = Math.max(-1, Math.min(1, shapeAxis(pl.joyX) + keyTurn));
      const strafeInput = Math.max(-1, Math.min(1, keyStrafe));

      // Gravity-scaled EVA physics parameters
      const gSim = Math.max(1.5, Math.min(9.81, env.gravityMs2));
      const gRatio = gSim / 9.81; // ~0.15 Moon/Pluto, ~0.38 Mars, ~0.90 Venus

      // Smooth angular inertia (slightly gentler gyro authority while airborne)
      const maxTurnRate = pl.grounded ? 1.95 : 1.35;
      const yawResponse = pl.grounded ? 11.5 : 5.5;
      pl.yawVel += (turnInput * maxTurnRate - pl.yawVel) * Math.min(1, dt * yawResponse);
      pl.yaw += pl.yawVel * dt;

      const sinY = Math.sin(pl.yaw);
      const cosY = Math.cos(pl.yaw);

      // Desired horizontal movement direction in world space
      let wishX = sinY * fwdInput + cosY * strafeInput;
      let wishZ = cosY * fwdInput - sinY * strafeInput;
      const wishMag = Math.hypot(wishX, wishZ);
      if (wishMag > 1) {
        wishX /= wishMag;
        wishZ /= wishMag;
      }

      // Coyote time & jump buffer timers
      if (pl.grounded) {
        pl.coyoteTimer = 0.14;
      } else {
        pl.coyoteTimer = Math.max(0, pl.coyoteTimer - dt);
      }
      if (pl.jumpBufferTimer > 0) {
        pl.jumpBufferTimer = Math.max(0, pl.jumpBufferTimer - dt);
      }

      // Execute EVA Jump with full horizontal momentum preservation + directional boot push-off
      if (pl.jumpBufferTimer > 0 && pl.coyoteTimer > 0) {
        const vJump = 2.0 + Math.sqrt(gSim) * 0.68;
        pl.vy = vJump;
        pl.y = Math.max(pl.y, 0.02);
        pl.grounded = false;
        pl.coyoteTimer = 0;
        pl.jumpBufferTimer = 0;
        if (wishMag > 0.1) {
          pl.vx += wishX * 2.1;
          pl.vz += wishZ * 2.1;
          const postSpeed = Math.hypot(pl.vx, pl.vz);
          if (postSpeed > 11.8) {
            pl.vx = (pl.vx / postSpeed) * 11.8;
            pl.vz = (pl.vz / postSpeed) * 11.8;
          }
        }
        void triggerHaptic('medium');
      }

      // Horizontal inertia & motion control: Ground traction vs Airborne ballistic conservation + Micro-RCS
      const maxGroundSpeed = 10.5;
      if (pl.grounded) {
        pl.rcsActive = false;
        const groundAccel = 14 + gRatio * 18; // Lower gravity = softer push-off & natural glide
        const groundFriction = 3.0 + gRatio * 5.0; // Lower gravity = realistic lunar stopping inertia
        if (wishMag > 0.04) {
          const targetVx = wishX * maxGroundSpeed;
          const targetVz = wishZ * maxGroundSpeed;
          // Extra responsiveness when actively reversing direction
          const dotVel = pl.vx * wishX + pl.vz * wishZ;
          const accelBoost = dotVel < -0.5 ? 1.45 : 1;
          const dvx = targetVx - pl.vx;
          const dvz = targetVz - pl.vz;
          const dvLen = Math.hypot(dvx, dvz);
          const maxStep = groundAccel * accelBoost * dt;
          if (dvLen <= maxStep) {
            pl.vx = targetVx;
            pl.vz = targetVz;
          } else if (dvLen > 0.0001) {
            pl.vx += (dvx / dvLen) * maxStep;
            pl.vz += (dvz / dvLen) * maxStep;
          }
        } else {
          const damp = Math.exp(-groundFriction * dt);
          pl.vx *= damp;
          pl.vz *= damp;
          if (Math.hypot(pl.vx, pl.vz) < 0.06) {
            pl.vx = 0;
            pl.vz = 0;
          }
        }
      } else {
        // Ballistic momentum conservation with subtle atmospheric drag & limited EVA Micro-RCS steering
        const airDrag = 0.08 + Math.min(0.45, env.pressureAtm * 0.06);
        const dragFactor = Math.exp(-airDrag * dt);
        pl.vx *= dragFactor;
        pl.vz *= dragFactor;

        if (wishMag > 0.12) {
          pl.rcsActive = true;
          const rcsAccel = 4.2; // ~20% of ground authority: realistic mid-air trajectory trim
          pl.vx += wishX * rcsAccel * dt;
          pl.vz += wishZ * rcsAccel * dt;
          const airSpeed = Math.hypot(pl.vx, pl.vz);
          if (airSpeed > 12.2) {
            pl.vx = (pl.vx / airSpeed) * 12.2;
            pl.vz = (pl.vz / airSpeed) * 12.2;
          }
        } else {
          pl.rcsActive = false;
        }
      }

      // Integrate horizontal position with soft perimeter bounds
      pl.x += pl.vx * dt;
      pl.z += pl.vz * dt;
      if (pl.x > 145) {
        pl.x = 145;
        pl.vx = Math.min(0, pl.vx);
      } else if (pl.x < -145) {
        pl.x = -145;
        pl.vx = Math.max(0, pl.vx);
      }
      if (pl.z > 145) {
        pl.z = 145;
        pl.vz = Math.min(0, pl.vz);
      } else if (pl.z < -145) {
        pl.z = -145;
        pl.vz = Math.max(0, pl.vz);
      }

      // Parabolic vertical gravity integration (velocity-Verlet midpoint) + landing knee spring
      if (!pl.grounded || pl.y > 0 || pl.vy > 0) {
        const prevVy = pl.vy;
        pl.vy -= gSim * dt;
        pl.y += (prevVy + pl.vy) * 0.5 * dt;
        if (pl.y <= 0) {
          const impactSpeed = Math.abs(pl.vy);
          pl.y = 0;
          pl.vy = 0;
          pl.grounded = true;
          pl.rcsActive = false;
          if (impactSpeed > 0.8) {
            pl.landingDipVel = -Math.min(3.5, impactSpeed * 0.65);
            if (impactSpeed > 2.0) void triggerHaptic('light');
          }
        }
      }

      // Damped harmonic spring for boot touchdown / knee shock absorption
      pl.landingDipVel += (-68 * pl.landingDip - 14 * pl.landingDipVel) * dt;
      pl.landingDip = Math.max(-0.38, Math.min(0.14, pl.landingDip + pl.landingDipVel * dt));

      // Speed-coupled stride bobbing (smoothly fades to 0 when idle or airborne)
      const horizSpeed = Math.hypot(pl.vx, pl.vz);
      const targetBobAmp = pl.grounded ? Math.min(1, horizSpeed / 7.5) : 0;
      pl.bobAmp += (targetBobAmp - pl.bobAmp) * Math.min(1, dt * 8);
      if (pl.grounded && horizSpeed > 0.25) {
        pl.walkBob += dt * (4.2 + horizSpeed * 0.62);
      }

      const eyeHeight =
        1.85 + pl.y + pl.landingDip + Math.sin(pl.walkBob) * 0.055 * pl.bobAmp;

      // Update UI proximity, motion telemetry & off-screen directional markers
      uiTimer += dt;
      if (uiTimer > 0.12) {
        uiTimer = 0;
        const deg = ((Math.round((pl.yaw * 180) / Math.PI) % 360) + 360) % 360;
        setHeadingDegUI(deg);
        setEyeHeightUI(Number(eyeHeight.toFixed(2)));
        setMotionUI({
          speedMs: Number(horizSpeed.toFixed(1)),
          altitudeM: Number(pl.y.toFixed(1)),
          vyMs: Number(pl.vy.toFixed(1)),
          airborne: !pl.grounded,
          rcsActive: pl.rcsActive,
        });

        let closest: { type: 'poi' | 'sample' | 'lander'; id: string; label: string; dist: number } | null = null;
        const edges: EdgeMarker[] = [];
        const distMap: Record<string, number> = {};

        const evalEdge = (id: string, label: string, wx: number, wz: number, kind: 'base' | 'poi' | 'sample') => {
          const dx = wx - pl.x;
          const dz = wz - pl.z;
          const dist = Math.round(Math.hypot(dx, dz));
          const camX = dx * cosY - dz * sinY;
          const camZ = dx * sinY + dz * cosY;
          if (camZ < 1.2 || Math.abs(camX / Math.max(0.5, camZ)) > 0.72) {
            edges.push({
              id,
              label: label.length > 18 ? `${label.slice(0, 17)}…` : label,
              dist,
              side: camX < 0 ? 'left' : 'right',
              kind,
            });
          }
        };

        evalEdge('base', 'BASE ASTROBLOOM-I', 0, 0, 'base');
        const distToLander = Math.hypot(pl.x, pl.z);
        distMap['base_lander'] = Math.round(distToLander);
        if (distToLander < 11.5) {
          closest = {
            type: 'lander',
            id: 'base_lander',
            label: 'Base AstroBloom-I',
            dist: Math.round(distToLander),
          };
        }

        for (const p of pois) {
          const d = Math.hypot(p.posX - pl.x, p.posZ - pl.z);
          distMap[p.id] = Math.round(d);
          if (d < 15 && (!closest || d < closest.dist)) {
            closest = { type: 'poi', id: p.id, label: p.name, dist: Math.round(d) };
          }
          evalEdge(p.id, p.name, p.posX, p.posZ, 'poi');
        }
        for (const s of samples) {
          const d = Math.hypot(s.posX - pl.x, s.posZ - pl.z);
          distMap[s.id] = Math.round(d);
          if (d < 13 && (!closest || d < closest.dist)) {
            closest = { type: 'sample', id: s.id, label: s.name, dist: Math.round(d) };
          }
        }
        setSiteDistances(distMap);
        setNearbyPrompt(closest);
        setEdgeMarkers(edges.slice(0, 3));
      }

      // Draw Full-Screen First-Person Surface Canvas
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

          const horizonY = h * 0.51 + pl.y * 12 - pl.vy * 1.8 + pl.landingDip * 26;
          const focal = Math.min(w, h) * 0.92;

          const project = (wx: number, wy: number, wz: number) => {
            const dx = wx - pl.x;
            const dz = wz - pl.z;
            const camX = dx * cosY - dz * sinY;
            const camZ = dx * sinY + dz * cosY;
            if (camZ <= 0.45) return null;
            return {
              sx: w * 0.5 + (camX / camZ) * focal,
              sy: horizonY - ((wy - eyeHeight) / camZ) * focal,
              camZ,
            };
          };

          // 1. Planetary Sky Gradient
          const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
          sky.addColorStop(0, env.skyTopColor);
          sky.addColorStop(1, env.skyHorizonColor);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, horizonY + 4);

          // 2. Stars
          if (env.pressureAtm < 0.35) {
            for (let i = 0; i < 80; i++) {
              const starAngle = (i * 2.13) % (Math.PI * 2);
              const diff = ((starAngle - pl.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
              if (Math.abs(diff) < 1.15) {
                const sx = w * 0.5 + (diff / 1.1) * (w * 0.65);
                const sy = ((i * 41) % 88) / 100 * horizonY;
                ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 5) * 0.13})`;
                ctx.fillRect(sx, sy, 1.6, 1.6);
              }
            }
          }

          // 3. Iconic Celestial Body in the Sky (Jupiter over Europa, Saturn over Titan, Earth over Moon, Giant Sun over Mercury)
          const skyBodyAngle = ((0.35 - pl.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          if (Math.abs(skyBodyAngle) < 1.25) {
            const bx = w * 0.5 + (skyBodyAngle / 1.1) * (w * 0.62);
            const by = horizonY * 0.56;

            if (planetId === 'jupiter') {
              // Towering Banded Jupiter with Great Red Spot!
              const jr = Math.min(w, h) * 0.14;
              ctx.save();
              ctx.beginPath();
              ctx.arc(bx, by, jr, 0, Math.PI * 2);
              ctx.clip();
              ctx.fillStyle = '#C96A22';
              ctx.fillRect(bx - jr, by - jr, jr * 2, jr * 2);
              const bands = [
                { y: -0.7, h: 0.22, c: '#8F3E10' },
                { y: -0.35, h: 0.2, c: '#E59F52' },
                { y: -0.05, h: 0.22, c: '#A34814' },
                { y: 0.28, h: 0.24, c: '#DF8B3C' },
                { y: 0.6, h: 0.2, c: '#7E3510' },
              ];
              bands.forEach((b) => {
                ctx.fillStyle = b.c;
                ctx.fillRect(bx - jr, by + b.y * jr, jr * 2, b.h * jr);
              });
              // Great Red Spot
              ctx.fillStyle = '#B91C1C';
              ctx.beginPath();
              ctx.ellipse(bx + jr * 0.34, by + jr * 0.34, jr * 0.18, jr * 0.1, 0, 0, Math.PI * 2);
              ctx.fill();
              // Terminator shadow
              const sh = ctx.createRadialGradient(bx - jr * 0.25, by - jr * 0.2, jr * 0.2, bx, by, jr * 1.1);
              sh.addColorStop(0, 'rgba(255,255,255,0.12)');
              sh.addColorStop(1, 'rgba(0,0,0,0.52)');
              ctx.fillStyle = sh;
              ctx.fillRect(bx - jr, by - jr, jr * 2, jr * 2);
              ctx.restore();
            } else if (planetId === 'saturn') {
              const sr = Math.min(w, h) * 0.11;
              ctx.save();
              ctx.translate(bx, by);
              ctx.rotate(-0.28);
              ctx.strokeStyle = 'rgba(229, 198, 135, 0.72)';
              ctx.lineWidth = sr * 0.26;
              ctx.beginPath();
              ctx.ellipse(0, 0, sr * 2.1, sr * 0.45, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = '#D4B475';
              ctx.beginPath();
              ctx.arc(0, 0, sr, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            } else if (planetId === 'moon') {
              // Earthrise!
              const er = Math.min(w, h) * 0.085;
              const eg = ctx.createRadialGradient(bx - er * 0.3, by - er * 0.2, er * 0.1, bx, by, er);
              eg.addColorStop(0, '#60A5FA');
              eg.addColorStop(0.6, '#1D4ED8');
              eg.addColorStop(1, '#0F172A');
              ctx.fillStyle = eg;
              ctx.beginPath();
              ctx.arc(bx, by, er, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = 'rgba(44, 234, 163, 0.65)';
              ctx.beginPath();
              ctx.ellipse(bx - er * 0.18, by - er * 0.1, er * 0.32, er * 0.22, 0.4, 0, Math.PI * 2);
              ctx.fill();
            } else {
              const sunR = Math.max(8, Math.min(54, 18 * env.sunScale));
              const glow = ctx.createRadialGradient(bx, by, sunR * 0.2, bx, by, sunR * 3);
              glow.addColorStop(0, '#FFF8D6');
              glow.addColorStop(0.4, 'rgba(255,183,3,0.48)');
              glow.addColorStop(1, 'rgba(255,183,3,0)');
              ctx.fillStyle = glow;
              ctx.beginPath();
              ctx.arc(bx, by, sunR * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 4. Rolling Horizon Mountain Ridges
          ctx.fillStyle = env.terrainSecondaryColor;
          ctx.beginPath();
          ctx.moveTo(0, horizonY + 2);
          for (let i = 0; i <= 24; i++) {
            const x = (i / 24) * w;
            const ridgeAngle = pl.yaw * 2.2 + i * 0.35;
            const mh = Math.sin(ridgeAngle) * 14 + Math.cos(ridgeAngle * 2.1) * 7 + 12;
            ctx.lineTo(x, horizonY - mh);
          }
          ctx.lineTo(w, horizonY + 4);
          ctx.closePath();
          ctx.fill();

          // 5. Planetary Terrain Plane
          const ground = ctx.createLinearGradient(0, horizonY, 0, h);
          ground.addColorStop(0, env.terrainSecondaryColor);
          ground.addColorStop(0.35, env.terrainPrimaryColor);
          ground.addColorStop(1, env.terrainSecondaryColor);
          ctx.fillStyle = ground;
          ctx.fillRect(0, horizonY, w, h - horizonY);

          // Curved Horizon Perspective Latitude Lines
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.lineWidth = 1;
          for (let d = 6; d <= 110; d *= 1.38) {
            const p = project(pl.x + Math.sin(pl.yaw) * d, 0, pl.z + Math.cos(pl.yaw) * d);
            if (!p) continue;
            ctx.beginPath();
            ctx.moveTo(0, p.sy);
            ctx.quadraticCurveTo(w * 0.5, p.sy - 6, w, p.sy);
            ctx.stroke();
          }

          // 6. 3D Craters with Raised Rims
          for (const c of craters) {
            const p = project(c.x, 0, c.z);
            if (!p || p.camZ > 130) continue;
            const rx = Math.max(4, (c.r * focal) / p.camZ);
            const ry = rx * 0.28;
            ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // 7. 3D Rock Spires with Ground Shadows
          const sortedSpires = spires
            .map((sp) => ({ sp, p: project(sp.x, 0, sp.z) }))
            .filter((item): item is { sp: typeof spires[0]; p: { sx: number; sy: number; camZ: number } } => Boolean(item.p && item.p.camZ < 130))
            .sort((a, b) => b.p.camZ - a.p.camZ);

          for (const { sp, p } of sortedSpires) {
            const sh = (sp.h * focal) / p.camZ;
            const sw = (sp.w * focal) / p.camZ;
            // Ground shadow
            ctx.fillStyle = 'rgba(4, 7, 18, 0.45)';
            ctx.beginPath();
            ctx.moveTo(p.sx - sw * 0.6, p.sy);
            ctx.lineTo(p.sx + sw * 0.6, p.sy);
            ctx.lineTo(p.sx, p.sy + sh * 0.6);
            ctx.closePath();
            ctx.fill();
            // Lit spire facet
            ctx.fillStyle = env.rockColor;
            ctx.beginPath();
            ctx.moveTo(p.sx - sw * 0.55, p.sy);
            ctx.lineTo(p.sx + sw * 0.1, p.sy - sh);
            ctx.lineTo(p.sx + sw * 0.55, p.sy);
            ctx.closePath();
            ctx.fill();
            // Darker shadow facet
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            ctx.beginPath();
            ctx.moveTo(p.sx + sw * 0.08, p.sy - sh);
            ctx.lineTo(p.sx + sw * 0.55, p.sy);
            ctx.lineTo(p.sx, p.sy);
            ctx.closePath();
            ctx.fill();
          }

          // 8. Detailed Multi-Part 3D Lunar Lander (BASE ASTROBLOOM-I) at (0, 0)
          const landerBase = project(0, 0, 0);
          if (landerBase && landerBase.camZ < 150) {
            const s = (focal / landerBase.camZ);
            const lx = landerBase.sx;
            const ly = landerBase.sy;

            // 4 Landing Legs with circular footpads
            const legOffsets = [-3.6, -1.6, 1.6, 3.6];
            ctx.strokeStyle = '#CBD5E1';
            ctx.lineWidth = Math.max(1.5, s * 0.12);
            legOffsets.forEach((off) => {
              const footX = lx + off * s;
              const hipX = lx + off * 0.55 * s;
              const hipY = ly - 2.4 * s;
              ctx.beginPath();
              ctx.moveTo(hipX, hipY);
              ctx.lineTo(footX, ly);
              ctx.stroke();
              ctx.fillStyle = '#334155';
              ctx.strokeStyle = '#94A3B8';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(footX, ly, Math.max(2.5, s * 0.34), 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            });

            // Gold Kapton Thermal Foil Octagonal Descent Stage (shaded left/right halves)
            const stageW = 4.6 * s;
            const stageH = 2.6 * s;
            const stageTop = ly - 4.7 * s;
            ctx.fillStyle = '#92400E';
            ctx.fillRect(lx - stageW * 0.5, stageTop, stageW * 0.5, stageH);
            const goldGrad = ctx.createLinearGradient(lx, stageTop, lx + stageW * 0.5, stageTop + stageH);
            goldGrad.addColorStop(0, '#F59E0B');
            goldGrad.addColorStop(1, '#B45309');
            ctx.fillStyle = goldGrad;
            ctx.fillRect(lx, stageTop, stageW * 0.5, stageH);

            // Boarding Ladder / Exit Ramp with illuminated rungs
            const nearLadder = Math.hypot(pl.x, pl.z) < 12;
            const rampTopY = stageTop + stageH;
            ctx.fillStyle = '#1E293B';
            ctx.strokeStyle = nearLadder ? '#2CEAA3' : '#FFB703';
            ctx.lineWidth = nearLadder ? 2.2 : 1.5;
            ctx.beginPath();
            ctx.moveTo(lx - 0.5 * s, rampTopY);
            ctx.lineTo(lx + 0.5 * s, rampTopY);
            ctx.lineTo(lx + 0.9 * s, ly);
            ctx.lineTo(lx - 0.9 * s, ly);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Ladder rungs
            ctx.strokeStyle = nearLadder ? '#2CEAA3' : '#FDE68A';
            ctx.lineWidth = Math.max(1.2, 0.09 * s);
            for (let rIdx = 1; rIdx <= 5; rIdx++) {
              const t = rIdx / 6;
              const ry = rampTopY + (ly - rampTopY) * t;
              const halfW = (0.5 + 0.4 * t) * s * 0.85;
              ctx.beginPath();
              ctx.moveTo(lx - halfW, ry);
              ctx.lineTo(lx + halfW, ry);
              ctx.stroke();
            }

            // Welcoming ground boarding ring at the foot of the ladder when approaching
            if (nearLadder) {
              const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5);
              ctx.strokeStyle = `rgba(44, 234, 163, ${0.45 + pulse * 0.45})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(lx, ly + 0.25 * s, Math.max(10, 1.8 * s), Math.max(4, 0.52 * s), 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Metallic White Conical Ascent Module
            ctx.fillStyle = '#E2E8F0';
            ctx.beginPath();
            ctx.moveTo(lx - 2.0 * s, stageTop);
            ctx.lineTo(lx, stageTop - 2.6 * s);
            ctx.lineTo(lx + 2.0 * s, stageTop);
            ctx.closePath();
            ctx.fill();

            // Glowing Cyan Crew Porthole
            ctx.fillStyle = '#00E5FF';
            ctx.strokeStyle = '#0F1733';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(lx, stageTop - 1.15 * s, Math.max(3, s * 0.42), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Top Antenna Mast
            ctx.strokeStyle = '#F8FAFC';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(lx, stageTop - 2.6 * s);
            ctx.lineTo(lx, stageTop - 4.4 * s);
            ctx.stroke();
            ctx.fillStyle = '#F8FAFC';
            ctx.beginPath();
            ctx.arc(lx, stageTop - 4.4 * s, 2.5, 0, Math.PI * 2);
            ctx.fill();

            // Planted Mission Flag beside Lander
            const fx = lx - 1.9 * s;
            ctx.strokeStyle = '#F8FAFC';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(fx, ly);
            ctx.lineTo(fx, ly - 1.9 * s);
            ctx.stroke();
            ctx.fillStyle = '#2CEAA3';
            ctx.fillRect(fx, ly - 1.9 * s, Math.max(8, s * 0.95), Math.max(5, s * 0.55));

            // Floating Holographic Lander Boarding Tag
            const landerDist = Math.round(landerBase.camZ);
            const landerLabel = nearLadder
              ? '★ SCALETTA LANDER · PRONTO AL RIENTRO'
              : `BASE ASTROBLOOM-I · ${landerDist}m`;
            ctx.font = '700 11px "Nunito", sans-serif';
            const ltw = ctx.measureText(landerLabel).width + 24;
            const lTagY = Math.max(58, stageTop - 4.8 * s - 14);
            ctx.fillStyle = 'rgba(7, 11, 25, 0.86)';
            ctx.strokeStyle = nearLadder ? '#2CEAA3' : '#00E5FF';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(lx - ltw * 0.5, lTagY - 12, ltw, 24, 8);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = nearLadder ? '#2CEAA3' : '#F6F8FF';
            ctx.textAlign = 'center';
            ctx.fillText(landerLabel, lx, lTagY + 4);
          }

          // 9. Procedural 3D Human Artifacts (Rovers, Drones, Landers, Probes) + Cryo-Geysers + POI Beacons
          const visiblePois = pois
            .map((poi, idx) => ({ poi, idx, base: project(poi.posX, 0, poi.posZ) }))
            .filter(
              (
                item
              ): item is {
                poi: SurfacePoi;
                idx: number;
                base: { sx: number; sy: number; camZ: number };
              } => Boolean(item.base && item.base.camZ < 150)
            )
            .sort((a, b) => b.base.camZ - a.base.camZ);

          for (const { poi, idx, base } of visiblePois) {
            const visited = discoveredRef.current.has(poi.id);
            const isHuman = Boolean(poi.isHumanArtifact);
            const beaconColor = visited ? '#2CEAA3' : isHuman ? '#FFB703' : '#00E5FF';
            const s = focal / base.camZ;
            const bx = base.sx;
            const by = base.sy;

            // Animated rising Cryo-Geyser plume strictly on active cryo-eruption POIs
            if (hasGeysers && geyserVents[idx] && poi.poiType.toLowerCase().includes('eruzione')) {
              const ventR = Math.max(6, 1.8 * s);
              ctx.fillStyle = 'rgba(14, 165, 233, 0.72)';
              ctx.beginPath();
              ctx.ellipse(bx, by, ventR, ventR * 0.34, 0, 0, Math.PI * 2);
              ctx.fill();

              for (let pIdx = 0; pIdx < 6; pIdx++) {
                const cycle = (elapsed * 0.9 + pIdx * 0.16) % 1;
                const py = by - cycle * (1100 / base.camZ);
                const px = bx + Math.sin(elapsed * 2 + pIdx) * (cycle * 14);
                const pr = (0.6 + cycle * 1.4) * (160 / base.camZ);
                ctx.fillStyle = `rgba(226, 232, 240, ${(1 - cycle) * 0.58})`;
                ctx.beginPath();
                ctx.arc(px, py, Math.max(3, Math.min(28, pr)), 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Procedural 3D Human Artifact Models right on the planetary surface
            if (isHuman && base.camZ < 115) {
              const kind = poi.artifactKind ?? 'probe';
              // Ground contact shadow
              ctx.fillStyle = 'rgba(3, 6, 16, 0.52)';
              ctx.beginPath();
              ctx.ellipse(bx, by + 0.12 * s, Math.max(5, 1.85 * s), Math.max(2, 0.48 * s), 0, 0, Math.PI * 2);
              ctx.fill();

              if (kind === 'rover') {
                // 6-wheel planetary rover (Perseverance / Curiosity / LRV / Opportunity)
                const wheelY = by - 0.34 * s;
                const wheelR = Math.max(2.2, 0.36 * s);
                // Suspension struts
                ctx.strokeStyle = '#94A3B8';
                ctx.lineWidth = Math.max(1.2, 0.1 * s);
                ctx.beginPath();
                ctx.moveTo(bx - 1.25 * s, wheelY);
                ctx.lineTo(bx - 0.7 * s, by - 0.95 * s);
                ctx.lineTo(bx + 1.25 * s, wheelY);
                ctx.moveTo(bx, wheelY);
                ctx.lineTo(bx, by - 0.95 * s);
                ctx.stroke();

                // 3 visible wheels
                [-1.25, 0, 1.25].forEach((wx) => {
                  ctx.fillStyle = '#1E293B';
                  ctx.strokeStyle = '#CBD5E1';
                  ctx.lineWidth = Math.max(1, 0.08 * s);
                  ctx.beginPath();
                  ctx.arc(bx + wx * s, wheelY, wheelR, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                });

                // Rover chassis body + gold thermal foil stripe
                ctx.fillStyle = '#E2E8F0';
                ctx.fillRect(bx - 1.35 * s, by - 1.45 * s, 2.7 * s, 0.62 * s);
                ctx.fillStyle = '#F59E0B';
                ctx.fillRect(bx - 1.15 * s, by - 1.22 * s, 1.8 * s, 0.22 * s);
                // Rear RTG nuclear fin
                ctx.fillStyle = '#475569';
                ctx.beginPath();
                ctx.moveTo(bx - 1.35 * s, by - 1.42 * s);
                ctx.lineTo(bx - 1.75 * s, by - 1.85 * s);
                ctx.lineTo(bx - 1.05 * s, by - 1.45 * s);
                ctx.closePath();
                ctx.fill();
                // Tall camera mast & glowing cyan ChemCam eye
                ctx.strokeStyle = '#F8FAFC';
                ctx.lineWidth = Math.max(1.5, 0.14 * s);
                ctx.beginPath();
                ctx.moveTo(bx + 0.78 * s, by - 1.45 * s);
                ctx.lineTo(bx + 0.85 * s, by - 2.45 * s);
                ctx.stroke();
                ctx.fillStyle = '#F8FAFC';
                ctx.fillRect(bx + 0.55 * s, by - 2.65 * s, 0.66 * s, 0.34 * s);
                ctx.fillStyle = '#00E5FF';
                ctx.beginPath();
                ctx.arc(bx + 0.95 * s, by - 2.48 * s, Math.max(1.8, 0.12 * s), 0, Math.PI * 2);
                ctx.fill();
              } else if (kind === 'drone') {
                // Coaxial rotorcraft drone (Ingenuity / Dragonfly / Vega aerostat)
                const hoverY = by - (0.35 + Math.sin(elapsed * 3.2 + idx) * 0.12) * s;
                // 4 carbon landing legs
                ctx.strokeStyle = '#CBD5E1';
                ctx.lineWidth = Math.max(1.2, 0.08 * s);
                [-0.95, -0.45, 0.45, 0.95].forEach((lx) => {
                  ctx.beginPath();
                  ctx.moveTo(bx + lx * 0.35 * s, hoverY - 0.8 * s);
                  ctx.lineTo(bx + lx * s, hoverY + 0.28 * s);
                  ctx.stroke();
                });
                // Gold insulated core box
                ctx.fillStyle = '#F59E0B';
                ctx.strokeStyle = '#FEF3C7';
                ctx.lineWidth = 1;
                ctx.fillRect(bx - 0.46 * s, hoverY - 1.38 * s, 0.92 * s, 0.66 * s);
                ctx.strokeRect(bx - 0.46 * s, hoverY - 1.38 * s, 0.92 * s, 0.66 * s);
                // Rotor mast
                ctx.strokeStyle = '#F8FAFC';
                ctx.lineWidth = Math.max(1.4, 0.1 * s);
                ctx.beginPath();
                ctx.moveTo(bx, hoverY - 1.38 * s);
                ctx.lineTo(bx, hoverY - 2.25 * s);
                ctx.stroke();
                // Spinning coaxial blades
                const bladeSpan1 = (0.65 + Math.abs(Math.cos(elapsed * 22 + idx)) * 1.25) * s;
                const bladeSpan2 = (0.65 + Math.abs(Math.sin(elapsed * 22 + idx)) * 1.25) * s;
                ctx.strokeStyle = 'rgba(226, 232, 240, 0.92)';
                ctx.lineWidth = Math.max(1.8, 0.12 * s);
                ctx.beginPath();
                ctx.moveTo(bx - bladeSpan1, hoverY - 1.82 * s);
                ctx.lineTo(bx + bladeSpan1, hoverY - 1.82 * s);
                ctx.moveTo(bx - bladeSpan2, hoverY - 2.08 * s);
                ctx.lineTo(bx + bladeSpan2, hoverY - 2.08 * s);
                ctx.stroke();
                // Top solar panel cap
                ctx.fillStyle = '#0284C7';
                ctx.fillRect(bx - 0.55 * s, hoverY - 2.34 * s, 1.1 * s, 0.14 * s);
              } else if (kind === 'lander') {
                // Historic planetary lander (Apollo Eagle / Venera / Huygens / InSight)
                ctx.strokeStyle = '#CBD5E1';
                ctx.lineWidth = Math.max(1.2, 0.1 * s);
                [-1.4, -0.65, 0.65, 1.4].forEach((lx) => {
                  ctx.beginPath();
                  ctx.moveTo(bx + lx * 0.5 * s, by - 0.95 * s);
                  ctx.lineTo(bx + lx * s, by);
                  ctx.stroke();
                });
                // Gold Kapton descent stage
                ctx.fillStyle = '#D97706';
                ctx.fillRect(bx - 1.05 * s, by - 1.85 * s, 2.1 * s, 0.95 * s);
                ctx.fillStyle = '#FBBF24';
                ctx.fillRect(bx, by - 1.85 * s, 1.05 * s, 0.95 * s);
                // Upper sensor dome & dish
                ctx.fillStyle = '#E2E8F0';
                ctx.beginPath();
                ctx.arc(bx, by - 1.85 * s, 0.65 * s, Math.PI, 0);
                ctx.fill();
                ctx.strokeStyle = '#F8FAFC';
                ctx.lineWidth = Math.max(1.2, 0.08 * s);
                ctx.beginPath();
                ctx.moveTo(bx + 0.35 * s, by - 2.35 * s);
                ctx.lineTo(bx + 0.65 * s, by - 2.9 * s);
                ctx.stroke();
              } else if (kind === 'reflector') {
                // Apollo Laser Retroreflector / Deep Space Parabolic Dish
                ctx.strokeStyle = '#94A3B8';
                ctx.lineWidth = Math.max(1.2, 0.09 * s);
                ctx.beginPath();
                ctx.moveTo(bx - 0.7 * s, by);
                ctx.lineTo(bx, by - 1.15 * s);
                ctx.lineTo(bx + 0.7 * s, by);
                ctx.stroke();
                // Tilted mirror/dish panel
                ctx.fillStyle = '#E0F2FE';
                ctx.strokeStyle = '#00E5FF';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(bx - 0.9 * s, by - 1.25 * s);
                ctx.lineTo(bx + 0.9 * s, by - 1.65 * s);
                ctx.lineTo(bx + 0.7 * s, by - 0.85 * s);
                ctx.lineTo(bx - 1.1 * s, by - 0.55 * s);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Periodic laser return sparkle
                const pulse = 0.45 + 0.55 * Math.sin(elapsed * 5.2 + idx);
                ctx.fillStyle = `rgba(0, 229, 255, ${pulse})`;
                ctx.beginPath();
                ctx.arc(bx, by - 1.15 * s, Math.max(2.5, 0.35 * s), 0, Math.PI * 2);
                ctx.fill();
              } else if (kind === 'impactor') {
                // MESSENGER impact crater + metallic probe glint
                ctx.fillStyle = 'rgba(10, 14, 28, 0.85)';
                ctx.strokeStyle = '#FFB703';
                ctx.lineWidth = Math.max(1.4, 0.1 * s);
                ctx.beginPath();
                ctx.ellipse(bx, by, Math.max(6, 2.2 * s), Math.max(2.5, 0.62 * s), 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#FDE68A';
                ctx.beginPath();
                ctx.arc(bx + 0.35 * s, by - 0.05 * s, Math.max(2, 0.22 * s), 0, Math.PI * 2);
                ctx.fill();
              } else if (kind === 'artifact') {
                // Commemorative monument / Shepard's golf ball & plaque
                ctx.strokeStyle = '#F8FAFC';
                ctx.lineWidth = Math.max(1.4, 0.1 * s);
                ctx.beginPath();
                ctx.moveTo(bx - 0.45 * s, by);
                ctx.lineTo(bx - 0.45 * s, by - 1.8 * s);
                ctx.stroke();
                ctx.fillStyle = '#FFB703';
                ctx.fillRect(bx - 0.45 * s, by - 1.8 * s, Math.max(6, 0.9 * s), Math.max(4, 0.52 * s));
                // Bright golf ball resting on regolith
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(bx + 0.75 * s, by - 0.14 * s, Math.max(2.2, 0.2 * s), 0, Math.PI * 2);
                ctx.fill();
              } else {
                // Deep space probe / memorial station (Voyager / Cassini / Parker / New Horizons)
                ctx.strokeStyle = '#CBD5E1';
                ctx.lineWidth = Math.max(1.3, 0.1 * s);
                ctx.beginPath();
                ctx.moveTo(bx, by);
                ctx.lineTo(bx, by - 1.7 * s);
                ctx.stroke();
                // Solar/RTG wings
                ctx.fillStyle = '#0369A1';
                ctx.strokeStyle = '#38BDF8';
                ctx.lineWidth = 1;
                ctx.fillRect(bx - 1.75 * s, by - 1.65 * s, 1.15 * s, 0.42 * s);
                ctx.strokeRect(bx - 1.75 * s, by - 1.65 * s, 1.15 * s, 0.42 * s);
                ctx.fillRect(bx + 0.6 * s, by - 1.65 * s, 1.15 * s, 0.42 * s);
                ctx.strokeRect(bx + 0.6 * s, by - 1.65 * s, 1.15 * s, 0.42 * s);
                // Parabolic high-gain dish
                ctx.fillStyle = '#F8FAFC';
                ctx.strokeStyle = '#FFB703';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.ellipse(bx, by - 2.05 * s, Math.max(4, 0.92 * s), Math.max(2.5, 0.46 * s), -0.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              }
            }

            // Sky-high vertical laser beacon (Gold for Human Artifacts, Cyan for Natural Sites, Emerald once visited)
            const gradLine = ctx.createLinearGradient(bx, by, bx, 0);
            gradLine.addColorStop(0, beaconColor);
            gradLine.addColorStop(1, 'rgba(44, 234, 163, 0)');
            ctx.strokeStyle = gradLine;
            ctx.lineWidth = isHuman ? 2.2 : 1.8;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx, 0);
            ctx.stroke();

            // Holographic Floating Plaque
            const prefix = isHuman ? '★ ' : '';
            const shortName = poi.name.length > 22 ? poi.name.slice(0, 21) + '…' : poi.name;
            const label = `${prefix}${shortName} · ${Math.round(base.camZ)}m`;
            ctx.font = '700 11px "Nunito", sans-serif';
            const tw = ctx.measureText(label).width + 24;
            const tagY = Math.max(58, by - Math.min(104, 560 / base.camZ));
            ctx.fillStyle = 'rgba(7, 11, 25, 0.86)';
            ctx.strokeStyle = beaconColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(bx - tw * 0.5, tagY - 12, tw, 24, 8);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = isHuman && !visited ? '#FEF3C7' : '#F6F8FF';
            ctx.textAlign = 'center';
            ctx.fillText(label, bx, tagY + 4);
          }

          // 10. Collectible Geological Samples
          for (const sample of samples) {
            const p = project(sample.posX, 0.5, sample.posZ);
            if (!p || p.camZ > 120) continue;
            const done = collectedRef.current.has(sample.id);
            const col = done ? '#2CEAA3' : '#FFB703';
            const r = Math.max(5, Math.min(15, 160 / p.camZ));
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(p.sx, p.sy - r);
            ctx.lineTo(p.sx + r, p.sy);
            ctx.lineTo(p.sx, p.sy + r);
            ctx.lineTo(p.sx - r, p.sy);
            ctx.closePath();
            ctx.fill();
          }

          // 11. Subtle EVA Helmet Visor Arc & Center Crosshair
          ctx.strokeStyle = 'rgba(255, 183, 3, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(w * 0.08, 12);
          ctx.quadraticCurveTo(w * 0.5, 2, w * 0.92, 12);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.5, 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#FFB703';
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.5, 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [env, planetId, pois, samples]);

  const inspectPoi = (poi: SurfacePoi) => {
    void triggerHaptic('success');
    onRecordPoiDiscovered(poi.id, poi.xpValue ?? 100);
    setActivePoi(poi);
    setActiveSample(null);
  };

  const collectSample = (sample: SurfaceSample) => {
    void triggerHaptic('success');
    onRecordSampleCollected(sample.id, sample.xpValue);
    setActiveSample(sample);
    setActivePoi(null);
  };

  const handleJoyPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const len = Math.hypot(nx, ny);
    const scale = len > 1 ? 1 / len : 1;
    const x = nx * scale;
    const y = ny * scale;
    playerRef.current.joyX = x;
    playerRef.current.joyY = y;
    setStickUI({ x, y });
  };

  const activePoiPhoto = activePoi?.associatedPhotoId
    ? getPhotoById(activePoi.associatedPhotoId) ||
      photos.find((p) => p.id === activePoi.associatedPhotoId) ||
      photos[0]
    : photos[0];

  const compassTicks = [-30, -15, 0, 15, 30].map((offset) => ({
    offset,
    deg: ((headingDegUI + offset) % 360 + 360) % 360,
  }));

  const pointToward = (tx: number, tz: number) => {
    const pl = playerRef.current;
    pl.yaw = Math.atan2(tx - pl.x, tz - pl.z);
    pl.yawVel = 0;
    void triggerHaptic('light');
  };

  const resetStick = () => {
    playerRef.current.dragJoy = false;
    playerRef.current.joyX = 0;
    playerRef.current.joyY = 0;
    setStickUI({ x: 0, y: 0 });
  };

  const completedSitesCount =
    pois.filter((p) => initialDiscoveredPoiIds.has(p.id)).length +
    samples.filter((s) => initialCollectedSampleIds.has(s.id)).length;
  const totalSitesCount = pois.length + samples.length;

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#030712] text-[#F6F8FF] select-none">
      {/* Full-Screen First-Person Surface Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          playerRef.current.dragLook = true;
          playerRef.current.lastX = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!playerRef.current.dragLook) return;
          const dx = e.clientX - playerRef.current.lastX;
          playerRef.current.lastX = e.clientX;
          playerRef.current.yaw += dx * 0.0075;
        }}
        onPointerUp={(e) => {
          playerRef.current.dragLook = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={(e) => {
          playerRef.current.dragLook = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />

      {/* Top-Center Live 360° Compass Tape (hidden on narrow mobile to avoid overlapping top buttons) */}
      <div className="pointer-events-none absolute left-1/2 top-2.5 z-20 hidden -translate-x-1/2 rounded-xl border border-[#00E5FF]/55 bg-[#070B19]/80 px-4 py-1 pt-safe font-mono text-[10px] text-[#B7C3E8] md:block">
        <div className="flex items-center gap-4 tabular-nums">
          {compassTicks.map((t) => (
            <span
              key={t.offset}
              className={t.offset === 0 ? 'font-bold text-[#FFB703]' : ''}
            >
              {t.deg}°
            </span>
          ))}
        </div>
      </div>

      {/* Top-Left Return + EVA Suit Telemetry */}
      <div className="absolute left-[calc(0.5rem+var(--safe-left))] top-[calc(0.5rem+var(--safe-top))] z-20 flex flex-col items-start gap-1.5 sm:left-[calc(0.75rem+var(--safe-left))] sm:top-[calc(0.75rem+var(--safe-top))] sm:gap-2">
        <button
          type="button"
          onClick={onExitExploration}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border-2 border-[#00E5FF]/75 bg-[#070B19]/84 px-2.5 py-1 font-mono text-[11px] font-bold text-[#F6F8FF] hover:bg-[#0F1733] sm:min-h-[40px] sm:gap-2 sm:rounded-2xl sm:px-3.5 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:min-h-[30px] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px]"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#00E5FF] sm:h-4 sm:w-4" />
          <span>RIENTRA</span>
          <span className="hidden md:inline">AL LANDER</span>
        </button>
        <div className="pointer-events-none hidden rounded-xl border border-[#394D8F]/50 bg-[#070B19]/75 px-3 py-1.5 font-mono text-[10px] leading-snug text-[#B7C3E8] md:block [@media(max-height:520px)]:hidden">
          <p className="font-bold text-[#00E5FF]">{env.planetName.toUpperCase()}</p>
          <p>
            GRAVITÀ: {env.gravityMs2} m/s² · TEMP: {env.avgTempCelsius}°C · QUOTA OCCHI: {eyeHeightUI}m
          </p>
          {env.suitWarningText && (
            <p className="text-[#FFB703]">{env.suitWarningText}</p>
          )}
        </div>
      </div>

      {/* Top-Right XP Scientifici + Foto Reali + Siti da Visitare Drawer Toggle */}
      <div className="absolute right-[calc(0.5rem+var(--safe-right))] top-[calc(0.5rem+var(--safe-top))] z-30 flex flex-col items-end gap-1.5 sm:right-[calc(0.75rem+var(--safe-right))] sm:top-[calc(0.75rem+var(--safe-top))] sm:gap-2">
        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
          <div className="inline-flex min-h-[30px] items-center gap-1 rounded-xl border-2 border-[#FFB703]/80 bg-[#070B19]/84 px-2 py-1 font-mono text-[10px] font-bold text-[#FFB703] tabular-nums sm:min-h-[38px] sm:gap-1.5 sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:min-h-[28px] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px]">
            <Star className="h-3.5 w-3.5 fill-current sm:h-4 sm:w-4" />
            <span className="hidden lg:inline">XP SCIENTIFICI:</span>
            <span>{savedTotalXp}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowPhotoGallery(true)}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-xl border border-[#00E5FF]/80 bg-[#070B19]/86 px-2 py-1 font-mono text-[10px] font-bold text-[#F6F8FF] hover:bg-[#0F1733] sm:min-h-[38px] sm:gap-1.5 sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-[11px] [@media(max-height:500px)]:min-h-[28px] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px]"
          >
            <Camera className="h-3 w-3 text-[#00E5FF] sm:h-3.5 sm:w-3.5" />
            <span>FOTO ({photos.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSitesDrawer((v) => !v)}
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-xl border px-2 py-1 font-mono text-[10px] font-bold transition-colors sm:min-h-[38px] sm:gap-1.5 sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-[11px] [@media(max-height:500px)]:min-h-[28px] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px] ${
              showSitesDrawer
                ? 'border-[#2CEAA3] bg-[#2CEAA3] text-[#070B19]'
                : 'border-[#2CEAA3]/75 bg-[#070B19]/86 text-[#2CEAA3] hover:bg-[#0F1733]'
            }`}
          >
            <ListChecks className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>
              SITI ({completedSitesCount}/{totalSitesCount})
            </span>
          </button>
        </div>

        {/* Collapsible Right-Side Sites & Samples Drawer (completely clear of center & bottom controls) */}
        {showSitesDrawer && (
          <div className="mt-0.5 flex max-h-[calc(100dvh-7.5rem)] w-56 flex-col overflow-hidden rounded-2xl border border-[#2CEAA3]/70 bg-[#070B19]/94 shadow-2xl backdrop-blur-md sm:max-h-[calc(100dvh-13rem)] sm:w-64">
            <div className="flex items-center justify-between border-b border-[#394D8F]/60 px-3 py-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2CEAA3]">
                Siti & Campioni su {env.planetName}
              </span>
              <button
                type="button"
                onClick={() => setShowSitesDrawer(false)}
                aria-label="Chiudi elenco siti"
                className="rounded-lg p-1 text-[#B7C3E8] hover:bg-[#17224A] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
              {/* Oggetti Umani & Sonde */}
              {pois.some((p) => p.isHumanArtifact) && (
                <>
                  <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FFB703]">
                    <Bot className="h-3 w-3" />
                    <span>
                      Oggetti Umani & Sonde (
                      {pois.filter((p) => p.isHumanArtifact && initialDiscoveredPoiIds.has(p.id)).length}/
                      {pois.filter((p) => p.isHumanArtifact).length})
                    </span>
                  </p>
                  {pois
                    .filter((p) => p.isHumanArtifact)
                    .map((poi) => {
                      const done = initialDiscoveredPoiIds.has(poi.id);
                      const dist = siteDistances[poi.id];
                      return (
                        <div
                          key={poi.id}
                          className={`rounded-xl border p-2 ${
                            done
                              ? 'border-[#2CEAA3]/60 bg-[#04231F]/65'
                              : 'border-[#FFB703]/60 bg-[#1B1506]/85'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-xs font-bold text-[#F6F8FF]">
                              {done ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2CEAA3]" />
                              ) : (
                                <Bot className="h-3.5 w-3.5 shrink-0 text-[#FFB703]" />
                              )}
                              <span className="truncate">{poi.name}</span>
                            </p>
                            <p className="font-mono text-[10px] text-[#B7C3E8] tabular-nums">
                              {poi.missionYear ? `${poi.missionYear} · ` : ''}
                              {dist !== undefined ? `${dist} m` : '—'} · +{poi.xpValue ?? 100} XP
                            </p>
                          </div>
                          <div className="mt-1.5 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                pointToward(poi.posX, poi.posZ);
                                setShowSitesDrawer(false);
                              }}
                              className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#FFB703]/65 bg-[#070B19] px-2 text-[10px] font-bold text-[#FFB703] hover:bg-[#17224A]"
                            >
                              <Compass className="h-3 w-3" />
                              <span>Punta</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const pl = playerRef.current;
                                pl.x = poi.posX - 5;
                                pl.z = poi.posZ - 5;
                                pl.vx = 0;
                                pl.vz = 0;
                                pl.y = 0;
                                pl.vy = 0;
                                pl.grounded = true;
                                pl.yaw = Math.atan2(5, 5);
                                setShowSitesDrawer(false);
                                inspectPoi(poi);
                              }}
                              className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#FFB703] px-2 text-[10px] font-bold text-[#070B19] hover:bg-[#ffc633]"
                            >
                              <Navigation className="h-3 w-3" />
                              <span>Ispeziona</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </>
              )}

              {/* Siti Geologici & Curiosità */}
              {pois.some((p) => !p.isHumanArtifact) && (
                <>
                  <p className="pt-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#00E5FF]">
                    Siti Geologici & Curiosità (
                    {pois.filter((p) => !p.isHumanArtifact && initialDiscoveredPoiIds.has(p.id)).length}/
                    {pois.filter((p) => !p.isHumanArtifact).length})
                  </p>
                  {pois
                    .filter((p) => !p.isHumanArtifact)
                    .map((poi) => {
                      const done = initialDiscoveredPoiIds.has(poi.id);
                      const dist = siteDistances[poi.id];
                      return (
                        <div
                          key={poi.id}
                          className={`rounded-xl border p-2 ${
                            done
                              ? 'border-[#2CEAA3]/60 bg-[#04231F]/65'
                              : 'border-[#394D8F]/70 bg-[#0F1733]/90'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 truncate text-xs font-bold text-[#F6F8FF]">
                              {done ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2CEAA3]" />
                              ) : (
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
                              )}
                              <span className="truncate">{poi.name}</span>
                            </p>
                            <p className="font-mono text-[10px] text-[#B7C3E8] tabular-nums">
                              {dist !== undefined ? `${dist} m` : '—'} · +{poi.xpValue ?? 100} XP
                            </p>
                          </div>
                          <div className="mt-1.5 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                pointToward(poi.posX, poi.posZ);
                                setShowSitesDrawer(false);
                              }}
                              className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#00E5FF]/60 bg-[#070B19] px-2 text-[10px] font-bold text-[#00E5FF] hover:bg-[#17224A]"
                            >
                              <Compass className="h-3 w-3" />
                              <span>Punta</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const pl = playerRef.current;
                                pl.x = poi.posX - 5;
                                pl.z = poi.posZ - 5;
                                pl.vx = 0;
                                pl.vz = 0;
                                pl.y = 0;
                                pl.vy = 0;
                                pl.grounded = true;
                                pl.yaw = Math.atan2(5, 5);
                                setShowSitesDrawer(false);
                                inspectPoi(poi);
                              }}
                              className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#2CEAA3] px-2 text-[10px] font-bold text-[#070B19] hover:bg-[#49f0b2]"
                            >
                              <Navigation className="h-3 w-3" />
                              <span>Vai</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </>
              )}

              <p className="pt-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FFB703]">
                Campioni Geologici ({samples.filter((s) => initialCollectedSampleIds.has(s.id)).length}/{samples.length})
              </p>
              {samples.map((s) => {
                const done = initialCollectedSampleIds.has(s.id);
                const dist = siteDistances[s.id];
                return (
                  <div
                    key={s.id}
                    className={`rounded-xl border p-2 ${
                      done
                        ? 'border-[#2CEAA3]/60 bg-[#04231F]/65'
                        : 'border-[#FFB703]/45 bg-[#0F1733]/90'
                    }`}
                  >
                    <p className="flex items-center gap-1 truncate text-xs font-bold text-[#F6F8FF]">
                      <FlaskConical className="h-3.5 w-3.5 shrink-0 text-[#FFB703]" />
                      <span className="truncate">{s.name}</span>
                    </p>
                    <p className="font-mono text-[10px] text-[#B7C3E8] tabular-nums">
                      {dist !== undefined ? `${dist} m` : '—'} · +{s.xpValue} XP
                    </p>
                    <div className="mt-1.5 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          pointToward(s.posX, s.posZ);
                          setShowSitesDrawer(false);
                        }}
                        className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#FFB703]/60 bg-[#070B19] px-2 text-[10px] font-bold text-[#FFB703] hover:bg-[#17224A]"
                      >
                        <Compass className="h-3 w-3" />
                        <span>Punta</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const pl = playerRef.current;
                          pl.x = s.posX - 3.5;
                          pl.z = s.posZ - 3.5;
                          pl.vx = 0;
                          pl.vz = 0;
                          pl.y = 0;
                          pl.vy = 0;
                          pl.grounded = true;
                          pl.yaw = Math.atan2(3.5, 3.5);
                          setShowSitesDrawer(false);
                          collectSample(s);
                        }}
                        className="inline-flex min-h-[28px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#FFB703] px-2 text-[10px] font-bold text-[#070B19] hover:bg-[#ffc633]"
                      >
                        <FlaskConical className="h-3 w-3" />
                        <span>Raccogli</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Off-Screen Edge Waypoint Indicators (positioned above bottom pads so they never collide) */}
      {edgeMarkers
        .filter((m) => m.side === 'left')
        .slice(0, 1)
        .map((m) => (
          <div
            key={m.id}
            className="pointer-events-none absolute left-[calc(0.5rem+var(--safe-left))] top-[42%] z-20 -translate-y-1/2 rounded-lg border border-[#FFB703]/70 bg-[#070B19]/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFB703] sm:left-3 sm:rounded-xl sm:px-2.5 sm:py-1 sm:text-[11px]"
          >
            ◀ {m.label} · {m.dist}m
          </div>
        ))}
      {!showSitesDrawer &&
        edgeMarkers
          .filter((m) => m.side === 'right')
          .slice(0, 1)
          .map((m) => (
            <div
              key={m.id}
              className="pointer-events-none absolute right-[calc(0.5rem+var(--safe-right))] top-[42%] z-20 -translate-y-1/2 rounded-lg border border-[#2CEAA3]/70 bg-[#070B19]/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#2CEAA3] sm:right-3 sm:rounded-xl sm:px-2.5 sm:py-1 sm:text-[11px]"
            >
              {m.label} · {m.dist}m ▶
            </div>
          ))}

      {/* Bottom-Center Non-Overlapping Command & Motion Telemetry Stack */}
      <div className="pointer-events-none absolute bottom-[calc(0.5rem+var(--safe-bottom))] left-1/2 z-20 flex max-w-[calc(100vw-11rem)] -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-[calc(0.75rem+var(--safe-bottom))] sm:max-w-[calc(100vw-16rem)] sm:gap-2">
        {nearbyPrompt && (
          <button
            type="button"
            onClick={() => {
              if (nearbyPrompt.type === 'lander') {
                void triggerHaptic('success');
                onExitExploration();
              } else if (nearbyPrompt.type === 'poi') {
                const found = pois.find((p) => p.id === nearbyPrompt.id);
                if (found) inspectPoi(found);
              } else {
                const found = samples.find((s) => s.id === nearbyPrompt.id);
                if (found) collectSample(found);
              }
            }}
            className={`pointer-events-auto flex min-h-[34px] max-w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold shadow-2xl sm:min-h-[44px] sm:gap-2 sm:rounded-2xl sm:px-5 sm:py-2 sm:text-sm [@media(max-height:500px)]:min-h-[32px] [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:text-[11px] ${
              nearbyPrompt.type === 'lander'
                ? 'border-2 border-[#FFF8D6] bg-gradient-to-r from-[#00E5FF] to-[#2CEAA3] text-[#070B19] hover:brightness-110'
                : 'bg-[#2CEAA3] text-[#121629] hover:bg-[#49f0b2]'
            }`}
          >
            {nearbyPrompt.type === 'lander' ? (
              <Rocket className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            ) : nearbyPrompt.type === 'poi' ? (
              <MapPin className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            ) : (
              <FlaskConical className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            )}
            <span className="truncate">
              {nearbyPrompt.type === 'lander'
                ? 'Rientra nel Lander'
                : `${nearbyPrompt.type === 'poi' ? 'Ispeziona: ' : 'Raccogli: '}${nearbyPrompt.label}`}
            </span>
          </button>
        )}

        <div
          className={`hidden items-center gap-3 rounded-xl border bg-[#070B19]/82 px-3 py-1 font-mono text-[10px] tabular-nums backdrop-blur-sm md:flex [@media(max-height:480px)]:hidden ${
            motionUI.airborne
              ? 'border-[#FFB703]/80 text-[#FFB703]'
              : 'border-[#394D8F]/70 text-[#B7C3E8]'
          }`}
        >
          <span>
            VEL <strong className="text-[#F6F8FF]">{motionUI.speedMs.toFixed(1)}</strong> m/s
          </span>
          <span className="text-[#394D8F]">|</span>
          <span>
            QUOTA <strong className="text-[#F6F8FF]">{motionUI.altitudeM.toFixed(1)}</strong> m
          </span>
          <span className="text-[#394D8F]">|</span>
          <span className={motionUI.airborne ? 'font-bold text-[#FFB703]' : 'text-[#2CEAA3]'}>
            {motionUI.airborne
              ? motionUI.rcsActive
                ? 'IN VOLO · RCS ATTIVO'
                : 'IN VOLO · INERZIA'
              : 'A TERRA'}
          </span>
        </div>
      </div>

      {/* Bottom-Left Floating CLOCHE / D-PAD Movement Controller */}
      <div className="absolute bottom-[calc(0.5rem+var(--safe-bottom))] left-[calc(0.5rem+var(--safe-left))] z-20 flex flex-col items-center gap-1 sm:bottom-[calc(0.75rem+var(--safe-bottom))] sm:left-[calc(0.75rem+var(--safe-left))] sm:gap-1.5">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setControlMode('cloche')}
            className={`min-h-[22px] rounded-lg px-2 text-[9px] font-bold sm:min-h-[26px] sm:rounded-xl sm:px-3 sm:text-[10px] [@media(max-height:500px)]:min-h-[20px] [@media(max-height:500px)]:text-[8px] ${
              controlMode === 'cloche' ? 'bg-[#00E5FF] text-[#121629]' : 'bg-[#070B19]/80 text-[#B7C3E8]'
            }`}
          >
            CLOCHE
          </button>
          <button
            type="button"
            onClick={() => setControlMode('dpad')}
            className={`min-h-[22px] rounded-lg px-2 text-[9px] font-bold sm:min-h-[26px] sm:rounded-xl sm:px-3 sm:text-[10px] [@media(max-height:500px)]:min-h-[20px] [@media(max-height:500px)]:text-[8px] ${
              controlMode === 'dpad' ? 'bg-[#00E5FF] text-[#121629]' : 'bg-[#070B19]/80 text-[#B7C3E8]'
            }`}
          >
            D-PAD
          </button>
        </div>

        {controlMode === 'cloche' ? (
          <div
            onPointerDown={(e) => {
              playerRef.current.dragJoy = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              handleJoyPointer(e);
            }}
            onPointerMove={(e) => {
              if (playerRef.current.dragJoy) handleJoyPointer(e);
            }}
            onPointerUp={(e) => {
              resetStick();
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={(e) => {
              resetStick();
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            className="relative flex h-[74px] w-[74px] touch-none items-center justify-center rounded-full border-2 border-[#00E5FF]/75 bg-[#0A1128]/85 shadow-xl sm:h-24 sm:w-24 [@media(max-height:500px)]:h-[68px] [@media(max-height:500px)]:w-[68px]"
          >
            <div className="pointer-events-none h-9 w-9 rounded-full border border-[#394D8F]/60 sm:h-12 sm:w-12 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8" />
            <div
              className="pointer-events-none absolute h-7 w-7 rounded-full border-2 border-[#FFF8D6] bg-gradient-to-br from-[#FFB703] to-[#FB8500] shadow-lg sm:h-9 sm:w-9 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6"
              style={{
                left: `${50 + stickUI.x * 30}%`,
                top: `${50 + stickUI.y * 30}%`,
                transform: 'translate(-50%, -50%)',
              }}
            />
          </div>
        ) : (
          <div className="grid w-24 grid-cols-3 gap-1 rounded-xl border border-[#00E5FF]/60 bg-[#070B19]/85 p-1.5 sm:w-30 sm:gap-1.5 sm:rounded-2xl sm:p-2 [@media(max-height:500px)]:w-22 [@media(max-height:500px)]:p-1">
            <div />
            <button
              type="button"
              onPointerDown={() => (playerRef.current.joyY = -1)}
              onPointerUp={() => (playerRef.current.joyY = 0)}
              onPointerLeave={() => (playerRef.current.joyY = 0)}
              onPointerCancel={() => (playerRef.current.joyY = 0)}
              className="flex h-6 items-center justify-center rounded-lg bg-[#17224A] text-[10px] font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629] sm:h-8 sm:rounded-xl sm:text-xs [@media(max-height:500px)]:h-6"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => (playerRef.current.joyX = -1)}
              onPointerUp={() => (playerRef.current.joyX = 0)}
              onPointerLeave={() => (playerRef.current.joyX = 0)}
              onPointerCancel={() => (playerRef.current.joyX = 0)}
              className="flex h-6 items-center justify-center rounded-lg bg-[#17224A] text-[10px] font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629] sm:h-8 sm:rounded-xl sm:text-xs [@media(max-height:500px)]:h-6"
            >
              ◀
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => (playerRef.current.joyX = 1)}
              onPointerUp={() => (playerRef.current.joyX = 0)}
              onPointerLeave={() => (playerRef.current.joyX = 0)}
              onPointerCancel={() => (playerRef.current.joyX = 0)}
              className="flex h-6 items-center justify-center rounded-lg bg-[#17224A] text-[10px] font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629] sm:h-8 sm:rounded-xl sm:text-xs [@media(max-height:500px)]:h-6"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => (playerRef.current.joyY = 1)}
              onPointerUp={() => (playerRef.current.joyY = 0)}
              onPointerLeave={() => (playerRef.current.joyY = 0)}
              onPointerCancel={() => (playerRef.current.joyY = 0)}
              className="flex h-6 items-center justify-center rounded-lg bg-[#17224A] text-[10px] font-bold text-[#00E5FF] active:bg-[#00E5FF] active:text-[#121629] sm:h-8 sm:rounded-xl sm:text-xs [@media(max-height:500px)]:h-6"
            >
              ▼
            </button>
            <div />
          </div>
        )}
      </div>

      {/* Bottom-Right Golden Circular SALTO EVA Button */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          triggerEvaJump();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerEvaJump();
          }
        }}
        className={`absolute bottom-[calc(0.65rem+var(--safe-bottom))] right-[calc(0.65rem+var(--safe-right))] z-20 flex h-14 w-14 flex-col items-center justify-center rounded-full shadow-2xl transition-all active:scale-95 sm:bottom-[calc(1rem+var(--safe-bottom))] sm:right-[calc(1rem+var(--safe-right))] sm:h-18 sm:w-18 [@media(max-height:500px)]:h-13 [@media(max-height:500px)]:w-13 ${
          motionUI.airborne
            ? 'border-2 border-[#FFB703] bg-[#070B19]/90 text-[#FFB703]'
            : 'bg-[#FFB703] text-[#121629]'
        }`}
      >
        <ArrowUp className="h-4 w-4 sm:h-6 sm:w-6" />
        <span className="font-mono text-[9px] font-bold tabular-nums sm:text-[11px]">
          {motionUI.airborne ? `${motionUI.altitudeM.toFixed(1)}m` : 'SALTO'}
        </span>
      </button>

      {/* Split-Layout Official NASA/ESA POI Modal (matching screenshot 07) */}
      {activePoi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4">
          <div
            className={`max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border-2 bg-[#0B1228] p-5 shadow-2xl ${
              activePoi.isHumanArtifact ? 'border-[#FFB703]' : 'border-[#2CEAA3]'
            }`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#394D8F]/50 pb-3">
              <div>
                {activePoi.isHumanArtifact && (
                  <p className="mb-1 inline-flex items-center gap-1.5 rounded-lg border border-[#FFB703]/60 bg-[#FFB703]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FFB703]">
                    <Bot className="h-3.5 w-3.5" />
                    <span>
                      MANUFATTO / MISSIONE UMANA
                      {activePoi.missionYear ? ` · ${activePoi.missionYear}` : ''}
                    </span>
                  </p>
                )}
                <h2 className="font-display text-xl font-bold text-[#F6F8FF] sm:text-2xl">
                  {activePoi.name}
                </h2>
                <p className="font-mono text-xs font-bold text-[#2CEAA3]">
                  CATEGORIA: {activePoi.poiType.toUpperCase()} · +{activePoi.xpValue ?? 100} XP
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePoi(null)}
                aria-label="Chiudi"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17224A] text-[#B7C3E8] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid gap-5 md:grid-cols-12">
              {activePoiPhoto && (
                <div className="overflow-hidden rounded-2xl border border-[#00E5FF]/60 bg-[#070B19] md:col-span-6">
                  <div className="relative">
                    {(activePoiPhoto.photoAsset || activePoiPhoto.imageUrl) && (
                      <img
                        src={assetUrl(activePoiPhoto.photoAsset || activePoiPhoto.imageUrl || '')}
                        alt={activePoiPhoto.title}
                        onError={(e) =>
                          handleAssetImageError(
                            e,
                            activePoiPhoto.photoAsset,
                            activePoiPhoto.imageUrl,
                          )
                        }
                        className="h-52 w-full object-cover"
                      />
                    )}
                    <div className="absolute left-2.5 top-2.5 rounded-xl bg-[#070B19]/85 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FFB703]">
                      {activePoiPhoto.mission} ({activePoiPhoto.agency})
                    </div>
                  </div>
                  <div className="p-3">
                    <p className="font-display text-sm font-bold text-[#F6F8FF]">
                      {activePoiPhoto.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#B7C3E8]">
                      Data: {activePoiPhoto.captureDate} · {activePoiPhoto.credit}
                    </p>
                    {(activePoiPhoto.catalogId || activePoiPhoto.license) && (
                      <p className="mt-1 font-mono text-[10px] text-[#2CEAA3]/90">
                        {activePoiPhoto.catalogId ? `ID: ${activePoiPhoto.catalogId}` : ''}
                        {activePoiPhoto.catalogId && activePoiPhoto.license ? ' · ' : ''}
                        {activePoiPhoto.license ?? ''}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-col justify-between gap-4 md:col-span-6">
                <div className="space-y-3">
                  <p className="text-sm leading-relaxed text-[#F6F8FF]">
                    {activePoi.description}
                  </p>
                  {activePoi.curiosityFact && (
                    <div className="rounded-2xl border border-[#FFB703]/75 bg-[#1B1506] p-3.5">
                      <p className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#FFB703]">
                        <Sparkles className="h-4 w-4" />
                        <span>LO SAPEVI? · CURIOSITÀ</span>
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#FEF3C7]">
                        {activePoi.curiosityFact}
                      </p>
                    </div>
                  )}
                  {activePoiPhoto && (
                    <>
                      <div className="rounded-2xl border border-[#2CEAA3]/70 bg-[#04231F] p-3.5">
                        <p className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#2CEAA3]">
                          <Info className="h-4 w-4" />
                          <span>SUGGERIMENTO DELLA MISSIONE:</span>
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#F6F8FF]">
                          {activePoiPhoto.scientificTip}
                        </p>
                      </div>
                      <p className="text-xs leading-relaxed text-[#B7C3E8]">
                        <span className="font-mono font-bold text-[#00E5FF]">
                          DOCUMENTAZIONE SCIENTIFICA:{' '}
                        </span>
                        {activePoiPhoto.caption}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActivePoi(null)}
                    className="min-h-[46px] rounded-2xl bg-[#2CEAA3] px-6 py-2.5 text-xs font-bold text-[#121629] hover:bg-[#49f0b2]"
                  >
                    CONTINUA ESPLORAZIONE
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collected Sample Modal */}
      {activeSample && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-3xl border-2 border-[#FFB703] bg-[#0B1228] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-[#FFB703]">
                  CAMPIONE {activeSample.rarity.toUpperCase()} · +{activeSample.xpValue} XP
                </p>
                <h2 className="mt-0.5 font-display text-xl font-bold text-[#F6F8FF]">
                  {activeSample.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSample(null)}
                aria-label="Chiudi"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17224A] text-[#B7C3E8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 rounded-2xl bg-[#17224A] p-3 font-mono text-xs text-[#00E5FF]">
              {activeSample.mineralClass} · Spettrometria: {activeSample.spectrometryFormula}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#B7C3E8]">
              {activeSample.scientificDiscovery}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveSample(null)}
                className="min-h-[44px] rounded-2xl bg-[#FFB703] px-5 py-2 text-xs font-bold text-[#121629]"
              >
                Archivia nel Laboratorio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Official NASA/ESA Photo Archive Modal */}
      {(showPhotoGallery || selectedPhoto) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border-2 border-[#00E5FF] bg-[#0B1228] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-[#394D8F]/60 pb-3">
              <div>
                <p className="font-mono text-xs font-bold text-[#00E5FF]">
                  ARCHIVIO FOTOGRAFICO UFFICIALE · {env.planetName}
                </p>
                <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
                  {selectedPhoto ? selectedPhoto.title : 'Scatti Reali dalle Sonde Spaziali'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPhoto(null);
                  setShowPhotoGallery(false);
                }}
                aria-label="Chiudi archivio foto"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17224A] text-[#B7C3E8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              {(selectedPhoto ? [selectedPhoto] : photos).map((photo) => (
                <article
                  key={photo.id}
                  className="overflow-hidden rounded-2xl border border-[#394D8F] bg-[#17224A]"
                >
                  {(photo.photoAsset || photo.imageUrl) && (
                    <div className="bg-[#070B19]">
                      <img
                        src={assetUrl(photo.photoAsset || photo.imageUrl || '')}
                        alt={photo.title}
                        onError={(e) =>
                          handleAssetImageError(e, photo.photoAsset, photo.imageUrl)
                        }
                        className="max-h-80 w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="space-y-2 p-4">
                    <p className="font-mono text-xs font-bold text-[#FFB703]">
                      {photo.mission} · {photo.agency} · {photo.captureDate}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#F6F8FF]">
                      {photo.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#B7C3E8]">{photo.caption}</p>
                    <p className="rounded-xl bg-[#04231F] p-3 text-xs leading-relaxed text-[#2CEAA3]">
                      Suggerimento della missione: {photo.scientificTip}
                    </p>
                    <p className="font-mono text-[11px] text-[#B7C3E8]/80">
                      Crediti: {photo.credit}
                      {photo.catalogId ? ` · ID: ${photo.catalogId}` : ''}
                    </p>
                    {photo.license && (
                      <p className="font-mono text-[10px] text-[#2CEAA3]/90">
                        Licenza: {photo.license}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
