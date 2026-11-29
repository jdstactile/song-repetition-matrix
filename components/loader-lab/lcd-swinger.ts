// LCD swinger — a person on a swing, drawn the way an old handheld LCD toy
// would: a handful of fixed pose shapes printed on the glass, animation by
// switching which one is lit. Unlit poses stay faintly visible as ghost
// segments, a segment that just switched off fades over ~100ms (the panel's
// response lag), and the whole thing steps between arc positions instead of
// rotating smoothly.
//
// The figure rhymes with the home-page swinger (components/home/swing-scene.ts):
// seated, hands high on the rope, legs pumping out at the front of the arc and
// tucking back under the seat at the back.
//
// Everything is a canvas FrameSource (see ./shared.ts). Geometry is built once
// as Path2D in a 100-unit design space, then baked per canvas size into
// sprites; a frame is one ghost-layer blit plus a blit per lit/fading segment.
// No per-frame allocations. Painting is stateless in `t`, so a consumer can
// scrub, rewind or call the same t twice and get the same pixels.
import { LOADER_GREEN, type FrameSource, type LoaderPalette } from './shared';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const LCD_STYLES = ['segment', 'outline', 'pixel', 'dotMatrix', 'phosphor'] as const;
export type LcdStyle = (typeof LCD_STYLES)[number];
export type LcdPhase = 'enter' | 'loop' | 'exit' | 'cycle';
export type LcdFrame = 'none' | 'beam' | 'aframe';

export interface LcdSwingerOptions {
  /** Rendering style — see LCD_STYLE_INFO. Each style has its own defaults. */
  style?: LcdStyle;
  /** Discrete positions along the loop arc (3–31). */
  steps?: number;
  /** Swing amplitude either side of rest, degrees. */
  amplitude?: number;
  /** Seconds for one full back-and-forth. */
  period?: number;
  /** Unlit segment visibility. 0 = none, 1 = palette.ghost, 2 = palette.dim. */
  ghost?: number;
  /** ms a segment takes to fade out after switching off (LCD response lag). */
  persistence?: number;
  /** ms a segment takes to fade in. 0 = snap on. */
  rise?: number;
  /** 0–1 soft halo around lit segments. */
  glow?: number;
  /** 0–1 strength of the glass texture (cell grid, pixel grid or scanlines). */
  grid?: number;
  /** Cell pitch in design units for pixel / dotMatrix (the panel is 100 units tall). */
  cell?: number;
  /** dotMatrix cell shape. */
  dot?: 'round' | 'square';
  /** Static printed structure behind the swinger. */
  frame?: LcdFrame;
  /** Draw the rope as part of each pose. */
  rope?: boolean;
  /** Colours. Any LoaderPalette (see LOADER_PALETTES / makeLoaderPalette). */
  palette?: LoaderPalette;
  /** Mirror the whole panel horizontally: the rider faces left and jumps off to the left. */
  flip?: boolean;
  /**
   * enter: blank, then swings in from high on the back-swing and settles into the loop.
   * loop:  just the loop.
   * exit:  loops to the next forward top, the rider jumps off, the empty swing settles and the panel goes dark.
   * cycle: enter → `loops` periods → exit → short pause, repeating forever.
   */
  phase?: LcdPhase;
  /** For enter/loop: request the exit at this t (seconds). It happens at the next forward top. */
  exitAt?: number | null;
  /** cycle: whole periods spent looping between enter and exit. */
  loops?: number;
}

export type ResolvedLcdOptions = Required<Omit<LcdSwingerOptions, 'exitAt'>> & { exitAt: number | null };

export type LcdSegmentKind = 'loop' | 'enter' | 'jump' | 'swing';
export interface LcdSegmentInfo {
  kind: LcdSegmentKind;
  label: string;
}

export interface LcdSwinger extends FrameSource {
  readonly options: ResolvedLcdOptions;
  readonly segments: readonly LcdSegmentInfo[];
  /** Index of the loop pose at rest (centre of the arc). */
  readonly restSegment: number;
  /** Change phase / exit request without rebuilding geometry or bakes. */
  setTimeline(phase: LcdPhase, exitAt?: number | null): void;
  /** t at which the current timeline goes dark for good, or null if it never does. */
  endTime(): number | null;
  /** cycle phase: seconds per repeat. */
  cycleLength(): number;
  /** Segments lit at t, written into `out` (length ≥ 2, -1 = none). */
  activeAt(t: number, out: Int16Array | number[]): void;
  /** One segment lit, statically — for pose strips. */
  drawSegment(ctx: CanvasRenderingContext2D, w: number, h: number, index: number, ghosts?: boolean): void;
  /** Every segment at once — the printed electrode mask of the panel. */
  drawMask(ctx: CanvasRenderingContext2D, w: number, h: number): void;
}

export const LCD_STYLE_INFO: Record<LcdStyle, { label: string; blurb: string }> = {
  segment: { label: 'Segment', blurb: 'Seven printed poses, solid silhouettes, ghosts always on the glass.' },
  outline: { label: 'Outline', blurb: 'The printed mask: hairline pose outlines, a pose fills in when lit.' },
  pixel: { label: 'Pixel', blurb: '1-bit sprite on a ~32-cell grid, scaled up nearest-neighbour.' },
  dotMatrix: { label: 'Dot matrix', blurb: 'Rasterised onto a coarse LED grid, every unlit dot faintly visible.' },
  phosphor: { label: 'Phosphor', blurb: 'Smooth 25-step arc with long phosphor persistence trails.' },
};

