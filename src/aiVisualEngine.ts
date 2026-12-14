import type {
  AudioFeatures,
  ColorPalette,
  TimedLyricLine,
  TrackInfo,
} from './types';

export type ConcreteAuraPreset =
  | 'dark-luxe'
  | 'a24-film'
  | 'opium-rage'
  | 'anime-overdrive';

export type AuraPresetSetting = 'auto-ai' | ConcreteAuraPreset;

export interface CustomSvgLayer {
  d: string;
  fill?: string;
  stroke?: string;
  opacity?: number;
}

export interface VisualSceneRecipe {
  source: 'local-ai' | 'gemini-ai';
  aura: ConcreteAuraPreset;
  themeName: string;
  moodCaption: string;
  accentColor: string;
  secondaryColor: string;
  flareColor: string;
  motionSpeed: number;
  customSvgPaths: CustomSvgLayer[];
}

export interface LineImageryBoost {
  rain: boolean;
  fire: boolean;
  stars: boolean;
  ocean: boolean;
  city: boolean;
  love: boolean;
}

const IMAGERY_PATTERNS: Record<keyof LineImageryBoost, RegExp> = {
  rain: /\b(?:rain|tears|storm|thunder|cloud|wet|drop|barish)\b|बारिश|बरसात|मींह|ਮੀਂਹ|비|雨/i,
  fire: /\b(?:fire|burn|flame|sun|gold|heat|spark|ash|aag)\b|आग|धूप|불|炎/i,
  stars: /\b(?:star|stars|moon|night|sky|galaxy|space|midnight|dream|chand|raat|tare)\b|चाँद|चंदा|तारे|रात|달|별|星|夜/i,
  ocean: /\b(?:ocean|sea|wave|waves|tide|water|river|drown|samandar)\b|समुंदर|पानी|바다|海/i,
  city: /\b(?:city|street|lights|neon|highway|car|drive|tower|shehar)\b|शहर|सड़क|도시|街/i,
  love: /\b(?:love|heart|eyes|soul|kiss|touch|forever|dil|pyaar|ishq)\b|दिल|प्यार|इश्क़|사랑|愛/i,
};

export function analyzeLineImagery(lineText?: string): LineImageryBoost {
  const text = lineText ?? '';
  return {
    rain: IMAGERY_PATTERNS.rain.test(text),
    fire: IMAGERY_PATTERNS.fire.test(text),
    stars: IMAGERY_PATTERNS.stars.test(text),
    ocean: IMAGERY_PATTERNS.ocean.test(text),
    city: IMAGERY_PATTERNS.city.test(text),
    love: IMAGERY_PATTERNS.love.test(text),
  };
}

const AURA_STORAGE_KEY = 'lyric_canvas_aura_preset';

export function getStoredAuraPreset(): AuraPresetSetting {
  try {
    const raw = localStorage.getItem(AURA_STORAGE_KEY);
    if (
      raw === 'auto-ai' ||
      raw === 'dark-luxe' ||
      raw === 'a24-film' ||
      raw === 'opium-rage' ||
      raw === 'anime-overdrive'
    ) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'auto-ai';
}

export function setStoredAuraPreset(preset: AuraPresetSetting): void {
  try {
    localStorage.setItem(AURA_STORAGE_KEY, preset);
  } catch {
    // ignore
  }
}

const GEMINI_KEY_STORAGE = 'lyric_canvas_gemini_api_key';

export function getStoredGeminiKey(): string {
  const fromEnv = (import.meta.env?.VITE_GEMINI_API_KEY ?? '').trim();
  if (fromEnv) return fromEnv;
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) ?? '').trim();
  } catch {
    return '';
  }
}

export function setStoredGeminiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // Ignore storage error
  }
}

