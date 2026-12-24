import { RotateCcw, X } from 'lucide-react';
import type { MotionZone } from '../types';
import { WebcamPreview } from './WebcamPreview';

interface CameraFramingModalProps {
  isOpen: boolean;
  onClose: () => void;
  stream: MediaStream | null;
  motionPct: number;
  isMotionTriggered: boolean;
  cooldownRemaining: number;
  sensitivity: number;
  onChangeSensitivity: (value: number) => void;
  motionZone: MotionZone | null;
  onChangeMotionZone: (zone: MotionZone | null) => void;
}

export function CameraFramingModal({
  isOpen,
  onClose,
  stream,
  motionPct,
  isMotionTriggered,
  cooldownRemaining,
  sensitivity,
  onChangeSensitivity,
  motionZone,
  onChangeMotionZone,
}: CameraFramingModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060807]/92 backdrop-blur-xl p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Line up the camera"
    >
      <div className="relative w-full max-w-4xl flex flex-col gap-4 rounded-2xl bg-[#0e1311] border border-white/12 shadow-2xl p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif-festive text-xl font-medium text-[#f2eee6]">
              Line Up the Camera
            </h2>
            <p className="text-xs sm:text-sm text-[#f2eee6]/55 mt-0.5">
              Point the laptop where you want it, then drag a square around the cookies &amp; milk.
              Auto-snap is paused while you set this up.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera framing view"
            className="p-2 rounded-lg hover:bg-white/10 text-[#f2eee6]/60 hover:text-[#f2eee6] transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Large interactive preview */}
        <WebcamPreview
          stream={stream}
          show={true}
          statusMessage=""
          motionPct={motionPct}
          isMotionTriggered={isMotionTriggered}
          cooldownRemaining={cooldownRemaining}
          sensitivity={sensitivity}
          motionZone={motionZone}
          onChangeMotionZone={onChangeMotionZone}
          hideToolbar
          sizeLabel="large"
        />

        {/* Bottom controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-3 flex-1 max-w-xs">
            <span className="text-xs text-[#f2eee6]/75 whitespace-nowrap">Sensitivity</span>
            <input
              type="range"
              min={10}
              max={100}
              value={sensitivity}
              onChange={(e) => onChangeSensitivity(Number(e.target.value))}
              className="flex-1 cursor-pointer"
            />
            <span className="text-xs text-[#e9a84c] font-mono-tech tabular-nums w-9 text-right">
              {sensitivity}%
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            {motionZone && (
              <button
                type="button"
                onClick={() => onChangeMotionZone(null)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-[#f2eee6] transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Whole Screen</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-lg bg-[#e9a84c] hover:bg-[#f0b765] text-[#090d0c] font-semibold text-xs sm:text-sm transition cursor-pointer whitespace-nowrap"
            >
              Done Framing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