const COMMON: Omit<ResolvedLcdOptions, 'style'> = {
  steps: 7,
  amplitude: 40,
  period: 1.6,
  ghost: 1,
  persistence: 130,
  rise: 0,
  glow: 0.5,
  grid: 0.3,
  cell: 2.6,
  dot: 'round',
  frame: 'beam',
  rope: true,
  flip: false,
  palette: LOADER_GREEN,
  phase: 'enter',
  exitAt: null,
  loops: 2,
};

export const LCD_STYLE_DEFAULTS: Record<LcdStyle, ResolvedLcdOptions> = {
  segment: { ...COMMON, style: 'segment' },
  outline: { ...COMMON, style: 'outline', steps: 5, persistence: 110, ghost: 1.35, glow: 0.3, grid: 0 },
  pixel: { ...COMMON, style: 'pixel', flip: true, steps: 7, persistence: 90, ghost: 0.8, glow: 0.15, grid: 0.55, cell: 2.5 },
  dotMatrix: {
    ...COMMON,
    style: 'dotMatrix',
    steps: 9,
    persistence: 150,
    rise: 20,
    ghost: 1,
    glow: 0.35,
    grid: 0,
    cell: 2.8,
  },
  phosphor: {
    ...COMMON,
    style: 'phosphor',
    steps: 25,
    persistence: 520,
    rise: 10,
    ghost: 0.45,
    glow: 0.9,
    grid: 0.5,
  },
};

export function resolveLcdOptions(opts: LcdSwingerOptions = {}): ResolvedLcdOptions {
  const base = LCD_STYLE_DEFAULTS[opts.style ?? 'segment'];
  const out = { ...base } as ResolvedLcdOptions;
  for (const k of Object.keys(opts) as (keyof LcdSwingerOptions)[]) {
    const v = opts[k];
    if (v !== undefined) (out as unknown as Record<string, unknown>)[k] = v;
  }
  out.steps = Math.max(3, Math.min(31, Math.round(out.steps)));
  out.amplitude = Math.max(8, Math.min(70, out.amplitude));
  out.period = Math.max(0.4, out.period);
  out.cell = Math.max(1.5, Math.min(8, out.cell));
  out.loops = Math.max(0, Math.round(out.loops));
  return out;
}

// ---------------------------------------------------------------------------
// Geometry (design units: the panel is 100 × 100, y down)
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const ROPE = 50; // pivot → seat centre (raw units, before the fit)
const BODY = 1.1; // rider scale relative to the rope — chunky reads better at 96px
const HIP_U = -1.8; // hip sits just behind the rope line…
const HIP_V = 3.6; // …and this far above the seat
const GRIP_V = 23; // hands grip the rope this far above the seat
const ENTER_SPAN = 0.62; // rad beyond the loop's back extreme the entry poses reach
const BLANK = 0.2; // s of empty panel before the swinger swings in
const EXIT_HOLD = 0.55; // s the empty swing rests at centre before the panel goes dark
const CYCLE_PAUSE = 0.7; // s of dark panel between cycles

type P2 = [number, number];

// Fit transform applied as shapes are built: raw geometry → panel units, then
// optionally mirrored about the panel centre (x → 100 - x). Mirroring happens
// before any rasterising, so grid styles still snap to the same cell lattice.
const fit = { s: 1, x: 0, y: 0, flip: false };
const fx = (x: number) => (fit.flip ? 100 - x : x);

class Shape {
  path = new Path2D();
  x0 = Infinity;
  y0 = Infinity;
  x1 = -Infinity;
  y1 = -Infinity;
  // Rasterised cell mask (pixel / dotMatrix), in grid cells anchored at the design origin.
  cells: Uint8Array | null = null;
  ci = 0;
  cj = 0;
  cw = 0;
  ch = 0;

  grow(x: number, y: number, r: number) {
    if (x - r < this.x0) this.x0 = x - r;
    if (y - r < this.y0) this.y0 = y - r;
    if (x + r > this.x1) this.x1 = x + r;
    if (y + r > this.y1) this.y1 = y + r;
  }

  // Tapered capsule. Every subpath winds clockwise, so a nonzero fill of the
  // whole Path2D is the union of the parts — one flat silhouette per pose.
  cap(ax: number, ay: number, ar: number, bx: number, by: number, br: number) {
    ax = fx(fit.x + ax * fit.s);
    ay = fit.y + ay * fit.s;
    bx = fx(fit.x + bx * fit.s);
    by = fit.y + by * fit.s;
    ar *= fit.s;
    br *= fit.s;
    const a = Math.atan2(by - ay, bx - ax);
    this.path.moveTo(ax + ar * Math.cos(a + Math.PI / 2), ay + ar * Math.sin(a + Math.PI / 2));
    this.path.arc(ax, ay, ar, a + Math.PI / 2, a + (3 * Math.PI) / 2);
    this.path.arc(bx, by, br, a - Math.PI / 2, a + Math.PI / 2);
    this.path.closePath();
    this.grow(ax, ay, ar);
    this.grow(bx, by, br);
  }

  circle(x: number, y: number, r: number) {
    x = fx(fit.x + x * fit.s);
    y = fit.y + y * fit.s;
    r *= fit.s;
    this.path.moveTo(x + r, y);
    this.path.arc(x, y, r, 0, TAU);
    this.path.closePath();
    this.grow(x, y, r);
  }
}

