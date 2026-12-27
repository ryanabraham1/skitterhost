import { UNITS } from './data.js';
// Sensible default line-up: armour in front, throwers behind.
export function formation(counts, zone, solidTest, jitter = 0) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0), [zx, zy, zw, zh] = zone, out = []; let x = zx + zw - 4, last = 0;
  const order = ['pill', 'mantis', 'ant', 'strider', 'cicada', 'spider', 'bomb', 'firefly', 'wasp', 'snail'];
  for (const t of order) { let n = counts[t] || 0; const sp = UNITS[t].r * 2.12, rows = Math.floor(zh * (total > 700 ? .97 : .55 + .4 * Math.min(1, n / 200)) / sp); if (n) { x -= last ? (last + UNITS[t].r) * 1.02 : UNITS[t].r; last = UNITS[t].r; } while (n > 0 && x > zx) { const k = Math.min(rows, n), y0 = zy + zh / 2 + jitter - (k - 1) * sp / 2; for (let i = 0; i < k; i++) out.push({ t, x, y: Math.max(zy + 6, Math.min(zy + zh - 6, y0 + i * sp)), s: 0 }); n -= k; if (n > 0) x -= sp; } }
  return out;
}
