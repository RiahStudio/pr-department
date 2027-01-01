// Records, tapes, tickets and the road.
import { W, H, F, view, sheet, rng, paper, grain, block, line, rule, round, star, barcode, widthOf, halftone, halo, shadow, wearInk, duotone, develop } from './kit.js';
import { bigName } from './designs.js';
import { up, tag, cased, lifter, photo, crop, wrap, lay, pen2d, tint, fade, sweep, glowAt, fill, poly, disc, vignette, tones, wood, plaster, bricks, shine, over } from './props.js';
import { fromPrint, fromStock, fromFlat, fromNight } from './palettes.js';

const clean = (s) => s.replace(/\s*[·|]\s*/g, ' ');
/** A measurement for each picture shape: post, pin, story. */
const per = (post, pin, story) => (H > 1700 ? story : H > 1400 ? pin : post);
/** Someone standing loses their legs in a wide window [w, h]. True when a narrow one shows all of them and the wide one doesn't. */
const whole = (S, [w, h]) => { const l = view(S, w / 8, h / 8).lifter; return l.x >= -1 && l.x + l.w <= w / 8 + 1 && l.y >= -1 && l.y + l.h <= h / 8 + 1; };
const stands = (S, wide, narrow) => H > 1350 && !whole(S, wide) && whole(S, narrow);

