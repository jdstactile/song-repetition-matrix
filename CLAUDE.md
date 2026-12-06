# Agent notes

## Internal labs use the JdS System theme

For UI work on internal labs and experiment pages (everything under `/admin`),
follow `GUI.md` and use the current theme with the `graphical-ui` skill. Follow
the workflow guidance in `GUI.md` for imports, editor changes, conversion, or
audits. Skills live in `.agents/skills/` (`graphical-ui`, `graphical-convert`,
`graphical-audit`, `graphical-cleanup`).

- Scope: labs only. The public site keeps its own design; do not apply this
  theme to public routes.
- Components: import from `@/components/graphical`; wrap a lab page in
  `LabShell` (or `LabScope` for chrome-only theming) from
  `@/components/labs/lab-shell`. The stylesheet is loaded by
  `app/admin/layout.tsx` via `app/admin/labs.css`.
- Fonts: the theme's roles use the site's own faces (Galeria for display and
  body, Praktikal for data), with the theme's sizes, weights, and tracking.
  Icons: Lucide (`lucide-react`).
- Reference: `/admin/ui` (dev only) renders every component.

## Text links lean on hover

Every text link on the public site uses the magnetic-lean hover with a colour
change to the brand green. Wrap the link's text in `<LeanLabel>` (or
`<LeanText text>` for computed strings) from `@/components/lean-text`, and give
the link `transition-colors hover:text-[#2CA152]`. Lean strength picks itself
from the font size, keeps underlines, and wraps inside paragraphs; don't pass
reach/lean/lift unless a link needs a different feel. Disc buttons
(`CircleButton`) and image links are not text links. Tune it in
`/admin/type-lab`.
