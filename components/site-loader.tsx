'use client';

import { useEffect, useState } from 'react';
import { GlitchLoader, type LoaderPhase } from '@/components/loader-lab/glitch-loader';
import { LOADER_PALETTES } from '@/components/loader-lab/shared';
import { TUBE_DEFAULTS } from '@/components/loader-lab/neon-tube';

// First-load loader: the ice glitch loader (grid corruption, no swinger) with the
// neon tube slithering across once. Tuned in /admin/glitch-lab and /admin/tube-lab.
//
// Why it's built this way (the first-visit bug it fixes):
// 1. The cover is a plain <div>, opaque in the server HTML. The old cover was a
//    <canvas> with `fixed inset-0`, but a canvas is a replaced element and keeps
//    its 300×150 default until JS sizes it, so on a cold load the page painted in
//    its fallback font around it, then the loader appeared once JS hydrated.
// 2. It waits for the actual fonts, not just `document.fonts.ready`, which resolves
//    immediately when nothing has been requested yet.
// 3. The cover only turns transparent as the exit starts, so the glitch-out
//    reveals the page in its real fonts and nothing paints underneath before that.

const PALETTE = LOADER_PALETTES.ice.palette;
// The faces the first screen is set in. Loading them explicitly means the reveal
// can't beat them, whatever order the browser discovers them in.
const FONTS = ['400 1em Galeria', '500 1em Galeria', '400 1em "Geist Pixel"', '400 1em "Labor Union"'];
// Let the tube finish its one pass before the exit: it starts 0.15s into the loop.
const TUBE_AT = 0.15;
const MIN_LOOP_MS = (TUBE_AT + TUBE_DEFAULTS.duration) * 1000 + 100;
// Waiting on window `load` keeps images from popping in, but on a slow
// connection it can take a long time (videos), so it's capped.
const LOAD_CAP_MS = 2500;
// Hard ceiling: never trap someone behind the loader (a font 404, a stalled request).
const GIVE_UP_MS = 9000;

export const SITE_LOADED_EVENT = 'site:loaded';
// Fired as the loader starts glitching out, when the page first shows through.
export const SITE_REVEAL_EVENT = 'site:reveal';
let revealed = false;

/** True once the first-load loader has started revealing the page (at once on
 *  later client navigations). For entrances that should play in view, not
 *  behind the cover. */
export function useSiteRevealed() {
  const [on, setOn] = useState(revealed);
  useEffect(() => {
    if (revealed) return setOn(true);
    const show = () => setOn(true);
    window.addEventListener(SITE_REVEAL_EVENT, show, { once: true });
    return () => window.removeEventListener(SITE_REVEAL_EVENT, show);
  }, []);
  return on;
}

function reveal() {
  if (revealed) return;
  revealed = true;
  window.dispatchEvent(new Event(SITE_REVEAL_EVENT));
}

export function SiteLoader() {
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<LoaderPhase>('enter');
  const [gone, setGone] = useState(false);
  // False in the server HTML: until JS runs, the CSS-only glitch below keeps the
  // cover alive (on a slow phone that can be several seconds).
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    let active = true;
    const fonts = document.fonts
      ? Promise.all(FONTS.map((f) => document.fonts.load(f).catch(() => []))).then(() => document.fonts.ready)
      : Promise.resolve();
    const load =
      document.readyState === 'complete'
        ? Promise.resolve()
        : Promise.race([
            new Promise<void>((r) => window.addEventListener('load', () => r(), { once: true })),
            new Promise<void>((r) => window.setTimeout(r, LOAD_CAP_MS)),
          ]);
    const giveUp = new Promise<void>((r) => window.setTimeout(r, GIVE_UP_MS));
    void Promise.race([Promise.all([fonts, load]), giveUp]).then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (gone) return null;
  const revealing = phase === 'exit' || phase === 'done';

  return (
    <div
      aria-hidden={revealing || undefined}
      // Inline so the cover holds even before any stylesheet applies.
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 500,
        backgroundColor: revealing ? 'transparent' : PALETTE.bg,
        pointerEvents: revealing ? 'none' : 'auto',
      }}
    >
      {!hydrated && <PreHydrationGlitch />}
      <GlitchLoader
        fill
        label="Loading"
        palette={PALETTE}
        // Swing animation off: an empty screen for the grid corruption.
        source={blank}
        preset="gridCorrupt"
        intensity={0.85}
        stepFps={15}
        burstEvery={1.8}
        grain={2}
        scanlines
        grid
        squiggle
        squiggleAt={TUBE_AT}
        squiggleColors="figma"
        enterMs={600}
        minLoop={MIN_LOOP_MS}
        done={ready}
        pauseOffscreen={false}
        onPhase={(p) => {
          setPhase(p);
          if (p === 'exit' || p === 'done') reveal();
        }}
        onDone={() => {
          reveal();
          setGone(true);
          window.dispatchEvent(new Event(SITE_LOADED_EVENT));
        }}
      />
    </div>
  );
}

const blank = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w, h);
};

// Pre-hydration stand-in: the grid, baseline ticks and a few stepped bars, in
// CSS only, so the screen is never a dead black rectangle before JS arrives.
// Same ice palette and stepping as the canvas loader that replaces it.
const BARS: [top: number, height: number, width: number, delay: number, tone: keyof typeof PALETTE][] = [
  [18, 1.2, 46, 0, 'dim'],
  [31, 0.5, 72, 0.35, 'mid'],
  [47, 2.4, 30, 0.7, 'ghost'],
  [58, 0.4, 88, 0.15, 'hot'],
  [71, 1.6, 54, 0.55, 'dim'],
  [83, 0.6, 38, 0.9, 'mid'],
];

function PreHydrationGlitch() {
  const css = `
@keyframes site-loader-bar {
  0%, 62% { transform: translateX(-110%); opacity: 0; }
  63% { transform: translateX(8%); opacity: 1; }
  70% { transform: translateX(41%); }
  77% { transform: translateX(-12%); }
  84% { transform: translateX(63%); opacity: 1; }
  85%, 100% { transform: translateX(160%); opacity: 0; }
}
@keyframes site-loader-grid {
  0%, 70% { opacity: 0.35; transform: translateX(0); }
  72% { opacity: 0.8; transform: translateX(1.5%); }
  76% { opacity: 0.2; transform: translateX(-0.8%); }
  80%, 100% { opacity: 0.35; transform: translateX(0); }
}
.site-loader-bar { animation: site-loader-bar 1.8s steps(1, end) infinite; }
.site-loader-grid { animation: site-loader-grid 1.8s steps(1, end) infinite; }
@media (prefers-reduced-motion: reduce) {
  .site-loader-bar, .site-loader-grid { animation: none; }
}`;
  const line = PALETTE.ghost;
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <style>{css}</style>
      <div
        className="site-loader-grid"
        style={{
          position: 'absolute',
          inset: '12% 8%',
          backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
          backgroundSize: '8.333% 12.5%',
          boxShadow: `inset 0 0 0 1px ${line}`,
        }}
      />
      {BARS.map(([top, height, width, delay, tone], i) => (
        <div
          key={i}
          className="site-loader-bar"
          style={{
            position: 'absolute',
            left: 0,
            top: `${top}%`,
            height: `${height}%`,
            width: `${width}%`,
            backgroundColor: PALETTE[tone],
            animationDelay: `${delay}s`,
          }}
        />
      ))}
    </div>
  );
}
