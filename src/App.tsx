import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Camera } from 'lucide-react';
import { CameraFramingModal } from './components/CameraFramingModal';
import { EventViewerModal } from './components/EventViewerModal';
import { KidSetupPanel } from './components/KidSetupPanel';
import {
  AnalysisOverlay,
  GalleryModal,
  LiveCaptureOverlay,
  Toast,
} from './components/Overlays';
import type { AnalysisStage } from './components/Overlays';
import { ParentSetupPanel } from './components/ParentSetupPanel';
import { WallpaperBackground } from './components/WallpaperBackground';
import { useWebcamMotion } from './hooks/useWebcamMotion';
import {
  DEFAULT_SANTA_FRAMES,
  DEFAULT_SETTINGS,
  LEGACY_STORAGE_KEY,
  SIGHTINGS_KEY,
  STORAGE_KEY,
} from './types';
import type { LiveCaptureRecord, SantaSettings, SightingRecord } from './types';
import { playShutterSound } from './utils/audio';
import { formatShortTimestamp, formatTime12h } from './utils/format';

function loadInitialSettings(): SantaSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SantaSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        santaFrames:
          Array.isArray(parsed.santaFrames) && parsed.santaFrames.length > 0
            ? parsed.santaFrames
            : DEFAULT_SANTA_FRAMES,
      };
    }

    // Carry over basic settings from v1 if present
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const old = JSON.parse(legacy) as Record<string, unknown>;
      return {
        ...DEFAULT_SETTINGS,
        mode: old.mode === 'trap' ? 'trap' : 'live',
        triggerTime: typeof old.triggerTime === 'string' ? old.triggerTime : '01:39',
        armed: typeof old.armed === 'boolean' ? old.armed : true,
        sensitivity: typeof old.sensitivity === 'number' ? old.sensitivity : 65,
        cooldownSeconds: typeof old.cooldownSeconds === 'number' ? old.cooldownSeconds : 5,
        brotherEmail: typeof old.brotherEmail === 'string' ? old.brotherEmail : '',
        autoSend: typeof old.autoSend === 'boolean' ? old.autoSend : true,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { ...DEFAULT_SETTINGS };
}

