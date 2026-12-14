import type { TimedLyricLine } from './types';

export interface RhymeWordMatch {
  lineIndex: number;
  wordIndex: number;
  rhymeKey: string;
  bucketIndex: number; // -1 if ungrouped
  color: string | null;
}

export interface RhymeConnection {
  fromLine: number;
  fromWord: number;
  toLine: number;
  toWord: number;
  color: string;
  rhymeKey: string;
}

export interface RhymeWindowAnalysis {
  startLine: number;
  endLine: number;
  wordMatches: Map<string, RhymeWordMatch>; // key = `${lineIndex}:${wordIndex}`
  connections: RhymeConnection[];
  dominantRhymeKey: string | null;
  activeSyllablesPerSec: number;
}

export const RHYME_PALETTE = [
  '#B8FF00', // Acid Lime
  '#00F0FF', // Electric Cyan
  '#FF2E93', // Hot Magenta
  '#FFB800', // Solar Gold
  '#B975FF', // Neon Violet
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her',
  'was', 'one', 'our', 'out', 'with', 'that', 'this', 'have', 'from',
  'they', 'been', 'what', 'when', 'your', 'just', 'like', 'into', 'than',
  'then', 'them', 'some', 'very', 'she', 'him', 'his', 'had', 'were',
]);

export function estimateSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z\u0900-\u097f\u3040-\u30ff\uac00-\ud7af]/g, '');
  if (!cleaned) return 0;
  // Non-Latin scripts: approximate 1 syllable per CJK/Hangul char or Devanagari vowel cluster
  if (/[\u0080-\uFFFF]/.test(cleaned)) {
    return Math.max(1, Math.min(6, Math.ceil(cleaned.length / 2)));
  }
  const stripped = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = stripped.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

/**
 * Compute a compact phonetic tail key so rhyming words (e.g. night/light/fight/tonight,
 * fire/higher/wire, go/know/flow/slow) group together cleanly.
 */
export function extractRhymeTail(rawWord: string): string {
  const clean = rawWord
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
  if (clean.length < 2) return '';

  // Non-Latin Unicode: match last 2 base characters
  if (/[\u0080-\uFFFF]/.test(clean)) {
    return clean.slice(-2);
  }

  let s = clean;
  // Normalize common English phonetic endings
  s = s
    .replace(/tion$/, 'shn')
    .replace(/sion$/, 'zhn')
    .replace(/igh(t?)$/, 'ai$1')
    .replace(/eigh(t?)$/, 'ei$1')
    .replace(/ough$/, 'ou')
    .replace(/ould$/, 'ud')
    .replace(/ck$/, 'k')
    .replace(/ph/, 'f')
    .replace(/kn/, 'n')
    .replace(/wr/, 'r')
    .replace(/(?:ow|oe)$/, 'o')
    .replace(/(?:ay|ey|ei)$/, 'ei')
    .replace(/(?:ee|ea|ie)$/, 'i')
    .replace(/(?:oo|ew|ue)$/, 'u')
    .replace(/([bcdfghjklmnpqrstvwxyz])e$/, '$1');

  // Slice from the last vowel cluster onward
  const match = s.match(/[aeiouy]+[bcdfghjklmnpqrstvwxz]*$/);
  if (match && match[0].length >= 2) {
    return match[0];
  }
  return s.slice(-3);
}

export function analyzeRhymeWindow(
  lines: TimedLyricLine[],
  currentLineIndex: number
): RhymeWindowAnalysis {
  if (lines.length === 0) {
    return {
      startLine: 0,
      endLine: -1,
      wordMatches: new Map(),
      connections: [],
      dominantRhymeKey: null,
      activeSyllablesPerSec: 0,
    };
  }

  const anchor = Math.max(0, Math.min(lines.length - 1, currentLineIndex));
  const startLine = Math.max(0, anchor - 1);
  const endLine = Math.min(lines.length - 1, startLine + 3);

  const candidates: Array<{
    lineIndex: number;
    wordIndex: number;
    rhymeKey: string;
  }> = [];

  for (let li = startLine; li <= endLine; li++) {
    const words = lines[li]?.words ?? [];
    for (let wi = 0; wi < words.length; wi++) {
      const clean = words[wi].cleanText.toLowerCase();
      const isLineEnd = wi === words.length - 1;
      if (clean.length < 3 && !isLineEnd) continue;
      if (STOP_WORDS.has(clean) && !isLineEnd) continue;

      const tail = extractRhymeTail(clean);
      if (tail.length >= 2) {
        candidates.push({ lineIndex: li, wordIndex: wi, rhymeKey: tail });
      }
    }
  }

  // Count distinct occurrences per rhyme tail
  const tailGroups = new Map<string, typeof candidates>();
  for (const c of candidates) {
    const arr = tailGroups.get(c.rhymeKey) ?? [];
    arr.push(c);
    tailGroups.set(c.rhymeKey, arr);
  }

  // Only keep true rhymes appearing >= 2 times across different words
  const sortedTails = [...tailGroups.entries()]
    .filter(([, arr]) => arr.length >= 2)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, RHYME_PALETTE.length);

  const wordMatches = new Map<string, RhymeWordMatch>();
  const connections: RhymeConnection[] = [];

  sortedTails.forEach(([tail, items], bucketIdx) => {
    const color = RHYME_PALETTE[bucketIdx % RHYME_PALETTE.length];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      wordMatches.set(`${item.lineIndex}:${item.wordIndex}`, {
        lineIndex: item.lineIndex,
        wordIndex: item.wordIndex,
        rhymeKey: tail,
        bucketIndex: bucketIdx,
        color,
      });
      if (i > 0) {
        const prev = items[i - 1];
        connections.push({
          fromLine: prev.lineIndex,
          fromWord: prev.wordIndex,
          toLine: item.lineIndex,
          toWord: item.wordIndex,
          color,
          rhymeKey: tail,
        });
      }
    }
  });

  // Syllable flow speed for current line
  const activeLine = lines[anchor];
  let activeSyllablesPerSec = 0;
  if (activeLine && activeLine.words.length > 0) {
    const durSec = Math.max(0.4, (activeLine.endTime - activeLine.time) / 1000);
    const totalSyl = activeLine.words.reduce(
      (sum, w) => sum + estimateSyllables(w.text),
      0
    );
    activeSyllablesPerSec = Number((totalSyl / durSec).toFixed(1));
  }

  return {
    startLine,
    endLine,
    wordMatches,
    connections,
    dominantRhymeKey: sortedTails[0]?.[0] ?? null,
    activeSyllablesPerSec,
  };
}
