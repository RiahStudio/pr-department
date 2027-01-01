// The first ten posters, each built like the real object it is.
// Every draw(ctx, S, f, ink) gets: S = the lifter ({ photo, cut, box }), f = facts from the log, ink = one colourway.

import {
  W, H, F, sheet, rgb, rng, paper, wearInk, grain, block, line, rule, round, star, rays, barcode, widthOf,
  place, figure, view, covered, halftone, engrave, xerox, thermal, duotone, develop, shape, halo, shadow, print, scene, once,
} from './kit.js';
import { filled, crop } from './props.js';
import { spell, story } from './words.js';

const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** One number for each picture shape: post, pin, story. */
const at = (post, pin, story) => (H > 1700 ? story : H > 1400 ? pin : post);

/** Where the lifter goes and the lifter at that size. With no cutout, the photo fills the box edge to edge. */
function stand(S, x, y, w, h, opts) {
  const r = S.cut ? place(S, x, y, w, h, opts) : filled(S, x, y, w, h);
  return [r, S.cut ? figure(S, r) : view(S, r.w, r.h)];
}

/** Ink or paper that fades out at its edges, for joining two pieces of the same photograph. */
function feathered(img, sx, sy, w, h, soft) {
  const c = sheet(w, h), g = c.getContext('2d'); g.drawImage(img, sx, sy, w, h, 0, 0, w, h); g.globalCompositeOperation = 'destination-in';
  for (const [x, y, n] of [[w, 0, w], [0, h, h]]) { const m = g.createLinearGradient(0, 0, x, y); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(soft / n, '#000'); m.addColorStop(1 - soft / n, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h); }
  return c;
}

/**
 * A photographed scene made taller at its true proportions: the top of the picture down to row a, then the picture again from row b,
 * joined where the bricks or boards line up. The join is short at the sides and long across the paper (x0 to x1).
 */
function taller(ctx, img, a, b, x0, x1) {
  const iw = img.width, ih = img.height, k = H / (ih + a - b), x = (W - iw * k) / 2, low = sheet(iw, ih), g = low.getContext('2d');
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'destination-in';
  const m = sheet(iw, ih), q = m.getContext('2d');
  for (const [l, r, soft] of [[0, x0, 4], [x0, x1, 40], [x1, iw, 4]]) { const f = q.createLinearGradient(0, b - soft, 0, b + soft); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); q.fillStyle = f; q.fillRect(l, 0, r - l, ih); }
  g.drawImage(m, 0, 0);
  ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, x, 0, iw * k, ih * k); ctx.drawImage(low, x, (a - b) * k, iw * k, ih * k); ctx.restore();
}

/** No person found? Print the whole photo with a paper edge instead of a cutout. */
function framed(ctx, S, r, border, color) {
  if (S.cut) return;
  ctx.fillStyle = color;
  ctx.fillRect(r.x - border, r.y - border, r.w + border * 2, r.h + border * 2);
}

/** Break a long handle where a person would: at a dot or underscore, else between syllables near the middle. */
export function splitName(who) {
  if (who.length < 10) return [who];
  const parts = who.split(/[\s._-]+/).filter(Boolean);
  if (parts.length > 1) {
    const cuts = parts.slice(1).map((_, i) => [parts.slice(0, i + 1).join(' '), parts.slice(i + 1).join(' ')]);
    return cuts.reduce((a, b) => (Math.max(b[0].length, b[1].length) < Math.max(a[0].length, a[1].length) ? b : a));
  }
  const V = /[AEIOUY]/, pair = /^(CH|SH|TH|PH|WH|CK|[BCDFGPST]R|[BCFGPS]L|S[CKMNPTW]|QU)$/;
  let best = Math.ceil(who.length / 2), low = Infinity;
  for (let i = 3; i <= who.length - 3; i++) {
    const a = who[i - 1], b = who[i];
    const cost = Math.abs(i - who.length / 2) + (pair.test(a + b) ? 6 : V.test(b) ? 4 : V.test(a) ? 2 : 0);
    if (cost < low) { low = cost; best = i; }
  }
  return [who.slice(0, best), who.slice(best)];
}

/** A long name of several words stacks in two lines, so it stays big. */
export function bigName(g, who, face, x, y, w, h, opts) {
  const rows = who.length > 13 && who.includes(' ') ? splitName(who) : [who], gap = h * 0.07, rh = (h - gap * (rows.length - 1)) / rows.length;
  rows.forEach((t, i) => block(g, t, face, x, y + i * (rh + gap), w, rh, opts));
}

/** Set a story across columns at whatever size makes it end at the foot of the last one. */
function columns(g, paras, face, tops, w, bottom, { color }) {
  const lay = (size) => {
    const rows = []; g.font = face(size);
    for (const [n, p] of paras.entries()) {
      let row = [], used = n ? size * 0.8 : 0, first = true; const gap = g.measureText(' ').width;
      const flush = (last) => { rows.push({ row, last, indent: first && n ? size * 0.8 : 0 }); row = []; used = 0; first = false; };
      for (const t of p.split(/\s+/)) { const tw = g.measureText(t).width; if (row.length && used + tw > w) flush(false); row.push({ t, w: tw }); used += tw + gap; }
      flush(true);
    }
    return rows;
  };
  const room = (lead) => tops.reduce((a, c) => a + Math.floor((bottom - c.y) / lead), 0);
  let size = 34, rows = lay(size);
  const tooWide = () => rows.some(({ row }) => row.some((r) => r.w > w));
  while (size > 17 && (rows.length > room(size * 1.13) || tooWide())) { size -= 0.5; rows = lay(size); }
  let lead = size * 1.13;
  while (lead < size * 1.3 && rows.length <= room(lead + 0.1)) lead += 0.1;
  g.save(); g.font = face(size); g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const gap = g.measureText(' ').width; let c = 0, y = tops[0].y + lead * 0.8;
  for (const { row, last, indent } of rows) {
    if (y > bottom + 1 && c < tops.length - 1) { c++; y = tops[c].y + lead * 0.8; }
    const ink = row.reduce((a, r) => a + r.w, 0), even = (w - indent - ink) / Math.max(1, row.length - 1);
    const sp = last || row.length < 2 || even > gap * 3.6 ? gap : even;
    let x = tops[c].x + indent; for (const r of row) { g.fillText(r.t, x, y); x += r.w + sp; }
    y += lead;
  }
  g.restore();
}

// ── 1. Fight bill: two-ink letterpress on card stock ─────────────────────────
function fight(ctx, S, f, k) {
  ctx.drawImage(paper(k.paper, { seed: 2, age: 1.1 }), 0, 0);
  const M = 42, IW = W - M * 2, tall = H > 1700;
  // name height, then the ring: top, bottom. In a story the number moves under the fighter, so he gets the whole width.
  const nh = at(196, 222, 244), z0 = 212 + nh, zb = at(964, 1126, 1236), zh = zb - z0, bar = at(122, 146, 136), barY = zb + at(0, 0, 176);

  // second ink first: rays, the big name, the number
  print(ctx, (g) => {
    rays(g, at(348, 372, W / 2), at(720, 800, 860), at(900, 1000, 1000), 18, k.a, { x: M, y: z0, w: IW, h: zh, turn: 0.09 });
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(M, z0, IW, zh); g.restore();
    g.fillStyle = k.a; g.fillRect(M, 40, IW, 84);
    g.save(); g.globalCompositeOperation = 'destination-out';
    block(g, `${f.weekday.toUpperCase()}, ${f.month.toUpperCase()} ${f.dayNum}  ★  ${f.clock}`, F.gothic, M + 24, 58, IW - 48, 49, { color: '#000' });
    g.restore();
    bigName(g, f.star, F.anton, M, 190, IW, nh, { color: k.a, lo: at(0.6, 0.55, 0.5), hi: 1.7 });
  }, { wear: 0.42, seed: 5 });

  const rx = at(662, 726, 0), rw = W - M - rx;
  // the fighter
  const top = S.cut ? 134 + nh : z0, [r, c] = stand(S, M - (tall ? 0 : 6), top, at(640, 706, IW), zb + 2 - top, { alignX: tall ? 0.5 : 0.4, sink: true });
  framed(ctx, S, r, tall ? 0 : 10, k.paper);
  if (S.cut) halo(ctx, c, r.x, r.y, 7, k.paper);
  ctx.drawImage(shape(c, k.paper), r.x, r.y);
  const dots = halftone(c, k.b, { cell: at(6.4, 6.8, 7.4), gamma: 0.72, solid: 0.16 });
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(dots, r.x, r.y); ctx.restore();

  // bare stock around the number and under the main event, so nothing prints over the lifter's cut edge
  const stock = paper(k.paper, { seed: 2, age: 1.1 });
  for (const [x, y, w, h] of [...(tall ? [] : [[rx - 14, z0 - 4, W - rx + 14, zh + 4]]), [0, zb, W, H - zb]]) ctx.drawImage(stock, x, y, w, h, x, y, w, h);

  print(ctx, (g) => {
    const m = `${f.sets} ROUNDS OF IRON`;
    rule(g, M, 146, 250, 5, k.b); rule(g, W - M - 250, 146, 250, 5, k.b); rule(g, M, 156, 250, 2, k.b); rule(g, W - M - 250, 156, 250, 2, k.b);
    block(g, m, F.gothic, M + 270, 136, IW - 540, 34, { color: k.b });
    // weights switched off: the opponent is the clock
    const foe = f.amounts || !f.mins ? [f.total, f.unitLong, f.hasWeight ? 'TOTAL WEIGHT' : 'TOTAL'] : [String(f.mins), 'MINUTES', 'START TO FINISH'];
    if (tall) {
      rule(g, M, zb, IW, 5, k.b);
      block(g, 'VERSUS', F.rye, M, zb + 54, 262, 74, { color: k.b, lo: 0.6, align: 'left' });
      block(g, foe[0], F.anton, M + 290, zb + 24, 420, 130, { color: k.a, lo: 0.55, hi: 1.6 });
      block(g, foe[1], F.gothic, M + 738, zb + 24, IW - 738, 82, { color: k.b, hi: 2 });
      line(g, foe[2], F.gothic, 46, M + 738 + (IW - 738) / 2, zb + 154, { color: k.b, align: 'center', track: 0.12, max: IW - 738 });
    } else {
      const v = zh / 556, Y = (y) => z0 + (y - 408) * v;
      block(g, 'VERSUS', F.rye, rx, Y(440), rw, 66 * v, { color: k.b, lo: 0.6 });
      block(g, foe[0], F.anton, rx, Y(528), rw, 196 * v, { color: k.a, lo: at(0.55, 0.45, 0), hi: 2 });
      block(g, foe[1], F.gothic, rx, Y(768), rw, 104 * v, { color: k.b, hi: 2 });
      line(g, foe[2], F.gothic, at(46, 50, 0), rx + rw / 2, Y(930), { color: k.b, align: 'center', track: 0.12, max: rw });
    }
    // main event bar
    g.fillStyle = k.b; g.fillRect(M, barY, IW, bar);
    g.save(); g.globalCompositeOperation = 'destination-out';
    const q = bar / 122;
    block(g, 'MAIN', F.gothic, M + 20, barY + 17 * q, 118, 40 * q, { color: '#000' });
    block(g, 'EVENT', F.gothic, M + 20, barY + 66 * q, 118, 40 * q, { color: '#000' });
    g.fillStyle = '#000'; g.fillRect(M + 156, barY + 14 * q, 4, 94 * q);
    block(g, `${f.main.name.toUpperCase()}  ${f.main.detail}`, F.anton, M + 180, barY + 20 * q, IW - 204, 82 * q, { color: '#000', lo: 0.5, hi: 1.35 });
    g.restore();
    // undercard, billed like bouts
    const card = f.rest.slice(0, 8), rows = Math.ceil(card.length / 2) || 1, gap = 44, cw = (IW - gap) / 2, top = barY + bar + 20, rh = Math.min(at(48, 66, 72), (H - 72 - top) / rows);
    card.forEach((l, i) => {
      const x = M + (i % 2) * (cw + gap), y = top + Math.floor(i / 2) * rh + rh * 0.8, lw = widthOf(l.load, F.gothic(rh * 0.92));
      line(g, l.name.toUpperCase(), F.gothic, rh * 0.92, x, y, { color: k.b, max: cw - lw - 22 });
      line(g, l.load, F.gothic, rh * 0.92, x + cw, y, { color: k.a, align: 'right' });
    });
    rule(g, W / 2 - 1.5, top + 8, 3, rows * rh - 6, k.b);
    rule(g, M, H - 58, IW, 3, k.b);
    const foot = [f.named && f.title.toUpperCase(), f.time, `${f.sets} SETS`, f.link ? f.link.toUpperCase() : 'LOGGED ON HEVY'].filter(Boolean);
    line(g, foot.join('   ★   '), F.gothic, 27, W / 2, H - 27, { color: k.b, align: 'center', track: 0.06, max: IW });
  }, { wear: 0.42, seed: 5 });
}

