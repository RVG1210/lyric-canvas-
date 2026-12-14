import type { AudioFeatures, ConcreteStyleId, TimedLyricLine } from './types';

export type SongSectionKind = 'intro' | 'verse' | 'chorus' | 'climax';

export interface SongSectionAnalysis {
  sections: SongSectionKind[];
  storyboard: Record<SongSectionKind, ConcreteStyleId>;
}

function normalizeLine(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Analyze lyric structure (repetition, density, instrumental breaks) so Director Mode
 * can automatically cut between complementary kinetic styles mid-song like a music video.
 */
export function analyzeSongSections(
  lines: TimedLyricLine[],
  features?: AudioFeatures | null
): SongSectionAnalysis {
  const highEnergy = features ? features.energy >= 0.7 : false;
  const storyboard: Record<SongSectionKind, ConcreteStyleId> = highEnergy
    ? {
        intro: 'mask-reveal',
        verse: 'kinetic-stack',
        chorus: 'quantum-shatter',
        climax: 'warp-tunnel',
      }
    : {
        intro: 'editorial-highlight',
        verse: 'mask-reveal',
        chorus: 'kinetic-cylinder',
        climax: 'laser-oscilloscope',
      };

  if (lines.length === 0) {
    return { sections: [], storyboard };
  }

  // Count normalized occurrences to detect chorus/hook repetition
  const counts = new Map<string, number>();
  for (const line of lines) {
    const norm = normalizeLine(line.text);
    if (norm.length >= 6) {
      counts.set(norm, (counts.get(norm) ?? 0) + 1);
    }
  }

  const sections: SongSectionKind[] = lines.map((line, idx) => {
    const norm = normalizeLine(line.text);
    if (!norm) return 'intro';

    const durSec = Math.max(0.5, (line.endTime - line.time) / 1000);
    const wps = line.words.length / durSec;
    const isLateSong = idx >= Math.floor(lines.length * 0.68);
    const repeats = counts.get(norm) ?? 1;

    // Very fast dense delivery or exclamation late in the track -> Climax
    if (wps >= 2.9 || (isLateSong && /!/.test(line.text))) {
      return 'climax';
    }

    // Repeated hook/refrain -> Chorus
    if (repeats >= 2) {
      return 'chorus';
    }

    // First opening line before chorus -> Intro
    if (idx === 0 && line.time < 18_000) {
      return 'intro';
    }

    return 'verse';
  });

  // Smooth isolated 1-line flickers inside a chorus block
  for (let i = 1; i < sections.length - 1; i++) {
    if (
      sections[i] === 'verse' &&
      sections[i - 1] === 'chorus' &&
      sections[i + 1] === 'chorus'
    ) {
      sections[i] = 'chorus';
    }
  }

  return { sections, storyboard };
}

export function pickDirectorStyle(
  lineIndex: number,
  analysis: SongSectionAnalysis,
  fallbackStyle: ConcreteStyleId
): ConcreteStyleId {
  if (lineIndex < 0 || lineIndex >= analysis.sections.length) {
    return analysis.storyboard.intro ?? fallbackStyle;
  }
  const kind = analysis.sections[lineIndex];
  return analysis.storyboard[kind] ?? fallbackStyle;
}
