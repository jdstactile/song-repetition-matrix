'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useSitePathname } from '@/components/site-link';
import { useAudio } from '@/lib/audio-context';
import { DEFAULT_DITHER, DITHER_COLOR, playDither } from './dither-engine';
import { SITE_LOADED_EVENT } from './site-loader';

// Route transition — the corners-in drift reveal (shared engine). The first load
// is SiteLoader (the glitch loader), which signals SITE_LOADED_EVENT when done.
export function DitherTransition() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<{ stop: () => void } | null>(null);
  const seedRef = useRef(0);
  const initialReadyRef = useRef(false);

  const pathname = useSitePathname();
  const { gateOpen } = useAudio();

  const play = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    animRef.current?.stop();
    seedRef.current += 1;
    animRef.current = playDither(canvas, { ...DEFAULT_DITHER, color: DITHER_COLOR }, seedRef.current);
  }, []);

  // First load is SiteLoader's job; route reveals only start once it's done.
  useEffect(() => {
    const ready = () => {
      initialReadyRef.current = true;
    };
    window.addEventListener(SITE_LOADED_EVENT, ready, { once: true });
    return () => window.removeEventListener(SITE_LOADED_EVENT, ready);
  }, []);

  // Gate dismissed (gate -> home) — reveal the home page.
  const prevGate = useRef(gateOpen);
  useEffect(() => {
    if (initialReadyRef.current && prevGate.current && !gateOpen) play();
    prevGate.current = gateOpen;
  }, [gateOpen, play]);

  // Route change — reveal the new page, except when closing the work preview
  //    (leaving /preview), where the dither reveal is unwanted.
  const firstPath = useRef(true);
  const prevPath = useRef<string | null>(null);
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      prevPath.current = pathname;
      return;
    }
    const leavingPreview = prevPath.current === '/preview';
    prevPath.current = pathname;
    if (leavingPreview || !initialReadyRef.current) return;
    play();
  }, [pathname, play]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="fixed inset-0 z-[500] pointer-events-none"
      style={{ display: 'none' }}
    />
  );
}
