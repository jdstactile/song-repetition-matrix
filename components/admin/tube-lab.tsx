'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  Button,
  Collapsible,
  Fieldset,
  NumberField,
  Separator,
  Slider,
  Switch,
  ThemedIcon,
  Toggle,
  ToggleGroup,
} from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';
import {
  FIGMA_TUBE_STOPS,
  NeonTube,
  paletteStops,
  TUBE_DEFAULTS,
  TUBE_RIG_INFO,
  TUBE_RIGS,
  type TubeEase,
  type TubeOptions,
  type TubePath,
  type TubeRig,
} from '@/components/loader-lab/neon-tube';
import { PalettePicker } from '@/components/loader-lab/palette-picker';
import { resolvePalette } from '@/components/loader-lab/shared';

/** The stage the tube is drawn on. Artwork, not chrome: the tube is judged against it. */
const STAGE_BG = '#111';

/** Pause between passes when looping, seconds. */
const GAP = 0.6;
/** Shorter for the rig cards: they share one clock, so their gaps go dark together. */
const CARD_GAP = 0.25;
/** One frame at 60 fps, for ← / → stepping. */
const FRAME = 1 / 60;

type Knobs = Omit<TubeOptions, 'stops'>;
type Backdrop = 'none' | 'grid';

const KNOB_DEFAULTS: Knobs = (() => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { stops, ...rest } = TUBE_DEFAULTS;
  return rest;
})();

/** 'figma' → Figma's own gradient; anything else is a PalettePicker value. */
const stopsFor = (color: string): TubeOptions['stops'] =>
  color === 'figma' ? FIGMA_TUBE_STOPS : paletteStops(resolvePalette(color));

const nextSeed = (s: number) => ((s * 48271 + 11) % 9973) + 1;

type Engine = { stage: NeonTube; reference: NeonTube; cards: NeonTube[] };
type Live = { opts: TubeOptions; version: number; backdrop: Backdrop; compare: boolean; loop: boolean };

