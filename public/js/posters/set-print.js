// Things that come off a press: movie sheets, comics, paperbacks, street posters.
import { W, H, F, sheet, rng, paper, grain, block, line, rule, star, rays, barcode, widthOf, place, figure, view, halftone, engrave, halo, shape, shadow, print, wearInk, duotone, develop } from './kit.js';
import { bigName, splitName } from './designs.js';
import { spell } from './words.js';
import { up, tag, cased, lifter, photo, crop, wrap, filled, lay, pen2d, tint, fade, sweep, glowAt, fill, poly, disc, vignette, tones, wood, over, shine, clear, lit } from './props.js';
import { fromPrint, fromStock, fromFlat, fromNight } from './palettes.js';

/** One number for each picture shape: post, pin, story. */
const at = (post, pin, story) => (H > 1700 ? story : H > 1400 ? pin : post);
/** The rest of the lifts, two to a row, for the foot of a tall poster. */
const billing = (f, n = 6) => { const l = (f.rest.length ? f.rest : f.lifts).slice(0, n).map((x) => `${up(x.name)} ${x.load}`), k = l.length > 3 ? 2 : 1; return l.filter((_, i) => i % k === 0).map((_, i) => l.slice(i * k, i * k + k).join('  ★  ')); };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ── Movie poster ─────────────────────────────────────────────────────────────
function movie(ctx, S, f, k) {
  const B = at(0, 190, 400); // how far the title and everything above it moves down
  fill(ctx, glowAt(ctx, 540, 470 + B / 2, 980 + B, [[0, k.glow], [0.32, k.hot], [0.62, k.mid], [1, k.dark]]));
  ctx.save(); ctx.globalAlpha = 0.13; rays(ctx, 540, 430 + B / 2, 1400 + B, 26, '#ffffff', { turn: 0.06 }); ctx.restore();
  if (!S.cut) { const r = B ? filled(S, 0, at(0, 60, 150), W, 1010 + B - at(0, 60, 150)) : { y: 0, w: W, h: 1010 }; ctx.drawImage(photo(S, r.w, r.h, { contrast: 0.7, sat: 0.9 }), 0, r.y); if (r.y > 0) fill(ctx, k.dark, 0, 0, W, r.y + 1); fill(ctx, sweep(ctx, 0, r.y, 0, r.y + 260, [[0, fade(k.dark, r.y > 0 ? 1 : 0.75)], [1, fade(k.dark, 0)]]), 0, r.y, W, 260); }
  else lifter(ctx, S, [20, at(120, 150, 240), 1040, at(900, 1060, 1180)], { treat: (c) => develop(c, { contrast: 0.85, sat: 0.95 }), drop: { dy: 10, spread: 60, alpha: 0.55 } });
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; fill(ctx, sweep(ctx, 0, 100, W, 1000 + B, [[0, k.hot], [0.5, 'rgba(128,128,128,0.2)'], [1, k.mid]]), 0, 0, W, 1020 + B); ctx.restore();
  fill(ctx, sweep(ctx, 0, 600 + B, 0, 965 + B, [[0, fade(k.dark, 0)], [0.75, fade(k.dark, 0.9)], [1, k.dark]]), 0, 600 + B, W, 366); fill(ctx, k.dark, 0, 965 + B, W, H);
  const sky = at(150, 180, 330); fill(ctx, sweep(ctx, 0, 0, 0, sky, [[0, fade(k.dark, 0.85)], [0.55, fade(k.dark, 0.6)], [1, fade(k.dark, 0)]]), 0, 0, W, sky); // the names stay readable on a bright sky
  f.lifts.slice(0, 3).forEach((l, i) => line(ctx, up(l.name), F.bebas, at(36, 40, 44), [200, 540, 880][i], at(72, 84, 172), { color: '#ffffff', align: 'center', track: 0.14, max: 310 }));
  if (f.named) line(ctx, f.who, F.bebas, at(44, 50, 56), W / 2, 905 + B, { color: k.pale, align: 'center', track: 0.32, max: 900 });
  const t = up(f.title).replace(/\s*[·|]\s*/g, ' ');
  const th = at(142, 142, 154), L = sheet(W, th + 58), g = pen2d(L); block(g, t, F.cinzel, 60, 20, W - 120, th, { color: '#fff', lo: 0.55, hi: 1.25, valign: 'middle' });
  g.globalCompositeOperation = 'source-in'; fill(g, sweep(g, 0, 20, 0, 20 + th, [[0, '#ffffff'], [0.45, k.pale], [0.55, k.glow], [1, k.pale]]), 0, 0, W, th + 58);
  ctx.drawImage(L, 0, 912 + B);
  line(ctx, `${f.total} ${f.unitLong}. ${f.mins} MINUTES. ONE LIFTER.`, F.bebas, at(40, 46, 52), W / 2, at(1122, 1325, 1548), { color: k.glow, align: 'center', track: 0.16, max: at(940, 960, 960) });
  const cast = f.lifts.map((l) => up(l.name)), last = cast.pop();
  wrap(ctx, `${f.named ? `${f.who} AND ` : ''}HEAVY OBJECTS PRESENT "${t}" STARRING ${cast.join('  ')}${last ? ` AND ${last} AS ITSELF` : ''}  RUNNING TIME ${f.mins} MINUTES`, F.gothic, at(36, 40, 46), at(90, 70, 60), at(1172, 1376, 1614), W - at(180, 140, 120), at(38, 41, 49), { color: fade('#ffffff', 0.72), align: 'center', max: at(3, 4, 4) });
  line(ctx, `${up(f.month)} ${f.dayNum}`, F.bebas, at(60, 68, 80), W / 2, f.link ? at(1300, 1560, 1835) : at(1312, 1576, 1850), { color: '#ffffff', align: 'center', track: 0.2 });
  if (f.link) line(ctx, f.link, F.sansM, at(24, 26, 30), W / 2, at(1332, 1596, 1880), { color: k.pale, align: 'center', max: 700 });
  grain(ctx, W, H, 0.05);
}

