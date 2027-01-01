// Cuts a subject out of a photo, on this computer. No upload, no download.
// GrabCut (Rother, Kolmogorov & Blake 2004): learn the colours inside and outside the box,
// find the cheapest border between them, then soften that border to follow the real edge.
const TERMINAL = -1, ORPHAN = -2;
export class Graph {
  constructor(n, m) { this.next = new Int32Array(n); this.parent = new Int32Array(n); this.first = new Int32Array(n); this.ts = new Int32Array(n); this.dist = new Int32Array(n); this.w = new Float64Array(n); this.t = new Uint8Array(n); this.n = n; this.edst = new Int32Array(m * 2 + 2); this.enext = new Int32Array(m * 2 + 2); this.ew = new Float64Array(m * 2 + 2); this.m = 2; }
  edge(i, j, w) { let e = this.m; this.edst[e] = j; this.enext[e] = this.first[i]; this.ew[e] = w; this.first[i] = e++; this.edst[e] = i; this.enext[e] = this.first[j]; this.ew[e] = w; this.first[j] = e++; this.m = e; }
  term(i, s, t) { this.w[i] += s - t; }
  run() {
    // next: 0 = not queued, -1 = end of queue, k = vertex k-1
    const { next, parent, first, ts, dist, w, t, edst, enext, ew, n } = this, orphans = []; let head = -1, tail = -1, cur = 0;
    const push = (v) => { next[v] = -1; if (head < 0) head = v; else next[tail] = v + 1; tail = v; };
    for (let v = 0; v < n; v++) { ts[v] = 0; next[v] = 0; if (w[v] !== 0) { dist[v] = 1; parent[v] = TERMINAL; t[v] = w[v] < 0 ? 1 : 0; push(v); } else parent[v] = 0; }
    for (;;) {
      let e0 = -1;
      while (head >= 0) {
        const v = head, vt = t[v];
        if (parent[v]) {
          for (let e = first[v]; e; e = enext[e]) {
            if (ew[e ^ vt] <= 0) continue; const u = edst[e];
            if (!parent[u]) { t[u] = vt; parent[u] = e ^ 1; ts[u] = ts[v]; dist[u] = dist[v] + 1; if (!next[u]) push(u); continue; }
            if (t[u] !== vt) { e0 = e ^ vt; break; }
            if (dist[u] > dist[v] + 1 && ts[u] <= ts[v]) { parent[u] = e ^ 1; ts[u] = ts[v]; dist[u] = dist[v] + 1; }
          }
          if (e0 > 0) break;
        }
        const nx = next[v]; next[v] = 0; head = nx > 0 ? nx - 1 : -1; if (head < 0) tail = -1;
      }
      if (e0 <= 0) break;
      let mn = ew[e0];
      for (let k = 1; k >= 0; k--) { let v = edst[e0 ^ k]; for (;;) { const e = parent[v]; if (e < 0) break; mn = Math.min(mn, ew[e ^ k]); v = edst[e]; } mn = Math.min(mn, Math.abs(w[v])); }
      ew[e0] -= mn; ew[e0 ^ 1] += mn;
      for (let k = 1; k >= 0; k--) {
        let v = edst[e0 ^ k];
        for (;;) { const e = parent[v]; if (e < 0) break; ew[e ^ (k ^ 1)] += mn; if ((ew[e ^ k] -= mn) <= 1e-9) { ew[e ^ k] = 0; orphans.push(v); parent[v] = ORPHAN; } v = edst[e]; }
        w[v] += mn * (1 - k * 2); if (Math.abs(w[v]) <= 1e-9) { w[v] = 0; orphans.push(v); parent[v] = ORPHAN; }
      }
      cur++;
      while (orphans.length) {
        const v = orphans.pop(), vt = t[v]; let best = 0x3fffffff, be = 0;
        for (let e = first[v]; e; e = enext[e]) {
          if (ew[e ^ (vt ^ 1)] <= 0) continue; let u = edst[e]; if (t[u] !== vt || !parent[u]) continue;
          let d = 0; for (;;) { if (ts[u] === cur) { d += dist[u]; break; } const p = parent[u]; d++; if (p < 0) { if (p === ORPHAN) d = 0x3ffffffe; else { ts[u] = cur; dist[u] = 1; } break; } u = edst[p]; }
          if (++d < 0x3fffffff) { if (d < best) { best = d; be = e; } for (u = edst[e]; ts[u] !== cur; u = edst[parent[u]]) { ts[u] = cur; dist[u] = --d; } }
        }
        if ((parent[v] = be) > 0) { ts[v] = cur; dist[v] = best; continue; }
        ts[v] = 0;
        for (let e = first[v]; e; e = enext[e]) { const u = edst[e], p = parent[u]; if (t[u] !== vt || !p) continue; if (ew[e ^ (vt ^ 1)] > 0 && !next[u]) push(u); if (p > 0 && edst[p] === v) { orphans.push(u); parent[u] = ORPHAN; } }
      }
    }
  }
  source(i) { return this.parent[i] !== 0 && this.t[i] === 0; }
}
const K = 5;
function kmeans(px, idx) {
  const c = new Float64Array(K * 3), lab = new Uint8Array(idx.length); if (!idx.length) return { lab };
  let seed = 9; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, d2 = new Float64Array(idx.length).fill(1e12);
  let p = idx[Math.floor(R() * idx.length)];
  for (let k = 0; k < K; k++) {
    c[k * 3] = px[p * 3]; c[k * 3 + 1] = px[p * 3 + 1]; c[k * 3 + 2] = px[p * 3 + 2]; let s = 0;
    for (let i = 0; i < idx.length; i++) { const q = idx[i] * 3, d = (px[q] - c[k * 3]) ** 2 + (px[q + 1] - c[k * 3 + 1]) ** 2 + (px[q + 2] - c[k * 3 + 2]) ** 2; if (d < d2[i]) d2[i] = d; s += d2[i]; }
    let r = R() * s, i = 0; while (i < idx.length - 1 && (r -= d2[i]) > 0) i++; p = idx[i];
  }
  for (let it = 0; it < 8; it++) {
    const s = new Float64Array(K * 4);
    for (let i = 0; i < idx.length; i++) { const q = idx[i] * 3; let b = 1e18, bk = 0; for (let k = 0; k < K; k++) { const d = (px[q] - c[k * 3]) ** 2 + (px[q + 1] - c[k * 3 + 1]) ** 2 + (px[q + 2] - c[k * 3 + 2]) ** 2; if (d < b) { b = d; bk = k; } } lab[i] = bk; s[bk * 4]++; s[bk * 4 + 1] += px[q]; s[bk * 4 + 2] += px[q + 1]; s[bk * 4 + 3] += px[q + 2]; }
    for (let k = 0; k < K; k++) if (s[k * 4]) for (let j = 0; j < 3; j++) c[k * 3 + j] = s[k * 4 + 1 + j] / s[k * 4];
  }
  return { lab };
}
function learn(px, idx, lab) {
  const g = [];
  for (let k = 0; k < K; k++) {
    let n = 0, a = 0, b = 0, c = 0; for (let i = 0; i < idx.length; i++) if (lab[i] === k) { const q = idx[i] * 3; n++; a += px[q]; b += px[q + 1]; c += px[q + 2]; }
    if (n < 2) { g.push(null); continue; } a /= n; b /= n; c /= n; const S = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < idx.length; i++) if (lab[i] === k) { const q = idx[i] * 3, x = px[q] - a, y = px[q + 1] - b, z = px[q + 2] - c; S[0] += x * x; S[1] += x * y; S[2] += x * z; S[3] += y * y; S[4] += y * z; S[5] += z * z; }
    for (let j = 0; j < 6; j++) S[j] /= n; S[0] += 4; S[3] += 4; S[5] += 4;
    const [A, B, C, D, E, F] = S, det = A * (D * F - E * E) - B * (B * F - C * E) + C * (B * E - C * D);
    g.push({ m: [a, b, c], p: n / idx.length / Math.sqrt(det), i: [(D * F - E * E) / det, (C * E - B * F) / det, (B * E - C * D) / det, (A * F - C * C) / det, (B * C - A * E) / det, (A * D - B * B) / det] });
  }
  return g;
}
const prob = (g, r, gg, b) => { const x = r - g.m[0], y = gg - g.m[1], z = b - g.m[2], I = g.i; return g.p * Math.exp(-0.5 * (x * x * I[0] + y * y * I[3] + z * z * I[5] + 2 * (x * y * I[1] + x * z * I[2] + y * z * I[4]))); };
const total = (G, r, g, b) => { let s = 0; for (const q of G) if (q) s += prob(q, r, g, b); return s; };
const pick = (G, r, g, b) => { let k = 0, m = -1; G.forEach((q, i) => { if (q) { const p = prob(q, r, g, b); if (p > m) { m = p; k = i; } } }); return k; };

