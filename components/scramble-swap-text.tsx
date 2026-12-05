'use client';

import { useCallback, useEffect, useRef } from 'react';
import { scrambleSwap } from '@/lib/scramble';
import { cn } from '@/lib/utils';

// A text label that scrambles into a second label on hover/focus and back out
// again on leave. Reserves the width of the longer of the two so nothing around
// it shifts mid-animation. Honours prefers-reduced-motion by swapping instantly.
export function ScrambleSwapText({
  label,
  hoverLabel,
  className,
  duration = 0.4,
}: {
  label: string;
  hoverLabel: string;
  className?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const showing = useRef(label);

  useEffect(
    () => () => {
      tween.current?.kill();
    },
    [],
  );

  const swapTo = useCallback(
    (to: string) => {
      const el = ref.current;
      if (!el || showing.current === to) return;
      tween.current?.kill();
      const from = showing.current;
      showing.current = to;

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.textContent = to;
        return;
      }
      tween.current = scrambleSwap(el, from, to, duration);
    },
    [duration],
  );

  const widest = hoverLabel.length > label.length ? hoverLabel : label;

  return (
    <span
      className={cn('relative inline-block', className)}
      onPointerEnter={() => swapTo(hoverLabel)}
      onPointerLeave={() => swapTo(label)}
      onFocus={() => swapTo(hoverLabel)}
      onBlur={() => swapTo(label)}
    >
      {/* Invisible spacer holds the width; the live text overlays it centred. */}
      <span aria-hidden className="invisible whitespace-pre">
        {widest}
      </span>
      <span
        ref={ref}
        aria-hidden
        className="absolute inset-0 flex items-center justify-center whitespace-pre"
      >
        {label}
      </span>
    </span>
  );
}

// A label that scrambles and resolves back to itself on hover/focus, the same
// noise as ScrambleSwapText but with one word. Listens on its nearest button or
// link, so the whole hit area (padding included) triggers it, not just the
// glyphs. The width is held by an invisible copy so neighbours don't shift.
export function ScrambleText({
  label,
  className,
  duration = 0.4,
}: {
  label: string;
  className?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const host = el?.closest<HTMLElement>('button, a') ?? el;
    if (!el || !host) return;
    let tween: gsap.core.Tween | null = null;
    const run = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      tween?.kill();
      tween = scrambleSwap(el, label, label, duration);
    };
    host.addEventListener('pointerenter', run);
    host.addEventListener('focus', run);
    return () => {
      host.removeEventListener('pointerenter', run);
      host.removeEventListener('focus', run);
      tween?.kill();
      el.textContent = label;
    };
  }, [label, duration]);

  return (
    <span className={cn('relative inline-block', className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden className="invisible whitespace-pre">
        {label}
      </span>
      <span
        ref={ref}
        aria-hidden
        className="absolute inset-0 flex items-center justify-center whitespace-pre"
      >
        {label}
      </span>
    </span>
  );
}