interface FigureSpec {
  hx: number; // hip, world
  hy: number;
  rot: number; // local frame rotation; seated on a rope at θ this is -θ
  lean: number; // torso lean back from local up (rad)
  thigh: number; // thigh angle above local forward
  shin: number; // shin angle: 0 = hanging straight down, π/2 + thigh = straight leg
  grip: P2 | null; // hand on the rope (world), or null for free arms
  armAng?: number; // free arms: angle from local up, + = forward
  armBend?: number;
  neck?: number; // extra head gap (grid styles need it or the head merges into the torso)
}

const ARM_A = 6.8;
const ARM_B = 6.4;

function addFigure(sh: Shape, f: FigureSpec) {
  const c = Math.cos(f.rot) * BODY;
  const s = Math.sin(f.rot) * BODY;
  // local (u forward, w up; body units) → world
  const W = (u: number, w: number): P2 => [f.hx + u * c + w * s, f.hy + u * s - w * c];
  const cap = (a: P2, ar: number, b: P2, br: number) => {
    const A = W(a[0], a[1]);
    const B = W(b[0], b[1]);
    sh.cap(A[0], A[1], ar * BODY, B[0], B[1], br * BODY);
  };
  const dot = (p: P2, r: number) => {
    const P = W(p[0], p[1]);
    sh.circle(P[0], P[1], r * BODY);
  };

  // Torso + head
  const tA: P2 = [0, 1.4];
  const dT: P2 = [-Math.sin(f.lean), Math.cos(f.lean)];
  const tB: P2 = [tA[0] + 12 * dT[0], tA[1] + 12 * dT[1]];
  dot([-0.3, 0.9], 3.4); // pelvis
  cap(tA, 3.3, tB, 3.6);
  const hl = f.lean - 0.12;
  const nk = 8.9 + (f.neck ?? 0);
  dot([tB[0] - nk * Math.sin(hl), tB[1] + nk * Math.cos(hl)], 4.2);

  // Legs
  const hip: P2 = [1, 0.4];
  const knee: P2 = [hip[0] + 10.5 * Math.cos(f.thigh), hip[1] + 10.5 * Math.sin(f.thigh)];
  const ankle: P2 = [knee[0] + 9.5 * Math.sin(f.shin), knee[1] - 9.5 * Math.cos(f.shin)];
  const toe: P2 = [ankle[0] + 3.6 * Math.cos(f.shin), ankle[1] + 3.6 * Math.sin(f.shin)];
  cap(hip, 2.9, knee, 2.4);
  cap(knee, 2.3, ankle, 1.9);
  cap(ankle, 1.8, toe, 1.5);

  // Arm (side view: one arm reads as both)
  const S: P2 = [tB[0] - 1.2 * dT[0] + 0.4, tB[1] - 1.2 * dT[1]];
  let elbow: P2;
  let hand: P2;
  if (f.grip) {
    const dx0 = f.grip[0] - f.hx;
    const dy0 = f.grip[1] - f.hy;
    const H: P2 = [(dx0 * c + dy0 * s) / (BODY * BODY), (dx0 * s - dy0 * c) / (BODY * BODY)];
    const vx = H[0] - S[0];
    const vy = H[1] - S[1];
    const d = Math.max(Math.abs(ARM_A - ARM_B) + 0.01, Math.min(ARM_A + ARM_B - 0.01, Math.hypot(vx, vy)));
    const base = Math.atan2(vy, vx);
    const al = Math.acos((ARM_A * ARM_A + d * d - ARM_B * ARM_B) / (2 * ARM_A * d));
    const e1: P2 = [S[0] + ARM_A * Math.cos(base + al), S[1] + ARM_A * Math.sin(base + al)];
    const e2: P2 = [S[0] + ARM_A * Math.cos(base - al), S[1] + ARM_A * Math.sin(base - al)];
    elbow = e1[1] < e2[1] ? e1 : e2; // elbows hang down
    hand = [S[0] + d * Math.cos(base), S[1] + d * Math.sin(base)];
  } else {
    const a1 = f.armAng ?? 0;
    const a2 = a1 + (f.armBend ?? 0);
    elbow = [S[0] + ARM_A * Math.sin(a1), S[1] + ARM_A * Math.cos(a1)];
    hand = [elbow[0] + ARM_B * Math.sin(a2), elbow[1] + ARM_B * Math.cos(a2)];
  }
  cap(S, 1.9, elbow, 1.7);
  cap(elbow, 1.7, hand, 1.5);
  dot(hand, 1.9);
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);

interface Geometry {
  shapes: Shape[]; // all segments, in index order
  frame: Shape | null;
  info: LcdSegmentInfo[];
}

interface Layout {
  N: number; // loop poses
  E: number; // entry poses
  J: number; // jump poses
  ENTER0: number;
  JUMP0: number;
  SWING0: number;
  total: number;
  amp: number; // rad
  step: number; // rad between loop poses
  dEnter: number; // rad between entry poses
}

function layoutFor(o: ResolvedLcdOptions): Layout {
  const N = o.steps;
  const amp = (o.amplitude * Math.PI) / 180;
  const step = (2 * amp) / (N - 1);
  const E = Math.max(2, Math.min(6, Math.floor(0.55 / step)));
  const J = 3;
  return {
    N,
    E,
    J,
    ENTER0: N,
    JUMP0: N + E,
    SWING0: N + E + J,
    total: N + E + J + N,
    amp,
    step,
    dEnter: ENTER_SPAN / E,
  };
}

