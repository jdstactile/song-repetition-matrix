// A new articulated 3D scene, drawn with an orthographic pixel renderer.
// World axes: X along the beam, Y forward, Z up.
type V = [number, number, number];
type Face = { points: V[]; color: number };

const C = {
  red: '#e83c35', redDark: '#b32c30', purple: '#674198', purpleDark: '#40275f',
  yellow: '#f4c51b', cream: '#efe4ce', tan: '#c5b496', skin: '#ab5733', skinLight: '#be704a',
  hair: '#18151b', screen: '#101c1b', green: '#43c779', white: '#f7eedc', sole: '#302834',
};
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => mul(a, 1 / (Math.hypot(...a) || 1));
const mix = (a: V, b: V, t: number): V => add(a, mul(sub(b, a), t));
const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };

// Orbit down toward the floor around the model's ground origin, retaining the
// original diagonal heading. An orthonormal camera preserves world proportions.
const ELEVATION = 16 * Math.PI / 180;
const VIEW: V = [Math.cos(ELEVATION) * Math.SQRT1_2, Math.cos(ELEVATION) * Math.SQRT1_2, Math.sin(ELEVATION)];
const RIGHT: V = [Math.SQRT1_2, -Math.SQRT1_2, 0];
const DOWN: V = [Math.sin(ELEVATION) * Math.SQRT1_2, Math.sin(ELEVATION) * Math.SQRT1_2, -Math.cos(ELEVATION)];
// The buffer is wider and taller than the swing set needs: the swing sits
// where it always did (centre 160px of the old 320 wide) and the extra room is
// where the characters walk in from. The canvas fades out toward its edges.
export const SCENE_W = 640;
export const SCENE_H = 360;
const CX = SCENE_W / 2;
const project = (point: V): V => [
  CX + dot(point, RIGHT) * 1.14,
  199 + dot(point, DOWN) * 1.14,
  dot(point, VIEW),
];

export type PushEffect = { age: number; angle: number };

// Two fixed-length bones meet at a joint; the pole controls the bend direction.
function joint(start: V, target: V, upper: number, lower: number, pole: V) {
  const direction = unit(sub(target, start));
  const distance = clamp(Math.hypot(...sub(target, start)), Math.abs(upper - lower) + 0.01, upper + lower - 0.01);
  const end = add(start, mul(direction, distance));
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const bend = unit(sub(pole, mul(direction, dot(pole, direction))));
  const elbow = add(add(start, mul(direction, along)), mul(bend, Math.sqrt(Math.max(0, upper * upper - along * along))));
  return { elbow, end };
}

const shadeCache = new Map<string, number>();
function shade(color: string, light: number) {
  const level = Math.round(light * 24) / 24;
  const key = `${color}:${level}`;
  const cached = shadeCache.get(key);
  if (cached !== undefined) return cached;
  const value = parseInt(color.slice(1), 16);
  const rgb = [value >> 16, (value >> 8) & 255, value & 255]
    .map(c => Math.min(255, Math.round(c * level)));
  const result = (255 << 24) | (rgb[2] << 16) | (rgb[1] << 8) | rgb[0];
  shadeCache.set(key, result);
  return result;
}

const renderBuffers = new WeakMap<CanvasRenderingContext2D, {
  image: ImageData; pixels: Uint32Array; depth: Float32Array;
}>();

class Scene {
  faces: Face[] = [];
  /** Local-to-world placement for a character that walks and turns. */
  xf: ((v: V) => V) | null = null;

  face(points: V[], color: string, unlit = false) {
    if (this.xf) points = points.map(this.xf);
    const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    if (dot(n, VIEW) <= 0.001) return;
    this.faces.push({ points, color: shade(color, unlit ? 1 : 0.83 + 0.19 * n[2] + 0.07 * n[1] - 0.12 * n[0]) });
  }

  solid(v: V[], color: string) {
    for (const indices of [[4, 5, 6, 7], [3, 7, 6, 2], [1, 2, 6, 5], [0, 4, 7, 3], [0, 1, 5, 4], [0, 3, 2, 1]]) {
      this.face(indices.map(i => v[i]), color);
    }
  }

  box(center: V, size: V, color: string) {
    const [x, y, z] = size.map(n => n / 2);
    this.solid([
      [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z],
      [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z],
    ].map(v => add(center, v as V)), color);
  }

  bar(start: V, end: V, width: number, depth: number, color: string) {
    const axis = unit(sub(end, start));
    const guide: V = Math.abs(axis[0]) < 0.85 ? [1, 0, 0] : [0, 1, 0];
    const u = mul(unit(sub(guide, mul(axis, dot(guide, axis)))), width / 2);
    const v = mul(cross(axis, unit(u)), depth / 2);
    this.solid([start, end].flatMap(p => [
      sub(sub(p, u), v), sub(add(p, u), v), add(add(p, u), v), add(sub(p, u), v),
    ]), color);
  }

  profile(center: V, outline: [number, number][], depth: number, color: string) {
    const back = outline.map(([x, z]): V => add(center, [x, -depth / 2, z]));
    const front = outline.map(([x, z]): V => add(center, [x, depth / 2, z]));
    this.face(front, color);
    this.face([...back].reverse(), color);
    for (let i = 0; i < front.length; i++) {
      const j = (i + 1) % front.length;
      this.face([back[j], front[j], front[i], back[i]], color);
    }
  }

  front(center: V, width: number, height: number, color: string) {
    const [x, y, z] = center;
    this.face([[x - width / 2, y, z - height / 2], [x - width / 2, y, z + height / 2],
      [x + width / 2, y, z + height / 2], [x + width / 2, y, z - height / 2]], color, true);
  }

