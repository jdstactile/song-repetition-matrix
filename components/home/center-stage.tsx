'use client';

import { useEffect, useState, type RefObject } from 'react';
import { useDialKit } from 'dialkit';
import { useWork, useWritings } from '@/components/content-provider';
import { QUOTE_INTROS, QuoteWords, ScrambleQuote, type QuoteIntro, type QuoteSegment } from './quote-words';
import { SwingSet, type SwingSetHandle } from './swing-set';
import { KID_STYLES, type KidStyle } from './swing-scene';
import type { SwingGame } from './swing-game/use-swing-game';
import { GameHud } from './swing-game/game-hud';
import { GameResults } from './swing-game/game-results';
import { WarmupDots } from './swing-game/warmup-dots';
import { DitherReveal } from './dither-reveal';
import { SiteLink } from '@/components/site-link';
import { BRAND } from '@/lib/brand';
import { useSiteRevealed } from '@/components/site-loader';
import { LeanText } from '@/components/lean-text';
import { CircleButton } from '@/components/circle-button';

// The swing's walk-in plays once per page load; coming back to the homepage
// later shows it already swinging (the dial's Replay plays it again).
let swingWalkedIn = false;

export type HoverTarget = null | 'about' | 'photography' | 'writings';

// The hero quote, split so the three theme words become nav links: life + joy
// open About, service opens Work. Joined, the segments equal the full quote —
// kept as one source of truth so every intro animates the exact text.
const QUOTE_SEGMENTS: QuoteSegment[] = [
  { t: 'i awoke and saw that ' },
  { t: 'life', href: '/about' },
  { t: ' was ' },
  { t: 'service', href: '/preview' },
  { t: '. i acted and behold, ' },
  { t: 'service', href: '/preview' },
  { t: ' was ' },
  { t: 'joy', href: '/about' },
  { t: '.' },
];
const QUOTE = QUOTE_SEGMENTS.map((s) => s.t).join('');
const GREEN = BRAND.green;

// Hero quote face options (dev dial). Geist Serif comes from next/font in
// app/layout.tsx; Cabinet Grotesk and MC Delorme are registered in app/globals.css.
type QuoteFaceKey = 'pixel' | 'serif' | 'cabinet' | 'delorme';
type QuoteAlign = 'justify' | 'left' | 'center';
type QuoteMetrics = {
  sizeVw: number;
  maxWidth: number; // ch
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  // Portrait screens (phones, upright tablets) have room for more, bigger lines,
  // so they get their own size and measure. Size is the smaller of the vw and vh
  // values, so a wide portrait tablet doesn't run the quote off the screen.
  portraitSizeVw: number;
  portraitMaxVh: number;
  portraitMaxWidth: number; // ch, capped at 90vw
  portraitAlign: QuoteAlign;
};
const QUOTE_FACES = {
  'Geist Pixel': { key: 'pixel', family: "'Geist Pixel', monospace", weight: 400, transform: 'lowercase' },
  'Geist Serif': { key: 'serif', family: "var(--font-geist-serif), 'Times New Roman', serif", weight: 400, transform: 'lowercase' },
  'Cabinet Grotesk': { key: 'cabinet', family: "'Cabinet Grotesk', sans-serif", weight: 900, transform: 'uppercase' },
  'MC Delorme': { key: 'delorme', family: "'MC Delorme', sans-serif", weight: 400, transform: 'uppercase' },
} as const satisfies Record<string, { key: QuoteFaceKey; family: string; weight: number; transform: 'lowercase' | 'uppercase' }>;
const QUOTE_METRICS: Record<QuoteFaceKey, QuoteMetrics> = {
  // The original tuning; portrait matches landscape.
  pixel: {
    sizeVw: 13.4, maxWidth: 16, lineHeight: 1.06, letterSpacing: -0.025, wordSpacing: -0.2,
    portraitSizeVw: 13.4, portraitMaxVh: 100, portraitMaxWidth: 16, portraitAlign: 'justify',
  },
  // Measured at 1440px for three well-filled lines; maxWidth is the 90vw column
  // in this face's ch.
  serif: {
    sizeVw: 8.4, maxWidth: 19.5, lineHeight: 1, letterSpacing: -0.03, wordSpacing: 0,
    portraitSizeVw: 14, portraitMaxVh: 10, portraitMaxWidth: 60, portraitAlign: 'left',
  },
  // Cabinet and Delorme landscape: Joy's dial tuning (bigger, narrower).
  // Portrait: full-width, left-aligned, sized at 430px so long words fill a line.
  cabinet: {
    sizeVw: 10.5, maxWidth: 13, lineHeight: 0.8, letterSpacing: -0.01, wordSpacing: 0.12,
    portraitSizeVw: 15, portraitMaxVh: 10.5, portraitMaxWidth: 60, portraitAlign: 'left',
  },
  delorme: {
    sizeVw: 8, maxWidth: 13, lineHeight: 0.83, letterSpacing: 0, wordSpacing: 0.1,
    portraitSizeVw: 16, portraitMaxVh: 11, portraitMaxWidth: 60, portraitAlign: 'left',
  },
};
// One dial folder per face, seeded from QUOTE_METRICS.
type Slider = [number, number, number, number];
const quoteFolder = (m: QuoteMetrics, collapsed: boolean) => ({
  ...(collapsed ? { _collapsed: true } : {}),
  sizeVw: [m.sizeVw, 2, 20, 0.05] as Slider,
  maxWidth: [m.maxWidth, 8, 60, 0.5] as Slider, // characters per line (ch) — locks line breaks across widths
  lineHeight: [m.lineHeight, 0.6, 2, 0.01] as Slider,
  letterSpacing: [m.letterSpacing, -0.15, 0.4, 0.005] as Slider,
  wordSpacing: [m.wordSpacing, -0.4, 1.5, 0.01] as Slider,
  portraitSizeVw: [m.portraitSizeVw, 5, 30, 0.25] as Slider,
  portraitMaxVh: [m.portraitMaxVh, 3, 100, 0.25] as Slider,
  portraitMaxWidth: [m.portraitMaxWidth, 8, 60, 0.5] as Slider,
  portraitAlign: { type: 'select' as const, options: ['justify', 'left', 'center'], default: m.portraitAlign },
});
const YELLOW = '#F2E30C';

