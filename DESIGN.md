# Chrono Design System (DESIGN.md)

## 1. Visual Direction and Editorial Thesis
Chrono unifies its public web platform and application workspace under a single dark workbench design language (`.chrono-rework-shell`). The system pairs Swiss-editorial typographic proportion and asymmetric grids with calibrated dark surface layering, Chromium superellipse squircles, and monochromatic contrast. Public pages avoid decorative card bloat, gradient text, fake product mockups, and horizontal full-width divider lines, relying instead on tonal surface shifts, alignment, and negative space.

## 2. Typography and Scale
- **Display Voice:** `Stack Sans Headline` (`rw-font-display`, self-hosted in `public/fonts/stack-sans/`), falling back to `Inter Display` (`var(--font-heading)`).
- **Body Voice:** `Stack Sans Text`, falling back to `Inter Display` and `Inter`.
- **Technical Identifiers:** `DM Mono` (`var(--font-mono)` / `--rw-font-mono`, `tabular-nums`), reserved strictly for versions, package filenames, CLI commands, ports (`127.0.0.1:4789`), SHA256 verification commands, and issue/project identifiers.

### Scale
- **Hero Display (`h1`):** `clamp(3rem, 7vw, 6.25rem)`, `font-weight: 700`, `letter-spacing: -0.04em`, `line-height: 0.95`.
- **Section Display (`h2`):** `clamp(2rem, 4vw, 3.25rem)`, `font-weight: 600`, `letter-spacing: -0.035em`, `line-height: 1.02`.
- **Subsection Heading (`h3`):** `1.125rem` to `1.375rem`, `font-weight: 600`, `letter-spacing: -0.02em`, `line-height: 1.25`.
- **Body Copy:** `1rem` (`16px`), `line-height: 1.6`, `max-width: 60ch`, `color: #9ea4b0`.
- **Muted / Metadata Labels:** `0.75rem` to `0.8125rem`, `tabular-nums`, `color: #6c727f`.

## 3. Spatial Architecture and Surfaces
- **Container:** `max-w-[1440px]` centered, horizontal padding `px-6 md:px-12 lg:px-16`.
- **Surface Hierarchy (`.chrono-rework-shell`):**
  - Shell Ground: `#090a0d` (`--rw-bg-shell`)
  - Elevated Workbench Sheet (`.rw-workbench-sheet`): `#121317` (`--rw-bg-canvas`)
  - Tray / Layer 1 (`.rw-squircle-tray`): `#17191f` (`--rw-bg-layer-1`)
  - Card / Layer 2 (`.rw-squircle-card`): `#1c1e25` (`--rw-bg-layer-2`)
  - Elevated / Hover Layer 3: `#242730` (`--rw-bg-layer-3`)
- **Borders:** `#262932` (`--rw-border`), subtle `#20222b` (`--rw-border-subtle`), strong `#323642` (`--rw-border-strong`).
- **Inks:** `#f1f3f5` primary, `#9ea4b0` secondary, `#6c727f` muted.
- **Primary CTA:** `#f1f3f5` background with `#0c0d10` text (hover `#ffffff`).
- **Geometry:** Superellipse squircle hierarchy (`.rw-squircle-shell`, `.rw-workbench-sheet`, `.rw-squircle-card`, `.rw-squircle-tray`, `.rw-squircle-control`, `.rw-squircle-badge`) imported from `src/components/rework/tokens.css`.
- **Flowless Continuity:** Zero full-width `border-b` or `border-t` rules under headers or above footers, and zero `divide-y` list dividers. Separate regions using tonal shifts (`#090a0d` vs `#121317` workbench sheets vs `#17191f` trays) and vertical rhythm (`py-24 md:py-36`).
- **Asymmetric Composition:** Alternate proportions across sections (`12-col` hero with spec tray, `4 col / 8 col` sticky product index, `5 col / 7 col` offline workbench band, modular installer split, `5 col / 7 col` docs and FAQ accordion). All layouts are left-aligned (`text-left items-start`).

## 4. Responsiveness, Popovers, and Accessibility
- **Mobile-first (`375px` to `2560px`):** Stack text descriptions and secondary actions vertically on small screens (`flex flex-col gap-4 md:flex-row md:items-start md:justify-between`) and set `min-w-0` on all flex children holding text or badges.
- **Touch Targets:** Minimum `44x44px` (`min-h-[44px]`) on buttons, links, tabs, and accordion headers.
- **Top-Layer Popovers:** Language and compact selectors use `.rw-portal-surface` and `.rw-anchor-popover` with opaque `#1a1c23` surfaces, `#323642` borders, and explicit `Stack Sans Text` typography.
- **Semantic Hierarchy:** Ordered `h1 -> h2 -> h3` headings, `<header>`, `<nav>`, `<main>`, `<footer>`, `aria-expanded`, and `:focus-visible` outlines.

## 5. Content and Motion Discipline
- **Real Product Facts Only:** Copy describes authentic Chrono v3.0.0 capabilities (Projects, Issues, Milestones, Costs/DDT, Clients CRM, 25 Nodes connectors, 17 MCP tools, local SQLite `chrono.db`, `chrono-connector` on `127.0.0.1:4789`, and the Unified Windows Bundle installer).
- **Zero AI Copywriting:** No em dashes, no en dashes, no semicolons in prose or comments, no mid-dot metadata strings, no uppercase eyebrow labels above headings, no fabricated metrics, and no emoji.
- **Motion Grammar:** `motion/react` with `useReducedMotion()` for subtle hero entry and scroll progress hairline (`useScroll` + `useSpring`), paired with `.t-acc` (`grid-template-rows`) accordions and `.rw-plane-tablist` anchor-positioned tabs using `--duration-*` and `--ease-*` tokens. Never use wildcard transition properties.
