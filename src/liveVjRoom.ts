import type { ColorPalette, StyleId, TimedLyricLine, TrackInfo } from './types';

export interface VJRoomPayload {
  track: TrackInfo | null;
  lines: TimedLyricLine[];
  currentTimeMs: number;
  isPlaying: boolean;
  styleId: StyleId;
  palette: ColorPalette;
  shockwaveNonce: number;
  sentAtPerfMs: number;
}

const CHANNEL_NAME = 'lyric_canvas_vj_room';

export class LiveVJRoom {
  private channel: BroadcastChannel | null = null;
  private eventSource: EventSource | null = null;
  private role: 'idle' | 'host' | 'guest' = 'idle';

  public getRole(): 'idle' | 'host' | 'guest' {
    return this.role;
  }

  public startHost(): void {
    this.stop();
    this.role = 'host';
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
    }
  }

  public publish(payload: VJRoomPayload): void {
    if (this.role !== 'host') return;
    try {
      this.channel?.postMessage(payload);
    } catch {
      // ignore BroadcastChannel clone errors
    }

    // Also push to local Mac app VJ relay if running inside Lyric Canvas.app
    if (typeof fetch !== 'undefined') {
      void fetch('/api/vj/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
  }

  public startGuest(onMessage: (payload: VJRoomPayload) => void): void {
    this.stop();
    this.role = 'guest';

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (e) => {
        if (e.data) onMessage(e.data as VJRoomPayload);
      };
    }

    if (typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource('/api/vj/events');
        es.onmessage = (ev) => {
          try {
            const parsed = JSON.parse(ev.data) as VJRoomPayload;
            onMessage(parsed);
          } catch {
            // ignore malformed frame
          }
        };
        this.eventSource = es;
      } catch {
        // ignore if not hosted on SSE server
      }
    }
  }

  public stop(): void {
    this.role = 'idle';
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}
