// Prints posters off the main thread, so swiping never stutters while ink dries.
import { loadType } from './poster-catalog.js';
import { runPrint } from './press.js';

let S = null;

/** Workers can't see the page's stylesheet, so read the same @font-face list from it. */
async function shelve() {
  const at = new URL('../styles/tokens.css', import.meta.url);
  const css = await (await fetch(at)).text();
  for (const [, body] of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const get = (k) => body.match(new RegExp(`${k}\\s*:\\s*([^;]+);`))?.[1].trim();
    const src = get('src')?.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
    if (!src) continue;
    const range = get('unicode-range');
    self.fonts.add(new FontFace(get('font-family').replace(/["']/g, ''), `url(${new URL(src, at)})`, {
      weight: get('font-weight') || '400', style: get('font-style') || 'normal', ...(range ? { unicodeRange: range } : {}),
    }));
  }
  await loadType();
  if (![...self.fonts].some((f) => /Anton/.test(f.family) && f.status === 'loaded')) throw new Error('type did not load');
}

const jobs = {
  open: shelve,
  subject: async ({ subject }) => { S = subject; },
  print: (job) => runPrint(job, S),
};
self.onmessage = async ({ data }) => {
  try { self.postMessage({ id: data.id, ok: true, out: await jobs[data.type](data) }); }
  catch (err) { self.postMessage({ id: data.id, ok: false, error: String(err?.stack || err) }); }
};
