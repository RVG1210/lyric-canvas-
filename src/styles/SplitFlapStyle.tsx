import { motion } from 'framer-motion';
import { useMemo } from 'react';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { isComplexScript } from './shared';

interface FlapCell {
  key: string;
  label: string;
  isActiveWord: boolean;
  isPastWord: boolean;
  delay: number;
}

/**
 * Split-Flap (Solari Airport Departure Board) Stage.
 * Renders mechanical hinged character tiles (for Latin) or whole-word flaps
 * (for Indic/Arabic cursive scripts so ligatures never break).
 */
function SplitFlapStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    currentLineIndex,
    activeWordIndex,
    palette,
    isAutoMode,
    track,
  } = state;

  const activeColor = isAutoMode ? palette.vibrant : '#FFCC33';
  const words = currentLine?.words ?? [];
  const fullText = currentLine?.text ?? '';
  const complex = isComplexScript(fullText);

  // Build mechanical flap cells organized into balanced horizontal rows
  const rows = useMemo<FlapCell[][]>(() => {
    if (words.length === 0) {
      return [
        [
          {
            key: 'idle-0',
            label: '•••',
            isActiveWord: false,
            isPastWord: false,
            delay: 0,
          },
        ],
      ];
    }

    if (complex) {
      // Keep non-Latin words intact inside mechanical word-flaps so ligatures/matras stay crisp
      const result: FlapCell[][] = [];
      let row: FlapCell[] = [];
      let rowLen = 0;
      words.forEach((w, wIdx) => {
        const wLen = Array.from(w.text).length;
        if (row.length > 0 && rowLen + wLen > 20) {
          result.push(row);
          row = [];
          rowLen = 0;
        }
        row.push({
          key: `${currentLine?.time}-w-${wIdx}`,
          label: w.text,
          isActiveWord: wIdx === activeWordIndex,
          isPastWord: wIdx < activeWordIndex,
          delay: Math.min(0.28, wIdx * 0.03),
        });
        rowLen += wLen + 1;
      });
      if (row.length > 0) result.push(row);
      return result;
    }

    // Latin: character-by-character Solari departure tiles wrapped neatly into <= 16 chars/row
    const maxCols = 16;
    const linesOfWords: Array<Array<{ text: string; wIdx: number }>> = [];
    let curRow: Array<{ text: string; wIdx: number }> = [];
    let curLen = 0;

    words.forEach((w, wIdx) => {
      const upper = w.text.toUpperCase();
      const needed = (curRow.length > 0 ? 1 : 0) + upper.length;
      if (curRow.length > 0 && curLen + needed > maxCols) {
        linesOfWords.push(curRow);
        curRow = [{ text: upper, wIdx }];
        curLen = upper.length;
      } else {
        curRow.push({ text: upper, wIdx });
        curLen += needed;
      }
    });
    if (curRow.length > 0) linesOfWords.push(curRow);

    let tileOrder = 0;
    return linesOfWords.map((rowWords, rIdx) => {
      const cells: FlapCell[] = [];
      rowWords.forEach((item, idxInRow) => {
        if (idxInRow > 0) {
          cells.push({
            key: `${currentLine?.time}-sp-${rIdx}-${idxInRow}`,
            label: ' ',
            isActiveWord: false,
            isPastWord: false,
            delay: 0,
          });
        }
        for (let c = 0; c < item.text.length; c++) {
          const ch = item.text[c];
          cells.push({
            key: `${currentLine?.time}-ch-${rIdx}-${idxInRow}-${c}-${ch}`,
            label: ch,
            isActiveWord: item.wIdx === activeWordIndex,
            isPastWord: item.wIdx < activeWordIndex,
            delay: Math.min(0.32, tileOrder * 0.014),
          });
          tileOrder++;
        }
      });
      return cells;
    });
  }, [words, complex, currentLine?.time, activeWordIndex]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden px-[5vw] py-[5vh]"
      style={{
        backgroundColor: '#0C0D10',
        color: '#F4F4F0',
      }}
    >
      {/* Brushed dark industrial cabinet border */}
      <div className="relative z-10 w-full flex items-center justify-between border-b border-white/10 pb-3 font-mono-tech text-xs uppercase tracking-[0.22em]">
        <div className="flex items-center gap-3">
          <span
            className="px-2 py-0.5 rounded-sm font-bold text-black"
            style={{ backgroundColor: activeColor }}
          >
            GATE {String(Math.max(1, currentLineIndex + 1)).padStart(2, '0')}
          </span>
          <span className="text-white/75 truncate max-w-[45vw]">
            {track ? `${track.name.toUpperCase()} — ${track.artists[0]?.toUpperCase() ?? ''}` : 'SOLARI SPLIT-FLAP'}
          </span>
        </div>
        <span className="hidden sm:inline text-white/40">SOLARI BOARD // DEP</span>
      </div>

      {/* Previous & Next Departure Strips + Main Mechanical Flap Matrix */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-6 my-4">
        {/* Departed previous line */}
        <div className="w-full max-w-5xl rounded-lg bg-[#15171C] border border-white/10 px-4 py-2 flex items-center justify-between gap-4 opacity-55">
          <span className="font-mono-tech text-[10px] uppercase tracking-widest text-white/40 shrink-0">
            PREV
          </span>
          <p className="font-mono-tech text-xs sm:text-sm uppercase tracking-wider truncate text-white/65">
            {prevLine?.text || '---'}
          </p>
        </div>

        {/* Mechanical Split-Flap Matrix */}
        <div
          className="w-full max-w-6xl rounded-2xl bg-[#111317] border-2 border-white/12 p-4 sm:p-6 shadow-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3"
          style={{
            perspective: '900px',
            boxShadow: '0 24px 70px rgba(0,0,0,0.75), inset 0 2px 12px rgba(0,0,0,0.8)',
          }}
        >
          {rows.map((row, rIdx) => (
            <div
              key={`flap-row-${currentLine?.time ?? 'idle'}-${rIdx}`}
              className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
            >
              {row.map((cell) => {
                if (cell.label === ' ') {
                  return <span key={cell.key} className="w-3 sm:w-5" />;
                }

                const textColor = cell.isActiveWord
                  ? activeColor
                  : cell.isPastWord
                    ? '#F8F7F2'
                    : 'rgba(248, 247, 242, 0.42)';

                return (
                  <motion.div
                    key={cell.key}
                    initial={{ rotateX: -88, opacity: 0.35 }}
                    animate={{ rotateX: 0, opacity: 1 }}
                    transition={{
                      duration: 0.22,
                      delay: cell.delay,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`gpu-layer relative rounded-md border border-white/12 flex items-center justify-center overflow-hidden shadow-md ${
                      complex
                        ? 'px-3.5 py-2 min-w-[3.2rem]'
                        : 'w-9 h-12 sm:w-12 sm:h-16 md:w-14 md:h-20'
                    }`}
                    style={{
                      background:
                        'linear-gradient(to bottom, #1F2229 0%, #191B20 49%, #121418 51%, #17191E 100%)',
                      transformOrigin: '50% 50%',
                    }}
                  >
                    {/* Center mechanical split hinge line */}
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-1/2 h-[1.5px] bg-black/85 z-20 pointer-events-none"
                    />
                    <span
                      className={`relative z-10 font-condensed font-bold leading-none select-none transition-colors duration-100 ${
                        complex ? 'text-2xl sm:text-4xl' : 'text-3xl sm:text-5xl md:text-6xl'
                      }`}
                      style={{
                        color: textColor,
                        textShadow: cell.isActiveWord
                          ? `0 0 18px ${activeColor}66`
                          : 'none',
                      }}
                    >
                      {cell.label}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Queued next line */}
        <div className="w-full max-w-5xl rounded-lg bg-[#15171C] border border-white/10 px-4 py-2 flex items-center justify-between gap-4 opacity-65">
          <span
            className="font-mono-tech text-[10px] uppercase tracking-widest shrink-0"
            style={{ color: activeColor }}
          >
            NEXT
          </span>
          <p className="font-mono-tech text-xs sm:text-sm uppercase tracking-wider truncate text-white/75">
            {nextLine?.text || 'END OF LINE'}
          </p>
        </div>
      </div>

      {/* Bottom Solari Rivet Footer */}
      <div className="relative z-10 flex items-center justify-between font-mono-tech text-[11px] uppercase tracking-[0.22em] text-white/35">
        <span>MECHANICAL SPLIT-FLAP DISPLAY</span>
        <span>BOARDING // LIVE SYNC</span>
      </div>
    </div>
  );
}

export const SplitFlapStyle: LyricStyleDefinition = {
  id: 'split-flap',
  name: 'Split-Flap Board',
  shortLabel: 'Split-Flap',
  description: 'Solari airport mechanical flap tiles flipping per lyric line.',
  render: (state) => <SplitFlapStage state={state} />,
};
