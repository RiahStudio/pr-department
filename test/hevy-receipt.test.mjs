import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import test from 'node:test';
import { createHevyClient } from '../server/hevy-client.mjs';
import { createReceiptServer } from '../server/index.mjs';
import { createSampleHevyWorkouts } from '../server/sample-workouts.mjs';
import { buildRealWorkoutSummaries } from '../server/workout-stats.mjs';
import { facts, story } from '../public/js/posters/words.js';
import { SHAPES, SITES } from '../public/js/posters/sites.js';
import { loadOwnerWorkouts } from '../server/owner-workouts.mjs';

// the drawing code measures type as it loads, so give it a stand-in canvas
globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { measureText: () => ({ width: 1 }) }; } };
const { LAYOUTS, STYLES_CATALOG, printPoster } = await import('../public/js/poster-catalog.js');
const kit = await import('../public/js/posters/kit.js');

test('sixty posters, twelve colorways each, all with their own names', () => {
  assert.equal(LAYOUTS.length, 60);
  assert.deepEqual(LAYOUTS.slice(0, 4).map((l) => l.id), ['tour', 'pulp', 'fight', 'wrapped']);
  assert.equal(new Set(LAYOUTS.map((l) => l.name)).size, 60);
  assert.equal(new Set(STYLES_CATALOG.map((s) => s.id)).size, 720);
  for (const l of LAYOUTS) {
    assert.equal(typeof l.draw, 'function');
    assert.equal(new Set(l.inks.map((k) => k.name)).size, 12, l.id);
    assert.ok(l.inks.every((k) => k.name && k.swatch.length === 2), l.id);
    for (const s of l.scenes) assert.ok(fs.existsSync(new URL(`../public/templates/${s}.jpg`, import.meta.url)), s);
    assert.ok(fs.existsSync(new URL(`../public/thumbs/${l.id}.jpg`, import.meta.url)), l.id);
  }
});

test('posters print the numbers in the log, in kilos or pounds, and never invent a record', () => {
  const [wk] = buildRealWorkoutSummaries([{ id: 'a', title: '1 · Upper A · 2026-12-28', start_time: '2026-12-28T10:00:00Z', end_time: '2026-12-28T11:00:00Z', exercises: [
    { title: 'Bench Press (Barbell)', exercise_template_id: 'B', sets: [{ type: 'warmup', weight_kg: 40, reps: 10 }, { type: 'normal', weight_kg: 100, reps: 5 }] },
    { title: 'Pull Up', exercise_template_id: 'P', sets: [{ type: 'normal', reps: 12 }] },
  ] }], 'someone', { wholeHistory: false });
  const kg = facts(wk, 'kg'), lb = facts(wk, 'lb');
  assert.equal(kg.title, 'Upper A');
  assert.equal(kg.total, '500');
  assert.equal(lb.total, '1,102');
  assert.equal(kg.main.detail, '100 KG × 5');
  assert.equal(lb.main.load, '220 LB');
  assert.equal(kg.lifts[1].load, '12 REPS');
  assert.equal(kg.prs, 0);
  assert.match(story(kg).join(' '), /picked up 500 kilograms/);
});

test('username, link and weights each come off the poster completely when switched off', () => {
  const [wk] = buildRealWorkoutSummaries([{ id: 'a', title: 'Upper A', start_time: '2026-12-28T10:00:00Z', end_time: '2026-12-28T11:00:00Z', exercises: [
    { title: 'Bench Press (Barbell)', exercise_template_id: 'B', sets: [{ type: 'normal', weight_kg: 137.5, reps: 7 }] },
    { title: 'Pull Up', exercise_template_id: 'P', sets: [{ type: 'normal', reps: 19 }, { type: 'normal', reps: 17 }] },
  ] }], 'some_one', { wholeHistory: false });
  const on = facts(wk, 'kg', { link: 'https://www.hevy.com/user/some_one/' });
  assert.equal(on.star, 'SOME ONE');
  assert.equal(on.link, 'hevy.com/user/some_one');
  const off = facts(wk, 'kg', { name: false, amounts: false });
  assert.equal(off.star, 'UPPER A');
  assert.equal(off.link, '');
  assert.equal(off.top, null);
  assert.deepEqual(off.lifts.map((l) => l.load), ['1 SET', '2 SETS']);
  assert.equal(`${off.total} ${off.unit}`, '3 SETS');
  assert.doesNotMatch(story(off).join(' '), /some|137|963|\b7\b|19|kilo/i);
});

