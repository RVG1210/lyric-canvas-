import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle } from './shared';

function LaserOscilloscopeStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    wordProgressMotionValue,
    audioEnergyMotionValue,
    palette,
    isAutoMode,
    isPlaying,
    track,
  } = state;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ w: 1280, h: 720 });
  const colorsRef = useRef({ primary: '#b8ff00', secondary: '#00f0ff', isPlaying: true });

  const primary = isAutoMode ? palette.vibrant : '#00F0FF';
  const secondary = isAutoMode ? palette.accent : '#FF007A';
  colorsRef.current = { primary, secondary, isPlaying };

  const words = currentLine?.words ?? [];
  const safeIdx =
    activeWordIndex >= 0 && activeWordIndex < words.length ? activeWordIndex : 0;
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'LASER';

  // 60fps Canvas laser oscilloscope reading wordProgressMotionValue directly (zero React re-renders!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, rect.width);
      const h = Math.max(240, rect.height);
      sizeRef.current = { w, h };
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);

    let rafId = 0;
    let phase = 0;

    const drawLaser = (
      ctx: CanvasRenderingContext2D,
      w: number,
      baseY: number,
      amp: number,
      freq: number,
      phaseShift: number,
      color: string,
      lineWidth: number
    ) => {
      ctx.beginPath();
      const segments = 140;
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = t * w;
        // Window envelope tapers laser smoothly to edges
        const env = Math.sin(t * Math.PI);
        const y =
          baseY +
          (Math.sin(t * freq * Math.PI * 2 + phaseShift) * 0.65 +
            Math.sin(t * (freq * 2.3) * Math.PI * 2 - phaseShift * 1.4) * 0.35) *
            amp *
            env;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    const tick = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const { w, h } = sizeRef.current;
        const { primary: pCol, secondary: sCol, isPlaying: playing } = colorsRef.current;
        const wp = wordProgressMotionValue.get();
        const audio = audioEnergyMotionValue?.get() ?? 0;

        // Sharp laser spike at word start + live audio bass boost
        const wordSpike = playing ? Math.pow(1 - Math.min(1, wp), 1.6) : 0.08;
        const spike = Math.min(1.4, Math.max(wordSpike, audio * 1.35));
        const baseAmp = h * (0.045 + spike * 0.14);
        phase += playing ? 0.09 + spike * 0.08 : 0.015;

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(4, 5, 10, 0.35)';
        ctx.fillRect(0, 0, w, h);

        ctx.globalCompositeOperation = 'lighter';
        const centerY = h * 0.72;

        drawLaser(ctx, w, centerY, baseAmp * 1.15, 3.2, phase, sCol, 4.5);
        drawLaser(ctx, w, centerY, baseAmp * 0.9, 4.6, -phase * 1.15, pCol, 3.5);
        drawLaser(ctx, w, centerY, baseAmp * 0.55, 6.4, phase * 1.5, '#FFFFFF', 1.6);

        ctx.globalCompositeOperation = 'source-over';
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [wordProgressMotionValue, audioEnergyMotionValue]);

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[#04050a] text-white px-[6vw] py-[5vh]">
      {/* 60fps Additive Laser Oscilloscope Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block pointer-events-none" />

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between font-mono-tech text-xs uppercase tracking-[0.25em] text-white/60">
        <span>
          {track ? `${track.name} // ${track.artists[0] ?? ''}` : 'LASER OSCILLOSCOPE'}
        </span>
        {prevLine?.text && (
          <span className="hidden md:inline truncate max-w-[42vw] text-white/35">
            {prevLine.text}
          </span>
        )}
      </div>

      {/* Upper-Center Neon Laser Typography */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center pb-[12vh]">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={`${currentLine?.time ?? 'idle'}-${safeIdx}-${activeWord}`}
            initial={{ opacity: 0, scale: 0.85, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.12, y: -16 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="gpu-layer font-condensed uppercase tracking-[0.03em] leading-[0.86] text-center max-w-[92vw] break-words"
            style={{
              ...heroWordTypographyStyle(activeWord),
              color: '#FFFFFF',
              textShadow: `0 0 28px ${primary}, 0 0 64px ${secondary}88`,
            }}
          >
            {activeWord}
          </motion.div>
        </AnimatePresence>

        {/* Full line laser readout */}
        {words.length > 0 && (
          <div className="mt-6 flex flex-wrap justify-center gap-x-3 gap-y-1 max-w-[82vw]">
            {words.map((w, idx) => (
              <span
                key={`${currentLine?.time}-lo-${idx}`}
                className="font-mono-tech text-sm md:text-xl uppercase tracking-wider"
                style={{
                  color: idx === safeIdx ? primary : '#FFFFFF',
                  opacity: idx === safeIdx ? 1 : idx < safeIdx ? 0.58 : 0.25,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Next Line Preview */}
      <div className="relative z-10 flex items-center justify-between font-mono-tech text-xs uppercase tracking-[0.22em] text-white/45">
        <span>STAGE 13 // HARMONIC LASER</span>
        {nextLine?.text && (
          <span className="truncate max-w-[60vw] text-right">
            NEXT // {nextLine.text}
          </span>
        )}
      </div>
    </div>
  );
}

export const LaserOscilloscopeStyle: LyricStyleDefinition = {
  id: 'laser-oscilloscope',
  name: 'Laser Oscilloscope',
  shortLabel: 'Laser',
  description: 'Additive neon laser waveforms spiking across every beat & word.',
  render: (state) => <LaserOscilloscopeStage state={state} />,
};
