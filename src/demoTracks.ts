import type { AudioFeatures, TrackInfo } from './types';

export interface DemoTrackBundle {
  track: TrackInfo;
  features: AudioFeatures;
  lrc: string;
}

function makeSvgAlbumArt(bg1: string, bg2: string, accent: string, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#g)"/>
    <circle cx="200" cy="200" r="118" fill="${accent}" opacity="0.9"/>
    <circle cx="200" cy="200" r="34" fill="${bg1}"/>
    <text x="24" y="368" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="700" opacity="0.85">${label}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const DEMO_TRACKS: DemoTrackBundle[] = [
  {
    track: {
      id: 'demo-neon-pulse',
      name: 'Neon Velocity',
      artists: ['Studio Kinetic'],
      artistIds: ['demo-artist-1'],
      albumName: 'Electric Daylight',
      albumArtUrl: makeSvgAlbumArt('#141908', '#202b06', '#b8ff00', 'NEON VELOCITY'),
      durationMs: 42000,
    },
    features: {
      energy: 0.88,
      valence: 0.82,
      tempo: 126,
      danceability: 0.84,
      acousticness: 0.05,
    },
    lrc: `[00:00.50]Turn the voltage higher in the midnight air
[00:04.20]Static on the speakers, shadows everywhere
[00:08.10]Every single syllable is burning bright
[00:12.00]Moving at the speed of sound into the light
[00:16.20]Hold the rhythm steady, never let it fade
[00:20.40]Watch the colors shatter like a neon wave
[00:24.80]Louder than the thunder in the city street
[00:29.10]Every heart is dancing to the kinetic beat
[00:33.50]We are wide awake until the morning comes
[00:37.90]Echoes in the skyline, beating like the drums`,
  },
  {
    track: {
      id: 'demo-paper-moon',
      name: 'Paper & Ink',
      artists: ['Clara Vance'],
      artistIds: ['demo-artist-2'],
      albumName: 'Quiet Chapters',
      albumArtUrl: makeSvgAlbumArt('#f4efe2', '#e8dec8', '#ffe600', 'PAPER & INK'),
      durationMs: 40000,
    },
    features: {
      energy: 0.31,
      valence: 0.48,
      tempo: 78,
      danceability: 0.42,
      acousticness: 0.82,
    },
    lrc: `[00:00.50]Morning light across the open wooden floor
[00:04.80]Yellow ink on margins that we wrote before
[00:09.20]Half-remembered verses in a quiet room
[00:13.80]Folding every letter like a paper moon
[00:18.40]Time moves gently when the melody is slow
[00:23.00]Every tiny whisper has a place to go
[00:27.60]Read between the silences and breathe it in
[00:32.20]Where the story ended is where we begin`,
  },
  {
    track: {
      id: 'demo-chrome-ghost',
      name: 'Chrome Horizon',
      artists: ['Kairo // 99'],
      artistIds: ['demo-artist-3'],
      albumName: 'Subzero Telemetry',
      albumArtUrl: makeSvgAlbumArt('#090714', '#160b2e', '#00f0ff', 'CHROME HORIZON'),
      durationMs: 38000,
    },
    features: {
      energy: 0.91,
      valence: 0.28,
      tempo: 140,
      danceability: 0.61,
      acousticness: 0.03,
    },
    lrc: `[00:00.50]Signal breaking through the glass and titanium sky
[00:04.20]Zero-latency vision as the satellites fly
[00:08.00]Fracture in the waveform, flicker in the frame
[00:11.90]Static in the wire whispers out your name
[00:16.00]Push past the limit till the circuit bends
[00:20.10]Where the shadow starts and the horizon ends
[00:24.30]Frequency rising like an ocean tide
[00:28.50]Nothing left to hide on the other side`,
  },
];
