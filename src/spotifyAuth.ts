import type {
  AudioFeatures,
  PlaybackItemType,
  PlaybackPollSample,
  TrackInfo,
} from './types';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

const SCOPES =
  'user-read-currently-playing user-read-playback-state user-modify-playback-state';

const STORAGE_KEYS = {
  accessToken: 'lyric_canvas_access_token',
  refreshToken: 'lyric_canvas_refresh_token',
  expiresAt: 'lyric_canvas_expires_at',
  codeVerifier: 'lyric_canvas_pkce_verifier',
  oauthState: 'lyric_canvas_oauth_state',
} as const;

export class SessionExpiredError extends Error {
  constructor(message = 'Spotify session expired. Please reconnect.') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

export class MissingClientIdError extends Error {
  constructor() {
    super(
      'Missing VITE_SPOTIFY_CLIENT_ID environment variable. Add it to your .env file.'
    );
    this.name = 'MissingClientIdError';
  }
}

export function getSpotifyClientId(): string {
  return (import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '').trim();
}

export function getRedirectUri(): string {
  const configured = (import.meta.env.VITE_SPOTIFY_REDIRECT_URI ?? '').trim();
  if (configured) return configured;
  return `${window.location.origin}/`;
}

export function isSpotifyConfigured(): boolean {
  const id = getSpotifyClientId();
  return Boolean(id && id !== 'your_spotify_client_id_here');
}

function generateRandomString(length: number): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return crypto.subtle.digest('SHA-256', data);
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface StoredTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
}

function loadTokens(): StoredTokens | null {
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken);
  const expiresAtRaw = localStorage.getItem(STORAGE_KEYS.expiresAt);
  if (!accessToken || !expiresAtRaw) return null;

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt)) return null;

  return {
    accessToken,
    refreshToken: localStorage.getItem(STORAGE_KEYS.refreshToken),
    expiresAt,
  };
}

function saveTokens(params: {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}): void {
  const expiresAt = Date.now() + params.expires_in * 1000;
  localStorage.setItem(STORAGE_KEYS.accessToken, params.access_token);
  localStorage.setItem(STORAGE_KEYS.expiresAt, String(expiresAt));
  if (params.refresh_token) {
    localStorage.setItem(STORAGE_KEYS.refreshToken, params.refresh_token);
  }
}

export function clearSpotifySession(): void {
  localStorage.removeItem(STORAGE_KEYS.accessToken);
  localStorage.removeItem(STORAGE_KEYS.refreshToken);
  localStorage.removeItem(STORAGE_KEYS.expiresAt);
  sessionStorage.removeItem(STORAGE_KEYS.codeVerifier);
  sessionStorage.removeItem(STORAGE_KEYS.oauthState);
}

export function hasStoredSession(): boolean {
  return loadTokens() !== null;
}

/**
 * Redirect user to Spotify Authorization Code + PKCE consent screen.
 */
export async function startSpotifyLogin(): Promise<void> {
  const clientId = getSpotifyClientId();
  if (!isSpotifyConfigured()) {
    throw new MissingClientIdError();
  }

  const codeVerifier = generateRandomString(64);
  const state = generateRandomString(24);
  const challengeBuffer = await sha256(codeVerifier);
  const codeChallenge = base64UrlEncode(challengeBuffer);

  sessionStorage.setItem(STORAGE_KEYS.codeVerifier, codeVerifier);
  sessionStorage.setItem(STORAGE_KEYS.oauthState, state);

  const authParams = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    scope: SCOPES,
    state,
  });

  window.location.assign(`${SPOTIFY_AUTH_URL}?${authParams.toString()}`);
}

/**
 * Process ?code= callback on mount if returning from Spotify OAuth.
 * Returns true if a callback exchange succeeded, false if no callback was present.
 */
