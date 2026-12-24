import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Maximize2, RotateCcw } from 'lucide-react';
import type { MotionZone } from '../types';
import { getMotionThresholdPct } from '../utils/format';

interface WebcamPreviewProps {
  stream: MediaStream | null;
  show: boolean;
  statusMessage: string;
  motionPct: number;
  isMotionTriggered: boolean;
  cooldownRemaining: number;
  sensitivity: number;
  motionZone: MotionZone | null;
  onChangeMotionZone: (zone: MotionZone | null) => void;
  onOpenFraming?: () => void;
  emptyText?: string;
  hideToolbar?: boolean;
  sizeLabel?: 'compact' | 'large';
}

type DragState =
  | {
      kind: 'draw';
      startX: number;
      startY: number;
    }
  | {
      kind: 'move';
      offsetX: number;
      offsetY: number;
      w: number;
      h: number;
    };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function WebcamPreview({
  stream,
  show,
  statusMessage,
  motionPct,
  isMotionTriggered,
  cooldownRemaining,
  sensitivity,
  motionZone,
  onChangeMotionZone,
  onOpenFraming,
  emptyText,
  hideToolbar = false,
  sizeLabel = 'compact',
}: WebcamPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const [hasFrames, setHasFrames] = useState(false);
  const [draftZone, setDraftZone] = useState<MotionZone | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const thresholdPct = getMotionThresholdPct(sensitivity);
  const activeZone = draftZone ?? motionZone;

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video) return;

    if (!stream || !show) {
      video.srcObject = null;
      setHasFrames(false);
      return;
    }

    let cancelled = false;
    setHasFrames(false);

    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }

    const tryPlay = () => {
      if (cancelled) return;
      video
        .play()
        .then(() => {
          if (!cancelled && video.readyState >= 2) {
            setHasFrames(true);
          }
        })
        .catch(() => {});
    };

    const handleReady = () => {
      if (!cancelled) {
        setHasFrames(true);
        tryPlay();
      }
    };

    video.addEventListener('loadedmetadata', handleReady);
    video.addEventListener('loadeddata', handleReady);
    video.addEventListener('canplay', handleReady);
    video.addEventListener('playing', handleReady);

    if (video.readyState >= 2) {
      setHasFrames(true);
    }
    tryPlay();

    return () => {
      cancelled = true;
      video.removeEventListener('loadedmetadata', handleReady);
      video.removeEventListener('loadeddata', handleReady);
      video.removeEventListener('canplay', handleReady);
      video.removeEventListener('playing', handleReady);
    };
  }, [stream, show]);

  const getNormalizedPoint = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: clamp((e.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((e.clientY - rect.top) / rect.height, 0, 1),
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!stream) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const pt = getNormalizedPoint(e);
    if (!pt) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);

    // If clicking inside an existing zone, drag to move it; otherwise draw a fresh box
    if (
      motionZone &&
      pt.x >= motionZone.x &&
      pt.x <= motionZone.x + motionZone.w &&
      pt.y >= motionZone.y &&
      pt.y <= motionZone.y + motionZone.h
    ) {
      dragRef.current = {
        kind: 'move',
        offsetX: pt.x - motionZone.x,
        offsetY: pt.y - motionZone.y,
        w: motionZone.w,
        h: motionZone.h,
      };
      setDraftZone(motionZone);
    } else {
      dragRef.current = {
        kind: 'draw',
        startX: pt.x,
        startY: pt.y,
      };
      setDraftZone({ x: pt.x, y: pt.y, w: 0, h: 0 });
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (drag.kind === 'draw') {
      const x = Math.min(drag.startX, pt.x);
      const y = Math.min(drag.startY, pt.y);
      const w = Math.abs(pt.x - drag.startX);
      const h = Math.abs(pt.y - drag.startY);
      setDraftZone({ x, y, w, h });
    } else {
      const x = clamp(pt.x - drag.offsetX, 0, 1 - drag.w);
      const y = clamp(pt.y - drag.offsetY, 0, 1 - drag.h);
      setDraftZone({ x, y, w: drag.w, h: drag.h });
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (draftZone) {
      if (drag.kind === 'draw') {
        // Only save if box is meaningfully sized; ignore accidental tiny clicks
        if (draftZone.w >= 0.08 && draftZone.h >= 0.08) {
          onChangeMotionZone({
            x: Number(draftZone.x.toFixed(4)),
            y: Number(draftZone.y.toFixed(4)),
            w: Number(draftZone.w.toFixed(4)),
            h: Number(draftZone.h.toFixed(4)),
          });
        }
      } else {
        onChangeMotionZone({
          x: Number(draftZone.x.toFixed(4)),
          y: Number(draftZone.y.toFixed(4)),
          w: Number(draftZone.w.toFixed(4)),
          h: Number(draftZone.h.toFixed(4)),
        });
      }
    }

    dragRef.current = null;
    setDraftZone(null);
    setIsDragging(false);
  };

  if (!show) {
    return emptyText ? <p className="text-[11px] text-slate-400">{emptyText}</p> : null;
  }

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className={`relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/10 touch-none select-none ${
          stream ? 'cursor-crosshair' : ''
        }`}
      >
        {stream ? (
          <>
            <video
              ref={previewVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1] pointer-events-none"
            />
            {!hasFrames && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-xs text-slate-300 pointer-events-none">
                Starting camera...
              </div>
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 px-4 text-center">
            No camera feed right now
          </div>
        )}

        {/* Selected Motion Watch Box Overlay */}
        {activeZone && activeZone.w > 0.01 && activeZone.h > 0.01 && (
          <div
            className={`absolute pointer-events-none rounded-lg border-2 ${
              isMotionTriggered
                ? 'border-red-500 shadow-[0_0_0_9999px_rgba(0,0,0,0.48),inset_0_0_18px_rgba(239,68,68,0.4)]'
                : 'border-amber-300 border-dashed shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]'
            }`}
            style={{
              left: `${activeZone.x * 100}%`,
              top: `${activeZone.y * 100}%`,
              width: `${activeZone.w * 100}%`,
              height: `${activeZone.h * 100}%`,
            }}
          >
            <span
              className={`absolute px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider whitespace-nowrap ${
                activeZone.y < 0.12 ? 'top-1 left-1' : '-top-5 left-0'
              } ${
                isMotionTriggered
                  ? 'bg-red-500 text-white'
                  : 'bg-amber-300 text-slate-950'
              }`}
            >
              {isMotionTriggered ? 'Motion!' : isDragging ? 'Watch Here' : 'Cookies Box'}
            </span>
          </div>
        )}

        {/* Subtle rule-of-thirds grid guides in large framing view when no box drawn yet */}
        {sizeLabel === 'large' && !activeZone && hasFrames && (
          <div className="absolute inset-0 pointer-events-none opacity-25">
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white" />
            <div className="absolute top-1/3 left-0 right-0 h-px bg-white" />
            <div className="absolute top-2/3 left-0 right-0 h-px bg-white" />
          </div>
        )}

        {/* Empty-state hint in large view */}
        {sizeLabel === 'large' && !activeZone && hasFrames && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/75 border border-white/15 text-[11px] text-amber-200 pointer-events-none whitespace-nowrap">
            Drag a square around the cookies &amp; milk
          </div>
        )}

        <div
          className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider pointer-events-none ${
            isMotionTriggered
              ? 'bg-red-600 text-white'
              : 'bg-slate-900/80 text-emerald-300 border border-emerald-400/30'
          }`}
        >
          {isMotionTriggered
            ? 'Motion!'
            : activeZone
              ? 'Watching Box'
              : 'Watching All'}
        </div>

        {cooldownRemaining > 0 && (
          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/90 text-slate-950 font-mono-tech tabular-nums pointer-events-none">
            Wait {cooldownRemaining}s
          </div>
        )}

        {/* Motion level bar with yellow threshold marker */}
        <div className="absolute bottom-2 inset-x-2 h-2 rounded-full bg-black/70 overflow-hidden border border-white/15 pointer-events-none">
          <div
            className={`h-full transition-all duration-75 ${
              isMotionTriggered ? 'bg-red-500' : 'bg-emerald-400'
            }`}
            style={{ width: `${motionPct}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-300 shadow-[0_0_6px_#fde047]"
            style={{ left: `${thresholdPct}%` }}
          />
        </div>
      </div>

      {!hideToolbar && stream && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {onOpenFraming && (
              <button
                type="button"
                onClick={onOpenFraming}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white transition cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Frame Shot</span>
              </button>
            )}
            {motionZone && (
              <button
                type="button"
                onClick={() => onChangeMotionZone(null)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] text-slate-300 hover:text-white transition cursor-pointer whitespace-nowrap"
                title="Watch the whole camera view"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Whole Screen</span>
              </button>
            )}
          </div>
          <span className="text-[10px] text-slate-400 text-right truncate">
            {motionZone ? 'Drag box to move' : 'Drag to draw box'}
          </span>
        </div>
      )}

      {statusMessage && (
        <p className="text-[11px] text-slate-400">
          {motionZone
            ? 'Only watching inside your box — stuff moving outside gets ignored.'
            : statusMessage}
        </p>
      )}
    </div>
  );
}
