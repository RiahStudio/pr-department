// The print shop: paper, ink, wood type and ways to print a photo.
// Plain canvas only. No ctx.filter anywhere, because Safari on iPhone ignores it.

export const W = 1080;
/** How tall the picture is right now: 1350 for a post, 1620 for a pin, 1920 for a story. Every poster lays itself out from this. */
export let H = 1350;
export const setH = (h) => { H = h; };

export function sheet(w, h) {
  const cw = Math.max(1, Math.round(w)), ch = Math.max(1, Math.round(h));
  if (typeof document === 'undefined') return new OffscreenCanvas(cw, ch);
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  return c;
}
const pen = (c) => c.getContext('2d', { willReadFrequently: true });

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ── Noise ────────────────────────────────────────────────────────────────────
const NOISE_N = 256;
const noiseTile = (() => {
  const r = rng(7);
  const t = new Float32Array(NOISE_N * NOISE_N);
  for (let i = 0; i < t.length; i++) t[i] = r();
  return t;
})();
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) * 256, y1 = ((yi + 1) & 255) * 256;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = noiseTile[y0 + x0], b = noiseTile[y0 + x1], c = noiseTile[y1 + x0], d = noiseTile[y1 + x1];
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

const cache = new Map();
export function once(key, make) {
  if (!cache.has(key)) {
    if (cache.size > 6) cache.delete(cache.keys().next().value);
    cache.set(key, make());
  }
  return cache.get(key);
}

// ── Paper ────────────────────────────────────────────────────────────────────
/** A sheet of printed stock: fibre, mottling, browned edges and soft folds. */
export function paper(color, { w = W, h = H, folds = true, age = 1, seed = 1 } = {}) {
  w = Math.round(w); h = Math.round(h);
  return once(`paper|${color}|${w}|${h}|${folds}|${age}|${seed}`, () => {
    const c = sheet(w, h), g = pen(c), id = g.createImageData(w, h), d = id.data;
    const [R, G, B] = rgb(color);
    const fx = [w * 0.5], fy = [h / 3, (h * 2) / 3];
    for (let y = 0; y < h; y++) {
      let cloud = 0;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!(x & 3)) cloud = noise(x / 190 + seed * 9, y / 190) * 0.6 + noise(x / 60, y / 60 + seed * 5) * 0.4;
        const fibre = noise(x / 1.3, y / 2.6) - 0.5;
        const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
        const brown = (1 - smooth(0, 150, edge + cloud * 60)) * age;
        let l = 1 + (cloud - 0.5) * 0.075 * age + fibre * 0.05 - brown * 0.1;
        if (folds) {
          for (const f of fx) { const q = x - f + (noise(y / 40, 3) - 0.5) * 3; if (Math.abs(q) < 26) l += (q < 0 ? -0.03 : 0.035) * (1 - Math.abs(q) / 26); if (Math.abs(q) < 1.4) l += noise(x / 2, y / 6) > 0.45 ? 0.09 : -0.07; }
          for (const f of fy) { const q = y - f + (noise(x / 40, 8) - 0.5) * 3; if (Math.abs(q) < 26) l += (q < 0 ? -0.03 : 0.035) * (1 - Math.abs(q) / 26); if (Math.abs(q) < 1.4) l += noise(x / 6, y / 2) > 0.45 ? 0.09 : -0.07; }
        }
        d[i] = R * l + brown * 2;
        d[i + 1] = G * l - brown * 5;
        d[i + 2] = B * l - brown * 16;
        d[i + 3] = 255;
      }
    }
    g.putImageData(id, 0, 0);
    return c;
  });
}

