import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { LyricStyleDefinition, LyricStyleState } from '../types';

interface PyroParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

function ConcertJumbotronStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    prevLine,
    nextLine,
    activeWordIndex,
    audioEnergyMotionValue,
    palette,
    track,
    songSection = 'verse',
    emotionPoint,
    isPlaying,
  } = state;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pyroRef = useRef<PyroParticle[]>([]);
  const strobePowerRef = useRef(0);
  const liveRef = useRef({
    palette,
    songSection,
    emotionPoint,
    isPlaying,
    audioEnergyMotionValue,
  });
  liveRef.current = {
    palette,
    songSection,
    emotionPoint,
    isPlaying,
    audioEnergyMotionValue,
  };

  const firePyroBurst = (intensity = 1.0) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.width / dpr;
    const H = canvas.height / dpr;
    const launchers = [W * 0.16, W * 0.34, W * 0.66, W * 0.84];
    const baseY = H * 0.84;
    const accent = liveRef.current.emotionPoint?.color ?? liveRef.current.palette.vibrant;

    strobePowerRef.current = Math.min(1, strobePowerRef.current + 0.85 * intensity);

    for (const lx of launchers) {
      const count = Math.round(14 * intensity);
      for (let i = 0; i < count; i++) {
        pyroRef.current.push({
          x: lx + (Math.random() - 0.5) * 14,
          y: baseY,
          vx: (Math.random() - 0.5) * 3.8,
          vy: -(9 + Math.random() * 11 * intensity),
          life: 1,
          color: i % 3 === 0 ? accent : i % 2 === 0 ? '#FFD166' : '#FFFFFF',
          size: 2 + Math.random() * 3.5,
        });
      }
    }
    if (pyroRef.current.length > 260) {
      pyroRef.current.splice(0, pyroRef.current.length - 260);
    }
  };

  // Pyro burst on shockwave [E]
  useEffect(() => {
    const onShock = () => firePyroBurst(1.3);
    window.addEventListener('lyric-canvas-shockwave', onShock);
    return () => window.removeEventListener('lyric-canvas-shockwave', onShock);
  }, []);

  // Subtle pyro / strobe on climax/chorus punch words
  useEffect(() => {
    if (!currentLine || activeWordIndex < 0) return;
    const w = currentLine.words[activeWordIndex];
    if (!w) return;
    if (songSection === 'climax' || /[!?]/.test(w.text)) {
      firePyroBurst(songSection === 'climax' ? 0.9 : 0.65);
    } else {
      strobePowerRef.current = Math.max(strobePowerRef.current, 0.32);
    }
  }, [currentLine, activeWordIndex, songSection]);

  // 60fps Volumetric Spotlights + Stage Trusses + Pyro + Crowd Pit
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sync = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(2, Math.floor(rect.width * dpr));
      canvas.height = Math.max(2, Math.floor(rect.height * dpr));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(canvas);

    let rafId = 0;
    let t = 0;
    let lastAutoPyro = 0;

    const render = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      const cur = liveRef.current;
      const energy = cur.audioEnergyMotionValue?.get() ?? 0;

      if (cur.isPlaying) {
        t += 0.016 * (0.9 + energy * 1.4);
      }
      if (energy > 0.68 && now - lastAutoPyro > 900) {
        lastAutoPyro = now;
        firePyroBurst(0.85);
      }
      strobePowerRef.current *= 0.91;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Arena Dome Void + Bass Strobe Haze
      const dome = ctx.createLinearGradient(0, 0, 0, H);
      const primary = cur.emotionPoint?.color ?? cur.palette.vibrant;
      const secondary = cur.palette.accent;
      dome.addColorStop(0, '#020205');
      dome.addColorStop(0.55, '#070810');
      dome.addColorStop(1, '#0D0B14');
      ctx.fillStyle = dome;
      ctx.fillRect(0, 0, W, H);

      if (strobePowerRef.current > 0.02) {
        ctx.fillStyle = primary;
        ctx.globalAlpha = strobePowerRef.current * 0.14;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      // 2. Volumetric Rotating Stage Spotlights from Truss Rigging
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beamCount = 8;
      const beamBaseSpread = 0.08 + energy * 0.09;
      for (let i = 0; i < beamCount; i++) {
        const originX = W * ((i + 0.5) / beamCount);
        const originY = H * 0.04;
        const swing =
          Math.sin(t * (0.85 + (i % 3) * 0.28) + i * 1.1) * 0.42;
        const beamLen = H * 1.05;
        const tipX = originX + Math.sin(swing) * beamLen;
        const tipY = originY + Math.cos(swing) * beamLen;
        const halfSpread = W * beamBaseSpread;

        const beamColor = i % 2 === 0 ? primary : secondary;
        const grad = ctx.createLinearGradient(originX, originY, tipX, tipY);
        grad.addColorStop(0, `${beamColor}66`);
        grad.addColorStop(0.45, `${beamColor}22`);
        grad.addColorStop(1, 'transparent');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(originX - 8, originY);
        ctx.lineTo(originX + 8, originY);
        ctx.lineTo(tipX + halfSpread, tipY);
        ctx.lineTo(tipX - halfSpread, tipY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Overhead Steel Light Truss Silhouettes
      ctx.strokeStyle = 'rgba(20, 22, 30, 0.96)';
      ctx.fillStyle = '#090A0F';
      ctx.fillRect(0, 0, W, H * 0.055);
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.055);
      ctx.lineTo(W, H * 0.055);
      ctx.stroke();

      for (let i = 0; i < beamCount; i++) {
        const fx = W * ((i + 0.5) / beamCount);
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.arc(fx, H * 0.055, 5 + energy * 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Stage Deck Lip Horizon Glow
      const deckY = H * 0.85;
      const deckGrad = ctx.createLinearGradient(0, deckY - 30, 0, H);
      deckGrad.addColorStop(0, `${primary}28`);
      deckGrad.addColorStop(0.3, '#050508');
      deckGrad.addColorStop(1, '#020204');
      ctx.fillStyle = deckGrad;
      ctx.fillRect(0, deckY, W, H - deckY);

      // 5. Pyrotechnic Spark Fountains
      const pyro = pyroRef.current;
      for (let i = pyro.length - 1; i >= 0; i--) {
        const p = pyro[i];
        p.vy += 0.34;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.022;
        if (p.life <= 0) {
          pyro.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 6. Crowd Silhouette Pit Bobbing to Bass
      const bounce = energy * 10 + Math.abs(Math.sin(t * 4.5)) * (cur.isPlaying ? 4 : 0);
      ctx.fillStyle = '#030306';
      const heads = Math.max(32, Math.floor(W / 24));
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i <= heads; i++) {
        const hx = (i / heads) * W;
        const hy =
          H * 0.91 -
          Math.sin(i * 1.9 + t * 5) * (5 + bounce * 0.6) -
          (i % 5 === 0 ? 11 + bounce * 0.35 : 0);
        ctx.lineTo(hx, hy);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const heroColor = emotionPoint?.color ?? palette.vibrant;

  return (
    <div
      onClick={() => firePyroBurst(1.25)}
      className="relative w-full h-full overflow-hidden bg-black text-white select-none flex flex-col items-center justify-center"
      style={{ perspective: '1000px' }}
    >
      {/* Arena Canvas Backdrop */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block z-0" />

      {/* Massive Curved LED Jumbotron Rig */}
      <div
        className="relative z-10 w-[90vw] max-w-6xl flex items-center justify-center gap-3 md:gap-5 -mt-[5vh]"
        style={{ transform: 'rotateX(4deg)' }}
      >
        {/* Left IMAG Side Screen (Album Visual + Live Audio Meter) */}
        {track?.albumArtUrl && (
          <div
            className="hidden lg:flex flex-col w-40 h-56 rounded-lg overflow-hidden border-2 bg-black/90 shadow-2xl shrink-0 relative"
            style={{
              borderColor: `${heroColor}66`,
              transform: 'perspective(600px) rotateY(16deg)',
            }}
          >
            <img
              src={track.albumArtUrl}
              alt={track.name}
              className="w-full h-40 object-cover contrast-125"
            />
            <div className="p-2 font-mono-tech text-[9px] uppercase tracking-wider text-white/80 truncate">
              LIVE FEED · 01
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-35"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(0,0,0,0.9) 1px, transparent 1px)',
                backgroundSize: '4px 4px',
              }}
            />
          </div>
        )}

        {/* Center Main Jumbotron LED Cabinet */}
        <div
          className="relative flex-1 rounded-2xl border-[3px] bg-black/88 overflow-hidden px-[4vw] py-[5.5vh] min-h-[44vh] flex flex-col justify-between shadow-[0_0_90px_rgba(0,0,0,0.95)]"
          style={{
            borderColor: `${heroColor}88`,
            boxShadow: `0 0 60px ${heroColor}28, inset 0 0 50px rgba(0,0,0,0.9)`,
          }}
        >
          {/* Authentic LED Diode Matrix Overlay */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none z-20 opacity-40"
            style={{
              backgroundImage:
                'radial-gradient(rgba(0,0,0,0.92) 1.15px, transparent 1.15px)',
              backgroundSize: '5px 5px',
            }}
          />

          {/* Top Arena Tour Banner */}
          <div className="relative z-10 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-[0.28em] text-white/55 border-b border-white/10 pb-2.5">
            <span className="truncate">
              {track ? `${track.artists[0] ?? ''} // WORLD TOUR STAGE` : 'MAIN STAGE LED'}
            </span>
            <span style={{ color: heroColor }}>
              {songSection.toUpperCase()} · CLICK / [E] PYRO
            </span>
          </div>

          {/* Giant LED Typography */}
          <div className="relative z-10 my-auto py-4 text-center">
            {prevLine?.text && (
              <div className="font-condensed text-lg md:text-2xl uppercase tracking-wider text-white/25 truncate mb-2">
                {prevLine.text}
              </div>
            )}

            <motion.div
              key={`jumbo-${currentLine?.time}-${currentLine?.text}`}
              initial={{ scale: 0.94, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="font-condensed uppercase leading-[0.94] tracking-[0.02em] text-[clamp(2.6rem,7.2vw,6.8rem)] flex flex-wrap justify-center gap-x-[0.22em] gap-y-1"
            >
              {(currentLine?.words ?? []).map((w, idx) => {
                const isHit = idx === activeWordIndex;
                const isPast = idx < activeWordIndex;
                return (
                  <span
                    key={`${idx}-${w.text}`}
                    className="transition-all duration-100"
                    style={{
                      color: isHit
                        ? heroColor
                        : isPast
                          ? '#FFFFFF'
                          : 'rgba(255,255,255,0.34)',
                      textShadow: isHit
                        ? `0 0 28px ${heroColor}, 0 0 64px ${heroColor}`
                        : isPast
                          ? '0 0 12px rgba(255,255,255,0.35)'
                          : 'none',
                      transform: isHit ? 'scale(1.07)' : undefined,
                    }}
                  >
                    {w.text}
                  </span>
                );
              })}
            </motion.div>

            {nextLine?.text && (
              <div className="font-condensed text-base md:text-xl uppercase tracking-wider text-white/25 truncate mt-3">
                {nextLine.text}
              </div>
            )}
          </div>

          <div className="relative z-10 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-[0.24em] text-white/40 pt-2 border-t border-white/10">
            <span>DMX RIG // 8X VOLUMETRIC SPOTS</span>
            <span>{emotionPoint ? emotionPoint.label.toUpperCase() : 'LIVE AUDIO'}</span>
          </div>
        </div>

        {/* Right IMAG Side Screen */}
        {track?.albumArtUrl && (
          <div
            className="hidden lg:flex flex-col w-40 h-56 rounded-lg overflow-hidden border-2 bg-black/90 shadow-2xl shrink-0 relative"
            style={{
              borderColor: `${palette.accent}66`,
              transform: 'perspective(600px) rotateY(-16deg)',
            }}
          >
            <img
              src={track.albumArtUrl}
              alt={track.name}
              className="w-full h-40 object-cover hue-rotate-15 contrast-125"
            />
            <div className="p-2 font-mono-tech text-[9px] uppercase tracking-wider text-white/80 truncate">
              CAM B // STAGE
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-35"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(0,0,0,0.9) 1px, transparent 1px)',
                backgroundSize: '4px 4px',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export const ConcertJumbotronStyle: LyricStyleDefinition = {
  id: 'concert-jumbotron',
  name: 'Concert Jumbotron',
  shortLabel: 'Utopia',
  description:
    'Volumetric 3D arena spotlight cones, curved LED diode jumbotron & bass pyro cannons.',
  render: (state) => <ConcertJumbotronStage state={state} />,
};
