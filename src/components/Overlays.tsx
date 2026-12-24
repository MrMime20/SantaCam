import { useMemo } from 'react';
import { Download, Eye, Trash2, X } from 'lucide-react';
import type { LiveCaptureRecord, SightingRecord } from '../types';
import { groupSightingsForGallery } from '../utils/grouping';

export type AnalysisStage = 'hidden' | 'scanning' | 'matching' | 'confirmed';

interface LiveCaptureOverlayProps {
  capture: LiveCaptureRecord | null;
  onDismiss: () => void;
}

export function LiveCaptureOverlay({ capture, onDismiss }: LiveCaptureOverlayProps) {
  if (!capture) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060807]/75 backdrop-blur-md p-4"
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-label="Photo just snapped"
    >
      <div
        className="relative w-full max-w-md rounded-xl bg-[#f2eee6] text-[#151713] p-3.5 pb-4 shadow-[0_24px_80px_rgba(0,0,0,0.65)] transition-transform"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative w-full aspect-video bg-[#0b0e0d] rounded-md overflow-hidden">
          <img
            src={capture.image}
            alt="Live webcam snapshot"
            className="w-full h-full object-cover"
          />
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 text-[#e9a84c] text-[10px] font-mono-tech uppercase tracking-wider">
            Motion Caught
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-serif-festive text-base font-medium text-[#151713] leading-tight">
              Just Snapped
            </p>
            <p className="text-[11px] text-[#555046] mt-0.5 font-mono-tech tabular-nums truncate">
              {capture.time} · {capture.source}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={capture.image}
              download={`santa-cam-${capture.id}.jpg`}
              className="px-3 py-1.5 rounded-md bg-[#151713] hover:bg-[#272b25] text-[#f2eee6] text-xs font-medium transition cursor-pointer whitespace-nowrap"
            >
              Save
            </a>
            <button
              type="button"
              onClick={onDismiss}
              className="px-3 py-1.5 rounded-md bg-[#dfd8ca] hover:bg-[#d2c9b8] text-[#151713] text-xs font-medium transition cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AnalysisOverlayProps {
  stage: AnalysisStage;
  previewImage: string;
  frameCount: number;
  subtext: string;
  onViewSighting: () => void;
  onClose: () => void;
}

export function AnalysisOverlay({
  stage,
  previewImage,
  frameCount,
  subtext,
  onViewSighting,
  onClose,
}: AnalysisOverlayProps) {
  if (stage === 'hidden') return null;

  const isConfirmed = stage === 'confirmed';
  const progressPct = stage === 'scanning' ? 30 : stage === 'matching' ? 78 : 100;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060807]/90 backdrop-blur-lg p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Checking photo"
    >
      <div className="relative w-full max-w-lg rounded-2xl overflow-hidden border border-white/15 bg-[#0e1311] shadow-2xl">
        <div className="relative w-full aspect-video bg-black overflow-hidden">
          <img
            src={previewImage}
            alt="Captured frame"
            className="w-full h-full object-cover opacity-85"
          />

          {!isConfirmed && (
            <div className="scanner-beam-container">
              <div className="scanner-beam" />
            </div>
          )}

          {/* Subtle corner brackets */}
          <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-[#e9a84c] pointer-events-none" />
          <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-[#e9a84c] pointer-events-none" />
          <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-[#e9a84c] pointer-events-none" />
          <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-[#e9a84c] pointer-events-none" />

          <div
            className={`absolute top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded text-[10px] font-mono-tech uppercase tracking-wider whitespace-nowrap ${
              isConfirmed
                ? 'bg-[#e9a84c] text-[#090d0c] font-semibold'
                : 'bg-[#d6453a] text-[#f2eee6]'
            }`}
          >
            {isConfirmed
              ? `${frameCount} ${frameCount === 1 ? 'photo' : 'photos'} saved`
              : 'Movement detected'}
          </div>
        </div>

        <div className="p-6 text-center">
          <h2 className="font-serif-festive text-xl sm:text-2xl text-[#f2eee6]">
            {isConfirmed ? 'Camera caught something.' : 'Hold on — checking frames...'}
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#f2eee6]/65">{subtext}</p>

          <div className="mt-4 w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#e9a84c] transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {isConfirmed && (
            <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onViewSighting}
                className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#e9a84c] hover:bg-[#f0b765] text-[#090d0c] font-semibold text-sm transition cursor-pointer whitespace-nowrap"
              >
                Inspect Capture
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#f2eee6] text-sm transition cursor-pointer whitespace-nowrap"
              >
                Back to Clock
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface GalleryModalProps {
  isOpen: boolean;
  sightings: SightingRecord[];
  onClose: () => void;
  onInspectSighting: (sighting: SightingRecord) => void;
  onDeleteSighting: (id: number) => void;
  onClearAll: () => void;
}

export function GalleryModal({
  isOpen,
  sightings,
  onClose,
  onInspectSighting,
  onDeleteSighting,
  onClearAll,
}: GalleryModalProps) {
  const grouped = useMemo(() => groupSightingsForGallery(sightings), [sightings]);
  const hasMultipleDates = useMemo(
    () => new Set(grouped.map((g) => g.dateLabel)).size > 1,
    [grouped]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060807]/85 backdrop-blur-md p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sightings"
    >
      <div
        className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0e1311] border border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h3 className="font-serif-festive text-lg text-[#f2eee6]">Sightings</h3>
            <p className="text-xs text-[#f2eee6]/50">
              Click any capture to inspect the motion map and red-suit check.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {sightings.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="px-2.5 py-1 rounded-md text-xs text-[#f2eee6]/50 hover:text-[#f08b82] hover:bg-red-500/10 transition cursor-pointer"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sightings"
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#f2eee6]/60 hover:text-[#f2eee6] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto glass-scroll p-5">
          {sightings.length === 0 ? (
            <div className="py-14 text-center text-[#f2eee6]/50">
              <p className="text-sm">Nothing caught yet.</p>
              <p className="text-xs text-[#f2eee6]/35 mt-1">
                Leave this open tonight while everyone&apos;s asleep.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {grouped.map((group) => (
                <section key={group.key} className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h4 className="font-serif-festive text-base text-[#f2eee6] truncate">
                        {hasMultipleDates ? `${group.dateLabel} · ${group.label}` : group.label}
                      </h4>
                      <span className="text-[11px] font-mono-tech text-[#e9a84c]/85 tabular-nums whitespace-nowrap">
                        {group.items.length} {group.items.length === 1 ? 'capture' : 'captures'}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono-tech text-[#f2eee6]/45 tabular-nums whitespace-nowrap">
                      {group.timeRangeLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {group.items.map((s) => {
                      const count = s.frames?.length ?? 1;
                      return (
                        <article
                          key={s.id}
                          className="rounded-xl overflow-hidden bg-black/35 border border-white/10 hover:border-[#e9a84c]/45 transition group"
                        >
                          <button
                            type="button"
                            onClick={() => onInspectSighting(s)}
                            className="relative block w-full aspect-video bg-black cursor-pointer text-left"
                          >
                            <img
                              src={s.image}
                              alt={`Captured at ${s.time}`}
                              className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-300"
                            />
                            <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/75 font-mono-tech text-[10px] text-[#f2eee6] uppercase tracking-wider">
                              {s.isTrapEvent
                                ? `${count} ${count === 1 ? 'frame' : 'frames'}`
                                : 'Motion shot'}
                            </span>
                            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 text-[#e9a84c] text-[11px] font-medium opacity-90 group-hover:opacity-100">
                              <Eye className="w-3.5 h-3.5" />
                              <span>Inspect</span>
                            </span>
                          </button>
                          <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <div className="font-medium text-[#f2eee6] truncate">{s.time}</div>
                              <div className="text-[#f2eee6]/45 mt-0.5 truncate font-mono-tech text-[11px]">
                                {s.source}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={s.image}
                                download={`santa-sighting-${s.id}.jpg`}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/12 text-[#f2eee6]/70 hover:text-[#f2eee6] transition"
                                title="Save photo"
                                aria-label="Save photo"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => onDeleteSighting(s.id)}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-[#f2eee6]/50 hover:text-[#f08b82] transition cursor-pointer"
                                title="Delete photo"
                                aria-label="Delete photo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#121815]/95 border border-white/15 text-xs text-[#f2eee6] shadow-xl pointer-events-none transition-opacity duration-300 whitespace-nowrap ${
        message ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {message}
    </div>
  );
}