test('a run with no weights and no reps counts how far it went, and one of anything is never plural', () => {
  const day = (exercises) => facts(buildRealWorkoutSummaries([{ id: 'a', title: 'Run', start_time: '2026-09-10T10:00:00Z', end_time: '2026-09-10T10:28:00Z', exercises }], 'someone', { wholeHistory: false })[0]);
  const run = day([{ title: 'Stretching', sets: [{ duration_seconds: 509 }] }, { title: 'Treadmill', sets: [{ distance_meters: 1770, duration_seconds: 1200 }] }]);
  assert.deepEqual([run.total, run.unitLong, run.also, run.main.name], ['1.8', 'KM', '2 SETS', 'Treadmill']);
  assert.match(story(run)[0], /walked past every weight/);
  const one = day([{ title: 'Pull Up', sets: [{ reps: 1 }] }]);
  assert.deepEqual([one.total, one.unitLong, one.also], ['1', 'REP', '1 SET']);
});

test('a missing private workout file falls back to the sample log', () => {
  assert.equal(loadOwnerWorkouts('no-such-file.json'), null);
});

test('buildRealWorkoutSummaries computes exact tonnage, excludes warmups, and detects genuine PRs only', () => {
  const raw = [
    {
      id: 'w_old',
      title: 'Push',
      start_time: '2026-12-20T10:00:00Z',
      end_time: '2026-12-20T11:00:00Z',
      exercises: [
        {
          title: 'Bench Press (Barbell)',
          exercise_template_id: 'BENCH',
          sets: [
            { type: 'warmup', weight_kg: 40, reps: 10 },
            { type: 'normal', weight_kg: 80, reps: 8 },
            { type: 'normal', weight_kg: 80, reps: 8 },
          ],
        },
      ],
    },
    {
      id: 'w_new',
      title: 'Push',
      start_time: '2026-12-28T10:00:00Z',
      end_time: '2026-12-28T11:15:00Z',
      exercises: [
        {
          title: 'Bench Press (Barbell)',
          exercise_template_id: 'BENCH',
          sets: [
            { type: 'warmup', weight_kg: 40, reps: 10 },
            { type: 'normal', weight_kg: 85, reps: 8 },
            { type: 'normal', weight_kg: 85, reps: 8 },
          ],
        },
      ],
    },
  ];

  const summaries = buildRealWorkoutSummaries(raw, 'real_lifter');
  assert.equal(summaries[0].id, 'w_new');
  assert.equal(summaries[0].volumeKg, 85 * 8 * 2); // 1360, excluding 40x10 warmup
  assert.equal(summaries[0].duration, '1h 15m');
  assert.equal(summaries[0].prs, 1);
  assert.equal(summaries[0].exercises[0].bestWeightKg, 85);
  assert.equal(summaries[0].exercises[0].pr, true);

  // Older baseline has 0 prior workouts so 0 PRs
  assert.equal(summaries[1].id, 'w_old');
  assert.equal(summaries[1].prs, 0);
});