// ── Record sleeve ────────────────────────────────────────────────────────────
function album(ctx, S, f, k) {
  const bw = k.id === 'black-and-white'; ctx.drawImage(plaster(bw ? '#dedcd6' : tint(k.alt === '#111111' ? '#dddddd' : k.alt, k.alt === '#1c2b6b' || k.alt === '#7a1138' ? 0.1 : 0.25), { seed: 3 }), 0, 0);
  const tall = H > 1350, q = 800, m = per(1, 1.125, 1.1625), x = tall ? (W - q * m) / 2 : 50, y = per(56, 230, 350);
  // the disc, halfway out: to the right on a post, up through the top of a tall picture
  const D = sheet(776 * m, 776 * m), d = pen2d(D); d.scale(m, m); disc(d, 388, 388, 386, '#101012'); for (let r = 376; r > 150; r -= 3.2) { d.beginPath(); d.arc(388, 388, r, 0, 7); d.strokeStyle = `rgba(255,255,255,${(Math.round(r) % 5) * 0.012 + 0.02})`; d.lineWidth = 1; d.stroke(); }
  if (d.createConicGradient) { const s = d.createConicGradient(0.5, 388, 388); [[0, 0], [0.06, 0.2], [0.13, 0], [0.5, 0], [0.56, 0.2], [0.63, 0], [1, 0]].forEach(([a, b]) => s.addColorStop(a, `rgba(255,255,255,${b})`)); disc(d, 388, 388, 384, s); }
  disc(d, 388, 388, 138, bw ? '#e4002b' : k.bg); const on = over(bw ? '#e4002b' : k.bg, k.ink); line(d, 'SIDE A', F.sans, 25, 388, 318, { color: on, align: 'center' }); line(d, up(clean(f.title)), F.sans, 20, 388, 474, { color: on, align: 'center', max: 210 }); disc(d, 388, 388, 13, k.id === 'black-and-white' ? '#dedcd6' : tint(k.alt, 0.25));
  lay(ctx, D, tall ? W / 2 : x + q - 118, tall ? y - 24 : y + q / 2, tall ? 0.12 : 0.4, { alpha: 0.5 });
  // the cover
  const C = sheet(q * m, q * m), g = pen2d(C); g.scale(m, m); fill(g, bw ? '#111' : k.bg, 0, 0, q, q);
  g.drawImage(duotone(view(S, q * m, q * m, { air: 0.03 }), k.ink, bw ? '#ffffff' : tint(k.bg, shine(k.bg) < 0.12 ? 0.74 : 0.5), 0.8), 0, 0, q, q);
  g.save(); g.globalCompositeOperation = 'multiply'; fill(g, sweep(g, 0, 0, 0, q, [[0, bw ? '#bbbbbb' : k.bg], [0.4, '#ffffff'], [1, '#ffffff']]), 0, 0, q, q); g.restore();
  fill(g, sweep(g, 0, q - 330, 0, q, [[0, fade(k.ink, 0)], [0.6, fade(k.ink, 0.8)], [1, fade(k.ink, 0.92)]]), 0, q - 330, q, 330);
  bigName(g, f.star, F.black, 34, q - 196, q - 68, 96, { color: bw ? '#ffffff' : tint(k.alt === '#111111' ? '#ffffff' : k.alt, k.alt === '#1c2b6b' || k.alt === '#7a1138' ? 0.75 : 0), lo: 0.42, hi: 1.25 });
  line(g, cased(f.named ? clean(f.title) : f.main.name), F.serifI, 58, 36, q - 34, { color: '#ffffff', max: q - 72 });
  g.save(); g.globalAlpha = 0.07; g.beginPath(); g.arc(q / 2, q / 2, 372, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(); g.restore(); fill(g, sweep(g, 0, 0, 14, 0, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]), 0, 0, 14, q); grain(g, q, q, 0.05);
  lay(ctx, C, x + (q * m) / 2, y + (q * m) / 2, 0, { dx: 8, dy: 14, alpha: 0.55 });
  // the back-cover listing
  const ink = shine(k.alt) < 0.12 && k.alt !== '#111111' ? '#ffffff' : k.ink, L = f.lifts.slice(0, 8), rows = Math.ceil(L.length / 2), cw = per(470, 478, 478), top = per(906, 1168, 1480), step = tall ? Math.min(76, 216 / rows) : 50, z = per(1, 1.05, 1.07), sum = per(1172, 1424, 1318); rule(ctx, 50, top, 980, 5, ink);
  L.forEach((l, i) => { const c = Math.floor(i / rows), lx = 50 + c * (980 - cw), ly = top + 56 + (i % rows) * step; line(ctx, `${c ? 'B' : 'A'}${(i % rows) + 1}`, F.monoB, 28 * z, lx, ly, { color: ink }); const lw = widthOf(l.load, F.sans(30 * z)); line(ctx, l.name, F.sans, 31 * z, lx + 56 * z, ly, { color: ink, max: cw - per(80, 68, 69) - lw }); line(ctx, l.load, F.sans, 30 * z, lx + cw, ly, { color: ink, align: 'right' }); });
  rule(ctx, 50, sum, 980, 5, ink); block(ctx, `${f.total} ${f.unit}`, F.black, 50, sum + 32, per(520, 570, 570), per(86, 100, 104), { color: ink, align: 'left', lo: 0.5, hi: 1.2 }); line(ctx, `${f.mins} minutes, ${f.also.toLowerCase()}`, F.sans, per(30, 34, 34), 1030, sum + per(58, 64, 66), { color: ink, align: 'right' }); line(ctx, tag(f).join('  ') || `${f.month} ${f.dayNum}, ${f.year}`, F.sans, per(26, 30, 30), 1030, sum + per(112, 126, 130), { color: ink, align: 'right', max: per(440, 400, 400) });
}