// ── 2. Wrapped: flat colour, giant repeating number ──────────────────────────
function wrapped(ctx, S, f, k) {
  ctx.fillStyle = k.bg; ctx.fillRect(0, 0, W, H);
  const top = 0, zone = at(846, 1010, 1160), rows = 4, rh = zone / rows;
  for (let i = 0; i < rows; i++) {
    ctx.fillStyle = k.bands[i % k.bands.length]; ctx.fillRect(0, top + i * rh, W, rh + 1);
    block(ctx, f.total, F.black, 26, top + i * rh + 24, W - 52, rh - 48, { color: k.bands[(i + 1) % k.bands.length], lo: 0.5, hi: 2.6 });
  }
  // a whole photo starts under the first number, so one of them can still be read
  const from = S.cut ? 64 : rh, [r, c] = stand(S, at(60, 50, 40), from, W - at(120, 100, 80), zone - from, { sink: true });
  framed(ctx, S, r, 16, k.ink);
  if (S.cut) halo(ctx, c, r.x, r.y, 9, k.ink);
  ctx.drawImage(develop(c, { contrast: 0.5, sat: 1.16, bright: 0.02 }), r.x, r.y);
  ctx.fillStyle = k.ink; ctx.fillRect(0, zone, W, H - zone);

  // a story puts who and when first, where the phone's own buttons can't cover them
  const tall = H > 1700, x1 = 56, x2 = 640, y = zone + at(62, 66, 172), body = at(38, 42, 44), label = at(32, 34, 36);
  const lifted = f.lifts.filter((l) => !l.cardio);
  line(ctx, lifted.length ? 'Top lifts' : 'Top moves', F.sansM, label, x1, y, { color: k.soft });
  const all = [...(lifted.length ? lifted : f.lifts)].sort((a, b) => (b.weight || 0) - (a.weight || 0)), list = all.slice(0, at(5, f.link ? 5 : 6, 8));
  const step = at(58, 66, Math.min(82, 516 / list.length));
  list.forEach((l, i) => {
    const by = y + at(62, 68, 72) + i * step;
    line(ctx, String(i + 1), F.sans, body, x1, by, { color: k.pop });
    line(ctx, l.name, F.sans, body, x1 + at(42, 46, 48), by, { color: '#ffffff', max: 500 });
  });
  line(ctx, lifted.length ? 'Minutes lifted' : 'Minutes', F.sansM, label, x2, y, { color: k.soft });
  block(ctx, String(f.mins), F.black, x2, y + at(28, 32, 38), 384, at(94, 124, 160), { color: k.pop, align: 'left', hi: 1.15 });
  line(ctx, f.hasWeight ? 'Total weight' : 'Total', F.sansM, label, x2, y + at(188, 232, 296), { color: k.soft });
  block(ctx, `${f.total} ${f.unit.toLowerCase()}`, F.black, x2, y + at(214, 262, 330), 384, at(62, 72, 84), { color: '#ffffff', align: 'left', lo: at(0.72, 0.66, 0.6), hi: 1.1 });
  const who = f.named ? f.at : f.title, day = `${f.month} ${f.dayNum}`;
  if (tall) {
    line(ctx, who, F.sans, 54, x1, zone + 86, { color: '#ffffff', max: 540 });
    line(ctx, day, F.sans, 44, x2, zone + 86, { color: '#ffffff', max: 384 });
    if (f.link) line(ctx, f.link, F.sans, 36, x2, H - 60, { color: k.pop, max: 384 });
  } else {
    const small = at(30, 36, 0);
    line(ctx, who, F.sans, small, x1, f.link ? H - at(86, 94, 0) : H - 44, { color: '#ffffff', max: 520 });
    if (f.link) line(ctx, f.link, F.sans, small, x1, H - 44, { color: k.pop, max: 540 });
    line(ctx, day, F.sans, small, x2, H - 44, { color: '#ffffff' });
  }
}

// ── 3. Receipt: thermal roll on a rubber gym floor ───────────────────────────
function gymFloor(ctx, fleck) {
  ctx.fillStyle = '#17181a'; ctx.fillRect(0, 0, W, H);
  const r = rng(11);
  for (let i = 0; i < 9000; i++) { const v = 16 + r() * 26; ctx.fillStyle = `rgba(${v},${v},${v + 2},0.8)`; ctx.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 4); }
  for (let i = 0; i < 1500; i++) {
    const x = r() * W, y = r() * H, s = 2.5 + r() * 8, a = r() * 6.28;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = 0.45 + r() * 0.55; ctx.fillStyle = r() > 0.34 ? fleck : '#8d9096';
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.3); ctx.lineTo(s * 0.2, -s * 0.6); ctx.lineTo(s, s * 0.2); ctx.lineTo(-s * 0.3, s * 0.6); ctx.fill(); ctx.restore();
  }
  const g = ctx.createRadialGradient(W * 0.4, H * 0.35, 200, W / 2, H / 2, 950);
  g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function receipt(ctx, S, f, k) {
  gymFloor(ctx, k.fleck);
  const PW = at(850, 890, 940), PH = H - 24, tall = H > 1700, ink = k.ink, slip = sheet(PW, PH), g = slip.getContext('2d');
  g.beginPath(); g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, PH - 16);
  for (let x = PW, i = 0; x > 0; x -= 12, i++) g.lineTo(x - 12, PH - (i % 2 ? 16 : 2));
  g.closePath(); g.fillStyle = k.paper; g.fill();
  g.save(); g.globalCompositeOperation = 'source-atop';
  const tex = scene('crumple');
  if (tex) { g.globalAlpha = 0.9; g.globalCompositeOperation = 'source-atop'; g.drawImage(tex, 0, 0, PW, PH); g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = k.paper; g.fillRect(0, 0, PW, PH); g.globalCompositeOperation = 'source-atop'; }
  const roll = g.createLinearGradient(0, 0, PW, 0);
  roll.addColorStop(0, 'rgba(40,30,20,0.34)'); roll.addColorStop(0.09, 'rgba(255,255,255,0.18)'); roll.addColorStop(0.5, 'rgba(255,255,255,0)'); roll.addColorStop(0.9, 'rgba(60,50,40,0.03)'); roll.addColorStop(1, 'rgba(40,30,20,0.3)');
  g.fillStyle = roll; g.fillRect(0, 0, PW, PH);
  g.restore();

  // everything below is one pass of the print head
  const P = sheet(PW, PH), p = P.getContext('2d'), L = 50, R = PW - 50, IW = R - L, mid = PW / 2;
  const dash = (y) => { p.fillStyle = ink; for (let x = L; x < R - 6; x += 19) p.fillRect(x, y, 11, 3); };
  const pair = (a, b, y, face = F.mono, size = at(32, 35, 37)) => { const bw = widthOf(b, face(size)); line(p, b, face, size, R, y, { color: ink, align: 'right' }); line(p, a, face, size, L, y, { color: ink, max: IW - bw - 20 }); };
  // a story prints the date first, so the title clears the phone's own buttons
  const head = at(0, 12, 0), small = at(31, 34, 38);
  block(p, f.title.toUpperCase(), F.black, L, at(48, 48, 174), IW, at(74, 84, 100), { color: ink, lo: 0.5, hi: 1.25 });
  line(p, `${f.wday} ${f.mon} ${f.dayNum}, ${f.year}   ${f.clock}`, F.mono, small, mid, tall ? (f.link ? 84 : 112) : 166 + head, { color: ink, align: 'center' });
  if (f.link) line(p, f.link, F.mono, small, mid, tall ? 136 : 206 + head, { color: ink, align: 'center', max: IW });

  const lifts = f.lifts.slice(0, 10), step = lifts.length > 8 ? at(37, 41, 43) : at(42, 47, 50);
  const foot = at(128, 128, 276), totals = at(104, 108, 120), extra = f.prs ? at(84, 88, 92) : 44, listH = lifts.length * step + 28;
  const picTop = tall ? 284 : (f.link ? 224 : 184) + head, picBottom = PH - foot - totals - extra - listH;
  const [r, c] = stand(S, L, picTop, IW, picBottom - picTop, { sink: true });
  p.save(); p.beginPath(); p.rect(0, 0, PW, picBottom); p.clip(); p.drawImage(thermal(c, ink, { dot: 2.6 }), r.x, r.y); p.restore();
  let y = picBottom;
  dash(y); y += 40;
  lifts.forEach((l) => { pair(f.amounts ? `${l.sets} ${l.name.toUpperCase()}` : l.name.toUpperCase(), l.load, y); y += step; });
  y = picBottom + listH; dash(y); y += 38;
  if (f.prs) { pair('PERSONAL RECORDS', String(f.prs), y, F.monoB); y += at(40, 44, 48); }
  pair(f.amounts ? `${f.sets} SETS` : `${f.lifts.length} LIFTS`, f.time, y); y += 14;
  // totals print double height, like every register does
  p.save(); p.translate(0, y); p.scale(1, 1.75); pair('TOTAL', `${f.total} ${f.unit}`, at(42, 44, 49), F.monoB, at(54, 58, 66)); p.restore();
  y = PH - foot; dash(y);
  const sign = at(330, 350, IW - 32);
  line(p, 'X', F.mono, 30, L, y + at(76, 76, 92), { color: ink }); rule(p, L + 32, y + at(80, 80, 96), sign, 3, ink);
  barcode(p, tall ? L : R - 330, y + at(22, 22, 124), at(330, 330, IW), at(62, 62, 108), f.seed, ink);
  // worn print head: a few pale streaks
  p.save(); p.globalCompositeOperation = 'destination-out'; const q = rng(f.seed);
  for (let i = 0; i < 7; i++) { p.fillStyle = `rgba(0,0,0,${0.12 + q() * 0.25})`; p.fillRect(q() * PW, 0, 1 + q() * 3, PH); }
  for (let i = 0; i < 9; i++) { p.fillStyle = `rgba(0,0,0,${0.05 + q() * 0.13})`; p.fillRect(0, q() * PH, PW, 8 + q() * 50); }
  p.restore();
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.93; g.drawImage(P, 0, 0); g.restore();
  // signed in pen
  if (f.named) {
    g.save(); g.translate(L + 48, y + at(72, 72, 84)); g.rotate(tall ? -0.03 : -0.06); g.globalCompositeOperation = 'multiply';
    line(g, f.whoRaw, F.hand, at(76, 82, 104), 0, 0, { color: '#1c3fa8', max: at(300, 320, 640) }); g.restore();
  }

  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.022); ctx.translate(-PW / 2, -H / 2 - 14);
  shadow(ctx, slip, 0, 0, { dx: 16, dy: 22, spread: 22, alpha: 0.75 });
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(slip, 0, 0);
  ctx.restore();
}

