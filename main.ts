// news-image-20261205 — "Sum up 5 December's world news in one image".
// A code-drawn front page: 14 real stories from Saturday 5 December 2026
// across 7 regions, drawn with Node 22 stdlib only (own PNG encoder + a
// small embedded 5x7 bitmap font). No network, no randomness, no Date:
// two runs write byte-identical output.
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Writes entry.png (1024x1024, under 1 MiB) to MAKEFUN_OUTPUT_DIR or /output.

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------------------------------------------------------------- canvas --

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 229];
const NAVY: RGB = [20, 33, 61];
const GOLD: RGB = [201, 162, 39];
const RED: RGB = [180, 35, 24];
const INK: RGB = [26, 26, 26];
const WHITE: RGB = [255, 255, 255];
const MUTED: RGB = [90, 86, 76];

function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
    }
  }
}

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) setPixel(cx + x, cy + y, c);
    }
  }
}

function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = x * x + y * y;
      if (d <= r * r && d >= (r - t) * (r - t)) setPixel(cx + x, cy + y, c);
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let s = 0; s <= steps; s++) {
    setPixel(Math.round(x0 + (dx * s) / steps), Math.round(y0 + (dy * s) / steps), c);
  }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let s = 0; s <= steps; s++) {
    const cx = Math.round(x0 + (dx * s) / steps);
    const cy = Math.round(y0 + (dy * s) / steps);
    for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) setPixel(cx + a, cy + b, c);
  }
}

function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number =>
    (cx - bx) * (ay - by) - (ax - bx) * (cy - by);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d0 = d(x0, y0, x1, y1, x, y);
      const d1 = d(x1, y1, x2, y2, x, y);
      const d2 = d(x2, y2, x0, y0, x, y);
      if (!((d0 < 0 || d1 < 0 || d2 < 0) && (d0 > 0 || d1 > 0 || d2 > 0))) setPixel(x, y, c);
    }
  }
}

// ------------------------------------------------------------------- font --
// 5x7 bitmap font. Each glyph is 7 rows; bit 4 is the leftmost pixel.