  paint(ctx: CanvasRenderingContext2D) {
    let buffers = renderBuffers.get(ctx);
    if (!buffers) {
      const image = ctx.createImageData(SCENE_W, SCENE_H);
      buffers = { image, pixels: new Uint32Array(image.data.buffer), depth: new Float32Array(SCENE_W * SCENE_H) };
      renderBuffers.set(ctx, buffers);
    }
    const { image, pixels, depth } = buffers;
    pixels.fill(0);
    depth.fill(-Infinity);
    // Per-pixel depth resolves the hands, ropes and facial details correctly.
    // No scaling of flat artwork, antialiasing, or face-order approximations.
    for (const face of this.faces) {
      const p = face.points.map(project);
      for (let i = 1; i < p.length - 1; i++) {
        const [a, b, c] = [p[0], p[i], p[i + 1]];
        const area = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        if (Math.abs(area) < 0.0001) continue;
        const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
        const maxX = Math.min(SCENE_W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
        const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
        const maxY = Math.min(SCENE_H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            const wa = ((b[1] - c[1]) * (x + 0.5 - c[0]) + (c[0] - b[0]) * (y + 0.5 - c[1])) / area;
            const wb = ((c[1] - a[1]) * (x + 0.5 - c[0]) + (a[0] - c[0]) * (y + 0.5 - c[1])) / area;
            const wc = 1 - wa - wb;
            if (wa < -1e-7 || wb < -1e-7 || wc < -1e-7) continue;
            const d = wa * a[2] + wb * b[2] + wc * c[2];
            const index = y * SCENE_W + x;
            // Shared clothing/limb surfaces can be coplanar. Allow for the
            // Float32 depth rounding so those ties resolve consistently in
            // drawing order instead of flickering between individual pixels.
            if (d >= depth[index] - 0.0001) {
              depth[index] = d;
              pixels[index] = face.color;
            }
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
  }

}

const clipped = (w: number, h: number, c: number): [number, number][] => [
  [-w / 2 + c, -h / 2], [-w / 2, -h / 2 + c], [-w / 2, h / 2 - c], [-w / 2 + c, h / 2],
  [w / 2 - c, h / 2], [w / 2, h / 2 - c], [w / 2, -h / 2 + c], [w / 2 - c, -h / 2],
];

function frame(s: Scene) {
  for (const x of [-126, 126]) {
    for (const y of [-48, 48]) {
      s.bar([x, y, 3], [x, 0, 130], 7, 7, C.purple);
      s.box([x, y, 2], [11, 11, 4], C.purpleDark);
    }
    s.bar([x, -29, 49], [x, 29, 49], 4, 4, C.purpleDark);
    s.box([x, 0, 130], [13, 13, 11], C.yellow);
  }
  s.box([0, 0, 132], [259, 10, 9], C.red);
  for (const x of [-130, 130]) s.box([x, 0, 132], [8, 12, 11], C.yellow);
  for (const x of [-27, 27]) s.box([x, 0, 127], [5, 7, 5], C.tan);
}

// Blinks, set per frame by paintSwingScene. Each character has its own rhythm
// so they never blink together.
let boyBlink = false;
let kidBlink = false;
const blinking = (time: number, period: number, offset: number) => ((time / 1000 + offset) % period) < 0.13;

function computer(s: Scene, center: V) {
  s.profile(center, clipped(38, 33, 3), 28, C.cream);
  const front = center[1] + 14.15;
  s.profile([center[0], front, center[2] + 2], clipped(29, 23, 2), 0.2, C.screen);
  for (const x of [-7, 7]) {
    if (boyBlink) {
      s.front([center[0] + x, front + 0.2, center[2] + 5], 4, 1, C.green);
      continue;
    }
    s.front([center[0] + x, front + 0.2, center[2] + 6], 3, 5, C.green);
    s.front([center[0] + x, front + 0.22, center[2] + 7.5], 1, 1, '#93e6a3');
  }
  for (const [x, z, w, h] of [[-8, -2, 2, 4], [-6, -5, 3, 2], [0, -6, 10, 2], [6, -5, 3, 2], [8, -2, 2, 4]]) {
    s.front([center[0] + x, front + 0.2, center[2] + z], w, h, C.green);
  }
  for (const x of [-11, -5]) s.front([center[0] + x, front + 0.2, center[2] - 12], 3, 3, C.tan);
  s.front([center[0] + 11, front + 0.2, center[2] - 12], 2, 2, C.green);
  for (let i = 0; i < 4; i++) {
    const x = center[0] + 19.05, y = center[1] - 7 + i * 3;
    s.face([[x, y, center[2] - 5], [x, y + 1.3, center[2] - 5],
      [x, y + 1.3, center[2] + 6], [x, y, center[2] + 6]], C.tan, true);
  }
}

// Where a character stands and which way it faces. Characters are drawn in
// their own frame, facing +Y (toward the camera), then turned about Z.
type Place = { x: number; y: number; turn: number };
type Xf = (v: V) => V;

const rotZ = (c: V, a: number): Xf => {
  const co = Math.cos(a), si = Math.sin(a);
  return v => { const dx = v[0] - c[0], dy = v[1] - c[1]; return [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co, v[2]]; };
};
// Positive tips the top toward +Y (a forward lean or nod).
const rotX = (c: V, a: number): Xf => {
  const co = Math.cos(a), si = Math.sin(a);
  return v => { const dy = v[1] - c[1], dz = v[2] - c[2]; return [v[0], c[1] + dy * co + dz * si, c[2] - dy * si + dz * co]; };
};

function within(s: Scene, f: Xf, draw: () => void) {
  const prev = s.xf;
  s.xf = prev ? v => prev(f(v)) : f;
  draw();
  s.xf = prev;
}

const placed = (s: Scene, p: Place, draw: () => void) =>
  within(s, v => rotZ([0, 0, 0], p.turn)(v).map((n, i) => n + (i === 0 ? p.x : i === 1 ? p.y : 0)) as V, draw);

const toLocal = (p: Place, v: V): V => {
  const dx = v[0] - p.x, dy = v[1] - p.y, c = Math.cos(p.turn), sn = Math.sin(p.turn);
  return [dx * c + dy * sn, -dx * sn + dy * c, v[2]];
};

// The turn that faces local +Y along a world direction.
const heading = (dx: number, dy: number) => Math.atan2(-dx, dy);
// Head turn needed to look at a world point, within what a neck allows.
const lookAt = (p: Place, x: number, y: number, max = 0.75) => {
  const l = toLocal(p, [x, y, 0]);
  return clamp(heading(l[0], l[1]), -max, max);
};

// The computer boy's rig. h is hip height; feet and hands are IK targets;
// lean pitches everything above the hips, sway shifts it sideways, and nod and
// yaw turn the computer head.
type BoyPose = {
  h: number; feet: [V, V]; hands: [V, V]; armPole: V;
  lean: number; sway: number; nod: number; yaw: number;
};

function boy(s: Scene, p: BoyPose) {
  const pivot: V = [p.sway, 0, p.h + 2];
  const upper: Xf = v => rotX(pivot, p.lean)([v[0] + p.sway, v[1], v[2]]);
  s.box([p.sway * 0.6, 0, p.h + 2], [29, 19, 9], C.purpleDark);
  within(s, upper, () => {
    s.profile([0, 0, p.h + 16], clipped(29, 29, 3), 17, C.red);
    const head: V = [0, 0, p.h + 46];
    within(s, v => rotZ(head, p.yaw)(rotX([0, 0, p.h + 30], p.nod)(v)), () => computer(s, head));
  });
  [-1, 1].forEach((side, i) => {
    const shoulder = upper([side * 14, 0, p.h + 25]);
    const { elbow, end: hand } = joint(shoulder, p.hands[i], 12, 12, p.armPole);
    s.bar(shoulder, elbow, 8, 8, C.red);
    s.bar(elbow, hand, 6, 6, C.red);
    s.box(hand, [7, 7, 7], C.red);
    s.box(add(hand, [0, 2.5, -1]), [6, 2, 2], C.redDark);

    const hip: V = [side * 9 + p.sway * 0.6, 3, p.h];
    const { elbow: knee, end: ankle } = joint(hip, p.feet[i], 20, 22, [0, 1, 0]);
    s.bar(hip, knee, 12, 12, C.purple);
    s.box(knee, [12, 12, 11], C.purple);
    s.bar(knee, ankle, 10, 10, C.purple);
    s.box(add(ankle, [0, 3, -2]), [12, 17, 8], C.white);
    s.box(add(ankle, [0, 4, -5]), [12, 18, 3], C.sole);
    s.box(add(ankle, [0, -1, 1.5]), [9, 7, 2], C.sole);
  });
}

const GRIP = 0.67;

// Seated on the swing: hands on the ropes, feet out front. Relative to the seat.
// The head trails the swing a touch, so riding it doesn't look bolted on.
function seatedPose(y: number, z: number, velocity: number): BoyPose {
  const extension = clamp(velocity * 2, -2.5, 2.5);
  const grip = (side: number): V => [side * 27, (GRIP - 1) * y, 127 + (z - 127) * GRIP];
  return {
    h: z + 3,
    feet: [[-11, 36 + extension, z - 14], [11, 36 + extension, z - 14]],
    hands: [grip(-1), grip(1)],
    armPole: [0, 0, -1],
    lean: 0, sway: 0, nod: -velocity * 0.1, yaw: 0,
  };
}

// Smooth, repeatable wobble so no two steps are quite the same.
const wobble = (x: number, seed: number) =>
  Math.sin(x * 1.7 + seed) * 0.6 + Math.sin(x * 3.1 + seed * 2.3) * 0.4;

// Walking: one stride cycle per phase turn. The body dips at each heel strike
// and rises as the legs pass, rolls over the standing foot, and the head nods
// a beat behind the step. Arms swing against the legs, the elbows bending
// more on the forward swing.
function walkPose(phase: number, stride: number, speed: number): BoyPose {
  const s = stride / 10;
  const w = wobble(phase, 0.4);
  const step = Math.sin(phase);
  const h = 44.5 - stride * 0.17 * step * step + w * 0.4 * s;
  const leg = (i: number): V => {
    const ph = phase + i * Math.PI;
    return [(i ? 9 : -9), 3 + stride * Math.sin(ph), 6.5 + Math.max(0, Math.cos(ph)) ** 1.5 * stride * 0.42];
  };
  const arm = (i: number): V => {
    const sw = -Math.sin(phase + i * Math.PI);
    return [(i ? 16 : -16), stride * 0.8 * sw, h + 2 + Math.max(0, sw) * stride * 0.25];
  };
  return {
    h,
    feet: [leg(0), leg(1)],
    hands: [arm(0), arm(1)],
    armPole: [0, -1, -0.25],
    lean: 0.05 + speed * 0.06,
    sway: 1.3 * Math.sin(phase + 0.3) * s,
    nod: (0.045 * Math.cos(2 * phase - 1) + w * 0.015) * s,
    yaw: 0,
  };
}

const num = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPose = (a: BoyPose, b: BoyPose, t: number): BoyPose => ({
  h: num(a.h, b.h, t),
  feet: [mix(a.feet[0], b.feet[0], t), mix(a.feet[1], b.feet[1], t)],
  hands: [mix(a.hands[0], b.hands[0], t), mix(a.hands[1], b.hands[1], t)],
  armPole: unit(mix(a.armPole, b.armPole, t)),
  lean: num(a.lean, b.lean, t), sway: num(a.sway, b.sway, t),
  nod: num(a.nod, b.nod, t), yaw: num(a.yaw, b.yaw, t),
});

type BoyAt = { place: Place; pose: BoyPose };

function rider(s: Scene, angle: number, velocity: number, walkIn?: (seated: BoyPose) => BoyAt) {
  const length = 102;
  const y = length * Math.sin(angle);
  const z = 127 - length * Math.cos(angle);
  s.box([0, y, z - 2.5], [60, 21, 5], C.red);
  s.box([0, y, z - 5], [56, 18, 2], C.redDark);
  for (const side of [-1, 1]) s.bar([side * 27, 0, 127], [side * 27, y, z], 2.2, 2.2, C.yellow);

  const seated = seatedPose(y, z, velocity);
  const at = walkIn?.(seated) ?? { place: { x: 0, y, turn: 0 }, pose: seated };
  placed(s, at.place, () => boy(s, at.pose));
  return { y, z };
}

/* The kid's looks --------------------------------------------------------
   Classic is the original. The other three are cuter takes on the same kid
   (brown skin, curly black hair, glasses, yellow tee): a bigger head, glossy
   eyes, round glasses, rosy cheeks, each with its own hair and smile. Hair
   stays black in all of them. */

export const KID_STYLES = ['round', 'hightop', 'afro', 'classic'] as const;
export type KidStyle = (typeof KID_STYLES)[number];

const PINK = '#e3796c';
const MOUTH = '#542522';
const FRECKLE = '#8a4426';

function classicHead(s: Scene, head: V) {
  s.profile(head, clipped(25, 27, 4), 19, C.skin);
  for (const side of [-1, 1]) s.box(add(head, [side * 13, 0, -1]), [5, 6, 8], C.skin);
  s.box(add(head, [0, -1, 12]), [28, 22, 7], C.hair);
  for (const [hx, hy, hz, size] of [[-11, 0, 13, 8], [-5, -3, 16, 9], [4, -3, 16, 9], [11, -1, 13, 8], [-9, 8, 9, 7], [-2, 9, 10, 6], [9, 8, 10, 5]]) {
    s.box(add(head, [hx, hy, hz]), [size, size, size], C.hair);
  }
  const front = head[1] + 9.65;
  for (const side of [-1, 1]) {
    if (kidBlink) s.front([head[0] + side * 6, front, head[2] + 1.5], 4, 1, C.hair);
    else {
      s.front([head[0] + side * 6, front, head[2] + 2], 3, 4, C.hair);
      s.front([head[0] + side * 6 - 0.5, front + 0.02, head[2] + 3], 1, 1, C.white);
    }
    s.front([head[0] + side * 6, front, head[2] + 7], 5, 2, C.hair);
    // Open rectangular frames leave the eyes visible inside each lens.
    const lensX = head[0] + side * 6;
    for (const dz of [-2, 6]) s.front([lensX, front + 0.3, head[2] + dz], 11, 2, C.hair);
    for (const dx of [-4.5, 4.5]) s.front([lensX + dx, front + 0.3, head[2] + 2], 2, 8, C.hair);
    s.front([lensX - 2, front + 0.32, head[2] + 4], 2, 1, C.cream);
    s.bar([head[0] + side * 11, front, head[2] + 3],
      [head[0] + side * 13, head[1] - 1, head[2] + 2], 1.8, 1.8, C.hair);
  }
  s.front([head[0], front + 0.35, head[2] + 3], 4, 2, C.hair);
  s.box([head[0], front + 0.5, head[2] - 1], [3, 2, 3], C.skin);
  s.profile([head[0], front + 0.2, head[2] - 7], clipped(11, 6, 2), 0.2, MOUTH);
  s.front([head[0], front + 0.4, head[2] - 5.5], 9, 2, C.white);
}

// The shared cute face: a rounder head, big eyes with two highlights, round
// glasses, a button nose and rosy cheeks. Returns the face plane.
function cuteFace(s: Scene, head: V, blush = 1) {
  const [hx, hy, hz] = head;
  s.profile(head, clipped(26, 27, 7), 20, C.skin);
  for (const side of [-1, 1]) s.box(add(head, [side * 13.5, 0, -1]), [4, 6, 7], C.skin);
  const front = hy + 10.15;
  for (const side of [-1, 1]) {
    const ex = hx + side * 6;
    if (kidBlink) {
      // A happy closed eye: a little arch.
      s.front([ex, front, hz + 1.5], 4, 1.2, C.hair);
      for (const dx of [-2.5, 2.5]) s.front([ex + dx, front, hz + 0.6], 1.2, 1.2, C.hair);
    } else {
      s.front([ex, front, hz + 1], 4, 5.5, C.hair);
      s.front([ex - 0.8, front + 0.02, hz + 2.4], 1.8, 1.8, C.white);
      s.front([ex + 1, front + 0.02, hz - 0.6], 1, 1, C.white);
    }
    // Round lenses: an octagon of short strokes.
    const z = hz + 1.2;
    s.front([ex, front + 0.3, z + 5], 6, 1.4, C.hair);
    s.front([ex, front + 0.3, z - 5], 6, 1.4, C.hair);
    for (const dx of [-5, 5]) s.front([ex + dx, front + 0.3, z], 1.4, 6, C.hair);
    for (const [dx, dz] of [[-4, 4], [4, 4], [-4, -4], [4, -4]]) s.front([ex + dx, front + 0.3, z + dz], 2, 2, C.hair);
    s.front([ex - 2.5, front + 0.32, z + 3], 1.6, 1, C.cream);
    s.bar([hx + side * 11, front, z + 1], [hx + side * 13.5, hy - 1, z], 1.6, 1.6, C.hair);
    if (blush > 0) s.front([hx + side * 9.5, front + 0.1, hz - 5], 4, 2 * blush, PINK);
  }
  s.front([hx, front + 0.35, hz + 2.6], 3, 1.4, C.hair);
  s.box([hx, front + 0.6, hz - 2.5], [3, 1.5, 2.2], C.skinLight);
  return front;
}

function curls(s: Scene, head: V, list: number[][]) {
  for (const [x, y, z, size] of list) s.box(add(head, [x, y, z]), [size, size, size], C.hair);
}

function roundHead(s: Scene, head: V) {
  const [hx, , hz] = head;
  const front = cuteFace(s, head);
  // Fluffy curls with a little fringe over the forehead.
  s.box(add(head, [0, -1, 12]), [29, 23, 7], C.hair);
  curls(s, head, [[-12, 1, 12, 8], [-6, -4, 16, 9], [1, -2, 17, 10], [8, -4, 16, 9], [13, 1, 11, 8],
    [-10, 8, 10, 6], [-4, 9, 11, 6], [3, 9, 11, 6], [10, 8, 10, 6], [-1, -9, 13, 9], [0, 3, 18, 8]]);
  // A small closed smile, corners up.
  s.front([hx, front + 0.3, hz - 8], 5, 1.3, MOUTH);
  for (const dx of [-3, 3]) s.front([hx + dx, front + 0.3, hz - 7.2], 1.3, 1.3, MOUTH);
}

// Hightop curls: a tall, flat-topped stack, bumpy at the edges.
const HIGHTOP: number[][] = (() => {
  const out: number[][] = [];
  for (let z = 13; z <= 25; z += 4) {
    for (let x = -11; x <= 11; x += 5.5) {
      for (let y = -8; y <= 6; y += 5) {
        const edge = Math.abs(x) > 8 || y < -6 || y > 4;
        out.push([x + (edge ? Math.sign(x) * 0.6 : 0), y, z + ((x * 7 + y * 3 + z) % 3) * 0.4, edge ? 6.5 : 7]);
      }
    }
  }
  return out;
})();

function hightopHead(s: Scene, head: V) {
  const [hx, , hz] = head;
  const front = cuteFace(s, head, 0.8);
  // Short sides, then the stack on top, with a few loose curls up front.
  s.box(add(head, [0, -1, 11]), [28, 22, 6], C.hair);
  for (const side of [-1, 1]) s.box(add(head, [side * 12.5, -2, 6]), [3, 16, 7], C.hair);
  curls(s, head, HIGHTOP);
  curls(s, head, [[-5, 8, 12, 5], [2, 9, 12.5, 5], [8, 8, 12, 4]]);
  // Freckles and a big open grin.
  for (const side of [-1, 1]) {
    for (const [dx, dz] of [[8, -3], [10.5, -2.2], [9.5, -4.5]]) s.front([hx + side * dx, front + 0.25, hz + dz], 1, 1, FRECKLE);
  }
  s.profile([hx, front + 0.2, hz - 7.5], clipped(9, 5, 2), 0.2, MOUTH);
  s.front([hx, front + 0.4, hz - 5.8], 7, 1.4, C.white);
  s.front([hx, front + 0.35, hz - 9], 4, 1.2, PINK);
}

// Fibonacci-sphere points for the afro, upper part only.
const AFRO: number[][] = (() => {
  const out: number[][] = [];
  const n = 46;
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n;
    if (z < -0.35) continue;
    const r = Math.sqrt(1 - z * z), a = i * 2.39996;
    out.push([Math.cos(a) * r * 17, Math.sin(a) * r * 15 - 3, 11 + z * 13, 9 - Math.max(0, -z) * 2]);
  }
  return out;
})();

function afroHead(s: Scene, head: V) {
  const [hx, , hz] = head;
  const front = cuteFace(s, head, 1.2);
  s.box(add(head, [0, -3, 12]), [30, 24, 12], C.hair);
  curls(s, head, AFRO.filter(([, y, z]) => !(y > 6 && z < 9)));
  // A happy little "o".
  s.profile([hx, front + 0.2, hz - 8], clipped(4.5, 4, 1.4), 0.2, MOUTH);
  s.front([hx, front + 0.35, hz - 9.2], 2.4, 1.2, PINK);
}

const KID_HEADS: Record<KidStyle, (s: Scene, head: V) => void> = {
  classic: classicHead, round: roundHead, hightop: hightopHead, afro: afroHead,
};
// The cute styles have a bigger head (chibi proportions), scaled about the neck.
const HEAD_SCALE: Record<KidStyle, number> = { classic: 1, round: 1.18, hightop: 1.14, afro: 1.12 };

// The kid. lean pitches his upper body forward (negative: back), bob lifts
// it, lunge splits his feet (front foot forward, back foot planted), push
// sends his hands to the seat, yaw and nod turn his head (negative nod looks
// up), and arms runs from his ready-to-push pose (0) to hanging and swinging
// as he walks (1).
type KidState = {
  place: Place; phase: number; stride: number; push: number;
  lean: number; bob: number; lunge: number; yaw: number; nod: number; arms: number;
};
const KID_HOME: KidState = {
  place: { x: -6, y: -64, turn: 0 }, phase: 0, stride: 0, push: 0, lean: 0, bob: 0, lunge: 0, yaw: 0, nod: 0, arms: 0,
};

function kid(s: Scene, seat: { y: number; z: number }, k: KidState = KID_HOME, style: KidStyle = 'classic') {
  const follow = smooth((-seat.y - 6) / 15);
  const reach = Math.max(follow, k.push);
  // Stand behind the swing's path. Yield with the upper body on deep returns,
  // keeping both feet planted and the head clear of the computer casing.
  const lean = reach * 3 - smooth((-seat.y - 24) / 21) * 15 + k.lean;
  const walking = Math.min(1, k.stride / 2);
  const bent = walking > 0.01 || k.lunge > 0.01;
  const bob = k.bob;
  placed(s, k.place, () => {
    const x = 0, y = 0;
    for (const side of [-1, 1]) {
      const ph = k.phase + (side > 0 ? Math.PI : 0);
      const hip: V = [x + side * 7, y, 31 + bob];
      const ankle: V = [
        x + side * 9,
        y + side * 4 * (1 - walking) * (1 - k.lunge) + k.stride * Math.sin(ph) + side * 14 * k.lunge,
        6 + Math.max(0, Math.cos(ph)) ** 1.5 * k.stride * 0.5,
      ];
      const knee: V = bent ? joint(hip, ankle, 13.4, 12.1, [0, 1, 0]).elbow : [x + side * 8, y + side * 3, 18];
      s.bar(hip, knee, 9, 10, C.skin);
      s.bar(knee, ankle, 7, 8, C.skin);
      s.box(add(ankle, [0, 3, -2]), [12, 18, 7], C.white);
      s.box(add(ankle, [0, 4, -5]), [12, 18, 2.5], C.sole);
      s.box(add(ankle, [0, -2, 2]), [9, 7, 3], C.sole);
      s.box(add(hip, [0, 0, 0]), [12, 16, 12], C.purple);
    }
    s.bar([x, y, 33 + bob], [x, y + lean, 56 + bob], 26, 17, C.yellow);
    const head: V = [x, y + lean, 72 + bob];
    const neck: V = [x, y + lean, 61 + bob];
    const grow = HEAD_SCALE[style];
    const scale: Xf = v => add(neck, mul(sub(v, neck), grow));
    within(s, v => rotZ(head, k.yaw)(rotX(add(head, [0, 0, -10]), k.nod)(scale(v))), () => KID_HEADS[style](s, head));
    for (const side of [-1, 1]) {
      const shoulder: V = [x + side * 13, y + lean, 55 + bob];
      // Walking, the arms hang nearly straight and swing from the shoulder.
      const swing = -Math.min(k.stride * 1.4, 12) * Math.sin(k.phase + (side > 0 ? Math.PI : 0));
      const hang: V = [x + side * 15, y + swing, 24 + bob + Math.max(0, swing) * 0.5];
      const rest = mix([x + side * 20, y + 22, 43], hang, k.arms);
      // Palms meet the rear side edges below the rider's shoulders, away from
      // the rope grips. Separate outward elbow poles keep the arms uncrossed.
      const contact = toLocal(k.place, [side * 17.5, seat.y - 6, seat.z + 22]);
      const pole = unit(mix([side, 0, -0.35], [side * 0.25, -1, -0.2], k.arms));
      const { elbow, end: hand } = joint(shoulder, mix(rest, contact, reach), 19, 19, pole);
      const sleeve = mix(shoulder, elbow, 0.43);
      s.bar(shoulder, sleeve, 10, 10, C.yellow);
      s.bar(sleeve, elbow, 7, 7, C.skin);
      s.box(elbow, [7, 7, 7], C.skin);
      s.bar(elbow, hand, 6, 6, C.skin);
      s.box(hand, [7, 7, 7], C.skin);
      s.box(add(hand, [side * 2.5, 1, 1]), [2, 4, 4], C.skinLight);
    }
  });
}

/* Entrance ----------------------------------------------------------------
   The swing hangs empty. The two walk in together from the right, chatting
   (they glance at each other), the kid's shorter legs taking quicker steps.
   They part at the frame: the computer boy rounds the front, turns, crouches
   and hops back onto the seat; the kid curls round behind it. The boy glances
   back, the kid winds up, lunges and gives the first push, the boy's head
   tips back and his feet kick up, and the kid steps back to his spot.
   Times in seconds from the start. */

export const SWING_INTRO = { push: 5.35, end: 6.25 };

const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const bump = (x: number) => Math.sin(Math.PI * clamp(x));
// Eases up to 1 from a, holds, eases back to 0 by b: a look that's held a
// moment, not a there-and-back.
const hold = (t: number, a: number, b: number, rise = 0.25, fall = 0.3) =>
  smooth((t - a) / rise) * (1 - smooth((t - (b - fall)) / fall));
const angleDiff = (from: number, to: number) => {
  let d = to - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};
// Ease out with a little overshoot: things land and settle rather than stop.
const settle = (x: number) => {
  const t = clamp(x);
  return 1 - Math.exp(-6 * t) * Math.cos(9 * t) * (1 - t);
};

type Path = { x: number[]; y: number[]; d: number[]; length: number };
// A cubic Bézier through four control points, sampled by distance.
type P2 = [number, number];
function curve(p0: P2, p1: P2, p2: P2, p3: P2): Path {
  const path: Path = { x: [], y: [], d: [], length: 0 };
  for (let i = 0; i <= 64; i++) {
    const t = i / 64, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
    const x = a * p0[0] + b * p1[0] + c * p2[0] + e * p3[0];
    const y = a * p0[1] + b * p1[1] + c * p2[1] + e * p3[1];
    if (i) path.length += Math.hypot(x - path.x[i - 1], y - path.y[i - 1]);
    path.x.push(x); path.y.push(y); path.d.push(path.length);
  }
  return path;
}
function along(path: Path, d: number) {
  let i = 1;
  while (i < 64 && path.d[i] < d) i++;
  const t = clamp((d - path.d[i - 1]) / (path.d[i] - path.d[i - 1] || 1));
  const dx = path.x[i] - path.x[i - 1], dy = path.y[i] - path.y[i - 1];
  return { x: path.x[i - 1] + dx * t, y: path.y[i - 1] + dy * t, turn: heading(dx, dy) };
}

// Distance covered over a walk: speeds up from a standstill, cruises, slows
// to a stop. Speed is 0–1.
const ACCEL = 0.2, DECEL = 0.24;
const walkSpeed = (u: number) => clamp(Math.min(u / ACCEL, (1 - u) / DECEL, 1));
function walkDistance(u: number) {
  const area = 1 - ACCEL / 2 - DECEL / 2;
  const d = u < ACCEL ? u * u / (2 * ACCEL)
    : u < 1 - DECEL ? ACCEL / 2 + (u - ACCEL)
    : ACCEL / 2 + (1 - DECEL - ACCEL) + DECEL / 2 - (1 - u) ** 2 / (2 * DECEL);
  return clamp(d / area);
}

// Both start out in the canvas's faded right edge, side by side (the kid on
// the far side), and split around the frame: the boy in front of the right
// legs to the seat, the kid peeling off behind them.
const BOY_PATH = curve([485, 140], [300, 122], [105, 88], [0, 22]);
const KID_PATH = curve([410, 56], [300, 50], [190, -66], [-6, -64]);
const WALK = [0.2, 3.6] as const;
const KID_ARRIVES = 3.72; // a beat after the boy, so they don't stop as one
// Strides sized to the ground covered, so feet plant instead of skating: the
// boy takes little quick steps, the kid trots.
const BOY_CYCLES = 8, KID_CYCLES = 10;
const BOY_STRIDE = BOY_PATH.length / BOY_CYCLES / 4;
const KID_STRIDE = Math.min(10.5, KID_PATH.length / KID_CYCLES / 4);

// Where each is looking, as keyframes: [time, head yaw, head nod]. Each has
// its own schedule, so they turn to each other, to the swing and back at
// different moments and are never both staring out front at once.
type Look = (p: Place) => number;
type Gaze = [number, Look, number][];
function gaze(t: number, p: Place, keys: Gaze): [number, number] {
  if (t <= keys[0][0]) return [keys[0][1](p), keys[0][2]];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const k = smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
      return [num(keys[i - 1][1](p), keys[i][1](p), k), num(keys[i - 1][2], keys[i][2], k)];
    }
  }
  const last = keys[keys.length - 1];
  return [last[1](p), last[2]];
}

function boyAt(t: number, seated: BoyPose, seatY: number, kidPos: { x: number; y: number }): BoyAt {
  const u = ramp(t, WALK[0], WALK[1]);
  const endTurn = along(BOY_PATH, BOY_PATH.length).turn;
  if (t < WALK[1]) {
    const e = walkDistance(u), sp = walkSpeed(u);
    const at = along(BOY_PATH, e * BOY_PATH.length);
    const place = { x: at.x, y: at.y, turn: at.turn };
    const pose = walkPose(e * BOY_CYCLES * 2 * Math.PI, BOY_STRIDE * Math.sqrt(sp), sp);
    const kid: Look = p => lookAt(p, kidPos.x, kidPos.y);
    const swing: Look = p => lookAt(p, 0, 0, 0.6);
    const ahead: Look = () => -0.12;
    // He's eyeing the swing, turns to answer the kid, looks ahead while the
    // kid looks at the swing, then fixes on the seat as he gets close.
    const [yaw, nod] = gaze(t, place, [
      [0.2, swing, 0], [0.75, swing, 0], [1.05, kid, 0.1], [1.95, kid, 0.1],
      [2.3, ahead, 0], [2.65, ahead, 0], [3.0, swing, 0.04],
    ]);
    pose.yaw = yaw + 0.05 * wobble(t * 2, 5);
    pose.nod += nod;
    return { place, pose };
  }
  const end = { x: 0, y: 22 };
  const still = walkPose(BOY_CYCLES * 2 * Math.PI, 0, 0);
  // Turn round, the head leading the body, with a couple of shuffling steps.
  const total = angleDiff(endTurn, 0);
  const body = smooth(ramp(t, 3.72, 4.1));
  const look = smooth(ramp(t, 3.62, 3.95));
  if (t < 4.15) {
    const pose = walkPose(BOY_CYCLES * 2 * Math.PI + body * 2 * Math.PI, 3.5 * bump(body), 0);
    const leftover = lookAt({ ...end, turn: endTurn }, 0, 0, 0.6) * (1 - look);
    pose.yaw = total * (look - body) + leftover;
    pose.lean = 0.04;
    return { place: { ...end, turn: endTurn + total * body }, pose };
  }
  // Crouch, hop back onto the seat, land and settle.
  const k = ramp(t, 4.15, 4.9);
  const crouch = smooth(k / 0.32) * (1 - smooth((k - 0.32) / 0.12));
  const air = ramp(k, 0.3, 0.62);
  const land = ramp(k, 0.62, 1);
  const pose = lerpPose(still, seated, smooth(air));
  pose.h += -6 * crouch + 8 * bump(air) - (land > 0 ? 3.2 * Math.exp(-5 * land) * Math.cos(12 * land) * (1 - land) : 0);
  pose.lean = 0.3 * crouch - 0.12 * bump(air) + (land > 0 ? 0.08 * Math.exp(-5 * land) * Math.sin(12 * land) : 0);
  pose.hands = [add(pose.hands[0], [0, -9 * crouch, -3 * crouch]), add(pose.hands[1], [0, -9 * crouch, -3 * crouch])];
  pose.nod += 0.12 * crouch - 0.1 * bump(air);
  // Then a glance back over his shoulder as the kid winds up, and the push.
  pose.yaw = 0.75 * hold(t, 4.85, 5.4, 0.2, 0.25);
  const kickT = ramp(t, SWING_INTRO.push, SWING_INTRO.push + 0.75);
  const kick = kickT > 0 ? Math.exp(-4 * kickT) * Math.sin(Math.PI * Math.min(1, kickT * 3)) : 0;
  pose.nod -= 0.22 * kick;
  pose.feet = [add(pose.feet[0], [0, 4 * kick, 8 * kick]), add(pose.feet[1], [0, 5 * kick, 10 * kick])];
  return { place: { x: 0, y: end.y + (seatY - end.y) * smooth(air), turn: 0 }, pose };
}

function kidAt(t: number, boyPos: { x: number; y: number }): KidState {
  const u = ramp(t, WALK[0], KID_ARRIVES);
  const endTurn = along(KID_PATH, KID_PATH.length).turn;
  const boy: Look = p => lookAt(p, boyPos.x, boyPos.y, 0.9);
  if (t < KID_ARRIVES) {
    const e = walkDistance(u), sp = walkSpeed(u);
    const at = along(KID_PATH, e * KID_PATH.length);
    const place = { x: at.x, y: at.y, turn: at.turn };
    const phase = e * KID_CYCLES * 2 * Math.PI;
    const step = Math.sin(phase);
    const swing: Look = p => lookAt(p, 0, 0, 0.7);
    const ahead: Look = () => 0.1;
    // Mid-chat as they come in, he looks off to the swing while the boy
    // answers, back up at the boy, then ahead as he rounds the frame.
    const [yaw, nod] = gaze(t, place, [
      [0.2, boy, -0.2], [1.1, boy, -0.2], [1.45, swing, -0.05], [2.0, swing, -0.05],
      [2.3, boy, -0.2], [3.0, boy, -0.2], [3.3, ahead, 0], [3.5, ahead, 0], [KID_ARRIVES + 0.2, boy, -0.06],
    ]);
    return {
      place, phase, stride: KID_STRIDE * Math.sqrt(sp), push: 0,
      lean: 2.5 * sp + wobble(phase, 1.9) * 0.6,
      bob: -1.8 * step * step * sp + 0.6 * wobble(phase, 3.3) * sp,
      lunge: 0,
      yaw: yaw + 0.06 * wobble(t * 2.3, 7),
      nod,
      arms: 1,
    };
  }
  // He stays side-on, watching the boy turn and hop up, and only squares up
  // to the swing just before he winds up.
  const total = angleDiff(endTurn, 0);
  const body = smooth(ramp(t, 4.5, 4.85));
  const home = { x: -6, y: -64 };
  // A wind-up, a lunge into the push, then he steps back to his spot.
  const windup = smooth(ramp(t, 4.85, 5.1)) * (1 - smooth(ramp(t, 5.1, 5.25)));
  const lunge = settle(ramp(t, 5.1, 5.35)) * (1 - smooth(ramp(t, 5.65, 6.2)));
  const push = smooth(ramp(t, 5.1, 5.35)) * (1 - smooth(ramp(t, 5.42, 5.75)));
  const place = { x: home.x, y: home.y + 14 * lunge, turn: endTurn + total * body };
  return {
    place,
    phase: KID_CYCLES * 2 * Math.PI + body * Math.PI,
    stride: 2.5 * bump(body),
    push,
    lean: -6 * windup + 9 * lunge * (1 - push * 0.2),
    // A small bounce on his toes while the boy gets on.
    bob: 1.1 * bump(ramp(t, 4.25, 4.6)) - 3 * lunge - 1.2 * windup,
    lunge,
    // His head keeps tracking the boy, whichever way his body faces.
    yaw: num(0.1, boy(place), smooth(ramp(t, 3.5, KID_ARRIVES + 0.2))),
    nod: -0.06 * (1 - smooth(ramp(t, 4.6, 4.9))),
    // Hands come up, ready, as he squares up.
    arms: 1 - smooth(ramp(t, 4.4, 4.85)),
  };
}

/** `intro` is seconds into the entrance (SWING_INTRO); leave it out for the
 *  settled scene. `time` (ms) drives the blinks. */
export function paintSwingScene(
  ctx: CanvasRenderingContext2D, angle: number, velocity: number, effect?: PushEffect, intro?: number,
  look: { kid?: KidStyle; time?: number } = {},
) {
  const time = look.time ?? 0;
  boyBlink = time > 0 && blinking(time, 4.3, 1.9);
  kidBlink = time > 0 && blinking(time, 3.4, 0);
  const scene = new Scene();
  frame(scene);
  const live = intro !== undefined && intro < SWING_INTRO.end;
  const seatY = 102 * Math.sin(angle);
  // Each looks at where the other is; the kid's place only needs the boy's
  // path position, so work that out first.
  const boyPos = live ? (intro < WALK[1] ? along(BOY_PATH, walkDistance(ramp(intro, WALK[0], WALK[1])) * BOY_PATH.length) : { x: 0, y: intro < 4.5 ? 22 : 8 }) : null;
  const k = live ? kidAt(intro, boyPos!) : KID_HOME;
  const seat = rider(scene, angle, velocity, live ? seated => boyAt(intro, seated, seatY, k.place) : undefined);
  kid(scene, seat, k, look.kid);
  scene.paint(ctx);
  if (effect && effect.age < 0.6) {
    const t = effect.age / 0.6;
    const [x, y] = project([0, 102 * Math.sin(effect.angle), 137 - 102 * Math.cos(effect.angle)]);
    for (let i = 0; i < 8; i++) {
      const direction = i * Math.PI / 4;
      const radius = 19 + 35 * (1 - (1 - t) ** 2);
      const size = t < 0.55 ? 3 : 2;
      ctx.fillStyle = [C.yellow, C.cream, C.green][i % 3];
      const px = Math.round(x + Math.cos(direction) * radius);
      const py = Math.round(y + Math.sin(direction) * radius * 0.65 - t * 9);
      ctx.fillRect(px, py, size, size);
      if (i % 2 === 0 && t < 0.4) {
        ctx.fillRect(px - 2, py + 1, size + 4, 1);
        ctx.fillRect(px + 1, py - 2, 1, size + 4);
      }
    }
  }
}