/** Knock flecks out of an ink layer, the way worn wood type prints. */
export function wearInk(layer, amount = 0.5, seed = 1) {
  const w = layer.width, h = layer.height;
  const mask = once(`wear|${w}|${h}|${amount}|${seed}`, () => {
    const c = sheet(w, h), g = pen(c), id = g.createImageData(w, h), d = id.data;
    for (let y = 0; y < h; y++) for (let x = 0, patch = 0, tone = 0; x < w; x++) {
      if (!(x & 3)) { patch = noise(x / 120 + seed * 13, y / 120 + seed); tone = 0.93 + 0.07 * noise(x / 30, y / 30); }
      const speck = noise(x / 2.1 + seed, y / 2.1) * 0.6 + noise(x / 5.5, y / 5.5 + seed) * 0.4;
      const cut = 0.21 + patch * 0.17 * amount * 1.6;
      const a = smooth(cut - 0.05, cut + 0.05, speck + (1 - amount) * 0.12);
      d[(y * w + x) * 4 + 3] = 255 * (0.12 + 0.88 * a) * tone;
    }
    g.putImageData(id, 0, 0);
    return c;
  });
  const g = pen(layer);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0); g.restore();
  return layer;
}

export function grain(ctx, w, h, strength = 0.06, seed = 3) {
  const tile = once(`grain|${seed}`, () => {
    const c = sheet(300, 300), g = pen(c), id = g.createImageData(300, 300), r = rng(seed);
    for (let i = 0; i < id.data.length; i += 4) { const v = r() > 0.5 ? 255 : 0; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = r() * 255; }
    g.putImageData(id, 0, 0);
    return c;
  });
  ctx.save(); ctx.globalAlpha = strength; ctx.fillStyle = ctx.createPattern(tile, 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore();
}

// ── Type ─────────────────────────────────────────────────────────────────────
const FALL = ', "Arial Narrow", Impact, sans-serif';
export const F = {
  gothic: (s) => `400 ${s}px "League Gothic"${FALL}`,
  anton: (s) => `400 ${s}px "Anton"${FALL}`,
  bebas: (s) => `400 ${s}px "Bebas Neue"${FALL}`,
  black: (s) => `400 ${s}px "Archivo Black", "Arial Black", sans-serif`,
  shoulders: (s) => `900 ${s}px "Big Shoulders"${FALL}`,
  bungee: (s) => `400 ${s}px "Bungee", "Arial Black", sans-serif`,
  lilita: (s) => `400 ${s}px "Lilita One", "Arial Black", sans-serif`,
  rye: (s) => `400 ${s}px "Rye", Georgia, serif`,
  cinzel: (s) => `900 ${s}px "Cinzel", Georgia, serif`,
  playfair: (s) => `900 ${s}px "Playfair Display", Georgia, serif`,
  fraunces: (s) => `900 ${s}px "Fraunces", Georgia, serif`,
  frauncesI: (s) => `italic 900 ${s}px "Fraunces", Georgia, serif`,
  garamond: (s) => `400 ${s}px "EB Garamond", Georgia, serif`,
  garamondB: (s) => `700 ${s}px "EB Garamond", Georgia, serif`,
  mono: (s) => `400 ${s}px "Space Mono", monospace`,
  monoB: (s) => `700 ${s}px "Space Mono", monospace`,
  sans: (s) => `700 ${s}px "Plus Jakarta Sans", sans-serif`,
  sansM: (s) => `500 ${s}px "Plus Jakarta Sans", sans-serif`,
  hand: (s) => `700 ${s}px "Caveat", cursive`,
  pixel: (s) => `400 ${s}px "Pixelify Sans", monospace`,
  grotesk: (s) => `700 ${s}px "Space Grotesk", sans-serif`,
  serifI: (s) => `italic 400 ${s}px "Instrument Serif", Georgia, serif`,
};
export const FONT_LOADS = Object.values(F).map((f) => f(48));

const ruler = pen(sheet(8, 8));
export function widthOf(text, font) { ruler.font = font; return ruler.measureText(text).width; }
const caps = new Map();
function capOf(face) {
  const key = face(200);
  if (!caps.has(key)) { ruler.font = key; const m = ruler.measureText('H'); caps.set(key, (m.actualBoundingBoxAscent || 140) / 200); }
  return caps.get(key);
}
export function forgetTypeSizes() { caps.clear(); }

/**
 * Set one line of type to fill a box exactly, like wood type locked up in a frame.
 * y is the top of the capitals. Letters may squeeze or widen between lo and hi; past that the line gets shorter instead.
 */
export function block(ctx, text, face, x, y, w, h, { color, align = 'center', lo = 0.72, hi = 1.3, stroke = null, lw = 0, valign = 'top' } = {}) {
  const cap = capOf(face);
  let size = h / cap;
  ruler.font = face(size);
  const m = ruler.measureText(text);
  const left = m.actualBoundingBoxLeft ?? 0, right = m.actualBoundingBoxRight ?? m.width;
  const ink = Math.max(1, left + right);
  let sx = w / ink, sy = 1;
  if (sx < lo) { sy = sx / lo; sx = lo * sy; } else if (sx > hi) sx = hi;
  const drawnW = ink * sx, drawnH = h * sy;
  const ox = align === 'left' ? x : align === 'right' ? x + w - drawnW : x + (w - drawnW) / 2;
  const oy = valign === 'middle' ? y + (h - drawnH) / 2 : valign === 'bottom' ? y + h - drawnH : y;
  ctx.save();
  ctx.translate(ox, oy + drawnH);
  ctx.scale(sx, sy);
  ctx.font = face(size);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (stroke && lw) { ctx.strokeStyle = stroke; ctx.lineWidth = lw / Math.max(sx, sy); ctx.lineJoin = 'round'; ctx.strokeText(text, left, 0); }
  if (color) { ctx.fillStyle = color; ctx.fillText(text, left, 0); }
  ctx.restore();
  return { x: ox, y: oy, w: drawnW, h: drawnH, bottom: oy + drawnH };
}

/** One line at a chosen size, made smaller only when it would not fit. */
export function line(ctx, text, face, size, x, base, { color, align = 'left', max = Infinity, track = 0 } = {}) {
  let s = size;
  const set = () => { ctx.font = face(s); if ('letterSpacing' in ctx) ctx.letterSpacing = `${track * s}px`; };
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  set();
  let w = ctx.measureText(text).width;
  if (w > max) { s = (s * max) / w; set(); w = ctx.measureText(text).width; }
  if (color) ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, align === 'center' && track ? x + (track * s) / 2 : x, base);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
  return { w, size: s };
}

