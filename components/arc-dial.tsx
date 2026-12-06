'use client';

import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  type AnimationPlaybackControls,
} from 'motion/react';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

// A rotary dial picker: an arc of labels on the rim of a big wheel whose
// centre sits below the component, read off a fixed needle at the top. Drag it
// (or swipe a trackpad sideways) and the wheel turns under the needle, ticking
// past detents, then springs onto the nearest label. Built as a tab strip, so
// it's a drop-in for a row of tabs or filters.
//
// Everything that moves per frame is written straight to the DOM from a motion
// value (`pos`, in label units: 0 is the first label under the needle), so a
// drag never re-renders React. State only changes when the label under the
// needle changes.

export type ArcDialItem<V extends string = string> = { value: V; label: string };

export type ArcDialSpring = { stiffness: number; damping: number; mass: number };

export type ArcDialProps<V extends string> = {
  items: readonly ArcDialItem<V>[];
  value?: V;
  defaultValue?: V;
  /** Fires once, as soon as the dial knows where it will land (on release, not when it settles). */
  onValueChange?: (value: V) => void;
  /** Arc length between neighbouring labels, in px. Also how far a drag moves the dial by one label. */
  spacing?: number;
  /** Wheel radius in px. Defaults to a radius scaled off the component's width. */
  radius?: number;
  /** Ticks per label gap, counting the major tick on the label. */
  ticksPerStep?: number;
  /** Needle colour. */
  accent?: string;
  /** Synthesised detent clicks (WebAudio). */
  sound?: boolean;
  /** Vibration on detents, where the platform supports it (Android). */
  haptics?: boolean;
  spring?: ArcDialSpring;
  /** Seconds of fling velocity projected forward when picking where to land. */
  momentum?: number;
  /** Fraction of the width faded out on each side. */
  fade?: number;
  /**
   * Hang the wheel from above instead: its centre sits over the component, so
   * the arc curves up at the ends and the labels read under the ticks.
   */
  flip?: boolean;
  /**
   * Flipped only: px above the needle, room for the rising ends of the arc
   * (default 40). Set it near 0 to etch the dial into a top edge, the ends
   * then run straight off it.
   */
  flipPad?: number;
  /**
   * Lay it out flat: a straight ruler that slides under the needle instead of
   * a wheel turning. `radius` is ignored; `flip` still picks which way the
   * ticks hang (and `flipPad` still sets the room above).
   */
  straight?: boolean;
  /**
   * Rest quietly: when nobody is hovering, focusing or turning it, the dial
   * dims and the pill behind the current label fades away (default true).
   */
  idleDim?: boolean;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  /** id prefix for the tabs, so panels can point back with aria-labelledby (`${idBase}-tab-${value}`). */
  idBase?: string;
};

export const ARC_DIAL_DEFAULTS = {
  spacing: 116,
  ticksPerStep: 4,
  accent: '#2ca152',
  sound: true,
  haptics: true,
  spring: { stiffness: 340, damping: 30, mass: 1 } satisfies ArcDialSpring,
  momentum: 0.16,
  fade: 0.2,
} as const;

// Vertical layout, measured down from the component's top edge at the needle.
const TICK_TOP = 16; // outer end of the ticks = the wheel's rim
const MINOR_LEN = 8;
const MAJOR_LEN = 15;
const NEEDLE_TOP = 6;
const NEEDLE_LEN = 30;
const LABEL_IN = 38; // label centre, inward from the rim
const PILL_H = 22;
const PILL_PAD = 11;
const DRAG_SLOP = 4;
// Flipped, the ends of the arc rise, so everything drops by this much (by
// default) to give them room; the top then fades instead of the bottom.
const FLIP_PAD = 40;
const EDGE_FADE = 28;
const IDLE_OPACITY = 0.45;
const IDLE_AFTER = 1200; // ms after the last touch or movement
const IDLE_EASE = 'opacity 450ms cubic-bezier(.2,.8,.2,1)';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const DEG = 180 / Math.PI;

// iOS-style rubber band, in label units: the further past the end, the less it
// gives, never more than one label of overshoot.
function rubber(raw: number, max: number) {
  const band = (over: number) => 1 - 1 / (over * 0.55 + 1);
  if (raw < 0) return -band(-raw);
  if (raw > max) return max + band(raw - max);
  return raw;
}

