// A small TensorFlow Lite runner, so the app can use on-device vision models with nothing to install.
// It knows only the operations our three models need. Heavy multiplying runs in a hand-built WebAssembly
// kernel (see gemm below); everything else is plain loops.

/* ── reading the file (FlatBuffers) ──────────────────────────── */
class Tab {
  constructor(b, p) { this.b = b; this.p = p; this.v = p - b.getInt32(p, true); this.n = (b.getUint16(this.v, true) - 4) >> 1; }
  at(i) { if (i >= this.n) return 0; const f = this.b.getUint16(this.v + 4 + i * 2, true); return f ? this.p + f : 0; }
  i32(i, d = 0) { const p = this.at(i); return p ? this.b.getInt32(p, true) : d; }
  u8(i, d = 0) { const p = this.at(i); return p ? this.b.getUint8(p) : d; }
  f32(i, d = 0) { const p = this.at(i); return p ? this.b.getFloat32(p, true) : d; }
  go(p) { return p + this.b.getUint32(p, true); }
  tab(i) { const p = this.at(i); return p ? new Tab(this.b, this.go(p)) : null; }
  vec(i) { const p = this.at(i); if (!p) return { n: 0, at: 0 }; const q = this.go(p); return { n: this.b.getUint32(q, true), at: q + 4 }; }
  tabs(i) { const v = this.vec(i); return Array.from({ length: v.n }, (_, k) => new Tab(this.b, this.go(v.at + k * 4))); }
  ints(i) { const v = this.vec(i); return Array.from({ length: v.n }, (_, k) => this.b.getInt32(v.at + k * 4, true)); }
  bytes(i) { const v = this.vec(i); return new Uint8Array(this.b.buffer, this.b.byteOffset + v.at, v.n).slice(); }
}
const NAMES = { 0: 'add', 1: 'avgpool', 2: 'concat', 3: 'conv', 4: 'dwconv', 6: 'dequant', 14: 'logistic', 17: 'maxpool', 18: 'mul', 19: 'relu', 21: 'relu6', 22: 'reshape', 23: 'bilinear', 25: 'softmax', 32: 'tconvBias', 34: 'pad', 39: 'transpose', 40: 'mean', 41: 'sub', 42: 'div', 45: 'slice', 54: 'prelu', 59: 'neg', 67: 'tconv', 74: 'sum', 75: 'sqrt', 76: 'rsqrt', 97: 'nearest', 99: 'sqdiff', 117: 'hswish' };
const size = (s) => s.reduce((a, b) => a * b, 1);
function half(u) { // 16-bit floats, as the weights are stored
  const o = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) { const h = u[i], e = (h >> 10) & 31, m = h & 1023, s = h & 32768 ? -1 : 1; o[i] = s * (e === 0 ? m * 2 ** -24 : e === 31 ? (m ? NaN : Infinity) : (1 + m / 1024) * 2 ** (e - 15)); }
  return o;
}

