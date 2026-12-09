/**
 * Genera le icone PNG (favicon 32x32, PWA 192/512, Android maskable 512 con safe-zone,
 * e iOS apple-touch-icon 180x180) ispirate all'icona ufficiale AstroViaggio
 * (pianeta dorato con anello ciano, mini razzo orbitante e stella scintillante)
 * senza dipendenze esterne.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

function createPng(size, drawPixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = drawPixel(x, y, size);
      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blend(dst, src, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(dst[0] * (1 - a) + src[0] * a),
    Math.round(dst[1] * (1 - a) + src[1] * a),
    Math.round(dst[2] * (1 - a) + src[2] * a),
    255,
  ];
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = px - ax;
  const v2y = py - ay;
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
  return u >= 0 && v >= 0 && u + v <= 1;
}

function sampleAstroIcon(nx, ny) {
  // 1. Deep space diagonal gradient (#0B1026 -> #1E2B5E)
  const t = Math.max(0, Math.min(1, (nx + ny + 2) / 4));
  let col = [
    Math.round(11 + (30 - 11) * t),
    Math.round(16 + (43 - 16) * t),
    Math.round(38 + (94 - 38) * t),
    255,
  ];

  // Subtle cosmic corner stars
  const stars = [
    [-0.58, -0.52, 0.032],
    [0.58, -0.58, 0.036],
    [-0.55, 0.56, 0.028],
    [0.58, 0.52, 0.032],
  ];
  for (const [sx, sy, sr] of stars) {
    const d = Math.hypot(nx - sx, ny - sy);
    if (d < sr) {
      col = blend(col, [255, 255, 255], 0.65 * (1 - d / sr));
    }
  }

  // Tilted ring coordinates (tilted upward-right like official icon)
  const angle = 0.26;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const rx = nx * cosA - ny * sinA;
  const ry = nx * sinA + ny * cosA;
  const ringDist = Math.hypot(rx / 0.72, ry / 0.23);
  const onRing = Math.abs(ringDist - 1.0) <= 0.14;
  const isBackRing = onRing && ry < 0;
  const isFrontRing = onRing && ry >= 0;

  // 2. Back half of cyan ring (#00E5FF)
  if (isBackRing) {
    col = [0, 229, 255, 255];
  }

  // 3. Golden Planet sphere (#FFB703, crescent shade #FB8500, band #FFD166)
  const pr = 0.41;
  const pd = Math.hypot(nx, ny);
  if (pd <= pr) {
    col = [255, 183, 3, 255];
    // Warm sunlit stripe across equator
    const bandY = ny + 0.04 * Math.cos(nx * 3.5);
    if (bandY >= -0.09 && bandY <= 0.02) {
      col = [255, 209, 102, 255];
    }
    // Right-side shading crescent
    const shadeDist = Math.hypot(nx + 0.15, ny + 0.03);
    if (shadeDist > pr * 0.93 && nx > -0.01) {
      col = [251, 133, 0, 255];
    }
    // Crisp soft highlight top-left
    const hl = Math.hypot(nx + 0.16, ny + 0.16);
    if (hl < 0.16) {
      col = blend(col, [255, 248, 214], 0.35 * (1 - hl / 0.16));
    }
  }

  // 4. Front half of planetary ring (#48CAE4)
  if (isFrontRing) {
    col = [72, 202, 228, 255];
  }

  // 5. Mini orbiting rocket top-right (#FF4D8D nose + #FFFFFF body)
  if (pointInTriangle(nx, ny, 0.34, -0.52, 0.62, -0.68, 0.48, -0.40)) {
    col = [255, 77, 141, 255];
  }
  if (pointInTriangle(nx, ny, 0.23, -0.41, 0.49, -0.54, 0.36, -0.29)) {
    col = [255, 255, 255, 255];
  }

  // 6. Sharp 4-point cosmic sparkle star top-left (#FFF3B0)
  const stx = Math.abs(nx + 0.50);
  const sty = Math.abs(ny + 0.46);
  if (Math.sqrt(stx) + Math.sqrt(sty) < Math.sqrt(0.165)) {
    col = [255, 243, 176, 255];
  }

  return col;
}

function renderIconPixel(x, y, size, { maskable = false, rounded = false } = {}) {
  // 2x2 supersampling for crisp anti-aliased edges
  const scale = maskable ? 1.24 : 1.0;
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;

  const offsets = [0.25, 0.75];
  for (const oy of offsets) {
    for (const ox of offsets) {
      const ux = (x + ox) / size;
      const uy = (y + oy) / size;

      // Optional rounded corners for favicon-32x32
      let inside = true;
      if (rounded) {
        const rad = 0.24;
        const cx = Math.max(rad, Math.min(1 - rad, ux));
        const cy = Math.max(rad, Math.min(1 - rad, uy));
        if (Math.hypot(ux - cx, uy - cy) > rad) {
          inside = false;
        }
      }

      if (inside) {
        const nx = (ux * 2 - 1) * scale;
        const ny = (uy * 2 - 1) * scale;
        const [sr, sg, sb, sa] = sampleAstroIcon(nx, ny);
        r += sr;
        g += sg;
        b += sb;
        a += sa;
      }
    }
  }

  const alpha = Math.round(a / 4);
  if (alpha === 0) return [0, 0, 0, 0];
  const samples = a / 255;
  return [
    Math.round(r / samples),
    Math.round(g / samples),
    Math.round(b / samples),
    alpha,
  ];
}

const specs = [
  { file: 'favicon-32x32.png', size: 32, maskable: false, rounded: true },
  { file: 'apple-touch-icon.png', size: 180, maskable: false, rounded: false },
  { file: 'pwa-192x192.png', size: 192, maskable: false, rounded: false },
  { file: 'pwa-512x512.png', size: 512, maskable: false, rounded: false },
  { file: 'pwa-maskable-512x512.png', size: 512, maskable: true, rounded: false },
];

for (const spec of specs) {
  const png = createPng(spec.size, (x, y, s) =>
    renderIconPixel(x, y, s, { maskable: spec.maskable, rounded: spec.rounded })
  );
  const outPath = path.join(PUBLIC_DIR, spec.file);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${spec.file} (${spec.size}x${spec.size}, maskable=${spec.maskable})`);
}
