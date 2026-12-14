import { useEffect, useRef } from 'react';
import { motion, useTransform } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  size: number;
  isAccent: boolean;
  ambient: boolean;
  angle: number;
  orbitR: number;
}

interface Shockwave {
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

const TARGET_PARTICLE_COUNT = 520;
const AMBIENT_COUNT = 90;

function sampleWordTargets(
  word: string,
  stageW: number,
  stageH: number
): Array<{ x: number; y: number }> {
  const sampleW = 680;
  const sampleH = 260;
  const off = document.createElement('canvas');
  off.width = sampleW;
  off.height = sampleH;
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  const text = word.toUpperCase() || '•';
  const fontStack =
    '"Syne", "Inter", "Kohinoor Devanagari", "Kohinoor Gurmukhi", "Hiragino Sans", "Apple SD Gothic Neo", "PingFang SC", "Geeza Pro", sans-serif';
  let fontSize = 148;
  ctx.font = `900 ${fontSize}px ${fontStack}`;
  let measured = ctx.measureText(text).width;
  while (measured > sampleW * 0.86 && fontSize > 34) {
    fontSize -= 8;
    ctx.font = `900 ${fontSize}px ${fontStack}`;
    measured = ctx.measureText(text).width;
  }

  ctx.clearRect(0, 0, sampleW, sampleH);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, sampleW / 2, sampleH / 2);

  const img = ctx.getImageData(0, 0, sampleW, sampleH).data;
  const rawPoints: Array<{ x: number; y: number }> = [];
  const step = text.length > 8 ? 3 : 4;

  for (let py = 0; py < sampleH; py += step) {
    for (let px = 0; px < sampleW; px += step) {
      const alpha = img[(py * sampleW + px) * 4 + 3];
      if (alpha > 140) {
        rawPoints.push({ x: px, y: py });
      }
    }
  }

  if (rawPoints.length === 0) return [];

  // Map sample canvas space smoothly onto full viewport stage
  const scale = Math.min((stageW * 0.88) / sampleW, (stageH * 0.56) / sampleH);
  const offsetX = stageW / 2 - (sampleW * scale) / 2;
  const offsetY = stageH / 2 - (sampleH * scale) / 2;

  const picked: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < TARGET_PARTICLE_COUNT; i++) {
    const src = rawPoints[(i * Math.max(1, Math.floor(rawPoints.length / TARGET_PARTICLE_COUNT))) % rawPoints.length];
    picked.push({
      x: offsetX + src.x * scale,
      y: offsetY + src.y * scale,
    });
  }

  return picked;
}

function QuantumShatterStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    wordProgressMotionValue,
    palette,
    isAutoMode,
    track,
  } = state;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 1280, h: 720 });
  const colorsRef = useRef({ primary: '#b8ff00', secondary: '#00f0ff' });

  const primary = isAutoMode ? palette.vibrant : '#B8FF00';
  const secondary = isAutoMode ? palette.accent : '#00F0FF';
  colorsRef.current = { primary, secondary };

  const words = currentLine?.words ?? [];
  const safeIdx =
    activeWordIndex >= 0 && activeWordIndex < words.length ? activeWordIndex : 0;
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? 'QUANTUM';

  // Horizon ring reacts at 60fps with zero React re-renders
  const horizonScale = useTransform(wordProgressMotionValue, [0, 0.15, 1], [1.22, 1.0, 0.92]);

  // Initialize particle pool & 60fps physics loop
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

    if (particlesRef.current.length === 0) {
      const { w, h } = sizeRef.current;
      const pool: Particle[] = [];
      for (let i = 0; i < TARGET_PARTICLE_COUNT + AMBIENT_COUNT; i++) {
        const isAmbient = i >= TARGET_PARTICLE_COUNT;
        const angle = Math.random() * Math.PI * 2;
        const orbitR = Math.min(w, h) * (0.24 + Math.random() * 0.28);
        pool.push({
          x: w / 2 + Math.cos(angle) * orbitR,
          y: h / 2 + Math.sin(angle) * orbitR,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          tx: w / 2,
          ty: h / 2,
          size: isAmbient ? 1.4 + Math.random() * 1.8 : 2.1 + Math.random() * 2.2,
          isAccent: i % 3 === 0,
          ambient: isAmbient,
          angle,
          orbitR,
        });
      }
      particlesRef.current = pool;
    }

    let rafId = 0;
    const renderFrame = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const { w, h } = sizeRef.current;
        const { primary: pCol, secondary: sCol } = colorsRef.current;

        // Soft motion trail fade
        ctx.fillStyle = 'rgba(4, 4, 10, 0.28)';
        ctx.fillRect(0, 0, w, h);

        // Draw expanding shockwaves
        const waves = shockwavesRef.current;
        for (let i = waves.length - 1; i >= 0; i--) {
          const wave = waves[i];
          wave.radius += (wave.maxRadius - wave.radius) * 0.14 + 4;
          wave.alpha *= 0.91;
          if (wave.alpha < 0.02) {
            waves.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, wave.radius, 0, Math.PI * 2);
          ctx.strokeStyle = wave.color;
          ctx.globalAlpha = wave.alpha;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Update & render particles
        const pool = particlesRef.current;
        const cx = w / 2;
        const cy = h / 2;

        for (let i = 0; i < pool.length; i++) {
          const pt = pool[i];
          if (pt.ambient) {
            pt.angle += 0.008;
            const ax = cx + Math.cos(pt.angle) * pt.orbitR;
            const ay = cy + Math.sin(pt.angle) * pt.orbitR * 0.65;
            pt.x += (ax - pt.x) * 0.08;
            pt.y += (ay - pt.y) * 0.08;
            ctx.fillStyle = pt.isAccent ? pCol : sCol;
            ctx.globalAlpha = 0.35;
          } else {
            // Magnetic spring pull toward glyph target
            const dx = pt.tx - pt.x;
            const dy = pt.ty - pt.y;
            pt.vx = (pt.vx + dx * 0.14) * 0.74;
            pt.vy = (pt.vy + dy * 0.14) * 0.74;
            pt.x += pt.vx;
            pt.y += pt.vy;

            ctx.fillStyle = pt.isAccent ? pCol : '#FFFFFF';
            ctx.globalAlpha = 0.92;
          }

          ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Re-sample glyph targets & fire shockwave blast on each word change
  useEffect(() => {
    const { w, h } = sizeRef.current;
    const targets = sampleWordTargets(activeWord, w, h);
    const pool = particlesRef.current;
    const cx = w / 2;
    const cy = h / 2;

    for (let i = 0; i < TARGET_PARTICLE_COUNT && i < pool.length; i++) {
      const pt = pool[i];
      const tgt = targets[i % Math.max(1, targets.length)];
      if (tgt) {
        pt.tx = tgt.x;
        pt.ty = tgt.y;
      }
      // Outward radial shatter impulse before magnetic snap
      const angle = Math.atan2(pt.y - cy, pt.x - cx) + (Math.random() - 0.5) * 0.9;
      const blast = 9 + Math.random() * 16;
      pt.vx += Math.cos(angle) * blast;
      pt.vy += Math.sin(angle) * blast;
    }

    shockwavesRef.current.push({
      radius: 28,
      maxRadius: Math.max(w, h) * 0.62,
      alpha: 0.75,
      color: colorsRef.current.primary,
    });
  }, [activeWord, currentLine?.time, safeIdx]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#04040a] text-white">
      {/* 60fps Particle Physics Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Event horizon ring */}
      <motion.div
        aria-hidden="true"
        style={{
          scale: horizonScale,
          borderColor: `${primary}44`,
          boxShadow: `0 0 110px ${primary}33, inset 0 0 80px ${secondary}22`,
        }}
        className="gpu-layer absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[52vmin] h-[52vmin] rounded-full border pointer-events-none"
      />

      {/* HUD Chrome */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between px-[6vw] py-[5vh] pointer-events-none">
        <div className="flex items-center justify-between font-mono-tech text-xs uppercase tracking-[0.26em] text-white/60">
          <span>
            {track ? `${track.name} // ${track.artists[0] ?? ''}` : 'QUANTUM SHATTER'}
          </span>
          {prevLine?.text && (
            <span className="hidden md:inline truncate max-w-[42vw] text-white/35">
              {prevLine.text}
            </span>
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-wrap gap-x-3 gap-y-1 max-w-[68vw]">
            {words.map((w, idx) => (
              <span
                key={`${currentLine?.time}-qs-${idx}`}
                className="font-mono-tech text-sm md:text-lg uppercase tracking-wider"
                style={{
                  color: idx === safeIdx ? primary : '#FFFFFF',
                  opacity: idx === safeIdx ? 1 : idx < safeIdx ? 0.55 : 0.24,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>
          {nextLine?.text && (
            <p className="font-mono-tech text-xs md:text-sm uppercase tracking-widest text-white/40 truncate max-w-[40vw] md:text-right">
              NEXT // {nextLine.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export const QuantumShatterStyle: LyricStyleDefinition = {
  id: 'quantum-shatter',
  name: 'Quantum Shatter',
  shortLabel: 'Shatter',
  description: '520 glowing particles explode & magnetically assemble into every word.',
  render: (state) => <QuantumShatterStage state={state} />,
};
