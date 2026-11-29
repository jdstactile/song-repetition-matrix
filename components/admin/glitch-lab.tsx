'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GlitchLoader, type GlitchFrameInfo, type LoaderPhase } from '@/components/loader-lab/glitch-loader';
import { GLITCH_PRESETS, type GlitchPresetName } from '@/components/loader-lab/glitch-engine';
import { createLcdSwinger } from '@/components/loader-lab/lcd-swinger';
import { PalettePicker } from '@/components/loader-lab/palette-picker';
import { TUBE_RIG_INFO, TUBE_RIGS, type TubeOptions, type TubeRig } from '@/components/loader-lab/neon-tube';
import { LOADER_GREEN, resolvePalette, type FrameSource, type LoaderPalette } from '@/components/loader-lab/shared';

const FG = '#EDEAE0';
const MUTED = 'rgba(237,234,224,0.5)';
const FAINT = 'rgba(237,234,224,0.28)';
const RULE = 'rgba(237,234,224,0.12)';
const G = LOADER_GREEN;

const LABEL = 'font-mono text-[10px] uppercase tracking-[0.22em]';
const PHASES: LoaderPhase[] = ['enter', 'loop', 'exit', 'done'];

type SourceName = 'lcd' | 'segment' | 'solid';

type Settings = {
  source: SourceName;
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
  color: 'green',
  squiggle: true,
  squiggleColors: 'figma',
  squiggleAt: 0.4,
  tubeRig: 'slither',
  tubeDuration: 1.8,
  preset: 'burst',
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
  const meterRef = useRef<HTMLSpanElement | null>(null);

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
    if (meterRef.current) meterRef.current.style.transform = `scaleX(${f.k})`;
  }, []);

  const palette = useMemo(() => resolvePalette(s.color), [s.color]);
  // Stable identity: the loader re-rigs the tube whenever this object changes.
  const tube = useMemo(() => ({ rig: s.tubeRig, duration: s.tubeDuration }), [s.tubeRig, s.tubeDuration]);
  const sources = useMemo(() => makeSources(palette), [palette]);
  const shared = {
    source: sources[s.source],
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
    <main className="min-h-dvh px-6 py-10 md:px-12" style={{ backgroundColor: '#0B0B0B', color: FG }}>
      <style>{PAGE_IN_CSS}</style>
      <header className="mx-auto max-w-[1400px]">
        <p className={LABEL} style={{ color: MUTED }}>
          dev only · loader lab · /admin/glitch-lab
        </p>
        <h1 className="mt-2 font-pixel text-3xl md:text-4xl">Glitch lab</h1>
        <p className="mt-3 max-w-2xl font-sans text-base" style={{ color: MUTED }}>
          Page-loader corruption for the LCD swinger. Every preset steps rather than eases: one seeded frame per step,
          held, then the next. Calm holds, short violent bursts, green only.
        </p>
        <p className={`mt-4 ${LABEL}`} style={{ color: FAINT }}>
          <Kbd>R</Kbd> replay <span className="mx-2">·</span> <Kbd>S</Kbd> reshuffle seed
        </p>
      </header>

      {/* ---- 01 · Focus stage ---- */}
      <section className="mx-auto mt-10 max-w-[1400px]">
        <SectionHead index="01" title="Full-page loader" note="enter → loop → exit, then the page glitches in" />
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-3" style={{ borderBottom: `1px solid ${RULE}` }}>
              <ol className="flex items-center gap-1" aria-label="Loader phase">
                {PHASES.map((p, i) => {
                  const active = p === phase;
                  const past = PHASES.indexOf(phase) > i;
                  return (
                    <li key={p} className="flex items-center gap-1">
                      <span
                        className={`${LABEL} px-2 py-1`}
                        style={{
                          color: active ? G.bg : past ? G.mid : FAINT,
                          backgroundColor: active ? G.hot : 'transparent',
                          boxShadow: active ? 'none' : `inset 0 0 0 1px ${past ? 'rgba(44,161,82,0.35)' : RULE}`,
                        }}
                      >
                        {p}
                      </span>
                      {i < PHASES.length - 1 && <span style={{ color: FAINT }} className="font-mono text-[10px]">→</span>}
                    </li>
                  );
                })}
              </ol>
              <Readout label="t">
                <span ref={tRef}>00.0</span>s
              </Readout>
              <Readout label="k">
                <span ref={kRef}>0.00</span>
              </Readout>
              <span className="relative hidden h-1.5 w-24 sm:block" style={{ backgroundColor: G.ghost }} aria-hidden>
                <span
                  ref={meterRef}
                  className="absolute inset-0 origin-left"
                  style={{ backgroundColor: G.hot, transform: 'scaleX(0)' }}
                />
              </span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={replay}
                className={`${LABEL} px-3 py-2 transition-colors hover:bg-[#6CFF9A] hover:text-[#020604] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#6CFF9A]`}
                style={{ boxShadow: `inset 0 0 0 1px ${G.mid}`, color: G.hot }}
              >
                ↻ Replay enter → loop → exit
              </button>
            </div>

            <div
              className="relative mt-4 aspect-[16/10] w-full overflow-hidden"
              style={{ backgroundColor: '#0B0B0B', boxShadow: `inset 0 0 0 1px ${RULE}` }}
            >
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
                className={`pointer-events-none absolute bottom-3 left-3 ${LABEL}`}
                style={{ color: phase === 'done' ? FAINT : G.dim }}
              >
                {phase === 'done' ? 'page ready' : `loading · ${s.preset} · seed ${s.seed}`}
              </span>
            </div>
          </div>

          <Controls s={s} set={set} reshuffle={reshuffle} />
        </div>
      </section>

      {/* ---- 02 · Preset grid ---- */}
      <section className="mx-auto mt-16 max-w-[1400px]">
        <SectionHead index="02" title="Presets" note="every preset live · shared controls · paused offscreen" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

      <footer className={`mx-auto mt-16 max-w-[1400px] pt-4 ${LABEL}`} style={{ color: FAINT, borderTop: `1px solid ${RULE}` }}>
        source · components/loader-lab/lcd-swinger.ts · engine · components/loader-lab/glitch-engine.ts
      </footer>
    </main>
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
  const meterRef = useRef<HTMLSpanElement | null>(null);
  const onFrame = useCallback((f: GlitchFrameInfo) => {
    if (meterRef.current) meterRef.current.style.transform = `scaleX(${f.k})`;
  }, []);

  return (
    <figure
      className="group flex flex-col"
      style={{ boxShadow: `inset 0 0 0 1px ${active ? 'rgba(108,255,154,0.55)' : RULE}` }}
    >
      <div className="relative aspect-square w-full overflow-hidden" style={{ backgroundColor: loaderProps.palette.bg }}>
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
        <span className="pointer-events-none absolute left-0 right-0 top-0 h-[2px]" style={{ backgroundColor: G.ghost }} aria-hidden>
          <span ref={meterRef} className="absolute inset-0 origin-left" style={{ backgroundColor: G.hot, transform: 'scaleX(0)' }} />
        </span>
      </div>
      <figcaption className="flex items-start gap-3 px-3 py-3" style={{ borderTop: `1px solid ${RULE}` }}>
        <span className={LABEL} style={{ color: FAINT }}>
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block ${LABEL}`} style={{ color: active ? G.hot : FG }}>
            {name}
          </span>
          <span className="mt-1 block font-sans text-[13px] leading-snug" style={{ color: MUTED }}>
            {blurb}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <button
            type="button"
            onClick={() => setRun((r) => r + 1)}
            className={`${LABEL} px-1.5 py-1 opacity-60 transition-opacity hover:opacity-100`}
            aria-label={`Replay ${label} enter`}
          >
            ↻
          </button>
          <button
            type="button"
            onClick={onPick}
            className={`${LABEL} px-1.5 py-1 transition-opacity ${active ? '' : 'opacity-60 hover:opacity-100'}`}
            style={{ color: active ? G.hot : FG }}
          >
            {active ? 'on stage' : 'stage'}
          </button>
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
    <aside className="flex flex-col gap-6 lg:pt-1" aria-label="Glitch controls">
      <Group title="Source">
        <div className="grid grid-cols-2 gap-1">
          {(Object.keys(SOURCE_LABELS) as SourceName[]).map((k) => (
            <Choice key={k} on={s.source === k} onClick={() => set('source', k)}>
              {SOURCE_LABELS[k]}
            </Choice>
          ))}
        </div>
      </Group>

      <Group title="Colour">
        <PalettePicker value={s.color} onChange={(v) => set('color', v)} />
      </Group>

      <Group title="Neon tube">
        <Toggle label="Sweep once mid-loop" on={s.squiggle} onChange={(v) => set('squiggle', v)} />
        <div className="grid grid-cols-2 gap-1">
          <Choice on={s.squiggleColors === 'figma'} onClick={() => set('squiggleColors', 'figma')}>
            Figma gradient
          </Choice>
          <Choice on={s.squiggleColors === 'palette'} onClick={() => set('squiggleColors', 'palette')}>
            Palette
          </Choice>
        </div>
        <Slider label="Starts after" value={s.squiggleAt} min={0} max={2} step={0.1} onChange={(v) => set('squiggleAt', v)} fmt={(v) => `${v.toFixed(1)} s`} disabled={!s.squiggle} />
        <div className="grid grid-cols-2 gap-1">
          {TUBE_RIGS.map((r) => (
            <Choice key={r} on={s.tubeRig === r} onClick={() => set('tubeRig', r)}>
              {TUBE_RIG_INFO[r].label}
            </Choice>
          ))}
        </div>
        <Slider label="Sweep time" value={s.tubeDuration} min={0.8} max={3.5} step={0.1} onChange={(v) => set('tubeDuration', v)} fmt={(v) => `${v.toFixed(1)} s`} disabled={!s.squiggle} />
      </Group>

      <Group title="Preset">
        <div className="grid grid-cols-2 gap-1">
          {GLITCH_PRESETS.map((p) => (
            <Choice key={p.name} on={p.name === s.preset} onClick={() => set('preset', p.name)}>
              {p.name}
            </Choice>
          ))}
        </div>
      </Group>

      <Group title="Signal">
        <Slider label="Intensity" value={s.intensity} min={0} max={1} step={0.01} onChange={(v) => set('intensity', v)} fmt={(v) => v.toFixed(2)} />
        <Slider label="Step rate" value={s.stepFps} min={6} max={30} step={1} onChange={(v) => set('stepFps', v)} fmt={(v) => `${v} fps`} />
        <Slider
          label="Burst every"
          value={s.burstEvery}
          min={0.6}
          max={5}
          step={0.1}
          onChange={(v) => set('burstEvery', v)}
          fmt={(v) => `${v.toFixed(1)} s`}
          disabled={s.sustained}
        />
        <div className="flex items-center justify-between">
          <span className={LABEL} style={{ color: MUTED }}>
            Seed <span style={{ color: FG }} className="tabular-nums">{String(s.seed).padStart(4, '0')}</span>
          </span>
          <button
            type="button"
            onClick={reshuffle}
            className={`${LABEL} px-2 py-1 transition-colors hover:bg-white/10`}
            style={{ boxShadow: `inset 0 0 0 1px ${RULE}` }}
          >
            Reshuffle
          </button>
        </div>
      </Group>

      <Group title="Frame">
        <Slider label="Figure" value={s.size} min={80} max={420} step={10} onChange={(v) => set('size', v)} fmt={(v) => `${v} px`} />
        <Slider label="Grain" value={s.grain} min={1} max={6} step={0.5} onChange={(v) => set('grain', v)} fmt={(v) => `${v} dpx`} />
        <Slider label="Load time" value={s.loadMs} min={500} max={6000} step={100} onChange={(v) => set('loadMs', v)} fmt={(v) => `${(v / 1000).toFixed(1)} s`} />
      </Group>

      <Group title="Overlay & mode">
        <Toggle label="Scanlines" on={s.scanlines} onChange={(v) => set('scanlines', v)} />
        <Toggle label="Grid / ticks" on={s.grid} onChange={(v) => set('grid', v)} />
        <Toggle label="Sustained (no holds)" on={s.sustained} onChange={(v) => set('sustained', v)} />
        <Toggle label="Reduced motion" on={s.reduced} onChange={(v) => set('reduced', v)} />
        <Toggle label="Auto replay stage" on={s.autoReplay} onChange={(v) => set('autoReplay', v)} />
      </Group>
    </aside>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`${LABEL} truncate px-2 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#6CFF9A] ${on ? '' : 'hover:bg-white/5'}`}
      style={{
        color: on ? G.bg : FG,
        backgroundColor: on ? G.hot : undefined,
        boxShadow: on ? 'none' : `inset 0 0 0 1px ${RULE}`,
      }}
    >
      {children}
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className={LABEL} style={{ color: FAINT, borderBottom: `1px solid ${RULE}`, paddingBottom: 6 }}>
        {title}
      </p>
      {children}
    </div>
  );
}