// ── Mixtape ──────────────────────────────────────────────────────────────────
function cassette(ctx, S, f, k) {
  const dark = k.b === '#1c1a18'; ctx.drawImage(wood('#8a5f3c', { planks: per(4, 5, 6), seed: 6 }), 0, 0); vignette(ctx, 0.45);
  // the card from the case
  const tall = H > 1350, L = f.lifts.slice(0, 8), rows = Math.ceil(L.length / 2), jw = tall ? 960 : 900, jh = per(566, 930, 1230), step = per(47, 58, 64), ph = tall ? per(0, 512, 772) + (4 - rows) * step : jh, pen = dark ? '#1c3fa8' : k.b, slim = stands(S, [jw, ph], [440, jh]);
  const J = sheet(jw, jh), g = pen2d(J); fill(g, k.paper, 0, 0, jw, jh); g.drawImage(photo(S, slim ? 440 : tall ? jw : 392, slim ? jh : ph, { contrast: 0.5, sat: 1.05, fade: 0.04 }), 0, 0);
  if (slim) { // someone standing gets the full height of the card, with the songs beside them
    const x = 470, cw = 458, s = per(0, 48, 54), gap = Math.min(100, (jh - 290) / L.length); line(g, clean(f.title), F.hand, 88, x, 92, { color: k.a, max: cw }); rule(g, x, 116, cw, 3, k.a);
    L.forEach((l, i) => { const y = 196 + i * gap, lw = widthOf(l.load.toLowerCase(), F.hand(s)); g.save(); g.globalAlpha = 0.25; rule(g, x, y + 12, cw, 1.5, pen); g.restore(); line(g, l.name, F.hand, s, x + 4, y, { color: pen, max: cw - 16 - lw }); line(g, l.load.toLowerCase(), F.hand, s, x + cw - 2, y, { color: pen, align: 'right' }); });
  } else if (tall) { // a longer card: the photo across the top, side A and side B under it
    const s = per(0, 46, 50), cw = 430; line(g, clean(f.title), F.hand, per(0, 80, 92), 30, ph + per(0, 78, 88), { color: k.a, max: jw - 60 }); rule(g, 30, ph + per(0, 98, 112), jw - 60, 3, k.a);
    L.forEach((l, i) => { const x = 30 + Math.floor(i / rows) * 470, y = ph + per(0, 156, 176) + (i % rows) * step, lw = widthOf(l.load.toLowerCase(), F.hand(s)); g.save(); g.globalAlpha = 0.25; rule(g, x, y + 10, cw, 1.5, pen); g.restore(); line(g, l.name, F.hand, s, x + 4, y, { color: pen, max: cw - 14 - lw }); line(g, l.load.toLowerCase(), F.hand, s, x + cw - 2, y, { color: pen, align: 'right' }); });
  } else {
  line(g, clean(f.title), F.hand, 80, 424, 84, { color: k.a, max: 446 }); rule(g, 424, 104, 446, 3, k.a);
  L.forEach((l, i) => { const y = 158 + i * step, lw = widthOf(l.load.toLowerCase(), F.hand(42)); g.save(); g.globalAlpha = 0.25; rule(g, 424, y + 9, 446, 1.5, pen); g.restore(); line(g, l.name, F.hand, 44, 428, y, { color: pen, max: 420 - lw }); line(g, l.load.toLowerCase(), F.hand, 42, 868, y, { color: pen, align: 'right' }); });
  }
  if (f.named || f.link) line(g, [f.named && `from ${f.whoRaw}`, f.link].filter(Boolean).join('   '), F.hand, per(42, 46, 50), slim ? 474 : tall ? 34 : 428, jh - per(21, 26, 28), { color: k.a, max: slim ? 450 : tall ? jw - 68 : 440 });
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.6; g.drawImage(paper('#fbf4e2', { w: jw, h: jh, seed: 4, age: 0.7, folds: false }), 0, 0); g.restore(); lay(ctx, J, per(548, 540, 540), per(350, 490, 648), per(-0.03, -0.014, -0.014), { alpha: 0.6 });
  // the tape
  const w = 950, h = 602, T = sheet(w, h), t = pen2d(T), shell = dark ? '#d8d3c7' : tint(k.b, 0.1), deep = dark ? '#8e887b' : tint(k.b, -0.45);
  round(t, 0, 0, w, h, 26); t.fillStyle = sweep(t, 0, 0, 0, h, [[0, tint(dark ? '#d8d3c7' : k.b, 0.28)], [0.06, shell], [1, deep]]); t.fill();
  for (const [a, b] of [[26, 26], [w - 26, 26], [26, h - 26], [w - 26, h - 26], [w / 2, h - 54]]) { disc(t, a, b, 11, 'rgba(0,0,0,0.45)'); disc(t, a - 1, b - 1, 8, '#b9bcc2'); rule(t, a - 6, b - 2, 11, 2.5, '#555'); }
  round(t, 56, 42, w - 112, 386, 16); t.fillStyle = k.paper; t.fill(); t.save(); t.clip(); fill(t, k.a, 56, 256, w - 112, 86); fill(t, tint(k.a, 0.45), 56, 342, w - 112, 26); fill(t, tint(k.a, 0.75), 56, 368, w - 112, 20); for (const y of [118, 180]) rule(t, 150, y, w - 260, 2, 'rgba(0,0,0,0.25)'); t.restore();
  line(t, 'A', F.black, 66, 82, 112, { color: k.a === k.b ? '#1c1a18' : k.a }); line(t, `${clean(f.title)}, ${f.mon} ${f.dayNum}`, F.hand, 68, 154, 110, { color: pen, max: w - 270 }); line(t, `${f.total} ${f.unit.toLowerCase()} in ${f.also.toLowerCase()}`, F.hand, 58, 154, 172, { color: pen, max: w - 270 }); line(t, `${f.mins} MIN`, F.sans, 28, w - 84, 412, { color: '#26221d', align: 'right' }); line(t, 'HEAVY BIAS', F.sans, 28, 84, 412, { color: '#26221d' });
  round(t, 230, 212, w - 460, 150, 75); t.fillStyle = '#17171a'; t.fill(); round(t, 380, 236, 190, 102, 10); t.fillStyle = '#2c241e'; t.fill(); disc(t, 330, 287, 104 * 0.98, 'rgba(0,0,0,0)'); t.save(); round(t, 380, 236, 190, 102, 10); t.clip(); disc(t, 305, 287, 150, '#4a3324'); disc(t, 645, 287, 96, '#4a3324'); t.restore();
  for (const cx of [305, 645]) { disc(t, cx, 287, 56, '#f1efe8'); disc(t, cx, 287, 38, '#17171a'); for (let i = 0; i < 6; i++) { t.save(); t.translate(cx, 287); t.rotate((i * Math.PI) / 3 + 0.3); fill(t, '#f1efe8', -5, -40, 10, 16); t.restore(); } }
  poly(t, [[196, h], [226, 470], [w - 226, 470], [w - 196, h]], 'rgba(0,0,0,0.2)'); for (const a of [286, 380, 570, 664]) disc(t, a, 552, a === 380 || a === 570 ? 13 : 19, '#17171a');
  fill(t, sweep(t, 0, 0, w, h, [[0, 'rgba(255,255,255,0.2)'], [0.3, 'rgba(255,255,255,0)'], [0.6, 'rgba(255,255,255,0.05)'], [1, 'rgba(0,0,0,0.12)']]), 0, 0, w, h); const M = sheet(w, h), m = pen2d(M); round(m, 0, 0, w, h, 26); m.fill(); t.globalCompositeOperation = 'destination-in'; t.drawImage(M, 0, 0);
  lay(ctx, T, per(530, 540, 540), per(990, 1290, 1582), per(0.035, 0.02, 0.02), { dx: 14, dy: 24, alpha: 0.7 });
}

