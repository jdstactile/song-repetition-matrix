'use client';

import type { ReactNode } from 'react';
import TurndownService from 'turndown';
import { ArrowLeft, Bold, Heading2, Italic, Link2, List, ListOrdered, Quote, RemoveFormatting } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Toolbar } from '@/components/graphical';

export const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*', codeBlockStyle: 'fenced' });

export function exec(cmd: string, value?: string) {
  document.execCommand(cmd, false, value);
}

const ACTIONS: { icon: LucideIcon; label: string; run: () => void }[] = [
  { icon: Bold, label: 'Bold (⌘B)', run: () => exec('bold') },
  { icon: Italic, label: 'Italic (⌘I)', run: () => exec('italic') },
  { icon: Heading2, label: 'Heading', run: () => exec('formatBlock', 'h2') },
  { icon: List, label: 'Bulleted list', run: () => exec('insertUnorderedList') },
  { icon: ListOrdered, label: 'Numbered list', run: () => exec('insertOrderedList') },
  { icon: Quote, label: 'Quote', run: () => exec('formatBlock', 'blockquote') },
  {
    icon: Link2,
    label: 'Add link',
    run: () => {
      const u = prompt('URL');
      if (u) exec('createLink', u);
    },
  },
  { icon: RemoveFormatting, label: 'Clear formatting', run: () => exec('removeFormat') },
];

// Global formatting toolbar — execCommand acts on whichever contentEditable region
// currently holds the selection, so one toolbar serves every editable body.
// Must render inside a LabScope (JdS System theme).
export function InlineToolbar({ children }: { children?: ReactNode }) {
  return (
    <div className="sticky top-0 z-30 -mx-6 mb-6 flex items-center gap-[var(--space-xs)] bg-[var(--cte-canvas)] px-6 py-[var(--space-xxs)] md:-mx-16 md:px-16">
      <Toolbar.Root aria-label="Formatting">
        <Toolbar.Link href="/admin">
          <ArrowLeft size="1em" aria-hidden />
          Index
        </Toolbar.Link>
        <Toolbar.Separator />
        {ACTIONS.map(({ icon: Icon, label, run }) => (
          <Toolbar.Button
            key={label}
            aria-label={label}
            title={label}
            // mousedown + preventDefault keeps the text selection in the editable
            // region; a click would move focus to the button first.
            onMouseDown={(e) => {
              e.preventDefault();
              run();
            }}
            // Keyboard users (roving focus) activate with Enter/Space → click.
            onClick={(e) => {
              if (e.detail === 0) run();
            }}
          >
            <Icon size="1em" aria-hidden />
          </Toolbar.Button>
        ))}
      </Toolbar.Root>
      <div className="ml-auto flex items-center gap-[var(--space-xs)]">{children}</div>
    </div>
  );
}
