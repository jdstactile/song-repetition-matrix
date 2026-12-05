'use client';

import { useMemo, useRef, useState } from 'react';
import { Tabs, Toggle, ToggleGroup } from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';
import { isVideo } from '@/components/work-preview';
import type { WorkKind } from '@/lib/content/types';
import { WORK_KINDS, isWorkKind } from '@/lib/work/kinds';

export type WorkLabItem = { file: string; src: string; caption: string; kinds: WorkKind[] };

type View = 'all' | WorkKind | 'untagged';
type Status = { state: 'idle' } | { state: 'saving' } | { state: 'saved' } | { state: 'error'; message: string };

// Gallery of every Work item, tagged by kind for the Preview reel's filter.
// Each toggle saves straight to content/work-kinds.json.
export function WorkLab({ items: initial }: { items: WorkLabItem[] }) {
  const [kinds, setKinds] = useState<Record<string, WorkKind[]>>(() =>
    Object.fromEntries(initial.map((w) => [w.file, w.kinds])),
  );
  const [view, setView] = useState<View>('all');
  // Which cards a view shows is fixed when the view is picked, so untagging an
  // item while looking at that kind doesn't yank its card out from under you.
  const [shown, setShown] = useState<string[]>(() => initial.map((w) => w.file));
  const [status, setStatus] = useState<Status>({ state: 'idle' });
  const pending = useRef(0);

  const counts = useMemo(() => {
    const c: Record<View, number> = { all: initial.length, website: 0, mobile: 0, saas: 0, brand: 0, untagged: 0 };
    for (const file of Object.keys(kinds)) {
      if (kinds[file].length === 0) c.untagged++;
      for (const k of kinds[file]) c[k]++;
    }
    return c;
  }, [kinds, initial.length]);

  const views: { key: View; label: string }[] = [
    { key: 'all', label: 'All' },
    ...WORK_KINDS.map(({ key, label }) => ({ key, label })),
    { key: 'untagged', label: 'Untagged' },
  ];

  const pickView = (v: View) => {
    setView(v);
    setShown(
      initial
        .map((w) => w.file)
        .filter((f) => (v === 'all' ? true : v === 'untagged' ? kinds[f].length === 0 : kinds[f].includes(v))),
    );
  };

  const save = async (file: string, next: WorkKind[]) => {
    const prev = kinds[file];
    setKinds((k) => ({ ...k, [file]: next }));
    pending.current++;
    setStatus({ state: 'saving' });
    try {
      const res = await fetch('/api/admin/work-kinds', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ file, kinds: next }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? res.statusText);
      if (--pending.current === 0) setStatus({ state: 'saved' });
    } catch (err) {
      pending.current--;
      setKinds((k) => ({ ...k, [file]: prev }));
      setStatus({ state: 'error', message: `Couldn't save ${file}: ${(err as Error).message}` });
    }
  };

  const byFile = useMemo(() => new Map(initial.map((w) => [w.file, w])), [initial]);

  return (
    <LabShell>
      <Tabs.Root value={view} onValueChange={(v) => pickView(v as View)} className="mx-auto max-w-7xl">
        <header className="lab-row justify-between">
          <h1 className="lab-title">Work</h1>
          <p className="lab-meta" aria-live="polite" style={status.state === 'error' ? { color: 'var(--error)' } : undefined}>
            {status.state === 'saving' && 'Saving…'}
            {status.state === 'saved' && 'Saved'}
            {status.state === 'error' && status.message}
          </p>
        </header>

        <div className="lab-row" style={{ marginTop: 'var(--space-m)' }}>
          <Tabs.List aria-label="Show">
            {views.map(({ key, label }) => (
              <Tabs.Tab key={key} value={key}>
                {label} {counts[key]}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </div>

        <Tabs.Panel value={view} style={{ marginTop: 'var(--space-l)' }}>
          {shown.length === 0 ? (
            <p className="lab-copy">Nothing tagged {views.find((v) => v.key === view)?.label} yet.</p>
          ) : (
            <div className="grid gap-[var(--space-l)] sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((file) => {
                const w = byFile.get(file)!;
                return <WorkCard key={file} item={w} kinds={kinds[file]} onChange={(next) => save(file, next)} />;
              })}
            </div>
          )}
        </Tabs.Panel>
      </Tabs.Root>
    </LabShell>
  );
}

function WorkCard({
  item,
  kinds,
  onChange,
}: {
  item: WorkLabItem;
  kinds: WorkKind[];
  onChange: (next: WorkKind[]) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const video = isVideo(item.src);

  return (
    <figure
      className="lab-stack-xs"
      // Videos sit on their first frame and play while hovered, so the page
      // isn't running two dozen of them at once.
      onPointerEnter={() => void videoRef.current?.play().catch(() => {})}
      onPointerLeave={() => videoRef.current?.pause()}
    >
      <div className="lab-well">
        <div className="grid aspect-[4/3] w-full place-items-center overflow-hidden" style={{ background: 'var(--neutral-1)' }}>
          {video ? (
            <video
              ref={videoRef}
              src={`${item.src}#t=0.1`}
              muted
              loop
              playsInline
              preload="metadata"
              className="h-full w-full object-contain"
            />
          ) : (
            <img src={item.src} alt="" loading="lazy" className="h-full w-full object-contain" />
          )}
        </div>
      </div>
      <figcaption className="lab-stack-xxs">
        <span className="block">{item.caption}</span>
        <span className="lab-meta block truncate" title={item.file}>
          {item.file}
        </span>
      </figcaption>
      <ToggleGroup
        multiple
        aria-label={`Kinds for ${item.file}`}
        value={kinds}
        onValueChange={(v) => onChange(v.filter(isWorkKind))}
        className="flex-wrap"
      >
        {WORK_KINDS.map(({ key, one }) => (
          <Toggle key={key} value={key}>
            {one}
          </Toggle>
        ))}
      </ToggleGroup>
    </figure>
  );
}
