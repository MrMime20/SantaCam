import { Download, Moon, X } from 'lucide-react';
import type { LiveCaptureRecord, SantaSettings } from '../types';
import { WebcamPreview } from './WebcamPreview';

interface KidSetupPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SantaSettings;
  onUpdateSettings: (partial: Partial<SantaSettings>) => void;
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
  onTestPhoto: () => void;
  onOpenGallery: () => void;
}

export function KidSetupPanel({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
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
  onTestPhoto,
  onOpenGallery,
}: KidSetupPanelProps) {
  const emailLabel =
    settings.autoSend && settings.brotherEmail.trim()
      ? 'Ready'
      : settings.autoSend
        ? 'Add email'
        : 'Off';

  return (
    <aside
      aria-label="Santa Cam"
      className={`fixed top-0 left-0 z-40 h-full w-full max-w-md bg-[#0e1311]/95 backdrop-blur-2xl border-r border-white/10 shadow-2xl transform transition-transform duration-300 ease-out flex flex-col ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-serif-festive text-lg font-medium text-[#f2eee6]">Santa Cam</h2>
            <span className="text-[11px] font-mono-tech text-[#89c49e]">· ready</span>
          </div>
          <p className="text-xs text-[#f2eee6]/55 mt-0.5">
            Set up the camera so we can actually catch him tonight.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Santa Cam"
          className="p-2 rounded-lg hover:bg-white/10 text-[#f2eee6]/50 hover:text-[#f2eee6] transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable controls */}
      <div className="flex-1 overflow-y-auto glass-scroll px-6 py-5 space-y-5">
        {/* Motion Camera */}
        <section className="rounded-xl bg-white/[0.03] border border-[#3f7d58]/35 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-[#f2eee6]">Motion Camera</h3>
              <p className="text-[11px] text-[#f2eee6]/55 mt-0.5">
                Frame the room, then draw a box around the cookies &amp; milk so it only watches
                there.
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
            emptyText="Flip the switch to see the camera, frame the shot, and draw the box around the cookies & milk."
          />

          <div className="pt-1 space-y-2.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#f2eee6]/75">Sensitivity</span>
                <span className="text-[#89c49e] font-mono-tech tabular-nums">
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
                <span className="text-[#89c49e] font-mono-tech tabular-nums">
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

        {/* Test Photos Strip */}
        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-[#f2eee6]">Test Photos</h3>
              <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
                Any test picture you snap shows up right here.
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
                No test photos yet. Wave in front of your box to try it.
              </p>
            ) : (
              liveCaptures.map((c) => (
                <div
                  key={c.id}
                  className="shrink-0 w-28 rounded-lg overflow-hidden bg-black/45 border border-white/10"
                >
                  <img
                    src={c.image}
                    alt={`Photo taken at ${c.time}`}
                    className="w-full h-16 object-cover"
                  />
                  <div className="px-1.5 py-1 flex items-center justify-between gap-1 text-[10px] text-[#f2eee6]/70">
                    <span className="truncate font-mono-tech tabular-nums">
                      {c.time.split(' • ')[1] || c.time}
                    </span>
                    <a
                      href={c.image}
                      download={`santa-cam-${c.id}.jpg`}
                      className="text-[#89c49e] hover:text-[#b2dfc2] transition shrink-0"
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

        {/* Email Alert */}
        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-[#f2eee6]">Email You the Photo</h3>
              <p className="text-[11px] text-[#f2eee6]/50 mt-0.5">
                Put your email here so it sends the picture when it catches him.
              </p>
            </div>
            <span className="text-[11px] font-mono-tech text-[#89c49e]">{emailLabel}</span>
          </div>
          <input
            type="email"
            placeholder="you@example.com"
            value={settings.brotherEmail}
            onChange={(e) => onUpdateSettings({ brotherEmail: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-[#f2eee6] text-sm placeholder:text-[#f2eee6]/25 focus:outline-none focus:border-[#3f7d58]"
          />
          <label className="flex items-center justify-between cursor-pointer pt-0.5">
            <span className="text-xs text-[#f2eee6]/75">Send automatically if it spots him</span>
            <input
              type="checkbox"
              checked={settings.autoSend}
              onChange={(e) => onUpdateSettings({ autoSend: e.target.checked })}
              className="w-4 h-4 accent-[#3f7d58] rounded cursor-pointer"
            />
          </label>
          <p className="text-[10px] text-[#f2eee6]/45">
            It saves a burst of photos and checks which squares moved before sending.
          </p>
        </section>

        {/* Quick test + Dim screen */}
        <section className="rounded-xl bg-[#3f7d58]/12 border border-[#3f7d58]/35 p-4 space-y-2.5">
          <h3 className="text-sm font-medium text-[#c5e5cf]">Test the Flash</h3>
          <p className="text-[11px] text-[#f2eee6]/65">
            Snap one quick shot to make sure the camera and flash work before bed.
          </p>
          <button
            type="button"
            onClick={onTestPhoto}
            className="w-full py-2.5 rounded-lg bg-[#3f7d58] hover:bg-[#4e956b] text-[#f2eee6] font-semibold text-sm transition cursor-pointer"
          >
            Take Test Photo
          </button>
        </section>

        <section className="rounded-xl bg-white/[0.03] border border-white/10 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Moon className="w-4 h-4 text-[#e9a84c]/80 shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-[#f2eee6]">Dim Screen for Bed</h3>
              <p className="text-[11px] text-[#f2eee6]/50">Keeps the room dark while it watches.</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.dimNightMode}
            onChange={(e) => onUpdateSettings({ dimNightMode: e.target.checked })}
            className="w-4 h-4 accent-[#e9a84c] rounded cursor-pointer"
          />
        </section>
      </div>

      {/* Footer */}
      <div className="px-6 py-3 border-t border-white/10 flex items-center justify-between text-[11px] text-[#f2eee6]/45">
        <span>
          Press{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-white/8 text-[#f2eee6]/80 font-mono-tech text-[10px]">
            K
          </kbd>{' '}
          to close
        </span>
        <button
          type="button"
          onClick={onOpenGallery}
          className="text-[#89c49e] hover:text-[#b2dfc2] font-medium transition cursor-pointer"
        >
          See Sightings
        </button>
      </div>
    </aside>
  );
}
