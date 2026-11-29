'use client';

import { useMemo, useState } from 'react';
import { useDialKit } from 'dialkit';
import { GuestbookStamp, StampDefs } from '@/components/about/guestbook-stamp';
import { Notebook } from '@/components/about/notebook';
import { GREETINGS, greetingFor, type StampFont } from '@/lib/guestbook/greetings';
import { STAMP_DEFAULTS, NOTEBOOK_DEFAULTS, type NotebookDesign, type StampDesign } from '@/lib/guestbook/design';
import { BRAND_ORDER, type BrandColor } from '@/lib/brand';
import { STAMP_STYLES, type Stamp, type StampStyle } from '@/lib/guestbook/types';
import { Button, Collapsible, Tabs, ThemedIcon, Toggle, ToggleGroup } from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';

type LabTab = 'tiers' | 'countries' | 'notebook' | 'styles';

// One representative country per font tier, so every branch of SCRIPT_FONTS is
// on screen at once — that's the whole point of the lab. If a script renders as
// tofu on your machine, you'll see it here rather than after someone stamps it.
const TIER_SAMPLES: { font: StampFont; country: string }[] = [
  { font: 'pixel', country: 'DK' },
  { font: 'sans', country: 'RU' },
  { font: 'devanagari', country: 'IN' },
  { font: 'bengali', country: 'BD' },
  { font: 'sinhala', country: 'LK' },
  { font: 'japanese', country: 'JP' },
  { font: 'han', country: 'CN' },
  { font: 'hangul', country: 'KR' },
  { font: 'thai', country: 'TH' },
  { font: 'hebrew', country: 'IL' },
  { font: 'arabic', country: 'SA' },
  { font: 'greek', country: 'GR' },
];

const AT = '2026-08-07T00:00:00.000Z';

function makeStamp(country: string, i: number, color?: BrandColor, style: StampStyle = 'postal'): Stamp {
  const g = greetingFor(country);
  return {
    id: `lab-${country}`,
    page: 1,
    x: 0.5,
    y: 0.5,
    rot: 0,
    color: color ?? BRAND_ORDER[i % BRAND_ORDER.length],
    country,
    hello: g.hello,
    place: g.place,
    line: g.line,
    font: g.font,
    style,
    at: AT,
  };
}

