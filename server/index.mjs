#!/usr/bin/env node
// PR Department: serves the page, signs people in with Hevy, and puts finished posters on their workouts.
// No dependencies.

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildHevyAuthorizeUrl,
  createHevyClient,
  DEFAULT_HEVY_API_BASE,
  DEFAULT_HEVY_OAUTH_BASE,
  exchangeHevyAuthCode,
  HevyApiError,
  refreshHevyToken,
} from './hevy-client.mjs';
import { createSampleHevyWorkouts } from './sample-workouts.mjs';
import { loadOwnerWorkouts } from './owner-workouts.mjs';
import { buildRealWorkoutSummaries } from './workout-stats.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (process.env[k] === undefined) process.env[k] = v;
  }
}

loadDotEnv(path.join(PROJECT_ROOT, '.env'));

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

async function readJsonBody(req, maxBytes = 12 * 1024 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > maxBytes) {
      const err = new Error('Payload too large (max 12 MB).');
      err.status = 413;
      throw err;
    }
    chunks.push(c);
  }
  if (!chunks.length) return {};
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('Invalid JSON payload.');
    err.status = 400;
    throw err;
  }
}

function decodeImageDataUrl(dataUrl) {
  const m = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) {
    const err = new Error('Expected a JPEG, PNG, or WebP base64 image.');
    err.status = 400;
    throw err;
  }
  const buffer = Buffer.from(m[2], 'base64');
  if (buffer.length < 100 || buffer.length > 9.5 * 1024 * 1024) {
    const err = new Error('Image size must be under 9.5 MB.');
    err.status = 400;
    throw err;
  }
  const mimeType = m[1];
  const validMagic =
    (mimeType === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
    (mimeType === 'image/png' && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) ||
    (mimeType === 'image/webp' && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP');
  if (!validMagic) {
    const err = new Error('Image bytes do not match the declared format.');
    err.status = 400;
    throw err;
  }
  return { mimeType, buffer };
}

export function createReceiptServer(overrides = {}) {
  const config = {
    host: overrides.host ?? process.env.HOST ?? '127.0.0.1',
    port: Number(overrides.port ?? process.env.PORT ?? 8742),
    publicBaseUrl: overrides.publicBaseUrl ?? process.env.PUBLIC_BASE_URL ?? '',
    hevyClientId: overrides.hevyClientId ?? process.env.HEVY_CLIENT_ID ?? '',
    hevyClientSecret: overrides.hevyClientSecret ?? process.env.HEVY_CLIENT_SECRET ?? '',
    hevyRedirectUri: overrides.hevyRedirectUri ?? process.env.HEVY_REDIRECT_URI ?? '',
    hevyApiBaseUrl: overrides.hevyApiBaseUrl ?? process.env.HEVY_API_BASE_URL ?? DEFAULT_HEVY_API_BASE,
    hevyOAuthBaseUrl: overrides.hevyOAuthBaseUrl ?? process.env.HEVY_OAUTH_BASE_URL ?? DEFAULT_HEVY_OAUTH_BASE,
    ownerFile: overrides.ownerFile ?? path.join(PROJECT_ROOT, 'data', 'my-workouts.json'),
    sessionSecret:
      overrides.sessionSecret ??
      process.env.SESSION_SECRET ??
      crypto.randomBytes(32).toString('hex'),
  };

  // Everything about a signed-in lifter lives here, in memory only: gone on sign-out, a day after the last visit, or on restart.
  const sessions = new Map();
  const SESSION_TTL = 24 * 60 * 60 * 1000;
  const MAX_SESSIONS = 2000;
  function sweepSessions(now = Date.now()) {
    for (const [sid, s] of sessions) if (now - s.lastSeen >= SESSION_TTL) sessions.delete(sid);
  }
  setInterval(() => sweepSessions(), 5 * 60 * 1000).unref();

  // Hevy allows 1,000 requests per 5 minutes for the whole server. Past 600, new sign-ins read only their newest workouts.
  const calls = { since: 0, count: 0 };
  function onRequest() {
    if (Date.now() - calls.since > 5 * 60 * 1000) Object.assign(calls, { since: Date.now(), count: 0 });
    calls.count += 1;
  }
  const roomForMore = () => calls.count < 600;

  function signSid(sid) {
    const mac = crypto.createHmac('sha256', config.sessionSecret).update(sid).digest('base64url');
    return `${sid}.${mac}`;
  }

  function verifySid(val) {
    if (!val || !val.includes('.')) return null;
    const [sid, mac] = val.split('.');
    const expected = crypto.createHmac('sha256', config.sessionSecret).update(sid).digest('base64url');
    const a = Buffer.from(mac);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return sid;
  }

  let sampleCache = null;
  function getSamplePayload() {
    const dayKey = new Date().toISOString().slice(0, 10);
    const hasOwner = Boolean(config.ownerFile && fs.existsSync(config.ownerFile));
    if (!hasOwner && sampleCache && sampleCache.dayKey === dayKey) return sampleCache;
    // On the studio's own PC the preview opens on the owner's real log. That file never ships.
    const own = hasOwner ? loadOwnerWorkouts(config.ownerFile) : null;
    const username = own?.username || 'iron_lifter';
    const workouts = own
      ? buildRealWorkoutSummaries(own.workouts, username, { wholeHistory: false })
      : buildRealWorkoutSummaries(createSampleHevyWorkouts(), username);
    const payload = { dayKey, user: { username, profilePic: null }, workouts };
    if (!own) sampleCache = payload;
    return payload;
  }

  function setSampleMode(session) {
    session.mode = 'sample';
    session.auth = null;
    session.user = null;
    session.workouts = null;
  }

  function getOrCreateSession(req, res) {
    const cookies = parseCookies(req.headers.cookie);
    const sid = verifySid(cookies.hevyrec_sid);
    const now = Date.now();
    if (sid && sessions.has(sid)) {
      const s = sessions.get(sid);
      if (now - s.lastSeen < SESSION_TTL) {
        s.lastSeen = now;
        return s;
      }
      sessions.delete(sid);
    }

    if (sessions.size >= MAX_SESSIONS) {
      sweepSessions(now);
      if (sessions.size >= MAX_SESSIONS) {
        let evictKey = null;
        for (const [k, s] of sessions) {
          if (s.mode === 'sample') { evictKey = k; break; }
        }
        sessions.delete(evictKey ?? sessions.keys().next().value);
      }
    }

    const newSid = crypto.randomBytes(18).toString('base64url');
    const session = {
      id: newSid,
      lastSeen: now,
      mode: 'sample',
      auth: null,
      user: null,
      workouts: null,
      oauthState: null,
    };
    sessions.set(newSid, session);

    const isHttps =
      req.headers['x-forwarded-proto'] === 'https' ||
      config.publicBaseUrl.startsWith('https://');
    const parts = [
      `hevyrec_sid=${encodeURIComponent(signSid(newSid))}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${Math.floor(SESSION_TTL / 1000)}`,
    ];
    if (isHttps) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
    return session;
  }

  /** Each refresh token works once, so two requests arriving together must share one renewal. */
  async function renew(session) {
    const auth = session.auth;
    auth.renewing ??= refreshHevyToken({
      clientId: config.hevyClientId,
      clientSecret: config.hevyClientSecret,
      refreshToken: auth.refreshToken,
      oauthBaseUrl: config.hevyOAuthBaseUrl,
    }).then((tok) => {
      auth.refreshToken = tok.refresh_token || auth.refreshToken;
      auth.accessToken = tok.access_token;
      auth.expiresAt = Date.now() + Number(tok.expires_in || 3600) * 1000;
    }).finally(() => { auth.renewing = null; });
    await auth.renewing;
  }

  async function getHevyClient(session) {
    if (!session.auth) return null;
    if (session.auth.refreshToken && Date.now() >= session.auth.expiresAt - 60_000) await renew(session);
    return createHevyClient({ accessToken: session.auth.accessToken, apiBaseUrl: config.hevyApiBaseUrl, onRequest });
  }

  async function loadWorkouts(session) {
    const client = await getHevyClient(session);
    const raw = await client.listWorkouts({ maxPages: 60, roomForMore });
    session.workouts = buildRealWorkoutSummaries(raw, session.user.username, { wholeHistory: raw.complete });
  }

  /** Access ends in Hevy's settings too. When it has, forget the lifter here as well. */
  function sendHevyError(res, session, err) {
    const ended = err instanceof HevyApiError && (err.status === 401 || err.body?.error === 'invalid_grant');
    if (ended) {
      setSampleMode(session);
      return sendJson(res, 401, { error: 'Hevy signed you out. Sign in again.', session: safeSessionView(session) });
    }
    return sendJson(res, err.status || 502, { error: err.message || "Hevy didn't answer. Try again." });
  }

  function safeSessionView(session) {
    const sample = session.mode === 'oauth' ? null : getSamplePayload();
    const user = sample ? sample.user : session.user;
    const workouts = sample ? sample.workouts : (session.workouts || []);
    return {
      mode: session.mode,
      connected: session.mode === 'oauth',
      oauthConfigured: Boolean(config.hevyClientId && config.hevyClientSecret),
      user: user
        ? { username: user.username, profilePic: user.profilePic || null }
        : null,
      workouts: workouts.slice(0, 15),
    };
  }

  function sendJson(res, status, payload) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify(payload));
  }

  function checkCsrf(req) {
    if (req.headers['x-hevyreceipt-req'] !== '1') return 'Missing CSRF header.';
    const origin = req.headers.origin;
    const host = req.headers.host;
    if (origin && host) {
      try {
        if (new URL(origin).host !== host) return 'Cross-origin request rejected.';
      } catch {
        return 'Invalid Origin header.';
      }
    }
    return null;
  }

  function resolveBaseUrl(req) {
    if (config.publicBaseUrl) return config.publicBaseUrl.replace(/\/+$/, '');
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    return `${proto}://${req.headers.host || `${config.host}:${config.port}`}`;
  }

  function serveStatic(req, res, pathname) {
    const rel = pathname === '/' ? '/index.html' : pathname;
    const normalized = path.posix.normalize(rel).replace(/^\/+/, '');
    if (normalized.includes('..')) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    const filePath = path.resolve(PUBLIC_DIR, normalized);
    if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const reqExt = path.extname(pathname).toLowerCase();
      if (!reqExt || reqExt === '.html') {
        res.writeHead(302, { Location: '/' });
        res.end();
        return;
      }
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  }

  async function handleRequest(req, res) {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'pr-department',
        oauthConfigured: Boolean(config.hevyClientId && config.hevyClientSecret),
      });
    }

    if (req.method === 'GET' && pathname === '/auth/hevy/start') {
      if (!config.hevyClientId || !config.hevyClientSecret) {
        return sendJson(res, 503, { error: 'Hevy OAuth is not configured on this server yet.' });
      }
      const session = getOrCreateSession(req, res);
      const state = crypto.randomBytes(20).toString('base64url');
      session.oauthState = state;
      const redirectUri = config.hevyRedirectUri || `${resolveBaseUrl(req)}/auth/hevy/callback`;
      const authUrl = buildHevyAuthorizeUrl({
        clientId: config.hevyClientId,
        redirectUri,
        state,
        oauthBaseUrl: config.hevyOAuthBaseUrl,
      });
      res.writeHead(302, { Location: authUrl });
      res.end();
      return;
    }

    if (req.method === 'GET' && pathname === '/auth/hevy/callback') {
      const session = getOrCreateSession(req, res);
      const errParam = url.searchParams.get('error');
      if (errParam) {
        res.writeHead(302, { Location: `/?authError=${encodeURIComponent(errParam)}` });
        res.end();
        return;
      }
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      if (!code || !state || !session.oauthState || state !== session.oauthState) {
        res.writeHead(302, { Location: '/?authError=invalid_state' });
        res.end();
        return;
      }
      session.oauthState = null;

      try {
        const redirectUri = config.hevyRedirectUri || `${resolveBaseUrl(req)}/auth/hevy/callback`;
        const tok = await exchangeHevyAuthCode({
          clientId: config.hevyClientId,
          clientSecret: config.hevyClientSecret,
          redirectUri,
          code,
          oauthBaseUrl: config.hevyOAuthBaseUrl,
        });
        session.mode = 'oauth';
        session.auth = {
          accessToken: tok.access_token,
          refreshToken: tok.refresh_token || null,
          expiresAt: Date.now() + Number(tok.expires_in || 3600) * 1000,
        };
        session.user = {
          id: tok.user_id || null,
          username: tok.username || 'hevy_user',
          profilePic: tok.profile_pic || null,
        };
        await loadWorkouts(session);
        res.writeHead(302, { Location: '/?connected=oauth' });
        res.end();
      } catch (err) {
        setSampleMode(session);
        console.error('sign-in failed:', err.status || '', err.message);
        res.writeHead(302, { Location: '/?authError=failed' });
        res.end();
      }
      return;
    }

    if (pathname.startsWith('/api/')) {
      const postImgMatch = pathname.match(/^\/api\/workouts\/([^/]+)\/post-image$/);
      const isKnownApi =
        (req.method === 'GET' && pathname === '/api/session') ||
        (req.method === 'POST' && (pathname === '/api/workouts/refresh' || pathname === '/api/disconnect' || Boolean(postImgMatch)));
      if (!isKnownApi) return sendJson(res, 404, { error: 'Unknown API route.' });

      if (req.method === 'POST' || req.method === 'DELETE') {
        const csrfErr = checkCsrf(req);
        if (csrfErr) return sendJson(res, 403, { error: csrfErr });
      }

      const session = getOrCreateSession(req, res);

      if (req.method === 'GET' && pathname === '/api/session') {
        return sendJson(res, 200, safeSessionView(session));
      }

      if (req.method === 'POST' && pathname === '/api/workouts/refresh') {
        try {
          if (session.auth) await loadWorkouts(session);
          return sendJson(res, 200, safeSessionView(session));
        } catch (err) {
          return sendHevyError(res, session, err);
        }
      }

      if (req.method === 'POST' && pathname === '/api/disconnect') {
        setSampleMode(session);
        return sendJson(res, 200, safeSessionView(session));
      }

      // Direct upload to Hevy workout (`POST /v1/workouts/{workoutId}/images`)
      if (req.method === 'POST' && postImgMatch) {
        let workoutId;
        try { workoutId = decodeURIComponent(postImgMatch[1]); } catch { return sendJson(res, 400, { error: 'Invalid workout ID.' }); }
        const workout = session.auth && (session.workouts || []).find((w) => w.id === workoutId);
        if (!workout) return sendJson(res, 401, { error: 'Sign in with Hevy first.', session: safeSessionView(session) });
        const { mimeType, buffer } = decodeImageDataUrl((await readJsonBody(req)).imageDataUrl);
        try {
          const client = await getHevyClient(session);
          await client.uploadWorkoutImage(workout.id, buffer, mimeType);
          return sendJson(res, 200, { ok: true });
        } catch (err) {
          return sendHevyError(res, session, err);
        }
      }
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStatic(req, res, pathname);
    }
    res.writeHead(405);
    res.end('Method not allowed');
  }

  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      if (!res.headersSent) {
        sendJson(res, err.status || 500, { error: err.message || 'Internal error' });
      }
    });
  });

  return {
    server,
    config,
    start() {
      return new Promise((resolve) => {
        server.listen(config.port, config.host, () => {
          const addr = server.address();
          resolve({
            host: addr.address,
            port: addr.port,
            url: `http://${addr.address === '0.0.0.0' ? '127.0.0.1' : addr.address}:${addr.port}`,
          });
        });
      });
    },
    stop() {
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createReceiptServer();
  app.start().then(({ url }) => {
    console.log(`PR Department listening on ${url}`);
  });
}
