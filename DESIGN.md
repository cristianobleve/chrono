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

## 4. Local Rust Connector Workbench and Setup Wizard (`/ui`, `/setup`)
- **Surface Architecture:** Self-hosted Rust HTTP daemon serving `/ui` (`Overview`, `Database`, `Settings`, `Logs`) and `/setup` (`Why Chrono Connector`, `Initial Setup`, `Review Imported Configuration`, `Choose Database Connection`, `Cloud / Local / Offline` DB subpages, `Choose Media Storage`, `Remote / Local Directory` subpages, `Sync & Security Rules`, `Configuration Ready`).
- **Palette & Fonts:** Dark obsidian `#090a0d` shell, `#0d0e11` rounded canvas (`1px solid rgba(255,255,255,0.12)`), `#121317` form panels, `#1b1d24` choice/feature pills, `#e1e2e4` inverted light card contrast with `#090a0d` ink for Guided Setup, self-hosted `Stack Sans Headline`, `Stack Sans Text`, `Inter Display`, and `DM Mono`.
- **Motion & Interaction:** Normal-flow responsive layout (`body.is-setup-open`), `transitions-dev` / `transitions-polish` directional forward/back transitions (`cubic-bezier(0.22, 1, 0.36, 1)`), 24ms staggered reveals, `ChronoSelect` popover menus, `ChronoSlider` synced controls, `stroke-dasharray` SVG draw checks, error shake, and `prefers-reduced-motion: reduce`.

## 5. Local Rust Windows Installer (`tools/chrono-installer`)
- **Surface Architecture:** Frameless `780x560` WebView2 desktop installer (`chrono://localhost/`) supporting standalone or combined installation (`Chrono Desktop and Connector`, `Chrono Desktop Only`, `Chrono Connector Only`), destination/shortcut configuration, live extraction + SHA-256 verification, completion launch toggles, and clean uninstall without touching external `.gemini` paths.
- **Palette & Fonts:** Matches Chrono Connector obsidian surfaces (`#090a0d` shell, `#0d0e11` rounded canvas, `#14161b` controls, `#e1e2e4` light-inverted active component selector, `#8a909d` AA-compliant muted ink) with self-hosted `Stack Sans Headline`, `Stack Sans Text`, and `DM Mono`.
