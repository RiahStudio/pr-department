// One way to print a poster: in a worker where the browser allows it, on the page where it doesn't.
import { loadType, printPoster, ready } from './poster-catalog.js';
import { sheet } from './posters/kit.js';

const jpeg = (c, quality) => (c.convertToBlob ? c.convertToBlob({ type: 'image/jpeg', quality }) : new Promise((done) => c.toBlob(done, 'image/jpeg', quality)));

/** Returns the finished file and a small picture of it for the list. */
export async function runPrint({ layoutId, inkId, workout, options }, subject) {
  await ready(layoutId);
  const c = printPoster(layoutId, inkId, workout, subject, options);
  const t = sheet(240, Math.round((240 * c.height) / c.width)), g = t.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, t.width, t.height);
  const [blob, thumb] = await Promise.all([jpeg(c, 0.93), jpeg(t, 0.82)]);
  return { blob, thumb };
}

function onPage() {
  let S = null;
  return { subject: async (s) => { S = s; await loadType(); }, print: (job) => runPrint(job, S) };
}

async function inWorker() {
  const w = new Worker(new URL('./press.worker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let n = 0;
  const ask = (type, body = {}, transfer = []) => new Promise((done, fail) => { waiting.set(++n, { done, fail }); w.postMessage({ id: n, type, ...body }, transfer); });
  w.onmessage = ({ data }) => { const p = waiting.get(data.id); waiting.delete(data.id); if (data.ok) p?.done(data.out); else p?.fail(new Error(data.error)); };
  w.onerror = () => { for (const p of waiting.values()) p.fail(new Error('press stopped')); waiting.clear(); };
  try { await ask('open'); } catch (err) { w.terminate(); throw err; }
  return {
    subject: async (s) => {
      const [photo, cut, outline] = await Promise.all([s.photo, s.cut, s.outline].map((c) => (c ? createImageBitmap(c) : null)));
      await ask('subject', { subject: { photo, cut, outline, box: s.box, ragged: s.ragged || 0 } }, [photo, cut, outline].filter(Boolean));
    },
    print: (job) => ask('print', job),
  };
}

export async function openPress() {
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && !new URLSearchParams(location.search).has('onpage')) {
    try { return { ...(await inWorker()), where: 'worker' }; } catch (err) { console.warn('Printing on the page instead:', err.message); }
  }
  return { ...onPage(), where: 'page' };
}
