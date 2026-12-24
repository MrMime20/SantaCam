import type { SightingRecord } from '../types';
import { formatTime12h } from './format';

export type TimePeriodId = 'morning' | 'afternoon' | 'evening' | 'overnight';

export interface NotificationGroup {
  key: string;
  period: TimePeriodId;
  label: string;
  dateLabel: string;
  timeRangeLabel: string;
  isTrapGroup: boolean;
  sortTs: number;
  items: SightingRecord[];
  totalFrames: number;
}

const PERIOD_LABELS: Record<TimePeriodId, string> = {
  evening: 'Before Bed',
  overnight: 'Overnight',
  morning: 'Morning',
  afternoon: 'Afternoon',
};

function getPeriodForHour(hour: number): TimePeriodId {
  if (hour >= 17 && hour <= 22) return 'evening';
  if (hour >= 23 || hour <= 4) return 'overnight';
  if (hour >= 5 && hour <= 11) return 'morning';
  return 'afternoon';
}

function getDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function parseFrameClockTime(stamp?: string): { hour: number; minute: number; second: number } | null {
  if (!stamp || !stamp.includes(':')) return null;
  const parts = stamp.split(':').map((n) => parseInt(n, 10));
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
  return {
    hour: Math.max(0, Math.min(23, parts[0])),
    minute: Math.max(0, Math.min(59, parts[1])),
    second: parts.length >= 3 && !Number.isNaN(parts[2]) ? Math.max(0, Math.min(59, parts[2])) : 0,
  };
}

/**
 * Resolves the effective timestamp & period for a sighting.
 * Trap events use their first frame's wall-clock timestamp so a 1:39 AM burst
 * groups cleanly under "Overnight" even when previewed during the evening.
 */
function getSightingMeta(sighting: SightingRecord): {
  date: Date;
  sortTs: number;
  period: TimePeriodId;
  dateKey: string;
  dateLabel: string;
  displayTime: string;
} {
  const createdMs = sighting.createdAt ?? sighting.id;
  const baseDate = new Date(createdMs);

  if (sighting.isTrapEvent) {
    const firstStamp = sighting.frames?.[0]?.timestamp;
    const parsed = parseFrameClockTime(firstStamp);
    if (parsed) {
      const effectiveDate = new Date(baseDate);
      effectiveDate.setHours(parsed.hour, parsed.minute, parsed.second, 0);
      return {
        date: effectiveDate,
        sortTs: effectiveDate.getTime(),
        period: getPeriodForHour(parsed.hour),
        dateKey: getDateKey(baseDate),
        dateLabel: formatShortDate(baseDate),
        displayTime: formatTime12h(firstStamp!),
      };
    }
  }

  return {
    date: baseDate,
    sortTs: baseDate.getTime(),
    period: getPeriodForHour(baseDate.getHours()),
    dateKey: getDateKey(baseDate),
    dateLabel: formatShortDate(baseDate),
    displayTime: formatShortTime(baseDate),
  };
}

/**
 * Groups sightings into chronological time-period notifications for the home screen.
 * Each Santa burst (`isTrapEvent`) stays its own highlighted notification so it's never
 * buried inside routine motion snapshots from the same night.
 */
export function buildHomeNotificationGroups(sightings: SightingRecord[]): NotificationGroup[] {
  if (sightings.length === 0) return [];

  const buckets = new Map<string, NotificationGroup>();

  for (const s of sightings) {
    const meta = getSightingMeta(s);
    const frameCount = s.frames?.length ?? 1;

    if (s.isTrapEvent) {
      const key = `trap-${s.id}`;
      buckets.set(key, {
        key,
        period: meta.period,
        label: PERIOD_LABELS[meta.period],
        dateLabel: meta.dateLabel,
        timeRangeLabel: meta.displayTime,
        isTrapGroup: true,
        sortTs: meta.sortTs,
        items: [s],
        totalFrames: frameCount,
      });
      continue;
    }

    const key = `${meta.dateKey}-${meta.period}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.items.push(s);
      existing.totalFrames += frameCount;
      if (meta.sortTs < existing.sortTs) existing.sortTs = meta.sortTs;
    } else {
      buckets.set(key, {
        key,
        period: meta.period,
        label: PERIOD_LABELS[meta.period],
        dateLabel: meta.dateLabel,
        timeRangeLabel: meta.displayTime,
        isTrapGroup: false,
        sortTs: meta.sortTs,
        items: [s],
        totalFrames: frameCount,
      });
    }
  }

  const groups = Array.from(buckets.values());

  // Sort items inside each group oldest -> newest and compute clean time range
  for (const group of groups) {
    group.items.sort((a, b) => getSightingMeta(a).sortTs - getSightingMeta(b).sortTs);
    if (!group.isTrapGroup && group.items.length > 0) {
      const first = getSightingMeta(group.items[0]);
      const last = getSightingMeta(group.items[group.items.length - 1]);
      group.timeRangeLabel =
        first.displayTime === last.displayTime
          ? first.displayTime
          : `${first.displayTime} – ${last.displayTime}`;
    }
  }

  // Put period notifications in chronological order (Before Bed -> Overnight -> Morning)
  return groups.sort((a, b) => a.sortTs - b.sortTs);
}

/**
 * Groups sightings for the Sightings gallery modal under period headings (newest period first).
 */
export function groupSightingsForGallery(sightings: SightingRecord[]): NotificationGroup[] {
  if (sightings.length === 0) return [];

  const buckets = new Map<string, NotificationGroup>();

  for (const s of sightings) {
    const meta = getSightingMeta(s);
    const frameCount = s.frames?.length ?? 1;
    const key = `${meta.dateKey}-${meta.period}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.items.push(s);
      existing.totalFrames += frameCount;
      if (meta.sortTs > existing.sortTs) existing.sortTs = meta.sortTs;
    } else {
      buckets.set(key, {
        key,
        period: meta.period,
        label: PERIOD_LABELS[meta.period],
        dateLabel: meta.dateLabel,
        timeRangeLabel: meta.displayTime,
        isTrapGroup: Boolean(s.isTrapEvent),
        sortTs: meta.sortTs,
        items: [s],
        totalFrames: frameCount,
      });
    }
  }

  const groups = Array.from(buckets.values());
  for (const group of groups) {
    group.items.sort((a, b) => getSightingMeta(b).sortTs - getSightingMeta(a).sortTs);
    const newest = getSightingMeta(group.items[0]);
    const oldest = getSightingMeta(group.items[group.items.length - 1]);
    group.isTrapGroup = group.items.some((item) => item.isTrapEvent);
    group.timeRangeLabel =
      oldest.displayTime === newest.displayTime
        ? oldest.displayTime
        : `${oldest.displayTime} – ${newest.displayTime}`;
  }

  return groups.sort((a, b) => b.sortTs - a.sortTs);
}
