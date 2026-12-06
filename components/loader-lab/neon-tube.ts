// The neon tube, rebuilt as a rig rather than a picture.
//
// The Figma tube (Website file, node 1115:27711) is an outlined stroke. We keep
// only its spine (the centreline, extracted from that outline) and its
// proportions, and draw the tube fresh every frame along a spine that moves:
//
//   track  the squiggle the tube travels along: Figma's spine, or a seeded
//          variation built from Figma's own fold and bump
//   rig    how the body occupies the track over time (slither / draw / whip / wave)
//   skin   gradient along the body, a soft glow beneath, a hairline white rim,
//          and Figma's white inner shadow (+18% y) as the top highlight
//
// Everything is canvas 2D. Layers are reused between frames; the only per-frame
// work is sampling the spine (a few hundred points) and stroking it.

import { Rng } from './glitch-engine';
import type { LoaderPalette } from './shared';

type Pt = readonly [number, number];

/** Figma's tube centreline, in units of the tube's bounding-box height. */
export const FIGMA_SPINE: readonly Pt[] = [[0.1734, 0.8243], [0.2395, 0.7913], [0.3134, 0.7545], [0.3937, 0.7151], [0.476, 0.6755], [0.5585, 0.6367], [0.6413, 0.5985], [0.7244, 0.5608], [0.8077, 0.5237], [0.8912, 0.487], [0.9749, 0.4507], [1.0588, 0.4149], [1.143, 0.3798], [1.2277, 0.3459], [1.3128, 0.3133], [1.3986, 0.2823], [1.4849, 0.2532], [1.572, 0.2266], [1.6598, 0.2038], [1.7485, 0.1877], [1.8377, 0.1829], [1.9237, 0.1958], [1.9963, 0.2338], [2.0421, 0.2985], [2.0559, 0.3807], [2.045, 0.4685], [2.0208, 0.5558], [1.9937, 0.6421], [1.9791, 0.722], [1.9982, 0.7767], [2.0568, 0.7903], [2.1377, 0.7713], [2.2229, 0.7399], [2.3077, 0.7061], [2.3921, 0.6718], [2.4766, 0.6374], [2.5613, 0.6035], [2.6465, 0.5707], [2.7322, 0.5398], [2.8189, 0.5118], [2.9068, 0.4895], [2.9939, 0.4803], [3.0714, 0.4979], [3.1329, 0.5465], [3.1893, 0.6054], [3.2584, 0.6448], [3.3419, 0.6544], [3.4303, 0.642], [3.5176, 0.6173], [3.6026, 0.5851], [3.6858, 0.5479], [3.7679, 0.5083], [3.8501, 0.4691], [3.9335, 0.4324], [4.0181, 0.3986], [4.1039, 0.3678], [4.1908, 0.3402], [4.2787, 0.3162], [4.3676, 0.2963], [4.4573, 0.2811], [4.5478, 0.2707], [4.6373, 0.2626], [4.7214, 0.2502], [4.7983, 0.2297]];
/** Tube radius in the same units (the outline is a 500-wide stroke in a 1440-tall box). */
export const FIGMA_RADIUS = 0.1736;

/** Figma's gradient (it runs right → left in the file; these are left → right). */
export const FIGMA_TUBE_STOPS: readonly (readonly [number, string])[] = [
  [0.115, '#FFC2E7'],
  [0.372, '#3CFECF'],
  [0.662, '#FFC400'],
  [0.815, '#D8F31F'],
];

/** A palette as tube stops: dim → mid → hot → mid, so it still reads as a lit tube. */
export function paletteStops(p: LoaderPalette): [number, string][] {
  return [
    [0.1, p.dim],
    [0.4, p.mid],
    [0.66, p.hot],
    [0.85, p.mid],
  ];
}

export type TubeRig = 'slither' | 'draw' | 'whip' | 'wave';
export type TubeEase = 'linear' | 'inOut' | 'surge';
export type TubePath = 'figma' | 'generated';