// ── Monster movie, 1957 ──────────────────────────────────────────────────────
function creature(ctx, S, f, k) {
  const B = at(0, 157, 331), G = 1158 + B; // G is where the street starts
  fill(ctx, sweep(ctx, 0, 0, 0, 1000 + B, [[0, k.a], [0.5, k.b === k.a ? k.a : tint(k.a, 0.35)], [1, k.paper]]));
  ctx.save(); ctx.globalAlpha = 0.5; for (const [x, a, b] of [[120, -0.1, 0.2], [960, -0.24, 0.06], [540, -0.4, -0.18]]) poly(ctx, [[x, 1120 + B], [x + a * 1700, -40], [x + b * 1700, -40]], fade(k.paper, 0.55)); ctx.restore();
  lifter(ctx, S, [at(70, 40, 40), at(330, 385, 500), at(940, 1000, 1000), at(800, 902, 961)], { edge: 8, color: k.b, frame: 10, treat: (c) => tones(c, [k.b, tint(k.a, -0.25), k.a, tint(k.paper, 0.35)], [0.24, 0.46, 0.7]) });
  // the city, for scale
  const r = rng(31); let x = -10;
  for (let d = 0; d < 2; d++) for (x = -10 - d * 20; x < W;) { const w = 50 + r() * 74, h = ((d ? 70 : 150) + r() * (d ? 90 : 130)) * at(1, 1.1, 1.25), y = 1160 + B - h; fill(ctx, d ? '#0f0c12' : tint(k.b, -0.35), x, y, w, h + 40); if (r() > 0.6) fill(ctx, d ? '#0f0c12' : tint(k.b, -0.35), x + w / 2 - 3, y - 34, 6, 36); for (let wy = y + 12; wy < 1150 + B; wy += 20) for (let wx = x + 9; wx < x + w - 12; wx += 17) if (r() > 0.55) fill(ctx, k.paper, wx, wy, 7, 10); x += w + 3; }
  const say = (t, face, y, h, turn, c, lo = 0.5) => { ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.rotate(turn); for (let i = 12; i > 0; i--) block(ctx, t, face, -490 + i, -h / 2 + i, 980, h, { color: k.b, lo, hi: 1.35 }); block(ctx, t, face, -490, -h / 2, 980, h, { color: c, stroke: k.b, lw: 5, lo, hi: 1.35 }); ctx.restore(); };
  say('ATTACK OF THE', F.lilita, at(52, 62, 172), at(74, 88, 100), -0.045, k.paper); say(`${f.total} ${f.unitLong}!`, F.bungee, at(158, 184, 300), at(150, 174, 184), -0.045, k.a === k.b ? k.paper : '#ffe14a', 0.42);
  fill(ctx, '#0f0c12', 0, G, W, H - G + 8);
  const see = f.lifts.slice(0, B ? 6 : 4).map((l) => `SEE! ${up(l.name)}!`), rows = B && see.length > 3 ? [see.slice(0, 3), see.slice(3)] : [see];
  rows.forEach((r, i) => line(ctx, r.join('   '), F.lilita, 46, W / 2, at(1218, 1382, 1560) + (rows.length > 1 ? i : 0.5 * (B && 1)) * at(0, 48, 58), { color: k.paper, align: 'center', max: W - 70 }));
  line(ctx, [f.named && `STARRING ${f.who}`, `${f.also}`, `${f.mins} MINUTES`].filter(Boolean).join('  ★  '), F.lilita, at(38, 46, 54), W / 2, at(1272, 1494, 1690), { color: '#ffe14a', align: 'center', max: W - 90 });
  line(ctx, f.link || `NOW SHOWING ${up(f.weekday)}, ${up(f.month)} ${f.dayNum}`, F.sans, at(25, 32, 44), W / 2, at(1318, 1558, 1800), { color: k.paper, align: 'center', max: W - 120 });
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.85; ctx.drawImage(paper('#f7efe0', { seed: 6, age: 1.1 }), 0, 0); ctx.restore();
}