/* ── the multiply kernels ────────────────────────────────────── */
// Written straight in WebAssembly bytes, four numbers at a time.
// gemm(in, w, bias, out, pixels, inBytes, blocks, outStep): four outputs per block, every pixel, one dot product each.
// dw(in, w, bias, out, pixels, kh, kw, chBytes, rowStep, colStep, pxStep): each channel filtered on its own.
const KERNEL = (() => {
  const leb = (n) => { const o = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; };
  const get = (i) => [0x20, i], set = (i) => [0x21, i], tee = (i) => [0x22, i], num = (n) => { const o = [0x41]; let more = true; while (more) { let b = n & 127; n >>= 7; more = !((n === 0 && !(b & 64)) || (n === -1 && b & 64)); if (more) b |= 128; o.push(b); } return o; };
  const ADD = [0x6a], load = (off = 0) => [0xfd, 0x00, 2, ...leb(off)], store = (off = 0) => [0xfd, 0x0b, 2, ...leb(off)], FADD = [0xfd, 0xe4, 0x01], FMUL = [0xfd, 0xe6, 0x01], shuf = (...l) => [0xfd, 0x0d, ...l.flatMap((q) => [q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 3])], ZERO = [0xfd, 0x0c, ...Array(16).fill(0)];
  const loop = (...b) => [0x03, 0x40, ...b.flat(), 0x0b], block = (...b) => [0x02, 0x40, ...b.flat(), 0x0b], inc = (v, by) => [...get(v), ...by, ...ADD, ...set(v)], again = (v, step) => [...get(v), ...num(step), ...ADD, ...tee(v), 0x0d, 0];
  // locals: 8 pin 9 left 10..13 rows 14 pout 15 px | v128 16..23 sums (two pixels) 24 25 inputs 26 27
  const sum4 = (a, to) => [...get(a), ...get(a + 1), ...shuf(0, 4, 1, 5), ...get(a), ...get(a + 1), ...shuf(2, 6, 3, 7), ...FADD, ...set(26), ...get(a + 2), ...get(a + 3), ...shuf(0, 4, 1, 5), ...get(a + 2), ...get(a + 3), ...shuf(2, 6, 3, 7), ...FADD, ...set(27),
    ...to, ...get(26), ...get(27), ...shuf(0, 1, 4, 5), ...get(26), ...get(27), ...shuf(2, 3, 6, 7), ...FADD, ...get(2), ...load(), ...FADD, ...store()];
  const run = (n) => [...get(1), ...set(10), ...get(5), ...set(9), ...Array.from({ length: n * 4 }, (_, k) => [...ZERO, ...set(16 + k)]).flat(),
    ...loop(get(8), load(), set(24), n > 1 ? [...get(8), ...get(5), ...ADD, ...load(), ...set(25)] : [], ...[0, 1, 2, 3].flatMap((k) => [get(10 + k), load(), set(26), ...Array.from({ length: n }, (_, p) => [...get(16 + p * 4 + k), ...get(24 + p), ...get(26), ...FMUL, ...FADD, ...set(16 + p * 4 + k)]), inc(10 + k, num(16))]), inc(8, num(16)), again(9, -16)),
    ...sum4(16, get(14)), ...(n > 1 ? sum4(20, [...get(14), ...get(7), ...ADD]) : [])];
  const rows = [...get(1), ...get(5), ...ADD, ...set(11), ...get(11), ...get(5), ...ADD, ...set(12), ...get(12), ...get(5), ...ADD, ...set(13)];
  const gemm = loop(
    get(0), set(8), get(3), set(14), get(4), set(15),
    // pixels two at a time, then the odd one out
    block(loop(get(15), num(2), [0x49, 0x0d, 1], rows, run(2), inc(8, get(5)), inc(14, get(7)), inc(14, get(7)), get(15), num(-2), ADD, set(15), [0x0c, 0])),
    block(get(15), [0x45, 0x0d, 0], rows, run(1)),
    get(1), get(5), num(2), [0x74], ADD, set(1), inc(2, num(16)), inc(3, num(16)), again(6, -1));
  // locals: 11 c 12 p 13 q 14 y 15 x | v128 16..19
  const lane = (n) => [...Array.from({ length: n }, (_, k) => [...get(2), ...get(11), ...ADD, ...load(k * 16), ...set(16 + k)]).flat(), ...get(0), ...get(11), ...ADD, ...set(12), ...get(1), ...get(11), ...ADD, ...set(13), ...get(5), ...set(14),
    ...loop(get(6), set(15), loop(...Array.from({ length: n }, (_, k) => [...get(16 + k), ...get(12), ...load(k * 16), ...get(13), ...load(k * 16), ...FMUL, ...FADD, ...set(16 + k)]), inc(12, get(9)), inc(13, get(7)), again(15, -1)), inc(12, get(8)), again(14, -1)),
    ...Array.from({ length: n }, (_, k) => [...get(3), ...get(11), ...ADD, ...get(16 + k), ...store(k * 16)]).flat(), ...inc(11, num(n * 16)), 0x0c, 0];
  const dw = loop(num(0), set(11), block(loop(get(11), num(64), ADD, get(7), [0x4b, 0x0d, 1], lane(4))), block(loop(get(11), get(7), [0x4f, 0x0d, 1], lane(1))), inc(0, get(10)), inc(3, get(7)), again(4, -1));
  const fn = (i32s, vs, b) => { const c = [2, i32s, 0x7f, vs, 0x7b, ...b, 0x0b]; return [...leb(c.length), ...c]; }, sec = (id, ...d) => { const f = d.flat(); return [id, ...leb(f.length), ...f]; }, str = (t) => [t.length, ...[...t].map((x) => x.charCodeAt(0))], sig = (n) => [0x60, n, ...Array(n).fill(0x7f), 0];
  return new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...sec(1, [2], sig(8), sig(11)), ...sec(2, [1], str('e'), str('m'), [2, 0, 1]), ...sec(3, [2, 0, 1]), ...sec(7, [2], str('gemm'), [0, 0], str('dw'), [0, 1]), ...sec(10, [2], fn(8, 12, gemm), fn(5, 4, dw))]);
})();
export let compiled = null; try { compiled = new WebAssembly.Module(KERNEL); } catch { /* no SIMD here: the plain loops below do the same job, slower */ }
export const quick = !!compiled;