export const TUBE_RIGS: readonly TubeRig[] = ['slither', 'whip', 'draw', 'wave'];
export const TUBE_RIG_INFO: Record<TubeRig, { label: string; blurb: string }> = {
  slither: { label: 'Slither', blurb: 'The head runs the squiggle; the body follows its exact trail, swimming.' },
  whip: { label: 'Whip', blurb: 'Springs on the track: the tail lags into bends, cuts the fold, overshoots and settles.' },
  draw: { label: 'Draw', blurb: 'The squiggle draws itself on in place, then the tail chases the head off.' },
  wave: { label: 'Wave', blurb: 'No track: a travelling sine rope crossing the screen.' },
};

export interface TubeOptions {
  rig: TubeRig;
  path: TubePath;
  /** Seed for the generated track. */
  seed: number;
  /** Seconds for one full pass, offscreen to offscreen. */
  duration: number;
  ease: TubeEase;
  /** Track width as a fraction of the stage width (Figma overflows: ~1.1). */
  scale: number;
  /** Multiplier on Figma's tube thickness. */
  thickness: number;
  /** Body length as a fraction of the track (slither / whip / wave). */
  length: number;
  /** Swim amplitude in tube widths (wave rig: the rope's height). */
  wiggle: number;
  /** Swim wavelength, in tube widths. */
  wavelength: number;
  /** Swim waves per second (they travel tail-ward). */
  wiggleSpeed: number;
  /** Whip: how tightly the tail holds the track, 0–1. Low = wide, lazy swings. */
  stiffness: number;
  /** Whip: damping, 0–1. Low = more overshoot and wobble. */
  damping: number;
  /** Track rotation, degrees. */
  tilt: number;
  /** Colour runs along the body, or across the screen (Figma's own mapping). */
  gradient: 'body' | 'screen';
  stops: readonly (readonly [number, string])[];
  glow: number;
  highlight: number;
  rim: number;
}

// Joy's tuned slither: the site loader's tube (glitch loader, first load).
export const TUBE_DEFAULTS: TubeOptions = {
  rig: 'slither',
  path: 'generated',
  seed: 1,
  duration: 1.8,
  ease: 'linear',
  scale: 1.1,
  thickness: 1,
  length: 0.9,
  wiggle: 0.13,
  wavelength: 6.5,
  wiggleSpeed: 0.8,
  stiffness: 0.35,
  damping: 0.1,
  tilt: -11,
  gradient: 'screen',
  stops: FIGMA_TUBE_STOPS,
  glow: 0.85,
  highlight: 1,
  rim: 0.8,
};

// ---------------------------------------------------------------------------
// Tracks

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

function ease(kind: TubeEase, p: number): number {
  p = clamp01(p);
  if (kind === 'linear') return p;
  if (kind === 'inOut') return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  // surge: fast in, lingers through the middle so the shape reads, fast out
  const q = p * 2 - 1;
  return 0.5 + 0.5 * Math.sign(q) * Math.pow(Math.abs(q), 1.8);
}

/**
 * A seeded squiggle in Figma's vocabulary: rising diagonal runs joined by the
 * file's own fold (the N-kink) and bump, each jittered in size and spacing.
 */
function generatedTrack(seed: number): Pt[] {
  const r = new Rng().reset(seed, 0x7b);
  const S = FIGMA_SPINE;
  const delta = (a: number, b: number) => {
    const out: Pt[] = [];
    for (let i = a + 1; i <= b; i++) out.push([S[i][0] - S[a][0], S[i][1] - S[a][1]]);
    return out;
  };
  const FOLD = delta(19, 31);
  const BUMP = delta(40, 47);
  const pts: [number, number][] = [[0, 0]];
  const at = () => pts[pts.length - 1];
  const run = (len: number, slope: number, bend: number) => {
    const [x0, y0] = at();
    const n = Math.max(3, Math.round(len / 0.09));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      pts.push([x0 + len * u, y0 + len * slope * u + bend * Math.sin(Math.PI * u)]);
    }
  };
  const feature = (d: Pt[], sx: number, sy: number) => {
    const [x0, y0] = at();
    for (const [dx, dy] of d) pts.push([x0 + dx * sx, y0 + dy * sy]);
  };
  const features = r.int(1, 3);
  run(r.range(0.9, 1.6), -r.range(0.3, 0.45), r.range(-0.08, 0.08));
  for (let f = 0; f < features; f++) {
    const s = r.range(0.75, 1.25);
    if (r.chance(0.55)) feature(FOLD, s, s * r.range(0.85, 1.15));
    else feature(BUMP, s, s * (r.chance(0.3) ? -1 : 1));
    run(r.range(0.5, 1.2), -r.range(0.15, 0.4), r.range(-0.06, 0.06));
  }
  return pts;
}

