// Shared contract for the loader labs (/admin/glitch-lab, /admin/swing-lab).
//
// Every loader is a canvas frame source: something that paints one frame of
// itself at time `t` (seconds) into a w×h context. The swing lab produces
// sources (the LCD swinger); the glitch lab consumes a source and corrupts it.
export type FrameSource = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

// A loader palette is one hue at five luminance levels. Both engines only ever
// paint with these five, which is what keeps the loaders monochrome: the glitch
// "channel split" is dim/mid/hot of one colour, never RGB.
export type LoaderPalette = {
  /** The "off" screen: near-black with a cast of the hue. */
  bg: string;
  /** Unlit LCD segment / afterimage. */
  ghost: string;
  dim: string;
  /** The accent itself. */
  mid: string;
  /** Over-driven: glitch highlights and lit LCD segments. */
  hot: string;
};

// Phosphor green. `mid` is the site's brand green (lib/brand.ts), so the
// loaders still belong to the site. Hand-tuned, so it is not derived below.
export const LOADER_GREEN: LoaderPalette = {
  bg: '#020604',
  ghost: '#0A1F11',
  dim: '#14532B',
  mid: '#2CA152',
  hot: '#6CFF9A',
};

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hex(c: number[]): string {
  return `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
}

const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);

/**
 * Build a palette from any accent colour, with the same proportions as
 * LOADER_GREEN: a barely-tinted black, a faint ghost, a dim, the accent, and a
 * hot version pushed toward white so lit segments glow.
 */
export function makeLoaderPalette(accent: string): LoaderPalette {
  const a = rgb(accent);
  const black = [0, 0, 0];
  const bg = mix(black, a, 0.035);
  // Push the hot level up by saturating toward the accent's brightest channel
  // first, then toward white, so it reads as the same hue over-driven rather
  // than a washed-out pastel.
  const peak = Math.max(...a, 1);
  const boosted = a.map((v) => (v / peak) * 255);
  return {
    bg: hex(bg),
    ghost: hex(mix(bg, a, 0.13)),
    dim: hex(mix(bg, a, 0.42)),
    mid: hex(a),
    hot: hex(mix(boosted, [255, 255, 255], 0.38)),
  };
}

/** Perceived luminance (0–255): the weights the engines use to tell figure from background. */
export function luminance(color: string): number {
  const [r, g, b] = rgb(color);
  return r * 0.3 + g * 0.6 + b * 0.1;
}

// Presets offered in the labs. Brand yellow and red are the lib/brand.ts
// values; brand purple (#705292) is too dark to glow, so violet stands in.
export const LOADER_PALETTES = {
  green: { label: 'Phosphor', palette: LOADER_GREEN },
  amber: { label: 'Amber', palette: makeLoaderPalette('#E8A317') },
  cyan: { label: 'Cyan', palette: makeLoaderPalette('#1FB5C9') },
  yellow: { label: 'Brand yellow', palette: makeLoaderPalette('#E9D80C') },
  red: { label: 'Brand red', palette: makeLoaderPalette('#DD3430') },
  violet: { label: 'Violet', palette: makeLoaderPalette('#8A63B8') },
  ice: { label: 'Ice', palette: makeLoaderPalette('#B8C8D8') },
} as const satisfies Record<string, { label: string; palette: LoaderPalette }>;

export type LoaderPaletteName = keyof typeof LOADER_PALETTES;

/**
 * A colour setting is either a preset name or any '#rrggbb' accent. Presets
 * return the same object every time, so engines can identity-check palettes.
 */
export function resolvePalette(color: string): LoaderPalette {
  if (color in LOADER_PALETTES) return LOADER_PALETTES[color as LoaderPaletteName].palette;
  return /^#[0-9a-f]{6}$/i.test(color) ? makeLoaderPalette(color) : LOADER_GREEN;
}
