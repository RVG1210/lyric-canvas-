import { useEffect, useRef } from 'react';
import type { LyricStyleDefinition, LyricStyleState } from '../types';

interface WordBody {
  id: number;
  text: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  radius: number;
  angle: number;
  angVel: number;
  bg: string;
  fg: string;
  stroke: string;
  fontSize: number;
  isEmphasis: boolean;
}

interface ImpactSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

function PhysicsStageCanvas({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    activeWordIndex,
    audioEnergyMotionValue,
    palette,
    track,
    songSection = 'verse',
    emotionPoint,
    isPlaying,
  } = state;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bodiesRef = useRef<WordBody[]>([]);
  const sparksRef = useRef<ImpactSpark[]>([]);
  const nextIdRef = useRef(1);
  const lastSpawnKeyRef = useRef('');
  const mouseRef = useRef({ x: -9999, y: -9999, vx: 0, vy: 0, active: false });
  const zeroGUntilRef = useRef(0);
  const lastAudioBlastRef = useRef(0);

  const liveRef = useRef({
    palette,
    track,
    songSection,
    emotionPoint,
    isPlaying,
    currentLine,
    activeWordIndex,
    audioEnergyMotionValue,
  });
  liveRef.current = {
    palette,
    track,
    songSection,
    emotionPoint,
    isPlaying,
    currentLine,
    activeWordIndex,
    audioEnergyMotionValue,
  };

  const triggerBlast = (cxRatio = 0.5, cyRatio = 0.55) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.width / dpr;
    const H = canvas.height / dpr;
    const bx = W * cxRatio;
    const by = H * cyRatio;

    zeroGUntilRef.current = performance.now() + 1850;
    for (const b of bodiesRef.current) {
      const dx = b.x - bx;
      const dy = b.y - by;
      const dist = Math.max(40, Math.hypot(dx, dy));
      const power = Math.min(28, 1100 / dist);
      b.vx += (dx / dist) * power + (Math.random() - 0.5) * 6;
      b.vy += (dy / dist) * power - 8;
      b.angVel += (Math.random() - 0.5) * 0.14;
    }
    const accent = liveRef.current.emotionPoint?.color ?? liveRef.current.palette.vibrant;
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      const spd = 4 + Math.random() * 11;
      sparksRef.current.push({
        x: bx,
        y: by,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color: i % 2 === 0 ? accent : liveRef.current.palette.accent,
      });
    }
  };

  // Clear blocks on track switch
  useEffect(() => {
    bodiesRef.current = [];
    lastSpawnKeyRef.current = '';
  }, [track?.id]);

  // Listen for Shockwave event [E]
  useEffect(() => {
    const onShock = () => triggerBlast(0.5, 0.55);
    window.addEventListener('lyric-canvas-shockwave', onShock);
    return () => window.removeEventListener('lyric-canvas-shockwave', onShock);
  }, []);

  // Spawn rigid-body word whenever milestone active word updates
  useEffect(() => {
    if (!currentLine || activeWordIndex < 0) return;
    const wordObj = currentLine.words[activeWordIndex];
    if (!wordObj) return;

    const key = `${currentLine.time}:${activeWordIndex}`;
    if (lastSpawnKeyRef.current === key) return;
    lastSpawnKeyRef.current = key;

    const canvas = canvasRef.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas ? canvas.width / dpr : window.innerWidth;

    const text = wordObj.text;
    const isEmphasis =
      /[!?]/.test(text) ||
      wordObj.cleanText.length >= 7 ||
      songSection === 'climax';

    const fontSize = Math.round(
      Math.max(22, Math.min(isEmphasis ? 60 : 46, W * (isEmphasis ? 0.044 : 0.032)))
    );
    const ctx = canvas?.getContext('2d');
    let textW = text.length * fontSize * 0.6;
    if (ctx) {
      ctx.font = `900 ${fontSize}px 'Syne', 'Inter', sans-serif`;
      textW = ctx.measureText(text).width;
    }

    const padX = fontSize * 0.65;
    const w = Math.min(W * 0.65, textW + padX * 2);
    const h = fontSize * 1.48;

    const moodColor = emotionPoint?.color ?? palette.vibrant;
    const variants = [
      { bg: moodColor, fg: '#06070A', stroke: '#FFFFFF' },
      { bg: palette.accent, fg: '#06070A', stroke: moodColor },
      { bg: '#FFFFFF', fg: '#06070A', stroke: moodColor },
      { bg: '#10121A', fg: '#FFFFFF', stroke: moodColor },
    ];
    const theme = variants[nextIdRef.current % variants.length];

    const spread = Math.min(W * 0.52, 560);
    const spawnX = W / 2 + ((activeWordIndex % 5) - 2) * (spread / 4.5) + (Math.random() - 0.5) * 40;

    bodiesRef.current.push({
      id: nextIdRef.current++,
      text,
      x: Math.max(w / 2 + 24, Math.min(W - w / 2 - 24, spawnX)),
      y: -h,
      vx: (Math.random() - 0.5) * 4.2,
      vy: 4.5 + Math.random() * 3.5,
      w,
      h,
      radius: Math.max(w, h) * 0.44,
      angle: (Math.random() - 0.5) * 0.25,
      angVel: (Math.random() - 0.5) * 0.04,
      bg: theme.bg,
      fg: theme.fg,
      stroke: theme.stroke,
      fontSize,
      isEmphasis,
    });

    if (bodiesRef.current.length > 28) {
      bodiesRef.current.shift();
    }

    if (songSection === 'climax' && /!/.test(text)) {
      triggerBlast(0.5, 0.62);
    }
  }, [currentLine, activeWordIndex, palette, songSection, emotionPoint]);

  // 60fps rigid-body simulation & HiDPI Canvas rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncSize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(2, Math.floor(rect.width * dpr));
      canvas.height = Math.max(2, Math.floor(rect.height * dpr));
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    let rafId = 0;

    const step = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      const cur = liveRef.current;
      const energy = cur.audioEnergyMotionValue?.get() ?? 0;

      // Auto-trigger Zero-G on heavy bass drop spike
      if (energy > 0.74 && now - lastAudioBlastRef.current > 2200) {
        lastAudioBlastRef.current = now;
        triggerBlast(0.5, 0.58);
      }

      const isZeroG = now < zeroGUntilRef.current;
      const gravity = isZeroG ? -0.18 : 0.46;
      const floorY = H - 22;

      const bodies = bodiesRef.current;
      const mouse = mouseRef.current;

      // 1. Integrate + Cursor Swat + Walls
      for (const b of bodies) {
        if (cur.isPlaying) {
          b.vy += gravity;
        }
        b.vx *= 0.992;
        b.vy *= 0.992;
        b.angVel *= 0.96;

        // Cursor swat forcefield
        if (mouse.active) {
          const dx = b.x - mouse.x;
          const dy = b.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          const swatRadius = b.radius + 78;
          if (dist < swatRadius && dist > 1) {
            const force = ((swatRadius - dist) / swatRadius) * 4.5;
            b.vx += (dx / dist) * force + mouse.vx * 0.16;
            b.vy += (dy / dist) * force + mouse.vy * 0.16;
            b.angVel += (Math.random() - 0.5) * 0.06;
          }
        }

        b.x += b.vx;
        b.y += b.vy;
        b.angle += b.angVel;

        // Left & Right bounds
        const halfW = b.w * 0.48;
        const halfH = b.h * 0.48;
        if (b.x - halfW < 12) {
          b.x = 12 + halfW;
          b.vx = Math.abs(b.vx) * 0.65;
        } else if (b.x + halfW > W - 12) {
          b.x = W - 12 - halfW;
          b.vx = -Math.abs(b.vx) * 0.65;
        }

        // Floor & Ceiling bounds
        if (b.y + halfH > floorY) {
          b.y = floorY - halfH;
          if (Math.abs(b.vy) > 1.8) {
            b.vy = -b.vy * 0.42;
          } else {
            b.vy = 0;
          }
          b.vx *= 0.88;
          b.angle *= 0.92;
        } else if (isZeroG && b.y - halfH < 56) {
          b.y = 56 + halfH;
          b.vy = Math.abs(b.vy) * 0.5;
        }
      }

      // 2. Pairwise rigid-body collision separation (2 passes)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const A = bodies[i];
            const B = bodies[j];
            const dx = B.x - A.x;
            const dy = B.y - A.y;
            const minX = (A.w + B.w) * 0.46;
            const minY = (A.h + B.h) * 0.48;
            if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
              const overlapX = minX - Math.abs(dx);
              const overlapY = minY - Math.abs(dy);
              if (overlapY < overlapX) {
                const sign = dy >= 0 ? 1 : -1;
                A.y -= sign * overlapY * 0.5;
                B.y += sign * overlapY * 0.5;
                const relV = B.vy - A.vy;
                if (relV * sign < 0) {
                  const imp = -relV * 0.55;
                  A.vy -= sign * imp;
                  B.vy += sign * imp;
                }
              } else {
                const sign = dx >= 0 ? 1 : -1;
                A.x -= sign * overlapX * 0.5;
                B.x += sign * overlapX * 0.5;
                const relV = B.vx - A.vx;
                if (relV * sign < 0) {
                  const imp = -relV * 0.55;
                  A.vx -= sign * imp;
                  B.vx += sign * imp;
                }
              }
            }
          }
        }
      }

      // 3. Draw Background + Giant Watermark Line + Rigid Word Blocks
      ctx.save();
      ctx.scale(dpr, dpr);

      const bgGrad = ctx.createRadialGradient(
        W / 2,
        H * 0.45,
        40,
        W / 2,
        H * 0.5,
        Math.max(W, H) * 0.72
      );
      bgGrad.addColorStop(0, isZeroG ? '#140E26' : '#0D0E14');
      bgGrad.addColorStop(1, '#040407');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural arena grid
      ctx.strokeStyle = isZeroG
        ? 'rgba(184, 255, 0, 0.08)'
        : 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 72) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }

      // Translucent center lyric anchor for instant readability
      if (cur.currentLine?.text) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${isZeroG ? 0.16 : 0.09})`;
        const heroSize = Math.max(36, Math.min(86, W * 0.062));
        ctx.font = `900 ${heroSize}px 'Syne', 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cur.currentLine.text, W / 2, H * 0.32, W * 0.86);
        ctx.restore();
      }

      // Draw sparks
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= 0.025;
        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = sp.life;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 3.2 * sp.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw Cursor Forcefield
      if (mouse.active) {
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 58, 0, Math.PI * 2);
        ctx.strokeStyle = `${cur.palette.vibrant}55`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Draw each Physics Word Pill
      for (const b of bodies) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        const rx = -b.w / 2;
        const ry = -b.h / 2;
        const r = Math.min(18, b.h * 0.34);

        // Brutalist hard drop-shadow
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.roundRect(rx + 4, ry + 5, b.w, b.h, r);
        ctx.fill();

        // Fill pill
        ctx.fillStyle = b.bg;
        ctx.beginPath();
        ctx.roundRect(rx, ry, b.w, b.h, r);
        ctx.fill();

        ctx.strokeStyle = b.stroke;
        ctx.lineWidth = b.isEmphasis ? 2.5 : 1.5;
        ctx.stroke();

        ctx.fillStyle = b.fg;
        ctx.font = `900 ${b.fontSize}px 'Syne', 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.text, 0, 1, b.w - 14);
        ctx.restore();
      }

      // HUD telemetry badge
      ctx.font = `700 11px 'JetBrains Mono', monospace`;
      ctx.textAlign = 'left';
      ctx.fillStyle = isZeroG ? '#B8FF00' : 'rgba(255,255,255,0.55)';
      ctx.fillText(
        isZeroG
          ? 'ZERO-G DETONATION ACTIVE · SWIPE OR [E] TO BLAST'
          : 'PHYSICS STAGE · +1.0G · SWIPE WORDS OR PRESS [E] FOR ZERO-G',
        28,
        34
      );

      ctx.restore();
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-black select-none"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = e.clientX - rect.left;
        const ny = e.clientY - rect.top;
        mouseRef.current.vx = nx - mouseRef.current.x;
        mouseRef.current.vy = ny - mouseRef.current.y;
        mouseRef.current.x = nx;
        mouseRef.current.y = ny;
        mouseRef.current.active = true;
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        triggerBlast(
          (e.clientX - rect.left) / Math.max(1, rect.width),
          (e.clientY - rect.top) / Math.max(1, rect.height)
        );
      }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}

export const PhysicsStageStyle: LyricStyleDefinition = {
  id: 'physics-stage',
  name: 'Zero-G Physics',
  shortLabel: 'Physics',
  description:
    'Rigid-body colliding word blocks with mouse swat & zero-gravity bass detonation.',
  render: (state) => <PhysicsStageCanvas state={state} />,
};