/* ── a loaded model ──────────────────────────────────────────── */
export class Model {
  constructor(buf) {
    const b = new DataView(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength), m = new Tab(b, b.getUint32(0, true)), g = m.tabs(2)[0], bufs = m.tabs(4);
    const codes = m.tabs(1).map((c) => Math.max(c.u8(0), c.i32(3)));
    this.t = g.tabs(0).map((t) => { const shape = t.ints(0), raw = bufs[t.i32(2)]?.bytes(0); let data = null; if (raw?.length) data = [() => new Float32Array(raw.buffer), () => half(new Uint16Array(raw.buffer)), () => new Int32Array(raw.buffer)][t.u8(1)]?.() ?? raw; return { shape, n: size(shape), data, fixed: !!data }; });
    this.inputs = g.ints(1); this.outputs = g.ints(2); this.ops = [];
    for (const o of g.tabs(3)) {
      const type = NAMES[codes[o.i32(0)]]; if (!type) throw new Error('Unknown model step ' + codes[o.i32(0)]);
      const ins = o.ints(1), outs = o.ints(2); if (type === 'dequant' && this.t[ins[0]].fixed) { Object.assign(this.t[outs[0]], { data: this.t[ins[0]].data, fixed: true }); continue; }
      this.ops.push({ type, in: ins, out: outs[0], o: o.tab(4), raw: type === 'tconvBias' ? new Int32Array(o.bytes(5).buffer) : null });
    }
    this.plan();
  }
  /* Work out who needs which memory when, so big pictures of numbers get reused instead of piling up. */
  plan() {
    const T = this.t, root = T.map((_, i) => i), last = new Map(), up = (i) => (root[i] === i ? i : up(root[i]));
    for (const op of this.ops) if (op.type === 'reshape') root[op.out] = up(op.in[0]);
    this.ops.forEach((op, k) => { for (const i of [...op.in, op.out]) if (i >= 0 && !T[i].fixed) last.set(up(i), k); }); for (const i of this.outputs) last.set(up(i), Infinity);
    const slots = [], free = [], where = new Map(); let bytes = 1024;
    const take = (n) => { let bi = -1; free.forEach((s, i) => { if (slots[s] >= n && (bi < 0 || slots[s] < slots[free[bi]])) bi = i; }); if (bi >= 0) return free.splice(bi, 1)[0]; if (free.length) { let q = 0; free.forEach((s, i) => { if (slots[s] > slots[free[q]]) q = i; }); const s = free.splice(q, 1)[0]; slots[s] = n; return s; } slots.push(n); return slots.length - 1; };
    for (const i of this.inputs) where.set(up(i), take(T[i].n));
    this.ops.forEach((op, k) => { const r = up(op.out); if (!where.has(r)) where.set(r, take(T[op.out].n)); for (const [t, l] of last) if (l === k && where.has(t)) free.push(where.get(t)); });
    const off = slots.map((n) => { const at = bytes; bytes += ((n + 3) & ~3) * 4; return at; });
    let scratch = 0;
    const pack = (w, rows, len) => { const L = (len + 3) & ~3, O = (rows + 3) & ~3, at = bytes; bytes += L * O * 4; return { w, rows, len, L, O, at, b: 0 }; }, room = (n) => { scratch = Math.max(scratch, n * 4); };
    for (const op of this.ops) {
      const out = T[op.out].shape, f = T[op.in[1]];
      if (op.type === 'conv') { const [kn, kh, kw, kc] = f.shape, len = kh * kw * kc; op.k = pack(f.data, kn, len); op.k.b = bytes; bytes += op.k.O * 4; room(out[1] * out[2] * (op.k.L + op.k.O)); }
      if (op.type === 'dwconv' && op.o.i32(3, 1) === 1) { const [, kh, kw, C] = f.shape, C4 = (C + 3) & ~3, [, H, W] = T[op.in[0]].shape; op.d = { C4, at: bytes, b: bytes + kh * kw * C4 * 4 }; bytes += (kh * kw + 1) * C4 * 4; room((H + 2 * kh * op.o.i32(6, 1)) * (W + 2 * kw * op.o.i32(5, 1)) * C4 + (C4 === C ? 0 : out[1] * out[2] * C4)); }
      if (op.type === 'tconv' || op.type === 'tconvBias') this.phases(op, pack, room, (n) => { const at = bytes; bytes += n; return at; });
    }
    this.scratch = bytes; bytes += scratch;
    this.mem = compiled ? new WebAssembly.Memory({ initial: Math.ceil(bytes / 65536) + 1 }) : { buffer: new ArrayBuffer(bytes + 64) };
    this.F = new Float32Array(this.mem.buffer); const x = compiled && new WebAssembly.Instance(compiled, { e: { m: this.mem } }).exports; this.gemm = x ? x.gemm : (...a) => slowGemm(this.F, ...a); this.dw = x ? x.dw : (...a) => slowDw(this.F, ...a);
    T.forEach((t, i) => { if (t.fixed) return; const s = where.get(up(i)); if (s != null) { t.at = off[s]; t.data = this.F.subarray(off[s] >> 2, (off[s] >> 2) + t.n); } });
    const lay = (k) => { for (let o = 0; o < k.rows; o++) this.F.set(k.w.subarray(o * k.len, (o + 1) * k.len), (k.at >> 2) + o * k.L); };
    for (const op of this.ops) {
      if (op.k) { lay(op.k); const b = T[op.in[2]]?.data; if (b) this.F.set(b, op.k.b >> 2); }
      if (op.d) { const { C4, at, b } = op.d, f = T[op.in[1]], C = f.shape[3], n = f.n / C; for (let i = 0; i < n; i++) this.F.set(f.data.subarray(i * C, (i + 1) * C), (at >> 2) + i * C4); const q = T[op.in[2]]?.data; if (q) this.F.set(q, b >> 2); }
      if (op.ph) { for (const p of op.ph) if (p.k) lay(p.k); const b = op.type === 'tconv' ? T[op.in[3]]?.data : T[op.in[2]]?.data; if (b) this.F.set(b, op.bAt >> 2); }
    }
  }
  /* Upscaling: outputs that share a position within the step share a small ordinary filter. */
  phases(op, pack, room, take) {
    const T = this.t, a = T[op.type === 'tconv' ? op.in[2] : op.in[0]], w = T[op.in[1]], [, H, W, C] = a.shape, [, h, wd, O] = T[op.out].shape, [, kh, kw] = w.shape, [sw, sh] = op.raw ? [op.raw[1], op.raw[2]] : [op.o.i32(1), op.o.i32(2)], py = Math.max(0, (H - 1) * sh + kh - h) >> 1, px = Math.max(0, (W - 1) * sw + kw - wd) >> 1;
    op.ph = []; op.bAt = take(((O + 3) & ~3) * 4); op.g = { sw, sh, py, px };
    for (let r = 0; r < sh; r++) for (let q = 0; q < sw; q++) { const at = []; for (let y = 0; y < kh; y++) for (let x = 0; x < kw; x++) if ((r + py - y) % sh === 0 && (q + px - x) % sw === 0) at.push([y, x]); let k = null; if (at.length) { const d = new Float32Array(O * at.length * C); for (let o = 0; o < O; o++) at.forEach(([y, x], i) => d.set(w.data.subarray(((o * kh + y) * kw + x) * C, ((o * kh + y) * kw + x + 1) * C), (o * at.length + i) * C)); k = pack(d, O, at.length * C); room(Math.ceil(h / sh) * Math.ceil(wd / sw) * (k.L + k.O)); } op.ph.push({ r, q, at, k }); }
  }
  run(...inputs) {
    inputs.forEach((x, i) => this.t[this.inputs[i]].data.set(x));
    for (const op of this.ops) STEPS[op.type](this, op, this.t[op.out], ...op.in.map((i) => (i < 0 ? null : this.t[i])));
    return this.outputs.map((i) => this.t[i].data.slice());
  }
}
function slowGemm(F, a, w, bi, o, px, ib, blocks, step) {
  const L = ib >> 2; a >>= 2; w >>= 2; bi >>= 2; o >>= 2; step >>= 2;
  for (let k = 0; k < blocks * 4; k += 4) { const w0 = w + k * L, w1 = w0 + L, w2 = w1 + L, w3 = w2 + L; for (let p = 0, x = a, q = o + k; p < px; p++, x += L, q += step) { let s0 = F[bi + k], s1 = F[bi + k + 1], s2 = F[bi + k + 2], s3 = F[bi + k + 3]; for (let i = 0; i < L; i++) { const v = F[x + i]; s0 += v * F[w0 + i]; s1 += v * F[w1 + i]; s2 += v * F[w2 + i]; s3 += v * F[w3 + i]; } F[q] = s0; F[q + 1] = s1; F[q + 2] = s2; F[q + 3] = s3; } }
}
function slowDw(F, a, w, bi, o, px, kh, kw, cb, rs, cs, ps) {
  const C = cb >> 2; for (let p = 0; p < px; p++) { const x = (a + p * ps) >> 2, q = (o + p * cb) >> 2; for (let c = 0; c < C; c++) F[q + c] = F[(bi >> 2) + c]; let i = x, f = w >> 2; for (let y = 0; y < kh; y++, i += rs >> 2) for (let z = 0; z < kw; z++, i += cs >> 2, f += C) for (let c = 0; c < C; c++) F[q + c] += F[i + c] * F[f + c]; }
}
/* Work through the pixels in handfuls that fit in the fast part of memory. */
function sweep(m, from, k, bias, to, px, step) { const n = Math.max(4, Math.floor(16384 / k.L)); for (let p = 0; p < px; p += n) m.gemm(from + p * k.L * 4, k.at, bias, to + p * step, Math.min(n, px - p), k.L * 4, k.O >> 2, step); }

