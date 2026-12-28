# Chrono Design System (DESIGN.md)

## 1. Visual Direction and Structural Grammar
Chrono separates the public marketing and editorial documentation site from the internal workspace app (`Operate` vs `Persuade`/`Read`):
- **Public Site (`/`, `/product`, `/method`, `/security`, `/resources`, `/download`, `/installer`, `/privacy`, `/terms`):** Bright pure-white gallery paper (`#ffffff`) paired with crisp ink (`#0a0a0a`), neutral stone (`#f4f4f4`), subtle `rgba(0,0,0,0.08)` hairline dividers, soft multi-layer card shadows (`--hl-card`, `--hl-lift`, `--hl-lift-lg`), pointer-reactive `@lucasmarkes/hairline` isometric figures above a fading radial dot-lattice floor, a restrained emerald signal (`#059669`), and sticky left `TreeRail` navigation across technical and legal documentation routes.
- **UI Foundation:** `@astryxdesign/core` + `@astryxdesign/theme-neutral` wired via cascade layers (`src/app/layers.css` + `@layer` imports in `src/app/globals.css`), wrapped in `<Theme mode="light">` for public pages and `<LinkProvider>`.
- **Internal Workspace (`/issues`, `/projects`, `/nodes`, `/settings`):** Dark workbench layer hierarchy (`.chrono-rework-shell`, `.rw-squircle-*`) defined in `src/components/rework/tokens.css`.

## 2. Typography and Scale
- **Public Display & Body:** `Geist` (`--font-sans`) with `DM Mono` (`tabular-nums`) for CLI pills, live Hairline readouts, SHA256 verification snippets, and storage key tables.
- **Hero Display (`h1`):** `clamp(1.9rem, 4vw, 2.75rem)`, `font-weight: 500`, `letter-spacing: -0.03em`, `line-height: 1.12`.
- **Reading Container (`/` and subpages):** Centered `max-w-[1080px]` outer canvas, with editorial columns (`max-w-[680px]` / `max-w-3xl`) paired with a sticky `200px` `TreeRail`.

## 3. Kinetic Choreography & Accessibility
- **Entrance and Interaction:** Staggered blur+fade+rise hero choreography (`.hl-rise`), tactile `.hl-press` active scale (`0.96`), CSS spring `Copy` -> `Check` icon crossfade (`.hl-spring-icon`), sequential SVG cube stroke draw on hover (`.hl-cube-link`), and live `intensity` + `play` controls for isometric Hairline figures. All motion respects `prefers-reduced-motion: reduce`.
- **Bilingual Switcher (`ITA` / `ENG`):** Compact accessible segmented control in header and footer synced across all routes via `useTranslation()`.
- **GDPR Controls:** `/privacy`, `CookieBanner`, and `CookiePreferencesDialog` maintain sober monochrome contrast, pre-emptive script blocking until consent, and full key visibility without ellipsis clipping.
