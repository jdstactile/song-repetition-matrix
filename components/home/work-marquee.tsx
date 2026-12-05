'use client';

import { useEffect, useRef, useState } from 'react';
import { CircleButton, circleTexts } from '@/components/circle-button';
import { isVideo } from '@/components/work-preview';
import { useWork } from '@/components/content-provider'
import { MediaLoading } from '@/components/media-loading';
import type { WorkItem } from '@/lib/content/types';

// Marquee physics — tuned live via the old dialkit panel, now baked in.
const PHYSICS = { driftSpeed: 0.5, wheelSpeed: 0.8, dragSpeed: 1.1, friction: 0.94 };

// Auto-scrolling filmstrip of every project. Drifts right→left, and can be
// flung (drag with momentum) or scrolled (vertical wheel → horizontal travel):
// fling fast and it flies with motion blur, then eases back to the drift.
// Pass `items` to show a subset (the Preview filter); defaults to all Work.
export function WorkMarquee({ items: subset }: { items?: WorkItem[] } = {}) {
  const allWork = useWork();
  const WORK_ITEMS = subset ?? allWork;

  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const offsetRef = useRef(0);
  const velRef = useRef(0); // fling / wheel velocity, on top of the drift
  const halfRef = useRef(1); // width of one (un-duplicated) set
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const dragVelRef = useRef(0);
  const rafRef = useRef<number | undefined>(undefined);
  const outerRef = useRef<HTMLDivElement>(null);
  const [centeredIdx, setCenteredIdx] = useState(0);
  const [fast, setFast] = useState(false); // flung fast → "whheeee!!" instead of the caption

  // Enough copies that translating by one set-width wraps seamlessly: two for
  // the full reel, more when a filter leaves a set narrower than the screen.
  const [copies, setCopies] = useState(2);
  const copiesRef = useRef(copies);
  copiesRef.current = copies;
  const items = Array.from({ length: copies }, () => WORK_ITEMS).flat();

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    // One set's width = where the second copy starts (includes the gap that
    // follows the set's last item, so the wrap lands pixel-exact).
    const measure = () => {
      const n = WORK_ITEMS.length;
      const first = itemRefs.current[0];
      const second = itemRefs.current[n];
      const setWidth = (first && second ? second.offsetLeft - first.offsetLeft : track.scrollWidth / copiesRef.current) || 1;
      halfRef.current = setWidth;
      const needed = Math.max(2, Math.ceil(window.innerWidth / setWidth) + 1);
      if (needed !== copiesRef.current) setCopies(needed);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    window.addEventListener('resize', measure);

    let frame = 0;
    const step = () => {
      const { driftSpeed, friction } = PHYSICS;
      if (!draggingRef.current) {
        offsetRef.current += velRef.current - driftSpeed;
        velRef.current *= friction;
        if (Math.abs(velRef.current) < 0.03) velRef.current = 0;
      }
      const half = halfRef.current;
      if (offsetRef.current <= -half) offsetRef.current += half;
      if (offsetRef.current > 0) offsetRef.current -= half;
      track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;

      // Flung fast? Swap the caption for a "whheeee!!" (hysteresis avoids flicker).
      const spd = draggingRef.current ? Math.abs(dragVelRef.current) : Math.abs(velRef.current);
      setFast((prev) => { const next = prev ? spd > 10 : spd > 32; return prev === next ? prev : next; });

      if (++frame % 6 === 0) {
        const centerX = window.innerWidth / 2;
        let best = 0, bestDist = Infinity;
        itemRefs.current.forEach((el, i) => {
          if (!el) return;
          const r = el.getBoundingClientRect();
          const d = Math.abs(r.left + r.width / 2 - centerX);
          if (d < bestDist) { bestDist = d; best = i; }
        });
        setCenteredIdx((prev) => (prev === best % WORK_ITEMS.length ? prev : best % WORK_ITEMS.length));
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [WORK_ITEMS.length]);

  // Vertical wheel → horizontal velocity (scroll up = left, down = right).
  // Attached to the whole marquee area so no wheel event leaks to page scroll.
  useEffect(() => {
    const surface = outerRef.current;
    if (!surface) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      velRef.current += d * PHYSICS.wheelSpeed * 0.3;
      velRef.current = Math.max(-130, Math.min(130, velRef.current));
    };
    surface.addEventListener('wheel', onWheel, { passive: false });
    return () => surface.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    velRef.current = 0;
    dragVelRef.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = (e.clientX - lastXRef.current) * PHYSICS.dragSpeed;
    offsetRef.current += dx;
    dragVelRef.current = dx;
    lastXRef.current = e.clientX;
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    velRef.current = Math.max(-150, Math.min(150, dragVelRef.current));
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
  };

  return (
    <div ref={outerRef} className="absolute inset-0 z-10 flex flex-col items-center justify-center overflow-hidden">
      <div
        className="w-full overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={trackRef} className="flex items-center gap-6 will-change-transform" style={{ width: 'max-content' }}>
          {items.map((item, i) => (
            <div key={i} ref={(el) => { itemRefs.current[i] = el; }} className="shrink-0 h-[44vh] md:h-[60vh]">
              <MediaLoading placeholderAspect="16 / 10" loaderSize={26} className="h-full">
                {isVideo(item.src) ? (
                  <video src={item.src} autoPlay loop muted playsInline
                    className="h-full w-auto rounded-lg shadow-2xl pointer-events-none select-none" />
                ) : (
                  <img src={item.src} alt="" draggable={false}
                    className="h-full w-auto rounded-lg shadow-2xl pointer-events-none select-none" />
                )}
              </MediaLoading>
            </div>
          ))}
        </div>
      </div>

      {/* Description + live link of whichever project is centred. Fixed height so
          swapping to the short "whheeee!!" (and dropping the link row) can't change
          the column height and nudge the filmstrip. */}
      <div className="mt-8 flex flex-col items-center gap-3 min-h-[10rem]">
        <p
          key={fast ? 'whee' : centeredIdx}
          className="px-6 max-w-xl text-center text-base md:text-lg font-sans text-white/80 animate-caption-fade"
          style={{ textWrap: 'balance' } as React.CSSProperties}
        >
          {fast ? 'whheeee!!' : WORK_ITEMS[centeredIdx]?.caption}
        </p>
        {!fast && (WORK_ITEMS[centeredIdx]?.links?.length ?? 0) > 0 && (
          <div className="flex items-center gap-3">
            {WORK_ITEMS[centeredIdx]!.links.map((l) => (
              <CircleButton key={l.url} external {...circleTexts(l.label)} href={l.url} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