// Raw geometry hangs from a pivot at (0, 0); the `fit` transform maps it onto
// the panel. Frame pieces are built afterwards, directly in panel units.
function buildPoses(o: ResolvedLcdOptions, L: Layout, ropeR: number, neck = 0): Geometry {
  const seated = (sh: Shape, theta: number, e: number, body: boolean) => {
    const dx = Math.sin(theta);
    const dy = Math.cos(theta);
    const fx = Math.cos(theta);
    const fy = -Math.sin(theta);
    const R = (u: number, v: number): P2 => [v * dx + u * fx, v * dy + u * fy];
    if (o.rope) {
      const end = R(0, ROPE - 0.5);
      sh.cap(0, 0, ropeR, end[0], end[1], ropeR);
    }
    const s0 = R(-6 * BODY, ROPE + 0.5);
    const s1 = R(5 * BODY, ROPE + 0.5);
    sh.cap(s0[0], s0[1], 1.3 * BODY, s1[0], s1[1], 1.3 * BODY);
    if (!body) return;
    const hip = R(HIP_U * BODY, ROPE - HIP_V * BODY);
    const k = smooth(e);
    const thigh = lerp(0.02, 0.3, k);
    addFigure(sh, {
      hx: hip[0],
      hy: hip[1],
      rot: -theta,
      lean: lerp(-0.12, 0.42, k),
      thigh,
      shin: lerp(-0.5, Math.PI / 2 + thigh - 0.12, k),
      grip: R(0, ROPE - GRIP_V * BODY),
      neck,
    });
  };

  const shapes: Shape[] = [];
  const info: LcdSegmentInfo[] = [];

  // Loop arc, back extreme → front extreme. Legs extend as the arc goes forward.
  for (let i = 0; i < L.N; i++) {
    const sh = new Shape();
    seated(sh, -L.amp + i * L.step, i / (L.N - 1), true);
    shapes.push(sh);
    info.push({ kind: 'loop', label: `P${i + 1}` });
  }
  // Entry poses: higher on the back-swing than the loop ever goes, nearest first.
  for (let k = 1; k <= L.E; k++) {
    const sh = new Shape();
    seated(sh, -L.amp - k * L.dEnter, 0, true);
    shapes.push(sh);
    info.push({ kind: 'enter', label: `E${k}` });
  }
  // Jump-off: released at the front top, the rider flies up and out of frame.
  const hv = ROPE - HIP_V * BODY;
  const hx = hv * Math.sin(L.amp) + HIP_U * BODY * Math.cos(L.amp);
  const hy = hv * Math.cos(L.amp) - HIP_U * BODY * Math.sin(L.amp);
  const B = BODY;
  const jumps: Omit<FigureSpec, 'grip'>[] = [
    { hx: hx + 5 * B, hy: hy - 7 * B, rot: -L.amp * 0.55, lean: 0.25, thigh: 0.12, shin: Math.PI / 2 - 0.05, armAng: 0.2, armBend: -0.25 },
    { hx: hx + 13 * B, hy: hy - 10 * B, rot: -0.1, lean: 0.05, thigh: 0.8, shin: -0.25, armAng: 0.45, armBend: 0.1 },
    { hx: hx + 21 * B, hy: hy - 3 * B, rot: 0.12, lean: -0.08, thigh: -0.95, shin: 0.15, armAng: 1.25, armBend: 0.2 },
  ];
  jumps.forEach((j, n) => {
    const sh = new Shape();
    addFigure(sh, { ...j, grip: null, neck });
    shapes.push(sh);
    info.push({ kind: 'jump', label: `J${n + 1}` });
  });
  // The empty swing (rope + seat only), one per loop position.
  for (let i = 0; i < L.N; i++) {
    const sh = new Shape();
    seated(sh, -L.amp + i * L.step, 0, false);
    shapes.push(sh);
    info.push({ kind: 'swing', label: `S${i + 1}` });
  }
  return { shapes, frame: null, info };
}

// Fit the loop arc's footprint (plus the beam above the pivot) into the panel,
// centred. The rider faces right and kicks forward, so the pivot ends up left of
// centre — and a small amplitude zooms in rather than leaving empty glass.
function fittedGeometry(o: ResolvedLcdOptions, L: Layout): Geometry {
  const grid = o.style === 'pixel' || o.style === 'dotMatrix';
  fit.s = 1;
  fit.x = 0;
  fit.y = 0;
  fit.flip = false;
  const probe = buildPoses(o, L, 0.8);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < L.N; i++) {
    x0 = Math.min(x0, probe.shapes[i].x0);
    x1 = Math.max(x1, probe.shapes[i].x1);
    y1 = Math.max(y1, probe.shapes[i].y1);
  }
  const top = o.frame === 'none' ? -1 : -4.5;
  const bottom = o.frame === 'aframe' ? y1 + 4 : y1;
  const s = Math.max(0.5, Math.min(1.6, Math.min(86 / (x1 - x0), 86 / (bottom - top))));
  fit.s = s;
  fit.x = 50 - (s * (x0 + x1)) / 2;
  fit.y = 52 - (s * (top + bottom)) / 2;
  const ropeR = grid ? Math.max(0.8, (o.cell * 0.32) / s) : 0.8;
  fit.flip = o.flip;
  const geo = buildPoses(o, L, ropeR, grid ? (o.cell * 0.55) / (s * BODY) : 0);

  const px = fit.x;
  const py = fit.y;
  fit.s = 1;
  fit.x = 0;
  fit.y = 0;
  if (o.frame !== 'none') {
    const f = new Shape();
    const half = Math.min(Math.max(-x0, x1) * s + 4, Math.min(px, 100 - px) + 30);
    const r = Math.max(1.4, grid ? o.cell * 0.45 : 1.4);
    f.cap(px - half, py - 2.6, r, px + half, py - 2.6, r);
    f.circle(px, py, r);
    if (o.frame === 'aframe') {
      const foot = 98;
      const splay = (foot - py) * 0.4;
      f.cap(px, py - 2.6, r, px - splay, foot - 1, r);
      f.cap(px, py - 2.6, r, px + splay, foot - 1, r);
      f.cap(px - splay - 8, foot, r * 0.6, px + splay + 8, foot, r * 0.6);
    }
    geo.frame = f;
  }
  fit.flip = false;
  return geo;
}