/** Centripetal-ish Catmull-Rom through `pts`, `sub` samples per span. */
function catmull(pts: readonly Pt[], sub: number): [number, number][] {
  const out: [number, number][] = [];
  const n = pts.length;
  const P = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push([...P(n - 1)] as [number, number]);
  return out;
}

const H_STEP = 2; // track resolution, px

// Portrait stages (phones): sized off the width alone, the tube was a thin
// strip across the middle of a tall screen. Instead the track is sized off the
// height, so the tube is ~2× thicker and runs off both edges, and it climbs
// more steeply so the squiggle sweeps the screen diagonally.
const PORTRAIT_REACH = 1; // track width as a multiple of stage height (× o.scale)
const PORTRAIT_TILT = 3; // multiplier on o.tilt

// ---------------------------------------------------------------------------

// Does `ctx.filter = 'blur()'` actually blur? Feature-testing the property
// isn't enough: iOS Safari exposes it but ignores it, so the glow drew as a
// hard, quarter-res copy of the tube. Measured once by blurring a single pixel
// and checking that ink spread to its neighbour. Where it doesn't, the glow and
// highlight blur with canvas shadows instead, which every engine renders.
let filterOk: boolean | null = null;
function canvasBlurWorks(): boolean {
  if (filterOk !== null) return filterOk;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 9;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g || !('filter' in g)) return (filterOk = false);
    g.filter = 'blur(2px)';
    g.fillStyle = '#fff';
    g.fillRect(4, 4, 1, 1);
    filterOk = g.getImageData(2, 4, 1, 1).data[3] > 0;
  } catch {
    filterOk = false;
  }
  return filterOk;
}

function layer(w: number, h: number, c?: HTMLCanvasElement) {
  c ??= document.createElement('canvas');
  w = Math.max(1, Math.ceil(w));
  h = Math.max(1, Math.ceil(h));
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  return { c, g: c.getContext('2d') as CanvasRenderingContext2D };
}

const MAX_BODY = 1200;

export class NeonTube {
  o: TubeOptions;

  // track, uniformly resampled every H_STEP px: [lead-in | core | lead-out]
  private trk = new Float32Array(0);
  private trkN = 0;
  private coreA = 0; // arc length where the core starts
  private coreB = 0; // ...and ends
  private T = 0; // tube width, px
  private Lb = 0; // body length, px
  private key = '';
  private W = 0;
  private H = 0;

  // spine of the current frame, tail → head
  private bx = new Float32Array(MAX_BODY);
  private by = new Float32Array(MAX_BODY);
  private bn = 0;
  private colors: string[] = [];
  private lut: string[] = [];
  private lutKey = '';

  // whip state
  private wx = new Float32Array(0);
  private wy = new Float32Array(0);
  private qx = new Float32Array(0);
  private qy = new Float32Array(0);
  private simT = -1;

  private glowC: HTMLCanvasElement | null = null;
  private bodyC: HTMLCanvasElement | null = null;
  private hiA: HTMLCanvasElement | null = null;
  private hiB: HTMLCanvasElement | null = null;

  constructor(o: Partial<TubeOptions> = {}) {
    this.o = { ...TUBE_DEFAULTS, ...o };
  }

  set(o: Partial<TubeOptions>) {
    this.o = { ...this.o, ...o };
    this.key = '';
    this.simT = -1;
  }

  /** Seconds until the tube has fully left (draw: until the tail has caught up). */
  get duration() {
    return this.o.duration;
  }

