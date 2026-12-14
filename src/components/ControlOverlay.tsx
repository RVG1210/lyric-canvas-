import { useState } from 'react';
import {
  Clapperboard,
  Copy,
  Film,
  ListMusic,
  LogOut,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Monitor,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Radio,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  SunMedium,
} from 'lucide-react';
import { LYRIC_STYLES } from '../styles';
import type { ConcreteStyleId, StyleId, TrackInfo } from '../types';
import type { ExportAspectRatio } from '../videoExporter';

interface ControlOverlayProps {
  visible: boolean;
  track: TrackInfo | null;
  selectedStyle: StyleId;
  activeConcreteStyle: ConcreteStyleId;
  onSelectStyle: (style: StyleId) => void;
  lyricOffsetMs: number;
  onNudgeOffset: (deltaMs: number) => void;
  onResetOffset: () => void;
  displayPaused: boolean;
  onToggleDisplayPause: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  windowMode: 'normal' | 'wallpaper' | 'floating';
  onChangeWindowMode: (mode: 'normal' | 'wallpaper' | 'floating') => void;
  borderGlowEnabled: boolean;
  onToggleBorderGlow: () => void;
  micActive: boolean;
  onToggleMic: () => void;
  lyricsDrawerOpen: boolean;
  onToggleLyricsDrawer: () => void;
  studioOpen: boolean;
  onToggleStudio: () => void;
  recordingAspect?: ExportAspectRatio | null;
  onStartRecording?: (aspect: ExportAspectRatio) => void;
  onStopRecording?: () => void;
  vjRole?: 'idle' | 'host' | 'guest';
  vjLanUrl?: string;
  onToggleVjHost?: () => void;
  sysAudioActive?: boolean;
  isEstimatedLyrics: boolean;
  isPlaying: boolean;
  isDemoMode: boolean;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onToggleTrackPlay: () => void;
  onDisconnect: () => void;
  syncInfo: {
    rttMs: number;
    driftMs: number;
    action: string;
  };
}

