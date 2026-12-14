import { AnimatePresence, motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordFontSize, isComplexScript } from './shared';

const EXTRUDE_LAYERS = [1, 2, 3, 4, 5, 6];

function Sharpie3DStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    currentLineIndex,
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
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'INK';
  const complex = isComplexScript(activeWord);

  const paperBg = '#F4EFE4';
  const inkColor = '#111111';
  const markerAccent = isAutoMode ? palette.vibrant : '#FF2E00';
  const scribbleBlue = '#1D4ED8';

  // Continuous 60fps 3D camera parallax sway across each line
  const camRotateY = useTransform(progressMotionValue, [0, 0.5, 1], [-8, 0, 8]);
  const camRotateX = useTransform(progressMotionValue, [0, 0.5, 1], [6, 2, -5]);

  // Live 60fps hand-drawn SVG marker stroke progress via dashoffset
  const underlineDashOffset = useTransform(
    wordProgressMotionValue,
    [0, 0.72, 1],
    [760, 0, 0]
  );

  const wordTilt = safeIdx % 2 === 0 ? -2.4 : 2.1;

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[6vw] py-[5vh]"
      style={{
        backgroundColor: paperBg,
        color: inkColor,
        perspective: '1200px',
      }}
    >
      {/* Subtle sketchbook dot-grid background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage: 'radial-gradient(#111111 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* Top Margin: Track Tag + Crossed-Out Previous Draft */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2.5 px-3.5 py-1 rounded-md border-2 border-black bg-[#FFE600] shadow-[4px_4px_0_#111] -rotate-1 self-start">
          <span className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-black">
            SHARPIE 3D // #{String(Math.max(1, currentLineIndex + 1)).padStart(2, '0')}
          </span>
          {track && (
            <span className="font-sharpie text-lg font-bold leading-none text-black/85 truncate max-w-[38vw]">
              {track.name}
            </span>
          )}
        </div>

        {/* Previous line crossed out live with red Sharpie scribble */}
        {prevLine?.text && (
          <div className="relative inline-block self-end max-w-[48vw] px-2">
            <span className="font-sharpie text-xl md:text-2xl text-black/45 truncate block">
              {prevLine.text}
            </span>
            <motion.svg
              key={`strike-${prevLine.time}`}
              viewBox="0 0 300 24"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <motion.path
                d="M 4 14 Q 80 6, 150 13 T 296 10"
                fill="none"
                stroke="#EF4444"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={310}
                initial={{ strokeDashoffset: 310 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
              />
            </motion.svg>
          </div>
        )}
      </div>

      {/* Center 3D Extruded Sharpie Sculpture */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center my-2">
        <motion.div
          style={{
            rotateY: camRotateY,
            rotateX: camRotateX,
            transformStyle: 'preserve-3d',
          }}
          className="gpu-layer relative flex flex-col items-center justify-center"
        >
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`${currentLine?.time ?? 'idle'}-${safeIdx}-${activeWord}`}
              initial={{ scale: 0.65, opacity: 0, rotate: wordTilt - 5, y: 24 }}
              animate={{ scale: 1, opacity: 1, rotate: wordTilt, y: 0 }}
              exit={{ scale: 1.15, opacity: 0, rotate: wordTilt + 4, y: -18 }}
              transition={{
                type: 'spring',
                stiffness: 460,
                damping: 24,
                mass: 0.72,
              }}
              className="gpu-layer relative text-center select-none"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Multi-layer 3D Z-extrusion depth slices */}
              {EXTRUDE_LAYERS.map((depth) => {
                const isRim = depth === EXTRUDE_LAYERS.length;
                return (
                  <span
                    key={`ext-${depth}`}
                    aria-hidden="true"
                    className={`gpu-layer absolute inset-0 pointer-events-none block max-w-[90vw] break-words ${
                      complex
                        ? 'font-display-sans font-extrabold'
                        : 'font-sharpie font-bold'
                    }`}
                    style={{
                      fontSize: heroWordFontSize(activeWord),
                      lineHeight: complex ? 1.15 : 0.92,
                      letterSpacing: complex ? '0em' : '-0.02em',
                      color: isRim ? markerAccent : '#1B1917',
                      opacity: isRim ? 0.95 : 0.9,
                      transform: `translate3d(${depth * 2.5}px, ${depth * 2.5}px, ${-depth * 6}px)`,
                    }}
                  >
                    {activeWord}
                  </span>
                );
              })}

              {/* Main Crisp Glossy Sharpie Ink Foreground */}
              <span
                className={`relative block max-w-[90vw] break-words ${
                  complex
                    ? 'font-display-sans font-extrabold'
                    : 'font-sharpie font-bold'
                }`}
                style={{
                  fontSize: heroWordFontSize(activeWord),
                  lineHeight: complex ? 1.15 : 0.92,
                  letterSpacing: complex ? '0em' : '-0.02em',
                  color: inkColor,
                  WebkitTextStroke: '1.5px #111111',
                  transform: 'translate3d(0, 0, 18px)',
                }}
              >
                {activeWord}
              </span>
            </motion.div>
          </AnimatePresence>

          {/* 60fps Self-Drawing Hand-Scribbled Sharpie Underline SVG */}
          <svg
            viewBox="0 0 420 40"
            className="w-[min(68vw,460px)] h-8 md:h-10 mt-1 overflow-visible pointer-events-none"
            style={{ transform: 'translate3d(0, 0, 24px)' }}
          >
            <motion.path
              key={`und-${currentLine?.time ?? 'idle'}-${safeIdx}`}
              d="M 10 22 Q 110 8, 215 20 T 408 15 M 34 32 Q 170 26, 360 30"
              fill="none"
              stroke={markerAccent}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={760}
              style={{ strokeDashoffset: underlineDashOffset }}
            />
          </svg>
        </motion.div>

        {/* 3D Slap-Sticker / Masking-Tape Word Strip */}
        {words.length > 0 && (
          <div className="mt-6 flex flex-wrap justify-center gap-2.5 max-w-[86vw]">
            {words.map((w, idx) => {
              const isActive = idx === safeIdx;
              const isPast = idx < safeIdx;
              const stickerTilt = idx % 2 === 0 ? -1.8 : 1.5;

              return (
                <motion.span
                  key={`${currentLine?.time}-sh-${idx}`}
                  animate={{
                    scale: isActive ? 1.12 : 1,
                    y: isActive ? -5 : 0,
                    rotate: isActive ? 0 : stickerTilt,
                  }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  className={`gpu-layer px-3 py-1 border-2 border-black shadow-[3px_3px_0_#111] ${
                    isComplexScript(w.text)
                      ? 'font-display-sans font-bold text-base md:text-xl'
                      : 'font-sharpie font-bold text-xl md:text-3xl leading-none'
                  }`}
                  style={{
                    backgroundColor: isActive ? '#FFE600' : '#FFFFFF',
                    color: isActive ? '#111111' : isPast ? '#111111' : 'rgba(17,17,17,0.38)',
                  }}
                >
                  {w.text}
                </motion.span>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Margin Note: Next Line */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <span
          className="font-sharpie font-bold text-lg md:text-2xl -rotate-1"
          style={{ color: scribbleBlue }}
        >
          ★ {track ? track.artists.join(', ') : 'Permanent Ink'}
        </span>

        {nextLine?.text && (
          <p className="font-sharpie font-bold text-lg md:text-2xl text-black/50 truncate max-w-[55vw] text-right rotate-[0.6deg]">
            → {nextLine.text}
          </p>
        )}
      </div>
    </div>
  );
}

export const Sharpie3DStyle: LyricStyleDefinition = {
  id: 'sharpie-3d',
  name: '3D Sharpie',
  shortLabel: 'Sharpie 3D',
  description: '3D extruded Sharpie ink, slap-stickers & live SVG scribble.',
  render: (state) => <Sharpie3DStage state={state} />,
};
