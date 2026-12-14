import { describe, expect, it } from 'vitest';
import { analyzeLineImagery, buildLocalVisualRecipe } from '../aiVisualEngine';
import { DEFAULT_PALETTE } from '../colorPalette';
import { attachWordTimings } from '../wordTiming';
import type { TrackInfo } from '../types';

const SAMPLE_TRACK: TrackInfo = {
  id: 'aura-1',
  name: 'Late Night Drive',
  artists: ['Test'],
  artistIds: ['a1'],
  albumName: 'Nocturne',
  albumArtUrl: null,
  durationMs: 180_000,
};

describe('aiVisualEngine (Aura Engine)', () => {
  it('detects per-line visual imagery across English and Hindi/Punjabi lyrics', () => {
    expect(analyzeLineImagery('Dancing in the pouring rain and thunder').rain).toBe(true);
    expect(analyzeLineImagery('बारिश की बूंदें गिरती हैं').rain).toBe(true);
    expect(analyzeLineImagery('चाँद और तारे आसमान में').stars).toBe(true);
    expect(analyzeLineImagery('Ocean waves crash beneath the city lights')).toMatchObject({
      ocean: true,
      city: true,
    });
  });

  it('picks Main-Character Aura presets cleanly from song energy, tempo, and mood', () => {
    const lines = attachWordTimings(
      [
        { time: 1000, text: 'Quiet midnight drive' },
        { time: 4000, text: 'Streetlights fading slow' },
      ],
      180_000
    );

    const a24 = buildLocalVisualRecipe(SAMPLE_TRACK, lines, DEFAULT_PALETTE, {
      energy: 0.35,
      valence: 0.3,
      tempo: 82,
      danceability: 0.4,
      acousticness: 0.72,
    });
    expect(a24.aura).toBe('a24-film');

    const opium = buildLocalVisualRecipe(SAMPLE_TRACK, lines, DEFAULT_PALETTE, {
      energy: 0.9,
      valence: 0.2,
      tempo: 130,
      danceability: 0.72,
      acousticness: 0.05,
    });
    expect(opium.aura).toBe('opium-rage');

    const anime = buildLocalVisualRecipe(SAMPLE_TRACK, lines, DEFAULT_PALETTE, {
      energy: 0.82,
      valence: 0.65,
      tempo: 145,
      danceability: 0.75,
      acousticness: 0.04,
    });
    expect(anime.aura).toBe('anime-overdrive');

    const darkLuxe = buildLocalVisualRecipe(SAMPLE_TRACK, lines, DEFAULT_PALETTE, {
      energy: 0.64,
      valence: 0.52,
      tempo: 112,
      danceability: 0.7,
      acousticness: 0.15,
    });
    expect(darkLuxe.aura).toBe('dark-luxe');
  });
});
