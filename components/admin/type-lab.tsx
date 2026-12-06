'use client';

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  stagger,
  useAnimate,
  useReducedMotion,
  type Transition,
} from 'motion/react';
import { useDialKit } from 'dialkit';
import { BRAND, BRAND_ORDER } from '@/lib/brand';
import { Button, Input, InputLabel } from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';
import { LEAN_DEFAULTS, LeanText } from '@/components/lean-text';

// The alternatives to text scramble. Scramble reads as a machine decoding;
// these lean on the three things that read as joy instead: physics (springs
// that overshoot and settle), response (text that notices the cursor) and
// surprise. Each specimen sits on the public site's canvas in Galeria, so it's
// judged as it would ship.

type Feel = { bounce: number; duration: number; stagger: number; size: number };

const DEFAULT_TEXT = 'Folio of joy';

const spring = (feel: Feel, extra?: Partial<Transition>): Transition => ({
  type: 'spring',
  visualDuration: feel.duration,
  bounce: feel.bounce,
  ...extra,
});

// Brand colour for the n-th item, in the site's fixed cycling order.
const brandAt = (i: number) => BRAND[BRAND_ORDER[i % BRAND_ORDER.length]];
// Ink that reads on a brand fill: dark on yellow, light on the rest.
const inkOn = (i: number) =>
  BRAND_ORDER[i % BRAND_ORDER.length] === 'yellow' ? 'var(--background)' : 'var(--foreground)';

/* ---------------------------------------------------------------------------
   Splitting. Words stay unbreakable inline-blocks so lines wrap between words,
   never mid-word; each glyph is its own inline-block so it can transform. The
   visible glyphs are aria-hidden and the whole string is read once. */

type Glyph = { ch: string; i: number };

function splitWords(text: string): Glyph[][] {
  let i = 0;
  return text
    .split(' ')
    .filter(Boolean)
    .map((w) => Array.from(w).map((ch) => ({ ch, i: i++ })));
}

function Split({
  text,
  glyph,
  word,
}: {
  text: string;
  glyph: (g: Glyph, wordIndex: number) => ReactNode;
  word?: (children: ReactNode, glyphs: Glyph[], wordIndex: number) => ReactNode;
}) {
  const words = useMemo(() => splitWords(text), [text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, wi) => {
          const inner = w.map((g) => <Fragment key={g.i}>{glyph(g, wi)}</Fragment>);
          return (
            <Fragment key={wi}>
              {wi > 0 && ' '}
              {word ? word(inner, w, wi) : <span className="inline-block whitespace-nowrap">{inner}</span>}
            </Fragment>
          );
        })}
      </span>
    </>
  );
}

/* ---------------------------------------------------------------------------
   The lab */

