'use client';

// A page loader: the LCD swinger (or any FrameSource) run through the glitch
// engine, with a real loader lifecycle —
//   enter  bars wipe in over the page, the figure resolves out of dither
//   loop   the swinger, clean holds broken by short violent bursts
//   exit   escalating corruption, then the frame is punched out in hard bars
//          to reveal the page underneath; calls onDone.
// Flip `done` to true when the page is ready; the exit plays after `minLoop`.
//
// One rAF per loader, cancelled on unmount and parked while offscreen.
// prefers-reduced-motion → clean swinger, no glitch, instant enter/exit.
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { createLcdSwinger, drawLcdSwinger } from './lcd-swinger';
import { LOADER_GREEN, type FrameSource, type LoaderPalette } from './shared';
import { GlitchEngine, burstLevel, type GlitchPresetName } from './glitch-engine';
import { Rng } from './glitch-engine';
import { FIGMA_TUBE_STOPS, NeonTube, paletteStops, type TubeOptions } from './neon-tube';

export type LoaderPhase = 'enter' | 'loop' | 'exit' | 'done';

export type GlitchFrameInfo = { phase: LoaderPhase; k: number; t: number };

export type GlitchLoaderProps = {
  /** Corruption used for loop bursts. Default 'burst' (mixes everything). */
  preset?: GlitchPresetName;
  /** Peak corruption, 0–1. Default 0.8. */
  intensity?: number;
  /** RNG seed — same seed, same frames. */
  seed?: number;
  /** Glitch step rate. Corruption is recomputed this many times a second and held between. Default 15. */
  stepFps?: number;
  /** Average seconds between loop bursts. Default 2. */
  burstEvery?: number;
  /** 'bursts' = clean holds + bursts; 'sustained' = constant corruption at `intensity`. */
  rhythm?: 'bursts' | 'sustained';
  /** Figure square side, CSS px. Without `fill` this is also the canvas size. Default 160. */
  size?: number;
  /** Fill the parent (absolute inset-0) with the figure centred — full-page loader mode. */
  fill?: boolean;
  /** Device pixels per work pixel (crunch). Default 2. Auto-raised to keep work buffers small. */
  grain?: number;
  /** What gets glitched. Default: the pixel LCD swinger in `palette`. */
  source?: FrameSource;
  /** Colours for the glitch (and the default swinger). Default LOADER_GREEN. */
  palette?: LoaderPalette;
  /** Sweep the neon tube across the loader once, mid-loop. Default false. */
  squiggle?: boolean;
  /** Seconds into the loop before the tube sets off. Default 0.4. */
  squiggleAt?: number;
  /** Rig, track and skin for the tube (see neon-tube.ts). `duration` sets the sweep length. */
  tube?: Partial<TubeOptions>;
  /** 'figma' = the file's pink → mint → amber → lime; 'palette' = the loader's own ramp. */
  squiggleColors?: 'figma' | 'palette';
  /** Play the enter transition. Default true. */
  enter?: boolean;
  /** Set true when the page is ready; the exit plays, then onDone fires. */
  done?: boolean;
  /** Minimum loop time before an exit may start, ms. Default 0. */
  minLoop?: number;
  enterMs?: number;
  exitMs?: number;
  onDone?: () => void;
  onPhase?: (phase: LoaderPhase) => void;
  /** Per-frame readout (phase, current corruption, time) — for meters. */
  onFrame?: (info: GlitchFrameInfo) => void;
  scanlines?: boolean;
  grid?: boolean;
  /** Override prefers-reduced-motion (true/false), or follow the OS ('auto'). */
  reducedMotion?: boolean | 'auto';
  /** Park the loop while scrolled out of view. Default true. */
  pauseOffscreen?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
};

const MAX_WORK_PX = 420_000;

// The default swinger has to share the loader's palette, so build one per
// palette and keep it (presets are stable objects; a custom colour builds once).
const swingers = new WeakMap<LoaderPalette, FrameSource>();
function sourceFor(p: GlitchLoaderProps): FrameSource {
  if (p.source) return p.source;
  if (!p.palette || p.palette === LOADER_GREEN) return drawLcdSwinger;
  let s = swingers.get(p.palette);
  if (!s) swingers.set(p.palette, (s = createLcdSwinger({ style: 'pixel', palette: p.palette })));
  return s;
}

