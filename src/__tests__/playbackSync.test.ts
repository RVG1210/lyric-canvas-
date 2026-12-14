import { describe, expect, it } from 'vitest';
import { PlaybackClock } from '../playbackSync';
import type { TrackInfo } from '../types';

const SAMPLE_TRACK: TrackInfo = {
  id: 'track-1',
  name: 'Test Track',
  artists: ['Artist'],
  artistIds: ['a1'],
  albumName: 'Album',
  albumArtUrl: null,
  durationMs: 180_000,
};

describe('PlaybackClock', () => {
  it('compensates for RTT/2 and interpolates smoothly via elapsed perf time', () => {
    const clock = new PlaybackClock();
    const metrics = clock.ingestPoll({
      track: SAMPLE_TRACK,
      isPlaying: true,
      progressMs: 10_000,
      requestStartPerfMs: 1000,
      responsePerfMs: 1100, // 100ms RTT -> +50ms compensation
      itemType: 'track',
    });

    expect(metrics.rttMs).toBe(100);
    expect(metrics.syncAction).toBe('snap-track');
    expect(clock.getCurrentTimeMs(1100)).toBe(10_050);
    expect(clock.getCurrentTimeMs(1600)).toBe(10_550);
  });

  it('ignores micro-jitter within 15ms deadband and slews moderate drift', () => {
    const clock = new PlaybackClock();
    clock.ingestPoll({
      track: SAMPLE_TRACK,
      isPlaying: true,
      progressMs: 10_000,
      requestStartPerfMs: 1000,
      responsePerfMs: 1000,
      itemType: 'track',
    });

    // 10ms drift -> deadband
    const deadband = clock.ingestPoll({
      track: SAMPLE_TRACK,
      isPlaying: true,
      progressMs: 11_010,
      requestStartPerfMs: 2000,
      responsePerfMs: 2000,
      itemType: 'track',
    });
    expect(deadband.syncAction).toBe('deadband');
    expect(clock.getCurrentTimeMs(2000)).toBe(11_000);

    // 100ms drift -> slew (40% correction -> 12040 instead of 12100 jump)
    const slew = clock.ingestPoll({
      track: SAMPLE_TRACK,
      isPlaying: true,
      progressMs: 12_100,
      requestStartPerfMs: 3000,
      responsePerfMs: 3000,
      itemType: 'track',
    });
    expect(slew.syncAction).toBe('slew');
    expect(clock.getCurrentTimeMs(3000)).toBe(12_040);
  });

  it('snaps immediately on user seek (>450ms jump)', () => {
    const clock = new PlaybackClock();
    clock.ingestPoll({
      track: SAMPLE_TRACK,
      isPlaying: true,
      progressMs: 10_000,
      requestStartPerfMs: 1000,
      responsePerfMs: 1000,
      itemType: 'track',
    });

    const seek = clock.ingestPoll({
      track: SAMPLE_TRACK,
      isPlaying: true,
      progressMs: 65_000,
      requestStartPerfMs: 2000,
      responsePerfMs: 2000,
      itemType: 'track',
    });

    expect(seek.syncAction).toBe('snap-seek');
    expect(clock.getCurrentTimeMs(2000)).toBe(65_000);
  });

  it('applies lyric offset and display pause freeze/resume cleanly', () => {
    const clock = new PlaybackClock(250);
    clock.ingestPoll({
      track: SAMPLE_TRACK,
      isPlaying: true,
      progressMs: 5000,
      requestStartPerfMs: 1000,
      responsePerfMs: 1000,
      itemType: 'track',
    });

    expect(clock.getCurrentTimeMs(1500)).toBe(5750);

    clock.setDisplayPaused(true, 1500);
    expect(clock.getCurrentTimeMs(3000)).toBe(5750);

    clock.setDisplayPaused(false, 3000);
    expect(clock.getCurrentTimeMs(3000)).toBe(7250);

    clock.nudgeLyricOffset(-300);
    expect(clock.getCurrentTimeMs(3000)).toBe(6950);
  });
});
