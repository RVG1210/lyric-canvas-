import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

function HyperOrbitStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    progressMotionValue,
    wordProgressMotionValue,
    palette,
    isAutoMode,
    track,
  } = state;

  const words = currentLine?.words ?? [];
  const safeIdx =
    activeWordIndex >= 0 && activeWordIndex < words.length ? activeWordIndex : 0;
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'ORBIT';

  const nebulaAccent = isAutoMode ? palette.vibrant : '#7C3AED';
  const ringAccent = isAutoMode ? palette.accent : '#38BDF8';

  // Continuous 60fps orbital rotation & depth tilt
  const orbitRotate = useTransform(progressMotionValue, [0, 1], [-14, 14]);
  const haloScale = useTransform(wordProgressMotionValue, [0, 1], [0.92, 1.18]);
  const haloOpacity = useTransform(wordProgressMotionValue, [0, 0.25, 1], [0.25, 0.85, 0.2]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[6vw] py-[5vh]"
      style={{
        backgroundColor: '#030308',
        color: '#FFFFFF',
        perspective: '1200px',
      }}
    >
      {/* Cosmic radial nebula */}
      <div
        aria-hidden="true"
        className="gpu-layer absolute inset-0 pointer-events-none opacity-65"
        style={{
          background: `radial-gradient(ellipse 68% 58% at 50% 50%, ${nebulaAccent}38 0%, ${ringAccent}16 42%, transparent 74%)`,
        }}
      />

      {/* Orbital wireframe ellipses */}
      <motion.div
        aria-hidden="true"
        style={{ rotateZ: orbitRotate }}
        className="gpu-layer absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        <div
          className="w-[74vmin] h-[74vmin] rounded-full border opacity-20"
          style={{
            borderColor: ringAccent,
            transform: 'rotateX(64deg) rotateY(-12deg)',
          }}
        />
        <div
          className="absolute w-[92vmin] h-[92vmin] rounded-full border border-dashed opacity-15"
          style={{
            borderColor: nebulaAccent,
            transform: 'rotateX(70deg) rotateY(18deg)',
          }}
        />
      </motion.div>

      {/* Top HUD & receding prev line */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="font-mono-tech text-xs uppercase tracking-[0.26em] text-white/60">
          {track ? `${track.name} · ${track.artists[0] ?? ''}` : 'HYPER ORBIT'}
        </span>
        {prevLine?.text && (
          <motion.p
            key={`oprev-${prevLine.time}`}
            initial={{ opacity: 0.55, y: 10 }}
            animate={{ opacity: 0.28, y: 0 }}
            className="font-display-sans text-sm md:text-lg truncate max-w-[45vw] text-white/50"
          >
            {prevLine.text}
          </motion.p>
        )}
      </div>

      {/* Center 3D orbital word ring */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center">
        {/* Expanding gravity pulse halo */}
        <motion.div
          aria-hidden="true"
          style={{
            scale: haloScale,
            opacity: haloOpacity,
            borderColor: ringAccent,
            boxShadow: `0 0 80px ${ringAccent}44`,
          }}
          className="gpu-layer absolute w-[48vmin] h-[48vmin] rounded-full border-2 pointer-events-none"
        />

        {/* Hero 3D launching word */}
        <AnimatePresence mode="popLayout">
          <motion.div
            key={`${currentLine?.time ?? 'idle'}-${safeIdx}-${activeWord}`}
            initial={{ opacity: 0, scale: 0.45, rotateX: 48, y: 36 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
            exit={{ opacity: 0, scale: 1.45, rotateX: -32, y: -28 }}
            transition={{
              type: 'spring',
              stiffness: 420,
              damping: 26,
              mass: 0.78,
            }}
            className="gpu-layer font-display-sans font-extrabold uppercase tracking-[-0.04em] leading-[0.88] text-center max-w-[90vw] break-words"
            style={{
              ...heroWordTypographyStyle(activeWord),
              textShadow: `0 0 48px ${ringAccent}66`,
            }}
          >
            {activeWord}
          </motion.div>
        </AnimatePresence>

        {/* Satellite words orbiting below in an arc */}
        {words.length > 1 && (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 max-w-[80vw]">
            {words.map((w, idx) => {
              const dist = idx - safeIdx;
              const isActive = dist === 0;
              return (
                <motion.span
                  key={`${currentLine?.time}-orb-${idx}`}
                  animate={{
                    scale: isActive ? 1.18 : 0.92,
                    y: isActive ? -6 : Math.min(14, Math.abs(dist) * 3),
                    opacity: isActive ? 1 : dist < 0 ? 0.45 : 0.25,
                  }}
                  transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                  className="gpu-layer font-mono-tech text-sm md:text-xl uppercase tracking-wider px-2 py-0.5 rounded-full"
                  style={{
                    color: isActive ? '#030308' : '#FFFFFF',
                    backgroundColor: isActive ? ringAccent : 'rgba(255,255,255,0.05)',
                  }}
                >
                  {w.text}
                </motion.span>
              );
            })}
          </div>
        )}
      </div>

      {/* Next line rising from horizon */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-white/35">
          STAGE 07 // 3D ORBITAL
        </span>
        {nextLine?.text && (
          <motion.p
            key={`onext-${nextLine.time}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 0.45, y: 0 }}
            className="font-display-sans text-sm md:text-xl font-semibold truncate max-w-[60vw] text-right"
          >
            {nextLine.text}
          </motion.p>
        )}
      </div>
    </div>
  );
}

export const HyperOrbitStyle: LyricStyleDefinition = {
  id: 'hyper-orbit',
  name: 'Hyper Orbit',
  shortLabel: 'Orbit',
  description: '3D cosmic gravity stage with orbital word rings & halos.',
  render: (state) => <HyperOrbitStage state={state} />,
};
