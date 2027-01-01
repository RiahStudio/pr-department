// Shared pieces for the posters: the lifter set in place, surfaces to lay things on, and a few more ways to treat a photo.
import { W, H, sheet, rgb, rng, once, noise, smooth, clamp01, each, place, figure, view, develop, halo, shadow, line, widthOf } from './kit.js';

export const up = (s) => String(s).toUpperCase();
/** The small print: the username and the link, or just the link when it already says who. */
export const tag = (f) => [f.named && (f.own ? !f.titled : !f.link.toLowerCase().includes(f.whoRaw.toLowerCase())) && f.at, f.link].filter(Boolean);
export const cased = (s) => String(s).toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase());

/** Where a whole photo goes when it fills a space: all of it, unless that would crop the lifter; then it's a little shorter and sits at the bottom. */
export function filled(S, x, y, w, h) {
  const P = S.photo, least = S.box ? (S.box.w * 1.06) / P.height : (P.width * 0.8) / P.height, tall = Math.min(h, w / Math.min(least, 1.6));
  return { x, y: y + h - tall, w, h: tall };
}
/** The lifter, cut out, with an outline and a shadow. With no cutout, the whole photo in a border. */
export function lifter(ctx, S, [x, y, w, h], { treat = (c) => develop(c, { contrast: 0.5, sat: 1.12, bright: 0.02 }), edge = 0, color = '#ffffff', drop = null, alignX = 0.5, sink = true, frame = 12 } = {}) {
  // a whole photo fills the space edge to edge, up to the point where the lifter would lose an arm
  const r = S.cut ? place(S, x, y, w, h, { sink, alignX }) : filled(S, x, y, w, h), c = S.cut ? figure(S, r) : view(S, r.w, r.h);
  ctx.save();
  if (sink && S.cut) { ctx.beginPath(); ctx.rect(-W, -H, W * 3, y + h + H); ctx.clip(); }
  if (!S.cut) { if (frame) { ctx.fillStyle = color; ctx.fillRect(r.x - frame, r.y - frame, r.w + frame * 2, r.h + frame * 2); } }
  else { if (drop) shadow(ctx, c, r.x, r.y, drop); if (edge) halo(ctx, c, r.x, r.y, edge, color); }
  ctx.drawImage(treat(c), r.x, r.y);
  ctx.restore();
  return r;
}
export const photo = (S, w, h, o = {}) => develop(view(S, w, h, { air: o.air ?? 0.05 }), { contrast: 0.42, sat: 1.1, bright: 0.02, ...o });

/** A piece of the picture: zoom 1 shows the whole lifter, more comes closer. fx and fy say where to look, 0 to 1. */
export function crop(S, w, h, zoom = 1, fx = 0.5, fy = 0.2, flip = false) {
  const full = view(S, w * zoom, h * zoom, { air: 0.04 }), c = sheet(w, h), g = c.getContext('2d', { willReadFrequently: true });
  if (flip) { g.translate(w, 0); g.scale(-1, 1); }
  g.drawImage(full, -(full.width - w) * fx, -(full.height - h) * fy);
  return c;
}

/** Words wrapped to a width, ragged. Returns the baseline after the last line. */
export function wrap(ctx, text, face, size, x, y, w, lead, { color, align = 'left', max = 99 } = {}) {
  const words = String(text).split(/\s+/).filter(Boolean), rows = []; let row = '';
  for (const t of words) { const next = row ? `${row} ${t}` : t; if (row && widthOf(next, face(size)) > w) { rows.push(row); row = t; } else row = next; }
  if (row) rows.push(row);
  rows.slice(0, max).forEach((t, i) => line(ctx, t, face, size, align === 'center' ? x + w / 2 : align === 'right' ? x + w : x, y + i * lead, { color, align, max: w }));
  return y + Math.min(max, rows.length) * lead;
}

