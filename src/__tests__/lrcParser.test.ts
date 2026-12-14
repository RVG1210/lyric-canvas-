import { describe, expect, it } from 'vitest';
import {
  cleanTrackTitle,
  parseLRC,
  parsePlainLyrics,
  pickBestLrclibCandidate,
} from '../lyricsProvider';
import type { TrackInfo } from '../types';

describe('parseLRC', () => {
  it('parses standard 2-digit and 3-digit millisecond timestamps', () => {
    const lrc = `
      [ti:Test Song]
      [ar:Test Artist]
      [00:05.50]First line here
      [00:10.125]Second line here
      [01:02]Third line no ms
    `;
    const result = parseLRC(lrc);
    expect(result).toEqual([
      { time: 5500, text: 'First line here' },
      { time: 10125, text: 'Second line here' },
      { time: 62000, text: 'Third line no ms' },
    ]);
  });

  it('expands multiple timestamps on a single line and sorts chronologically', () => {
    const lrc = `
      [00:45.00][00:15.00]Repeated chorus line
      [00:30.00]Verse line
    `;
    const result = parseLRC(lrc);
    expect(result).toEqual([
      { time: 15000, text: 'Repeated chorus line' },
      { time: 30000, text: 'Verse line' },
      { time: 45000, text: 'Repeated chorus line' },
    ]);
  });

  it('applies global [offset:+/-ms] tag and clamps to >= 0', () => {
    const lrc = `
      [offset:+500]
      [00:00.30]Early line
      [00:05.00]Later line
    `;
    const result = parseLRC(lrc);
    expect(result).toEqual([
      { time: 0, text: 'Early line' },
      { time: 4500, text: 'Later line' },
    ]);
  });

  it('strips inline enhanced-LRC tags and deduplicates identical timestamps', () => {
    const lrc = `
      [00:12.00]
      [00:12.00]<00:12.00>Hello <00:12.40>world
    `;
    const result = parseLRC(lrc);
    expect(result).toEqual([{ time: 12000, text: 'Hello world' }]);
  });

  it('returns empty array for empty or non-timed text', () => {
    expect(parseLRC('')).toEqual([]);
    expect(parseLRC('[ar:Artist]\nJust plain text')).toEqual([]);
  });

  it('distributes unsynced plainLyrics across track duration as fallback', () => {
    const timed = parsePlainLyrics('Line one\nLine two is longer\nLine three', 60_000);
    expect(timed).toHaveLength(3);
    expect(timed[0].time).toBeGreaterThan(0);
    expect(timed[1].time).toBeGreaterThan(timed[0].time);
    expect(timed[2].time).toBeGreaterThan(timed[1].time);
    expect(timed[2].endTime).toBeLessThanOrEqual(60_000);
    expect(timed[0].words.length).toBe(2);
  });

  it('parses UTF-8 BOM and multilingual Hindi/Punjabi/Korean/Japanese/Arabic LRC lines', () => {
    const lrc = `\uFEFF[00:02.00]केसरिया तेरा इश्क़ है पिया
[00:06.50]ਤੇਰੇ ਨਾਮ ਦੀਆਂ ਧੁੰਨਾਂ
[00:10.00]밤편지처럼 너에게
[00:14.00]夜に駆ける`;
    const parsed = parseLRC(lrc);
    expect(parsed).toEqual([
      { time: 2000, text: 'केसरिया तेरा इश्क़ है पिया' },
      { time: 6500, text: 'ਤੇਰੇ ਨਾਮ ਦੀਆਂ ਧੁੰਨਾਂ' },
      { time: 10000, text: '밤편지처럼 너에게' },
      { time: 14000, text: '夜に駆ける' },
    ]);
  });

  it('cleans Spotify title suffixes and matches secondary artists in LRCLIB candidates', () => {
    expect(cleanTrackTitle('Kesariya (From "Brahmastra")')).toBe('Kesariya');
    expect(cleanTrackTitle('Softly (feat. Ikky)')).toBe('Softly');
    expect(cleanTrackTitle('Tum Hi Ho - Slowed + Reverb')).toBe('Tum Hi Ho');

    const track: TrackInfo = {
      id: 't1',
      name: 'Kesariya (From "Brahmastra")',
      artists: ['Pritam', 'Arijit Singh'],
      artistIds: ['p1', 'a1'],
      albumName: 'Brahmastra',
      albumArtUrl: null,
      durationMs: 268_000,
    };

    const picked = pickBestLrclibCandidate(
      [
        {
          trackName: 'Kesariya',
          artistName: 'Arijit Singh',
          duration: 248, // 20s movie edit difference
          syncedLyrics: '[00:05.00]मुझको इतना बताए कोई',
        },
        {
          trackName: 'Kesariya',
          artistName: 'Unknown Cover',
          duration: 268,
          plainLyrics: 'plain only',
        },
      ],
      track
    );

    expect(picked?.artistName).toBe('Arijit Singh');
    expect(picked?.syncedLyrics).toContain('मुझको');
  });
});
