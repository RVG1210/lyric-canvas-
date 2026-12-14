import type { ColorPalette } from './types';

export const DEFAULT_PALETTE: ColorPalette = {
  dominant: '#18181b',
  vibrant: '#b8ff00',
  muted: '#27272a',
  background: '#09090b',
  foreground: '#ffffff',
  accent: '#b8ff00',
  accentForeground: '#09090b',
  isDarkBackground: true,
  quadrants: {
    topLeft: '#b8ff00',
    topRight: '#00f0ff',
    bottomRight: '#ff2a85',
    bottomLeft: '#7c3aed',
  },
};

interface RGB {
  r: number;
  g: number;
  b: number;
}

function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function relativeLuminance({ r, g, b }: RGB): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function saturation({ r, g, b }: RGB): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

function pickBestForeground(bg: RGB): { hex: string; isDarkBg: boolean } {
  const white: RGB = { r: 255, g: 255, b: 255 };
  const nearBlack: RGB = { r: 10, g: 10, b: 12 };
  const whiteContrast = contrastRatio(bg, white);
  const blackContrast = contrastRatio(bg, nearBlack);
  if (blackContrast >= whiteContrast) {
    return { hex: '#0a0a0c', isDarkBg: false };
  }
  return { hex: '#ffffff', isDarkBg: true };
}

const paletteCache = new Map<string, ColorPalette>();

/**
 * Sample dominant, vibrant, and muted colors from an album art URL using an
 * offscreen 48x48 canvas with quantized bucket clustering and WCAG contrast selection.
 */
export async function extractPaletteFromImage(
  imageUrl: string | null
): Promise<ColorPalette> {
  if (!imageUrl) return DEFAULT_PALETTE;
  const cached = paletteCache.get(imageUrl);
  if (cached) return cached;

  try {
    const img = await loadImageCors(imageUrl);
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return DEFAULT_PALETTE;

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    interface Bucket {
      rSum: number;
      gSum: number;
      bSum: number;
      count: number;
    }

    const buckets = new Map<number, Bucket>();
    const quadBuckets = [
      new Map<number, Bucket>(), // 0: topLeft
      new Map<number, Bucket>(), // 1: topRight
      new Map<number, Bucket>(), // 2: bottomRight
      new Map<number, Bucket>(), // 3: bottomLeft
    ];
    const half = size / 2;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const a = data[i + 3];
        if (a < 180) continue;

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const existing = buckets.get(key);
        if (existing) {
          existing.rSum += r;
          existing.gSum += g;
          existing.bSum += b;
          existing.count += 1;
        } else {
          buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
        }

        const qIdx =
          y < half ? (x < half ? 0 : 1) : x >= half ? 2 : 3;
        const qb = quadBuckets[qIdx];
        const qExisting = qb.get(key);
        if (qExisting) {
          qExisting.rSum += r;
          qExisting.gSum += g;
          qExisting.bSum += b;
          qExisting.count += 1;
        } else {
          qb.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
        }
      }
    }

    const pickQuadrantColor = (qb: Map<number, Bucket>, fallback: string): string => {
      if (qb.size === 0) return fallback;
      const list = Array.from(qb.values()).map((b) => {
        const rgb: RGB = {
          r: b.rSum / b.count,
          g: b.gSum / b.count,
          b: b.bSum / b.count,
        };
        return {
          rgb,
          count: b.count,
          sat: saturation(rgb),
          lum: relativeLuminance(rgb),
        };
      });
      // Prefer vivid mid-luminance colors in that quadrant, else dominant quadrant tone
      const vivid = list
        .filter((c) => c.lum > 0.05 && c.lum < 0.9)
        .sort((a, b) => (b.sat + 0.15) * Math.sqrt(b.count) - (a.sat + 0.15) * Math.sqrt(a.count))[0];
      return rgbToHex((vivid ?? list.sort((a, b) => b.count - a.count)[0]).rgb);
    };

    if (buckets.size === 0) return DEFAULT_PALETTE;

    const candidates = Array.from(buckets.values())
      .map((b) => {
        const rgb: RGB = {
          r: b.rSum / b.count,
          g: b.gSum / b.count,
          b: b.bSum / b.count,
        };
        return {
          rgb,
          count: b.count,
          sat: saturation(rgb),
          lum: relativeLuminance(rgb),
        };
      })
      .sort((a, b) => b.count - a.count);

    const dominantRgb = candidates[0].rgb;

    // Vibrant: highest combination of saturation and presence, avoiding pure black/white
    const vibrantCandidate =
      [...candidates]
        .filter((c) => c.lum > 0.06 && c.lum < 0.88)
        .sort((a, b) => b.sat * Math.sqrt(b.count) - a.sat * Math.sqrt(a.count))[0] ??
      candidates[0];

    // Muted dark background candidate for atmospheric stages
    const mutedCandidate =
      [...candidates]
        .filter((c) => c.lum < 0.35)
        .sort((a, b) => b.count - a.count)[0] ?? candidates[0];

    const vibrantRgb = vibrantCandidate.rgb;
    const mutedRgb = mutedCandidate.rgb;

    // Ensure background is rich and moody if dominant is overly washed out
    const bgRgb: RGB =
      relativeLuminance(dominantRgb) > 0.78
        ? { r: mutedRgb.r * 0.45, g: mutedRgb.g * 0.45, b: mutedRgb.b * 0.45 }
        : dominantRgb;

    const bgFg = pickBestForeground(bgRgb);
    const accentFg = pickBestForeground(vibrantRgb);

    const vibrantHex = rgbToHex(vibrantRgb);

    const palette: ColorPalette = {
      dominant: rgbToHex(dominantRgb),
      vibrant: vibrantHex,
      muted: rgbToHex(mutedRgb),
      background: rgbToHex(bgRgb),
      foreground: bgFg.hex,
      accent: vibrantHex,
      accentForeground: accentFg.hex,
      isDarkBackground: bgFg.isDarkBg,
      quadrants: {
        topLeft: pickQuadrantColor(quadBuckets[0], vibrantHex),
        topRight: pickQuadrantColor(quadBuckets[1], vibrantHex),
        bottomRight: pickQuadrantColor(quadBuckets[2], vibrantHex),
        bottomLeft: pickQuadrantColor(quadBuckets[3], vibrantHex),
      },
    };

    paletteCache.set(imageUrl, palette);
    return palette;
  } catch {
    return DEFAULT_PALETTE;
  }
}

function loadImageCors(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load album art for sampling'));
    img.src = url;
  });
}
