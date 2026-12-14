import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildLocalVisualRecipe,
  generateSongVisualRecipe,
  getStoredAuraPreset,
  setStoredAuraPreset,
} from '../aiVisualEngine';
import type { AuraPresetSetting, VisualSceneRecipe } from '../aiVisualEngine';
import { WebGLLiquidShader } from '../components/WebGLLiquidShader';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { heroWordTypographyStyle, isComplexScript } from './shared';

const AURA_CYCLE: AuraPresetSetting[] = [
  'auto-ai',
  'dark-luxe',
  'a24-film',
  'opium-rage',
  'anime-overdrive',
];

const SHARD_POLYGONS = [
  {
    clip: 'polygon(0 0, 26% 0, 12% 38%, 0 28%)',
    offset: '-14px, -10px',
  },
  {
    clip: 'polygon(74% 0, 100% 0, 100% 34%, 84% 24%)',
    offset: '14px, -12px',
  },
  {
    clip: 'polygon(0 72%, 16% 64%, 28% 100%, 0 100%)',
    offset: '-12px, 14px',
  },
  {
    clip: 'polygon(76% 74%, 100% 62%, 100% 100%, 66% 100%)',
    offset: '16px, 12px',
  },
];

interface Spark3D {
  x: number;
  y: number;
  z: number;
  pz: number;
  isAccent: boolean;
}

const SPARK_COUNT = 180;

