'use client';

import { useRef } from 'react';
import { SiteLink } from '@/components/site-link';
import { CenterStage } from './center-stage';
import { LeanLabel, LeanSwapText } from '@/components/lean-text';
import type { SwingSetHandle } from './swing-set';
import { useSwingGame } from './swing-game/use-swing-game';
import { CircleButton } from '@/components/circle-button';

const INSTAGRAM = 'https://www.instagram.com/joyingntravelling/';

export function HomeStage() {
  const linkCls = 'text-white/90 hover:text-[#2CA152] transition-colors';
  const swingRef = useRef<SwingSetHandle>(null);
  const game = useSwingGame(swingRef);
  // During a run the page steps aside: chrome fades out and leaves the tab order.
  const away = game.mode !== 'idle';
  const chromeCls = `transition-opacity duration-[450ms] ${away ? 'opacity-0 pointer-events-none' : ''}`;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-black text-white">
      {/* Nav — plain links; no hover preview. Phones swap the two text links
          for BACK-style discs (INSTA / CASES) either side of the logo. */}
      <nav
        inert={away}
        className={`fixed top-[calc(1.5rem+var(--sat))] left-0 right-0 z-50 flex items-center justify-between pl-[calc(2rem+var(--sal))] pr-[calc(2rem+var(--sar))] text-sm font-sans ${chromeCls}`}
      >
        <a
          href={INSTAGRAM}
          target="_blank"
          rel="noopener noreferrer"
          className={`${linkCls} hidden md:inline`}
        >
          <LeanLabel>Photography</LeanLabel>
        </a>
        <CircleButton label="INSTA" arcText="PHOTOGRAPHY ON INSTAGRAM" href={INSTAGRAM} external labelColor="#FFFFFF" className="md:hidden" />
        <SiteLink href="/about" className={linkCls} aria-label="Joy Sengupta">
          {/* Logo on mobile, name on desktop — the name turns over to “About Me” on hover and leans */}
          <img src="/icon.svg" alt="Joy Sengupta" className="w-10 h-10 md:hidden" />
          {/* Wrapped: LeanSwapText's own inline-block would beat a passed
              `hidden`, leaving the name showing under the logo on phones. */}
          <span className="hidden md:inline-block">
            <LeanSwapText label="Joy Sengupta" hoverLabel="About Me" />
          </span>
        </SiteLink>
        <SiteLink href="/writings" className={`${linkCls} hidden md:inline`}>
          <LeanLabel>Writings</LeanLabel>
        </SiteLink>
        <CircleButton label="CASES" arcText="CASE STUDIES & WRITINGS" href="/writings" labelColor="#FFFFFF" className="md:hidden" />
      </nav>

      {/* Rotated copyright strip on the left edge */}
      <p
        inert={away}
        className={`hidden md:block fixed top-1/2 left-3 z-50 text-[10px] font-mono uppercase tracking-[0.2em] whitespace-nowrap pointer-events-none ${chromeCls}`}
        style={{ transform: 'rotate(-90deg) translateX(-50%)', transformOrigin: '0 0', color: 'rgba(255, 255, 255, 0.25)' }}
      >
        Folio of Joy — always work in progress
        <span className="inline-block mx-3 w-1 h-1 rounded-full bg-current align-middle" />
        Joydeep Sengupta &copy; 2077
        <span className="inline-block mx-3 w-1 h-1 rounded-full bg-current align-middle" />
        K&oslash;benhavn, Danmark
      </p>

      <CenterStage hoverTarget={null} game={game} swingRef={swingRef} />
    </div>
  );
}