// Cell masks for the grid styles. Grid is anchored at the design origin so
// every pose lands on the same lattice — a real LCD has one set of pixels.
let scratch: AnyCanvas | null = null;
function rasteriseCells(sh: Shape, cell: number) {
  const ci = Math.floor(sh.x0 / cell) - 1;
  const cj = Math.floor(sh.y0 / cell) - 1;
  const cw = Math.ceil(sh.x1 / cell) + 1 - ci;
  const ch = Math.ceil(sh.y1 / cell) + 1 - cj;
  // Supersample 4× per cell and threshold on coverage, so thin ropes survive.
  const ss = 4;
  if (!scratch) scratch = makeCanvas(cw * ss, ch * ss);
  if (scratch.width < cw * ss) scratch.width = cw * ss;
  if (scratch.height < ch * ss) scratch.height = ch * ss;
  const g = ctx2d(scratch, true);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, scratch.width, scratch.height);
  g.setTransform(ss / cell, 0, 0, ss / cell, -ci * ss, -cj * ss);
  g.fillStyle = '#fff';
  g.fill(sh.path);
  const data = g.getImageData(0, 0, cw * ss, ch * ss).data;
  const cells = new Uint8Array(cw * ch);
  const rowStride = cw * ss * 4;
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) {
      let sum = 0;
      for (let y = 0; y < ss; y++) {
        const row = (j * ss + y) * rowStride + i * ss * 4 + 3;
        for (let x = 0; x < ss; x++) sum += data[row + x * 4];
      }
      if (sum / (ss * ss) >= 96) cells[j * cw + i] = 1;
    }
  }
  sh.cells = cells;
  sh.ci = ci;
  sh.cj = cj;
  sh.cw = cw;
  sh.ch = ch;
}

// ---------------------------------------------------------------------------
// Canvas helpers + colour
// ---------------------------------------------------------------------------

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

function makeCanvas(w: number, h: number): AnyCanvas {
  const cw = Math.max(1, Math.ceil(w));
  const chh = Math.max(1, Math.ceil(h));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(cw, chh);
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = chh;
  return c;
}

function ctx2d(c: AnyCanvas, readback = false): CanvasRenderingContext2D {
  const opts = readback ? { willReadFrequently: true } : undefined;
  return (c as HTMLCanvasElement).getContext('2d', opts) as CanvasRenderingContext2D;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, k: number): string {
  const A = rgb(a);
  const B = rgb(b);
  const q = Math.max(0, Math.min(1, k));
  const ch = (i: number) => Math.round(A[i] + (B[i] - A[i]) * q);
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}
// ghost scale: 0 = bg, 1 = palette.ghost, 2 = palette.dim
function ghostTone(p: LoaderPalette, g: number): string {
  return g <= 1 ? mix(p.bg, p.ghost, g) : mix(p.ghost, p.dim, g - 1);
}

// ---------------------------------------------------------------------------
// Bake: per canvas size, sprites for every segment + a ghost layer + overlay
// ---------------------------------------------------------------------------

interface Sprite {
  c: AnyCanvas;
  x: number; // css px
  y: number;
  w: number;
  h: number;
}

interface Bake {
  w: number;
  h: number;
  k: number; // device px per css px
  ghost: AnyCanvas;
  overlay: AnyCanvas | null;
  lit: Sprite[];
}

interface Mapping {
  K: number; // device px per design unit
  OX: number; // device px of the design origin
  OY: number;
}

