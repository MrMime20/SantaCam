import { Download, Monitor, Moon, RotateCcw, Volume2, X, Zap } from 'lucide-react';
import type { WakeLockState } from '../hooks/useWakeLock';
import type { CaptureMode, LiveCaptureRecord, SantaSettings } from '../types';
import { formatTime12h } from '../utils/format';
import { SantaFramesEditor } from './SantaFramesEditor';
import { WebcamPreview } from './WebcamPreview';

interface ParentSetupPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SantaSettings;
  onUpdateSettings: (partial: Partial<SantaSettings>) => void;
  wakeLockState: WakeLockState;
  liveStream: MediaStream | null;
  isWebcamActive: boolean;
  showPreviewWrap: boolean;
  webcamStatusMessage: string;
  motionPct: number;
  isMotionTriggered: boolean;
  cooldownRemaining: number;
  onToggleWebcam: (enabled: boolean) => void;
  onOpenFraming: () => void;
  liveCaptures: LiveCaptureRecord[];
  onClearLiveCaptures: () => void;
  onTestCapture: () => void;
  onClearSightings: () => void;
  onShowToast: (msg: string) => void;
}

export function ParentSetupPanel({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  wakeLockState,
  liveStream,
  isWebcamActive,
  showPreviewWrap,
  webcamStatusMessage,
  motionPct,
  isMotionTriggered,
  cooldownRemaining,
  onToggleWebcam,
  onOpenFraming,
  liveCaptures,
  onClearLiveCaptures,
  onTestCapture,
  onClearSightings,
  onShowToast,
}: ParentSetupPanelProps) {
  const handleModeChange = (mode: CaptureMode) => {
    onUpdateSettings({ mode });
  };

  const emailStatus =
    settings.autoSend && settings.brotherEmail.trim()
      ? 'Ready'
      : settings.autoSend
        ? 'No email'
        : 'Off';

  return (
    <aside
      aria-label="Setup Panel"
      className={`fixed top-0 right-0 z-40 h-full w-full max-w-md bg-[#0e1311]/95 backdrop-blur-2xl border-l border-white/10 shadow-2xl transform transition-transform duration-300 ease-out flex flex-col ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-serif-festive text-lg font-medium text-[#f2eee6]">Setup</h2>
            <span className="text-[11px] font-mono-tech text-[#e9a84c]/90">· private</span>
          </div>
          <p className="text-xs text-[#f2eee6]/50 mt-0.5">
            Press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/8 text-[#f2eee6]/85 font-mono-tech text-[10px]">
              S
            </kbd>{' '}
            to toggle. His screen is{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/8 text-[#f2eee6]/85 font-mono-tech text-[10px]">
              K
            </kbd>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close setup panel"
          className="p-2 rounded-lg hover:bg-white/10 text-[#f2eee6]/50 hover:text-[#f2eee6] transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Controls */}
      <div className="flex-1 overflow-y-auto glass-scroll px-6 py-5 space-y-5">
        {/* Mode Selector */}
        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-medium text-[#f2eee6]">Mode</h3>
            <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
              Live Camera for letting him test it, Tonight&apos;s Trap for the Santa burst.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-black/35 border border-white/10">
            <button
              type="button"
              onClick={() => handleModeChange('live')}
              className={`py-2 px-2 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                settings.mode === 'live'
                  ? 'bg-[#3f7d58] text-[#f2eee6] shadow-sm'
                  : 'text-[#f2eee6]/60 hover:text-[#f2eee6]'
              }`}
            >
              Live Camera
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('trap')}
              className={`py-2 px-2 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                settings.mode === 'trap'
                  ? 'bg-[#e9a84c] text-[#090d0c] shadow-sm'
                  : 'text-[#f2eee6]/60 hover:text-[#f2eee6]'
              }`}
            >
              Tonight&apos;s Trap
            </button>
          </div>
          <p className="text-[11px] text-[#f2eee6]/60">
            {settings.mode === 'live'
              ? 'Real webcam photos pop up when movement crosses the box.'
              : settings.autoReturnToLive
                ? `At ${formatTime12h(settings.triggerTime)}, fires your ${settings.santaFrames.length}-photo burst and switches back to Live Camera for the morning.`
                : `At ${formatTime12h(settings.triggerTime)}, fires your ${settings.santaFrames.length}-photo burst and leaves the morning alert on screen.`}
          </p>
        </section>

        {/* Santa Burst Sequence (Multiple Photos + Second Timestamps!) */}
        <section className="rounded-xl bg-white/[0.03] border border-[#e9a84c]/25 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-medium text-[#f2e2c2]">Santa Photo Sequence</h3>
            <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
              Upload multiple shots with exact second timestamps. The viewer computes real motion
              maps &amp; red-suit highlights between them.
            </p>
          </div>
          <SantaFramesEditor
            frames={settings.santaFrames}
            triggerTime={settings.triggerTime}
            onChangeFrames={(santaFrames) => onUpdateSettings({ santaFrames })}
            onShowToast={onShowToast}
          />
        </section>

        {/* Timer & Quiet Options */}
        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-medium text-[#f2eee6]">Timer &amp; Night Settings</h3>
            <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
              When to trigger tonight, plus quiet options if he&apos;s a light sleeper.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="time"
              value={settings.triggerTime}
              onChange={(e) => onUpdateSettings({ triggerTime: e.target.value })}
              className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-[#f2eee6] text-sm font-mono-tech focus:outline-none focus:border-[#e9a84c]"
            />
            <label className="flex items-center gap-2 text-xs text-[#f2eee6]/80 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={settings.armed}
                onChange={(e) => onUpdateSettings({ armed: e.target.checked })}
                className="w-4 h-4 accent-[#3f7d58] rounded cursor-pointer"
              />
              <span>On</span>
            </label>
          </div>

          <div className="pt-1 space-y-2 border-t border-white/8">
            <label className="flex items-center justify-between gap-2 text-xs text-[#f2eee6]/75 cursor-pointer">
              <span className="flex items-center gap-2">
                <Volume2 className="w-3.5 h-3.5 text-[#f2eee6]/50" />
                <span>Shutter click sound</span>
              </span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#e9a84c] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-xs text-[#f2eee6]/75 cursor-pointer">
              <span className="flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-[#f2eee6]/50" />
                <span>Screen flash</span>
              </span>
              <input
                type="checkbox"
                checked={settings.flashEnabled}
                onChange={(e) => onUpdateSettings({ flashEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#e9a84c] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-xs text-[#f2eee6]/75 cursor-pointer">
              <span className="flex items-center gap-2">
                <Moon className="w-3.5 h-3.5 text-[#f2eee6]/50" />
                <span>Dim screen for sleeping</span>
              </span>
              <input
                type="checkbox"
                checked={settings.dimNightMode}
                onChange={(e) => onUpdateSettings({ dimNightMode: e.target.checked })}
                className="w-4 h-4 accent-[#e9a84c] rounded cursor-pointer"
              />
            </label>

            <div className="pt-2 border-t border-white/8 space-y-2.5">
              <label className="flex items-start justify-between gap-3 text-xs text-[#f2eee6]/80 cursor-pointer">
                <span className="flex items-start gap-2">
                  <RotateCcw className="w-3.5 h-3.5 text-[#89c49e] mt-0.5 shrink-0" />
                  <span>
                    <span className="block text-[#f2eee6]/90">
                      Auto-return to Live Camera after trigger
                    </span>
                    <span className="block text-[10px] text-[#f2eee6]/45 mt-0.5">
                      After the burst fires, switches back to motion capture so he gets snapped
                      when he runs down in the morning. Keep the camera switch on before bed.
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={settings.autoReturnToLive}
                  onChange={(e) => onUpdateSettings({ autoReturnToLive: e.target.checked })}
                  className="w-4 h-4 mt-0.5 accent-[#3f7d58] rounded cursor-pointer shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-3 text-xs text-[#f2eee6]/80 cursor-pointer">
                <span className="flex items-start gap-2">
                  <Monitor className="w-3.5 h-3.5 text-[#e9a84c]/85 mt-0.5 shrink-0" />
                  <span>
                    <span className="block text-[#f2eee6]/90">Keep screen awake overnight</span>
                    <span className="block text-[10px] text-[#f2eee6]/45 mt-0.5">
                      {!settings.keepScreenAwake
                        ? 'Off — your computer may sleep or lock on its own.'
                        : !wakeLockState.isSupported
                          ? 'Not supported in this browser — turn off display sleep in system settings.'
                          : wakeLockState.isActive
                            ? 'Active — holding the display awake while this tab stays visible.'
                            : 'Waiting for a tap or click on the page to lock awake.'}
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={settings.keepScreenAwake}
                  onChange={(e) => onUpdateSettings({ keepScreenAwake: e.target.checked })}
                  className="w-4 h-4 mt-0.5 accent-[#e9a84c] rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Camera & Watch Box */}
        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-[#f2eee6]">Camera &amp; Watch Box</h3>
              <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
                Same view he sees under K — drag a box around the cookies &amp; milk.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={isWebcamActive}
                onChange={(e) => onToggleWebcam(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5.5 bg-white/15 rounded-full peer peer-checked:bg-[#3f7d58] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#f2eee6] after:rounded-full after:h-[18px] after:w-[18px] after:transition-all peer-checked:after:translate-x-[18px]" />
            </label>
          </div>

          <WebcamPreview
            stream={liveStream}
            show={showPreviewWrap}
            statusMessage={webcamStatusMessage}
            motionPct={motionPct}
            isMotionTriggered={isMotionTriggered}
            cooldownRemaining={cooldownRemaining}
            sensitivity={settings.sensitivity}
            motionZone={settings.motionZone}
            onChangeMotionZone={(motionZone) => onUpdateSettings({ motionZone })}
            onOpenFraming={onOpenFraming}
          />

          <div className="pt-1 space-y-2.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#f2eee6]/75">Sensitivity</span>
                <span className="text-[#e9a84c] font-mono-tech tabular-nums">
                  {settings.sensitivity}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={settings.sensitivity}
                onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#f2eee6]/75">Wait between photos</span>
                <span className="text-[#e9a84c] font-mono-tech tabular-nums">
                  {settings.cooldownSeconds}s
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                value={settings.cooldownSeconds}
                onChange={(e) => onUpdateSettings({ cooldownSeconds: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>
          </div>
        </section>

        {/* Recent Live Snapshots */}
        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-[#f2eee6]">Recent Snapshots</h3>
              <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
                Live photos taken during testing.
              </p>
            </div>
            {liveCaptures.length > 0 && (
              <button
                type="button"
                onClick={onClearLiveCaptures}
                className="text-[11px] text-[#f2eee6]/50 hover:text-[#f08b82] transition cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 glass-scroll">
            {liveCaptures.length === 0 ? (
              <p className="text-[11px] text-[#f2eee6]/35 italic py-2">
                No test shots yet.
              </p>
            ) : (
              liveCaptures.map((c) => (
                <div
                  key={c.id}
                  className="shrink-0 w-28 rounded-lg overflow-hidden bg-black/45 border border-white/10"
                >
                  <img
                    src={c.image}
                    alt={`Live capture at ${c.time}`}
                    className="w-full h-16 object-cover"
                  />
                  <div className="px-1.5 py-1 flex items-center justify-between gap-1 text-[10px] text-[#f2eee6]/70">
                    <span className="truncate font-mono-tech tabular-nums">
                      {c.time.split(' • ')[1] || c.time}
                    </span>
                    <a
                      href={c.image}
                      download={`santa-cam-${c.id}.jpg`}
                      className="text-[#e9a84c] hover:text-[#f5c782] transition shrink-0"
                      title="Save photo"
                    >
                      <Download className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Brother's Email */}
        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-[#f2eee6]">Brother&apos;s Email</h3>
              <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
                Just for show — remember to schedule-send the real email yourself.
              </p>
            </div>
            <span className="text-[11px] font-mono-tech text-[#e9a84c]/85">{emailStatus}</span>
          </div>
          <input
            type="email"
            placeholder="brother@example.com"
            value={settings.brotherEmail}
            onChange={(e) => onUpdateSettings({ brotherEmail: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-[#f2eee6] text-sm placeholder:text-[#f2eee6]/25 focus:outline-none focus:border-[#e9a84c]"
          />
          <label className="flex items-center justify-between cursor-pointer pt-0.5">
            <span className="text-xs text-[#f2eee6]/75">Show &ldquo;lined up for email&rdquo; line</span>
            <input
              type="checkbox"
              checked={settings.autoSend}
              onChange={(e) => onUpdateSettings({ autoSend: e.target.checked })}
              className="w-4 h-4 accent-[#3f7d58] rounded cursor-pointer"
            />
          </label>
        </section>

        {/* Test Reveal */}
        <section className="rounded-xl bg-[#e9a84c]/10 border border-[#e9a84c]/30 p-4 space-y-2.5">
          <h3 className="text-sm font-medium text-[#f5dfba]">Preview the Reveal</h3>
          <p className="text-[11px] text-[#f2eee6]/65">
            {settings.mode === 'live' && isWebcamActive
              ? 'Snaps a real live photo right now.'
              : `Triggers the ${settings.santaFrames.length}-photo Santa sequence and morning-after screen right now.`}
          </p>
          <button
            type="button"
            onClick={onTestCapture}
            className="w-full py-2.5 rounded-lg bg-[#e9a84c] hover:bg-[#f0b765] text-[#090d0c] font-semibold text-sm transition cursor-pointer"
          >
            {settings.mode === 'live' && isWebcamActive ? 'Take Live Shot' : 'Run Reveal Test'}
          </button>
        </section>
      </div>

      {/* Footer */}
      <div className="px-6 py-3 border-t border-white/10 flex items-center justify-between text-[11px] text-[#f2eee6]/45">
        <span>Saved locally</span>
        <button
          type="button"
          onClick={onClearSightings}
          className="hover:text-[#f08b82] transition cursor-pointer"
        >
          Clear Sightings
        </button>
      </div>
    </aside>
  );
}
