import { describe, expect, it } from 'vitest';
import { analyzeSongSections, pickDirectorStyle } from '../directorMode';
import { attachWordTimings } from '../wordTiming';

describe('directorMode', () => {
  it('detects repeated chorus lines, dense climax lines, and selects distinct styles', () => {
    const timed = attachWordTimings(
      [
        { time: 1000, text: 'Soft opening line' },
        { time: 5000, text: 'Quiet verse walking alone' },
        { time: 9000, text: 'We shine bright tonight' },
        { time: 12000, text: 'Hold on through the fire' },
        { time: 15000, text: 'We shine bright tonight' },
        { time: 18000, text: 'Faster faster running through the static neon wire!' },
      ],
      22000
    );

    const analysis = analyzeSongSections(timed, {
      energy: 0.82,
      valence: 0.6,
      tempo: 130,
      danceability: 0.7,
      acousticness: 0.1,
    });

    expect(analysis.sections[0]).toBe('intro');
    expect(analysis.sections[1]).toBe('verse');
    expect(analysis.sections[2]).toBe('chorus');
    expect(analysis.sections[4]).toBe('chorus');
    expect(analysis.sections[5]).toBe('climax');

    expect(pickDirectorStyle(0, analysis, 'bold-pop')).toBe('mask-reveal');
    expect(pickDirectorStyle(2, analysis, 'bold-pop')).toBe('quantum-shatter');
    expect(pickDirectorStyle(5, analysis, 'bold-pop')).toBe('warp-tunnel');
  });
});
