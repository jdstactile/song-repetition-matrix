'use client';

import type { ReactNode } from 'react';
import { GraphicalProvider, theme } from '@/components/graphical';

// The site is dark-only (no light/dark toggle anywhere), so the labs run the
// theme's dark mode. If the site ever gains a mode switch, feed it in here.
const COLOR_MODE = 'dark' as const;

/**
 * Theme scope for every internal lab / experiment page. Wraps the page in the
 * JdS System GraphicalProvider (which also carries the theme into Base UI
 * portals) and applies the lab page typography + canvas.
 *
 * Icons: the theme document is set to Lucide (`iconFamily` in
 * components/graphical/theme.ts), the pack this app already ships as
 * `lucide-react`, so the bundled ThemedIcon renders it directly — no adapter
 * and no fallback markers.
 */
/**
 * Theme scope only — no page canvas or typography. For lab surfaces whose page
 * deliberately mirrors production (the article editor) but whose chrome should
 * use the lab theme.
 */
export function LabScope({ children }: { children: ReactNode }) {
  return (
    <GraphicalProvider document={theme} colorMode={COLOR_MODE}>
      {children}
    </GraphicalProvider>
  );
}

export function LabShell({
  children,
  as: Tag = 'main',
  className,
}: {
  children: ReactNode;
  as?: 'main' | 'div';
  className?: string;
}) {
  return (
    <GraphicalProvider document={theme} colorMode={COLOR_MODE}>
      <Tag className={['lab-page', className].filter(Boolean).join(' ')}>{children}</Tag>
    </GraphicalProvider>
  );
}