// ── Comic book cover ─────────────────────────────────────────────────────────
function comic(ctx, S, f, k) {
  fill(ctx, k.bg);
  const dots = (c, x0, y0, x1, y1, down) => { ctx.fillStyle = c; ctx.beginPath(); for (let y = y0, j = 0; y < y1; y += 15, j++) for (let x = x0 + (j % 2) * 9; x < x1; x += 18) { const t = down ? (y - y0) / (y1 - y0) : 1 - (y - y0) / (y1 - y0), q = 8.6 * Math.max(0, t); if (q > 0.7) { ctx.moveTo(x + q, y); ctx.arc(x, y, q, 0, 7); } } ctx.fill(); };
  rays(ctx, 540, at(760, 920, 1130), at(1400, 1500, 1700), 34, k.id === 'black-and-white' ? '#dcdcdc' : tint(k.bg, 0.42), { turn: 0.04 });
  dots(k.id === 'black-and-white' ? '#555555' : k.alt, 0, at(820, 1000, 1200), W, H, true); dots(fade('#ffffff', 0.5), 0, at(300, 360, 460), W, at(720, 860, 1060), false);
  lifter(ctx, S, S.cut || H < 1400 ? [at(40, 30, 20), at(330, 512, 690), at(1000, 1020, 1040), H - at(340, 522, 700)] : [0, at(0, 540, 690), W, H - at(0, 540, 690)], { edge: 10, color: '#0c0c10', frame: 12, treat: (c) => { const base = develop(c, { contrast: 0.9, sat: 1.55, bright: 0.05 }), o = sheet(c.width, c.height), g = pen2d(o); g.drawImage(base, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.6; g.drawImage(halftone(sheetOf(base), '#0c0c10', { cell: 7.5, gamma: 0.55 }), 0, 0); return o; } });
  // masthead
  const T = `THE MIGHTY`, name = f.star;
  ctx.save(); ctx.translate(W / 2, 0); ctx.transform(1, -0.035, 0, 1, 0, 0);
  const word = (t, y, h, c, x = -360, w = 850, face = F.black) => { for (let i = 14; i > 0; i--) block(ctx, t, face, x + i, y + i * 0.9, w, h, { color: '#0c0c10', lo: 0.4, hi: 1.3 }); block(ctx, t, face, x, y, w, h, { color: c, stroke: '#0c0c10', lw: 12, lo: 0.4, hi: 1.3 }); block(ctx, t, face, x, y, w, h, { color: c, lo: 0.4, hi: 1.3 }); };
  word(T, at(56, 118, 210), at(58, 96, 104), '#ffffff', at(-360, -325, -300), at(850, 800, 775)); word(name, at(142, 292, 400), at(150, 178, 244), '#ffe23d', at(-360, -505, -505), at(850, 1000, 1000)); ctx.restore();
  // corner box
  ctx.save(); if (H > 1400) { ctx.translate(32, at(0, 50, 170)); ctx.scale(at(1, 1.08, 1), at(1, 1.08, 1)); ctx.translate(-32, -32); }
  fill(ctx, '#0c0c10', 32, 32, 136, 214); fill(ctx, '#ffffff', 38, 38, 124, 202); fill(ctx, k.alt === '#111111' ? '#e01f2d' : k.alt, 38, 38, 124, 50);
  line(ctx, 'IRON', F.anton, 40, 100, 78, { color: clear(k.alt === '#111111' ? '#e01f2d' : k.alt, '#0c0c10'), align: 'center' }); line(ctx, up(f.mon), F.anton, 40, 100, 140, { color: '#0c0c10', align: 'center' }); line(ctx, `No. ${f.dayNum}`, F.anton, 34, 100, 182, { color: '#0c0c10', align: 'center' }); line(ctx, `${f.also}`, F.sans, 22, 100, 222, { color: '#0c0c10', align: 'center' }); ctx.restore();
  // the burst
  ctx.save(); ctx.translate(at(886, 868, 852), at(1022, 1240, 1450)); ctx.rotate(0.12); ctx.scale(at(1, 1.12, 1.24), at(1, 1.12, 1.24)); star(ctx, 6, 8, 178, '#0c0c10', 13, 0.7); star(ctx, 0, 0, 176, '#0c0c10', 13, 0.7); star(ctx, 0, 0, 162, '#ffe23d', 13, 0.72);
  block(ctx, f.main.load, F.black, -104, -38, 208, 60, { color: '#d81f2a', lo: 0.4 }); line(ctx, f.top ? `FOR ${f.top.reps}!` : 'NO REST!', F.black, 34, 0, 66, { color: '#0c0c10', align: 'center' }); ctx.restore();
  // caption boxes
  const box = (t, x, y, w, c = '#fff7c9') => { const s = at(42, 46, 50), q = at(64, 70, 76), n = Math.min(w, widthOf(t, F.anton(s)) + 40); fill(ctx, '#0c0c10', x - 5, y - 5, n + 10, q + 10); fill(ctx, c, x, y, n, q); line(ctx, t, F.anton, s, x + n / 2, y + at(49, 54, 58), { color: '#0c0c10', align: 'center', max: n - 28 }); };
  box(`THE ${up(f.main.name)} STRIKES!`, 36, at(1080, 1328, 1512), at(640, 640, 700)); box(`${f.total} ${f.unitLong} IN ${f.mins} MINUTES!`, 36, at(1168, 1424, 1612), at(760, 800, 840), '#ffffff');
  fill(ctx, '#ffffff', W - 212, H - 128, 176, 92); barcode(ctx, W - 202, H - 120, 156, 74, f.seed, '#0c0c10');
  const t = tag(f).join('  ·  '); if (t) { const y = at(1260, 1526, 1800); fill(ctx, '#0c0c10', 36, y, Math.min(720, widthOf(t, F.sans(27)) + 36), 50); line(ctx, t, F.sans, 27, 54, y + 35, { color: '#ffffff', max: 684 }); }
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.5; ctx.drawImage(paper('#f6ecd6', { seed: 3, age: 0.8, folds: false }), 0, 0); ctx.restore();
}
const sheetOf = (c) => { const o = sheet(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; };

// ── Manga page ───────────────────────────────────────────────────────────────
function manga(ctx, S, f, k) {
  const ink = '#111114'; fill(ctx, k.id.endsWith('stock') ? tint(k.paper, 0.25) : '#f7f5ef');
  const panel = (pts, draw) => { ctx.save(); poly(ctx, pts); ctx.clip(); draw(); ctx.restore(); poly(ctx, pts); ctx.strokeStyle = ink; ctx.lineWidth = 7; ctx.lineJoin = 'miter'; ctx.stroke(); };
  const speed = (cx, cy, r0, n, c = ink, seed = 5) => { const r = rng(seed); for (let i = 0; i < n; i++) { const a = r() * 6.283, w = 0.004 + r() * 0.014, q = r0 * (0.85 + r() * 0.5); poly(ctx, [[cx + Math.cos(a) * q, cy + Math.sin(a) * q], [cx + Math.cos(a - w) * 1700, cy + Math.sin(a - w) * 1700], [cx + Math.cos(a + w) * 1700, cy + Math.sin(a + w) * 1700]], c); } };
  const tone = (c) => halftone(develop(c, { contrast: 0.9, bw: true, bright: 0.1 }), ink, { cell: 6, gamma: 0.62 });
  if (H > 1400) return tall();
  panel([[36, 36], [1044, 36], [1044, 330], [36, 420]], () => { fill(ctx, '#fff'); ctx.drawImage(tone(crop(S, 1010, 390, 1.75, 0.5, 0.02)), 36, 36); });
  panel([[36, 446], [424, 411], [360, 760], [36, 760]], () => { fill(ctx, k.a); speed(200, 590, 120, 120, '#ffffff', 9); ctx.save(); ctx.translate(196, 596); ctx.rotate(-0.18); block(ctx, 'CLANK', F.black, -146, -66, 292, 136, { color: '#fff', stroke: ink, lw: 14, lo: 0.4 }); block(ctx, 'CLANK', F.black, -146, -66, 292, 136, { color: '#fff', lo: 0.4 }); ctx.restore(); });
  panel([[450, 409], [1044, 356], [1044, 1096], [36, 1096], [36, 786], [384, 786]], () => {
    fill(ctx, '#ffffff'); speed(690, 760, 330, 260); lifter(ctx, S, [330, 420, 760, 690], { edge: 9, color: '#ffffff', frame: 8, treat: tone });
  });
  panel([[36, 1122], [1044, 1122], [1044, 1314], [36, 1314]], () => { fill(ctx, ink); block(ctx, f.star, F.black, 64, 1150, 560, 88, { color: '#fff', align: 'left', lo: 0.45 }); line(ctx, tag(f).join('  ') || `${f.title}, ${f.month} ${f.dayNum}`, F.sans, 28, 64, 1288, { color: k.a === '#1c1a18' ? '#c9c9c9' : lit(ink, tint(k.a, 0.35)), max: 560 }); block(ctx, f.total, F.anton, 660, 1146, 356, 100, { color: k.a === '#1c1a18' ? '#ffffff' : lit(ink, tint(k.a, 0.2)), align: 'right', lo: 0.5 }); line(ctx, `${f.unitLong}, ${f.also}`, F.anton, 34, 1016, 1292, { color: '#fff', align: 'right' }); });
  bubble(196, 906, 142, 96, [up(f.main.name), f.main.detail], 400, 880); bubble(904, 128, 124, 70, ['ONE MORE', 'SET.'], 760, 190);
  function bubble(cx, cy, rx, ry, text, tx, ty) { ctx.lineWidth = 6; ctx.strokeStyle = ink; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.stroke(); poly(ctx, [[cx - 24, cy + ry * 0.7], [tx, ty], [cx + 30, cy + ry * 0.6]]); ctx.stroke(); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill(); text.forEach((t, i) => line(ctx, t, F.lilita, 36, cx, cy + 12 + (i - (text.length - 1) / 2) * 38, { color: ink, align: 'center', max: rx * 1.6 })); }
  // a taller page: the noise and the close-up share the top row, the lifter gets a panel the full width
  function tall() {
    const T = at(0, 350, 440), M = at(0, 1363, 1498), Y = M + 26, low = (x) => T + 30 - (60 * (x - 36)) / 1008, pale = k.a === '#1c1a18';
    panel([[36, 36], [424, 36], [360, low(360)], [36, low(36)]], () => { fill(ctx, k.a); speed(206, T / 2 + 24, 130, 120, '#ffffff', 9); ctx.save(); ctx.translate(206, T / 2 + 30); ctx.rotate(-0.18); for (const lw of [14, 0]) block(ctx, 'CLANK', F.black, -146, -80, 292, 160, { color: '#fff', stroke: lw ? ink : null, lw, lo: 0.4 }); ctx.restore(); });
    panel([[450, 36], [1044, 36], [1044, low(1044)], [386, low(386)]], () => { fill(ctx, '#fff'); ctx.drawImage(tone(crop(S, 660, T - 14, 2, 0.5, 0.02)), 385, 36); });
    panel([[36, low(36) + 26], [1044, low(1044) + 26], [1044, M], [36, M]], () => { fill(ctx, '#ffffff'); speed(560, T + 380, 430, 260); lifter(ctx, S, [56, T + 40, 968, M - T - 40], { alignX: 0.55, edge: 9, color: '#ffffff', frame: 8, treat: tone }); });
    panel([[36, Y], [1044, Y], [1044, H - 36], [36, H - 36]], () => {
      fill(ctx, ink); block(ctx, f.star, F.black, 64, Y + 28, 560, 88, { color: '#fff', align: 'left', lo: 0.45 }); line(ctx, tag(f).join('  ') || `${f.title}, ${f.month} ${f.dayNum}`, F.sans, 28, 64, Y + 166, { color: pale ? '#c9c9c9' : lit(ink, tint(k.a, 0.35)), max: 560 });
      block(ctx, f.total, F.anton, 660, Y + 24, 356, 100, { color: pale ? '#ffffff' : lit(ink, tint(k.a, 0.2)), align: 'right', lo: 0.5 }); line(ctx, `${f.unitLong}, ${f.also}`, F.anton, 34, 1016, Y + 168, { color: '#fff', align: 'right' });
      if (H > 1700) { const l = f.lifts.slice(0, 6), two = l.length > 3, w = two ? 452 : 952; l.forEach((x, i) => { const c = two ? i % 2 : 0, y = Y + 232 + (two ? i >> 1 : i) * 50, r = 64 + c * 500 + w, n = line(ctx, x.load, F.anton, 34, r, y, { color: pale ? '#ffffff' : lit(ink, tint(k.a, 0.2)), align: 'right' }).w; line(ctx, up(x.name), F.anton, 34, 64 + c * 500, y, { color: '#fff', max: w - n - 24 }); }); }
    });
    bubble(198, M - 170, 146, 102, [up(f.main.name), f.main.detail], 410, M - 200); bubble(920, 122, 116, 68, ['ONE MORE', 'SET.'], 800, 200);
  }
}

// ── Dime novel ───────────────────────────────────────────────────────────────
function pulp(ctx, S, f, k) {
  ctx.drawImage(wood('#5b3b26', { planks: 3, seed: 8 }), 0, 0); vignette(ctx, 0.6);
  const w = at(850, 916, 960), h = at(1250, 1490, 1752), foot = at(118, 176, 262), B = sheet(w, h), g = pen2d(B);
  fill(g, sweep(g, 0, at(160, 190, 220), 0, h, [[0, tint(k.b, 0.12)], [0.55, k.a], [1, tint(k.a, 0.45)]]), 0, 0, w, h);
  g.save(); g.globalAlpha = 0.35; for (let i = 0; i < at(9, 12, 16); i++) fill(g, k.b, 0, 340 + i * 74, w, 26); g.restore(); // blinds
  lifter(g, S, [40, at(486, 566, 662), w - 80, at(764, 874, 992)], { edge: 0, frame: 10, color: k.paper, drop: { dx: 26, dy: 16, spread: 30, alpha: 0.6 }, treat: (c) => tones(c, [tint(k.b, -0.3), tint(k.a, -0.35), tint(k.a, 0.25), k.paper], [0.26, 0.5, 0.74], { smoothen: 4 }) });
  fill(g, k.paper, 0, 0, w, at(92, 104, 126)); line(g, 'IRON LIBRARY', F.anton, at(46, 52, 62), 34, at(66, 75, 91), { color: k.b }); line(g, `No. ${f.serial.slice(4)}`, F.anton, at(36, 41, 48), w / 2 + 20, at(62, 71, 86), { color: k.b, align: 'center' }); line(g, '25¢', F.anton, at(56, 63, 76), w - 34, at(70, 80, 97), { color: k.a, align: 'right' });
  const t = cased(f.main.name), rows = t.length > 11 && t.includes(' ') ? splitName(t) : [t];
  g.save(); g.translate(w / 2, at(250, 292, 344)); const tw = w - 90, y1 = at(-128, -150, -170), y2 = at(6, 8, 14), q = at(92, 110, 132); g.rotate(-0.055);
  const say = (s, y, hh, c) => { block(g, s, F.frauncesI, -tw / 2 + 6, y + 7, tw, hh, { color: tint(k.b, -0.4), lo: 0.6, hi: 1.2 }); block(g, s, F.frauncesI, -tw / 2, y, tw, hh, { color: c, lo: 0.6, hi: 1.2 }); };
  if (rows.length > 1) { say(`The ${rows[0]}`, y1, q, k.paper); say(`${rows[1]} Affair`, y2, q, '#ffe26a'); } else { say(`The ${t}`, y1, q, k.paper); say('Affair', y2, at(104, 124, 148), '#ffe26a'); } g.restore();
  line(g, `${cap(spell(f.sets))} sets. ${f.hasWeight ? `${f.total} ${f.unitWord}. ` : ''}No witnesses.`, F.garamondB, at(42, 47, 53), w / 2, at(462, 540, 634), { color: '#ffffff', align: 'center', max: w - 90 });
  fill(g, k.b, 0, h - foot, w, foot); line(g, f.named ? f.whoNice : f.title, F.fraunces, at(60, 80, 100), w / 2, h - at(50, 86, 160), { color: k.paper, align: 'center', max: w - 80 }); if (H > 1400) line(g, `${f.named ? `${f.title}, ` : ''}${f.month} ${f.dayNum}`, F.garamondB, at(0, 34, 46), w / 2, h - at(0, 44, f.link ? 90 : 74), { color: k.paper, align: 'center', max: w - 80 }); if (f.link) line(g, f.link, F.sans, at(23, 23, 28), w / 2, h - at(16, 14, 40), { color: k.paper, align: 'center', max: w - 100 });
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.9; g.drawImage(paper('#f5ead2', { w, h, seed: 9, age: 1.4, folds: false }), 0, 0); g.restore();
  fill(g, sweep(g, 0, 0, 60, 0, [[0, 'rgba(0,0,0,0.4)'], [0.35, 'rgba(255,255,255,0.22)'], [0.6, 'rgba(0,0,0,0.2)'], [1, 'rgba(0,0,0,0)']]), 0, 0, 60, h);
  g.strokeStyle = 'rgba(255,250,235,0.5)'; g.lineWidth = 5; g.strokeRect(1, 1, w - 2, h - 2);
  // the page block under the cover
  const under = sheet(w + 14, h + 12), u = pen2d(under); fill(u, '#e2d3ae', 0, 0, w + 14, h + 12); for (let i = 0; i < 7; i++) fill(u, 'rgba(90,60,30,0.35)', w + i * 2, 0, 1, h + 12); lay(ctx, under, W / 2 + 10, H / 2 + 8, 0.028, { spread: 30, alpha: 0.75 }); lay(ctx, B, W / 2, H / 2, 0.028, null);
}

// ── Travel poster: the lifts are the mountains ───────────────────────────────
function travel(ctx, S, f, k) {
  const sky = [k.paper, tint(k.a, 0.62), tint(k.a, 0.36), k.a];
  fill(ctx, k.paper); const M = 46, w = W - M * 2, top = M, B = at(0, 178, 376), h = 1010 + B;
  ctx.save(); ctx.beginPath(); ctx.rect(M, top, w, h); ctx.clip();
  fill(ctx, sky[1], M, top, w, h); rays(ctx, W / 2, 560 + B / 2, 1300 + B, 22, sky[0], { turn: 0.07 }); disc(ctx, W / 2, 470 + B / 2, at(330, 380, 440), sky[0]); disc(ctx, W / 2, 470 + B / 2, at(292, 338, 394), sky[2]);
  // peaks sized by weight
  const l = f.lifts.filter((x) => !x.cardio).slice(0, 6), v = l.map((x) => x.weight || x.sets * 8), hi = Math.max(...v, 1);
  const order = l.map((x, i) => ({ x, v: v[i] })).sort((a, b) => b.v - a.v), slots = [0.14, 0.86, 0.32, 0.68, 0.02, 0.98];
  order.forEach(({ v: q }, i) => { const px = M + w * slots[i], ph = (260 + 430 * (q / hi)) * at(1, 1.15, 1.32), py = 960 + B - ph, c = tint(k.b, 0.42 - i * 0.05); poly(ctx, [[px - ph * 0.62, 970 + B], [px, py], [px + ph * 0.62, 970 + B]], c); poly(ctx, [[px, py], [px + ph * 0.62, 970 + B], [px + ph * 0.1, 970 + B], [px + 14, py + ph * 0.34], [px - 20, py + ph * 0.2]], tint(k.b, 0.16 - i * 0.04)); poly(ctx, [[px, py], [px - ph * 0.13, py + ph * 0.21], [px - ph * 0.05, py + ph * 0.17], [px, py + ph * 0.24], [px + ph * 0.06, py + ph * 0.16], [px + ph * 0.13, py + ph * 0.21]], k.paper); });
  lifter(ctx, S, S.cut || H < 1400 ? [at(170, 100, 60), at(190, 200, 215), at(740, 880, 960), at(800, 968, 1151)] : [M, at(0, 200, 215), w, at(0, 968, 1151)], { edge: 7, color: k.paper, frame: 10, treat: (c) => tones(c, [k.b, tint(k.a, -0.18), tint(k.a, 0.4), k.paper], [0.27, 0.5, 0.73], { smoothen: 4 }) });
  for (const [y, c, a] of [[900 + B, tint(k.b, 0.22), 40], [at(960, 955, 945) + B, k.b, 26]]) { ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y + Math.sin(x / 150 + a) * a * 0.6); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fillStyle = c; ctx.fill(); }
  const near = order.slice(0, 4); near.forEach(({ x }, i) => { const n = M + (w * (i + 0.5)) / near.length; line(ctx, up(x.name), F.gothic, at(30, 34, 38), n, at(1002, 998, 992) + B, { color: k.paper, align: 'center', track: 0.04, max: 212 }); line(ctx, x.load, F.gothic, at(34, 38, 42), n, 1040 + B, { color: tint(k.a, 0.45), align: 'center', max: 212 }); });
  ctx.restore();
  if (H > 1700) line(ctx, [f.named && f.who, `${f.total} ${f.unitLong}`].filter(Boolean).join('   ·   '), F.sans, 42, W / 2, 1494, { color: k.b, align: 'center', max: w });
  block(ctx, `VISIT ${up(f.title).replace(/\s*[·|]\s*/g, ' ')}`, F.bebas, M, at(1082, 1262, 1528), w, at(128, 156, 164), { color: k.b, lo: 0.5, hi: 1.5 });
  line(ctx, `ONLY ${f.mins} MINUTES FROM YOUR NEXT REST DAY`, F.bebas, at(40, 48, 54), W / 2, at(1262, 1482, 1772), { color: k.a, align: 'center', track: 0.08, max: w });
  line(ctx, (H > 1700 ? [`${f.month} ${f.dayNum}, ${f.year}`, f.link] : [f.named && f.who, `${f.total} ${f.unitLong}`, f.link && f.link]).filter(Boolean).join('   ·   '), F.sans, at(25, 32, 34), W / 2, at(1310, 1552, 1858), { color: k.b, align: 'center', max: w });
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.7; ctx.drawImage(paper('#fbf5e8', { seed: 4, age: 0.7 }), 0, 0); ctx.restore();
}

// ── International style ──────────────────────────────────────────────────────
function swiss(ctx, S, f, k) {
  const ground = k.id === 'black-and-white' ? '#f4f3ef' : k.bg, ink = k.id === 'black-and-white' ? '#111' : k.ink;
  fill(ctx, ground); const light = k.id === 'black-and-white' ? '#e4002b' : k.alt;
  const number = () => { ctx.save(); ctx.translate(-14, at(1366, 1636, 1700)); ctx.rotate(-Math.PI / 2); block(ctx, f.total, F.black, 0, 0, at(1380, 1650, 1530), at(470, 480, 500), { color: light, lo: 0.42, hi: 2.4, align: 'left' }); ctx.restore(); }; number();
  const x0 = S.cut ? at(250, 190, 120) : 250, y0 = S.cut ? at(150, 290, 440) : at(330, 400, 480), whole = !S.cut;
  const c0 = whole ? filled(S, x0, y0, W - x0, H - y0) : place(S, x0, y0, W - x0, H - y0, { sink: true, alignX: 1 }), body = () => (whole ? view(S, c0.w, c0.h) : figure(S, c0)), c = body();
  const stamp = (again) => {
    const pale = over(ground, ink, 5.2) !== ink;
    if (pale || again !== c) ctx.drawImage(shape(again, pale ? tint(ground, 0.62) : ground), c0.x, c0.y);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(halftone(again, ink, { cell: 8, angle: 45, gamma: 0.62 }), c0.x, c0.y); ctx.restore();
  };
  stamp(c);
  if (whole) { // the big number stands in the room, behind the lifter
    number();
    if (S.outline) { const near = body(), b = near.lifter, g = near.getContext('2d'); g.globalCompositeOperation = 'destination-in'; g.drawImage(S.outline, b.x, b.y, b.w, b.h); g.globalCompositeOperation = 'source-over'; stamp(near); }
  }
  const x = 566, type = over(ground, ink, 5.2), d = at(0, 0, 120); rule(ctx, x, 60 + d, W - x - 50, 6, type);
  line(ctx, f.title.replace(/\s*[·|]\s*/g, ' '), F.sans, 46, x, 122 + d, { color: type, max: 460 });
  line(ctx, `${f.weekday}, ${f.month} ${f.dayNum}`, F.sansM, at(27, 32, 34), x, at(164, 170, 294), { color: type, max: 460 }); line(ctx, `${f.also.toLowerCase()}, ${f.mins} minutes`, F.sansM, at(27, 32, 34), x, at(200, 212, 338), { color: type, max: 460 });
  tag(f).forEach((t, i) => line(ctx, t, F.sans, at(27, 32, 34), x, at(246, 264, 392) + i * at(36, 40, 42), { color: type, max: 460 }));
  if (H > 1700) { `${f.unitLong.toLowerCase()} total`.split(' ').forEach((t, i) => line(ctx, t, F.sans, 72, 34, 1776 + i * 74, { color: type, max: 206 })); return; }
  ctx.save(); ctx.translate(W - 34, H - 50); ctx.rotate(-Math.PI / 2); line(ctx, `${f.unitLong.toLowerCase()} total`, F.sans, 34, 0, 0, { color: S.cut ? type : '#ffffff' }); ctx.restore();
}

// ── Constructivist ───────────────────────────────────────────────────────────
function agitprop(ctx, S, f, k) {
  const Y = at(1096, 1284, 1412), up1 = Y - 1096; // Y is the top of the red band
  ctx.drawImage(paper(k.paper, { seed: 7, age: 1 }), 0, 0);
  print(ctx, (g) => {
    disc(g, at(640, 610, 590), at(560, 740, 880), at(430, 470, 500), k.a); g.save(); g.beginPath(); g.rect(0, 0, W, Y); g.clip(); poly(g, [[-20, 1370 + up1], [-20, 860 + up1], [1100, 420 + up1], [1100, 640 + up1]], k.b === k.a ? '#77706a' : k.b); g.restore();
    g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) poly(g, [[-20, 1000 + up1 + i * 62], [1100, 505 + up1 + i * 26], [1100, 513 + up1 + i * 26], [-20, 1018 + up1 + i * 62]], '#000'); g.restore();
  }, { wear: 0.35, seed: 6 });
  const box = [at(210, 90, 40), at(250, 340, 410), at(880, 980, 1030), at(870, 968, 1038)], tallPhoto = !S.cut && H > 1400;
  const r = tallPhoto ? filled(S, 60, at(0, 412, 552), W - 120, Y + 24 - at(0, 412, 552)) : place(S, ...box, { sink: true, alignX: 0.6 }), c = tallPhoto ? view(S, r.w, r.h) : figure(S, r);
  if (S.cut) halo(ctx, c, r.x, r.y, 9, k.paper); else fill(ctx, k.paper, r.x - 12, r.y - 12, r.w + 24, r.h + 24);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, Y + 24); ctx.clip(); ctx.drawImage(shape(c, k.paper), r.x, r.y); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(tones(c, [k.b, tint(k.b, 0.35), k.paper], [0.36, 0.58], { smoothen: 2.5 }), r.x, r.y); ctx.restore();
  print(ctx, (g) => {
    g.save(); g.translate(at(58, 68, 80), at(236, 262, 386)); g.rotate(-0.3); g.scale(at(1, 1.12, 1.26), at(1, 1.12, 1.26)); // shouted, getting louder
    [[-160, 160, 56], [-84, 226, 78], [16, 306, 106]].forEach(([y, w, h], i) => block(g, 'LIFT!', F.black, 0, y, w, h, { color: i === 1 ? k.b : k.a, align: 'left', lo: 0.4, hi: 2 })); g.restore();
    fill(g, k.a, 0, Y + 14, W, H - Y - 14); fill(g, k.b === k.a ? '#5d5650' : k.b, 0, Y, W, 14);
    g.save(); g.globalCompositeOperation = 'destination-out'; block(g, `${f.total} ${f.unitLong}`, F.black, 48, at(1142, 1332, 1460), W - 96, at(104, 138, 138), { color: '#000', lo: 0.42, hi: 1.4 });
    line(g, [f.named ? f.who : up(f.title), `${f.also}`, f.link || `${up(f.month)} ${f.dayNum}`].join('  ■  '), F.black, at(32, 38, 40), W / 2, at(1306, 1552, 1686), { color: '#000', align: 'center', max: W - 96 }); if (H > 1700) billing(f).forEach((t, i) => line(g, t, F.black, 30, W / 2, 1758 + i * 50, { color: '#000', align: 'center', max: W - 96 })); g.restore();
  }, { wear: 0.35, seed: 6 });
}

