import { AnimatePresence, motion } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

const DEFAULT_LIME = '#B8FF00';
const DEFAULT_INK = '#09090B';

function BoldPopStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    palette,
    isAutoMode,
    track,
  } = state;

  const bgColor = isAutoMode ? palette.accent : DEFAULT_LIME;
  const fgColor = isAutoMode ? palette.accentForeground : DEFAULT_INK;

  const words = currentLine?.words ?? [];
  const safeWordIdx =
    activeWordIndex >= 0 && activeWordIndex < words.length ? activeWordIndex : 0;
  const activeWord = words[safeWordIdx];
  const heroText = activeWord?.text ?? currentLine?.text ?? '•••';

  const trackLabel = track
    ? `${track.name.toUpperCase()} — ${track.artists.join(', ').toUpperCase()}`
    : 'LYRIC CANVAS';

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[6vw] py-[5vh] transition-colors duration-700"
      style={{ backgroundColor: bgColor, color: fgColor }}
    >
      {/* Top label pill */}
      <div className="flex items-center justify-between gap-4 z-10">
        <div
          className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full text-xs md:text-sm font-mono-tech font-semibold tracking-[0.18em] uppercase border"
          style={{
            borderColor: fgColor,
            backgroundColor: 'rgba(0,0,0,0.06)',
          }}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: fgColor }}
          />
          <span className="truncate max-w-[65vw]">{trackLabel}</span>
        </div>

        {prevLine?.text ? (
          <motion.p
            key={`prev-${prevLine.time}`}
            initial={{ opacity: 0.6, y: 8 }}
            animate={{ opacity: 0.38, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="hidden md:block text-sm lg:text-base font-semibold tracking-tight truncate max-w-[35vw] text-right"
          >
            {prevLine.text}
          </motion.p>
        ) : null}
      </div>

      {/* Center giant popping word */}
      <div className="flex-1 flex items-center justify-center z-10 my-4">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={`${currentLine?.time ?? 'none'}-${safeWordIdx}-${heroText}`}
            initial={{ scale: 0.68, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 1.12, opacity: 0, y: -16 }}
            transition={{
              type: 'spring',
              stiffness: 520,
              damping: 26,
              mass: 0.72,
            }}
            className="gpu-layer font-display-sans font-extrabold uppercase tracking-[-0.045em] leading-[0.88] text-center break-words max-w-[92vw]"
            style={heroWordTypographyStyle(heroText)}
          >
            {heroText}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom full-line context + next line preview */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 z-10">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 max-w-[70vw]">
          {words.length > 0 ? (
            words.map((w, idx) => {
              const isActive = idx === safeWordIdx;
              const isPast = idx < safeWordIdx;
              return (
                <span
                  key={`${currentLine?.time}-${idx}`}
                  className="text-lg md:text-2xl lg:text-3xl font-bold tracking-tight transition-opacity duration-150"
                  style={{
                    opacity: isActive ? 1 : isPast ? 0.6 : 0.28,
                    textDecoration: isActive ? 'underline' : 'none',
                    textUnderlineOffset: '6px',
                    textDecorationThickness: '3px',
                  }}
                >
                  {w.text}
                </span>
              );
            })
          ) : (
            <span className="text-xl font-bold opacity-40">Instrumental</span>
          )}
        </div>

        {nextLine?.text ? (
          <motion.div
            key={`next-${nextLine.time}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 0.48, y: 0 }}
            transition={{ duration: 0.3 }}
            className="text-sm md:text-base lg:text-lg font-semibold tracking-tight md:text-right max-w-[40vw] truncate"
          >
            NEXT → {nextLine.text}
          </motion.div>
        ) : null}
      </div>
    </div>
  );
}

export const BoldPopStyle: LyricStyleDefinition = {
  id: 'bold-pop',
  name: 'Bold Pop',
  shortLabel: 'Bold Pop',
  description: 'Giant popping sans-serif words on a vivid solid canvas.',
  render: (state) => <BoldPopStage state={state} />,
};
