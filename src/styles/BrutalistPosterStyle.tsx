import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

const POLARITIES = [
  { bg: '#FF2E00', fg: '#0A0A0A', border: '#0A0A0A' },
  { bg: '#0A0A0A', fg: '#F4F4F0', border: '#F4F4F0' },
  { bg: '#F4F4F0', fg: '#0A0A0A', border: '#0A0A0A' },
];

function BrutalistPosterStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    currentLineIndex,
    activeWordIndex,
    progressMotionValue,
    palette,
    isAutoMode,
    track,
  } = state;

  const polarityIndex = Math.abs(currentLineIndex) % POLARITIES.length;
  const scheme =
    isAutoMode && polarityIndex === 0
      ? { bg: palette.accent, fg: palette.accentForeground, border: palette.accentForeground }
      : POLARITIES[polarityIndex];

  const words = currentLine?.words ?? [];
  const safeIdx =
    activeWordIndex >= 0 && activeWordIndex < words.length ? activeWordIndex : 0;
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'NOISE';

  const topTickerText = prevLine?.text
    ? `${prevLine.text.toUpperCase()}  ✦  ${track?.name.toUpperCase() ?? 'LYRIC CANVAS'}  ✦  `
    : `${track?.name.toUpperCase() ?? 'LYRIC CANVAS'}  ✦  LIVE STAGE  ✦  `;

  const bottomTickerText = nextLine?.text
    ? `NEXT // ${nextLine.text.toUpperCase()}  ///  `
    : `LYRIC CANVAS  ///  BRUTALIST ZINE  ///  `;

  const barScaleX = useTransform(progressMotionValue, [0, 1], [0, 1]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: scheme.bg, color: scheme.fg }}
    >
      {/* Top Swiss marquee ticker */}
      <div
        className="w-full border-b-2 py-2.5 overflow-hidden whitespace-nowrap font-mono-tech font-bold text-xs md:text-sm tracking-[0.2em]"
        style={{ borderColor: scheme.border }}
      >
        <div className="gpu-layer inline-block animate-marquee-slow">
          <span>{topTickerText.repeat(6)}</span>
        </div>
      </div>

      {/* Registration crosshairs & index metadata */}
      <div className="px-[5vw] pt-4 flex items-center justify-between font-mono-tech text-xs md:text-sm font-bold uppercase tracking-widest">
        <span>+ FIG.{String(Math.max(1, currentLineIndex + 1)).padStart(3, '0')}</span>
        <span className="hidden sm:inline">
          {track ? `${track.artists.join(' / ')}` : 'POSTER MODE'}
        </span>
        <span>+ W{String(safeIdx + 1).padStart(2, '0')}/{String(Math.max(1, words.length)).padStart(2, '0')}</span>
      </div>

      {/* Center brutalist giant condensed block */}
      <div className="flex-1 flex flex-col items-center justify-center px-[4vw] overflow-hidden">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={`${currentLine?.time ?? 'idle'}-${safeIdx}-${activeWord}`}
            initial={{ opacity: 0, scaleY: 1.45, y: 20 }}
            animate={{ opacity: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, scaleY: 0.7, y: -20 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="gpu-layer font-condensed uppercase leading-[0.82] tracking-[-0.02em] text-center max-w-[94vw] break-words"
            style={heroWordTypographyStyle(activeWord)}
          >
            {activeWord}
          </motion.div>
        </AnimatePresence>

        {/* Stamped full-line boxes */}
        {words.length > 0 && (
          <div className="mt-8 flex flex-wrap justify-center gap-2 max-w-[88vw]">
            {words.map((w, idx) => {
              const isActive = idx === safeIdx;
              return (
                <span
                  key={`${currentLine?.time}-bp-${idx}`}
                  className="font-mono-tech font-bold uppercase text-xs md:text-lg px-2.5 py-1 border-2"
                  style={{
                    borderColor: scheme.border,
                    backgroundColor: isActive ? scheme.fg : 'transparent',
                    color: isActive ? scheme.bg : scheme.fg,
                    opacity: isActive ? 1 : idx < safeIdx ? 0.7 : 0.35,
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Sweeping Brutalist progress bar */}
      <div className="px-[5vw] pb-3">
        <div
          className="w-full h-3 border-2 overflow-hidden"
          style={{ borderColor: scheme.border }}
        >
          <motion.div
            className="gpu-layer h-full origin-left"
            style={{ backgroundColor: scheme.fg, scaleX: barScaleX }}
          />
        </div>
      </div>

      {/* Bottom reverse ticker */}
      <div
        className="w-full border-t-2 py-2.5 overflow-hidden whitespace-nowrap font-mono-tech font-bold text-xs md:text-sm tracking-[0.2em]"
        style={{ borderColor: scheme.border }}
      >
        <div className="gpu-layer inline-block animate-marquee-reverse">
          <span>{bottomTickerText.repeat(6)}</span>
        </div>
      </div>
    </div>
  );
}

export const BrutalistPosterStyle: LyricStyleDefinition = {
  id: 'brutalist-poster',
  name: 'Brutalist Poster',
  shortLabel: 'Poster',
  description: 'High-voltage Swiss concert poster flipping polarity with live tickers.',
  render: (state) => <BrutalistPosterStage state={state} />,
};
