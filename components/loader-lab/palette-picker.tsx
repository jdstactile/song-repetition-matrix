'use client';

import { LOADER_PALETTES, resolvePalette, type LoaderPaletteName } from './shared';

const NAMES = Object.keys(LOADER_PALETTES) as LoaderPaletteName[];

// Colour control shared by the glitch and swing labs. `value` is a preset name
// or a custom '#rrggbb' accent (see resolvePalette). Each swatch shows the
// palette's own ramp (bg → ghost → dim → mid → hot) so you pick the whole
// five-level set, not just one colour.
export function PalettePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const custom = value.startsWith('#');
  const accent = resolvePalette(value).mid;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-4 gap-1">
        {NAMES.map((k) => {
          const { label, palette: p } = LOADER_PALETTES[k];
          const on = value === k;
          return (
            <button
              key={k}
              type="button"
              title={label}
              aria-label={`${label} palette`}
              aria-pressed={on}
              onClick={() => onChange(k)}
              className="flex h-8 flex-col overflow-hidden transition-[box-shadow] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2"
              style={{ boxShadow: `inset 0 0 0 1px ${on ? p.hot : 'rgba(237,234,224,0.14)'}`, padding: 3 }}
            >
              <span className="flex w-full flex-1">
                {[p.ghost, p.dim, p.mid, p.hot].map((c) => (
                  <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                ))}
              </span>
            </button>
          );
        })}
        <label
          title="Custom colour"
          className="relative flex h-8 cursor-pointer items-center justify-center font-mono text-[9px] uppercase tracking-[0.18em]"
          style={{
            boxShadow: `inset 0 0 0 1px ${custom ? resolvePalette(value).hot : 'rgba(237,234,224,0.14)'}`,
            color: custom ? accent : 'rgba(237,234,224,0.5)',
          }}
        >
          {custom ? value.slice(1) : 'Custom'}
          <input
            type="color"
            aria-label="Custom palette colour"
            value={custom ? value : accent}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      <span className="font-mono text-[10px] uppercase tracking-[0.22em]" style={{ color: 'rgba(237,234,224,0.5)' }}>
        {custom ? 'Custom' : LOADER_PALETTES[value as LoaderPaletteName]?.label}
      </span>
    </div>
  );
}