// ── 4. Rookie card: refractor, sealed in a graded slab ───────────────────────
function refractor(ctx, x, y, w, h, base) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
  const cx = x + w / 2, cy = y + h * 0.42, hues = [190, 260, 320, 20, 55, 130, 190];
  if (ctx.createConicGradient) {
    ctx.globalAlpha = 0.62; const g = ctx.createConicGradient(0.4, cx, cy);
    for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, `hsl(${hues[i % 6] + (i % 5) * 8} 90% ${i % 2 ? 78 : 60}%)`);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 0.2; ctx.globalCompositeOperation = 'screen';
  rays(ctx, cx, cy, h, 46, '#ffffff', { x, y, w, h });
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.5;
  for (let i = -h; i < w; i += 13) { ctx.fillStyle = i % 26 ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + 5, y); ctx.lineTo(x + i + 5 + h * 0.5, y + h); ctx.lineTo(x + i + h * 0.5, y + h); ctx.fill(); }
  ctx.restore();
}
function card(ctx, S, f, k) {
  // a dark felt table
  const felt = ctx.createRadialGradient(W * 0.42, at(420, 500, 620), 80, W / 2, at(640, 760, 900), at(1000, 1150, 1300));
  felt.addColorStop(0, k.felt[0]); felt.addColorStop(1, k.felt[1]);
  ctx.fillStyle = felt; ctx.fillRect(0, 0, W, H); grain(ctx, W, H, 0.09, 5);

  // the slab keeps its real shape, so a taller picture means a closer look at it
  const sx = 140, sy = 30, sw = 800, more = at(0, 0, 34), sh = 1290 + more, q = Math.min(1.225, (H - 60) / 1290);
  ctx.save(); ctx.translate(W / 2 - 540 * q, (H - sh * q) / 2 - 30 * q); ctx.scale(q, q);
  if (H > 1700) { // the next slab in the pile shows its corners
    ctx.save(); ctx.translate(540, sy + sh / 2); ctx.rotate(0.115); ctx.translate(-540, -sy - sh / 2);
    const under = sheet(sw, sh), u = under.getContext('2d'); round(u, 0, 0, sw, sh, 38); u.fillStyle = '#59616b'; u.fill();
    shadow(ctx, under, sx, sy, { dx: 14, dy: 26, spread: 30, alpha: 0.6 }); ctx.drawImage(under, sx, sy);
    for (const [i, a, t] of [[2, 0.7, 4], [14, 0.2, 2], [24, 0.4, 3]]) { round(ctx, sx + i, sy + i, sw - i * 2, sh - i * 2, 38 - i * 0.8); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = t; ctx.stroke(); }
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(sx + 52, sy + 46, sw - 104, 172); ctx.strokeStyle = k.label; ctx.lineWidth = 11; ctx.strokeRect(sx + 57.5, sy + 51.5, sw - 115, 161);
    ctx.restore();
  }
  const body = sheet(sw, sh), b = body.getContext('2d');
  round(b, 0, 0, sw, sh, 38); b.fillStyle = '#e9eef2'; b.fill();
  shadow(ctx, body, sx, sy, { dx: 18, dy: 34, spread: 34, alpha: 0.7 });
  ctx.save(); round(ctx, sx, sy, sw, sh, 38); ctx.clip();
  if (H > 1700) { ctx.fillStyle = k.felt[1]; ctx.fillRect(sx, sy, sw, sh); ctx.fillStyle = felt; ctx.globalAlpha = 0.6; ctx.fillRect(sx, sy, sw, sh); ctx.globalAlpha = 1; }
  ctx.fillStyle = 'rgba(214,224,232,0.34)'; ctx.fillRect(sx, sy, sw, sh);
  const ac = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
  ac.addColorStop(0, 'rgba(255,255,255,0.55)'); ac.addColorStop(0.3, 'rgba(255,255,255,0.08)'); ac.addColorStop(0.7, 'rgba(255,255,255,0.02)'); ac.addColorStop(1, 'rgba(255,255,255,0.3)');
  ctx.fillStyle = ac; ctx.fillRect(sx, sy, sw, sh); ctx.restore();
  for (const [i, a, t] of [[2, 0.85, 4], [14, 0.25, 2], [24, 0.5, 3]]) { round(ctx, sx + i, sy + i, sw - i * 2, sh - i * 2, 38 - i * 0.8); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = t; ctx.stroke(); }

  // grading label
  const lx = sx + 52, ly = sy + 46, lw = sw - 104, lh = 172;
  ctx.fillStyle = '#fbfaf6'; ctx.fillRect(lx, ly, lw, lh);
  ctx.strokeStyle = k.label; ctx.lineWidth = 11; ctx.strokeRect(lx + 5.5, ly + 5.5, lw - 11, lh - 11);
  line(ctx, `${f.year} HEVY  #${f.dayNum}`, F.sans, 33, lx + 30, ly + 54, { color: '#141414', max: 440 });
  line(ctx, f.named ? f.who : f.title.toUpperCase(), F.sans, 41, lx + 30, ly + 97, { color: '#141414', max: 440 });
  line(ctx, f.named ? f.title.toUpperCase() : `${f.lifts.length} LIFTS`, F.sans, 31, lx + 30, ly + 139, { color: '#141414', max: 440 });
  line(ctx, 'GEM MT', F.sans, 33, lx + lw - 30, ly + 54, { color: '#141414', align: 'right' });
  line(ctx, '10', F.black, 60, lx + lw - 30, ly + 108, { color: '#141414', align: 'right' });
  line(ctx, f.serial, F.sans, 26, lx + lw - 30, ly + 141, { color: '#141414', align: 'right' });

  // the card
  const cw = 672, ch = 968 + more, cx = sx + (sw - cw) / 2, cy = ly + lh + 40;
  round(ctx, cx - 14, cy - 14, cw + 28, ch + 28, 14); ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  round(ctx, cx, cy, cw, ch, 10); ctx.fillStyle = '#f7f6f1'; ctx.fill();
  const ix = cx + 26, iy = cy + 26, iw = cw - 52, ih = ch - 52, plate = 178;
  refractor(ctx, ix, iy, iw, ih, k.team[0]);
  ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
  if (!S.cut) { // a whole photo sits under the name, so the letters never cross a face
    const y = 206, h = ih - plate + 32 - y; ctx.drawImage(develop(view(S, iw * q, h * q), { contrast: 0.5, sat: 1.2, bright: 0.02 }), ix, iy + y, iw, h);
  }
  // the last name, huge, behind the player
  bigName(ctx, f.star, F.shoulders, ix + 14, iy + 24, iw - 28, 170, { color: 'rgba(255,255,255,0.92)', lo: 0.42, hi: 1.8 });
  if (S.cut) { // printed at full size, so he stays sharp up close
    const r = place(S, (ix + 6) * q, (iy + 84) * q, (iw - 12) * q, (ih - plate - 70) * q, { sink: true }), c = figure(S, r);
    ctx.save(); ctx.scale(1 / q, 1 / q);
    shadow(ctx, c, r.x, r.y, { dx: 10, dy: 12, spread: 18, alpha: 0.55 });
    halo(ctx, c, r.x, r.y, 6 * q, '#ffffff');
    ctx.drawImage(develop(c, { contrast: 0.5, sat: 1.2, bright: 0.02 }), r.x, r.y);
    ctx.restore();
  }
  // name plate
  const py = iy + ih - plate;
  ctx.fillStyle = k.team[1]; ctx.beginPath(); ctx.moveTo(ix, py + 30); ctx.lineTo(ix + iw, py - 14); ctx.lineTo(ix + iw, iy + ih); ctx.lineTo(ix, iy + ih); ctx.fill();
  ctx.fillStyle = k.team[2]; ctx.beginPath(); ctx.moveTo(ix, py + 18); ctx.lineTo(ix + iw, py - 26); ctx.lineTo(ix + iw, py - 14); ctx.lineTo(ix, py + 30); ctx.fill();
  ctx.save(); ctx.translate(ix + 26, py + 112); ctx.transform(1, -0.07, 0, 1, 0, 0);
  block(ctx, f.amounts ? `${f.main.name.toUpperCase()} ${f.main.load}` : f.main.name.toUpperCase(), F.shoulders, 0, -72, iw - 52, 72, { color: '#ffffff', align: 'left', lo: 0.5, hi: 1.2 }); ctx.restore();
  line(ctx, [f.amounts ? `${f.total} ${f.unit}` : `${f.lifts.length} LIFTS`, `${f.sets} SETS`, f.time].join('   •   '), F.shoulders, 37, ix + 26, iy + ih - 21, { color: k.team[2], max: iw - 52, track: 0.02 });
  ctx.restore();
  // RC badge
  ctx.save(); ctx.translate(ix + iw - 70, iy + ih - plate - 74); ctx.rotate(0.08); star(ctx, 0, 0, 66, '#ffffff', 12, 0.84); star(ctx, 0, 0, 58, k.team[1], 12, 0.84); block(ctx, 'RC', F.shoulders, -32, -21, 64, 42, { color: '#ffffff' }); ctx.restore();

  // etched into the plastic under the card
  if (f.link) line(ctx, f.link, F.sans, 27, sx + sw / 2, sy + sh - 28, { color: 'rgba(255,255,255,0.92)', align: 'center', max: sw - 160 });

  // light raking across the plastic
  ctx.save(); round(ctx, sx, sy, sw, sh, 38); ctx.clip();
  for (const [o, w, a] of [[250, 120, 0.15], [410, 34, 0.12], [900, 190, 0.07]]) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.moveTo(sx + o, sy); ctx.lineTo(sx + o + w, sy); ctx.lineTo(sx + o + w - 560, sy + sh); ctx.lineTo(sx + o - 560, sy + sh); ctx.fill(); }
  ctx.restore();
  ctx.restore();
}

// ── 5. Magazine: lifter standing in front of the masthead ────────────────────
function magazine(ctx, S, f, k) {
  const g = ctx.createRadialGradient(W * 0.5, at(560, 640, 800), 60, W / 2, at(640, 760, 940), at(1050, 1200, 1350));
  g.addColorStop(0, k.bg[0]); g.addColorStop(1, k.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const studio = S.cut || H > 1400;
  if (!S.cut) { // no cutout: the photo runs to the edges, like most covers. A taller cover starts it under the masthead, clear of every face
    const y = at(0, 462, 566);
    ctx.drawImage(develop(view(S, W, H - y), { contrast: 0.45, sat: 1.1, bright: 0.02 }), 0, y);
    if (!studio) { const sky = ctx.createLinearGradient(0, 0, 0, 420); sky.addColorStop(0, 'rgba(0,0,0,0.5)'); sky.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 420); }
  }
  const top = studio ? k.ink : '#ffffff', dateY = at(50, 52, 118);
  line(ctx, `${f.month} ${f.dayNum}, ${f.year}`, F.sans, at(27, 29, 32), 44, dateY, { color: top });
  line(ctx, `${f.lifts.length} LIFTS  ${f.sets} SETS  ${f.time}`, F.sans, at(27, 29, 32), W - 44, dateY, { color: top, align: 'right' });
  block(ctx, 'HEVY', F.black, 34, at(74, 78, 150), W - 68, at(288, 362, 392), { color: studio ? k.mast : '#ffffff', lo: 0.6, hi: 1.7 });

  // as wide as the cover, head over the masthead: an arms-up lifter ends at the headline, a standing one gets the whole height
  const from0 = at(214, 268, 400), room = H - from0 + 24, src = S.cut || S.photo;
  const r = place(S, 30, from0, W - 60, H > 1400 ? Math.min(room, Math.max(at(0, 1130, 1130), ((W - 60) * src.height) / src.width)) : room, {});
  const c = figure(S, r);
  if (S.cut) {
    shadow(ctx, c, r.x, r.y, { dx: 0, dy: 16, spread: 46, alpha: 0.34 });
    ctx.drawImage(develop(c, { contrast: 0.5, sat: 1.1, bright: 0.03 }), r.x, r.y);
  }

  // coverlines sit under the arms, where a photographer leaves room. A lifter who fills the frame gets them in white instead.
  const lx = 44, lw = at(300, 304, 310), rw = at(268, 272, 278), rx = W - 44 - rw, dy = at(0, 146, 258), t = at(1, 1.06, 1.12);
  const over = !S.cut || covered(c, r, lx, 800 + dy, lw, 260) > 0.1 || covered(c, r, rx, 820 + dy, rw, 230) > 0.1;
  const big = over ? k.pop : k.mast, small = over ? k.text : k.ink, from = over ? at(640, 760, 900) : at(1050, 1220, 1330);
  const low = ctx.createLinearGradient(0, from, 0, over ? at(H - 260, 1260, 1390) : at(H - 60, 1440, 1540));
  low.addColorStop(0, 'rgba(0,0,0,0)'); low.addColorStop(1, k.floor);
  ctx.fillStyle = low; ctx.fillRect(0, from, W, H - from);
  const Y = (y) => 800 + dy + (y - 800) * t;
  block(ctx, f.total, F.anton, lx, Y(800), lw, 128 * t, { color: big, align: 'left', lo: 0.5, hi: 1.25 });
  block(ctx, f.unitLong, F.anton, lx, Y(952), lw, 60 * t, { color: small, align: 'left', hi: 1.2 });
  line(ctx, `in ${f.mins} minutes`, F.sans, 38 * t, lx, Y(1056), { color: small, max: lw });
  if (f.top) {
    block(ctx, `${f.top.weight} ${f.unit}`, F.anton, rx, Y(820), rw, 92 * t, { color: big, align: 'right', lo: 0.5, hi: 1.2 });
    block(ctx, f.top.name.toUpperCase(), F.anton, rx, Y(936), rw, 60 * t, { color: small, align: 'right', lo: 0.5, hi: 1.15 });
    line(ctx, `for ${f.top.reps} ${f.top.reps === 1 ? 'rep' : 'reps'}`, F.sans, 38 * t, rx + rw, Y(1040), { color: small, align: 'right', max: rw });
  } else if (!f.amounts) {
    block(ctx, f.main.name.toUpperCase(), F.anton, rx, Y(836), rw, 92 * t, { color: big, align: 'right', lo: 0.5, hi: 1.2, valign: 'bottom' });
    block(ctx, f.main.load, F.anton, rx, Y(952), rw, 60 * t, { color: small, align: 'right', lo: 0.5, hi: 1.15 });
  }
  block(ctx, f.title.toUpperCase(), F.anton, 44, at(1146, 1320, 1412), W - 88, at(104, 148, 158), { color: k.text, lo: 0.5, hi: 1.5 });
  const both = f.named && f.link;
  if (H > 1700) {
    // name, then the rest of the workout as cover lines
    if (f.named) line(ctx, `with ${f.at}`, F.sans, 56, 44, 1652, { color: k.pop, max: both ? 540 : W - 88 });
    if (f.link) line(ctx, f.link, F.sans, both ? 38 : 50, both ? W - 44 : 44, 1652, { color: both ? k.text : k.pop, align: both ? 'right' : 'left', max: both ? 430 : W - 88 });
    f.rest.slice(0, 6).forEach((l, i) => line(ctx, l.name, F.sans, 32, 44 + (i % 2) * 372, 1734 + Math.floor(i / 2) * 58, { color: k.text, max: 350 }));
  } else {
    if (f.named) line(ctx, `with ${f.at}`, F.sans, both ? at(34, 40, 0) : at(40, 50, 0), 44, both ? H - 60 - at(0, 6, 0) : H - 44, { color: k.pop, max: 700 });
    if (f.link) line(ctx, f.link, F.sans, both ? at(30, 34, 0) : at(36, 46, 0), 44, both ? H - 21 : H - 44, { color: both ? k.text : k.pop, max: 700 });
  }
  const lift = at(0, 4, 24);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(W - 44 - 190, H - 82 - lift, 190, 60);
  barcode(ctx, W - 44 - 180, H - 75 - lift, 170, 46, f.seed, '#111');
}

