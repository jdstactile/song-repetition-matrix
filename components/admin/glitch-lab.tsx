'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { Shuffle } from 'lucide-react';
import { Button, Fieldset, Meter, Separator, Slider, Switch, ThemedIcon, Toggle, ToggleGroup } from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';
import { GlitchLoader, type GlitchFrameInfo, type LoaderPhase } from '@/components/loader-lab/glitch-loader';
import { GLITCH_PRESETS, type GlitchPresetName } from '@/components/loader-lab/glitch-engine';
import { createLcdSwinger } from '@/components/loader-lab/lcd-swinger';
import { PalettePicker } from '@/components/loader-lab/palette-picker';
import { TUBE_RIG_INFO, TUBE_RIGS, type TubeOptions, type TubeRig } from '@/components/loader-lab/neon-tube';
import { resolvePalette, type FrameSource, type LoaderPalette } from '@/components/loader-lab/shared';

const PHASES: LoaderPhase[] = ['enter', 'loop', 'exit', 'done'];

type SourceName = 'lcd' | 'segment' | 'solid';

type Settings = {
  source: SourceName;
  /** Show the swinger. Off = an empty screen, so only the glitch (and tube) play. */
  swinger: boolean;
  /** Palette preset name or a custom '#rrggbb' accent. */
  color: string;
  squiggle: boolean;
  squiggleColors: 'figma' | 'palette';
  squiggleAt: number;
  tubeRig: TubeRig;
  tubeDuration: number;
  preset: GlitchPresetName;
  intensity: number;
  stepFps: number;
  burstEvery: number;
  size: number;
  grain: number;
  seed: number;
  loadMs: number;
  scanlines: boolean;
  grid: boolean;
  sustained: boolean;
  reduced: boolean;
  autoReplay: boolean;
};

const DEFAULTS: Settings = {
  source: 'lcd',
  swinger: false,
  color: 'ice',
  squiggle: true,
  squiggleColors: 'figma',
  squiggleAt: 0.4,
  tubeRig: 'slither',
  tubeDuration: 1.8,
  preset: 'gridCorrupt',
  intensity: 0.85,
  stepFps: 15,
  burstEvery: 1.8,
  size: 220,
  grain: 2,
  seed: 7,
  loadMs: 3600,
  scanlines: true,
  grid: true,
  sustained: false,
  reduced: false,
  autoReplay: true,
};