/** Lay a finished piece on the page, turned a little, with its shadow. */
export function lay(ctx, piece, cx, cy, turn = 0, drop = {}) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(turn); ctx.imageSmoothingQuality = 'high';
  if (drop) shadow(ctx, piece, -piece.width / 2, -piece.height / 2, { dx: 12, dy: 20, spread: 24, alpha: 0.6, ...drop });
  ctx.drawImage(piece, -piece.width / 2, -piece.height / 2); ctx.restore();
}
export const pen2d = (c) => c.getContext('2d', { willReadFrequently: true });
export const tint = (hex, k) => { const [r, g, b] = rgb(hex), m = (v) => Math.round(clamp01((k < 0 ? v * (1 + k) : v + (255 - v) * k) / 255) * 255).toString(16).padStart(2, '0'); return `#${m(r)}${m(g)}${m(b)}`; };
export const fade = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export function sweep(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; }
export function glowAt(ctx, x, y, r, stops, r0 = 0) { const g = ctx.createRadialGradient(x, y, r0, x, y, r); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; }
export function fill(ctx, style, x = 0, y = 0, w = W, h = H) { ctx.fillStyle = style; ctx.fillRect(x, y, w, h); }
export function poly(ctx, pts, color) { ctx.beginPath(); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); if (color) { ctx.fillStyle = color; ctx.fill(); } }
export function disc(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = color; ctx.fill(); }

/** Planks, brushed plaster or concrete, made from noise. */
export function wood(color, { planks = 5, seed = 1, w = W, h = H, across = false } = {}) {
  return once(`wood|${color}|${planks}|${seed}|${w}|${h}|${across}`, () => {
    const c = sheet(w, h), g = pen2d(c), id = g.createImageData(w, h), d = id.data, [R, G, B] = rgb(color), size = (across ? w : h) / planks;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = across ? y : x, b = across ? x : y, n = Math.floor(b / size), q = b - n * size, o = n * 37 + seed * 11;
      const ring = noise(a / 260 + o, b / 17 + noise(a / 120, b / 60 + o) * 5), fine = noise(a / 40 + o, b / 1.6);
      let l = 0.78 + ring * 0.34 + (fine - 0.5) * 0.2 + (noise(n * 3.7 + seed, 5) - 0.5) * 0.24;
      if (q < 3) l *= 0.35; else if (q < 6) l *= 1.12;
      const i = (y * w + x) * 4; d[i] = R * l; d[i + 1] = G * l; d[i + 2] = B * l; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0); return c;
  });
}
export function plaster(color, { rough = 1, seed = 1, w = W, h = H } = {}) {
  return once(`plaster|${color}|${rough}|${seed}|${w}|${h}`, () => {
    const c = sheet(w, h), g = pen2d(c), id = g.createImageData(w, h), d = id.data, [R, G, B] = rgb(color);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = 1 + ((noise(x / 210 + seed, y / 210) - 0.5) * 0.16 + (noise(x / 24, y / 24 + seed) - 0.5) * 0.06 + (noise(x / 1.7, y / 1.7) - 0.5) * 0.1) * rough;
      const i = (y * w + x) * 4; d[i] = R * l; d[i + 1] = G * l; d[i + 2] = B * l; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0); return c;
  });
}
export function bricks(ctx, color, mortar, { bw = 150, bh = 56, x = 0, y = 0, w = W, h = H, seed = 4 } = {}) {
  const r = rng(seed); fill(ctx, mortar, x, y, w, h); ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let j = 0; j * bh < h; j++) for (let i = -1; i * bw < w; i++) { fill(ctx, tint(color, (r() - 0.62) * 0.4), x + i * bw + (j % 2) * bw / 2 + 4, y + j * bh + 4, bw - 7, bh - 7); fill(ctx, 'rgba(255,255,255,0.05)', x + i * bw + (j % 2) * bw / 2 + 4, y + j * bh + 4, bw - 7, 4); }
  ctx.restore();
}
/** Darken the corners. */
export function vignette(ctx, a = 0.5, color = '0,0,0', r0 = 380, r1 = 960) { fill(ctx, glowAt(ctx, W / 2, H / 2, r1, [[0, `rgba(${color},0)`], [1, `rgba(${color},${a})`]], r0)); }

