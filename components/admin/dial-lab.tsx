'use client';

import { useId, useState } from 'react';
import { ArcDial, ARC_DIAL_DEFAULTS, type ArcDialItem } from '@/components/arc-dial';
import { Button, Fieldset, Slider, Switch, Toggle, ToggleGroup } from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';
import { WORK_KINDS } from '@/lib/work/kinds';

// Design surface for the arc dial, the rotary picker that may replace the
// Writings tabs and the Preview filter row. The stage is the site's own black
// with the dial in production styling; the lab chrome around it is JdS System.

const PRESETS = {
  writings: {
    label: 'Writings tabs',
    items: [
      { value: 'cases', label: 'Cases' },
      { value: 'thoughts', label: 'Thoughts' },
      { value: 'resources', label: 'Tools' },
    ],
    start: 'cases',
  },
  preview: {
    label: 'Preview filter',
    items: [{ value: 'all', label: 'Work dump' }, ...WORK_KINDS.map(({ key, label }) => ({ value: key, label }))],
    start: 'all',
  },
  long: {
    label: 'Long list',
    items: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m) => ({
      value: m.toLowerCase(),
      label: m,
    })),
    start: 'jun',
  },
} satisfies Record<string, { label: string; items: ArcDialItem[]; start: string }>;
type PresetKey = keyof typeof PRESETS;

const ACCENTS = [
  ['#2ca152', 'Green'],
  ['#dd3430', 'Red'],
  ['#e9d80c', 'Yellow'],
  ['#ffffff', 'White'],
] as const;

type Opts = {
  spacing: number;
  radius: number; // 0 = auto
  ticksPerStep: number;
  stiffness: number;
  damping: number;
  mass: number;
  momentum: number;
  fade: number;
  sound: boolean;
  haptics: boolean;
  flip: boolean;
  straight: boolean;
  accent: string;
};

const DEFAULTS: Opts = {
  spacing: ARC_DIAL_DEFAULTS.spacing,
  radius: 0,
  ticksPerStep: ARC_DIAL_DEFAULTS.ticksPerStep,
  stiffness: ARC_DIAL_DEFAULTS.spring.stiffness,
  damping: ARC_DIAL_DEFAULTS.spring.damping,
  mass: ARC_DIAL_DEFAULTS.spring.mass,
  momentum: ARC_DIAL_DEFAULTS.momentum,
  fade: ARC_DIAL_DEFAULTS.fade,
  sound: ARC_DIAL_DEFAULTS.sound,
  haptics: ARC_DIAL_DEFAULTS.haptics,
  flip: false,
  straight: false,
  accent: ARC_DIAL_DEFAULTS.accent,
};

