// Finds faces and reads their expressions. Pictures come in as { data: RGBA bytes, w, h }.
import { Model, unzip } from './tflite.js';

/* A square patch of the picture, turned to any angle, as the numbers a model wants. */
export function patch(img, cx, cy, side, turn, n, lo, hi, out = new Float32Array(n * n * 3), sideY = side) {
  const { data: d, w, h } = img, co = Math.cos(turn), si = Math.sin(turn), k = (hi - lo) / 255; let q = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++, q += 3) {
    const u = ((j + 0.5) / n - 0.5) * side, v = ((i + 0.5) / n - 0.5) * sideY, x = cx + u * co - v * si - 0.5, y = cy + u * si + v * co - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    if (x0 < -1 || y0 < -1 || x0 >= w || y0 >= h) { out[q] = out[q + 1] = out[q + 2] = lo; continue; }
    const a = (y0 * w + x0) * 4, okL = x0 >= 0, okR = x0 + 1 < w, okT = y0 >= 0, okB = y0 + 1 < h, k0 = okL && okT ? (1 - fx) * (1 - fy) : 0, k1 = okR && okT ? fx * (1 - fy) : 0, k2 = okL && okB ? (1 - fx) * fy : 0, k3 = okR && okB ? fx * fy : 0, r = w * 4;
    for (let c = 0; c < 3; c++) out[q + c] = lo + k * ((k0 && d[a + c] * k0) + (k1 && d[a + 4 + c] * k1) + (k2 && d[a + r + c] * k2) + (k3 && d[a + r + 4 + c] * k3));
  }
  return out;
}

const ANCHORS = (() => { const a = []; for (const [n, k] of [[16, 2], [8, 6]]) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let i = 0; i < k; i++) a.push((x + 0.5) / n, (y + 0.5) / n); return a; })();
// The 146 points the expression model reads.
const KEYS = [0, 1, 4, 5, 6, 7, 8, 10, 13, 14, 17, 21, 33, 37, 39, 40, 46, 52, 53, 54, 55, 58, 61, 63, 65, 66, 67, 70, 78, 80, 81, 82, 84, 87, 88, 91, 93, 95, 103, 105, 107, 109, 127, 132, 133, 136, 144, 145, 146, 148, 149, 150, 152, 153, 154, 155, 157, 158, 159, 160, 161, 162, 163, 168, 172, 173, 176, 178, 181, 185, 191, 195, 197, 234, 246, 249, 251, 263, 267, 269, 270, 276, 282, 283, 284, 285, 288, 291, 293, 295, 296, 297, 300, 308, 310, 311, 312, 314, 317, 318, 321, 323, 324, 332, 334, 336, 338, 356, 361, 362, 365, 373, 374, 375, 377, 378, 379, 380, 381, 382, 384, 385, 386, 387, 388, 389, 390, 397, 398, 400, 402, 405, 409, 415, 454, 466, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477];

export class Faces {
  constructor(task) { const z = unzip(task); this.find = new Model(z['face_detector.tflite']); this.trace = new Model(z['face_landmarks_detector.tflite']); this.feel = new Model(z['face_blendshapes.tflite']); this.buf = new Float32Array(128 * 128 * 3); this.big = new Float32Array(256 * 256 * 3); }