// ── Campaign poster ──────────────────────────────────────────────────────────
function campaign(ctx, S, f, k) {
  const dark = k.ink, warm = k.bg, cool = k.alt, pale = k.id === 'black-and-white' ? '#ffffff' : '#fbf0d4', a = k.id === 'black-and-white' ? '#8b8b8b' : warm, b = k.id === 'black-and-white' ? '#cfcfcf' : cool;
  const A = at(1106, 1336, 1420), h = A - 36, tallPhoto = !S.cut && H > 1400; // A is where the picture ends
  fill(ctx, dark); fill(ctx, a, 36, 36, 504, h); fill(ctx, b, 540, 36, 504, h);
  const r = tallPhoto ? filled(S, 36, 36, W - 72, h) : place(S, at(60, 46, 46), at(100, 110, 176), at(960, 988, 988), A + 4 - at(100, 110, 176), { sink: true }), c = tallPhoto ? view(S, r.w, r.h) : figure(S, r);
  const flat = tones(c, [dark, ...(shine(b) < shine(a) * 0.6 ? [b, tint(a, 0.1)] : [a === dark ? '#777' : tint(a, -0.12), b]), pale], [0.27, 0.48, 0.7], { smoothen: 5 });
  ctx.save(); ctx.beginPath(); ctx.rect(36, 36, W - 72, h); ctx.clip(); if (S.cut) halo(ctx, c, r.x, r.y, 7, pale); ctx.drawImage(flat, r.x, r.y);
  // fine lines through the mid tones
  ctx.globalAlpha = 0.16; for (let y = 40; y < A; y += 9) fill(ctx, dark, 36, y, W - 72, 3); ctx.restore();
  fill(ctx, dark, 0, A - 12, W, H - A + 16); block(ctx, 'LIFT', F.black, 60, at(1126, 1364, 1448), 470, at(130, 146, 150), { color: pale, align: 'left', hi: 1.6 });
  line(ctx, f.named ? f.who : up(f.title), F.black, at(42, 46, 48), 580, at(1164, 1404, 1489), { color: b === dark ? '#fff' : k.pop, max: 440 }); line(ctx, `FOR ${up(f.main.name)}`, F.black, at(42, 46, 48), 580, at(1212, 1458, 1544), { color: pale, max: 440 }); line(ctx, f.main.detail, F.black, at(34, 40, 42), 580, at(1256, 1509, 1597), { color: pale, max: 440 });
  line(ctx, [`${f.total} ${f.unit}`, `${f.also}`, f.link || `${up(f.month)} ${f.dayNum}, ${f.year}`].join('   ★   '), F.sans, at(28, 32, 34), W / 2, at(1314, 1575, 1674), { color: pale, align: 'center', max: W - 110 });
  if (H > 1700) billing(f).forEach((t, i) => line(ctx, t, F.black, 30, W / 2, 1752 + i * 52, { color: b === dark ? '#fff' : k.pop, align: 'center', max: W - 110 }));
}