/** Newspaper setting: justified lines in a column. Returns the baseline after the last line. */
export function column(ctx, text, face, size, x, y, w, lead, { color, max = 99, indent = 0, bottom = Infinity } = {}) {
  ctx.save();
  ctx.font = face(size);
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const words = text.split(/\s+/).filter(Boolean);
  const space = ctx.measureText(' ').width;
  let row = [], used = indent, n = 0, at = y;
  const flush = (last) => {
    let cx = x + (n === 0 ? indent : 0);
    const room = w - (n === 0 ? indent : 0);
    const ink = row.reduce((a, r) => a + r.w, 0);
    const gap = last || row.length < 2 ? space : (room - ink) / (row.length - 1);
    for (const r of row) { ctx.fillText(r.t, cx, at); cx += r.w + Math.min(gap, space * 3.4); }
    at += lead; n += 1; row = []; used = 0;
  };
  for (const t of words) {
    const tw = ctx.measureText(t).width;
    if (row.length && used + tw > w) { flush(false); if (n >= max || at > bottom) { ctx.restore(); return at; } }
    row.push({ t, w: tw }); used += tw + space;
  }
  if (row.length && n < max && at <= bottom) flush(true);
  ctx.restore();
  return at;
}

export function rule(ctx, x, y, w, t, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, t); }

export function round(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
}

export function star(ctx, cx, cy, r, color, points = 5, inner = 0.42, turn = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = turn + (i * Math.PI) / points, q = i % 2 ? r * inner : r; ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}

export function rays(ctx, cx, cy, r, n, color, { x = 0, y = 0, w = W, h = H, turn = 0 } = {}) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = color;
  for (let i = 0; i < n; i++) { const a = turn + (i * 2 * Math.PI) / n, b = a + Math.PI / n; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(b) * r, cy + Math.sin(b) * r); ctx.fill(); }
  ctx.restore();
}

export function barcode(ctx, x, y, w, h, seed, color) {
  const r = rng(seed || 42); ctx.fillStyle = color; let at = x;
  while (at < x + w - 6) { const b = 2 + Math.floor(r() * 3) * 2; ctx.fillRect(at, y, Math.min(b, x + w - at), h); at += b + 2 + Math.floor(r() * 3) * 2; }
}

