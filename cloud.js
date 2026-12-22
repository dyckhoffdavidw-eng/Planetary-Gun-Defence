'use strict';

/*
 * Planetary Gun Defence, cloud client.
 *
 * A small dependency-free client for the game's Supabase backend:
 * email + password auth (with session refresh) and the leaderboard.
 * It speaks REST directly instead of pulling in the Supabase SDK, which
 * keeps the strict content security policy, the service worker precache
 * and the Electron build working with no extra packages.
 *
 * Everything here degrades gracefully: if the project is not configured,
 * or the network is unavailable, the game stays fully playable and the
 * leaderboard surfaces simply report that they are unavailable.
 */
// eslint-disable-next-line no-var
var Cloud = (function cloudModule() {
  const SESSION_STORAGE_KEY = 'pgd-cloud-session';
  const REFRESH_MARGIN_SECONDS = 120;
  const NAME_MAX_LENGTH = 24;

  const config = typeof PLANETARY_SUPABASE_CONFIG === 'object' && PLANETARY_SUPABASE_CONFIG
    ? PLANETARY_SUPABASE_CONFIG
    : {};

  function isConfigured() {
    return Boolean(config.url && config.anonKey)
      && !String(config.url).includes('REPLACE-WITH-YOUR-PROJECT')
      && !String(config.anonKey).includes('REPLACE-WITH-YOUR');
  }

  let session = null;
  let refreshInFlight = null;
  try {
    session = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || 'null');
  } catch {
    session = null;
  }
  if (!session || typeof session !== 'object' || typeof session.accessToken !== 'string') {
    session = null;
  }

  function persistSession() {
    try {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Private mode / storage failures: the session simply does not persist.
    }
  }

  function getUser() {
    const user = session && session.user ? session.user : null;
    return user && typeof user.email === 'string' ? user : null;
  }

  function getDisplayName() {
    if (session && session.user && session.user.displayName) {
      return session.user.displayName;
    }
    return null;
  }

  function isSignedIn() {
    return Boolean(session);
  }

  function sessionExpiresAt() {
    return session ? session.expiresAt : 0;
  }

  function apiBase() {
    return `${String(config.url).replace(/\/+$/, '')}`;
  }

  async function cloudRequest(path, options = {}, { withAuth = true, returnCount = false } = {}) {
    if (!isConfigured()) {
      throw new CloudError('Cloud is not configured for this device.', 'unconfigured');
    }
    const headers = {
      Accept: 'application/json',
      apikey: config.anonKey,
      ...options.headers
    };
    if (withAuth && session) {
      await ensureFreshSession();
      headers.Authorization = `Bearer ${session.accessToken}`;
    }
    let response;
    try {
      response = await fetch(apiBase() + path, { ...options, headers });
    } catch {
      throw new CloudError('Could not reach the leaderboard service.', 'network');
    }
    if (response.status === 401 && withAuth && session) {
      // Access token was rejected even after a refresh attempt.
      session = null;
      persistSession();
      throw new CloudError('Your session expired. Please sign in again.', 'unauthenticated');
    }
    if (!response.ok) {
      let message = `Request failed (${response.status}).`;
      let code = 'api';
      try {
        const body = await response.json();
        if (body) {
          if (body.error_description || body.error || body.msg) {
            message = String(body.error_description || body.msg || body.error);
          }
          if (body.message) {
            message = String(body.message);
          }
        }
      } catch {
        // Keep the generic message when the body is not JSON.
      }
      throw new CloudError(message, code, response.status);
    }
    if (response.status === 204) {
      return null;
    }
    if (returnCount) {
      // PostgREST reports the filtered row count in its Content-Range header
      // when the client asks for it (Prefer: count=exact).
      const range = response.headers.get('content-range') || '';
      const totalPart = range.includes('/') ? range.split('/').pop() : '';
      const total = totalPart === '*' || totalPart === '' ? NaN : Number(totalPart);
      return { total: Number.isFinite(total) ? total : null };
    }
    return response.json();
  }

  class CloudError extends Error {
    constructor(message, code = 'unknown', status = 0) {
      super(message);
      this.name = 'CloudError';
      this.code = code;
      this.status = status;
    }
  }

  function storeSession(payload) {
    if (!payload || typeof payload.access_token !== 'string') {
      session = null;
      persistSession();
      return;
    }
    const user = payload.user || null;
    const userMeta = user && user.user_metadata ? user.user_metadata : {};
    session = {
      accessToken: payload.access_token,
      refreshToken: typeof payload.refresh_token === 'string' ? payload.refresh_token : null,
      expiresAt: Math.floor(Date.now() / 1000) + Number(payload.expires_in || 3600),
      user: {
        id: user && user.id ? user.id : null,
        email: user && typeof user.email === 'string' ? user.email : '',
        displayName:
          typeof userMeta.display_name === 'string' && userMeta.display_name.trim()
            ? userMeta.display_name.trim()
            : null
      }
    };
    persistSession();
  }

  async function refreshSession() {
    if (!session || !session.refreshToken) {
      session = null;
      persistSession();
      return;
    }
    // Coalesce concurrent refreshes so parallel requests share one call.
    if (refreshInFlight) {
      return refreshInFlight;
    }
    refreshInFlight = (async () => {
      try {
        const payload = await cloudRequest(
          '/auth/v1/token?grant_type=refresh_token',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: session.refreshToken })
          },
          { withAuth: false }
        );
        storeSession(payload);
        if (!session) {
          throw new CloudError('Your session expired. Please sign in again.', 'unauthenticated');
        }
      } catch (error) {
        if (error instanceof CloudError && (error.status === 400 || error.status === 401)) {
          session = null;
          persistSession();
        }
        throw error;
      } finally {
        refreshInFlight = null;
      }
    })();
    try {
      return await refreshInFlight;
    } catch {
      // Refresh failures only matter once a real request needs the token.
    }
  }

  async function ensureFreshSession() {
    if (!session) {
      throw new CloudError('You are signed out.', 'unauthenticated');
    }
    const now = Math.floor(Date.now() / 1000);
    if (session.expiresAt - now <= REFRESH_MARGIN_SECONDS) {
      await refreshSession();
    }
  }

  async function signUp(email, password, displayName) {
    if (!isConfigured()) {
      throw new CloudError('Cloud is not configured for this device.', 'unconfigured');
    }
    const trimmedName = String(displayName || '').trim();
    if (trimmedName.length < 2 || trimmedName.length > NAME_MAX_LENGTH) {
      throw new CloudError(`Commander name must be 2-24 characters.`, 'invalid-name');
    }
    const payload = await cloudRequest(
      '/auth/v1/signup',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: String(email).trim(),
          password: String(password),
          data: { display_name: trimmedName }
        })
      },
      { withAuth: false }
    );
    storeSession(payload);
    // Supabase can sign-up without returning a session when e-mail
    // confirmation is enabled on the project.
    if (!session) {
      return { confirmationRequired: true };
    }
    return { confirmationRequired: false };
  }

  async function signIn(email, password) {
    const payload = await cloudRequest(
      '/auth/v1/token?grant_type=password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: String(email).trim(), password: String(password) })
      },
      { withAuth: false }
    );
    storeSession(payload);
    if (session) {
      await ensureFreshSession();
    }
  }

  async function signOut() {
    if (session) {
      try {
        await cloudRequest(
          '/auth/v1/logout',
          { method: 'POST' },
          { withAuth: false }
        );
      } catch {
        // Even if the server rejects it, the local session should go.
      }
    }
    session = null;
    persistSession();
  }

  async function updateDisplayName(displayName) {
    const trimmedName = String(displayName || '').trim();
    if (trimmedName.length < 2 || trimmedName.length > NAME_MAX_LENGTH) {
      throw new CloudError(`Commander name must be 2-24 characters.`, 'invalid-name');
    }
    const user = await cloudRequest(
      '/auth/v1/user',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { display_name: trimmedName } })
      }
    );
    if (session && user) {
      session.user.displayName = trimmedName;
      if (user.email && typeof user.email === 'string') {
        session.user.email = user.email;
      }
      persistSession();
    }
  }

  function leaderboardSelect() {
    return 'wave,kills,display_name,user_id,updated_at';
  }

  async function fetchLeaderboard(limit = 10) {
    const query = `?select=${leaderboardSelect()}&order=wave.desc,kills.desc,updated_at.asc&limit=${Number(limit) || 10}`;
    const rows = await cloudRequest(`/rest/v1/leaderboard_entries${query}`, {});
    return (Array.isArray(rows) ? rows : []).map((row) => ({
      wave: Number(row.wave) || 0,
      kills: Number(row.kills) || 0,
      name: String(row.display_name || 'Commander'),
      userId: row.user_id
    }));
  }

  async function fetchMyBest() {
    if (!getUser()) {
      return null;
    }
    const rows = await cloudRequest(
      `/rest/v1/leaderboard_entries?select=${leaderboardSelect()}&user_id=eq.${encodeURIComponent(getUser().id || '')}&limit=1`,
      {}
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      return null;
    }
    const row = rows[0];
    return {
      wave: Number(row.wave) || 0,
      kills: Number(row.kills) || 0,
      name: String(row.display_name || 'Commander')
    };
  }

  async function fetchMyRank(wave, kills) {
    const uid = getUser() ? getUser().id : null;
    if (!uid) {
      return 0;
    }
    const waveNumber = Number(wave) || 0;
    const killsNumber = Number(kills) || 0;
    const betterFilter =
      `or=(wave.gt.${waveNumber},and(wave.eq.${waveNumber},kills.gt.${killsNumber}))`;
    // Preferred: a server-side row count of strictly better entries, reported
    // in the Content-Range header.
    const countResult = await cloudRequest(
      `/rest/v1/leaderboard_entries?select=updated_at&${betterFilter}`,
      {
        method: 'GET',
        headers: { Prefer: 'count=exact', Range: '0-0', 'Range-Unit': 'items' }
      },
      { returnCount: true }
    );
    if (countResult && countResult.total !== null && typeof countResult.total === 'number') {
      return countResult.total + 1;
    }
    // Fallback: walk the board (capped) and find this player's position.
    const rows = await cloudRequest(
      `/rest/v1/leaderboard_entries?select=${leaderboardSelect()}&order=wave.desc,kills.desc,updated_at.asc&limit=1000`,
      {}
    );
    const index = (Array.isArray(rows) ? rows : []).findIndex((row) => row.user_id === uid);
    return index >= 0 ? index + 1 : 0;
  }

  async function submitScore(wave, kills) {
    await ensureFreshSession();
    await cloudRequest(
      '/rest/v1/rpc/submit_score',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_wave: Math.max(1, Math.round(wave)), p_kills: Math.max(0, Math.round(kills)) })
      }
    );
    const [best, rank] = await Promise.all([
      fetchMyBest().catch(() => null),
      fetchMyRank(wave, kills).catch(() => 0)
    ]);
    return { best, rank };
  }

  async function reportGameOver(wave, kills) {
    if (!isSignedIn()) {
      return { submitted: false, reason: 'signed-out' };
    }
    if (!isConfigured()) {
      return { submitted: false, reason: 'unconfigured' };
    }
    try {
      const result = await submitScore(wave, kills);
      return { submitted: true, ...result };
    } catch (error) {
      return { submitted: false, reason: error instanceof CloudError ? error.message : 'error' };
    }
  }

  return {
    CloudError,
    isConfigured,
    isSignedIn,
    getUser,
    getDisplayName,
    sessionExpiresAt,
    signUp,
    signIn,
    signOut,
    updateDisplayName,
    fetchLeaderboard,
    fetchMyBest,
    fetchMyRank,
    submitScore,
    reportGameOver
  };
})();
