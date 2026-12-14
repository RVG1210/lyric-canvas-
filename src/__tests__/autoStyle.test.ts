import { describe, expect, it } from 'vitest';
import { selectAutoStyle } from '../autoStyle';
import { LYRIC_STYLES } from '../styles';
import type { TrackInfo } from '../types';

const TRACK: TrackInfo = {
  id: 'xyz123',
  name: 'Midnight Signal',
  artists: ['Test'],
  artistIds: ['a1'],
  albumName: 'Album',
  albumArtUrl: null,
  durationMs: 200_000,
};

describe('selectAutoStyle', () => {
  it('picks styles based on Spotify AudioFeatures when present', () => {
    expect(
      selectAutoStyle(TRACK, {
        energy: 0.25,
        valence: 0.5,
        tempo: 80,
        danceability: 0.4,
        acousticness: 0.85,
      })
    ).toBe('editorial-highlight');

    expect(
      selectAutoStyle(TRACK, {
        energy: 0.88,
        valence: 0.2,
        tempo: 124,
        danceability: 0.6,
        acousticness: 0.05,
      })
    ).toBe('glitch-pulse');

    expect(
      selectAutoStyle(TRACK, {
        energy: 0.9,
        valence: 0.6,
        tempo: 140,
        danceability: 0.6,
        acousticness: 0.05,
      })
    ).toBe('warp-tunnel');

    expect(
      selectAutoStyle(TRACK, {
        energy: 0.85,
        valence: 0.8,
        tempo: 122,
        danceability: 0.82,
        acousticness: 0.1,
      })
    ).toBe('bold-pop');
  });

  it('falls back to genre heuristics and deterministic hash when features are unavailable', () => {
    expect(selectAutoStyle(TRACK, null, ['indie folk'])).toBe('editorial-highlight');
    expect(selectAutoStyle(TRACK, null, ['cyberpunk electronic'])).toBe('glitch-pulse');

    const first = selectAutoStyle(TRACK, null, []);
    const second = selectAutoStyle(TRACK, null, []);
    expect(first).toBe(second);
  });

  it('registers all 22 pluggable kinetic styles cleanly', () => {
    expect(LYRIC_STYLES).toHaveLength(22);
    const ids = new Set(LYRIC_STYLES.map((s) => s.id));
    expect(ids.size).toBe(22);
    for (const style of LYRIC_STYLES) {
      expect(typeof style.render).toBe('function');
      expect(style.name.length).toBeGreaterThan(0);
    }
  });
});