/* rgba w×h; box in pixels; marks: 1 keep, 2 remove, 0 undecided. Returns a hard mask (0/1). */
export function grabcut(rgba, w, h, box, marks, iters = 4) {
  const N = w * h, px = new Float64Array(N * 3), tri = new Uint8Array(N); // 0 sure out, 1 sure in, 2 probably out, 3 probably in
  for (let i = 0; i < N; i++) { px[i * 3] = rgba[i * 4]; px[i * 3 + 1] = rgba[i * 4 + 1]; px[i * 3 + 2] = rgba[i * 4 + 2]; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; tri[i] = x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h ? 3 : 0; if (marks) { if (marks[i] === 1) tri[i] = 1; else if (marks[i] === 2) tri[i] = 0; } }
  const D = [[1, 0, 1], [1, 1, Math.SQRT1_2], [0, 1, 1], [-1, 1, Math.SQRT1_2]]; let sum = 0, cnt = 0;
  const diff = (i, j) => (px[i * 3] - px[j * 3]) ** 2 + (px[i * 3 + 1] - px[j * 3 + 1]) ** 2 + (px[i * 3 + 2] - px[j * 3 + 2]) ** 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of D) { const X = x + dx, Y = y + dy; if (X < 0 || X >= w || Y >= h) continue; sum += diff(y * w + x, Y * w + X); cnt++; }
  const beta = cnt / (2 * sum || 1), gamma = 50;
  const split = () => { const a = [], b = []; for (let i = 0; i < N; i++) (tri[i] & 1 ? a : b).push(i); return [a, b]; };
  let [fi, bi] = split(); if (!fi.length || !bi.length) return Uint8Array.from(tri, (v) => v & 1);
  let F = learn(px, fi, kmeans(px, fi).lab), B = learn(px, bi, kmeans(px, bi).lab);
  for (let it = 0; it < iters; it++) {
    [fi, bi] = split(); if (!fi.length || !bi.length) break;
    F = learn(px, fi, Uint8Array.from(fi, (i) => pick(F, px[i * 3], px[i * 3 + 1], px[i * 3 + 2]))); B = learn(px, bi, Uint8Array.from(bi, (i) => pick(B, px[i * 3], px[i * 3 + 1], px[i * 3 + 2])));
    const G = new Graph(N, N * 4);
    for (let i = 0; i < N; i++) { if (tri[i] === 1) G.term(i, 1e6, 0); else if (tri[i] === 0) G.term(i, 0, 1e6); else { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2]; G.term(i, Math.min(200, -Math.log(total(B, r, g, b) + 1e-80)), Math.min(200, -Math.log(total(F, r, g, b) + 1e-80))); } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy, q] of D) { const X = x + dx, Y = y + dy; if (X < 0 || X >= w || Y >= h) continue; const i = y * w + x, j = Y * w + X; G.edge(i, j, gamma * q * Math.exp(-beta * diff(i, j))); }
    G.run(); let ch = 0;
    for (let i = 0; i < N; i++) if (tri[i] > 1) { const v = G.source(i) ? 3 : 2; if (v !== tri[i]) { tri[i] = v; ch++; } }
    if (ch < N * 0.0006) break;
  }
  const m = Uint8Array.from(tri, (v) => v & 1); tidy(m, w, h, marks); return m;
}
/* The same idea when something has already had a look: belong says how likely each spot is to be part of the subject (0..1).
   Only the doubtful edge is worked out, so it is many times quicker. */