// ── Silkscreen, four times ───────────────────────────────────────────────────
function silkscreen(ctx, S, f, k) {
  fill(ctx, '#f7f5ef'); const sets = [[k.bg, k.ink, k.alt], [k.alt, k.ink, k.bg], [k.pop === k.bg ? '#ff7a2f' : k.pop, k.bg, '#ffffff'], [k.ink, k.alt, k.bg]];
  if (k.id === 'black-and-white') sets.splice(0, 4, ['#ffffff', '#111111', '#bdbdbd'], ['#bdbdbd', '#111111', '#ffffff'], ['#6f6f6f', '#111111', '#ffffff'], ['#111111', '#ffffff', '#8b8b8b']);
  if (H > 1700) sets.push(...(k.id === 'black-and-white' ? [['#8b8b8b', '#111111', '#ffffff'], ['#ffffff', '#111111', '#8b8b8b']] : [[k.bg, k.ink, '#ffffff'], [sets[2][0], k.ink, k.alt]]));
  const q = 492, hh = at(560, 640, 552), band = at(0, 0, 152); // on a story the words sit between the second and third rows
  sets.forEach(([bg, dark, mid], i) => {
    const x = 40 + (i % 2) * (q + 16), y = 40 + Math.floor(i / 2) * (hh + 16) + (i > 3 ? band : 0), P = sheet(q, hh), g = pen2d(P); fill(g, bg, 0, 0, q, hh);
    if (!S.cut && H > 1400) { const r = filled(S, 0, 0, q, hh), neg = shine(bg) < shine(dark); fill(g, neg ? mid : bg, 0, 0, q, hh); g.drawImage(halftone(view(S, r.w, r.h), neg ? bg : dark, { cell: 5.2, gamma: 0.6, solid: 0.1 }), r.x, r.y); ctx.drawImage(wearInk(P, 0.12, 3 + i), x, y); return; } // a whole photo fills its panel
    const r = place(S, 14, 26, q - 28, hh - 26, { sink: true }), c = figure(S, r);
    g.drawImage(shape(c, mid), r.x + 9, r.y - 5); g.drawImage(halftone(c, dark, { cell: 5.2, gamma: 0.6, solid: 0.1 }), r.x, r.y);
    ctx.drawImage(wearInk(P, 0.12, 3 + i), x, y);
  });
  const y = 40 + (hh + 16) * 2;
  if (H > 1400 && H < 1700) { block(ctx, `${f.total} ${f.unitLong}`, F.black, 40, y + 18, W - 80, 98, { color: '#111', align: 'left', lo: 0.5, hi: 1.3 }); line(ctx, f.named ? f.whoNice : f.title, F.serifI, 58, 40, y + 210, { color: '#111', max: 560 }); line(ctx, f.link || `${f.month} ${f.dayNum}, ${f.year}`, F.sansM, 30, W - 40, y + 208, { color: '#111', align: 'right', max: 400 }); return; }
  block(ctx, `${f.total} ${f.unitLong}`, F.black, 40, y + 22, 640, at(78, 78, 92), { color: '#111', align: 'left', lo: 0.5, hi: 1.2 });
  line(ctx, f.named ? f.whoNice : f.title, F.serifI, at(50, 50, 58), W - 40, y + at(62, 62, 68), { color: '#111', align: 'right', max: 330 }); line(ctx, f.link || `${f.month} ${f.dayNum}, ${f.year}`, F.sansM, at(23, 23, 27), W - 40, y + at(98, 98, 112), { color: '#111', align: 'right', max: 330 });
}

