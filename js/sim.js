// Deterministic-ish battle simulation. No DOM; runs in the browser and in node for balancing.
import { UNITS, W, H } from './data.js';
export const DT = 1 / 30;
const T = { none: 0, water: 1, grass: 2, mud: 3, solid: 4, deep: 5 }, TC = 10, TW = W / TC, TH = H / TC, FC = 20, FW = W / FC, FH = H / FC, GC = 32, GW = Math.ceil(W / GC), GH = Math.ceil(H / GC);

export function inShape(s, x, y, pad = 0) {
  if (s.path) { const rr = (s.w / 2 + pad) ** 2; for (let i = 1; i < s.path.length; i++) { const [ax, ay] = s.path[i - 1], [bx, by] = s.path[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); if ((x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2 < rr) return true; } return false; }
  if (s.h) return x > s.x - pad && x < s.x + s.w + pad && y > s.y - pad && y < s.y + s.h + pad;
  return (x - s.x) ** 2 + (y - s.y) ** 2 < (s.r + pad) ** 2;
}
export function rasterize(terrain) {
  const a = new Uint8Array(TW * TH);
  for (const pass of [['mud'], ['grass'], ['ford'], ['water'], ['stone', 'wood']]) for (const s of terrain) if (pass.includes(s.k)) {
    const v = s.k === 'stone' || s.k === 'wood' ? T.solid : s.k === 'water' ? T.deep : s.k === 'ford' ? T.water : T[s.k], pad = v > 3 ? 4 : 0; // keep boots off the very edge
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) if (inShape(s, i * TC + 5, j * TC + 5, pad)) a[j * TW + i] = v;
  }
  return a;
}
const HALF = 1.5707963;
export class Sim {
  constructor({ terrain = [], army = [], enemies = [], mods, orders = [], power = 1, limit = 240 }) {
    this.ter = rasterize(terrain); this.mods = mods; this.units = []; this.projs = []; this.zones = []; this.events = []; this.time = 0; this.over = 0; this.power = power; this.limit = limit;
    this.kills = 0; this.gold = 0; this.counts = [0, 0]; this.start = [0, 0]; this.bosses = []; this.head = new Int32Array(GW * GH); this.tick = 0; this.fallen = {}; this.dealt = [{}, {}];
    this.orders = Array.from({ length: 8 }, (_, i) => i).map(i => ({ mode: 'charge', delay: 0, path: [], ...(orders[i] || {}) }));
    this.flow = [0, 1, 2, 3].map(() => new Int16Array(FW * FH)); this.dist = [0, 1, 2, 3].map(() => new Float32Array(FW * FH)); this.costs = [this.costMap(0), this.costMap(1)]; this.riders = [0, 0];
    for (const a of army) this.add(a.t, 0, a.x, a.y, a.s || 0);
    for (const e of enemies) this.add(e.t, 1, e.x, e.y, 0, e.o || 0);
    this.start = [...this.counts]; for (const t of [0, 1]) { this.solve(t); if (this.riders[t]) this.solve(t, 1); } for (let i = 0; i < 8; i++) this.planOrder(i);
  }
  add(t, team, x, y, s = 0, o = 0) {
    const b = UNITS[t], m = team === 0 && this.mods ? this.mods.stat[t] : {}, p = team ? this.power : 1;
    const v = k => (b[k] || 0) * (m[k] || 1);
    const hp = v('hp') * p * 1.4;
    const u = { id: this.units.length, t, b, team, x, y, px: x, py: y, a: team ? HALF : -HALF, pa: team ? HALF : -HALF, hp, max: hp, dmg: v('dmg') * p, cdm: v('cd'), cd: Math.random() * .4, range: v('range'), speed: v('speed'), r: b.r, splash: v('splash'), cleave: v('cleave'), charge: b.charge ? b.charge * (m.charge || 1) : 0, heal: v('heal'), aura: v('aura'), mass: b.r * b.r * (b.boss ? 8 : 1), s, o, wake: o > 1 ? o : o === 1 ? 25 : 0, guard: o === 1, tgt: null, dead: false, slow: 0, slowAmt: 1, vuln: 0, poison: 0, song: 0, dirge: 0, glow: 0, first: true, ready: true, run: 0, step: Math.random() * 9, hit: 0, lunge: 0, wp: 0, near: 0, next: -1, spawnT: 5, tongueT: 3, still: 0 };
    this.units.push(u); this.counts[team]++; if (b.boss) this.bosses.push(u); if (b.skate) this.riders[team] = 1; return u;
  }
  terAt(x, y) { const i = x / TC | 0, j = y / TC | 0; return i < 0 || j < 0 || i >= TW || j >= TH ? T.solid : this.ter[j * TW + i]; }
  // Deep water stops everyone except riders; stone and walls stop everyone. Gliders ignore all of it.
  stops(u, x, y) { const k = this.terAt(x, y); return k === 4 || k === 5 && !u.b.skate; }
  // Dijkstra-lite from all enemies of `team`, giving each cell the neighbour to walk to. Riders get their own map, since they can cross lakes.
  solve(team, ride = 0) {
    const n = FW * FH, d = this.dist[team + ride * 2].fill(1e9), f = this.flow[team + ride * 2].fill(-1), cost = this.costs[ride], seed = [];
    for (const all of [0, 1]) { if (seed.length) break; for (const u of this.units) if (!u.dead && u.team !== team) { const c = Math.min(FH - 1, u.y / FC | 0) * FW + Math.min(FW - 1, u.x / FC | 0); if (d[c] && (all || cost[c] > 0)) { d[c] = 0; seed.push(c); } } }
    this.spread(seed, d, f, cost);
  }
  spread(seed, d, f, cost) {
    const buckets = [seed];
    for (let b = 0; b < buckets.length; b++) { const q = buckets[b]; if (!q) continue; for (let k = 0; k < q.length; k++) { const c = q[k]; if ((d[c] * 2 | 0) < b) continue; const i = c % FW, j = c / FW | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= FW || y >= FH) continue; const e = y * FW + x, w = cost[e]; if (w < 0) continue; if (di && dj && (cost[j * FW + x] < 0 || cost[y * FW + i] < 0)) continue;
        const nd = d[c] + w * (di && dj ? 1.414 : 1); if (nd < d[e] - 1e-4) { d[e] = nd; f[e] = c; const z = nd * 2 | 0; (buckets[z] ||= []).push(e); } } } }
  }
  costMap(ride) {
    const m = new Float32Array(FW * FH);
    for (let c = 0; c < m.length; c++) { const i = c % FW, j = c / FW | 0; let v = 1; for (const [a, b] of [[4, 4], [15, 4], [4, 15], [15, 15]]) { const k = this.terAt(i * FC + a, j * FC + b); if (k === 4 || k === 5 && !ride) { v = -1; break; } if (k === 1 && !ride) v += .5; else if (k === 3) v += .3; } m[c] = v; }
    return m;
  }
  // Nearest open cell to a point, or -1.
  openCell(x, y, cost) { let best = -1, bd = 1e9; const ci = Math.min(FW - 1, Math.max(0, x / FC | 0)), cj = Math.min(FH - 1, Math.max(0, y / FC | 0)); for (let r = 0; r < 14 && best < 0; r++) for (let j = Math.max(0, cj - r); j <= Math.min(FH - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(FW - 1, ci + r); i++) if (cost[j * FW + i] > 0) { const q = (i * FC + 10 - x) ** 2 + (j * FC + 10 - y) ** 2; if (q < bd) { bd = q; best = j * FW + i; } } return best; }
  // A drawn route bends around anything in its way.
  plan(from, path, ride) {
    const cost = this.costs[ride], out = [], n = FW * FH, walk = { b: { skate: ride } }; let a = from;
    for (const p of path) {
      if (this.blocked2(walk, a[0], a[1], p[0], p[1])) {
        const s = this.openCell(a[0], a[1], cost), t = this.openCell(p[0], p[1], cost);
        if (s >= 0 && t >= 0) { const d = new Float32Array(n).fill(1e9), f = new Int16Array(n).fill(-1); d[t] = 0; this.spread([t], d, f, cost); if (d[s] < 1e9) { let c = s, k = 0; while (c !== t && c >= 0) { c = f[c]; if (++k % 2 === 0 && c >= 0) out.push([c % FW * FC + 10, (c / FW | 0) * FC + 10, 1]); } out.push([t % FW * FC + 10, (t / FW | 0) * FC + 10]); a = out[out.length - 1]; continue; } }
      }
      out.push(p); a = p;
    }
    return out;
  }
  planOrder(s) { const o = this.orders[s]; if (o.mode !== 'trail' || !o.path.length) return; for (const ride of [0, 1]) { let x = 0, y = 0, n = 0; for (const u of this.units) if (!u.dead && !u.team && u.s === s && !!u.b.skate === !!ride && !u.b.fly) { x += u.x; y += u.y; n++; } o[ride ? 'ridePath' : 'footPath'] = n ? this.plan([x / n, y / n], o.path, ride) : o.path; } }
  query(x, y, r, fn) {
    const i0 = Math.max(0, (x - r) / GC | 0), i1 = Math.min(GW - 1, (x + r) / GC | 0), j0 = Math.max(0, (y - r) / GC | 0), j1 = Math.min(GH - 1, (y + r) / GC | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = this.head[j * GW + i]; k >= 0; k = this.units[k].next) { const u = this.units[k]; if (!u.dead) fn(u); }
  }
  inRange(x, y, r, team, fn) { this.query(x, y, r + 16, u => { if (u.team === team && !u.b.boss && (u.x - x) ** 2 + (u.y - y) ** 2 < (r + u.r) ** 2) fn(u); }); for (const u of this.bosses) if (!u.dead && u.team === team && (u.x - x) ** 2 + (u.y - y) ** 2 < (r + u.r) ** 2) fn(u); }
  flag(u, f) { return u.team === 0 && this.mods && this.mods.flags[f]; }
  hurt(u, amt, src, kind) {
    if (u.dead || amt <= 0) return;
    if (u.t === 'pill' && src && kind !== 'pure') { let da = Math.atan2(src.y - u.y, src.x - u.x) - u.a; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < 1.2) amt *= kind === 'proj' ? .35 : .6; if (src.charge && kind === 'charge') amt *= .4; }
    if (kind === 'proj' && !u.b.fly && this.terAt(u.x, u.y) === 2) amt *= .5;
    if (u.b.fly && kind !== 'proj' && kind !== 'pure' && src && !src.b.fly && src.t !== 'mantis') amt *= .5;
    if (u.t === 'pill' && u.hp < u.max * .35 && this.flag(u, 'curl')) amt *= .4;
    if (u.vuln > 0) amt *= 1.25;
    if (src && src.team !== u.team) this.dealt[src.team][src.t] = (this.dealt[src.team][src.t] || 0) + Math.min(amt, u.hp);
    u.hp -= amt; u.hit = 1;
    if (src && src.t === 'pill' && 0) return;
    if (u.t === 'pill' && src && kind !== 'proj' && kind !== 'pure' && this.flag(u, 'thorns')) this.hurt(src, amt * .35, null, 'pure');
    if (src && src.t === 'mantis' && !u.b.boss && u.hp < u.max * .25 && this.flag(src, 'execute')) u.hp = 0;
    if (u.hp <= 0) this.kill(u, src);
  }
  kill(u, src) {
    if (u.dead) return; u.dead = true; this.counts[u.team]--; this.events.push({ k: 'die', x: u.x, y: u.y, t: u.t, team: u.team, a: u.a, r: u.r });
    if (u.team) { this.kills++; this.gold += u.spawned ? 0 : u.b.cost; } else this.fallen[u.t] = (this.fallen[u.t] || 0) + 1;
    if (src && src.charge && this.flag(src, 'recharge')) { src.ready = true; src.run = 1; }
    if (u.t === 'ant' && this.flag(u, 'lastbite')) { this.events.push({ k: 'pop', x: u.x, y: u.y, r: 20 }); this.inRange(u.x, u.y, 20, 1, e => this.hurt(e, 7, null, 'pure')); }
  }
  acquire(u) {
    const look = u.b.ranged ? u.range + u.r : u.b.hunts ? 230 : u.b.boss ? 200 : 105; let best = null, bs = 1e9;
    const test = e => { if (e.team === u.team || e.dead) return; const dx = e.x - u.x, dy = e.y - u.y, d = Math.sqrt(dx * dx + dy * dy) - e.r; if (d > look || (u.b.min && d < u.b.min)) return; let s = d; if (u.b.hunts) s -= e.b.ranged || e.b.heal ? 200 : 0; if (u.t === 'snail') s = Math.random() * 300 - e.b.cost; if (s < bs) { bs = s; best = e; } };
    if (look > 110 && !u.b.min && !u.b.hunts) { this.query(u.x, u.y, 60, test); if (!best) this.query(u.x, u.y, look, test); } else this.query(u.x, u.y, look, test);
    for (const b of this.bosses) test(b);
    u.tgt = best;
  }
  attack(u, e, d) {
    const b = u.b; let dmg = u.dmg; if (u.glow > 0) dmg *= 1.2;
    if (u.t === 'ant' && this.flag(u, 'swarm')) dmg *= 1 + Math.min(8, u.near) * .04;
    u.cd = u.cdm * (u.song > 0 ? (this.flag(u, 'crescendo') ? .69 : .8) : 1) * (u.dirge > 0 ? 1.25 : 1) * (.92 + Math.random() * .16); u.lunge = 1;
    if (b.proj) {
      const T_ = Math.max(.25, d / (b.proj === 'shell' ? 260 : b.proj === 'acid' ? 300 : 220)), spread = b.proj === 'shell' ? 24 : b.proj === 'acid' ? 5 + d * .02 : 8, lead = e.still ? 0 : Math.min(T_, 1);
      this.projs.push({ k: b.proj, x0: u.x, y0: u.y, x1: e.x + (e.x - e.px) * 30 * lead + (Math.random() - .5) * spread * 2, y1: e.y + (e.y - e.py) * 30 * lead + (Math.random() - .5) * spread * 2, t: 0, T: T_, dmg, u, team: u.team }); this.events.push({ k: 'shoot', p: b.proj, x: u.x, y: u.y }); return;
    }
    let kind = 'melee';
    if (u.charge && u.ready && u.run > .35) { dmg *= u.charge; kind = 'charge'; this.events.push({ k: 'charge', x: e.x, y: e.y }); } if (u.charge) { u.ready = false; u.run = 0; }
    if (u.t === 'mantis' && u.first && this.flag(u, 'ambush')) dmg *= 3; u.first = false;
    if (u.cleave) { this.events.push({ k: 'slash', x: u.x, y: u.y, a: u.a, r: u.r + u.cleave, boss: b.boss }); this.inRange(u.x + Math.cos(u.a) * (u.r + u.cleave * .5), u.y + Math.sin(u.a) * (u.r + u.cleave * .5), u.cleave * .62, 1 - u.team, o => { this.hurt(o, dmg, u, kind); if (b.knock && !o.b.boss) this.shove(o, u.x, u.y, b.knock); }); if (!e.dead && b.boss) this.hurt(e, dmg * .3, u, kind); }
    else { this.hurt(e, dmg, u, kind); if (u.t === 'wasp' && this.flag(u, 'venom')) e.poison = 3; this.events.push({ k: 'hit', x: e.x, y: e.y }); }
  }
  shove(o, x, y, p) { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1, nx = o.x + dx / d * p, ny = o.y + dy / d * p; if (o.b.fly || !this.stops(o, nx, ny)) { o.x = nx; o.y = ny; } }
  slowDown(u, amt, t) { if (u.b.boss) amt = 1 - (1 - amt) * .3; u.slowAmt = u.slow > 0 ? Math.min(u.slowAmt, amt) : amt; u.slow = Math.max(u.slow, t); }
  land(p) {
    const foe = 1 - p.team, x = p.x1, y = p.y1, f = n => p.team === 0 && this.mods && this.mods.flags[n]; this.events.push({ k: 'land', p: p.k, x, y, r: p.u.splash || 10 });
    if (p.k === 'acid') { let best = null, bd = 1e9; this.inRange(x, y, 9, foe, e => { const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }); if (best) { this.hurt(best, p.dmg, p.u, 'proj'); if (f('corrode')) best.vuln = 4; } if (f('spray')) this.inRange(x, y, 17, foe, e => { if (e !== best) this.hurt(e, p.dmg * .45, p.u, 'proj'); }); return; }
    this.inRange(x, y, p.u.splash, foe, e => { const fall = 1 - .5 * Math.min(1, Math.hypot(e.x - x, e.y - y) / p.u.splash); this.hurt(e, p.dmg * fall, p.u, 'proj'); if (p.k === 'web') this.slowDown(e, f('sticky') ? .3 : .5, 2.6); if (p.k === 'dust') this.slowDown(e, .6, 2); if (p.k === 'shell') { if (!e.b.boss) this.shove(e, x, y, 7); if (f('slime')) this.slowDown(e, .55, 3); } });
  }
  cast(k, x, y) {
    if (k === 'sun') this.zones.push({ k, x, y, r: 62, t: 3 });
    if (k === 'rain') { this.inRange(x, y, 78, 1, e => { this.hurt(e, 28, null, 'pure'); this.slowDown(e, .35, 4); if (!e.b.boss) this.shove(e, x, y, 24); }); this.zones.push({ k, x, y, r: 78, t: .8 }); }
    if (k === 'pollen') { this.inRange(x, y, 95, 0, e => { e.hp = Math.min(e.max, e.hp + e.max * .4); this.events.push({ k: 'heal', x: e.x, y: e.y }); }); this.zones.push({ k, x, y, r: 95, t: 1.4 }); }
    this.events.push({ k: 'power', p: k, x, y });
  }
  setOrder(s, o) { this.orders[s] = { mode: 'charge', delay: 0, path: [], ...o, at: this.time }; for (const u of this.units) if (u.team === 0 && u.s === s) { u.wp = 0; u.tgt = null; u.released = false; } this.planOrder(s); }
  step() {
    if (this.over) return; const U = this.units, dt = DT; this.time += dt; this.tick++;
    this.head.fill(-1); for (let i = 0; i < U.length; i++) { const u = U[i]; if (u.dead) continue; const c = Math.min(GH - 1, u.y / GC | 0) * GW + Math.min(GW - 1, u.x / GC | 0); u.next = this.head[c]; this.head[c] = i; }
    const ph0 = this.tick % 15; if (ph0 === 0) this.solve(0); else if (ph0 === 7) this.solve(1); else if (ph0 === 4 && this.riders[0]) this.solve(0, 1); else if (ph0 === 11 && this.riders[1]) this.solve(1, 1);
    const n0 = U.length;
    for (let i = 0; i < n0; i++) {
      const u = U[i]; if (u.dead) continue; const b = u.b; u.px = u.x; u.py = u.y; u.pa = u.a;
      if (u.cd > 0) u.cd -= dt; if (u.hit > 0) u.hit -= dt * 5; if (u.lunge > 0) u.lunge -= dt * 5; if (u.slow > 0) u.slow -= dt; if (u.vuln > 0) u.vuln -= dt; if (u.song > 0) u.song -= dt; if (u.dirge > 0) u.dirge -= dt; if (u.glow > 0) u.glow -= dt;
      if (u.poison > 0) { u.poison -= dt; this.hurt(u, 4 * dt, null, 'pure'); if (u.dead) continue; }
      const ph = (i + this.tick) % 10;
      if (u.aura && ph % 5 === 0) { this.inRange(u.x, u.y, u.aura, u.team, o => { o.song = .5; }); if (this.flag(u, 'dirge')) this.inRange(u.x, u.y, u.aura, 1, o => { o.dirge = .5; }); }
      if (u.heal && u.cd <= 0) { let n = 0; this.inRange(u.x, u.y, u.range, u.team, o => { if (n < 5 && o.hp < o.max && o !== u) { n++; o.hp = Math.min(o.max, o.hp + u.heal); if (this.flag(u, 'afterglow')) o.glow = 3; this.events.push({ k: 'heal', x: o.x, y: o.y }); } }); if (n) { u.cd = u.cdm; } }
      if (b.spawn && (u.spawnT -= dt) <= 0) { u.spawnT = 5; if (this.counts[1] < 900) for (let k = 0; k < b.spawn * 2; k++) { const q = this.add('ant', 1, u.x + (Math.random() - .5) * 90, u.y + 45 + Math.random() * 20); q.spawned = 1; } this.events.push({ k: 'spawn', x: u.x, y: u.y }); }
      if (b.tongue && (u.tongueT -= dt) <= 0) { let far = null, fd = 0; this.query(u.x, u.y, b.tongue, e => { if (e.team !== u.team) { const s = e.b.cost + Math.random() * 10; if (s > fd) { fd = s; far = e; } } }); if (far) { u.tongueT = 2.6; this.events.push({ k: 'tongue', x: u.x, y: u.y, x1: far.x, y1: far.y }); this.hurt(far, 500, null, 'pure'); } }
      // orders
      let awake = true, ord = null;
      if (u.team) { if (u.wake > 0) { u.wake -= dt; awake = false; if (u.hp < u.max) u.wake = 0; } }
      else { ord = this.orders[u.s]; const el = this.time - (ord.at || 0); if (el < ord.delay && u.hp >= u.max) awake = false; else if (ord.mode === 'hold' && !u.released) { if (el < 45 + ord.delay) awake = false; else u.released = true; } }
      if (u.tgt && u.tgt.dead) u.tgt = null;
      if (!u.heal && (ph === 0 || (!u.tgt && ph === 5))) this.acquire(u);
      let e = u.tgt, d = 0, mx = 0, my = 0, want = 0;
      if (e) { d = Math.hypot(e.x - u.x, e.y - u.y) - e.r - u.r; if (b.min && d < b.min) e = null; }
      if (!awake && e && !b.ranged && d < 95) { awake = true; if (u.team) u.wake = 0; else u.released = true; }
      const way = ord && ord.mode === 'trail' ? b.fly ? ord.path : (b.skate ? ord.ridePath : ord.footPath) || ord.path : null, trail = way && u.wp < way.length && awake;
      if (e && (!trail || d < (b.ranged ? u.range * .9 : 16))) {
        if (d <= u.range) { const ta = Math.atan2(e.y - u.y, e.x - u.x); let da = Math.atan2(Math.sin(ta - u.a), Math.cos(ta - u.a)); u.a += da * .35; if (u.cd <= 0) this.attack(u, e, d); if (u.charge && !u.ready) { u.run += 0; } }
        else if (awake) { mx = e.x - u.x; my = e.y - u.y; want = 1; if (!b.fly && d > 6) { const c = this.flowDir(u); if (c && this.blocked(u, e)) { mx = c[0]; my = c[1]; } } }
      } else if (trail) {
        const w = way[u.wp], tight = w[2] ? .3 : 1, r = 26 + (u.id % 7) * 5; const ox = ((u.id * 37) % 41 - 20) * .9 * tight, oy = ((u.id * 53) % 41 - 20) * .9 * tight; mx = w[0] + ox - u.x; my = w[1] + oy - u.y; want = 1; if (mx * mx + my * my < r * r) u.wp++;
        // if the direct way is walled the unit gives up on that waypoint after a while
        u.stuck = (u.stuck || 0) + (u.mv < .3 ? dt : -dt); if (u.stuck < 0) u.stuck = 0; if (u.stuck > 1.2) { u.wp++; u.stuck = 0; }
      } else if (awake) {
        if (b.fly || u.heal) { let ex = 0, ey = 0; if (u.heal) { if (ph === 0 || !u.pal || u.pal.dead) { let bs = 1e9; u.pal = null; const st = (Math.random() * n0) | 0; for (let q = 0; q < 60; q++) { const o = U[(st + q * 17) % n0]; if (o.dead || o.team !== u.team || o.heal || o === u) continue; const s = Math.hypot(o.x - u.x, o.y - u.y) + (o.hp < o.max ? -150 : 0); if (s < bs) { bs = s; u.pal = o; } } } if (u.pal) { ex = u.pal.x - u.x; ey = u.pal.y - u.y; if (ex * ex + ey * ey > 900) { mx = ex; my = ey; want = 1; } } } }
        if (!want && !(u.heal && u.pal)) { const c = this.flowDir(u); if (c) { mx = c[0]; my = c[1]; want = 1; } }
        if (ord && ord.mode === 'trail' && ord.stay) want = 0;
      }
      let vx = 0, vy = 0;
      if (want) {
        const l = Math.hypot(mx, my) || 1, tr = b.fly ? 0 : this.terAt(u.x, u.y); let sp = u.speed; if (!b.fly) sp *= tr === 1 || tr === 5 ? (b.skate ? 1.15 : .38) : tr === 3 ? .55 : tr === 2 ? .85 : 1; if (u.slow > 0) sp *= u.slowAmt; if (u.song > 0) sp *= 1.12; if (trail && this.mods && this.mods.flags.scent) sp *= 1.3; if (u.t === 'pill' && u.first && this.flag(u, 'roll')) sp *= 1.6;
        vx = mx / l * sp * dt; vy = my / l * sp * dt; const ta = Math.atan2(my, mx); u.a += Math.atan2(Math.sin(ta - u.a), Math.cos(ta - u.a)) * .2; u.step += sp * dt * .22; if (u.charge) { u.run += dt; if (u.run > 2.2) u.ready = true; }
      }
      // crowding
      let sx = 0, sy = 0, near = 0; const cx = u.x / GC | 0, cy = u.y / GC | 0;
      for (let gj = cy > 0 ? cy - 1 : 0; gj <= cy + 1 && gj < GH; gj++) for (let gi = cx > 0 ? cx - 1 : 0; gi <= cx + 1 && gi < GW; gi++) for (let k = this.head[gj * GW + gi]; k >= 0; k = U[k].next) { if (k === i) continue; const o = U[k]; if (o.dead || !!o.b.fly !== !!b.fly || o.b.boss) continue; const dx = u.x - o.x, dy = u.y - o.y, rr = u.r + o.r, q = dx * dx + dy * dy; if (q < rr * rr * 1.7 && o.t === u.t && o.team === u.team) near++; if (q < rr * rr) { const l = Math.sqrt(q) || .01, f = (rr - l) * o.mass / (o.mass + u.mass) * .55; sx += (q ? dx / l : Math.random() - .5) * f; sy += (q ? dy / l : Math.random() - .5) * f; } }
      for (const o of this.bosses) if (o !== u && !o.dead && !!o.b.fly === !!b.fly) { const dx = u.x - o.x, dy = u.y - o.y, rr = u.r + o.r, q = dx * dx + dy * dy; if (q < rr * rr) { const l = Math.sqrt(q) || 1; sx += dx / l * (rr - l) * .5; sy += dy / l * (rr - l) * .5; } }
      u.near = near; const sl = Math.hypot(sx, sy); if (sl > 4) { sx *= 4 / sl; sy *= 4 / sl; } if (b.boss) { sx = sy = 0; }
      let nx = u.x + vx + sx, ny = u.y + vy + sy; nx = Math.max(u.r, Math.min(W - u.r, nx)); ny = Math.max(u.r, Math.min(H - u.r, ny));
      if (!b.fly && !this.stops(u, u.x, u.y)) { if (this.stops(u, nx, ny)) { if (!this.stops(u, nx, u.y)) { ny = u.y; } else if (!this.stops(u, u.x, ny)) nx = u.x; else { nx = u.x; ny = u.y; } } }
      else if (!b.fly) { let bd = 1e9; for (let a = 0; a < 8; a++) for (let r = 10; r < 280; r += 10) { const qx = u.x + Math.cos(a * .785) * r, qy = u.y + Math.sin(a * .785) * r; if (r < bd && !this.stops(u, qx, qy)) { bd = r; nx = u.x + Math.cos(a * .785) * 4; ny = u.y + Math.sin(a * .785) * 4; } } }
      u.mv = Math.abs(nx - u.x) + Math.abs(ny - u.y); u.still = u.mv < .4; u.x = nx; u.y = ny;
    }
    for (let i = this.projs.length - 1; i >= 0; i--) { const p = this.projs[i]; p.t += dt; if (p.t >= p.T) { this.land(p); this.projs[i] = this.projs[this.projs.length - 1]; this.projs.pop(); } }
    for (let i = this.zones.length - 1; i >= 0; i--) { const z = this.zones[i]; z.t -= dt; if (z.k === 'sun') this.inRange(z.x, z.y, z.r, 1, e => this.hurt(e, (e.b.boss ? 90 : 38) * dt, null, 'pure')); if (z.t <= 0) this.zones.splice(i, 1); }
    if (!this.counts[1]) this.over = 1; else if (!this.counts[0]) this.over = 2; else if (this.time > this.limit) this.over = 3;
  }
  blocked2(u, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 9); for (let k = 1; k < n; k++) if (this.stops(u, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)) return true; return false; }
  blocked(u, e) { return this.blocked2(u, u.x, u.y, e.x, e.y); }
  flowDir(u) {
    const m = u.team + (u.b.skate ? 2 : 0), f = this.flow[m], cost = this.costs[u.b.skate ? 1 : 0], i = Math.min(FW - 1, u.x / FC | 0), j = Math.min(FH - 1, u.y / FC | 0), c = j * FW + i;
    if (u.b.fly) { let best = null, bd = 1e12; for (let q = 0; q < this.units.length; q += 1 + (this.units.length >> 6)) { const o = this.units[q]; if (o.dead || o.team === u.team) continue; const d = (o.x - u.x) ** 2 + (o.y - u.y) ** 2; if (d < bd) { bd = d; best = o; } } return best && [best.x - u.x, best.y - u.y]; }
    let n = f[c];
    if (n < 0) { // standing on the rim of an obstacle: step to whichever open neighbour is nearest the enemy
      if (cost[c] > 0) return null; const d = this.dist[m]; let bd = 1e9; for (let y = Math.max(0, j - 2); y <= Math.min(FH - 1, j + 2); y++) for (let x = Math.max(0, i - 2); x <= Math.min(FW - 1, i + 2); x++) { const e = y * FW + x; if (cost[e] < 0 || d[e] >= 1e9) continue; const X = x * FC + 10, Y = y * FC + 10, v = d[e] + Math.hypot(X - u.x, Y - u.y) / FC * 1.5 + (this.blocked2(u, u.x, u.y, X, Y) ? 20 : 0); if (v < bd) { bd = v; n = e; } } if (n < 0) return null;
      return [(n % FW) * FC + 10 - u.x, (n / FW | 0) * FC + 10 - u.y];
    }
    const far = f[n]; if (far >= 0 && !this.blocked2(u, u.x, u.y, (far % FW) * FC + 10, (far / FW | 0) * FC + 10)) n = far;
    return [(n % FW) * FC + 10 - u.x, (n / FW | 0) * FC + 10 - u.y];
  }
}
