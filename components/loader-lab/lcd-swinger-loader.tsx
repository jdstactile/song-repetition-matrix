'use client';

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { createLcdSwinger, type LcdSwinger, type LcdSwingerOptions } from './lcd-swinger';

const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const subscribeMotion = (cb: () => void) => {
  const mq = window.matchMedia(MOTION_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const reducedMotion = () => window.matchMedia(MOTION_QUERY).matches;
const serverMotion = () => false;

/** Keeps a canvas sized for the display's pixel ratio and paints `swinger` every frame. */
export function useLcdSwingerCanvas(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  swinger: LcdSwinger,
  size: number,
  {
    clock,
    still = false,
  }: {
    /** Returns t in seconds. Defaults to seconds since mount / since `swinger` changed. */
    clock?: React.RefObject<() => number>;
    /** Paint the rest pose once instead of animating. */
    still?: boolean;
  } = {},
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (still) {
      swinger.drawSegment(ctx, size, size, swinger.restSegment);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const frame = () => {
      const t = clock?.current ? clock.current() : (performance.now() - start) / 1000;
      swinger(ctx, size, size, t);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [canvasRef, swinger, size, clock, still]);
}

export interface LcdSwingerLoaderProps {
  options?: LcdSwingerOptions;
  /** CSS px, square. */
  size?: number;
  className?: string;
  label?: string;
}

/**
 * Drop-in LCD swinger loader. Under prefers-reduced-motion it shows the rest
 * pose lit with the ghost segments around it — still reads as the same panel,
 * just not moving.
 */
export function LcdSwingerLoader({ options, size = 128, className, label = 'Loading' }: LcdSwingerLoaderProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion, serverMotion);
  const key = JSON.stringify(options ?? {});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the serialised options
  const swinger = useMemo(() => createLcdSwinger(options), [key]);
  useLcdSwingerCanvas(ref, swinger, size, { still: reduce });
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className={className}
      style={{ width: size, height: size, display: 'block' }}
    />
  );
}
