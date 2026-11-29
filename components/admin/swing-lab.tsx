'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
import { LOADER_GREEN, resolvePalette } from '@/components/loader-lab/shared';

const FG = '#EDEAE0';
const MUTED = 'rgba(237,234,224,0.5)';
const FAINT = 'rgba(237,234,224,0.28)';
const RULE = 'rgba(237,234,224,0.12)';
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
    <main className="min-h-dvh px-6 py-10 md:px-12" style={{ backgroundColor: '#0B0B0B', color: FG }}>
      <header className="mx-auto max-w-6xl">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em]" style={{ color: MUTED }}>
          Local only · not reachable in production
        </p>
        <h1 className="mt-2 font-pixel text-3xl md:text-4xl">Swing lab</h1>
        <p className="mt-3 max-w-2xl font-sans text-base" style={{ color: MUTED }}>
          A person on a swing, drawn like a handheld LCD toy: a few fixed poses printed on the glass, one lit at a
          time, the rest left as ghost segments. These are the frame sources the glitch loaders corrupt — tune here,
          then copy the options into <code>createLcdSwinger()</code>.
        </p>
      </header>

      {/* 01 — every style, live */}
      <Section index="01" title="Styles" note="each running enter → loop → exit on repeat · click to focus">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {LCD_STYLES.map((style, i) => {
            const d = LCD_STYLE_DEFAULTS[style];
            const active = opts.style === style;
            return (
              <button
                key={style}
                type="button"
                onClick={() => focus(style)}
                className="group flex flex-col text-left"
                aria-pressed={active}
              >
                <Bezel active={active}>
                  <LcdSwingerLoader options={{ style, phase: 'cycle', palette: opts.palette }} size={168} />
                </Bezel>
                <span
                  className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em]"
                  style={{ color: active ? LOADER_GREEN.hot : FG }}
                >
                  {String(i + 1).padStart(2, '0')} · {LCD_STYLE_INFO[style].label}
                </span>
                <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em]" style={{ color: FAINT }}>
                  {d.steps} positions · {d.persistence}ms lag
                </span>
                <span className="mt-1.5 font-sans text-[13px] leading-snug" style={{ color: MUTED }}>
                  {LCD_STYLE_INFO[style].blurb}
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      {/* 02 — focus stage */}
      <Section index="02" title="Focus" note={`${LCD_STYLE_INFO[opts.style].label} · ${opts.steps} arc positions`}>
        <FocusStage opts={opts} />
        <Controls opts={opts} set={set} focus={focus} color={color} pickColor={pickColor} />
      </Section>

      {/* 03 — pose strip */}
      <Section index="03" title="Pose strip" note="every segment printed on the panel, lit one at a time">
        <PoseStrip opts={opts} />
      </Section>

      <details className="mx-auto mt-14 max-w-6xl" style={{ borderTop: `1px solid ${RULE}` }}>
        <summary
          className="cursor-pointer py-4 font-mono text-[10px] uppercase tracking-[0.25em]"
          style={{ color: MUTED }}
        >
          Options JSON
        </summary>
        <div className="flex items-start gap-3">
          <pre
            className="flex-1 overflow-x-auto p-4 font-mono text-[11px] leading-relaxed"
            style={{ backgroundColor: 'rgba(237,234,224,0.04)', color: MUTED }}
          >
            {exportJson}
          </pre>
          <LabButton onClick={() => void navigator.clipboard?.writeText(exportJson)}>Copy</LabButton>
        </div>
      </details>
    </main>
  );
}

// ---------------------------------------------------------------------------