export function DialLab() {
  const [preset, setPreset] = useState<PresetKey>('preview');
  const [opts, setOpts] = useState<Opts>(DEFAULTS);
  const set = <K extends keyof Opts>(k: K, v: Opts[K]) => setOpts((p) => ({ ...p, [k]: v }));
  const { items, start } = PRESETS[preset];
  const [value, setValue] = useState<string>(start);
  const [changes, setChanges] = useState(0);

  const pickPreset = (k: PresetKey) => {
    setPreset(k);
    setValue(PRESETS[k].start);
  };

  const dialProps = {
    spacing: opts.spacing,
    ...(opts.radius ? { radius: opts.radius } : {}),
    ticksPerStep: opts.ticksPerStep,
    spring: { stiffness: opts.stiffness, damping: opts.damping, mass: opts.mass },
    momentum: opts.momentum,
    fade: opts.fade,
    sound: opts.sound,
    haptics: opts.haptics,
    flip: opts.flip,
    straight: opts.straight,
    accent: opts.accent,
  };
  const current = items.find((it) => it.value === value);

  return (
    <LabShell>
      <div className="mx-auto max-w-6xl lab-stack-xl">
        <header className="lab-stack-xs">
          <p className="lab-meta">Local only · not reachable in production</p>
          <h1 className="lab-title">Dial lab</h1>
          <p className="lab-copy">
            A rotary picker for tabs and filters. Drag it, fling it, swipe sideways on a trackpad, tap a label, or
            use the arrow keys. It ticks past detents, catches when you grab it mid-spin, and springs onto the
            nearest label. Tune here, then copy the props.
          </p>
        </header>

        <section className="lab-stack-s">
          <div className="flex flex-wrap items-baseline justify-between gap-x-[var(--space-s)]">
            <h2 className="lab-heading">Stage</h2>
            <p className="lab-meta tabular-nums">
              value: {value} · changes: {changes}
            </p>
          </div>
          {/* The site's own surface, so the dial is judged as it'll ship. */}
          <div className="overflow-hidden rounded-[var(--radius-m,12px)] bg-black px-0 pb-10 pt-16 text-white">
            <ArcDial
              key={preset}
              items={items}
              value={value}
              onValueChange={(v) => {
                setValue(v);
                setChanges((c) => c + 1);
              }}
              aria-label={PRESETS[preset].label}
              {...dialProps}
            />
            <div
              key={value}
              role="tabpanel"
              className="mx-auto mt-8 max-w-md animate-[dial-panel_380ms_cubic-bezier(.2,.8,.2,1)] text-center font-sans text-white/80"
            >
              <p className="text-2xl">{current?.label}</p>
              <p className="mt-2 text-sm text-white/40">Content for this tab swaps in on release.</p>
            </div>
          </div>
          <style>{`@keyframes dial-panel{from{opacity:0;transform:translateY(6px);filter:blur(3px)}to{opacity:1;transform:none;filter:none}}`}</style>
        </section>

        <section className="lab-stack-s">
          <h2 className="lab-heading">Narrow</h2>
          <p className="lab-meta">Phone width, same props</p>
          <div className="mx-auto w-[375px] max-w-full overflow-hidden rounded-[var(--radius-m,12px)] bg-black pb-6 pt-10 text-white">
            <ArcDial
              key={preset}
              items={items}
              value={value}
              onValueChange={setValue}
              aria-label={`${PRESETS[preset].label} (narrow)`}
              {...dialProps}
            />
          </div>
        </section>

        <section className="grid gap-[var(--space-l)] md:grid-cols-3">
          <Group title="Content">
            <Segmented
              label="Items"
              value={preset}
              options={Object.entries(PRESETS).map(([k, p]) => [k as PresetKey, p.label] as const)}
              onChange={pickPreset}
            />
            <Segmented label="Needle" value={opts.accent} options={ACCENTS} onChange={(v) => set('accent', v)} />
            <Switch.Row>
              <Switch.Root checked={opts.flip} onCheckedChange={(v) => set('flip', v)} />
              <Switch.Label>Flip (hang from above)</Switch.Label>
            </Switch.Row>
            <Switch.Row>
              <Switch.Root checked={opts.straight} onCheckedChange={(v) => set('straight', v)} />
              <Switch.Label>Straight (flat ruler)</Switch.Label>
            </Switch.Row>
            <Switch.Row>
              <Switch.Root checked={opts.sound} onCheckedChange={(v) => set('sound', v)} />
              <Switch.Label>Detent clicks</Switch.Label>
            </Switch.Row>
            <Switch.Row>
              <Switch.Root checked={opts.haptics} onCheckedChange={(v) => set('haptics', v)} />
              <Switch.Label>Haptics (Android)</Switch.Label>
            </Switch.Row>
          </Group>

          <Group title="Geometry">
            <Range label="Spacing" value={opts.spacing} min={70} max={200} step={1} unit="px" onChange={(v) => set('spacing', v)} />
            <Range
              label={opts.radius ? 'Radius' : 'Radius (auto)'}
              value={opts.radius}
              min={0}
              max={1200}
              step={10}
              unit="px"
              onChange={(v) => set('radius', v < 200 ? 0 : v)}
            />
            <Range label="Ticks per step" value={opts.ticksPerStep} min={1} max={8} step={1} onChange={(v) => set('ticksPerStep', v)} />
            <Range label="Edge fade" value={opts.fade} min={0} max={0.45} step={0.01} onChange={(v) => set('fade', v)} />
          </Group>

          <Group title="Feel">
            <Range label="Stiffness" value={opts.stiffness} min={60} max={900} step={10} onChange={(v) => set('stiffness', v)} />
            <Range label="Damping" value={opts.damping} min={6} max={60} step={1} onChange={(v) => set('damping', v)} />
            <Range label="Mass" value={opts.mass} min={0.3} max={3} step={0.1} onChange={(v) => set('mass', v)} />
            <Range label="Momentum" value={opts.momentum} min={0} max={0.5} step={0.01} unit="s" onChange={(v) => set('momentum', v)} />
            <Button onClick={() => setOpts(DEFAULTS)}>Reset</Button>
          </Group>
        </section>

        <section className="lab-stack-s">
          <h2 className="lab-heading">Props</h2>
          <pre className="lab-pre">{JSON.stringify(dialProps, null, 2)}</pre>
        </section>
      </div>
    </LabShell>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Fieldset.Root className="min-w-0">
      <Fieldset.Legend>{title}</Fieldset.Legend>
      <div className="flex flex-col gap-[var(--space-m)]" style={{ marginTop: 'var(--space-s)' }}>
        {children}
      </div>
    </Fieldset.Root>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  const digits = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  return (
    <Slider.Root value={value} min={min} max={max} step={step} onValueChange={(v) => onChange(v as number)} className="w-full">
      <Slider.Heading>
        <Slider.Label>{label}</Slider.Label>
        <Slider.Value className="tabular-nums">{(_, values) => `${values[0].toFixed(digits)}${unit}`}</Slider.Value>
      </Slider.Heading>
      <Slider.Control>
        <Slider.Track>
          <Slider.Indicator />
          <Slider.Thumb aria-label={label} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}

function Segmented<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: readonly (readonly [V, string])[];
  onChange: (v: V) => void;
}) {
  const id = useId();
  return (
    <div className="lab-stack-xs">
      <ToggleGroup.Label id={id} className="block">
        {label}
      </ToggleGroup.Label>
      <ToggleGroup
        aria-labelledby={id}
        value={[value]}
        onValueChange={(v) => v[0] && onChange(v[0] as V)}
        className="flex-wrap"
      >
        {options.map(([v, text]) => (
          <Toggle key={v} value={v}>
            {text}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  );
}
