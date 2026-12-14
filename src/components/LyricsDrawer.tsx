import { useEffect, useRef } from 'react';
import { Clock, Download, Hand, RotateCcw, Save, Sparkles, X } from 'lucide-react';
import type { TimedLyricLine } from '../types';

interface LyricsDrawerProps {
  open: boolean;
  onClose: () => void;
  lines: TimedLyricLine[];
  currentLineIndex: number;
  isEstimated: boolean;
  onSeekToLine: (timeMs: number) => void;
  accentColor: string;
  tapAuthorActive?: boolean;
  tapCursor?: {
    lineIndex: number;
    wordIndex: number;
    done: boolean;
    totalTapped: number;
  } | null;
  hasCustomLrc?: boolean;
  onStartTapAuthor?: (startLineIndex: number) => void;
  onTapWord?: () => void;
  onSaveTapAuthor?: () => void;
  onCancelTapAuthor?: () => void;
  onDownloadLrc?: () => void;
  onClearCustomLrc?: () => void;
}

function formatTimestamp(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function LyricsDrawer({
  open,
  onClose,
  lines,
  currentLineIndex,
  isEstimated,
  onSeekToLine,
  accentColor,
  tapAuthorActive = false,
  tapCursor = null,
  hasCustomLrc = false,
  onStartTapAuthor,
  onTapWord,
  onSaveTapAuthor,
  onCancelTapAuthor,
  onDownloadLrc,
  onClearCustomLrc,
}: LyricsDrawerProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const focusLineIdx = tapAuthorActive && tapCursor ? tapCursor.lineIndex : currentLineIndex;

  useEffect(() => {
    if (open && activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [open, focusLineIdx]);

  if (!open) return null;

  const targetTapLine =
    tapAuthorActive && tapCursor && !tapCursor.done
      ? lines[tapCursor.lineIndex]
      : null;
  const targetTapWord =
    targetTapLine && tapCursor ? targetTapLine.words[tapCursor.wordIndex] : null;

  return (
    <aside className="fixed top-4 right-4 bottom-24 z-50 w-[min(92vw,390px)] rounded-2xl bg-zinc-950/90 backdrop-blur-2xl border border-white/15 shadow-2xl flex flex-col overflow-hidden text-white">
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display-sans font-bold text-sm tracking-tight">
              {tapAuthorActive ? 'Studio Tap-to-Author' : 'Click Any Line to Seek'}
            </h3>
            {hasCustomLrc && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-400/20 text-emerald-300 font-mono-tech text-[9px] uppercase tracking-wider">
                Custom LRC
              </span>
            )}
          </div>
          <p className="font-mono-tech text-[10px] uppercase tracking-wider text-white/45">
            {tapAuthorActive
              ? `${tapCursor?.totalTapped ?? 0} words stamped · Press [Y] on vocal beat`
              : isEstimated
                ? 'Estimated Sync · Press T to Align or Tap-Author'
                : `${lines.length} Synced Lines`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close Lyrics Drawer (G)"
          className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {lines.length > 0 && (
        <div className="px-3 py-2.5 border-b border-white/10 bg-white/[0.03] space-y-2">
          {!tapAuthorActive ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {onStartTapAuthor && (
                <button
                  type="button"
                  onClick={() => onStartTapAuthor(Math.max(0, currentLineIndex))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#b8ff00]" />
                  Tap-to-Author Words
                </button>
              )}
              {onDownloadLrc && (
                <button
                  type="button"
                  onClick={onDownloadLrc}
                  title="Download Enhanced .lrc file"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-mono-tech text-white/80 transition"
                >
                  <Download className="w-3 h-3" />
                  .LRC
                </button>
              )}
              {hasCustomLrc && onClearCustomLrc && (
                <button
                  type="button"
                  onClick={onClearCustomLrc}
                  title="Revert to LRCLIB lyrics"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-[11px] text-red-200 transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/50 border border-white/10 px-3 py-2">
                <div className="min-w-0">
                  <div className="font-mono-tech text-[9px] uppercase tracking-widest text-white/45">
                    {tapCursor?.done ? 'All words stamped' : 'Next Word To Stamp [Y]'}
                  </div>
                  <div
                    className="font-display-sans font-bold text-base truncate"
                    style={{ color: accentColor }}
                  >
                    {tapCursor?.done
                      ? 'Ready to save!'
                      : targetTapWord?.text ?? '•••'}
                  </div>
                </div>
                {onTapWord && !tapCursor?.done && (
                  <button
                    type="button"
                    onClick={onTapWord}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#b8ff00] text-black font-bold text-xs shadow hover:brightness-105 active:scale-95 transition"
                  >
                    <Hand className="w-3.5 h-3.5" />
                    Tap [Y]
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {onSaveTapAuthor && (
                  <button
                    type="button"
                    onClick={onSaveTapAuthor}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-400 text-black font-semibold text-xs hover:brightness-105 transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Enhanced LRC
                  </button>
                )}
                {onCancelTapAuthor && (
                  <button
                    type="button"
                    onClick={onCancelTapAuthor}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white/80 transition"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {lines.length === 0 ? (
          <div className="p-6 text-center text-xs text-white/45 font-mono-tech">
            No lyrics loaded for this track.
          </div>
        ) : (
          lines.map((line, idx) => {
            const isActive = idx === focusLineIdx;
            const isCursorLine = tapAuthorActive && tapCursor && idx === tapCursor.lineIndex;
            return (
              <button
                key={`${line.time}-${idx}`}
                ref={isActive ? activeRef : undefined}
                type="button"
                onClick={() => onSeekToLine(line.time)}
                className={`w-full text-left px-3 py-2 rounded-xl transition flex items-start gap-2.5 group ${
                  isActive
                    ? 'bg-white/12 text-white'
                    : 'hover:bg-white/6 text-white/60 hover:text-white'
                }`}
              >
                <span
                  className="font-mono-tech text-[10px] mt-1 shrink-0 inline-flex items-center gap-1 opacity-60"
                  style={{ color: isActive ? accentColor : undefined }}
                >
                  <Clock className="w-2.5 h-2.5" />
                  {formatTimestamp(line.time)}
                </span>
                {isCursorLine && line.words.length > 0 ? (
                  <span className="text-sm leading-snug font-medium flex flex-wrap gap-1">
                    {line.words.map((w, wIdx) => {
                      const isTarget = wIdx === tapCursor?.wordIndex;
                      const isDoneWord = wIdx < (tapCursor?.wordIndex ?? 0);
                      return (
                        <span
                          key={`${idx}-${wIdx}`}
                          className={`px-1 rounded ${
                            isTarget
                              ? 'bg-[#b8ff00] text-black font-bold'
                              : isDoneWord
                                ? 'text-emerald-300'
                                : 'text-white/75'
                          }`}
                        >
                          {w.text}
                        </span>
                      );
                    })}
                  </span>
                ) : (
                  <span
                    className={`text-sm leading-snug ${
                      isActive ? 'font-bold' : 'font-medium'
                    }`}
                    style={{ color: isActive ? accentColor : undefined }}
                  >
                    {line.text || '••• Instrumental •••'}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