export function StampLab() {
  const [tab, setTab] = useState<LabTab>('styles');
  // Which design the grids render. The notebook tab always mixes them all,
  // since that's what a real spread looks like.
  const [style, setStyle] = useState<StampStyle>('bengali');

  // ---- Stamp geometry ----
  const geo = useDialKit('Stamp · geometry', {
    outerR: [STAMP_DEFAULTS.outerR, 30, 50, 0.5],
    outerW: [STAMP_DEFAULTS.outerW, 0.2, 4, 0.1],
    innerR: [STAMP_DEFAULTS.innerR, 20, 46, 0.5],
    innerW: [STAMP_DEFAULTS.innerW, 0.2, 4, 0.1],
    topArcR: [STAMP_DEFAULTS.topArcR, 26, 48, 0.5],
    bottomArcR: [STAMP_DEFAULTS.bottomArcR, 26, 48, 0.5],
  }) as unknown as Pick<StampDesign, 'outerR' | 'outerW' | 'innerR' | 'innerW' | 'topArcR' | 'bottomArcR'>;

  const type = useDialKit('Stamp · type', {
    arcSize: [STAMP_DEFAULTS.arcSize, 5, 16, 0.2],
    placeSize: [STAMP_DEFAULTS.placeSize, 5, 16, 0.2],
    dateSize: [STAMP_DEFAULTS.dateSize, 4, 14, 0.2],
    dateY: [STAMP_DEFAULTS.dateY, 44, 60, 0.2],
    ruleGap: [STAMP_DEFAULTS.ruleGap, 3, 16, 0.5],
    ruleInset: [STAMP_DEFAULTS.ruleInset, 10, 42, 1],
    ruleW: [STAMP_DEFAULTS.ruleW, 0.2, 3, 0.1],
  }) as unknown as Pick<StampDesign, 'arcSize' | 'placeSize' | 'dateSize' | 'dateY' | 'ruleGap' | 'ruleInset' | 'ruleW'>;

  const ink = useDialKit('Stamp · ink', {
    inkFreq: [STAMP_DEFAULTS.inkFreq, 0.05, 2, 0.01],
    inkOctaves: [STAMP_DEFAULTS.inkOctaves, 1, 6, 1],
    inkScale: [STAMP_DEFAULTS.inkScale, 0, 6, 0.1],
    textInkFreq: [STAMP_DEFAULTS.textInkFreq, 0.05, 2, 0.01],
    textInkScale: [STAMP_DEFAULTS.textInkScale, 0, 4, 0.05],
    opacity: [STAMP_DEFAULTS.opacity, 0.2, 1, 0.01],
    sizePct: [STAMP_DEFAULTS.sizePct, 8, 40, 0.5],
    blend: {
      type: 'select' as const,
      options: ['screen', 'normal', 'multiply', 'plus-lighter', 'overlay', 'hard-light'],
      default: STAMP_DEFAULTS.blend,
    },
  }) as unknown as Pick<
    StampDesign,
    'inkFreq' | 'inkOctaves' | 'inkScale' | 'textInkFreq' | 'textInkScale' | 'opacity' | 'sizePct' | 'blend'
  >;

  // ---- Notebook ----
  const nb = useDialKit('Notebook', {
    leafAspect: [NOTEBOOK_DEFAULTS.leafAspect, 0.45, 1.2, 0.01],
    perspective: [NOTEBOOK_DEFAULTS.perspective, 400, 4000, 50],
    tiltX: [NOTEBOOK_DEFAULTS.tiltX, -20, 30, 0.5],
    leafRotY: [NOTEBOOK_DEFAULTS.leafRotY, 0, 20, 0.25],
    cornerRadius: [NOTEBOOK_DEFAULTS.cornerRadius, 0, 40, 1],
    dotPitch: [NOTEBOOK_DEFAULTS.dotPitch, 8, 48, 1],
    dotRadius: [NOTEBOOK_DEFAULTS.dotRadius, 0.4, 4, 0.05],
    dotOpacity: [NOTEBOOK_DEFAULTS.dotOpacity, 0, 0.6, 0.01],
    pageColor: { type: 'color' as const, default: NOTEBOOK_DEFAULTS.pageColor },
    gutterWidth: [NOTEBOOK_DEFAULTS.gutterWidth, 0, 40, 0.5],
    gutterDark: [NOTEBOOK_DEFAULTS.gutterDark, 0, 1, 0.01],
    spineHighlight: [NOTEBOOK_DEFAULTS.spineHighlight, 0, 0.4, 0.005],
    stackCount: [NOTEBOOK_DEFAULTS.stackCount, 0, 8, 1],
    stackOffset: [NOTEBOOK_DEFAULTS.stackOffset, 0, 16, 0.5],
    shadowBlur: [NOTEBOOK_DEFAULTS.shadowBlur, 0, 160, 2],
    shadowOpacity: [NOTEBOOK_DEFAULTS.shadowOpacity, 0, 1, 0.01],
    shadowY: [NOTEBOOK_DEFAULTS.shadowY, -40, 80, 1],
    turnDuration: [NOTEBOOK_DEFAULTS.turnDuration, 0.2, 2.5, 0.05],
  }) as unknown as NotebookDesign;

  const stampDesign: StampDesign = useMemo(
    () => ({ ...STAMP_DEFAULTS, ...geo, ...type, ...ink }),
    [geo, type, ink],
  );
  const notebookDesign: NotebookDesign = useMemo(() => ({ ...NOTEBOOK_DEFAULTS, ...nb }), [nb]);

  const tierStamps = useMemo(
    () => TIER_SAMPLES.map((t, i) => makeStamp(t.country, i, undefined, style)),
    [style],
  );
  const allStamps = useMemo(
    () => Object.keys(GREETINGS).map((c, i) => makeStamp(c, i, undefined, style)),
    [style],
  );
  // Side-by-side of every design in all four brand colours.
  const styleMatrix = useMemo(
    () =>
      STAMP_STYLES.flatMap((st) =>
        BRAND_ORDER.map((c, i) => ({
          ...makeStamp(['DK', 'IN', 'JP', 'GR'][i], i, c, st),
          id: `m-${st}-${c}`,
        })),
      ),
    [],
  );

  // Everything the lab is currently showing, ready to paste into
  // lib/guestbook/design.ts.
  const exportJson = JSON.stringify({ stamp: stampDesign, notebook: notebookDesign }, null, 2);

  return (
    <LabShell>
      <StampDefs design={stampDesign} />

      <Tabs.Root value={tab} onValueChange={(v) => setTab(v as LabTab)} className="mx-auto max-w-6xl">
        <header className="lab-stack-xs">
          <p className="lab-meta">Local only · not reachable in production</p>
          <h1 className="lab-title">Stamp lab</h1>
          <p className="lab-copy">
            Every stamp design and the notebook shell, driven by the dialkit panel (top
            right). Tune, then hit <em>Copy design JSON</em> and paste it back — the values
            map 1:1 onto <code className="lab-code">STAMP_DEFAULTS</code> /{' '}
            <code className="lab-code">NOTEBOOK_DEFAULTS</code> in{' '}
            <code className="lab-code">lib/guestbook/design.ts</code>.
          </p>
        </header>

        <div className="lab-row" style={{ marginTop: 'var(--space-m)' }}>
          <Tabs.List aria-label="View">
            {(
              [
                ['styles', 'All 4 styles × 4 colours'],
                ['tiers', 'Font tiers (12)'],
                ['countries', `All countries (${Object.keys(GREETINGS).length})`],
                ['notebook', 'Notebook'],
              ] as const
            ).map(([k, label]) => (
              <Tabs.Tab key={k} value={k}>
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </div>

        <div className="lab-row" style={{ marginTop: 'var(--space-xs)' }}>
          <ToggleGroup
            aria-label="Stamp style"
            value={[style]}
            // Single choice: ignore the empty value a second press would send.
            onValueChange={(v) => v[0] && setStyle(v[0] as StampStyle)}
          >
            {STAMP_STYLES.map((st) => (
              <Toggle key={st} value={st}>
                {st}
              </Toggle>
            ))}
          </ToggleGroup>
          <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(exportJson)}>
            Copy design JSON
          </Button>
        </div>

        <div style={{ marginTop: 'var(--space-xl)' }}>
          <Tabs.Panel value="notebook">
            <NotebookPreview stampDesign={stampDesign} notebookDesign={notebookDesign} />
          </Tabs.Panel>
          <Tabs.Panel value="styles">
            <StampGrid stamps={styleMatrix} design={stampDesign} paper={notebookDesign.pageColor} showTier />
          </Tabs.Panel>
          <Tabs.Panel value="tiers">
            <StampGrid stamps={tierStamps} design={stampDesign} paper={notebookDesign.pageColor} showTier />
          </Tabs.Panel>
          <Tabs.Panel value="countries">
            <StampGrid stamps={allStamps} design={stampDesign} paper={notebookDesign.pageColor} />
          </Tabs.Panel>
        </div>

        <Collapsible.Root style={{ marginTop: 'var(--space-xxl)' }}>
          <Collapsible.Trigger>
            Design JSON
            <Collapsible.Indicator>
              <ThemedIcon name="chevronRight" />
            </Collapsible.Indicator>
          </Collapsible.Trigger>
          <Collapsible.Panel>
            <pre className="lab-pre">{exportJson}</pre>
          </Collapsible.Panel>
        </Collapsible.Root>
      </Tabs.Root>
    </LabShell>
  );
}

function StampGrid({
  stamps,
  design,
  paper,
  showTier = false,
}: {
  stamps: Stamp[];
  design: StampDesign;
  /** The notebook's page colour, so the dial tunes the wells too. */
  paper: string;
  showTier?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-[var(--space-m)] sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {stamps.map((s) => (
        <figure key={s.id} className="flex flex-col items-center gap-[var(--space-xs)]">
          {/* Each cell gets its own square of notebook paper so a stamp is judged
              against what it'll actually sit on, not against the page background. */}
          <div className="lab-well w-full">
            <div className="relative grid aspect-square w-full place-items-center" style={{ backgroundColor: paper }}>
              <div className="h-[78%] w-[78%]">
                <GuestbookStamp stamp={s} design={design} />
              </div>
            </div>
          </div>
          <figcaption className="lab-stack-xxs text-center">
            <span className="block">{s.line}</span>
            <span className="lab-meta block">
              {s.country}
              {showTier ? ` · ${s.font}` : ''} · {s.color} · {s.style}
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

// The spread with a spray of stamps across it, plus working page-turn buttons —
// so the notebook can be judged in motion, not just as a still.
function NotebookPreview({
  stampDesign,
  notebookDesign,
}: {
  stampDesign: StampDesign;
  notebookDesign: NotebookDesign;
}) {
  const [turning, setTurning] = useState<'next' | 'prev' | null>(null);
  const [count, setCount] = useState(8);

  const spread = useMemo(() => {
    const codes = Object.keys(GREETINGS);
    // Deterministic scatter — a fixed lattice with a hash-based jitter, so the
    // layout doesn't reshuffle on every dial tweak and you can compare frames.
    return Array.from({ length: count }, (_, i) => {
      const s = makeStamp(codes[(i * 7) % codes.length], i, undefined, STAMP_STYLES[i % STAMP_STYLES.length]);
      const h = (i * 2654435761) % 1000;
      return {
        ...s,
        x: 0.1 + ((i % 4) * 0.26) + ((h % 40) / 1000),
        y: 0.18 + (Math.floor(i / 4) % 3) * 0.28 + ((h % 70) / 1400),
        rot: ((h % 33) - 16),
      };
    });
  }, [count]);

  const flip = (dir: 'next' | 'prev') => {
    if (turning) return;
    setTurning(dir);
    window.setTimeout(() => setTurning(null), notebookDesign.turnDuration * 1000);
  };

  return (
    <>
      <Notebook design={notebookDesign} turning={turning}>
        {spread.map((s) => (
          <div
            key={s.id}
            className="pointer-events-none absolute"
            style={{
              left: `${s.x * 100}%`,
              top: `${s.y * 100}%`,
              width: `${stampDesign.sizePct}%`,
              aspectRatio: '1',
              transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
            }}
          >
            <GuestbookStamp stamp={s} design={stampDesign} />
          </div>
        ))}
      </Notebook>

      <div className="lab-row" style={{ marginTop: 'var(--space-l)' }}>
        <Button variant="outline" onClick={() => flip('prev')} disabled={!!turning}>
          ← Turn back
        </Button>
        <Button variant="outline" onClick={() => flip('next')} disabled={!!turning}>
          Turn over →
        </Button>
        <Button variant="outline" onClick={() => setCount((c) => Math.max(0, c - 4))}>
          Fewer stamps
        </Button>
        <Button variant="outline" onClick={() => setCount((c) => Math.min(42, c + 4))}>
          More stamps
        </Button>
        <span className="lab-meta">{spread.length} on the spread</span>
      </div>
    </>
  );
}
