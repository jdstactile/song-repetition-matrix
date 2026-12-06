'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { useWork } from '@/components/content-provider';
import { WorkMarquee } from '@/components/home/work-marquee';
import { ArcDial } from '@/components/arc-dial';
import type { WorkKind } from '@/lib/content/types';
import { WORK_KINDS } from '@/lib/work/kinds';

type FilterKey = 'all' | WorkKind;

// Dial order: "Work dump", the default, sits in the middle of the arc with
// the kinds split either side of it, in their usual order.
const KINDS = WORK_KINDS.map(({ key, label }) => ({ key, label }));
const SPLIT = Math.ceil(KINDS.length / 2);
const FILTERS: { key: FilterKey; label: string }[] = [
  ...KINDS.slice(0, SPLIT),
  { key: 'all', label: 'Work dump' },
  ...KINDS.slice(SPLIT),
];
const DIAL_ITEMS = FILTERS.map(({ key, label }) => ({ value: key, label }));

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
    <div className="contents" style={{ '--dial-h': 'calc(124px + var(--sab))' } as CSSProperties}>
      {/* Ends above the dial, so the reel centres in the space that's left
          rather than running its caption + Live button into the needle. */}
      <div key={filter} className="absolute inset-x-0 top-0 bottom-[calc(var(--dial-h)-1.5rem)] z-10 animate-reel-in">
        <WorkMarquee items={items} />
      </div>

      {/* The filter dial, pinned to the bottom above the reel's drag surface.
          Cut short so the wheel reads as rising out of the screen's bottom
          edge; labels further round trail off under its bottom fade. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center">
        <ArcDial
          items={DIAL_ITEMS}
          value={filter}
          onValueChange={setFilter}
          aria-label="Filter work"
          className="pointer-events-auto max-w-[820px]"
          style={{ height: 'var(--dial-h)' }}
        />
      </div>
    </div>
  );
}
