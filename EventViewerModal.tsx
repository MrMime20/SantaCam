import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Grid,
  Pause,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import type { SightingRecord } from '../types';
import { formatTime12h } from '../utils/format';
import { analyzeFrameSequence } from '../utils/imageAnalysis';
import type { FrameAnalysis } from '../utils/imageAnalysis';

type ViewLayer = 'photo' | 'diff' | 'red' | 'grid';

interface EventViewerModalProps {
  sighting: SightingRecord | null;
  onClose: () => void;
  onDeleteEvent?: (id: number) => void;
}

export function EventViewerModal({
  sighting,
  onClose,
  onDeleteEvent,
}: EventViewerModalProps) {
  const frames = useMemo(() => {
    if (!sighting) return [];
    if (sighting.frames && sighting.frames.length > 0) return sighting.frames;
    return [
      {
        id: `single-${sighting.id}`,
        image: sighting.image,
        timestamp: sighting.time,
        label: sighting.source,
      },
    ];
  }, [sighting]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [layer, setLayer] = useState<ViewLayer>('photo');
  const [isPlaying, setIsPlaying] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [showStamp, setShowStamp] = useState(true);
  const [analyses, setAnalyses] = useState<Record<number, FrameAnalysis>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Reset when switching sightings
  useEffect(() => {
    setActiveIndex(0);
    setLayer('photo');
    setIsPlaying(false);
    setAnalyses({});
  }, [sighting?.id]);

  // Run real browser-side pixel analysis across all frames in the burst
  useEffect(() => {
    if (!sighting || frames.length === 0) return;
    let cancelled = false;
    setIsAnalyzing(true);

    (async () => {
      const results: Record<number, FrameAnalysis> = {};
      for (let i = 0; i < frames.length; i++) {
        const prev = i > 0 ? frames[i - 1].image : null;
        try {
          results[i] = await analyzeFrameSequence(
            frames[i].image,
            prev,
            sighting.watchZone ?? null
          );
        } catch {
          // Ignore if a frame fails to decode
        }
        if (cancelled) return;
      }
      if (!cancelled) {
        setAnalyses(results);
        setIsAnalyzing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sighting, frames]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;
    const delay = slowMo ? 1700 : 950;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % frames.length);
    }, delay);
    return () => window.clearInterval(id);
  }, [isPlaying, slowMo, frames.length]);

  // Keyboard navigation inside the viewer
  useEffect(() => {
    if (!sighting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setIsPlaying(false);
        setActiveIndex((prev) => (prev + 1) % frames.length);
      } else if (e.key === 'ArrowLeft') {
        setIsPlaying(false);
        setActiveIndex((prev) => (prev - 1 + frames.length) % frames.length);
      } else if (e.key === ' ') {
        e.preventDefault();
        if (frames.length > 1) setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sighting, frames.length]);

  if (!sighting || frames.length === 0) return null;

  const currentFrame = frames[Math.min(activeIndex, frames.length - 1)];
  const currentAnalysis = analyses[activeIndex];
  const watchZone = sighting.watchZone ?? null;
  const formattedStamp = currentFrame.timestamp.includes('AM') || currentFrame.timestamp.includes('PM')
    ? currentFrame.timestamp
    : formatTime12h(currentFrame.timestamp);

  // Peak motion across burst for the sparkline
  const sparkValues = frames.map((_, idx) => {
    const a = analyses[idx];
    if (!a) return 0;
    return a.zoneChangedPct !== null ? a.zoneChangedPct : a.changedPct;
  });
  const maxSpark = Math.max(18, ...sparkValues);

  const isZoneHot =
    currentAnalysis &&
    ((currentAnalysis.zoneChangedPct !== null && currentAnalysis.zoneChangedPct >= 8) ||
      (currentAnalysis.zoneChangedPct === null && currentAnalysis.changedPct >= 6));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060807]/92 backdrop-blur-xl p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Capture inspection"
    >
      <div
        className="relative w-full max-w-6xl max-h-[94vh] flex flex-col rounded-2xl bg-[#0e1311] border border-white/12 shadow-[0_30px_100px_rgba(0,0,0,0.75)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#0a0e0c]">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech uppercase tracking-wider text-[#e9a84c]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#d6453a]" />
                {sighting.isTrapEvent ? 'Overnight Capture' : 'Camera Snapshot'}
              </span>
              <span className="text-white/20">·</span>
              <h2 className="text-sm sm:text-base font-medium text-[#f2eee6] truncate">
                {sighting.time}
                {frames.length > 1 ? ` — ${frames.length} photos saved` : ''}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={currentFrame.image}
              download={`santa-cam-${sighting.id}-f${activeIndex + 1}.jpg`}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs text-[#f2eee6] transition whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Save Photo</span>
            </a>
            {onDeleteEvent && (
              <button
                type="button"
                onClick={() => onDeleteEvent(sighting.id)}
                className="p-1.5 rounded-lg hover:bg-red-500/20 text-[#f2eee6]/50 hover:text-[#f08b82] transition cursor-pointer"
                title="Delete capture"
                aria-label="Delete capture"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#f2eee6]/65 hover:text-[#f2eee6] transition cursor-pointer"
              aria-label="Close capture viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main split: Photo viewport + Detection readout */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Left: Big interactive viewport */}
          <div className="flex-1 min-w-0 flex flex-col p-4 sm:p-5 gap-3 bg-[#090d0c]">
            {/* Inspection layer toggle bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
                {(
                  [
                    { id: 'photo', label: 'Photo' },
                    { id: 'diff', label: 'Motion Map' },
                    { id: 'red', label: 'Red Color' },
                    { id: 'grid', label: 'Grid' },
                  ] as Array<{ id: ViewLayer; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLayer(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                      layer === tab.id
                        ? 'bg-[#e9a84c] text-[#090d0c]'
                        : 'text-[#f2eee6]/65 hover:text-[#f2eee6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowStamp((s) => !s)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] text-[#f2eee6]/60 hover:text-[#f2eee6] hover:bg-white/6 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showStamp ? 'Hide stamp' : 'Show stamp'}</span>
              </button>
            </div>

            {/* Frame container */}
            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/12">
              <img
                src={currentFrame.image}
                alt={currentFrame.label || `Frame ${activeIndex + 1}`}
                className="w-full h-full object-cover"
              />

              {/* Real pixel-diff heatmap overlay */}
              {layer === 'diff' && currentAnalysis?.diffMapUrl && (
                <img
                  src={currentAnalysis.diffMapUrl}
                  alt="Motion difference heatmap"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />
              )}
              {layer === 'diff' && !currentAnalysis?.hasDiff && !isAnalyzing && (
                <div className="absolute bottom-11 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-black/80 border border-white/15 text-[11px] text-[#f2eee6]/85 font-mono-tech whitespace-nowrap">
                  Frame 1 is the baseline — step to Frame 2 to see what moved
                </div>
              )}

              {/* Real red-channel dominance mask */}
              {layer === 'red' && currentAnalysis?.redMaskUrl && (
                <img
                  src={currentAnalysis.redMaskUrl}
                  alt="Red color detection mask"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />
              )}

              {/* Real 16x9 motion grid cells */}
              {layer === 'grid' && (
                <div
                  className="absolute inset-0 grid pointer-events-none"
                  style={{
                    gridTemplateColumns: 'repeat(16, 1fr)',
                    gridTemplateRows: 'repeat(9, 1fr)',
                  }}
                >
                  {(currentAnalysis?.gridCells ?? new Array(144).fill(false)).map(
                    (active, cellIdx) => (
                      <div
                        key={cellIdx}
                        className={`border-[0.5px] ${
                          active
                            ? 'bg-[#e9a84c]/30 border-[#e9a84c]/85'
                            : 'border-white/10'
                        }`}
                      />
                    )
                  )}
                </div>
              )}

              {/* Saved Watch Box overlay */}
              {watchZone && (
                <div
                  className={`absolute pointer-events-none rounded-md border-2 ${
                    isZoneHot
                      ? 'border-[#d6453a] shadow-[inset_0_0_24px_rgba(214,69,58,0.28)]'
                      : 'border-[#e9a84c]/85 border-dashed'
                  }`}
                  style={{
                    left: `${watchZone.x * 100}%`,
                    top: `${watchZone.y * 100}%`,
                    width: `${watchZone.w * 100}%`,
                    height: `${watchZone.h * 100}%`,
                  }}
                >
                  <span
                    className={`absolute px-1.5 py-0.5 rounded text-[9px] font-mono-tech uppercase tracking-wider whitespace-nowrap ${
                      watchZone.y < 0.1 ? 'top-1 left-1' : '-top-5 left-0'
                    } ${isZoneHot ? 'bg-[#d6453a] text-white' : 'bg-[#e9a84c] text-[#090d0c]'}`}
                  >
                    {isZoneHot ? 'Triggered in box' : 'Watch box'}
                  </span>
                </div>
              )}

              {/* Authentic security-cam corner burn-in */}
              {showStamp && (
                <>
                  <div className="absolute top-3 left-3 flex items-center gap-2 px-2 py-1 rounded bg-black/60 font-mono-tech text-[10px] sm:text-[11px] text-[#f2eee6]/90 tracking-wide pointer-events-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#d6453a]" />
                    <span>CAM 01</span>
                    <span className="text-white/30">·</span>
                    <span>
                      FRAME {String(activeIndex + 1).padStart(2, '0')}/
                      {String(frames.length).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 pointer-events-none">
                    <span className="px-2 py-0.5 rounded bg-black/65 font-mono-tech text-[11px] text-[#f2eee6] tabular-nums">
                      {formattedStamp}
                    </span>
                    {currentFrame.label && (
                      <span className="px-2 py-0.5 rounded bg-black/65 text-[11px] text-[#f2eee6]/85 truncate max-w-[65%]">
                        {currentFrame.label}
                      </span>
                    )}
                  </div>
                </>
              )}

              {/* Left / right arrows when multiple frames */}
              {frames.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveIndex((prev) => (prev - 1 + frames.length) % frames.length);
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white/80 hover:text-white transition cursor-pointer"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveIndex((prev) => (prev + 1) % frames.length);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white/80 hover:text-white transition cursor-pointer"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Playback & second-by-second filmstrip */}
            {frames.length > 1 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e9a84c] hover:bg-[#f0b765] text-[#090d0c] text-xs font-semibold transition cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? 'Pause' : 'Play Sequence'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlowMo((s) => !s)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono-tech transition cursor-pointer border ${
                        slowMo
                          ? 'bg-white/12 border-[#e9a84c]/50 text-[#e9a84c]'
                          : 'bg-white/5 border-white/10 text-[#f2eee6]/65 hover:text-[#f2eee6]'
                      }`}
                    >
                      {slowMo ? '0.5x' : '1x'}
                    </button>
                  </div>
                  <span className="text-[11px] text-[#f2eee6]/45 font-mono-tech hidden sm:inline">
                    Arrows or Space to scrub
                  </span>
                </div>

                {/* Filmstrip thumbnails */}
                <div className="flex gap-2 overflow-x-auto pb-1 glass-scroll">
                  {frames.map((frame, idx) => {
                    const selected = idx === activeIndex;
                    const stamp =
                      frame.timestamp.includes('AM') || frame.timestamp.includes('PM')
                        ? frame.timestamp
                        : formatTime12h(frame.timestamp);
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setActiveIndex(idx);
                        }}
                        className={`shrink-0 w-32 rounded-lg overflow-hidden border transition cursor-pointer text-left ${
                          selected
                            ? 'border-[#e9a84c] ring-1 ring-[#e9a84c]/50 bg-[#1a1510]'
                            : 'border-white/10 opacity-70 hover:opacity-100 bg-black/40'
                        }`}
                      >
                        <div className="relative aspect-video bg-black">
                          <img
                            src={frame.image}
                            alt={`Thumbnail ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1 left-1 px-1 rounded bg-black/75 text-[9px] font-mono-tech text-[#f2eee6]">
                            {idx + 1}
                          </span>
                        </div>
                        <div className="px-2 py-1 font-mono-tech text-[10px] text-[#f2eee6]/85 tabular-nums truncate">
                          {stamp}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Real detection readout & camera log */}
          <aside className="w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0d1210] p-5 overflow-y-auto glass-scroll space-y-5">
            {/* Layer explanation */}
            <div className="space-y-1">
              <h3 className="text-xs font-mono-tech uppercase tracking-wider text-[#e9a84c]">
                How the camera spotted it
              </h3>
              <p className="text-xs text-[#f2eee6]/65 leading-relaxed">
                {layer === 'photo' &&
                  'Original image saved by the laptop camera. Flip to Motion Map or Red Color to see what the detector measured.'}
                {layer === 'diff' &&
                  'Compares every pixel in this shot against the frame before it. Bright orange spots are what actually moved.'}
                {layer === 'red' &&
                  'Highlights strong red-channel pixels in the picture — usually picks up a red coat or hat right away.'}
                {layer === 'grid' &&
                  'Splits the room into a 16×9 grid of cells and marks every square that changed enough to trip the sensor.'}
              </p>
            </div>

            {/* Real computed numbers */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-black/30 border border-white/8 p-3">
                <div className="text-[10px] text-[#f2eee6]/45 uppercase tracking-wider">
                  Changed
                </div>
                <div className="mt-1 text-lg font-mono-tech text-[#f2eee6] tabular-nums">
                  {isAnalyzing
                    ? '...'
                    : currentAnalysis?.hasDiff
                      ? `${currentAnalysis.changedPct}%`
                      : 'Base'}
                </div>
                <div className="text-[10px] text-[#f2eee6]/40">whole frame</div>
              </div>

              <div className="rounded-lg bg-black/30 border border-white/8 p-3">
                <div className="text-[10px] text-[#f2eee6]/45 uppercase tracking-wider">
                  Red Color
                </div>
                <div className="mt-1 text-lg font-mono-tech text-[#f08b82] tabular-nums">
                  {isAnalyzing ? '...' : `${currentAnalysis?.redPct ?? 0}%`}
                </div>
                <div className="text-[10px] text-[#f2eee6]/40">red pixels</div>
              </div>

              <div className="rounded-lg bg-black/30 border border-white/8 p-3">
                <div className="text-[10px] text-[#f2eee6]/45 uppercase tracking-wider">
                  Grid Cells
                </div>
                <div className="mt-1 text-lg font-mono-tech text-[#e9a84c] tabular-nums flex items-center gap-1">
                  <Grid className="w-3.5 h-3.5 opacity-60" />
                  <span>
                    {isAnalyzing ? '...' : currentAnalysis?.activeCellCount ?? 0}/144
                  </span>
                </div>
                <div className="text-[10px] text-[#f2eee6]/40">squares moved</div>
              </div>

              <div className="rounded-lg bg-black/30 border border-white/8 p-3">
                <div className="text-[10px] text-[#f2eee6]/45 uppercase tracking-wider">
                  {watchZone ? 'In Box' : 'Brightness'}
                </div>
                <div className="mt-1 text-lg font-mono-tech text-[#89c49e] tabular-nums">
                  {isAnalyzing
                    ? '...'
                    : watchZone
                      ? `${currentAnalysis?.zoneChangedPct ?? 0}%`
                      : `${(currentAnalysis?.brightnessDelta ?? 0) >= 0 ? '+' : ''}${
                          currentAnalysis?.brightnessDelta ?? 0
                        }`}
                </div>
                <div className="text-[10px] text-[#f2eee6]/40">
                  {watchZone ? 'cookies area' : 'light shift'}
                </div>
              </div>
            </div>

            {/* Real motion spike sparkline across burst */}
            {frames.length > 1 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#f2eee6]/65">Movement per shot</span>
                  <span className="font-mono-tech text-[10px] text-[#f2eee6]/40">
                    click a bar
                  </span>
                </div>
                <div className="flex items-end gap-1.5 h-16 px-2.5 pt-2 pb-1.5 rounded-lg bg-black/30 border border-white/8">
                  {frames.map((frame, idx) => {
                    const val = sparkValues[idx];
                    const h = idx === 0 ? 18 : Math.max(16, Math.round((val / maxSpark) * 100));
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setActiveIndex(idx);
                        }}
                        title={`${formatTime12h(frame.timestamp)}: ${val}% changed`}
                        className="flex-1 h-full flex flex-col justify-end cursor-pointer group"
                      >
                        <div
                          className={`w-full rounded-sm transition-all duration-200 ${
                            active
                              ? 'bg-[#e9a84c]'
                              : idx === 0
                                ? 'bg-white/20 group-hover:bg-white/35'
                                : 'bg-[#3f7d58] group-hover:bg-[#5ca177]'
                          }`}
                          style={{ height: `${h}%` }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Authentic second-by-second camera log */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono-tech uppercase tracking-wider text-[#f2eee6]/45">
                Camera Log
              </div>
              <div className="space-y-1.5 border-t border-white/8 pt-2">
                {frames.map((frame, idx) => {
                  const selected = idx === activeIndex;
                  const a = analyses[idx];
                  const stamp =
                    frame.timestamp.includes('AM') || frame.timestamp.includes('PM')
                      ? frame.timestamp
                      : formatTime12h(frame.timestamp);
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setActiveIndex(idx);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg transition cursor-pointer ${
                        selected
                          ? 'bg-[#e9a84c]/14 border border-[#e9a84c]/40'
                          : 'hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px]">
                        <span className={selected ? 'text-[#e9a84c]' : 'text-[#f2eee6]/70'}>
                          {stamp}
                        </span>
                        <span className="text-[#f2eee6]/40">
                          {idx === 0
                            ? 'baseline'
                            : a
                              ? `Δ ${a.zoneChangedPct ?? a.changedPct}%`
                              : '...'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#f2eee6]/75 truncate mt-0.5">
                        {frame.label || `Saved frame ${idx + 1}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
