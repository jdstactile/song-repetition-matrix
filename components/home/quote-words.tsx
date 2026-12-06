'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, type TargetAndTransition, type Transition } from 'motion/react';
import { SiteLink } from '@/components/site-link';
import { LeanText } from '@/components/lean-text';
import { BRAND, BRAND_ORDER } from '@/lib/brand';
import { scrambleReveal } from '@/lib/scramble';

// The homepage quote's entrance. Scramble reads as a machine decoding; the
// rest arrive as something said (typed, read aloud) or something physical
// (swung, flipped, swiped), never as noise.
//
// Words animate, not letters: each word is one inline-block, which keeps the
// face's kerning inside it (MC Delorme's caps need it) and wraps and justifies
// exactly like plain text. The links render from the first frame (typing
// matches their letter boxes), so there's no layout shift when the intro ends.

export const QUOTE_INTROS = [
  'type',
  'swing',
  'block',
  'read',
  'flip',
  'rise',
  'pop',
  'drop',
  'blur',
  'scramble',
] as const;
export type QuoteIntro = (typeof QUOTE_INTROS)[number];
type WordIntro = Exclude<QuoteIntro, 'scramble' | 'type'>;

export type QuoteSegment = { t: string; href?: string };

// After the loader's reveal: its glitch-out takes ~0.85s, so the first words
// land as it clears rather than under it.
const DELAY = 0.45;

// How far into the quote the next thing (the swing's walk-in) is cued: a
// little under halfway, so the two overlap instead of queuing.
export const CUE = 0.45;

const BLOCK_DUR = 0.55;

const SETTLED: TargetAndTransition = {
  x: 0,
  y: 0,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  rotateX: 0,
  opacity: 1,
  filter: 'blur(0px)',
};

type Motion = {
  initial: (i: number) => TargetAndTransition;
  transition: (i: number, at: number) => Transition;
  /** Transform origin, 0–1 from the top. */
  originY?: number;
  /** Start times come from reading rhythm (pauses at punctuation), not an even stagger. */
  paced?: boolean;
  /** Stagger between words when not paced. */
  step?: number;
  /** Seconds from a word's start until it reads as arrived (not fully settled). */
  arrive: number;
};

// A fixed, irregular tilt per word, so it reads as thrown, not marched.
const TILTS = [-7, 5, -3, 8, -5, 3, -8, 6, -4, 7, -6, 4, -2];
const brandAt = (i: number) => BRAND[BRAND_ORDER[i % BRAND_ORDER.length]];

const INTROS: Record<WordIntro, Motion> = {
  // Each word drops in hanging from its top edge and swings to rest on a loose
  // pendulum spring, like the swing set in front of it.
  swing: {
    arrive: 0.6,
    initial: (i) => ({ rotate: (i % 2 ? 1 : -1) * (38 + (i % 3) * 8), y: '-0.15em', opacity: 0 }),
    originY: 0,
    step: 0.085,
    transition: (_, at) => ({
      type: 'spring',
      stiffness: 110,
      damping: 5.5,
      mass: 0.9,
      delay: at,
      opacity: { duration: 0.12, delay: at },
    }),
  },
  // A brand-colour block wipes across each word and wipes off the other side,
  // leaving the word behind. The bar is drawn in BlockBar; this just times the
  // text appearing as the bar covers it.
  block: {
    arrive: BLOCK_DUR,
    initial: () => ({ opacity: 0 }),
    step: 0.09,
    transition: (_, at) => ({ duration: 0, delay: at + BLOCK_DUR / 2 }),
  },
  // The whole quote sits there dim, then lights up word by word at a reading
  // pace, pausing at the commas and full stops.
  read: {
    arrive: 0.35,
    initial: () => ({ opacity: 0.13 }),
    paced: true,
    transition: (_, at) => ({ duration: 0.35, ease: 'easeOut', delay: at }),
  },
  // Split-flap: each word flips down into place, hinged at its top edge.
  flip: {
    arrive: 0.45,
    initial: () => ({ rotateX: -100, opacity: 0 }),
    originY: 0,
    step: 0.07,
    transition: (_, at) => ({
      type: 'spring',
      visualDuration: 0.6,
      bounce: 0.35,
      delay: at,
      opacity: { duration: 0.1, delay: at },
    }),
  },
  // Words float up out of a soft blur and settle with a touch of overshoot.
  rise: {
    arrive: 0.6,
    initial: () => ({ y: '0.45em', opacity: 0, filter: 'blur(10px)' }),
    step: 0.075,
    transition: (_, at) => ({
      type: 'spring',
      visualDuration: 0.75,
      bounce: 0.25,
      delay: at,
      opacity: { duration: 0.45, delay: at },
      filter: { duration: 0.55, delay: at },
    }),
  },
  // Squashed flat on the baseline, then stretch, overshoot and settle.
  pop: {
    arrive: 0.45,
    initial: () => ({ y: '0.3em', scaleX: 1.3, scaleY: 0.35, opacity: 0 }),
    originY: 1,
    step: 0.07,
    transition: (_, at) => ({
      type: 'spring',
      visualDuration: 0.55,
      bounce: 0.5,
      delay: at,
      opacity: { duration: 0.12, delay: at },
    }),
  },
  // Words fall in from above at a tilt and bounce upright.
  drop: {
    arrive: 0.5,
    initial: (i) => ({ y: '-0.9em', rotate: TILTS[i % TILTS.length], opacity: 0 }),
    step: 0.08,
    transition: (_, at) => ({
      type: 'spring',
      visualDuration: 0.6,
      bounce: 0.45,
      delay: at,
      opacity: { duration: 0.15, delay: at },
    }),
  },
  // The quiet one: a staggered focus pull, no movement.
  blur: {
    arrive: 0.7,
    initial: () => ({ opacity: 0, filter: 'blur(18px)' }),
    step: 0.09,
    transition: (_, at) => ({ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: at }),
  },
};


