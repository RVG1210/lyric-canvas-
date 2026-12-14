import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { analyzeRhymeWindow } from '../rhymeAnalyzer';
import type { LyricStyleDefinition, LyricStyleState } from '../types';

interface ArcSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  active: boolean;
}

function RhymeXRayStage({ state }: { state: LyricStyleState }) {
  const {
    allLines,
    currentLineIndex,
    activeWordIndex,
    palette,
    track,
    songSection = 'verse',
    isPlaying,
  } = state;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const [arcs, setArcs] = useState<ArcSegment[]>([]);

  const safeLineIdx = Math.max(0, currentLineIndex);
  const analysis = useMemo(
    () => analyzeRhymeWindow(allLines, safeLineIdx),
    [allLines, safeLineIdx]
  );

  const windowLines = useMemo(() => {
    const out = [];
    for (let i = analysis.startLine; i <= analysis.endLine; i++) {
      if (allLines[i]) out.push({ line: allLines[i], index: i });
    }
    return out;
  }, [allLines, analysis.startLine, analysis.endLine]);

  // Recompute SVG laser arcs connecting rhyming words ONLY on milestone line/word changes
  useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    const nextArcs: ArcSegment[] = [];

    for (const conn of analysis.connections) {
      const elA = wordRefs.current.get(`${conn.fromLine}:${conn.fromWord}`);
      const elB = wordRefs.current.get(`${conn.toLine}:${conn.toWord}`);
      if (!elA || !elB) continue;

      const rA = elA.getBoundingClientRect();
      const rB = elB.getBoundingClientRect();
      const isActiveHit =
        (conn.toLine === currentLineIndex && conn.toWord <= activeWordIndex) ||
        (conn.fromLine === currentLineIndex && conn.fromWord === activeWordIndex);

      nextArcs.push({
        x1: rA.left + rA.width / 2 - rootRect.left,
        y1: rA.top + rA.height / 2 - rootRect.top,
        x2: rB.left + rB.width / 2 - rootRect.left,
        y2: rB.top + rB.height / 2 - rootRect.top,
        color: conn.color,
        active: isActiveHit,
      });
    }

    setArcs(nextArcs);
  }, [analysis, currentLineIndex, activeWordIndex]);

  const flowPct = Math.min(100, Math.round((analysis.activeSyllablesPerSec / 7.5) * 100));

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[#06070B] text-white select-none flex flex-col justify-between px-[6vw] py-[6vh]"
    >
      {/* Subtle Vox/Genius-style blueprint coordinate grid */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.14]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Ambient corner glow */}
      <div
        aria-hidden="true"
        className="absolute -top-32 -right-32 w-[45vw] h-[45vw] rounded-full blur-[120px] opacity-20 pointer-events-none"
        style={{ backgroundColor: palette.vibrant }}
      />

      {/* SVG Laser Arc Layer connecting rhyming syllables */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
      >
        <defs>
          <filter id="xray-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {arcs.map((arc, idx) => {
          const midX = (arc.x1 + arc.x2) / 2 + (idx % 2 === 0 ? 45 : -45);
          const midY = (arc.y1 + arc.y2) / 2 - 28;
          const d = `M ${arc.x1} ${arc.y1} Q ${midX} ${midY} ${arc.x2} ${arc.y2}`;
          return (
            <g key={`arc-${idx}`}>
              <path
                d={d}
                fill="none"
                stroke={arc.color}
                strokeWidth={arc.active ? 2.6 : 1.3}
                strokeDasharray={arc.active ? undefined : '5 5'}
                opacity={arc.active ? 0.88 : 0.34}
                filter={arc.active ? 'url(#xray-glow)' : undefined}
              />
              <circle
                cx={arc.x2}
                cy={arc.y2}
                r={arc.active ? 4.5 : 2.5}
                fill={arc.color}
                opacity={arc.active ? 1 : 0.45}
              />
            </g>
          );
        })}
      </svg>

      {/* Top Vox/Genius Flow Telemetry Header */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          {track?.albumArtUrl && (
            <img
              src={track.albumArtUrl}
              alt={track.name}
              className="w-11 h-11 rounded-lg object-cover border border-white/15"
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.24em] text-[#B8FF00]">
              <span className={`w-2 h-2 rounded-full bg-[#B8FF00] ${isPlaying ? 'animate-ping' : ''}`} />
              RHYME-SCHEME X-RAY // {songSection.toUpperCase()}
            </div>
            <div className="font-display-sans font-bold text-base truncate text-white/90">
              {track ? `${track.name} — ${track.artists[0] ?? ''}` : 'Awaiting Track'}
            </div>
          </div>
        </div>

        {/* Live Syllables/Sec Flow Meter + Rhyme Pocket Tag */}
        <div className="flex items-center gap-5">
          {analysis.dominantRhymeKey && (
            <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 font-mono-tech text-[11px] uppercase tracking-wider">
              <span className="text-white/45 mr-1.5">POCKET</span>
              <span className="text-[#00F0FF] font-bold">-{analysis.dominantRhymeKey}</span>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <div className="text-right font-mono-tech">
              <div className="text-[9px] uppercase tracking-widest text-white/45">
                FLOW SPEED
              </div>
              <div className="text-sm font-bold text-white">
                {analysis.activeSyllablesPerSec.toFixed(1)}{' '}
                <span className="text-[10px] text-white/50">SYL/S</span>
              </div>
            </div>
            <div className="w-24 h-2.5 rounded-full bg-white/10 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${flowPct}%`,
                  background: 'linear-gradient(90deg, #00F0FF, #B8FF00, #FF2E93)',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Center 4-Bar Highlighted Rhyme Matrix */}
      <div className="relative z-20 flex-1 flex flex-col justify-center gap-[3.2vh] max-w-6xl mx-auto w-full py-4">
        {windowLines.length === 0 ? (
          <div className="text-center font-mono-tech text-white/40 uppercase tracking-widest text-sm">
            Scanning lyrics for rhyme pockets...
          </div>
        ) : (
          windowLines.map(({ line, index }) => {
            const isCurrent = index === currentLineIndex;
            const isPast = index < currentLineIndex;

            return (
              <motion.div
                key={`xray-line-${line.time}-${index}`}
                initial={{ opacity: 0.35, x: -12 }}
                animate={{
                  opacity: isCurrent ? 1 : isPast ? 0.56 : 0.42,
                  scale: isCurrent ? 1.03 : 0.96,
                  x: 0,
                }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="origin-left flex flex-wrap items-center gap-x-3 gap-y-2"
              >
                <span className="font-mono-tech text-[11px] text-white/30 w-10 shrink-0">
                  {String(index + 1).padStart(2, '0')}
                </span>

                <div className="flex flex-wrap items-baseline gap-x-[0.38em] gap-y-2 font-display-sans font-extrabold leading-[1.15] text-[clamp(1.6rem,4.1vw,4rem)] tracking-tight">
                  {line.words.map((word, wIdx) => {
                    const match = analysis.wordMatches.get(`${index}:${wIdx}`);
                    const isSpoken =
                      isPast || (isCurrent && wIdx <= activeWordIndex);
                    const isExactActiveWord = isCurrent && wIdx === activeWordIndex;

                    const rhymeBg = match?.color;
                    return (
                      <span
                        key={`${index}-${wIdx}`}
                        ref={(el) => {
                          const key = `${index}:${wIdx}`;
                          if (el) wordRefs.current.set(key, el);
                          else wordRefs.current.delete(key);
                        }}
                        className="relative inline-block px-2 py-0.5 rounded-lg transition-all duration-150"
                        style={{
                          backgroundColor: rhymeBg
                            ? isSpoken
                              ? rhymeBg
                              : `${rhymeBg}24`
                            : isExactActiveWord
                              ? 'rgba(255,255,255,0.14)'
                              : 'transparent',
                          color: rhymeBg
                            ? isSpoken
                              ? '#050608'
                              : rhymeBg
                            : isSpoken
                              ? '#FFFFFF'
                              : 'rgba(255,255,255,0.5)',
                          boxShadow:
                            rhymeBg && isExactActiveWord
                              ? `0 0 28px ${rhymeBg}`
                              : undefined,
                          border: rhymeBg ? `1px solid ${rhymeBg}88` : '1px solid transparent',
                          transform: isExactActiveWord ? 'translateY(-3px) scale(1.06)' : undefined,
                        }}
                      >
                        {word.text}
                      </span>
                    );
                  })}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Bottom Rhyme Color Legend */}
      <div className="relative z-20 flex items-center justify-between text-[10px] font-mono-tech uppercase tracking-[0.2em] text-white/40 border-t border-white/10 pt-3">
        <span>AUTO PHONETIC CLUSTER DETECTION</span>
        <span>MATCHED MULTIS CONNECTED LIVE</span>
      </div>
    </div>
  );
}

export const RhymeXRayStyle: LyricStyleDefinition = {
  id: 'rhyme-xray',
  name: 'Rhyme X-Ray',
  shortLabel: 'X-Ray',
  description:
    'Vox/Genius-style phonetic rhyme highlighter with laser arcs and live syllable flow meter.',
  render: (state) => <RhymeXRayStage state={state} />,
};