function chooseAuraFromTrack(
  track: TrackInfo | null,
  lines: TimedLyricLine[],
  features?: AudioFeatures | null
): ConcreteAuraPreset {
  const energy = features?.energy ?? 0.62;
  const valence = features?.valence ?? 0.45;
  const tempo = features?.tempo ?? 114;
  const acoustic = features?.acousticness ?? 0.22;

  const corpus = `${track?.name ?? ''} ${lines
    .slice(0, 20)
    .map((l) => l.text)
    .join(' ')}`.toLowerCase();

  // Rage / hyper / aggressive -> Opium Rage
  if ((energy >= 0.8 && valence < 0.42) || /\b(rage|slatt|vamp|demon|blood|lit|turnt|mosh)\b/.test(corpus)) {
    return 'opium-rage';
  }

  // Fast electronic / hyperpop / anime -> Anime Overdrive
  if (tempo >= 134 && energy >= 0.72) {
    return 'anime-overdrive';
  }

  // Acoustic / dreamy / nostalgic / slow -> A24 Film
  if (acoustic >= 0.5 || tempo < 96 || energy < 0.45) {
    return 'a24-film';
  }

  // Default signature late-night luxury tour vibe -> Dark Luxe
  return 'dark-luxe';
}

/**
 * Deterministic Aura visual director that matches each song to one of 4
 * Main-Character tour/edit aesthetics using audio features, lyric tone, and album palette.
 */
export function buildLocalVisualRecipe(
  track: TrackInfo | null,
  lines: TimedLyricLine[],
  palette: ColorPalette,
  features?: AudioFeatures | null,
  forcedPreset: AuraPresetSetting = 'auto-ai'
): VisualSceneRecipe {
  const aura: ConcreteAuraPreset =
    forcedPreset === 'auto-ai'
      ? chooseAuraFromTrack(track, lines, features)
      : forcedPreset;

  const tempo = features?.tempo ?? 115;
  const motionSpeed = Math.max(0.65, Math.min(1.6, tempo / 112));
  const accent = palette.vibrant || '#b8ff00';
  const secondary = palette.accent || '#00f0ff';

  switch (aura) {
    case 'opium-rage':
      return {
        source: 'local-ai',
        aura: 'opium-rage',
        themeName: 'OPIUM // RAGE',
        moodCaption: 'High-contrast tour strobe & velocity slam',
        accentColor: '#FF1E38',
        secondaryColor: '#FFFFFF',
        flareColor: '#FF1E38',
        motionSpeed: Math.max(1.1, motionSpeed),
        customSvgPaths: [],
      };
    case 'a24-film':
      return {
        source: 'local-ai',
        aura: 'a24-film',
        themeName: 'A24 // 35MM CINEMA',
        moodCaption: '2.39:1 widescreen grain & golden subtitles',
        accentColor: '#F5D68A',
        secondaryColor: accent,
        flareColor: '#F5C469',
        motionSpeed: Math.min(0.95, motionSpeed),
        customSvgPaths: [],
      };
    case 'anime-overdrive':
      return {
        source: 'local-ai',
        aura: 'anime-overdrive',
        themeName: 'ANIME // OVERDRIVE',
        moodCaption: 'Radial speed-lines & katana neon slash',
        accentColor: accent,
        secondaryColor: '#00F0FF',
        flareColor: '#00F0FF',
        motionSpeed: Math.max(1.2, motionSpeed),
        customSvgPaths: [],
      };
    case 'dark-luxe':
    default:
      return {
        source: 'local-ai',
        aura: 'dark-luxe',
        themeName: 'DARK LUXE // DRIVE',
        moodCaption: '3D album monolith, lens flare & serif mashup',
        accentColor: accent,
        secondaryColor: secondary,
        flareColor: accent,
        motionSpeed,
        customSvgPaths: [],
      };
  }
}

const SAFE_SVG_PATH_RE = /^[MLHVCSQTAZmlhvcsqtaz0-9.,\s+-]+$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeSvgPaths(raw: unknown): CustomSvgLayer[] {
  if (!Array.isArray(raw)) return [];
  const clean: CustomSvgLayer[] = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const d = typeof obj.d === 'string' ? obj.d.trim() : '';
    if (!d || d.length > 500 || !SAFE_SVG_PATH_RE.test(d)) continue;
    clean.push({
      d,
      fill:
        typeof obj.fill === 'string' && HEX_COLOR_RE.test(obj.fill)
          ? obj.fill
          : 'none',
      stroke:
        typeof obj.stroke === 'string' && HEX_COLOR_RE.test(obj.stroke)
          ? obj.stroke
          : '#ffffff',
      opacity:
        typeof obj.opacity === 'number'
          ? Math.max(0.08, Math.min(0.85, obj.opacity))
          : 0.35,
    });
  }
  return clean;
}

