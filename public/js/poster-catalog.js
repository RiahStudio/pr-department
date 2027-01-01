// The sixty posters, their colour sets, and one function that prints any of them.
import { W, H, setH, FONT_LOADS, sheet, loadScene, forgetTypeSizes } from './posters/kit.js';
import { DESIGNS as FIRST } from './posters/designs.js';
import PRINTS from './posters/set-print.js';
import MUSIC from './posters/set-music.js';
import PAPERS from './posters/set-papers.js';
import PACKS from './posters/set-packs.js';
import SCREENS from './posters/set-screens.js';
import ART from './posters/set-art.js';
import { SHAPES } from './posters/sites.js';
import { facts } from './posters/words.js';

// The shirt and the paperback open the show, then the first ten, then everything else mixed up so two of a kind never sit side by side.
const ORDER = `tour pulp fight wrapped receipt card magazine newspaper polaroid vhs flyer wanted
  boarding cereal movie neon album comic tarot stamp action blueprint mugshot game banknote travel cassette glass battle postcard heat calendar
  logbook crate stitch passport news toy ticket museum silkscreen seed scoreboard chalk creature facts security booth marquee departures
  playing manga terminal swiss contact campaign subway circus agitprop dictionary`.split(/\s+/);
const DESIGNS = [...FIRST, ...PRINTS, ...MUSIC, ...PAPERS, ...PACKS, ...SCREENS, ...ART].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
export const LAYOUTS = DESIGNS;
export const STYLES_CATALOG = DESIGNS.flatMap((d) =>
  d.inks.map((ink) => ({ id: `${d.id}--${ink.id}`, name: `${d.name}, ${ink.name}`, category: d.category, layoutId: d.id, inkId: ink.id }))
);

/** Everything a poster needs before it can print: its typefaces and its photographed scene. */
let fonts = null;
export function loadType() {
  const shelf = globalThis.document?.fonts ?? self.fonts;
  fonts ??= Promise.all(FONT_LOADS.map((f) => shelf.load(f).catch(() => null))).then(forgetTypeSizes);
  return fonts;
}
export async function ready(layoutId) {
  const d = DESIGNS.find((x) => x.id === layoutId) || DESIGNS[0];
  await Promise.all([loadType(), ...d.scenes.map(loadScene)]);
}

/** subject: { photo, box, cut }. shape is one of SHAPES; the poster is laid out to fill it. */
export function printPoster(layoutId, inkId, workout, subject, { units = 'kg', shape = 'post', show = {} } = {}) {
  const d = DESIGNS.find((x) => x.id === layoutId) || DESIGNS[0];
  const ink = d.inks.find((i) => i.id === inkId) || d.inks[0];
  const f = facts(workout, units, show);
  f.titled = /\bf\.(star|who)/.test(String(d.draw)); // the name is already on it, so the small print needn't say it again
  setH((SHAPES[shape] || SHAPES.post).h);
  try {
    const c = sheet(W, H);
    d.draw(c.getContext('2d', { willReadFrequently: true }), subject, f, ink);
    return c;
  } finally { setH(SHAPES.post.h); }
}
