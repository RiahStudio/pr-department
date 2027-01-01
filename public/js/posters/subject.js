// Lifts the person out of a gym photo, on the phone itself. Nothing is uploaded.
import { sheet } from './kit.js';

let worker = null, jobs = 0;
const waiting = new Map();
function cutter() {
  if (!worker) {
    worker = new Worker(new URL('../cut/people.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); };
    worker.onerror = () => { for (const done of waiting.values()) done({ none: true }); waiting.clear(); worker = null; };
  }
  return worker;
}

/** img: anything drawable with a size. Returns { photo, box, cut, rough }. cut is null when nobody was found. */
export async function makeSubject(img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.min(1, 1500 / Math.max(iw, ih));
  const photo = sheet(iw * k, ih * k), g = photo.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, photo.width, photo.height);
  const w = photo.width, h = photo.height, px = g.getImageData(0, 0, w, h);
  const id = ++jobs;
  const r = await new Promise((done) => {
    waiting.set(id, done);
    setTimeout(() => { if (waiting.delete(id)) done({ none: true }); }, 25000);
    try { cutter().postMessage({ id, buf: px.data.slice().buffer, w, h, face: null, head: null }); } catch { waiting.delete(id); done({ none: true }); }
  });
  if (!r.alpha) return { photo, box: null, cut: null, rough: false, note: r.error || null };

  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = r.alpha[y * w + x];
      px.data[(y * w + x) * 4 + 3] = a;
      if (a > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 - x0 < 20 || y1 - y0 < 20) return { photo, box: null, cut: null, rough: false };
  const full = sheet(w, h);
  full.getContext('2d').putImageData(px, 0, 0);
  const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  const cut = sheet(box.w, box.h);
  cut.getContext('2d').drawImage(full, -box.x, -box.y);
  // how much of the bottom is uneven (a mirror edge, a bench), measured under the body
  const near = box.y + Math.floor(box.h * 0.87), ends = [];
  for (let x = x0; x <= x1; x++) {
    if (r.alpha[near * w + x] < 128) continue;
    let y = near;
    while (y + 1 <= y1 && r.alpha[(y + 1) * w + x] > 90) y++;
    ends.push(y);
  }
  ends.sort((a, b) => a - b);
  const ragged = ends.length ? Math.min(box.h > box.w * 2.3 ? 0.02 : 0.09, (y1 - ends[Math.floor(ends.length * 0.06)]) / box.h) : 0;
  return { photo, box, cut, ragged, rough: Boolean(r.rough) };
}

/** The stand-in lifter, already cut out, so the first poster shows up right away. */
export async function demoSubject() {
  const read = async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; };
  const [photo, cut, meta] = await Promise.all([read('/demo/photo.jpg'), read('/demo/cut.webp'), fetch('/demo/lifter.json').then((r) => r.json())]);
  return { photo, cut, box: meta.box, ragged: meta.ragged, rough: false };
}