const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31], '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8], "'": [4, 4, 8, 0, 0, 0, 0],
  '-': [0, 0, 0, 14, 0, 0, 0], ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8], '/': [1, 2, 2, 4, 8, 8, 16],
  '%': [25, 26, 2, 4, 8, 11, 19], '$': [4, 15, 20, 14, 5, 30, 4],
  '&': [12, 18, 20, 8, 21, 18, 13], '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8], '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4], '+': [0, 4, 4, 31, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0], '"': [10, 10, 0, 0, 0, 0, 0],
  '#': [10, 10, 31, 10, 31, 10, 10], '*': [0, 21, 14, 31, 14, 21, 0],
  '<': [2, 4, 8, 16, 8, 4, 2], '>': [8, 4, 2, 1, 2, 4, 8],
  '@': [14, 17, 23, 21, 22, 16, 14], _: [0, 0, 0, 0, 0, 0, 31],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT['?']!;
    for (let r = 0; r < 7; r++) {
      const row = g[r]!;
      for (let col = 0; col < 5; col++) {
        if (row & (1 << (4 - col))) rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

/** Greedy word wrap: lines of at most maxChars characters. */
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur === '' ? w : cur + ' ' + w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ------------------------------------------------------------------ icons --
// Small pictograms drawn in a 44x44 box at (x, y), in colour c.

function icon(kind: string, x: number, y: number, c: RGB): void {
  const cx = x + 22;
  const cy = y + 22;
  switch (kind) {
    case 'plane': // jet seen from above
      triangle(x + 40, cy, x + 12, y + 8, x + 12, y + 36, c);
      rect(x + 2, cy - 3, 14, 6, c);
      triangle(x + 14, y + 10, x + 26, y + 16, x + 14, y + 18, c);
      triangle(x + 14, y + 26, x + 26, y + 28, x + 14, y + 34, c);
      break;
    case 'gavel':
      thickLine(x + 8, y + 10, x + 34, y + 36, 4, c);
      thickLine(x + 6, y + 30, x + 20, y + 16, 6, c);
      rect(x + 4, y + 38, 36, 3, c);
      break;
    case 'pin':
      circle(cx, y + 14, 11, c);
      circle(cx, y + 14, 5, PAPER);
      triangle(cx - 9, y + 20, cx + 9, y + 20, cx, y + 40, c);
      break;
    case 'flag':
      rect(x + 8, y + 4, 3, 36, c);
      triangle(x + 11, y + 4, x + 38, y + 12, x + 11, y + 20, c);
      break;
    case 'rain':
      circle(x + 14, y + 14, 8, c);
      circle(x + 26, y + 12, 10, c);
      rect(x + 10, y + 14, 24, 8, c);
      thickLine(x + 12, y + 28, x + 10, y + 38, 2, c);
      thickLine(x + 22, y + 28, x + 20, y + 38, 2, c);
      thickLine(x + 32, y + 28, x + 30, y + 38, 2, c);
      break;
    case 'wheat':
      thickLine(cx, y + 6, cx, y + 40, 3, c);
      line(x + 10, y + 12, cx, y + 18, c);
      line(x + 34, y + 12, cx, y + 18, c);
      line(x + 10, y + 22, cx, y + 28, c);
      line(x + 34, y + 22, cx, y + 28, c);
      break;
    case 'sun':
      circle(cx, cy, 10, c);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        line(Math.round(cx + Math.cos(a) * 14), Math.round(cy + Math.sin(a) * 14),
          Math.round(cx + Math.cos(a) * 20), Math.round(cy + Math.sin(a) * 20), c);
      }
      break;
    case 'coin':
      circle(cx, cy, 17, c);
      drawText('B', x + 13, y + 12, 3, PAPER);
      break;
    case 'scales':
      thickLine(cx, y + 6, cx, y + 38, 3, c);
      thickLine(x + 8, y + 10, x + 36, y + 10, 3, c);
      line(x + 10, y + 10, x + 6, y + 24, c);
      line(x + 10, y + 10, x + 14, y + 24, c);
      line(x + 34, y + 10, x + 30, y + 24, c);
      line(x + 34, y + 10, x + 38, y + 24, c);
      triangle(x + 4, y + 24, x + 16, y + 24, x + 10, y + 30, c);
      triangle(x + 28, y + 24, x + 40, y + 24, x + 34, y + 30, c);
      rect(x + 6, y + 38, 32, 3, c);
      break;
    case 'satellite':
      rect(x + 16, y + 16, 12, 12, c);
      rect(x + 2, y + 18, 10, 8, c);
      rect(x + 32, y + 18, 10, 8, c);
      line(x + 28, y + 16, x + 38, y + 6, c);
      circle(x + 39, y + 5, 2, c);
      break;
    case 'atom':
      circle(cx, cy, 5, c);
      ring(cx, cy, 15, 2, c);
      line(x + 8, y + 8, x + 36, y + 36, c);
      line(x + 36, y + 8, x + 8, y + 36, c);
      break;
    case 'dome':
      circle(cx, y + 26, 15, c);
      rect(x + 7, y + 26, 30, 4, c);
      rect(x + 7, y + 30, 30, 8, c);
      rect(x + 10, y + 32, 3, 6, INK);
      rect(x + 20, y + 32, 3, 6, INK);
      rect(x + 30, y + 32, 3, 6, INK);
      break;
    case 'chip':
      rect(x + 12, y + 12, 20, 20, c);
      rect(x + 17, y + 17, 10, 10, PAPER);
      for (let k = 0; k < 3; k++) {
        rect(x + 14 + k * 7, y + 4, 3, 8, c);
        rect(x + 14 + k * 7, y + 32, 3, 8, c);
        rect(x + 4, y + 14 + k * 7, 8, 3, c);
        rect(x + 32, y + 14 + k * 7, 8, 3, c);
      }
      break;
    default:
      circle(cx, cy, 12, c);
  }
}

// ---------------------------------------------------------------- stories --

interface Story {
  tag: string;
  color: RGB;
  icon: string;
  head: string;
  sub?: string;
}

// 14 real stories from Saturday 5 December 2026, across 7 regions.
const HERO: Story[] = [
  {
    tag: 'LATIN AMERICA',
    color: RED,
    icon: 'plane',
    head: 'CUBA CONDEMNS AIRSPACE VIOLATION OVER HAVANA',
    sub: 'Military jet flew over Havana',
  },
  {
    tag: 'EUROPE',
    color: NAVY,
    icon: 'flag',
    head: 'GERMANY SUMMONS RUSSIA ENVOY AS KYIV IS HIT',
    sub: 'Missiles strike Kyiv; envoy summoned',
  },
];

const GRID: Story[] = [
  { tag: 'NORTH AMERICA', color: NAVY, icon: 'gavel', head: 'BOLTON JAILED 6 MONTHS OVER CLASSIFIED FILES' },
  { tag: 'ASIA-PACIFIC', color: RED, icon: 'pin', head: 'PAPUA UNREST DEATH TOLL RISES TO 62' },
  { tag: 'ASIA-PACIFIC', color: RED, icon: 'flag', head: 'KIM ENDS FIRST STATE VISIT TO CHINA' },
  { tag: 'MIDDLE EAST', color: NAVY, icon: 'rain', head: 'WINTER RAINS FLOOD GAZA CAMPS' },
  { tag: 'AFRICA', color: RED, icon: 'wheat', head: 'UN SEEKS $2.8BN AS FAMINE HITS HORN OF AFRICA' },
  { tag: 'GLOBAL', color: NAVY, icon: 'sun', head: 'EL NINO TO LAST INTO 2027, WMO WARNS' },
  { tag: 'GLOBAL', color: NAVY, icon: 'coin', head: 'BITCOIN FALLS BELOW $50,000' },
  { tag: 'NORTH AMERICA', color: NAVY, icon: 'scales', head: 'FORT HOOD GUNMAN EXECUTION TO GO AHEAD' },
  { tag: 'ASIA-PACIFIC', color: RED, icon: 'satellite', head: 'CHINA FIRES SPACE WEAPON AT MISSILE IN TEST' },
  { tag: 'EUROPE', color: NAVY, icon: 'atom', head: 'BLAST KILLS 5 AT RUSSIAN NUCLEAR SITE' },
  { tag: 'ASIA-PACIFIC', color: RED, icon: 'dome', head: "INDIA PASSES 33% WOMEN'S QUOTA" },
  { tag: 'NORTH AMERICA', color: NAVY, icon: 'chip', head: 'TRUMP BACKS NVIDIA CHIEF AS AI STOCKS SLIDE' },
];

// ------------------------------------------------------------------ draw --

fill(PAPER);

// Masthead.
rect(0, 0, W, 128, NAVY);
drawTextCentered('SATURDAY 5 DECEMBER 2026', W / 2, 20, 5, WHITE);
drawTextCentered('THE WORLD IN ONE DAY', W / 2, 72, 3, GOLD);
rect(0, 122, W, 4, GOLD);
rect(0, 128, W, 4, PAPER);

// Hero row: the two lead stories.
const HERO_Y = 144;
const HERO_H = 176;
HERO.forEach((s, i) => {
  const x = 16 + i * 504;
  rect(x, HERO_Y, 496, HERO_H, WHITE);
  rect(x, HERO_Y, 496, 6, s.color);
  rect(x, HERO_Y, 6, HERO_H, s.color);
  drawText(s.tag, x + 20, HERO_Y + 18, 2, s.color);
  icon(s.icon, x + 496 - 62, HERO_Y + 14, s.color);
  const lines = wrap(s.head, 19);
  lines.slice(0, 3).forEach((ln, j) => drawText(ln, x + 20, HERO_Y + 44 + j * 28, 4, INK));
  if (s.sub) drawText(s.sub, x + 20, HERO_Y + 44 + 3 * 28 + 6, 2, MUTED);
});

// Grid: 12 more stories, 3 columns x 4 rows.
const GRID_Y = 336;
const COL_W = 326;
const COL_GAP = 12;
const ROW_H = 146;
const ROW_GAP = 10;
GRID.forEach((s, i) => {
  const col = i % 3;
  const row = Math.floor(i / 3);
  const x = 14 + col * (COL_W + COL_GAP);
  const y = GRID_Y + row * (ROW_H + ROW_GAP);
  rect(x, y, COL_W, ROW_H, WHITE);
  rect(x, y, COL_W, 5, s.color);
  drawText(s.tag, x + 14, y + 14, 2, s.color);
  icon(s.icon, x + COL_W - 56, y + 10, s.color);
  const lines = wrap(s.head, 14);
  lines.slice(0, 4).forEach((ln, j) => drawText(ln, x + 14, y + 38 + j * 24, 3, INK));
});

// Footer: story and region counts.
rect(0, 962, W, 62, NAVY);
rect(0, 962, W, 4, GOLD);
drawTextCentered('14 STORIES - 7 REGIONS - SATURDAY 5 DECEMBER 2026', W / 2, 982, 3, WHITE);

// ------------------------------------------------------------------- png --

const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE.push(c >>> 0);
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const png = encodePng();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), png);

// Gate self-check (same limits as the competition gate): warn on stderr.
const problems: string[] = [];
if (png.length > 1048576) problems.push(`picture cap: entry.png is ${png.length} bytes (max 1048576)`);
if (W > 1024 || H > 1024) problems.push(`picture cap: entry.png is ${W}x${H} pixels (max 1024x1024)`);
for (const p of problems) console.error(p);
console.error(`wrote entry.png: ${png.length} bytes, ${W}x${H}, 14 stories, 7 regions`);