export function TubeLab() {
  const [knobs, setKnobs] = useState<Knobs>(KNOB_DEFAULTS);
  const set = useCallback(<K extends keyof Knobs>(key: K, v: Knobs[K]) => setKnobs((p) => ({ ...p, [key]: v })), []);
  const [color, setColor] = useState('figma');
  const [backdrop, setBackdrop] = useState<Backdrop>('grid');
  const [compare, setCompare] = useState(false);
  const [loop, setLoop] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [copied, setCopied] = useState(false);

  const opts = useMemo<TubeOptions>(() => ({ ...knobs, stops: stopsFor(color) }), [knobs, color]);

  // ---- One engine, one clock, one rAF loop for the stage and the rig cards ----
  const stageRef = useRef<HTMLCanvasElement>(null);
  const cardRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  /** Pushes the shown time into the scrub slider (only it re-renders per frame). */
  const scrubTo = useRef<((t: number) => void) | null>(null);
  const tRef = useRef<HTMLSpanElement>(null);
  const pRef = useRef<HTMLSpanElement>(null);
  const engine = useRef<Engine | null>(null);
  const live = useRef<Live>({ opts, version: 0, backdrop, compare, loop });
  // playing: t = (now - t0); paused: t = held
  const clock = useRef({ playing: true, t0: -1, held: 0 });

  useEffect(() => {
    if (!engine.current) {
      engine.current = {
        stage: new NeonTube(opts),
        reference: new NeonTube(opts),
        cards: TUBE_RIGS.map((rig) => new NeonTube({ ...opts, rig })),
      };
    } else {
      const E = engine.current;
      E.stage.set(opts);
      E.reference.set(opts);
      E.cards.forEach((c, i) => c.set({ ...opts, rig: TUBE_RIGS[i] }));
    }
    live.current = { opts, version: live.current.version + 1, backdrop, compare, loop };
  }, [opts, backdrop, compare, loop]);

  const replay = useCallback(() => {
    clock.current = { playing: true, t0: performance.now(), held: 0 };
    setPlaying(true);
  }, []);
  const pause = useCallback(() => {
    const c = clock.current;
    if (!c.playing) return;
    c.held = Math.min(live.current.opts.duration, (performance.now() - c.t0) / 1000);
    c.playing = false;
    setPlaying(false);
  }, []);
  const play = useCallback(() => {
    const c = clock.current;
    if (c.playing) return;
    const t = c.held >= live.current.opts.duration ? 0 : c.held;
    c.t0 = performance.now() - t * 1000;
    c.playing = true;
    setPlaying(true);
  }, []);
  const seek = useCallback((t: number) => {
    clock.current = { ...clock.current, playing: false, held: Math.max(0, Math.min(live.current.opts.duration, t)) };
    setPlaying(false);
  }, []);
  const toggle = useCallback(() => (clock.current.playing ? pause() : play()), [pause, play]);
  const reshuffle = useCallback(() => setKnobs((p) => ({ ...p, path: 'generated', seed: nextSeed(p.seed) })), []);

  useEffect(() => {
    let raf = 0;
    let ref: { key: string; pts: [number, number][]; width: number } | null = null;
    const cardsT0 = performance.now();
    if (clock.current.t0 < 0) clock.current.t0 = performance.now();

    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame);
      const E = engine.current;
      if (!E) return;
      const L = live.current;
      const c = clock.current;
      const D = L.opts.duration;
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      let t = c.playing ? (ms - c.t0) / 1000 : c.held;
      if (c.playing && t > D + GAP) {
        if (L.loop) {
          c.t0 = ms;
          t = 0;
        } else {
          c.playing = false;
          c.held = t = D;
          setPlaying(false);
        }
      }

      const stage = stageRef.current;
      const sized = stage && fit(stage, dpr);
      if (stage && sized) {
        const [W, H] = sized;
        const ctx = stage.getContext('2d');
        if (ctx) {
          paintBackdrop(ctx, W, H, dpr, L.backdrop);
          E.stage.render(ctx, W, H, t);
          if (L.compare) {
            const key = `${W}x${H}|${L.version}`;
            if (ref?.key !== key) ref = { key, ...E.reference.referenceSpine(W, H) };
            paintReference(ctx, ref.pts, ref.width);
          }
        }
      }

      const shown = Math.min(t, D);
      scrubTo.current?.(shown);
      if (tRef.current) tRef.current.textContent = shown.toFixed(2);
      if (pRef.current) pRef.current.textContent = (shown / D).toFixed(2);

      const tc = ((ms - cardsT0) / 1000) % (D + CARD_GAP);
      E.cards.forEach((tube, i) => {
        const cv = cardRefs.current[i];
        const s = cv && fit(cv, dpr);
        const ctx = s && cv.getContext('2d');
        if (!s || !ctx) return;
        paintBackdrop(ctx, s[0], s[1], dpr, L.backdrop);
        tube.render(ctx, s[0], s[1], tc);
      });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const typingIn = (el: HTMLElement | null) =>
      el?.tagName === 'TEXTAREA' || (el?.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range');

    // Space is the lab's, everywhere but text fields. It runs in the capture phase so no
    // themed control sees it first: a Base UI button would otherwise activate on keyup
    // (re-clicking whatever is focused) and the page would scroll.
    const onSpace = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (typingIn(e.target as HTMLElement | null)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'keydown' && !e.repeat) toggle();
    };

    // Letters and arrows bubble, so a control that owns a key (the slider thumb's arrows,
    // a toggle group's roving focus) handles it and the lab stays out of its way.
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (typingIn(el)) return;
      if (e.key === 'r' || e.key === 'R') replay();
      else if (e.key === 's' || e.key === 'S') reshuffle();
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.defaultPrevented && el?.tagName !== 'INPUT') {
        e.preventDefault();
        const c = clock.current;
        const base = c.playing ? (performance.now() - c.t0) / 1000 : c.held;
        seek(base + (e.key === 'ArrowRight' ? FRAME : -FRAME) * (e.shiftKey ? 10 : 1));
      }
    };
    window.addEventListener('keydown', onSpace, true);
    window.addEventListener('keyup', onSpace, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onSpace, true);
      window.removeEventListener('keyup', onSpace, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [toggle, replay, reshuffle, seek]);

  const reset = () => {
    setKnobs(KNOB_DEFAULTS);
    setColor('figma');
    replay();
  };

  const json = useMemo(
    () =>
      JSON.stringify(opts, null, 2).replace(/\[\s+([\d.]+),\s+"(#[0-9a-f]{6})"\s+\]/gi, '[$1, "$2"]'),
    [opts],
  );
  const copy = () => {
    void navigator.clipboard?.writeText(json).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    });
  };

  const rig = knobs.rig;
  const whip = rig === 'whip';
  const wave = rig === 'wave';

  return (
    <LabShell>
      <div className="mx-auto max-w-[1400px]">
        <header className="lab-stack-xs">
          <p className="lab-meta">dev only · loader lab · /admin/tube-lab</p>
          <h1 className="lab-title">Tube lab</h1>
          <p className="lab-copy">
            The Figma neon tube, rebuilt as a rig. Only its spine and proportions come from the file; the body is
            stroked fresh every frame along a spine that moves. Pick a rig, scrub to judge the poses, then copy the
            options into <code className="lab-code">new NeonTube()</code>.
          </p>
          <p className="lab-meta">
            <Kbd>Space</Kbd> play / pause · <Kbd>R</Kbd> replay · <Kbd>←</Kbd> <Kbd>→</Kbd> step a frame (⇧ ×10) ·{' '}
            <Kbd>S</Kbd> reshuffle track
          </p>
        </header>

        <section
          className="grid gap-[var(--space-xl)] lg:grid-cols-[minmax(0,1fr)_360px]"
          style={{ marginTop: 'var(--space-xxl)' }}
        >
          <div className="lab-stack-l">
            <div className="lab-stack-s">
              <SectionHead title="Stage" note={`${TUBE_RIG_INFO[rig].label} · one pass, offscreen to offscreen`} />

              <div className="lab-row">
                <Button variant="primary" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
                  {playing ? <Pause size="1em" aria-hidden /> : <Play size="1em" aria-hidden />}
                  {playing ? 'Pause' : 'Play'}
                </Button>
                <Button variant="secondary" onClick={replay} aria-label="Replay">
                  <RotateCcw size="1em" aria-hidden />
                  Replay
                </Button>
                <Switch.Row>
                  <Switch.Root checked={loop} onCheckedChange={setLoop} />
                  <Switch.Label>Auto-loop</Switch.Label>
                </Switch.Row>
                <span className="flex-1" />
                <Readout label="t">
                  <span ref={tRef}>0.00</span> / {knobs.duration.toFixed(2)}s
                </Readout>
                <Readout label="p">
                  <span ref={pRef}>0.00</span>
                </Readout>
              </div>

              <div className="lab-well">
                <div className="relative aspect-video w-full overflow-hidden" style={{ backgroundColor: STAGE_BG }}>
                  <canvas ref={stageRef} className="block h-full w-full" aria-label="Neon tube stage" />
                  <span
                    className="lab-meta pointer-events-none absolute"
                    style={{ left: 'var(--space-s)', bottom: 'var(--space-s)' }}
                  >
                    {rig} · {wave ? 'no track' : knobs.path === 'figma' ? 'figma track' : `seed ${knobs.seed}`}
                    {compare ? ' · figma overlay' : ''}
                    {playing ? '' : ' · paused'}
                  </span>
                </div>
              </div>

              <ScrubSlider duration={knobs.duration} playing={playing} onSeek={seek} bind={scrubTo} />
            </div>

            {/* Rig cards, under the stage so they sit beside the controls */}
            <div className="lab-stack-s">
              <SectionHead title="Rigs" note="every rig live on loop · current skin · click to stage" />
              <div className="grid grid-cols-2 gap-[var(--space-s)] sm:grid-cols-4">
                {TUBE_RIGS.map((r, i) => {
                  const active = r === rig;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => set('rig', r)}
                      aria-pressed={active}
                      className="lab-card text-left"
                      data-selected={active || undefined}
                      style={CARD}
                    >
                      <span
                        className="block aspect-video w-full overflow-hidden"
                        style={{ backgroundColor: STAGE_BG, borderRadius: 'var(--radius-s)' }}
                      >
                        <canvas
                          ref={(el) => {
                            cardRefs.current[i] = el;
                          }}
                          className="block h-full w-full"
                          aria-hidden
                        />
                      </span>
                      <span className="lab-stack-xxs block" style={{ padding: 'var(--space-xs)' }}>
                        <span className="flex items-baseline justify-between gap-[var(--space-xs)]">
                          <span>{TUBE_RIG_INFO[r].label}</span>
                          {active && <span className="lab-meta">on stage</span>}
                        </span>
                        <span className="lab-meta block">{TUBE_RIG_INFO[r].blurb}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-[var(--space-l)]" aria-label="Tube controls">
            <Group title="Rig">
              <Choices<TubeRig>
                label="Rig"
                value={rig}
                options={TUBE_RIGS.map((r) => [r, TUBE_RIG_INFO[r].label] as const)}
                onChange={(v) => set('rig', v)}
              />
              <p className="lab-copy">{TUBE_RIG_INFO[rig].blurb}</p>
            </Group>

            <Group title="Track" note={wave ? 'wave has no track' : undefined}>
              <Choices<TubePath>
                label="Track"
                value={knobs.path}
                options={[
                  ['figma', 'Figma'],
                  ['generated', 'Generated'],
                ]}
                onChange={(v) => set('path', v)}
                disabled={wave}
              />
              <div className="flex flex-wrap items-end justify-between gap-[var(--space-xs)]">
                <NumberField.Root
                  className="shrink-0"
                  value={knobs.seed}
                  min={1}
                  max={9999}
                  step={1}
                  format={{ useGrouping: false }}
                  disabled={wave || knobs.path === 'figma'}
                  onValueChange={(v) => set('seed', Math.max(1, Math.round(v ?? 1)))}
                >
                  <NumberField.Label>Seed</NumberField.Label>
                  <NumberField.Group>
                    <NumberField.Decrement aria-label="Previous seed">
                      <ThemedIcon name="minus" />
                    </NumberField.Decrement>
                    <NumberField.Input />
                    <NumberField.Increment aria-label="Next seed">
                      <ThemedIcon name="plus" />
                    </NumberField.Increment>
                  </NumberField.Group>
                </NumberField.Root>
                <Button variant="secondary" onClick={reshuffle} disabled={wave}>
                  Reshuffle
                </Button>
              </div>
              <Knob label="Scale" value={knobs.scale} min={0.4} max={2} step={0.01} onChange={(v) => set('scale', v)} fmt={(v) => `${v.toFixed(2)}× w`} />
              <Knob label="Tilt" value={knobs.tilt} min={-45} max={45} step={1} onChange={(v) => set('tilt', v)} fmt={(v) => `${v}°`} />
            </Group>

            <Group title="Body">
              <Knob label="Thickness" value={knobs.thickness} min={0.2} max={2} step={0.01} onChange={(v) => set('thickness', v)} fmt={(v) => `${v.toFixed(2)}×`} />
              <Knob
                label="Length"
                value={knobs.length}
                min={0.05}
                max={1}
                step={0.01}
                onChange={(v) => set('length', v)}
                fmt={(v) => `${Math.round(v * 100)}% track`}
                disabled={rig === 'draw'}
              />
              <Choices<TubeEase>
                label="Ease"
                value={knobs.ease}
                options={[
                  ['linear', 'Linear'],
                  ['inOut', 'In-out'],
                  ['surge', 'Surge'],
                ]}
                onChange={(v) => set('ease', v)}
                showLabel
              />
            </Group>

            <Group title="Motion" note={whip ? undefined : 'stiffness · damping: whip only'}>
              <Knob label="Duration" value={knobs.duration} min={0.5} max={6} step={0.05} onChange={(v) => set('duration', v)} fmt={(v) => `${v.toFixed(2)} s`} />
              <Knob label="Wiggle" value={knobs.wiggle} min={0} max={1} step={0.01} onChange={(v) => set('wiggle', v)} fmt={(v) => `${v.toFixed(2)} w`} />
              <Knob label="Wavelength" value={knobs.wavelength} min={1} max={24} step={0.1} onChange={(v) => set('wavelength', v)} fmt={(v) => `${v.toFixed(1)} w`} />
              <Knob label="Wiggle speed" value={knobs.wiggleSpeed} min={0} max={6} step={0.05} onChange={(v) => set('wiggleSpeed', v)} fmt={(v) => `${v.toFixed(2)} /s`} />
              <Knob label="Stiffness" value={knobs.stiffness} min={0} max={1} step={0.01} onChange={(v) => set('stiffness', v)} fmt={(v) => v.toFixed(2)} disabled={!whip} />
              <Knob label="Damping" value={knobs.damping} min={0} max={0.5} step={0.005} onChange={(v) => set('damping', v)} fmt={(v) => v.toFixed(3)} disabled={!whip} />
            </Group>

            <Group title="Skin">
              <GradientStrip stops={opts.stops} />
              <Toggle
                pressed={color === 'figma'}
                // Picking a palette is how you leave it, so a second press does nothing.
                onPressedChange={(on) => on && setColor('figma')}
              >
                Figma gradient
              </Toggle>
              <PalettePicker value={color === 'figma' ? '' : color} onChange={setColor} />
              <Choices<TubeOptions['gradient']>
                label="Gradient runs"
                value={knobs.gradient}
                options={[
                  ['body', 'Along body'],
                  ['screen', 'Across screen'],
                ]}
                onChange={(v) => set('gradient', v)}
                showLabel
              />
              <Knob label="Glow" value={knobs.glow} min={0} max={1} step={0.01} onChange={(v) => set('glow', v)} fmt={(v) => v.toFixed(2)} />
              <Knob label="Highlight" value={knobs.highlight} min={0} max={1.8} step={0.01} onChange={(v) => set('highlight', v)} fmt={(v) => v.toFixed(2)} />
              <Knob label="Rim" value={knobs.rim} min={0} max={1.2} step={0.01} onChange={(v) => set('rim', v)} fmt={(v) => v.toFixed(2)} />
            </Group>

            <Group title="Reference">
              <Choices<Backdrop>
                label="Backdrop"
                value={backdrop}
                options={[
                  ['none', 'None'],
                  ['grid', 'Figma grid'],
                ]}
                onChange={setBackdrop}
                showLabel
              />
              <Switch.Row>
                <Switch.Root checked={compare} onCheckedChange={setCompare} />
                <Switch.Label>Compare to Figma</Switch.Label>
              </Switch.Row>
            </Group>

            <Button variant="outline" onClick={reset}>
              Reset to defaults
            </Button>
          </aside>
        </section>

        <Collapsible.Root style={{ marginTop: 'var(--space-xxl)' }}>
          <Collapsible.Trigger>
            Options JSON
            <Collapsible.Indicator>
              <ThemedIcon name="chevronRight" />
            </Collapsible.Indicator>
          </Collapsible.Trigger>
          <Collapsible.Panel>
            <div className="lab-stack-xs">
              <pre className="lab-pre">{json}</pre>
              <Button variant="secondary" onClick={copy}>
                <ThemedIcon name={copied ? 'check' : 'copy'} />
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </Collapsible.Panel>
        </Collapsible.Root>

        <footer className="lab-stack-s" style={{ marginTop: 'var(--space-xxl)' }}>
          <Separator />
          <p className="lab-meta">engine · components/loader-lab/neon-tube.ts · figma · website file, node 1115:27711</p>
        </footer>
      </div>
    </LabShell>
  );
}

/**
 * Rig card: the lab-card surface; on stage it takes the shared `.lab-card[data-selected]`. The
 * column layout is inline because the unlayered .lab-card `display: block` outranks
 * Tailwind's utilities, and a block <button> centres a short card's content vertically.
 */
const CARD: CSSProperties = { display: 'flex', flexDirection: 'column', padding: 'var(--space-xxs)' };

// ---------------------------------------------------------------------------
// Canvas helpers

/** Match a canvas's backing store to its CSS box (DPR ≤ 2); returns device W×H. */
function fit(canvas: HTMLCanvasElement, dpr: number): [number, number] | null {
  const cw = canvas.clientWidth;
  const ch = canvas.clientHeight;
  if (!cw || !ch) return null;
  const W = Math.round(cw * dpr);
  const H = Math.round(ch * dpr);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  return [W, H];
}

/** Stage background, plus Figma's thin white grid (12 × 8 square cells, inset). */
function paintBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, dpr: number, backdrop: Backdrop) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = STAGE_BG;
  ctx.fillRect(0, 0, W, H);
  if (backdrop !== 'grid') return;
  const cols = 12;
  const rows = 8;
  const cell = Math.min((W * 0.92) / cols, (H * 0.86) / rows);
  const x0 = (W - cell * cols) / 2;
  const y0 = (H - cell * rows) / 2;
  const lw = Math.max(1, Math.round(dpr));
  const snap = (v: number) => Math.round(v) + (lw % 2 ? 0.5 : 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let i = 0; i <= cols; i++) {
    const x = snap(x0 + i * cell);
    ctx.moveTo(x, snap(y0));
    ctx.lineTo(x, snap(y0 + rows * cell));
  }
  for (let j = 0; j <= rows; j++) {
    const y = snap(y0 + j * cell);
    ctx.moveTo(snap(x0), y);
    ctx.lineTo(snap(x0 + cols * cell), y);
  }
  ctx.stroke();
}