export function TypeLab() {
  const [text, setText] = useState(DEFAULT_TEXT);
  const [replayAll, setReplayAll] = useState(0);
  const gravity = useRef<GravityControls | null>(null);

  const feel = useDialKit('Type · feel', {
    bounce: [0.45, 0, 0.9, 0.01],
    duration: [0.5, 0.15, 1.5, 0.01],
    stagger: [0.035, 0, 0.12, 0.005],
    size: [72, 24, 160, 1],
  }) as unknown as Feel;

  const lean = useDialKit('Type · lean', {
    reach: [LEAN_DEFAULTS.reach, 0.5, 5, 0.05],
    lean: [LEAN_DEFAULTS.lean, 0, 30, 0.5],
    lift: [LEAN_DEFAULTS.lift, 0, 0.5, 0.01],
    stiffness: [LEAN_DEFAULTS.spring.stiffness, 40, 800, 10],
    damping: [LEAN_DEFAULTS.spring.damping, 2, 40, 0.5],
  }) as unknown as LeanDials;

  const sample = text.trim() || DEFAULT_TEXT;

  return (
    <LabShell>
      <div className="mx-auto max-w-6xl">
        <header className="lab-stack-xs">
          <p className="lab-meta">Local only · not reachable in production</p>
          <h1 className="lab-title">Type lab</h1>
          <p className="lab-copy">
            Text animations other than scramble, on the site&rsquo;s own canvas. The springs
            follow the <em>Type · feel</em> dials (top right). Reduced motion shows plain text.
          </p>
        </header>

        <div className="lab-row" style={{ marginTop: 'var(--space-m)', alignItems: 'flex-end' }}>
          <div className="lab-stack-xxs" style={{ flex: '1 1 18rem', maxWidth: '28rem' }}>
            <InputLabel htmlFor="type-lab-text">Sample text</InputLabel>
            <Input id="type-lab-text" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <Button variant="secondary" onClick={() => setReplayAll((n) => n + 1)}>
            Replay all
          </Button>
        </div>

        <div
          className="grid gap-x-[var(--space-l)] gap-y-[var(--space-xl)] lg:grid-cols-2"
          style={{ marginTop: 'var(--space-xl)' }}
        >
          <Specimen n={1} title="Spring pop" meta="On enter · headings" replayAll={replayAll} text={sample} feel={feel}>
            <SpringPop text={sample} feel={feel} />
          </Specimen>

          <Specimen n={2} title="Jelly wave" meta="Hover · links, buttons" replayAll={replayAll} text={sample} feel={feel}>
            <JellyWave text={sample} feel={feel} />
          </Specimen>

          <Specimen n={3} title="Slot roll" meta="Loop · replaces scramble-swap" replayAll={replayAll} text={sample} feel={feel}>
            <SlotRoll feel={feel} />
          </Specimen>

          <Specimen
            n={4}
            title="Gravity drop"
            meta="Drag and throw · 404, footer"
            replayAll={replayAll}
            text={sample}
            feel={feel}
            stageStyle={{ minHeight: '20rem', alignItems: 'flex-start' }}
            actions={
              <>
                <Button variant="outline" onClick={() => gravity.current?.drop()}>
                  Drop
                </Button>
                <Button variant="outline" onClick={() => gravity.current?.gather()}>
                  Gather
                </Button>
              </>
            }
          >
            <GravityDrop text={sample} size={feel.size} controls={gravity} />
          </Specimen>

          <Specimen n={5} title="Rubber band" meta="Hover each letter" replayAll={replayAll} text={sample} feel={feel}>
            <RubberBand text={sample} />
          </Specimen>

          <Specimen
            n={6}
            title="Magnetic lean"
            meta="Cursor nearby · <LeanText>"
            replayAll={replayAll}
            text={sample}
            feel={feel}
            actions={
              <Button variant="outline" onClick={() => void navigator.clipboard?.writeText(leanProps(lean))}>
                Copy props
              </Button>
            }
          >
            <LeanText
              text={sample}
              reach={lean.reach}
              lean={lean.lean}
              lift={lean.lift}
              spring={{ stiffness: lean.stiffness, damping: lean.damping }}
            />
          </Specimen>

          <Specimen n={7} title="Balloon" meta="Hover a word" replayAll={replayAll} text={sample} feel={feel}>
            <Balloon text={sample} />
          </Specimen>

          <Specimen n={8} title="Human typewriter" meta="Loop · fixed script" replayAll={replayAll} text={sample} feel={feel}>
            <HumanTypewriter />
          </Specimen>

          <Specimen n={9} title="Marker swipe" meta="On enter · key words" replayAll={replayAll} text={sample} feel={feel}>
            <MarkerSwipe />
          </Specimen>

          <Specimen n={10} title="Sticker slap" meta="On enter · tags, labels" replayAll={replayAll} text={sample} feel={feel}>
            <StickerSlap text={sample} feel={feel} />
          </Specimen>

          <Specimen
            n={11}
            title="Glyph swap"
            meta="Loop or hover · the last “o” becomes a sun"
            replayAll={replayAll}
            text={sample}
            feel={feel}
          >
            <GlyphSwap text={sample} />
          </Specimen>
        </div>
      </div>
    </LabShell>
  );
}

/* ---------------------------------------------------------------------------
   Specimen frame. Replay remounts the stage contents, which restarts every
   entrance and loop from frame zero. */