  /** Resample tracks and thickness for a W×H stage. */
  private layout(W: number, H: number) {
    const o = this.o;
    const key = `${W}x${H}|${o.path}|${o.seed}|${o.scale}|${o.thickness}|${o.length}|${o.tilt}`;
    if (key === this.key) return;
    this.key = key;
    this.W = W;
    this.H = H;
    this.simT = -1;

    const src = o.path === 'figma' ? FIGMA_SPINE : generatedTrack(o.seed);
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const [x, y] of src) {
      minx = Math.min(minx, x); maxx = Math.max(maxx, x);
      miny = Math.min(miny, y); maxy = Math.max(maxy, y);
    }
    const portrait = H > W * 1.2;
    const span = portrait ? Math.max(W, H * PORTRAIT_REACH) : W;
    const tilt = portrait ? o.tilt * PORTRAIT_TILT : o.tilt;
    const u = (span * o.scale) / (maxx - minx);
    const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    const a = (tilt * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const px = catmull(src, 10).map(([x, y]): [number, number] => {
      const X = (x - cx) * u, Y = (y - cy) * u;
      return [W / 2 + X * ca - Y * sa, H / 2 + X * sa + Y * ca];
    });
    this.T = FIGMA_RADIUS * 2 * u * o.thickness;

    // uniform resample of the core
    const core: number[] = [];
    let acc = 0;
    core.push(px[0][0], px[0][1]);
    for (let i = 1; i < px.length; i++) {
      const [x0, y0] = px[i - 1], [x1, y1] = px[i];
      const d = Math.hypot(x1 - x0, y1 - y0);
      let s = H_STEP - acc;
      while (s <= d) {
        core.push(x0 + ((x1 - x0) * s) / d, y0 + ((y1 - y0) * s) / d);
        s += H_STEP;
      }
      acc = d - (s - H_STEP);
    }
    const coreN = core.length / 2;
    const coreLen = (coreN - 1) * H_STEP;
    this.Lb = Math.max(this.T, o.length * coreLen);

    // straight lead-in/out along the end tangents, long enough to hide the body
    const lead = this.Lb + this.T * 2 + span * 0.15;
    const leadN = Math.ceil(lead / H_STEP);
    const dir = (i0: number, i1: number) => {
      const dx = core[i1 * 2] - core[i0 * 2], dy = core[i1 * 2 + 1] - core[i0 * 2 + 1];
      const l = Math.hypot(dx, dy) || 1;
      return [dx / l, dy / l];
    };
    const k = Math.min(coreN - 1, 12);
    const [sx, sy] = dir(k, 0);
    const [ex, ey] = dir(coreN - 1 - k, coreN - 1);
    const n = leadN + coreN + leadN;
    const trk = new Float32Array(n * 2);
    for (let i = 0; i < leadN; i++) {
      const s = (leadN - i) * H_STEP;
      trk[i * 2] = core[0] + sx * s;
      trk[i * 2 + 1] = core[1] + sy * s;
    }
    trk.set(core, leadN * 2);
    const lx = core[(coreN - 1) * 2], ly = core[(coreN - 1) * 2 + 1];
    for (let i = 1; i <= leadN; i++) {
      trk[(leadN + coreN - 1 + i) * 2] = lx + ex * i * H_STEP;
      trk[(leadN + coreN - 1 + i) * 2 + 1] = ly + ey * i * H_STEP;
    }
    this.trk = trk;
    this.trkN = n;
    this.coreA = leadN * H_STEP;
    this.coreB = this.coreA + coreLen;
  }

  /** Track point at arc length s (px). */
  private at(s: number, out: [number, number]) {
    const f = Math.max(0, Math.min(this.trkN - 1.001, s / H_STEP));
    const i = f | 0, t = f - i;
    out[0] = this.trk[i * 2] + (this.trk[i * 2 + 2] - this.trk[i * 2]) * t;
    out[1] = this.trk[i * 2 + 1] + (this.trk[i * 2 + 3] - this.trk[i * 2 + 1]) * t;
  }

