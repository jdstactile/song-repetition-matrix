// Glitch engine for the cyberpunk page loaders (/admin/glitch-lab).
//
// Pure canvas, no deps. A FrameSource paints a clean frame into an offscreen
// canvas; a preset reads that frame as opaque pixels (bright = figure,
// LOADER_GREEN.bg = empty) and composites a corrupted version onto the visible
// canvas. Everything is monochrome green: "channel split" is done with the
// dim / mid / hot luminance levels of LOADER_GREEN, never RGB.
//
// Timing: corruption *steps*. A glitched frame is computed once per step
// (stepFps, ~12–24) from a seeded RNG keyed on (seed, step, preset), and held
// until the next step — so it reads as dropped/mangled video frames rather
// than an eased CSS effect, and the same seed always replays the same frames.
// Clean frames (k = 0) pass the source straight through at full rAF rate.
import { LOADER_GREEN, luminance, type FrameSource, type LoaderPalette } from './shared';

// ---------------------------------------------------------------------------
// Presets

export type GlitchPresetName =
  | 'slice'
  | 'datamosh'
  | 'barWipe'
  | 'ditherDissolve'
  | 'scanTear'
  | 'channelGhost'
  | 'gridCorrupt'
  | 'burst';

export const GLITCH_PRESETS: readonly { name: GlitchPresetName; label: string; blurb: string }[] = [
  { name: 'burst', label: 'Burst', blurb: 'sequencer · mixes and stacks the others per step' },
  { name: 'slice', label: 'Slice', blurb: 'horizontal bands cut and shoved sideways' },
  { name: 'datamosh', label: 'Datamosh', blurb: 'stale blocks, pixel smears, macroblocks' },
  { name: 'barWipe', label: 'Bar wipe', blurb: 'hard full-frame bars of varying level' },
  { name: 'ditherDissolve', label: 'Dither', blurb: 'figure breaks into bayer / x-pattern dots' },
  { name: 'scanTear', label: 'Scan tear', blurb: 'tracking tear with skewed, wrapped rows' },
  { name: 'channelGhost', label: 'Ghost', blurb: 'dim / hot luminance copies offset' },
  { name: 'gridCorrupt', label: 'Grid', blurb: 'cells dislocate under a grid, x-rows, ticks' },
];

export const GLITCH_PRESET_NAMES = GLITCH_PRESETS.map((p) => p.name);

// ---------------------------------------------------------------------------
// Seeded RNG — mulberry32, re-seeded per (seed, step, salt) so frames are
// stable and replayable. One instance per engine; no per-frame allocation.

export class Rng {
  private s = 1;

