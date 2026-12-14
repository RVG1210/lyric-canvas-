import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

function LiquidPrismStage({ state }: { state: LyricStyleState }) {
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
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'PRISM';

  const c1 = isAutoMode ? palette.vibrant : '#00F5D4';
  const c2 = isAutoMode ? palette.dominant : '#7B2CBF';
  const c3 = '#FF2A85';

  // Smooth kinetic skew + scale driven at 60fps by word progress
  const kineticSkew = useTransform(wordProgressMotionValue, [0, 0.5, 1], [-10, 0, 5]);
  const shimmerClip = useTransform(
    wordProgressMotionValue,
    (p) => `inset(0 ${Math.max(0, (1 - p) * 100).toFixed(1)}% 0 0)`
  );

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[6vw] py-[5vh]"
      style={{ backgroundColor: '#06040C', color: '#FFFFFF' }}
    >
      {/* Pre-blurred static-filter orbs moving smoothly via GPU transform only */}
      <div
        aria-hidden="true"
        className="animate-orb-drift gpu-layer absolute -top-[20vh] -left-[10vw] w-[65vw] h-[65vw] rounded-full opacity-45 blur-3xl pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${c1} 0%, ${c2} 55%, transparent 75%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="animate-orb-drift gpu-layer absolute -bottom-[25vh] -right-[10vw] w-[60vw] h-[60vw] rounded-full opacity-40 blur-3xl pointer-events-none"
        style={{
          animationDelay: '-5s',
          background: `radial-gradient(circle, ${c3} 0%, ${c2} 50%, transparent 75%)`,
        }}
      />

      {/* Top Glass Header */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 font-mono-tech text-xs uppercase tracking-[0.22em]">
          {track ? `${track.name} — ${track.artists[0] ?? ''}` : 'LIQUID PRISM'}
        </div>
        {prevLine?.text && (
          <p className="hidden md:block text-sm font-medium text-white/45 truncate max-w-[40vw]">
            {prevLine.text}
          </p>
        )}
      </div>

      {/* Center Hollow-to-Chrome Liquid Word */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center">
        <motion.div style={{ skewX: kineticSkew }} className="gpu-layer">
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`${currentLine?.time ?? 'idle'}-${safeIdx}-${activeWord}`}
              initial={{ opacity: 0, scale: 0.82, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.15, y: -24 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative gpu-layer text-center"
            >
              {/* Outlined chrome skeleton */}
              <span
                className="font-display-sans font-black italic uppercase tracking-[-0.04em] leading-[0.9] block max-w-[90vw] break-words"
                style={{
                  ...heroWordTypographyStyle(activeWord),
                  color: 'transparent',
                  WebkitTextStroke: '2px rgba(255,255,255,0.45)',
                }}
              >
                {activeWord}
              </span>

              {/* Iridescent filled wipe layer */}
              <motion.span
                aria-hidden="true"
                className="gpu-layer absolute inset-0 font-display-sans font-black italic uppercase tracking-[-0.04em] leading-[0.9] block max-w-[90vw] break-words pointer-events-none"
                style={{
                  ...heroWordTypographyStyle(activeWord),
                  clipPath: shimmerClip,
                  backgroundImage: `linear-gradient(110deg, #FFFFFF 0%, ${c1} 45%, ${c3} 85%, #FFFFFF 100%)`,
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                {activeWord}
              </motion.span>
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Glass prism line pill */}
        {words.length > 0 && (
          <div className="mt-8 px-6 py-3 rounded-2xl bg-white/[0.07] backdrop-blur-xl border border-white/15 flex flex-wrap justify-center gap-x-3 gap-y-1 max-w-[82vw]">
            {words.map((w, idx) => {
              const isActive = idx === safeIdx;
              const isPast = idx < safeIdx;
              return (
                <span
                  key={`${currentLine?.time}-lp-${idx}`}
                  className="font-display-sans text-lg md:text-2xl font-bold transition-all duration-150"
                  style={{
                    color: isActive ? c1 : '#FFFFFF',
                    opacity: isActive ? 1 : isPast ? 0.65 : 0.28,
                    transform: isActive ? 'translateY(-2px)' : 'none',
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom next line */}
      <div className="relative z-10 flex items-center justify-between text-white/50">
        <span className="font-mono-tech text-[11px] uppercase tracking-[0.24em]">
          CHROMATIC LIQUID // 08
        </span>
        {nextLine?.text && (
          <p className="font-display-sans text-sm md:text-lg truncate max-w-[60vw] text-right">
            {nextLine.text}
          </p>
        )}
      </div>
    </div>
  );
}

export const LiquidPrismStyle: LyricStyleDefinition = {
  id: 'liquid-prism',
  name: 'Liquid Prism',
  shortLabel: 'Prism',
  description: 'Iridescent chrome outline-to-fill wipe over drifting aurora orbs.',
  render: (state) => <LiquidPrismStage state={state} />,
};