/** Figma's static tube as a ghost over the stage, same mapping as the rig. */
function paintReference(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Controls

/**
 * The scrub bar. The rAF loop pushes the shown time in through `bind`, so only this
 * re-renders each frame, not the lab. Any user change (drag, track press, keys) seeks,
 * which pauses on that pose.
 */
function ScrubSlider({
  duration,
  playing,
  onSeek,
  bind,
}: {
  duration: number;
  playing: boolean;
  onSeek: (t: number) => void;
  bind: { current: ((t: number) => void) | null };
}) {
  const [t, setT] = useState(0);
  useEffect(() => {
    bind.current = setT;
    return () => {
      bind.current = null;
    };
  }, [bind]);
  // The theme glides the thumb after a track press; while the clock drives it that glide
  // would trail the tube, so it's off during playback.
  const follow: CSSProperties | undefined = playing ? { transition: 'none' } : undefined;
  return (
    <div className="lab-stack-xxs">
      <Slider.Root className="w-full" value={t} min={0} max={duration} step={0.001} largeStep={10 * FRAME} onValueChange={onSeek}>
        <Slider.Heading>
          <Slider.Label>Scrub</Slider.Label>
          <span className="lab-meta">drag to pause on a pose</span>
        </Slider.Heading>
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator style={follow} />
            <Slider.Thumb aria-label="Scrub time" style={follow} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <div className="flex justify-between">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <Button
            key={f}
            variant="ghost"
            tabIndex={-1}
            aria-label={`Seek to ${(f * duration).toFixed(2)} s`}
            onClick={() => onSeek(f * duration)}
            className="tabular-nums"
          >
            {(f * duration).toFixed(2)}
          </Button>
        ))}
      </div>
    </div>
  );
}

