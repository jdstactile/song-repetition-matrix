'use client';

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';

// Text whose letters lean away from a nearby cursor and lift a little, on a
// loose spring, so they wobble back upright when it leaves. This is the site's
// default hover for text links: wrap a link's text in <LeanLabel> (or
// <LeanText text>) and give the link the green hover colour. Tuned in
// /admin/type-lab (the "Lean" dials).
//
// With no props it picks its strength from its own font size: small UI text
// (nav, filters, labels) reaches further and lifts more, so the motion still
// reads at 11-14px; display text gets the calmer defaults. Pass reach / lean /
// lift to override.
//
// Renders inline, so a multi-word link inside a paragraph still wraps between
// words, and it carries the link's underline down to every letter (an
// underline set on an <a> doesn't reach inline-block children on its own).
//
// Static (no listener, no motion) under reduced motion and on devices without
// a fine hover pointer (phones, tablets): there's no cursor to lean from. The
// letters are always split, server render included, so turning motion on after
// hydration never shifts layout.
//
// Trade-off: each letter is its own inline-block, which drops the font's
// kerning between letters. Fine for most copy; check pairs like "To" or "AV"
// at hero sizes.

export type LeanSpring = { stiffness: number; damping: number };

export type LeanTextProps = {
  text: string;
  /** How far the cursor reaches, in multiples of the font size. */
  reach?: number;
  /** Peak lean in degrees (hit halfway into the reach). */
  lean?: number;
  /** Peak lift, in multiples of the font size (hit at the letter's centre). */
  lift?: number;
  /** Spring for the lean. Lower damping wobbles more on release. */
  spring?: LeanSpring;
  as?: ElementType;
  className?: string;
};

// Display text (48px and up).
export const LEAN_DEFAULTS = {
  reach: 1.8,
  lean: 8.5,
  lift: 0.14,
  spring: { stiffness: 260, damping: 9 },
} as const;

// UI text (14px and down). Past ~10° the letters crowd Galeria's narrow word
// space and read as jumbled, so small text gets more reach and lift instead.
export const LEAN_SMALL = { reach: 2.2, lean: 9, lift: 0.18 } as const;

// Sizes in between blend the two.
function autoLean(em: number) {
  const t = Math.min(1, Math.max(0, (em - 14) / (48 - 14)));
  const mix = (a: number, b: number) => a + (b - a) * t;
  return {
    reach: mix(LEAN_SMALL.reach, LEAN_DEFAULTS.reach),
    lean: mix(LEAN_SMALL.lean, LEAN_DEFAULTS.lean),
    lift: mix(LEAN_SMALL.lift, LEAN_DEFAULTS.lift),
  };
}

const FAR = -1e5;
// Each level of the split re-inherits the link's text-decoration, so an
// underline (and its colour/thickness, hover changes included) reaches the
// letters.
const DECO: CSSProperties = { textDecoration: 'inherit' };

function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setFine(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return fine;
}

/** Leans its children when they're plain text; renders anything else as-is. */
export function LeanLabel({ children, ...props }: Omit<LeanTextProps, 'text'> & { children?: ReactNode }) {
  const text =
    typeof children === 'string' || typeof children === 'number'
      ? String(children)
      : Array.isArray(children) && children.every((c) => typeof c === 'string' || typeof c === 'number')
        ? children.join('')
        : null;
  return text === null ? <>{children}</> : <LeanText text={text} {...props} />;
}

export function LeanText({ text, reach, lean, lift, spring = LEAN_DEFAULTS.spring, as: Tag = 'span', className }: LeanTextProps) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const live = fine && !reduce;

  // Cursor position relative to this element. FAR parks it out of reach.
  const px = useMotionValue(FAR);
  const py = useMotionValue(FAR);
  // Font size everything scales by, and a tick that tells the letters to
  // remeasure. The root is inline, which a ResizeObserver can't watch, so it
  // watches the containing block instead.
  const [em, setEm] = useState(0);
  const [tick, setTick] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !live) return;
    const measure = () => {
      setEm(parseFloat(getComputedStyle(el).fontSize) || 16);
      setTick((t) => t + 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (el.parentElement) ro.observe(el.parentElement);
    window.addEventListener('resize', measure);
    void document.fonts?.ready.then(measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [live]);

  const auto = autoLean(em);
  const R = (reach ?? auto.reach) * em;
  const L = lean ?? auto.lean;
  const H = (lift ?? auto.lift) * em;

  // A window listener rather than hover on the element, so letters react
  // before the cursor reaches them. Outside the reach box it parks the cursor
  // and does no further work.
  useEffect(() => {
    if (!live) return;
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (!el || e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const inside = x > -R && y > -R && x < r.width + R && y < r.height + R;
      px.set(inside ? x : FAR);
      py.set(inside ? y : FAR);
    };
    const park = () => {
      px.set(FAR);
      py.set(FAR);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', park);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', park);
      park();
    };
  }, [live, R, px, py]);

  // Words and the whitespace between them. Whitespace stays plain text, so
  // lines can break there and leading/trailing spaces (a link mid-sentence)
  // survive.
  const tokens = useMemo(() => {
    let i = 0;
    return text.split(/(\s+)/).filter(Boolean).map((t) =>
      /^\s+$/.test(t) ? t : Array.from(t).map((ch) => ({ ch, i: i++ })),
    );
  }, [text]);

  return (
    <Tag ref={ref} className={className} style={{ position: 'relative', ...DECO }}>
      {/* select-none: copying the link copies the visible letters once, not twice. */}
      <span className="sr-only" style={{ userSelect: 'none' }}>
        {text}
      </span>
      <span aria-hidden style={DECO}>
        {tokens.map((t, ti) =>
          typeof t === 'string' ? (
            <Fragment key={ti}>{t}</Fragment>
          ) : (
            <span key={ti} style={{ display: 'inline-block', whiteSpace: 'nowrap', ...DECO }}>
              {t.map((g) =>
                live ? (
                  <LeanGlyph
                    key={`${g.i}-${spring.stiffness}-${spring.damping}`}
                    ch={g.ch}
                    root={ref}
                    tick={tick}
                    px={px}
                    py={py}
                    reach={R}
                    lean={L}
                    lift={H}
                    spring={spring}
                  />
                ) : (
                  <span key={g.i} style={{ display: 'inline-block', ...DECO }}>
                    {g.ch}
                  </span>
                ),
              )}
            </span>
          ),
        )}
      </span>
    </Tag>
  );
}