export function GlitchLoader(props: GlitchLoaderProps) {
  const { size = 160, fill = false, label = 'Loading', className, style } = props;
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // The tube gets its own full-resolution canvas: it's the one smooth element,
  // so it shouldn't inherit the glitch canvas's chunky grain.
  const tubeRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef(props);
  useLayoutEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = new GlitchEngine(sourceFor(propsRef.current), propsRef.current.palette ?? LOADER_GREEN);
    const tubeCanvas = tubeRef.current;
    const tubeCtx = tubeCanvas?.getContext('2d') ?? null;
    const tube = new NeonTube();
    let tubeOpts: Partial<TubeOptions> | undefined;
    let tubeStops: readonly (readonly [number, string])[] | null = null;
    // The tube renders into a buffer, then lands on screen whole, or torn into
    // stepped bands while a glitch burst is running.
    const tubeBuf = document.createElement('canvas');
    const tubeBufCtx = tubeBuf.getContext('2d');
    const tearRng = new Rng();
    let tubeLive = false;
    let loopAt = -1;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

    let raf = 0;
    let visible = true;
    let cssW = 0;
    let cssH = 0;
    let layoutKey = '';
    const t0 = performance.now();
    let phase: LoaderPhase = propsRef.current.enter === false ? 'loop' : 'enter';
    let phaseAt = t0;
    if (phase === 'loop') loopAt = t0;

    const setPhase = (p: LoaderPhase, now: number) => {
      phase = p;
      phaseAt = now;
      if (p === 'loop') loopAt = now;
      engine.invalidate();
      propsRef.current.onPhase?.(p);
    };

    const layout = () => {
      const p = propsRef.current;
      const dpr = window.devicePixelRatio || 1;
      const w = p.fill ? cssW : (p.size ?? 160);
      const h = p.fill ? cssH : (p.size ?? 160);
      if (w < 2 || h < 2) return false;
      let grain = Math.max(0.5, p.grain ?? 2);
      // Keep per-pixel work bounded on big stages: coarser grain, never more pixels.
      const area = (w * dpr * h * dpr) / (grain * grain);
      if (area > MAX_WORK_PX) grain *= Math.sqrt(area / MAX_WORK_PX);
      const scale = dpr / grain;
      const key = `${w}x${h}@${scale.toFixed(3)}|${p.size ?? 160}`;
      if (key === layoutKey) return true;
      layoutKey = key;
      const W = Math.max(8, Math.round(w * scale));
      const H = Math.max(8, Math.round(h * scale));
      canvas.width = W;
      canvas.height = H;
      ctx.imageSmoothingEnabled = false;
      engine.resize(W, H, (p.size ?? 160) * scale);
      if (tubeCanvas) {
        const td = Math.min(dpr, 2);
        tubeCanvas.width = tubeBuf.width = Math.round(w * td);
        tubeCanvas.height = tubeBuf.height = Math.round(h * td);
      }
      return true;
    };

    const tick = (now: number) => {
      raf = 0;
      if (!visible) return;
      const p = propsRef.current;
      if (!layout()) {
        raf = requestAnimationFrame(tick);
        return;
      }
      engine.source = sourceFor(p);
      engine.setPalette(p.palette ?? LOADER_GREEN);
      const reduced = p.reducedMotion === 'auto' || p.reducedMotion === undefined ? mq.matches : p.reducedMotion;
      const t = (now - t0) / 1000;
      const stepFps = Math.max(4, Math.min(30, p.stepFps ?? 15));
      const seed = p.seed ?? 1;
      const enterMs = p.enterMs ?? 900;
      const exitMs = p.exitMs ?? 850;

      if (phase === 'enter' && (reduced || now - phaseAt >= enterMs)) setPhase('loop', now);
      if (phase === 'loop' && p.done && now - phaseAt >= (p.minLoop ?? 0)) setPhase('exit', now);
      if (phase === 'exit' && (reduced || now - phaseAt >= exitMs)) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        tubeCtx?.clearRect(0, 0, tubeCanvas!.width, tubeCanvas!.height);
        setPhase('done', now);
        p.onFrame?.({ phase: 'done', k: 0, t });
        p.onDone?.();
        return;
      }

      let k = 0;
      if (phase === 'enter' || phase === 'exit') {
        const prog = (now - phaseAt) / (phase === 'enter' ? enterMs : exitMs);
        engine.transition(ctx, t, phase === 'enter' ? 'in' : 'out', prog, {
          stepFps,
          seed,
          scanlines: p.scanlines,
          grid: p.grid,
        });
        k = 1;
      } else {
        const intensity = Math.max(0, Math.min(1, p.intensity ?? 0.8));
        k = reduced
          ? 0
          : p.rhythm === 'sustained'
            ? intensity
            : intensity * burstLevel(t, seed, p.burstEvery ?? 2, stepFps);
        engine.frame(ctx, t, {
          preset: p.preset ?? 'burst',
          k,
          stepFps,
          seed,
          scanlines: p.scanlines,
          grid: p.grid,
        });
      }
      // Neon tube: once per lifecycle, starting `squiggleAt` into the loop. It
      // keeps going through an early exit so it never vanishes mid-screen.
      if (tubeCtx && tubeCanvas && tubeBufCtx) {
        const pal = p.palette ?? LOADER_GREEN;
        const stops = p.squiggleColors === 'palette' ? paletteStops(pal) : FIGMA_TUBE_STOPS;
        if (p.tube !== tubeOpts || stops.some((s, i) => s[1] !== tubeStops?.[i]?.[1])) {
          tubeOpts = p.tube;
          tubeStops = stops;
          tube.set({ ...p.tube, stops });
        }
        const startAt = loopAt < 0 ? -1 : loopAt + (p.squiggleAt ?? 0.4) * 1000;
        const ts = startAt < 0 ? -1 : (now - startAt) / 1000;
        const on = !!p.squiggle && !reduced && ts >= 0 && ts <= tube.duration;
        if (on || tubeLive) tubeCtx.clearRect(0, 0, tubeCanvas.width, tubeCanvas.height);
        if (on) {
          const W = tubeCanvas.width, H = tubeCanvas.height;
          const tear = phase === 'loop' ? k : 0.5;
          if (tear < 0.06) {
            tube.render(tubeCtx, W, H, ts);
          } else {
            tubeBufCtx.clearRect(0, 0, W, H);
            tube.render(tubeBufCtx, W, H, ts);
            tearRng.reset(seed, Math.floor(t * stepFps), 0x70be);
            for (let y = 0; y < H; ) {
              const bh = Math.max(2, Math.round(H * tearRng.range(0.02, 0.1)));
              const shove = tearRng.chance(0.5) ? tearRng.range(-1, 1) * W * 0.08 * tear * (tearRng.chance(0.2) ? 3 : 1) : 0;
              const h = Math.min(bh, H - y);
              tubeCtx.drawImage(tubeBuf, 0, y, W, h, shove, y, W, h);
              y += bh;
            }
          }
        }
        tubeLive = on;
      }
      p.onFrame?.({ phase, k, t });
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!raf && phase !== 'done') raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      cssW = Math.round(r.width);
      cssH = Math.round(r.height);
    });
    ro.observe(wrap);
    const rect = wrap.getBoundingClientRect();
    cssW = Math.round(rect.width);
    cssH = Math.round(rect.height);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = propsRef.current.pauseOffscreen === false || !!entry?.isIntersecting;
        if (visible) start();
      },
      { rootMargin: '64px' },
    );
    io.observe(wrap);
    start();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      role="status"
      aria-label={label}
      className={className}
      style={{
        position: fill ? 'absolute' : 'relative',
        inset: fill ? 0 : undefined,
        width: fill ? undefined : size,
        height: fill ? undefined : size,
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          imageRendering: 'pixelated',
        }}
      />
      <canvas
        ref={tubeRef}
        aria-hidden
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
    </div>
  );
}
