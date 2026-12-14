import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { Disc3, Music, Pause, Radio } from 'lucide-react';
import { AudioReactiveEngine } from './audioReactive';
import { selectAutoStyle } from './autoStyle';
import { DEFAULT_PALETTE, extractPaletteFromImage } from './colorPalette';
import { ControlOverlay } from './components/ControlOverlay';
import { EdgeLightBorder } from './components/EdgeLightBorder';
import { EmotionArcBar } from './components/EmotionArcBar';
import { FloatingWidgetView } from './components/FloatingWidgetView';
import { LandingScreen } from './components/LandingScreen';
import { LyricsDrawer } from './components/LyricsDrawer';
import { DEFAULT_STYLE_FX, StyleStudioDrawer } from './components/StyleStudioDrawer';
import { DEMO_TRACKS } from './demoTracks';
import { analyzeSongSections, pickDirectorStyle } from './directorMode';
import type { SongSectionAnalysis } from './directorMode';
import { analyzeEmotionalArc } from './emotionalArc';
import {
  TapAuthorRecorder,
  clearCustomEnhancedLRC,
  formatEnhancedLRC,
  loadCustomEnhancedLRC,
  saveCustomEnhancedLRC,
} from './enhancedLrc';
import { LiveVJRoom } from './liveVjRoom';
import type { VJRoomPayload } from './liveVjRoom';
import { fetchSyncedLyrics, parseEnhancedLRC, parseLRC } from './lyricsProvider';
import { LyricVideoExporter } from './videoExporter';
import type { ExportAspectRatio } from './videoExporter';
import { PlaybackClock } from './playbackSync';
import {
  SessionExpiredError,
  clearSpotifySession,
  fetchArtistGenres,
  fetchAudioFeatures,
  fetchCurrentlyPlaying,
  handleSpotifyCallbackIfPresent,
  hasStoredSession,
  seekSpotifyPlayback,
  setSpotifyPlaying,
  skipSpotifyPlayback,
  startSpotifyLogin,
} from './spotifyAuth';
import { LYRIC_STYLES, getStyleById } from './styles';
import type {
  AudioFeatures,
  ColorPalette,
  ConcreteStyleId,
  PlaybackItemType,
  StyleFxConfig,
  StyleId,
  TimedLyricLine,
  TrackInfo,
} from './types';
import { attachWordTimings, findActiveLineAndWord } from './wordTiming';

const OFFSET_STORAGE_KEY = 'lyric_canvas_offset_ms';
const STYLE_STORAGE_KEY = 'lyric_canvas_style_id';
const BORDER_STORAGE_KEY = 'lyric_canvas_border_glow';
const FX_STORAGE_KEY = 'lyric_canvas_style_fx';
const HISTORY_STORAGE_KEY = 'lyric_canvas_track_history';
const IDLE_TIMEOUT_MS = 3000;
const POLL_INTERVAL_MS = 1000;

function loadStoredHistory(): TrackInfo[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TrackInfo[]).slice(0, 12) : [];
  } catch {
    return [];
  }
}

function loadStoredFx(): StyleFxConfig {
  try {
    const raw = localStorage.getItem(FX_STORAGE_KEY);
    if (!raw) return DEFAULT_STYLE_FX;
    const parsed = JSON.parse(raw) as Partial<StyleFxConfig>;
    return {
      borderIntensity: parsed.borderIntensity ?? DEFAULT_STYLE_FX.borderIntensity,
      fontScale: parsed.fontScale ?? DEFAULT_STYLE_FX.fontScale,
      ambientArtOpacity: parsed.ambientArtOpacity ?? DEFAULT_STYLE_FX.ambientArtOpacity,
      beatRecoil: parsed.beatRecoil ?? DEFAULT_STYLE_FX.beatRecoil,
    };
  } catch {
    return DEFAULT_STYLE_FX;
  }
}

function loadStoredBorderGlow(): boolean {
  const raw = localStorage.getItem(BORDER_STORAGE_KEY);
  return raw === null ? true : raw === 'true';
}

function hasMacBridge(): boolean {
  return Boolean(
    (
      window as unknown as {
        webkit?: {
          messageHandlers?: {
            lyricCanvas?: { postMessage: (msg: unknown) => void };
          };
        };
      }
    ).webkit?.messageHandlers?.lyricCanvas
  );
}

function postMacBridge(payload: Record<string, unknown>): void {
  const handler = (
    window as unknown as {
      webkit?: {
        messageHandlers?: {
          lyricCanvas?: { postMessage: (msg: unknown) => void };
        };
      };
    }
  ).webkit?.messageHandlers?.lyricCanvas;
  handler?.postMessage(payload);
}

