'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  createLcdSwinger,
  LCD_STYLE_DEFAULTS,
  LCD_STYLE_INFO,
  LCD_STYLES,
  type LcdFrame,
  type LcdPhase,
  type LcdStyle,
  type ResolvedLcdOptions,
} from '@/components/loader-lab/lcd-swinger';
import { LcdSwingerLoader } from '@/components/loader-lab/lcd-swinger-loader';
import { PalettePicker } from '@/components/loader-lab/palette-picker';
import { resolvePalette } from '@/components/loader-lab/shared';
import { Button, Collapsible, Fieldset, Slider, ThemedIcon, Toggle, ToggleGroup } from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';

// The LCD bezel is part of the artwork (the dark glass every panel is judged
// on), not lab chrome, so it keeps its own near-black rather than a theme token.
const BEZEL = '#050505';

const STAGE = 432;
const STRIP = 76;

type StageOptions = Omit<ResolvedLcdOptions, 'phase' | 'exitAt'>;

const stageDefaults = (style: LcdStyle): StageOptions => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { phase, exitAt, ...rest } = LCD_STYLE_DEFAULTS[style];
  return rest;
};

export function SwingLab() {
  const [opts, setOpts] = useState<StageOptions>(() => stageDefaults('segment'));
  const set = <K extends keyof StageOptions>(k: K, v: StageOptions[K]) => setOpts((p) => ({ ...p, [k]: v }));
  // Colour is independent of style: switching style keeps the chosen palette.
  const [color, setColor] = useState('green');
  const focus = (style: LcdStyle) => setOpts((p) => ({ ...stageDefaults(style), palette: p.palette }));
  const pickColor = (v: string) => {
    setColor(v);
    set('palette', resolvePalette(v));
  };

  const exportJson = JSON.stringify(opts, null, 2);

  return (
    <LabShell>
      <div className="mx-auto max-w-6xl lab-stack-xl">
        <header className="lab-stack-xs">
          <p className="lab-meta">Local only · not reachable in production</p>
          <h1 className="lab-title">Swing lab</h1>
          <p className="lab-copy">
            A person on a swing, drawn like a handheld LCD toy: a few fixed poses printed on the glass, one lit at a
            time, the rest left as ghost segments. These are the frame sources the glitch loaders corrupt — tune here,
            then copy the options into <code className="lab-code">createLcdSwinger()</code>.
          </p>
        </header>

        {/* Every style, live */}
        <Section title="Styles" note="Each running enter → loop → exit on repeat · click to focus">
          <div className="grid grid-cols-2 gap-[var(--space-xs)] sm:grid-cols-3 lg:grid-cols-5">
            {LCD_STYLES.map((style) => {
              const d = LCD_STYLE_DEFAULTS[style];
              const active = opts.style === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => focus(style)}
                  aria-pressed={active}
                  data-selected={active || undefined}
                  className="lab-card flex flex-col gap-[var(--space-xxs)] text-left"
                  style={{ padding: 'var(--space-xs)' }}
                >
                  <Bezel>
                    <LcdSwingerLoader
                      options={{ style, phase: 'cycle', palette: opts.palette }}
                      size={168}
                      className="aspect-square max-w-full !h-auto"
                    />
                  </Bezel>
                  <span className="block" style={{ marginTop: 'var(--space-xxs)' }}>
                    {LCD_STYLE_INFO[style].label}
                  </span>
                  <span className="lab-meta block">
                    {d.steps} positions · {d.persistence}ms lag
                  </span>
                  <span className="lab-copy block">{LCD_STYLE_INFO[style].blurb}</span>
                </button>
              );
            })}
          </div>
        </Section>

        {/* Focus stage + controls */}
        <Section title="Focus" note={`${LCD_STYLE_INFO[opts.style].label} · ${opts.steps} arc positions`}>
          <FocusStage opts={opts} />
          <Controls opts={opts} set={set} focus={focus} color={color} pickColor={pickColor} />
        </Section>

        <Section title="Pose strip" note="Every segment printed on the panel, lit one at a time">
          <PoseStrip opts={opts} />
        </Section>

        <Collapsible.Root>
          <Collapsible.Trigger>
            Options JSON
            <Collapsible.Indicator>
              <ThemedIcon name="chevronRight" />
            </Collapsible.Indicator>
          </Collapsible.Trigger>
          <Collapsible.Panel>
            <div className="flex items-start gap-[var(--space-xs)]">
              <pre className="lab-pre flex-1">{exportJson}</pre>
              <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(exportJson)}>
                <ThemedIcon name="copy" />
                Copy
              </Button>
            </div>
          </Collapsible.Panel>
        </Collapsible.Root>
      </div>
    </LabShell>
  );
}

