import type { ChangeEvent } from 'react';
import { ArrowDown, ArrowUp, Clock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { DEFAULT_SANTA_FRAMES } from '../types';
import type { SantaFrame } from '../types';
import {
  addSecondsToTime,
  formatBytesApprox,
  formatTime12h,
  normalizeTimeWithSeconds,
} from '../utils/format';
import { compressUploadedImage } from '../utils/imageAnalysis';

interface SantaFramesEditorProps {
  frames: SantaFrame[];
  triggerTime: string;
  onChangeFrames: (frames: SantaFrame[]) => void;
  onShowToast: (msg: string) => void;
}

export function SantaFramesEditor({
  frames,
  triggerTime,
  onChangeFrames,
  onShowToast,
}: SantaFramesEditorProps) {
  const approxSize = frames.reduce((sum, f) => sum + f.image.length, 0);
  const pctUsed = Math.min(100, Math.round((approxSize / (4.2 * 1024 * 1024)) * 100));

  const handleUploadMultiple = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((file) =>
      file.type.startsWith('image/')
    );
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 12 - frames.length);
    if (remainingSlots === 0) {
      onShowToast('Max 12 photos in one burst — delete one first.');
      return;
    }

    const batch = files.slice(0, remainingSlots);
    try {
      const startBase =
        frames.length > 0
          ? addSecondsToTime(frames[frames.length - 1].timestamp, 4)
          : normalizeTimeWithSeconds(triggerTime, 2);

      // Replace built-in sample frames automatically on the user's first real upload
      const onlyDefaults =
        frames.length > 0 && frames.every((f) => f.id.startsWith('default-'));
      const existing = onlyDefaults ? [] : frames;

      const added: SantaFrame[] = [];
      for (let i = 0; i < batch.length; i++) {
        const compressed = await compressUploadedImage(batch[i]);
        const stamp = onlyDefaults
          ? addSecondsToTime(normalizeTimeWithSeconds(triggerTime, 2), i * 5)
          : addSecondsToTime(startBase, i * 4);
        added.push({
          id: `frame-${Date.now()}-${i}`,
          image: compressed,
          timestamp: stamp,
          label:
            existing.length + i === 0
              ? 'First movement spotted'
              : `Burst frame ${existing.length + i + 1}`,
        });
      }

      onChangeFrames([...existing, ...added]);
      onShowToast(
        onlyDefaults
          ? `Replaced sample frames with ${added.length} photo${added.length === 1 ? '' : 's'}.`
          : `Added ${added.length} photo${added.length === 1 ? '' : 's'} to the burst.`
      );
    } catch {
      onShowToast("Couldn't process one of those images.");
    }
  };

  const updateFrame = (id: string, partial: Partial<SantaFrame>) => {
    onChangeFrames(frames.map((f) => (f.id === id ? { ...f, ...partial } : f)));
  };

  const removeFrame = (id: string) => {
    const next = frames.filter((f) => f.id !== id);
    if (next.length === 0) {
      onChangeFrames(DEFAULT_SANTA_FRAMES);
      onShowToast('Switched back to sample frames.');
    } else {
      onChangeFrames(next);
    }
  };

  const moveFrame = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= frames.length) return;
    const next = [...frames];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeFrames(next);
  };

  const handleSyncToTimer = () => {
    const base = normalizeTimeWithSeconds(triggerTime, 2);
    const updated = frames.map((f, idx) => ({
      ...f,
      timestamp: addSecondsToTime(base, idx * 5),
    }));
    onChangeFrames(updated);
    onShowToast(`Spaced timestamps starting at ${formatTime12h(base)}.`);
  };

  const handleResetDefaults = () => {
    onChangeFrames(DEFAULT_SANTA_FRAMES);
    onShowToast('Reset to the 3 sample frames.');
  };

  return (
    <div className="space-y-3">
      {/* Header actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] text-[#f2eee6]/55">
          {frames.length} {frames.length === 1 ? 'photo' : 'photos'} in burst
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSyncToTimer}
            title="Space all frame times 5 seconds apart from your timer"
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[10px] text-[#f2eee6]/75 hover:text-[#f2eee6] transition cursor-pointer whitespace-nowrap"
          >
            <Clock className="w-3 h-3" />
            <span>Sync Times</span>
          </button>
          <button
            type="button"
            onClick={handleResetDefaults}
            title="Reset to 3 sample frames"
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[10px] text-[#f2eee6]/60 hover:text-[#f2eee6] transition cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Samples</span>
          </button>
        </div>
      </div>

      {/* Frame cards */}
      <div className="space-y-2.5">
        {frames.map((frame, index) => (
          <div
            key={frame.id}
            className="rounded-lg bg-black/30 border border-white/10 p-2.5 space-y-2"
          >
            <div className="flex gap-2.5">
              <div className="relative w-24 aspect-video rounded overflow-hidden bg-black shrink-0 border border-white/10">
                <img
                  src={frame.image}
                  alt={`Santa frame ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 px-1 py-0.2 rounded bg-black/75 text-[9px] font-mono-tech text-[#e9a84c]">
                  #{index + 1}
                </span>
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                {/* Second-level timestamp + quick nudge */}
                <div className="flex items-center gap-1">
                  <input
                    type="time"
                    step={1}
                    value={normalizeTimeWithSeconds(frame.timestamp)}
                    onChange={(e) =>
                      updateFrame(frame.id, {
                        timestamp: normalizeTimeWithSeconds(e.target.value),
                      })
                    }
                    className="flex-1 min-w-0 px-2 py-1 rounded bg-[#0c110f] border border-white/15 text-[#f2eee6] text-[11px] font-mono-tech focus:outline-none focus:border-[#e9a84c]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateFrame(frame.id, {
                        timestamp: addSecondsToTime(frame.timestamp, -1),
                      })
                    }
                    className="px-1.5 py-1 rounded bg-white/5 hover:bg-white/12 text-[10px] font-mono-tech text-[#f2eee6]/70 cursor-pointer"
                    title="Subtract 1 second"
                  >
                    -1s
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateFrame(frame.id, {
                        timestamp: addSecondsToTime(frame.timestamp, 4),
                      })
                    }
                    className="px-1.5 py-1 rounded bg-white/5 hover:bg-white/12 text-[10px] font-mono-tech text-[#f2eee6]/70 cursor-pointer"
                    title="Add 4 seconds"
                  >
                    +4s
                  </button>
                </div>

                {/* Short caption */}
                <input
                  type="text"
                  value={frame.label}
                  onChange={(e) => updateFrame(frame.id, { label: e.target.value })}
                  placeholder="Short note (e.g. Grabbing cookies)"
                  className="w-full px-2 py-1 rounded bg-[#0c110f] border border-white/10 text-[11px] text-[#f2eee6]/90 placeholder:text-[#f2eee6]/30 focus:outline-none focus:border-[#e9a84c]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5 text-[10px] text-[#f2eee6]/45">
              <span className="font-mono-tech tabular-nums">
                {formatTime12h(frame.timestamp)}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveFrame(index, -1)}
                  disabled={index === 0}
                  className="p-1 rounded hover:bg-white/10 disabled:opacity-25 cursor-pointer disabled:cursor-default"
                  aria-label="Move frame up"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveFrame(index, 1)}
                  disabled={index === frames.length - 1}
                  className="p-1 rounded hover:bg-white/10 disabled:opacity-25 cursor-pointer disabled:cursor-default"
                  aria-label="Move frame down"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => removeFrame(frame.id)}
                  className="p-1 rounded hover:bg-red-500/20 text-[#f2eee6]/55 hover:text-[#f08b82] cursor-pointer"
                  aria-label="Remove frame"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add one or multiple photos */}
      <label className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-[#e9a84c]/40 bg-[#e9a84c]/8 hover:bg-[#e9a84c]/15 text-xs font-medium text-[#f2e2c2] transition cursor-pointer">
        <Plus className="w-3.5 h-3.5" />
        <span>Add Photos (Pick One or Several)</span>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleUploadMultiple}
          className="hidden"
        />
      </label>

      {/* Subtle browser storage gauge */}
      <div className="space-y-1 pt-0.5">
        <div className="flex items-center justify-between text-[10px] text-[#f2eee6]/45 font-mono-tech tabular-nums">
          <span>Browser storage used</span>
          <span>{formatBytesApprox('x'.repeat(approxSize))} ({pctUsed}%)</span>
        </div>
        <div className="w-full h-1 rounded-full bg-white/8 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              pctUsed > 85 ? 'bg-[#d6453a]' : pctUsed > 60 ? 'bg-[#e9a84c]' : 'bg-[#3f7d58]'
            }`}
            style={{ width: `${Math.max(4, pctUsed)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