function paintVector(g: CanvasRenderingContext2D, sh: Shape, m: Mapping, sx: number, sy: number) {
  g.setTransform(m.K, 0, 0, m.K, m.OX - sx, m.OY - sy);
  g.fill(sh.path);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

function cellEdge(o: number, idx: number, size: number) {
  return Math.round(o + idx * size);
}

function paintCells(
  g: CanvasRenderingContext2D,
  sh: Shape,
  m: Mapping,
  cell: number,
  sx: number,
  sy: number,
  mode: 'square' | 'round' | 'inset',
) {
  if (!sh.cells) return;
  const size = cell * m.K;
  for (let j = 0; j < sh.ch; j++) {
    for (let i = 0; i < sh.cw; i++) {
      if (!sh.cells[j * sh.cw + i]) continue;
      paintCell(g, m, size, sh.ci + i, sh.cj + j, sx, sy, mode);
    }
  }
}

function paintCell(
  g: CanvasRenderingContext2D,
  m: Mapping,
  size: number,
  ci: number,
  cj: number,
  sx: number,
  sy: number,
  mode: 'square' | 'round' | 'inset',
) {
  const x0 = cellEdge(m.OX, ci, size) - sx;
  const x1 = cellEdge(m.OX, ci + 1, size) - sx;
  const y0 = cellEdge(m.OY, cj, size) - sy;
  const y1 = cellEdge(m.OY, cj + 1, size) - sy;
  if (mode === 'square') {
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  } else if (mode === 'inset') {
    const p = Math.max(1, Math.round(size * 0.16));
    g.fillRect(x0 + p, y0 + p, Math.max(1, x1 - x0 - 2 * p), Math.max(1, y1 - y0 - 2 * p));
  } else {
    g.beginPath();
    g.arc((x0 + x1) / 2, (y0 + y1) / 2, size * 0.4, 0, TAU);
    g.fill();
  }
}

// Shape → its outline ring, by eroding the filled mask and cutting it out.
function ringify(c: AnyCanvas, px: number) {
  const er = makeCanvas(c.width, c.height);
  const e = ctx2d(er);
  e.drawImage(c, 0, 0);
  e.globalCompositeOperation = 'destination-in';
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * TAU;
    e.drawImage(c, Math.round(Math.cos(ang) * px), Math.round(Math.sin(ang) * px));
  }
  const g = ctx2d(c);
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(er, 0, 0);
  g.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createLcdSwinger(opts: LcdSwingerOptions = {}): LcdSwinger {
  const o = resolveLcdOptions(opts);
  const L = layoutFor(o);
  const isGrid = o.style === 'pixel' || o.style === 'dotMatrix';

  let geo: Geometry | null = null;
  let bake: Bake | null = null;

  // Per-frame scratch, allocated once.
  const intens = new Float32Array(L.total);
  const order = new Int16Array(L.total);
  const cur = new Int16Array(2);
  const tmp = new Int16Array(2);

  const info: LcdSegmentInfo[] = [];
  for (let i = 0; i < L.N; i++) info.push({ kind: 'loop', label: `P${i + 1}` });
  for (let k = 1; k <= L.E; k++) info.push({ kind: 'enter', label: `E${k}` });
  for (let k = 1; k <= L.J; k++) info.push({ kind: 'jump', label: `J${k}` });
  for (let i = 0; i < L.N; i++) info.push({ kind: 'swing', label: `S${i + 1}` });

  const P = o.period;
  const jumpDwell = Math.max(0.08, Math.min(0.16, P * 0.085));
  const exitDecay = P * 0.5;
  const settle = L.amp > L.step * 0.5 ? exitDecay * Math.log(L.amp / (L.step * 0.5)) : 0;
  const exitLength = Math.max(settle + EXIT_HOLD, L.J * jumpDwell);

  let phase: LcdPhase = o.phase;
  let exitAt: number | null = o.exitAt;

  // Swing clock offset: enter/cycle start with a blank beat.
  const clockOffset = () => (phase === 'enter' || phase === 'cycle' ? BLANK : 0);
  // First forward top (c ≡ P/2 mod P) at or after clock time c.
  const releaseAfter = (c: number) => P / 2 + Math.max(0, Math.ceil((c - P / 2) / P - 1e-9)) * P;
  const exitClock = (): number | null => {
    if (phase === 'cycle') return o.loops * P;
    if (phase === 'exit') return exitAt ?? 0;
    return exitAt == null ? null : exitAt - BLANK * (phase === 'enter' ? 1 : 0);
  };
  const cycleLen = () => BLANK + releaseAfter(o.loops * P) + exitLength + CYCLE_PAUSE;

  const loopIndex = (angle: number) => {
    const i = Math.round((angle + L.amp) / L.step);
    return i < 0 ? 0 : i >= L.N ? L.N - 1 : i;
  };

  const activeAt = (t: number, out: Int16Array | number[]) => {
    out[0] = -1;
    out[1] = -1;
    let tt = t;
    if (phase === 'cycle') {
      const len = cycleLen();
      tt = ((t % len) + len) % len;
    }
    const c = tt - clockOffset();
    if (c < 0) return;
    const ex = exitClock();
    if (ex != null) {
      const R = releaseAfter(ex);
      if (c >= R) {
        const d = c - R;
        const j = Math.floor(d / jumpDwell);
        if (j < L.J) out[0] = L.JUMP0 + j;
        if (d < settle) {
          const a = L.amp * Math.exp(-d / exitDecay) * Math.cos((TAU * d) / P);
          out[1] = L.SWING0 + loopIndex(a);
        } else if (d < settle + EXIT_HOLD) {
          out[1] = L.SWING0 + loopIndex(0);
        }
        return;
      }
    }
    const entering = phase === 'enter' || phase === 'cycle';
    const extra = entering ? (ENTER_SPAN + L.dEnter * 0.4) * Math.exp(-c / (0.45 * P)) : 0;
    const angle = -(L.amp + extra) * Math.cos((TAU * c) / P);
    if (angle < -L.amp - L.dEnter / 2) {
      const k = Math.min(L.E, Math.round((-L.amp - angle) / L.dEnter));
      out[0] = L.ENTER0 + k - 1;
    } else {
      out[0] = loopIndex(angle);
    }
  };

  const curve = o.style === 'phosphor' ? 1.6 : 2.6;
  const decay = (age: number) => {
    const x = 1 - age / Math.max(0.001, o.persistence / 1000);
    // LCD crystals let go fast then linger; phosphor glows down more evenly.
    return x <= 0 ? 0 : Math.pow(x, curve);
  };

  // Stateless LCD response: walk back through the (deterministic) timeline and
  // fade every segment by how long ago it switched off / on.
  const computeIntensities = (t: number) => {
    intens.fill(0);
    activeAt(t, cur);
    const span = Math.max(o.persistence, o.rise) / 1000;
    if (span <= 0) {
      if (cur[0] >= 0) intens[cur[0]] = 1;
      if (cur[1] >= 0) intens[cur[1]] = 1;
      return;
    }
    const dt = Math.max(0.004, Math.min(0.02, span / 40));
    const K = Math.ceil(span / dt);
    let onA = -1;
    let onB = -1;
    for (let k = 1; k <= K; k++) {
      const age = k * dt;
      activeAt(t - age, tmp);
      if (onA < 0 && cur[0] >= 0 && tmp[0] !== cur[0] && tmp[1] !== cur[0]) onA = age;
      if (onB < 0 && cur[1] >= 0 && tmp[0] !== cur[1] && tmp[1] !== cur[1]) onB = age;
      for (let q = 0; q < 2; q++) {
        const s = tmp[q];
        if (s < 0 || s === cur[0] || s === cur[1] || intens[s] > 0) continue;
        intens[s] = decay(age) || 1e-6;
      }
    }
    const rise = o.rise / 1000;
    const on = (onset: number) => (rise <= 0 ? 1 : onset < 0 ? 1 : Math.min(1, onset / rise));
    if (cur[0] >= 0) intens[cur[0]] = on(onA);
    if (cur[1] >= 0) intens[cur[1]] = on(onB);
  };

  const ensureGeometry = () => {
    if (geo) return geo;
    geo = fittedGeometry(o, L);
    if (isGrid) {
      for (const sh of geo.shapes) rasteriseCells(sh, o.cell);
      if (geo.frame) rasteriseCells(geo.frame, o.cell);
    }
    return geo;
  };

  const ensureBake = (ctx: CanvasRenderingContext2D, w: number, h: number): Bake => {
    const cw = ctx.canvas ? ctx.canvas.width : w;
    const k = Math.max(0.5, Math.min(4, Math.round((cw / w) * 100) / 100 || 1));
    if (bake && bake.w === w && bake.h === h && bake.k === k) return bake;
    const G = ensureGeometry();
    const s = Math.min(w, h) / 100;
    const m: Mapping = { K: s * k, OX: ((w - 100 * s) / 2) * k, OY: ((h - 100 * s) / 2) * k };
    const DW = Math.round(w * k);
    const DH = Math.round(h * k);
    const cellPx = o.cell * m.K;

    const ghostC = ghostTone(o.palette, o.ghost);
    const extraC = ghostTone(o.palette, o.ghost * 0.3);
    const frameC = mix(o.palette.ghost, o.palette.dim, 0.6);
    const glowPx = o.glow * (isGrid ? 2.5 : 4) * m.K;
    const pad = Math.ceil(glowPx * 2.2) + 3;

    // Shape → device rect (snapped to the cell lattice for grid styles).
    const rectOf = (sh: Shape): [number, number, number, number] => {
      if (isGrid) {
        return [
          cellEdge(m.OX, sh.ci, cellPx) - pad,
          cellEdge(m.OY, sh.cj, cellPx) - pad,
          cellEdge(m.OX, sh.ci + sh.cw, cellPx) + pad,
          cellEdge(m.OY, sh.cj + sh.ch, cellPx) + pad,
        ];
      }
      return [
        Math.floor(m.OX + sh.x0 * m.K) - pad,
        Math.floor(m.OY + sh.y0 * m.K) - pad,
        Math.ceil(m.OX + sh.x1 * m.K) + pad,
        Math.ceil(m.OY + sh.y1 * m.K) + pad,
      ];
    };
    const cellMode = o.style === 'pixel' ? 'square' : o.dot === 'round' ? 'round' : 'inset';
    const paint = (g: CanvasRenderingContext2D, sh: Shape, sx: number, sy: number) => {
      if (isGrid) paintCells(g, sh, m, o.cell, sx, sy, cellMode);
      else paintVector(g, sh, m, sx, sy);
    };

    // Ghost layer: bg, unlit dots, printed frame, every segment unlit.
    const ghost = makeCanvas(DW, DH);
    const gg = ctx2d(ghost);
    gg.fillStyle = o.palette.bg;
    gg.fillRect(0, 0, DW, DH);
    if (o.style === 'dotMatrix') {
      gg.fillStyle = mix(o.palette.bg, o.palette.ghost, Math.min(1, o.ghost) * 0.42);
      const i0 = Math.floor(-m.OX / cellPx) - 1;
      const i1 = Math.ceil((DW - m.OX) / cellPx) + 1;
      const j0 = Math.floor(-m.OY / cellPx) - 1;
      const j1 = Math.ceil((DH - m.OY) / cellPx) + 1;
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) paintCell(gg, m, cellPx, i, j, 0, 0, cellMode);
    }
    if (G.frame) {
      gg.fillStyle = frameC;
      paint(gg, G.frame, 0, 0);
    }
    if (o.ghost > 0) {
      for (let i = 0; i < L.SWING0; i++) {
        const sh = G.shapes[i];
        const col = i < L.N ? ghostC : extraC;
        if (o.style === 'outline') {
          const [x0, y0, x1, y1] = rectOf(sh);
          const tc = makeCanvas(x1 - x0, y1 - y0);
          const tg = ctx2d(tc);
          tg.fillStyle = col;
          paint(tg, sh, x0, y0);
          ringify(tc, Math.max(1, Math.round(0.75 * m.K)));
          gg.drawImage(tc, x0, y0);
        } else {
          gg.fillStyle = col;
          paint(gg, sh, 0, 0);
        }
      }
    }

    // Lit sprites.
    const lit: Sprite[] = G.shapes.map((sh) => {
      const [x0, y0, x1, y1] = rectOf(sh);
      const c = makeCanvas(x1 - x0, y1 - y0);
      const g = ctx2d(c);
      if (glowPx > 0.5) {
        g.shadowColor = o.palette.mid;
        g.shadowBlur = glowPx;
      }
      g.fillStyle = o.palette.hot;
      paint(g, sh, x0, y0);
      if (glowPx > 0.5) {
        // Second pass without the halo keeps the silhouette edge hard.
        g.shadowBlur = 0;
        g.shadowColor = 'transparent';
        paint(g, sh, x0, y0);
      }
      return { c, x: x0 / k, y: y0 / k, w: (x1 - x0) / k, h: (y1 - y0) / k };
    });

    // Glass texture over everything.
    let overlay: AnyCanvas | null = null;
    if (o.grid > 0) {
      overlay = makeCanvas(DW, DH);
      const og = ctx2d(overlay);
      og.fillStyle = o.palette.bg;
      if (o.style === 'phosphor') {
        og.globalAlpha = 0.55 * o.grid;
        const pitch = Math.max(2, Math.round(k * 2));
        for (let y = 0; y < DH; y += pitch) og.fillRect(0, y, DW, Math.max(1, Math.round(pitch / 2)));
      } else if (o.style === 'pixel') {
        if (cellPx >= 4) {
          og.globalAlpha = 0.8 * o.grid;
          const i0 = Math.floor(-m.OX / cellPx);
          const j0 = Math.floor(-m.OY / cellPx);
          for (let i = i0; cellEdge(m.OX, i, cellPx) < DW; i++) og.fillRect(cellEdge(m.OX, i, cellPx), 0, 1, DH);
          for (let j = j0; cellEdge(m.OY, j, cellPx) < DH; j++) og.fillRect(0, cellEdge(m.OY, j, cellPx), DW, 1);
        }
      } else {
        // Fine LCD pixel lattice, ~1.25 design units, always ≥ 3 device px.
        og.globalAlpha = 0.6 * o.grid;
        const pitch = Math.max(3, Math.round(1.25 * m.K));
        for (let x = Math.round(m.OX) % pitch; x < DW; x += pitch) og.fillRect(x, 0, 1, DH);
        for (let y = Math.round(m.OY) % pitch; y < DH; y += pitch) og.fillRect(0, y, DW, 1);
      }
    }

    bake = { w, h, k, ghost, overlay, lit };
    return bake;
  };

  const blitBase = (ctx: CanvasRenderingContext2D, b: Bake, w: number, h: number, ghosts: boolean) => {
    if (ghosts) {
      ctx.drawImage(b.ghost, 0, 0, w, h);
    } else {
      ctx.fillStyle = o.palette.bg;
      ctx.fillRect(0, 0, w, h);
    }
  };
  const blitSprite = (ctx: CanvasRenderingContext2D, sp: Sprite) => {
    ctx.drawImage(sp.c, sp.x, sp.y, sp.w, sp.h);
  };

  const draw = ((ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    if (w <= 0 || h <= 0) return;
    const b = ensureBake(ctx, w, h);
    computeIntensities(t);
    let n = 0;
    for (let i = 0; i < L.total; i++) {
      if (intens[i] <= 0.004) continue;
      // insertion sort, dimmest first so the live pose paints on top
      let j = n++;
      while (j > 0 && intens[order[j - 1]] > intens[i]) {
        order[j] = order[j - 1];
        j--;
      }
      order[j] = i;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = !isGrid;
    blitBase(ctx, b, w, h, true);
    for (let q = 0; q < n; q++) {
      ctx.globalAlpha = Math.min(1, intens[order[q]]);
      blitSprite(ctx, b.lit[order[q]]);
    }
    ctx.globalAlpha = 1;
    if (b.overlay) ctx.drawImage(b.overlay, 0, 0, w, h);
    ctx.restore();
  }) as LcdSwinger;

  const drawSegment = (ctx: CanvasRenderingContext2D, w: number, h: number, index: number, ghosts = true) => {
    if (w <= 0 || h <= 0) return;
    const b = ensureBake(ctx, w, h);
    ctx.save();
    ctx.imageSmoothingEnabled = !isGrid;
    blitBase(ctx, b, w, h, ghosts);
    if (index >= 0 && index < b.lit.length) blitSprite(ctx, b.lit[index]);
    if (b.overlay) ctx.drawImage(b.overlay, 0, 0, w, h);
    ctx.restore();
  };

  const drawMask = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    const b = ensureBake(ctx, w, h);
    ctx.save();
    ctx.imageSmoothingEnabled = !isGrid;
    blitBase(ctx, b, w, h, true);
    ctx.globalAlpha = 0.2;
    for (let i = 0; i < L.SWING0; i++) blitSprite(ctx, b.lit[i]);
    ctx.globalAlpha = 1;
    if (b.overlay) ctx.drawImage(b.overlay, 0, 0, w, h);
    ctx.restore();
  };

  return Object.assign(draw, {
    options: o,
    segments: info,
    restSegment: loopIndex(0),
    setTimeline(p: LcdPhase, at: number | null = null) {
      phase = p;
      exitAt = at;
    },
    endTime() {
      const ex = exitClock();
      if (phase === 'cycle' || ex == null) return null;
      return clockOffset() + releaseAfter(ex) + exitLength + Math.max(o.persistence, o.rise) / 1000;
    },
    cycleLength: cycleLen,
    activeAt,
    drawSegment,
    drawMask,
  });
}

// Default source for the glitch engine: the pixel style, which is mirrored by
// default (faces the other way; Joy's pick). Swings in at t=0 and loops forever.
// Paints a full frame including background.
export const drawLcdSwinger: FrameSource = createLcdSwinger({ style: 'pixel' });
