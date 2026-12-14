import type { PlaybackPollSample } from './types';

export interface SyncMetrics {
  rttMs: number;
  driftMs: number;
  syncAction: 'snap-track' | 'snap-state' | 'snap-seek' | 'slew' | 'deadband';
}

export interface ClockSnapshot {
  rawTimeMs: number;
  effectiveTimeMs: number;
  isPlaying: boolean;
  displayPaused: boolean;
  trackId: string | null;
  durationMs: number;
  lyricOffsetMs: number;
  metrics: SyncMetrics;
}

const DEADBAND_MS = 15;
const SEEK_THRESHOLD_MS = 450;
const SLEW_FACTOR = 0.4;
const MAX_RTT_COMPENSATION_MS = 2000;

/**
 * High-precision playback clock that interpolates Spotify's 1Hz polling
 * via requestAnimationFrame, compensates for network RTT/2, and applies
 * deadband + smooth slewing for minor clock drift while snapping on seeks.
 */
export class PlaybackClock {
  private trackId: string | null = null;
  private durationMs = 0;
  private isPlaying = false;
  private anchorProgressMs = 0;
  private anchorPerfMs = 0;
  private lyricOffsetMs = 0;
  private displayPaused = false;
  private pausedRawTimeMs: number | null = null;
  private lastMetrics: SyncMetrics = {
    rttMs: 0,
    driftMs: 0,
    syncAction: 'snap-track',
  };

  constructor(initialOffsetMs = 0) {
    this.lyricOffsetMs = initialOffsetMs;
  }

  public setLyricOffsetMs(offsetMs: number): void {
    this.lyricOffsetMs = Math.max(-5000, Math.min(5000, Math.round(offsetMs)));
  }

  public getLyricOffsetMs(): number {
    return this.lyricOffsetMs;
  }

  public nudgeLyricOffset(deltaMs: number): number {
    this.setLyricOffsetMs(this.lyricOffsetMs + deltaMs);
    return this.lyricOffsetMs;
  }

  public setDisplayPaused(paused: boolean, nowPerfMs = performance.now()): void {
    if (paused === this.displayPaused) return;
    if (paused) {
      this.pausedRawTimeMs = this.getRawTimeMs(nowPerfMs);
      this.displayPaused = true;
    } else {
      this.displayPaused = false;
      this.pausedRawTimeMs = null;
    }
  }

  public isDisplayPaused(): boolean {
    return this.displayPaused;
  }

  public reset(): void {
    this.trackId = null;
    this.durationMs = 0;
    this.isPlaying = false;
    this.anchorProgressMs = 0;
    this.anchorPerfMs = 0;
    this.pausedRawTimeMs = null;
    this.lastMetrics = { rttMs: 0, driftMs: 0, syncAction: 'snap-track' };
  }

  public ingestPoll(sample: PlaybackPollSample): SyncMetrics {
    const rttMs = Math.max(0, sample.responsePerfMs - sample.requestStartPerfMs);
    const latencyCompMs = sample.isPlaying
      ? Math.min(rttMs, MAX_RTT_COMPENSATION_MS) / 2
      : 0;
    const compensatedMs = Math.max(0, sample.progressMs + latencyCompMs);

    const incomingTrackId = sample.track?.id ?? null;
    const incomingDurationMs = sample.track?.durationMs ?? 0;

    // 1. Track changed (or cleared)
    if (incomingTrackId !== this.trackId) {
      this.trackId = incomingTrackId;
      this.durationMs = incomingDurationMs;
      this.isPlaying = sample.isPlaying;
      this.anchorProgressMs = compensatedMs;
      this.anchorPerfMs = sample.responsePerfMs;
      if (this.displayPaused) {
        this.pausedRawTimeMs = compensatedMs;
      }
      this.lastMetrics = { rttMs, driftMs: 0, syncAction: 'snap-track' };
      return this.lastMetrics;
    }

    this.durationMs = incomingDurationMs;

    // 2. Play/Pause state changed
    if (sample.isPlaying !== this.isPlaying) {
      this.isPlaying = sample.isPlaying;
      this.anchorProgressMs = sample.isPlaying ? compensatedMs : sample.progressMs;
      this.anchorPerfMs = sample.responsePerfMs;
      this.lastMetrics = { rttMs, driftMs: 0, syncAction: 'snap-state' };
      return this.lastMetrics;
    }

    // 3. Still paused: keep exact server progress
    if (!sample.isPlaying) {
      const driftMs = sample.progressMs - this.anchorProgressMs;
      this.anchorProgressMs = sample.progressMs;
      this.anchorPerfMs = sample.responsePerfMs;
      this.lastMetrics = {
        rttMs,
        driftMs,
        syncAction: Math.abs(driftMs) > SEEK_THRESHOLD_MS ? 'snap-seek' : 'deadband',
      };
      return this.lastMetrics;
    }

    // 4. Playing continuously: compare predicted vs compensated server position
    const predictedMs = this.getRawTimeMs(sample.responsePerfMs);
    const driftMs = compensatedMs - predictedMs;
    const absDrift = Math.abs(driftMs);

    if (absDrift > SEEK_THRESHOLD_MS) {
      // User scrubbed / sought in Spotify
      this.anchorProgressMs = compensatedMs;
      this.anchorPerfMs = sample.responsePerfMs;
      this.lastMetrics = { rttMs, driftMs, syncAction: 'snap-seek' };
    } else if (absDrift <= DEADBAND_MS) {
      // Micro-jitter within 15ms: leave local clock untouched for silky motion
      this.lastMetrics = { rttMs, driftMs, syncAction: 'deadband' };
    } else {
      // Slew smoothly so lyrics never visibly jump
      this.anchorProgressMs = predictedMs + driftMs * SLEW_FACTOR;
      this.anchorPerfMs = sample.responsePerfMs;
      this.lastMetrics = { rttMs, driftMs, syncAction: 'slew' };
    }

    return this.lastMetrics;
  }

  public getRawTimeMs(nowPerfMs = performance.now()): number {
    if (this.displayPaused && this.pausedRawTimeMs !== null) {
      return this.pausedRawTimeMs;
    }
    if (!this.isPlaying) {
      return this.clampDuration(this.anchorProgressMs);
    }
    const elapsed = Math.max(0, nowPerfMs - this.anchorPerfMs);
    return this.clampDuration(this.anchorProgressMs + elapsed);
  }

  public getCurrentTimeMs(nowPerfMs = performance.now()): number {
    const raw = this.getRawTimeMs(nowPerfMs);
    const adjusted = raw + this.lyricOffsetMs;
    if (this.durationMs > 0) {
      return Math.max(0, Math.min(this.durationMs, adjusted));
    }
    return Math.max(0, adjusted);
  }

  public getSnapshot(nowPerfMs = performance.now()): ClockSnapshot {
    const rawTimeMs = this.getRawTimeMs(nowPerfMs);
    return {
      rawTimeMs,
      effectiveTimeMs: this.getCurrentTimeMs(nowPerfMs),
      isPlaying: this.isPlaying,
      displayPaused: this.displayPaused,
      trackId: this.trackId,
      durationMs: this.durationMs,
      lyricOffsetMs: this.lyricOffsetMs,
      metrics: this.lastMetrics,
    };
  }

  private clampDuration(ms: number): number {
    if (this.durationMs > 0) {
      return Math.max(0, Math.min(this.durationMs, ms));
    }
    return Math.max(0, ms);
  }
}