function loadInitialSightings(): SightingRecord[] {
  try {
    const raw = window.localStorage.getItem(SIGHTINGS_KEY);
    return raw ? (JSON.parse(raw) as SightingRecord[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [settings, setSettings] = useState<SantaSettings>(loadInitialSettings);
  const [sightings, setSightings] = useState<SightingRecord[]>(loadInitialSightings);
  const [liveCaptures, setLiveCaptures] = useState<LiveCaptureRecord[]>([]);

  // Panel & modal visibility
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [isKidOpen, setIsKidOpen] = useState(false);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isFramingOpen, setIsFramingOpen] = useState(false);
  const [inspectedSighting, setInspectedSighting] = useState<SightingRecord | null>(null);

  // Flash & sensor dot states
  const [isFlashActive, setIsFlashActive] = useState(false);
  const [isDotRed, setIsDotRed] = useState(false);

  // Live capture polaroid preview
  const [activeLiveCapture, setActiveLiveCapture] = useState<LiveCaptureRecord | null>(null);

  // Reveal checking overlay
  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>('hidden');
  const [analysisImage, setAnalysisImage] = useState<string>(DEFAULT_SANTA_FRAMES[0].image);
  const [analysisSubtext, setAnalysisSubtext] = useState('');
  const [latestTrapSighting, setLatestTrapSighting] = useState<SightingRecord | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Live clock
  const [now, setNow] = useState(() => new Date());

  // Refs & timers
  const lastTriggeredMinuteRef = useRef<string | null>(null);
  const settingsRef = useRef(settings);
  const toastTimerRef = useRef<number | null>(null);
  const livePreviewTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const dotTimerRef = useRef<number | null>(null);
  const analysisTimersRef = useRef<number[]>([]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const persistSettings = useCallback(
    (next: SantaSettings) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        showToast('Browser storage full — try fewer or smaller photos.');
      }
    },
    [showToast]
  );

  const persistSightings = useCallback((next: SightingRecord[]) => {
    try {
      window.localStorage.setItem(SIGHTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors on secondary log cache
    }
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<SantaSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        persistSettings(next);
        return next;
      });
    },
    [persistSettings]
  );

  const addSighting = useCallback(
    (entry: SightingRecord) => {
      setSightings((prev) => {
        const next = [entry, ...prev].slice(0, 8);
        persistSightings(next);
        return next;
      });
    },
    [persistSightings]
  );

  const deleteSighting = useCallback(
    (id: number) => {
      setSightings((prev) => {
        const next = prev.filter((item) => item.id !== id);
        persistSightings(next);
        return next;
      });
      setInspectedSighting((cur) => (cur?.id === id ? null : cur));
    },
    [persistSightings]
  );

  const clearSightings = useCallback(() => {
    setSightings([]);
    setLatestTrapSighting(null);
    setInspectedSighting(null);
    persistSightings([]);
    showToast('Cleared sightings.');
  }, [persistSightings, showToast]);

  const triggerShutterEffects = useCallback(() => {
    const currentSettings = settingsRef.current;
    if (currentSettings.soundEnabled) {
      playShutterSound();
    }
    setIsDotRed(true);
    if (currentSettings.flashEnabled) {
      setIsFlashActive(true);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => {
        setIsFlashActive(false);
      }, 120);
    }

    if (dotTimerRef.current) window.clearTimeout(dotTimerRef.current);
    dotTimerRef.current = window.setTimeout(() => {
      setIsDotRed(false);
    }, 900);
  }, []);

  const handleLiveCaptureDataUrl = useCallback(
    (dataUrl: string, sourceLabel: string) => {
      const id = Date.now();
      const { dateStr, timeStr } = formatShortTimestamp(new Date(), true);

      triggerShutterEffects();

      const record: LiveCaptureRecord = {
        id,
        image: dataUrl,
        time: `${dateStr} • ${timeStr}`,
        source: sourceLabel,
      };

      setLiveCaptures((prev) => [record, ...prev].slice(0, 12));
      addSighting({
        id,
        time: `${dateStr}, ${timeStr}`,
        confidence: 'LIVE',
        source: sourceLabel,
        image: dataUrl,
        watchZone: settingsRef.current.motionZone,
        isTrapEvent: false,
      });

      setActiveLiveCapture(record);
      if (livePreviewTimerRef.current) window.clearTimeout(livePreviewTimerRef.current);
      livePreviewTimerRef.current = window.setTimeout(() => {
        setActiveLiveCapture(null);
      }, 6500);
    },
    [addSighting, triggerShutterEffects]
  );

  const clearAnalysisTimers = useCallback(() => {
    analysisTimersRef.current.forEach((id) => window.clearTimeout(id));
    analysisTimersRef.current = [];
  }, []);

  const triggerCaptureSequence = useCallback(
    (sourceLabel = 'Overnight Watch') => {
      const currentSettings = settingsRef.current;
      const frames =
        currentSettings.santaFrames.length > 0
          ? currentSettings.santaFrames
          : DEFAULT_SANTA_FRAMES;
      const coverFrame = frames[Math.min(1, frames.length - 1)] ?? frames[0];
      const { dateStr, timeStr } = formatShortTimestamp(new Date(), false);

      setIsSetupOpen(false);
      setIsKidOpen(false);
      setIsFramingOpen(false);
      setIsGalleryOpen(false);
      setInspectedSighting(null);
      setActiveLiveCapture(null);
      clearAnalysisTimers();
      setAnalysisStage('hidden');

      triggerShutterEffects();

      const entry: SightingRecord = {
        id: Date.now(),
        time: `${dateStr}, ${timeStr}`,
        confidence: '99.4%',
        source: sourceLabel,
        image: coverFrame.image,
        frames: frames.map((f) => ({
          id: f.id,
          image: f.image,
          timestamp: f.timestamp,
          label: f.label,
        })),
        watchZone: currentSettings.motionZone,
        isTrapEvent: true,
      };

      setLatestTrapSighting(entry);
      addSighting(entry);
    },
    [addSighting, clearAnalysisTimers, triggerShutterEffects]
  );

  const {
    videoRef,
    motionCanvasRef,
    liveStream,
    isWebcamActive,
    statusMessage: webcamStatusMessage,
    showPreviewWrap,
    motionPct,
    isMotionTriggered,
    cooldownRemaining,
    startWebcam,
    stopWebcam,
    captureFrameDataUrl,
  } = useWebcamMotion({
    sensitivity: settings.sensitivity,
    cooldownSeconds: settings.cooldownSeconds,
    mode: settings.mode,
    motionZone: settings.motionZone,
    pauseAutoCapture: isFramingOpen,
    onMotionCapture: handleLiveCaptureDataUrl,
  });

  const handleToggleWebcam = useCallback(
    async (enabled: boolean) => {
      if (enabled) {
        await startWebcam();
      } else {
        stopWebcam();
      }
    },
    [startWebcam, stopWebcam]
  );

  const handleParentTestCapture = useCallback(() => {
    if (settings.mode === 'live' && isWebcamActive) {
      const dataUrl = captureFrameDataUrl();
      if (dataUrl) {
        handleLiveCaptureDataUrl(dataUrl, 'Test Shot');
        return;
      }
    }
    triggerCaptureSequence('Reveal Preview');
  }, [
    captureFrameDataUrl,
    handleLiveCaptureDataUrl,
    isWebcamActive,
    settings.mode,
    triggerCaptureSequence,
  ]);

  const handleKidTestPhoto = useCallback(() => {
    if (!isWebcamActive) {
      showToast('Flip the Motion Camera switch on first.');
      return;
    }
    const dataUrl = captureFrameDataUrl();
    if (dataUrl) {
      handleLiveCaptureDataUrl(dataUrl, 'Test Shot');
    } else {
      showToast('Camera is warming up — try again in a second.');
    }
  }, [captureFrameDataUrl, handleLiveCaptureDataUrl, isWebcamActive, showToast]);

  // Live clock & scheduled trigger watcher
  useEffect(() => {
    const tick = () => {
      const current = new Date();
      setNow(current);

      const currentSettings = settingsRef.current;
      if (currentSettings.armed && currentSettings.triggerTime) {
        const hhmm = `${String(current.getHours()).padStart(2, '0')}:${String(
          current.getMinutes()
        ).padStart(2, '0')}`;
        if (
          hhmm === currentSettings.triggerTime &&
          lastTriggeredMinuteRef.current !== hhmm
        ) {
          lastTriggeredMinuteRef.current = hhmm;
          triggerCaptureSequence(`Timer (${formatTime12h(currentSettings.triggerTime)})`);
        }
      }
    };

    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [triggerCaptureSequence]);

  // Keyboard shortcuts: 'S' = private setup, 'K' = Santa Cam view, 'Escape' = close overlays
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (e.key === 's' || e.key === 'S') {
        setIsKidOpen(false);
        setIsSetupOpen((prev) => !prev);
      } else if (e.key === 'k' || e.key === 'K') {
        setIsSetupOpen(false);
        setIsKidOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsSetupOpen(false);
        setIsKidOpen(false);
        setIsGalleryOpen(false);
        setIsFramingOpen(false);
        setInspectedSighting(null);
        setActiveLiveCapture(null);
        clearAnalysisTimers();
        setAnalysisStage('hidden');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [clearAnalysisTimers]);

  useEffect(() => {
    return () => {
      clearAnalysisTimers();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (livePreviewTimerRef.current) window.clearTimeout(livePreviewTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (dotTimerRef.current) window.clearTimeout(dotTimerRef.current);
    };
  }, [clearAnalysisTimers]);

  // Latest overnight trap event to surface as a subtle morning-after prompt
  const morningEvent = useMemo(
    () => sightings.find((s) => s.isTrapEvent) ?? null,
    [sightings]
  );

  const hours24 = now.getHours();
  const displayHour = hours24 % 12 || 12;
  const displayMinutes = String(now.getMinutes()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const displayDate = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  const sensorDotClass = isDotRed
    ? 'bg-[#d6453a] shadow-[0_0_10px_#d6453a] w-2.5 h-2.5'
    : isWebcamActive
      ? 'bg-[#3f7d58] pulse-armed w-2 h-2'
      : 'bg-[#f2eee6]/20 w-2 h-2';

  return (
    <div className="relative w-full h-full overflow-hidden wallpaper-noselect">
      {/* Offscreen processing video & canvas (kept non-display:none so browsers actively decode frames) */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        width={160}
        height={90}
        className="fixed -left-[9999px] top-0 w-40 h-[90px] opacity-0 pointer-events-none"
        aria-hidden="true"
      />
      <canvas ref={motionCanvasRef} width={160} height={90} className="hidden" aria-hidden="true" />

      {/* Looping slowed-down Christmas video wallpaper */}
      <WallpaperBackground dimmed={settings.dimNightMode} />

      {/* Quiet top-left watch indicator */}
      <div className="fixed top-5 left-5 z-20 flex items-center gap-2 text-[11px] font-mono-tech uppercase tracking-wider text-[#f2eee6]/65">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            settings.armed ? 'bg-[#3f7d58] pulse-armed' : 'bg-[#e9a84c]/70'
          }`}
        />
        <span className="whitespace-nowrap">
          {settings.armed ? 'Watching tonight' : 'Paused'}
        </span>
      </div>

      {/* Tiny bottom-left camera status dot */}
      <div
        title={isWebcamActive ? 'Camera is on' : 'Camera is off'}
        className={`fixed bottom-4 left-4 z-20 rounded-full transition-all duration-200 pointer-events-none ${sensorDotClass}`}
      />

      {/* Quiet top-right Sightings button */}
      <button
        type="button"
        onClick={() => setIsGalleryOpen(true)}
        title="Sightings"
        aria-label="Open Sightings"
        className="fixed top-5 right-5 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/25 hover:bg-black/45 backdrop-blur-sm border border-white/10 text-[#f2eee6]/75 hover:text-[#f2eee6] transition text-xs cursor-pointer"
      >
        <Camera className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap">Sightings</span>
        {sightings.length > 0 && (
          <span className="font-mono-tech text-[10px] text-[#e9a84c] tabular-nums">
            {sightings.length}
          </span>
        )}
      </button>

      {/* Centerpiece Clock & Morning-After Alert */}
      <main
        className={`relative z-10 flex flex-col items-center justify-center w-full h-full px-6 md:pl-[6%] lg:pl-[8%] text-center transition-opacity duration-500 ${
          settings.dimNightMode ? 'opacity-55' : 'opacity-100'
        }`}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-[#e9a84c]/85 mb-3 font-mono-tech drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] pointer-events-none">
          {displayDate}
        </p>
        <div className="font-serif-festive tabular-nums text-7xl sm:text-8xl md:text-[10rem] font-normal tracking-tight text-[#f2eee6] drop-shadow-[0_6px_32px_rgba(0,0,0,0.65)] leading-none pointer-events-none">
          {displayHour}:{displayMinutes}
          <span className="ml-2 text-lg sm:text-2xl font-mono-tech tracking-widest text-[#f2eee6]/65 align-baseline">
            {ampm}
          </span>
        </div>

        {/* Quiet morning-after trigger card when a Santa burst has been captured */}
        {morningEvent ? (
          <button
            type="button"
            onClick={() => setInspectedSighting(morningEvent)}
            className="mt-9 group flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#0e1311]/78 hover:bg-[#141c19]/92 backdrop-blur-md border border-[#e9a84c]/40 hover:border-[#e9a84c]/75 shadow-xl transition cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-[#d6453a] shrink-0" />
            <span className="text-left">
              <span className="block text-xs sm:text-sm font-medium text-[#f2eee6]">
                Camera caught something at{' '}
                {morningEvent.frames?.[0]?.timestamp
                  ? formatTime12h(morningEvent.frames[0].timestamp)
                  : morningEvent.time}
              </span>
              <span className="block text-[11px] font-mono-tech text-[#e9a84c]/85">
                {morningEvent.frames?.length ?? 1} photos saved · click to inspect
              </span>
            </span>
            <ArrowRight className="w-4 h-4 text-[#e9a84c] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>
        ) : (
          <p className="mt-7 max-w-sm text-xs sm:text-sm text-[#f2eee6]/45 font-serif-festive italic pointer-events-none">
            Leave this open tonight. If anything walks past the cookies, it&apos;ll be waiting here
            in the morning.
          </p>
        )}
      </main>

      {/* Camera Shutter Flash */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-50 bg-[#f7f2e8] pointer-events-none ${
          isFlashActive
            ? 'opacity-95 transition-opacity duration-[20ms] ease-in'
            : 'opacity-0 transition-opacity duration-[90ms] ease-out'
        }`}
      />

      {/* Live Motion Capture Polaroid Preview */}
      <LiveCaptureOverlay
        capture={activeLiveCapture}
        onDismiss={() => {
          if (livePreviewTimerRef.current) window.clearTimeout(livePreviewTimerRef.current);
          setActiveLiveCapture(null);
        }}
      />

      {/* Reveal Checking Overlay */}
      <AnalysisOverlay
        stage={analysisStage}
        previewImage={analysisImage}
        frameCount={latestTrapSighting?.frames?.length ?? settings.santaFrames.length}
        subtext={analysisSubtext}
        onViewSighting={() => {
          setAnalysisStage('hidden');
          if (latestTrapSighting) {
            setInspectedSighting(latestTrapSighting);
          } else {
            setIsGalleryOpen(true);
          }
        }}
        onClose={() => {
          clearAnalysisTimers();
          setAnalysisStage('hidden');
        }}
      />

      {/* Captured Sightings Gallery Modal */}
      <GalleryModal
        isOpen={isGalleryOpen}
        sightings={sightings}
        onClose={() => setIsGalleryOpen(false)}
        onInspectSighting={(s) => {
          setIsGalleryOpen(false);
          setInspectedSighting(s);
        }}
        onDeleteSighting={deleteSighting}
        onClearAll={clearSightings}
      />

      {/* Morning-After Event Viewer & Real Motion Detection Inspector */}
      <EventViewerModal
        sighting={inspectedSighting}
        onClose={() => setInspectedSighting(null)}
        onDeleteEvent={(id) => {
          deleteSighting(id);
          showToast('Deleted capture.');
        }}
      />

      {/* Full-Screen Camera Framing & Watch Box Modal */}
      <CameraFramingModal
        isOpen={isFramingOpen}
        onClose={() => setIsFramingOpen(false)}
        stream={liveStream}
        motionPct={motionPct}
        isMotionTriggered={isMotionTriggered}
        cooldownRemaining={cooldownRemaining}
        sensitivity={settings.sensitivity}
        onChangeSensitivity={(sensitivity) => updateSettings({ sensitivity })}
        motionZone={settings.motionZone}
        onChangeMotionZone={(motionZone) => updateSettings({ motionZone })}
      />

      {/* Private Setup Panel (Shortcut: S only) */}
      <ParentSetupPanel
        isOpen={isSetupOpen}
        onClose={() => setIsSetupOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        liveStream={liveStream}
        isWebcamActive={isWebcamActive}
        showPreviewWrap={showPreviewWrap}
        webcamStatusMessage={webcamStatusMessage}
        motionPct={motionPct}
        isMotionTriggered={isMotionTriggered}
        cooldownRemaining={cooldownRemaining}
        onToggleWebcam={handleToggleWebcam}
        onOpenFraming={() => setIsFramingOpen(true)}
        liveCaptures={liveCaptures}
        onClearLiveCaptures={() => {
          setLiveCaptures([]);
          showToast('Cleared snapshots.');
        }}
        onTestCapture={handleParentTestCapture}
        onClearSightings={clearSightings}
        onShowToast={showToast}
      />

      {/* Brother's Santa Cam Panel (Shortcut: K) */}
      <KidSetupPanel
        isOpen={isKidOpen}
        onClose={() => setIsKidOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        liveStream={liveStream}
        isWebcamActive={isWebcamActive}
        showPreviewWrap={showPreviewWrap}
        webcamStatusMessage={webcamStatusMessage}
        motionPct={motionPct}
        isMotionTriggered={isMotionTriggered}
        cooldownRemaining={cooldownRemaining}
        onToggleWebcam={handleToggleWebcam}
        onOpenFraming={() => setIsFramingOpen(true)}
        liveCaptures={liveCaptures}
        onClearLiveCaptures={() => {
          setLiveCaptures([]);
          showToast('Cleared test photos.');
        }}
        onTestPhoto={handleKidTestPhoto}
        onOpenGallery={() => {
          setIsKidOpen(false);
          setIsGalleryOpen(true);
        }}
      />

      <Toast message={toastMessage} />
    </div>
  );
}
