import type { TimedLyricLine } from './types';

export type EmotionMood =
  | 'nostalgic'
  | 'tense'
  | 'euphoric'
  | 'heartbreak'
  | 'reflective';

export interface LineEmotionPoint {
  lineIndex: number;
  mood: EmotionMood;
  intensity: number; // 0.1 .. 1.0
  valence: number; // -1.0 .. +1.0
  color: string;
  label: string;
}

const MOOD_META: Record<EmotionMood, { color: string; label: string }> = {
  nostalgic: { color: '#F59E0B', label: 'Nostalgic' },
  tense: { color: '#EF4444', label: 'Tension' },
  euphoric: { color: '#B8FF00', label: 'Euphoric' },
  heartbreak: { color: '#818CF8', label: 'Heartbreak' },
  reflective: { color: '#38BDF8', label: 'Reflective' },
};

const EUPHORIC_RE =
  /\b(?:shine|bright|high|fly|dance|gold|alive|forever|king|queen|magic|party|light|free|victory|win|love|kiss|smile|dream|pyaar|ishq|khushi)\b|प्यार|इश्क़|खुशी|사랑|輝/i;
const HEARTBREAK_RE =
  /\b(?:cry|tears|alone|broken|gone|miss|pain|hurt|goodbye|sorry|leave|lonely|empty|lost|dead|cold|drowning|dard|judai|rona|tanhai)\b|दर्द|जुदाई|आँसू|तन्हा|눈물|이별|涙/i;
const TENSE_RE =
  /\b(?:run|fast|fire|burn|blood|fight|war|rage|scream|break|crash|storm|thunder|dark|shadow|fear|kill|aag|toofan|shor)\b|आग|तूफ़ान|शोर|불|闇/i;
const NOSTALGIC_RE =
  /\b(?:remember|yesterday|young|summer|night|old|memory|back|home|child|time|faded|photograph|yaad|kal|raat|purani)\b|याद|कल|रात|추억|昔/i;

/**
 * Score emotional mood, intensity, and valence line-by-line across the song
 * so lighting, shader temperature, and camera speed evolve with the narrative.
 */
export function analyzeEmotionalArc(
  lines: TimedLyricLine[]
): LineEmotionPoint[] {
  if (lines.length === 0) return [];

  const raw = lines.map((line, idx) => {
    const text = line.text || '';
    const durSec = Math.max(0.5, (line.endTime - line.time) / 1000);
    const wps = line.words.length / durSec;
    const exclaim = (text.match(/!/g)?.length ?? 0) * 0.16;

    let mood: EmotionMood = 'reflective';
    let valence = 0.05;
    let intensity = Math.min(1, 0.32 + wps * 0.12 + exclaim);

    if (TENSE_RE.test(text)) {
      mood = 'tense';
      valence = -0.45;
      intensity = Math.min(1, intensity + 0.32);
    } else if (HEARTBREAK_RE.test(text)) {
      mood = 'heartbreak';
      valence = -0.8;
      intensity = Math.min(1, intensity + 0.22);
    } else if (EUPHORIC_RE.test(text)) {
      mood = 'euphoric';
      valence = 0.85;
      intensity = Math.min(1, intensity + 0.28);
    } else if (NOSTALGIC_RE.test(text)) {
      mood = 'nostalgic';
      valence = 0.2;
      intensity = Math.min(1, intensity + 0.12);
    }

    const meta = MOOD_META[mood];
    return {
      lineIndex: idx,
      mood,
      intensity: Number(intensity.toFixed(3)),
      valence: Number(valence.toFixed(3)),
      color: meta.color,
      label: meta.label,
    };
  });

  // Smooth intensity slightly across adjacent lines for cinematic flow
  return raw.map((pt, idx) => {
    const prev = idx > 0 ? raw[idx - 1].intensity : pt.intensity;
    const next = idx < raw.length - 1 ? raw[idx + 1].intensity : pt.intensity;
    const smoothed = Number(((prev * 0.2 + pt.intensity * 0.6 + next * 0.2)).toFixed(3));
    return { ...pt, intensity: smoothed };
  });
}