// Words are runs between spaces and can span segments ("service" + "."), so a
// link and its punctuation share one unbreakable box.
function toWords(segments: QuoteSegment[]): QuoteSegment[][] {
  const words: QuoteSegment[][] = [];
  let word: QuoteSegment[] = [];
  for (const s of segments) {
    for (const part of s.t.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (word.length) words.push(word);
        word = [];
      } else {
        word.push({ t: part, href: s.href });
      }
    }
  }
  if (word.length) words.push(word);
  return words;
}

const wordText = (w: QuoteSegment[]) => w.map((p) => p.t).join('');

// Start time per word at a speaking pace: longer words take longer, and a
// comma or full stop leaves a breath before the next word.
function readingTimes(words: QuoteSegment[][]) {
  let t = DELAY;
  return words.map((w) => {
    const at = t;
    const s = wordText(w);
    t += 0.07 + s.length * 0.018 + (/[.]$/.test(s) ? 0.38 : /[,]$/.test(s) ? 0.24 : 0);
    return at;
  });
}

function LinkPiece({ p }: { p: QuoteSegment }) {
  return (
    <SiteLink href={p.href!} className="text-[var(--q-link)] transition-colors hover:text-white">
      <LeanText text={p.t} />
    </SiteLink>
  );
}

function Pieces({ w }: { w: QuoteSegment[] }) {
  return w.map((p, j) => (p.href ? <LinkPiece key={j} p={p} /> : <Fragment key={j}>{p.t}</Fragment>));
}

export function QuoteWords({
  segments,
  intro,
  play,
  onCue,
}: {
  segments: QuoteSegment[];
  /** 'none' renders the settled quote (after scramble hands over). */
  intro: Exclude<QuoteIntro, 'scramble'> | 'none';
  /** Holds the words at their start pose until true (the loader's reveal). */
  play: boolean;
  /** Called CUE of the way through the intro, for what follows to start. */
  onCue?: () => void;
}) {
  const words = useMemo(() => toWords(segments), [segments]);
  const reduce = useReducedMotion();
  const still = reduce || intro === 'none';
  const typing = intro === 'type' && !still;

  const m = INTROS[intro === 'none' || intro === 'type' ? 'rise' : intro];
  const times = m.paced ? readingTimes(words) : words.map((_, i) => DELAY + i * (m.step ?? 0.075));
  const cueAt = still ? 0 : DELAY + (times[times.length - 1] + m.arrive - DELAY) * CUE;

  const cue = useRef(onCue);
  cue.current = onCue;
  useEffect(() => {
    if (!play || typing) return;
    const id = window.setTimeout(() => cue.current?.(), cueAt * 1000);
    return () => window.clearTimeout(id);
  }, [play, typing, cueAt]);

  if (typing) return <TypedQuote words={words} play={play} onCue={onCue} />;

  return words.map((w, i) =>
    intro === 'block' && !still ? (
      <Fragment key={i}>
        {i > 0 && ' '}
        <span className="relative inline-block whitespace-nowrap">
          <motion.span initial={{ opacity: 0 }} animate={play ? { opacity: 1 } : undefined} transition={m.transition(i, times[i])}>
            <Pieces w={w} />
          </motion.span>
          <BlockBar colour={brandAt(i)} at={times[i]} play={play} />
        </span>
      </Fragment>
    ) : (
      <Fragment key={i}>
        {i > 0 && ' '}
        <motion.span
          className="inline-block whitespace-nowrap"
          style={{ originY: m.originY ?? 0.5, transformPerspective: intro === 'flip' ? 700 : undefined }}
          initial={still ? false : m.initial(i)}
          animate={still || play ? SETTLED : undefined}
          transition={m.transition(i, times[i])}
        >
          <Pieces w={w} />
        </motion.span>
      </Fragment>
    ),
  );
}

// The block wipe's bar: covers the word (a hair wider), wipes on from the left
// and off to the right.
function BlockBar({ colour, at, play }: { colour: string; at: number; play: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute"
      style={{ inset: '0.02em -0.05em 0.04em', background: colour }}
      initial={{ clipPath: 'inset(0% 100% 0% 0%)' }}
      animate={play ? { clipPath: ['inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)', 'inset(0% 0% 0% 100%)'] } : undefined}
      transition={{ duration: BLOCK_DUR, times: [0, 0.5, 1], ease: [0.65, 0, 0.35, 1], delay: at }}
    />
  );
}