export function ControlOverlay({
  visible,
  track,
  selectedStyle,
  activeConcreteStyle,
  onSelectStyle,
  lyricOffsetMs,
  onNudgeOffset,
  onResetOffset,
  displayPaused,
  onToggleDisplayPause,
  isFullscreen,
  onToggleFullscreen,
  windowMode,
  onChangeWindowMode,
  borderGlowEnabled,
  onToggleBorderGlow,
  micActive,
  onToggleMic,
  lyricsDrawerOpen,
  onToggleLyricsDrawer,
  studioOpen,
  onToggleStudio,
  recordingAspect = null,
  onStartRecording,
  onStopRecording,
  vjRole = 'idle',
  vjLanUrl = '',
  onToggleVjHost,
  sysAudioActive = false,
  isEstimatedLyrics,
  isPlaying,
  isDemoMode,
  onPrevTrack,
  onNextTrack,
  onToggleTrackPlay,
  onDisconnect,
  syncInfo,
}: ControlOverlayProps) {
  const [clipMenuOpen, setClipMenuOpen] = useState(false);
  const [vjMenuOpen, setVjMenuOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const guestUrl =
    vjLanUrl ||
    `${window.location.origin}${window.location.pathname}?vj=1`;

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-50 px-3 sm:px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-12 pointer-events-none transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        className={`mx-auto max-w-7xl rounded-2xl bg-zinc-950/88 backdrop-blur-xl border border-white/12 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-white ${
          visible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Left: Now Playing + Transport + Sync Telemetry */}
        <div className="flex items-center gap-3 min-w-0 max-w-xs sm:max-w-sm">
          {track?.albumArtUrl ? (
            <img
              src={track.albumArtUrl}
              alt={track.albumName || track.name}
              className="w-10 h-10 rounded-lg object-cover border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-white/10 shrink-0" />
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold truncate">
                {track ? track.name : 'Waiting for playback'}
              </p>
              <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tech text-[10px] uppercase tracking-wider text-white/75 shrink-0">
                {isDemoMode ? 'DEMO' : 'LIVE'}
              </span>
              {isEstimatedLyrics && (
                <span
                  title="Unsynced lyrics distributed across track. Press T to align!"
                  className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono-tech text-[10px] uppercase tracking-wider shrink-0"
                >
                  EST
                </span>
              )}
            </div>
            <p className="text-xs text-white/55 truncate">
              {track ? track.artists.join(', ') : 'Play a track on Spotify'}
              {' · '}
              <span className="font-mono-tech text-[10px] text-white/40">
                RTT {Math.round(syncInfo.rttMs)}ms / Δ{Math.round(syncInfo.driftMs)}ms
              </span>
            </p>
          </div>

          <div className="flex items-center gap-0.5 ml-1">
            <button
              type="button"
              onClick={onPrevTrack}
              title="Previous track"
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            {!isDemoMode && (
              <button
                type="button"
                onClick={onToggleTrackPlay}
                title={isPlaying ? 'Pause Spotify' : 'Resume Spotify'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onNextTrack}
              title="Next track"
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Mode & Style Switcher */}
        <div className="flex items-center overflow-x-auto sm:flex-wrap gap-1 bg-white/5 p-1 rounded-xl border border-white/10 max-w-full">
          <button
            type="button"
            onClick={() => onSelectStyle('auto')}
            title="Auto-select 1 style per track (Shortcut: A)"
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
              selectedStyle === 'auto'
                ? 'bg-[#b8ff00] text-black'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto
            {selectedStyle === 'auto' && (
              <span className="font-mono-tech text-[10px] opacity-75">
                ({LYRIC_STYLES.find((s) => s.id === activeConcreteStyle)?.shortLabel})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectStyle('director')}
            title="Director Mode: Auto-cut styles across intro/verse/chorus/drop (Shortcut: D)"
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
              selectedStyle === 'director'
                ? 'bg-cyan-400 text-black'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            Director
            {selectedStyle === 'director' && (
              <span className="font-mono-tech text-[10px] opacity-75">
                ({LYRIC_STYLES.find((s) => s.id === activeConcreteStyle)?.shortLabel})
              </span>
            )}
          </button>

          {(() => {
            const STYLE_HOTKEYS: Partial<Record<ConcreteStyleId, string>> = {
              'warp-tunnel': '0',
              'quantum-shatter': 'Q',
              'kinetic-cylinder': 'C',
              'laser-oscilloscope': 'L',
              'cd-deck': 'V',
              'cassette-tape': 'R',
              'split-flap': 'X',
              'sharpie-3d': 'K',
              'ai-code-art': 'I',
              'rhyme-xray': 'N',
              'physics-stage': 'Z',
              'concert-jumbotron': 'U',
              'spider-verse': 'H',
            };
            return LYRIC_STYLES.map((style, idx) => {
              const isSelected = selectedStyle === style.id;
              const keyNum = STYLE_HOTKEYS[style.id] ?? String(idx + 1);
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => onSelectStyle(style.id)}
                  title={`${style.name} — ${style.description} (Shortcut: ${keyNum})`}
                  className={`shrink-0 px-2 py-1 rounded-lg text-xs font-medium transition ${
                    isSelected
                      ? 'bg-white text-black font-semibold'
                      : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="font-mono-tech text-[10px] opacity-60 mr-1">
                    {keyNum}
                  </span>
                  {style.shortLabel}
                </button>
              );
            });
          })()}
        </div>

        {/* Right: Offset + Audio/Drawers/Display Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Offset adjuster */}
          <div className="flex items-center gap-0.5 bg-white/5 border border-white/10 rounded-lg px-1.5 py-1">
            <button
              type="button"
              onClick={() => onNudgeOffset(-50)}
              title="Delay/advance lyrics -50ms (Shortcut: [)"
              className="p-1 rounded hover:bg-white/10 text-white/75 hover:text-white"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-tech text-[11px] px-1.5 min-w-[54px] text-center text-white/85">
              {lyricOffsetMs >= 0 ? `+${lyricOffsetMs}` : lyricOffsetMs}ms
            </span>
            <button
              type="button"
              onClick={() => onNudgeOffset(50)}
              title="Advance lyrics +50ms (Shortcut: ])"
              className="p-1 rounded hover:bg-white/10 text-white/75 hover:text-white"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {lyricOffsetMs !== 0 && (
              <button
                type="button"
                onClick={onResetOffset}
                title="Reset offset to 0ms"
                className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleMic}
            title={
              sysAudioActive
                ? 'Silent Internal Spotify Audio Tap Active (AirPods Safe) — Click or [M] to stop'
                : 'Toggle Live Bass & Beat Reactivity — Internal Mac Spotify Tap or Mic (M)'
            }
            className={`p-2 rounded-lg border transition relative ${
              micActive
                ? 'bg-emerald-400 text-black border-emerald-300'
                : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/70 hover:text-white'
            }`}
          >
            {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            {sysAudioActive && (
              <span className="absolute -top-1 -right-1 px-1 rounded bg-black text-[#b8ff00] font-mono-tech text-[8px] font-bold">
                SYS
              </span>
            )}
          </button>

          {/* One-Click Lyric Edit Video Exporter (16:9 / 9:16) */}
          {onStartRecording && onStopRecording && (
            <div className="relative">
              {recordingAspect ? (
                <button
                  type="button"
                  onClick={() => onStopRecording()}
                  title="Stop & Save Lyric Edit Video to Downloads"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-500 text-white font-mono-tech text-[11px] font-bold animate-pulse border border-red-300 transition"
                >
                  <Square className="w-3 h-3 fill-current" />
                  REC {recordingAspect}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setVjMenuOpen(false);
                    setClipMenuOpen((o) => !o);
                  }}
                  title="Record 60fps Lyric Edit Video (TikTok/Reels/Shorts)"
                  className={`p-2 rounded-lg border transition ${
                    clipMenuOpen
                      ? 'bg-white text-black border-white'
                      : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/75 hover:text-white'
                  }`}
                >
                  <Film className="w-4 h-4" />
                </button>
              )}

              {clipMenuOpen && !recordingAspect && (
                <div className="absolute bottom-12 right-0 w-52 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-white/15 p-2 shadow-2xl space-y-1 z-50">
                  <div className="px-2 py-1 font-mono-tech text-[10px] uppercase tracking-wider text-white/45">
                    Record 60fps Edit Clip
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setClipMenuOpen(false);
                      onStartRecording('16:9');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs font-medium flex items-center justify-between"
                  >
                    <span>16:9 Widescreen</span>
                    <span className="font-mono-tech text-[10px] text-white/45">1080p</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClipMenuOpen(false);
                      onStartRecording('9:16');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 text-xs font-medium flex items-center justify-between"
                  >
                    <span>9:16 Reels / TikTok</span>
                    <span className="font-mono-tech text-[10px] text-[#b8ff00]">Vertical</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Live VJ Room (Multi-device sync) */}
          {onToggleVjHost && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setClipMenuOpen(false);
                  setVjMenuOpen((o) => !o);
                }}
                title="Live VJ Room — Sync stage, styles & shockwaves across devices (J)"
                className={`p-2 rounded-lg border transition ${
                  vjRole === 'host'
                    ? 'bg-fuchsia-400 text-black border-fuchsia-300'
                    : vjMenuOpen
                      ? 'bg-white text-black border-white'
                      : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/75 hover:text-white'
                }`}
              >
                <Radio className="w-4 h-4" />
              </button>

              {vjMenuOpen && (
                <div className="absolute bottom-12 right-0 w-72 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-white/15 p-3 shadow-2xl space-y-2.5 z-50">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider text-white/55">
                      Live VJ Room
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono-tech text-[9px] uppercase ${
                        vjRole === 'host'
                          ? 'bg-fuchsia-400/20 text-fuchsia-300'
                          : 'bg-white/10 text-white/50'
                      }`}
                    >
                      {vjRole === 'host' ? 'Hosting Live' : 'Offline'}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/60 leading-snug">
                    Sync styles, lyrics, & shockwaves [E] to phones or Macs on the same Wi-Fi.
                  </p>
                  <button
                    type="button"
                    onClick={() => onToggleVjHost()}
                    className={`w-full py-2 rounded-lg font-semibold text-xs transition ${
                      vjRole === 'host'
                        ? 'bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-400/30'
                        : 'bg-fuchsia-400 hover:brightness-105 text-black'
                    }`}
                  >
                    {vjRole === 'host' ? 'Stop Live VJ Broadcast' : 'Start Live VJ Host [J]'}
                  </button>

                  {vjRole === 'host' && (
                    <div className="rounded-lg bg-black/50 border border-white/10 p-2 space-y-1.5">
                      <div className="font-mono-tech text-[9px] uppercase tracking-wider text-white/45">
                        Guest Stage URL
                      </div>
                      <div className="flex items-center gap-1.5">
                        <code className="flex-1 text-[10px] text-[#b8ff00] truncate">
                          {guestUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(guestUrl);
                            setCopiedUrl(true);
                            setTimeout(() => setCopiedUrl(false), 1500);
                          }}
                          className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white/80"
                          title="Copy Guest URL"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                      {copiedUrl && (
                        <div className="text-[10px] text-emerald-300 font-mono-tech">
                          Copied to clipboard!
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleLyricsDrawer}
            title="Lyrics Timeline — Click any line to seek (Shortcut: G)"
            className={`p-2 rounded-lg border transition ${
              lyricsDrawerOpen
                ? 'bg-white text-black border-white'
                : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/75 hover:text-white'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleStudio}
            title="Style Studio FX Tweaker (Shortcut: S)"
            className={`p-2 rounded-lg border transition ${
              studioOpen
                ? 'bg-white text-black border-white'
                : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/75 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleBorderGlow}
            title="Toggle Reactive Mac Border Light (Shortcut: B)"
            className={`p-2 rounded-lg border transition ${
              borderGlowEnabled
                ? 'bg-[#b8ff00] text-black border-[#b8ff00]'
                : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/60 hover:text-white'
            }`}
          >
            <SunMedium className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleDisplayPause}
            title="Pause/resume display (Shortcut: Space)"
            className={`p-2 rounded-lg border transition ${
              displayPaused
                ? 'bg-amber-400 text-black border-amber-300'
                : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/80 hover:text-white'
            }`}
          >
            {displayPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeWindowMode(windowMode === 'floating' ? 'normal' : 'floating')
            }
            title="Floating Mini-Lyrics Pill Window (Shortcut: P)"
            className={`p-2 rounded-lg border transition ${
              windowMode === 'floating'
                ? 'bg-[#b8ff00] text-black border-[#b8ff00]'
                : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/80 hover:text-white'
            }`}
          >
            <PictureInPicture2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeWindowMode(windowMode === 'wallpaper' ? 'normal' : 'wallpaper')
            }
            title="Mac Desktop Wallpaper Mode — runs behind desktop icons (Shortcut: W)"
            className={`p-2 rounded-lg border transition ${
              windowMode === 'wallpaper'
                ? 'bg-[#b8ff00] text-black border-[#b8ff00]'
                : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/80 hover:text-white'
            }`}
          >
            <Monitor className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Toggle Fullscreen (Shortcut: F)"
            className="p-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-white/80 hover:text-white transition"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onDisconnect}
            title={isDemoMode ? 'Exit Demo Mode' : 'Disconnect Spotify'}
            className="p-2 rounded-lg bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-400/40 text-white/75 hover:text-red-200 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