function startMockHevy({ pages = 1, expiresIn = 3600 } = {}) {
  const uploads = [], seen = { renewals: 0, pages: 0, revoked: false };
  const workouts = createSampleHevyWorkouts();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const buf = Buffer.concat(chunks);
    const json = (s, d) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };

    if (req.method === 'POST' && url.pathname === '/api/token') {
      const form = new URLSearchParams(buf.toString('utf8'));
      if (form.get('code') === 'ok_code' && form.get('client_secret') === 'sec') {
        return json(200, {
          access_token: 'tok_live_123',
          refresh_token: 'ref_123',
          token_type: 'Bearer',
          expires_in: expiresIn,
          user_id: 'u1',
          username: 'real_hevy_user',
        });
      }
      if (form.get('grant_type') === 'refresh_token' && form.get('refresh_token') === `ref_123${'+'.repeat(seen.renewals)}`) {
        seen.renewals += 1; // each refresh token works once
        return json(200, { access_token: 'tok_live_123', refresh_token: `ref_123${'+'.repeat(seen.renewals)}`, token_type: 'Bearer', expires_in: 3600 });
      }
      return json(400, { error: 'invalid_grant' });
    }

    const authed = !seen.revoked && req.headers.authorization === 'Bearer tok_live_123';
    if (!authed) return json(401, { error: 'Unauthorized' });

    if (req.method === 'GET' && url.pathname === '/v1/workouts') {
      seen.pages += 1;
      return json(200, { page: 1, page_count: pages, workouts: url.searchParams.get('page') === '1' ? workouts : [] });
    }
    const imgMatch = url.pathname.match(/^\/v1\/workouts\/([^/]+)\/images$/);
    if (req.method === 'POST' && imgMatch) {
      uploads.push({
        workoutId: imgMatch[1],
        contentType: req.headers['content-type'],
        bytes: buf.length,
        headHex: buf.subarray(0, 4).toString('hex'),
      });
      return json(201, { id: 'img_1', url: 'https://cdn.hevy.test/img_1.jpg' });
    }
    return json(404, { error: 'Not found' });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        uploads,
        seen,
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test('End-to-end: Hevy OAuth, real workout load, CSRF guard, and raw binary POST /v1/workouts/{id}/images upload', async () => {
  const mock = await startMockHevy();
  const app = createReceiptServer({
    host: '127.0.0.1',
    port: 0,
    ownerFile: '', publicBaseUrl: '', hevyRedirectUri: '',
    hevyClientId: 'cid',
    hevyClientSecret: 'sec',
    hevyApiBaseUrl: mock.url,
    hevyOAuthBaseUrl: mock.url,
    sessionSecret: 'test-secret-abcdef1234567890',
  });
  const { url: base } = await app.start();

  try {
    let cookie = '';
    const sRes = await fetch(`${base}/api/session`);
    cookie = (sRes.headers.get('set-cookie') || '').split(';')[0];
    const s0 = await sRes.json();
    assert.equal(s0.connected, false);
    assert.ok(s0.workouts.length >= 2);

    // CSRF block
    const badCsrf = await fetch(`${base}/api/disconnect`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(badCsrf.status, 403);

    // OAuth flow
    const startRes = await fetch(`${base}/auth/hevy/start`, { headers: { Cookie: cookie }, redirect: 'manual' });
    const loc = new URL(startRes.headers.get('location'));
    assert.equal(loc.pathname, '/oauth/authorize');
    assert.equal(loc.searchParams.get('redirect_uri'), `${base}/auth/hevy/callback`);
    const st = loc.searchParams.get('state');

    const cbRes = await fetch(`${base}/auth/hevy/callback?code=ok_code&state=${encodeURIComponent(st)}`, {
      headers: { Cookie: cookie },
      redirect: 'manual',
    });
    assert.equal(cbRes.status, 302);
    assert.equal(cbRes.headers.get('location'), '/?connected=oauth');

    const liveSess = await (await fetch(`${base}/api/session`, { headers: { Cookie: cookie } })).json();
    assert.equal(liveSess.connected, true);
    assert.equal(liveSess.user.username, 'real_hevy_user');

    // Upload rendered JPEG directly to Hevy workout (`POST /v1/workouts/{id}/images`)
    const fakeJpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(240, 0x42)]);
    const dataUrl = `data:image/jpeg;base64,${fakeJpeg.toString('base64')}`;
    const wid = liveSess.workouts[0].id;

    const postRes = await fetch(`${base}/api/workouts/${encodeURIComponent(wid)}/post-image`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-HevyReceipt-Req': '1' },
      body: JSON.stringify({ imageDataUrl: dataUrl, styleName: 'Bodega Gym Receipt' }),
    });
    assert.equal(postRes.status, 200);
    const posted = await postRes.json();
    assert.equal(posted.ok, true);
    assert.equal(mock.uploads.length, 1);
    assert.equal(mock.uploads[0].workoutId, wid);
    assert.equal(mock.uploads[0].contentType, 'image/jpeg');
    assert.equal(mock.uploads[0].bytes, fakeJpeg.length);
    assert.equal(mock.uploads[0].headHex, 'ffd8ffe0');

    // Signing out forgets everything
    const out = await (await fetch(`${base}/api/disconnect`, { method: 'POST', headers: { Cookie: cookie, 'X-HevyReceipt-Req': '1' } })).json();
    assert.equal(out.connected, false);
    assert.notEqual(out.user.username, 'real_hevy_user');

    // Unknown API routes return 404 without creating a session cookie, HEAD / works cleanly, and forged image bytes are rejected
    const miss = await fetch(`${base}/api/does-not-exist`);
    assert.equal(miss.status, 404);
    assert.equal(miss.headers.get('set-cookie'), null);
    const head = await fetch(`${base}/`, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
  } finally {
    await app.stop();
    await mock.close();
  }
});

