import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { isComplexScript } from './shared';

function CassetteTapeStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    currentLineIndex,
    activeWordIndex,
    progressMotionValue,
    songProgressMotionValue,
    palette,
    isAutoMode,
    track,
    isPlaying,
  } = state;

  const fallbackSongProgress = useMotionValue(0.35);
  const songProg = songProgressMotionValue ?? fallbackSongProgress;

  // Left reel physically empties (1.0 -> 0.36) while right reel fills (0.36 -> 1.0) at 60fps
  const leftSpoolScale = useTransform(songProg, [0, 1], [1.0, 0.36]);
  const rightSpoolScale = useTransform(songProg, [0, 1], [0.36, 1.0]);
  const lineBarScaleX = useTransform(progressMotionValue, [0, 1], [0, 1]);

  const accent = isAutoMode ? palette.vibrant : '#FF7A2F';
  const counterValue = String(
    Math.min(
      9999,
      Math.max(0, Math.round(((currentLine?.time ?? 0) / 1000)))
    )
  ).padStart(4, '0');

  const lineText = currentLine?.text || '';
  const complex = isComplexScript(lineText);

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-between overflow-hidden px-[5vw] py-[4.5vh]"
      style={{
        backgroundColor: '#131110',
        color: '#F6F1E7',
      }}
    >
      {/* Warm analog backdrop wash */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          background: `radial-gradient(ellipse 70% 55% at 50% 40%, ${accent}24 0%, transparent 72%)`,
        }}
      />

      {/* Top Deck Bar & Mechanical Flip Counter */}
      <div className="relative z-10 w-full max-w-5xl flex items-center justify-between">
        <div className="flex items-center gap-2.5 font-mono-tech text-xs uppercase tracking-[0.22em] text-white/55">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{
              backgroundColor: isPlaying ? '#FF5E3A' : '#57534E',
              boxShadow: isPlaying ? '0 0 12px #FF5E3A' : 'none',
            }}
          />
          <span>WALKMAN // REEL-TO-REEL DECK</span>
        </div>

        {/* Mechanical 4-digit odometer flip counter */}
        <div className="flex items-center gap-2 bg-zinc-900/95 border border-white/15 rounded-xl px-3 py-1.5 shadow-inner">
          <span className="font-mono-tech text-[10px] uppercase tracking-widest text-white/40">
            TAPE
          </span>
          <div className="flex items-center gap-1">
            {counterValue.split('').map((digit, i) => (
              <motion.span
                key={`cnt-${i}-${digit}`}
                initial={{ rotateX: -75, opacity: 0.5 }}
                animate={{ rotateX: 0, opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="gpu-layer w-6 h-7 rounded bg-[#09090B] border border-white/10 font-mono-tech text-sm font-bold text-amber-300 flex items-center justify-center shadow-inner"
              >
                {digit}
              </motion.span>
            ))}
          </div>
        </div>
      </div>

      {/* CENTER: Tactile Cassette Shell with Handwritten Sharpie Label & Dual Tape Reels */}
      <div className="relative z-10 w-full max-w-[660px] my-2">
        <div
          className="relative w-full rounded-[26px] p-4 sm:p-6 border border-white/18 shadow-2xl"
          style={{
            background:
              'linear-gradient(165deg, #272524 0%, #171615 62%, #100F0E 100%)',
            boxShadow:
              '0 32px 75px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.14)',
          }}
        >
          {/* Corner cassette shell screws */}
          <span className="absolute top-3 left-3 w-2.5 h-2.5 rounded-full bg-zinc-700 border border-white/20" />
          <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-zinc-700 border border-white/20" />
          <span className="absolute bottom-3 left-3 w-2.5 h-2.5 rounded-full bg-zinc-700 border border-white/20" />
          <span className="absolute bottom-3 right-3 w-2.5 h-2.5 rounded-full bg-zinc-700 border border-white/20" />

          {/* Handwritten Sharpie Paper Label */}
          <div
            className="relative rounded-xl overflow-hidden border border-black/25 shadow-md mb-4"
            style={{ backgroundColor: '#F3EAD8', color: '#1B1917' }}
          >
            {/* Classic retro stripe */}
            <div className="flex items-center justify-between px-4 py-1.5 text-[10px] font-mono-tech font-bold uppercase tracking-widest border-b border-black/15">
              <span>SIDE A · C-90</span>
              <span>CHROME HIGH BIAS</span>
            </div>

            <div
              className="h-2 w-full"
              style={{
                background: `linear-gradient(90deg, ${accent} 0%, #E05A2B 55%, #1B1917 100%)`,
              }}
            />

            {/* Handwritten Sharpie Title + Artist */}
            <div className="px-5 py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-sharpie font-bold text-2xl sm:text-4xl leading-none truncate -rotate-[0.6deg]">
                  {track ? track.name : 'Untitled Mixtape'}
                </p>
                <p className="font-sharpie text-lg sm:text-xl text-black/70 truncate mt-0.5">
                  {track ? `by ${track.artists.join(', ')}` : 'Spotify Cassette Session'}
                </p>
              </div>
              {track?.albumArtUrl && (
                <img
                  src={track.albumArtUrl}
                  alt={track.name}
                  className="w-12 h-12 rounded-md object-cover border border-black/20 shrink-0 shadow-sm"
                />
              )}
            </div>
          </div>

          {/* Translucent Smoked Tape Window with Dual Shrinking/Filling Reels */}
          <div
            className="relative rounded-2xl px-6 py-5 border border-white/15 overflow-hidden flex items-center justify-between gap-4"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, #1E1C1A 0%, #0C0B0A 100%)',
              boxShadow: 'inset 0 6px 20px rgba(0,0,0,0.85)',
            }}
          >
            {/* Left Supply Reel (physically empties) */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0">
              {/* Brown magnetic tape pancake shrinking via GPU scale */}
              <motion.div
                style={{ scale: leftSpoolScale }}
                className="gpu-layer absolute inset-0 rounded-full bg-gradient-to-br from-[#4A2C1D] via-[#2B170E] to-[#1A0D07] border border-[#7C4D34]/40 shadow-inner"
              />
              {/* Spinning 6-tooth white reel hub */}
              <div
                className="gpu-layer animate-cd-spin relative w-11 h-11 rounded-full bg-[#EFECE6] border-2 border-zinc-400 flex items-center justify-center shadow-md"
                style={{
                  animationDuration: '3.4s',
                  animationPlayState: isPlaying ? 'running' : 'paused',
                }}
              >
                <div className="w-3.5 h-3.5 rounded-full bg-[#121110]" />
                <span className="absolute top-1 w-1 h-2 bg-zinc-700 rounded-full" />
                <span className="absolute bottom-1 w-1 h-2 bg-zinc-700 rounded-full" />
                <span className="absolute left-1 w-2 h-1 bg-zinc-700 rounded-full" />
                <span className="absolute right-1 w-2 h-1 bg-zinc-700 rounded-full" />
              </div>
            </div>

            {/* Center Window Bridge & Line Progress Tape Tension */}
            <div className="flex-1 flex flex-col items-center gap-2 min-w-0">
              <div className="w-full h-7 rounded-md bg-black/70 border border-white/10 flex items-center px-2 gap-1.5 overflow-hidden">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    style={{ scaleX: lineBarScaleX, backgroundColor: accent }}
                    className="gpu-layer h-full origin-left"
                  />
                </div>
              </div>
              <span className="font-mono-tech text-[9px] uppercase tracking-[0.22em] text-white/40">
                {currentLineIndex >= 0
                  ? `LINE ${String(currentLineIndex + 1).padStart(2, '0')}`
                  : 'MAGNETIC HEAD'}
              </span>
            </div>

            {/* Right Take-up Reel (physically fills) */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0">
              <motion.div
                style={{ scale: rightSpoolScale }}
                className="gpu-layer absolute inset-0 rounded-full bg-gradient-to-br from-[#4A2C1D] via-[#2B170E] to-[#1A0D07] border border-[#7C4D34]/40 shadow-inner"
              />
              <div
                className="gpu-layer animate-cd-spin relative w-11 h-11 rounded-full bg-[#EFECE6] border-2 border-zinc-400 flex items-center justify-center shadow-md"
                style={{
                  animationDuration: '3.4s',
                  animationPlayState: isPlaying ? 'running' : 'paused',
                }}
              >
                <div className="w-3.5 h-3.5 rounded-full bg-[#121110]" />
                <span className="absolute top-1 w-1 h-2 bg-zinc-700 rounded-full" />
                <span className="absolute bottom-1 w-1 h-2 bg-zinc-700 rounded-full" />
                <span className="absolute left-1 w-2 h-1 bg-zinc-700 rounded-full" />
                <span className="absolute right-1 w-2 h-1 bg-zinc-700 rounded-full" />
              </div>
            </div>
          </div>

          {/* Bottom cassette trapezoidal head bridge */}
          <div className="mt-3 mx-auto w-2/3 h-4 rounded-t-lg bg-black/50 border-t border-x border-white/10 flex items-center justify-around px-6">
            <span className="w-2 h-2 rounded-full bg-zinc-600" />
            <span className="w-8 h-1.5 rounded-sm bg-zinc-700" />
            <span className="w-2 h-2 rounded-full bg-zinc-600" />
          </div>
        </div>
      </div>

      {/* BOTTOM: Warm Synced Lyrics */}
      <div className="relative z-10 w-full max-w-4xl text-center flex flex-col items-center gap-2">
        {prevLine?.text && (
          <p className="text-xs sm:text-sm text-white/35 truncate max-w-[80vw]">
            {prevLine.text}
          </p>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={`cass-line-${currentLine?.time ?? 'idle'}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="gpu-layer font-display-sans font-bold"
            style={{
              fontSize: 'clamp(1.45rem, 3.1vw, 3rem)',
              lineHeight: complex ? 1.3 : 1.15,
              letterSpacing: complex ? '0em' : '-0.02em',
            }}
          >
            {currentLine?.words.length ? (
              currentLine.words.map((w, idx) => (
                <span
                  key={`${currentLine.time}-cs-${idx}`}
                  className="transition-colors duration-150"
                  style={{
                    color:
                      idx === activeWordIndex
                        ? accent
                        : idx < activeWordIndex
                          ? '#FAF6EE'
                          : 'rgba(250,246,238,0.45)',
                  }}
                >
                  {w.text}
                  {idx < currentLine.words.length - 1 ? ' ' : ''}
                </span>
              ))
            ) : (
              <span className="opacity-40">{lineText || '•••'}</span>
            )}
          </motion.div>
        </AnimatePresence>

        {nextLine?.text && (
          <p className="text-xs sm:text-sm text-white/35 truncate max-w-[80vw]">
            {nextLine.text}
          </p>
        )}
      </div>
    </div>
  );
}

export const CassetteTapeStyle: LyricStyleDefinition = {
  id: 'cassette-tape',
  name: 'Cassette Walkman',
  shortLabel: 'Cassette',
  description: 'Reel-to-reel cassette with Sharpie label, flip counter & tape reels.',
  render: (state) => <CassetteTapeStage state={state} />,
};