/* Typing ------------------------------------------------------------------
   Types the quote out with a human hand: uneven keystrokes, a beat after
   punctuation, the odd hesitation. Each word keeps the box it will settle in
   (link letters as inline-blocks, like LeanText's), so when typing ends and
   the live links take over, nothing moves. */

function keystroke(ch: string) {
  return (
    24 + Math.random() * 38 + (ch === ' ' ? 30 : 0) + (/[.,]/.test(ch) ? 230 : 0) + (Math.random() < 0.06 ? 170 : 0)
  );
}

function TypedQuote({ words, play, onCue }: { words: QuoteSegment[][]; play: boolean; onCue?: () => void }) {
  // Characters typed so far, spaces between words included.
  const total = useMemo(() => words.reduce((n, w) => n + wordText(w).length, 0) + words.length - 1, [words]);
  const [count, setCount] = useState(0);
  const [idle, setIdle] = useState(true);
  const full = useMemo(() => words.map(wordText).join(' '), [words]);
  const cue = useRef(onCue);
  cue.current = onCue;

  useEffect(() => {
    if (!play) return;
    const cueAt = Math.ceil(total * CUE);
    let n = 0;
    let id: number;
    const tick = () => {
      n += 1;
      setCount(n);
      setIdle(false);
      if (n === cueAt) cue.current?.();
      if (n >= total) {
        setIdle(true);
        return;
      }
      id = window.setTimeout(tick, keystroke(full[n - 1]));
    };
    id = window.setTimeout(tick, DELAY * 1000 + 150);
    return () => window.clearTimeout(id);
  }, [play, total, full]);

  if (count >= total) return <QuoteWords segments={words.flatMap((w, i) => (i ? [{ t: ' ' }, ...w] : w))} intro="none" play />;

  let offset = 0;
  const caret = <Caret key="caret" idle={idle} />;
  return (
    <>
      <span className="sr-only">{full}</span>
      <span aria-hidden>
        {words.map((w, i) => {
          const start = offset;
          offset += wordText(w).length + 1;
          let k = start;
          const parts: ReactNode[] = [];
          w.forEach((p, j) => {
            const from = k;
            k += p.t.length;
            const typed = Math.max(0, Math.min(p.t.length, count - from));
            if (p.href) {
              parts.push(
                <span key={j} className="text-[var(--q-link)]">
                  {Array.from(p.t).map((ch, c) => (
                    <Fragment key={c}>
                      <span className="inline-block" style={{ opacity: c < typed ? 1 : 0 }}>
                        {ch}
                      </span>
                      {from + c + 1 === count && caret}
                    </Fragment>
                  ))}
                </span>,
              );
            } else {
              parts.push(
                <Fragment key={j}>
                  {p.t.slice(0, typed)}
                  {typed > 0 && from + typed === count && caret}
                  {typed < p.t.length && <span style={{ opacity: 0 }}>{p.t.slice(typed)}</span>}
                </Fragment>,
              );
            }
          });
          return (
            <Fragment key={i}>
              {i > 0 && ' '}
              <span className="inline-block whitespace-nowrap">
                {count === start && caret}
                {parts}
              </span>
            </Fragment>
          );
        })}
      </span>
    </>
  );
}

// Zero-width, so it never pushes a letter. Hops on each keystroke (keyed by
// the parent re-render position), blinks only when idle.
function Caret({ idle }: { idle: boolean }) {
  return (
    <span className="relative inline-block" style={{ width: 0 }}>
      <motion.span
        className="absolute"
        style={{ left: '0.03em', bottom: '0.02em', width: '0.07em', height: '0.72em', background: 'var(--q-link)' }}
        animate={idle ? { opacity: [1, 1, 0, 0] } : { opacity: 1 }}
        transition={idle ? { duration: 1, repeat: Infinity, times: [0, 0.5, 0.55, 1] } : { duration: 0 }}
      />
    </span>
  );
}

// The original intro, kept for comparison: noise that locks in left to right,
// then hands over to the linked version.
export function ScrambleQuote({ text, onDone, onCue }: { text: string; onDone: () => void; onCue?: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const cue = useRef(onCue);
  cue.current = onCue;

  useEffect(() => {
    if (!ref.current) return;
    const cueId = window.setTimeout(() => cue.current?.(), (DELAY + 1.6 * CUE) * 1000);
    const tween = scrambleReveal(ref.current, text, 1.6, DELAY);
    tween.eventCallback('onComplete', () => {
      if (ref.current) ref.current.textContent = text;
      done.current();
    });
    return () => {
      window.clearTimeout(cueId);
      tween.kill();
    };
  }, [text]);

  return (
    <span ref={ref} suppressHydrationWarning>
      {text}
    </span>
  );
}
