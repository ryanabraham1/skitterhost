import { UNITS } from './data.js';
// Sensible default line-up, facing up the field: armour in front, throwers behind.
export function formation(counts, zone, jitter = 0) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0), [zx, zy, zw, zh] = zone, out = []; let y = zy + 4, last = 0;
  const order = ['pill', 'mantis', 'ant', 'strider', 'cicada', 'spider', 'bomb', 'firefly', 'wasp', 'snail'];
  for (const t of order) {
    let n = counts[t] || 0; if (!n) continue;
    const r = UNITS[t].r, sp = r * 2.12, wide = Math.floor(zw * (total > 700 ? .97 : .4 + .5 * Math.min(1, n / 200)) / sp), files = Math.min(wide, Math.max(12, Math.ceil(n / (total > 500 && r >= 8 ? 1 : 2))));
    y += last ? (last + r) * 1.02 : r; last = r;
    while (n > 0 && y < zy + zh) { const k = Math.min(files, n), x0 = zx + zw / 2 + jitter - (k - 1) * sp / 2; for (let i = 0; i < k; i++) out.push({ t, x: Math.max(zx + 6, Math.min(zx + zw - 6, x0 + i * sp)), y, s: 0 }); n -= k; if (n > 0) y += sp; }
  }
  return out;
}