  /** Head position (arc length) for slither / whip at time t. */
  private headS(t: number) {
    const p = ease(this.o.ease, t / this.o.duration);
    const end = this.coreB + this.Lb + this.T;
    return this.coreA + p * (end - this.coreA);
  }

  private tmp: [number, number] = [0, 0];

  private sampleTrack(s0: number, s1: number) {
    const step = Math.max(2, this.T / 6);
    const n = Math.min(MAX_BODY, Math.max(2, Math.ceil((s1 - s0) / step) + 1));
    for (let i = 0; i < n; i++) {
      this.at(s0 + ((s1 - s0) * i) / (n - 1), this.tmp);
      this.bx[i] = this.tmp[0];
      this.by[i] = this.tmp[1];
    }
    this.bn = n;
  }

  /**
   * Whip: every body point is its own damped spring chasing its spot on the
   * track. Springs are stiff at the head and loosen toward the tail, so the
   * tail lags into bends, cuts the fold, overshoots and settles. No length
   * constraints, so nothing can zigzag or crumple.
   */
  private simulateWhip(t: number) {
    const o = this.o;
    const seg = Math.max(2, this.T / 5);
    const M = Math.min(MAX_BODY, Math.ceil(this.Lb / seg) + 1);
    const DT = 1 / 480;
    // wx/wy = position, qx/qy = velocity (px/s)
    if (this.simT < 0 || t < this.simT || this.wx.length !== M) {
      this.wx = new Float32Array(M); this.wy = new Float32Array(M);
      this.qx = new Float32Array(M); this.qy = new Float32Array(M);
      const s = this.headS(0);
      for (let i = 0; i < M; i++) {
        this.at(s - i * seg, this.tmp);
        this.wx[i] = this.tmp[0];
        this.wy[i] = this.tmp[1];
      }
      this.simT = 0;
    }
    const wTail = 3 + 30 * o.stiffness; // rad/s at the tail
    const W_HEAD = 70;
    const zeta = 0.12 + o.damping * 2.5; // < 1: overshoot
    const tx = this.tmp;
    const pv: [number, number] = [0, 0];
    while (this.simT + DT <= t) {
      const sPrev = this.headS(this.simT);
      this.simT += DT;
      const s = this.headS(this.simT);
      for (let i = 0; i < M; i++) {
        const u = i / Math.max(1, M - 1); // 0 head → 1 tail
        const w = wTail + (W_HEAD - wTail) * (1 - u) * (1 - u);
        this.at(sPrev - i * seg, pv);
        this.at(s - i * seg, tx);
        const tvx = (tx[0] - pv[0]) / DT, tvy = (tx[1] - pv[1]) / DT;
        const ax = w * w * (tx[0] - this.wx[i]) - 2 * zeta * w * (this.qx[i] - tvx);
        const ay = w * w * (tx[1] - this.wy[i]) - 2 * zeta * w * (this.qy[i] - tvy);
        this.qx[i] += ax * DT;
        this.qy[i] += ay * DT;
        this.wx[i] += this.qx[i] * DT;
        this.wy[i] += this.qy[i] * DT;
      }
      // the head rides the track exactly
      this.at(s, tx);
      this.wx[0] = tx[0];
      this.wy[0] = tx[1];
    }
    // tail → head, with one smoothing pass so the stroke stays round
    for (let i = 0; i < M; i++) {
      const j = M - 1 - i;
      const a = Math.min(M - 1, j + 1), b = Math.max(0, j - 1);
      this.bx[i] = (this.wx[a] + 2 * this.wx[j] + this.wx[b]) / 4;
      this.by[i] = (this.wy[a] + 2 * this.wy[j] + this.wy[b]) / 4;
    }
    this.bx[M - 1] = this.wx[0];
    this.by[M - 1] = this.wy[0];
    this.bn = M;
  }

