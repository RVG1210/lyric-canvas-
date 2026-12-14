import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

const ECHO_SCALES = [1.85, 1.52, 1.26, 1.08];

function WarpTunnelStage({ state }: { state: LyricStyleState }) {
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
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'WARP';

  const laserColor = isAutoMode ? palette.vibrant : '#B8FF00';
  const secondaryLaser = '#00F0FF';

  // Continuous outward hyperspace rush per word (pure GPU scale + opacity)
  const echoPulse = useTransform(wordProgressMotionValue, [0, 1], [0.88, 1.24]);
  const coreScale = useTransform(wordProgressMotionValue, [0, 1], [0.95, 1.08]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[6vw] py-[5vh]"
      style={{ backgroundColor: '#040407', color: '#FFFFFF' }}
    >
      {/* Hyperspace radial grid lines (static CSS + GPU pulse) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage: `repeating-conic-gradient(from 0deg at 50% 50%, ${laserColor}33 0deg 1deg, transparent 1deg 15deg)`,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, transparent 12%, #040407 72%)',
        }}
      />

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between font-mono-tech text-xs uppercase tracking-[0.24em] text-white/55">
        <span>{track ? `${track.name} // ${track.artists[0] ?? ''}` : 'WARP TUNNEL'}</span>
        {prevLine?.text && (
          <span className="hidden md:inline truncate max-w-[40vw] text-white/30">
            {prevLine.text}
          </span>
        )}
      </div>

      {/* Center Concentric Warp Echoes */}
      <div className="relative z-10 flex-1 flex items-center justify-center">
        {/* Radiating hollow echo rings */}
        <motion.div
          style={{ scale: echoPulse }}
          className="gpu-layer absolute inset-0 flex items-center justify-center pointer-events-none"
        >
          {ECHO_SCALES.map((s, idx) => (
            <span
              key={`echo-${idx}-${activeWord}`}
              aria-hidden="true"
              className="gpu-layer absolute font-condensed uppercase tracking-[0.02em] leading-[0.86] text-center max-w-[92vw] break-words"
              style={{
                ...heroWordTypographyStyle(activeWord),
                transform: `scale(${s})`,
                color: 'transparent',
                WebkitTextStroke: `1.5px ${idx % 2 === 0 ? laserColor : secondaryLaser}`,
                opacity: 0.14 + (ECHO_SCALES.length - idx) * 0.08,
              }}
            >
              {activeWord}
            </span>
          ))}
        </motion.div>

        {/* Core flying word */}
        <motion.div style={{ scale: coreScale }} className="gpu-layer relative z-10">
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`${currentLine?.time ?? 'idle'}-${safeIdx}-${activeWord}`}
              initial={{ opacity: 0, scale: 0.35 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.9 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="gpu-layer font-condensed uppercase tracking-[0.02em] leading-[0.86] text-center max-w-[90vw] break-words"
              style={{
                ...heroWordTypographyStyle(activeWord),
                color: '#FFFFFF',
                textShadow: `0 0 40px ${laserColor}88`,
              }}
            >
              {activeWord}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Bottom full line & next cue */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="flex flex-wrap gap-x-3 gap-y-1 max-w-[68vw]">
          {words.map((w, idx) => (
            <span
              key={`${currentLine?.time}-wt-${idx}`}
              className="font-mono-tech text-sm md:text-lg uppercase tracking-wider"
              style={{
                color: idx === safeIdx ? laserColor : '#FFFFFF',
                opacity: idx === safeIdx ? 1 : idx < safeIdx ? 0.55 : 0.22,
              }}
            >
              {w.text}
            </span>
          ))}
        </div>

        {nextLine?.text && (
          <p className="font-mono-tech text-xs md:text-sm uppercase tracking-widest text-white/40 truncate max-w-[40vw] md:text-right">
            NEXT // {nextLine.text}
          </p>
        )}
      </div>
    </div>
  );
}

export const WarpTunnelStyle: LyricStyleDefinition = {
  id: 'warp-tunnel',
  name: 'Warp Tunnel',
  shortLabel: 'Warp',
  description: 'Concentric hyperspace echo rings rushing outward on every word.',
  render: (state) => <WarpTunnelStage state={state} />,
};