  reset(a: number, b = 0, c = 0, d = 0): this {
    let h = 2166136261 ^ Math.imul(a | 0, 0x9e3779b1);
    h = Math.imul(h ^ (b | 0), 16777619);
    h = Math.imul(h ^ (c | 0), 0x85ebca6b);
    h = Math.imul(h ^ (d | 0), 0xc2b2ae35);
    h ^= h >>> 15;
    this.s = h >>> 0;
    return this;
  }

  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }

  int(a: number, b: number): number {
    return a + Math.floor(this.next() * (b - a + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  sign(): 1 | -1 {
    return this.next() < 0.5 ? -1 : 1;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

// Stateless hash → [0,1), for per-pixel/per-block lookups inside loops.
function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// Palette

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Everything palette-derived, computed once per palette (see GlitchEngine.setPalette).
type PaletteKit = {
  p: LoaderPalette;
  bg: [number, number, number];
  ghost: [number, number, number];
  /** Bar tones, weighted toward the dark end — the reference's bars are mostly
   *  dim/mid slabs with the occasional over-driven one. */
  bars: readonly string[];
  /** A pixel counts as "figure" above this luminance: halfway between ghost
   *  (unlit LCD segments stay background) and dim. ~40 for phosphor green. */
  figLum: number;
};

function paletteKit(p: LoaderPalette): PaletteKit {
  return {
    p,
    bg: rgb(p.bg),
    ghost: rgb(p.ghost),
    bars: [p.bg, p.bg, p.ghost, p.ghost, p.dim, p.dim, p.dim, p.mid, p.mid, p.hot],
    figLum: (luminance(p.ghost) + luminance(p.dim)) / 2,
  };
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// ---------------------------------------------------------------------------
// Engine

export type GlitchFrameOptions = {
  preset: GlitchPresetName;
  /** Corruption amount for this frame, 0–1. 0 = clean pass-through. */
  k: number;
  stepFps: number;
  seed: number;
  scanlines?: boolean;
  /** Thin grid + baseline ticks overlaid on corrupted frames. */
  grid?: boolean;
};

type Fx = (e: GlitchEngine, input: HTMLCanvasElement, out: CanvasRenderingContext2D, k: number, r: Rng) => void;

function makeCanvas(w: number, h: number, read = false) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const ctx = c.getContext('2d', { willReadFrequently: read }) as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

export class GlitchEngine {
  source: FrameSource;
  W = 0;
  H = 0;
  /** Chunk quantum in work px — every offset/size is a multiple of this. */
  U = 1;
  /** Figure square inside the frame (work px). */
  fig = { x: 0, y: 0, s: 0 };
  readonly rng = new Rng();

  src!: HTMLCanvasElement;
  srcCtx!: CanvasRenderingContext2D;
  /** Intermediate for stacked effects. */
  a!: HTMLCanvasElement;
  aCtx!: CanvasRenderingContext2D;
  /** Stale frame for datamosh block copies. */
  prev!: HTMLCanvasElement;
  prevCtx!: CanvasRenderingContext2D;
  hasPrev = false;
  /** Tiny canvas for macroblock (downscale→upscale) copies. */
  tiny!: HTMLCanvasElement;
  tinyCtx!: CanvasRenderingContext2D;
  tintDim!: HTMLCanvasElement;
  tintDimCtx!: CanvasRenderingContext2D;
  tintHot!: HTMLCanvasElement;
  tintHotCtx!: CanvasRenderingContext2D;

  /** Reused output buffer for per-pixel effects. */
  work: ImageData | null = null;
  maskData: ImageData | null = null;
  private srcData: ImageData | null = null;
  private maskFresh = false;
  private tintsFresh = false;
  private scanPattern: CanvasPattern | null = null;
  /** Per-block scratch for ditherDissolve (amount / pattern / slip). */
  blockAmt = new Float32Array(0);
  blockPat = new Uint8Array(0);
  blockShift = new Int8Array(0);

  private lastStep = -1;
  private lastKey = '';
  private stepCount = 0;
  private lastSnap = -1;

  /** Active palette, plus the values derived from it. */
  pal: PaletteKit;

  constructor(source: FrameSource, palette: LoaderPalette = LOADER_GREEN) {
    this.source = source;
    this.pal = paletteKit(palette);
  }

  /** Swap colours. Drops cached tints and the held corrupted frame. */
  setPalette(palette: LoaderPalette) {
    if (palette === this.pal.p) return;
    this.pal = paletteKit(palette);
    this.tintsFresh = false;
    this.maskFresh = false;
    this.invalidate();
  }

  /** Size the work buffers. `figure` is the figure square's side in work px. */
  resize(W: number, H: number, figure: number) {
    W = Math.max(8, Math.round(W));
    H = Math.max(8, Math.round(H));
    const s = Math.max(8, Math.round(Math.min(figure, W, H)));
    const sameDims = W === this.W && H === this.H;
    this.fig = { x: Math.round((W - s) / 2), y: Math.round((H - s) / 2), s };
    this.U = Math.max(1, Math.round(s / 90));
    this.lastStep = -1;
    this.lastKey = '';
    if (sameDims && this.src) return;
    this.W = W;
    this.H = H;
    ({ c: this.src, ctx: this.srcCtx } = makeCanvas(W, H, true));
    ({ c: this.a, ctx: this.aCtx } = makeCanvas(W, H, true));
    ({ c: this.prev, ctx: this.prevCtx } = makeCanvas(W, H));
    ({ c: this.tiny, ctx: this.tinyCtx } = makeCanvas(Math.ceil(W / 2), Math.ceil(H / 2)));
    ({ c: this.tintDim, ctx: this.tintDimCtx } = makeCanvas(W, H));
    ({ c: this.tintHot, ctx: this.tintHotCtx } = makeCanvas(W, H));
    this.work = this.srcCtx.createImageData(W, H);
    this.maskData = null;
    this.hasPrev = false;
    this.scanPattern = null;
  }

  /** Paint the clean source at time t (seconds) into `src`. */
  paintSource(t: number) {
    const { srcCtx: c, W, H, fig } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = this.pal.p.bg;
    c.fillRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.rect(fig.x, fig.y, fig.s, fig.s);
    c.clip();
    c.translate(fig.x, fig.y);
    this.source(c, fig.s, fig.s, t);
    c.restore();
    this.srcData = null;
    this.maskFresh = false;
    this.tintsFresh = false;
  }

  /** Pixels of `c` — cached for `src` within a step. */
  pixels(c: HTMLCanvasElement): ImageData {
    if (c === this.src) {
      if (!this.srcData) this.srcData = this.srcCtx.getImageData(0, 0, this.W, this.H);
      return this.srcData;
    }
    return this.aCtx.getImageData(0, 0, this.W, this.H);
  }

  /** Is (x, y) a figure pixel in the current source? */
  isFigure(x: number, y: number): boolean {
    const d = this.pixels(this.src).data;
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return false;
    const i = ((y | 0) * this.W + (x | 0)) * 4;
    return d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1 > this.pal.figLum;
  }

  /** Figure mask (white figure, transparent elsewhere) as dim/hot tint layers. */
  ensureTints() {
    if (this.tintsFresh) return;
    const { W, H } = this;
    const d = this.pixels(this.src).data;
    if (!this.maskData) this.maskData = this.srcCtx.createImageData(W, H);
    const m = this.maskData.data;
    if (!this.maskFresh) {
      for (let i = 0; i < d.length; i += 4) {
        const lit = d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1 > this.pal.figLum;
        m[i] = m[i + 1] = m[i + 2] = 255;
        m[i + 3] = lit ? 255 : 0;
      }
      this.maskFresh = true;
    }
    for (const [ctx, color] of [
      [this.tintDimCtx, this.pal.p.dim],
      [this.tintHotCtx, this.pal.p.hot],
    ] as const) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      ctx.putImageData(this.maskData, 0, 0);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    this.tintsFresh = true;
  }

  /** Quantise a length to the chunk grid. */
  q(v: number): number {
    return Math.round(v / this.U) * this.U;
  }

  /**
   * Render one loop frame. Clean frames repaint every call; corrupted frames
   * are computed once per step and then held.
   */
  frame(out: CanvasRenderingContext2D, t: number, o: GlitchFrameOptions) {
    const k = Math.max(0, Math.min(1, o.k));
    const step = Math.floor(t * o.stepFps);
    if (k <= 0.001) {
      this.paintSource(t);
      reset(out);
      out.clearRect(0, 0, this.W, this.H);
      out.drawImage(this.src, 0, 0);
      if (o.scanlines) this.scanlines(out);
      // Keep a stale frame around so datamosh has an older pose to pull from.
      if (step % 8 === 0 && step !== this.lastSnap) {
        this.lastSnap = step;
        this.snapshot(this.src);
      }
      this.lastStep = -1;
      return;
    }
    const key = `${o.preset}|${k.toFixed(2)}|${o.seed}|${o.scanlines ? 1 : 0}${o.grid ? 1 : 0}`;
    if (step === this.lastStep && key === this.lastKey) return;
    this.lastStep = step;
    this.lastKey = key;
    this.stepCount++;

    // The figure judders at the step rate during corruption — no smooth motion
    // under a glitch.
    this.paintSource(step / o.stepFps);
    const r = this.rng.reset(o.seed, step, PRESET_SALT[o.preset]);
    reset(out);
    out.clearRect(0, 0, this.W, this.H);
    FX[o.preset](this, this.src, out, k, r);
    reset(out);
    // HUD debris flickers in on some corrupted steps, not all of them.
    if (o.grid && o.preset !== 'gridCorrupt' && r.chance(0.2 + 0.25 * k)) gridOverlay(this, out, k, r);
    if (o.scanlines) this.scanlines(out);
    if (this.stepCount % 5 === 0) this.snapshot(out.canvas as HTMLCanvasElement);
  }

  /**
   * Enter / exit transition at progress p (0–1). Uses transparency: the enter
   * starts from a see-through canvas and bars wipe in to cover; the exit ends
   * by punching the frame out in hard bars to reveal whatever is underneath.
   */
  transition(out: CanvasRenderingContext2D, t: number, dir: 'in' | 'out', p: number, o: Omit<GlitchFrameOptions, 'preset' | 'k'>) {
    p = Math.max(0, Math.min(1, p));
    const step = Math.floor(t * o.stepFps);
    const key = `${dir}|${o.seed}|${o.scanlines ? 1 : 0}`;
    if (step === this.lastStep && key === this.lastKey) return;
    this.lastStep = step;
    this.lastKey = key;
    this.stepCount++;
    this.paintSource(step / o.stepFps);
    const r = this.rng.reset(o.seed, step, dir === 'in' ? 901 : 907);
    const { W, H, src, a, aCtx } = this;
    reset(out);
    reset(aCtx);

    if (dir === 'in') {
      if (p < 0.3) {
        // Bars arrive over the page underneath.
        out.clearRect(0, 0, W, H);
        bars(this, out, r, 0.2 + (p / 0.3) * 0.9, r.chance(0.75), false);
      } else if (p < 0.82) {
        const q = (p - 0.3) / 0.52;
        // Figure resolves out of dither, sliced, behind thinning bars.
        FX.ditherDissolve(this, src, aCtx, 1 - q * 0.85, r);
        FX.slice(this, a, out, 0.95 - q * 0.6, r);
        reset(out);
        bars(this, out, r, (1 - q) * 0.75, r.chance(0.8), false);
        if (r.chance(0.5)) gridOverlay(this, out, 0.6, r);
      } else {
        const q = (p - 0.82) / 0.18;
        if (r.chance(0.8 - q)) FX.slice(this, src, out, 0.4 * (1 - q), r);
        else out.drawImage(src, 0, 0);
      }
    } else {
      if (p < 0.35) {
        const q = p / 0.35;
        FX.datamosh(this, src, aCtx, 0.35 + 0.55 * q, r);
        FX.slice(this, a, out, 0.45 + 0.55 * q, r);
      } else if (p < 0.65) {
        const q = (p - 0.35) / 0.3;
        FX.ditherDissolve(this, src, aCtx, 0.45 + 0.55 * q, r);
        FX.scanTear(this, a, out, 0.9, r);
        reset(out);
        bars(this, out, r, 0.25 + q * 0.75, r.chance(0.7), false);
      } else {
        const q = (p - 0.65) / 0.35;
        // Frame is mostly bars now; punch it out in hard bands.
        FX.slice(this, src, out, 1, r);
        reset(out);
        bars(this, out, r, 0.85, r.chance(0.7), false);
        bars(this, out, r, q * 1.25, r.chance(0.8), true);
        if (p >= 0.999) out.clearRect(0, 0, W, H);
      }
    }
    reset(out);
    if (o.scanlines) this.scanlines(out);
  }

  /** Force the next frame()/transition() call to recompute. */
  invalidate() {
    this.lastStep = -1;
    this.lastKey = '';
  }

  private snapshot(c: HTMLCanvasElement) {
    this.prevCtx.globalCompositeOperation = 'copy';
    this.prevCtx.drawImage(c, 0, 0);
    this.prevCtx.globalCompositeOperation = 'source-over';
    this.hasPrev = true;
  }

  private scanlines(out: CanvasRenderingContext2D) {
    if (!this.scanPattern) {
      const p = this.U < 2 ? 2 : this.U * 2;
      const { c, ctx } = makeCanvas(1, p);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(0, p / 2, 1, p / 2);
      this.scanPattern = out.createPattern(c, 'repeat');
    }
    if (!this.scanPattern) return;
    out.save();
    // Only darken what we painted — transparent areas (mid-transition) stay clear.
    out.globalCompositeOperation = 'source-atop';
    out.fillStyle = this.scanPattern;
    out.fillRect(0, 0, this.W, this.H);
    out.restore();
  }
}

function reset(c: CanvasRenderingContext2D) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.imageSmoothingEnabled = false;
}

// ---------------------------------------------------------------------------
// Shared pieces

/** Band heights: mostly thin slivers, the odd fat slab. */
function bandH(e: GlitchEngine, r: Rng, k: number): number {
  return e.U * (r.chance(0.62) ? r.int(1, 3) : r.int(4, 5 + Math.round(18 * k)));
}

/**
 * Full-frame hard bars. `cov` = fraction of the axis covered. `clear` punches
 * transparent bars instead of painting them (exit reveal).
 */
function bars(e: GlitchEngine, out: CanvasRenderingContext2D, r: Rng, cov: number, horizontal: boolean, clear: boolean) {
  const { W, H, U } = e;
  const len = horizontal ? H : W;
  const span = horizontal ? W : H;
  let pos = 0;
  while (pos < len) {
    const sz = U * (r.chance(0.55) ? r.int(1, 4) : r.int(5, 30));
    if (r.next() < cov) {
      if (clear) {
        if (horizontal) out.clearRect(0, pos, W, sz);
        else out.clearRect(pos, 0, sz, H);
      } else {
        out.fillStyle = r.pick(e.pal.bars);
        if (r.chance(0.16)) {
          // Barcode run: segments with gaps along the bar.
          let s = 0;
          while (s < span) {
            const seg = U * r.int(2, 18);
            if (r.chance(0.6)) {
              if (horizontal) out.fillRect(s, pos, seg, sz);
              else out.fillRect(pos, s, sz, seg);
            }
            s += seg + U * r.int(1, 6);
          }
        } else if (horizontal) {
          // Bars don't always span — some stop short, like the reference.
          const x0 = r.chance(0.75) ? 0 : e.q(r.next() * W * 0.6);
          out.fillRect(x0, pos, W - x0, sz);
        } else out.fillRect(pos, 0, sz, H);
        if (r.chance(0.14)) {
          out.fillStyle = r.chance(0.5) ? e.pal.p.hot : e.pal.p.mid;
          if (horizontal) out.fillRect(0, pos, W, Math.max(1, U >> 1));
          else out.fillRect(pos, 0, Math.max(1, U >> 1), H);
        }
      }
    }
    pos += sz;
  }
}

function xGlyph(out: CanvasRenderingContext2D, x: number, y: number, u: number) {
  out.fillRect(x, y, u, u);
  out.fillRect(x + 2 * u, y, u, u);
  out.fillRect(x + u, y + u, u, u);
  out.fillRect(x, y + 2 * u, u, u);
  out.fillRect(x + 2 * u, y + 2 * u, u, u);
}

function plusGlyph(out: CanvasRenderingContext2D, x: number, y: number, u: number) {
  out.fillRect(x + u, y, u, 3 * u);
  out.fillRect(x, y + u, 3 * u, u);
}

/** Thin grid, a row of x markers and baseline ticks — the reference's HUD debris. */
function gridOverlay(e: GlitchEngine, out: CanvasRenderingContext2D, k: number, r: Rng) {
  const { W, H, U, fig } = e;
  out.save();
  out.globalCompositeOperation = 'source-atop';
  const cell = U * r.pick([8, 12, 16]);
  // Grid only over a region, not the whole frame.
  const gx0 = e.q(fig.x - fig.s * 0.15 + r.next() * fig.s * 0.3);
  const gy0 = e.q(fig.y + r.next() * fig.s * 0.4);
  const gx1 = Math.min(W, gx0 + e.q(fig.s * r.range(0.5, 1.1)));
  const gy1 = Math.min(H, gy0 + e.q(fig.s * r.range(0.3, 0.7)));
  out.globalAlpha = 0.5 + 0.3 * k;
  out.fillStyle = e.pal.p.dim;
  for (let x = gx0; x <= gx1; x += cell) out.fillRect(x, gy0, 1, gy1 - gy0);
  for (let y = gy0; y <= gy1; y += cell) out.fillRect(gx0, y, gx1 - gx0, 1);
  out.globalAlpha = 1;
  // Baseline with ticks.
  const by = Math.min(H - 3 * U, fig.y + fig.s - U * 2);
  out.fillStyle = e.pal.p.dim;
  out.fillRect(fig.x, by, fig.s, 1);
  out.fillStyle = e.pal.p.mid;
  for (let x = fig.x, i = 0; x < fig.x + fig.s; x += U * 4, i++) out.fillRect(x, by - (i % 4 === 0 ? 2 * U : U), 1, i % 4 === 0 ? 2 * U : U);
  // X-marker row, part-width.
  if (r.chance(0.7)) {
    const xy = r.chance(0.5) ? by + U : e.q(fig.y + r.next() * fig.s);
    const xs = e.q(fig.x + r.next() * fig.s * 0.5);
    const n = r.int(4, 14);
    out.fillStyle = r.chance(0.3) ? e.pal.p.hot : e.pal.p.mid;
    for (let i = 0; i < n; i++) xGlyph(out, xs + i * U * 5, xy, Math.max(1, U >> 1) || 1);
  }
  out.restore();
}

// ---------------------------------------------------------------------------
// Effects. Each reads `input` (opaque frame) and fully paints `out`.

const slice: Fx = (e, input, out, k, r) => {
  const { W, H, U, fig } = e;
  out.drawImage(input, 0, 0);
  const n = 2 + Math.round(k * 14);
  for (let i = 0; i < n; i++) {
    const h = bandH(e, r, k);
    // Bias bands onto the figure, where displacement reads.
    const y = e.q(r.chance(0.8) ? fig.y + r.next() * (fig.s - h) : r.next() * (H - h));
    const m = r.next();
    let dx = e.q(m * m * (0.06 + 0.4 * k) * W) * r.sign();
    if (dx === 0) dx = U * r.sign();
    out.fillStyle = e.pal.p.bg;
    out.fillRect(0, y, W, h);
    if (r.chance(0.18)) {
      // Echo: a dim copy left at the original position.
      out.globalAlpha = 0.3;
      out.drawImage(input, 0, y, W, h, 0, y, W, h);
      out.globalAlpha = 1;
    }
    out.drawImage(input, 0, y, W, h, dx, y, W, h);
    if (r.chance(0.3 * k)) out.drawImage(input, 0, y, W, h, dx - Math.sign(dx) * W, y, W, h);
  }
  // Flecks — thin hot shards sticking out of the figure.
  const nf = Math.round(k * 7);
  for (let i = 0; i < nf; i++) {
    out.fillStyle = r.chance(0.5) ? e.pal.p.hot : e.pal.p.mid;
    out.fillRect(e.q(fig.x + r.range(-0.1, 1) * fig.s), e.q(fig.y + r.next() * fig.s), U * r.int(2, 12), Math.max(1, U >> 1));
  }
};

const datamosh: Fx = (e, input, out, k, r) => {
  const { W, U, fig } = e;
  out.drawImage(input, 0, 0);
  // Stale / misplaced blocks.
  const n = 2 + Math.round(k * 14);
  for (let i = 0; i < n; i++) {
    const w = U * r.int(6, 36);
    const h = U * r.int(2, 14);
    const sx = e.q(fig.x + r.range(-0.1, 0.9) * fig.s);
    const sy = e.q(fig.y + r.range(-0.05, 0.95) * fig.s);
    const dx = sx + e.q(r.range(-0.35, 0.35) * fig.s);
    const dy = sy + e.q(r.range(-0.12, 0.12) * fig.s);
    const from = e.hasPrev && r.chance(0.5) ? e.prev : input;
    out.drawImage(from, sx, sy, w, h, dx, dy, w, h);
  }
  // Pixel smears: a one-pixel column stretched across a band.
  const ns = 1 + Math.round(k * 5);
  for (let i = 0; i < ns; i++) {
    const h = U * r.int(1, 7);
    const y = e.q(fig.y + r.next() * (fig.s - h));
    let x0 = -1;
    for (let tries = 0; tries < 10; tries++) {
      const x = e.q(fig.x + r.next() * fig.s);
      if (e.isFigure(x, y + (h >> 1))) {
        x0 = x;
        break;
      }
    }
    if (x0 < 0) continue;
    if (r.chance(0.6)) out.drawImage(input, x0, y, 1, h, x0, y, W - x0, h);
    else out.drawImage(input, x0, y, 1, h, 0, y, x0, h);
  }
  // Macroblocks: downscale a region, blow it back up.
  const np = Math.round(k * 3 + r.next());
  e.tinyCtx.imageSmoothingEnabled = false;
  for (let i = 0; i < np; i++) {
    const w = U * r.int(10, 34);
    const h = U * r.int(6, 22);
    const x = e.q(fig.x + r.range(-0.1, 0.8) * fig.s);
    const y = e.q(fig.y + r.range(0, 0.8) * fig.s);
    const cell = U * r.int(3, 8);
    const sw = Math.max(1, Math.ceil(w / cell));
    const sh = Math.max(1, Math.ceil(h / cell));
    e.tinyCtx.drawImage(input, x, y, w, h, 0, 0, sw, sh);
    out.drawImage(e.tiny, 0, 0, sw, sh, x, y, w, h);
  }
};

const barWipe: Fx = (e, input, out, k, r) => {
  out.drawImage(input, 0, 0);
  bars(e, out, r, 0.15 + 0.85 * k, r.chance(0.7), false);
};

const ditherDissolve: Fx = (e, input, out, k, r) => {
  const { W, H, U } = e;
  const d = e.pixels(input).data;
  const work = e.work!;
  const o = work.data;
  const block = U * 8;
  const bw = Math.ceil(W / block);
  const bh = Math.ceil(H / block);
  const nb = bw * bh;
  // Per-block dissolve amount + pattern. Arrays reused across frames.
  if (e.blockAmt.length < nb) {
    e.blockAmt = new Float32Array(nb);
    e.blockPat = new Uint8Array(nb);
    e.blockShift = new Int8Array(nb);
  }
  const ba = e.blockAmt;
  const bp = e.blockPat;
  const bs = e.blockShift;
  const salt = r.int(0, 1 << 30);
  for (let b = 0; b < nb; b++) {
    // Coarse noise so dissolve comes in patches, not uniformly.
    const bx = b % bw;
    const by = (b / bw) | 0;
    const n = hash01(bx >> 1, by, salt) * 0.55 + hash01(bx, by, salt + 7) * 0.45;
    ba[b] = Math.max(0, Math.min(1, k * 1.45 - n * 0.9 + 0.08));
    bp[b] = (hash01(bx >> 2, by >> 1, salt + 13) * 3) | 0;
    bs[b] = ba[b] > 0.4 && hash01(bx, by, salt + 29) < 0.35 * k ? (hash01(bx, by, salt + 31) < 0.5 ? -1 : 1) : 0;
  }
  const [br, bgc, bb] = e.pal.bg;
  const [gr, gg, gb] = e.pal.ghost;
  for (let y = 0; y < H; y++) {
    const cy = (y / U) | 0;
    const brow = ((y / block) | 0) * bw;
    for (let x = 0; x < W; x++) {
      const b = brow + ((x / block) | 0);
      const amt = ba[b];
      // Whole dissolved blocks can slip sideways a chunk.
      const sx = bs[b] ? Math.min(W - 1, Math.max(0, x + bs[b] * U * 2)) : x;
      const si = (y * W + sx) * 4;
      const i = (y * W + x) * 4;
      const R = d[si], Gc = d[si + 1], B = d[si + 2];
      const lit = R * 0.3 + Gc * 0.6 + B * 0.1 > e.pal.figLum;
      if (!lit || amt <= 0) {
        o[i] = R;
        o[i + 1] = Gc;
        o[i + 2] = B;
        o[i + 3] = 255;
        continue;
      }
      const cx = (x / U) | 0;
      const bay = BAYER4[(cy & 3) * 4 + (cx & 3)] / 16;
      let v: number;
      const pat = bp[b];
      if (pat === 0) v = bay;
      else if (pat === 1) {
        const m = cx % 3, nn = cy % 3;
        v = m === nn || m + nn === 2 ? 0.92 : bay * 0.5;
      } else v = (cy & 1) === 0 ? 0.5 + bay * 0.5 : bay * 0.35;
      // At full dissolve the x / line patterns survive as structure (the
      // reference's x-dither), bayer thins to ~25%.
      if (v >= amt * 0.75) {
        o[i] = R;
        o[i + 1] = Gc;
        o[i + 2] = B;
      } else if (amt < 0.7 && v >= amt * 0.55) {
        // Half-dropped pixels fall to the unlit-LCD ghost level.
        o[i] = gr;
        o[i + 1] = gg;
        o[i + 2] = gb;
      } else {
        o[i] = br;
        o[i + 1] = bgc;
        o[i + 2] = bb;
      }
      o[i + 3] = 255;
    }
  }
  out.putImageData(work, 0, 0);
  // '+' markers floating in dissolved patches.
  out.fillStyle = e.pal.p.mid;
  let plus = 0;
  for (let b = 0; b < nb && plus < 10; b++) {
    if (ba[b] > 0.55 && hash01(b, 3, salt) < 0.2) {
      const px = (b % bw) * block + (block >> 1);
      const py = ((b / bw) | 0) * block + (block >> 1);
      // Only where there was figure — markers float inside the dissolving shape.
      if (!e.isFigure(px, py)) continue;
      plusGlyph(out, px, py, Math.max(1, U >> 1));
      plus++;
    }
  }
};

const scanTear: Fx = (e, input, out, k, r) => {
  const { W, H, U, fig } = e;
  // Occasional vertical frame-hop on hard hits.
  const hop = k > 0.6 && r.chance(0.4) ? U * r.int(1, 4) * r.sign() : 0;
  out.fillStyle = e.pal.p.bg;
  out.fillRect(0, 0, W, H);
  out.drawImage(input, 0, hop);
  const tearY = e.q(fig.y + r.range(0.15, 0.85) * fig.s);
  const D = e.q((0.08 + 0.35 * k * r.next()) * W) * r.sign() || U;
  const band = e.q(fig.s * (0.08 + 0.45 * k));
  // Below the tear: rows skewed hard, decaying back to true, wrapping around.
  for (let y = 0; y < band; y += U) {
    const f = 1 - y / band;
    const off = e.q(D * f * f + r.range(-1, 1) * U * 2 * k);
    const yy = tearY + y;
    if (yy >= H) break;
    out.drawImage(input, 0, yy, W, U, off, yy, W, U);
    out.drawImage(input, 0, yy, W, U, off - Math.sign(off || 1) * W, yy, W, U);
  }
  // Jitter band elsewhere: per-row tracking wobble.
  const jh = U * r.int(4, 4 + Math.round(22 * k));
  const jy = e.q(fig.y + r.next() * (fig.s - jh));
  for (let y = jy; y < jy + jh; y += U) {
    const off = e.q(r.range(-1, 1) * k * 0.05 * W);
    out.fillStyle = e.pal.p.bg;
    out.fillRect(0, y, W, U);
    out.drawImage(input, 0, y, W, U, off, y, W, U);
  }
  // Tear seam.
  const lw = Math.max(1, U >> 1);
  out.fillStyle = e.pal.p.hot;
  const sx = r.chance(0.5) ? 0 : e.q(r.next() * W * 0.4);
  out.fillRect(sx, tearY, W - sx, lw);
  out.fillStyle = e.pal.p.dim;
  out.fillRect(0, tearY + U * 2, e.q(W * r.range(0.3, 1)), lw);
};

const channelGhost: Fx = (e, input, out, k, r) => {
  const { W, H, U } = e;
  e.ensureTints();
  out.fillStyle = e.pal.p.bg;
  out.fillRect(0, 0, W, H);
  const d = U + e.q(k * 0.07 * W * (0.5 + r.next()));
  const dy = r.chance(0.3) ? U * r.sign() : 0;
  out.globalAlpha = 0.5;
  out.drawImage(e.tintHot, Math.round(d * 0.6), -dy);
  out.globalAlpha = 1;
  out.drawImage(e.tintDim, -d, dy);
  out.globalCompositeOperation = 'lighten';
  out.drawImage(input, 0, 0);
  out.globalCompositeOperation = 'source-over';
  // A few bands where the split is wildly different.
  const n = Math.round(k * 5);
  for (let i = 0; i < n; i++) {
    const h = bandH(e, r, k);
    const y = e.q(e.fig.y + r.next() * (e.fig.s - h));
    const dd = e.q(d * r.range(1.5, 4)) * r.sign();
    out.fillStyle = e.pal.p.bg;
    out.fillRect(0, y, W, h);
    out.drawImage(e.tintDim, 0, y, W, h, -dd, y, W, h);
    out.globalAlpha = 0.6;
    out.drawImage(e.tintHot, 0, y, W, h, dd >> 1, y, W, h);
    out.globalAlpha = 1;
    out.globalCompositeOperation = 'lighten';
    out.drawImage(input, 0, y, W, h, e.q(r.range(-1, 1) * d), y, W, h);
    out.globalCompositeOperation = 'source-over';
  }
};

const gridCorrupt: Fx = (e, input, out, k, r) => {
  const { W, H, U, fig } = e;
  out.drawImage(input, 0, 0);
  const C = U * r.pick([6, 8, 10, 12]);
  const x0 = Math.max(0, e.q(fig.x - C * 2));
  const y0 = Math.max(0, e.q(fig.y));
  const x1 = Math.min(W, fig.x + fig.s + C * 2);
  const y1 = Math.min(H, fig.y + fig.s);
  for (let cy = y0; cy < y1; cy += C) {
    for (let cx = x0; cx < x1; cx += C) {
      if (r.next() >= k * 0.5) continue;
      const m = r.next();
      if (m < 0.45) {
        let sdx = U * r.int(-4, 4);
        if (!sdx) sdx = U * 2;
        out.fillStyle = e.pal.p.bg;
        out.fillRect(cx, cy, C, C);
        out.drawImage(input, cx - sdx, cy, C, C, cx, cy, C, C);
      } else if (m < 0.6) {
        out.fillStyle = e.pal.p.bg;
        out.fillRect(cx, cy, C, C);
      } else if (m < 0.7) {
        out.fillStyle = e.pal.p.dim;
        out.fillRect(cx, cy, C, C);
      } else if (m < 0.85) {
        out.drawImage(input, cx, Math.max(0, cy - C), C, C, cx, cy, C, C);
      } else {
        // Smear a single column across the cell.
        out.drawImage(input, cx + e.q(r.next() * C), cy, 1, C, cx, cy, C, C);
      }
    }
  }
  // Grid lines over the corrupted region.
  out.globalAlpha = 0.55;
  out.fillStyle = e.pal.p.dim;
  const gx1 = x0 + e.q((x1 - x0) * r.range(0.5, 1));
  const gy0 = y0 + e.q((y1 - y0) * r.range(0, 0.4));
  for (let x = x0; x <= gx1; x += C) out.fillRect(x, gy0, 1, y1 - gy0);
  for (let y = gy0; y <= y1; y += C) out.fillRect(x0, y, gx1 - x0, 1);
  out.globalAlpha = 1;
  // X-marker row along the baseline + ticks.
  const by = Math.min(H - 3 * U, fig.y + fig.s - U * 3);
  const u = Math.max(1, U >> 1);
  out.fillStyle = e.pal.p.mid;
  const xs = x0 + e.q(r.next() * (x1 - x0) * 0.3);
  const nx = r.int(6, 18);
  for (let i = 0; i < nx; i++) xGlyph(out, xs + i * U * 5, by, u);
  out.fillStyle = e.pal.p.dim;
  out.fillRect(x0, by + 4 * u, x1 - x0, 1);
  for (let x = x0, i = 0; x < x1; x += U * 3, i++) out.fillRect(x, by + 4 * u - (i % 5 === 0 ? 2 * U : U), 1, i % 5 === 0 ? 2 * U : U);
};

// The pool `burst` draws from — slice/datamosh weighted up, they carry the look.
const BURST_POOL: readonly Fx[] = [slice, slice, datamosh, datamosh, scanTear, gridCorrupt, ditherDissolve, channelGhost];

const burst: Fx = (e, input, out, k, r) => {
  // A single violent full-bar frame now and then.
  if (k > 0.55 && r.chance(0.08 + 0.18 * k)) {
    out.drawImage(input, 0, 0);
    bars(e, out, r, r.range(0.7, 1), r.chance(0.7), false);
    return;
  }
  const A = r.pick(BURST_POOL);
  if (r.chance(0.25 + 0.35 * k)) {
    let B = r.pick(BURST_POOL);
    if (B === A) B = slice === A ? datamosh : slice;
    reset(e.aCtx);
    A(e, input, e.aCtx, k * r.range(0.5, 1), r);
    reset(e.aCtx);
    B(e, e.a, out, k, r);
  } else A(e, input, out, k, r);
};

const FX: Record<GlitchPresetName, Fx> = {
  slice,
  datamosh,
  barWipe,
  ditherDissolve,
  scanTear,
  channelGhost,
  gridCorrupt,
  burst,
};

const PRESET_SALT: Record<GlitchPresetName, number> = {
  slice: 11,
  datamosh: 23,
  barWipe: 37,
  ditherDissolve: 41,
  scanTear: 53,
  channelGhost: 67,
  gridCorrupt: 79,
  burst: 97,
};

// ---------------------------------------------------------------------------
// Rhythm: "clean hold → short violent burst → clean".

const rhythmRng = new Rng();

/**
 * Corruption level at time t for a bursty loop. Time is cut into windows of
 * `every` seconds; each window holds one burst of 0.12–0.5s at a random
 * offset. Inside a burst the level is re-rolled every step (spiky, with the odd
 * clean frame); outside it's 0 apart from rare single-step micro-glitches.
 */
export function burstLevel(t: number, seed: number, every: number, stepFps: number): number {
  every = Math.max(0.3, every);
  const win = Math.floor(t / every);
  const r = rhythmRng.reset(seed, win, 7177);
  const start = win * every + r.next() * every * 0.55;
  const dur = Math.min(every * 0.6, 0.12 + r.next() * 0.38);
  const step = Math.floor(t * stepFps);
  const s = rhythmRng.reset(seed, step, 7193);
  if (t >= start && t < start + dur) {
    if (s.chance(0.1)) return 0;
    // Peak in the middle third, still jagged.
    const ph = (t - start) / dur;
    const env = ph < 0.2 ? 0.6 : ph > 0.8 ? 0.55 : 1;
    return env * (0.4 + 0.6 * s.next());
  }
  return s.chance(0.012) ? 0.12 + 0.2 * s.next() : 0;
}