function formatTimecode(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function AICodeArtStage({ state }: { state: LyricStyleState }) {
  const {
    currentLine,
    allLines,
    currentLineIndex,
    activeWordIndex,
    progressMotionValue,
    wordProgressMotionValue,
    audioEnergyMotionValue,
    palette,
    track,
    audioFeatures,
    songSection = 'verse',
    emotionPoint,
    isPlaying,
  } = state;

  const [auraSetting, setAuraSetting] = useState<AuraPresetSetting>(getStoredAuraPreset);

  useEffect(() => {
    const onAuraUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ preset: AuraPresetSetting }>).detail;
      if (detail?.preset) setAuraSetting(detail.preset);
    };
    window.addEventListener('lyric-canvas-aura-change', onAuraUpdate);
    return () => window.removeEventListener('lyric-canvas-aura-change', onAuraUpdate);
  }, []);

  const initialRecipe = useMemo(
    () => buildLocalVisualRecipe(track, allLines, palette, audioFeatures, auraSetting),
    [track, allLines, palette, audioFeatures, auraSetting]
  );

  const [recipe, setRecipe] = useState<VisualSceneRecipe>(initialRecipe);

  useEffect(() => {
    setRecipe(initialRecipe);
    if (!track) return;
    const ctrl = new AbortController();
    void generateSongVisualRecipe(
      track,
      allLines,
      palette,
      audioFeatures,
      auraSetting,
      ctrl.signal
    )
      .then((res) => {
        if (!ctrl.signal.aborted) setRecipe(res);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [track, allLines, palette, audioFeatures, auraSetting, initialRecipe]);

  const cycleAura = (e: React.MouseEvent) => {
    e.stopPropagation();
    const idx = AURA_CYCLE.indexOf(auraSetting);
    const next = AURA_CYCLE[(idx + 1) % AURA_CYCLE.length];
    setAuraSetting(next);
    setStoredAuraPreset(next);
    window.dispatchEvent(
      new CustomEvent('lyric-canvas-aura-change', { detail: { preset: next } })
    );
  };

  // Interactive Shockwave Detonator (Click anywhere or press E)
  const shockRef = useRef({ power: 0, x: 0.5, y: 0.5 });

  const triggerShockwave = useCallback(
    (nx = 0.5, ny = 0.5) => {
      shockRef.current = { power: 1.0, x: nx, y: ny };
      const bridge = (
        window as unknown as {
          webkit?: {
            messageHandlers?: {
              lyricCanvas?: { postMessage: (msg: unknown) => void };
            };
          };
        }
      ).webkit?.messageHandlers?.lyricCanvas;
      bridge?.postMessage({
        action: 'edgePulse',
        enabled: true,
        isPlaying: true,
        primary: recipe.accentColor,
        secondary: recipe.secondaryColor,
        topLeft: palette.quadrants?.topLeft,
        topRight: palette.quadrants?.topRight,
        bottomRight: palette.quadrants?.bottomRight,
        bottomLeft: palette.quadrants?.bottomLeft,
        durationMs: 520,
        intensity: 1.45,
      });
    },
    [recipe.accentColor, recipe.secondaryColor, palette.quadrants]
  );

  useEffect(() => {
    const onShockEvent = () => triggerShockwave(0.5, 0.5);
    window.addEventListener('lyric-canvas-shockwave', onShockEvent);
    return () => window.removeEventListener('lyric-canvas-shockwave', onShockEvent);
  }, [triggerShockwave]);

  // True Holographic Parallax via MotionValues + Ref (zero React re-renders!)
  const mouseNormRef = useRef({ x: 0, y: 0 });
  const rawMouseX = useMotionValue(0);
  const rawMouseY = useMotionValue(0);
  const smoothMouseX = useSpring(rawMouseX, { stiffness: 120, damping: 20 });
  const smoothMouseY = useSpring(rawMouseY, { stiffness: 120, damping: 20 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      mouseNormRef.current = { x: nx, y: ny };
      rawMouseX.set(nx);
      rawMouseY.set(ny);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [rawMouseX, rawMouseY]);

  const isChorusOrClimax = songSection === 'chorus' || songSection === 'climax';
  const emotionIntensity = emotionPoint?.intensity ?? 0.42;
  const sectionMorph = Math.min(
    1.0,
    (isChorusOrClimax ? 0.58 : 0.0) + emotionIntensity * 0.45
  );
  const bankAmp =
    (isChorusOrClimax ? 2.4 : 1.05) * (0.72 + emotionIntensity * 0.62);

  // Section-aware FPV Drone camera banking + holographic tilt
  const fpvRotateY = useTransform(
    [progressMotionValue, smoothMouseX],
    ([p, mx]: number[]) => Math.sin(p * Math.PI) * (3.5 * bankAmp) + mx * 9
  );
  const fpvRotateX = useTransform(
    [progressMotionValue, smoothMouseY],
    ([p, my]: number[]) => Math.cos(p * Math.PI) * (2.2 * bankAmp) - my * 7
  );
  const fpvBankZ = useTransform(
    progressMotionValue,
    [0, 0.5, 1],
    [-1.4 * bankAmp, 0.6 * bankAmp, 1.4 * bankAmp]
  );

  // Z-space camera glide advancement across the current line
  const zGlide = useTransform(
    progressMotionValue,
    [0, 1],
    [0, isChorusOrClimax ? 135 : 85]
  );

  const glintX = useTransform(wordProgressMotionValue, [0, 0.65, 1], ['-120%', '140%', '140%']);
  const rageStrobeOpacity = useTransform(
    wordProgressMotionValue,
    [0, 0.14, 0.5],
    [0.24, 0.03, 0]
  );

  // 3D Z-Space Spark Corridor + Anime Overdrive Speed-Lines Canvas
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark3D[]>([]);
  const auraRef = useRef({
    aura: recipe.aura,
    accent: recipe.accentColor,
    secondary: recipe.secondaryColor,
    playing: isPlaying,
    highEnergy: isChorusOrClimax,
  });
  auraRef.current = {
    aura: recipe.aura,
    accent: recipe.accentColor,
    secondary: recipe.secondaryColor,
    playing: isPlaying,
    highEnergy: isChorusOrClimax,
  };

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);

    if (sparksRef.current.length === 0) {
      sparksRef.current = Array.from({ length: SPARK_COUNT }, (_, idx) => {
        const z = 0.05 + Math.random() * 0.95;
        return {
          x: (Math.random() - 0.5) * 2.2,
          y: (Math.random() - 0.5) * 2.2,
          z,
          pz: z,
          isAccent: idx % 3 === 0,
        };
      });
    }

    let rafId = 0;
    let phase = 0;

    const drawOverlay = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = canvas.clientWidth || 1280;
        const h = canvas.clientHeight || 720;
        const cx = w / 2;
        const cy = h / 2;

        const { aura, accent, secondary, playing, highEnergy } = auraRef.current;
        const wp = wordProgressMotionValue.get();
        const audio = audioEnergyMotionValue?.get() ?? 0;
        const burst = Math.max(playing ? 1 - Math.min(1, wp) : 0, audio);
        const shockBoost = shockRef.current.power * 0.035;

        ctx.clearRect(0, 0, w, h);

        // 1. 3D Z-Space Spark Corridor flying toward camera lens
        const speedZ =
          (playing ? (highEnergy ? 0.017 : 0.0085) + burst * 0.009 : 0.0015) +
          shockBoost;

        const sparks = sparksRef.current;
        for (let i = 0; i < sparks.length; i++) {
          const sp = sparks[i];
          sp.pz = sp.z;
          sp.z -= speedZ;
          if (sp.z <= 0.02) {
            sp.x = (Math.random() - 0.5) * 2.2;
            sp.y = (Math.random() - 0.5) * 2.2;
            sp.z = 1.0;
            sp.pz = 1.0;
          }

          const sx = cx + (sp.x / sp.z) * (w * 0.42);
          const sy = cy + (sp.y / sp.z) * (h * 0.42);
          const px = cx + (sp.x / sp.pz) * (w * 0.42);
          const py = cy + (sp.y / sp.pz) * (h * 0.42);

          if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

          const depthAlpha = Math.min(0.9, (1 - sp.z) * 0.95);
          ctx.strokeStyle = sp.isAccent ? accent : secondary;
          ctx.globalAlpha = depthAlpha;
          ctx.lineWidth = Math.max(0.8, (1 - sp.z) * (highEnergy ? 3.2 : 2.1));
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }

        // 2. Anime Overdrive radial speed-lines
        if (aura === 'anime-overdrive') {
          phase += playing ? 0.045 + burst * 0.04 : 0.008;
          const maxR = Math.hypot(cx, cy);
          const rays = 64;
          for (let i = 0; i < rays; i++) {
            const angle = (i / rays) * Math.PI * 2 + phase * 0.12;
            const jitter = Math.sin(i * 7.3 + phase * 4) * 0.5 + 0.5;
            const innerR = maxR * (0.4 + jitter * 0.22 - burst * 0.12);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
            ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
            ctx.strokeStyle = i % 3 === 0 ? accent : '#FFFFFF';
            ctx.globalAlpha = 0.09 + burst * 0.22 * jitter;
            ctx.lineWidth = i % 4 === 0 ? 2.5 : 1.2;
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      }
      rafId = window.requestAnimationFrame(drawOverlay);
    };

    rafId = window.requestAnimationFrame(drawOverlay);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [wordProgressMotionValue, audioEnergyMotionValue]);

  const words = currentLine?.words ?? [];
  const safeIdx =
    activeWordIndex >= 0 && activeWordIndex < words.length ? activeWordIndex : 0;
  const activeWord = words[safeIdx]?.text ?? currentLine?.text ?? '•••';

  const isDropHit =
    /[!?]/.test(activeWord) ||
    activeWord.length >= 8 ||
    isChorusOrClimax ||
    recipe.aura === 'opium-rage';

  const isOpium = recipe.aura === 'opium-rage';
  const isA24 = recipe.aura === 'a24-film';
  const isAnime = recipe.aura === 'anime-overdrive';

  const shaderMode: 0 | 1 | 2 | 3 = isOpium ? 2 : isAnime ? 3 : isA24 ? 1 : 0;
  const effectiveAccent = emotionPoint ? emotionPoint.color : recipe.accentColor;
  const shaderColors: [string, string, string, string] = [
    palette.quadrants?.topLeft ?? palette.dominant,
    emotionPoint?.color ?? palette.quadrants?.topRight ?? palette.vibrant,
    palette.quadrants?.bottomRight ?? recipe.accentColor,
    palette.quadrants?.bottomLeft ?? recipe.secondaryColor,
  ];

  const zCorridorLines = useMemo(() => {
    if (allLines.length === 0) return [];
    const anchor = currentLineIndex >= 0 ? currentLineIndex : 0;
    const start = Math.max(0, anchor - 1);
    const end = Math.min(allLines.length, anchor + 4);
    const out = [];
    for (let i = start; i < end; i++) {
      out.push({
        line: allLines[i],
        globalIndex: i,
        delta: i - anchor,
      });
    }
    return out;
  }, [allLines, currentLineIndex]);

  const arenaBannerText = track
    ? `${track.name.toUpperCase()}  ·  ${track.artists[0]?.toUpperCase() ?? ''}  ·  `
    : 'LYRIC CANVAS  ·  AURA ENGINE  ·  ';

  return (
    <div
      onClick={(e) => {
        const nx = e.clientX / Math.max(1, window.innerWidth);
        const ny = 1 - e.clientY / Math.max(1, window.innerHeight);
        triggerShockwave(nx, ny);
      }}
      className="relative w-full h-full overflow-hidden text-white select-none bg-[#030306]"
      style={{ perspective: '1100px' }}
    >
      {/* 1. REAL-TIME 3D RAYMARCHED LIQUID-CHROME SDF SCULPTURE */}
      <WebGLLiquidShader
        colors={shaderColors}
        mode={shaderMode}
        sectionMorph={sectionMorph}
        motionSpeed={recipe.motionSpeed * (0.75 + emotionIntensity * 0.65)}
        isPlaying={isPlaying}
        wordProgressMotionValue={wordProgressMotionValue}
        audioEnergyMotionValue={audioEnergyMotionValue}
        shockRef={shockRef}
        mouseNormRef={mouseNormRef}
      />

      {/* 2. MONUMENTAL SCROLLING "ARENA WALL" GHOST TYPOGRAPHY */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center overflow-hidden pointer-events-none z-[2] opacity-[0.06]"
      >
        <div
          className="gpu-layer animate-marquee-slow whitespace-nowrap font-condensed uppercase leading-none tracking-[-0.02em]"
          style={{
            fontSize: '32vw',
            color: 'transparent',
            WebkitTextStroke: '2px #FFFFFF',
          }}
        >
          <span>{arenaBannerText.repeat(4)}</span>
        </div>
      </div>

      {/* 3. SHATTERED MIRROR / PRISM FRACTURE SHARDS ON DROPS */}
      {track?.albumArtUrl && (
        <AnimatePresence>
          {isDropHit && (
            <motion.div
              key={`shard-${currentLine?.time}-${safeIdx}`}
              initial={{ opacity: 0.72, scale: 1.05 }}
              animate={{ opacity: 0.2, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.36, ease: 'easeOut' }}
              aria-hidden="true"
              className="gpu-layer absolute inset-0 pointer-events-none z-[4]"
            >
              {SHARD_POLYGONS.map((shard, sIdx) => (
                <div
                  key={`sh-${sIdx}`}
                  className="absolute inset-0 overflow-hidden"
                  style={{
                    clipPath: shard.clip,
                    transform: `translate3d(${shard.offset}, 0)`,
                  }}
                >
                  <img
                    src={track.albumArtUrl!}
                    alt=""
                    className={`w-full h-full object-cover opacity-50 scale-110 ${
                      isOpium ? 'grayscale contrast-150' : 'saturate-150'
                    }`}
                  />
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* 4. 3D Z-SPACE SPARK CORRIDOR & ANIME SPEED-LINES */}
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[5]"
      />

      {/* 5. OFF-AXIS 3D VINYL-SLEEVE MONOLITH WITH HOLOGRAPHIC PARALLAX */}
      {track?.albumArtUrl && !isA24 && (
        <motion.div
          aria-hidden="true"
          style={{
            rotateY: fpvRotateY,
            rotateX: fpvRotateX,
            transformStyle: 'preserve-3d',
          }}
          className="gpu-layer hidden lg:flex absolute right-[6vw] top-[14vh] items-center pointer-events-none z-[6]"
        >
          <div
            className="gpu-layer animate-cd-spin w-36 h-36 rounded-full bg-zinc-950 border border-white/20 shadow-2xl -mr-20 flex items-center justify-center"
            style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
          >
            <div className="w-12 h-12 rounded-full overflow-hidden border border-white/30">
              <img src={track.albumArtUrl} alt="" className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="relative w-40 h-40 rounded-xl overflow-hidden border border-white/25 shadow-2xl">
            <img
              src={track.albumArtUrl}
              alt=""
              className={`w-full h-full object-cover ${
                isOpium ? 'grayscale contrast-150' : ''
              }`}
            />
            <motion.div
              style={{ x: glintX }}
              className="gpu-layer absolute inset-y-0 -inset-x-10 w-1/2 skew-x-[-24deg] bg-gradient-to-r from-transparent via-white/40 to-transparent"
            />
          </div>
        </motion.div>
      )}

      {/* 6. HORIZONTAL ANAMORPHIC LENS FLARE */}
      {(recipe.aura === 'dark-luxe' || isAnime) && (
        <div
          aria-hidden="true"
          className="absolute left-0 right-0 top-[48%] h-[1.5px] pointer-events-none z-[7] opacity-70"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${recipe.flareColor}66 25%, #FFFFFFEE 50%, ${recipe.flareColor}66 75%, transparent 100%)`,
            boxShadow: `0 0 28px ${recipe.flareColor}AA`,
          }}
        />
      )}

      {/* 7. OPIUM STROBE + CRT SCANLINES + 35MM FILM GRAIN */}
      {isOpium && (
        <>
          <div className="absolute inset-0 scanline-overlay z-[8] opacity-85" />
          <motion.div
            aria-hidden="true"
            style={{ opacity: rageStrobeOpacity, backgroundColor: '#FF1E38' }}
            className="gpu-layer absolute inset-0 pointer-events-none z-[9]"
          />
        </>
      )}
      <div className="film-grain-overlay absolute inset-0 z-[10] opacity-50" />

      {/* 8. A24 WIDESCREEN 2.39:1 LETTERBOX BARS */}
      {isA24 && (
        <>
          <div className="absolute top-0 inset-x-0 h-[8.5vh] bg-black z-20 pointer-events-none" />
          <div className="absolute bottom-0 inset-x-0 h-[8.5vh] bg-black z-20 pointer-events-none" />
        </>
      )}

      {/* 9. MINIMALIST TOUR / CAMCORDER TOP HUD */}
      <div
        className={`relative z-30 px-[5vw] flex items-center justify-between font-mono-tech text-[11px] uppercase tracking-[0.24em] ${
          isA24 ? 'pt-[10.5vh]' : 'pt-[4.5vh]'
        }`}
      >
        <button
          type="button"
          onClick={cycleAura}
          title="Click to cycle Aura Preset (Dark Luxe / A24 Film / Opium Rage / Anime Overdrive)"
          className="inline-flex items-center gap-2 text-white/75 hover:text-white transition"
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{
              backgroundColor: effectiveAccent,
              boxShadow: `0 0 10px ${effectiveAccent}`,
            }}
          />
          <span>{recipe.themeName}</span>
          <span className="text-white/40">
            · {songSection.toUpperCase()}
            {emotionPoint ? ` · ${emotionPoint.label.toUpperCase()}` : ''}
          </span>
          {auraSetting !== 'auto-ai' && (
            <span className="text-white/40">(LOCKED)</span>
          )}
        </button>

        <div className="flex items-center gap-3 text-white/55">
          <span className="hidden sm:inline truncate max-w-[30vw]">
            Click / [E] Shockwave
          </span>
          <span className="inline-flex items-center gap-1.5 text-red-400/90">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            35MM · {formatTimecode(currentLine?.time ?? 0)}
          </span>
        </div>
      </div>

      {/* 10. FPV DRONE CAMERA FLYING THROUGH 3D Z-SPACE LYRICS */}
      <motion.div
        style={{
          rotateY: fpvRotateY,
          rotateX: fpvRotateX,
          rotateZ: fpvBankZ,
          translateZ: zGlide,
          transformStyle: 'preserve-3d',
        }}
        className="gpu-layer relative z-20 h-[calc(100%-7rem)] w-full flex items-center justify-center pointer-events-none"
      >
        {zCorridorLines.map(({ line, globalIndex, delta }) => {
          const isCurrent = delta === 0;
          const isPast = delta < 0;
          const complex = isComplexScript(line.text);

          const targetZ = isCurrent ? 0 : isPast ? 280 : -340 * delta;
          const targetY = isCurrent ? 0 : isPast ? -120 : 65 * delta;
          const targetOpacity = isCurrent
            ? 1
            : isPast
              ? 0
              : Math.max(0.07, 0.42 - delta * 0.13);

          // Radial RGB chromatic tear on choruses/climax or Opium mode
          const chromaticShadow =
            isOpium || isChorusOrClimax
              ? `-4px 0 ${isOpium ? '#FF1E38' : recipe.secondaryColor}AA, 4px 0 ${recipe.accentColor}AA, 0 12px 48px rgba(0,0,0,0.95)`
              : `0 12px 52px rgba(0,0,0,0.9), 0 0 42px ${recipe.accentColor}66`;

          return (
            <motion.div
              key={`${line.time}-${globalIndex}`}
              initial={{ z: -900, y: 160, opacity: 0 }}
              animate={{ z: targetZ, y: targetY, opacity: targetOpacity }}
              transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
              className="gpu-layer absolute inset-x-0 px-[6vw] flex flex-col items-center justify-center text-center"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {isCurrent ? (
                isA24 ? (
                  <p
                    className={`max-w-[84vw] mt-[26vh] ${
                      complex
                        ? 'font-display-sans font-bold'
                        : 'font-editorial italic font-semibold'
                    }`}
                    style={{
                      fontSize: 'clamp(1.7rem, 3.8vw, 4rem)',
                      lineHeight: complex ? 1.3 : 1.15,
                      textShadow: '0 6px 32px rgba(0,0,0,0.95)',
                    }}
                  >
                    {line.words.length > 0
                      ? line.words.map((w, wIdx) => (
                          <span
                            key={`${line.time}-a24-${wIdx}`}
                            style={{
                              color:
                                wIdx === safeIdx
                                  ? '#FFE596'
                                  : wIdx < safeIdx
                                    ? '#F7EFE0'
                                    : 'rgba(247,239,224,0.42)',
                            }}
                          >
                            {w.text}
                            {wIdx < line.words.length - 1 ? ' ' : ''}
                          </span>
                        ))
                      : line.text || '•••'}
                  </p>
                ) : (
                  <div className="flex flex-col items-center justify-center max-w-[92vw]">
                    <AnimatePresence mode="popLayout">
                      <motion.div
                        key={`fpv-${line.time}-${safeIdx}-${activeWord}`}
                        initial={{
                          scale: isOpium || isChorusOrClimax ? 1.36 : 1.22,
                          opacity: 0,
                          skewX: isOpium ? -10 : 0,
                        }}
                        animate={{ scale: 1, opacity: 1, skewX: 0 }}
                        exit={{ scale: 0.88, opacity: 0 }}
                        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                        className={`gpu-layer max-w-[92vw] break-words ${
                          complex
                            ? 'font-display-sans font-extrabold'
                            : isOpium || isAnime
                              ? 'font-condensed uppercase'
                              : 'font-didone italic font-black'
                        }`}
                        style={{
                          ...heroWordTypographyStyle(activeWord),
                          color: '#FFFFFF',
                          textShadow: chromaticShadow,
                        }}
                      >
                        {activeWord}
                      </motion.div>
                    </AnimatePresence>

                    {line.words.length > 0 && (
                      <div
                        className="mt-6 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 max-w-[86vw]"
                        style={{ textShadow: '0 4px 24px rgba(0,0,0,0.95)' }}
                      >
                        {line.words.map((w, wIdx) => {
                          const isWordActive = wIdx === safeIdx;
                          const isWordPast = wIdx < safeIdx;
                          return (
                            <span
                              key={`${line.time}-fpvm-${wIdx}`}
                              className={
                                isWordActive && !complex
                                  ? 'font-didone italic font-black text-2xl md:text-4xl'
                                  : 'font-display-sans font-extrabold uppercase tracking-[-0.03em] text-lg md:text-3xl'
                              }
                              style={{
                                color: isWordActive
                                  ? recipe.accentColor
                                  : '#FFFFFF',
                                opacity: isWordActive ? 1 : isWordPast ? 0.72 : 0.3,
                              }}
                            >
                              {w.text}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
              ) : (
                <p
                  className="font-display-sans font-extrabold uppercase tracking-[-0.03em] max-w-[82vw] truncate"
                  style={{
                    fontSize: 'clamp(1.6rem, 3.6vw, 3.8rem)',
                    color: '#FFFFFF',
                    textShadow: '0 4px 24px rgba(0,0,0,0.85)',
                  }}
                >
                  {line.text}
                </p>
              )}
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}

export const AICodeArtStyle: LyricStyleDefinition = {
  id: 'ai-code-art',
  name: 'Aura Engine (AI)',
  shortLabel: 'Aura AI',
  description: '3D Raymarched chrome SDF, Z-sparks, FPV flight & shockwaves.',
  render: (state) => <AICodeArtStage state={state} />,
};
