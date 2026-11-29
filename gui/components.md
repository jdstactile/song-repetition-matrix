# Component specifications

Each theme below includes a focused specification for every component in Graphical's preview catalog. Specifications combine the preview's resolved values with anatomy, geometry, state, and composition rules. Authored refinements are part of the target, not optional suggestions. Read the relevant files when building individual components; read every entry when setting up the full library.

Both setup choices include all specifications. When the full library is selected, components/graphical/ also contains the actual preview components, their shared styling runtime, styles.css, and the current theme.ts snapshot. Use that implementation directly and follow the component setup in base-ui.md; specifications explain and verify it, not replace it. The theme-and-skills choice includes no component source or component dependency installation; build or style components as needed. Follow the selected setup in GUI.md when present.

For a full installation, track every component below as implemented, reused and verified, or blocked with a concrete reason, and provide its import path. Also check the receiving version's [official Base UI catalog](https://base-ui.com/llms.txt) for supported additions; disclose components without a Graphical preview specification instead of claiming a verified visual match. Utility providers and hooks are integration tools, not standalone visual components.

Preserve the supplied assets and resolved styles. Free fallbacks can change appearance and must be disclosed. Honor the receiving app's dependency and review policies; only claim visual parity for what was actually verified.

## JdS System

[Theme foundations](themes/jds-system.md) · [Effective assignment tables](themes/jds-system-components.md)

- [Accordion](components/jds-system/accordion.md)
- [Alert dialog](components/jds-system/alert-dialog.md)
- [Autocomplete](components/jds-system/autocomplete.md)
- [Avatar](components/jds-system/avatar.md)
- [Button](components/jds-system/button.md)
- [Checkbox](components/jds-system/checkbox.md)
- [Checkbox group](components/jds-system/checkbox-group.md)
- [Collapsible](components/jds-system/collapsible.md)
- [Combobox](components/jds-system/combobox.md)
- [Context menu](components/jds-system/context-menu.md)
- [Dialog](components/jds-system/dialog.md)
- [Drawer](components/jds-system/drawer.md)
- [Field](components/jds-system/field.md)
- [Fieldset](components/jds-system/fieldset.md)
- [Form](components/jds-system/form.md)
- [Menu](components/jds-system/menu.md)
- [Menubar](components/jds-system/menubar.md)
- [Meter](components/jds-system/meter.md)
- [Navigation menu](components/jds-system/navigation-menu.md)
- [Number field](components/jds-system/number-field.md)
- [OTP field](components/jds-system/otp-field.md)
- [Popover](components/jds-system/popover.md)
- [Preview card](components/jds-system/preview-card.md)
- [Progress](components/jds-system/progress.md)
- [Radio](components/jds-system/radio.md)
- [Radio group](components/jds-system/radio-group.md)
- [Scroll area](components/jds-system/scroll-area.md)
- [Select](components/jds-system/select.md)
- [Separator](components/jds-system/separator.md)
- [Slider](components/jds-system/slider.md)
- [Switch](components/jds-system/switch.md)
- [Tabs](components/jds-system/tabs.md)
- [Text field](components/jds-system/input.md)
- [Toast](components/jds-system/toast.md)
- [Toggle](components/jds-system/toggle.md)
- [Toggle group](components/jds-system/toggle-group.md)
- [Toolbar](components/jds-system/toolbar.md)
- [Tooltip](components/jds-system/tooltip.md)
