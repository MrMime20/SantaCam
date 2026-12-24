export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return '';
  const parts = hhmm.split(':');
  const parsed = parseInt(parts[0], 10);
  if (Number.isNaN(parsed)) return '';
  const ampm = parsed >= 12 ? 'PM' : 'AM';
  const h = parsed % 12 || 12;
  const m = parts[1] ?? '00';
  if (parts.length >= 3 && parts[2] !== undefined) {
    return `${h}:${m}:${parts[2]} ${ampm}`;
  }
  return `${h}:${m} ${ampm}`;
}

export function normalizeTimeWithSeconds(hhmmOrSs: string, fallbackSec = 0): string {
  const parts = hhmmOrSs.split(':');
  const hh = String(Math.max(0, Math.min(23, parseInt(parts[0] || '0', 10) || 0))).padStart(2, '0');
  const mm = String(Math.max(0, Math.min(59, parseInt(parts[1] || '0', 10) || 0))).padStart(2, '0');
  const ss = String(
    Math.max(0, Math.min(59, parseInt(parts[2] ?? String(fallbackSec), 10) || 0))
  ).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function addSecondsToTime(hhmmss: string, deltaSeconds: number): string {
  const parts = hhmmss.split(':').map((n) => parseInt(n, 10) || 0);
  const total = ((parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0) + deltaSeconds) % 86400;
  const wrapped = total < 0 ? total + 86400 : total;
  const hh = String(Math.floor(wrapped / 3600)).padStart(2, '0');
  const mm = String(Math.floor((wrapped % 3600) / 60)).padStart(2, '0');
  const ss = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function getMotionThresholdPct(sensitivity: number): number {
  return Math.max(12, Math.min(72, Math.round(78 - sensitivity * 0.62)));
}

export function formatShortTimestamp(date: Date, includeSeconds = false): {
  dateStr: string;
  timeStr: string;
} {
  const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
  });
  return { dateStr, timeStr };
}

export function formatBytesApprox(str: string): string {
  const bytes = str.length;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