test('upload rejects bytes that do not match the declared image format', async () => {
  const mock = await startMockHevy(), { app, call } = await signedIn(mock);
  try {
    const sess = await (await call('GET', '/api/session')).json();
    const wid = sess.workouts[0].id;
    const bogus = Buffer.alloc(240, 0x41).toString('base64');
    const appAddr = app.server.address();
    const base = `http://127.0.0.1:${appAddr.port}`;
    const start = await fetch(`${base}/auth/hevy/start`, { redirect: 'manual' });
    const cookie = start.headers.get('set-cookie').split(';')[0];
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    await fetch(`${base}/auth/hevy/callback?code=ok_code&state=${state}`, { headers: { Cookie: cookie }, redirect: 'manual' });
    const bad = await fetch(`${base}/api/workouts/${encodeURIComponent(wid)}/post-image`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-HevyReceipt-Req': '1' },
      body: JSON.stringify({ imageDataUrl: `data:image/jpeg;base64,${bogus}` }),
    });
    assert.equal(bad.status, 400);
    assert.equal(mock.uploads.length, 0);
  } finally { await app.stop(); await mock.close(); }
});

async function signedIn(mock) {
  const app = createReceiptServer({ host: '127.0.0.1', port: 0, ownerFile: '', publicBaseUrl: '', hevyRedirectUri: '', hevyClientId: 'cid', hevyClientSecret: 'sec', hevyApiBaseUrl: mock.url, hevyOAuthBaseUrl: mock.url, sessionSecret: 'test-secret-signed-in-12345' });
  const { url: base } = await app.start();
  const start = await fetch(`${base}/auth/hevy/start`, { redirect: 'manual' });
  const headers = { Cookie: start.headers.get('set-cookie').split(';')[0], 'X-HevyReceipt-Req': '1' };
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const back = await fetch(`${base}/auth/hevy/callback?code=ok_code&state=${state}`, { headers, redirect: 'manual' });
  return { app, back, call: (method, path) => fetch(base + path, { method, headers }) };
}

test('an expired sign-in is renewed once, even when two requests arrive together', async () => {
  const mock = await startMockHevy({ expiresIn: 1 }), { app, back, call } = await signedIn(mock);
  try {
    assert.equal(back.headers.get('location'), '/?connected=oauth');
    const both = await Promise.all([call('POST', '/api/workouts/refresh'), call('POST', '/api/workouts/refresh')]);
    assert.deepEqual(both.map((r) => r.status), [200, 200]);
    assert.equal(mock.seen.renewals, 1);
  } finally { await app.stop(); await mock.close(); }
});