// ── Ticket stub ──────────────────────────────────────────────────────────────
function ticket(ctx, S, f, k) {
  ctx.drawImage(plaster(k.b === '#1c1a18' ? '#3a3835' : tint(k.b, 0.06), { seed: 5, rough: 1.4 }), 0, 0); vignette(ctx, 0.5);
  const w = per(800, 880, 920), h = per(1262, 1540, 1740), tear = h - per(294, 306, 320), head = per(146, 164, 180), py = per(382, 440, 488), slim = stands(S, [w - 88, tear - 166 - py], [w - 338, tear - 40 - py]), ph = tear - (slim ? 40 : 166) - py, pw = w - 88 - (slim ? 250 : 0), sw = Math.floor((w - 88) / 3), T = sheet(w, h), g = pen2d(T); fill(g, k.paper, 0, 0, w, h);
  // a fine repeating ground, so nobody copies it
  g.save(); g.globalAlpha = 0.2; for (let y = 0; y < h + 60; y += 13) { g.beginPath(); for (let x = 0; x <= w; x += 10) g.lineTo(x, y + Math.sin(x / 46 + y / 70) * 11); g.strokeStyle = k.a; g.lineWidth = 1.6; g.stroke(); } g.restore();
  fill(g, k.a, 0, 0, w, head); line(g, 'ADMIT ONE LIFTER', F.anton, per(40, 45, 50), w / 2, per(56, 63, 70), { color: k.paper, align: 'center', track: 0.2 }); line(g, `${up(f.weekday)} ${up(f.mon)} ${f.dayNum} ${f.year}   ${f.clock}`, F.monoB, per(33, 37, 40), w / 2, per(112, 126, 138), { color: k.paper, align: 'center', max: w - 80 });
  bigName(g, f.star, F.anton, 44, head + 32, w - 88, per(122, 150, 176), { color: k.b, lo: 0.5, hi: 1.7 }); line(g, f.named ? `LIVE: ${up(clean(f.title))}` : 'LIVE, ONE WORKOUT ONLY', F.gothic, per(48, 54, 60), w / 2, py - 26, { color: k.a, align: 'center', track: 0.06, max: w - 90 });
  g.save(); g.beginPath(); g.rect(44, py, pw, ph); g.clip(); fill(g, tint(k.a, 0.1), 44, py, pw, ph); g.drawImage(duotone(crop(S, pw, ph, 1, 0.5, 0.2), k.b, k.paper, 0.8), 44, py); g.restore(); g.strokeStyle = k.b; g.lineWidth = 5; g.strokeRect(44, py, pw, ph);
  const seat = (a, b, x, ww, y = tear - 138) => { line(g, a, F.sans, 22, x + ww / 2, y + 22, { color: k.b, align: 'center', track: 0.1 }); block(g, b, F.anton, x + 10, y + 38, ww - 20, 66, { color: k.b, lo: 0.4, hi: 1.2 }); };
  [['LIFTS', String(f.lifts.length)], ['SETS', String(f.sets)], ['MINUTES', String(f.mins)]].forEach(([a, b], i) => { if (slim) { const row = ph / 3, sx = w - 44 - 230; seat(a, b, sx, 230, py + i * row + (row - 104) / 2); if (i) rule(g, sx + 20, py + i * row, 190, 3, k.b); return; } seat(a, b, 44 + i * sw, sw); if (i) rule(g, 44 + i * sw, tear - 130, 3, 92, k.b); });
  for (let x = 14; x < w; x += 27) disc(g, x, tear, 5.5, fade(k.b, 0.8));
  block(g, `${f.total} ${f.unitLong}`, F.anton, 44, tear + 38, w - 270, per(92, 98, 104), { color: k.a, align: 'left', lo: 0.45, hi: 1.2 }); line(g, `${f.main.name}, ${f.main.detail.toLowerCase()}`, F.sans, per(31, 33, 35), 44, tear + per(178, 186, 194), { color: k.b, max: w - 280 }); line(g, tag(f).join('  ') || 'NO REFUNDS. NO SPOTS HELD.', F.sans, per(25, 27, 29), 44, tear + per(224, 234, 244), { color: k.b, max: w - 280 }); line(g, `No. ${f.serial}`, F.monoB, per(25, 27, 29), 44, tear + per(264, 276, 288), { color: k.a });
  g.save(); g.translate(w - 40, tear + 32); g.rotate(Math.PI / 2); barcode(g, 0, 0, per(232, 244, 256), 138, f.seed, k.b); g.restore();
  // notches and a torn foot
  g.save(); g.globalCompositeOperation = 'destination-out'; for (const y of [tear]) { disc(g, 0, y, 26, '#000'); disc(g, w, y, 26, '#000'); } const r = rng(f.seed + 2); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 9) g.lineTo(x, h - 5 - r() * 9); g.lineTo(w, h); g.fill(); g.restore();
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1; const P = paper('#fbf5e6', { w, h, seed: 13, age: 1.1 }); g.globalCompositeOperation = 'multiply'; const Q = sheet(w, h), z = pen2d(Q); z.drawImage(P, 0, 0); z.globalCompositeOperation = 'destination-in'; z.drawImage(T, 0, 0); g.drawImage(Q, 0, 0); g.restore();
  lay(ctx, T, W / 2, H / 2, per(-0.045, -0.04, -0.035), { dx: 16, dy: 24, spread: 26, alpha: 0.7 });
}