// ── Strongman playbill ───────────────────────────────────────────────────────
function circus(ctx, S, f, k) {
  ctx.drawImage(paper(k.paper, { seed: 11, age: 1.5 }), 0, 0);
  const cx = W / 2; print(ctx, (g) => {
    g.strokeStyle = k.b; g.lineWidth = 9; g.strokeRect(34, 34, W - 68, H - 68); g.lineWidth = 2.5; g.strokeRect(50, 50, W - 100, H - 100);
    for (const [x, y] of [[50, 50], [W - 50, 50], [50, H - 50], [W - 50, H - 50]]) { g.save(); g.globalCompositeOperation = 'destination-out'; disc(g, x, y, 32, '#000'); g.restore(); star(g, x, y, 25, k.a); }
    block(g, 'POSITIVELY ONE WORKOUT ONLY', F.gothic, 110, at(82, 84, 104), W - 220, at(42, 46, 52), { color: k.b, hi: 1.6 });
    block(g, f.star, F.rye, 86, at(146, 152, 180), W - 172, at(104, 116, 146), { color: k.a, lo: 0.42, hi: 1.4 });
    line(g, `will this ${f.weekday} ${f.hasWeight ? 'raise from the floor' : 'perform'}`, F.frauncesI, at(40, 42, 48), cx, at(306, 320, 392), { color: k.b, align: 'center' });
    block(g, `${f.total} ${f.unitLong}!`, F.bungee, 86, at(334, 344, 424), W - 172, at(92, 100, 122), { color: k.b, lo: 0.42, hi: 1.3 });
    // oval portrait with ribbons of type either side
    const few = f.rest.length < 5, rx = at(262, few ? 345 : 298, few ? 390 : 350), ry = Math.round((rx * 306) / 262), ox = cx, oy = at(758, 480 + ry, 590 + ry), foot = oy + ry; g.save(); g.beginPath(); g.ellipse(ox, oy, rx, ry, 0, 0, 7); g.clip();
    g.strokeStyle = k.b; g.lineWidth = 1.2; g.globalAlpha = 0.6; for (let y = oy - ry; y < oy + ry; y += 7) { g.beginPath(); g.moveTo(ox - rx, y); g.lineTo(ox + rx, y); g.stroke(); } g.globalAlpha = 1;
    if (S.cut) { const r = place(S, ox - rx + 8, oy - ry + 34, rx * 2 - 16, ry * 2 - 34, { sink: true }), c = figure(S, r); g.save(); g.globalCompositeOperation = 'destination-out'; halo(g, c, r.x, r.y, 4, '#000'); g.drawImage(shape(c, '#000'), r.x, r.y); g.restore(); g.drawImage(engrave(c, k.b, { cell: 5 }), r.x, r.y); } else g.drawImage(engrave(view(S, rx * 2, ry * 2), k.b, { cell: 5 }), ox - rx, oy - ry);
    g.restore(); for (const [d, t, c] of [[0, 8, k.b], [16, 3, k.a], [25, 7, k.a]]) { g.beginPath(); g.ellipse(ox, oy, rx + d, ry + d, 0, 0, 7); g.strokeStyle = c; g.lineWidth = t; g.stroke(); }
    const wide = H > 1400; // a bigger oval on tall bills: four lifts in its corners, the rest in a row under the band
    const L = f.rest.slice(0, wide ? 7 : 6); L.forEach((l, i) => { const left = i % 2 === 0, low = wide && i > 3, x = low ? cx + (i - 4 - (L.length - 5) / 2) * 300 : left ? 154 : W - 154, y = !wide ? 540 + Math.floor(i / 2) * 176 : low ? foot + at(0, 182, 202) : oy - 26 + (i < 2 ? -0.86 : 0.86) * ry; const face = [F.rye, F.gothic, F.lilita, F.fraunces, F.bebas, F.cinzel, F.rye][i]; const rows = splitName(up(l.name)).length > 1 && l.name.includes(' ') ? splitName(up(l.name)) : [up(l.name)]; rows.forEach((t, j) => block(g, t, face, x - 84, y - 30 + j * 38, 168, 30, { color: k.b, lo: 0.5, hi: 1.3 })); line(g, l.load, F.anton, 34, x, y + 14 + rows.length * 34, { color: k.a, align: 'center', max: 170 }); });
    g.fillStyle = k.a; const by = at(1100, foot + (few ? 60 : 42), foot + (few ? 66 : 50)), bh = at(92, few ? 100 : 88, few ? 112 : 92); g.fillRect(86, by, W - 172, bh); g.save(); g.globalCompositeOperation = 'destination-out'; block(g, `THE ${up(f.main.name)}, ${f.main.detail}`, F.rye, 110, by + 18, W - 220, bh - 36, { color: '#000', lo: 0.45, hi: 1.2 }); g.restore();
    line(g, `${f.also} WITHOUT A NET  ★  ${f.mins} MINUTES`, F.gothic, at(46, 48, 54), cx, at(1240, 1512, 1788), { color: k.b, align: 'center', track: 0.05, max: W - 190 });
    line(g, f.link || `${f.weekday}, ${f.month} ${f.dayNum}, at ${f.clock} sharp`, F.garamondB, at(32, 34, 38), cx, at(1282, 1553, 1840), { color: k.b, align: 'center', max: W - 200 });
  }, { wear: 0.45, seed: 14 });
}