export function CenterStage({
  hoverTarget,
  hoverOrigin,
  game,
  swingRef,
}: {
  hoverTarget: HoverTarget;
  hoverOrigin?: { x: number; y: number } | null;
  game: SwingGame;
  swingRef: RefObject<SwingSetHandle | null>;
}) {
  const WORK_ITEMS = useWork();
  const WRITINGS = useWritings();

  // Hero quote typography — live dialkit panel (dev only). Four face options;
  // size, measure, leading and spacing live in a folder per face because each
  // face needs its own (Geist Pixel's tight word spacing runs words together
  // in the others). Production renders the defaults: MC Delorme.
  const [replay, setReplay] = useState(0);
  const q = useDialKit('Homepage Quote', {
    // Entrance animation. Changing it, or Replay, plays it again.
    intro: { type: 'select' as const, options: [...QUOTE_INTROS], default: 'type' },
    replay: { type: 'action' as const, label: 'Replay intro' },
    // The kid pushing the swing: three cuter looks, and the original.
    kid: { type: 'select' as const, options: [...KID_STYLES], default: 'round' },
    face: { type: 'select' as const, options: Object.keys(QUOTE_FACES), default: 'MC Delorme' },
    kerning: { type: 'select' as const, options: ['auto', 'normal', 'none'], default: 'auto' },
    align: { type: 'select' as const, options: ['justify', 'left', 'center'], default: 'justify' },
    stylisticAlts: true, // 'salt'
    // Body white, the three linked words (life / service / joy) green.
    color: '#FFFFFF',
    linkColor: GREEN,
    pixel: quoteFolder(QUOTE_METRICS.pixel, false),
    serif: quoteFolder(QUOTE_METRICS.serif, true),
    cabinet: quoteFolder(QUOTE_METRICS.cabinet, true),
    delorme: quoteFolder(QUOTE_METRICS.delorme, true),
  }, {
    onAction: (path) => {
      if (path === 'replay') setReplay((n) => n + 1);
    },
  }) as unknown as {
    intro: QuoteIntro;
    kid: KidStyle;
    face: keyof typeof QUOTE_FACES;
    kerning: 'auto' | 'normal' | 'none';
    align: QuoteAlign;
    stylisticAlts: boolean;
    color: string;
    linkColor: string;
  } & Record<QuoteFaceKey, QuoteMetrics>;
  const qFace = QUOTE_FACES[q.face] ?? QUOTE_FACES['MC Delorme'];
  const qm = q[qFace.key];
  const away = game.mode !== 'idle';
  const chromeCls = `transition-opacity duration-[450ms] ${away ? 'opacity-0 pointer-events-none' : ''}`;

  // Scramble is the one intro that can't render the links while it runs, so it
  // plays on flat text and hands over when it settles. Keyed by intro + replay
  // so switching back to it in the dial plays it again.
  const playKey = `${q.intro}-${replay}`;
  const [scrambledFor, setScrambledFor] = useState<string | null>(null);
  const scrambling = q.intro === 'scramble' && scrambledFor !== playKey;
  // Hold the entrance until the first-load loader starts clearing, so it plays
  // in view rather than behind the cover.
  const play = useSiteRevealed();

  // The swing comes in partway through the quote (CUE), so its walk-in
  // overlaps the typing rather than waiting for it. Shown-for is the replay
  // count it was revealed at, so Replay hides it and brings it in again, while
  // switching the intro (quote only) leaves it up.
  const [swingShownFor, setSwingShownFor] = useState<number | null>(null);
  const swingShown = swingShownFor === replay;
  const showSwing = () => setSwingShownFor(replay);
  const [walkIn] = useState(() => !swingWalkedIn);
  const walk = walkIn || replay > 0;
  useEffect(() => {
    if (swingShown && walk) swingWalkedIn = true;
  }, [swingShown, walk]);

  return (
    <div className="absolute inset-0">
      {/* HERO — white quote (green links) behind the swinging swing set. Stays visible
          while the selected previews drop and stack on top. */}
      <div
        className="absolute inset-0 z-0 flex items-center justify-center px-6"
        hidden={hoverTarget !== null}
      >
        <p
          suppressHydrationWarning
          inert={away}
          className={`hero-quote ${chromeCls}`}
          style={{
            fontFamily: qFace.family,
            fontWeight: qFace.weight,
            color: q.color,
            ['--q-link' as string]: q.linkColor,
            // Size, measure and alignment go through vars so .hero-quote in
            // globals.css can swap in the portrait set with a media query (no
            // hydration flash). Fluid size, bounded so phones and ultrawides
            // don't hit extremes; width in ch tracks the font, so line breaks
            // land identically at any width.
            ['--q-size' as string]: `clamp(2.2rem, ${qm.sizeVw}vw, 9rem)`,
            ['--q-measure' as string]: `min(90vw, ${qm.maxWidth}ch)`,
            ['--q-align' as string]: q.align,
            ['--q-size-p' as string]: `clamp(2.2rem, min(${qm.portraitSizeVw}vw, ${qm.portraitMaxVh}vh), 9rem)`,
            ['--q-measure-p' as string]: `min(90vw, ${qm.portraitMaxWidth}ch)`,
            ['--q-align-p' as string]: qm.portraitAlign,
            lineHeight: qm.lineHeight,
            letterSpacing: `${qm.letterSpacing}em`,
            wordSpacing: `${qm.wordSpacing}em`,
            textTransform: qFace.transform,
            fontKerning: q.kerning,
            fontFeatureSettings: `'salt' ${q.stylisticAlts ? 'on' : 'off'}`,
          }}
        >
          {scrambling && !play ? (
            <span className="invisible">{QUOTE}</span>
          ) : scrambling ? (
            <ScrambleQuote
              key={playKey}
              text={QUOTE}
              onDone={() => setScrambledFor(playKey)}
              onCue={showSwing}
            />
          ) : (
            <QuoteWords
              key={q.intro === 'scramble' ? 'settled' : playKey}
              segments={QUOTE_SEGMENTS}
              intro={q.intro === 'scramble' ? 'none' : q.intro}
              play={play}
              onCue={showSwing}
            />
          )}
        </p>
        <div
          key={replay}
          className={`absolute w-[88vw] md:w-[62vw] max-w-[720px] transition-[transform,opacity] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${game.mode === 'playing' ? 'scale-[1.08]' : ''} ${swingShown ? '' : 'pointer-events-none opacity-0'}`}
        >
          <SwingSet
            ref={swingRef}
            interactive
            onTap={game.onTap}
            intro={walk ? (swingShown ? 'play' : 'hold') : 'off'}
            kid={q.kid}
            className="relative block w-full h-auto"
          />
          {game.mode === 'idle' && <WarmupDots count={game.warm} />}
        </div>
      </div>

      {/* Preview Work — opens the full-screen work-preview reel (a WORK disc on phones) */}
      <div
        inert={away}
        className={`fixed bottom-[calc(2rem+var(--sab))] left-1/2 -translate-x-1/2 z-30 text-sm font-sans ${chromeCls}`}
        hidden={hoverTarget !== null}
      >
        <SiteLink href="/preview" className="hidden md:inline text-white/90 hover:text-[#2CA152] transition-colors">
          <LeanText text="Preview Work" />
        </SiteLink>
        <CircleButton label="WORK" arcText="PREVIEW WORK" href="/preview" labelColor={BRAND.green} className="md:hidden" />
      </div>

      {/* ABOUT preview — yellow pixel "about" + 6502 + swing set */}
      <div className="absolute inset-0 z-20 flex items-center justify-center px-6 pointer-events-none" hidden={hoverTarget !== 'about'}>
        <span className="font-pixel display-heading font-light leading-none select-none text-[15vw] md:text-[11vw]" style={{ color: YELLOW }}>
          about
        </span>
        <span className="absolute top-[20%] left-1/2 -translate-x-1/2 font-pixel display-heading font-light text-white text-[8vw] md:text-[4.5vw]">
          6502
        </span>
        <SwingSet className="absolute w-[46vw] max-w-[560px] h-auto" />
      </div>

      {/* PHOTOGRAPHY preview — yellow "snap!" behind a photo pile */}
      <div className="absolute inset-0 z-20 flex items-center justify-center px-6 pointer-events-none" hidden={hoverTarget !== 'photography'}>
        <span className="font-pixel display-heading font-light text-[16vw] leading-none select-none" style={{ color: YELLOW }}>
          snap!
        </span>
        <div className="absolute inset-0 flex items-center justify-center px-6 pb-16">
          <div className="relative">
            {WORK_ITEMS.slice(0, 6).map((item, i) => {
              const xOff = ((i * 41) % 60) - 30;
              const yOff = ((i * 29) % 40) - 20;
              const rot = ((i * 7) % 10) - 5;
              return (
                <img
                  key={item.src}
                  src={item.src}
                  alt=""
                  className="absolute shadow-2xl"
                  style={{
                    left: `calc(50% + ${xOff}px)`,
                    top: `calc(50% + ${yOff}px)`,
                    transform: `translate(-50%, -50%) rotate(${rot}deg)`,
                    zIndex: i,
                    maxWidth: '46vw',
                    maxHeight: '62vh',
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* WRITINGS preview — big pixel word + post titles */}
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-8 px-6 pointer-events-none" hidden={hoverTarget !== 'writings'}>
        <span className="font-pixel display-heading font-light text-white text-[15vw] md:text-[9vw] leading-none select-none">
          writings
        </span>
        <div className="flex flex-col items-center gap-1 font-sans text-white/60 text-lg md:text-xl">
          {WRITINGS.map((w) => (
            <span key={w.slug}>{w.title}</span>
          ))}
        </div>
      </div>

      {game.mode === 'playing' && (
        <>
          <GameHud run={game.run} swing={swingRef} />
          <button
            type="button"
            onClick={game.exit}
            aria-label="Quit game"
            className="fixed right-[calc(1.5rem+var(--sar))] top-[calc(1.25rem+var(--sat))] z-[56] cursor-pointer border-0 bg-transparent font-mono text-xl text-white/50 hover:text-white"
          >
            ×
          </button>
        </>
      )}
      {game.mode === 'results' && game.result && (
        <GameResults result={game.result} onRetry={game.retry} onBack={game.exit} />
      )}

      {/* Full-page dither transition for nav-hover previews (drifts from link) */}
      <DitherReveal trigger={hoverTarget ?? 'none'} origin={hoverOrigin} />
    </div>
  );
}