function LeanGlyph({
  ch,
  root,
  tick,
  px,
  py,
  reach,
  lean,
  lift,
  spring,
}: {
  ch: string;
  root: RefObject<HTMLElement | null>;
  tick: number;
  px: MotionValue<number>;
  py: MotionValue<number>;
  reach: number;
  lean: number;
  lift: number;
  spring: LeanSpring;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const centre = useRef({ x: 0, y: 0 });

  // Centre relative to the LeanText root's box, which is also what the cursor
  // is measured against, so a transformed ancestor (a fade-up, a scroll
  // reveal) cancels out. Measured on mount and whenever the root says the
  // layout changed, when the letters are normally at rest.
  useLayoutEffect(() => {
    const el = ref.current;
    const r = root.current;
    if (!el || !r) return;
    const g = el.getBoundingClientRect();
    const o = r.getBoundingClientRect();
    centre.current = { x: g.left + g.width / 2 - o.left, y: g.top + g.height * 0.55 - o.top };
  }, [root, tick]);

  // f: 1 at the letter, 0 at the edge of reach. The lean is (dx/reach)·f,
  // which peaks at a quarter halfway in, hence the ×4 to make `lean` the peak.
  // The transforms read params through a ref: they're set up once, and
  // reach/lift change with the font size.
  const params = useRef({ reach, lean, lift });
  params.current = { reach, lean, lift };
  const pull = () => {
    const { reach: R } = params.current;
    const dx = px.get() - centre.current.x;
    const dy = py.get() - centre.current.y;
    return { dx, R, f: R > 0 ? Math.max(0, 1 - Math.hypot(dx, dy) / R) : 0 };
  };
  const rotateRaw = useTransform(() => {
    const { dx, R, f } = pull();
    return R > 0 ? (-dx / R) * f * 4 * params.current.lean : 0;
  });
  const yRaw = useTransform(() => -(pull().f ** 2) * params.current.lift);
  // Spring config is read at mount; LeanText remounts glyphs when it changes.
  const rotate = useSpring(rotateRaw, spring);
  // The lift settles a little calmer than the lean, so letters bob rather than bounce.
  const y = useSpring(yRaw, { stiffness: spring.stiffness, damping: spring.damping * 1.35 });

  return (
    <motion.span ref={ref} style={{ display: 'inline-block', rotate, y, originY: 1, ...DECO }}>
      {ch}
    </motion.span>
  );
}

/* ---------------------------------------------------------------------------
   LeanSwapText: a label that swaps to a second label while its link or button
   is hovered or focused (the nav's "Joy Sengupta" → "About Me"), with a quick
   crossfade, and leans like LeanText. Listens on the nearest <a>/<button>, so
   the whole hit area triggers it, padding included. The width of the longer
   label is held by an invisible copy so neighbours never shift. */

export function LeanSwapText({
  label,
  hoverLabel,
  align = 'center',
  className,
  style,
  ...lean
}: Omit<LeanTextProps, 'text' | 'as' | 'className'> & {
  label: string;
  hoverLabel: string;
  align?: 'start' | 'center';
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    const host = el?.closest<HTMLElement>('a, button') ?? el;
    if (!host) return;
    const on = () => setActive(true);
    const off = () => setActive(false);
    host.addEventListener('pointerenter', on);
    host.addEventListener('pointerleave', off);
    host.addEventListener('focus', on);
    host.addEventListener('blur', off);
    return () => {
      host.removeEventListener('pointerenter', on);
      host.removeEventListener('pointerleave', off);
      host.removeEventListener('focus', on);
      host.removeEventListener('blur', off);
    };
  }, []);

  const widest = hoverLabel.length > label.length ? hoverLabel : label;
  const layer = `absolute inset-0 flex items-center whitespace-pre ${align === 'center' ? 'justify-center' : 'justify-start'}`;
  // Outgoing label drifts up as it fades, incoming rises from below: reads as
  // one label turning over rather than two overlapping.
  const fade = (shown: boolean, from: string) =>
    reduce
      ? { opacity: shown ? 1 : 0 }
      : { opacity: shown ? 1 : 0, y: shown ? '0em' : from };
  const transition = { duration: reduce ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <span ref={ref} className={['relative inline-block', className].filter(Boolean).join(' ')} style={style}>
      <span className="sr-only">{active ? hoverLabel : label}</span>
      <span aria-hidden className="invisible whitespace-pre">
        {widest}
      </span>
      <motion.span aria-hidden className={layer} initial={false} animate={fade(!active, '-0.35em')} transition={transition}>
        <LeanText text={label} {...lean} />
      </motion.span>
      <motion.span aria-hidden className={layer} initial={false} animate={fade(active, '0.35em')} transition={transition}>
        <LeanText text={hoverLabel} {...lean} />
      </motion.span>
    </span>
  );
}
