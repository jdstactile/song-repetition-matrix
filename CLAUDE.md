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
