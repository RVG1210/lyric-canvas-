import type { LyricLine, TimedLyricLine, TrackInfo, WordTiming } from './types';
import { attachWordTimings, computeWordWeight } from './wordTiming';
import { loadCustomEnhancedLRC } from './enhancedLrc';

const TIME_TAG_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const OFFSET_TAG_RE = /^\[offset:([+-]?\d+)\]$/i;
const META_TAG_RE = /^\[[a-zA-Z]+:.*\]$/;

/**
 * Strip common Spotify title suffixes like "(feat. ...)", "(From '...')",
 * "- Remix", "[Explicit]", etc. so LRCLIB matches international & Bollywood/Punjabi tracks.
 */
export function cleanTrackTitle(title: string): string {
  return title
    .replace(/\s*\((?:feat\.?|ft\.?|with|from|prod\.?[^)]*|remaster(?:ed)?[^)]*|bonus[^)]*|deluxe[^)]*|version[^)]*|explicit)\b[^)]*\)/gi, '')
    .replace(/\s*\[(?:feat\.?|ft\.?|from|explicit|remaster(?:ed)?|live|remix)[^\]]*\]/gi, '')
    .replace(/\s+-\s+(?:from\s+["'“”]?.*|remaster(?:ed)?.*|live.*|acoustic.*|unplugged.*|radio\s+edit.*|slowed.*|reverb.*|remix.*)$/i, '')
    .replace(/\s+(?:feat\.?|ft\.?)\s+[^-–—|]+$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse standard LRC text into a chronologically sorted array of { time, text }.
 * Supports:
 * - [mm:ss.xx], [mm:ss.xxx], [mm:ss]
 * - Multiple timestamps per line (e.g. [00:12.00][01:05.50]Chorus)
 * - [offset:+/-ms] global LRC offset tag
 * - Full UTF-8 / non-Latin scripts & BOM stripping
 */
export function parseLRC(lrcContent: string): LyricLine[] {
  if (!lrcContent || typeof lrcContent !== 'string') return [];

  const sanitized = lrcContent.replace(/^\uFEFF/, '');
  const rawLines = sanitized.split(/\r?\n/);
  let offsetMs = 0;
  const parsed: LyricLine[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const offsetMatch = trimmed.match(OFFSET_TAG_RE);
    if (offsetMatch) {
      offsetMs = parseInt(offsetMatch[1], 10) || 0;
      continue;
    }

    TIME_TAG_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    let lastIndex = 0;

    while ((match = TIME_TAG_RE.exec(trimmed)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fractionStr = match[3] ?? '0';
      const ms =
        fractionStr.length === 3
          ? parseInt(fractionStr, 10)
          : fractionStr.length === 2
            ? parseInt(fractionStr, 10) * 10
            : parseInt(fractionStr, 10) * 100;

      const totalMs = minutes * 60_000 + seconds * 1_000 + ms;
      timestamps.push(totalMs);
      lastIndex = TIME_TAG_RE.lastIndex;
    }

    if (timestamps.length === 0) {
      if (META_TAG_RE.test(trimmed)) continue;
      continue;
    }

    const textPart = trimmed
      .slice(lastIndex)
      .replace(/<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    for (const ts of timestamps) {
      parsed.push({
        time: Math.max(0, ts - offsetMs),
        text: textPart,
      });
    }
  }

  parsed.sort((a, b) => a.time - b.time);

  const deduped: LyricLine[] = [];
  for (const item of parsed) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.time === item.time) {
      if (!prev.text && item.text) {
        prev.text = item.text;
      }
      continue;
    }
    deduped.push(item);
  }

  while (deduped.length > 0 && deduped[0].text === '') {
    deduped.shift();
  }

  return deduped;
}

export interface LyricsFetchResult {
  status: 'found' | 'estimated' | 'not_found' | 'error';
  lines: TimedLyricLine[];
  rawLrc?: string;
  isCustomEnhanced?: boolean;
  errorMessage?: string;
}

const INLINE_WORD_RE = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>([^<]+)/g;

/**
 * Parse Enhanced LRC (<mm:ss.xx>word) lines directly into true word-level timings
 * when inline tags exist, falling back to attachWordTimings for standard LRC lines.
 */
export function parseEnhancedLRC(
  lrcContent: string,
  trackDurationMs?: number
): TimedLyricLine[] {
  const baseLines = parseLRC(lrcContent);
  if (baseLines.length === 0) return [];

  const rawLines = lrcContent.replace(/^\uFEFF/, '').split(/\r?\n/);
  const enhancedMap = new Map<number, Array<{ timeMs: number; word: string }>>();

  for (const raw of rawLines) {
    const lineMatch = raw.trim().match(/^\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\](.+)$/);
    if (!lineMatch) continue;
    const lineMs =
      parseInt(lineMatch[1], 10) * 60_000 +
      parseInt(lineMatch[2], 10) * 1_000 +
      ((lineMatch[3]?.length ?? 0) === 3
        ? parseInt(lineMatch[3]!, 10)
        : (lineMatch[3]?.length ?? 0) === 2
          ? parseInt(lineMatch[3]!, 10) * 10
          : parseInt(lineMatch[3] ?? '0', 10) * 100);

    const body = lineMatch[4];
    INLINE_WORD_RE.lastIndex = 0;
    const parts: Array<{ timeMs: number; word: string }> = [];
    let m: RegExpExecArray | null;
    while ((m = INLINE_WORD_RE.exec(body)) !== null) {
      const wMs =
        parseInt(m[1], 10) * 60_000 +
        parseInt(m[2], 10) * 1_000 +
        ((m[3]?.length ?? 0) === 3
          ? parseInt(m[3]!, 10)
          : (m[3]?.length ?? 0) === 2
            ? parseInt(m[3]!, 10) * 10
            : parseInt(m[3] ?? '0', 10) * 100);
      const word = m[4].trim();
      if (word) parts.push({ timeMs: wMs, word });
    }
    if (parts.length > 0) {
      enhancedMap.set(lineMs, parts);
    }
  }

  const fallbackTimed = attachWordTimings(baseLines, trackDurationMs);
  return fallbackTimed.map((line) => {
    const inlineParts = enhancedMap.get(line.time);
    if (!inlineParts || inlineParts.length === 0) return line;
    const words: WordTiming[] = inlineParts.map((p, idx) => {
      const nextTime =
        idx < inlineParts.length - 1
          ? inlineParts[idx + 1].timeMs
          : Math.max(p.timeMs + 120, line.endTime);
      return {
        text: p.word,
        cleanText: p.word,
        index: idx,
        startTimeMs: p.timeMs,
        endTimeMs: Math.max(p.timeMs + 60, nextTime),
        weight: computeWordWeight(p.word),
      };
    });
    return { ...line, words };
  });
}

/**
 * Distribute unsynced plain lyrics evenly (weighted by line length) across
 * a track's duration when LRCLIB has plainLyrics but no syncedLyrics.
 */
export function parsePlainLyrics(
  plainText: string,
  durationMs: number
): TimedLyricLine[] {
  const rawLines = plainText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rawLines.length === 0) return [];

  const safeDuration = Math.max(20_000, durationMs || rawLines.length * 3500);
  const startMargin = Math.min(2500, safeDuration * 0.05);
  const endMargin = Math.min(3500, safeDuration * 0.07);
  const span = Math.max(5000, safeDuration - startMargin - endMargin);

  const weights = rawLines.map((l) => Math.max(6, Array.from(l).length));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || rawLines.length;

  const timed: LyricLine[] = [];
  let cursor = startMargin;
  for (let i = 0; i < rawLines.length; i++) {
    timed.push({ time: Math.round(cursor), text: rawLines[i] });
    cursor += (weights[i] / totalWeight) * span;
  }

  return attachWordTimings(timed, safeDuration);
}

export interface LrclibTrackResponse {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

function normalizeSearchToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Score LRCLIB search candidates by synced availability, artist overlap (across all
 * featured artists/producers), title similarity, and duration proximity.
 */
export function pickBestLrclibCandidate(
  candidates: LrclibTrackResponse[],
  track: TrackInfo
): LrclibTrackResponse | null {
  if (candidates.length === 0) return null;

  const durationSec = Math.round(track.durationMs / 1000);
  const cleanTitle = normalizeSearchToken(cleanTrackTitle(track.name));
  const rawTitle = normalizeSearchToken(track.name);
  const artistTokens = track.artists
    .map((a) => normalizeSearchToken(a))
    .filter((a) => a.length >= 2);

  let best: LrclibTrackResponse | null = null;
  let bestScore = -Infinity;

  for (const cand of candidates) {
    if (!cand.syncedLyrics && !cand.plainLyrics) continue;

    const candDuration = cand.duration ?? durationSec;
    const durationDiff = Math.abs(candDuration - durationSec);
    const candArtist = normalizeSearchToken(cand.artistName ?? '');
    const candTitle = normalizeSearchToken(cand.trackName ?? '');

    const artistMatched = artistTokens.some(
      (a) => candArtist.includes(a) || a.includes(candArtist)
    );

    // Reject obvious false hits with wildly mismatched duration
    const maxAllowedDiff = artistMatched ? 45 : 22;
    if (durationSec > 0 && durationDiff > maxAllowedDiff) continue;

    let score = 0;
    if (cand.syncedLyrics) score += 1000;
    if (artistMatched) score += 300;
    if (candTitle === cleanTitle || candTitle === rawTitle) score += 250;
    else if (
      cleanTitle &&
      (candTitle.includes(cleanTitle) || cleanTitle.includes(candTitle))
    ) {
      score += 120;
    }
    score -= durationDiff * 3;

    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return best;
}

const lyricsCache = new Map<string, LyricsFetchResult>();

export function clearLyricsCache(): void {
  lyricsCache.clear();
}

async function queryLrclibGet(
  paramsObj: Record<string, string>,
  signal?: AbortSignal
): Promise<LrclibTrackResponse | null> {
  const params = new URLSearchParams(paramsObj);
  const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  return (await res.json()) as LrclibTrackResponse;
}

async function queryLrclibSearch(
  paramsObj: Record<string, string>,
  signal?: AbortSignal
): Promise<LrclibTrackResponse[]> {
  const params = new URLSearchParams(paramsObj);
  const res = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as LrclibTrackResponse[];
  return Array.isArray(data) ? data : [];
}

function toLyricsResult(
  data: LrclibTrackResponse,
  track: TrackInfo
): LyricsFetchResult | null {
  if (data.syncedLyrics) {
    const parsed = parseLRC(data.syncedLyrics);
    if (parsed.length > 0) {
      return {
        status: 'found',
        lines: attachWordTimings(parsed, track.durationMs),
        rawLrc: data.syncedLyrics,
      };
    }
  }
  if (data.plainLyrics) {
    const estimated = parsePlainLyrics(data.plainLyrics, track.durationMs);
    if (estimated.length > 0) {
      return {
        status: 'estimated',
        lines: estimated,
      };
    }
  }
  return null;
}

export async function fetchSyncedLyrics(
  track: TrackInfo,
  signal?: AbortSignal
): Promise<LyricsFetchResult> {
  const customEnhanced = loadCustomEnhancedLRC(track.id);
  if (customEnhanced) {
    const enhancedLines = parseEnhancedLRC(customEnhanced, track.durationMs);
    if (enhancedLines.length > 0) {
      return {
        status: 'found',
        lines: enhancedLines,
        rawLrc: customEnhanced,
        isCustomEnhanced: true,
      };
    }
  }

  const cached = lyricsCache.get(track.id);
  if (cached) return cached;

  const primaryArtist = track.artists[0] ?? '';
  const cleanedTitle = cleanTrackTitle(track.name) || track.name;
  const durationSec = Math.round(track.durationMs / 1000);

  try {
    // 1. Exact /api/get
    let fallbackPlain: LyricsFetchResult | null = null;

    const exact = await queryLrclibGet(
      {
        artist_name: primaryArtist,
        track_name: track.name,
        ...(track.albumName ? { album_name: track.albumName } : {}),
        duration: String(durationSec),
      },
      signal
    );
    if (exact) {
      const res = toLyricsResult(exact, track);
      if (res?.status === 'found') {
        lyricsCache.set(track.id, res);
        return res;
      }
      if (res) fallbackPlain = res;
    }

    // 2. Cleaned title /api/get (strips "(From ...)", "(feat. ...)", etc.)
    if (cleanedTitle !== track.name) {
      const cleanedHit = await queryLrclibGet(
        {
          artist_name: primaryArtist,
          track_name: cleanedTitle,
          duration: String(durationSec),
        },
        signal
      );
      if (cleanedHit) {
        const res = toLyricsResult(cleanedHit, track);
        if (res?.status === 'found') {
          lyricsCache.set(track.id, res);
          return res;
        }
        if (res && !fallbackPlain) fallbackPlain = res;
      }
    }

    // 3. Structured search with cleaned title & primary artist, then secondary artists
    const collected: LrclibTrackResponse[] = [];
    collected.push(
      ...(await queryLrclibSearch(
        { artist_name: primaryArtist, track_name: cleanedTitle },
        signal
      ))
    );

    if (!collected.some((c) => c.syncedLyrics) && track.artists.length > 1) {
      // Try second artist (common when artists[0] is music director/producer)
      collected.push(
        ...(await queryLrclibSearch(
          { artist_name: track.artists[1], track_name: cleanedTitle },
          signal
        ))
      );
    }

    // 4. Broad free-text search `q` (catches Romanized/translated/multi-artist tracks)
    if (!collected.some((c) => c.syncedLyrics)) {
      collected.push(
        ...(await queryLrclibSearch(
          { q: `${cleanedTitle} ${primaryArtist}`.trim() },
          signal
        ))
      );
    }

    if (!collected.some((c) => c.syncedLyrics)) {
      collected.push(
        ...(await queryLrclibSearch({ q: cleanedTitle }, signal))
      );
    }

    const best = pickBestLrclibCandidate(collected, track);
    if (best) {
      const res = toLyricsResult(best, track);
      if (res?.status === 'found') {
        lyricsCache.set(track.id, res);
        return res;
      }
      if (res && !fallbackPlain) fallbackPlain = res;
    }

    if (fallbackPlain) {
      lyricsCache.set(track.id, fallbackPlain);
      return fallbackPlain;
    }

    const notFound: LyricsFetchResult = { status: 'not_found', lines: [] };
    lyricsCache.set(track.id, notFound);
    return notFound;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return {
      status: 'error',
      lines: [],
      errorMessage: err instanceof Error ? err.message : 'Failed to fetch lyrics',
    };
  }
}
