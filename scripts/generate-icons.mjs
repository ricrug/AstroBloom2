/**
 * Genera le icone PNG conformi agli standard PWA, Android (any + maskable con safe-zone 15%)
 * e iOS Safari (apple-touch-icon 180x180) senza dipendenze esterne.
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
    raw[rowStart] = 0; // filter type 0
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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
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

function renderIconPixel(x, y, size, { maskable = false } = {}) {
  // Normalized coordinates [-1, 1]
  const scale = maskable ? 1.32 : 1.0; // ~15% safe zone padding on maskable
  const nx = ((x + 0.5) / size * 2 - 1) * scale;
  const ny = ((y + 0.5) / size * 2 - 1) * scale;

  const bg = [15, 23, 42, 255]; // #0f172a
  const accent = [59, 130, 246, 255]; // #3b82f6
  const fg = [248, 250, 252, 255]; // #f8fafc

  // Outer rounded frame stroke
  const frameOuter = 0.62;
  const frameInner = 0.50;
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const inOuterBox = ax <= frameOuter && ay <= frameOuter;
  const inInnerBox = ax <= frameInner && ay <= frameInner;

  if (inOuterBox && !inInnerBox) {
    return accent;
  }

  // Stylized geometric "F" inside inner box
  const inStem = nx >= -0.26 && nx <= -0.10 && ny >= -0.28 && ny <= 0.28;
  const inTopBar = nx >= -0.26 && nx <= 0.24 && ny >= -0.28 && ny <= -0.14;
  const inMidBar = nx >= -0.26 && nx <= 0.14 && ny >= -0.04 && ny <= 0.09;
  if (inStem || inTopBar || inMidBar) {
    return fg;
  }

  // Accent node dot bottom-right inside frame
  const dx = nx - 0.18;
  const dy = ny - 0.19;
  if (dx * dx + dy * dy <= 0.095 * 0.095) {
    return accent;
  }

  return bg;
}

const specs = [
  { file: 'apple-touch-icon.png', size: 180, maskable: false },
  { file: 'pwa-192x192.png', size: 192, maskable: false },
  { file: 'pwa-512x512.png', size: 512, maskable: false },
  { file: 'pwa-maskable-512x512.png', size: 512, maskable: true },
];

for (const spec of specs) {
  const png = createPng(spec.size, (x, y, s) =>
    renderIconPixel(x, y, s, { maskable: spec.maskable }),
  );
  const outPath = path.join(PUBLIC_DIR, spec.file);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${spec.file} (${spec.size}x${spec.size}, maskable=${spec.maskable})`);
}