/** Flat shapes: the tone range cut into a few inks, darkest first. */
export function tones(c, colors, cuts, { smoothen = 3 } = {}) {
  if (smoothen > 1) { const t = sheet(c.width / smoothen, c.height / smoothen), q = pen2d(t); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, t.width, t.height); const g = pen2d(c); g.save(); g.globalCompositeOperation = 'source-atop'; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, c.width, c.height); g.restore(); }
  const inks = colors.map(rgb), at = cuts || colors.slice(1).map((_, i) => (i + 1) / colors.length);
  return each(c, (d, i, l) => {
    let k = inks[0], r = k[0], g = k[1], b = k[2];
    for (let n = 0; n < at.length; n++) { const t = smooth(at[n] - 0.012, at[n] + 0.012, l), q = inks[n + 1]; r += (q[0] - r) * t; g += (q[1] - g) * t; b += (q[2] - b) * t; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  });
}
/** A colour for every tone, for heat cameras and gradients. */
export function ramp(c, stops, gamma = 1) {
  const s = stops.map(rgb), n = s.length - 1;
  return each(c, (d, i, l) => { const t = Math.pow(l, gamma) * n, k = Math.min(n - 1, Math.floor(t)), q = t - k; for (let j = 0; j < 3; j++) d[i + j] = s[k][j] + (s[k + 1][j] - s[k][j]) * q; });
}
/** A pencil outline of the picture. */
export function edges(c, color, { k = 2, lo = 0.1, hi = 0.34, rough = 0 } = {}) {
  const w = Math.round(c.width / k), h = Math.round(c.height / k), s = sheet(w, h), g = pen2d(s); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data, L = new Float32Array(w * h), [R, G, B] = rgb(color);
  for (let i = 0; i < L.length; i++) { const a = d[i * 4 + 3] / 255; L[i] = ((d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255) * a + (1 - a) * 1.25; }
  const at = (x, y) => L[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
    const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
    const i = (y * w + x) * 4; let v = smooth(lo, hi, Math.hypot(gx, gy) / 2); if (rough) v *= smooth(0.2, 0.62, noise(x / 1.4, y / 1.4) + (1 - rough) * 0.4);
    d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = 255 * v;
  }
  g.putImageData(id, 0, 0);
  const o = sheet(c.width, c.height), q = pen2d(o); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, o.width, o.height); return o;
}
/** The picture as a small grid of colored cells: { w, h, d }. Empty cells have no alpha. */
export function cells(c, cols, { contrast = 0.6, sat = 1.25, bright = 0.03 } = {}) {
  const w = cols, h = Math.max(1, Math.round((c.height * cols) / c.width)), s = sheet(w, h), g = pen2d(s);
  g.imageSmoothingQuality = 'high'; let t = c; while (t.width > w * 2.2) { const n = sheet(t.width / 2, t.height / 2), q = pen2d(n); q.imageSmoothingQuality = 'high'; q.drawImage(t, 0, 0, n.width, n.height); t = n; }
  g.drawImage(t, 0, 0, w, h); develop(s, { contrast, sat, bright });
  return { w, h, d: g.getImageData(0, 0, w, h).data };
}
export function nearest(r, g, b, inks) { let best = 0, low = Infinity; for (let i = 0; i < inks.length; i++) { const q = inks[i], e = (r - q[0]) ** 2 * 0.9 + (g - q[1]) ** 2 * 1.4 + (b - q[2]) ** 2 * 0.7; if (e < low) { low = e; best = i; } } return best; }

/** A dumbbell or a plate, for props and suits. */
export function dumbbell(ctx, x, y, s, color, turn = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.fillStyle = color;
  for (const [a, b, w, h] of [[-0.5, -0.05, 1, 0.1], [-0.42, -0.26, 0.13, 0.52], [0.29, -0.26, 0.13, 0.52], [-0.53, -0.17, 0.1, 0.34], [0.43, -0.17, 0.1, 0.34]]) ctx.fillRect(a * s, b * s, w * s, h * s);
  ctx.restore();
}