// ── The person ───────────────────────────────────────────────────────────────
/**
 * Size the lifter to a box: nothing cropped, feet on the bottom edge.
 * sink drops the ragged bottom of the cutout just below that edge, for posters that cover it with a band.
 */
export function place(S, x, y, w, h, { alignX = 0.5, alignY = 1, sink = false } = {}) {
  const src = S.cut || S.photo, keep = 1 - (sink && S.cut ? (S.ragged || 0) + 0.008 : 0);
  const k = Math.min(w / src.width, h / (src.height * keep));
  const dw = src.width * k, dh = src.height * k;
  return { x: x + (w - dw) * alignX, y: y + (h - dh * keep) * alignY, w: dw, h: dh };
}

/** The lifter at print size, as a fresh canvas to treat. */
export function figure(S, r) {
  const c = sheet(r.w, r.h), g = pen(c);
  g.imageSmoothingQuality = 'high';
  g.drawImage(S.cut || S.photo, 0, 0, c.width, c.height);
  return c;
}

/**
 * A window onto the photo, always built around the whole lifter.
 * A tall photo in a wide window gets more gym at the sides (the photo's own edges, turned over) rather than
 * losing legs, up to the point where a second lifter would show.
 */
export function view(S, w, h, { air = 0.06 } = {}) {
  const P = S.photo, b = S.box || { x: 0, y: 0, w: P.width, h: P.height };
  const ar = w / h;
  let ch = Math.max(b.h * (1 + air * 2), (b.w * (1 + air * 2)) / ar), cw = ch * ar;
  if (ch > P.height) { ch = P.height; cw = ch * ar; }
  let L = Math.min(0, -b.x * 0.94), R = P.width + Math.max(0, P.width - b.x - b.w) * 0.94;
  const gl = -L, gr = R - P.width;
  if (cw > R - L) { // still not wide enough for somebody standing: a decent strip of gym turns over twice more
    if (gl > P.width * 0.08) L *= 3;
    if (gr > P.width * 0.08) R = P.width + gr * 3;
    if (cw > R - L) { cw = R - L; ch = cw / ar; }
  }
  let cx = b.x + b.w / 2 - cw / 2;
  let cy = ch >= b.h ? b.y + b.h / 2 - ch / 2 : b.y - ch * air * 0.8;
  if (cw <= P.width) cx = Math.max(0, Math.min(P.width - cw, cx)); else cx = Math.max(L, Math.min(R - cw, cx));
  cy = Math.max(0, Math.min(P.height - ch, cy));
  const c = sheet(w, h), g = pen(c), k = c.width / cw;
  g.imageSmoothingQuality = 'high';
  g.setTransform(k, 0, 0, k, -cx * k, -cy * k);
  if (cx < 0) { g.save(); g.scale(-1, 1); g.drawImage(P, 0, 0); g.restore(); }
  if (cx + cw > P.width) { g.save(); g.translate(P.width * 2, 0); g.scale(-1, 1); g.drawImage(P, 0, 0); g.restore(); }
  const strip = (x, w, at, turn) => { g.save(); g.beginPath(); g.rect(x, 0, w, P.height); g.clip(); g.translate(at, 0); if (turn) g.scale(-1, 1); g.drawImage(P, 0, 0); g.restore(); };
  if (cx < -gl) { strip(-gl * 2, gl, -gl * 2, false); strip(-gl * 3, gl, -gl * 2, true); }
  if (cx + cw > P.width + gr) { strip(P.width + gr, gr, gr * 2, false); strip(P.width + gr * 2, gr, (P.width + gr) * 2, true); }
  g.drawImage(P, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  c.lifter = { x: (b.x - cx) * k, y: (b.y - cy) * k, w: b.w * k, h: b.h * k };
  return c;
}

/** Where the light and dark ends of this photo really are, so a dim gym photo still prints with punch. */
function ends(d) {
  const hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 128) { hist[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++; n++; }
  const find = (p) => { let s = 0; for (let v = 0; v < 256; v++) { s += hist[v]; if (s >= n * p) return v; } return 255; };
  const lo = find(0.02), hi = find(0.985);
  return [lo / 255, Math.max(lo + 40, hi) / 255];
}
export function each(c, fn) {
  const g = pen(c), id = g.getImageData(0, 0, c.width, c.height), d = id.data, w = c.width, [lo, hi] = ends(d);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (!d[i + 3]) continue;
    const l = clamp01(((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255 - lo) / (hi - lo));
    fn(d, i, l, p % w, (p / w) | 0);
  }
  g.putImageData(id, 0, 0);
  return c;
}

/** How much of a box on the page the lifter covers, from 0 to 1. */
export function covered(c, r, x, y, w, h) {
  const t = sheet(24, 24), g = pen(t), k = c.width / r.w;
  g.drawImage(c, (x - r.x) * k, (y - r.y) * k, w * k, h * k, 0, 0, 24, 24);
  const d = g.getImageData(0, 0, 24, 24).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) n += d[i] > 110 ? 1 : 0;
  return n / 576;
}