export async function handleSpotifyCallbackIfPresent(): Promise<{
  handled: boolean;
  error?: string;
}> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  const returnedState = url.searchParams.get('state');

  if (!code && !error) {
    return { handled: false };
  }

  // Always clean query params from URL bar
  window.history.replaceState({}, document.title, url.pathname);

  if (error) {
    return {
      handled: true,
      error:
        error === 'access_denied'
          ? 'Spotify authorization was cancelled.'
          : `Spotify login error: ${error}`,
    };
  }

  const expectedState = sessionStorage.getItem(STORAGE_KEYS.oauthState);
  const codeVerifier = sessionStorage.getItem(STORAGE_KEYS.codeVerifier);
  sessionStorage.removeItem(STORAGE_KEYS.oauthState);
  sessionStorage.removeItem(STORAGE_KEYS.codeVerifier);

  if (!code || !codeVerifier || (expectedState && returnedState !== expectedState)) {
    return {
      handled: true,
      error: 'Invalid OAuth state or missing PKCE verifier. Please try again.',
    };
  }

  const clientId = getSpotifyClientId();
  if (!clientId) {
    return { handled: true, error: new MissingClientIdError().message };
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(),
    code_verifier: codeVerifier,
  });

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    return {
      handled: true,
      error: `Failed to exchange Spotify token (${response.status}). ${errText}`.trim(),
    };
  }

  const tokenData = (await response.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };
  saveTokens(tokenData);
  return { handled: true };
}

let inFlightRefresh: Promise<string> | null = null;

export async function refreshAccessToken(): Promise<string> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const tokens = loadTokens();
    const clientId = getSpotifyClientId();
    if (!tokens?.refreshToken || !clientId) {
      clearSpotifySession();
      throw new SessionExpiredError();
    }

    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
    });

    const response = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!response.ok) {
      clearSpotifySession();
      throw new SessionExpiredError('Spotify session expired. Please log in again.');
    }

    const data = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    saveTokens(data);
    return data.access_token;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

export async function getValidAccessToken(): Promise<string> {
  const tokens = loadTokens();
  if (!tokens) {
    throw new SessionExpiredError();
  }

  // Proactively refresh 60 seconds before expiry
  if (Date.now() >= tokens.expiresAt - 60_000) {
    return refreshAccessToken();
  }

  return tokens.accessToken;
}