/* ── the steps ───────────────────────────────────────────────── */
const squash = (d, kind) => { if (kind === 1) for (let i = 0; i < d.length; i++) { if (d[i] < 0) d[i] = 0; } else if (kind === 3) for (let i = 0; i < d.length; i++) d[i] = d[i] < 0 ? 0 : d[i] > 6 ? 6 : d[i]; else if (kind === 2) for (let i = 0; i < d.length; i++) d[i] = d[i] < -1 ? -1 : d[i] > 1 ? 1 : d[i]; };
const lead = (same, n, out, k, st, dil = 1) => (same ? Math.max(0, (out - 1) * st + (k - 1) * dil + 1 - n) >> 1 : 0);
// Each formula gets its own loop, so the browser can compile it tightly.
const each1 = (f) => { const go = new Function('x', 'o', `for (let i = 0, n = o.length; i < n; i++) { const v = x[i]; o[i] = ${f}; }`); return (m, op, out, a) => go(a.data, out.data); };
function each2(f) { // element by element, with the smaller side stretched to fit
  const go = new Function('x', 'y', 'o', 'n', 'C', 'kind', `
    if (kind === 0) for (let i = 0; i < n; i++) { const a = x[i], b = y[i]; o[i] = ${f}; }
    else if (kind === 1) { const b = y[0]; for (let i = 0; i < n; i++) { const a = x[i]; o[i] = ${f}; } }
    else if (kind === 2) { const a = x[0]; for (let i = 0; i < n; i++) { const b = y[i]; o[i] = ${f}; } }
    else for (let i = 0; i < n; i += C) for (let c = 0; c < C; c++) { const a = x[i + c], b = y[c]; o[i + c] = ${f}; }`), one = new Function('a', 'b', 'return ' + f);
  return (m, op, out, a, b) => {
    const o = out.data, x = a.data, y = b.data, n = out.n, C = out.shape.at(-1);
    if (a.n === n && b.n === n) go(x, y, o, n, C, 0); else if (a.n === n && b.n === 1) go(x, y, o, n, C, 1); else if (a.n === 1 && b.n === n) go(x, y, o, n, C, 2); else if (a.n === n && b.n === C && b.shape.at(-1) === C) go(x, y, o, n, C, 3);
    else {
      const r = out.shape.length, sh = out.shape, st = (t) => { const s = [...Array(r - t.shape.length).fill(1), ...t.shape], q = []; let k = 1; for (let i = r - 1; i >= 0; i--) { q[i] = s[i] === 1 ? 0 : k; k *= s[i]; } return q; }, sa = st(a), sb = st(b), ix = new Int32Array(r); let pa = 0, pb = 0;
      for (let i = 0; i < n; i++) { o[i] = one(x[pa], y[pb]); for (let d = r - 1; d >= 0; d--) { ix[d]++; pa += sa[d]; pb += sb[d]; if (ix[d] < sh[d]) break; pa -= sa[d] * sh[d]; pb -= sb[d] * sh[d]; ix[d] = 0; } }
    }
    if (op.o && op.type !== 'sqdiff') squash(o, op.o.u8(0));
  };
}
const reduce = (avg) => (m, op, out, a, ax) => {
  const r = a.shape.length, on = new Set([...ax.data].map((v) => (v + r) % r)), o = out.data, x = a.data, st = []; let k = 1, cnt = 1; for (let i = r - 1; i >= 0; i--) if (on.has(i)) { st[i] = 0; cnt *= a.shape[i]; } else { st[i] = k; k *= a.shape[i]; }
  const ix = new Int32Array(r), acc = new Float64Array(out.n); let p = 0; for (let i = 0; i < a.n; i++) { acc[p] += x[i]; for (let d = r - 1; d >= 0; d--) { ix[d]++; p += st[d]; if (ix[d] < a.shape[d]) break; p -= st[d] * a.shape[d]; ix[d] = 0; } } for (let i = 0; i < out.n; i++) o[i] = avg ? acc[i] / cnt : acc[i];
};
const pool = (max) => (m, op, out, a) => {
  const [, H, W, C] = a.shape, [, h, w] = out.shape, same = op.o.u8(0) === 0, sw = op.o.i32(1), sh = op.o.i32(2), kw = op.o.i32(3), kh = op.o.i32(4), py = lead(same, H, h, kh, sh), px = lead(same, W, w, kw, sw), x = a.data, o = out.data, acc = new Float32Array(C);
  for (let i = 0, q = 0; i < h; i++) for (let j = 0; j < w; j++, q += C) { acc.fill(max ? -Infinity : 0); let n = 0; for (let y = Math.max(0, i * sh - py); y < Math.min(H, i * sh - py + kh); y++) for (let z = Math.max(0, j * sw - px); z < Math.min(W, j * sw - px + kw); z++) { n++; const p = (y * W + z) * C; if (max) for (let c = 0; c < C; c++) { const v = x[p + c]; if (v > acc[c]) acc[c] = v; } else for (let c = 0; c < C; c++) acc[c] += x[p + c]; } for (let c = 0; c < C; c++) o[q + c] = max ? acc[c] : acc[c] / n; }
  squash(o, op.o.u8(5));
};
function upconv(m, op, out, a) {
  const [, H, W, C] = a.shape, [, h, wd, O] = out.shape, { sw, sh, py, px } = op.g, F = m.F, x = a.data, o = out.data;
  for (const { r, q, at, k } of op.ph) {
    const rows = Math.ceil((h - r) / sh), cols = Math.ceil((wd - q) / sw); if (!k) { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) for (let c = 0; c < O; c++) o[((r + i * sh) * wd + q + j * sw) * O + c] = F[(op.bAt >> 2) + c]; continue; }
    let f = m.scratch >> 2; const gap = k.L - k.len, from = at.map(([y, z]) => [(r + py - y) / sh, (q + px - z) / sw]);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { for (let e = 0; e < from.length; e++) { const Y = i + from[e][0], X = j + from[e][1], ok = Y >= 0 && Y < H && X >= 0 && X < W, p = (Y * W + X) * C; for (let c = 0; c < C; c++) F[f++] = ok ? x[p + c] : 0; } for (let c = 0; c < gap; c++) F[f++] = 0; }
    sweep(m, m.scratch, k, op.bAt, f * 4, rows * cols, k.O * 4);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++, f += k.O) { const d = ((r + i * sh) * wd + q + j * sw) * O; for (let c = 0; c < O; c++) o[d + c] = F[f + c]; }
  }
}
const STEPS = {
  add: each2('a + b'), mul: each2('a * b'), sub: each2('a - b'), div: each2('a / b'), sqdiff: each2('(a - b) * (a - b)'),
  relu: each1('v < 0 ? 0 : v'), relu6: each1('v < 0 ? 0 : v > 6 ? 6 : v'), logistic: each1('1 / (1 + Math.exp(-v))'), neg: each1('-v'), sqrt: each1('Math.sqrt(v)'), rsqrt: each1('1 / Math.sqrt(v)'), hswish: each1('v <= -3 ? 0 : v >= 3 ? v : v * (v + 3) / 6'),
  mean: reduce(true), sum: reduce(false), maxpool: pool(true), avgpool: pool(false),
  reshape(m, op, out, a) { if (out.data !== a.data && a.fixed) out.data.set(a.data); },
  dequant(m, op, out, a) { out.data.set(a.data); },
  prelu(m, op, out, a, al) { const o = out.data, x = a.data, s = al.data, C = s.length; if (C === out.shape.at(-1)) for (let i = 0; i < o.length; i += C) for (let c = 0; c < C; c++) { const v = x[i + c]; o[i + c] = v < 0 ? v * s[c] : v; } else for (let i = 0; i < o.length; i++) o[i] = x[i] < 0 ? x[i] * s[i % C] : x[i]; },
  softmax(m, op, out, a) { const C = a.shape.at(-1), x = a.data, o = out.data, be = op.o?.f32(0, 1) ?? 1; for (let i = 0; i < a.n; i += C) { let mx = -Infinity, s = 0; for (let c = 0; c < C; c++) if (x[i + c] > mx) mx = x[i + c]; for (let c = 0; c < C; c++) s += o[i + c] = Math.exp((x[i + c] - mx) * be); for (let c = 0; c < C; c++) o[i + c] /= s; } },
  concat(m, op, out, ...xs) { const r = out.shape.length, ax = (op.o.i32(0) + r) % r, outer = size(out.shape.slice(0, ax)), inner = size(out.shape.slice(ax + 1)); let at = 0; for (let i = 0; i < outer; i++) for (const t of xs) { const n = t.shape[ax] * inner; out.data.set(t.data.subarray(i * n, (i + 1) * n), at); at += n; } },
  pad(m, op, out, a, p) { const [, H, W, C] = a.shape, [, , w, c2] = out.shape, q = p.data, o = out.data; o.fill(0); const [y0, x0, c0] = [q[2], q[4], q[6]]; for (let y = 0; y < H; y++) { if (!c0 && c2 === C) o.set(a.data.subarray(y * W * C, (y + 1) * W * C), ((y + y0) * w + x0) * C); else for (let x = 0; x < W; x++) o.set(a.data.subarray((y * W + x) * C, (y * W + x + 1) * C), ((y + y0) * w + x + x0) * c2 + c0); } },
  transpose(m, op, out, a, perm) { const r = a.shape.length, st = []; let k = 1; for (let i = r - 1; i >= 0; i--) { st[i] = k; k *= a.shape[i]; } const s = [...perm.data].map((d) => st[d]), sh = out.shape, ix = new Int32Array(r), o = out.data, x = a.data; let p = 0; for (let i = 0; i < out.n; i++) { o[i] = x[p]; for (let d = r - 1; d >= 0; d--) { ix[d]++; p += s[d]; if (ix[d] < sh[d]) break; p -= s[d] * sh[d]; ix[d] = 0; } } },
  slice(m, op, out, a, b, e, s) { const r = a.shape.length, bm = op.o.i32(0), em = op.o.i32(1), sm = op.o.i32(4), lo = [], cnt = [], st = []; let k = 1; for (let i = r - 1; i >= 0; i--) { st[i] = k; k *= a.shape[i]; } for (let i = 0; i < r; i++) { const n = a.shape[i], d = s.data[i]; let q = bm >> i & 1 ? 0 : b.data[i], z = em >> i & 1 ? n : e.data[i]; if (q < 0) q += n; if (z < 0) z += n; if (sm >> i & 1) z = q + 1; lo[i] = q; cnt[i] = Math.max(0, Math.ceil((Math.min(z, n) - q) / d)); st[i] *= d; } const ix = new Int32Array(r); let p = 0; k = 1; for (let i = r - 1; i >= 0; i--) { p += lo[i] * k; k *= a.shape[i]; } for (let i = 0; i < out.n; i++) { out.data[i] = a.data[p]; for (let d = r - 1; d >= 0; d--) { ix[d]++; p += st[d]; if (ix[d] < cnt[d]) break; p -= st[d] * cnt[d]; ix[d] = 0; } } },
  bilinear(m, op, out, a) {
    const [, H, W, C] = a.shape, [, h, w] = out.shape, al = op.o.u8(2), hp = op.o.u8(3), x = a.data, o = out.data, ax = (n, N) => { const s = al && n > 1 ? (N - 1) / (n - 1) : N / n, r = []; for (let i = 0; i < n; i++) { const v = hp ? (i + 0.5) * s - 0.5 : i * s, l = Math.max(0, Math.floor(v)); r.push([l, Math.min(Math.max(0, Math.ceil(v)), N - 1), v - l]); } return r; }, X = ax(w, W), Y = ax(h, H);
    for (let i = 0, q = 0; i < h; i++) { const [y0, y1, fy] = Y[i]; for (let j = 0; j < w; j++, q += C) { const [x0, x1, fx] = X[j], a0 = (y0 * W + x0) * C, a1 = (y0 * W + x1) * C, b0 = (y1 * W + x0) * C, b1 = (y1 * W + x1) * C, k0 = (1 - fy) * (1 - fx), k1 = (1 - fy) * fx, k2 = fy * (1 - fx), k3 = fy * fx; for (let c = 0; c < C; c++) o[q + c] = x[a0 + c] * k0 + x[a1 + c] * k1 + x[b0 + c] * k2 + x[b1 + c] * k3; } }
  },
  nearest(m, op, out, a) { const [, H, W, C] = a.shape, [, h, w] = out.shape, al = op.o.u8(0), hp = op.o.u8(1), f = (i, n, N) => { const s = al && n > 1 ? (N - 1) / (n - 1) : N / n, v = hp ? (i + 0.5) * s : i * s; return Math.min(N - 1, al ? Math.round(v) : Math.floor(v)); }; for (let i = 0, q = 0; i < h; i++) { const y = f(i, h, H); for (let j = 0; j < w; j++, q += C) { const p = (y * W + f(j, w, W)) * C; for (let c = 0; c < C; c++) out.data[q + c] = a.data[p + c]; } } },
  tconv(m, op, out, sh, w, a) { upconv(m, op, out, a); squash(out.data, op.o.u8(3)); },
  tconvBias(m, op, out, a) { upconv(m, op, out, a); },
  conv(m, op, out, a, f) {
    const [, H, W, C] = a.shape, [, h, w, O] = out.shape, [, kh, kw, kc] = f.shape, k = op.k, L = k.L, same = op.o.u8(0) === 0, sw = op.o.i32(1), sh = op.o.i32(2), dw = op.o.i32(4, 1), dh = op.o.i32(5, 1), F = m.F; if (kc !== C) throw new Error('Grouped step');
    let from = a.at, to = out.at, end = m.scratch;
    if (kh !== 1 || kw !== 1 || sw !== 1 || sh !== 1 || L !== C || from == null) { // lay each patch out flat
      const py = lead(same, H, h, kh, sh, dh), px = lead(same, W, w, kw, sw, dw), x = a.data; let q = m.scratch >> 2; from = m.scratch; const gap = L - kh * kw * C;
      for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { for (let y = 0; y < kh; y++) { const Y = i * sh - py + y * dh, on = Y >= 0 && Y < H; if (on && dw === 1) { let X = j * sw - px, n = kw; while (X < 0 && n) { for (let c = 0; c < C; c++) F[q++] = 0; X++; n--; } const n1 = Math.max(0, Math.min(n, W - X)), p = (Y * W + X) * C; for (let c = 0; c < n1 * C; c++) F[q++] = x[p + c]; for (let c = 0; c < (n - n1) * C; c++) F[q++] = 0; } else for (let z = 0; z < kw; z++) { const X = j * sw - px + z * dw, ok = on && X >= 0 && X < W, p = (Y * W + X) * C; for (let c = 0; c < C; c++) F[q++] = ok ? x[p + c] : 0; } } for (let c = 0; c < gap; c++) F[q++] = 0; }
      end = q * 4;
    }
    if (k.O !== O) to = end;
    sweep(m, from, k, k.b, to, h * w, k.O * 4);
    if (k.O !== O) { const o = out.data; let q = to >> 2; for (let i = 0; i < h * w; i++, q += k.O) for (let c = 0; c < O; c++) o[i * O + c] = F[q + c]; }
    squash(out.data, op.o.u8(3));
  },
  dwconv(m, op, out, a, f, bias) {
    const [, H, W, C] = a.shape, [, h, w, O] = out.shape, [, kh, kw] = f.shape, same = op.o.u8(0) === 0, sw = op.o.i32(1), sh = op.o.i32(2), mul = op.o.i32(3, 1), dw = op.o.i32(5, 1), dh = op.o.i32(6, 1), py = lead(same, H, h, kh, sh, dh), px = lead(same, W, w, kw, sw, dw), x = a.data, k = f.data, o = out.data, bi = bias?.data;
    if (op.d) { // give the picture a zero border, then every pixel is an ordinary one
      const { C4, at, b } = op.d, F = m.F, pw = (w - 1) * sw + (kw - 1) * dw + 1, ph = (h - 1) * sh + (kh - 1) * dh + 1, base = m.scratch >> 2, row = pw * C4; F.fill(0, base, base + ph * row);
      const cols = Math.min(W, pw - px); for (let y = 0; y < H && y + py < ph; y++) { const d = base + (y + py) * row + px * C4; if (C === C4) F.set(x.subarray(y * W * C, (y * W + cols) * C), d); else for (let j = 0; j < cols; j++) for (let c = 0; c < C; c++) F[d + j * C4 + c] = x[(y * W + j) * C + c]; }
      const tmp = m.scratch + ph * row * 4, to = C === C4 ? out.at : tmp; for (let i = 0; i < h; i++) m.dw(m.scratch + i * sh * row * 4, at, b, to + i * w * C4 * 4, w, kh, kw, C4 * 4, (row * dh - kw * dw * C4) * 4, dw * C4 * 4, sw * C4 * 4);
      if (C !== C4) for (let i = 0, q = to >> 2; i < h * w; i++, q += C4) for (let c = 0; c < C; c++) o[i * C + c] = F[q + c];
    } else for (let i = 0, q = 0; i < h; i++) for (let j = 0; j < w; j++, q += O) {
      if (bi) for (let c = 0; c < O; c++) o[q + c] = bi[c]; else for (let c = 0; c < O; c++) o[q + c] = 0;
      for (let y = 0; y < kh; y++) { const Y = i * sh - py + y * dh; if (Y < 0 || Y >= H) continue; for (let z = 0; z < kw; z++) { const X = j * sw - px + z * dw; if (X < 0 || X >= W) continue; const p = (Y * W + X) * C, r = (y * kw + z) * O; for (let c = 0, e = 0; c < C; c++) for (let d = 0; d < mul; d++, e++) o[q + e] += x[p + c] * k[r + e]; } }
    }
    squash(o, op.o.u8(4));
  },
};

/* A .task file is a plain zip with the models stored uncompressed inside. */
export function unzip(buf) {
  const u = new Uint8Array(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength), b = new DataView(u.buffer, u.byteOffset, u.byteLength), out = {}; let p = u.length - 22; while (p > 0 && b.getUint32(p, true) !== 0x06054b50) p--;
  let c = b.getUint32(p + 16, true); for (let i = b.getUint16(p + 10, true); i > 0; i--) { const n = b.getUint32(c + 20, true), nl = b.getUint16(c + 28, true), at = b.getUint32(c + 42, true), s = at + 30 + b.getUint16(at + 26, true) + b.getUint16(at + 28, true); out[new TextDecoder().decode(u.subarray(c + 46, c + 46 + nl))] = u.slice(s, s + n); c += 46 + nl + b.getUint16(c + 30, true) + b.getUint16(c + 32, true); }
  return out;
}