/** Printing dots, one ink. */
export function halftone(c, ink, { cell = 7, angle = 45, gamma = 0.85, floor = 0, solid = 0 } = {}) {
  const [R, G, B] = rgb(ink), a = (angle * Math.PI) / 180, ca = (Math.cos(a) * 2 * Math.PI) / cell, sa = (Math.sin(a) * 2 * Math.PI) / cell;
  return each(c, (d, i, l, x, y) => {
    const t = 0.5 + 0.25 * (Math.cos(x * ca + y * sa) + Math.cos(-x * sa + y * ca));
    const dark = floor + (1 - floor) * (1 - Math.pow(l, gamma));
    const v = Math.max(smooth(-0.13, 0.13, dark - t), solid * dark);
    d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] *= v;
  });
}

/** Engraved lines that swell in the shadows, like a banknote or an old handbill. */
export function engrave(c, ink, { cell = 5.5, gamma = 0.8 } = {}) {
  const [R, G, B] = rgb(ink);
  return each(c, (d, i, l, x, y) => {
    const dark = 1 - Math.pow(l, gamma);
    const wave = 0.5 + 0.5 * Math.cos(((y + Math.sin(x / 26) * 3.2 + x * 0.16 - l * 7) * 2 * Math.PI) / cell);
    const cross = dark > 0.6 ? 0.5 + 0.5 * Math.cos(((y - x * 0.75) * 2 * Math.PI) / cell) : 1;
    const v = Math.max(smooth(-0.16, 0.16, dark * 1.08 - wave), dark > 0.6 ? smooth(-0.16, 0.16, (dark - 0.45) * 1.7 - cross) : 0);
    d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] *= v;
  });
}

/** Fourth-generation photocopy: blown-out lights, clotted blacks. */
export function xerox(c, ink = '#141311', { mid = 0.47, soft = 0.13 } = {}) {
  const [R, G, B] = rgb(ink);
  return each(c, (d, i, l, x, y) => {
    const n = (noise(x / 1.6, y / 1.6) - 0.5) * 0.34 + (noise(x / 40, y / 9) - 0.5) * 0.1;
    d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] *= 1 - smooth(mid - soft, mid + soft, l + n);
  });
}