async function spotifyFetch(
  path: string,
  signal?: AbortSignal,
  retryOn401 = true,
  method: 'GET' | 'PUT' | 'POST' = 'GET'
): Promise<Response> {
  const token = await getValidAccessToken();
  const res = await fetch(`${SPOTIFY_API_BASE}${path}`, {
    method,
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401 && retryOn401) {
    await refreshAccessToken();
    return spotifyFetch(path, signal, false, method);
  }

  if (res.status === 401) {
    clearSpotifySession();
    throw new SessionExpiredError();
  }

  return res;
}

export async function seekSpotifyPlayback(positionMs: number): Promise<boolean> {
  try {
    const clamped = Math.max(0, Math.round(positionMs));
    const res = await spotifyFetch(
      `/me/player/seek?position_ms=${clamped}`,
      undefined,
      true,
      'PUT'
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function setSpotifyPlaying(play: boolean): Promise<boolean> {
  try {
    const res = await spotifyFetch(
      play ? '/me/player/play' : '/me/player/pause',
      undefined,
      true,
      'PUT'
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function skipSpotifyPlayback(
  direction: 'next' | 'previous'
): Promise<boolean> {
  try {
    const res = await spotifyFetch(
      `/me/player/${direction}`,
      undefined,
      true,
      'POST'
    );
    return res.ok;
  } catch {
    return false;
  }
}

interface SpotifyCurrentlyPlayingRaw {
  is_playing?: boolean;
  progress_ms?: number | null;
  currently_playing_type?: 'track' | 'episode' | 'ad' | 'unknown';
  item?: {
    id: string;
    name: string;
    duration_ms: number;
    type?: string;
    artists?: Array<{ id: string; name: string }>;
    album?: {
      name: string;
      images?: Array<{ url: string; width?: number; height?: number }>;
    };
  } | null;
}

/**
 * Poll /v1/me/player/currently-playing with high-resolution RTT timestamps
 * for network latency compensation.
 */
export async function fetchCurrentlyPlaying(
  signal?: AbortSignal
): Promise<PlaybackPollSample> {
  const requestStartPerfMs = performance.now();
  const res = await spotifyFetch(
    '/me/player/currently-playing?additional_types=track,episode',
    signal
  );
  const responsePerfMs = performance.now();

  if (res.status === 204) {
    return {
      track: null,
      isPlaying: false,
      progressMs: 0,
      requestStartPerfMs,
      responsePerfMs,
      itemType: 'unknown',
    };
  }

  if (res.status === 429) {
    const retryAfter = res.headers.get('Retry-After') ?? '2';
    throw new Error(`Spotify rate limited. Retrying after ${retryAfter}s.`);
  }

  if (!res.ok) {
    throw new Error(`Spotify playback error (${res.status})`);
  }

  const raw = (await res.json()) as SpotifyCurrentlyPlayingRaw;
  const itemType: PlaybackItemType = raw.currently_playing_type ?? 'unknown';

  if (itemType === 'ad' || itemType === 'episode' || !raw.item) {
    return {
      track: null,
      isPlaying: Boolean(raw.is_playing),
      progressMs: raw.progress_ms ?? 0,
      requestStartPerfMs,
      responsePerfMs,
      itemType,
    };
  }

  const images = raw.item.album?.images ?? [];
  // Prefer largest/highest-res album art for 4K palette extraction
  const sortedImages = [...images].sort(
    (a, b) => (b.width ?? 0) - (a.width ?? 0)
  );

  const track: TrackInfo = {
    id: raw.item.id,
    name: raw.item.name,
    artists: (raw.item.artists ?? []).map((a) => a.name),
    artistIds: (raw.item.artists ?? []).map((a) => a.id).filter(Boolean),
    albumName: raw.item.album?.name ?? '',
    albumArtUrl: sortedImages[0]?.url ?? null,
    durationMs: raw.item.duration_ms ?? 0,
  };

  return {
    track,
    isPlaying: Boolean(raw.is_playing),
    progressMs: raw.progress_ms ?? 0,
    requestStartPerfMs,
    responsePerfMs,
    itemType: 'track',
  };
}

const audioFeaturesCache = new Map<string, AudioFeatures | null>();
const artistGenresCache = new Map<string, string[]>();

/**
 * Fetch Spotify audio features when available. Gracefully returns null
 * if restricted (403) or unavailable.
 */
export async function fetchAudioFeatures(
  trackId: string,
  signal?: AbortSignal
): Promise<AudioFeatures | null> {
  if (audioFeaturesCache.has(trackId)) {
    return audioFeaturesCache.get(trackId) ?? null;
  }

  try {
    const res = await spotifyFetch(`/audio-features/${trackId}`, signal, false);
    if (!res.ok) {
      audioFeaturesCache.set(trackId, null);
      return null;
    }
    const data = (await res.json()) as AudioFeatures;
    audioFeaturesCache.set(trackId, data);
    return data;
  } catch {
    audioFeaturesCache.set(trackId, null);
    return null;
  }
}

/**
 * Fetch primary artist genres as secondary signal for auto-style selection.
 */
export async function fetchArtistGenres(
  artistId: string,
  signal?: AbortSignal
): Promise<string[]> {
  if (!artistId) return [];
  if (artistGenresCache.has(artistId)) {
    return artistGenresCache.get(artistId) ?? [];
  }

  try {
    const res = await spotifyFetch(`/artists/${artistId}`, signal, false);
    if (!res.ok) {
      artistGenresCache.set(artistId, []);
      return [];
    }
    const data = (await res.json()) as { genres?: string[] };
    const genres = data.genres ?? [];
    artistGenresCache.set(artistId, genres);
    return genres;
  } catch {
    artistGenresCache.set(artistId, []);
    return [];
  }
}