function Specimen({
  n,
  title,
  meta,
  text,
  feel,
  replayAll,
  actions,
  stageStyle,
  children,
}: {
  n: number;
  title: string;
  meta: string;
  text: string;
  feel: Feel;
  replayAll: number;
  actions?: ReactNode;
  stageStyle?: React.CSSProperties;
  children: ReactNode;
}) {
  const [replay, setReplay] = useState(0);
  const reduce = useReducedMotion();

  return (
    <section className="lab-stack-s">
      <div className="lab-row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="lab-stack-xxs">
          <h2 className="lab-heading">
            {n} · {title}
          </h2>
          <p className="lab-meta">{meta}</p>
        </div>
        <div className="lab-row">
          {actions}
          <Button variant="outline" onClick={() => setReplay((r) => r + 1)}>
            Replay
          </Button>
        </div>
      </div>
      <div className="lab-well">
        <div className="type-stage" style={{ fontSize: feel.size, ...stageStyle }}>
          {reduce ? <span>{text}</span> : <Fragment key={`${replayAll}-${replay}`}>{children}</Fragment>}
        </div>
      </div>
    </section>
  );
}

/* 1 · Spring pop ------------------------------------------------------------
   Each glyph rises from the baseline squashed wide, overshoots tall, settles. */

function SpringPop({ text, feel }: { text: string; feel: Feel }) {
  return (
    <span>
      <Split
        text={text}
        glyph={(g) => (
          <motion.span
            className="inline-block"
            style={{ originY: 1 }}
            initial={{ y: '0.6em', scaleX: 1.35, scaleY: 0.35, opacity: 0 }}
            animate={{ y: 0, scaleX: 1, scaleY: 1, opacity: 1 }}
            transition={spring(feel, {
              delay: 0.15 + g.i * feel.stagger,
              opacity: { duration: 0.12, delay: 0.15 + g.i * feel.stagger },
            })}
          >
            {g.ch}
          </motion.span>
        )}
      />
    </span>
  );
}

/* 2 · Jelly wave ------------------------------------------------------------
   A ripple runs through the word on hover: each glyph hops and squashes on
   landing. Plays once on mount so it's visible without hovering. */

function JellyWave({ text, feel }: { text: string; feel: Feel }) {
  const [scope, run] = useAnimate<HTMLSpanElement>();
  const busy = useRef(false);

  const wave = () => {
    if (busy.current || !scope.current) return;
    busy.current = true;
    void run(
      '[data-g]',
      { y: [0, '-0.28em', 0, 0], scaleY: [1, 1.12, 0.82, 1], scaleX: [1, 0.92, 1.12, 1] },
      { duration: 0.62, times: [0, 0.4, 0.7, 1], ease: 'easeOut', delay: stagger(Math.max(feel.stagger, 0.02) * 1.3) },
    ).then(() => {
      busy.current = false;
    });
  };

  useEffect(() => {
    const t = window.setTimeout(wave, 350);
    return () => window.clearTimeout(t);
    // Mount-only: replay remounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span ref={scope} onPointerEnter={wave} className="cursor-default">
      <Split
        text={text}
        glyph={(g) => (
          <span data-g className="inline-block" style={{ transformOrigin: '50% 100%' }}>
            {g.ch}
          </span>
        )}
      />
    </span>
  );
}

/* 3 · Slot roll -------------------------------------------------------------
   The word cycles like a slot reel: the old word rolls up and out glyph by
   glyph while the new one rolls in and lands with a bounce. Both words share a
   grid cell, so nothing jumps while they overlap. */

const ROLL_WORDS = ['warm', 'alive', 'right', 'joyful', 'yours'];

function SlotRoll({ feel }: { feel: Feel }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setIndex((i) => (i + 1) % ROLL_WORDS.length), 1900);
    return () => window.clearInterval(id);
  }, []);

  const word = ROLL_WORDS[index];

  return (
    <span>
      <span className="sr-only">Things that feel {word}</span>
      <span aria-hidden>
        Things that feel{' '}
        <span className="inline-grid align-bottom">
          <AnimatePresence initial={false}>
            <motion.span
              key={word}
              className="inline-block whitespace-nowrap"
              style={{ gridArea: '1 / 1', color: brandAt(index), justifySelf: 'start' }}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {Array.from(word).map((ch, i) => (
                // Each glyph clips inside its own box, so it rolls out of view
                // without a wrapper cropping the neighbouring word.
                <span key={i} className="inline-block overflow-hidden" style={{ paddingBottom: '0.12em', marginBottom: '-0.12em' }}>
                  <motion.span
                    className="inline-block"
                    custom={i}
                    variants={{
                      enter: { y: '110%' },
                      center: (n: number) => ({ y: 0, transition: spring(feel, { delay: n * feel.stagger * 1.4 }) }),
                      exit: (n: number) => ({
                        y: '-110%',
                        transition: { duration: 0.28, ease: [0.5, 0, 0.75, 0], delay: n * feel.stagger },
                      }),
                    }}
                  >
                    {ch}
                  </motion.span>
                </span>
              ))}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
    </span>
  );
}