// ── 6. Front page: broadsheet newsprint ──────────────────────────────────────
function frontpage(ctx, S, f, k) {
  const stock = paper(k.paper, { seed: 5, age: 0.9 });
  ctx.drawImage(stock, 0, 0);
  const M = 46, IW = W - M * 2, ink = k.ink, hh = at(118, 122, 150), foot = H - 50;
  print(ctx, (g) => {
    block(g, 'The Daily Hevy', F.playfair, 236, 44, W - 472, 74, { color: ink, lo: 0.7, hi: 1.2 });
    for (const [x, a, b] of [[M, 'TODAY', `${f.lifts.length} lifts`], [W - M - 164, 'TOMORROW', 'Sore']]) {
      g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(x, 42, 164, 88);
      line(g, a, F.garamondB, 21, x + 82, 72, { color: ink, align: 'center', track: 0.08 });
      line(g, b, F.playfair, 34, x + 82, 111, { color: ink, align: 'center', max: 148 });
    }
    rule(g, M, 146, IW, 5, ink); rule(g, M, 155, IW, 1.5, ink);
    const dated = line(g, `${f.weekday}, ${f.month} ${f.dayNum}, ${f.year}`, F.garamondB, 25, M, 183, { color: ink }).w, from = M + dated + 28, to = W - M - 150;
    line(g, f.link || 'LATE GYM EDITION', F.garamondB, 25, f.link ? (from + to) / 2 : W / 2 + 20, 183, { color: ink, align: 'center', track: f.link ? 0 : 0.05, max: to - from });
    line(g, 'Price: 0 kg', F.garamondB, 25, W - M, 183, { color: ink, align: 'right' });
    rule(g, M, 196, IW, 1.5, ink);
    block(g, f.hasWeight ? `LOCAL LIFTER MOVES ${f.total} ${f.unit},` : `LOCAL LIFTER DOES ${f.total} ${f.unit},`, F.gothic, M, 218, IW, hh, { color: ink, lo: 0.6, hi: 1.5 });
    block(g, f.hasWeight ? 'PUTS IT ALL BACK DOWN' : f.amounts ? 'GOES HOME' : 'WON’T SAY HOW HEAVY', F.gothic, M, 250 + hh, IW, hh - 2, { color: k.spot, lo: 0.6, hi: 1.7 });
    rule(g, M, 272 + hh * 2, IW, 1.5, ink);

    // three columns of type, two of picture. A taller sheet runs the picture across three, with the last column under it.
    const wide = H > 1400, gap = 24, col = (IW - gap * 3) / 4, picX = M + col + gap, boxW = col * 2 + gap, picW = wide ? boxW + col + gap : boxW, picY = 292 + hh * 2, picH = at(566, 610, 830);
    const shot = halftone(view(S, picW, picH), ink, { cell: 5.4, gamma: 0.66 });
    g.drawImage(shot, picX, picY); g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(picX, picY, picW, picH);
    line(g, `${f.named ? f.whoSaid : 'The lifter'}, moments after the ${f.main.name.toLowerCase()}.`, F.garamondB, at(23, 25, 27), picX, picY + picH + 28, { color: ink, max: picW });

    const x4 = M + (col + gap) * 3, y4 = wide ? picY + picH + 46 : picY;
    const byline = f.named ? `BY ${f.who}` : 'BY THE SPORTS DESK';
    const by = widthOf(byline, F.garamondB(21)) > col * 1.05 ? splitName(byline) : [byline];
    by.forEach((t, i) => line(g, t, F.garamondB, 21, M, picY + 18 + i * 24, { color: ink, max: col, track: 0.04 }));
    columns(g, story(f), F.garamond, [{ x: M, y: picY + 8 + by.length * 24 }, { x: x4, y: y4 }], col, foot, { color: ink });
    g.fillStyle = ink; g.fillRect(M + col + gap / 2 - 0.75, picY, 1.5, foot - picY); g.fillRect(x4 - gap / 2 - 0.75, y4, 1.5, foot - y4);

    // box score under the photo
    const box = picY + picH + 46; rule(g, picX, box, boxW, 4, ink);
    line(g, 'BOX SCORE', F.gothic, at(36, 42, 46), picX, box + at(40, 46, 50), { color: ink, track: 0.03 });
    line(g, `${f.sets} sets  ${f.time.toLowerCase()}`, F.garamondB, at(24, 26, 28), picX + boxW, box + at(38, 44, 48), { color: ink, align: 'right' });
    const best = f.lifts.filter((l) => l.weight || !f.amounts).sort((a, b) => b.weight - a.weight).slice(0, at(4, 8, 8));
    const first = at(72, 86, 94), lead = at(27, Math.min(48, (foot - box - first) / Math.max(1, best.length - 1)), Math.min(54, (foot - box - first) / Math.max(1, best.length - 1))), size = at(24, Math.min(30, lead * 0.88), Math.min(32, lead * 0.86));
    best.forEach((l, i) => { const ry = box + first + i * lead; line(g, l.name, F.garamondB, size, picX, ry, { color: ink, max: boxW - at(150, 170, 180) }); line(g, l.detail.toLowerCase(), F.garamondB, size, picX + boxW, ry, { color: ink, align: 'right' }); });
  }, { wear: 0.16, seed: 9, alpha: 0.95 });
}

// ── 7. Polaroid on the bench ─────────────────────────────────────────────────
/** Bare tabletop at any height, laid from the two strips of wood that show above and below the photographed print. */
function tabletop(ctx, plate) {
  const k = W / plate.width, z = 1.5 * k, over = 26;
  let y = 0;
  for (let i = 0; y < H; i++) {
    const [sy, sh] = i % 2 ? [1030, 120] : [0, 144], bit = feathered(plate, 0, sy, plate.width, sh, 1), w = plate.width * z, h = sh * z;
    const c = sheet(W, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.save(); g.translate(W / 2, h / 2); g.scale(i % 4 > 1 ? -1 : 1, i % 3 === 2 ? -1 : 1); g.drawImage(bit, -w / 2 + ((i * 97) % 5 - 2) * 40, -h / 2 - 2, w, h + 4); g.restore();
    if (i) { g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, 0, over); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, '#000'); g.fillStyle = m; g.fillRect(0, 0, W, h); }
    ctx.drawImage(c, 0, y); y += h - over;
  }
}
function polaroid(ctx, S, f, k) {
  const plate = scene('polaroid');
  if (H < 1400 || !plate) {
    if (plate) ctx.drawImage(plate, 0, 0, W, H); else { ctx.fillStyle = '#3a2618'; ctx.fillRect(0, 0, W, H); }
    if (H < 1400) { instant(ctx, S, f, k); return; }
  } else tabletop(ctx, plate);
  // the print is as big as the width allows, and the shot taken just before it lies underneath
  for (const [close, x, y, q, turn] of [[true, at(0, 560, 560), at(0, 520, 560), at(0, 0.98, 1.04), 0.13], [false, W / 2, at(0, 1010, 1126), at(0, 1.1, 1.15), 0]]) {
    const c = sheet(W * q, 1350 * q), g = c.getContext('2d'); g.scale(q, q); g.imageSmoothingQuality = 'high';
    g.beginPath(); [[92, 215], [938, 177], [990, 1136], [141, 1176]].forEach((p) => g.lineTo(...p)); g.closePath(); g.clip();
    if (plate) g.drawImage(plate, 0, 0, W, 1350); else { g.fillStyle = '#efeee8'; g.fillRect(0, 0, W, 1350); }
    instant(g, S, f, k, close);
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.imageSmoothingQuality = 'high';
    shadow(ctx, c, -540 * q, -676 * q, { dx: 10, dy: 14, spread: 14, alpha: 0.6 }); ctx.drawImage(c, -540 * q, -676 * q); ctx.restore();
  }
}
function instant(ctx, S, f, k, close = false) {
  // the window in the photographed frame, corner to corner
  const rw = 744, rh = 712, x = -rw / 2, y = -rh / 2;
  ctx.save(); ctx.transform(743 / rw, -34 / rw, 37.5 / rh, 711 / rh, 536.5, 605);
  const shot = develop(close ? crop(S, rw, rh, 1.75, 0.5, 0.12) : view(S, rw, rh, { air: 0.03 }), { contrast: 0.42, sat: k.sat, warm: k.warm, fade: 0.09, bright: 0.03, bw: k.bw });
  ctx.drawImage(shot, x, y);
  const flash = ctx.createRadialGradient(0, -40, 40, 0, 0, rw * 0.72);
  flash.addColorStop(0, 'rgba(255,250,235,0.16)'); flash.addColorStop(0.5, 'rgba(255,250,235,0)'); flash.addColorStop(1, 'rgba(18,10,20,0.5)');
  ctx.fillStyle = flash; ctx.fillRect(x, y, rw, rh);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, rw, rh);
  if (close) { ctx.restore(); return; }
  ctx.globalCompositeOperation = 'multiply';
  ctx.save(); ctx.translate(x + 6, rh / 2 + 4); ctx.rotate(0.004);
  const up = f.link ? 14 : 0; // room for a third line of handwriting
  line(ctx, `${f.title}, ${f.mon} ${f.dayNum}`, F.hand, f.link ? 62 : 70, 0, 66 - up * 0.9, { color: k.pen, max: rw - 12 });
  if (f.link) line(ctx, f.link, F.hand, 42, 0, 184, { color: k.pen, max: rw - 20 });
  ctx.translate(0, -up * 1.6);
  const n = line(ctx, `${f.total} ${f.unit.toLowerCase()}!!`, F.hand, f.link ? 72 : 82, 0, 142, { color: k.pen, max: 420 });
  ctx.strokeStyle = k.pen; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(2, 157); ctx.quadraticCurveTo(n.w * 0.5, 149, n.w + 6, 155); ctx.moveTo(14, 168); ctx.quadraticCurveTo(n.w * 0.5, 160, n.w - 16, 164); ctx.stroke();
  if (f.top) line(ctx, `${f.top.name} ${f.top.weight} × ${f.top.reps}`, F.hand, 48, rw - 16, 140, { color: k.pen, align: 'right', max: rw - n.w - 60 });
  ctx.restore();
  // the name goes on the picture itself, in white paint pen
  if (f.named) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(rw / 2 - 26, rh / 2 - 30); ctx.rotate(-0.05);
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 2;
    line(ctx, f.whoRaw, F.hand, 66, 0, 0, { color: '#fffdf6', align: 'right', max: rw * 0.62 });
  }
  ctx.restore();
}

