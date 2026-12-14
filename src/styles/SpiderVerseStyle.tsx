import { motion } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';

function SpiderVerseStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    currentLineIndex,
    activeWordIndex,
    palette,
    track,
    songSection = 'verse',
    emotionPoint,
  } = state;

  const panelFlip = currentLineIndex % 2 === 0;
  const tiltDeg = panelFlip ? -2.6 : 2.1;
  const comicAccent = emotionPoint?.color ?? '#FFE600';
  const words = currentLine?.words ?? [];

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none text-white flex flex-col justify-between p-[4vw]"
      style={{
        backgroundColor: '#0A0912',
      }}
    >
      {/* 1. Ben-Day Comic Halftone Dot Matrix Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          backgroundImage: `radial-gradient(${palette.vibrant}28 2px, transparent 2px), radial-gradient(#FF1E6E22 1.6px, transparent 1.6px)`,
          backgroundSize: '14px 14px',
          backgroundPosition: '0 0, 7px 7px',
        }}
      />

      {/* 2. Stepped Ripped-Diagonal Comic Album Art Panels */}
      {track?.albumArtUrl && (
        <motion.div
          key={`sv-panels-${currentLineIndex}`}
          initial={{ scale: 1.05, rotate: panelFlip ? -1.5 : 1.5 }}
          animate={{ scale: 1, rotate: panelFlip ? -0.4 : 0.4 }}
          transition={{ duration: 0.12, ease: 'linear' }}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden"
        >
          {/* Left/Top Slashed Comic Frame */}
          <div
            className="absolute top-[7%] left-[4%] w-[46%] h-[42%] border-[4px] border-black shadow-[10px_10px_0px_#000]"
            style={{
              clipPath: panelFlip
                ? 'polygon(0 0, 100% 0, 88% 100%, 4% 94%)'
                : 'polygon(3% 4%, 96% 0, 100% 92%, 0 100%)',
              opacity: 0.52,
            }}
          >
            <img
              src={track.albumArtUrl}
              alt=""
              className="w-full h-full object-cover contrast-150 saturate-150"
            />
            <div
              className="absolute inset-0 mix-blend-multiply"
              style={{ backgroundColor: '#00F0FF33' }}
            />
          </div>

          {/* Right/Bottom Counter-Slashed Comic Frame */}
          <div
            className="absolute bottom-[8%] right-[4%] w-[44%] h-[42%] border-[4px] border-black shadow-[10px_10px_0px_#000]"
            style={{
              clipPath: panelFlip
                ? 'polygon(8% 0, 100% 6%, 96% 100%, 0 92%)'
                : 'polygon(0 8%, 94% 0, 100% 96%, 12% 100%)',
              opacity: 0.48,
            }}
          >
            <img
              src={track.albumArtUrl}
              alt=""
              className="w-full h-full object-cover contrast-150 hue-rotate-15"
            />
            <div
              className="absolute inset-0 mix-blend-screen"
              style={{ backgroundColor: '#FF1E6E2E' }}
            />
          </div>
        </motion.div>
      )}

      {/* 3. Radial Manga Action Speed-Lines */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.12]"
        style={{
          backgroundImage:
            'repeating-conic-gradient(from 0deg at 50% 50%, transparent 0deg 6deg, rgba(255,255,255,0.5) 6deg 6.8deg, transparent 6.8deg 14deg)',
        }}
      />

      {/* 4. Top Comic Zine Header Stamps */}
      <div className="relative z-20 flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#FFE600] text-black border-[3px] border-black shadow-[4px_4px_0_#000] font-condensed text-base tracking-wider uppercase -rotate-1">
          <span>ISSUE #{String(Math.max(1, currentLineIndex + 1)).padStart(2, '0')}</span>
          <span>·</span>
          <span>{songSection.toUpperCase()}</span>
        </div>

        <div className="hidden sm:flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-widest">
          <span className="px-2 py-1 bg-[#00F0FF] text-black font-bold border-2 border-black shadow-[3px_3px_0_#000]">
            CMYK-4C
          </span>
          <span className="px-2 py-1 bg-[#FF1E6E] text-white font-bold border-2 border-black shadow-[3px_3px_0_#000]">
            {track ? track.artists[0] : 'SPIDER-VERSE'}
          </span>
        </div>
      </div>

      {/* 5. Center CMYK Off-Register Chromatic Action Typography */}
      <div className="relative z-20 my-auto flex flex-col items-center justify-center text-center px-2">
        {prevLine?.text && (
          <div className="mb-3 px-3 py-1 bg-black/85 border-2 border-white/25 font-condensed text-lg md:text-2xl uppercase tracking-wider text-white/55 -rotate-1">
            {prevLine.text}
          </div>
        )}

        <motion.div
          key={`sv-line-${currentLine?.time}-${currentLine?.text}`}
          initial={{ scale: 0.9, rotate: tiltDeg * 1.6 }}
          animate={{ scale: 1, rotate: tiltDeg }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          className="relative max-w-6xl"
        >
          {/* Main Words */}
          <div className="flex flex-wrap items-center justify-center gap-x-[0.26em] gap-y-[0.18em] font-condensed uppercase leading-[0.9] text-[clamp(3rem,8.8vw,8.6rem)]">
            {words.map((w, idx) => {
              const isHit = idx === activeWordIndex;
              const isPast = idx < activeWordIndex;
              const isPunch = /[!?]/.test(w.text) || w.cleanText.length >= 7;

              return (
                <span
                  key={`${idx}-${w.text}`}
                  className="relative inline-block transition-transform duration-100"
                  style={{
                    transform: isHit
                      ? `scale(1.12) rotate(${idx % 2 === 0 ? -3 : 3}deg)`
                      : isPast
                        ? 'scale(1)'
                        : 'scale(0.94)',
                    opacity: isHit || isPast ? 1 : 0.42,
                  }}
                >
                  {/* Cyan CMYK Split Layer */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none select-none"
                    style={{
                      color: '#00F0FF',
                      transform: isHit ? 'translate(-6px, -4px)' : 'translate(-3px, -2px)',
                      WebkitTextStroke: '2px #000',
                    }}
                  >
                    {w.text}
                  </span>

                  {/* Magenta CMYK Split Layer */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none select-none"
                    style={{
                      color: '#FF1E6E',
                      transform: isHit ? 'translate(6px, 4px)' : 'translate(3px, 2px)',
                      WebkitTextStroke: '2px #000',
                    }}
                  >
                    {w.text}
                  </span>

                  {/* Core Inked Comic Fill */}
                  <span
                    className="relative"
                    style={{
                      color: isHit ? comicAccent : isPunch && isPast ? '#FFE600' : '#FFFFFF',
                      WebkitTextStroke: '3px #000000',
                      textShadow: '6px 6px 0px #000000',
                    }}
                  >
                    {w.text}
                  </span>
                </span>
              );
            })}
          </div>
        </motion.div>

        {nextLine?.text && (
          <div className="mt-5 px-3 py-1 bg-white text-black font-condensed font-bold text-base md:text-xl uppercase tracking-wider border-2 border-black shadow-[4px_4px_0_#FF1E6E] rotate-1 max-w-2xl truncate">
            NEXT // {nextLine.text}
          </div>
        )}
      </div>

      {/* 6. Bottom Comic Action Footer */}
      <div className="relative z-20 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-[0.22em]">
        <span className="px-2 py-0.5 bg-black/80 border border-white/25 text-white/75">
          HALFTONE STEPPED SHUTTER
        </span>
        <span className="px-2 py-0.5 bg-black/80 border border-white/25 text-[#00F0FF]">
          {track?.name ?? 'LYRIC CANVAS'}
        </span>
      </div>
    </div>
  );
}

export const SpiderVerseStyle: LyricStyleDefinition = {
  id: 'spider-verse',
  name: 'Spider-Verse Ink',
  shortLabel: 'Spider',
  description:
    'Halftone comic panels, diagonal album-art slashes & off-register CMYK chromatic ink.',
  render: (state) => <SpiderVerseStage state={state} />,
};
