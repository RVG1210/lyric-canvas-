import type { LyricLine, TimedLyricLine, WordTiming } from './types';

const VOWEL_GROUP_RE = /[aeiouyàáâãäåèéêëìíîïòóôõöùúûü]+/gi;
const STRIP_PUNCT_RE = /^[^\p{L}\p{M}\p{N}']+|[^\p{L}\p{M}\p{N}']+$/gu;
const TRAILING_PAUSE_RE = /[,;:.!?।॥،؛—–-]+$/;

const CJK_OR_THAI_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\u0E00-\u0E7F]/;
const INDIC_SCRIPT_RE = /[\u0900-\u0DFF]/;
const INDIC_BASE_RE = /[\u0904-\u0939\u0958-\u0961\u0A05-\u0A39\u0A59-\u0A5E\u0985-\u09B9\u0B85-\u0BB9\u0C05-\u0C39\u0C85-\u0CB9\u0D05-\u0D39]/g;
const INDIC_VIRAMA_RE = /[\u094D\u0A4D\u09CD\u0BCD\u0C4D\u0CCD\u0D4D]/g;
const CJK_HANGUL_CHAR_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/g;

/**
 * Split a lyric line into displayable words across all scripts.
 * Uses whitespace for spaced languages (English, Hindi, Punjabi, Arabic, Korean)
 * and falls back to Intl.Segmenter for spaceless scripts (Japanese, Chinese, Thai).
 */
export function tokenizeLyricWords(lineText: string): string[] {
  const trimmed = lineText.trim();
  if (!trimmed) return [];

  const spaceTokens = trimmed.split(/\s+/).filter(Boolean);
  // If line has spaceless CJK/Thai chunks (long non-spaced CJK runs), segment them
  if (
    CJK_OR_THAI_RE.test(trimmed) &&
    spaceTokens.some((t) => Array.from(t).length >= 5 && CJK_OR_THAI_RE.test(t)) &&
    typeof Intl !== 'undefined' &&
    'Segmenter' in Intl
  ) {
    try {
      const SegmenterCtor = (
        Intl as unknown as {
          Segmenter: new (
            locale: string,
            options: { granularity: 'word' }
          ) => {
            segment: (input: string) => Iterable<{ segment: string; isWordLike?: boolean }>;
          };
        }
      ).Segmenter;
      const segmenter = new SegmenterCtor('und', { granularity: 'word' });
      const out: string[] = [];
      for (const part of segmenter.segment(trimmed)) {
        const s = part.segment.trim();
        if (!s) continue;
        if (part.isWordLike || out.length === 0) {
          out.push(s);
        } else {
          // Attach trailing punctuation cleanly to the previous word
          out[out.length - 1] += s;
        }
      }
      if (out.length > 0) return out;
    } catch {
      // Fallback to whitespace tokens
    }
  }

  return spaceTokens;
}

/**
 * Estimate syllable count for a single word across Latin, Indic, CJK/Hangul, and other scripts.
 */
export function countSyllables(rawWord: string): number {
  const cleaned = rawWord.toLowerCase().replace(STRIP_PUNCT_RE, '');
  if (!cleaned) return 1;

  // 1. Indic scripts (Hindi Devanagari, Punjabi Gurmukhi, Bengali, Tamil, etc.)
  if (INDIC_SCRIPT_RE.test(cleaned)) {
    const bases = cleaned.match(INDIC_BASE_RE)?.length ?? 0;
    const viramas = cleaned.match(INDIC_VIRAMA_RE)?.length ?? 0;
    if (bases > 0) {
      return Math.max(1, bases - viramas);
    }
  }

  // 2. CJK & Korean Hangul (each Hangul block / Kana / Hanzi is ~1 syllable)
  const cjkMatches = cleaned.match(CJK_HANGUL_CHAR_RE);
  if (cjkMatches && cjkMatches.length > 0) {
    return Math.max(1, cjkMatches.length);
  }

  const charCount = Array.from(cleaned).length;
  if (charCount <= 3) return 1;

  const matches = cleaned.match(VOWEL_GROUP_RE);
  if (!matches) {
    // Non-Latin alphabetic scripts (Arabic, Cyrillic, etc.)
    return Math.max(1, Math.ceil(charCount / 2.5));
  }

  let syllables = matches.length;

  // Silent trailing 'e' in English
  if (
    cleaned.endsWith('e') &&
    !cleaned.endsWith('le') &&
    !cleaned.endsWith('ee') &&
    syllables > 1
  ) {
    syllables -= 1;
  }

  if (
    (cleaned.endsWith('ed') && !/[td]ed$/.test(cleaned)) ||
    (cleaned.endsWith('es') && !/(?:s|z|x|sh|ch)es$/.test(cleaned))
  ) {
    if (syllables > 1) {
      syllables -= 1;
    }
  }

  return Math.max(1, syllables);
}