// ── 8. Workout tape: 1987 video-store box ────────────────────────────────────
function vhs(ctx, S, f, k) {
  const g = ctx.createLinearGradient(0, 0, 0, at(900, 1080, 1220));
  g.addColorStop(0, k.sky[0]); g.addColorStop(0.55, k.sky[1]); g.addColorStop(1, k.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun with slats
  const cx = W / 2, cy = at(560, 670, 780), R = at(372, 440, 490), hz = at(820, 980, 1100);
  const s = sheet(R * 2, R * 2), q = s.getContext('2d'), sg = q.createLinearGradient(0, 0, 0, R * 2);
  sg.addColorStop(0, k.sun[0]); sg.addColorStop(1, k.sun[1]); q.fillStyle = sg; q.beginPath(); q.arc(R, R, R, 0, 7); q.fill();
  q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 8; i++) q.fillRect(0, R * 0.95 + (i * 48 * R) / 372, R * 2, 5 + i * 3.4);
  ctx.drawImage(s, cx - R, cy - R);
  // grid floor
  ctx.save(); ctx.beginPath(); ctx.rect(0, hz, W, H - hz); ctx.clip(); ctx.fillStyle = k.floor; ctx.fillRect(0, hz, W, H);
  ctx.strokeStyle = k.grid; ctx.lineWidth = 3;
  for (let i = -16; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 54, hz); ctx.lineTo(cx + i * 260, H); ctx.stroke(); }
  for (let i = 0; i < 12; i++) { const y = hz + Math.pow(i / 11, 2.1) * (H - hz); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  // top strip
  const strip = at(104, 118, 176);
  ctx.fillStyle = '#0b0b10'; ctx.fillRect(0, 0, W, strip);
  [k.sun[0], k.sun[1], k.grid].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, strip + i * 11, W, 11); });
  block(ctx, 'HEVY HOME VIDEO', F.black, 44, at(34, 38, 92), at(500, 540, 560), at(40, 44, 46), { color: '#ffffff', align: 'left' });
  line(ctx, `COLOR / ${f.mins} MIN.`, F.sans, at(34, 37, 40), W - 44, at(67, 74, 131), { color: '#ffffff', align: 'right' });

  const headroom = at(176, 190, 250), side = at(60, 50, 36), [r, c] = stand(S, side, headroom, W - side * 2, at(800, 978, 1046), { sink: true });
  framed(ctx, S, r, 10, '#ffffff');
  if (S.cut) { ctx.save(); ctx.globalAlpha = 0.5; halo(ctx, c, r.x, r.y, 18, k.grid); ctx.restore(); halo(ctx, c, r.x, r.y, 6, '#ffffff'); }
  ctx.drawImage(develop(c, { contrast: 0.62, sat: 1.34, warm: 0.6, bright: 0.03 }), r.x, r.y);

  // chrome title across the waist
  const title = (t, y, h) => {
    ctx.save(); ctx.translate(0, y); ctx.transform(1, -0.055, -0.16, 1, 60, 30);
    const L = sheet(W + 200, h + 90), l = L.getContext('2d');
    const b = block(l, t, F.black, 90, 40, W - 130, h, { color: '#fff', lo: 0.45, hi: 1.5 });
    const m = sheet(L.width, L.height), z = m.getContext('2d'); z.drawImage(L, 0, 0); z.globalCompositeOperation = 'source-in';
    const cg = z.createLinearGradient(0, b.y, 0, b.bottom); [[0, '#ffffff'], [0.46, k.chrome[0]], [0.5, k.chrome[1]], [0.56, k.chrome[2]], [1, '#ffffff']].forEach((a) => cg.addColorStop(...a));
    z.fillStyle = cg; z.fillRect(0, 0, m.width, m.height);
    for (let i = 10; i > 0; i--) ctx.drawImage(shape(L, k.edge), -90 + i, -40 + i * 1.3);
    halo(ctx, L, -90, -40, 6, k.edge); ctx.drawImage(m, -90, -40); ctx.restore();
  };
  title(f.title.toUpperCase(), at(930, 1128, 1256), at(146, 176, 192));
  if (f.named) line(ctx, `with ${f.whoRaw}`, F.frauncesI, at(66, 78, 86), W - 56, at(1176, 1402, 1530), { color: '#ffffff', align: 'right', max: at(760, 860, 960) });
  // back-of-box facts, moved to the front
  const base = at(1212, 1440, 1566);
  ctx.fillStyle = '#0b0b10'; ctx.fillRect(0, base, W, H - base);
  const lifts = f.lifts.filter((l) => !l.cardio).map((l) => l.name);
  if (H > 1700) {
    line(ctx, `${f.total} ${f.unit}`, F.black, 100, 44, 1682, { color: k.sun[0], max: f.link ? 560 : W - 88 });
    if (f.link) line(ctx, f.link, F.sans, 40, W - 44, 1678, { color: '#ffffff', align: 'right', max: 400 });
    lifts.slice(0, 6).forEach((t, i) => line(ctx, t, F.sans, 36, 44 + (i % 2) * 510, 1752 + Math.floor(i / 2) * 54, { color: '#ffffff', max: 480 }));
  } else {
    const names = lifts.slice(0, at(4, 6, 0));
    line(ctx, `${f.total} ${f.unit}`, F.black, at(70, 88, 0), 44, at(1306, 1562, 0), { color: k.sun[0], max: 500 });
    if (H > 1400) line(ctx, f.link || names.slice(4, 6).join(', '), F.sans, 34, W - 44, 1586, { color: f.link ? k.sun[0] : '#ffffff', align: 'right', max: 500 });
    line(ctx, names.slice(0, 2).join(', '), F.sans, at(31, 34, 0), W - 44, at(1272, 1494, 0), { color: '#ffffff', align: 'right', max: 500 });
    const web = H < 1400 && f.link;
    line(ctx, web || names.slice(2, 4).join(', '), F.sans, at(31, 34, 0), W - 44, at(1312, 1540, 0), { color: web ? k.sun[0] : '#ffffff', align: 'right', max: 500 });
  }
  const wear = scene('scuffs');
  if (wear) {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    // a taller box: same worn corners, more worn edge between them
    if (H < 1400) ctx.drawImage(wear, 0, 0, W, H);
    else { const k = W / wear.width, half = wear.height / 2, gap = H / k - wear.height, w = wear.width; ctx.drawImage(wear, 0, 0, w, half, 0, 0, W, half * k); ctx.drawImage(wear, 0, half - gap / 2, w, gap, 0, half * k, W, gap * k); ctx.drawImage(wear, 0, half, w, half, 0, H - half * k, W, half * k); }
    ctx.restore();
  }
  grain(ctx, W, H, 0.05);
}

