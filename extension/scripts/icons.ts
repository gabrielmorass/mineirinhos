// Gera os ícones da extensão (escudo com visto) em static/icons/ e os da página instalável (PWA) em web/icons/.
// Uso: npm run icons. Só usa o Node: desenha em memória e grava PNG.
import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

const SIZES = [16, 32, 48, 128] as const;
const SHIELD = [0x1f, 0x3a, 0x5f]; // azul-marinho: neutro, o selo colorido vai por cima
const CHECK = [0xff, 0xff, 0xff];
const SAMPLES = 4; // 4x4 amostras por pixel para suavizar as bordas

/** Escudo em coordenadas 0..1: laterais retas e base arredondada até a ponta. */
function insideShield(x: number, y: number): boolean {
  const top = 0.08;
  const shoulder = 0.52;
  const bottom = 0.94;
  if (y < top || y > bottom) return false;
  let half = 0.4;
  if (y > shoulder) {
    const t = (y - shoulder) / (bottom - shoulder);
    half *= Math.pow(Math.max(0, 1 - t), 0.6);
  }
  // cantos de cima levemente arredondados
  const r = 0.08;
  const dx = Math.abs(x - 0.5) - (half - r);
  const dy = top + r - y;
  if (dx > 0 && dy > 0) return dx * dx + dy * dy <= r * r;
  return Math.abs(x - 0.5) <= half;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/** Visto: mais grosso nos tamanhos pequenos para continuar legível. */
function insideCheck(x: number, y: number, size: number): boolean {
  const thickness = size <= 16 ? 0.075 : size <= 32 ? 0.062 : 0.052;
  const d = Math.min(distToSegment(x, y, 0.3, 0.5, 0.45, 0.65), distToSegment(x, y, 0.45, 0.65, 0.71, 0.36));
  return d <= thickness;
}

/**
 * `escala` < 1 encolhe o escudo no centro; `fundo` pinta o resto do quadrado.
 * O ícone "maskable" do Android é recortado em círculo ou gota: o escudo precisa caber na zona segura (80% do centro).
 */
function render(size: number, escala = 1, fundo?: readonly number[]): Buffer {
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let shield = 0;
      let check = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x0 = (px + (sx + 0.5) / SAMPLES) / size;
          const y0 = (py + (sy + 0.5) / SAMPLES) / size;
          const x = escala === 1 ? x0 : (x0 - 0.5) / escala + 0.5;
          const y = escala === 1 ? y0 : (y0 - 0.5) / escala + 0.5;
          if (!insideShield(x, y)) continue;
          shield++;
          if (insideCheck(x, y, size)) check++;
        }
      }
      const n = SAMPLES * SAMPLES;
      const i = (py * size + px) * 4;
      const c = shield ? check / shield : 0;
      const a = shield / n;
      for (let k = 0; k < 3; k++) {
        const cor = (SHIELD[k] ?? 0) * (1 - c) + (CHECK[k] ?? 0) * c;
        rgba[i + k] = Math.round(fundo ? cor * a + (fundo[k] ?? 0) * (1 - a) : cor);
      }
      rgba[i + 3] = fundo ? 255 : Math.round((255 * shield) / n);
    }
  }
  return encodePng(size, rgba);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size: number, rgba: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = new URL('../static/icons/', import.meta.url);
await mkdir(outDir, { recursive: true });
for (const size of SIZES) {
  await writeFile(new URL(`icon-${size}.png`, outDir), render(size));
  console.log(`static/icons/icon-${size}.png`);
}

// Página instalável (PWA): 192 e 512 px, e a versão "maskable" (fundo cheio, escudo na zona segura).
const webDir = new URL('../web/icons/', import.meta.url);
await mkdir(webDir, { recursive: true });
const FUNDO = [0xf6, 0xf8, 0xfa];
for (const size of [192, 512]) {
  await writeFile(new URL(`icon-${size}.png`, webDir), render(size));
  await writeFile(new URL(`maskable-${size}.png`, webDir), render(size, 0.7, FUNDO));
  console.log(`web/icons/icon-${size}.png, web/icons/maskable-${size}.png`);
}