// ── Dictionary page ──────────────────────────────────────────────────────────
function dictionary(ctx, S, f, k) {
  ctx.drawImage(paper(tint2(k.paper), { seed: 12, age: 0.6, folds: false }), 0, 0); const ink = k.b, M = 84;
  const meanings = [f.hasWeight ? `One who picks up ${f.total} ${f.unitWord} and puts all of it back.` : `One who does ${f.total} ${f.unitWord} and calls it a day.`, `One who spends ${f.mins} minutes near the ${f.main.name.toLowerCase()}.`, f.top ? `A person seen holding ${f.top.weight} ${f.unitWord}, ${f.top.reps} times, on purpose.` : `A person seen doing ${f.also.toLowerCase()} on purpose.`];
  if (H > 1700) return story();
  print(ctx, (g) => {
    line(g, 'lift', F.garamondB, at(34, 38), M, at(82, 88), { color: ink }); line(g, f.dayNum.padStart(3, '0'), F.garamond, at(32, 36), W / 2, at(82, 88), { color: ink, align: 'center' }); line(g, 'lifter', F.garamondB, at(34, 38), W - M, at(82, 88), { color: ink, align: 'right' }); rule(g, M, at(100, 108), W - M * 2, 2.5, ink);
    g.save(); g.globalAlpha = 0.42; wrap(g, 'lift /lɪft/ verb. To move something upward, then act like it was nothing.', F.garamond, at(32, 33.5), M, at(148, 160), W - M * 2, 38, { color: ink }); g.restore();
    block(g, 'lift·er', F.playfair, M, at(254, 270), at(560, 660), at(128, 152), { color: k.a, align: 'left', hi: 1.1 });
    line(g, '/ˈlɪf.tər/', F.garamond, at(44, 50), M + at(590, 700), at(380, 420), { color: ink }); line(g, 'noun', F.serifI, at(46, 52), M, at(448, 498), { color: ink });
    lifter(g, S, [at(560, 520), at(420, 500), at(450, 482), at(630, 720)], { alignX: 1, frame: 0, treat: (c) => engrave(c, ink, { cell: 5 }) });
    line(g, `fig. ${f.sets}`, F.serifI, at(32, 36), at(785, 770), at(1092, 1268), { color: ink, align: 'center' });
    const W1 = at(440, 430); let y = at(514, 578); const def = (n, t) => { line(g, `${n}.`, F.garamondB, at(36, 40), M, y, { color: k.a }); y = wrap(g, t, F.garamond, at(40, 45), M + 42, y, W1 - 42, at(47, 53), { color: ink }) + at(20, 26); };
    meanings.forEach((t, i) => def(i + 1, t));
    y = Math.max(y, at(1130, 1340)); line(g, 'See also:', F.serifI, at(36, 40), M, y + 10, { color: k.a }); wrap(g, f.rest.map((l) => l.name.toLowerCase()).join(', '), F.garamond, at(34, 38), M + at(142, 156), y + 10, W - M * 2 - at(142, 156), at(40, 45), { color: ink, max: at(2, 3) });
    rule(g, M, at(1254, 1514), W - M * 2, 2.5, ink); line(g, f.named ? `"${f.whoNice} is a lifter."` : `"${f.title} makes you a lifter."`, F.serifI, at(38, 42), M, at(1300, 1564), { color: ink, max: 520 }); line(g, f.link || `${f.month} ${f.dayNum}, ${f.year}`, F.garamondB, at(28, 31), W - M, at(1298, 1562), { color: ink, align: 'right', max: 400 });
  }, { wear: 0.08, seed: 3, alpha: 0.96 });
  // a story reads down the page: the word, a big plate, then the meanings the full width
  function story() {
    print(ctx, (g) => {
      const w = W - M * 2; line(g, 'lift', F.garamondB, 42, M, 104, { color: ink }); line(g, f.dayNum.padStart(3, '0'), F.garamond, 40, W / 2, 104, { color: ink, align: 'center' }); line(g, 'lifter', F.garamondB, 42, W - M, 104, { color: ink, align: 'right' }); rule(g, M, 126, w, 3, ink);
      g.save(); g.globalAlpha = 0.42; wrap(g, 'lift /lɪft/ verb. To move something upward, then act like it was nothing.', F.garamond, 33.5, M, 176, w, 40, { color: ink }); g.restore();
      block(g, 'lift·er', F.playfair, M, 258, w, 182, { color: k.a, align: 'left', hi: 1.1 });
      line(g, 'noun', F.serifI, 58, M, 520, { color: ink }); line(g, '/ˈlɪf.tər/', F.garamond, 54, W - M, 520, { color: ink, align: 'right' });
      lifter(g, S, [M, S.cut ? 470 : 560, w, S.cut ? 770 : 680], { frame: 0, treat: (c) => engrave(c, ink, { cell: 5 }) });
      line(g, f.named ? `fig. ${f.sets}   "${f.whoNice} is a lifter."` : `fig. ${f.sets}   "${f.title} makes you a lifter."`, F.serifI, 42, W / 2, 1294, { color: ink, align: 'center', max: w });
      let y = 1372; meanings.forEach((t, i) => { line(g, `${i + 1}.`, F.garamondB, 42, M, y, { color: k.a }); y = wrap(g, t, F.garamond, 45, M + 52, y, w - 52, 50, { color: ink }) + 14; });
      y = Math.max(y + 14, 1700); line(g, 'See also:', F.serifI, 42, M, y, { color: k.a }); wrap(g, f.rest.map((l) => l.name.toLowerCase()).join(', '), F.garamond, 38, M + 164, y, w - 164, 44, { color: ink, max: 3 });
      rule(g, M, 1832, w, 3, ink); line(g, f.title, F.serifI, 40, M, 1880, { color: ink, max: 520 }); line(g, f.link || `${f.month} ${f.dayNum}, ${f.year}`, F.garamondB, 32, W - M, 1878, { color: ink, align: 'right', max: 400 });
    }, { wear: 0.08, seed: 3, alpha: 0.96 });
  }
}
const tint2 = (hex) => { const n = parseInt(hex.slice(1), 16), m = (v) => Math.round(v + (250 - v) * 0.45).toString(16).padStart(2, '0'); return `#${m((n >> 16) & 255)}${m((n >> 8) & 255)}${m(n & 255)}`; };

