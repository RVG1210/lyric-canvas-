import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

function GlitchPulseStage({ state }: { state: LyricStyleState }) {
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
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'SIGNAL';

  const bgColor = isAutoMode && palette.isDarkBackground ? '#050508' : '#050508';
  const primaryGlow = isAutoMode ? palette.vibrant : '#00F0FF';
  const secondaryGlow = '#FF0055';

  const barScaleX = useTransform(wordProgressMotionValue, [0, 1], [0, 1]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[6vw] py-[5vh]"
      style={{ backgroundColor: bgColor, color: '#FFFFFF' }}
    >
      {/* Scanline overlay */}
      <div className="absolute inset-0 scanline-overlay z-20 opacity-75" />

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between font-mono-tech text-xs md:text-sm tracking-[0.22em] uppercase text-white/60">
        <div className="flex items-center gap-3">
          <span
            className="inline-block w-2.5 h-2.5 rounded-sm"
            style={{ backgroundColor: primaryGlow }}
          />
          <span>
            {track ? `${track.name} // ${track.artists[0] ?? ''}` : 'CH.04 // GLITCH PULSE'}
          </span>
        </div>
        {prevLine?.text && (
          <span className="hidden md:inline truncate max-w-[40vw] text-white/35">
            {prevLine.text}
          </span>
        )}
      </div>

      {/* Center RGB Chromatic Split Word */}
      <div className="relative flex-1 flex flex-col items-center justify-center z-10">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={`${currentLine?.time ?? 'none'}-${safeIdx}-${activeWord}`}
            initial={{ opacity: 0, scale: 1.18, skewX: -8 }}
            animate={{ opacity: 1, scale: 1, skewX: 0 }}
            exit={{ opacity: 0, scale: 0.9, skewX: 6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative gpu-layer text-center select-none"
          >
            {/* Cyan chromatic ghost */}
            <span
              aria-hidden="true"
              className="glitch-layer-cyan gpu-layer absolute inset-0 font-condensed uppercase tracking-[0.02em] leading-[0.88] opacity-70 pointer-events-none"
              style={{
                ...heroWordTypographyStyle(activeWord),
                color: primaryGlow,
              }}
            >
              {activeWord}
            </span>

            {/* Magenta chromatic ghost */}
            <span
              aria-hidden="true"
              className="glitch-layer-magenta gpu-layer absolute inset-0 font-condensed uppercase tracking-[0.02em] leading-[0.88] opacity-70 pointer-events-none"
              style={{
                ...heroWordTypographyStyle(activeWord),
                color: secondaryGlow,
              }}
            >
              {activeWord}
            </span>

            {/* Main crisp white foreground word */}
            <span
              className="relative font-condensed uppercase tracking-[0.02em] leading-[0.88] text-white block"
              style={heroWordTypographyStyle(activeWord)}
            >
              {activeWord}
            </span>
          </motion.div>
        </AnimatePresence>

        {/* Full line readout with word progress underline */}
        {words.length > 0 && (
          <div className="mt-8 flex flex-wrap justify-center gap-x-3 gap-y-1.5 max-w-[85vw]">
            {words.map((w, idx) => {
              const isActive = idx === safeIdx;
              const isPast = idx < safeIdx;
              return (
                <span
                  key={`${currentLine?.time}-gl-${idx}`}
                  className="font-mono-tech text-sm md:text-xl uppercase tracking-wider transition-opacity duration-100"
                  style={{
                    color: isActive ? primaryGlow : '#FFFFFF',
                    opacity: isActive ? 1 : isPast ? 0.55 : 0.22,
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom beat bar + next preview */}
      <div className="relative z-10 flex flex-col gap-3">
        <div className="w-full h-[2px] bg-white/15 overflow-hidden">
          <motion.div
            className="gpu-layer h-full origin-left"
            style={{
              backgroundColor: primaryGlow,
              scaleX: barScaleX,
            }}
          />
        </div>
        <div className="flex items-center justify-between font-mono-tech text-xs md:text-sm text-white/40 uppercase tracking-widest">
          <span>WORD {words.length > 0 ? `${safeIdx + 1}/${words.length}` : '0/0'}</span>
          <span className="truncate max-w-[60vw]">
            {nextLine?.text ? `NEXT // ${nextLine.text}` : 'END OF BUFFER'}
          </span>
        </div>
      </div>
    </div>
  );
}

export const GlitchPulseStyle: LyricStyleDefinition = {
  id: 'glitch-pulse',
  name: 'Glitch Pulse',
  shortLabel: 'Glitch',
  description: 'Chromatic RGB split & condensed cyber typography.',
  render: (state) => <GlitchPulseStage state={state} />,
};