function GradientStrip({ stops }: { stops: TubeOptions['stops'] }) {
  const css = [...stops]
    .sort((a, b) => a[0] - b[0])
    .map(([p, c]) => `${c} ${(p * 100).toFixed(1)}%`)
    .join(', ');
  return (
    <span
      className="block h-2 w-full"
      style={{ background: `linear-gradient(90deg, ${css})`, borderRadius: 'var(--radius-s)' }}
      aria-hidden
    />
  );
}

/** Single-choice segmented control. */
function Choices<V extends string>({
  label,
  showLabel = false,
  value,
  options,
  onChange,
  disabled,
}: {
  /** The group's accessible name; shown above it when `showLabel`. */
  label: string;
  showLabel?: boolean;
  value: V;
  options: readonly (readonly [V, string])[];
  onChange: (v: V) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const group = (
    <ToggleGroup
      {...(showLabel ? { 'aria-labelledby': id } : { 'aria-label': label })}
      value={[value]}
      // Single choice: ignore the empty value a second press would send.
      onValueChange={(v) => v[0] && onChange(v[0] as V)}
      disabled={disabled}
      className="flex-wrap"
    >
      {options.map(([v, text]) => (
        <Toggle key={v} value={v}>
          {text}
        </Toggle>
      ))}
    </ToggleGroup>
  );
  if (!showLabel) return group;
  return (
    <div className="lab-stack-xxs">
      <ToggleGroup.Label id={id}>{label}</ToggleGroup.Label>
      {group}
    </div>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Fieldset.Root>
      <Fieldset.Legend>{title}</Fieldset.Legend>
      {note && <p className="lab-meta">{note}</p>}
      {children}
    </Fieldset.Root>
  );
}

function Knob({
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
    <Slider.Root className="w-full" value={value} min={min} max={max} step={step} disabled={disabled} onValueChange={onChange}>
      <Slider.Heading>
        <Slider.Label>{label}</Slider.Label>
        <Slider.Value>{(_, values) => fmt(values[0])}</Slider.Value>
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

function SectionHead({ title, note }: { title: string; note: string }) {
  return (
    <div className="lab-row" style={{ alignItems: 'baseline' }}>
      <h2 className="lab-heading">{title}</h2>
      <span className="lab-meta">{note}</span>
    </div>
  );
}

function Readout({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="lab-meta tabular-nums" style={{ color: 'var(--cte-text)' }}>
      <span style={{ color: 'var(--cte-text-muted)', marginRight: 'var(--space-xxs)' }}>{label}</span>
      {children}
    </span>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="lab-code">{children}</kbd>;
}