// ── Tour shirt ───────────────────────────────────────────────────────────────
function tour(ctx, S, f, k) {
  const s = per(1, 1.2, 1.42), X = (v) => 540 + (v - 540) * s, Y = (v) => 62 + (v - 62) * s, hem = H - 1350;
  ctx.drawImage(plaster(k.bg === '#ffffff' ? '#d9d7d1' : k.bg, { seed: 8 }), 0, 0);
  const cloth = '#17171a', T = sheet(W, H), g = pen2d(T);
  const to = (a, b) => g.lineTo(X(a), Y(b)), bend = (a, b, c, d, e, h) => g.bezierCurveTo(X(a), b, X(c), d, X(e), h), collar = () => { g.beginPath(); g.moveTo(X(372), 62); bend(430, Y(128), 650, Y(128), 708, 62); };
  collar(); to(800, 92); bend(900, Y(130), 1000, Y(250), 1072, Y(420)); to(908, 500); to(876, 452); bend(884, 780 + hem / 2, 884, 1080 + hem, 896, 1310 + hem); bend(700, 1334 + hem, 380, 1334 + hem, 184, 1310 + hem); bend(196, 1080 + hem, 196, 780 + hem / 2, 204, Y(452)); to(172, 500); to(8, 420); bend(80, Y(250), 180, Y(130), 280, Y(92)); g.closePath(); g.fillStyle = cloth; g.fill();
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.9; g.drawImage(plaster('#1d1d21', { rough: 3.2, seed: 12 }), 0, 0); g.globalAlpha = 1; for (const [x, y, q, c] of [[X(204), Y(470), 170 * s, 0.5], [X(876), Y(470), 170 * s, 0.5], [540, 1340 + hem, 420 * s, 0.35]]) fill(g, glowAt(g, x, y, q, [[0, `rgba(0,0,0,${c})`], [1, 'rgba(0,0,0,0)']])); collar(); g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 26 * s; g.stroke(); grain(g, W, H, 0.06, 9); g.restore();
  shadow(ctx, T, 0, 0, { dx: 10, dy: 26, spread: 34, alpha: 0.55 }); ctx.drawImage(T, 0, 0);
  const P = sheet(W, H), p = pen2d(P), a = k.bg === '#ffffff' ? '#ffffff' : k.pop, b = k.alt === '#111111' || k.alt === '#1c2b6b' || k.alt === '#7a1138' ? '#ffffff' : k.alt, x = per(246, 187, 122), w = per(588, 706, 836);
  // few lifts leave room on the shirt, and the picture takes it
  const L = f.lifts.slice(0, 9), room = per(372, 396, 420), step = Math.min(per(42, 44, 46), room / L.length), size = per(38, 42, 46), slack = hem ? room - step * L.length : 0, box = [x + per(40, 20, 0), per(316, 366, 424), w - per(80, 40, 0), per(470, 622, 732) + slack], foot = per(1214, 1434, 1628);
  bigName(p, f.star, F.black, x, per(168, 190, 212), w, per(78, 98, 118), { color: a, lo: 0.45, hi: 1.25 }); line(p, `${up(clean(f.title))} TOUR ${f.year}`, F.gothic, per(42, 50, 60), W / 2, per(296, 346, 400), { color: b, align: 'center', track: 0.08, max: w });
  lifter(p, S, box, { sink: !hem || !!S.cut, frame: 6, color: a, treat: (c) => halftone(develop(c, { contrast: 0.8, bright: 0.06 }), '#17171a', { cell: 5.4, gamma: 0.8, floor: 0 }), edge: 0 });
  // white under-ink so the dots read on black cloth
  const R = sheet(W, H), q = pen2d(R); lifter(q, S, box, { sink: !hem || !!S.cut, frame: 6, color: a, treat: (c) => { const o = sheet(c.width, c.height), z = pen2d(o); z.drawImage(c, 0, 0); z.globalCompositeOperation = 'source-in'; fill(z, sweep(z, 0, 0, 0, c.height, [[0, a], [1, b]]), 0, 0, c.width, c.height); return o; } }); q.drawImage(P, 0, 0);
  L.forEach((l, i) => { const y = per(838, 1054, 1222) + slack + i * step, lw = widthOf(l.load, F.gothic(size)); line(q, up(l.name), F.gothic, size, x, y, { color: i % 2 ? b : a, max: w - lw - 30, track: 0.03 }); line(q, l.load, F.gothic, size, x + w, y, { color: i % 2 ? b : a, align: 'right' }); });
  rule(q, x, foot, w, 3, a); line(q, `${f.total} ${f.unitLong}, SOLD OUT`, F.gothic, per(44, 52, 58), W / 2, foot + per(46, 56, 60), { color: a, align: 'center', track: 0.05, max: w }); if (f.link) line(q, f.link, F.sans, per(22, 26, 28), W / 2, foot + per(76, 98, 108), { color: b, align: 'center', max: w });
  wearInk(R, 0.32, 8); ctx.drawImage(R, 0, 0);
}

