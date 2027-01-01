// Lifts people (and cartoon people) off their background with nothing to draw:
// find them, look again up close, then let the picture's own colours settle the doubtful edge.
import { Model } from './ml/tflite.js';
import { patch } from './ml/faces.js';
import { follow, refine } from './cutout.worker.js';
let net = null;
export const useModel = (bytes) => { net = new Model(bytes); };
const S = 256, N = S * S, mix = (p, u, v) => { const x = Math.max(0, Math.min(S - 1.001, u * S - 0.5)), y = Math.max(0, Math.min(S - 1.001, v * S - 0.5)), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * S + i; return (p[k] * (1 - a) + p[k + 1] * a) * (1 - b) + (p[k + S] * (1 - a) + p[k + S + 1] * a) * b; };
/* Separate shapes in a mask, biggest first. */
function shapes(p, cut = 0.5) {
  const seen = new Uint8Array(N), out = []; for (let s = 0; s < N; s++) if (!seen[s] && p[s] > cut) { const q = [s]; seen[s] = 1; let x0 = S, y0 = S, x1 = 0, y1 = 0; for (let k = 0; k < q.length; k++) { const i = q[k], x = i % S, y = (i / S) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const j of [x ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, i + S]) if (j >= 0 && j < N && !seen[j] && p[j] > cut) { seen[j] = 1; q.push(j); } } out.push({ q, x0, y0, x1, y1, n: q.length }); }
  return out.sort((a, b) => b.n - a.n);
}
/* Roughly where the head is, from the shape alone. Helps when sunglasses or a hat hide the face. Returns 0..1 of the picture. */
export function headIn(on, b) {
  const wide = b.x1 - b.x0 + 1, tall = b.y1 - b.y0 + 1, H = Math.max(6, Math.round(Math.min(tall * 0.5, wide * 0.7))), rows = []; for (let y = b.y0 + Math.round(H * 0.15); y < b.y0 + H * 0.6; y++) { let n = 0, sx = 0; for (let x = b.x0; x <= b.x1; x++) if (on[y * S + x]) { n++; sx += x; } if (n) rows.push([n, sx / n]); }
  if (!rows.length) return null; const mid = (k) => rows.map((r) => r[k]).sort((p, q) => p - q)[rows.length >> 1], w = mid(0), x = mid(1); return { x: (x - w * 0.36) / S, y: (b.y0 + w * 0.24) / S, w: w * 0.72 / S, h: w * 0.8 / S };
}
/* One quick look: is somebody in this picture, how much of it do they fill, and where is their head? */
export function find(img) {
  const p = net.run(patch(img, img.w / 2, img.h / 2, img.w, 0, S, 0, 1, undefined, img.h))[0], all = shapes(p); if (!all.length || all[0].n < 500) return null; const [m] = all, on = new Uint8Array(N); let sure = 0, n = 0; for (const i of m.q) on[i] = 1; for (let i = 0; i < N; i++) if (p[i] > 0.05) { sure += Math.abs(p[i] - 0.5) * 2; n++; }
  return m.n / N > 0.94 ? null : { share: m.n / N, sure: sure / n, head: headIn(on, m) };
}
/* Cartoons have a dark line round everybody, so what is behind them is whatever can be reached from the top without crossing one. For somebody the same colour as the sky, where the net sees nobody at all. */
export function inked(img, head) {
  if (!head) return null; const { w: W, h: H } = img, k = Math.min(1, 800 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k), n = w * h, c = new Float32Array(n * 3), lum = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, m = 0; for (let v = y * H / h | 0; v < Math.max((y * H / h | 0) + 1, (y + 1) * H / h | 0); v++) for (let u = x * W / w | 0; u < Math.max((x * W / w | 0) + 1, (x + 1) * W / w | 0); u++) { const q = (v * W + u) * 4; r += img.data[q]; g += img.data[q + 1]; b += img.data[q + 2]; m++; } const i = y * w + x; c[i * 3] = r / m; c[i * 3 + 1] = g / m; c[i * 3 + 2] = b / m; lum[i] = (0.3 * r + 0.59 * g + 0.11 * b) / m; }
  const closeUp = head.h >= 0.42;
  const seeds = [];
  for (let x = 0; x < w; x++) if (x < (head.x - (closeUp ? 0.22 : 0.6) * head.w) * w || x > (head.x + (closeUp ? 1.22 : 1.6) * head.w) * w) seeds.push(w + x);
  if (closeUp) { // big cartoon close-ups often fill the top edge, so also seed from open upper-left / upper-right sky edges
    for (let y = 2; y < h * 0.58; y += 2) {
      if (head.x > 0.08) seeds.push(y * w + 1);
      if (head.x + head.w < 0.92) seeds.push(y * w + w - 2);
    }
  }
  if (seeds.length < w * (closeUp ? 0.08 : 0.3)) return null;
  const sky = seeds.map((i) => lum[i]).sort((a, b) => a - b)[seeds.length >> 1], line = sky * 0.5, mid = Math.min(h - 1, (head.y + head.h / 2) * h | 0) * w + Math.min(w - 1, (head.x + head.w / 2) * w | 0); if (sky < 60) return null;
  for (const step of [44, 32, 22, 14]) {
    const out = new Uint8Array(n), q = []; for (const i of seeds) if (lum[i] > line) { out[i] = 1; q.push(i); } if (q.length < seeds.length * 0.7) continue;
    for (let a = 0; a < q.length; a++) { const i = q[a], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !out[j] && lum[j] > line && Math.abs(c[i * 3] - c[j * 3]) + Math.abs(c[i * 3 + 1] - c[j * 3 + 1]) + Math.abs(c[i * 3 + 2] - c[j * 3 + 2]) < step) { out[j] = 1; q.push(j); } }
    const part = (m, u0, v0, u1, v1) => { let s = 0, t = 0; for (let y = Math.max(0, v0 * h | 0); y < Math.min(h, v1 * h); y++) for (let x = Math.max(0, u0 * w | 0); x < Math.min(w, u1 * w); x++) { t++; s += m[y * w + x]; } return t ? s / t : 0; };
    const L = head.x + 0.2 * head.w, R = head.x + 0.8 * head.w; if (out[mid] || part(out, L, head.y, R, head.y + 0.9 * head.h) > 0.2 || (!closeUp && part(out, L, head.y - 0.16 * head.h, R, head.y) > 0.5)) continue; // it ran in through a gap in the line: go again, more careful
    const mine = new Uint8Array(n), m = [mid]; mine[mid] = 1; for (let a = 0; a < m.length; a++) { const i = m[a], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !mine[j] && !out[j]) { mine[j] = 1; m.push(j); } }
    const share = m.length / n; if (share < 0.04 || share > (closeUp ? 0.84 : 0.72)) continue; let rim = 0, dark = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, up = 0, near = 0, side = 0, thin = 0;
    for (const i of m) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (y < (head.y + head.h) * h) { up++; if (Math.abs(x / w - head.x - head.w / 2) < 2.5 * head.w) near++; const gone = (d) => { for (let s = 1; s < 5; s++) if (out[i + s * d]) return true; return false; }; if (x > 4 && x < w - 5 && y > 4 && y < h - 5 && ((gone(1) && gone(-1)) || (gone(w) && gone(-w)))) thin++; } if (!x || x === w - 1) side++; if (!x || !y || x === w - 1 || y === h - 1 || !(out[i - 1] || out[i + 1] || out[i - w] || out[i + w])) continue; rim++; let low = 255; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < w && Y < h) low = Math.min(low, lum[Y * w + X]); } if (low < line) dark++; }
    if (!rim || dark / rim < (closeUp ? 0.7 : 0.8) || (!closeUp && y0 < 2) || near < up * 0.8 || side > h * (closeUp ? 0.35 : 0.02) || thin > up * 0.06) continue; // no line round it, the frame cuts their head off, the scenery came along, or all that is left of the hair is its outline
    x0 = Math.max(0, x0 - 6); y0 = Math.max(0, y0 - 6); x1 = Math.min(w, x1 + 7); y1 = Math.min(h, y1 + 7); const sw = x1 - x0, sh = y1 - y0, bx = Math.round(x0 * W / w), by = Math.round(y0 * H / h), bw = Math.min(W, Math.round(x1 * W / w)) - bx, bh = Math.min(H, Math.round(y1 * H / h)) - by, mask = new Uint8Array(sw * sh), crop = new Uint8ClampedArray(bw * bh * 4); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) mask[y * sw + x] = mine[(y + y0) * w + x + x0]; for (let y = 0; y < bh; y++) crop.set(img.data.subarray(((y + by) * W + bx) * 4, ((y + by) * W + bx + bw) * 4), y * bw * 4);
    const edge = refine(crop, bw, bh, mask, sw, sh), alpha = new Uint8ClampedArray(W * H); for (let y = 0; y < bh; y++) alpha.set(edge.subarray(y * bw, (y + 1) * bw), (y + by) * W + bx); return { alpha, share, sure: dark / rim, people: 1, rough: false, head: null };
  }
  return null;
}
/* The net first, and the drawn line where the net sees nobody or only makes a rough job of it. */
export function lift(img, face = null, head = face) {
  const r = people(img, face); if (r && !r.rough) return r; const k = inked(img, head); if (!k || !r) return k ?? r; let both = 0, net = 0; for (let i = 0; i < k.alpha.length; i += 7) if (r.alpha[i] > 128) { net++; if (k.alpha[i] > 128) both++; } return both > 0.85 * net ? k : r; // the line has to hold everything the net was sure of
}
/* img: { data, w, h }. face, if known, says whose shape to keep. Returns alpha for the whole picture, or null when nobody is there. */
export function people(img, face = null) {
  const { w, h } = img, first = net.run(patch(img, w / 2, h / 2, w, 0, S, 0, 1, undefined, h))[0].slice(), all = shapes(first); if (!all.length || all[0].n < 500) return null;
  const at = face ? Math.min(S - 1, (face.y + face.h / 2) * S | 0) * S + Math.min(S - 1, (face.x + face.w / 2) * S | 0) : -1, main = all.find((b) => at >= 0 && b.q.includes(at)) ?? all[0], keep = all.filter((b) => b === main || b.n > main.n * 0.4), share = keep.reduce((a, b) => a + b.n, 0) / N; if (share > 0.94 || (face && !keep.some((b) => at >= 0 && first[at] > 0.4))) return null;
  const mine = new Uint8Array(N); for (const b of keep) for (const i of b.q) mine[i] = 1;
  const near = new Uint8Array(N); for (let i = 0; i < N; i++) if (mine[i]) { const x = i % S, y = (i / S) | 0; for (let b = Math.max(0, y - 6); b <= Math.min(S - 1, y + 6); b += 3) for (let a = Math.max(0, x - 6); a <= Math.min(S - 1, x + 6); a += 3) near[b * S + a] = 1; }
  for (let i = 0; i < N; i++) { const x = i % S, y = (i / S) | 0; if (!near[Math.min(S - 1, Math.round(y / 3) * 3) * S + Math.min(S - 1, Math.round(x / 3) * 3)] && !mine[i]) first[i] = Math.min(first[i], 0.05); }
  const X0 = Math.max(0, Math.min(...keep.map((b) => b.x0)) - 12) / S, Y0 = Math.max(0, Math.min(...keep.map((b) => b.y0)) - 12) / S, X1 = Math.min(S, Math.max(...keep.map((b) => b.x1)) + 13) / S, Y1 = Math.min(S, Math.max(...keep.map((b) => b.y1)) + 13) / S;
  const second = net.run(patch(img, (X0 + X1) / 2 * w, (Y0 + Y1) / 2 * h, (X1 - X0) * w, 0, S, 0, 1, undefined, (Y1 - Y0) * h))[0];
  // Everything from here on happens inside the crop.
  const bx = Math.floor(X0 * w), by = Math.floor(Y0 * h), bw = Math.min(w, Math.ceil(X1 * w)) - bx, bh = Math.min(h, Math.ceil(Y1 * h)) - by, crop = new Uint8ClampedArray(bw * bh * 4); for (let y = 0; y < bh; y++) crop.set(img.data.subarray(((y + by) * w + bx) * 4, ((y + by) * w + bx + bw) * 4), y * bw * 4);
  const k = Math.min(1, 440 / Math.max(bw, bh)), sw = Math.max(8, Math.round(bw * k)), sh = Math.max(8, Math.round(bh * k)), small = new Uint8ClampedArray(sw * sh * 4), belong = new Float32Array(sw * sh), once = new Float32Array(sw * sh); let sure = 0, n = 0;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let r = 0, g = 0, b = 0, c = 0; for (let v = y * bh / sh | 0; v < Math.max((y * bh / sh | 0) + 1, (y + 1) * bh / sh | 0); v++) for (let u = x * bw / sw | 0; u < Math.max((x * bw / sw | 0) + 1, (x + 1) * bw / sw | 0); u++) { const q = (v * bw + u) * 4; r += crop[q]; g += crop[q + 1]; b += crop[q + 2]; c++; }
    const o = y * sw + x; small[o * 4] = r / c; small[o * 4 + 1] = g / c; small[o * 4 + 2] = b / c; small[o * 4 + 3] = 255;
    const u = (bx + (x + 0.5) / sw * bw) / w, v = (by + (y + 0.5) / sh * bh) / h, a = mix(first, u, v), z = mix(second, (u - X0) / (X1 - X0), (v - Y0) / (Y1 - Y0)), p = a * 0.4 + z * 0.6; once[o] = a; belong[o] = a < 0.06 ? Math.min(p, 0.3) : p; if (p > 0.05) { sure += Math.abs(p - 0.5) * 2; n++; }
  }
  // A shape that runs into the side of the closer look is furniture, not a person. Then only what the first look saw may stay.
  const walls = (m) => { const side = (len, at) => { let c = 0; for (let i = 0; i < len; i++) if (m[at(i)] > 0.5) c++; return c / len; }; return Math.max(by > 0 ? side(sw, (i) => i) : 0, by + bh < h ? side(sw, (i) => (sh - 1) * sw + i) : 0, bx > 0 ? side(sh, (i) => i * sw) : 0, bx + bw < w ? side(sh, (i) => i * sw + sw - 1) : 0); };
  if (walls(belong) > 0.05) for (let i = 0; i < belong.length; i++) belong[i] = Math.min(belong[i], once[i]);
  const mask = follow(small, sw, sh, belong), ragged = walls(mask) > 0.05, edge = refine(crop, bw, bh, mask, sw, sh), alpha = new Uint8ClampedArray(w * h); let area = 0; for (let i = 0; i < mask.length; i++) area += mask[i]; if (area < mask.length * 0.03) return null;
  for (let y = 0; y < bh; y++) alpha.set(edge.subarray(y * bw, (y + 1) * bw), (y + by) * w + bx);
  // Rough means: do not use it without being asked. The frame cut their head off, the edge is a guess, or furniture came along.
  let top = 0; for (let x = 0; x < w; x++) if (alpha[w * 2 + x] > 128) top++; const good = n ? sure / n : 0, rough = ragged || good < 0.8 || top > w * 0.02 || (!!face && (face.y + face.h > 1.02 || face.x < -0.06 || face.x + face.w > 1.06));
  return { alpha, share, sure: good, people: keep.length, rough, head: headIn(mine, main) };
}
if (typeof self !== 'undefined' && typeof window === 'undefined' && typeof self.postMessage === 'function' && typeof process === 'undefined') {
  const ready = fetch(new URL('../models/selfie_segmenter.tflite', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => useModel(new Uint8Array(b)));
  self.onmessage = async ({ data: m }) => { let r = null; try { await ready; const im = { data: new Uint8ClampedArray(m.buf), w: m.w, h: m.h }; r = m.quick ? find(im) : lift(im, m.face, m.head); } catch (e) { r = { error: String(e) }; } self.postMessage({ id: m.id, ...(r ?? { none: true }) }, r?.alpha ? [r.alpha.buffer] : []); };
}
