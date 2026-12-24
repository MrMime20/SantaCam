import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { SightingRecord } from '../types';
import { buildHomeNotificationGroups } from '../utils/grouping';
import type { NotificationGroup } from '../utils/grouping';

interface HomeNotificationsProps {
  sightings: SightingRecord[];
  onInspectSighting: (sighting: SightingRecord) => void;
}

export function HomeNotifications({ sightings, onInspectSighting }: HomeNotificationsProps) {
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => buildHomeNotificationGroups(sightings), [sightings]);
  const hasMultipleDates = useMemo(() => {
    const uniqueDates = new Set(groups.map((g) => g.dateLabel));
    return uniqueDates.size > 1;
  }, [groups]);

  if (groups.length === 0) {
    return (
      <p className="mt-7 max-w-sm text-xs sm:text-sm text-[#f2eee6]/45 font-serif-festive italic pointer-events-none">
        Leave this open tonight. If anything walks past the cookies, it&apos;ll be waiting here in
        the morning.
      </p>
    );
  }

  const toggleExpanded = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderTrapCard = (group: NotificationGroup) => {
    const event = group.items[0];
    const periodText = hasMultipleDates ? `${group.dateLabel} · ${group.label}` : group.label;

    return (
      <button
        key={group.key}
        type="button"
        onClick={() => onInspectSighting(event)}
        className="w-full group flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#0e1311]/82 hover:bg-[#141c19]/94 backdrop-blur-md border border-[#e9a84c]/45 hover:border-[#e9a84c]/80 shadow-xl transition cursor-pointer text-left"
      >
        <span className="w-2 h-2 rounded-full bg-[#d6453a] shrink-0" />
        <div className="min-w-0 flex-1">
          <span className="block text-xs sm:text-sm font-medium text-[#f2eee6] truncate">
            Camera caught something at {group.timeRangeLabel}
          </span>
          <span className="block text-[11px] font-mono-tech text-[#e9a84c]/85 truncate">
            {periodText} · {group.totalFrames} {group.totalFrames === 1 ? 'photo' : 'photos'} saved
            · click to inspect
          </span>
        </div>
        <ArrowRight className="w-4 h-4 text-[#e9a84c] group-hover:translate-x-0.5 transition-transform shrink-0" />
      </button>
    );
  };

  const renderMotionGroupCard = (group: NotificationGroup) => {
    const isSingle = group.items.length === 1;
    const isExpanded = Boolean(expandedKeys[group.key]);
    const periodHeading = hasMultipleDates ? `${group.dateLabel} · ${group.label}` : group.label;
    const previews = group.items.slice(0, 3);

    return (
      <div
        key={group.key}
        className="w-full rounded-xl bg-[#0e1311]/68 backdrop-blur-md border border-white/12 hover:border-white/25 shadow-lg transition overflow-hidden"
      >
        <button
          type="button"
          onClick={() => {
            if (isSingle) {
              onInspectSighting(group.items[0]);
            } else {
              toggleExpanded(group.key);
            }
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-white/[0.04] transition cursor-pointer text-left"
        >
          {/* Compact stacked photo preview */}
          <div className="flex items-center -space-x-2.5 shrink-0">
            {previews.map((item) => (
              <img
                key={item.id}
                src={item.image}
                alt=""
                className="w-7 h-7 rounded-md object-cover border border-[#0e1311] bg-black"
              />
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <span className="block text-xs sm:text-sm font-medium text-[#f2eee6]/92 truncate">
              {periodHeading}
            </span>
            <span className="block text-[11px] font-mono-tech text-[#f2eee6]/55 truncate tabular-nums">
              {group.timeRangeLabel} · {group.items.length}{' '}
              {group.items.length === 1 ? 'photo' : 'photos'}
            </span>
          </div>

          {isSingle ? (
            <ArrowRight className="w-3.5 h-3.5 text-[#f2eee6]/55 shrink-0" />
          ) : (
            <ChevronDown
              className={`w-4 h-4 text-[#f2eee6]/55 transition-transform duration-200 shrink-0 ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          )}
        </button>

        {!isSingle && isExpanded && (
          <div className="border-t border-white/8 bg-black/25 px-2.5 py-2 space-y-1 max-h-40 overflow-y-auto glass-scroll">
            {group.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onInspectSighting(item)}
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/8 transition cursor-pointer text-left"
              >
                <img
                  src={item.image}
                  alt={`Capture at ${item.time}`}
                  className="w-10 h-6 rounded object-cover bg-black shrink-0"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono-tech text-[#f2eee6]/85 truncate tabular-nums">
                    {item.time}
                  </span>
                  <span className="block text-[10px] text-[#f2eee6]/45 truncate">{item.source}</span>
                </span>
                <ArrowRight className="w-3 h-3 text-[#f2eee6]/40 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mt-8 w-full max-w-md max-h-[36vh] overflow-y-auto glass-scroll px-1 space-y-2.5">
      {groups.map((group) =>
        group.isTrapGroup ? renderTrapCard(group) : renderMotionGroupCard(group)
      )}
    </div>
  );
}
