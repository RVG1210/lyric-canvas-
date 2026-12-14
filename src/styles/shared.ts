import type { TimedLyricLine } from '../types';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'it', 'its',
  'i', 'you', 'he', 'she', 'we', 'they', 'me', 'my', 'your', 'our', 'that',
  'this', 'as', 'so', 'if', 'no', 'not', 'oh', 'yeah', 'ooh', 'uh',
]);

/**
 * Pick the most expressive keyword in a line for Didone centerpiece display,
 * favoring the currently active word if substantive, else the longest content word.
 */
export function pickEditorialFocusWord(
  line: TimedLyricLine | null,
  activeWordIndex: number
): string {
  if (!line || line.words.length === 0) return '';

  const activeWord =
    activeWordIndex >= 0 && activeWordIndex < line.words.length
      ? line.words[activeWordIndex]
      : null;

  if (activeWord && activeWord.cleanText.length >= 3 && !STOP_WORDS.has(activeWord.cleanText.toLowerCase())) {
    return activeWord.text;
  }

  // Otherwise pick the longest non-stop word in the line
  let best = line.words[0].text;
  let bestScore = -1;
  for (const w of line.words) {
    const lower = w.cleanText.toLowerCase();
    const score = w.cleanText.length + (STOP_WORDS.has(lower) ? 0 : 6);
    if (score > bestScore) {
      bestScore = score;
      best = w.text;
    }
  }
  return best;
}

const COMPLEX_SCRIPT_RE =
  /[\u0590-\u06FF\u0900-\u0E7F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/;

export function isComplexScript(text: string): boolean {
  return COMPLEX_SCRIPT_RE.test(text);
}

/**
 * Compute responsive clamp() font-size for a single hero word so even long
 * words or complex multi-mark scripts fit cleanly at 1080p and 4K.
 */
export function heroWordFontSize(word: string): string {
  const len = Math.max(1, Array.from(word).length);
  if (len <= 3) return 'clamp(5.5rem, 21vw, 22rem)';
  if (len <= 6) return 'clamp(4.5rem, 16vw, 17rem)';
  if (len <= 9) return 'clamp(3.6rem, 12vw, 13rem)';
  if (len <= 12) return 'clamp(3rem, 9.2vw, 10rem)';
  return 'clamp(2.4rem, 7.2vw, 8rem)';
}

/**
 * Return fontSize plus safe line-height / letter-spacing overrides for non-Latin scripts
 * so Indic vowel matras and Arabic cursive ligatures never clip or overlap.
 */
export function heroWordTypographyStyle(word: string): {
  fontSize: string;
  letterSpacing?: string;
  lineHeight?: number;
} {
  const fontSize = heroWordFontSize(word);
  if (isComplexScript(word)) {
    return {
      fontSize,
      letterSpacing: '0em',
      lineHeight: 1.14,
    };
  }
  return { fontSize };
}
