import { describe, expect, it } from 'vitest';
import { analyzeEmotionalArc } from '../emotionalArc';
import { attachWordTimings } from '../wordTiming';

describe('emotionalArc', () => {
  it('classifies euphoric, tense, heartbroken, and nostalgic lines with smoothed intensities', () => {
    const timed = attachWordTimings(
      [
        { time: 1000, text: 'I remember that summer night back home' },
        { time: 5000, text: 'Run through the storm and thunder!' },
        { time: 9000, text: 'We shine so bright and free tonight!' },
        { time: 13000, text: 'Left alone with tears and broken pain' },
      ],
      18000
    );

    const arc = analyzeEmotionalArc(timed);
    expect(arc).toHaveLength(4);
    expect(arc[0].mood).toBe('nostalgic');
    expect(arc[1].mood).toBe('tense');
    expect(arc[2].mood).toBe('euphoric');
    expect(arc[3].mood).toBe('heartbreak');
    expect(arc[2].valence).toBeGreaterThan(0.5);
    expect(arc[3].valence).toBeLessThan(-0.5);
  });
});
