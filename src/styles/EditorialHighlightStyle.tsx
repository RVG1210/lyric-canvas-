import { AnimatePresence, motion, useTransform } from 'framer-motion';
import { useMemo } from 'react';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle, pickEditorialFocusWord } from './shared';

function EditorialHighlightStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    allLines,
    currentLineIndex,
    activeWordIndex,
    progressMotionValue,
    palette,
    isAutoMode,
    track,
  } = state;

  const markerScaleX = useTransform(progressMotionValue, [0, 1], [0.06, 1]);

  // Keep a dense readable window around the active line so 4K DOM stays light & fast
  const visibleWindow = useMemo(() => {
    if (allLines.length === 0) return [];
    const anchor = currentLineIndex >= 0 ? currentLineIndex : 0;
    const start = Math.max(0, anchor - 14);
    const end = Math.min(allLines.length, start + 34);
    return allLines.slice(start, end).map((line, i) => ({
      line,
      globalIndex: start + i,
    }));
  }, [allLines, currentLineIndex]);

  const focusWord = useMemo(
    () => pickEditorialFocusWord(currentLine, activeWordIndex),
    [currentLine, activeWordIndex]
  );

  const paperBg = isAutoMode && !palette.isDarkBackground ? palette.background : '#F7F4EC';
  const inkColor = '#111111';
  const markerColor = '#FFE600';

  return (
    <div
      className="relative w-full h-full overflow-hidden flex items-center justify-center"
      style={{ backgroundColor: paperBg, color: inkColor }}
    >
      {/* Dense serif body text wall in the background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 px-[4vw] py-[4vh] columns-1 md:columns-2 lg:columns-3 gap-10 overflow-hidden pointer-events-none"
      >
        {visibleWindow.map(({ line, globalIndex }) => {
          if (!line.text) return null;
          const isCurrent = globalIndex === currentLineIndex;
          const isPast = globalIndex < currentLineIndex;

          return (
            <p
              key={`${line.time}-${globalIndex}`}
              className="relative font-editorial text-lg md:text-xl lg:text-2xl leading-[1.45] mb-3 break-inside-avoid transition-opacity duration-300"
              style={{
                opacity: isCurrent ? 0.98 : isPast ? 0.24 : 0.34,
                fontWeight: isCurrent ? 700 : 400,
              }}
            >
              {isCurrent && (
                <motion.span
                  className="gpu-layer absolute inset-y-0 -inset-x-1.5 origin-left rounded-sm -z-10"
                  style={{
                    backgroundColor: markerColor,
                    scaleX: markerScaleX,
                  }}
                />
              )}
              <span className="relative z-10">{line.text}</span>
            </p>
          );
        })}
      </div>

      {/* Subtle editorial vignette to frame centerpiece */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, rgba(247,244,236,0.92) 0%, rgba(247,244,236,0.68) 42%, rgba(247,244,236,0.08) 85%)',
        }}
      />

      {/* Giant Didone-style centerpiece */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-[6vw] max-w-[92vw]">
        {track && (
          <div className="mb-4 text-[11px] md:text-xs font-mono-tech uppercase tracking-[0.28em] text-black/60 border-b border-black/20 pb-2 px-4">
            {track.artists.join(', ')} — {track.name}
          </div>
        )}

        {prevLine?.text && (
          <p className="font-editorial italic text-sm md:text-lg text-black/45 mb-3 max-w-2xl truncate">
            “{prevLine.text}”
          </p>
        )}

        <AnimatePresence mode="wait">
          <motion.h1
            key={`${currentLine?.time ?? 'idle'}-${focusWord}`}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 1.02 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="gpu-layer font-didone font-black tracking-[-0.03em] leading-[0.9] text-black"
            style={heroWordTypographyStyle(focusWord || 'LYRICS')}
          >
            {focusWord || '···'}
          </motion.h1>
        </AnimatePresence>

        {/* Current line printed below the Didone hero with active marker word */}
        {currentLine?.text && (
          <div className="mt-6 flex flex-wrap justify-center gap-x-2 gap-y-1 max-w-4xl">
            {currentLine.words.map((w, idx) => {
              const isWordActive = idx === activeWordIndex;
              return (
                <span
                  key={`${currentLine.time}-ed-${idx}`}
                  className="font-editorial text-xl md:text-3xl lg:text-4xl px-1.5 py-0.5 transition-colors duration-150"
                  style={{
                    backgroundColor: isWordActive ? markerColor : 'transparent',
                    fontWeight: isWordActive ? 700 : 500,
                    color: '#111111',
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        )}

        {nextLine?.text && (
          <p className="mt-5 font-editorial text-xs md:text-base text-black/45 max-w-xl truncate">
            {nextLine.text}
          </p>
        )}
      </div>
    </div>
  );
}

export const EditorialHighlightStyle: LyricStyleDefinition = {
  id: 'editorial-highlight',
  name: 'Editorial Highlight',
  shortLabel: 'Editorial',
  description: 'Serif text wall with yellow marker sweep & giant Didone hero.',
  render: (state) => <EditorialHighlightStage state={state} />,
};
