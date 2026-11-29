'use client';

import { Toggle, ToggleGroup } from '@/components/graphical';
import { LOADER_PALETTES, resolvePalette, type LoaderPaletteName } from './shared';

const NAMES = Object.keys(LOADER_PALETTES) as LoaderPaletteName[];

const isPreset = (v: string): v is LoaderPaletteName => v in LOADER_PALETTES;

// Colour control shared by the glitch, swing and tube labs. `value` is a preset
// name or a custom '#rrggbb' accent (see resolvePalette); anything else (the
// tube lab passes '' for its Figma gradient) leaves nothing selected. Each
// swatch shows the palette's own ramp (ghost → dim → mid → hot) so you pick
// the whole set, not just one colour. The chrome is the lab theme (JdS System),
// so it must render inside a LabShell / GraphicalProvider.
export function PalettePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const custom = value.startsWith('#');
  const accent = resolvePalette(value).mid;
  const caption = custom ? `Custom · ${value}` : isPreset(value) ? LOADER_PALETTES[value].label : null;
  return (
    <div className="lab-stack-xs">
      <ToggleGroup
        aria-label="Palette"
        value={isPreset(value) ? [value] : []}
        // Single choice: ignore the empty value a second press would send.
        onValueChange={(v) => v[0] && onChange(v[0])}
        className="flex-wrap"
      >
        {NAMES.map((k) => {
          const { label, palette: p } = LOADER_PALETTES[k];
          return (
            <Toggle key={k} value={k} title={label} aria-label={`${label} palette`}>
              <Ramp colors={[p.ghost, p.dim, p.mid, p.hot]} />
            </Toggle>
          );
        })}
        {/* A native colour input can't live inside a Toggle (no nested controls),
            so the custom swatch is a label over a transparent input, painted with
            the Toggle's own assignments: radius S, padding XS/S, Neutral 3 when
            selected or hovered, and the theme focus ring. */}
        <label
          title="Custom colour"
          className="relative inline-flex cursor-pointer items-center hover:bg-[var(--neutral-3)] has-[:focus-visible]:[outline:var(--focus-ring-outline,2px_solid_var(--cte-focus))]"
          style={{
            borderRadius: 'var(--radius-s)',
            padding: 'var(--space-xs) var(--space-s)',
            background: custom ? 'var(--neutral-3)' : undefined,
            transition: 'background-color var(--motion-duration) var(--motion-easing)',
          }}
        >
          {custom ? (
            <Ramp colors={[resolvePalette(value).ghost, resolvePalette(value).dim, accent, resolvePalette(value).hot]} />
          ) : (
            <span className="lab-meta inline-flex items-center" style={{ height: 'var(--line-s)' }}>
              Custom
            </span>
          )}
          <input
            type="color"
            aria-label="Custom palette colour"
            value={custom ? value : accent}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </ToggleGroup>
      {caption && <p className="lab-meta">{caption}</p>}
    </div>
  );
}

/** The four visible ramp steps, one line of body text tall so swatches sit at
 *  the same height as text toggles. */
function Ramp({ colors }: { colors: string[] }) {
  return (
    <span
      className="flex overflow-hidden"
      style={{ width: 'var(--space-l)', height: 'var(--line-s)', borderRadius: 'var(--radius-xs)' }}
      aria-hidden
    >
      {colors.map((c, i) => (
        <span key={i} className="flex-1" style={{ backgroundColor: c }} />
      ))}
    </span>
  );
}