function Section({
  index,
  title,
  note,
  children,
}: {
  index: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto mt-14 max-w-6xl">
      <div
        className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1 pb-3 font-mono text-[11px] uppercase tracking-widest"
        style={{ borderBottom: `1px solid ${RULE}` }}
      >
        <span style={{ color: FAINT }}>{index}</span>
        <span>{title}</span>
        {note && (
          <span className="ml-auto text-[10px]" style={{ color: FAINT }}>
            {note}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

// A dark bezel around the glass so every panel is judged as a little screen.
function Bezel({ children, active = false }: { children: React.ReactNode; active?: boolean }) {
  return (
    <span
      className="block p-2 transition-colors"
      style={{
        backgroundColor: BEZEL,
        border: `1px solid ${active ? 'rgba(108,255,154,0.45)' : RULE}`,
        boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.6)',
      }}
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
    <div className="grid gap-8 md:grid-cols-[auto_1fr]">
      <div className="max-w-full" style={{ width: STAGE + 18 }}>
        <Bezel>
          <canvas ref={canvasRef} style={{ width: STAGE, height: STAGE, display: 'block', maxWidth: '100%' }} />
        </Bezel>
        <div className="mt-3 flex items-baseline justify-between font-mono text-[10px] uppercase tracking-[0.2em]">
          <span style={{ color: FAINT }}>{mode}</span>
          <span ref={readoutRef} style={{ color: LOADER_GREEN.mid }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {/* The sequence a real page load would play: swing in, a couple of loops, jump off. */}
          <LabButton primary onClick={() => play('enter', 0.2 + P * 2.25, 'enter → loop → exit')}>
            ▶ Replay enter → loop → exit
          </LabButton>
          <LabButton onClick={() => play('enter', null, 'enter → loop')}>Enter</LabButton>
          <LabButton onClick={() => play('loop', null, 'loop')}>Loop</LabButton>
          <LabButton
            onClick={() => {
              const tl = timeline.current;
              timeline.current = { ...tl, exitAt: now() };
              setMode(`${tl.phase === 'loop' ? 'loop' : 'enter → loop'} → exit`);
            }}
          >
            Exit at next top
          </LabButton>
        </div>
      </div>

      <div>
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: FAINT }}>
          At loader size
        </p>
        <div className="flex flex-wrap items-end gap-4">
          {[96, 128, 160].map((s) => (
            <figure key={s} className="flex flex-col items-start gap-2">
              <Bezel>
                <LcdSwingerLoader options={{ ...opts, phase: 'cycle' }} size={s} />
              </Bezel>
              <figcaption className="font-mono text-[9px] uppercase tracking-[0.2em]" style={{ color: FAINT }}>
                {s}px
              </figcaption>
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
    <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3" style={{ borderTop: `1px solid ${RULE}` }}>
      <ControlGroup title="Panel">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: MUTED }}>
            Colour
          </span>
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
        <Slider label="Arc positions" value={opts.steps} min={3} max={31} step={1} onChange={(v) => set('steps', v)} />
        <Slider
          label="Amplitude"
          value={opts.amplitude}
          min={12}
          max={60}
          step={1}
          unit="°"
          onChange={(v) => set('amplitude', v)}
        />
        <Slider
          label="Period"
          value={opts.period}
          min={0.6}
          max={3.6}
          step={0.05}
          unit="s"
          onChange={(v) => set('period', v)}
        />
        <Slider
          label="Loops before exit"
          value={opts.loops}
          min={0}
          max={6}
          step={1}
          onChange={(v) => set('loops', v)}
        />
      </ControlGroup>

      <ControlGroup title="Glass">
        <Slider label="Ghost" value={opts.ghost} min={0} max={2} step={0.05} onChange={(v) => set('ghost', v)} />
        <Slider
          label="Afterimage"
          value={opts.persistence}
          min={0}
          max={900}
          step={10}
          unit="ms"
          onChange={(v) => set('persistence', v)}
        />
        <Slider label="Rise" value={opts.rise} min={0} max={120} step={5} unit="ms" onChange={(v) => set('rise', v)} />
        <Slider label="Glow" value={opts.glow} min={0} max={1} step={0.05} onChange={(v) => set('glow', v)} />
        <Slider label="Texture" value={opts.grid} min={0} max={1} step={0.05} onChange={(v) => set('grid', v)} />
        {grid && (
          <Slider label="Cell" value={opts.cell} min={1.8} max={6} step={0.1} unit="u" onChange={(v) => set('cell', v)} />
        )}
      </ControlGroup>

      <div className="md:col-span-3">
        <LabButton onClick={() => focus(opts.style)}>Reset {LCD_STYLE_INFO[opts.style].label} defaults</LabButton>
      </div>
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pt-6">
      <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.25em]" style={{ color: FAINT }}>
        {title}
      </p>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}

function Slider({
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
    <label className="block">
      <span className="flex items-baseline justify-between font-mono text-[10px] uppercase tracking-[0.18em]">
        <span style={{ color: MUTED }}>{label}</span>
        <span className="tabular-nums" style={{ color: FG }}>
          {value.toFixed(digits)}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full"
        style={{ accentColor: LOADER_GREEN.mid, height: 14 }}
      />
    </label>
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
  return (
    <div>
      <span className="font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color: MUTED }}>
        {label}
      </span>
      <div className="mt-2 flex flex-wrap gap-px" style={{ backgroundColor: RULE, padding: 1 }}>
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className="flex-1 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors"
            style={{
              backgroundColor: value === v ? 'rgba(108,255,154,0.12)' : '#0B0B0B',
              color: value === v ? LOADER_GREEN.hot : MUTED,
            }}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function LabButton({
  children,
  onClick,
  primary = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] transition-opacity hover:opacity-70"
      style={{
        border: `1px solid ${primary ? 'rgba(108,255,154,0.5)' : RULE}`,
        color: primary ? LOADER_GREEN.hot : FG,
      }}
    >
      {children}
    </button>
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
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap gap-x-10 gap-y-8">
        {groups.map((g) => (
          <div key={g.kind}>
            <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: FAINT }}>
              {KIND_TITLE[g.kind]}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {g.items.map((it) => (
                <figure key={it.index} className="flex flex-col items-center gap-1.5">
                  <StaticPanel swinger={swinger} index={it.index} size={STRIP} />
                  <figcaption className="font-mono text-[9px] uppercase tracking-[0.15em]" style={{ color: FAINT }}>
                    {it.label}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div>
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: FAINT }}>
          Printed mask · every segment at once
        </p>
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
    <span className="inline-block p-1" style={{ backgroundColor: BEZEL, border: `1px solid ${RULE}` }}>
      <canvas ref={ref} style={{ width: size, height: size, display: 'block' }} />
    </span>
  );
}