/** Thermal printer: one-bit dots, the size a receipt head really makes. */
export function thermal(c, ink, { dot = 2.4, lift = 0.02, gamma = 1.15 } = {}) {
  const w = Math.round(c.width / dot), h = Math.round(c.height / dot), s = sheet(w, h), g = pen(s);
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data, [lo, hi] = ends(d), v = new Float32Array(w * h), [R, G, B] = rgb(ink);
  for (let i = 0; i < v.length; i++) { const l = clamp01(((d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255 - lo) / (hi - lo)); v[i] = d[i * 4 + 3] < 100 ? 1 : Math.pow(l, gamma) + lift; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, on = v[i] < 0.5, e = (v[i] - (on ? 0 : 1)) / 8;
    d[i * 4] = R; d[i * 4 + 1] = G; d[i * 4 + 2] = B; d[i * 4 + 3] = on ? 255 : 0;
    for (const [a, b] of [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) if (x + a >= 0 && x + a < w && y + b < h) v[i + a + b * w] += e;
  }
  g.putImageData(id, 0, 0);
  const o = sheet(c.width, c.height), q = pen(o); q.imageSmoothingEnabled = false; q.drawImage(s, 0, 0, o.width, o.height);
  return o;
}

/** Two flat colours for the whole tone range. */
export function duotone(c, dark, light, gamma = 0.9) {
  const a = rgb(dark), b = rgb(light);
  return each(c, (d, i, l) => { const t = Math.pow(l, gamma); for (let k = 0; k < 3; k++) d[i + k] = a[k] + (b[k] - a[k]) * t; });
}

/** Colour photo, developed properly: levels, contrast, saturation, warmth. */
export function develop(c, { contrast = 0.35, sat = 1.12, warm = 0, bright = 0, bw = false, fade = 0 } = {}) {
  const g = pen(c), id = g.getImageData(0, 0, c.width, c.height), d = id.data, [lo, hi] = ends(d);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    let r = clamp01((d[i] / 255 - lo) / (hi - lo)), q = clamp01((d[i + 1] / 255 - lo) / (hi - lo)), b = clamp01((d[i + 2] / 255 - lo) / (hi - lo));
    const s = (v) => { const e = v * v * (3 - 2 * v); return v + (e - v) * contrast + bright; };
    r = s(r); q = s(q); b = s(b);
    const l = r * 0.3 + q * 0.59 + b * 0.11, k = bw ? 0 : sat;
    d[i] = 255 * clamp01(fade + (1 - fade) * (l + (r - l) * k + warm * 0.09));
    d[i + 1] = 255 * clamp01(fade + (1 - fade) * (l + (q - l) * k + warm * 0.03));
    d[i + 2] = 255 * clamp01(fade + (1 - fade) * (l + (b - l) * k - warm * 0.09));
  }
  g.putImageData(id, 0, 0);
  return c;
}

/** The lifter's outline in one flat colour. */
export function shape(c, color) {
  const o = sheet(c.width, c.height), g = pen(o);
  g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, o.width, o.height);
  return o;
}
/** Draw that outline grown by r pixels: a scissor-cut edge. */
export function halo(ctx, c, x, y, r, color) {
  const s = shape(c, color), n = Math.max(16, Math.round(r * 2.2));
  for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n; ctx.drawImage(s, x + Math.cos(a) * r, y + Math.sin(a) * r); }
}
/** Soft shadow behind the lifter, made by shrinking and growing instead of a blur filter. */
export function shadow(ctx, c, x, y, { dx = 0, dy = 24, spread = 26, alpha = 0.4, color = '#000000' } = {}) {
  const k = 1 / Math.max(4, spread), pad = spread * 2, s = shape(c, color);
  let a = sheet((c.width + pad * 2) * k, (c.height + pad * 2) * k), g = pen(a);
  g.imageSmoothingQuality = 'high'; g.drawImage(s, pad * k, pad * k, c.width * k, c.height * k);
  const b = sheet(a.width * 3, a.height * 3), q = pen(b); q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, b.width, b.height);
  ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(b, x - pad + dx, y - pad + dy, c.width + pad * 2, c.height + pad * 2); ctx.restore();
}

/** Run a layer of ink and lay it on the page the way ink sits on paper. */
export function print(ctx, draw, { wear = 0, seed = 1, w = W, h = H, mode = 'multiply', alpha = 1 } = {}) {
  const L = sheet(w, h), g = pen(L);
  draw(g, L);
  if (wear) wearInk(L, wear, seed);
  ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha = alpha; ctx.drawImage(L, 0, 0); ctx.restore();
}

// ── Printed scenes ───────────────────────────────────────────────────────────
const scenes = new Map();
async function readScene(name) {
  const src = new URL(`../../templates/${name}.jpg`, import.meta.url).href;
  try {
    if (typeof Image === 'undefined') return await createImageBitmap(await (await fetch(src)).blob());
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  } catch { return null; }
}
export function loadScene(name) {
  if (!scenes.has(name)) {
    const s = { img: null };
    s.done = readScene(name).then((img) => { s.img = img; return img; });
    scenes.set(name, s);
  }
  return scenes.get(name).done;
}
export function scene(name) { return scenes.get(name)?.img || null; }
