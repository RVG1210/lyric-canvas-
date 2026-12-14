import { AnimatePresence, motion, useTransform } from 'framer-motion';
import { useMemo } from 'react';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { isComplexScript } from './shared';

const SPINE_TINTS = [
  '#D97757',
  '#6E9887',
  '#C9A25B',
  '#7D8CC4',
  '#B56576',
  '#5C8A99',
  '#9A8C98',
  '#84A98C',
];

function CDDeckStage({ state }: { state: LyricStyleState }) {
  const {
    allLines,
    currentLineIndex,
    activeWordIndex,
    progressMotionValue,
    palette,
    isAutoMode,
    track,
    trackHistory = [],
    isPlaying,
  } = state;

  const warmAccent = isAutoMode ? palette.vibrant : '#F4C97A';
  const lineScaleX = useTransform(progressMotionValue, [0, 1], [0, 1]);

  // Past played songs stacked beside the CD recorder (excluding the current disc inside the deck)
  const pastDiscs = useMemo(() => {
    return trackHistory
      .filter((t) => t.id !== track?.id)
      .slice(0, 8);
  }, [trackHistory, track?.id]);

  // Calm lyric window: 2 previous lines, active line, 3 upcoming lines
  const visibleLines = useMemo(() => {
    if (allLines.length === 0) return [];
    const anchor = currentLineIndex >= 0 ? currentLineIndex : 0;
    const start = Math.max(0, anchor - 2);
    const end = Math.min(allLines.length, anchor + 4);
    const items = [];
    for (let i = start; i < end; i++) {
      items.push({
        line: allLines[i],
        globalIndex: i,
        delta: i - anchor,
      });
    }
    return items;
  }, [allLines, currentLineIndex]);

  return (
    <div
      className="relative w-full h-full flex flex-col lg:flex-row items-center justify-between overflow-hidden px-[4vw] py-[5vh] gap-6 lg:gap-10"
      style={{
        backgroundColor: '#121110',
        color: '#F5EFE6',
      }}
    >
      {/* Calm ambient desk wash */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          background: `radial-gradient(circle at 28% 52%, ${warmAccent}22 0%, ${palette.muted}18 42%, transparent 76%)`,
        }}
      />

      {/* LEFT HALF: Past CD Stack + Vintage CD Recorder */}
      <div className="relative z-10 w-full lg:w-[52%] flex items-center justify-center gap-4 md:gap-7">
        {/* Stacked CDs of past played songs */}
        <div className="hidden sm:flex flex-col items-center justify-end shrink-0 w-36 md:w-44">
          <div className="w-full flex flex-col-reverse gap-1.5">
            {pastDiscs.length > 0 ? (
              pastDiscs.map((disc, idx) => {
                const spineColor = SPINE_TINTS[idx % SPINE_TINTS.length];
                const tilt = idx % 2 === 0 ? -1.4 : 1.2;
                return (
                  <motion.div
                    key={`${disc.id}-${idx}`}
                    initial={{ opacity: 0, y: -16, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    whileHover={{ x: 6 }}
                    title={`${disc.name} — ${disc.artists.join(', ')}`}
                    className="gpu-layer relative h-9 md:h-10 rounded-md border border-white/15 bg-zinc-900/90 shadow-lg flex items-center overflow-hidden px-2 gap-2"
                    style={{
                      transform: `rotate(${tilt}deg)`,
                      boxShadow: '0 6px 14px rgba(0,0,0,0.45)',
                    }}
                  >
                    {/* Jewel case colored spine tab */}
                    <span
                      className="w-1.5 h-6 rounded-sm shrink-0"
                      style={{ backgroundColor: spineColor }}
                    />
                    {/* Tiny CD art thumbnail */}
                    {disc.albumArtUrl ? (
                      <img
                        src={disc.albumArtUrl}
                        alt={disc.name}
                        className="w-6 h-6 rounded-full object-cover border border-white/20 shrink-0"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-white/10 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-semibold truncate text-white/90 leading-tight">
                        {disc.name}
                      </p>
                      <p className="text-[9px] truncate text-white/45 leading-tight">
                        {disc.artists[0] ?? ''}
                      </p>
                    </div>
                  </motion.div>
                );
              })
            ) : (
              <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-3 py-4 text-center">
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-white/35 leading-relaxed">
                  Played CDs stack here
                </p>
              </div>
            )}
          </div>
          <span className="mt-3 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-white/40">
            CD STACK ({pastDiscs.length})
          </span>
        </div>

        {/* Vintage CD Recorder / Top-Loader Deck */}
        <div
          className="relative w-full max-w-[390px] md:max-w-[430px] rounded-[28px] p-5 md:p-6 border border-white/15 shadow-2xl flex flex-col items-center gap-5"
          style={{
            background:
              'linear-gradient(155deg, #272624 0%, #191817 55%, #121110 100%)',
            boxShadow:
              '0 28px 70px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.12)',
          }}
        >
          {/* Corner brushed screws & top badge */}
          <div className="w-full flex items-center justify-between text-[10px] font-mono-tech uppercase tracking-[0.24em] text-white/45">
            <span className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor: isPlaying ? '#F59E0B' : '#57534E',
                  boxShadow: isPlaying ? '0 0 10px #F59E0B' : 'none',
                }}
              />
              {isPlaying ? 'REC / PLAY' : 'STANDBY'}
            </span>
            <span>MODEL LC-CD94</span>
          </div>

          {/* Recessed Circular CD Bay */}
          <div
            className="relative w-56 h-56 md:w-64 md:h-64 rounded-full p-3 flex items-center justify-center border border-white/10"
            style={{
              background:
                'radial-gradient(circle, #0b0b0a 60%, #171614 100%)',
              boxShadow: 'inset 0 8px 24px rgba(0,0,0,0.85)',
            }}
          >
            {/* Spinning CD */}
            <div
              className="gpu-layer animate-cd-spin relative w-full h-full rounded-full overflow-hidden border border-white/20 shadow-xl flex items-center justify-center"
              style={{
                animationPlayState: isPlaying ? 'running' : 'paused',
              }}
            >
              {track?.albumArtUrl ? (
                <img
                  src={track.albumArtUrl}
                  alt={track.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full"
                  style={{
                    background: `radial-gradient(circle, ${warmAccent}55 0%, #262523 70%)`,
                  }}
                />
              )}

              {/* Realistic holographic rainbow CD sheen */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none opacity-35 mix-blend-screen"
                style={{
                  background:
                    'conic-gradient(from 40deg, rgba(255,255,255,0.45) 0deg, transparent 45deg, rgba(120,220,255,0.45) 110deg, transparent 175deg, rgba(255,190,120,0.45) 240deg, transparent 310deg, rgba(255,255,255,0.45) 360deg)',
                }}
              />

              {/* Polycarbonate inner ring & spindle hole */}
              <div className="absolute w-16 h-16 rounded-full bg-white/18 backdrop-blur-sm border border-white/30 flex items-center justify-center">
                <div className="w-6 h-6 rounded-full bg-[#121110] border-2 border-zinc-400/70 shadow-inner" />
              </div>
            </div>

            {/* Subtle optical pickup laser arm accent */}
            <div
              aria-hidden="true"
              className="absolute -right-1 bottom-8 w-10 h-2.5 rounded-full bg-zinc-400/80 border border-white/25 shadow-md rotate-[-28deg] pointer-events-none"
            />
          </div>

          {/* Warm Amber Backlit LCD Readout */}
          <div
            className="w-full rounded-xl px-4 py-3 border border-amber-400/20 flex flex-col gap-2"
            style={{
              backgroundColor: '#1E160A',
              boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.75)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono-tech text-xs md:text-sm font-semibold text-amber-300 truncate">
                  {track ? track.name : 'INSERT DISC'}
                </p>
                <p className="font-mono-tech text-[10px] text-amber-200/60 truncate">
                  {track ? track.artists.join(', ') : 'Waiting for Spotify'}
                </p>
              </div>
              <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 shrink-0">
                {allLines.length > 0 && currentLineIndex >= 0
                  ? `TRK ${String(currentLineIndex + 1).padStart(2, '0')}`
                  : 'OPTICAL'}
              </span>
            </div>

            {/* Warm amber LCD line progress */}
            <div className="w-full h-1.5 rounded-full bg-amber-950/80 overflow-hidden">
              <motion.div
                style={{ scaleX: lineScaleX }}
                className="gpu-layer h-full origin-left bg-amber-400/90"
              />
            </div>
          </div>

          {/* Tactile deck mechanical button trim */}
          <div className="w-full flex items-center justify-between px-2 opacity-60">
            <div className="flex items-center gap-1.5">
              <span className="w-6 h-2 rounded-sm bg-white/20" />
              <span className="w-6 h-2 rounded-sm bg-white/20" />
              <span className="w-6 h-2 rounded-sm bg-white/20" />
            </div>
            <span className="font-mono-tech text-[9px] tracking-[0.22em] text-white/50">
              PCM 44.1KHZ · CALM DECK
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT HALF: Calm Flowing Side Lyrics */}
      <div className="relative z-10 w-full lg:w-[46%] flex flex-col justify-center min-h-[220px] lg:h-full pr-[2vw]">
        <div className="mb-4 flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.24em] text-white/40">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: warmAccent }}
          />
          <span>LINER NOTES // SIDE LYRICS</span>
        </div>

        <div className="flex flex-col justify-center gap-4 md:gap-5">
          <AnimatePresence mode="popLayout">
            {visibleLines.length > 0 ? (
              visibleLines.map(({ line, globalIndex, delta }) => {
                const isCurrent = globalIndex === currentLineIndex;
                const opacity = isCurrent
                  ? 1
                  : delta < 0
                    ? Math.max(0.16, 0.34 - Math.abs(delta) * 0.08)
                    : Math.max(0.14, 0.42 - delta * 0.1);
                const complex = isComplexScript(line.text);

                return (
                  <motion.div
                    key={`${line.time}-${globalIndex}`}
                    layout="position"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity, y: 0 }}
                    exit={{ opacity: 0, y: -18 }}
                    transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                    className="gpu-layer"
                  >
                    {line.text ? (
                      <p
                        className={`font-display-sans transition-all duration-300 ${
                          isCurrent ? 'font-bold' : 'font-medium'
                        }`}
                        style={{
                          fontSize: isCurrent
                            ? 'clamp(1.5rem, 2.8vw, 3rem)'
                            : 'clamp(1.05rem, 1.7vw, 1.7rem)',
                          lineHeight: complex ? 1.32 : 1.18,
                          letterSpacing: complex ? '0em' : '-0.02em',
                        }}
                      >
                        {isCurrent && line.words.length > 0
                          ? line.words.map((w, wIdx) => (
                              <span
                                key={`${line.time}-cd-${wIdx}`}
                                className="transition-colors duration-200"
                                style={{
                                  color:
                                    wIdx === activeWordIndex
                                      ? warmAccent
                                      : wIdx < activeWordIndex
                                        ? '#FAF6EE'
                                        : 'rgba(250,246,238,0.48)',
                                }}
                              >
                                {w.text}
                                {wIdx < line.words.length - 1 ? ' ' : ''}
                              </span>
                            ))
                          : line.text}
                      </p>
                    ) : (
                      <p className="font-mono-tech text-sm tracking-[0.35em] text-white/25">
                        •••
                      </p>
                    )}
                  </motion.div>
                );
              })
            ) : (
              <p className="font-editorial italic text-xl md:text-2xl text-white/40">
                Listening quietly…
              </p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export const CDDeckStyle: LyricStyleDefinition = {
  id: 'cd-deck',
  name: 'CD Recorder',
  shortLabel: 'CD Deck',
  description: 'Calm vintage CD recorder with stacked past CDs & side lyrics.',
  render: (state) => <CDDeckStage state={state} />,
};
