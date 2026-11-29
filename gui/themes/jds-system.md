# JdS System

Generated from the current project, including edits awaiting autosave. Return to the [theme index](../themes.md). Install the selected fonts and icons using the setup below; assets are acquired separately from their official sources.

## Font and icon setup

Follow [asset installation](../assets.md) when implementing this theme. Download and configure the selected free assets from their official sources; no font files or icon artwork are bundled. Weights below are the authored requests: load matching static faces or a variable range and report any unavailable weight. Register the exact family aliases below, or map the role tokens to the loader’s actual family.

| Selected font | Roles | Weights | Family stack | Setup |
| --- | --- | --- | --- | --- |
| <code>Timeless Grotesk</code> (free) | display, body, data | 400, 500, 600 | <code>"Timeless Grotesk", sans-serif</code> | Download and load [Timeless Grotesk](https://timeless.co/type) in the app. Use the vendor’s Grotesk cut; if using Timeless Sans variable files, pin STYL to 0, with ital 0 for upright or 100 for required italic faces. |

### Icons

Selected: [Central](https://iconists.co/central), outlined. Use the user’s licensed Central artwork if supplied under the [vendor license](https://iconists.co/license). If missing, ask the user to share their licensed icon files or identify their location, explaining that Lucide is the free fallback. Honor an existing answer and continue independent work while waiting. When the user confirms the files are unavailable or chooses the fallback, install [Lucide](https://lucide.dev/guide/react/getting-started) (React: <code>lucide-react</code>) and wire it into the app’s icon adapter. Tell the user that Lucide is active and that they can license Central at the vendor link, download its icon files, give the agent their location, and update that adapter to restore Central.

Preserve icon size, color, weight, style, and accessible names. Match the selected style only where the pack supports it; Lucide’s official pack supplies outlines, so report a filled-style gap rather than claiming exact filled artwork. Keep existing package versions and add only missing packages using the receiving project’s package manager.

## Foundations

These foundations describe the captured theme resolved by the bundled GraphicalProvider. The name below is document.theme.name, an internal style identity used by the components; displayName is the project’s visible name. Preserve it and the provider’s resolved --theme-name even when they differ from each other or from the project’s display name. Use document.name for visible labels.

```json
{
  "name": "Atlas",
  "text": {
    "l": {
      "size": 28,
      "lineHeight": 38
    },
    "m": {
      "size": 19,
      "lineHeight": 28
    },
    "s": {
      "size": 17,
      "lineHeight": 24
    },
    "xl": {
      "size": 42,
      "lineHeight": 47
    },
    "xs": {
      "size": 14,
      "lineHeight": 19
    },
    "xxl": {
      "size": 57,
      "lineHeight": 61
    },
    "xxs": {
      "size": 12,
      "lineHeight": 17
    }
  },
  "fonts": {
    "body": {
      "family": "\"Timeless Grotesk\", sans-serif",
      "weights": {
        "heavy": 600,
        "medium": 500,
        "regular": 400
      }
    },
    "data": {
      "family": "\"Timeless Grotesk\", sans-serif",
      "weights": {
        "heavy": 600,
        "medium": 500,
        "regular": 400
      }
    },
    "display": {
      "family": "\"Timeless Grotesk\", sans-serif",
      "weights": {
        "heavy": 600,
        "medium": 500,
        "regular": 400
      }
    }
  },
  "border": {
    "l": 0,
    "m": 0,
    "s": 0,
    "none": 0
  },
  "radius": {
    "l": 20,
    "m": 12,
    "s": 8,
    "xl": 32,
    "xs": 4,
    "full": 9999,
    "zero": 0
  },
  "shadows": {
    "l": {
      "x": 0,
      "y": 16,
      "blur": 48,
      "color": {
        "dark": "neutral-1",
        "light": "neutral-10"
      },
      "spread": 0,
      "opacity": 0
    },
    "m": {
      "x": 0,
      "y": 8,
      "blur": 24,
      "color": {
        "dark": "neutral-1",
        "light": "neutral-10"
      },
      "spread": 0,
      "opacity": 12
    },
    "s": {
      "x": 0,
      "y": 2,
      "blur": 4,
      "color": {
        "dark": "neutral-1",
        "light": "neutral-10"
      },
      "spread": 0,
      "opacity": 0
    }
  },
  "spacing": {
    "l": 37,
    "m": 25,
    "s": 18,
    "xl": 49,
    "xs": 12,
    "xxl": 74,
    "xxs": 6,
    "zero": 0
  },
  "animation": {
    "large": {
      "easing": [
        0.22,
        1,
        0.36,
        1
      ],
      "duration": 360
    },
    "easing": [
      0.16,
      1,
      0.3,
      1
    ],
    "duration": 200,
    "popupScale": 0.96,
    "pressDistance": 1
  },
  "iconStyle": "outlined",
  "iconFamily": "Central",
  "neutralTone": "neutral",
  "buttonRadius": "s",
  "colorEmphasis": 46.2841796875,
  "letterSpacing": {
    "l": 0.01,
    "m": 0,
    "s": -0.01,
    "xl": 0.02,
    "xs": -0.02
  },
  "primaryForeground": {
    "dark": "neutral-2",
    "light": "neutral-10"
  },
  "adjustmentBaseline": {
    "text": {
      "l": {
        "size": 28.32,
        "lineHeight": 37.759
      },
      "m": {
        "size": 18.88,
        "lineHeight": 28.32
      },
      "s": {
        "size": 16.519,
        "lineHeight": 23.599
      },
      "xl": {
        "size": 42.478,
        "lineHeight": 47.2
      },
      "xs": {
        "size": 14.159,
        "lineHeight": 18.88
      },
      "xxl": {
        "size": 56.639,
        "lineHeight": 61.359
      },
      "xxs": {
        "size": 11.8,
        "lineHeight": 16.519
      }
    },
    "textM": 18.88,
    "spacing": {
      "l": 36.816,
      "m": 24.544,
      "s": 18.409,
      "xl": 49.089,
      "xs": 12.272,
      "xxl": 73.631,
      "xxs": 6.137,
      "zero": 0
    },
    "version": 1,
    "character": {
      "border": {
        "l": 0,
        "m": 0,
        "s": 0,
        "none": 0
      },
      "radius": {
        "l": 19.7,
        "m": 11.7,
        "s": 7.7,
        "xl": 31.7,
        "xs": 3.85,
        "full": 9999,
        "zero": 0
      },
      "profile": "atlas",
      "weights": {
        "body": {
          "heavy": 600,
          "medium": 500,
          "regular": 400
        },
        "data": {
          "heavy": 600,
          "medium": 500,
          "regular": 400
        },
        "display": {
          "heavy": 600,
          "medium": 500,
          "regular": 400
        }
      },
      "buttonRadius": "s",
      "colorEmphasis": 46.2841796875
    }
  },
  "primaryActionColor": "color-1",
  "displayName": "JdS System"
}
```

## light CSS variables

GraphicalProvider already defines these variables for this mode and carries them into portalled components. Use this table to verify the integration. Preserve its internal --theme-name value; do not rename it to match the project title. Keep application styles linked to these variables.

| Variable | Value |
| --- | --- |
| `--theme-name` | Felt |
| `--theme-icon-family` | Central |
| `--theme-icon-style` | outlined |
| `--theme-hugeicons-variant` | stroke-standard |
| `--theme-icon-weight` | initial |
| `--theme-icon-stroke-width` | initial |
| `--theme-icon-thin-display` | initial |
| `--theme-icon-light-display` | initial |
| `--theme-icon-regular-display` | initial |
| `--theme-icon-bold-display` | initial |
| `--toolbar-divider-bleed` | 0 |
| `--focus-ring-outline` | initial |
| `--icon-stroke-width` | var(--theme-icon-stroke-width, 2) |
| `--icon-light-display` | var(--theme-icon-light-display, none) |
| `--icon-regular-display` | var(--theme-icon-regular-display, inline) |
| `--icon-bold-display` | var(--theme-icon-bold-display, none) |
| `--motion-duration` | 200ms |
| `--motion-easing` | cubic-bezier(0.16, 1, 0.3, 1) |
| `--motion-type` | easing |
| `--motion-visual-duration` | 0.2 |
| `--motion-bounce` | 0.2 |
| `--motion-enabled` | 1 |
| `--motion-small-iterations` | infinite |
| `--motion-large-duration` | 360ms |
| `--motion-large-easing` | cubic-bezier(0.22, 1, 0.36, 1) |
| `--motion-large-type` | easing |
| `--motion-large-visual-duration` | 0.36 |
| `--motion-large-bounce` | 0.2 |
| `--motion-large-iterations` | infinite |
| `--motion-popup-scale` | 0.96 |
| `--motion-press-distance` | 1px |
| `--option-badge-background` | #00c853 |
| `--option-badge-foreground` | #000000 |
| `--navigation-active-foreground` | #000000 |
| `--emphasis-chart-fill` | #00c85333 |
| `--emphasis-balance-background` | #cdcdcd |
| `--emphasis-rewards-background` | #f4f4f4 |
| `--emphasis-icon-background` | #f4f4f4 |
| `--emphasis-icon-foreground` | #000000 |
| `--emphasis-type-background` | #f4f4f4 |
| `--emphasis-type-foreground` | #000000 |
| `--navigation-active-background` | #00c853 |
| `--surface-raised-image` | none |
| `--surface-raised-shadow` | 0 0 0 0 transparent |
| `--surface-recessed-image` | none |
| `--surface-recessed-shadow` | 0 0 0 0 transparent |
| `--space-zero` | 0px |
| `--space-xxs` | 6px |
| `--space-xs` | 12px |
| `--space-s` | 18px |
| `--space-m` | 25px |
| `--space-l` | 37px |
| `--space-xl` | 49px |
| `--space-xxl` | 74px |
| `--tracking-xs` | -0.02em |
| `--tracking-s` | -0.01em |
| `--tracking-m` | 0em |
| `--tracking-l` | 0.01em |
| `--tracking-xl` | 0.02em |
| `--size-xxs` | 12px |
| `--line-xxs` | 17px |
| `--letter-spacing-xxs` | 0.02em |
| `--display-size-xxs` | 12px |
| `--display-line-xxs` | 17px |
| `--display-letter-spacing-xxs` | 0.02em |
| `--size-xs` | 14px |
| `--line-xs` | 19px |
| `--letter-spacing-xs` | 0.01em |
| `--display-size-xs` | 14px |
| `--display-line-xs` | 19px |
| `--display-letter-spacing-xs` | 0.01em |
| `--size-s` | 17px |
| `--line-s` | 24px |
| `--letter-spacing-s` | 0.01em |
| `--display-size-s` | 17px |
| `--display-line-s` | 24px |
| `--display-letter-spacing-s` | 0.01em |
| `--size-m` | 19px |
| `--line-m` | 28px |
| `--letter-spacing-m` | 0em |
| `--display-size-m` | 19px |
| `--display-line-m` | 28px |
| `--display-letter-spacing-m` | 0em |
| `--size-l` | 28px |
| `--line-l` | 38px |
| `--letter-spacing-l` | -0.01em |
| `--display-size-l` | 28px |
| `--display-line-l` | 38px |
| `--display-letter-spacing-l` | -0.01em |
| `--size-xl` | 42px |
| `--line-xl` | 47px |
| `--letter-spacing-xl` | -0.01em |
| `--display-size-xl` | 42px |
| `--display-line-xl` | 47px |
| `--display-letter-spacing-xl` | -0.01em |
| `--size-xxl` | 57px |
| `--line-xxl` | 61px |
| `--letter-spacing-xxl` | -0.02em |
| `--display-size-xxl` | 57px |
| `--display-line-xxl` | 61px |
| `--display-letter-spacing-xxl` | -0.02em |
| `--radius-zero` | 0px |
| `--radius-xs` | 4px |
| `--radius-s` | 8px |
| `--radius-m` | 12px |
| `--radius-l` | 20px |
| `--radius-xl` | 32px |
| `--radius-full` | 9999px |
| `--border-none` | 0px |
| `--border-s` | 0px |
| `--border-m` | 0px |
| `--border-l` | 0px |
| `--border-default-color` | #e7e7e733 |
| `--border-shadow-none` | 0 0 0 0 transparent |
| `--border-shadow-s` | 0 0 0 0 transparent |
| `--border-shadow-m` | 0 0 0 0 transparent |
| `--border-shadow-l` | 0 0 0 0 transparent |
| `--font-body` | "Timeless Grotesk", sans-serif |
| `--weight-body-regular` | 400 |
| `--weight-body-medium` | 500 |
| `--weight-body-heavy` | 600 |
| `--font-display` | "Timeless Grotesk", sans-serif |
| `--weight-display-regular` | 400 |
| `--weight-display-medium` | 500 |
| `--weight-display-heavy` | 600 |
| `--font-data` | "Timeless Grotesk", sans-serif |
| `--weight-data-regular` | 400 |
| `--weight-data-medium` | 500 |
| `--weight-data-heavy` | 600 |
| `--color-none` | transparent |
| `--color-1` | #00c853 |
| `--color-1-translucent` | #00c85366 |
| `--color-1-transparent` | #00c85333 |
| `--color-2` | #705292 |
| `--color-2-translucent` | #70529266 |
| `--color-2-transparent` | #70529233 |
| `--color-3` | #dd3430 |
| `--color-3-translucent` | #dd343066 |
| `--color-3-transparent` | #dd343033 |
| `--color-4` | #e9d80c |
| `--color-4-translucent` | #e9d80c66 |
| `--color-4-transparent` | #e9d80c33 |
| `--neutral-1` | #ffffff |
| `--neutral-1-translucent` | #ffffff66 |
| `--neutral-1-transparent` | #ffffff33 |
| `--neutral-2` | #fbfbfb |
| `--neutral-2-translucent` | #fbfbfb66 |
| `--neutral-2-transparent` | #fbfbfb33 |
| `--neutral-3` | #f4f4f4 |
| `--neutral-3-translucent` | #f4f4f466 |
| `--neutral-3-transparent` | #f4f4f433 |
| `--neutral-4` | #e7e7e7 |
| `--neutral-4-translucent` | #e7e7e766 |
| `--neutral-4-transparent` | #e7e7e733 |
| `--neutral-5` | #cdcdcd |
| `--neutral-5-translucent` | #cdcdcd66 |
| `--neutral-5-transparent` | #cdcdcd33 |
| `--neutral-6` | #a1a1a1 |
| `--neutral-6-translucent` | #a1a1a166 |
| `--neutral-6-transparent` | #a1a1a133 |
| `--neutral-7` | #7d7d7d |
| `--neutral-7-translucent` | #7d7d7d66 |
| `--neutral-7-transparent` | #7d7d7d33 |
| `--neutral-8` | #555555 |
| `--neutral-8-translucent` | #55555566 |
| `--neutral-8-transparent` | #55555533 |
| `--neutral-9` | #333333 |
| `--neutral-9-translucent` | #33333366 |
| `--neutral-9-transparent` | #33333333 |
| `--neutral-10` | #000000 |
| `--neutral-10-translucent` | #00000066 |
| `--neutral-10-transparent` | #00000033 |
| `--success` | #00906c |
| `--success-translucent` | #00906c66 |
| `--success-transparent` | #00906c33 |
| `--warning` | #ffea00 |
| `--warning-translucent` | #ffea0066 |
| `--warning-transparent` | #ffea0033 |
| `--error` | #fc032d |
| `--error-translucent` | #fc032d66 |
| `--error-transparent` | #fc032d33 |
| `--on-color-1` | #000000 |
| `--on-color-2` | #ffffff |
| `--on-color-3` | #000000 |
| `--on-color-4` | #000000 |
| `--on-success` | #000000 |
| `--on-warning` | #000000 |
| `--on-error` | #000000 |
| `--on-neutral-1` | #000000 |
| `--on-neutral-2` | #000000 |
| `--on-neutral-3` | #000000 |
| `--on-neutral-4` | #000000 |
| `--on-neutral-5` | #000000 |
| `--on-neutral-6` | #000000 |
| `--on-neutral-7` | #000000 |
| `--on-neutral-8` | #ffffff |
| `--on-neutral-9` | #ffffff |
| `--on-neutral-10` | #ffffff |
| `--shadow-none` | none |
| `--shadow-s` | 0px 2px 4px 0px #00000000 |
| `--shadow-m` | 0px 2px 6px 0px #0000000d, 0px 8px 24px 0px #00000013 |
| `--shadow-l` | 0px 16px 48px 0px #00000000 |
| `--cte-canvas` | #ffffff |
| `--cte-surface` | #fbfbfb |
| `--cte-surface-muted` | #f4f4f4 |
| `--cte-text` | #000000 |
| `--cte-text-muted` | #7d7d7d |
| `--cte-border` | #e7e7e733 |
| `--cte-accent` | #00c853 |
| `--cte-accent-text` | #000000 |
| `--cte-danger` | #fc032d |
| `--cte-focus` | #00c853 |
| `--cte-font` | "Timeless Grotesk", sans-serif |
| `--cte-font-size` | 17px |
| `--cte-font-weight` | 400 |
| `--cte-line-height` | 24px |
| `--cte-letter-spacing` | 0.01em |
| `--cte-detail-font-size` | 14px |
| `--cte-detail-line-height` | 19px |
| `--cte-detail-letter-spacing` | 0.01em |

## dark CSS variables

GraphicalProvider already defines these variables for this mode and carries them into portalled components. Use this table to verify the integration. Preserve its internal --theme-name value; do not rename it to match the project title. Keep application styles linked to these variables.

| Variable | Value |
| --- | --- |
| `--theme-name` | Felt |
| `--theme-icon-family` | Central |
| `--theme-icon-style` | outlined |
| `--theme-hugeicons-variant` | stroke-standard |
| `--theme-icon-weight` | initial |
| `--theme-icon-stroke-width` | initial |
| `--theme-icon-thin-display` | initial |
| `--theme-icon-light-display` | initial |
| `--theme-icon-regular-display` | initial |
| `--theme-icon-bold-display` | initial |
| `--toolbar-divider-bleed` | 0 |
| `--focus-ring-outline` | initial |
| `--icon-stroke-width` | var(--theme-icon-stroke-width, 2) |
| `--icon-light-display` | var(--theme-icon-light-display, none) |
| `--icon-regular-display` | var(--theme-icon-regular-display, inline) |
| `--icon-bold-display` | var(--theme-icon-bold-display, none) |
| `--motion-duration` | 200ms |
| `--motion-easing` | cubic-bezier(0.16, 1, 0.3, 1) |
| `--motion-type` | easing |
| `--motion-visual-duration` | 0.2 |
| `--motion-bounce` | 0.2 |
| `--motion-enabled` | 1 |
| `--motion-small-iterations` | infinite |
| `--motion-large-duration` | 360ms |
| `--motion-large-easing` | cubic-bezier(0.22, 1, 0.36, 1) |
| `--motion-large-type` | easing |
| `--motion-large-visual-duration` | 0.36 |
| `--motion-large-bounce` | 0.2 |
| `--motion-large-iterations` | infinite |
| `--motion-popup-scale` | 0.96 |
| `--motion-press-distance` | 1px |
| `--option-badge-background` | #00c853 |
| `--option-badge-foreground` | #000000 |
| `--navigation-active-foreground` | #000000 |
| `--emphasis-chart-fill` | #00c85333 |
| `--emphasis-balance-background` | #565656 |
| `--emphasis-rewards-background` | #2b2b2b |
| `--emphasis-icon-background` | #2b2b2b |
| `--emphasis-icon-foreground` | #ffffff |
| `--emphasis-type-background` | #2b2b2b |
| `--emphasis-type-foreground` | #ffffff |
| `--navigation-active-background` | #00c853 |
| `--surface-raised-image` | none |
| `--surface-raised-shadow` | 0 0 0 0 transparent |
| `--surface-recessed-image` | none |
| `--surface-recessed-shadow` | 0 0 0 0 transparent |
| `--space-zero` | 0px |
| `--space-xxs` | 6px |
| `--space-xs` | 12px |
| `--space-s` | 18px |
| `--space-m` | 25px |
| `--space-l` | 37px |
| `--space-xl` | 49px |
| `--space-xxl` | 74px |
| `--tracking-xs` | -0.02em |
| `--tracking-s` | -0.01em |
| `--tracking-m` | 0em |
| `--tracking-l` | 0.01em |
| `--tracking-xl` | 0.02em |
| `--size-xxs` | 12px |
| `--line-xxs` | 17px |
| `--letter-spacing-xxs` | 0.02em |
| `--display-size-xxs` | 12px |
| `--display-line-xxs` | 17px |
| `--display-letter-spacing-xxs` | 0.02em |
| `--size-xs` | 14px |
| `--line-xs` | 19px |
| `--letter-spacing-xs` | 0.01em |
| `--display-size-xs` | 14px |
| `--display-line-xs` | 19px |
| `--display-letter-spacing-xs` | 0.01em |
| `--size-s` | 17px |
| `--line-s` | 24px |
| `--letter-spacing-s` | 0.01em |
| `--display-size-s` | 17px |
| `--display-line-s` | 24px |
| `--display-letter-spacing-s` | 0.01em |
| `--size-m` | 19px |
| `--line-m` | 28px |
| `--letter-spacing-m` | 0em |
| `--display-size-m` | 19px |
| `--display-line-m` | 28px |
| `--display-letter-spacing-m` | 0em |
| `--size-l` | 28px |
| `--line-l` | 38px |
| `--letter-spacing-l` | -0.01em |
| `--display-size-l` | 28px |
| `--display-line-l` | 38px |
| `--display-letter-spacing-l` | -0.01em |
| `--size-xl` | 42px |
| `--line-xl` | 47px |
| `--letter-spacing-xl` | -0.01em |
| `--display-size-xl` | 42px |
| `--display-line-xl` | 47px |
| `--display-letter-spacing-xl` | -0.01em |
| `--size-xxl` | 57px |
| `--line-xxl` | 61px |
| `--letter-spacing-xxl` | -0.02em |
| `--display-size-xxl` | 57px |
| `--display-line-xxl` | 61px |
| `--display-letter-spacing-xxl` | -0.02em |
| `--radius-zero` | 0px |
| `--radius-xs` | 4px |
| `--radius-s` | 8px |
| `--radius-m` | 12px |
| `--radius-l` | 20px |
| `--radius-xl` | 32px |
| `--radius-full` | 9999px |
| `--border-none` | 0px |
| `--border-s` | 0px |
| `--border-m` | 0px |
| `--border-l` | 0px |
| `--border-default-color` | #3d3d3d33 |
| `--border-shadow-none` | 0 0 0 0 transparent |
| `--border-shadow-s` | 0 0 0 0 transparent |
| `--border-shadow-m` | 0 0 0 0 transparent |
| `--border-shadow-l` | 0 0 0 0 transparent |
| `--font-body` | "Timeless Grotesk", sans-serif |
| `--weight-body-regular` | 400 |
| `--weight-body-medium` | 500 |
| `--weight-body-heavy` | 600 |
| `--font-display` | "Timeless Grotesk", sans-serif |
| `--weight-display-regular` | 400 |
| `--weight-display-medium` | 500 |
| `--weight-display-heavy` | 600 |
| `--font-data` | "Timeless Grotesk", sans-serif |
| `--weight-data-regular` | 400 |
| `--weight-data-medium` | 500 |
| `--weight-data-heavy` | 600 |
| `--color-none` | transparent |
| `--color-1` | #00c853 |
| `--color-1-translucent` | #00c85366 |
| `--color-1-transparent` | #00c85333 |
| `--color-2` | #07376b |
| `--color-2-translucent` | #07376b66 |
| `--color-2-transparent` | #07376b33 |
| `--color-3` | #ffb8da |
| `--color-3-translucent` | #ffb8da66 |
| `--color-3-transparent` | #ffb8da33 |
| `--color-4` | #b6ebd8 |
| `--color-4-translucent` | #b6ebd866 |
| `--color-4-transparent` | #b6ebd833 |
| `--neutral-1` | #000000 |
| `--neutral-1-translucent` | #00000066 |
| `--neutral-1-transparent` | #00000033 |
| `--neutral-2` | #202020 |
| `--neutral-2-translucent` | #20202066 |
| `--neutral-2-transparent` | #20202033 |
| `--neutral-3` | #2b2b2b |
| `--neutral-3-translucent` | #2b2b2b66 |
| `--neutral-3-transparent` | #2b2b2b33 |
| `--neutral-4` | #3d3d3d |
| `--neutral-4-translucent` | #3d3d3d66 |
| `--neutral-4-transparent` | #3d3d3d33 |
| `--neutral-5` | #565656 |
| `--neutral-5-translucent` | #56565666 |
| `--neutral-5-transparent` | #56565633 |
| `--neutral-6` | #838383 |
| `--neutral-6-translucent` | #83838366 |
| `--neutral-6-transparent` | #83838333 |
| `--neutral-7` | #ababab |
| `--neutral-7-translucent` | #ababab66 |
| `--neutral-7-transparent` | #ababab33 |
| `--neutral-8` | #cfcfcf |
| `--neutral-8-translucent` | #cfcfcf66 |
| `--neutral-8-transparent` | #cfcfcf33 |
| `--neutral-9` | #f4f4f4 |
| `--neutral-9-translucent` | #f4f4f466 |
| `--neutral-9-transparent` | #f4f4f433 |
| `--neutral-10` | #ffffff |
| `--neutral-10-translucent` | #ffffff66 |
| `--neutral-10-transparent` | #ffffff33 |
| `--success` | #00906c |
| `--success-translucent` | #00906c66 |
| `--success-transparent` | #00906c33 |
| `--warning` | #ffea00 |
| `--warning-translucent` | #ffea0066 |
| `--warning-transparent` | #ffea0033 |
| `--error` | #fc032d |
| `--error-translucent` | #fc032d66 |
| `--error-transparent` | #fc032d33 |
| `--on-color-1` | #202020 |
| `--on-color-2` | #ffffff |
| `--on-color-3` | #000000 |
| `--on-color-4` | #000000 |
| `--on-success` | #000000 |
| `--on-warning` | #000000 |
| `--on-error` | #000000 |
| `--on-neutral-1` | #ffffff |
| `--on-neutral-2` | #ffffff |
| `--on-neutral-3` | #ffffff |
| `--on-neutral-4` | #ffffff |
| `--on-neutral-5` | #ffffff |
| `--on-neutral-6` | #000000 |
| `--on-neutral-7` | #000000 |
| `--on-neutral-8` | #000000 |
| `--on-neutral-9` | #000000 |
| `--on-neutral-10` | #000000 |
| `--shadow-none` | none |
| `--shadow-s` | 0px 2px 4px 0px #00000000 |
| `--shadow-m` | 0px 2px 6px 0px #0000000d, 0px 8px 24px 0px #00000013 |
| `--shadow-l` | 0px 16px 48px 0px #00000000 |
| `--cte-canvas` | #000000 |
| `--cte-surface` | #202020 |
| `--cte-surface-muted` | #2b2b2b |
| `--cte-text` | #ffffff |
| `--cte-text-muted` | #ababab |
| `--cte-border` | #3d3d3d33 |
| `--cte-accent` | #00c853 |
| `--cte-accent-text` | #202020 |
| `--cte-danger` | #fc032d |
| `--cte-focus` | #00c853 |
| `--cte-font` | "Timeless Grotesk", sans-serif |
| `--cte-font-size` | 17px |
| `--cte-font-weight` | 400 |
| `--cte-line-height` | 24px |
| `--cte-letter-spacing` | 0.01em |
| `--cte-detail-font-size` | 14px |
| `--cte-detail-line-height` | 19px |
| `--cte-detail-letter-spacing` | 0.01em |

## Authored component assignments

These are project edits. The [component reference](jds-system-components.md) includes the effective assignments with defaults and shared parts resolved.

```json
{
  "componentTokens": {
    "button:ghost:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:danger:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "input:default:rest": {
      "paddingX": "m",
      "background": "neutral-3",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:outline:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:primary:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "select:default:rest": {
      "paddingX": "m",
      "background": "neutral-3",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:secondary:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "combobox:default:rest": {
      "paddingX": "m",
      "background": "neutral-3",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "menu:default:part:option:rest": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "slider:default:part:thumb:rest": {
      "controlSize": "l"
    },
    "slider:default:part:track:rest": {
      "controlSize": "xl"
    },
    "switch:default:part:control:rest": {
      "radius": "l",
      "background": "neutral-5",
      "controlSize": "xl",
      "radiusTopLeft": "l",
      "radiusTopRight": "l",
      "radiusBottomLeft": "l",
      "radiusBottomRight": "l"
    },
    "combobox:default:part:option:rest": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "menu:default:part:option:selected": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "otp-field:default:part:input:rest": {
      "paddingX": "s",
      "paddingTop": "xs",
      "paddingLeft": "s",
      "paddingRight": "s",
      "paddingBottom": "xs"
    },
    "checkbox:default:part:control:rest": {
      "controlSize": "l"
    },
    "autocomplete:default:part:input:rest": {
      "paddingX": "s",
      "paddingTop": "s",
      "paddingLeft": "s",
      "paddingRight": "s",
      "paddingBottom": "s"
    },
    "autocomplete:default:part:option:rest": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "combobox:default:part:option:selected": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "autocomplete:default:part:popover:rest": {
      "radius": "s"
    },
    "autocomplete:default:part:option:selected": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    }
  },
  "componentVariants": {}
}
```
