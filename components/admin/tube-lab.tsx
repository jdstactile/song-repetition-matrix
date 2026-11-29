'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { LOADER_GREEN, resolvePalette } from '@/components/loader-lab/shared';

const FG = '#EDEAE0';
const MUTED = 'rgba(237,234,224,0.5)';
const FAINT = 'rgba(237,234,224,0.28)';
const RULE = 'rgba(237,234,224,0.12)';
const G = LOADER_GREEN;
const STAGE_BG = '#111';

const LABEL = 'font-mono text-[10px] uppercase tracking-[0.22em]';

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
  const scrubRef = useRef<HTMLInputElement>(null);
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
      if (scrubRef.current) scrubRef.current.value = String(shown);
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
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const typing =
        el?.tagName === 'TEXTAREA' || (el?.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range');
      if (typing) return;
      if (e.key === ' ') {
        e.preventDefault(); // no page scroll, and no re-click of a focused button
        toggle();
      } else if (e.key === 'r' || e.key === 'R') replay();
      else if (e.key === 's' || e.key === 'S') reshuffle();
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && el?.tagName !== 'INPUT') {
        e.preventDefault();
        const c = clock.current;
        const base = c.playing ? (performance.now() - c.t0) / 1000 : c.held;
        seek(base + (e.key === 'ArrowRight' ? FRAME : -FRAME) * (e.shiftKey ? 10 : 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
    <main className="min-h-dvh px-6 py-10 md:px-12" style={{ backgroundColor: '#0B0B0B', color: FG }}>
      <header className="mx-auto max-w-[1400px]">
        <p className={LABEL} style={{ color: MUTED }}>
          dev only · loader lab · /admin/tube-lab
        </p>
        <h1 className="mt-2 font-pixel text-3xl md:text-4xl">Tube lab</h1>
        <p className="mt-3 max-w-2xl font-sans text-base" style={{ color: MUTED }}>
          The Figma neon tube, rebuilt as a rig. Only its spine and proportions come from the file; the body is
          stroked fresh every frame along a spine that moves. Pick a rig, scrub to judge the poses, then copy the
          options into <code>new NeonTube()</code>.
        </p>
        <p className={`mt-4 ${LABEL}`} style={{ color: FAINT }}>
          <Kbd>Space</Kbd> play / pause <span className="mx-2">·</span> <Kbd>R</Kbd> replay{' '}
          <span className="mx-2">·</span> <Kbd>←</Kbd>
          <Kbd>→</Kbd> step a frame (⇧ ×10) <span className="mx-2">·</span> <Kbd>S</Kbd> reshuffle track
        </p>
      </header>

      {/* ---- 01 · Stage ---- */}
      <section className="mx-auto mt-10 max-w-[1400px]">
        <SectionHead index="01" title="Stage" note={`${TUBE_RIG_INFO[rig].label} · one pass, offscreen to offscreen`} />
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-3" style={{ borderBottom: `1px solid ${RULE}` }}>
              <TransportButton primary onClick={toggle} label={playing ? 'Pause' : 'Play'}>
                {playing ? '❚❚ Pause' : '▶ Play'}
              </TransportButton>
              <TransportButton onClick={replay} label="Replay">
                ↻ Replay
              </TransportButton>
              <Toggle label="Auto-loop" on={loop} onChange={setLoop} />
              <span className="flex-1" />
              <Readout label="t">
                <span ref={tRef}>0.00</span>
                <span style={{ color: FAINT }}> / {knobs.duration.toFixed(2)}s</span>
              </Readout>
              <Readout label="p">
                <span ref={pRef}>0.00</span>
              </Readout>
            </div>

            <div
              className="relative mt-4 aspect-video w-full overflow-hidden"
              style={{ backgroundColor: STAGE_BG, boxShadow: `inset 0 0 0 1px ${RULE}` }}
            >
              <canvas ref={stageRef} className="block h-full w-full" aria-label="Neon tube stage" />
              <span className={`pointer-events-none absolute bottom-3 left-3 ${LABEL}`} style={{ color: FAINT }}>
                {rig} · {wave ? 'no track' : knobs.path === 'figma' ? 'figma track' : `seed ${knobs.seed}`}
                {compare ? ' · figma overlay' : ''}
                {playing ? '' : ' · paused'}
              </span>
            </div>

            <label className="mt-4 block">
              <span className="flex items-baseline justify-between">
                <span className={LABEL} style={{ color: MUTED }}>
                  Scrub
                </span>
                <span className={LABEL} style={{ color: FAINT }}>
                  drag to pause on a pose
                </span>
              </span>
              <input
                ref={scrubRef}
                type="range"
                aria-label="Scrub time"
                className={`${RANGE} mt-1 h-6`}
                min={0}
                max={knobs.duration}
                step={0.001}
                defaultValue={0}
                onInput={(e) => seek(Number((e.target as HTMLInputElement).value))}
              />
            </label>
            <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums" style={{ color: FAINT }} aria-hidden>
              {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                <button
                  key={f}
                  type="button"
                  tabIndex={-1}
                  onClick={() => seek(f * knobs.duration)}
                  className="px-1 transition-colors hover:text-[#EDEAE0]"
                >
                  {(f * knobs.duration).toFixed(2)}
                </button>
              ))}
            </div>
            {/* ---- 02 · Rig cards, under the stage so they sit beside the controls ---- */}
            <div className="mt-12">
              <SectionHead index="02" title="Rigs" note="every rig live on loop · current skin · click to stage" />
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {TUBE_RIGS.map((r, i) => {
                  const active = r === rig;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => set('rig', r)}
                      aria-pressed={active}
                      className="flex flex-col text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#6CFF9A]"
                      style={{ boxShadow: `inset 0 0 0 1px ${active ? 'rgba(108,255,154,0.55)' : RULE}` }}
                    >
                      <span className="block aspect-video w-full p-px" style={{ backgroundColor: STAGE_BG }}>
                        <canvas
                          ref={(el) => {
                            cardRefs.current[i] = el;
                          }}
                          className="block h-full w-full"
                          aria-hidden
                        />
                      </span>
                      <span className="flex flex-1 flex-col px-3 py-3" style={{ borderTop: `1px solid ${RULE}` }}>
                        <span className={`flex items-baseline justify-between gap-2 ${LABEL}`}>
                          <span style={{ color: active ? G.hot : FG }}>
                            <span style={{ color: FAINT }}>{String(i + 1).padStart(2, '0')}</span>{' '}
                            {TUBE_RIG_INFO[r].label}
                          </span>
                          <span style={{ color: active ? G.hot : FAINT }}>{active ? 'on stage' : 'stage'}</span>
                        </span>
                        <span className="mt-1.5 block font-sans text-[13px] leading-snug" style={{ color: MUTED }}>
                          {TUBE_RIG_INFO[r].blurb}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-6 lg:pt-1" aria-label="Tube controls">
            <Group title="Rig">
              <div className="grid grid-cols-2 gap-1">
                {TUBE_RIGS.map((r) => (
                  <Choice key={r} on={rig === r} onClick={() => set('rig', r)}>
                    {TUBE_RIG_INFO[r].label}
                  </Choice>
                ))}
              </div>
              <p className="font-sans text-[13px] leading-snug" style={{ color: MUTED }}>
                {TUBE_RIG_INFO[rig].blurb}
              </p>
            </Group>

            <Group title="Track" note={wave ? 'wave has no track' : undefined}>
              <Segmented<TubePath>
                value={knobs.path}
                options={[
                  ['figma', 'Figma'],
                  ['generated', 'Generated'],
                ]}
                onChange={(v) => set('path', v)}
                disabled={wave}
              />
              <div className="flex items-center justify-between gap-2">
                <label className={`flex items-center gap-2 ${LABEL}`} style={{ color: MUTED }}>
                  Seed
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={knobs.seed}
                    disabled={wave || knobs.path === 'figma'}
                    onChange={(e) => set('seed', Math.max(1, Math.round(Number(e.target.value) || 1)))}
                    className="w-16 bg-transparent px-1.5 py-1 font-mono text-[11px] tabular-nums outline-none disabled:opacity-30"
                    style={{ boxShadow: `inset 0 0 0 1px ${RULE}`, color: FG }}
                  />
                </label>
                <button
                  type="button"
                  onClick={reshuffle}
                  disabled={wave}
                  className={`${LABEL} px-2 py-1 transition-colors hover:bg-white/10 disabled:opacity-30`}
                  style={{ boxShadow: `inset 0 0 0 1px ${RULE}` }}
                >
                  Reshuffle
                </button>
              </div>
              <Slider label="Scale" value={knobs.scale} min={0.4} max={2} step={0.01} onChange={(v) => set('scale', v)} fmt={(v) => `${v.toFixed(2)}× w`} />
              <Slider label="Tilt" value={knobs.tilt} min={-45} max={45} step={1} onChange={(v) => set('tilt', v)} fmt={(v) => `${v}°`} />
            </Group>

            <Group title="Body">
              <Slider label="Thickness" value={knobs.thickness} min={0.2} max={2} step={0.01} onChange={(v) => set('thickness', v)} fmt={(v) => `${v.toFixed(2)}×`} />
              <Slider
                label="Length"
                value={knobs.length}
                min={0.05}
                max={1}
                step={0.01}
                onChange={(v) => set('length', v)}
                fmt={(v) => `${Math.round(v * 100)}% track`}
                disabled={rig === 'draw'}
              />
              <Segmented<TubeEase>
                label="Ease"
                value={knobs.ease}
                options={[
                  ['linear', 'Linear'],
                  ['inOut', 'In-out'],
                  ['surge', 'Surge'],
                ]}
                onChange={(v) => set('ease', v)}
              />
            </Group>

            <Group title="Motion" note={whip ? undefined : 'stiffness · damping: whip only'}>
              <Slider label="Duration" value={knobs.duration} min={0.5} max={6} step={0.05} onChange={(v) => set('duration', v)} fmt={(v) => `${v.toFixed(2)} s`} />
              <Slider label="Wiggle" value={knobs.wiggle} min={0} max={1} step={0.01} onChange={(v) => set('wiggle', v)} fmt={(v) => `${v.toFixed(2)} w`} />
              <Slider label="Wavelength" value={knobs.wavelength} min={1} max={24} step={0.1} onChange={(v) => set('wavelength', v)} fmt={(v) => `${v.toFixed(1)} w`} />
              <Slider label="Wiggle speed" value={knobs.wiggleSpeed} min={0} max={6} step={0.05} onChange={(v) => set('wiggleSpeed', v)} fmt={(v) => `${v.toFixed(2)} /s`} />
              <Slider label="Stiffness" value={knobs.stiffness} min={0} max={1} step={0.01} onChange={(v) => set('stiffness', v)} fmt={(v) => v.toFixed(2)} disabled={!whip} />
              <Slider label="Damping" value={knobs.damping} min={0} max={0.5} step={0.005} onChange={(v) => set('damping', v)} fmt={(v) => v.toFixed(3)} disabled={!whip} />
            </Group>

            <Group title="Skin">
              <GradientStrip stops={opts.stops} />
              <Choice on={color === 'figma'} onClick={() => setColor('figma')}>
                Figma gradient
              </Choice>
              <PalettePicker value={color === 'figma' ? '' : color} onChange={setColor} />
              <Segmented<TubeOptions['gradient']>
                label="Gradient runs"
                value={knobs.gradient}
                options={[
                  ['body', 'Along body'],
                  ['screen', 'Across screen'],
                ]}
                onChange={(v) => set('gradient', v)}
              />
              <Slider label="Glow" value={knobs.glow} min={0} max={1} step={0.01} onChange={(v) => set('glow', v)} fmt={(v) => v.toFixed(2)} />
              <Slider label="Highlight" value={knobs.highlight} min={0} max={1.8} step={0.01} onChange={(v) => set('highlight', v)} fmt={(v) => v.toFixed(2)} />
              <Slider label="Rim" value={knobs.rim} min={0} max={1.2} step={0.01} onChange={(v) => set('rim', v)} fmt={(v) => v.toFixed(2)} />
            </Group>

            <Group title="Reference">
              <Segmented<Backdrop>
                label="Backdrop"
                value={backdrop}
                options={[
                  ['none', 'None'],
                  ['grid', 'Figma grid'],
                ]}
                onChange={setBackdrop}
              />
              <Toggle label="Compare to Figma" on={compare} onChange={setCompare} />
            </Group>

            <button
              type="button"
              onClick={reset}
              className={`${LABEL} px-3 py-2 text-left transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#6CFF9A]`}
              style={{ boxShadow: `inset 0 0 0 1px ${RULE}` }}
            >
              Reset to defaults
            </button>
          </aside>
        </div>
      </section>

      <details className="mx-auto mt-16 max-w-[1400px]" style={{ borderTop: `1px solid ${RULE}` }}>
        <summary className={`cursor-pointer py-4 ${LABEL}`} style={{ color: MUTED }}>
          Options JSON
        </summary>
        <div className="flex items-start gap-3">
          <pre
            className="flex-1 overflow-x-auto p-4 font-mono text-[11px] leading-relaxed"
            style={{ backgroundColor: 'rgba(237,234,224,0.04)', color: MUTED }}
          >
            {json}
          </pre>
          <button
            type="button"
            onClick={copy}
            className={`${LABEL} px-3 py-2 transition-opacity hover:opacity-70`}
            style={{ boxShadow: `inset 0 0 0 1px ${copied ? G.mid : RULE}`, color: copied ? G.hot : FG }}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </details>

      <footer className={`mx-auto mt-16 max-w-[1400px] pt-4 ${LABEL}`} style={{ color: FAINT, borderTop: `1px solid ${RULE}` }}>
        engine · components/loader-lab/neon-tube.ts · figma · website file, node 1115:27711
      </footer>
    </main>
  );
}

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
// Controls (the glitch lab's vocabulary)

function GradientStrip({ stops }: { stops: TubeOptions['stops'] }) {
  const css = [...stops]
    .sort((a, b) => a[0] - b[0])
    .map(([p, c]) => `${c} ${(p * 100).toFixed(1)}%`)
    .join(', ');
  return <span className="block h-2 w-full" style={{ background: `linear-gradient(90deg, ${css})` }} aria-hidden />;
}

function TransportButton({
  children,
  onClick,
  label,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  label: string;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`${LABEL} min-w-[92px] px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#6CFF9A] ${
        primary ? 'hover:bg-[#6CFF9A] hover:text-[#020604]' : 'hover:bg-white/5'
      }`}
      style={{ boxShadow: `inset 0 0 0 1px ${primary ? G.mid : RULE}`, color: primary ? G.hot : FG }}
    >
      {children}
    </button>
  );
}

function Choice({
  on,
  onClick,
  children,
  disabled,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      disabled={disabled}
      className={`${LABEL} truncate px-2 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#6CFF9A] disabled:cursor-not-allowed disabled:opacity-30 ${on ? '' : 'hover:bg-white/5'}`}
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

function Segmented<V extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label?: string;
  value: V;
  options: readonly (readonly [V, string])[];
  onChange: (v: V) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <span className={LABEL} style={{ color: MUTED }}>
          {label}
        </span>
      )}
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(([v, text]) => (
          <Choice key={v} on={value === v} onClick={() => onChange(v)} disabled={disabled}>
            {text}
          </Choice>
        ))}
      </div>
    </div>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p
        className={`flex items-baseline justify-between gap-3 ${LABEL}`}
        style={{ color: FAINT, borderBottom: `1px solid ${RULE}`, paddingBottom: 6 }}
      >
        <span>{title}</span>
        {note && <span className="text-[9px] tracking-[0.16em]">{note}</span>}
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
        <span className={LABEL} style={{ color: disabled ? FAINT : MUTED }}>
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
