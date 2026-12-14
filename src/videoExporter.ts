import type { ColorPalette, TimedLyricLine, TrackInfo } from './types';
import { findActiveLineAndWord } from './wordTiming';

export type ExportAspectRatio = '16:9' | '9:16';

export interface VideoExportStateProvider {
  getTimeMs: () => number;
  getLines: () => TimedLyricLine[];
  getTrack: () => TrackInfo | null;
  getPalette: () => ColorPalette;
}

function pickSupportedMime(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

export class LyricVideoExporter {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private rafId = 0;
  private stream: MediaStream | null = null;
  private active = false;
  private ext = 'mp4';

  public isRecording(): boolean {
    return this.active;
  }

  public start(
    aspect: ExportAspectRatio,
    provider: VideoExportStateProvider,
    onSaved?: (filename: string) => void,
    onError?: (msg: string) => void
  ): void {
    if (this.active) return;

    const width = aspect === '9:16' ? 1080 : 1920;
    const height = aspect === '9:16' ? 1920 : 1080;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      onError?.('Video capture is not supported in this browser.');
      return;
    }

    const { mimeType, ext } = pickSupportedMime();
    this.ext = ext;
    const stream = canvas.captureStream(60);

    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 10_000_000 })
        : new MediaRecorder(stream);
    } catch {
      onError?.('Failed to initialize MediaRecorder.');
      return;
    }

    this.chunks = [];
    this.stream = stream;
    this.recorder = recorder;
    this.active = true;

    // Preload album art for clean compositing
    let cachedImg: HTMLImageElement | null = null;
    let cachedUrl: string | null = null;

    const renderFrame = () => {
      if (!this.active) return;

      const track = provider.getTrack();
      const palette = provider.getPalette();
      const lines = provider.getLines();
      const timeMs = provider.getTimeMs();
      const pos = findActiveLineAndWord(lines, timeMs);

      if (track?.albumArtUrl && track.albumArtUrl !== cachedUrl) {
        cachedUrl = track.albumArtUrl;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          cachedImg = img;
        };
        img.src = track.albumArtUrl;
      }

      // 1. Background: grab live stage canvas if present, else dark atmospheric wash
      ctx.fillStyle = '#050508';
      ctx.fillRect(0, 0, width, height);

      const liveStageCanvas = document.querySelector('canvas');
      if (liveStageCanvas && liveStageCanvas.width > 0 && liveStageCanvas.height > 0) {
        try {
          const srcAspect = liveStageCanvas.width / liveStageCanvas.height;
          const dstAspect = width / height;
          let dw = width;
          let dh = height;
          let dx = 0;
          let dy = 0;
          if (srcAspect > dstAspect) {
            dw = height * srcAspect;
            dx = (width - dw) / 2;
          } else {
            dh = width / srcAspect;
            dy = (height - dh) / 2;
          }
          ctx.globalAlpha = 0.72;
          ctx.drawImage(liveStageCanvas, dx, dy, dw, dh);
          ctx.globalAlpha = 1;
        } catch {
          // Ignore tainted canvas if any
        }
      }

      // Vignette & color wash
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        width * 0.1,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.65
      );
      grad.addColorStop(0, 'rgba(5,5,10,0.38)');
      grad.addColorStop(1, 'rgba(3,3,6,0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // 2. 4-Quadrant Ambilight edge glow frame
      const accent = palette.vibrant || '#b8ff00';
      const secondary = palette.accent || '#00f0ff';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.45 + (1 - pos.wordProgress) * 0.45;
      ctx.strokeRect(3, 3, width - 6, height - 6);
      ctx.globalAlpha = 1;

      // 3. Top Header (Album Art + Track/Artist)
      const pad = Math.round(width * 0.065);
      if (cachedImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(pad, pad, 92, 92, 16);
        ctx.clip();
        ctx.drawImage(cachedImg, pad, pad, 92, 92);
        ctx.restore();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 32px "Syne", "Inter", sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(track?.name ?? 'Lyric Canvas', cachedImg ? pad + 112 : pad, pad + 12, width - pad * 2 - 120);

      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '600 22px "Inter", sans-serif';
      ctx.fillText(
        track?.artists.join(', ') ?? 'Kinetic Edit',
        cachedImg ? pad + 112 : pad,
        pad + 54,
        width - pad * 2 - 120
      );

      // 4. Center Hero Word & Full Synced Line
      const currentLine = pos.lineIndex >= 0 ? lines[pos.lineIndex] : null;
      const nextLine =
        pos.lineIndex >= 0 && pos.lineIndex + 1 < lines.length
          ? lines[pos.lineIndex + 1]
          : null;

      if (currentLine) {
        const activeWord =
          pos.wordIndex >= 0 && pos.wordIndex < currentLine.words.length
            ? currentLine.words[pos.wordIndex].text
            : currentLine.text;

        // Hero word
        const heroSize = aspect === '9:16' ? 124 : 156;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${heroSize}px "Syne", "Inter", sans-serif`;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 32;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(activeWord.toUpperCase(), width / 2, height * 0.46, width * 0.86);
        ctx.shadowBlur = 0;

        // Word-by-word full line below
        const lineFontSize = aspect === '9:16' ? 42 : 48;
        ctx.font = `700 ${lineFontSize}px "Inter", sans-serif`;
        const fullText = currentLine.text;
        const totalW = ctx.measureText(fullText).width;
        let cursorX = width / 2 - Math.min(totalW, width * 0.84) / 2;
        const lineY = height * 0.59;

        if (totalW <= width * 0.86 && currentLine.words.length > 0) {
          ctx.textAlign = 'left';
          for (let i = 0; i < currentLine.words.length; i++) {
            const wText =
              currentLine.words[i].text +
              (i < currentLine.words.length - 1 ? ' ' : '');
            ctx.fillStyle =
              i === pos.wordIndex
                ? accent
                : i < pos.wordIndex
                  ? '#FFFFFF'
                  : 'rgba(255,255,255,0.35)';
            ctx.fillText(wText, cursorX, lineY);
            cursorX += ctx.measureText(wText).width;
          }
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(fullText, width / 2, lineY, width * 0.86);
        }
      }

      if (nextLine?.text) {
        ctx.textAlign = 'center';
        ctx.font = '600 28px "Inter", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillText(nextLine.text, width / 2, height * 0.72, width * 0.82);
      }

      // 5. Bottom progress bar
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(pad, height - pad, width - pad * 2, 5);
      ctx.fillStyle = secondary;
      ctx.fillRect(pad, height - pad, (width - pad * 2) * pos.lineProgress, 5);

      this.rafId = window.requestAnimationFrame(renderFrame);
    };

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        this.chunks.push(e.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(this.chunks, {
        type: mimeType || 'video/webm',
      });
      const safeTitle = (provider.getTrack()?.name ?? 'clip')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 32);
      const filename = `LyricCanvas_${safeTitle}_${aspect.replace(':', 'x')}.${this.ext}`;

      const bridge = (
        window as unknown as {
          webkit?: {
            messageHandlers?: {
              lyricCanvas?: { postMessage: (msg: unknown) => void };
            };
          };
        }
      ).webkit?.messageHandlers?.lyricCanvas;

      if (bridge) {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result ?? '');
          const base64 = dataUrl.split(',')[1] ?? '';
          if (base64) {
            bridge.postMessage({ action: 'saveClip', filename, base64 });
            onSaved?.(filename);
          }
        };
        reader.readAsDataURL(blob);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        onSaved?.(filename);
      }

      this.cleanup();
    };

    recorder.start(250);
    this.rafId = window.requestAnimationFrame(renderFrame);
  }

  public stop(): void {
    if (!this.active) return;
    this.active = false;
    window.cancelAnimationFrame(this.rafId);
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    } else {
      this.cleanup();
    }
  }

  private cleanup(): void {
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    this.recorder = null;
    this.chunks = [];
  }
}