export function GlitchLab() {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const set = useCallback(<K extends keyof Settings>(key: K, v: Settings[K]) => setS((p) => ({ ...p, [key]: v })), []);

  // ---- Focus stage lifecycle ----
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<LoaderPhase>('enter');
  const kRef = useRef<HTMLSpanElement | null>(null);
  const tRef = useRef<HTMLSpanElement | null>(null);
  const meterRef = useRef<HTMLDivElement | null>(null);

  const replay = useCallback(() => {
    setReady(false);
    setPhase('enter');
    setRun((r) => r + 1);
  }, []);
  const reshuffle = useCallback(() => setS((p) => ({ ...p, seed: (p.seed * 48271 + 11) % 9973 })), []);

  // "Page finished loading" after the simulated load time.
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), s.loadMs);
    return () => window.clearTimeout(id);
  }, [run, s.loadMs]);

  useEffect(() => {
    if (phase !== 'done' || !s.autoReplay) return;
    const id = window.setTimeout(replay, 2400);
    return () => window.clearTimeout(id);
  }, [phase, s.autoReplay, replay]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
      if (e.key === 'r') replay();
      if (e.key === 's') reshuffle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [replay, reshuffle]);

  const onFrame = useCallback((f: GlitchFrameInfo) => {
    if (kRef.current) kRef.current.textContent = f.k.toFixed(2);
    if (tRef.current) tRef.current.textContent = f.t.toFixed(1).padStart(4, '0');
    setMeter(meterRef.current, f.k);
  }, []);

  const palette = useMemo(() => resolvePalette(s.color), [s.color]);
  // Stable identity: the loader re-rigs the tube whenever this object changes.
  const tube = useMemo(() => ({ rig: s.tubeRig, duration: s.tubeDuration }), [s.tubeRig, s.tubeDuration]);
  const sources = useMemo(() => makeSources(palette), [palette]);
  const shared = {
    source: s.swinger ? sources[s.source] : sources.none,
    palette,
    squiggle: s.squiggle,
    squiggleColors: s.squiggleColors,
    squiggleAt: s.squiggleAt,
    tube,
    intensity: s.intensity,
    stepFps: s.stepFps,
    burstEvery: s.burstEvery,
    seed: s.seed,
    grain: s.grain,
    scanlines: s.scanlines,
    grid: s.grid,
    rhythm: s.sustained ? ('sustained' as const) : ('bursts' as const),
    reducedMotion: s.reduced ? true : ('auto' as const),
  };

  return (
    <LabShell>
      <style>{PAGE_IN_CSS}</style>
      <div className="mx-auto max-w-[1400px]">
        <header className="lab-stack-xs">
          <p className="lab-meta">Dev only · loader lab · /admin/glitch-lab</p>
          <h1 className="lab-title">Glitch lab</h1>
          <p className="lab-copy">
            Page-loader corruption for the LCD swinger. Every preset steps rather than eases: one seeded frame per step,
            held, then the next. Calm holds, short violent bursts, green only.
          </p>
          <p className="lab-meta lab-row">
            <span>
              <Kbd>R</Kbd> replay
            </span>
            <span>
              <Kbd>S</Kbd> reshuffle seed
            </span>
          </p>
        </header>

        {/* ---- Focus stage ---- */}
        <section aria-labelledby="glab-stage" className="lab-stack-s" style={{ marginTop: 'var(--space-xxl)' }}>
          <SectionHead id="glab-stage" title="Full-page loader" note="enter → loop → exit, then the page glitches in" />
          <div className="grid gap-[var(--space-xl)] lg:grid-cols-[minmax(0,1fr)_360px]">
            {/* Sticky so the stage stays in view while scrolling the (long) controls. */}
            <div className="lab-stack-s min-w-0 self-start lg:sticky lg:top-[var(--space-m)]">
              <div className="lab-row">
                <ol className="lab-row" aria-label="Loader phase" style={{ gap: 'var(--space-xxs)' }}>
                  {PHASES.map((p, i) => (
                    <li key={p} className="lab-row" style={{ gap: 'var(--space-xxs)' }}>
                      <PhaseChip state={p === phase ? 'active' : PHASES.indexOf(phase) > i ? 'past' : 'next'}>{p}</PhaseChip>
                      {i < PHASES.length - 1 && (
                        <span className="lab-meta" aria-hidden>
                          →
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
                <Readout label="t">
                  <span ref={tRef}>00.0</span>s
                </Readout>
                <Readout label="k">
                  <span ref={kRef}>0.00</span>
                </Readout>
                <KMeter ref={meterRef} className="hidden sm:flex" style={{ width: '6rem' }} />
                <span className="flex-1" />
                <Button variant="primary" onClick={replay}>
                  <ThemedIcon name="rotateLeft" aria-hidden />
                  Replay enter → loop → exit
                </Button>
              </div>

              {/* The stage itself is artwork: the public site's dark page under the loader. */}
              <div className="lab-well">
                <div className="relative aspect-[16/10] w-full overflow-hidden" style={{ backgroundColor: SITE_BG }}>
                  <FakePage key={`page-${run}`} variant={phase === 'enter' ? 'from' : 'to'} revealed={phase === 'done'} />
                  {phase !== 'done' && (
                    <GlitchLoader
                      key={run}
                      fill
                      preset={s.preset}
                      size={s.size}
                      done={ready}
                      minLoop={400}
                      onPhase={setPhase}
                      onFrame={onFrame}
                      label="Loading page"
                      {...shared}
                    />
                  )}
                  <span
                    className="lab-meta pointer-events-none absolute"
                    style={{ left: 'var(--space-xs)', bottom: 'var(--space-xs)' }}
                  >
                    {phase === 'done' ? 'page ready' : `loading · ${s.preset} · seed ${s.seed}`}
                  </span>
                </div>
              </div>
            </div>

            <Controls s={s} set={set} reshuffle={reshuffle} />
          </div>
        </section>

        {/* ---- Preset grid ---- */}
        <section aria-labelledby="glab-presets" className="lab-stack-s" style={{ marginTop: 'var(--space-xxl)' }}>
          <SectionHead id="glab-presets" title="Presets" note="every preset live · shared controls · paused offscreen" />
          <div className="grid gap-[var(--space-m)] sm:grid-cols-2 lg:grid-cols-4">
            {GLITCH_PRESETS.map((p, i) => (
              <PresetCard
                key={p.name}
                index={i}
                name={p.name}
                label={p.label}
                blurb={p.blurb}
                active={p.name === s.preset}
                onPick={() => set('preset', p.name)}
                loaderProps={shared}
              />
            ))}
          </div>
        </section>

        <footer className="lab-stack-s" style={{ marginTop: 'var(--space-xxl)' }}>
          <Separator />
          <p className="lab-meta">
            source · <code className="lab-code">components/loader-lab/lcd-swinger.ts</code> · engine ·{' '}
            <code className="lab-code">components/loader-lab/glitch-engine.ts</code>
          </p>
        </footer>
      </div>
    </LabShell>
  );
}

// ---------------------------------------------------------------------------

type SharedLoaderProps = {
  source: FrameSource;
  palette: LoaderPalette;
  squiggle: boolean;
  squiggleColors: 'figma' | 'palette';
  squiggleAt: number;
  tube: Partial<TubeOptions>;
  intensity: number;
  stepFps: number;
  burstEvery: number;
  seed: number;
  grain: number;
  scanlines: boolean;
  grid: boolean;
  rhythm: 'bursts' | 'sustained';
  reducedMotion: boolean | 'auto';
};

function PresetCard({
  index,
  name,
  label,
  blurb,
  active,
  onPick,
  loaderProps,
}: {
  index: number;
  name: GlitchPresetName;
  label: string;
  blurb: string;
  active: boolean;
  onPick: () => void;
  loaderProps: SharedLoaderProps;
}) {
  const [run, setRun] = useState(0);
  const meterRef = useRef<HTMLDivElement | null>(null);
  const onFrame = useCallback((f: GlitchFrameInfo) => setMeter(meterRef.current, f.k), []);

  return (
    // lab-card surface; the preset on stage takes the shared selected treatment.
    <figure
      className="lab-card"
      data-selected={active || undefined}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-xs)',
        margin: 0,
        padding: 'var(--space-xxs) var(--space-xxs) var(--space-s)',
      }}
    >
      <div
        className="relative aspect-square w-full overflow-hidden"
        style={{ backgroundColor: loaderProps.palette.bg, borderRadius: 'var(--radius-s)' }}
      >
        <GlitchLoader
          key={run}
          fill
          preset={name}
          size={200}
          onFrame={onFrame}
          label={`${label} preview`}
          {...loaderProps}
          // Cards differ from each other even on a shared seed.
          seed={loaderProps.seed * 31 + index}
        />
      </div>
      <figcaption className="flex flex-col gap-[var(--space-xs)]" style={{ paddingInline: 'var(--space-xs)' }}>
        <KMeter ref={meterRef} style={{ width: '100%' }} />
        <span className="lab-stack-xxs">
          <span className="block" style={{ fontWeight: 'var(--weight-body-medium)' }}>
            {name}
          </span>
          <span className="block" style={{ color: 'var(--cte-text-muted)' }}>
            {blurb}
          </span>
        </span>
        <span className="lab-row">
          <Button
            variant="ghost"
            onClick={() => setRun((r) => r + 1)}
            aria-label={`Replay ${label} enter`}
            title="Replay enter"
          >
            <ThemedIcon name="rotateLeft" aria-hidden />
          </Button>
          <Toggle aria-label={`Stage ${label}`} pressed={active} onPressedChange={(on) => on && onPick()}>
            {active ? 'On stage' : 'Stage'}
          </Toggle>
        </span>
      </figcaption>
    </figure>
  );
}

// ---------------------------------------------------------------------------

function Controls({
  s,
  set,
  reshuffle,
}: {
  s: Settings;
  set: <K extends keyof Settings>(key: K, v: Settings[K]) => void;
  reshuffle: () => void;
}) {
  return (
    <aside className="lab-stack-l min-w-0" aria-label="Glitch controls">
      <Group title="Source">
        <SwitchRow label="Swing animation" on={s.swinger} onChange={(v) => set('swinger', v)} />
        <Choices
          disabled={!s.swinger}
          label="Source"
          value={s.source}
          onChange={(v) => set('source', v)}
          options={(Object.keys(SOURCE_LABELS) as SourceName[]).map((k) => [k, SOURCE_LABELS[k]])}
        />
      </Group>

      <Group title="Colour">
        <PalettePicker value={s.color} onChange={(v) => set('color', v)} />
      </Group>

      <Group title="Neon tube">
        <SwitchRow label="Sweep once mid-loop" on={s.squiggle} onChange={(v) => set('squiggle', v)} />
        <Choices
          label="Tube colours"
          value={s.squiggleColors}
          onChange={(v) => set('squiggleColors', v)}
          options={[
            ['figma', 'Figma gradient'],
            ['palette', 'Palette'],
          ]}
        />
        <Range label="Starts after" value={s.squiggleAt} min={0} max={2} step={0.1} onChange={(v) => set('squiggleAt', v)} fmt={(v) => `${v.toFixed(1)} s`} disabled={!s.squiggle} />
        <Choices
          label="Tube rig"
          value={s.tubeRig}
          onChange={(v) => set('tubeRig', v)}
          options={TUBE_RIGS.map((r) => [r, TUBE_RIG_INFO[r].label])}
        />
        <Range label="Sweep time" value={s.tubeDuration} min={0.8} max={3.5} step={0.1} onChange={(v) => set('tubeDuration', v)} fmt={(v) => `${v.toFixed(1)} s`} disabled={!s.squiggle} />
      </Group>

      <Group title="Preset">
        <Choices
          label="Preset"
          value={s.preset}
          onChange={(v) => set('preset', v)}
          options={GLITCH_PRESETS.map((p) => [p.name, p.name])}
        />
      </Group>

      <Group title="Signal">
        <Range label="Intensity" value={s.intensity} min={0} max={1} step={0.01} onChange={(v) => set('intensity', v)} fmt={(v) => v.toFixed(2)} />
        <Range label="Step rate" value={s.stepFps} min={6} max={30} step={1} onChange={(v) => set('stepFps', v)} fmt={(v) => `${v} fps`} />
        <Range
          label="Burst every"
          value={s.burstEvery}
          min={0.6}
          max={5}
          step={0.1}
          onChange={(v) => set('burstEvery', v)}
          fmt={(v) => `${v.toFixed(1)} s`}
          disabled={s.sustained}
        />
        <div className="lab-row justify-between">
          <Readout label="Seed">{String(s.seed).padStart(4, '0')}</Readout>
          <Button variant="secondary" onClick={reshuffle}>
            <Shuffle size="1em" aria-hidden />
            Reshuffle
          </Button>
        </div>
      </Group>

      <Group title="Frame">
        <Range label="Figure" value={s.size} min={80} max={420} step={10} onChange={(v) => set('size', v)} fmt={(v) => `${v} px`} />
        <Range label="Grain" value={s.grain} min={1} max={6} step={0.5} onChange={(v) => set('grain', v)} fmt={(v) => `${v} dpx`} />
        <Range label="Load time" value={s.loadMs} min={500} max={6000} step={100} onChange={(v) => set('loadMs', v)} fmt={(v) => `${(v / 1000).toFixed(1)} s`} />
      </Group>

      <Group title="Overlay & mode">
        <SwitchRow label="Scanlines" on={s.scanlines} onChange={(v) => set('scanlines', v)} />
        <SwitchRow label="Grid / ticks" on={s.grid} onChange={(v) => set('grid', v)} />
        <SwitchRow label="Sustained (no holds)" on={s.sustained} onChange={(v) => set('sustained', v)} />
        <SwitchRow label="Reduced motion" on={s.reduced} onChange={(v) => set('reduced', v)} />
        <SwitchRow label="Auto replay stage" on={s.autoReplay} onChange={(v) => set('autoReplay', v)} />
      </Group>
    </aside>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Fieldset.Root>
      <Fieldset.Legend>{title}</Fieldset.Legend>
      {children}
    </Fieldset.Root>
  );
}

/** Single-choice segmented control. A second press on the current item would
 *  send an empty value; ignore it so there is always a selection. */
function Choices<V extends string>({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: V;
  onChange: (v: V) => void;
  options: [V, string][];
  disabled?: boolean;
}) {
  return (
    <ToggleGroup aria-label={label} disabled={disabled} value={[value]} onValueChange={(v) => v[0] && onChange(v[0] as V)} className="flex-wrap">
      {options.map(([k, text]) => (
        <Toggle key={k} value={k}>
          {text}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
  fmt,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  fmt: (v: number) => string;
  disabled?: boolean;
}) {
  return (
    <Slider.Root
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onValueChange={(v) => onChange(v as number)}
      style={{ width: '100%' }}
    >
      <Slider.Heading>
        <Slider.Label>{label}</Slider.Label>
        <Slider.Value className="tabular-nums">{(_, values) => fmt(values[0])}</Slider.Value>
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

function SwitchRow({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch.Row>
      <Switch.Root checked={on} onCheckedChange={onChange} />
      <Switch.Label>{label}</Switch.Label>
    </Switch.Row>
  );
}

function SectionHead({ id, title, note }: { id: string; title: string; note: string }) {
  return (
    <div className="lab-stack-xxs">
      <h2 id={id} className="lab-heading">
        {title}
      </h2>
      <p className="lab-meta">{note}</p>
    </div>
  );
}

/** Read-only loader state, so metadata type rather than a control surface. */
function PhaseChip({ state, children }: { state: 'past' | 'active' | 'next'; children: ReactNode }) {
  return (
    <span
      className="lab-meta"
      aria-current={state === 'active' ? 'step' : undefined}
      style={{
        borderRadius: 'var(--radius-xs)',
        padding: '0 var(--space-xxs)',
        background: state === 'active' ? 'var(--cte-accent)' : 'transparent',
        color: state === 'active' ? 'var(--cte-accent-text)' : state === 'past' ? 'var(--cte-text)' : 'var(--cte-text-muted)',
      }}
    >
      {children}
    </span>
  );
}

function Readout({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="lab-meta tabular-nums">
      {label} <span style={{ color: 'var(--cte-text)' }}>{children}</span>
    </span>
  );
}

/** The live k value, written per frame through the ref (no re-render). Uses the
 *  themed Meter parts for the look; hidden from assistive tech because the k
 *  readout beside it carries the number. */
function KMeter({
  ref,
  className,
  style,
}: {
  ref: Ref<HTMLDivElement>;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Meter.Root value={0} aria-hidden className={className} style={style}>
      <Meter.Track>
        <Meter.Indicator ref={ref} />
      </Meter.Track>
    </Meter.Root>
  );
}

// Meter.Indicator owns `width` from its (fixed) value prop; React leaves the
// imperative write alone until that prop changes, which it never does.
function setMeter(el: HTMLDivElement | null, k: number) {
  if (el) el.style.width = `${(k * 100).toFixed(1)}%`;
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd
      className="lab-code"
      style={{
        marginInlineEnd: 'var(--space-xxs)',
        padding: '0 var(--space-xxs)',
        borderRadius: 'var(--radius-xs)',
        background: 'var(--cte-surface-muted)',
        color: 'var(--cte-text)',
      }}
    >
      {children}
    </kbd>
  );
}

// ---------------------------------------------------------------------------
// Sources. The real one is the LCD swinger; `solid` is a bold, filled test
// silhouette so you can judge what each preset does to a big solid shape
// (the reference's head silhouettes) independent of the swinger's styling.

const makeSolidSwinger = (G: LoaderPalette): FrameSource => (ctx, w, h, t) => {
  ctx.fillStyle = G.bg;
  ctx.fillRect(0, 0, w, h);
  const u = Math.min(w, h);
  const a = Math.sin(t * 2.2) * 0.55;
  ctx.save();
  ctx.translate(w / 2, u * 0.04);
  ctx.rotate(a);
  const L = u * 0.6;
  // Ropes.
  ctx.fillStyle = G.mid;
  ctx.fillRect(-u * 0.13, 0, u * 0.025, L);
  ctx.fillRect(u * 0.105, 0, u * 0.025, L);
  // Seat.
  ctx.fillStyle = G.hot;
  ctx.fillRect(-u * 0.16, L, u * 0.32, u * 0.035);
  // Body, leaning back into the swing.
  ctx.save();
  ctx.translate(0, L);
  ctx.rotate(-a * 0.5);
  ctx.beginPath();
  ctx.moveTo(-u * 0.09, 0);
  ctx.lineTo(-u * 0.08, -u * 0.26);
  ctx.lineTo(u * 0.07, -u * 0.28);
  ctx.lineTo(u * 0.09, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -u * 0.35, u * 0.075, 0, Math.PI * 2);
  ctx.fill();
  // Legs: thigh forward, shin down (kicking with the swing).
  const kick = Math.max(0, Math.cos(t * 2.2)) * 0.6;
  ctx.fillRect(-u * 0.02, -u * 0.04, u * 0.22, u * 0.07);
  ctx.save();
  ctx.translate(u * 0.18, 0);
  ctx.rotate(-kick);
  ctx.fillRect(-u * 0.035, -u * 0.02, u * 0.07, u * 0.2);
  ctx.restore();
  ctx.restore();
  ctx.restore();
};

const SOURCE_LABELS: Record<SourceName, string> = {
  lcd: 'LCD · pixel',
  segment: 'LCD · segment',
  solid: 'Test · solid',
};

// Sources are built per palette: the swinger bakes its colours into sprites.
function makeSources(palette: LoaderPalette): Record<SourceName | 'none', FrameSource> {
  return {
    // Swing animation off: just the empty screen for the glitch to corrupt.
    none: (ctx, w, h) => {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);
    },
    lcd: createLcdSwinger({ style: 'pixel', palette }),
    segment: createLcdSwinger({ style: 'segment', palette }),
    solid: makeSolidSwinger(palette),
  };
}

// ---------------------------------------------------------------------------
// Stand-in page the loader sits over. `from` is the page being left, `to` the
// page being loaded; on `revealed` the new page glitches in with stepped
// clip/offset keyframes (no easing — same language as the loader).

// The fake page imitates the public site on purpose, so it keeps the site's own
// colours and type rather than the lab theme.
const SITE_BG = '#0B0B0B';
const SITE_FG = '#EDEAE0';
const SITE_MUTED = 'rgba(237,234,224,0.5)';
const SITE_RULE = 'rgba(237,234,224,0.12)';
const SITE_LABEL = 'font-mono text-[10px] uppercase tracking-[0.22em]';

function FakePage({ variant, revealed }: { variant: 'from' | 'to'; revealed: boolean }) {
  const to = variant === 'to';
  return (
    <div
      className={`absolute inset-0 flex flex-col p-[4%] ${revealed ? 'glab-page-in' : ''}`}
      style={{ color: SITE_FG }}
      aria-hidden
    >
      <div className="flex items-center justify-between">
        <span className={SITE_LABEL} style={{ color: SITE_FG }}>
          Joydeep Sengupta
        </span>
        <span className={`flex gap-5 ${SITE_LABEL}`} style={{ color: SITE_MUTED }}>
          <span style={{ color: to ? SITE_FG : SITE_MUTED }}>Work</span>
          <span style={{ color: to ? SITE_MUTED : SITE_FG }}>About</span>
          <span>Writing</span>
        </span>
      </div>
      <p className={`mt-[7%] ${SITE_LABEL}`} style={{ color: SITE_MUTED }}>
        {to ? '/work · 12 projects' : '/about'}
      </p>
      <h3 className="mt-2 font-pixel text-[clamp(28px,5vw,64px)] leading-none">{to ? 'Selected work' : 'Hello, again'}</h3>
      <div className="mt-auto grid grid-cols-3 gap-[2%]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <div
              className="aspect-[4/3] w-full"
              style={{
                background: to
                  ? ['#1d2a22', '#2a2320', '#1f2230'][i]
                  : 'rgba(237,234,224,0.05)',
                boxShadow: `inset 0 0 0 1px ${SITE_RULE}`,
              }}
            />
            <span className={SITE_LABEL} style={{ color: SITE_MUTED }}>
              {to ? ['Cassi', 'Tactile Create', 'Deterge'][i] : ['Bio', 'Inspiration', 'Contact'][i]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const PAGE_IN_CSS = `
@keyframes glab-page-in {
  0%   { clip-path: inset(0 0 100% 0); transform: translateX(0); }
  12%  { clip-path: inset(12% 0 61% 0); transform: translateX(-3%); }
  24%  { clip-path: inset(0 0 38% 0);   transform: translateX(2%); }
  36%  { clip-path: inset(44% 0 8% 0);  transform: translateX(-1%); }
  48%  { clip-path: inset(0 0 22% 0);   transform: translateX(4%); }
  60%  { clip-path: inset(0 0 0 0);     transform: translateX(-0.6%); }
  72%  { clip-path: inset(30% 0 52% 0); transform: translateX(1.5%); }
  84%  { clip-path: inset(0 0 0 0);     transform: translateX(0.4%); }
  100% { clip-path: inset(0 0 0 0);     transform: translateX(0); }
}
.glab-page-in { animation: glab-page-in 520ms steps(1, end) both; }
@media (prefers-reduced-motion: reduce) { .glab-page-in { animation: none; } }
`;