test('when access is cut off in Hevy, the lifter is signed out here and their workouts are gone', async () => {
  const mock = await startMockHevy(), { app, call } = await signedIn(mock);
  try {
    mock.seen.revoked = true;
    const res = await call('POST', '/api/workouts/refresh'), body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.session.connected, false);
    assert.notEqual(body.session.user.username, 'real_hevy_user');
    assert.equal((await (await call('GET', '/api/session')).json()).connected, false);
  } finally { await app.stop(); await mock.close(); }
});

test('a history longer than we read never claims a record', async () => {
  for (const [pages, reads, complete] of [[1, 1, true], [6, 6, true], [60, 60, true], [61, 60, false]]) {
    const mock = await startMockHevy({ pages });
    try {
      const items = await createHevyClient({ accessToken: 'tok_live_123', apiBaseUrl: mock.url }).listWorkouts({ maxPages: 60 });
      assert.deepEqual([mock.seen.pages, items.complete], [reads, complete], `${pages} pages`);
      mock.seen.pages = 0;
      const busy = await createHevyClient({ accessToken: 'tok_live_123', apiBaseUrl: mock.url }).listWorkouts({ maxPages: 60, roomForMore: () => false });
      assert.deepEqual([mock.seen.pages, busy.complete], [Math.min(pages, 5), pages <= 5], `${pages} pages when busy`);
    } finally { await mock.close(); }
  }
});

test('a typed name replaces the username everywhere, and goes away with the switch', () => {
  const [wk] = buildRealWorkoutSummaries([{ id: 'a', title: 'Upper A', start_time: '2026-12-28T10:00:00Z', end_time: '2026-12-28T11:00:00Z', exercises: [
    { title: 'Bench Press (Barbell)', exercise_template_id: 'B', sets: [{ type: 'normal', weight_kg: 100, reps: 5 }] },
  ] }], 'some_one', { wholeHistory: false });
  const f = facts(wk, 'kg', { as: '  Mary   McKenna ' });
  assert.deepEqual([f.star, f.at, f.whoRaw, f.whoSaid, f.whoNice], ['MARY MCKENNA', 'Mary McKenna', 'Mary McKenna', 'Mary McKenna', 'Mary McKenna']);
  assert.doesNotMatch(story(f).join(' '), /some/i);
  assert.equal(facts(wk, 'kg', { as: '@iron.mary' }).at, '@iron.mary');
  assert.equal(facts(wk, 'kg', { as: ' ' }).at, '@some_one');
  assert.equal(facts(wk, 'kg', { name: false, as: 'Mary' }).star, 'UPPER A');
});

test('every site has its own picture shape, and posters are laid out at exactly that size', () => {
  assert.equal(new Set(SITES.map((s) => s.id)).size, SITES.length);
  assert.ok(SITES.every((s) => SHAPES[s.shape]?.w === 1080));
  assert.deepEqual(Object.values(SHAPES).map((s) => s.h), [1350, 1620, 1920]);
  const wk = buildRealWorkoutSummaries(createSampleHevyWorkouts?.() || [], 'someone', { wholeHistory: false })[0];
  const l = LAYOUTS[0], draw = l.draw, sizes = [];
  l.draw = (ctx, S, f, k) => { sizes.push([kit.H, Boolean(k.id), f.total !== undefined]); };
  try {
    for (const s of Object.keys(SHAPES)) { const c = printPoster(l.id, l.inks[0].id, wk, {}, { shape: s }); assert.deepEqual([c.width, c.height], [SHAPES[s].w, SHAPES[s].h]); }
  } finally { l.draw = draw; }
  assert.deepEqual(sizes, [[1350, true, true], [1620, true, true], [1920, true, true]]);
  assert.equal(kit.H, 1350);
});