/* 4 · Gravity drop ----------------------------------------------------------
   A tiny hand-rolled sim: gravity, floor bounce, wall bounce, friction, and
   drag-and-throw. Glyphs stay in normal flow; the sim only writes a transform
   offset from each glyph's typeset home, so "Gather" is a spring back to zero.
   Grabbing a single glyph knocks just that one loose. */

type GravityControls = { drop: () => void; gather: () => void };

type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  hx: number;
  hy: number;
  w: number;
  h: number;
  mode: 'home' | 'free' | 'drag';
  gx: number;
  gy: number;
  lastT: number;
};

const G = 2600;

function GravityDrop({
  text,
  size,
  controls,
}: {
  text: string;
  size: number;
  controls: RefObject<GravityControls | null>;
}) {
  const stageRef = useRef<HTMLSpanElement>(null);
  const els = useRef<(HTMLSpanElement | null)[]>([]);
  const bodies = useRef<Body[]>([]);

  // Typeset homes. offsetLeft/Top ignore transforms, so this is safe to rerun
  // mid-flight; positions are kept and only the homes move.
  useLayoutEffect(() => {
    const measure = () => {
      bodies.current = els.current.map((el, i) => {
        const prev = bodies.current[i];
        const base = {
          hx: el?.offsetLeft ?? 0,
          hy: el?.offsetTop ?? 0,
          w: el?.offsetWidth ?? 0,
          h: el?.offsetHeight ?? 0,
        };
        return prev
          ? { ...prev, ...base }
          : { x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, mode: 'home', gx: 0, gy: 0, lastT: 0, ...base };
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current?.parentElement) ro.observe(stageRef.current.parentElement);
    return () => ro.disconnect();
  }, [text, size]);

  useEffect(() => {
    controls.current = {
      drop: () =>
        bodies.current.forEach((b) => {
          if (b.mode === 'drag') return;
          b.mode = 'free';
          b.vx = (Math.random() - 0.5) * 260;
          b.vy = -Math.random() * 320;
          b.vr = (Math.random() - 0.5) * 420;
        }),
      gather: () =>
        bodies.current.forEach((b) => {
          if (b.mode !== 'drag') b.mode = 'home';
        }),
    };
    const t = window.setTimeout(() => controls.current?.drop(), 700);
    return () => {
      window.clearTimeout(t);
      controls.current = null;
    };
  }, [controls]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const area = stageRef.current?.parentElement;
      const W = area?.clientWidth ?? 0;
      const H = area?.clientHeight ?? 0;

      bodies.current.forEach((b, i) => {
        const el = els.current[i];
        if (!el) return;

        if (b.mode === 'free') {
          b.vy += G * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.r += b.vr * dt;

          // A little above the stage edge so descenders don't kiss the frame.
          const floor = H - 12 - b.h - b.hy;
          if (b.y >= floor) {
            b.y = floor;
            if (b.vy > 0) b.vy = Math.abs(b.vy) < 90 ? 0 : -b.vy * 0.42;
            // Resting: floor friction, and the glyph rocks back upright.
            b.vx *= Math.pow(0.03, dt);
            b.vr *= Math.pow(0.02, dt);
            b.r += (0 - b.r) * Math.min(1, 9 * dt);
          }
          if (b.hx + b.x < 0) {
            b.x = -b.hx;
            b.vx = Math.abs(b.vx) * 0.55;
          }
          if (b.hx + b.x + b.w > W) {
            b.x = W - b.w - b.hx;
            b.vx = -Math.abs(b.vx) * 0.55;
          }
          if (b.hy + b.y < 0) {
            b.y = -b.hy;
            b.vy = Math.abs(b.vy) * 0.3;
          }
        } else if (b.mode === 'home') {
          // Underdamped spring to the typeset home: a little overshoot on arrival.
          const k = 140;
          const c = 2 * Math.sqrt(k) * 0.42;
          b.vx += (-k * b.x - c * b.vx) * dt;
          b.vy += (-k * b.y - c * b.vy) * dt;
          b.vr += (-k * b.r - c * b.vr) * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.r += b.vr * dt;
        }

      });

      // Glyph-on-glyph collisions: axis-aligned boxes, a little inset because
      // glyph boxes carry side bearings. Separate along the shallower overlap;
      // a glyph being dragged is immovable and shoves the others. A few passes
      // let a pile settle into a stack instead of sinking into itself.
      const list = bodies.current;
      for (let pass = 0; pass < 3; pass++) {
        for (let a = 0; a < list.length; a++) {
          for (let c = a + 1; c < list.length; c++) {
            const A = list[a];
            const B = list[c];
            if (A.mode === 'home' || B.mode === 'home') continue;
            const ia = A.w * 0.12;
            const ib = B.w * 0.12;
            const ox =
              Math.min(A.hx + A.x + A.w - ia, B.hx + B.x + B.w - ib) - Math.max(A.hx + A.x + ia, B.hx + B.x + ib);
            const oy = Math.min(A.hy + A.y + A.h, B.hy + B.y + B.h) - Math.max(A.hy + A.y, B.hy + B.y);
            if (ox <= 0 || oy <= 0) continue;
            const wa = A.mode === 'drag' ? 0 : B.mode === 'drag' ? 1 : 0.5;
            const wb = 1 - wa;
            if (ox < oy) {
              const s = A.hx + A.x < B.hx + B.x ? -1 : 1;
              A.x += s * ox * wa;
              B.x -= s * ox * wb;
              const v = (A.vx + B.vx) / 2;
              if (A.mode !== 'drag') A.vx = v;
              if (B.mode !== 'drag') B.vx = v;
            } else {
              const s = A.hy + A.y < B.hy + B.y ? -1 : 1;
              A.y += s * oy * wa;
              B.y -= s * oy * wb;
              // The upper glyph rests on the lower one: kill its fall.
              const top = s < 0 ? A : B;
              if (top.mode === 'free' && top.vy > 0) {
                top.vy = 0;
                top.vx *= Math.pow(0.05, dt);
                top.r += (0 - top.r) * Math.min(1, 6 * dt);
              }
            }
          }
        }
      }

      list.forEach((b, i) => {
        const el = els.current[i];
        if (el) el.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${b.r}deg)`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const local = (e: React.PointerEvent) => {
    const rect = stageRef.current!.parentElement!.getBoundingClientRect();
    return { px: e.clientX - rect.left, py: e.clientY - rect.top };
  };

  const onDown = (i: number) => (e: React.PointerEvent<HTMLSpanElement>) => {
    const b = bodies.current[i];
    if (!b) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { px, py } = local(e);
    b.mode = 'drag';
    b.gx = px - b.x;
    b.gy = py - b.y;
    b.vx = b.vy = 0;
    b.lastT = e.timeStamp;
  };

  const onMove = (i: number) => (e: React.PointerEvent<HTMLSpanElement>) => {
    const b = bodies.current[i];
    if (!b || b.mode !== 'drag') return;
    const { px, py } = local(e);
    const nx = px - b.gx;
    const ny = py - b.gy;
    const dt = Math.max((e.timeStamp - b.lastT) / 1000, 1 / 240);
    // Smoothed velocity, so the throw follows the last few moves, not one jitter.
    b.vx = b.vx * 0.6 + ((nx - b.x) / dt) * 0.4;
    b.vy = b.vy * 0.6 + ((ny - b.y) / dt) * 0.4;
    b.x = nx;
    b.y = ny;
    b.r = Math.max(-28, Math.min(28, b.vx * 0.025));
    b.lastT = e.timeStamp;
  };

  const onUp = (i: number) => () => {
    const b = bodies.current[i];
    if (!b || b.mode !== 'drag') return;
    b.mode = 'free';
    b.vr = b.vx * 0.15;
  };

  return (
    <span ref={stageRef}>
      <Split
        text={text}
        glyph={(g) => (
          <span
            ref={(el) => {
              els.current[g.i] = el;
            }}
            className="inline-block cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none', willChange: 'transform' }}
            onPointerDown={onDown(g.i)}
            onPointerMove={onMove(g.i)}
            onPointerUp={onUp(g.i)}
            onPointerCancel={onUp(g.i)}
          >
            {g.ch}
          </span>
        )}
      />
    </span>
  );
}

/* 5 · Rubber band -----------------------------------------------------------
   The classic squash-and-stretch wobble, per glyph, on pointer enter. A glyph
   mid-wobble ignores new hovers so a fast sweep doesn't restart it. */

const RUBBER = {
  scaleX: [1, 1.32, 0.76, 1.14, 0.94, 1.04, 1],
  scaleY: [1, 0.74, 1.24, 0.86, 1.05, 0.97, 1],
};

function RubberBand({ text }: { text: string }) {
  const band = (el: HTMLElement) => {
    if (el.dataset.busy) return;
    el.dataset.busy = '1';
    void animate(el, RUBBER, { duration: 0.85, ease: 'easeOut' }).then(() => {
      delete el.dataset.busy;
    });
  };

  return (
    <span>
      <Split
        text={text}
        glyph={(g) => (
          <span
            className="inline-block"
            style={{ transformOrigin: '50% 90%' }}
            onPointerEnter={(e) => band(e.currentTarget)}
          >
            {g.ch}
          </span>
        )}
      />
    </span>
  );
}

/* 6 · Magnetic lean ---------------------------------------------------------
   The shipping component, components/lean-text.tsx, driven by the "Type ·
   lean" dials. "Copy props" puts the tuned values on the clipboard as JSX. */

type LeanDials = { reach: number; lean: number; lift: number; stiffness: number; damping: number };

const leanProps = (d: LeanDials) =>
  `reach={${d.reach}} lean={${d.lean}} lift={${d.lift}} spring={{ stiffness: ${d.stiffness}, damping: ${d.damping} }}`;

/* 7 · Balloon ---------------------------------------------------------------
   Hover a word and it puffs up from the middle out, taking a brand colour;
   leave and it deflates with a wobble. */

function Balloon({ text }: { text: string }) {
  return (
    <span>
      <Split
        text={text}
        glyph={(g) => <>{g.ch}</>}
        word={(_, glyphs, wi) => <BalloonWord key={wi} glyphs={glyphs} colour={brandAt(wi)} />}
      />
    </span>
  );
}

function BalloonWord({ glyphs, colour }: { glyphs: Glyph[]; colour: string }) {
  const [on, setOn] = useState(false);
  const mid = (glyphs.length - 1) / 2;
  return (
    <span
      className="inline-block cursor-default whitespace-nowrap"
      onPointerEnter={() => setOn(true)}
      onPointerLeave={() => setOn(false)}
      style={{ color: on ? colour : undefined, transition: 'color 220ms ease-out' }}
    >
      {glyphs.map((g, k) => (
        <motion.span
          key={g.i}
          className="inline-block"
          style={{ originY: 0.7 }}
          animate={on ? { scale: 1.26, y: '-0.07em' } : { scale: 1, y: 0 }}
          transition={{
            type: 'spring',
            visualDuration: on ? 0.32 : 0.55,
            bounce: on ? 0.35 : 0.7,
            delay: Math.abs(k - mid) * 0.028,
          }}
        >
          {g.ch}
        </motion.span>
      ))}
    </span>
  );
}

/* 8 · Human typewriter ------------------------------------------------------
   Uneven keystrokes, a hesitation now and then, and a change of mind: types
   "nice", thinks better of it, deletes, types "joyful.". The caret hops on
   every keystroke and only blinks when idle. */

type Step = { type?: string; del?: number; pause?: number; clear?: boolean };

const SCRIPT: Step[] = [
  { pause: 500 },
  { type: 'I make things ' },
  { type: 'nice' },
  { pause: 700 },
  { del: 4 },
  { pause: 280 },
  { type: 'joyful.' },
  { pause: 2800 },
  { clear: true },
  { pause: 600 },
];
const LEAD = 'I make things ';

function HumanTypewriter() {
  const [shown, setShown] = useState('');
  const [idle, setIdle] = useState(true);

  useEffect(() => {
    let alive = true;
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    const keystroke = (ch: string) =>
      45 + Math.random() * 90 + (ch === ' ' ? 90 : 0) + (Math.random() < 0.08 ? 260 : 0);

    void (async () => {
      let s = '';
      while (alive) {
        for (const step of SCRIPT) {
          if (!alive) return;
          if (step.pause) {
            setIdle(true);
            await wait(step.pause);
          }
          setIdle(false);
          for (const ch of step.type ?? '') {
            if (!alive) return;
            s += ch;
            setShown(s);
            await wait(keystroke(ch));
          }
          for (let k = 0; k < (step.del ?? 0); k++) {
            if (!alive) return;
            s = s.slice(0, -1);
            setShown(s);
            await wait(55 + Math.random() * 35);
          }
          while (step.clear && s.length) {
            if (!alive) return;
            s = s.slice(0, -1);
            setShown(s);
            await wait(22);
          }
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const lead = shown.slice(0, LEAD.length);
  const tail = shown.slice(LEAD.length);

  return (
    <span className="whitespace-pre-wrap text-left">
      <span className="sr-only">I make things joyful.</span>
      <span aria-hidden>
        {lead}
        <span style={{ color: tail.startsWith('j') ? BRAND.green : undefined }}>{tail}</span>
        {/* Keyed on length: every keystroke remounts the caret, which hops. */}
        <motion.span
          key={shown.length}
          className="inline-block align-baseline"
          initial={{ y: '-0.14em' }}
          animate={{ y: 0 }}
          transition={{ type: 'spring', visualDuration: 0.18, bounce: 0.6 }}
          style={{ marginLeft: '0.04em' }}
        >
          <motion.span
            className="inline-block"
            style={{ width: '0.07em', height: '0.82em', background: BRAND.green, verticalAlign: '-0.08em' }}
            animate={idle ? { opacity: [1, 1, 0, 0] } : { opacity: 1 }}
            transition={idle ? { duration: 1, repeat: Infinity, times: [0, 0.5, 0.55, 1] } : { duration: 0 }}
          />
        </motion.span>
      </span>
    </span>
  );
}

/* 9 · Marker swipe ----------------------------------------------------------
   A hand-drawn circle loops one word; a highlighter swipes under another and
   the ink flips dark as the marker passes. */

function MarkerSwipe() {
  return (
    <span style={{ fontSize: '0.72em' }}>
      Make it{' '}
      <span className="relative inline-block">
        useful
        <svg
          aria-hidden
          viewBox="0 0 100 40"
          preserveAspectRatio="none"
          className="pointer-events-none absolute"
          // viewBox roughly matches the word's aspect, so the stretched stroke
          // stays even. (No non-scaling-stroke: it breaks pathLength dashes.)
          style={{ left: '-0.22em', top: '-0.24em', width: 'calc(100% + 0.44em)', height: 'calc(100% + 0.42em)', overflow: 'visible' }}
        >
          <motion.path
            d="M 62 6 C 30 2, 4 10, 5 22 C 6 36, 70 40, 93 27 C 104 19, 88 3, 52 4 C 40 5, 30 7, 24 10"
            fill="none"
            stroke={BRAND.red}
            strokeWidth={2.4}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1], delay: 0.45 }}
          />
        </svg>
      </span>
      , then make it{' '}
      <span className="relative inline-block">
        <motion.span
          aria-hidden
          className="absolute"
          style={{
            // Down past the baseline so the j and y descenders, which flip to
            // dark ink, stay on yellow.
            inset: '0.1em -0.1em -0.16em -0.1em',
            background: BRAND.yellow,
            borderRadius: '0.12em 0.2em 0.1em 0.24em',
            originX: 0,
            skewX: -8,
          }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.5, ease: [0.3, 0.8, 0.4, 1], delay: 1.35 }}
        />
        <motion.span
          className="relative"
          initial={{ color: 'var(--foreground)' }}
          animate={{ color: 'var(--background)' }}
          transition={{ duration: 0.2, delay: 1.5 }}
        >
          joyful
        </motion.span>
      </span>
      <span style={{ marginLeft: '0.1em' }}>.</span>
    </span>
  );
}

/* 10 · Sticker slap ---------------------------------------------------------
   Each word arrives as a sticker: dropped from above at a tilt, landing with a
   spring while its shadow tightens as it meets the page. */

const TILTS = [-5, 3, -2, 6, -4, 2];

function StickerSlap({ text, feel }: { text: string; feel: Feel }) {
  const words = useMemo(() => text.split(' ').filter(Boolean), [text]);
  return (
    <span className="inline-flex flex-wrap justify-center" style={{ gap: '0.12em 0.18em' }}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          className="inline-block cursor-default"
          style={{
            background: brandAt(i),
            color: inkOn(i),
            padding: '0.02em 0.22em 0.08em',
            borderRadius: '0.2em',
          }}
          initial={{ scale: 1.9, rotate: TILTS[i % TILTS.length] * 4, y: '-0.4em', opacity: 0, boxShadow: '0 40px 40px rgba(0,0,0,0.0)' }}
          animate={{ scale: 1, rotate: TILTS[i % TILTS.length], y: 0, opacity: 1, boxShadow: '0 4px 0px rgba(0,0,0,0.35)' }}
          whileHover={{ scale: 1.06, rotate: 0, y: '-0.04em', boxShadow: '0 12px 18px rgba(0,0,0,0.3)' }}
          whileTap={{ scale: 0.96 }}
          transition={spring(feel, {
            delay: 0.2 + i * Math.max(feel.stagger, 0.02) * 3.5,
            opacity: { duration: 0.08, delay: 0.2 + i * Math.max(feel.stagger, 0.02) * 3.5 },
          })}
        >
          {w}
        </motion.span>
      ))}
    </span>
  );
}

/* 11 · Glyph swap -----------------------------------------------------------
   The signature option: the last "o" in the text spins out and a small smiling
   sun spins in, blinks, and turns back into the letter. Hover to swap now. */

function GlyphSwap({ text }: { text: string }) {
  const source = /o/i.test(text) ? text : 'joy';
  const target = Math.max(source.lastIndexOf('o'), source.lastIndexOf('O'));
  const [sun, setSun] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setSun((s) => !s), 2400);
    const first = window.setTimeout(() => setSun(true), 600);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, []);

  const swap: Transition = { type: 'spring', visualDuration: 0.45, bounce: 0.55 };

  return (
    <span>
      <span className="sr-only">{source}</span>
      <span aria-hidden>
        {source.slice(0, target)}
        <span
          className="inline-grid cursor-default"
          style={{ placeItems: 'center', verticalAlign: 'baseline' }}
          onPointerEnter={() => setSun((s) => !s)}
        >
          <motion.span
            className="inline-block"
            style={{ gridArea: '1 / 1' }}
            animate={sun ? { scale: 0, rotate: -120, opacity: 0 } : { scale: 1, rotate: 0, opacity: 1 }}
            transition={swap}
          >
            {source[target]}
          </motion.span>
          <motion.span
            className="inline-block"
            style={{ gridArea: '1 / 1', translateY: '0.13em' }}
            initial={false}
            animate={sun ? { scale: 1, rotate: 0, opacity: 1 } : { scale: 0, rotate: 140, opacity: 0 }}
            transition={swap}
          >
            <Sun />
          </motion.span>
        </span>
        {source.slice(target + 1)}
      </span>
    </span>
  );
}

function Sun() {
  const ink = '#151515';
  return (
    <svg viewBox="-50 -50 100 100" style={{ width: '0.8em', height: '0.8em', overflow: 'visible', display: 'block' }}>
      <motion.g animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}>
        {Array.from({ length: 10 }, (_, i) => (
          <line
            key={i}
            x1={0}
            y1={-35}
            x2={0}
            y2={-46}
            transform={`rotate(${i * 36})`}
            stroke={BRAND.yellow}
            strokeWidth={7}
            strokeLinecap="round"
          />
        ))}
      </motion.g>
      <circle r={28} fill={BRAND.yellow} />
      <motion.g
        animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
        transition={{ duration: 3.4, repeat: Infinity, times: [0, 0.88, 0.92, 0.96, 1] }}
      >
        <circle cx={-10} cy={-6} r={3.8} fill={ink} />
        <circle cx={10} cy={-6} r={3.8} fill={ink} />
      </motion.g>
      <path d="M -12 6 Q 0 19 12 6" stroke={ink} strokeWidth={4.5} fill="none" strokeLinecap="round" />
    </svg>
  );
}
