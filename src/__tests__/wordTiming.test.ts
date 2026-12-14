import { describe, expect, it } from 'vitest';
import {
  attachWordTimings,
  countSyllables,
  estimateWordTimings,
  findActiveLineAndWord,
  tokenizeLyricWords,
} from '../wordTiming';

describe('countSyllables', () => {
  it('estimates syllable counts accurately for common words', () => {
    expect(countSyllables('sky')).toBe(1);
    expect(countSyllables('make')).toBe(1);
    expect(countSyllables('little')).toBe(2);
    expect(countSyllables('midnight')).toBe(2);
    expect(countSyllables('beautiful')).toBe(3);
    expect(countSyllables('velocity')).toBe(4);
  });
});

describe('estimateWordTimings', () => {
  it('spans [startTimeMs, endTimeMs] continuously and ends at next line start', () => {
    const words = estimateWordTimings('I love extraordinary melodies,', 1000, 5000);
    expect(words).toHaveLength(4);
    expect(words[0].startTimeMs).toBe(1000);
    expect(words[words.length - 1].endTimeMs).toBe(5000);

    // Contiguous intervals with no gaps
    for (let i = 1; i < words.length; i++) {
      expect(words[i].startTimeMs).toBeCloseTo(words[i - 1].endTimeMs, 6);
    }

    // Longer / multi-syllable words get strictly more duration than single short words
    const shortDur = words[0].endTimeMs - words[0].startTimeMs;
    const longDur = words[2].endTimeMs - words[2].startTimeMs;
    expect(longDur).toBeGreaterThan(shortDur * 2);
  });

  it('returns empty array for blank or instrumental lines', () => {
    expect(estimateWordTimings('   ', 1000, 3000)).toEqual([]);
  });

  it('preserves Indic combining marks and segments spaceless CJK lines', () => {
    const hindiWords = estimateWordTimings('केसरिया तेरा इश्क़।', 1000, 4000);
    expect(hindiWords).toHaveLength(3);
    expect(hindiWords[0].cleanText).toBe('केसरिया');
    expect(hindiWords[1].cleanText).toBe('तेरा');
    expect(hindiWords[2].cleanText).toBe('इश्क़');

    const cjkTokens = tokenizeLyricWords('夜に駆ける');
    expect(cjkTokens.length).toBeGreaterThan(1);
    const cjkTimed = estimateWordTimings('夜に駆ける', 0, 3000);
    expect(cjkTimed[cjkTimed.length - 1].endTimeMs).toBe(3000);
  });
});

describe('attachWordTimings & findActiveLineAndWord', () => {
  it('sets each line endTime to next line start and locates active line & word', () => {
    const timed = attachWordTimings(
      [
        { time: 1000, text: 'Neon lights' },
        { time: 3000, text: 'Shining bright tonight' },
      ],
      10000
    );

    expect(timed[0].endTime).toBe(3000);
    expect(timed[0].words[timed[0].words.length - 1].endTimeMs).toBe(3000);

    expect(findActiveLineAndWord(timed, 500).lineIndex).toBe(-1);

    const atStart = findActiveLineAndWord(timed, 1050);
    expect(atStart.lineIndex).toBe(0);
    expect(atStart.wordIndex).toBe(0);

    const atSecondWord = findActiveLineAndWord(timed, 2600);
    expect(atSecondWord.lineIndex).toBe(0);
    expect(atSecondWord.wordIndex).toBe(1);

    const atNextLine = findActiveLineAndWord(timed, 3100);
    expect(atNextLine.lineIndex).toBe(1);
    expect(atNextLine.wordIndex).toBe(0);
  });
});