/**
 * Compute proportional timing weight for a word using syllable count,
 * character length, and trailing punctuation pause.
 */
export function computeWordWeight(rawWord: string): number {
  const clean = rawWord.replace(STRIP_PUNCT_RE, '');
  const syllables = countSyllables(rawWord);
  const charLen = Math.max(1, Array.from(clean).length);

  let weight = syllables * 1.0 + charLen * 0.14;

  const pauseMatch = rawWord.match(TRAILING_PAUSE_RE);
  if (pauseMatch) {
    const punct = pauseMatch[0];
    if (/[.!?।॥]/.test(punct)) {
      weight += 0.55;
    } else if (/[,;:،؛—–-]/.test(punct)) {
      weight += 0.3;
    }
  }

  return Math.max(0.4, weight);
}

/**
 * Distribute a line's [startTimeMs, endTimeMs] interval across its words,
 * weighted by syllable/character count and ending cleanly at endTimeMs.
 */
export function estimateWordTimings(
  lineText: string,
  startTimeMs: number,
  endTimeMs: number
): WordTiming[] {
  const tokens = tokenizeLyricWords(lineText);
  if (tokens.length === 0) return [];

  const safeStart = Math.max(0, startTimeMs);
  const safeEnd = Math.max(safeStart, endTimeMs);
  const totalDuration = safeEnd - safeStart;

  const weights = tokens.map(computeWordWeight);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || tokens.length;

  const results: WordTiming[] = [];
  let cursor = safeStart;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const cleanText = token.replace(STRIP_PUNCT_RE, '') || token;
    const isLast = i === tokens.length - 1;
    const share = (weights[i] / totalWeight) * totalDuration;
    const wordEnd = isLast ? safeEnd : Math.min(safeEnd, cursor + share);

    results.push({
      text: token,
      cleanText,
      index: i,
      startTimeMs: cursor,
      endTimeMs: wordEnd,
      weight: weights[i],
    });

    cursor = wordEnd;
  }

  return results;
}

/**
 * Attach endTime and estimated word timings to parsed LRC lines.
 * Each line ends at the next line's start timestamp.
 */
export function attachWordTimings(
  lines: LyricLine[],
  trackDurationMs?: number
): TimedLyricLine[] {
  if (lines.length === 0) return [];

  return lines.map((line, idx) => {
    const nextLine = idx < lines.length - 1 ? lines[idx + 1] : null;
    const fallbackEnd =
      trackDurationMs && trackDurationMs > line.time
        ? Math.min(trackDurationMs, line.time + 6000)
        : line.time + 4500;

    const endTime = nextLine
      ? Math.max(line.time, nextLine.time)
      : Math.max(line.time, fallbackEnd);

    return {
      time: line.time,
      endTime,
      text: line.text,
      words: estimateWordTimings(line.text, line.time, endTime),
    };
  });
}

export interface ActiveLyricPosition {
  lineIndex: number;
  wordIndex: number;
  lineProgress: number; // 0..1
  wordProgress: number; // 0..1
}

/**
 * Binary-search the active line and active word at currentTimeMs in O(log N).
 */
export function findActiveLineAndWord(
  lines: TimedLyricLine[],
  currentTimeMs: number
): ActiveLyricPosition {
  if (lines.length === 0 || currentTimeMs < lines[0].time) {
    return { lineIndex: -1, wordIndex: -1, lineProgress: 0, wordProgress: 0 };
  }

  let lo = 0;
  let hi = lines.length - 1;
  let matchIdx = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= currentTimeMs) {
      matchIdx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (matchIdx === -1) {
    return { lineIndex: -1, wordIndex: -1, lineProgress: 0, wordProgress: 0 };
  }

  const line = lines[matchIdx];
  const lineDuration = Math.max(1, line.endTime - line.time);
  const rawLineProgress = (currentTimeMs - line.time) / lineDuration;
  const lineProgress = Math.max(0, Math.min(1, rawLineProgress));

  const words = line.words;
  if (words.length === 0) {
    return { lineIndex: matchIdx, wordIndex: -1, lineProgress, wordProgress: 0 };
  }

  let wordIdx = 0;
  for (let i = 0; i < words.length; i++) {
    if (currentTimeMs >= words[i].startTimeMs) {
      wordIdx = i;
    } else {
      break;
    }
  }

  const activeWord = words[wordIdx];
  const wordDuration = Math.max(1, activeWord.endTimeMs - activeWord.startTimeMs);
  const wordProgress = Math.max(
    0,
    Math.min(1, (currentTimeMs - activeWord.startTimeMs) / wordDuration)
  );

  return {
    lineIndex: matchIdx,
    wordIndex: wordIdx,
    lineProgress,
    wordProgress,
  };
}