// ── 9. Gig flyer: photocopied, taped to a brick wall ─────────────────────────
const CUTS = [F.black, F.anton, F.rye, F.bungee, F.playfair, F.gothic, F.lilita, F.cinzel, F.fraunces, F.shoulders];
function ransom(ctx, text, x, y, w, h, seed) {
  const r = rng(seed), letters = [...text].map((ch) => {
    if (ch === ' ') return { gap: true, tw: h * 0.32 };
    const face = CUTS[Math.floor(r() * CUTS.length)], hh = h * (0.84 + r() * 0.2), lower = r() > 0.82 && /[a-z]/i.test(ch);
    return { ch: lower ? ch.toLowerCase() : ch, face, hh, tw: Math.max(h * 0.34, widthOf(ch, face(hh * 0.86))) + h * 0.2, inv: r() > 0.52, turn: (r() - 0.5) * 0.15, dy: (r() - 0.5) * h * 0.1, j: [r(), r(), r(), r()] };
  });
  const k = Math.min(1.25, w / letters.reduce((a, l) => a + l.tw, 0));
  let at = x + (w - letters.reduce((a, l) => a + l.tw, 0) * k) / 2;
  for (const l of letters) {
    const tw = l.tw * k; if (l.gap) { at += tw; continue; }
    const th = Math.min(l.hh, l.hh * Math.max(k, 0.8));
    ctx.save(); ctx.translate(at + tw / 2, y + h / 2 + l.dy); ctx.rotate(l.turn);
    const p = () => { ctx.beginPath(); ctx.moveTo(-tw / 2 + l.j[0] * 7, -th / 2 + l.j[1] * 6); ctx.lineTo(tw / 2 - l.j[2] * 7, -th / 2 - l.j[3] * 6); ctx.lineTo(tw / 2 + l.j[1] * 5, th / 2 - l.j[0] * 6); ctx.lineTo(-tw / 2 - l.j[3] * 5, th / 2 + l.j[2] * 6); ctx.closePath(); };
    ctx.save(); ctx.translate(4, 5); p(); ctx.fillStyle = 'rgba(20,18,16,0.55)'; ctx.fill(); ctx.restore();
    p(); ctx.fillStyle = l.inv ? '#141311' : '#ffffff'; ctx.fill(); ctx.strokeStyle = '#141311'; ctx.lineWidth = 2; ctx.stroke();
    block(ctx, l.ch, l.face, -tw * 0.4, -th * 0.33, tw * 0.8, th * 0.66, { color: l.inv ? '#ffffff' : '#141311', lo: 0.5, hi: 1.4, valign: 'middle' });
    ctx.restore(); at += tw;
  }
}
function flyer(ctx, S, f, k) {
  const wall = scene('flyer-blank');
  // 117 rows of the photo are one course of brick
  if (wall && H > 1400) taller(ctx, wall, 707, at(0, 590, 356), 72, 794); else if (wall) ctx.drawImage(wall, 0, 0, W, H); else { ctx.fillStyle = '#5a4038'; ctx.fillRect(0, 0, W, H); }
  const X = at(78, 68, 68), Y = at(64, 70, 70), PW = at(924, 944, 944), PH = at(1220, 1480, 1780);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = k.paper; ctx.fillRect(X, Y, PW, PH + 2); ctx.restore();
  const ink = '#141311', cx = W / 2;
  // the copy machine flattens everything into one black
  const L = sheet(W, H), g = L.getContext('2d'), white = '#ffffff';
  const by = at(690, 800, 985), bx = at(1.06, 1.24, 1.34), bh = at(0.92, 1.12, 1.4), b0 = at(280, 330, 470), b1 = at(980, 1190, 1470);
  const r0 = rng(f.seed + 4); g.fillStyle = ink; g.beginPath();
  for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.283, q = i % 2 ? 300 + r0() * 40 : 392 + r0() * 120; g.lineTo(cx + Math.cos(a) * q * bx, by + Math.sin(a) * q * bh); }
  g.closePath(); g.save(); g.beginPath(); g.rect(X + 14, b0, PW - 28, b1 - b0); g.clip(); g.beginPath();
  const r1 = rng(f.seed + 4); for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.283, q = i % 2 ? 300 + r1() * 40 : 392 + r1() * 120; g.lineTo(cx + Math.cos(a) * q * bx, by + Math.sin(a) * q * bh); }
  g.closePath(); g.fill(); g.restore();
  const name = splitName(f.star), two = name.length > 1;
  const nh = two ? at(122, 140, 162) : at(170, 200, 230), n0 = at(116, 124, 186), lt = two ? at(378, 398, 490) : at(300, 330, 420), lb = at(956, 1168, 1440);
  const side = at(30, 30, 20), [r, c] = stand(S, X + side, lt, PW - side * 2, lb - lt, { sink: true });
  if (S.cut) halo(g, c, r.x, r.y, 11, white); else { g.fillStyle = white; g.fillRect(r.x - 12, r.y - 12, r.w + 24, r.h + 24); }
  g.drawImage(shape(c, white), r.x, r.y); g.drawImage(xerox(c, ink), r.x, r.y);
  name.forEach((n, i) => ransom(g, n, X + 44, n0 + i * (nh + 2), PW - 88, nh, f.seed + i * 31));
  // number on a torn strip
  g.save(); g.translate(cx, at(984, 1204, 1478)); g.rotate(-0.035); g.scale(at(1, 1.06, 1.06), at(1, 1.06, 1.06)); g.fillStyle = ink; g.beginPath(); g.moveTo(-430, -72); for (let i = 0; i <= 40; i++) g.lineTo(-430 + i * 21.5, -72 + (i % 2) * 5); for (let i = 40; i >= 0; i--) g.lineTo(-430 + i * 21.5, 66 + (i % 3) * 4); g.closePath(); g.fill();
  block(g, `${f.total} ${f.unitLong} LIVE`, F.anton, -404, -52, 808, 100, { color: white, lo: 0.5, hi: 1.5 }); g.restore();
  // the bill: every lift is a band
  const bands = f.rest.length ? f.rest : f.lifts, faces = [F.gothic, F.rye, F.black, F.bungee, F.shoulders, F.lilita];
  const put = (list, y, size) => {
    let s = size, gap = size * 0.5; const wide = () => list.reduce((a, l, i) => a + widthOf(l.name.toUpperCase(), faces[(i + list.o) % faces.length](s)), 0) + gap * (list.length - 1);
    let w = wide(); if (w > PW - 90) { s *= (PW - 90) / w; gap *= (PW - 90) / w; w = wide(); }
    let x = cx - w / 2; list.forEach((l, i) => { const face = faces[(i + list.o) % faces.length], t = l.name.toUpperCase(); line(g, t, face, s, x, y, { color: ink }); x += widthOf(t, face(s)) + gap; });
  };
  const a = bands.slice(0, 2), b = bands.slice(2, 5), c3 = H > 1400 ? bands.slice(5, 8) : []; a.o = 0; b.o = 2; c3.o = 5;
  if (a.length) put(a, at(1112, f.link ? 1332 : 1340, f.link ? 1612 : 1622), at(56, 62, 68)); if (b.length) put(b, at(1162, f.link ? 1382 : 1396, f.link ? 1670 : 1686), at(42, 46, 50)); if (c3.length) put(c3, at(0, f.link ? 1427 : 1444, f.link ? 1720 : 1742), at(0, 42, 46));
  line(g, `${f.wday} ${f.mon} ${f.dayNum}   ${f.clock}   ${f.mins} min   all ages`, F.hand, f.link ? at(52, 54, 58) : at(60, 62, 66), cx, f.link ? at(1210, 1486, 1782) : at(1226, 1508, 1806), { color: ink, align: 'center', max: PW - 220 });
  if (f.link) line(g, f.link, F.hand, 50, cx, at(1258, 1532, 1832), { color: ink, align: 'center', max: PW - 260 });
  // one more trip through the copier
  const id = g.getImageData(0, 0, W, H), d = id.data, z = rng(9);
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i] < 90) { if (z() > 0.985) d[i + 3] = 60; } else if (d[i + 3] === 0 && z() > 0.9993) { d[i] = d[i + 1] = d[i + 2] = 20; d[i + 3] = 210; }
  g.putImageData(id, 0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(X, Y, PW, PH); ctx.clip(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(L, 0, 0); ctx.restore();
}

// ── 10. Wanted: engraved handbill nailed to barn wood ────────────────────────
/** The handbill with its small printed frame patched over with its own paper, and that frame lifted off as ink so it can be set bigger. */
function handbill(img) {
  return once('handbill', () => {
    const bill = sheet(img.width, img.height), b = bill.getContext('2d'); b.drawImage(img, 0, 0);
    for (const [x, y, w, h, sx, sy] of [[306, 322, 254, 38, 306, 284], [306, 794, 254, 38, 306, 834], [232, 320, 90, 514, 142, 320], [542, 320, 90, 514, 632, 320]]) b.drawImage(feathered(img, sx, sy, w, h, 6), x, y);
    const frame = sheet(384, 498), g = frame.getContext('2d', { willReadFrequently: true }); g.drawImage(img, -240, -328);
    const id = g.getImageData(0, 0, 384, 498), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; d[i] = 58; d[i + 1] = 46; d[i + 2] = 36; d[i + 3] = 255 * Math.max(0, Math.min(1, (158 - l) / 80)); }
    g.putImageData(id, 0, 0);
    return { bill, frame };
  });
}
function wanted(ctx, S, f, k) {
  const plate = scene('wanted'), tall = H > 1400;
  const cx = W / 2, IW = 768, L = cx - IW / 2, ink = k.ink;
  // the portrait frame, outside edge to outside edge, on the taller bills
  const bw = at(0, 624, 744), bt = at(0, 420, 468), bb = at(0, 1122, 1346), z = at(1, 1.5, 1.7);
  if (!plate) ctx.drawImage(paper('#e3cfa4'), 0, 0);
  else if (!tall) ctx.drawImage(plate, 0, 0, W, H);
  else {
    const { bill, frame } = handbill(plate), e = 74, w = e * z, x = cx - bw / 2, m = 384 - e * 2, n = 498 - e * 2;
    taller(ctx, bill, at(0, 740, 918), at(0, 596, 585), 60, 806);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingQuality = 'high';
    for (const [sx, sw, dx, dw] of [[0, e, x, w], [e, m, x + w, bw - w * 2], [e + m, e, x + bw - w, w]]) for (const [sy, sh, dy, dh] of [[0, e, bt, w], [e, n, bt + w, bb - bt - w * 2], [e + n, e, bb - w, w]]) if (sw !== m || sh !== n) ctx.drawImage(frame, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();
  }
  print(ctx, (g) => {
    block(g, 'WANTED', F.rye, L + 70, at(146, 160, 196), IW - 140, at(138, 160, 164), { color: ink, lo: 0.7, hi: 1.4 });
    line(g, f.hasWeight ? `FOR LIFTING ${f.total} ${f.unitLong}` : f.amounts ? `FOR DOING ${f.total} ${f.unitLong}` : 'FOR LIFTING AN UNKNOWN AMOUNT', F.cinzel, at(46, 50, 52), cx, at(350, 388, 424), { color: k.red, align: 'center', max: IW - 30 });
    // engraved portrait
    const inset = 24 * z, fx = tall ? cx - bw / 2 + inset : W * 0.306, fy = tall ? bt + inset : H * 0.311, fw = tall ? bw - inset * 2 : W * 0.388, fh = tall ? bb - bt - inset * 2 : H * 0.378;
    g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
    if (S.cut) {
      g.strokeStyle = ink; g.lineWidth = 1.1; g.globalAlpha = 0.55; for (let y = fy; y < fy + fh; y += 6) { g.beginPath(); g.moveTo(fx, y); g.lineTo(fx + fw, y); g.stroke(); } g.globalAlpha = 1;
      const r = place(S, fx + 2, fy + 14, fw - 4, fh - 14, { sink: true }), c = figure(S, r);
      g.save(); g.globalCompositeOperation = 'destination-out'; halo(g, c, r.x, r.y, 4, '#000'); g.drawImage(shape(c, '#000'), r.x, r.y); g.restore();
      g.drawImage(engrave(c, ink, { cell: 4.6, gamma: 0.95 }), r.x, r.y);
    } else g.drawImage(engrave(view(S, fw, fh), ink, { cell: 4.6, gamma: 0.95 }), fx, fy);
    g.restore();
    const up = f.link && !tall ? 14 : 0;
    block(g, f.named ? f.who : 'NAME UNKNOWN', F.rye, L + 20, at(986, 1148, 1380) - up * 0.6, IW - 40, at(64, 78, 92) - up * 0.4, { color: ink, lo: 0.55, hi: 1.3 });
    const seen = f.top || (f.amounts ? null : f.main);
    const last = seen ? `Last seen ${f.weekday}, ${f.month} ${f.dayNum}, leaving the ${seen.name.toLowerCase()}` : `Last seen ${f.weekday}, ${f.month} ${f.dayNum}, leaving the gym`;
    line(g, last, F.garamondB, at(34, 38, 41), cx, at(1094, 1276, 1528) - up, { color: ink, align: 'center', max: IW - 40 });
    line(g, f.top ? `after ${f.top.weight} ${f.unitWord} went up ${f.top.reps === 1 ? 'once' : `${f.top.reps} times`}.` : `after ${f.sets} sets.`, F.garamondB, at(34, 38, 41), cx, at(1132, 1320, 1577) - up * 1.3, { color: ink, align: 'center', max: IW - 40 });
    block(g, 'REWARD: ONE REST DAY', F.cinzel, L + 40, at(1160, 1352, 1620) - up * 1.6, IW - 80, at(44, 50, 56), { color: k.red, lo: 0.6, hi: 1.3 });
    if (f.link) line(g, f.link, F.garamondB, at(34, 36, 40), cx, at(1212, 1450, 1734), { color: ink, align: 'center', max: 540 });
  }, { wear: 0.4, seed: 12 });
}

export const DESIGNS = [
  { id: 'fight', name: 'Fight Bill', category: 'Fight Bill', draw: fight, scenes: [], inks: [
    { id: 'red-navy', name: 'Red and navy', swatch: ['#c8321f', '#1d2a55'], paper: '#f1dfb2', a: '#cf3420', b: '#1b2750' },
    { id: 'black-red', name: 'Black and red', swatch: ['#1a1716', '#c8261c'], paper: '#efe4cb', a: '#cc281c', b: '#1b1817' },
    { id: 'yellow', name: 'Yellow stock', swatch: ['#f3c93b', '#17181c'], paper: '#f4cd45', a: '#c62d1d', b: '#17181c' },
    { id: 'green', name: 'Green and brown', swatch: ['#1f6b45', '#3a2418'], paper: '#efe2bd', a: '#1f7048', b: '#38231a' },
    { id: 'blue', name: 'Blue and orange', swatch: ['#e2611c', '#143d7a'], paper: '#f2e6c9', a: '#e2611c', b: '#143c78' },
    { id: 'pink', name: 'Pink stock', swatch: ['#f0a9b4', '#241a3a'], paper: '#f3b4bb', a: '#c21f4e', b: '#231a3c' },
    { id: 'violet', name: 'Violet and gold', swatch: ['#5a2a8c', '#d99a1c'], paper: '#f4e4b8', a: '#6a2f9c', b: '#2a1440' },
    { id: 'teal', name: 'Teal and maroon', swatch: ['#0f7a78', '#5a1526'], paper: '#f1e3c4', a: '#0f7f7c', b: '#551424' },
    { id: 'orange-stock', name: 'Orange stock', swatch: ['#f59a3c', '#1a1716'], paper: '#f6a34a', a: '#1f2f6b', b: '#1a1716' },
    { id: 'sky-stock', name: 'Sky stock', swatch: ['#a5d5e8', '#b3261c'], paper: '#aedaea', a: '#b8281c', b: '#17243f' },
    { id: 'mint-stock', name: 'Mint stock', swatch: ['#b5dfc0', '#22301f'], paper: '#bce3c6', a: '#cf3b1f', b: '#1e2c22' },
    { id: 'black', name: 'All black', swatch: ['#efe6d2', '#1b1817'], paper: '#efe6d2', a: '#1b1817', b: '#1b1817' } ] },
  { id: 'wrapped', name: 'Wrapped', category: 'Wrapped', draw: wrapped, scenes: [], inks: [
    { id: 'lime', name: 'Lime', swatch: ['#d4f53c', '#ff4fa3'], bg: '#d4f53c', bands: ['#d4f53c', '#ff4fa3'], ink: '#121212', pop: '#d4f53c', soft: '#b9b9b9' },
    { id: 'orange', name: 'Orange', swatch: ['#ff5a1f', '#ffd0ee'], bg: '#ff5a1f', bands: ['#ff5a1f', '#ffd0ee'], ink: '#1d0c2b', pop: '#ff8a5c', soft: '#c9b8d6' },
    { id: 'blue', name: 'Hevy blue', swatch: ['#1780ea', '#ffe24a'], bg: '#1780ea', bands: ['#1780ea', '#ffe24a'], ink: '#0c1524', pop: '#ffe24a', soft: '#a9bdd6' },
    { id: 'violet', name: 'Violet', swatch: ['#5b2be0', '#8dfcd0'], bg: '#5b2be0', bands: ['#5b2be0', '#8dfcd0'], ink: '#120a2b', pop: '#8dfcd0', soft: '#b7add9' },
    { id: 'red', name: 'Red', swatch: ['#f12b3c', '#ffd7c7'], bg: '#f12b3c', bands: ['#f12b3c', '#ffd7c7'], ink: '#200a10', pop: '#ff8b91', soft: '#d2b3b8' },
    { id: 'mono', name: 'Black and white', swatch: ['#ffffff', '#111111'], bg: '#fff', bands: ['#ffffff', '#111111'], ink: '#111111', pop: '#ffffff', soft: '#b5b5b5' },
    { id: 'gold', name: 'Gold', swatch: ['#ffc21a', '#1c2f6b'], bg: '#ffc21a', bands: ['#ffc21a', '#ffffff'], ink: '#101a3d', pop: '#ffc21a', soft: '#aeb7d6' },
    { id: 'pink', name: 'Pink', swatch: ['#ff8cc3', '#c9ff5a'], bg: '#ff8cc3', bands: ['#ff8cc3', '#c9ff5a'], ink: '#2a0a22', pop: '#ff9fce', soft: '#d3b2c8' },
    { id: 'teal', name: 'Teal', swatch: ['#00a99a', '#ffcf9a'], bg: '#00a99a', bands: ['#00a99a', '#ffcf9a'], ink: '#04211f', pop: '#46e6d5', soft: '#a5c9c5' },
    { id: 'sky', name: 'Sky', swatch: ['#8fd6ff', '#ff5b4a'], bg: '#8fd6ff', bands: ['#8fd6ff', '#ff7a68'], ink: '#0d1c2b', pop: '#8fd6ff', soft: '#adc2d1' },
    { id: 'forest', name: 'Forest', swatch: ['#137a45', '#f7f0c0'], bg: '#137a45', bands: ['#137a45', '#f2ea9e'], ink: '#071d11', pop: '#8be0a8', soft: '#aac4b3' },
    { id: 'magenta', name: 'Magenta', swatch: ['#d0107a', '#ffd23e'], bg: '#d0107a', bands: ['#d0107a', '#ffd23e'], ink: '#23061a', pop: '#ff7ac0', soft: '#d2aec4' } ] },
  { id: 'receipt', name: 'Receipt', category: 'Receipt', draw: receipt, scenes: ['crumple'], inks: [
    { id: 'blue', name: 'Blue floor', swatch: ['#f4f2ec', '#2f7fd8'], paper: '#f6f4ee', ink: '#23222a', fleck: '#3d8be0' },
    { id: 'red', name: 'Red floor', swatch: ['#f4f2ec', '#cf3b32'], paper: '#f6f4ee', ink: '#23222a', fleck: '#d2433a' },
    { id: 'grey', name: 'Grey floor', swatch: ['#f4f2ec', '#8d9096'], paper: '#f6f4ee', ink: '#23222a', fleck: '#a6a9b0' },
    { id: 'green', name: 'Green floor', swatch: ['#f4f2ec', '#3f9e57'], paper: '#f6f4ee', ink: '#23222a', fleck: '#46a861' },
    { id: 'yellow', name: 'Yellow copy', swatch: ['#f7e69a', '#23222a'], paper: '#f8e8a4', ink: '#26222a', fleck: '#8d9096' },
    { id: 'pink', name: 'Pink copy', swatch: ['#f6c3cc', '#23222a'], paper: '#f8cbd3', ink: '#2a2130', fleck: '#8d9096' },
    { id: 'violet-copy', name: 'Violet copy', swatch: ['#dccbf4', '#2a2140'], paper: '#dfd0f5', ink: '#281f3c', fleck: '#8350d2' },
    { id: 'orange-copy', name: 'Orange copy', swatch: ['#fbc78c', '#2a1f16'], paper: '#fbcd98', ink: '#2a1f16', fleck: '#f0822c' },
    { id: 'ink-red', name: 'Red ink', swatch: ['#f4f2ec', '#b3261c'], paper: '#f6f4ee', ink: '#a5241b', fleck: '#8d9096' },
    { id: 'ink-blue', name: 'Blue ink', swatch: ['#f4f2ec', '#1c3fa8'], paper: '#f6f4ee', ink: '#1c3a94', fleck: '#8d9096' },
    { id: 'blue-copy', name: 'Blue copy', swatch: ['#bfe0f2', '#23222a'], paper: '#c5e4f4', ink: '#1e2430', fleck: '#8d9096' },
    { id: 'green-copy', name: 'Green copy', swatch: ['#c9e8bd', '#23222a'], paper: '#cfebc4', ink: '#1f2a20', fleck: '#8d9096' } ] },
  { id: 'card', name: 'Rookie Card', category: 'Trading Card', draw: card, scenes: [], inks: [
    { id: 'blue', name: 'Blue', swatch: ['#123f9c', '#ffd23e'], felt: ['#39404a', '#101317'], label: '#c62026', team: ['#2456c9', '#0f2d73', '#ffd23e'] },
    { id: 'red', name: 'Red', swatch: ['#b3151f', '#ffffff'], felt: ['#2c4a3a', '#0c1712'], label: '#c62026', team: ['#d4252f', '#7d0d17', '#ffe9c9'] },
    { id: 'gold', name: 'Gold', swatch: ['#d6a228', '#1a1a1a'], felt: ['#3a3a3f', '#0e0e10'], label: '#b8860b', team: ['#e0a92b', '#191919', '#ffcf55'] },
    { id: 'green', name: 'Green', swatch: ['#0f6b3f', '#ffe14d'], felt: ['#454049', '#141217'], label: '#c62026', team: ['#159154', '#0b4227', '#ffe14d'] },
    { id: 'purple', name: 'Purple', swatch: ['#5b21a6', '#7df0ff'], felt: ['#2f3a4d', '#0c1119'], label: '#1f4fb8', team: ['#7a35d6', '#33106b', '#7df0ff'] },
    { id: 'silver', name: 'Silver', swatch: ['#c9ced6', '#111111'], felt: ['#5a2027', '#1a090c'], label: '#c62026', team: ['#c3c9d3', '#17181b', '#ffffff'] },
    { id: 'orange', name: 'Orange', swatch: ['#ee7a1c', '#13233f'], felt: ['#26344d', '#0b1220'], label: '#c62026', team: ['#f0831f', '#14264a', '#ffe2b0'] },
    { id: 'teal', name: 'Teal', swatch: ['#0c8f8a', '#ff7a5a'], felt: ['#3d3a44', '#121015'], label: '#c62026', team: ['#12a19b', '#063f44', '#ff9a7a'] },
    { id: 'pink', name: 'Pink', swatch: ['#ef4f9b', '#ffffff'], felt: ['#3a3550', '#110e1c'], label: '#1f4fb8', team: ['#f45fa7', '#8c1557', '#ffe6f2'] },
    { id: 'black', name: 'Black', swatch: ['#17181b', '#e0252f'], felt: ['#5b5f68', '#1d1f24'], label: '#c62026', team: ['#2b2d33', '#0c0d0f', '#ff4a52'] },
    { id: 'maroon', name: 'Maroon', swatch: ['#6b1226', '#f1c35a'], felt: ['#34423a', '#0f1512'], label: '#b8860b', team: ['#8c1a34', '#3d0814', '#f5cb68'] },
    { id: 'sky', name: 'Sky', swatch: ['#6fbdf2', '#0f2a5c'], felt: ['#4a3a30', '#17100c'], label: '#c62026', team: ['#74c2f5', '#14356f', '#ffffff'] } ] },
  { id: 'magazine', name: 'Magazine', category: 'Magazine', draw: magazine, scenes: [], inks: [
    { id: 'white', name: 'White studio', swatch: ['#eceef1', '#e01f2d'], bg: ['#ffffff', '#c6ccd4'], mast: '#e01f2d', ink: '#16181c', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(8,10,14,0.92)' },
    { id: 'red', name: 'Red studio', swatch: ['#d42a24', '#ffffff'], bg: ['#ef4a3d', '#a51512'], mast: '#ffffff', ink: '#ffffff', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(40,2,4,0.9)' },
    { id: 'yellow', name: 'Yellow studio', swatch: ['#ffd21f', '#111111'], bg: ['#ffe157', '#eab000'], mast: '#111111', ink: '#111111', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(12,9,0,0.92)' },
    { id: 'blue', name: 'Hevy blue studio', swatch: ['#1780ea', '#ffffff'], bg: ['#4aa5ff', '#0d56ad'], mast: '#ffffff', ink: '#ffffff', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(2,12,32,0.92)' },
    { id: 'slate', name: 'Dark studio', swatch: ['#2a2e35', '#ff5a1f'], bg: ['#5a626e', '#14161a'], mast: '#ff5a1f', ink: '#ffffff', pop: '#ff7a45', text: '#ffffff', floor: 'rgba(4,5,7,0.92)' },
    { id: 'mint', name: 'Mint studio', swatch: ['#9fe0c8', '#0f3b33'], bg: ['#c4f2e0', '#7cc4ab'], mast: '#0f3b33', ink: '#0f3b33', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(3,26,21,0.92)' },
    { id: 'pink', name: 'Pink studio', swatch: ['#ff9fc6', '#8c0f4a'], bg: ['#ffc0da', '#f0719f'], mast: '#8c0f4a', ink: '#4a0828', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(38,3,20,0.92)' },
    { id: 'orange', name: 'Orange studio', swatch: ['#ff7a1f', '#ffffff'], bg: ['#ff9d4a', '#d84f05'], mast: '#ffffff', ink: '#ffffff', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(36,12,0,0.92)' },
    { id: 'violet', name: 'Violet studio', swatch: ['#6a35d0', '#d8ff4a'], bg: ['#9a68f5', '#43189c'], mast: '#d8ff4a', ink: '#ffffff', pop: '#d8ff4a', text: '#ffffff', floor: 'rgba(12,3,34,0.92)' },
    { id: 'cream', name: 'Cream studio', swatch: ['#f0e2c4', '#1d3f8c'], bg: ['#f9efd9', '#d8c49a'], mast: '#1d3f8c', ink: '#1a2440', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(12,14,28,0.92)' },
    { id: 'green', name: 'Green studio', swatch: ['#1a8a52', '#ffe9a8'], bg: ['#3fb87a', '#0b5a33'], mast: '#ffe9a8', ink: '#ffffff', pop: '#ffe23d', text: '#ffffff', floor: 'rgba(2,22,12,0.92)' },
    { id: 'mono', name: 'Black and white', swatch: ['#ffffff', '#111111'], bg: ['#ffffff', '#bfc2c6'], mast: '#111111', ink: '#111111', pop: '#ffffff', text: '#ffffff', floor: 'rgba(8,8,9,0.94)' } ] },
  { id: 'newspaper', name: 'Front Page', category: 'Newspaper', draw: frontpage, scenes: [], inks: [
    { id: 'news', name: 'Newsprint', swatch: ['#e9e1cd', '#1c1a18'], paper: '#ece4d0', ink: '#1c1a18', spot: '#1c1a18' },
    { id: 'red', name: 'Red headline', swatch: ['#e9e1cd', '#bb1f1a'], paper: '#ece4d0', ink: '#1c1a18', spot: '#bb1f1a' },
    { id: 'pink', name: 'Pink sheet', swatch: ['#f6d3bd', '#2a1c1c'], paper: '#f7d6c1', ink: '#2a1d1b', spot: '#2a1d1b' },
    { id: 'blue', name: 'Blue ink', swatch: ['#eae6da', '#1c3563'], paper: '#ece8dc', ink: '#1b2f57', spot: '#1b2f57' },
    { id: 'green', name: 'Green sheet', swatch: ['#cfe0c4', '#1d2a1c'], paper: '#d3e2c8', ink: '#1c281b', spot: '#1c281b' },
    { id: 'white', name: 'Fresh print', swatch: ['#f6f5f1', '#1780ea'], paper: '#f5f4ef', ink: '#161616', spot: '#1263bd' },
    { id: 'yellow', name: 'Yellow sheet', swatch: ['#f3dd8c', '#1c1a18'], paper: '#f4e09a', ink: '#211c12', spot: '#211c12' },
    { id: 'sky', name: 'Sky sheet', swatch: ['#c5dcea', '#17243a'], paper: '#cbe0ec', ink: '#17243a', spot: '#17243a' },
    { id: 'violet', name: 'Violet ink', swatch: ['#ece6dc', '#4a2478'], paper: '#eee8de', ink: '#3b1f5e', spot: '#3b1f5e' },
    { id: 'orange', name: 'Orange headline', swatch: ['#ece4d0', '#d4560f'], paper: '#ece4d0', ink: '#1c1a18', spot: '#cc4f0c' },
    { id: 'emerald', name: 'Green headline', swatch: ['#ece4d0', '#0f6b3f'], paper: '#ece4d0', ink: '#1c1a18', spot: '#0f6b3f' },
    { id: 'brown', name: 'Old and brown', swatch: ['#d9c39a', '#3a2412'], paper: '#dcc7a0', ink: '#38230f', spot: '#38230f' } ] },
  { id: 'polaroid', name: 'Polaroid', category: 'Instant Film', draw: polaroid, scenes: ['polaroid'], inks: [
    { id: 'black', name: 'Black marker', swatch: ['#f3f1ea', '#1b1c22'], pen: '#1b1c22', sat: 1.02, warm: 0.7 },
    { id: 'blue', name: 'Blue marker', swatch: ['#f3f1ea', '#1c3fa8'], pen: '#1c3fa8', sat: 1.0, warm: 0.2 },
    { id: 'red', name: 'Red marker', swatch: ['#f3f1ea', '#c1272d'], pen: '#c1272d', sat: 1.08, warm: 1.1 },
    { id: 'bw', name: 'Black and white', swatch: ['#8b8b8b', '#1b1c22'], pen: '#1b1c22', sat: 0, warm: 0, bw: true },
    { id: 'faded', name: 'Faded', swatch: ['#d9b48a', '#3d2b4f'], pen: '#3d2b4f', sat: 0.72, warm: 1.7 },
    { id: 'green', name: 'Green marker', swatch: ['#f3f1ea', '#1d6b3c'], pen: '#1d6b3c', sat: 1.02, warm: 0.4 },
    { id: 'violet', name: 'Violet marker', swatch: ['#f3f1ea', '#6a2fb0'], pen: '#6a2fb0', sat: 1.0, warm: 0.3 },
    { id: 'orange', name: 'Orange marker', swatch: ['#f3f1ea', '#dd6a12'], pen: '#d4620e', sat: 1.12, warm: 1.0 },
    { id: 'pink', name: 'Pink marker', swatch: ['#f3f1ea', '#e0317f'], pen: '#d92a78', sat: 1.08, warm: 0.6 },
    { id: 'teal', name: 'Teal marker', swatch: ['#f3f1ea', '#0c8480'], pen: '#0c7a76', sat: 0.98, warm: -0.3 },
    { id: 'cold', name: 'Cold film', swatch: ['#8fb2d0', '#17243f'], pen: '#17243f', sat: 0.8, warm: -1.3 },
    { id: 'bw-red', name: 'Black and white, red pen', swatch: ['#8b8b8b', '#c1272d'], pen: '#c1272d', sat: 0, warm: 0, bw: true } ] },
  { id: 'vhs', name: 'Workout Tape', category: 'Home Video', draw: vhs, scenes: ['scuffs'], inks: [
    { id: 'sunset', name: 'Sunset', swatch: ['#ff3f8e', '#ffb02e'], sky: ['#1d0d4a', '#7a1a86', '#ff5a7a'], sun: ['#ffd23e', '#ff3f8e'], floor: '#160838', grid: '#35e0ff', chrome: ['#8fb8ff', '#2a1a6e', '#ff9ad0'], edge: '#d3127a' },
    { id: 'aqua', name: 'Aqua', swatch: ['#13c7c0', '#ff6a3d'], sky: ['#05324a', '#0c8f9b', '#8ff0d8'], sun: ['#fff27a', '#ff6a3d'], floor: '#042736', grid: '#ff7ab0', chrome: ['#9ff0ff', '#08485c', '#c4ffe9'], edge: '#e2471f' },
    { id: 'miami', name: 'Miami', swatch: ['#ff9ad5', '#36c5f0'], sky: ['#2b8fe0', '#8fd0ff', '#ffd1ea'], sun: ['#ffffff', '#ff8cc8'], floor: '#0f3f86', grid: '#ff8cc8', chrome: ['#ffb8e0', '#1c4fa8', '#a8e4ff'], edge: '#123f96' },
    { id: 'heat', name: 'Heat', swatch: ['#e0261c', '#ffd23e'], sky: ['#2a0508', '#a3140f', '#ff7a1f'], sun: ['#fff08a', '#ff5a1f'], floor: '#240406', grid: '#ffb02e', chrome: ['#ffd98a', '#6e0d0a', '#ffb07a'], edge: '#7d0a0a' },
    { id: 'neon', name: 'Neon green', swatch: ['#3cff8f', '#5b21a6'], sky: ['#0b0820', '#3a1786', '#8a3cff'], sun: ['#d6ff4a', '#1fdc7a'], floor: '#080516', grid: '#3cff8f', chrome: ['#c9ff9a', '#1b4a2f', '#e9ffd0'], edge: '#5a12c9' },
    { id: 'chrome', name: 'Silver', swatch: ['#c9d2de', '#2b6cff'], sky: ['#0d1522', '#38506e', '#c9d8ea'], sun: ['#ffffff', '#8fb0d8'], floor: '#0a1018', grid: '#59a0ff', chrome: ['#b8c8dc', '#1e2f48', '#dbe6f4'], edge: '#1c4fc4' },
    { id: 'gold', name: 'Gold', swatch: ['#ffc83a', '#5a3208'], sky: ['#1c1004', '#7a4a0a', '#ffb52e'], sun: ['#fff3b0', '#ff9a1f'], floor: '#1a0f03', grid: '#ffd84a', chrome: ['#ffe9a8', '#6b430c', '#ffd98a'], edge: '#8a5a08' },
    { id: 'ice', name: 'Ice', swatch: ['#bfefff', '#2a5fa8'], sky: ['#0a2140', '#3f86c4', '#d4f4ff'], sun: ['#ffffff', '#a8e4ff'], floor: '#0a1c36', grid: '#c4f2ff', chrome: ['#d8f4ff', '#22508c', '#ffffff'], edge: '#1d5fae' },
    { id: 'jungle', name: 'Jungle', swatch: ['#1f9a55', '#ffd23e'], sky: ['#04210f', '#0f6b3a', '#a8e05a'], sun: ['#fff27a', '#ff9a2e'], floor: '#041a0d', grid: '#ffd23e', chrome: ['#d6f7a0', '#0f4a28', '#f4ffb8'], edge: '#0f6b38' },
    { id: 'grape', name: 'Grape', swatch: ['#8a3cff', '#ff8ad0'], sky: ['#160530', '#5a1bb0', '#d06aff'], sun: ['#ffd0f0', '#ff5ab8'], floor: '#12042a', grid: '#ff8ad0', chrome: ['#e2c0ff', '#3f128a', '#ffb8e8'], edge: '#6a1fc8' },
    { id: 'cherry', name: 'Cherry', swatch: ['#c4123a', '#ffd9e2'], sky: ['#26030f', '#9c0f34', '#ff8aa4'], sun: ['#ffffff', '#ff6a8a'], floor: '#1f020c', grid: '#ffb0c4', chrome: ['#ffd9e2', '#6b0a26', '#ffc0cf'], edge: '#a80f34' },
    { id: 'midnight', name: 'Midnight', swatch: ['#142c6e', '#ffd45c'], sky: ['#050a1e', '#12286a', '#4a78d8'], sun: ['#fff6cf', '#ffd45c'], floor: '#040818', grid: '#7fb4ff', chrome: ['#bcd4ff', '#142c6e', '#ffe9a8'], edge: '#183a94' } ] },
  { id: 'flyer', name: 'Gig Flyer', category: 'Gig Flyer', draw: flyer, scenes: ['flyer-blank'], inks: [
    { id: 'pink', name: 'Hot pink paper', swatch: ['#ff7fb6', '#141311'], paper: '#ff86ba' },
    { id: 'yellow', name: 'Yellow paper', swatch: ['#ffe03a', '#141311'], paper: '#ffe03a' },
    { id: 'green', name: 'Green paper', swatch: ['#7fe36a', '#141311'], paper: '#8aea72' },
    { id: 'white', name: 'White paper', swatch: ['#f2efe6', '#141311'], paper: '#ffffff' },
    { id: 'orange', name: 'Orange paper', swatch: ['#ff9a3d', '#141311'], paper: '#ffa04a' },
    { id: 'blue', name: 'Blue paper', swatch: ['#7cc7ff', '#141311'], paper: '#86ccff' },
    { id: 'red', name: 'Red paper', swatch: ['#ff6a5a', '#141311'], paper: '#ff7565' },
    { id: 'violet', name: 'Violet paper', swatch: ['#c39aff', '#141311'], paper: '#c9a3ff' },
    { id: 'teal', name: 'Teal paper', swatch: ['#5fd9cc', '#141311'], paper: '#6be0d3' },
    { id: 'kraft', name: 'Brown paper', swatch: ['#cda878', '#141311'], paper: '#d2ae80' },
    { id: 'grey', name: 'Grey paper', swatch: ['#c2c5c9', '#141311'], paper: '#c8cbcf' },
    { id: 'lime', name: 'Lime paper', swatch: ['#d8f53c', '#141311'], paper: '#dcf74a' } ] },
  { id: 'wanted', name: 'Wanted', category: 'Wanted', draw: wanted, scenes: ['wanted'], inks: [
    { id: 'brown', name: 'Brown and red', swatch: ['#2c1c10', '#9c1f14'], ink: '#2a1a0f', red: '#98200f' },
    { id: 'black', name: 'All black', swatch: ['#1b1612', '#1b1612'], ink: '#1b1612', red: '#1b1612' },
    { id: 'blue', name: 'Blue black', swatch: ['#1d2a44', '#9c1f14'], ink: '#1b2740', red: '#93210f' },
    { id: 'green', name: 'Green', swatch: ['#1f3a26', '#1f3a26'], ink: '#1c3522', red: '#1c3522' },
    { id: 'oxblood', name: 'Oxblood', swatch: ['#5a1414', '#5a1414'], ink: '#541312', red: '#541312' },
    { id: 'purple', name: 'Violet', swatch: ['#33204a', '#9c1f14'], ink: '#301e46', red: '#93210f' },
    { id: 'black-red', name: 'Black and red', swatch: ['#1b1612', '#b3201a'], ink: '#1b1612', red: '#ab1d17' },
    { id: 'teal', name: 'Teal', swatch: ['#12403f', '#12403f'], ink: '#113d3c', red: '#113d3c' },
    { id: 'rust', name: 'Rust', swatch: ['#8a3a12', '#8a3a12'], ink: '#7a3310', red: '#7a3310' },
    { id: 'navy-gold', name: 'Navy and rust', swatch: ['#16264c', '#a8520f'], ink: '#16264c', red: '#9c4a0c' },
    { id: 'green-red', name: 'Green and red', swatch: ['#1f3a26', '#a3241a'], ink: '#1c3522', red: '#98200f' },
    { id: 'plum', name: 'Plum', swatch: ['#4a1638', '#4a1638'], ink: '#451434', red: '#451434' } ] },
];
