import React from 'react';
import type { LineEmotionPoint } from '../emotionalArc';
import type { TimedLyricLine } from '../types';

interface EmotionArcBarProps {
  arc: LineEmotionPoint[];
  lines: TimedLyricLine[];
  currentLineIndex: number;
  visible: boolean;
  onSeekToMs?: (ms: number) => void;
}

export const EmotionArcBar: React.FC<EmotionArcBarProps> = ({
  arc,
  lines,
  currentLineIndex,
  visible,
  onSeekToMs,
}) => {
  if (arc.length === 0) return null;

  const activePoint =
    currentLineIndex >= 0 && currentLineIndex < arc.length
      ? arc[currentLineIndex]
      : arc[0];

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-3.5 py-1.5 rounded-full backdrop-blur-md border border-white/10 transition-all duration-300"
      style={{
        bottom: visible ? 92 : 12,
        backgroundColor: 'rgba(8, 8, 12, 0.55)',
        opacity: visible ? 0.92 : 0.28,
        pointerEvents: visible ? 'auto' : 'none',
        maxWidth: 'min(520px, 88vw)',
      }}
      title="Song Emotion Map — click any beat to jump"
    >
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className="inline-block w-2 h-2 rounded-full"
          style={{
            backgroundColor: activePoint.color,
            boxShadow: `0 0 10px ${activePoint.color}`,
          }}
        />
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/80">
          {activePoint.label}
        </span>
      </div>

      <div className="flex items-end gap-[2px] h-5 flex-1 min-w-[140px]">
        {arc.map((pt, idx) => {
          const isCurrent = idx === currentLineIndex;
          const isPast = idx < currentLineIndex;
          const heightPct = Math.round(24 + pt.intensity * 76);
          const line = lines[idx];
          return (
            <button
              key={`${idx}-${pt.mood}`}
              type="button"
              onClick={() => {
                if (line && onSeekToMs) onSeekToMs(line.time);
              }}
              title={line ? `${pt.label}: ${line.text}` : pt.label}
              className="flex-1 min-w-[2px] max-w-[10px] rounded-full transition-all duration-200 cursor-pointer border-0 p-0"
              style={{
                height: `${heightPct}%`,
                backgroundColor: pt.color,
                opacity: isCurrent ? 1 : isPast ? 0.58 : 0.25,
                transform: isCurrent ? 'scaleY(1.18)' : 'scaleY(1)',
                boxShadow: isCurrent ? `0 0 8px ${pt.color}` : 'none',
              }}
            />
          );
        })}
      </div>
    </div>
  );
};
