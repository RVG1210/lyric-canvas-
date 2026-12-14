import type { MotionValue } from 'framer-motion';
import type { ReactNode } from 'react';
import type { SongSectionKind } from './directorMode';
import type { LineEmotionPoint } from './emotionalArc';

export interface TrackInfo {
  id: string;
  name: string;
  artists: string[];
  artistIds: string[];
  albumName: string;
  albumArtUrl: string | null;
  durationMs: number;
}

export interface AudioFeatures {
  energy: number; // 0..1
  valence: number; // 0..1
  tempo: number; // BPM
  danceability: number; // 0..1
  acousticness: number; // 0..1
  loudness?: number; // dB
}

export type PlaybackItemType = 'track' | 'ad' | 'episode' | 'unknown';

export interface PlaybackPollSample {
  track: TrackInfo | null;
  isPlaying: boolean;
  progressMs: number;
  requestStartPerfMs: number;
  responsePerfMs: number;
  itemType: PlaybackItemType;
}

export interface WordTiming {
  text: string;
  cleanText: string;
  index: number;
  startTimeMs: number;
  endTimeMs: number;
  weight: number;
}

export interface LyricLine {
  time: number; // milliseconds
  text: string;
}

export interface TimedLyricLine extends LyricLine {
  endTime: number; // milliseconds
  words: WordTiming[];
}

export interface QuadrantPalette {
  topLeft: string;
  topRight: string;
  bottomRight: string;
  bottomLeft: string;
}

export interface ColorPalette {
  dominant: string;
  vibrant: string;
  muted: string;
  background: string;
  foreground: string;
  accent: string;
  accentForeground: string;
  isDarkBackground: boolean;
  quadrants?: QuadrantPalette;
}

export type ConcreteStyleId =
  | 'bold-pop'
  | 'editorial-highlight'
  | 'kinetic-stack'
  | 'glitch-pulse'
  | 'mask-reveal'
  | 'scale-to-fill'
  | 'hyper-orbit'
  | 'liquid-prism'
  | 'brutalist-poster'
  | 'warp-tunnel'
  | 'quantum-shatter'
  | 'kinetic-cylinder'
  | 'laser-oscilloscope'
  | 'cd-deck'
  | 'cassette-tape'
  | 'split-flap'
  | 'sharpie-3d'
  | 'ai-code-art'
  | 'rhyme-xray'
  | 'physics-stage'
  | 'concert-jumbotron'
  | 'spider-verse';

export type StyleId = 'auto' | 'director' | ConcreteStyleId;

export interface StyleFxConfig {
  borderIntensity: number; // 0..1.5
  fontScale: number; // 0.8..1.25
  ambientArtOpacity: number; // 0..0.6
  beatRecoil: boolean;
}

export interface LyricStyleState {
  currentLine: TimedLyricLine | null;
  prevLine: TimedLyricLine | null;
  nextLine: TimedLyricLine | null;
  allLines: TimedLyricLine[];
  currentLineIndex: number;
  activeWordIndex: number;
  progress: number; // 0..1 snapshot at line/word milestone
  progressMotionValue: MotionValue<number>; // 60fps GPU-driven progress (0..1)
  wordProgressMotionValue: MotionValue<number>; // 60fps GPU-driven active word progress (0..1)
  songProgressMotionValue?: MotionValue<number>; // 60fps overall track progress (0..1)
  audioEnergyMotionValue?: MotionValue<number>; // 60fps live FFT bass energy (0..1)
  palette: ColorPalette;
  isAutoMode: boolean;
  track: TrackInfo | null;
  trackHistory?: TrackInfo[];
  audioFeatures?: AudioFeatures | null;
  songSection?: SongSectionKind;
  emotionPoint?: LineEmotionPoint | null;
  isPlaying: boolean;
}

export interface LyricStyleDefinition {
  id: ConcreteStyleId;
  name: string;
  shortLabel: string;
  description: string;
  render: (state: LyricStyleState) => ReactNode;
}