// ---------------------------------------------------------------------------
// Detent click. A few ms of filtered noise with a fast decay reads as a small
// mechanical tick; the label detents are lower and a touch louder. One shared
// context, created lazily inside a user gesture so browsers allow it.

let audio: { ctx: AudioContext; noise: AudioBuffer } | null = null;
function ensureAudio() {
  if (typeof window === 'undefined') return null;
  if (!audio) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.03), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    audio = { ctx, noise };
  }
  if (audio.ctx.state === 'suspended') void audio.ctx.resume();
  return audio;
}

function playClick(major: boolean, speed: number) {
  if (!audio || audio.ctx.state !== 'running') return;
  const { ctx, noise } = audio;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  // Faster spins pitch up a hair, and a little jitter keeps a run of ticks
  // from sounding like a sample on repeat.
  const base = major ? 1700 : 3200;
  band.frequency.value = base * (1 + Math.min(speed, 20) * 0.012) * (0.94 + Math.random() * 0.12);
  band.Q.value = major ? 3 : 5;
  const gain = ctx.createGain();
  const peak = major ? 0.32 : 0.16;
  const decay = major ? 0.032 : 0.016;
  gain.gain.setValueAtTime(peak, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(band).connect(gain).connect(ctx.destination);
  src.start(t);
  src.stop(t + decay + 0.01);
}

// ---------------------------------------------------------------------------

export function ArcDial<V extends string>({
  items,
  value,
  defaultValue,
  onValueChange,
  spacing = ARC_DIAL_DEFAULTS.spacing,
  radius,
  ticksPerStep = ARC_DIAL_DEFAULTS.ticksPerStep,
  accent = ARC_DIAL_DEFAULTS.accent,
  sound = ARC_DIAL_DEFAULTS.sound,
  haptics = ARC_DIAL_DEFAULTS.haptics,
  spring = ARC_DIAL_DEFAULTS.spring,
  momentum = ARC_DIAL_DEFAULTS.momentum,
  fade = ARC_DIAL_DEFAULTS.fade,
  flip = false,
  flipPad = FLIP_PAD,
  straight = false,
  idleDim = true,
  className,
  style,
  'aria-label': ariaLabel,
  idBase,
}: ArcDialProps<V>) {
  const reduced = useReducedMotion();
  const autoId = useId();
  const base = idBase ?? `dial${autoId.replace(/:/g, '')}`;
  const n = items.length;
  const max = Math.max(0, n - 1);

  const indexOf = useCallback((v: V | undefined) => Math.max(0, items.findIndex((it) => it.value === v)), [items]);

  // Uncontrolled fallback; `value` wins when given.
  const [inner, setInner] = useState(() => indexOf(value ?? defaultValue));
  const committed = value !== undefined ? indexOf(value) : inner;
  // The label nearest the needle right now (drives aria + the bright label).
  const [near, setNear] = useState(committed);

  // ---- geometry ------------------------------------------------------------
  const rootRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);

  const R = radius ?? clamp(width * 0.8, 300, 900);
  // Flipped, the labels ring sits outside the ticks rather than inside.
  const labelR = flip ? R + LABEL_IN : R - LABEL_IN;
  const stepRad = spacing / labelR; // labels sit `spacing` apart along their own ring
  const stepDeg = stepRad * DEG;
  // A spoke pointing down turns the other way, so flipped angles are mirrored
  // to keep the first label on the left.
  const dir = flip ? -1 : 1;
  const top = flip ? Math.max(0, flipPad) : 0;
  const tps = Math.max(1, Math.round(ticksPerStep));

  // Tall enough to show the rim down to where the edge fade has taken it.
  const height = useMemo(() => {
    if (flip || straight) return top + TICK_TOP + LABEL_IN + PILL_H / 2 + 14;
    const half = Math.min(width * (0.5 - fade * 0.5), R * 0.9);
    const sag = R - Math.sqrt(R * R - half * half);
    return Math.round(clamp(TICK_TOP + LABEL_IN + PILL_H / 2 + sag + 4, TICK_TOP + LABEL_IN + PILL_H, 220));
  }, [width, fade, R, flip, straight, top]);

  // Where a mark sits on the wheel (or ruler), `at` labels from the first.
  const place = useCallback(
    (at: number) => (straight ? `translateX(${(at * spacing).toFixed(2)}px)` : `rotate(${at * stepDeg * dir}deg)`),
    [straight, spacing, stepDeg, dir],
  );

  // Ticks run a couple of labels past both ends so the wheel reads as a
  // continuous rim rather than a strip that stops. A straight ruler doesn't
  // fall away round a curve, so its ticks run on to the faded sides instead.
  const extra = straight ? Math.ceil(width / 2 / spacing) + 1 : 2;
  const ticks = useMemo(() => {
    const out: { at: number; major: boolean; inside: boolean }[] = [];
    for (let k = -extra * tps; k <= (max + extra) * tps; k++) {
      const at = k / tps;
      out.push({ at, major: k % tps === 0, inside: at >= -0.001 && at <= max + 0.001 });
    }
    return out;
  }, [tps, max, extra]);

  // ---- per-frame DOM -------------------------------------------------------
  const pos = useMotionValue(committed);
  const wheelRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const textRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const widths = useRef<number[]>([]);

  const paint = useCallback(
    (p: number) => {
      if (wheelRef.current)
        wheelRef.current.style.transform = straight
          ? `translateX(${(-p * spacing).toFixed(2)}px)`
          : `rotate(${(-p * stepDeg * dir).toFixed(3)}deg)`;
      for (let i = 0; i < n; i++) {
        const prox = Math.max(0, 1 - Math.abs(i - p));
        const label = textRefs.current[i];
        if (label) label.style.opacity = (0.4 + 0.6 * prox).toFixed(3);
      }
      // The pill is a fixed window at the needle: it stays put, and its width
      // morphs between the two labels passing under it.
      const pill = pillRef.current;
      if (pill && n) {
        const c = clamp(p, 0, max);
        const lo = Math.floor(c);
        const hi = Math.min(max, lo + 1);
        const f = c - lo;
        const w = (widths.current[lo] ?? 0) * (1 - f) + (widths.current[hi] ?? 0) * f;
        const between = 1 - Math.abs(f - 0.5) * 2; // 0 on a label, 1 halfway
        const past = Math.abs(p - c); // rubber-banded off the end
        // Past the ends there's nothing to read, so the window pinches shut.
        const squeeze = Math.max(0, 1 - past * 1.4);
        pill.style.width = `${((w + PILL_PAD * 2) * (0.35 + 0.65 * squeeze)).toFixed(1)}px`;
        pill.style.opacity = clamp((1 - between * 0.45) * squeeze, 0, 1).toFixed(3);
      }
    },
    [n, max, stepDeg, dir, straight, spacing],
  );

  // Measure label widths for the pill (re-run once webfonts land).
  useLayoutEffect(() => {
    const measure = () => {
      widths.current = textRefs.current.map((el) => el?.offsetWidth ?? 0);
      paint(pos.get());
    };
    measure();
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());
    return () => {
      alive = false;
    };
  }, [items, paint, pos]);

  // ---- needle ratchet --------------------------------------------------------
  // Each detent flicks the needle's tip against the direction of travel, and a
  // stiff, under-damped spring brings it back. At speed the flicks overlap and
  // the needle rides deflected, like a pawl on a fast ratchet.
  const needle = useSpring(0, { stiffness: 900, damping: 16, mass: 0.4 });
  useMotionValueEvent(needle, 'change', (deg) => {
    if (needleRef.current) needleRef.current.style.transform = `translateX(-50%) rotate(${deg.toFixed(2)}deg)`;
  });

  const soundRef = useRef(sound);
  const hapticsRef = useRef(haptics);
  soundRef.current = sound;
  hapticsRef.current = haptics;
  const lastTick = useRef(Math.round(committed * tps));
  const lastBuzz = useRef(0);
  const lastClick = useRef(0);
  const lastP = useRef({ p: committed, t: 0 });

  // ---- idle --------------------------------------------------------------
  // Awake while hovered, focused, or moving, plus a beat after. Movement pokes
  // the timer every frame, so a fling stays lit until the dial has settled.
  const [awake, setAwake] = useState(false);
  const awakeRef = useRef(false);
  const hovered = useRef(false);
  const focused = useRef(false);
  const sleepTimer = useRef<number>(0);
  const setAwakeIfChanged = useCallback((v: boolean) => {
    if (awakeRef.current === v) return;
    awakeRef.current = v;
    setAwake(v);
  }, []);
  const poke = useCallback(() => {
    setAwakeIfChanged(true);
    window.clearTimeout(sleepTimer.current);
    sleepTimer.current = window.setTimeout(() => {
      if (!hovered.current && !focused.current) setAwakeIfChanged(false);
    }, IDLE_AFTER);
  }, [setAwakeIfChanged]);
  useEffect(() => () => window.clearTimeout(sleepTimer.current), []);
  const sleeping = idleDim && !awake;

  useMotionValueEvent(pos, 'change', (p) => {
    paint(p);
    poke();

    const now = performance.now();
    const dt = Math.max(1, now - lastP.current.t);
    const speed = Math.abs(p - lastP.current.p) / (dt / 1000); // labels / second
    lastP.current = { p, t: now };

    const tick = Math.round(p * tps);
    if (tick !== lastTick.current) {
      const dir = Math.sign(tick - lastTick.current);
      lastTick.current = tick;
      const major = tick % tps === 0 && tick >= 0 && tick <= max * tps;
      if (!reduced) {
        needle.jump(dir * Math.min(9, (major ? 4 : 2.5) + speed * 0.35));
        needle.set(0);
      }
      // Cap the click rate so a hard fling purrs rather than buzzes.
      if (soundRef.current && now - lastClick.current > 22) {
        lastClick.current = now;
        playClick(major, speed);
      }
      if (hapticsRef.current && now - lastBuzz.current > 40 && 'vibrate' in navigator) {
        lastBuzz.current = now;
        try {
          navigator.vibrate(major ? 9 : 3);
        } catch {
          /* blocked before user activation */
        }
      }
    }

    const nearest = clamp(Math.round(p), 0, max);
    setNear((cur) => (cur === nearest ? cur : nearest));
  });

  // ---- motion --------------------------------------------------------------
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const target = useRef(committed);

  const settle = useCallback(
    (to: number, velocity = 0) => {
      anim.current?.stop();
      target.current = to;
      if (reduced) {
        pos.set(to);
        return;
      }
      anim.current = animate(pos, to, {
        type: 'spring',
        stiffness: spring.stiffness,
        damping: spring.damping,
        mass: spring.mass,
        velocity,
        restDelta: 0.0005,
        restSpeed: 0.005,
      });
    },
    [pos, reduced, spring.stiffness, spring.damping, spring.mass],
  );

  const commit = useCallback(
    (i: number) => {
      const it = items[i];
      if (!it) return;
      if (value === undefined) setInner(i);
      if (i !== committed) onValueChange?.(it.value);
    },
    [items, value, committed, onValueChange],
  );

  const go = useCallback(
    (i: number, velocity = 0) => {
      const to = clamp(i, 0, max);
      commit(to);
      settle(to, velocity);
    },
    [commit, settle, max],
  );

  // Follow a controlled value changed from outside. Until someone has touched
  // the dial it snaps instead: a page restoring a saved tab on mount shouldn't
  // greet the visitor with a spin.
  const touched = useRef(false);
  useEffect(() => {
    if (committed === target.current) return;
    if (touched.current) return settle(committed);
    anim.current?.stop();
    target.current = committed;
    lastTick.current = Math.round(committed * tps);
    pos.jump(committed);
  }, [committed, settle, pos, tps]);

  // Geometry changes (resize, spacing) repaint at the current position.
  useLayoutEffect(() => {
    paint(pos.get());
  }, [paint, pos, R]);

  useEffect(() => () => anim.current?.stop(), []);

  // ---- pointer -------------------------------------------------------------
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    from: number;
    raw: number;
    active: boolean;
    samples: { t: number; raw: number }[];
  } | null>(null);
  const swallowClick = useRef(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    poke();
    touched.current = true;
    if (e.button !== 0 || !n) return;
    if (sound) ensureAudio();
    // Catch a spinning dial: grabbing it stops it where it is.
    anim.current?.stop();
    const from = pos.get();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from, raw: from, active: false, samples: [] };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active) {
      if (Math.abs(dy) > DRAG_SLOP && Math.abs(dy) > Math.abs(dx)) {
        // A vertical swipe: let the page have it.
        drag.current = null;
        settle(clamp(Math.round(pos.get()), 0, max));
        return;
      }
      if (Math.abs(dx) <= DRAG_SLOP) return;
      d.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.style.cursor = 'grabbing';
    }
    // Dragging right brings earlier labels under the needle.
    d.raw = d.from - dx / spacing;
    pos.set(rubber(d.raw, max));
    const t = performance.now();
    d.samples.push({ t, raw: d.raw });
    while (d.samples.length > 2 && t - d.samples[0].t > 90) d.samples.shift();
  };

  const release = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    e.currentTarget.style.cursor = 'grab';
    if (!d.active) {
      // A tap. On a label its onClick takes it from here; anywhere else, finish
      // the spin we just caught.
      const onLabel = (e.target as HTMLElement).closest('[data-dial-index]');
      if (!onLabel || cancelled) settle(clamp(Math.round(pos.get()), 0, max));
      return;
    }
    swallowClick.current = true;
    requestAnimationFrame(() => (swallowClick.current = false));

    const s = d.samples;
    const first = s[0];
    const last = s[s.length - 1];
    const v = first && last && last.t > first.t ? ((last.raw - first.raw) / (last.t - first.t)) * 1000 : 0;
    const p = pos.get();
    const out = p < 0 || p > max;
    const to = clamp(Math.round(d.raw + v * momentum), 0, max);
    // Off the end, the band already absorbed the fling, so spring back from rest.
    go(to, out ? 0 : v);
  };

  // ---- trackpad / wheel ------------------------------------------------------
  // Sideways swipes only; vertical wheel keeps scrolling the page. The
  // trackpad's own inertia streams in as more wheel events, so a flick spins.
  const wheelRaw = useRef<number | null>(null);
  const wheelTimer = useRef<number>(0);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      poke();
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (Math.abs(dx) < Math.abs(e.deltaY) && !e.shiftKey) return;
      e.preventDefault();
      touched.current = true;
      if (soundRef.current) ensureAudio();
      anim.current?.stop();
      const raw = (wheelRaw.current ?? pos.get()) + dx / spacing;
      // Don't let a long trackpad glide wind the band up past the end.
      wheelRaw.current = clamp(raw, -1, max + 1);
      pos.set(rubber(wheelRaw.current, max));
      window.clearTimeout(wheelTimer.current);
      wheelTimer.current = window.setTimeout(() => {
        const r = wheelRaw.current ?? pos.get();
        wheelRaw.current = null;
        go(Math.round(r));
      }, 120);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.clearTimeout(wheelTimer.current);
    };
  }, [go, max, pos, spacing]);

  // ---- keyboard ------------------------------------------------------------
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    touched.current = true;
    const from = target.current;
    const to =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? from + 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? from - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? max
              : null;
    if (to === null) return;
    e.preventDefault();
    if (sound) ensureAudio();
    const i = clamp(to, 0, max);
    go(i);
    labelRefs.current[i]?.focus({ preventScroll: true });
  };

  // ---- render --------------------------------------------------------------
  // Sides fade by `fade`. The edge the arc runs off (bottom, or top when
  // flipped) fades too, so a dial given less height than its arc needs trails
  // off rather than being cut on a hard line. Flipped, the fade never reaches
  // past the pad, so a dial etched into a top edge keeps its centre ticks crisp.
  const edgeFade = straight ? 0 : flip ? Math.min(EDGE_FADE, top) : EDGE_FADE;
  const mask = `linear-gradient(90deg, transparent, #000 ${fade * 100}%, #000 ${100 - fade * 100}%, transparent), linear-gradient(${flip ? '0deg' : '180deg'}, #000 calc(100% - ${edgeFade}px), transparent)`;

  return (
    <div
      ref={rootRef}
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => release(e, false)}
      onPointerEnter={(e) => {
        // Mice only: a finger's enter/leave would just bracket the tap.
        if (e.pointerType !== 'mouse') return;
        hovered.current = true;
        poke();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        hovered.current = false;
        poke();
      }}
      onFocus={() => {
        focused.current = true;
        poke();
      }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        focused.current = false;
        poke();
      }}
      onPointerCancel={(e) => release(e, true)}
      onKeyDown={onKeyDown}
      className={['relative w-full select-none overflow-hidden', className].filter(Boolean).join(' ')}
      style={{
        height,
        touchAction: 'pan-y',
        cursor: 'grab',
        WebkitMaskImage: mask,
        WebkitMaskComposite: 'source-in',
        maskImage: mask,
        maskComposite: 'intersect',
        WebkitTapHighlightColor: 'transparent',
        ...style,
      }}
    >
      {/* Fixed reading window under the needle; behind the wheel's labels.
          Its width/opacity are painted per frame, so the idle fade lives on a
          wrapper. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ opacity: sleeping ? 0 : 1, transition: IDLE_EASE }}
      >
      <div
        ref={pillRef}
        aria-hidden
        className="pointer-events-none absolute left-1/2 rounded-full"
        style={{
          top: top + TICK_TOP + LABEL_IN - PILL_H / 2,
          height: PILL_H,
          transform: 'translateX(-50%)',
          background: 'rgba(255,255,255,0.11)',
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.05)',
        }}
      />
      </div>

      {/* The wheel: a zero-size pivot at the centre of the circle, below the
          component (above it when flipped). Every mark is a spoke rotated off it.
          Straight, the pivot sits on the rim under the needle and every mark
          is shifted along instead. */}
      <div
        ref={wheelRef}
        className="absolute left-1/2"
        style={{ top: top + TICK_TOP + (straight ? 0 : flip ? -R : R), width: 0, height: 0, willChange: 'transform' }}
      >
        {/* Idle dims the ticks and the other labels; the current label and
            the needle stay at full strength so the pick still reads. */}
        <div className="absolute left-0 top-0" style={{ opacity: sleeping ? IDLE_OPACITY : 1, transition: IDLE_EASE }}>
        {ticks.map((t, k) => (
          <div key={k} aria-hidden className="absolute" style={{ left: 0, top: 0, transform: place(t.at) }}>
            <div
              className="absolute rounded-full bg-white"
              style={{
                left: t.major ? -1 : -0.75,
                // Rim-aligned either way: the ticks' ends line up on the edge
                // nearest the needle.
                top: straight ? 0 : flip ? R : -R,
                width: t.major ? 2 : 1.5,
                height: t.major ? MAJOR_LEN : MINOR_LEN,
                opacity: t.inside ? (t.major ? 0.6 : 0.32) : 0.14,
              }}
            />
          </div>
        ))}
        </div>

        {items.map((it, i) => {
          const selected = i === near;
          return (
            <div key={it.value} className="absolute" style={{ left: 0, top: 0, transform: place(i) }}>
              <button
                ref={(el) => {
                  labelRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${it.value}`}
                aria-selected={i === committed}
                tabIndex={i === committed ? 0 : -1}
                data-dial-index={i}
                data-near={selected || undefined}
                onClick={() => {
                  if (swallowClick.current) return;
                  if (sound) ensureAudio();
                  go(i);
                }}
                // The visible box matches the pill (so the focus ring does); the
                // ::before pads the tap target out to a comfortable height.
                className="absolute flex cursor-pointer items-center justify-center rounded-full outline-none before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] focus-visible:ring-2 focus-visible:ring-white/70"
                style={{
                  left: 0,
                  top: straight ? LABEL_IN : flip ? labelR : -labelR,
                  height: PILL_H,
                  padding: `0 ${PILL_PAD}px`,
                  transform: 'translate(-50%, -50%)',
                  whiteSpace: 'nowrap',
                  opacity: sleeping && i !== committed ? IDLE_OPACITY : 1,
                  transition: IDLE_EASE,
                }}
              >
                <span
                  ref={(el) => {
                    textRefs.current[i] = el;
                  }}
                  // Opacity is painted per frame inline; a stylesheet !important
                  // still wins on hover, lifting the labels not under the needle.
                  className="font-mono text-[11px] font-bold uppercase leading-none tracking-[0.16em] text-white [[data-dial-index]:hover:not([data-near])>&]:opacity-75!"
                  style={{ opacity: 0.4, paddingLeft: '0.16em' }}
                >
                  {it.label}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* The needle. Pivots at its top so detents flick the tip. */}
      <div
        ref={needleRef}
        aria-hidden
        className="pointer-events-none absolute left-1/2 rounded-full"
        style={{
          top: top + NEEDLE_TOP,
          width: 3,
          height: NEEDLE_LEN,
          background: accent,
          transform: 'translateX(-50%)',
          transformOrigin: '50% 0',
          boxShadow: `0 0 10px ${accent}66`,
        }}
      />
    </div>
  );
}