const recipeCache = new Map<string, VisualSceneRecipe>();

export async function generateSongVisualRecipe(
  track: TrackInfo | null,
  lines: TimedLyricLine[],
  palette: ColorPalette,
  features?: AudioFeatures | null,
  forcedPreset: AuraPresetSetting = 'auto-ai',
  signal?: AbortSignal
): Promise<VisualSceneRecipe> {
  const local = buildLocalVisualRecipe(track, lines, palette, features, forcedPreset);
  if (!track || forcedPreset !== 'auto-ai') return local;

  const cacheKey = `${track.id}:${lines.length > 0 ? 'L' : 'N'}`;
  const cached = recipeCache.get(cacheKey);
  if (cached) return cached;

  const apiKey = getStoredGeminiKey();
  if (!apiKey) {
    recipeCache.set(cacheKey, local);
    return local;
  }

  try {
    const sampleLyrics = lines
      .slice(0, 16)
      .map((l) => l.text)
      .filter(Boolean)
      .join(' / ');

    const prompt = `Pick the coolest tour-visual / music-video edit aesthetic for "${track.name}" by "${track.artists.join(', ')}".
Lyrics snippet: "${sampleLyrics.slice(0, 500)}"
Album colors: vibrant=${palette.vibrant}, dominant=${palette.dominant}.
Return ONLY JSON:
{
  "aura": "dark-luxe|a24-film|opium-rage|anime-overdrive",
  "themeName": "2-3 word edgy title",
  "moodCaption": "6-8 word aesthetic note",
  "accentColor": "#RRGGBB",
  "secondaryColor": "#RRGGBB",
  "flareColor": "#RRGGBB",
  "motionSpeed": 0.7 to 1.5,
  "customSvgPaths": [{"d": "minimalist geometric emblem path in 0..400 0..240", "stroke": "#RRGGBB", "fill": "none", "opacity": 0.25}]
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.7,
          },
        }),
      }
    );

    if (!res.ok) {
      recipeCache.set(cacheKey, local);
      return local;
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return local;

    const parsed = JSON.parse(text) as Partial<VisualSceneRecipe>;
    const validAuras: ConcreteAuraPreset[] = [
      'dark-luxe',
      'a24-film',
      'opium-rage',
      'anime-overdrive',
    ];

    const merged: VisualSceneRecipe = {
      source: 'gemini-ai',
      aura: validAuras.includes(parsed.aura as ConcreteAuraPreset)
        ? (parsed.aura as ConcreteAuraPreset)
        : local.aura,
      themeName:
        typeof parsed.themeName === 'string' && parsed.themeName.trim()
          ? parsed.themeName.trim().slice(0, 34)
          : local.themeName,
      moodCaption:
        typeof parsed.moodCaption === 'string' && parsed.moodCaption.trim()
          ? parsed.moodCaption.trim().slice(0, 80)
          : local.moodCaption,
      accentColor:
        typeof parsed.accentColor === 'string' && HEX_COLOR_RE.test(parsed.accentColor)
          ? parsed.accentColor
          : local.accentColor,
      secondaryColor:
        typeof parsed.secondaryColor === 'string' && HEX_COLOR_RE.test(parsed.secondaryColor)
          ? parsed.secondaryColor
          : local.secondaryColor,
      flareColor:
        typeof parsed.flareColor === 'string' && HEX_COLOR_RE.test(parsed.flareColor)
          ? parsed.flareColor
          : local.flareColor,
      motionSpeed:
        typeof parsed.motionSpeed === 'number'
          ? Math.max(0.6, Math.min(1.6, parsed.motionSpeed))
          : local.motionSpeed,
      customSvgPaths: sanitizeSvgPaths(parsed.customSvgPaths),
    };

    recipeCache.set(cacheKey, merged);
    return merged;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return local;
  }
}
