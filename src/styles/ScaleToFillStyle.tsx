import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

function ScaleToFillStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    wordProgressMotionValue,
    palette,
    isAutoMode,
    track,
  } = state;

  const words = currentLine?.words ?? [];
  const safeIdx =
    activeWordIndex >= 0 && activeWordIndex < words.length ? activeWordIndex : 0;
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? '•••';

  const bg = isAutoMode ? palette.background : '#070709';
  const accent = isAutoMode ? palette.vibrant : '#FF3B30';
  const fg = isAutoMode ? palette.foreground : '#FFFFFF';

  // Continuous 60fps monumental zoom-in settle per word without React re-renders
  const continuousScale = useTransform(wordProgressMotionValue, [0, 1], [1.14, 0.96]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[5vw] py-[5vh] transition-colors duration-700"
      style={{ backgroundColor: bg, color: fg }}
    >
      {/* Ambient radial palette glow (GPU composited) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${accent}44 0%, transparent 65%)`,
        }}
      />

      {/* Top previous line */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="font-mono-tech text-xs uppercase tracking-[0.22em] opacity-55">
          {track ? `${track.name} · ${track.artists[0] ?? ''}` : 'SCALE TO FILL'}
        </span>
        {prevLine?.text && (
          <motion.span
            key={`sprev-${prevLine.time}`}
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 0.3 }}
            className="text-sm md:text-lg font-medium truncate max-w-[45vw]"
          >
            {prevLine.text}
          </motion.span>
        )}
      </div>

      {/* Center monumental scale-to-fill word */}
      <div className="relative z-10 flex-1 flex items-center justify-center">
        <motion.div style={{ scale: continuousScale }} className="gpu-layer">
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`${currentLine?.time ?? 'idle'}-${safeIdx}-${activeWord}`}
              initial={{ opacity: 0, scale: 1.38 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.78 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="gpu-layer font-condensed uppercase tracking-[-0.01em] leading-[0.86] text-center max-w-[92vw] break-words"
              style={{
                ...heroWordTypographyStyle(activeWord),
                color: fg,
                textShadow: `0 0 60px ${accent}33`,
              }}
            >
              {activeWord}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Bottom full line & next preview */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 max-w-[68vw]">
          {words.map((w, idx) => (
            <span
              key={`${currentLine?.time}-stf-${idx}`}
              className="font-display-sans text-lg md:text-2xl font-bold transition-colors duration-150"
              style={{
                color: idx === safeIdx ? accent : fg,
                opacity: idx === safeIdx ? 1 : idx < safeIdx ? 0.55 : 0.24,
              }}
            >
              {w.text}
            </span>
          ))}
        </div>
        {nextLine?.text && (
          <p className="font-display-sans text-sm md:text-base opacity-40 truncate max-w-[40vw] md:text-right">
            {nextLine.text}
          </p>
        )}
      </div>
    </div>
  );
}

export const ScaleToFillStyle: LyricStyleDefinition = {
  id: 'scale-to-fill',
  name: 'Scale to Fill',
  shortLabel: 'Scale',
  description: 'Monumental zoom typography pulsing smoothly across every word.',
  render: (state) => <ScaleToFillStage state={state} />,
};
