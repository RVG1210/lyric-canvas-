import { AnimatePresence, motion } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { isComplexScript } from './shared';

function KineticStackStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    palette,
    isAutoMode,
  } = state;

  const bg = isAutoMode ? palette.background : '#0A0A0E';
  const accent = isAutoMode ? palette.accent : '#B8FF00';
  const fg = isAutoMode ? palette.foreground : '#FFFFFF';

  const words = currentLine?.words ?? [];
  const wordCount = words.length;
  // Adaptive sizing so dense lines stack cleanly without overflowing vertically
  const stackFontSize =
    wordCount <= 3
      ? 'clamp(4rem, 12vw, 13rem)'
      : wordCount <= 5
        ? 'clamp(3rem, 8.5vw, 9rem)'
        : wordCount <= 8
          ? 'clamp(2.2rem, 5.8vw, 6.2rem)'
          : 'clamp(1.75rem, 4.2vw, 4.4rem)';

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[7vw] py-[6vh] transition-colors duration-700"
      style={{ backgroundColor: bg, color: fg }}
    >
      {/* Previous line fading out above */}
      <div className="min-h-[3.5rem] flex items-center">
        <AnimatePresence mode="wait">
          {prevLine?.text && (
            <motion.p
              key={`kprev-${prevLine.time}`}
              initial={{ opacity: 0.55, y: 14 }}
              animate={{ opacity: 0.28, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.4 }}
              className="gpu-layer font-display-sans font-bold text-xl md:text-3xl tracking-tight truncate max-w-[85vw]"
            >
              {prevLine.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Stacked words revealing sequentially synced to activeWordIndex */}
      <div className="flex-1 flex flex-col justify-center items-start gap-y-1 md:gap-y-2 my-4">
        {words.length > 0 ? (
          words.map((word, idx) => {
            const revealed = idx <= activeWordIndex || activeWordIndex < 0;
            const isActive = idx === activeWordIndex;

            return (
              <motion.div
                key={`${currentLine?.time}-stack-${idx}`}
                initial={{ opacity: 0, x: -36, y: 18, scale: 0.96 }}
                animate={{
                  opacity: revealed ? (isActive ? 1 : 0.72) : 0.14,
                  x: revealed ? 0 : -14,
                  y: revealed ? 0 : 12,
                  scale: isActive ? 1.03 : 1,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 380,
                  damping: 28,
                }}
                className="gpu-layer origin-left font-display-sans font-extrabold uppercase tracking-[-0.035em] leading-[0.94]"
                style={{
                  fontSize: stackFontSize,
                  color: isActive ? accent : fg,
                  ...(isComplexScript(word.text)
                    ? { letterSpacing: '0em', lineHeight: 1.15 }
                    : {}),
                }}
              >
                {word.text}
              </motion.div>
            );
          })
        ) : (
          <div className="font-display-sans font-bold text-4xl md:text-6xl opacity-25 tracking-tight">
            •••
          </div>
        )}
      </div>

      {/* Next line preview */}
      <div className="min-h-[3rem] flex items-center justify-end">
        <AnimatePresence mode="wait">
          {nextLine?.text && (
            <motion.p
              key={`knext-${nextLine.time}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 0.36, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35 }}
              className="gpu-layer font-display-sans font-semibold text-base md:text-2xl tracking-tight truncate max-w-[80vw] text-right"
            >
              {nextLine.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export const KineticStackStyle: LyricStyleDefinition = {
  id: 'kinetic-stack',
  name: 'Kinetic Stack',
  shortLabel: 'Stack',
  description: 'Staggered stacked words sliding in word-by-word.',
  render: (state) => <KineticStackStage state={state} />,
};
