import { describe, expect, it } from 'vitest';
import { analyzeRhymeWindow, estimateSyllables, extractRhymeTail } from '../rhymeAnalyzer';
import type { TimedLyricLine } from '../types';

function mkLine(time: number, endTime: number, text: string): TimedLyricLine {
  const parts = text.split(/\s+/);
  const step = (endTime - time) / parts.length;
  return {
    time,
    endTime,
    text,
    words: parts.map((w, i) => ({
      index: i,
      text: w,
      cleanText: w.replace(/[^\p{L}\p{N}]/gu, ''),
      startTimeMs: time + i * step,
      endTimeMs: time + (i + 1) * step,
      weight: 1,
    })),
  };
}

describe('rhymeAnalyzer', () => {
  it('groups phonetically rhyming endings like night, light, flight', () => {
    expect(extractRhymeTail('night')).toBe(extractRhymeTail('light'));
    expect(extractRhymeTail('light')).toBe(extractRhymeTail('flight'));
  });

  it('estimates English syllables reliably', () => {
    expect(estimateSyllables('blinding')).toBe(2);
    expect(estimateSyllables('light')).toBe(1);
    expect(estimateSyllables('automatic')).toBeGreaterThanOrEqual(3);
  });

  it('highlights matching rhymes and creates connections across lines', () => {
    const lines = [
      mkLine(0, 2000, 'Walking through the neon night'),
      mkLine(2000, 4000, 'Chasing every blinding light'),
    ];
    const analysis = analyzeRhymeWindow(lines, 1);
    expect(analysis.dominantRhymeKey).toBeTruthy();
    expect(analysis.connections.length).toBeGreaterThanOrEqual(1);
    expect(analysis.activeSyllablesPerSec).toBeGreaterThan(0);
  });
});