export function follow(rgba, w, h, belong, iters = 2, trust = 2.2) {
  const N = w * h, px = new Float64Array(N * 3), m = new Uint8Array(N), at = new Int32Array(N).fill(-1), open = []; for (let i = 0; i < N; i++) { px[i * 3] = rgba[i * 4]; px[i * 3 + 1] = rgba[i * 4 + 1]; px[i * 3 + 2] = rgba[i * 4 + 2]; m[i] = belong[i] > 0.5 ? 1 : 0; if (belong[i] > 0.08 && belong[i] < 0.85) { at[i] = open.length; open.push(i); } }
  const D = [[1, 0, 1], [1, 1, Math.SQRT1_2], [0, 1, 1], [-1, 1, Math.SQRT1_2]], diff = (i, j) => (px[i * 3] - px[j * 3]) ** 2 + (px[i * 3 + 1] - px[j * 3 + 1]) ** 2 + (px[i * 3 + 2] - px[j * 3 + 2]) ** 2; let sum = 0, cnt = 0;
  for (let y = 0; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) for (const [dx, dy] of D) { sum += diff(y * w + x, (y + dy) * w + x + dx); cnt++; }
  const beta = cnt / (2 * sum || 1), gamma = 50; if (!open.length) return m;
  for (let it = 0; it < iters; it++) {
    const a = [], b = []; for (let i = 0; i < N; i++) (m[i] ? a : b).push(i); if (a.length < 20 || b.length < 20) break;
    const few = (q) => { const k = Math.ceil(q.length / 9000); return k < 2 ? q : q.filter((_, i) => i % k === 0); }, fa = few(a), fb = few(b), F = learn(px, fa, kmeans(px, fa).lab), B = learn(px, fb, kmeans(px, fb).lab), G = new Graph(open.length, open.length * 4);
    open.forEach((i, k) => {
      const r = px[i * 3], g = px[i * 3 + 1], bl = px[i * 3 + 2], p = Math.max(0.01, Math.min(0.99, belong[i])); G.term(k, Math.min(200, -Math.log(total(B, r, g, bl) + 1e-80)) - trust * Math.log(1 - p), Math.min(200, -Math.log(total(F, r, g, bl) + 1e-80)) - trust * Math.log(p));
      const x = i % w, y = (i / w) | 0; for (const [dx, dy, q] of D) for (const s of [1, -1]) { const X = x + dx * s, Y = y + dy * s; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X, v = gamma * q * Math.exp(-beta * diff(i, j)); if (at[j] >= 0) { if (s > 0) G.edge(k, at[j], v); } else if (belong[j] > 0.5) G.term(k, v, 0); else G.term(k, 0, v); }
    });
    G.run(); let ch = 0; open.forEach((i, k) => { const v = G.source(k) ? 1 : 0; if (v !== m[i]) { m[i] = v; ch++; } }); if (ch < N * 0.0006) break;
  }
  tidy(m, w, h, null); return m;
}
/* Drop stray specks and fill pinholes, but never undo a brush mark. */
function tidy(m, w, h, marks) {
  for (const want of [1, 0]) {
    const seen = new Uint8Array(w * h), groups = []; let big = 0;
    for (let s = 0; s < w * h; s++) if (!seen[s] && m[s] === want) { const q = [s]; seen[s] = 1; let edge = false, held = false; for (let k = 0; k < q.length; k++) { const i = q[k], x = i % w, y = (i / w) | 0; if (!x || !y || x === w - 1 || y === h - 1) edge = true; if (marks?.[i]) held = true; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && m[j] === want) { seen[j] = 1; q.push(j); } } groups.push({ q, edge, held }); big = Math.max(big, q.length); }
    for (const g of groups) if (!g.held && (want ? g.q.length < big * 0.04 : !g.edge && g.q.length < w * h * 0.0015)) for (const i of g.q) m[i] = 1 - want;
  }
}
/* Guided filter: stretch the small mask to full size so its edge follows the photo's own edge. */
export function refine(rgba, W, H, mask, w, h) {
  const N = W * H, I = new Float32Array(N), P = new Float32Array(N);
  for (let i = 0; i < N; i++) I[i] = (rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114) / 255;
  for (let y = 0; y < H; y++) { const fy = Math.max(0, Math.min(h - 1.001, (y + 0.5) * h / H - 0.5)), y0 = fy | 0, b = fy - y0; for (let x = 0; x < W; x++) { const fx = Math.max(0, Math.min(w - 1.001, (x + 0.5) * w / W - 0.5)), x0 = fx | 0, a = fx - x0, k = y0 * w + x0; P[y * W + x] = (mask[k] * (1 - a) + mask[k + 1] * a) * (1 - b) + (mask[k + w] * (1 - a) + mask[k + w + 1] * a) * b; } }
  const r = Math.max(2, Math.round(1.6 * W / w)), box = (A) => { const T = new Float32Array(N), O = new Float32Array(N); for (let y = 0; y < H; y++) { let s = 0, n = 0; for (let x = -r; x < W; x++) { if (x + r < W) { s += A[y * W + x + r]; n++; } if (x - r - 1 >= 0) { s -= A[y * W + x - r - 1]; n--; } if (x >= 0) T[y * W + x] = s / n; } } for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let y = -r; y < H; y++) { if (y + r < H) { s += T[(y + r) * W + x]; n++; } if (y - r - 1 >= 0) { s -= T[(y - r - 1) * W + x]; n--; } if (y >= 0) O[y * W + x] = s / n; } } return O; };
  const mul = (A, B) => { const O = new Float32Array(N); for (let i = 0; i < N; i++) O[i] = A[i] * B[i]; return O; };
  const mI = box(I), mP = box(P), cIP = box(mul(I, P)), cII = box(mul(I, I)), a = new Float32Array(N), b = new Float32Array(N);
  for (let i = 0; i < N; i++) { a[i] = (cIP[i] - mI[i] * mP[i]) / (cII[i] - mI[i] * mI[i] + 1e-4); b[i] = mP[i] - a[i] * mI[i]; }
  const A = box(a), B = box(b), out = new Uint8ClampedArray(N);
  // Pull the edge in a hair, so no rim of the old background comes along.
  for (let i = 0; i < N; i++) { let v = (A[i] * I[i] + B[i] - 0.42) / 0.4; v = v < 0 ? 0 : v > 1 ? 1 : v; out[i] = v * v * (3 - 2 * v) * 255; }
  return out;
}
if (typeof self !== 'undefined' && typeof window === 'undefined' && typeof self.postMessage === 'function') self.onmessage = ({ data: d }) => {
  const mask = grabcut(d.small, d.w, d.h, d.box, d.marks); const alpha = refine(d.full, d.W, d.H, mask, d.w, d.h);
  self.postMessage({ id: d.id, alpha }, [alpha.buffer]);
};
