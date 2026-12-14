import { motion, useTransform } from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import type { ColorPalette } from '../types';

interface EdgeLightBorderProps {
  enabled: boolean;
  wordProgressMotionValue: MotionValue<number>;
  progressMotionValue: MotionValue<number>;
  audioEnergyMotionValue: MotionValue<number>;
  palette: ColorPalette;
  isPlaying: boolean;
  intensityBoost?: number;
  userIntensity?: number; // 0..1.5 from Style Studio FX
}

/**
 * 60fps GPU-composited 4-quadrant Ambilight reactive border light.
 * Each corner and edge samples its matching quadrant of the album art.
 */
export function EdgeLightBorder({
  enabled,
  wordProgressMotionValue,
  progressMotionValue,
  audioEnergyMotionValue,
  palette,
  isPlaying,
  intensityBoost = 1,
  userIntensity = 1,
}: EdgeLightBorderProps) {
  const pulseOpacity = useTransform(
    [wordProgressMotionValue, audioEnergyMotionValue],
    ([wp, audio]: number[]) => {
      const wordCurve =
        wp < 0.08
          ? 0.96
          : wp < 0.45
            ? 0.96 - ((wp - 0.08) / 0.37) * 0.34
            : 0.62 - ((wp - 0.45) / 0.55) * 0.28;
      const audioLift = audio > 0.02 ? audio * 0.55 : 0;
      return Math.min(1, Math.max(0.2, wordCurve + audioLift));
    }
  );

  const sweepScale = useTransform(progressMotionValue, [0, 1], [0.88, 1.08]);

  if (!enabled || userIntensity <= 0.01) return null;

  const primary = palette.vibrant || '#b8ff00';
  const secondary = palette.accent || '#00f0ff';
  const q = palette.quadrants ?? {
    topLeft: primary,
    topRight: secondary,
    bottomRight: primary,
    bottomLeft: secondary,
  };

  const baseOpacity = isPlaying
    ? Math.min(1, 0.88 * intensityBoost * userIntensity)
    : 0.25 * userIntensity;

  return (
    <motion.div
      aria-hidden="true"
      style={{ opacity: pulseOpacity }}
      className="gpu-layer fixed inset-0 pointer-events-none z-30 overflow-hidden"
    >
      <div
        className="w-full h-full transition-opacity duration-500"
        style={{ opacity: baseOpacity }}
      >
        {/* Crisp 4-quadrant neon hairline rim */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${q.topLeft}AA 0%, ${q.topRight}88 35%, ${q.bottomRight}AA 70%, ${q.bottomLeft}88 100%)`,
            WebkitMask:
              'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
            padding: '2px',
          }}
        />

        {/* Top Ambilight edge (topLeft -> topRight) */}
        <motion.div
          style={{
            scaleX: sweepScale,
            background: `linear-gradient(to right, ${q.topLeft}CC 0%, ${q.topRight}CC 100%)`,
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.38) 38%, transparent 100%)',
          }}
          className="gpu-layer absolute top-0 inset-x-0 h-20 md:h-28 origin-center"
        />

        {/* Bottom Ambilight edge (bottomLeft -> bottomRight) */}
        <motion.div
          style={{
            scaleX: sweepScale,
            background: `linear-gradient(to right, ${q.bottomLeft}CC 0%, ${q.bottomRight}CC 100%)`,
            WebkitMaskImage:
              'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.38) 38%, transparent 100%)',
          }}
          className="gpu-layer absolute bottom-0 inset-x-0 h-20 md:h-28 origin-center"
        />

        {/* Left Ambilight edge (topLeft -> bottomLeft) */}
        <div
          className="absolute inset-y-0 left-0 w-16 md:w-24"
          style={{
            background: `linear-gradient(to bottom, ${q.topLeft}BB 0%, ${q.bottomLeft}BB 100%)`,
            WebkitMaskImage:
              'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.34) 42%, transparent 100%)',
          }}
        />

        {/* Right Ambilight edge (topRight -> bottomRight) */}
        <div
          className="absolute inset-y-0 right-0 w-16 md:w-24"
          style={{
            background: `linear-gradient(to bottom, ${q.topRight}BB 0%, ${q.bottomRight}BB 100%)`,
            WebkitMaskImage:
              'linear-gradient(to left, rgba(0,0,0,1) 0%, rgba(0,0,0,0.34) 42%, transparent 100%)',
          }}
        />
      </div>
    </motion.div>
  );
}