const RANGE =
  'h-4 w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed disabled:opacity-30 ' +
  'focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#6CFF9A] ' +
  '[&::-webkit-slider-runnable-track]:h-px [&::-webkit-slider-runnable-track]:bg-white/20 ' +
  '[&::-webkit-slider-thumb]:-mt-[5.5px] [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-1.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-[#6CFF9A] ' +
  '[&::-moz-range-track]:h-px [&::-moz-range-track]:bg-white/20 ' +
  '[&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-1.5 [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-[#6CFF9A]';

function Slider({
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
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className={LABEL} style={{ color: MUTED }}>
          {label}
        </span>
        <span className="font-mono text-[11px] tabular-nums" style={{ color: disabled ? FAINT : FG }}>
          {fmt(value)}
        </span>
      </span>
      <input
        type="range"
        className={RANGE}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`flex items-center gap-2 text-left ${LABEL} focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#6CFF9A]`}
      style={{ color: on ? FG : MUTED }}
    >
      <span
        className="grid h-3 w-3 place-items-center"
        style={{ boxShadow: `inset 0 0 0 1px ${on ? G.hot : 'rgba(237,234,224,0.35)'}` }}
        aria-hidden
      >
        {on && <span className="h-1.5 w-1.5" style={{ backgroundColor: G.hot }} />}
      </span>
      {label}
    </button>
  );
}

