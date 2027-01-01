// Hevy Public API v1 + OAuth 2.0 client (zero dependencies, native fetch).
// The app's one scope, `modify-workout` (it includes reading), is set in Hevy's Developer Portal.
// Finished posters go up through `POST /v1/workouts/{workoutId}/images` (raw binary).

export const DEFAULT_HEVY_API_BASE = 'https://api.hevyapp.com';
export const DEFAULT_HEVY_OAUTH_BASE = 'https://hevy.com';

export class HevyApiError extends Error {
  constructor(message, status = 500, body = null) {
    super(message);
    this.name = 'HevyApiError';
    this.status = status;
    this.body = body;
  }
}

export function buildHevyAuthorizeUrl({
  clientId,
  redirectUri,
  state,
  oauthBaseUrl = DEFAULT_HEVY_OAUTH_BASE,
}) {
  const url = new URL('/oauth/authorize', oauthBaseUrl);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('state', state);
  return url.toString();
}

export async function exchangeHevyAuthCode({
  clientId,
  clientSecret,
  redirectUri,
  code,
  oauthBaseUrl = DEFAULT_HEVY_OAUTH_BASE,
}) {
  const url = new URL('/api/token', oauthBaseUrl);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    client_secret: clientSecret,
  });
  if (redirectUri) body.set('redirect_uri', redirectUri);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
  if (!res.ok || !json?.access_token) {
    throw new HevyApiError(
      json?.error_description || json?.error || `Hevy OAuth token exchange failed (${res.status})`,
      res.status,
      json || text
    );
  }
  return json;
}

export async function refreshHevyToken({
  clientId,
  clientSecret,
  refreshToken,
  oauthBaseUrl = DEFAULT_HEVY_OAUTH_BASE,
}) {
  const url = new URL('/api/token', oauthBaseUrl);
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
  if (!res.ok || !json?.access_token) {
    throw new HevyApiError(
      json?.error_description || json?.error || `Hevy OAuth refresh failed (${res.status})`,
      res.status,
      json || text
    );
  }
  return json;
}

/** `onRequest` is called before every request, so the server can keep count for Hevy's shared limit. */
export function createHevyClient({ accessToken, apiBaseUrl = DEFAULT_HEVY_API_BASE, onRequest = () => {} } = {}) {
  if (!accessToken) throw new Error('Hevy client requires an OAuth accessToken.');

  async function send(method, pathname, { query = {}, headers = {}, body, timeoutMs = 15_000 } = {}) {
    const url = new URL(pathname, apiBaseUrl);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
    onRequest();
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json', ...headers },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    if (!res.ok) {
      const msg = res.status === 429
        ? 'Hevy is busy. Try again in five minutes.' // a 429 comes with an empty body
        : json?.error || json?.message || text.trim().slice(0, 180) || `Hevy answered ${res.status}.`;
      throw new HevyApiError(String(msg), res.status, json || text);
    }
    return json;
  }

  return {
    /** `roomForMore` is asked before each batch of pages; when it says no, the newest workouts are enough. */
    async listWorkouts({ maxPages = 5, roomForMore = () => true } = {}) {
      const get = (page) => send('GET', '/v1/workouts', { query: { page, pageSize: 10 } });
      const first = await get(1);
      const items = Array.isArray(first?.workouts) ? [...first.workouts] : [];
      const pageCount = Number(first?.page_count || 1);
      const last = Math.min(pageCount, maxPages);
      // Four pages at a time: a record only counts when the whole history has been read
      let page = 2;
      for (; page <= last && (page === 2 || roomForMore()); page += 4) {
        const batch = await Promise.all([0, 1, 2, 3].filter((i) => page + i <= last).map((i) => get(page + i)));
        for (const b of batch) if (Array.isArray(b?.workouts)) items.push(...b.workouts);
      }
      items.complete = Math.min(page - 1, last) >= pageCount;
      return items;
    },

    /**
     * Upload a finished poster directly onto a real Hevy workout.
     * Per Hevy API spec: `POST /v1/workouts/{workoutId}/images` takes the raw binary payload
     * with `Content-Type: image/jpeg` | `image/png` | `image/webp` (max 10 MB, max 3 media items/workout).
     */
    uploadWorkoutImage(workoutId, imageBuffer, mimeType = 'image/jpeg') {
      return send('POST', `/v1/workouts/${encodeURIComponent(workoutId)}/images`, { headers: { 'Content-Type': mimeType }, body: imageBuffer, timeoutMs: 30_000 });
    },
  };
}