  private spine(t: number) {
    const o = this.o;
    const p = t / o.duration;
    if (o.rig === 'slither') {
      const s = this.headS(t);
      this.sampleTrack(s - this.Lb, s);
    } else if (o.rig === 'draw') {
      const len = this.coreB - this.coreA;
      const head = this.coreA + ease(o.ease, p / 0.62) * len;
      const tail = this.coreA + ease(o.ease, (p - 0.38) / 0.62) * len;
      if (head - tail < 1) {
        this.bn = 0;
        return;
      }
      this.sampleTrack(tail, head);
    } else if (o.rig === 'whip') {
      this.simulateWhip(t);
    } else {
      // wave: a travelling sine rope crossing the stage
      const { W, H, T, Lb } = this;
      const xh = -T + ease(o.ease, p) * (W + Lb + T * 2);
      const step = Math.max(2, T / 6);
      const n = Math.min(MAX_BODY, Math.ceil(Lb / step) + 1);
      const lam = T * o.wavelength * 1.6;
      const amp = T * o.wiggle * 3.6;
      const a = (o.tilt * Math.PI) / 180;
      for (let i = 0; i < n; i++) {
        const x = xh - Lb + (Lb * i) / (n - 1);
        const y =
          H / 2 + amp * Math.sin((2 * Math.PI * x) / lam - 2 * Math.PI * o.wiggleSpeed * 0.6 * t) +
          amp * 0.35 * Math.sin((2 * Math.PI * x) / (lam * 0.47) + 1.3 + 2 * Math.PI * o.wiggleSpeed * 0.4 * t);
        this.bx[i] = W / 2 + (x - W / 2) * Math.cos(a) - (y - H / 2) * Math.sin(a);
        this.by[i] = H / 2 + (x - W / 2) * Math.sin(a) + (y - H / 2) * Math.cos(a);
      }
      this.bn = n;
      return;
    }
    this.swim(t);
  }

