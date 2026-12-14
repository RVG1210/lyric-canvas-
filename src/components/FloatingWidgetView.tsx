import { motion, useTransform } from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import { Maximize2, Monitor, Pause, Play, Sparkles } from 'lucide-react';
import type { ColorPalette, TimedLyricLine, TrackInfo } from '../types';

interface FloatingWidgetViewProps {
  track: TrackInfo | null;
  currentLine: TimedLyricLine | null;
  nextLine: TimedLyricLine | null;
  activeWordIndex: number;
  progressMotionValue: MotionValue<number>;
  palette: ColorPalette;
  isPlaying: boolean;
  displayPaused: boolean;
  isDemoMode: boolean;
  onTogglePlay: () => void;
  onSwitchToNormal: () => void;
  onSwitchToWallpaper: () => void;
}

/**
 * Compact frosted-glass Floating Mini-Lyrics Pill rendered when macOS window
 * is in 'floating' mode (or previewed in browser).
 */
export function FloatingWidgetView({
  track,
  currentLine,
  nextLine,
  activeWordIndex,
  progressMotionValue,
  palette,
  isPlaying,
  displayPaused,
  isDemoMode,
  onTogglePlay,
  onSwitchToNormal,
  onSwitchToWallpaper,
}: FloatingWidgetViewProps) {
  const barScaleX = useTransform(progressMotionValue, [0, 1], [0, 1]);
  const accent = palette.vibrant || '#b8ff00';
  const words = currentLine?.words ?? [];

  return (
    <div className="w-full h-full flex items-center justify-center p-1.5 bg-transparent">
      <div
        className="relative w-full h-full rounded-[26px] bg-zinc-950/82 backdrop-blur-2xl border border-white/18 shadow-2xl px-4 py-3 flex items-center gap-3.5 overflow-hidden text-white group"
        style={{
          boxShadow: `0 12px 40px rgba(0,0,0,0.65), inset 0 0 0 1px ${accent}33`,
        }}
      >
        {/* Subtle ambient accent glow */}
        <div
          aria-hidden="true"
          className="absolute -left-8 -top-8 w-36 h-36 rounded-full opacity-25 blur-2xl pointer-events-none"
          style={{ backgroundColor: accent }}
        />

        {/* Album art */}
        {track?.albumArtUrl ? (
          <img
            src={track.albumArtUrl}
            alt={track.name}
            className="relative z-10 w-14 h-14 rounded-2xl object-cover border border-white/15 shrink-0 shadow-md"
          />
        ) : (
          <div className="relative z-10 w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#b8ff00]" />
          </div>
        )}

        {/* Active lyric & next line */}
        <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-white/50 truncate">
              {track ? `${track.name} · ${track.artists[0] ?? ''}` : 'Waiting for Spotify'}
            </span>
          </div>

          <div className="font-display-sans font-extrabold text-base sm:text-lg leading-tight truncate">
            {words.length > 0 ? (
              words.map((w, idx) => (
                <span
                  key={`${currentLine?.time}-fw-${idx}`}
                  style={{
                    color:
                      idx === activeWordIndex
                        ? accent
                        : idx < activeWordIndex
                          ? '#FFFFFF'
                          : 'rgba(255,255,255,0.45)',
                  }}
                >
                  {w.text}
                  {idx < words.length - 1 ? ' ' : ''}
                </span>
              ))
            ) : (
              <span className="text-white/75">
                {currentLine?.text || (track ? '•••' : 'Play music to start')}
              </span>
            )}
          </div>

          {nextLine?.text && (
            <p className="text-xs text-white/40 truncate mt-0.5">{nextLine.text}</p>
          )}
        </div>

        {/* Hover micro-controls (non-draggable buttons inside draggable window) */}
        <div className="relative z-20 flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
          {!isDemoMode && (
            <button
              type="button"
              onClick={onTogglePlay}
              title={isPlaying ? 'Pause' : 'Play'}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
            >
              {isPlaying && !displayPaused ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToWallpaper}
            title="Switch to Mac Desktop Wallpaper Mode (W)"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onSwitchToNormal}
            title="Expand to Full Stage"
            className="p-2 rounded-xl bg-[#b8ff00] text-black hover:brightness-105 transition"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom line progress hairline */}
        <motion.div
          style={{ scaleX: barScaleX, backgroundColor: accent }}
          className="gpu-layer absolute bottom-0 left-5 right-5 h-[2px] origin-left rounded-full opacity-85"
        />
      </div>
    </div>
  );
}
