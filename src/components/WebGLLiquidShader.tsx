import { useEffect, useRef } from 'react';
import type { MotionValue } from 'framer-motion';

interface WebGLLiquidShaderProps {
  colors: [string, string, string, string]; // 4-quadrant hex colors
  mode: 0 | 1 | 2 | 3; // 0=dark-luxe, 1=a24, 2=opium, 3=anime
  sectionMorph: number; // 0.0 = chrome sphere (verse), 1.0 = twisted torus (chorus/climax)
  motionSpeed: number;
  isPlaying: boolean;
  wordProgressMotionValue: MotionValue<number>;
  audioEnergyMotionValue?: MotionValue<number>;
  shockRef: React.MutableRefObject<{ power: number; x: number; y: number }>;
  mouseNormRef: React.MutableRefObject<{ x: number; y: number }>;
}

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;

  uniform float u_time;
  uniform vec2 u_res;
  uniform float u_beat;
  uniform float u_morph;
  uniform float u_shock;
  uniform vec2 u_shockPos;
  uniform vec2 u_mouse;
  uniform float u_mode;
  uniform vec3 u_c1;
  uniform vec3 u_c2;
  uniform vec3 u_c3;
  uniform vec3 u_c4;

  mat2 rot2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  float sdSphere(vec3 p, float r) {
    return length(p) - r;
  }

  float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xz) - t.x, p.y);
    return length(q) - t.y;
  }

  float mapScene(vec3 p) {
    // Rotate sculpture in 3D space
    p.xz *= rot2(u_time * 0.35 + u_mouse.x * 0.7);
    p.yz *= rot2(u_time * 0.22 - u_mouse.y * 0.5);

    // Twist coordinates smoothly for chorus torus morph
    vec3 tp = p;
    float twist = u_morph * 2.2 * sin(u_time * 0.4);
    tp.xz *= rot2(tp.y * twist);

    float disp = sin(p.x * 4.2 + u_time * 1.8) * sin(p.y * 4.2 - u_time * 1.4) * sin(p.z * 4.2 + u_time);
    float beatAmp = 0.08 + u_beat * 0.16 + u_shock * 0.22;

    float dSphere = sdSphere(p, 0.88) + disp * beatAmp;
    float dTorus = sdTorus(tp, vec2(0.86, 0.32 + u_beat * 0.06)) + disp * (beatAmp * 0.65);

    return mix(dSphere, dTorus, u_morph);
  }

  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.0025, 0.0);
    return normalize(vec3(
      mapScene(p + e.xyy) - mapScene(p - e.xyy),
      mapScene(p + e.yxy) - mapScene(p - e.yxy),
      mapScene(p + e.yyx) - mapScene(p - e.yyx)
    ));
  }

  vec3 envSample(vec3 dir) {
    vec2 p = dir.xy * 0.5 + 0.5;
    vec3 top = mix(u_c1, u_c2, clamp(p.x, 0.0, 1.0));
    vec3 bot = mix(u_c4, u_c3, clamp(p.x, 0.0, 1.0));
    vec3 env = mix(bot, top, clamp(p.y, 0.0, 1.0));
    float specBand = pow(clamp(dot(dir, normalize(vec3(0.5, 0.7, 0.6))), 0.0, 1.0), 6.0);
    return env * 0.85 + vec3(1.0) * specBand * 0.9;
  }

  void main() {
    vec2 aspect = vec2(u_res.x / max(1.0, u_res.y), 1.0);
    vec2 uv = (v_uv - 0.5) * aspect;

    // Interactive shockwave lens ripple
    vec2 sDelta = uv - (u_shockPos - 0.5) * aspect;
    float sDist = length(sDelta);
    float ring = exp(-pow((sDist - (1.0 - u_shock) * 1.55) * 9.0, 2.0)) * u_shock;
    uv += normalize(sDelta + 0.0001) * ring * 0.06;

    // Deep atmospheric backdrop glow
    vec3 bg = mix(u_c1 * 0.08, u_c3 * 0.14, v_uv.y);
    float halo = exp(-length(uv - u_mouse * 0.12) * (1.8 - u_beat * 0.4));
    bg += mix(u_c2, u_c4, 0.5) * halo * (0.28 + u_beat * 0.28);

    // 3D Camera & Raymarching
    vec3 ro = vec3(u_mouse.x * 0.35, u_mouse.y * 0.25, 2.85 - u_beat * 0.18);
    vec3 rd = normalize(vec3(uv, -1.35));

    float t = 0.0;
    float hit = 0.0;
    float minDist = 10.0;

    for (int i = 0; i < 40; i++) {
      vec3 pos = ro + rd * t;
      float d = mapScene(pos);
      minDist = min(minDist, d);
      if (d < 0.003) {
        hit = 1.0;
        break;
      }
      if (t > 5.0) break;
      t += d * 0.85;
    }

    vec3 col = bg;

    // Volumetric rim light rays around the sculpture
    float rimGlow = exp(-max(0.0, minDist) * 5.2);
    col += mix(u_c2, u_c4, 0.5) * rimGlow * (0.32 + u_beat * 0.45 + u_shock * 0.5);

    if (hit > 0.5) {
      vec3 pos = ro + rd * t;
      vec3 nor = calcNormal(pos);
      vec3 refl = reflect(rd, nor);
      float fresnel = pow(1.0 - max(0.0, dot(-rd, nor)), 3.2);

      vec3 chrome = envSample(refl);
      vec3 baseMetal = mix(vec3(0.04, 0.04, 0.06), chrome, 0.72 + fresnel * 0.28);
      baseMetal += mix(u_c2, u_c4, fresnel) * fresnel * (0.65 + u_beat * 0.6);
      col = baseMetal;
    }

    // Shockwave ring flash
    col += mix(u_c2, vec3(1.0), 0.5) * ring * 0.85;

    // Mode grading: 0=Dark Luxe, 1=A24 Warm Film, 2=Opium Crimson Chrome, 3=Anime Neon
    if (u_mode > 1.5 && u_mode < 2.5) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = vec3(lum * 0.42) + vec3(1.0, 0.08, 0.18) * (rimGlow * 0.75 + ring);
    } else if (u_mode >= 2.5) {
      col += vec3(0.0, 0.92, 1.0) * (rimGlow * 0.35 + ring * 0.6);
    } else if (u_mode > 0.5 && u_mode <= 1.5) {
      col = mix(col * 0.62, vec3(0.95, 0.78, 0.46) * 0.36, rimGlow * 0.55);
    }

    // Center readability vignette
    float vig = smoothstep(1.05, 0.18, length((v_uv - 0.5) * vec2(1.15, 1.0)));
    col *= (0.3 + 0.7 * vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function hexToVec3(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.7, 1.0, 0.0];
  const n = parseInt(clean, 16);
  if (!Number.isFinite(n)) return [0.7, 1.0, 0.0];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function WebGLLiquidShader({
  colors,
  mode,
  sectionMorph,
  motionSpeed,
  isPlaying,
  wordProgressMotionValue,
  audioEnergyMotionValue,
  shockRef,
  mouseNormRef,
}: WebGLLiquidShaderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveRef = useRef({ colors, mode, sectionMorph, motionSpeed, isPlaying });
  liveRef.current = { colors, mode, sectionMorph, motionSpeed, isPlaying };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl =
      canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uBeat = gl.getUniformLocation(prog, 'u_beat');
    const uMorph = gl.getUniformLocation(prog, 'u_morph');
    const uShock = gl.getUniformLocation(prog, 'u_shock');
    const uShockPos = gl.getUniformLocation(prog, 'u_shockPos');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uMode = gl.getUniformLocation(prog, 'u_mode');
    const uC1 = gl.getUniformLocation(prog, 'u_c1');
    const uC2 = gl.getUniformLocation(prog, 'u_c2');
    const uC3 = gl.getUniformLocation(prog, 'u_c3');
    const uC4 = gl.getUniformLocation(prog, 'u_c4');

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      // 1.1x cap keeps 3D SDF raymarching locked at 60/120fps even on 4K monitors
      const dpr = Math.min(window.devicePixelRatio || 1, 1.1);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);

    let rafId = 0;
    let timeAcc = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let smoothMorph = liveRef.current.sectionMorph;

    const tick = () => {
      const {
        colors: cols,
        mode: m,
        sectionMorph: targetMorph,
        motionSpeed: spd,
        isPlaying: playing,
      } = liveRef.current;

      const wp = wordProgressMotionValue.get();
      const audio = audioEnergyMotionValue?.get() ?? 0;
      const wordPulse = playing ? Math.pow(1 - Math.min(1, wp), 2.2) * 0.65 : 0;
      const beat = Math.min(1.2, Math.max(wordPulse, audio * 1.15));

      // Decay interactive shockwave smoothly at 60fps
      if (shockRef.current.power > 0.002) {
        shockRef.current.power *= 0.92;
      } else {
        shockRef.current.power = 0;
      }

      smoothMorph += (targetMorph - smoothMorph) * 0.035;
      timeAcc += (playing ? 0.016 + beat * 0.02 : 0.004) * spd;
      smoothMouseX += (mouseNormRef.current.x - smoothMouseX) * 0.08;
      smoothMouseY += (mouseNormRef.current.y - smoothMouseY) * 0.08;

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform1f(uTime, timeAcc);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uBeat, beat);
      gl.uniform1f(uMorph, smoothMorph);
      gl.uniform1f(uShock, shockRef.current.power);
      gl.uniform2f(uShockPos, shockRef.current.x, shockRef.current.y);
      gl.uniform2f(uMouse, smoothMouseX, smoothMouseY);
      gl.uniform1f(uMode, m);

      const c1 = hexToVec3(cols[0]);
      const c2 = hexToVec3(cols[1]);
      const c3 = hexToVec3(cols[2]);
      const c4 = hexToVec3(cols[3]);
      gl.uniform3f(uC1, c1[0], c1[1], c1[2]);
      gl.uniform3f(uC2, c2[0], c2[1], c2[2]);
      gl.uniform3f(uC3, c3[0], c3[1], c3[2]);
      gl.uniform3f(uC4, c4[0], c4[1], c4[2]);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, [wordProgressMotionValue, audioEnergyMotionValue, shockRef, mouseNormRef]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full block pointer-events-none"
    />
  );
}
