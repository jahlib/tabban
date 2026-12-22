import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}

function crc32(buffer) {
  let c = -1;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const clamp01 = (value) => Math.min(Math.max(value, 0), 1);
const hex = (value) => [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16));
const lerp = (a, b, t) => a + (b - a) * t;

function roundedRectDistance(px, py, cx, cy, half, radius) {
  const qx = Math.abs(px - cx) - (half - radius);
  const qy = Math.abs(py - cy) - (half - radius);
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius;
}

function over(target, color, alpha) {
  const srcAlpha = alpha;
  const outAlpha = srcAlpha + target[3] * (1 - srcAlpha);
  for (let i = 0; i < 3; i++) {
    target[i] = outAlpha ? (color[i] * srcAlpha + target[i] * target[3] * (1 - srcAlpha)) / outAlpha : 0;
  }
  target[3] = outAlpha;
}

function renderIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const fill = hex('#8e98a8');
  const tiles = [
    [0.29, 0.32, false],
    [0.71, 0.29, true],
    [0.29, 0.71, false],
    [0.71, 0.71, false],
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const color = [0, 0, 0, 0];

      for (const [tx, ty, rotated] of tiles) {
        const cx = size * tx;
        const cy = size * ty;
        let lx = px;
        let ly = py;
        if (rotated) {
          const dx = px - cx;
          const dy = py - cy;
          const s = Math.SQRT1_2;
          lx = cx + (dx + dy) * s;
          ly = cy + (-dx + dy) * s;
        }
        const half = rotated ? size * 0.145 : size * 0.165;
        const radius = size * 0.055;
        const distance = roundedRectDistance(lx, ly, cx, cy, half, radius);
        over(color, fill, clamp01(0.5 - distance));
      }

      const offset = (y * size + x) * 4;
      for (let i = 0; i < 3; i++) pixels[offset + i] = Math.round(color[i]);
      pixels[offset + 3] = Math.round(color[3] * 255);
    }
  }
  return pixels;
}

mkdirSync(join(root, 'icons'), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const file = join(root, 'icons', `icon${size}.png`);
  writeFileSync(file, encodePng(size, size, renderIcon(size)));
  console.log('wrote', file);
}
