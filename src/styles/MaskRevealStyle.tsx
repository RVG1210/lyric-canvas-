import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { isComplexScript } from './shared';

function MaskRevealStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    progressMotionValue,
    palette,
    isAutoMode,
    track,
  } = state;

  const bg = isAutoMode ? palette.background : '#0D0E12';
  const fg = isAutoMode ? palette.foreground : '#F5F5F7';
  const accent = isAutoMode ? palette.accent : '#E8FF59';

  // GPU clip-path wipe driven smoothly at 60fps
  const clipPath = useTransform(
    progressMotionValue,
    (p) => `inset(0 ${Math.max(0, (1 - p) * 100).toFixed(2)}% 0 0)`
  );
  const hairlineScaleX = useTransform(progressMotionValue, [0, 1], [0, 1]);

  const text = currentLine?.text || '•••';
  const lineLength = text.length;
  const lineFontSize =
    lineLength <= 18
      ? 'clamp(3.2rem, 8.2vw, 9rem)'
      : lineLength <= 34
        ? 'clamp(2.5rem, 6vw, 6.6rem)'
        : 'clamp(1.9rem, 4.4vw, 4.8rem)';

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[7vw] py-[6vh] transition-colors duration-700"
      style={{ backgroundColor: bg, color: fg }}
    >
      {/* Letterbox top rule */}
      <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: `${fg}22` }}>
        <span className="font-mono-tech text-xs uppercase tracking-[0.25em] opacity-55">
          {track ? `${track.albumName || track.name}` : 'MASK REVEAL'}
        </span>
        {prevLine?.text ? (
          <motion.span
            key={`mprev-${prevLine.time}`}
            initial={{ opacity: 0.5, y: 6 }}
            animate={{ opacity: 0.35, y: 0 }}
            className="font-display-sans text-sm md:text-base font-medium truncate max-w-[50vw]"
          >
            {prevLine.text}
          </motion.span>
        ) : null}
      </div>

      {/* Center dual-layer mask wipe */}
      <div className="flex-1 flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={`mask-line-${currentLine?.time ?? 'idle'}`}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="relative gpu-layer max-w-[86vw] text-center"
          >
            {/* Ghost base layer */}
            <div
              className="font-display-sans font-extrabold tracking-[-0.03em] leading-[1.05] opacity-20"
              style={{
                fontSize: lineFontSize,
                ...(isComplexScript(text)
                  ? { letterSpacing: '0em', lineHeight: 1.2 }
                  : {}),
              }}
            >
              {text}
            </div>

            {/* Clipped bright reveal layer */}
            <motion.div
              aria-hidden="true"
              className="gpu-layer absolute inset-0 font-display-sans font-extrabold tracking-[-0.03em] leading-[1.05] pointer-events-none"
              style={{
                fontSize: lineFontSize,
                ...(isComplexScript(text)
                  ? { letterSpacing: '0em', lineHeight: 1.2 }
                  : {}),
                clipPath,
                color: fg,
              }}
            >
              {currentLine?.words.length ? (
                currentLine.words.map((w, idx) => (
                  <span
                    key={`${currentLine.time}-mr-${idx}`}
                    style={{
                      color: idx === activeWordIndex ? accent : fg,
                    }}
                  >
                    {w.text}
                    {idx < currentLine.words.length - 1 ? ' ' : ''}
                  </span>
                ))
              ) : (
                text
              )}
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Letterbox bottom progress rule + next line */}
      <div className="flex flex-col gap-4">
        <div className="relative w-full h-[2px]" style={{ backgroundColor: `${fg}1F` }}>
          <motion.div
            className="gpu-layer absolute inset-y-0 left-0 right-0 origin-left"
            style={{ backgroundColor: accent, scaleX: hairlineScaleX }}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="font-mono-tech text-xs uppercase tracking-[0.22em] opacity-45">
            {track ? track.artists.join(', ') : 'SYNCED'}
          </span>
          {nextLine?.text && (
            <motion.p
              key={`mnext-${nextLine.time}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 0.45, y: 0 }}
              className="font-display-sans text-sm md:text-xl font-semibold truncate max-w-[65vw] text-right"
            >
              {nextLine.text}
            </motion.p>
          )}
        </div>
      </div>
    </div>
  );
}

export const MaskRevealStyle: LyricStyleDefinition = {
  id: 'mask-reveal',
  name: 'Mask Reveal',
  shortLabel: 'Mask',
  description: 'Widescreen curtain wipe synced continuously across each line.',
  render: (state) => <MaskRevealStage state={state} />,
};