// Pixel lettering, five squares by seven, for games, scoreboards, stitching and bricks.
const GLYPHS = { 0: '3E4141413E', 1: '427F40', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E', A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941', F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '417F41', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543', ',': '5030', '.': '6060', '!': '5F', '@': '324979413E', '-': '08080808', '/': '2010080402', "'": '0503', '+': '08083E0808', ':': '3636', '×': '2214081422', _: '40404040', '&': '3649552250', '(': '1C2241', ')': '41221C', '#': '147F147F14', '%': '2313086462', '?': '0201510906', ' ': '0000' };
const plainText = (t) => up(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").replace(/[–—]/g, '-');
export const bitsWide = (t) => [...plainText(t)].reduce((a, c) => a + (GLYPHS[c] ? GLYPHS[c].length / 2 : 6) + 1, -1);
/** One line, or two when the words are too long for the space. */
export function bitLines(text, max) {
  const t = plainText(text); if (bitsWide(t) <= max) return [t];
  const w = t.split(' '); if (w.length < 2) return [t.slice(0, Math.ceil(t.length / 2)), t.slice(Math.ceil(t.length / 2))];
  let best = 1, low = Infinity; for (let i = 1; i < w.length; i++) { const m = Math.max(bitsWide(w.slice(0, i).join(' ')), bitsWide(w.slice(i).join(' '))); if (m < low) { low = m; best = i; } } return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}
/** Draws a word in squares. px and py are the size of one square; it steps down until it fits max. */
export function bits(ctx, text, x, y, { px = 1, py = px, color = '#fff', align = 'left', max = Infinity, step = 0.5 } = {}) {
  const t = plainText(text), n = bitsWide(t); let sx = px, sy = py; if (n * sx > max) { sx = Math.max(step, Math.floor(max / n / step) * step); if (px === py) sy = sx; }
  let at = align === 'center' ? x - Math.round((n * sx) / 2) : align === 'right' ? x - n * sx : x; ctx.fillStyle = color;
  for (const c of t) {
    const g = GLYPHS[c];
    if (!g) { ctx.save(); ctx.font = `700 ${8.6 * sy}px sans-serif`; ctx.textAlign = 'center'; ctx.translate(at + 3 * sx, y + 7 * sy); ctx.scale(Math.min(sx / sy, (6 * sx) / ctx.measureText(c).width), 1); ctx.fillText(c, 0, 0); ctx.restore(); at += 7 * sx; continue; } // a letter from another alphabet
    for (let i = 0; i < g.length / 2; i++) { const v = parseInt(g.substr(i * 2, 2), 16); for (let j = 0; j < 7; j++) if ((v >> j) & 1) ctx.fillRect(at + i * sx, y + j * sy, sx, sy); } at += (g.length / 2 + 1) * sx; }
  return { w: n * sx, h: 7 * sy };
}

/** Brightness of a colour, and lettering that can be read on it: the ink if it shows up, else white. */
export const shine = (hex) => { const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return r * 0.2126 + g * 0.7152 + b * 0.0722; };
export const over = (ground, ink, least = 3.6) => { const a = shine(ground) + 0.05, b = shine(ink) + 0.05; return Math.max(a, b) / Math.min(a, b) >= least ? ink : '#ffffff'; };
/** The ink if it can be read on that ground, else black or white, whichever is clearer. */
export const clear = (ground, ink, least = 3.2) => { const g = shine(ground) + 0.05, k = (c) => { const v = shine(c) + 0.05; return Math.max(g, v) / Math.min(g, v); }; return k(ink) >= least ? ink : k('#17181c') > k('#ffffff') ? '#17181c' : '#ffffff'; };
/** The same ink, lightened just until it can be read on that dark ground. */
export const lit = (ground, ink, least = 5) => { let t = 0; while (t < 0.9 && (shine(tint(ink, t)) + 0.05) / (shine(ground) + 0.05) < least) t += 0.05; return tint(ink, t); };
