import { Disc3, Play, Sparkles, Terminal } from 'lucide-react';
import { motion } from 'framer-motion';
import { isSpotifyConfigured } from '../spotifyAuth';

interface LandingScreenProps {
  onConnectSpotify: () => void;
  onStartDemo: () => void;
  errorMessage: string | null;
  isConnecting: boolean;
}

export function LandingScreen({
  onConnectSpotify,
  onStartDemo,
  errorMessage,
  isConnecting,
}: LandingScreenProps) {
  const configured = isSpotifyConfigured();

  return (
    <div className="relative w-full h-full flex flex-col justify-between bg-[#070709] text-white overflow-y-auto px-[7vw] py-6 md:py-[5vh] gap-6">
      {/* Subtle ambient lime/cyan gradient */}
      <div
        aria-hidden="true"
        className="absolute -top-40 -right-40 w-[55vw] h-[55vw] rounded-full opacity-15 blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, #b8ff00 0%, #00f0ff 45%, transparent 75%)',
        }}
      />

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#b8ff00] text-black flex items-center justify-center">
            <Disc3 className="w-4 h-4" />
          </div>
          <span className="font-mono-tech text-xs tracking-[0.26em] uppercase text-white/75">
            Lyric Canvas
          </span>
        </div>
        <span className="font-mono-tech text-xs text-white/40 uppercase tracking-widest hidden sm:inline">
          Desktop Kinetic Typography Stage
        </span>
      </header>

      {/* Main hero */}
      <main className="relative z-10 max-w-4xl my-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="font-mono-tech text-xs md:text-sm uppercase tracking-[0.28em] text-[#b8ff00] mb-3">
            Spotify OAuth PKCE · LRCLIB Synced · 60fps 4K Engine
          </p>

          <h1 className="font-display-sans font-extrabold tracking-[-0.04em] leading-[0.92] text-5xl sm:text-6xl lg:text-7xl xl:text-8xl mb-4">
            YOUR MUSIC,
            <br />
            SET IN MOTION.
          </h1>

          <p className="text-sm md:text-lg text-white/65 max-w-2xl leading-relaxed mb-6">
            Fullscreen animated typography driven by real-time Spotify playback
            interpolation, word-level timing estimation, and album-art color palettes.
          </p>

          {errorMessage && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-sm max-w-xl">
              {errorMessage}
            </div>
          )}

          {!configured && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white/70 text-xs md:text-sm max-w-xl flex items-start gap-3">
              <Terminal className="w-4 h-4 mt-0.5 text-[#b8ff00] shrink-0" />
              <div>
                Set <code className="text-white font-mono-tech">VITE_SPOTIFY_CLIENT_ID</code>{' '}
                in <code className="text-white font-mono-tech">.env</code> to enable live
                Spotify OAuth, or try the interactive Demo Stage below.
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onConnectSpotify}
              disabled={isConnecting}
              className="inline-flex items-center gap-3 px-7 py-4 rounded-full bg-[#b8ff00] text-black font-display-sans font-extrabold text-sm md:text-base tracking-tight hover:brightness-105 active:scale-[0.98] transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {isConnecting ? 'Connecting Spotify...' : 'Connect Spotify'}
            </button>

            <button
              type="button"
              onClick={onStartDemo}
              className="inline-flex items-center gap-2.5 px-6 py-4 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm md:text-base transition active:scale-[0.98]"
            >
              <Play className="w-4 h-4 fill-current" />
              Preview Demo Stage
            </button>
          </div>
        </motion.div>
      </main>

      {/* Bottom shortcut legend */}
      <footer className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono-tech text-white/40 uppercase tracking-wider">
        <span>[F] Fullscreen</span>
        <span>[W] Wallpaper Mode</span>
        <span>[P] Floating Pill</span>
        <span>[B] Mac Border Light</span>
        <span>[E] Shockwave</span>
        <span>[D] Director Mode</span>
        <span>[M] Bass Mic Sync</span>
        <span>[G] Click-to-Seek Lyrics</span>
        <span>[S] Studio FX</span>
        <span>[1-9, 0, Q/C/L/V/R/X/K/I] 18 Styles</span>
        <span>[A] Auto</span>
        <span>[Space] Pause</span>
        <span>[ [ / ] ] Offset ±50ms</span>
      </footer>
    </div>
  );
}
