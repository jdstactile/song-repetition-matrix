'use client';

import { useMemo, useState } from 'react';
import { useWork } from '@/components/content-provider';
import { WorkMarquee } from '@/components/home/work-marquee';
import { ScrambleText } from '@/components/scramble-swap-text';
import type { WorkKind } from '@/lib/content/types';
import { WORK_KINDS } from '@/lib/work/kinds';

type FilterKey = 'all' | WorkKind;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Work dump' },
  ...WORK_KINDS.map(({ key, label }) => ({ key, label })),
];

// The Preview reel plus its filter row. "Work dump" is everything, messy and
// polished; the rest narrow the reel to one kind of work (tagged in
// content/work-kinds.json, from the /admin/work gallery). The marquee is keyed
// by filter, so switching remounts it: the reel restarts from the first item
// instead of carrying a stale offset into a shorter set.
export function WorkReel() {
  const work = useWork();
  const [filter, setFilter] = useState<FilterKey>('all');

  const items = useMemo(
    () => (filter === 'all' ? work : work.filter((w) => w.kinds.includes(filter as WorkKind))),
    [work, filter],
  );

  return (
    <>
      <div key={filter} className="absolute inset-0 z-10 animate-reel-in">
        <WorkMarquee items={items} />
      </div>

      {/* Pinned to the bottom, above the reel's drag surface. Only the buttons
          take pointer events, so the gaps between them still pass drags through. */}
      <nav
        aria-label="Filter work"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(1.25rem+var(--sab))] z-30 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4"
      >
        {FILTERS.map(({ key, label }) => {
          const active = key === filter;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={active}
              // The site's nav text-link style (same as Cases): Galeria, white,
              // green on hover. Inactive filters sit dimmer so the pick reads.
              className={`pointer-events-auto cursor-pointer select-none px-2.5 py-2 font-sans text-sm transition-colors hover:text-[#2CA152] ${
                active ? 'text-white/90' : 'text-white/40'
              }`}
            >
              <ScrambleText label={label} />
            </button>
          );
        })}
      </nav>
    </>
  );
}