  /** Perpendicular travelling wave along the body: the tail swims, the head steers. */
  private swim(t: number) {
    const o = this.o;
    const n = this.bn;
    if (o.wiggle <= 0 || n < 3) return;
    const amp = o.wiggle * this.T;
    const lam = Math.max(1, o.wavelength * this.T);
    const w = 2 * Math.PI * o.wiggleSpeed * t;
    let s = 0;
    let px = this.bx[0], py = this.by[0];
    // normals from the unmodified spine, so offsets don't feed back
    let nx0 = 0, ny0 = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const tx = this.bx[b] - this.bx[a], ty = this.by[b] - this.by[a];
      const l = Math.hypot(tx, ty) || 1;
      const nx = -ty / l, ny = tx / l;
      if (i > 0) s += Math.hypot(this.bx[i] - px, this.by[i] - py);
      px = this.bx[i];
      py = this.by[i];
      const u = i / (n - 1); // 0 tail → 1 head
      const taper = Math.min(1, (1 - u) / 0.4) * Math.min(1, u / 0.1 + 0.4);
      const off = amp * taper * Math.sin((2 * Math.PI * s) / lam + w);
      // apply to the previous point (its normal is final now)
      if (i > 0) {
        this.bx[i - 1] += nx0;
        this.by[i - 1] += ny0;
      }
      nx0 = nx * off;
      ny0 = ny * off;
    }
    this.bx[n - 1] += nx0;
    this.by[n - 1] += ny0;
  }

  private ensureLut() {
    const key = this.o.stops.map((s) => s.join(':')).join(',');
    if (key === this.lutKey) return;
    this.lutKey = key;
    const stops = [...this.o.stops].sort((a, b) => a[0] - b[0]);
    const rgb = (h: string) => {
      const v = parseInt(h.slice(1), 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    };
    this.lut = [];
    for (let i = 0; i < 256; i++) {
      const u = i / 255;
      let j = 0;
      while (j < stops.length - 1 && stops[j + 1][0] < u) j++;
      const [a, ca] = stops[j];
      const [b, cb] = stops[Math.min(stops.length - 1, j + 1)];
      const k = u <= a ? 0 : u >= b ? 1 : (u - a) / (b - a || 1);
      const A = rgb(ca), B = rgb(cb);
      this.lut.push(`rgb(${A.map((v, c) => Math.round(v + (B[c] - v) * k)).join(',')})`);
    }
  }

  private strokeSpine(g: CanvasRenderingContext2D, dx = 0, dy = 0) {
    g.beginPath();
    g.moveTo(this.bx[0] + dx, this.by[0] + dy);
    for (let i = 1; i < this.bn; i++) g.lineTo(this.bx[i] + dx, this.by[i] + dy);
    g.stroke();
  }

  /**
   * Coloured body: one butt-capped stroke per run of equal LUT colour, each
   * overlapping its neighbour by a sample (round caps between runs show up as
   * beads where the colours differ), plus round end caps as discs.
   */
  private strokeBody(g: CanvasRenderingContext2D, shadow = false) {
    const n = this.bn;
    const r = g.lineWidth / 2;
    // Shadow-blur glow: each run casts a halo in its own colour.
    if (shadow) g.shadowColor = this.colors[0];
    g.fillStyle = this.colors[0];
    g.beginPath();
    g.arc(this.bx[0], this.by[0], r, 0, Math.PI * 2);
    g.fill();
    if (shadow) g.shadowColor = this.colors[n - 1];
    g.fillStyle = this.colors[n - 1];
    g.beginPath();
    g.arc(this.bx[n - 1], this.by[n - 1], r, 0, Math.PI * 2);
    g.fill();
    const cap = g.lineCap;
    g.lineCap = 'butt';
    let i = 0;
    while (i < n - 1) {
      const c = this.colors[i];
      let j = i + 1;
      while (j < n - 1 && this.colors[j] === c) j++;
      g.strokeStyle = c;
      if (shadow) g.shadowColor = c;
      g.beginPath();
      g.moveTo(this.bx[i], this.by[i]);
      for (let k = i + 1; k <= Math.min(n - 1, j + 1); k++) g.lineTo(this.bx[k], this.by[k]);
      g.stroke();
      i = j;
    }
    g.lineCap = cap;
  }

  /** Draw the tube at time t (seconds since it set off) onto a W×H context. */
  render(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
    this.layout(W, H);
    this.spine(Math.max(0, t));
    const n = this.bn;
    if (n < 2) return;
    const o = this.o;
    const T = this.T;
    this.ensureLut();
    if (this.colors.length < n) this.colors.length = n;
    for (let i = 0; i < n; i++) {
      const u = o.gradient === 'body' ? i / (n - 1) : this.bx[i] / W;
      this.colors[i] = this.lut[Math.round(clamp01(u) * 255)];
    }

    const blurOk = canvasBlurWorks();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1 · glow (Figma: the body again, layer blur ≈ 0.43 × width)
    if (o.glow > 0) {
      const q = 0.25;
      const { c, g } = layer(W * q, H * q, (this.glowC ??= document.createElement('canvas')));
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.setTransform(q, 0, 0, q, 0, 0);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.lineWidth = T;
      if (blurOk) {
        this.strokeBody(g);
      } else {
        // Only the shadow should land, like the blurred copy above: draw the
        // body far off to the left and cast its shadow back. The body runs
        // well past the stage on its lead-in/out, so the shift is several
        // stage widths, not one. Shadow offset and blur are in device px,
        // untouched by the transform; shadowBlur ≈ 2σ, σ = 0.36·T at 1/q scale.
        const off = c.width * 8;
        g.setTransform(q, 0, 0, q, -off, 0);
        g.shadowOffsetX = off;
        g.shadowBlur = 2 * T * 0.36 * q;
        this.strokeBody(g, true);
        g.shadowBlur = 0;
        g.shadowOffsetX = 0;
        g.shadowColor = 'transparent';
      }
      ctx.globalAlpha = Math.min(1, o.glow);
      if (blurOk) ctx.filter = `blur(${(T * 0.36).toFixed(1)}px)`;
      ctx.drawImage(c, 0, 0, W, H);
      if (blurOk) ctx.filter = 'none';
      ctx.globalAlpha = 1;
    }

    // 2 · rim: hairline white edge (Figma: 4 on a 500-wide tube)
    if (o.rim > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${(0.85 * o.rim).toFixed(3)})`;
      ctx.lineWidth = T + Math.max(1.5, T * 0.016) * 2;
      this.strokeSpine(ctx);
    }

    // 3 · body: an oversized colour field masked by one clean stroke, so run
    //     boundaries only ever blend neighbouring colours and the silhouette
    //     edge is a single anti-aliased path.
    {
      const B = layer(W, H, (this.bodyC ??= document.createElement('canvas')));
      const g = B.g;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, B.c.width, B.c.height);
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.lineWidth = T * 1.25;
      // Per-segment gradients: colour changes continuously, not once a sample.
      for (let i = 0; i < n - 1; i++) {
        const x0 = this.bx[i], y0 = this.by[i], x1 = this.bx[i + 1], y1 = this.by[i + 1];
        if (this.colors[i] === this.colors[i + 1]) {
          g.strokeStyle = this.colors[i];
        } else {
          const gr = g.createLinearGradient(x0, y0, x1, y1);
          gr.addColorStop(0, this.colors[i]);
          gr.addColorStop(1, this.colors[i + 1]);
          g.strokeStyle = gr;
        }
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      g.globalCompositeOperation = 'destination-in';
      g.lineCap = 'round';
      g.lineWidth = T;
      g.strokeStyle = '#000';
      this.strokeSpine(g);
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(B.c, 0, 0);
    }

    // 4 · top highlight = Figma's inner shadow (white 55%, y +0.184w, blur 0.148w):
    //     white, minus the tube shifted down, softened, kept inside the tube.
    if (o.highlight > 0) {
      const q = 0.5;
      const A = layer(W * q, H * q, (this.hiA ??= document.createElement('canvas')));
      const B = layer(W * q, H * q, (this.hiB ??= document.createElement('canvas')));
      for (const L of [A, B]) {
        L.g.setTransform(1, 0, 0, 1, 0, 0);
        L.g.globalCompositeOperation = 'source-over';
        L.g.clearRect(0, 0, L.c.width, L.c.height);
        L.g.lineCap = 'round';
        L.g.lineJoin = 'round';
      }
      A.g.fillStyle = '#fff';
      A.g.fillRect(0, 0, A.c.width, A.c.height);
      A.g.setTransform(q, 0, 0, q, 0, 0);
      A.g.globalCompositeOperation = 'destination-out';
      A.g.lineWidth = T;
      this.strokeSpine(A.g, 0, T * 0.184);
      const sigma = T * 0.148 * q;
      if (blurOk) {
        B.g.filter = `blur(${sigma.toFixed(1)}px)`;
        B.g.drawImage(A.c, 0, 0);
        B.g.filter = 'none';
      } else {
        // Draw A off-canvas so only its blurred shadow lands on B.
        B.g.shadowColor = '#fff';
        B.g.shadowBlur = 2 * sigma;
        B.g.shadowOffsetX = A.c.width;
        B.g.drawImage(A.c, -A.c.width, 0);
        B.g.shadowBlur = 0;
        B.g.shadowOffsetX = 0;
        B.g.shadowColor = 'transparent';
      }
      B.g.setTransform(q, 0, 0, q, 0, 0);
      B.g.globalCompositeOperation = 'destination-in';
      B.g.lineWidth = T;
      this.strokeSpine(B.g);
      ctx.globalAlpha = 0.55 * o.highlight;
      ctx.drawImage(B.c, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /**
   * The Figma tube, static, over the same stage mapping (Figma's own thickness,
   * no tilt) — for the lab's compare overlay. Uses a scratch instance, so it
   * never disturbs this one's layout or whip simulation.
   */
  referenceSpine(W: number, H: number): { pts: [number, number][]; width: number } {
    const ref = new NeonTube({ ...this.o, path: 'figma', thickness: 1, tilt: 0 });
    ref.layout(W, H);
    const pts: [number, number][] = [];
    for (let s = ref.coreA; s <= ref.coreB; s += 6) {
      ref.at(s, ref.tmp);
      pts.push([ref.tmp[0], ref.tmp[1]]);
    }
    return { pts, width: ref.T };
  }
}