function SectionHead({ index, title, note }: { index: string; title: string; note: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span className={LABEL} style={{ color: G.mid }}>
        {index}
      </span>
      <h2 className={LABEL} style={{ color: FG }}>
        {title}
      </h2>
      <span className={LABEL} style={{ color: FAINT }}>
        {note}
      </span>
    </div>
  );
}

function Readout({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="font-mono text-[11px] tabular-nums" style={{ color: FG }}>
      <span className={`${LABEL} mr-1.5`} style={{ color: FAINT }}>
        {label}
      </span>
      {children}
    </span>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="mr-1 inline-block px-1 font-mono" style={{ boxShadow: `inset 0 0 0 1px ${RULE}`, color: MUTED }}>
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
function makeSources(palette: LoaderPalette): Record<SourceName, FrameSource> {
  return {
    lcd: createLcdSwinger({ style: 'pixel', palette }),
    segment: createLcdSwinger({ style: 'segment', palette }),
    solid: makeSolidSwinger(palette),
  };
}

// ---------------------------------------------------------------------------
// Stand-in page the loader sits over. `from` is the page being left, `to` the
// page being loaded; on `revealed` the new page glitches in with stepped
// clip/offset keyframes (no easing — same language as the loader).

function FakePage({ variant, revealed }: { variant: 'from' | 'to'; revealed: boolean }) {
  const to = variant === 'to';
  return (
    <div className={`absolute inset-0 flex flex-col p-[4%] ${revealed ? 'glab-page-in' : ''}`} aria-hidden>
      <div className="flex items-center justify-between">
        <span className={LABEL} style={{ color: FG }}>
          Joydeep Sengupta
        </span>
        <span className={`flex gap-5 ${LABEL}`} style={{ color: MUTED }}>
          <span style={{ color: to ? FG : MUTED }}>Work</span>
          <span style={{ color: to ? MUTED : FG }}>About</span>
          <span>Writing</span>
        </span>
      </div>
      <p className={`mt-[7%] ${LABEL}`} style={{ color: MUTED }}>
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
                boxShadow: `inset 0 0 0 1px ${RULE}`,
              }}
            />
            <span className={LABEL} style={{ color: MUTED }}>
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
