import type { AudioFeatures, ConcreteStyleId, TrackInfo } from './types';

const ALL_STYLE_IDS: ConcreteStyleId[] = [
  'bold-pop',
  'editorial-highlight',
  'kinetic-stack',
  'glitch-pulse',
  'mask-reveal',
  'scale-to-fill',
  'hyper-orbit',
  'liquid-prism',
  'brutalist-poster',
  'warp-tunnel',
  'quantum-shatter',
  'kinetic-cylinder',
  'laser-oscilloscope',
  'cd-deck',
  'cassette-tape',
  'split-flap',
  'sharpie-3d',
  'ai-code-art',
  'rhyme-xray',
  'physics-stage',
  'concert-jumbotron',
  'spider-verse',
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Automatically select the best kinetic typography style for a track.
 * Priority:
 * 1. Spotify AudioFeatures (energy, valence, tempo, danceability, acousticness)
 * 2. Artist genres heuristics
 * 3. Deterministic hash of track ID/name so each song has a consistent signature
 */
export function selectAutoStyle(
  track: TrackInfo | null,
  features?: AudioFeatures | null,
  genres: string[] = []
): ConcreteStyleId {
  if (!track) return 'bold-pop';

  if (features) {
    const { energy, valence, tempo, danceability, acousticness } = features;

    // Acoustic / intimate / ballad -> Editorial Highlight
    if (acousticness >= 0.55 || (energy < 0.42 && tempo < 102)) {
      return 'editorial-highlight';
    }

    // Fast electronic / climax / hyper-tempo -> Warp Tunnel
    if (tempo >= 136 && energy >= 0.8) {
      return 'warp-tunnel';
    }

    // High energy + moody/dark -> Glitch Pulse or Brutalist Poster
    if (energy >= 0.72 && valence < 0.42) {
      return tempo >= 115 ? 'glitch-pulse' : 'brutalist-poster';
    }

    // Upbeat, bright, danceable pop -> Bold Pop
    if (energy >= 0.65 && valence >= 0.55 && danceability >= 0.58) {
      return 'bold-pop';
    }

    // Dreamy / glossy synth / mid-high valence -> Liquid Prism
    if (valence >= 0.52 && energy >= 0.45 && acousticness < 0.4) {
      return 'liquid-prism';
    }

    // Spacey / mid-tempo / atmospheric -> Hyper Orbit
    if (energy < 0.65 && acousticness < 0.55) {
      return 'hyper-orbit';
    }

    // Rhythmic / groovy / rap / R&B -> Kinetic Stack
    if (danceability >= 0.68 || (tempo >= 85 && tempo <= 118 && energy >= 0.5)) {
      return 'kinetic-stack';
    }

    // Driving anthem / fast tempo -> Scale to Fill
    if (tempo >= 128 || energy >= 0.78) {
      return 'scale-to-fill';
    }

    // Cinematic mid-tempo -> Mask Reveal
    return 'mask-reveal';
  }

  // Fallback 1: Artist genre heuristics
  if (genres.length > 0) {
    const joined = genres.join(' ').toLowerCase();
    if (/(trance|psytrance|drum and bass|dnb|hardstyle|synthwave)/.test(joined)) {
      return 'warp-tunnel';
    }
    if (/(hyperpop|electronic|edm|techno|industrial|trap)/.test(joined)) {
      return 'glitch-pulse';
    }
    if (/(punk|metal|grunge|hardcore|experimental|phonk)/.test(joined)) {
      return 'brutalist-poster';
    }
    if (/(dream pop|shoegaze|psychedelic|space|chillwave)/.test(joined)) {
      return 'hyper-orbit';
    }
    if (/(future bass|nu-disco|electropop|house)/.test(joined)) {
      return 'liquid-prism';
    }
    if (/(lofi|lo-fi|chill|study|bossa|jazz|soul|r&b)/.test(joined)) {
      return 'cd-deck';
    }
    if (/(folk|acoustic|singer-songwriter|classical|indie|ambient)/.test(joined)) {
      return 'editorial-highlight';
    }
    if (/(hip hop|rap|r&b|soul|funk|afrobeats)/.test(joined)) {
      return 'kinetic-stack';
    }
    if (/(dance|pop|disco)/.test(joined)) {
      return 'bold-pop';
    }
    if (/(rock|arena|anthem|alternative)/.test(joined)) {
      return 'scale-to-fill';
    }
    if (/(cinematic|soundtrack)/.test(joined)) {
      return 'mask-reveal';
    }
  }

  // Fallback 2: Deterministic per-track selection
  const key = `${track.id}:${track.name}:${track.artists[0] ?? ''}`;
  const idx = hashString(key) % ALL_STYLE_IDS.length;
  return ALL_STYLE_IDS[idx];
}