function loadStoredOffset(): number {
  const raw = localStorage.getItem(OFFSET_STORAGE_KEY);
  const parsed = raw ? Number(raw) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function loadStoredStyle(): StyleId {
  const raw = localStorage.getItem(STYLE_STORAGE_KEY);
  if (
    raw === 'auto' ||
    raw === 'director' ||
    LYRIC_STYLES.some((s) => s.id === raw)
  ) {
    return raw as StyleId;
  }
  return 'auto';
}

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoIndex, setDemoIndex] = useState(0);
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Playback & Track state
  const [track, setTrack] = useState<TrackInfo | null>(null);
  const [trackHistory, setTrackHistory] = useState<TrackInfo[]>(loadStoredHistory);
  const [isPlaying, setIsPlaying] = useState(false);
  const [itemType, setItemType] = useState<PlaybackItemType>('unknown');
  const [displayPaused, setDisplayPaused] = useState(false);
  const [syncInfo, setSyncInfo] = useState({ rttMs: 0, driftMs: 0, action: 'init' });

  // Lyrics state
  const [lines, setLines] = useState<TimedLyricLine[]>([]);
  const [lyricsStatus, setLyricsStatus] = useState<
    'idle' | 'loading' | 'found' | 'estimated' | 'not_found' | 'error'
  >('idle');
  const [trackFeatures, setTrackFeatures] = useState<AudioFeatures | null>(null);

  // Style & Palette state
  const [selectedStyle, setSelectedStyle] = useState<StyleId>(loadStoredStyle);
  const [autoStyleId, setAutoStyleId] = useState<ConcreteStyleId>('bold-pop');
  const [palette, setPalette] = useState<ColorPalette>(DEFAULT_PALETTE);
  const [lyricOffsetMs, setLyricOffsetMs] = useState<number>(loadStoredOffset);
  const [styleFx, setStyleFx] = useState<StyleFxConfig>(loadStoredFx);

  // Discrete milestone state (updated ONLY when lineIndex or wordIndex changes!)
  const [milestone, setMilestone] = useState({
    lineIndex: -1,
    wordIndex: -1,
    progress: 0,
  });

  // UI Chrome, Drawers, Audio Mic & Idle cursor state
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [windowMode, setWindowMode] = useState<'normal' | 'wallpaper' | 'floating'>('normal');
  const [borderGlowEnabled, setBorderGlowEnabled] = useState<boolean>(loadStoredBorderGlow);
  const [micActive, setMicActive] = useState(false);
  const [lyricsDrawerOpen, setLyricsDrawerOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);

  // Silent Mac Audio Tap, Video Clip Exporter, Tap-to-Author & Live VJ Room
  const isVjGuestParam = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('vj') === '1';
    } catch {
      return false;
    }
  }, []);
  const [sysAudioActive, setSysAudioActive] = useState(false);
  const [recordingAspect, setRecordingAspect] = useState<ExportAspectRatio | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [vjRole, setVjRole] = useState<'idle' | 'host' | 'guest'>(
    isVjGuestParam ? 'guest' : 'idle'
  );
  const [vjLanUrl, setVjLanUrl] = useState('');
  const [tapAuthorActive, setTapAuthorActive] = useState(false);
  const [tapCursor, setTapCursor] = useState<{
    lineIndex: number;
    wordIndex: number;
    done: boolean;
    totalTapped: number;
  } | null>(null);
  const [hasCustomLrc, setHasCustomLrc] = useState(false);

  // Core clock & 60fps GPU MotionValues (updated in rAF without React re-renders)
  const clockRef = useRef<PlaybackClock>(new PlaybackClock(loadStoredOffset()));
  const audioEngineRef = useRef<AudioReactiveEngine>(new AudioReactiveEngine());
  const exporterRef = useRef<LyricVideoExporter>(new LyricVideoExporter());
  const vjRoomRef = useRef<LiveVJRoom>(new LiveVJRoom());
  const tapRecorderRef = useRef<TapAuthorRecorder | null>(null);
  const shockwaveNonceRef = useRef(0);
  const linesRef = useRef<TimedLyricLine[]>([]);
  linesRef.current = lines;
  const trackRef = useRef<TrackInfo | null>(null);
  trackRef.current = track;
  const paletteRef = useRef<ColorPalette>(DEFAULT_PALETTE);
  paletteRef.current = palette;

  const progressMotionValue = useMotionValue(0);
  const wordProgressMotionValue = useMotionValue(0);
  const songProgressMotionValue = useMotionValue(0);
  const audioEnergyMotionValue = useMotionValue(0);
  const bassRecoilScale = useTransform(
    audioEnergyMotionValue,
    [0, 1],
    [1, styleFx.beatRecoil ? 1.032 : 1]
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const lastTrackIdRef = useRef<string | null>(null);
  const demoStartPerfRef = useRef<number>(performance.now());

  // 1. Handle Spotify PKCE callback on initial mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await handleSpotifyCallbackIfPresent();
        if (!active) return;
        if (result.error) {
          setAuthError(result.error);
          setIsAuthenticated(false);
        } else {
          setIsAuthenticated(hasStoredSession());
        }
      } catch (err) {
        if (!active) return;
        setAuthError(
          err instanceof Error ? err.message : 'Failed to complete Spotify sign-in.'
        );
        setIsAuthenticated(false);
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // 2. Idle cursor & overlay hiding (3 seconds)
  const resetIdleTimer = useCallback(() => {
    setControlsVisible(true);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, IDLE_TIMEOUT_MS);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  // Listen for Mac Native System Audio Tap, Clip Export, and Live VJ LAN URL events
  useEffect(() => {
    const onSysAudioSample = (e: Event) => {
      const d = (e as CustomEvent<{ energy: number; bass: number }>).detail;
      if (d && typeof d.energy === 'number') {
        audioEnergyMotionValue.set(Math.min(1, Math.max(d.energy, d.bass ?? 0)));
      }
    };
    const onSysAudioStatus = (e: Event) => {
      const d = (e as CustomEvent<{ active: boolean; error?: string }>).detail;
      if (!d) return;
      setSysAudioActive(d.active);
      setMicActive(d.active);
      if (!d.active) {
        audioEnergyMotionValue.set(0);
      }
      if (d.error) {
        showToast(d.error);
      }
    };
    const onVjLan = (e: Event) => {
      const d = (e as CustomEvent<{ active: boolean; url?: string }>).detail;
      if (d?.url) setVjLanUrl(d.url);
      else if (d && !d.active) setVjLanUrl('');
    };
    const onClipSaved = (e: Event) => {
      const d = (e as CustomEvent<{ filename: string }>).detail;
      if (d?.filename) showToast(`Saved ${d.filename} to Downloads`);
    };
    const onClipError = (e: Event) => {
      const d = (e as CustomEvent<{ error: string }>).detail;
      if (d?.error) showToast(`Export error: ${d.error}`);
    };

    window.addEventListener('lyric-canvas-system-audio', onSysAudioSample);
    window.addEventListener('lyric-canvas-system-audio-status', onSysAudioStatus);
    window.addEventListener('lyric-canvas-vj-lan', onVjLan);
    window.addEventListener('lyric-canvas-clip-saved', onClipSaved);
    window.addEventListener('lyric-canvas-clip-error', onClipError);
    return () => {
      window.removeEventListener('lyric-canvas-system-audio', onSysAudioSample);
      window.removeEventListener('lyric-canvas-system-audio-status', onSysAudioStatus);
      window.removeEventListener('lyric-canvas-vj-lan', onVjLan);
      window.removeEventListener('lyric-canvas-clip-saved', onClipSaved);
      window.removeEventListener('lyric-canvas-clip-error', onClipError);
    };
  }, [audioEnergyMotionValue, showToast]);

  // Live VJ Guest Mode (?vj=1)
  useEffect(() => {
    if (!isVjGuestParam) return;
    let lastShockNonce = 0;
    const room = vjRoomRef.current;
    room.startGuest((payload: VJRoomPayload) => {
      if (payload.track?.id !== lastTrackIdRef.current) {
        lastTrackIdRef.current = payload.track?.id ?? null;
        setTrack(payload.track);
      }
      setLines(payload.lines);
      setLyricsStatus(payload.lines.length > 0 ? 'found' : 'idle');
      setPalette(payload.palette);
      setSelectedStyle(payload.styleId);
      setIsPlaying(payload.isPlaying);
      setItemType(payload.track ? 'track' : 'unknown');
      clockRef.current.ingestPoll({
        track: payload.track,
        isPlaying: payload.isPlaying,
        progressMs: payload.currentTimeMs,
        requestStartPerfMs: performance.now(),
        responsePerfMs: performance.now(),
        itemType: payload.track ? 'track' : 'unknown',
      });
      if (payload.shockwaveNonce > lastShockNonce) {
        lastShockNonce = payload.shockwaveNonce;
        window.dispatchEvent(new CustomEvent('lyric-canvas-shockwave'));
      }
    });
    return () => {
      room.stop();
    };
  }, [isVjGuestParam]);

  useEffect(() => {
    if (!isAuthenticated && !isDemoMode && vjRole !== 'guest') return;
    resetIdleTimer();
    const handleActivity = () => resetIdleTimer();
    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('mousedown', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });

    // Keep iPhone/mobile display awake while actively running stage
    let wakeSentinel: { release: () => Promise<void> } | null = null;
    const requestWake = () => {
      const wl = (navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      }).wakeLock;
      wl?.request('screen')
        .then((s) => {
          wakeSentinel = s;
        })
        .catch(() => {});
    };
    requestWake();

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      void wakeSentinel?.release().catch(() => {});
    };
  }, [isAuthenticated, isDemoMode, vjRole, resetIdleTimer]);

  // 3. Fullscreen tracking & toggle (supports both browser Fullscreen API and Mac app bridge)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onMacFsChange = (e: Event) => {
      const detail = (e as CustomEvent<{ isFullscreen: boolean }>).detail;
      if (detail && typeof detail.isFullscreen === 'boolean') {
        setIsFullscreen(detail.isFullscreen);
      }
    };
    const onMacWindowMode = (e: Event) => {
      const detail = (e as CustomEvent<{ mode: 'normal' | 'wallpaper' | 'floating' }>).detail;
      if (detail?.mode) {
        setWindowMode(detail.mode);
      }
    };
    const onMacSelectStyle = (e: Event) => {
      const detail = (e as CustomEvent<{ styleId: StyleId }>).detail;
      if (detail?.styleId) {
        setSelectedStyle(detail.styleId);
        localStorage.setItem(STYLE_STORAGE_KEY, detail.styleId);
      }
    };
    const onMacNextStyle = () => {
      setSelectedStyle((prev) => {
        const curIdx = LYRIC_STYLES.findIndex((s) => s.id === prev);
        const nextIdx = (curIdx + 1) % LYRIC_STYLES.length;
        const nextId = LYRIC_STYLES[nextIdx].id;
        localStorage.setItem(STYLE_STORAGE_KEY, nextId);
        return nextId;
      });
    };
    const onMacToggleBorder = () => {
      setBorderGlowEnabled((prev) => {
        const next = !prev;
        localStorage.setItem(BORDER_STORAGE_KEY, String(next));
        return next;
      });
    };

    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('lyric-canvas-fullscreen', onMacFsChange);
    window.addEventListener('lyric-canvas-window-mode', onMacWindowMode);
    window.addEventListener('lyric-canvas-select-style', onMacSelectStyle);
    window.addEventListener('lyric-canvas-next-style', onMacNextStyle);
    window.addEventListener('lyric-canvas-toggle-border', onMacToggleBorder);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('lyric-canvas-fullscreen', onMacFsChange);
      window.removeEventListener('lyric-canvas-window-mode', onMacWindowMode);
      window.removeEventListener('lyric-canvas-select-style', onMacSelectStyle);
      window.removeEventListener('lyric-canvas-next-style', onMacNextStyle);
      window.removeEventListener('lyric-canvas-toggle-border', onMacToggleBorder);
    };
  }, []);

  // Keep Mac Menu Bar style checkmarks synced with active style selection
  useEffect(() => {
    postMacBridge({ action: 'styleChanged', styleId: selectedStyle });
  }, [selectedStyle]);

  // Keep page background transparent in Floating Mini-Lyrics Pill mode
  useEffect(() => {
    const bg = windowMode === 'floating' ? 'transparent' : '#070709';
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
  }, [windowMode]);

  const changeWindowMode = useCallback((mode: 'normal' | 'wallpaper' | 'floating') => {
    setWindowMode(mode);
    if (mode !== 'normal') {
      setLyricsDrawerOpen(false);
      setStudioOpen(false);
    }
    postMacBridge({ action: 'setWindowMode', mode });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const macBridge = (
      window as unknown as {
        webkit?: {
          messageHandlers?: {
            lyricCanvas?: { postMessage: (msg: unknown) => void };
          };
        };
      }
    ).webkit?.messageHandlers?.lyricCanvas;

    if (macBridge) {
      macBridge.postMessage({ action: 'toggleFullscreen' });
      return;
    }

    try {
      if (!document.fullscreenElement) {
        const target = stageRef.current ?? document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection if browser restricts non-gesture calls
    }
  }, []);

  const toggleDisplayPause = useCallback(() => {
    setDisplayPaused((prev) => {
      const next = !prev;
      clockRef.current.setDisplayPaused(next);
      return next;
    });
  }, []);

  const handleSelectStyle = useCallback((style: StyleId) => {
    setSelectedStyle(style);
    localStorage.setItem(STYLE_STORAGE_KEY, style);
  }, []);

  const handleNudgeOffset = useCallback((deltaMs: number) => {
    const next = clockRef.current.nudgeLyricOffset(deltaMs);
    setLyricOffsetMs(next);
    localStorage.setItem(OFFSET_STORAGE_KEY, String(next));
  }, []);

  const handleResetOffset = useCallback(() => {
    clockRef.current.setLyricOffsetMs(0);
    setLyricOffsetMs(0);
    localStorage.setItem(OFFSET_STORAGE_KEY, '0');
  }, []);

  const toggleBorderGlow = useCallback(() => {
    setBorderGlowEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(BORDER_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const toggleMic = useCallback(async () => {
    if (hasMacBridge()) {
      postMacBridge({ action: 'toggleSystemAudio' });
      return;
    }
    if (audioEngineRef.current.isActive()) {
      audioEngineRef.current.stop();
      audioEnergyMotionValue.set(0);
      setMicActive(false);
      return;
    }
    try {
      await audioEngineRef.current.start();
      setMicActive(true);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Microphone/Audio permission denied.'
      );
      setMicActive(false);
    }
  }, [audioEnergyMotionValue]);

  const handleUpdateFx = useCallback((next: StyleFxConfig) => {
    setStyleFx(next);
    localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const handleResetFx = useCallback(() => {
    setStyleFx(DEFAULT_STYLE_FX);
    localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(DEFAULT_STYLE_FX));
  }, []);

  const handleTapSync = useCallback(() => {
    const curLines = linesRef.current;
    if (curLines.length === 0) return;
    const rawTime = clockRef.current.getRawTimeMs();
    const curTime = clockRef.current.getCurrentTimeMs();
    const pos = findActiveLineAndWord(curLines, curTime);
    const nextIdx = Math.min(curLines.length - 1, Math.max(0, pos.lineIndex + 1));
    const targetLine = curLines[nextIdx];
    if (!targetLine) return;
    // Shift offset so targetLine starts right now
    const neededOffset = Math.round(targetLine.time - rawTime);
    clockRef.current.setLyricOffsetMs(neededOffset);
    const clamped = clockRef.current.getLyricOffsetMs();
    setLyricOffsetMs(clamped);
    localStorage.setItem(OFFSET_STORAGE_KEY, String(clamped));
  }, []);

  const handleStartRecording = useCallback(
    (aspect: ExportAspectRatio) => {
      setRecordingAspect(aspect);
      showToast(`Recording ${aspect} Lyric Edit clip... Press Stop when done.`);
      exporterRef.current.start(
        aspect,
        {
          getTimeMs: () => clockRef.current.getSnapshot(performance.now()).effectiveTimeMs,
          getLines: () => linesRef.current,
          getTrack: () => trackRef.current,
          getPalette: () => paletteRef.current,
        },
        (filename) => {
          setRecordingAspect(null);
          showToast(`Saved ${filename}`);
        },
        (errMsg) => {
          setRecordingAspect(null);
          showToast(errMsg);
        }
      );
    },
    [showToast]
  );

  const handleStopRecording = useCallback(() => {
    exporterRef.current.stop();
    setRecordingAspect(null);
  }, []);

  const handleToggleVjHost = useCallback(() => {
    if (vjRole === 'guest') return;
    if (vjRole === 'host') {
      vjRoomRef.current.stop();
      setVjRole('idle');
      setVjLanUrl('');
      postMacBridge({ action: 'stopVjLan' });
      showToast('Live VJ Room stopped');
      return;
    }
    vjRoomRef.current.startHost();
    setVjRole('host');
    postMacBridge({ action: 'startVjLan' });
    void fetch('/api/vj/info')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { lanUrl?: string } | null) => {
        if (d?.lanUrl && !d.lanUrl.includes('127.0.0.1')) {
          setVjLanUrl((cur) => cur || d.lanUrl!);
        }
      })
      .catch(() => {});
    showToast('Live VJ Host started — open Guest URL on iPhone Safari');
  }, [vjRole, showToast]);

  const handleStartTapAuthor = useCallback((startLineIndex: number) => {
    if (linesRef.current.length === 0) return;
    const rec = new TapAuthorRecorder(linesRef.current, startLineIndex);
    tapRecorderRef.current = rec;
    setTapAuthorActive(true);
    setTapCursor(rec.getCursor());
    setLyricsDrawerOpen(true);
  }, []);

  const handleTapWord = useCallback(() => {
    const rec = tapRecorderRef.current;
    if (!rec) return;
    const curMs = clockRef.current.getSnapshot(performance.now()).effectiveTimeMs;
    rec.tap(curMs);
    setTapCursor(rec.getCursor());
  }, []);

  const handleSaveTapAuthor = useCallback(() => {
    const rec = tapRecorderRef.current;
    if (!rec) return;
    const built = rec.buildTimedLines();
    const enhanced = formatEnhancedLRC(built);
    const activeTrack = trackRef.current;
    if (activeTrack) {
      saveCustomEnhancedLRC(activeTrack.id, enhanced);
      setHasCustomLrc(true);
    }
    const parsed = parseEnhancedLRC(enhanced);
    setLines(attachWordTimings(parsed, activeTrack?.durationMs));
    setLyricsStatus('found');
    tapRecorderRef.current = null;
    setTapAuthorActive(false);
    setTapCursor(null);
    showToast('Saved Studio Enhanced LRC!');
  }, [showToast]);

  const handleCancelTapAuthor = useCallback(() => {
    tapRecorderRef.current = null;
    setTapAuthorActive(false);
    setTapCursor(null);
  }, []);

  const handleDownloadLrc = useCallback(() => {
    if (linesRef.current.length === 0) return;
    const content = formatEnhancedLRC(linesRef.current);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (trackRef.current?.name ?? 'lyrics')
      .replace(/[^a-z0-9-_]+/gi, '_')
      .toLowerCase();
    a.href = url;
    a.download = `${safeName}.lrc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(`Downloaded ${safeName}.lrc`);
  }, [showToast]);

  const handleClearCustomLrc = useCallback(() => {
    const activeTrack = trackRef.current;
    if (!activeTrack) return;
    clearCustomEnhancedLRC(activeTrack.id);
    setHasCustomLrc(false);
    lastTrackIdRef.current = null;
    showToast('Reverted to LRCLIB lyrics');
  }, [showToast]);

  const handleSeekToTime = useCallback(
    async (timeMs: number) => {
      if (isDemoMode) {
        const bundle = DEMO_TRACKS[demoIndex % DEMO_TRACKS.length];
        const safeMs = Math.max(0, Math.min(bundle.track.durationMs - 500, timeMs));
        demoStartPerfRef.current = performance.now() - safeMs;
        clockRef.current.ingestPoll({
          track: bundle.track,
          isPlaying: true,
          progressMs: safeMs,
          requestStartPerfMs: performance.now(),
          responsePerfMs: performance.now(),
          itemType: 'track',
        });
        return;
      }

      if (track) {
        const ok = await seekSpotifyPlayback(timeMs);
        if (ok) {
          clockRef.current.ingestPoll({
            track,
            isPlaying,
            progressMs: timeMs,
            requestStartPerfMs: performance.now(),
            responsePerfMs: performance.now(),
            itemType: 'track',
          });
        }
      }
    },
    [isDemoMode, demoIndex, track, isPlaying]
  );

  const handleDisconnect = useCallback(() => {
    audioEngineRef.current.stop();
    exporterRef.current.stop();
    vjRoomRef.current.stop();
    setRecordingAspect(null);
    setVjRole('idle');
    setVjLanUrl('');
    postMacBridge({ action: 'stopVjLan' });
    audioEnergyMotionValue.set(0);
    setSysAudioActive(false);
    setMicActive(false);
    postMacBridge({ action: 'edgeOff' });
    postMacBridge({ action: 'lyricUpdate', line: '', track: '', isPlaying: false });
    clearSpotifySession();
    clockRef.current.reset();
    lastTrackIdRef.current = null;
    setIsAuthenticated(false);
    setIsDemoMode(false);
    setTrack(null);
    setLines([]);
    setLyricsStatus('idle');
    setDisplayPaused(false);
    setLyricsDrawerOpen(false);
    setStudioOpen(false);
    setTapAuthorActive(false);
    setTapCursor(null);
    setHasCustomLrc(false);
    setMilestone({ lineIndex: -1, wordIndex: -1, progress: 0 });
  }, [audioEnergyMotionValue]);

  // 4. Keyboard shortcuts (F, Space, 1-6, A/0, [ / ], Y, J, E)
  useEffect(() => {
    if (!isAuthenticated && !isDemoMode && vjRole !== 'guest') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleDisplayPause();
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }

      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        toggleBorderGlow();
        return;
      }

      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleSelectStyle('auto');
        return;
      }

      if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleSelectStyle('director');
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        void toggleMic();
        return;
      }

      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setLyricsDrawerOpen((v) => !v);
        return;
      }

      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setStudioOpen((v) => !v);
        return;
      }

      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        handleTapSync();
        return;
      }

      if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        changeWindowMode(windowMode === 'wallpaper' ? 'normal' : 'wallpaper');
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        changeWindowMode(windowMode === 'floating' ? 'normal' : 'floating');
        return;
      }

      if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        handleSelectStyle('quantum-shatter');
        return;
      }

      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleSelectStyle('kinetic-cylinder');
        return;
      }

      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleSelectStyle('laser-oscilloscope');
        return;
      }

      if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        handleSelectStyle('cd-deck');
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleSelectStyle('cassette-tape');
        return;
      }

      if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        handleSelectStyle('split-flap');
        return;
      }

      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        handleSelectStyle('sharpie-3d');
        return;
      }

      if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        handleSelectStyle('ai-code-art');
        return;
      }

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        handleSelectStyle('rhyme-xray');
        return;
      }

      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        handleSelectStyle('physics-stage');
        return;
      }

      if (e.key === 'u' || e.key === 'U') {
        e.preventDefault();
        handleSelectStyle('concert-jumbotron');
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleSelectStyle('spider-verse');
        return;
      }

      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        shockwaveNonceRef.current += 1;
        window.dispatchEvent(new CustomEvent('lyric-canvas-shockwave'));
        return;
      }

      if ((e.key === 'y' || e.key === 'Y') && tapAuthorActive) {
        e.preventDefault();
        handleTapWord();
        return;
      }

      if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        handleToggleVjHost();
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedStyle((prev) => {
          const curIdx =
            prev === 'auto'
              ? LYRIC_STYLES.findIndex((s) => s.id === autoStyleId)
              : LYRIC_STYLES.findIndex((s) => s.id === prev);
          const safeCur = curIdx >= 0 ? curIdx : 0;
          const step = e.key === 'ArrowRight' ? 1 : -1;
          const nextIdx = (safeCur + step + LYRIC_STYLES.length) % LYRIC_STYLES.length;
          const nextId = LYRIC_STYLES[nextIdx].id;
          localStorage.setItem(STYLE_STORAGE_KEY, nextId);
          return nextId;
        });
        return;
      }

      if (e.key >= '0' && e.key <= '9') {
        const idx = e.key === '0' ? 9 : Number(e.key) - 1;
        const target = LYRIC_STYLES[idx];
        if (target) {
          e.preventDefault();
          handleSelectStyle(target.id);
        }
        return;
      }

      if (e.key === '[') {
        e.preventDefault();
        handleNudgeOffset(-50);
        return;
      }

      if (e.key === ']') {
        e.preventDefault();
        handleNudgeOffset(50);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isAuthenticated,
    isDemoMode,
    vjRole,
    tapAuthorActive,
    autoStyleId,
    windowMode,
    toggleDisplayPause,
    toggleFullscreen,
    changeWindowMode,
    toggleBorderGlow,
    toggleMic,
    handleTapSync,
    handleTapWord,
    handleToggleVjHost,
    handleSelectStyle,
    handleNudgeOffset,
  ]);

  // 5. Track-change side effects (LRCLIB fetch, Palette extraction, Auto-style selection)
  const onTrackChanged = useCallback(
    async (nextTrack: TrackInfo | null, signal: AbortSignal) => {
      if (!nextTrack) {
        setLines([]);
        setLyricsStatus('idle');
        setHasCustomLrc(false);
        setPalette(DEFAULT_PALETTE);
        return;
      }

      setHasCustomLrc(Boolean(loadCustomEnhancedLRC(nextTrack.id)));
      setTapAuthorActive(false);
      setTapCursor(null);
      tapRecorderRef.current = null;

      setMilestone({ lineIndex: -1, wordIndex: -1, progress: 0 });
      progressMotionValue.set(0);
      wordProgressMotionValue.set(0);

      setTrackHistory((prev) => {
        const next = [nextTrack, ...prev.filter((t) => t.id !== nextTrack.id)].slice(0, 12);
        try {
          localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota warnings
        }
        return next;
      });

      // Extract album art palette
      void extractPaletteFromImage(nextTrack.albumArtUrl).then((pal) => {
        if (!signal.aborted) setPalette(pal);
      });

      if (isDemoMode) {
        const bundle = DEMO_TRACKS.find((b) => b.track.id === nextTrack.id);
        if (bundle) {
          const customRaw = loadCustomEnhancedLRC(nextTrack.id);
          const parsed = customRaw ? parseEnhancedLRC(customRaw) : parseLRC(bundle.lrc);
          setLines(attachWordTimings(parsed, bundle.track.durationMs));
          setLyricsStatus('found');
          setTrackFeatures(bundle.features);
          setAutoStyleId(selectAutoStyle(bundle.track, bundle.features));
          return;
        }
      }

      setLyricsStatus('loading');
      setLines([]);
      setTrackFeatures(null);

      // Fetch LRCLIB lyrics + optional Spotify audio features / artist genres in parallel
      const lyricsPromise = fetchSyncedLyrics(nextTrack, signal);
      const featuresPromise = fetchAudioFeatures(nextTrack.id, signal);
      const genresPromise = nextTrack.artistIds[0]
        ? fetchArtistGenres(nextTrack.artistIds[0], signal)
        : Promise.resolve<string[]>([]);

      const [lyricsResult, features, genres] = await Promise.all([
        lyricsPromise,
        featuresPromise,
        genresPromise,
      ]);

      if (signal.aborted) return;

      setTrackFeatures(features);
      setAutoStyleId(selectAutoStyle(nextTrack, features, genres));

      if (lyricsResult.status === 'found') {
        setLines(lyricsResult.lines);
        setLyricsStatus('found');
      } else if (lyricsResult.status === 'estimated') {
        setLines(lyricsResult.lines);
        setLyricsStatus('estimated');
      } else if (lyricsResult.status === 'not_found') {
        setLines([]);
        setLyricsStatus('not_found');
      } else {
        setLines([]);
        setLyricsStatus('error');
      }
    },
    [isDemoMode, progressMotionValue, wordProgressMotionValue]
  );

  // 6. Spotify 1-second Polling (or Demo Mode synthetic 1-second Polling)
  useEffect(() => {
    if (vjRole === 'guest' || (!isAuthenticated && !isDemoMode)) return;

    const trackAbortRef = { current: new AbortController() };
    let pollInFlight = false;
    let disposed = false;

    const runPoll = async () => {
      if (disposed || pollInFlight) return;
      pollInFlight = true;

      try {
        if (isDemoMode) {
          const bundle = DEMO_TRACKS[demoIndex % DEMO_TRACKS.length];
          const now = performance.now();
          const elapsed = (now - demoStartPerfRef.current) % bundle.track.durationMs;
          const metrics = clockRef.current.ingestPoll({
            track: bundle.track,
            isPlaying: true,
            progressMs: elapsed,
            requestStartPerfMs: now - 14,
            responsePerfMs: now,
            itemType: 'track',
          });

          setSyncInfo({
            rttMs: metrics.rttMs,
            driftMs: metrics.driftMs,
            action: metrics.syncAction,
          });
          setIsPlaying(true);
          setItemType('track');

          if (lastTrackIdRef.current !== bundle.track.id) {
            lastTrackIdRef.current = bundle.track.id;
            trackAbortRef.current.abort();
            trackAbortRef.current = new AbortController();
            setTrack(bundle.track);
            void onTrackChanged(bundle.track, trackAbortRef.current.signal);
          }
          return;
        }

        const sample = await fetchCurrentlyPlaying();
        if (disposed) return;

        const metrics = clockRef.current.ingestPoll(sample);
        setSyncInfo({
          rttMs: metrics.rttMs,
          driftMs: metrics.driftMs,
          action: metrics.syncAction,
        });
        setIsPlaying(sample.isPlaying);
        setItemType(sample.itemType);

        const nextId = sample.track?.id ?? null;
        if (nextId !== lastTrackIdRef.current) {
          lastTrackIdRef.current = nextId;
          trackAbortRef.current.abort();
          trackAbortRef.current = new AbortController();
          setTrack(sample.track);
          void onTrackChanged(sample.track, trackAbortRef.current.signal);
        }
      } catch (err) {
        if (err instanceof SessionExpiredError) {
          clearSpotifySession();
          setIsAuthenticated(false);
          setAuthError(err.message);
        }
      } finally {
        pollInFlight = false;
      }
    };

    void runPoll();
    const intervalId = window.setInterval(() => {
      void runPoll();
    }, POLL_INTERVAL_MS);

    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      trackAbortRef.current.abort();
    };
  }, [isAuthenticated, isDemoMode, vjRole, demoIndex, onTrackChanged]);

  // Live VJ Host Broadcaster (syncs track, lyrics, style, palette, shockwaves)
  useEffect(() => {
    if (vjRole !== 'host') return;
    const publishNow = () => {
      vjRoomRef.current.publish({
        track,
        lines,
        currentTimeMs: clockRef.current.getSnapshot(performance.now()).effectiveTimeMs,
        isPlaying,
        styleId: selectedStyle,
        palette,
        shockwaveNonce: shockwaveNonceRef.current,
        sentAtPerfMs: performance.now(),
      });
    };
    publishNow();
    const id = window.setInterval(publishNow, 450);
    return () => window.clearInterval(id);
  }, [vjRole, track, lines, isPlaying, selectedStyle, palette]);

  // 7. 60fps requestAnimationFrame Loop (Zero React re-renders per frame!)
  useEffect(() => {
    if (!isAuthenticated && !isDemoMode && vjRole !== 'guest') return;

    let rafId = 0;
    let prevLineIdx = -999;
    let prevWordIdx = -999;

    const tick = (nowPerf: number) => {
      const snap = clockRef.current.getSnapshot(nowPerf);
      const currentTimeMs = snap.effectiveTimeMs;
      const currentLines = linesRef.current;

      const songProg =
        snap.durationMs > 0
          ? Math.max(0, Math.min(1, snap.rawTimeMs / snap.durationMs))
          : 0;
      songProgressMotionValue.set(songProg);

      if (audioEngineRef.current.isActive()) {
        const audio = audioEngineRef.current.sample();
        audioEnergyMotionValue.set(audio.energy);
      }

      if (currentLines.length > 0) {
        const pos = findActiveLineAndWord(currentLines, currentTimeMs);
        progressMotionValue.set(pos.lineProgress);
        wordProgressMotionValue.set(pos.wordProgress);

        if (pos.lineIndex !== prevLineIdx || pos.wordIndex !== prevWordIdx) {
          prevLineIdx = pos.lineIndex;
          prevWordIdx = pos.wordIndex;
          setMilestone({
            lineIndex: pos.lineIndex,
            wordIndex: pos.wordIndex,
            progress: pos.lineProgress,
          });
        }
      } else {
        progressMotionValue.set(0);
        wordProgressMotionValue.set(0);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isAuthenticated,
    isDemoMode,
    vjRole,
    progressMotionValue,
    wordProgressMotionValue,
    songProgressMotionValue,
    audioEnergyMotionValue,
  ]);

  const handleConnectSpotify = async () => {
    setAuthError(null);
    setIsConnecting(true);
    try {
      await startSpotifyLogin();
    } catch (err) {
      setIsConnecting(false);
      setAuthError(err instanceof Error ? err.message : 'Unable to start Spotify login.');
    }
  };

  const handleStartDemo = () => {
    setAuthError(null);
    demoStartPerfRef.current = performance.now();
    lastTrackIdRef.current = null;
    clockRef.current.reset();
    setDemoIndex(0);
    setIsDemoMode(true);
  };

  const handleNextDemoTrack = () => {
    demoStartPerfRef.current = performance.now();
    setDemoIndex((prev) => (prev + 1) % DEMO_TRACKS.length);
  };

  const handlePrevDemoTrack = () => {
    demoStartPerfRef.current = performance.now();
    setDemoIndex((prev) => (prev - 1 + DEMO_TRACKS.length) % DEMO_TRACKS.length);
  };

  const directorAnalysis: SongSectionAnalysis = useMemo(
    () => analyzeSongSections(lines, trackFeatures),
    [lines, trackFeatures]
  );

  const emotionalArc = useMemo(() => analyzeEmotionalArc(lines), [lines]);
  const lineIdx = milestone.lineIndex;
  const activeEmotionPoint =
    lineIdx >= 0 && lineIdx < emotionalArc.length ? emotionalArc[lineIdx] : null;
  const activeConcreteStyleId: ConcreteStyleId =
    selectedStyle === 'director'
      ? pickDirectorStyle(lineIdx, directorAnalysis, autoStyleId)
      : selectedStyle === 'auto'
        ? autoStyleId
        : selectedStyle;

  const activeStyle = useMemo(
    () => getStyleById(activeConcreteStyleId),
    [activeConcreteStyleId]
  );

  const currentLine = lineIdx >= 0 && lineIdx < lines.length ? lines[lineIdx] : null;
  const prevLine = lineIdx > 0 ? lines[lineIdx - 1] : null;
  const nextLine = lineIdx >= 0 && lineIdx + 1 < lines.length ? lines[lineIdx + 1] : null;

  const activeWordObj =
    currentLine &&
    milestone.wordIndex >= 0 &&
    milestone.wordIndex < currentLine.words.length
      ? currentLine.words[milestone.wordIndex]
      : null;

  // Expressive intensity boost from lyric punctuation / emphasis / word weight
  const intensityBoost = activeWordObj
    ? /[!?]/.test(activeWordObj.text) || activeWordObj.cleanText.length >= 8
      ? 1.35
      : 1.0
    : 0.9;

  // Sync discrete lyric pulses + album palette to macOS physical screen-edge glow window
  useEffect(() => {
    if ((!isAuthenticated && !isDemoMode && vjRole !== 'guest') || !borderGlowEnabled) {
      postMacBridge({ action: 'edgeOff' });
      return;
    }
    if (!isPlaying || displayPaused || !track) {
      postMacBridge({
        action: 'edgePulse',
        enabled: true,
        isPlaying: false,
        primary: activeEmotionPoint?.color ?? palette.vibrant,
        secondary: palette.accent,
        topLeft: palette.quadrants?.topLeft,
        topRight: palette.quadrants?.topRight,
        bottomRight: palette.quadrants?.bottomRight,
        bottomLeft: palette.quadrants?.bottomLeft,
        durationMs: 600,
        intensity: 0.22,
      });
      return;
    }

    const durationMs = activeWordObj
      ? Math.max(180, activeWordObj.endTimeMs - activeWordObj.startTimeMs)
      : 450;
    const emotionBoost = 0.85 + (activeEmotionPoint?.intensity ?? 0.4) * 0.45;

    postMacBridge({
      action: 'edgePulse',
      enabled: true,
      isPlaying: true,
      primary: activeEmotionPoint?.color ?? palette.vibrant,
      secondary: palette.accent,
      topLeft: palette.quadrants?.topLeft,
      topRight: palette.quadrants?.topRight,
      bottomRight: palette.quadrants?.bottomRight,
      bottomLeft: palette.quadrants?.bottomLeft,
      durationMs,
      intensity: intensityBoost * styleFx.borderIntensity * emotionBoost,
    });
  }, [
    isAuthenticated,
    isDemoMode,
    vjRole,
    borderGlowEnabled,
    isPlaying,
    displayPaused,
    track,
    palette.vibrant,
    palette.accent,
    palette.quadrants,
    activeEmotionPoint,
    milestone.lineIndex,
    milestone.wordIndex,
    activeWordObj,
    intensityBoost,
    styleFx.borderIntensity,
  ]);

  // Sync live lyric line to macOS Menu Bar Ticker + Play-to-Wake
  useEffect(() => {
    if (!isAuthenticated && !isDemoMode && vjRole !== 'guest') {
      postMacBridge({ action: 'lyricUpdate', line: '', track: '', isPlaying: false });
      return;
    }
    const trackLabel = track ? `${track.name} — ${track.artists[0] ?? ''}` : '';
    postMacBridge({
      action: 'lyricUpdate',
      line: currentLine?.text ?? '',
      track: trackLabel,
      isPlaying: isPlaying && !displayPaused,
    });
  }, [isAuthenticated, isDemoMode, vjRole, track, currentLine?.text, isPlaying, displayPaused]);

  if (!authReady) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#070709] text-white/60 font-mono-tech text-xs uppercase tracking-widest">
        Initializing Lyric Canvas...
      </div>
    );
  }

  if (!isAuthenticated && !isDemoMode && vjRole !== 'guest') {
    return (
      <LandingScreen
        onConnectSpotify={() => void handleConnectSpotify()}
        onStartDemo={handleStartDemo}
        errorMessage={authError}
        isConnecting={isConnecting}
      />
    );
  }

  const renderFallbackState = () => {
    if (itemType === 'ad') {
      return (
        <StageStatusCard
          icon={<Radio className="w-8 h-8 text-[#b8ff00]" />}
          title="Ad Break"
          subtitle="Spotify is playing an advertisement. Lyrics will resume automatically when music returns."
          palette={palette}
        />
      );
    }

    if (itemType === 'episode') {
      return (
        <StageStatusCard
          icon={<Radio className="w-8 h-8 text-[#b8ff00]" />}
          title="Podcast / Episode Playing"
          subtitle="Lyric Canvas displays synced lyrics for music tracks."
          palette={palette}
        />
      );
    }

    if (!track) {
      return (
        <StageStatusCard
          icon={<Disc3 className="w-8 h-8 text-[#b8ff00] animate-spin" />}
          title="Nothing Playing on Spotify"
          subtitle="Start any song on your Spotify app to light up the stage."
          palette={palette}
        />
      );
    }

    if (lyricsStatus === 'loading') {
      return (
        <StageStatusCard
          icon={<Music className="w-8 h-8 text-[#b8ff00] animate-pulse" />}
          title={track.name}
          subtitle={`Fetching synced lyrics for ${track.artists.join(', ')}...`}
          albumArtUrl={track.albumArtUrl}
          palette={palette}
        />
      );
    }

    if (lyricsStatus === 'not_found' || lyricsStatus === 'error') {
      return (
        <StageStatusCard
          icon={<Music className="w-8 h-8 text-white/50" />}
          title="No synced lyrics found"
          subtitle={`${track.name} — ${track.artists.join(', ')}`}
          albumArtUrl={track.albumArtUrl}
          palette={palette}
        />
      );
    }

    return null;
  };

  const fallback = renderFallbackState();

  if (windowMode === 'floating') {
    return (
      <div className="w-full h-full bg-transparent overflow-hidden">
        <FloatingWidgetView
          track={track}
          currentLine={currentLine}
          nextLine={nextLine}
          activeWordIndex={milestone.wordIndex}
          progressMotionValue={progressMotionValue}
          palette={palette}
          isPlaying={isPlaying}
          displayPaused={displayPaused}
          isDemoMode={isDemoMode}
          onTogglePlay={() => void setSpotifyPlaying(!isPlaying)}
          onSwitchToNormal={() => changeWindowMode('normal')}
          onSwitchToWallpaper={() => changeWindowMode('wallpaper')}
        />
      </div>
    );
  }

  const isWallpaper = windowMode === 'wallpaper';

  return (
    <div
      ref={stageRef}
      className={`relative w-full h-full overflow-hidden bg-black ${
        !isWallpaper && (controlsVisible || lyricsDrawerOpen || studioOpen)
          ? 'cursor-default'
          : 'cursor-none'
      }`}
    >
      {/* Main Kinetic Stage (with Font Scale + Optional Bass Recoil) */}
      <motion.div
        style={{ scale: bassRecoilScale }}
        className="gpu-layer w-full h-full"
      >
        <div
          className="w-full h-full transition-transform duration-200"
          style={{
            transform:
              styleFx.fontScale !== 1 ? `scale(${styleFx.fontScale})` : undefined,
          }}
        >
          {fallback ??
            activeStyle.render({
              currentLine,
              prevLine,
              nextLine,
              allLines: lines,
              currentLineIndex: lineIdx,
              activeWordIndex: milestone.wordIndex,
              progress: milestone.progress,
              progressMotionValue,
              wordProgressMotionValue,
              songProgressMotionValue,
              audioEnergyMotionValue,
              palette,
              isAutoMode:
                selectedStyle === 'auto' || selectedStyle === 'director',
              track,
              trackHistory,
              audioFeatures: trackFeatures,
              songSection:
                lineIdx >= 0 && lineIdx < directorAnalysis.sections.length
                  ? directorAnalysis.sections[lineIdx]
                  : 'verse',
              emotionPoint: activeEmotionPoint,
              isPlaying,
            })}
        </div>
      </motion.div>

      {/* Album Art Ambient Blur Layer (when >0% in Style Studio FX) */}
      {track?.albumArtUrl && styleFx.ambientArtOpacity > 0 && !fallback && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-10 overflow-hidden mix-blend-screen"
          style={{ opacity: styleFx.ambientArtOpacity }}
        >
          <img
            src={track.albumArtUrl}
            alt=""
            className="w-full h-full object-cover scale-125 blur-3xl"
          />
        </div>
      )}

      {/* 60fps Reactive Stage Border Light */}
      <EdgeLightBorder
        enabled={borderGlowEnabled}
        wordProgressMotionValue={wordProgressMotionValue}
        progressMotionValue={progressMotionValue}
        audioEnergyMotionValue={audioEnergyMotionValue}
        palette={palette}
        isPlaying={isPlaying && !displayPaused}
        intensityBoost={intensityBoost}
        userIntensity={styleFx.borderIntensity}
      />

      {/* Display Paused Badge */}
      {displayPaused && (
        <div className="fixed top-6 right-6 z-40 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400 text-black font-mono-tech text-xs font-bold uppercase tracking-wider shadow-lg">
          <Pause className="w-3.5 h-3.5 fill-current" />
          Display Paused (Space)
        </div>
      )}

      {/* Live VJ Guest Indicator */}
      {vjRole === 'guest' && (
        <div className="fixed top-6 left-6 z-40 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-fuchsia-400/90 text-black font-mono-tech text-[11px] font-bold uppercase tracking-wider shadow-lg">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          Live VJ Guest Stage
        </div>
      )}

      {/* Action / Save Toast */}
      {toastMsg && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900/95 backdrop-blur-xl border border-white/15 text-xs font-mono-tech text-[#b8ff00] shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* Song Emotion Map */}
      {!isWallpaper && !fallback && emotionalArc.length > 0 && (
        <EmotionArcBar
          arc={emotionalArc}
          lines={lines}
          currentLineIndex={lineIdx}
          visible={controlsVisible || lyricsDrawerOpen || studioOpen}
          onSeekToMs={(ms) => void handleSeekToTime(ms)}
        />
      )}

      {/* Interactive Drawers (hidden in Wallpaper mode) */}
      {!isWallpaper && (
        <>
          <LyricsDrawer
            open={lyricsDrawerOpen}
            onClose={() => setLyricsDrawerOpen(false)}
            lines={lines}
            currentLineIndex={lineIdx}
            isEstimated={lyricsStatus === 'estimated'}
            onSeekToLine={(ms) => void handleSeekToTime(ms)}
            accentColor={palette.vibrant}
            tapAuthorActive={tapAuthorActive}
            tapCursor={tapCursor}
            hasCustomLrc={hasCustomLrc}
            onStartTapAuthor={handleStartTapAuthor}
            onTapWord={handleTapWord}
            onSaveTapAuthor={handleSaveTapAuthor}
            onCancelTapAuthor={handleCancelTapAuthor}
            onDownloadLrc={handleDownloadLrc}
            onClearCustomLrc={handleClearCustomLrc}
          />

          <StyleStudioDrawer
            open={studioOpen}
            onClose={() => setStudioOpen(false)}
            config={styleFx}
            onChange={handleUpdateFx}
            onReset={handleResetFx}
          />

          {/* Hidden-on-idle Controls */}
          <ControlOverlay
            visible={controlsVisible || lyricsDrawerOpen || studioOpen}
            track={track}
            selectedStyle={selectedStyle}
            activeConcreteStyle={activeConcreteStyleId}
            onSelectStyle={handleSelectStyle}
            lyricOffsetMs={lyricOffsetMs}
            onNudgeOffset={handleNudgeOffset}
            onResetOffset={handleResetOffset}
            displayPaused={displayPaused}
            onToggleDisplayPause={toggleDisplayPause}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            windowMode={windowMode}
            onChangeWindowMode={changeWindowMode}
            borderGlowEnabled={borderGlowEnabled}
            onToggleBorderGlow={toggleBorderGlow}
            micActive={micActive}
            onToggleMic={() => void toggleMic()}
            lyricsDrawerOpen={lyricsDrawerOpen}
            onToggleLyricsDrawer={() => setLyricsDrawerOpen((v) => !v)}
            studioOpen={studioOpen}
            onToggleStudio={() => setStudioOpen((v) => !v)}
            recordingAspect={recordingAspect}
            onStartRecording={handleStartRecording}
            onStopRecording={handleStopRecording}
            vjRole={vjRole}
            vjLanUrl={vjLanUrl}
            onToggleVjHost={handleToggleVjHost}
            sysAudioActive={sysAudioActive}
            isEstimatedLyrics={lyricsStatus === 'estimated'}
            isPlaying={isPlaying}
            isDemoMode={isDemoMode}
            onPrevTrack={() =>
              isDemoMode ? handlePrevDemoTrack() : void skipSpotifyPlayback('previous')
            }
            onNextTrack={() =>
              isDemoMode ? handleNextDemoTrack() : void skipSpotifyPlayback('next')
            }
            onToggleTrackPlay={() => void setSpotifyPlaying(!isPlaying)}
            onDisconnect={handleDisconnect}
            syncInfo={syncInfo}
          />
        </>
      )}
    </div>
  );
}

function StageStatusCard({
  icon,
  title,
  subtitle,
  albumArtUrl,
  palette,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  albumArtUrl?: string | null;
  palette: ColorPalette;
}) {
  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center px-8 text-center transition-colors duration-700"
      style={{
        backgroundColor: palette.background,
        color: palette.foreground,
      }}
    >
      {albumArtUrl ? (
        <img
          src={albumArtUrl}
          alt={title}
          className="w-32 h-32 md:w-44 md:h-44 rounded-2xl object-cover shadow-2xl mb-7 border border-white/15"
        />
      ) : (
        <div className="w-20 h-20 rounded-2xl bg-white/10 flex items-center justify-center mb-6 border border-white/10">
          {icon}
        </div>
      )}
      <h2 className="font-display-sans font-extrabold text-3xl md:text-5xl tracking-tight mb-3 max-w-3xl">
        {title}
      </h2>
      <p className="text-base md:text-xl opacity-65 max-w-xl">{subtitle}</p>
    </div>
  );
}

export default App;
