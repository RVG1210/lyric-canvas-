import type { TimedLyricLine, WordTiming } from './types';

function formatLrcTag(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const centis = Math.floor((clamped % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

/**
 * Serialize TimedLyricLine[] into Enhanced LRC format with per-word <mm:ss.xx> tags.
 */
export function formatEnhancedLRC(lines: TimedLyricLine[]): string {
  return lines
    .map((line) => {
      const lineTag = `[${formatLrcTag(line.time)}]`;
      if (!line.words.length) return `${lineTag}${line.text}`;
      const wordBody = line.words
        .map((w) => `<${formatLrcTag(w.startTimeMs)}>${w.text}`)
        .join(' ');
      return `${lineTag}${wordBody}`;
    })
    .join('\n');
}

const ENHANCED_LRC_STORAGE_PREFIX = 'lyric_canvas_enhanced_lrc_';

export function saveCustomEnhancedLRC(trackId: string, lrc: string): void {
  try {
    localStorage.setItem(`${ENHANCED_LRC_STORAGE_PREFIX}${trackId}`, lrc);
  } catch {
    // ignore quota error
  }
}

export function loadCustomEnhancedLRC(trackId: string): string | null {
  try {
    return localStorage.getItem(`${ENHANCED_LRC_STORAGE_PREFIX}${trackId}`);
  } catch {
    return null;
  }
}

export function clearCustomEnhancedLRC(trackId: string): void {
  try {
    localStorage.removeItem(`${ENHANCED_LRC_STORAGE_PREFIX}${trackId}`);
  } catch {
    // ignore
  }
}

/**
 * Stateful studio Tap-to-Author recorder that captures human-tapped millisecond
 * timestamps word-by-word across a song and compiles a true Enhanced LRC.
 */
export class TapAuthorRecorder {
  private sourceLines: TimedLyricLine[];
  private cursorLine = 0;
  private cursorWord = 0;
  private tappedTimes: Map<string, number> = new Map();

  constructor(lines: TimedLyricLine[], startLineIndex = 0) {
    this.sourceLines = lines.map((l) => ({
      ...l,
      words: l.words.map((w) => ({ ...w })),
    }));
    this.cursorLine = Math.max(0, Math.min(lines.length - 1, startLineIndex));
    this.cursorWord = 0;
    this.advancePastEmptyLines();
  }

  private advancePastEmptyLines(): void {
    while (
      this.cursorLine < this.sourceLines.length &&
      this.sourceLines[this.cursorLine].words.length === 0
    ) {
      this.cursorLine++;
      this.cursorWord = 0;
    }
  }

  public getCursor(): {
    lineIndex: number;
    wordIndex: number;
    done: boolean;
    totalTapped: number;
  } {
    return {
      lineIndex: this.cursorLine,
      wordIndex: this.cursorWord,
      done: this.cursorLine >= this.sourceLines.length,
      totalTapped: this.tappedTimes.size,
    };
  }

  public tap(currentTimeMs: number): {
    lineIndex: number;
    wordIndex: number;
    wordText: string;
    done: boolean;
  } {
    if (this.cursorLine >= this.sourceLines.length) {
      return { lineIndex: -1, wordIndex: -1, wordText: '', done: true };
    }

    const line = this.sourceLines[this.cursorLine];
    const word = line.words[this.cursorWord];
    const key = `${this.cursorLine}:${this.cursorWord}`;
    const safeTime = Math.max(0, Math.round(currentTimeMs));
    this.tappedTimes.set(key, safeTime);

    const prevLine = this.cursorLine;
    const prevWord = this.cursorWord;

    this.cursorWord++;
    if (this.cursorWord >= line.words.length) {
      this.cursorLine++;
      this.cursorWord = 0;
      this.advancePastEmptyLines();
    }

    return {
      lineIndex: prevLine,
      wordIndex: prevWord,
      wordText: word?.text ?? '',
      done: this.cursorLine >= this.sourceLines.length,
    };
  }

  public buildTimedLines(): TimedLyricLine[] {
    const out: TimedLyricLine[] = this.sourceLines.map((line, lIdx) => {
      if (line.words.length === 0) return line;

      const updatedWords: WordTiming[] = line.words.map((w, wIdx) => {
        const tapped = this.tappedTimes.get(`${lIdx}:${wIdx}`);
        return {
          ...w,
          startTimeMs: tapped ?? w.startTimeMs,
        };
      });

      // Ensure monotonic ordering and set endTimeMs to next word/line start
      for (let i = 0; i < updatedWords.length; i++) {
        if (i > 0 && updatedWords[i].startTimeMs <= updatedWords[i - 1].startTimeMs) {
          updatedWords[i].startTimeMs = updatedWords[i - 1].startTimeMs + 90;
        }
      }

      const lineStart = updatedWords[0].startTimeMs;
      const nextLineStart =
        lIdx < this.sourceLines.length - 1
          ? this.tappedTimes.get(`${lIdx + 1}:0`) ?? this.sourceLines[lIdx + 1].time
          : Math.max(line.endTime, updatedWords[updatedWords.length - 1].startTimeMs + 900);

      for (let i = 0; i < updatedWords.length; i++) {
        const nextEnd =
          i < updatedWords.length - 1
            ? updatedWords[i + 1].startTimeMs
            : Math.max(updatedWords[i].startTimeMs + 120, nextLineStart);
        updatedWords[i].endTimeMs = nextEnd;
      }

      return {
        time: lineStart,
        endTime: Math.max(lineStart + 120, nextLineStart),
        text: line.text,
        words: updatedWords,
      };
    });

    return out;
  }
}
