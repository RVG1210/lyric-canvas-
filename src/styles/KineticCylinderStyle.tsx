import { motion, useTransform } from 'framer-motion';
import { useMemo } from 'react';
import type { LyricStyleDefinition, LyricStyleState } from '../types';
import { isComplexScript } from './shared';

const FACE_STEP_DEG = 20;

function KineticCylinderStage({ state }: { state: LyricStyleState }) {
  const {
    allLines,
    currentLineIndex,
    activeWordIndex,
    progressMotionValue,
    palette,
    isAutoMode,
    track,
  } = state;

  const accent = isAutoMode ? palette.vibrant : '#B8FF00';
  const secondary = isAutoMode ? palette.accent : '#00F0FF';
  const safeAnchor = currentLineIndex >= 0 ? currentLineIndex : 0;

  // Render a 10-line window positioned in absolute cylindrical slots
  const cylinderFaces = useMemo(() => {
    if (allLines.length === 0) return [];
    const start = Math.max(0, safeAnchor - 4);
    const end = Math.min(allLines.length, safeAnchor + 6);
    const faces = [];
    for (let i = start; i < end; i++) {
      faces.push({
        line: allLines[i],
        globalIndex: i,
        delta: i - safeAnchor,
      });
    }
    return faces;
  }, [allLines, safeAnchor]);

  const beamScaleX = useTransform(progressMotionValue, [0, 1], [0.05, 1]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[#050508] text-white"
      style={{ perspective: '1300px' }}
    >
      {/* Stadium top/bottom spotlight vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 75% 48% at 50% 50%, ${accent}24 0%, transparent 70%)`,
        }}
      />

      {/* Top HUD */}
      <div className="relative z-20 px-[6vw] pt-[4vh] flex items-center justify-between font-mono-tech text-xs uppercase tracking-[0.25em] text-white/55">
        <span>
          {track ? `${track.name} // ${track.artists[0] ?? ''}` : 'KINETIC CYLINDER'}
        </span>
        <span>
          LINE {String(safeAnchor + 1).padStart(2, '0')} / {String(Math.max(1, allLines.length)).padStart(2, '0')}
        </span>
      </div>

      {/* 3D Cylindrical Barrel */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden">
        <motion.div
          animate={{ rotateX: -safeAnchor * FACE_STEP_DEG }}
          transition={{
            type: 'spring',
            stiffness: 180,
            damping: 26,
            mass: 0.9,
          }}
          className="gpu-layer relative w-[88vw] h-28 flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {cylinderFaces.map(({ line, globalIndex, delta }) => {
            const isCurrent = globalIndex === currentLineIndex;
            const opacity = Math.max(0.08, 1 - Math.abs(delta) * 0.24);
            const faceAngle = globalIndex * FACE_STEP_DEG;

            return (
              <div
                key={`${line.time}-${globalIndex}`}
                className="gpu-layer absolute inset-x-0 flex items-center justify-center px-4 text-center"
                style={{
                  transform: `rotateX(${faceAngle}deg) translateZ(clamp(220px, 38vh, 420px))`,
                  backfaceVisibility: 'hidden',
                  opacity,
                }}
              >
                <div
                  className={`relative px-6 py-3 rounded-2xl transition-colors duration-200 ${
                    isCurrent ? 'bg-white/[0.06] border border-white/15' : ''
                  }`}
                >
                  {isCurrent && (
                    <motion.div
                      aria-hidden="true"
                      style={{ scaleX: beamScaleX, backgroundColor: accent }}
                      className="gpu-layer absolute bottom-0 left-3 right-3 h-[3px] origin-left rounded-full"
                    />
                  )}

                  {line.text ? (
                    <p
                      className="font-display-sans font-extrabold uppercase tracking-[-0.03em] leading-[1.02]"
                      style={{
                        fontSize: isCurrent
                          ? 'clamp(2.2rem, 5.2vw, 5.6rem)'
                          : 'clamp(1.6rem, 3.6vw, 3.8rem)',
                        textShadow: isCurrent ? `0 0 36px ${accent}55` : 'none',
                        ...(isComplexScript(line.text)
                          ? { letterSpacing: '0em', lineHeight: 1.2 }
                          : {}),
                      }}
                    >
                      {isCurrent && line.words.length > 0
                        ? line.words.map((w, wIdx) => (
                            <span
                              key={`${line.time}-cyl-${wIdx}`}
                              style={{
                                color:
                                  wIdx === activeWordIndex
                                    ? accent
                                    : wIdx < activeWordIndex
                                      ? '#FFFFFF'
                                      : 'rgba(255,255,255,0.42)',
                              }}
                            >
                              {w.text}
                              {wIdx < line.words.length - 1 ? ' ' : ''}
                            </span>
                          ))
                        : line.text}
                    </p>
                  ) : (
                    <p className="font-mono-tech text-xl tracking-[0.4em] opacity-30">
                      •••
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </motion.div>
      </div>

      {/* Top/Bottom depth fade masks */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[24vh] pointer-events-none z-10"
        style={{
          background: 'linear-gradient(to bottom, #050508 18%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[24vh] pointer-events-none z-10"
        style={{
          background: 'linear-gradient(to top, #050508 18%, transparent 100%)',
        }}
      />

      {/* Footer telemetry */}
      <div className="relative z-20 px-[6vw] pb-[4vh] flex items-center justify-between font-mono-tech text-[11px] uppercase tracking-[0.24em] text-white/40">
        <span>3D STADIUM LED BARREL</span>
        <span style={{ color: secondary }}>STAGE 12 // CYLINDER</span>
      </div>
    </div>
  );
}

export const KineticCylinderStyle: LyricStyleDefinition = {
  id: 'kinetic-cylinder',
  name: 'Kinetic Cylinder',
  shortLabel: 'Cylinder',
  description: '3D rotating stadium LED barrel locking each lyric line dead-center.',
  render: (state) => <KineticCylinderStage state={state} />,
};