export default [
  { id: 'movie', name: 'Movie Poster', category: 'Movies', draw: movie, scenes: [], inks: fromNight() },
  { id: 'creature', name: 'Monster Movie', category: 'Movies', draw: creature, scenes: [], inks: fromPrint() },
  { id: 'comic', name: 'Comic Book', category: 'Books', draw: comic, scenes: [], inks: fromFlat() },
  { id: 'manga', name: 'Manga Page', category: 'Books', draw: manga, scenes: [], inks: fromPrint((k) => ({ swatch: ['#ffffff', k.a] })) },
  { id: 'pulp', name: 'Dime Novel', category: 'Books', draw: pulp, scenes: [], inks: fromPrint() },
  { id: 'travel', name: 'Travel Poster', category: 'Posters', draw: travel, scenes: [], inks: fromPrint() },
  { id: 'swiss', name: 'Swiss Poster', category: 'Posters', draw: swiss, scenes: [], inks: fromFlat() },
  { id: 'agitprop', name: 'Loud Poster', category: 'Posters', draw: agitprop, scenes: [], inks: fromPrint() },
  { id: 'campaign', name: 'Campaign Poster', category: 'Posters', draw: campaign, scenes: [], inks: fromFlat() },
  { id: 'silkscreen', name: 'Silkscreen', category: 'Art', draw: silkscreen, scenes: [], inks: fromFlat() },
  { id: 'circus', name: 'Strongman Bill', category: 'Posters', draw: circus, scenes: [], inks: fromPrint() },
  { id: 'dictionary', name: 'Dictionary', category: 'Books', draw: dictionary, scenes: [], inks: fromPrint() },
];
