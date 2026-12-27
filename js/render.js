// WebGL2 renderer: lit ground with living water and cloud shadows, instanced bugs, bloom and macro-lens blur.
import { buildAtlas, paintGround, paintWater, FRAMES, extent, seasonOf } from './art.js';
import { W, H } from './data.js';
const F = 13, MAX = 26000;
const QUAD = `#version 300 es
in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0.,1.); }`;
const GVS = `#version 300 es
in vec2 q; uniform vec4 cam; out vec2 w; void main(){ vec2 p=q; w=(p/cam.zw)+cam.xy; gl_Position=vec4(p.x,-p.y,0.,1.); }`;
const NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return n(p)*.5+n(p*2.1+7.)*.3+n(p*4.3+3.)*.2;}
float cloud(vec2 w,float t){return smoothstep(.42,.68,fb(w*.0021+vec2(t*.016,t*.009)));}`;
const GFS = `#version 300 es
precision highp float; in vec2 w; out vec4 o; uniform sampler2D g,m; uniform float t; uniform vec3 edge; uniform float frost;
${NOISE}
void main(){ vec2 uv=w/vec2(${W}.,${H}.); vec2 c=clamp(uv,0.,1.); float wt=texture(m,c).r; vec2 d=vec2(n(w*.045+t*.5),n(w*.045+9.-t*.42))-.5; vec3 col=texture(g,c+d*wt*.007).rgb;
 if(wt>.02){ float a=n(w*.06+vec2(t*.5,-t*.3)), b=n(w*.06*1.6-vec2(t*.35,t*.45)); float ca=pow(1.-abs(a-b),9.); float dep=smoothstep(.45,1.,wt); vec3 wa=mix(vec3(.63,.68,.67),vec3(.47,.54,.57),dep); wa+=ca*.075; float gl=pow(n(w*.13+vec2(-t*.8,t*.5)),12.); wa+=gl*.18; col=mix(col,wa,smoothstep(.25,.6,wt)*.93); col+=smoothstep(.14,0.,abs(wt-.42+.06*sin(t*1.3+w.x*.05)))*.07; }
 float out_=length(max(abs(w-vec2(${W / 2}.,${H / 2}.))-vec2(${W / 2}.,${H / 2}.),0.)); if(out_>0.){ float bl=fb(w*.03); col=mix(col*.75,edge*(.88+.12*bl),smoothstep(0.,60.,out_)); col*=mix(1.,.72,smoothstep(0.,700.,out_)); }
 col*=mix(vec3(1.02,1.01,1.),vec3(.87,.88,.90),cloud(w,t)); o=vec4(col,1.); }`;
const SVS = `#version 300 es
in vec2 q; in vec4 a; in vec4 u; in vec4 c; in float add; uniform vec4 cam; uniform float t; out vec2 uv; out vec4 col; out float ad; out vec2 w;
void main(){ float s=sin(a.w),k=cos(a.w); vec2 p=q*a.z; vec2 r=vec2(p.x*k-p.y*s,p.x*s+p.y*k)+a.xy; w=r; uv=u.xy+(q*.5+.5)*u.zw; col=c; ad=add; vec2 n=(r-cam.xy)*cam.zw; gl_Position=vec4(n.x,-n.y,0.,1.); }`;
const SFS = `#version 300 es
precision highp float; in vec2 uv,w; in vec4 col; in float ad; out vec4 o; uniform sampler2D s; uniform float t;
${NOISE}
void main(){ vec4 x=texture(s,uv)*vec4(col.rgb*col.a,col.a); if(ad<.5) x.rgb*=mix(vec3(1.02,1.01,1.),vec3(.89,.90,.92),cloud(w,t)); o=vec4(x.rgb,x.a*(1.-ad)); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D s; uniform vec2 d; uniform float th; void main(){ vec3 c=vec3(0.); float w[5]=float[](.227,.195,.122,.054,.016); for(int i=-4;i<=4;i++){ vec3 x=texture(s,uv+d*float(i)).rgb; if(th>0.) x=max(x-th,0.)*1.5; c+=x*w[abs(i)]; } o=vec4(c,1.); }`;
const POST = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D s,b,l; uniform float t,lens,frost,flash; uniform vec2 px;
float r(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
void main(){ float k=smoothstep(.27,.62,abs(uv.y-.48))*lens; vec3 c=mix(texture(s,uv).rgb,texture(l,uv).rgb,k); c+=texture(b,uv).rgb*.0; vec2 v=uv-.5;   c=c*(1.-dot(v,v)*.42); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.98); c+=flash*vec3(1.,.9,.6); c+=(r(uv+fract(t))-.5)*.022; o=vec4(c,1.); }`;
export class Renderer {
  constructor(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('WebGL2 is not available');
    const at = buildAtlas(); this.map = at.map; this.data = new Float32Array(MAX * F); this.n = 0;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); } gl.bindAttribLocation(p, 0, 'q'); gl.bindAttribLocation(p, 1, 'a'); gl.bindAttribLocation(p, 2, 'u'); gl.bindAttribLocation(p, 3, 'c'); gl.bindAttribLocation(p, 4, 'add'); gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
    this.pg = prog(GVS, GFS); this.ps = prog(SVS, SFS); this.pb = prog(QUAD, BLUR); this.pp = prog(QUAD, POST);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vq = gl.createVertexArray(); gl.bindVertexArray(this.vq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vs = gl.createVertexArray(); gl.bindVertexArray(this.vs); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    [[1, 4, 0], [2, 4, 4], [3, 4, 8], [4, 1, 12]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, F * 4, o * 4); gl.vertexAttribDivisor(l, 1); });
    this.atlas = this.tex(at.canvas, true); this.ground = null; this.cam = { x: W / 2, y: H / 2, z: 1 }; this.parts = []; this.decals = []; this.lens = 1; this.flash = 0; this.shake = 0; this.t = 0; this.resize();
  }
  tex(src, mip, old) { const gl = this.gl, t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; }
  fbo(w, h) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  resize() { const d = Math.min(this.maxDpr || 2, devicePixelRatio || 1), w = Math.max(2, innerWidth * d | 0), h = Math.max(2, innerHeight * d | 0); if (this.cv.width === w && this.cv.height === h && this.main) return; this.cv.width = w; this.cv.height = h; const gl = this.gl; for (const f of [this.main, this.b1, this.b2, this.l1, this.l2]) if (f) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); } this.main = this.fbo(w, h); const q = Math.max(1, w >> 2), r = Math.max(1, h >> 2); this.b1 = this.fbo(q, r); this.b2 = this.fbo(q, r); this.l1 = this.fbo(w >> 1, h >> 1); this.l2 = this.fbo(w >> 1, h >> 1); }
  setLevel(terrain, region) {
    this.region = region; const g = paintGround(terrain, region, W, H, Math.min(2, this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) / W)); this.ground = this.tex(g, true, this.ground); this.water = this.tex(paintWater(terrain, W, H), false, this.water); this.parts = []; this.decals = []; this.blades = [];
    let s = 321; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const put = (x, y, z, dim) => this.blades.push({ x, y, z, f: R() * 4 | 0, a: R() * 6.3, p: R() * 6, dim });
    for (const q of terrain) if (q.k === 'grass') { const pts = q.path || [[q.x, q.y]], r = q.r || (q.w || 60) / 2, n = q.path ? q.path.length * 30 : r * r / 190; for (let i = 0; i < n; i++) { const c = pts[R() * pts.length | 0], a = R() * 6.3, d = Math.sqrt(R()) * r * .94; put(c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d, 17 + R() * 13, .82); } }
    if (region < 3) for (let i = 0; i < 90; i++) { const e = R(), o = 25 + R() * 90; const p = e < .3 ? [R() * W, -o] : e < .6 ? [R() * W, H + o] : e < .8 ? [-o, R() * H] : [W + o, R() * H]; put(p[0], p[1], 40 + R() * 50, 1); }
    const e = seasonOf(region); this.edge = [1, 3, 5].map(i => parseInt((e.dark).slice(i, i + 2), 16) / 255);
  }
  fit(pad = 1) { this.cam.x = W / 2; this.cam.y = H / 2; this.cam.z = this.minZ() * pad; }
  minZ() { return Math.min(innerWidth / (W + 60), innerHeight / (H + 60)); }
  toWorld(sx, sy) { return [(sx - innerWidth / 2) / this.cam.z + this.cam.x, (sy - innerHeight / 2) / this.cam.z + this.cam.y]; }
  toScreen(x, y) { return [(x - this.cam.x) * this.cam.z + innerWidth / 2, (y - this.cam.y) * this.cam.z + innerHeight / 2]; }
  spr(id, x, y, size, rot, r, g, b, a, add = 0) { if (this.n >= MAX) return; const u = this.map[id], d = this.data; let o = this.n++ * F; d[o++] = x; d[o++] = y; d[o++] = size; d[o++] = rot; d[o++] = u[0]; d[o++] = u[1]; d[o++] = u[2]; d[o++] = u[3]; d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a; d[o] = add; }
  part(p) { if (this.parts.length < 5000) this.parts.push({ vx: 0, vy: 0, z: 0, vz: 0, t: 0, T: 1, s: 3, s1: 0, rot: 0, vr: 0, col: [1, 1, 1], a: 1, add: 0, id: 'dot', ...p }); }
  burst(n, x, y, sp, p) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (.3 + Math.random()); this.part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 30 + Math.random() * 50, ...p, T: (p.T || .5) * (.6 + Math.random() * .8) }); } }
  onEvent(e) {
    const goo = e.team ? [.27, .31, .36] : [.62, .29, .19];
    switch (e.k) {
      case 'die': { this.burst(e.r > 20 ? 90 : 4, e.x, e.y, e.r > 20 ? 170 : 38, { col: goo, s: e.r > 20 ? 6 : 2, T: .55 }); if (this.decals.length > 3500) this.decals.splice(0, 300); this.decals.push({ id: 'splat' + (Math.random() * 4 | 0), x: e.x, y: e.y, s: e.r * 1.5, a: Math.random() * 6, c: goo, al: .24 }); this.decals.push({ id: e.t + e.team + '0', x: e.x, y: e.y, s: e.r * extent(e.t) / 10, a: e.a + 2 + Math.random() * 2, c: [.75, .75, .75], al: .34 }); if (e.r > 20) this.shake = 14; break; }
      case 'hit': if (Math.random() < .35) this.part({ x: e.x, y: e.y, id: 'soft', s: 6, s1: 2, T: .12, col: [1, 1, 1], a: .45, add: .4 }); break;
      case 'charge': this.part({ x: e.x, y: e.y, id: 'ring', s: 4, s1: 16, T: .22, col: [1, 1, 1], add: .3, a: .5 }); this.burst(4, e.x, e.y, 70, { col: [.9, .85, .7], s: 1.8 }); break;
      case 'slash': this.part({ x: e.x, y: e.y, id: 'slash', s: e.r * .8, s1: e.r * 1.12, rot: e.a, T: .2, col: [1, 1, 1], a: .5, add: .3 }); if (e.boss) this.shake = Math.max(this.shake, 3); break;
      case 'land': if (e.p === 'shell') { this.part({ x: e.x, y: e.y, id: 'ring', s: 8, s1: e.r * 1.25, T: .32, col: [1, .98, .94], add: .3, a: .6 }); this.part({ x: e.x, y: e.y, id: 'soft', s: e.r * 1.3, s1: e.r * .6, T: .22, col: [1, .96, .88], a: .6, add: .5 }); this.burst(16, e.x, e.y, 95, { col: [.45, .41, .36], s: 2.8, T: .7 }); this.decals.push({ id: 'soft', x: e.x, y: e.y, s: e.r, a: 0, c: [.25, .22, .2], al: .28 }); this.shake = Math.max(this.shake, 2.5); }
        else if (e.p === 'web') this.part({ x: e.x, y: e.y, id: 'web', s: e.r * .5, s1: e.r * 1.05, T: 1.7, rot: Math.random() * 6, a: .75, ease: 1 }); else if (e.p === 'acid') this.burst(3, e.x, e.y, 35, { col: [.68, .38, .28], s: 1.7, T: .35 }); else { for (let i = 0; i < 9; i++) this.part({ x: e.x + (Math.random() - .5) * e.r, y: e.y + (Math.random() - .5) * e.r, id: 'soft', s: e.r * .3, s1: e.r * .85, T: 1.1, col: e.p === 'spore' ? [.35, .38, .42] : [.6, .6, .6], a: .3 }); } break;
      case 'heal': if (Math.random() < .5) this.part({ x: e.x, y: e.y, id: 'soft', s: 7, s1: 3, T: .6, vz: 22, g: 0, col: [1, .97, .88], add: .4, a: .6 }); break;
      case 'pop': this.part({ x: e.x, y: e.y, id: 'soft', s: 8, s1: 20, T: .22, col: [.8, .45, .33], a: .4, add: .2 }); break;
      case 'spawn': this.part({ x: e.x, y: e.y, id: 'ring', s: 30, s1: 130, T: .7, col: [.3, .33, .38], a: .4 }); break;
      case 'tongue': for (let i = 0; i <= 26; i++) this.part({ x: e.x + (e.x1 - e.x) * i / 26, y: e.y + (e.y1 - e.y) * i / 26, s: 6, s1: 3, T: .24, col: [.72, .5, .48] }); break;
      case 'power': if (e.p === 'rain') { this.shake = 7; this.part({ x: e.x, y: e.y, id: 'ring', s: 20, s1: 115, T: .5, col: [.85, .92, .95], add: .7 }); this.burst(60, e.x, e.y, 190, { col: [.85, .92, .95], s: 3, T: .8, a: .8 }); this.decals.push({ id: 'soft', x: e.x, y: e.y, s: 95, a: 0, c: [.06, .1, .14], al: .4 }); } if (e.p === 'pollen') for (let i = 0; i < 90; i++) { const a = Math.random() * 6.3, d = Math.sqrt(Math.random()) * 95; this.part({ x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, id: 'soft', s: 4 + Math.random() * 5, T: 1.3 + Math.random(), vx: 14, vz: 14, g: 0, col: [.97, .9, .7], a: .55, add: .2 }); } break;
    }
  }
  frame(dt, sim, alpha, ghosts) {
    const gl = this.gl, C = this.cam; this.t += dt; this.n = 0; const T = this.t; this.shake = Math.max(0, this.shake - dt * 26); const sk = this.noShake ? 0 : this.shake;
    const camx = C.x + (Math.random() - .5) * sk / C.z, camy = C.y + (Math.random() - .5) * sk / C.z, cz = [2 * C.z / innerWidth, 2 * C.z / innerHeight];
    for (const d of this.decals) this.spr(d.id, d.x, d.y, d.s, d.a, d.c[0], d.c[1], d.c[2], d.al);
    const list = sim ? sim.units : ghosts || [], fl = [];
    const L = (a, b) => a + (b - a) * alpha;
    const hx = innerWidth / 2 / C.z + 70, hy = innerHeight / 2 / C.z + 70, vis = (x, y) => Math.abs(x - C.x) < hx && Math.abs(y - C.y) < hy;
    if (sim) for (const u of sim.units) if (!u.dead && u.aura) this.spr('ring', L(u.px, u.x), L(u.py, u.y), u.aura * (.9 + .12 * ((T * 1.4) % 1)), 0, 1, 1, 1, .16 * (1 - (T * 1.4) % 1), 1);
    for (const u of list) { if (u.dead) continue; const x = sim ? L(u.px, u.x) : u.x, y = sim ? L(u.py, u.y) : u.y; if (!vis(x, y)) continue; const fly = u.b.fly, h = fly ? 15 + (u.b.boss ? 14 : 0) : u.r * .28; this.spr('shadow', x + h, y + h * .85, u.r * (fly ? 1.15 : 1.42), 0, .2, .18, .16, (fly ? .2 : .36) * (u.al || 1)); }
    const draw = u => { const x0 = sim ? L(u.px, u.x) : u.x, y0 = sim ? L(u.py, u.y) : u.y; if (!vis(x0, y0)) return; let a = u.a; if (sim) { let q = u.a - u.pa; if (q > 3.14) q -= 6.283; if (q < -3.14) q += 6.283; a = u.pa + q * alpha; } const lg = sim && u.lunge > 0 ? u.lunge * u.r * .45 : 0, x = x0 + Math.cos(a) * lg, y = y0 + Math.sin(a) * lg - (u.b.fly ? 4 + Math.sin(T * 5 + u.id) * 1.6 : 0);
      const f = u.b.fly ? (T * 26 + u.id) % FRAMES | 0 : ((u.step || 0) + (sim ? 0 : Math.sin(T * 1.5 + u.id) * .4 + 1)) % FRAMES | 0; let r = 1, g = 1, b = 1; if (sim) { if (u.slow > 0) { r = .72; g = .86; b = 1.15; } if (u.poison > 0) { r *= .8; b *= .7; } if (u.hit > .3) { r = 1.35; g = 1.35; b = 1.35; } } this.spr(u.t + u.team + f, x, y, u.r * extent(u.t) / 10 * 1.08, a, r, g, b, u.al || 1);
      if (sim && u.slow > 0 && u.slowAmt < .56 && !u.b.boss) this.spr('web', x, y, u.r * 1.5, u.id, 1, 1, 1, .5); if (u.t === 'firefly') this.spr('soft', x, y, 26 + Math.sin(T * 4 + u.id) * 5, 0, 1, .96, .84, .1, .5); if (sim && u.glow > 0) this.spr('soft', x, y, u.r * 2, 0, 1, .96, .84, .25, .5); };
    for (const u of list) if (!u.dead) u.b.fly ? fl.push(u) : draw(u);
    for (const b of this.blades || []) if (vis(b.x, b.y)) { const w = Math.sin(T * 1.1 + b.x * .012 + b.y * .008) * .09 + Math.sin(T * 2.7 + b.p) * .03; this.spr('blade' + b.f, b.x + 5, b.y + 6, b.z, b.a + w, .25, .25, .22, .16); this.spr('blade' + b.f, b.x + w * 14, b.y, b.z, b.a + w, b.dim, b.dim, b.dim * .95, b.dim < 1 ? .8 : 1); }
    for (const u of fl) draw(u);
    if (sim) {
      const top = u => { const x = L(u.px, u.x), y = L(u.py, u.y) - u.r * 1.55; return [x, y]; };
      for (const u of sim.units) if (!u.dead && !u.b.boss && u.b.cost >= 12 && u.hp < u.max && vis(u.x, u.y)) { const [x, y] = top(u), n = 5, k = Math.ceil(u.hp / u.max * n); for (let i = 0; i < n; i++) this.spr('dot', x + (i - 2) * u.r * .42, y, u.r * .2, 0, ...(i < k ? u.team ? [.3, .34, .39] : [.72, .34, .23] : [.86, .84, .79]), .85); }
      for (const p of sim.projs) { const k = Math.min(1, (p.t + alpha / 30) / p.T), x = p.x0 + (p.x1 - p.x0) * k, y = p.y0 + (p.y1 - p.y0) * k, d = Math.hypot(p.x1 - p.x0, p.y1 - p.y0), h = Math.sin(k * 3.1416) * d * (p.k === 'shell' ? .34 : .2); this.spr('shadow', x + h * .4, y + h * .34, p.k === 'shell' ? 7 : 3.4, 0, .05, .02, .08, .32); if (p.k === 'acid') { this.spr(p.team ? 'acid1' : 'acid', x, y - h * .6, 4.6, 0, 1, 1, 1, 1); this.spr('soft', x, y - h * .6, 8, 0, ...(p.team ? [.3, .33, .38] : [.7, .36, .25]), .12); } else if (p.k === 'shell') this.spr('shell', x, y - h * .6, 9 + h * .035, k * 14, ...(p.team ? [.7, .74, .8] : [1, .9, .84]), 1); else if (p.k === 'web') this.spr('web', x, y - h * .6, 6 + k * 7, k * 6, 1, 1, 1, .95); else this.spr('soft', x, y - h * .6, 12, 0, .4, .43, .48, .7); }
      for (const z of sim.zones) if (z.k === 'sun') { const q = Math.min(1, z.t * 2, (3 - z.t) * 4); this.spr('soft', z.x, z.y, z.r * 1.7, 0, 1, .95, .8, .5 * q, .7); this.spr('ring', z.x, z.y, z.r * (1.1 + .04 * Math.sin(T * 14)), 0, 1, .98, .9, .7 * q, .5); if (Math.random() < .7) this.part({ x: z.x + (Math.random() - .5) * z.r * 1.4, y: z.y + (Math.random() - .5) * z.r * 1.4, id: 'soft', s: 5, T: .8, vz: 60, g: 0, col: [1, .95, .8], a: .6, add: .5 }); }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.t += dt; if (p.t > p.T) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; } const k = p.t / p.T; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= (p.g ?? 190) * dt; if (p.z < 0) { p.z = 0; p.vz *= -.3; p.vx *= .5; p.vy *= .5; } const e = p.ease ? 1 - (1 - k) ** 5 : k; this.spr(p.id, p.x, p.y - p.z * .7, Math.max(.2, p.s + (p.s1 - p.s) * e), p.rot, ...p.col, p.a * (1 - k * k), p.add); }
    for (let i = 0; i < 0; i++) { const s = i * 137.5, x = (s * 7 + T * (7 + i % 5 * 3)) % (W + 200) - 100, y = (s * 13 + Math.sin(T * .4 + i) * 50 + T * (this.region === 3 ? 14 : 3)) % (H + 100) - 50; this.spr('soft', x, y, 2 + i % 4, 0, 1, this.region === 3 ? 1 : .93, this.region === 3 ? 1 : .62, .32 + .2 * Math.sin(T * 1.7 + i), 1); }
    // passes
    const quad = () => { gl.bindVertexArray(this.vq); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }, bind = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); gl.viewport(0, 0, this.main.w, this.main.h); gl.disable(gl.BLEND);
    let p = this.pg; gl.useProgram(p.p); bind(0, this.ground); bind(1, this.water); gl.uniform1i(p.u.g, 0); gl.uniform1i(p.u.m, 1); gl.uniform1f(p.u.t, T); gl.uniform3fv(p.u.edge, this.edge); gl.uniform4f(p.u.cam, camx, camy, cz[0], cz[1]); quad();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); p = this.ps; gl.useProgram(p.p); bind(0, this.atlas); gl.uniform1i(p.u.s, 0); gl.uniform1f(p.u.t, T); gl.uniform4f(p.u.cam, camx, camy, cz[0], cz[1]); gl.bindVertexArray(this.vs); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * F); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); gl.disable(gl.BLEND);
    const blur = (src, a, b, th, k) => { const q = this.pb; gl.useProgram(q.p); gl.uniform1i(q.u.s, 0); gl.viewport(0, 0, a.w, a.h); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); bind(0, src); gl.uniform2f(q.u.d, k / a.w, 0); gl.uniform1f(q.u.th, th); quad(); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); bind(0, a.t); gl.uniform2f(q.u.d, 0, k / a.h); gl.uniform1f(q.u.th, 0); quad(); };
    blur(this.main.t, this.b1, this.b2, .74, 1.6); if (this.lens) blur(this.main.t, this.l1, this.l2, 0, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); p = this.pp; gl.useProgram(p.p); bind(0, this.main.t); bind(1, this.b2.t); bind(2, this.l2.t); gl.uniform1i(p.u.s, 0); gl.uniform1i(p.u.b, 1); gl.uniform1i(p.u.l, 2); gl.uniform1f(p.u.t, T % 1000); gl.uniform1f(p.u.lens, this.lens ? 0.55 : 0); gl.uniform1f(p.u.frost, this.region === 3 ? 1 : 0); gl.uniform1f(p.u.flash, this.flash); this.flash = Math.max(0, this.flash - dt * 2); quad();
  }
}