// ── Theater marquee ──────────────────────────────────────────────────────────
function marquee(ctx, S, f, k) {
  const tall = H > 1350, sy = per(40, 40, 96);
  fill(ctx, sweep(ctx, 0, 0, 0, H, [[0, k.dark], [0.55, k.mid], [1, k.dark]])); bricks(ctx, tint(k.mid, -0.35), k.dark, { y: 0, h: H, bw: 120, bh: 44 }); fill(ctx, fade(k.dark, 0.45));
  fill(ctx, glowAt(ctx, 540, 520, 900, [[0, fade(k.glow, 0.5)], [1, fade(k.glow, 0)]]));
  // the sign up top
  const glow = (t, face, x, y, w, h, c) => { ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 36; block(ctx, t, face, x, y, w, h, { color: c, lo: 0.45, hi: 1.3 }); block(ctx, t, face, x, y, w, h, { color: c, lo: 0.45, hi: 1.3 }); ctx.restore(); block(ctx, t, face, x, y, w, h, { color: tint(c, 0.72), lo: 0.45, hi: 1.3 }); };
  round(ctx, 150, sy, 780, 176, 88); ctx.fillStyle = tint(k.mid, -0.55); ctx.fill(); ctx.strokeStyle = k.hot; ctx.lineWidth = 8; ctx.save(); ctx.shadowColor = k.hot; ctx.shadowBlur = 26; ctx.stroke(); ctx.restore(); glow('THE IRON', F.lilita, 220, sy + 44, 640, 88, k.glow);
  // letter board
  const x = 54, y = sy + 206, w = W - 108, h = per(402, 440, 440), big = per(88, 96, 96); poly(ctx, [[x - 34, y + h + 54], [x, y - 16], [x + w, y - 16], [x + w + 34, y + h + 54]], tint(k.hot, -0.35)); fill(ctx, '#1b1512', x, y, w, h); fill(ctx, glowAt(ctx, W / 2, y + h / 2, 640, [[0, '#fffdf2'], [1, '#ffe9b8']]), x + 14, y + 14, w - 28, h - 28); for (let i = 1; i < 4; i++) rule(ctx, x + 14, y + 14 + i * ((h - 28) / 4) - 2, w - 28, 4, 'rgba(80,55,20,0.28)');
  const r = rng(f.seed + 1), rows = [f.named ? f.who : 'NOW LIFTING', up(clean(f.title)), `${f.total} ${f.unitLong}`, `${up(f.main.name)} ${f.main.load}`];
  rows.forEach((t, i) => { const rh = (h - 28) / 4, base = y + 14 + i * rh + rh * 0.82, size = Math.min(big, (big * (w - 90)) / Math.max(1, [...t].reduce((a, c) => a + widthOf(c, F.bebas(big)) + big / 10 + 0.2, 0))); let at = W / 2 - [...t].reduce((a, c) => a + widthOf(c, F.bebas(size)) + size * 0.1, 0) / 2; for (const c of t) { ctx.save(); const cw = widthOf(c, F.bebas(size)); ctx.translate(at + cw / 2, base + (r() - 0.5) * 5); ctx.rotate((r() - 0.5) * 0.035); line(ctx, c, F.bebas, size, 0, 0, { color: i === 0 ? '#c01f1a' : '#17130f', align: 'center' }); ctx.restore(); at += cw + size * 0.1; } });
  // chasing bulbs
  const bulb = (a, b, on) => { if (on) { ctx.save(); ctx.globalAlpha = 0.4; disc(ctx, a, b, 17, k.hot); ctx.restore(); } disc(ctx, a, b, 9, on ? '#fff8dc' : tint(k.hot, -0.2)); }; let n = 0; for (let a = x - 6; a <= x + w + 8; a += 34) { bulb(a, y - 2, n++ % 3); bulb(a, y + h + 4, n % 3); } for (let b = y + 30; b < y + h; b += 34) { bulb(x - 6, b, n++ % 3); bulb(x + w + 6, b, n % 3); } for (let a = x - 14; a <= x + w + 20; a += 40) bulb(a, y + h + 38, n++ % 2);
  // the poster case by the door
  const slim = stands(S, [860, per(524, 680, 872)], [496, per(524, 730, 958)]), broad = tall && !slim, px = broad ? 110 : 292, py = broad ? y + h + per(0, 100, 186) : per(748, y + h + 100, y + h + 100), pw = broad ? 860 : 496, ph = slim ? per(0, 730, 958) : per(524, 680, 872), mid = slim ? py + ph / 2 - 50 : 960; ctx.save(); ctx.shadowColor = k.hot; ctx.shadowBlur = 50; fill(ctx, '#2a1d10', px - 26, py - 26, pw + 52, ph + 52); ctx.restore(); ctx.strokeStyle = '#c99b45'; ctx.lineWidth = 9; ctx.strokeRect(px - 20, py - 20, pw + 40, ph + 40); ctx.drawImage(photo(S, pw, ph, { contrast: 0.6, sat: 1.1 }), px, py); fill(ctx, sweep(ctx, px, py, px + pw, py + ph, [[0, 'rgba(255,255,255,0.22)'], [0.28, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.05)']]), px, py, pw, ph);
  const side = (cx, a, b) => { line(ctx, a, F.bebas, 34, cx, mid, { color: k.pale, align: 'center', track: 0.1, max: 230 }); line(ctx, b, F.bebas, 62, cx, mid + 62, { color: k.hot, align: 'center', max: 226 }); }; const wide = (a, b, x, align) => { const base = per(0, py + ph + 92, y + h + 134), n = widthOf(align === 'left' ? a : b, F.bebas(align === 'left' ? 46 : 74)) + (align === 'left' ? 28 : 18); line(ctx, a, F.bebas, 46, align === 'left' ? x : x - n, base, { color: k.pale, align, track: 0.06 }); line(ctx, b, F.bebas, 74, align === 'left' ? x + n : x, base, { color: k.hot, align }); };
  if (broad) { wide('SHOWING', `${up(f.mon)} ${f.dayNum}`, px - 20, 'left'); wide('RUNS', `${f.mins} MIN`, px + pw + 20, 'right'); } else { side(136, 'SHOWING', `${up(f.mon)} ${f.dayNum}`); side(944, 'RUNS', `${f.mins} MIN`); } if (f.link) line(ctx, f.link, F.sans, per(24, 28, 30), W / 2, per(1339, 1604, 1872), { color: k.pale, align: 'center', max: 700 });
  vignette(ctx, 0.5, '0,0,0', per(380, 520, 640), per(960, 1160, 1360));
}

export default [
  { id: 'album', name: 'Record Sleeve', category: 'Music', draw: album, scenes: [], inks: fromFlat() },
  { id: 'cassette', name: 'Mixtape', category: 'Music', draw: cassette, scenes: [], inks: fromPrint() },
  { id: 'ticket', name: 'Ticket Stub', category: 'Music', draw: ticket, scenes: [], inks: fromStock() },
  { id: 'tour', name: 'Tour Shirt', category: 'Music', draw: tour, scenes: [], inks: fromFlat() },
  { id: 'marquee', name: 'Theater Marquee', category: 'Movies', draw: marquee, scenes: [], inks: fromNight() },
];