  /* Wide pictures are searched whole and in overlapping squares, so faces across the room still count. */
  detect(img, { near = false, min = 0.55, deep = false } = {}) {
    const { w, h } = img, s = Math.min(w, h), L = Math.max(w, h), all = [{ x: w / 2, y: h / 2, s: L }], hits = [];
    if (!near && L > s * 1.15) { const n = Math.ceil(L / s); for (let i = 0; i < n; i++) { const p = s / 2 + (L - s) * i / (n - 1); all.push(w > h ? { x: p, y: h / 2, s } : { x: w / 2, y: p, s }); } }
    // Deep looks through a magnifying glass too, square by square, for a pilot in a cockpit or someone across a field.
    const lens = []; if (deep) for (const q of [0.75, 0.5]) { const z = s * q, nx = Math.ceil((w - z) / (z * 0.5)) + 1, ny = Math.ceil((h - z) / (z * 0.5)) + 1, at = all.length; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) all.push({ x: z / 2 + (w - z) * i / Math.max(1, nx - 1), y: z / 2 + (h - z) * j / Math.max(1, ny - 1), s: z }); lens.push(at); }
    // Stepping back helps too: a face that fills the frame is too big for the finder until the picture is made smaller.
    const back = all.length; if (!deep) all.push({ x: w / 2, y: h / 2, s: L / 0.7 }, { x: w / 2, y: h / 2, s: L / 0.5 });
    for (const [k, t] of all.entries()) {
      if (!deep && k >= back && hits.some((q) => q.h > s * 0.2)) break;
      if (k === 1 && hits.some((q) => q.h > s * 0.3)) break; // someone is already up close: no need to search the corners
      if (hits.length && lens.includes(k)) break;
      const [box, sc] = this.find.run(patch(img, t.x, t.y, t.s, 0, 128, -1, 1, this.buf));
      for (let i = 0; i < 896; i++) if (sc[i] > 0) { const p = 1 / (1 + Math.exp(-Math.min(80, sc[i]))); if (p < min) continue; const q = i * 16, X = (v, a) => t.x + (v / 128 + a - 0.5) * t.s, Y = (v, a) => t.y + (v / 128 + a - 0.5) * t.s, ax = ANCHORS[i * 2], ay = ANCHORS[i * 2 + 1], bw = box[q + 2] / 128 * t.s, bh = box[q + 3] / 128 * t.s, kp = []; for (let k = 4; k < 16; k += 2) kp.push([X(box[q + k], ax), Y(box[q + k + 1], ay)]); hits.push({ x: X(box[q], ax) - bw / 2, y: Y(box[q + 1], ay) - bh / 2, w: bw, h: bh, p, kp }); }
    }
    hits.sort((a, b) => b.p - a.p); const out = [];
    while (hits.length) { // overlapping finds are one face: blend them by confidence
      const a = hits[0], same = [], rest = []; for (const b of hits) (over(a, b) > 0.3 ? same : rest).push(b); hits.length = 0; hits.push(...rest); const W = same.reduce((q, b) => q + b.p, 0), av = (f) => same.reduce((q, b) => q + f(b) * b.p, 0) / W;
      out.push({ x: av((b) => b.x), y: av((b) => b.y), w: av((b) => b.w), h: av((b) => b.h), p: a.p, kp: a.kp.map((_, i) => [av((b) => b.kp[i][0]), av((b) => b.kp[i][1])]) });
    }
    return out.filter((f) => f.x + f.w / 2 > 0 && f.x + f.w / 2 < w && f.y + f.h / 2 > 0 && f.y + f.h / 2 < h);
  }

  /* 478 points on one face, then 52 muscle readings from them. */
  read(img, f) {
    const [a, b] = f.kp, turn = Math.atan2(b[1] - a[1], b[0] - a[0]), side = Math.max(f.w, f.h) * 1.5, cx = f.x + f.w / 2, cy = f.y + f.h / 2, co = Math.cos(turn), si = Math.sin(turn);
    const [pts, here] = this.trace.run(patch(img, cx, cy, side, turn, 256, 0, 1, this.big)), p = new Float32Array(478 * 2);
    for (let i = 0; i < 478; i++) { const u = (pts[i * 3] / 256 - 0.5) * side, v = (pts[i * 3 + 1] / 256 - 0.5) * side; p[i * 2] = cx + u * co - v * si; p[i * 2 + 1] = cy + u * si + v * co; }
    const q = new Float32Array(292); KEYS.forEach((k, i) => { q[i * 2] = p[k * 2]; q[i * 2 + 1] = p[k * 2 + 1]; });
    return { sure: 1 / (1 + Math.exp(-here[0])), pts: p, shapes: this.feel.run(q)[0], turn };
  }
}
function over(a, b) { const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), i = x * y; return i / (a.w * a.h + b.w * b.h - i); }

/* Muscle readings to plain words. Strength runs 0 to 1. */
export function mood(s) {
  const m = (...i) => i.reduce((a, k) => a + s[k], 0) / i.length, blink = m(9, 10), look = m(11, 12), smile = m(44, 45), jaw = s[25], wide = m(21, 22), up = Math.max(s[3], m(4, 5)), down = m(1, 2), frown = m(30, 31), sneer = m(50, 51), press = m(36, 37), pucker = s[38], show = m(48, 49);
  const open = Math.max(0, Math.min(1, 1 - Math.max(0, blink - 0.6 * look) * 1.5)); // looking down is not the same as shut
  const feels = [['laughing', Math.min(1, smile * 0.75 + jaw * 0.9) * (smile > 0.35 && jaw > 0.18 ? 1 : 0.2)], ['smiling', smile * 0.8 * (jaw < 0.3 ? 1 : 0.7)], ['shocked', Math.min(1, jaw * 0.8 + wide * 0.7 + up * 0.45) * (smile < 0.35 ? 1 : 0.35) * (jaw > 0.2 || wide > 0.25 ? 1 : 0.3)], ['angry', Math.min(1, down * 0.75 + sneer * 0.8 + press * 0.2) * (smile < 0.4 ? 1 : 0.3)], ['worried', Math.min(1, s[3] * 0.55 + frown * 0.8) * (smile < 0.3 ? 1 : 0.2)], ['pouting', pucker * 0.6 * (jaw < 0.25 ? 1 : 0.5)], ['shouting', Math.min(1, jaw * 0.9 + show * 0.5 + down * 0.3) * (jaw > 0.35 && smile < 0.4 ? 0.95 : 0.2)]].sort((a, b) => b[1] - a[1]);
  return { open, feel: feels[0][1] > 0.28 ? feels[0][0] : 'calm', strength: Math.min(1, feels[0][1]), all: Object.fromEntries(feels) };
}