// ---------------------------------------------------------------------------

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section className="lab-stack-s" aria-labelledby={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-[var(--space-s)]">
        <h2 id={id} className="lab-heading">
          {title}
        </h2>
        {note && <p className="lab-meta">{note}</p>}
      </div>
      {children}
    </section>
  );
}

// A dark bezel around the glass so every panel is judged as a little screen.
function Bezel({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="block p-2"
      style={{ backgroundColor: BEZEL, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.6)' }}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------

function FocusStage({ opts }: { opts: StageOptions }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  // Swinger is rebuilt when the design changes; the timeline lives outside it
  // so tweaking a slider doesn't restart the swing.
  const swinger = useMemo(() => createLcdSwinger({ ...opts, phase: 'enter' }), [opts]);
  const timeline = useRef<{ start: number; phase: LcdPhase; exitAt: number | null }>({
    start: 0,
    phase: 'enter',
    exitAt: null,
  });
  const [mode, setMode] = useState<string>('enter → loop');

  const now = () => (performance.now() - timeline.current.start) / 1000;
  const play = (phase: LcdPhase, exitAt: number | null, label: string) => {
    timeline.current = { start: performance.now(), phase, exitAt };
    setMode(label);
  };

  useEffect(() => {
    if (timeline.current.start === 0) timeline.current.start = performance.now();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = STAGE * dpr;
    canvas.height = STAGE * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lit = new Int16Array(2);
    let raf = 0;
    let lastText = '';
    const frame = () => {
      const tl = timeline.current;
      const t = (performance.now() - tl.start) / 1000;
      swinger.setTimeline(tl.phase, tl.exitAt);
      swinger(ctx, STAGE, STAGE, t);
      swinger.activeAt(t, lit);
      const end = swinger.endTime();
      const labels = [lit[0], lit[1]].filter((i) => i >= 0).map((i) => swinger.segments[i].label);
      const text =
        end != null && t > end
          ? 'panel dark'
          : `${labels.length ? labels.join(' + ') : '—'} · ${t.toFixed(1).padStart(5, '0')}s`;
      if (text !== lastText && readoutRef.current) {
        readoutRef.current.textContent = text;
        lastText = text;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [swinger]);

  const P = opts.period;
  return (
    <div className="grid gap-[var(--space-l)] md:grid-cols-[auto_1fr]">
      <div className="lab-stack-xs max-w-full" style={{ width: STAGE + 16 }}>
        <Bezel>
          <canvas ref={canvasRef} style={{ width: STAGE, height: STAGE, display: 'block', maxWidth: '100%' }} />
        </Bezel>
        <div className="lab-meta flex items-baseline justify-between gap-[var(--space-xs)]">
          <span>{mode}</span>
          <span ref={readoutRef} className="tabular-nums" style={{ color: 'var(--cte-text)' }} />
        </div>
        <div className="lab-row" style={{ marginTop: 'var(--space-s)' }}>
          {/* The sequence a real page load would play: swing in, a couple of loops, jump off. */}
          <Button variant="primary" onClick={() => play('enter', 0.2 + P * 2.25, 'enter → loop → exit')}>
            <ThemedIcon name="play" />
            Replay enter → loop → exit
          </Button>
          <Button variant="outline" onClick={() => play('enter', null, 'enter → loop')}>
            Enter
          </Button>
          <Button variant="outline" onClick={() => play('loop', null, 'loop')}>
            Loop
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const tl = timeline.current;
              timeline.current = { ...tl, exitAt: now() };
              setMode(`${tl.phase === 'loop' ? 'loop' : 'enter → loop'} → exit`);
            }}
          >
            Exit at next top
          </Button>
        </div>
      </div>

      <div className="lab-stack-xs">
        <p className="lab-meta">At loader size</p>
        <div className="flex flex-wrap items-end gap-[var(--space-s)]">
          {[96, 128, 160].map((s) => (
            <figure key={s} className="flex flex-col items-start gap-[var(--space-xxs)]">
              <Bezel>
                <LcdSwingerLoader options={{ ...opts, phase: 'cycle' }} size={s} />
              </Bezel>
              <figcaption className="lab-meta">{s}px</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Controls({
  opts,
  set,
  focus,
  color,
  pickColor,
}: {
  opts: StageOptions;
  set: <K extends keyof StageOptions>(k: K, v: StageOptions[K]) => void;
  focus: (s: LcdStyle) => void;
  color: string;
  pickColor: (v: string) => void;
}) {
  const grid = opts.style === 'pixel' || opts.style === 'dotMatrix';
  return (
    <div className="lab-stack-l" style={{ marginTop: 'var(--space-xl)' }}>
      <div className="grid gap-x-[var(--space-xl)] gap-y-[var(--space-l)] md:grid-cols-3">
        <ControlGroup title="Panel">
          <div className="lab-stack-xs">
            <span className="lab-meta block">Colour</span>
            <PalettePicker value={color} onChange={pickColor} />
          </div>
          <Segmented
            label="Style"
            value={opts.style}
            options={LCD_STYLES.map((s) => [s, LCD_STYLE_INFO[s].label] as const)}
            onChange={focus}
          />
          <Segmented
            label="Frame"
            value={opts.frame}
            options={[
              ['none', 'None'],
              ['beam', 'Beam'],
              ['aframe', 'A-frame'],
            ] as const satisfies readonly (readonly [LcdFrame, string])[]}
            onChange={(v) => set('frame', v)}
          />
          <Segmented
            label="Rope"
            value={opts.rope ? 'on' : 'off'}
            options={[
              ['on', 'On'],
              ['off', 'Off'],
            ] as const}
            onChange={(v) => set('rope', v === 'on')}
          />
          <Segmented
            label="Flip"
            value={opts.flip ? 'on' : 'off'}
            options={[
              ['off', 'Faces right'],
              ['on', 'Faces left'],
            ] as const}
            onChange={(v) => set('flip', v === 'on')}
          />
          {opts.style === 'dotMatrix' && (
            <Segmented
              label="Dot"
              value={opts.dot}
              options={[
                ['round', 'Round'],
                ['square', 'Square'],
              ] as const}
              onChange={(v) => set('dot', v)}
            />
          )}
        </ControlGroup>

        <ControlGroup title="Motion">
          <RangeControl label="Arc positions" value={opts.steps} min={3} max={31} step={1} onChange={(v) => set('steps', v)} />
          <RangeControl
            label="Amplitude"
            value={opts.amplitude}
            min={12}
            max={60}
            step={1}
            unit="°"
            onChange={(v) => set('amplitude', v)}
          />
          <RangeControl
            label="Period"
            value={opts.period}
            min={0.6}
            max={3.6}
            step={0.05}
            unit="s"
            onChange={(v) => set('period', v)}
          />
          <RangeControl
            label="Loops before exit"
            value={opts.loops}
            min={0}
            max={6}
            step={1}
            onChange={(v) => set('loops', v)}
          />
        </ControlGroup>

        <ControlGroup title="Glass">
          <RangeControl label="Ghost" value={opts.ghost} min={0} max={2} step={0.05} onChange={(v) => set('ghost', v)} />
          <RangeControl
            label="Afterimage"
            value={opts.persistence}
            min={0}
            max={900}
            step={10}
            unit="ms"
            onChange={(v) => set('persistence', v)}
          />
          <RangeControl label="Rise" value={opts.rise} min={0} max={120} step={5} unit="ms" onChange={(v) => set('rise', v)} />
          <RangeControl label="Glow" value={opts.glow} min={0} max={1} step={0.05} onChange={(v) => set('glow', v)} />
          <RangeControl label="Texture" value={opts.grid} min={0} max={1} step={0.05} onChange={(v) => set('grid', v)} />
          {grid && (
            <RangeControl
              label="Cell"
              value={opts.cell}
              min={1.8}
              max={6}
              step={0.1}
              unit="u"
              onChange={(v) => set('cell', v)}
            />
          )}
        </ControlGroup>
      </div>

      <Button variant="secondary" onClick={() => focus(opts.style)}>
        <ThemedIcon name="rotateLeft" />
        Reset {LCD_STYLE_INFO[opts.style].label} defaults
      </Button>
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Fieldset.Root className="min-w-0">
      <Fieldset.Legend>{title}</Fieldset.Legend>
      <div className="flex flex-col gap-[var(--space-m)]" style={{ marginTop: 'var(--space-s)' }}>
        {children}
      </div>
    </Fieldset.Root>
  );
}

function RangeControl({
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
    <Slider.Root
      value={value}
      min={min}
      max={max}
      step={step}
      onValueChange={(v) => onChange(v as number)}
      className="w-full"
    >
      <Slider.Heading>
        <Slider.Label>{label}</Slider.Label>
        <Slider.Value className="tabular-nums">
          {(_, values) => `${values[0].toFixed(digits)}${unit}`}
        </Slider.Value>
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
        // Single choice: ignore the empty value a second press would send.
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

// ---------------------------------------------------------------------------

const KIND_TITLE = {
  loop: 'Loop arc · back → front',
  enter: 'Entry · high on the back-swing',
  jump: 'Exit · jump off',
  swing: 'Empty swing',
} as const;

function PoseStrip({ opts }: { opts: StageOptions }) {
  const swinger = useMemo(() => createLcdSwinger({ ...opts, phase: 'loop' }), [opts]);
  const groups = useMemo(() => {
    const out: { kind: keyof typeof KIND_TITLE; items: { index: number; label: string }[] }[] = [];
    swinger.segments.forEach((s, index) => {
      const last = out[out.length - 1];
      if (last && last.kind === s.kind) last.items.push({ index, label: s.label });
      else out.push({ kind: s.kind, items: [{ index, label: s.label }] });
    });
    return out;
  }, [swinger]);

  return (
    <div className="lab-stack-l">
      <div className="flex flex-wrap gap-x-[var(--space-xl)] gap-y-[var(--space-l)]">
        {groups.map((g) => (
          <div key={g.kind} className="lab-stack-xs">
            <p className="lab-meta">{KIND_TITLE[g.kind]}</p>
            <div className="flex flex-wrap gap-1.5">
              {g.items.map((it) => (
                <figure key={it.index} className="flex flex-col items-center gap-[var(--space-xxs)]">
                  <StaticPanel swinger={swinger} index={it.index} size={STRIP} />
                  <figcaption className="lab-meta">{it.label}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="lab-stack-xs">
        <p className="lab-meta">Printed mask · every segment at once</p>
        <StaticPanel swinger={swinger} index={-1} size={STRIP * 2 + 6} />
      </div>
    </div>
  );
}

function StaticPanel({
  swinger,
  index,
  size,
}: {
  swinger: ReturnType<typeof createLcdSwinger>;
  index: number;
  size: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (index < 0) swinger.drawMask(ctx, size, size);
    else swinger.drawSegment(ctx, size, size, index);
  }, [swinger, index, size]);
  return (
    <span className="inline-block p-1" style={{ backgroundColor: BEZEL }}>
      <canvas ref={ref} style={{ width: size, height: size, display: 'block' }} />
    </span>
  );
}
