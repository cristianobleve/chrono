# Chrono Design System (DESIGN.md)

## 1. Visual Direction & Editorial Thesis
Chrono adopts a Swiss-editorial, typographic-first design system built on structural clarity, asymmetric proportion, and monochromatic restraint. Every marketing surface rejects decorative SaaS card grids, fake UI mockups, and ambient gradients in favor of monumental typography, rigid 1px structural hairlines, and generous negative space.

## 2. Typography & Scale
- **Display Voice:** `Inter Display` (self-hosted in `public/fonts/InterDisplay-*.woff2`, mapped to `var(--font-heading)`), paired with `Stack Sans Text` / `Stack Sans Headline` / `Stack Sans Notch` in the workspace shell.
- **Body Voice:** `Geist` (mapped to `var(--font-sans)`).
- **Technical Data:** `DM Mono` (mapped to `var(--font-mono)`), reserved strictly for identifiers, keyboard shortcuts, CLI commands, ports/hosts, and tabular metrics.

### Scale
- **Hero Display (`h1`):** `clamp(3.25rem, 7.5vw, 7rem)`, `font-weight: 700`, `letter-spacing: -0.04em`, `line-height: 0.95`.
- **Section Display (`h2`):** `clamp(2rem, 4vw, 3.5rem)`, `font-weight: 600`, `letter-spacing: -0.035em`, `line-height: 1.02`.
- **Subsection Heading (`h3`):** `1.125rem` to `1.25rem`, `font-weight: 600`, `letter-spacing: -0.02em`, `line-height: 1.25`.
- **Body Copy:** `1rem` (`16px`), `line-height: 1.6`, `max-width: 60ch`, `color: #a1a1aa`.
- **Metadata / Table Labels:** `0.75rem` (`12px`), `tabular-nums`, `color: #71717a`.

## 3. Spatial Architecture & Grid
- **Container:** `max-w-[1440px]` centered, horizontal padding `px-6 md:px-12 lg:px-16`.
- **Vertical Rhythm:** Full-viewport hero (`min-h-[calc(100vh-5rem)]`), generous section padding (`py-28 md:py-40`), separated by `1px` structural borders (`#222227`).
- **Asymmetric Composition:** Alternate proportions across consecutive sections (`8 col / 4 col` hero split, `4 col / 8 col` sticky index, `12 col` 3-stage operational table, `5 col / 7 col` specs and FAQ accordion). Never repeat identical card grids or centered layouts.
- **Alignment:** Strict left-aligned editorial hierarchy (`text-left items-start`).

## 4. Palette
- **Ground:** `#08080a`
- **Surface Hover / Active Row:** `#101014`
- **Structural Hairline:** `#222227` (hover `#34343c`)
- **Primary Ink:** `#fafafa`
- **Secondary Ink:** `#a1a1aa`
- **Muted Ink:** `#71717a`
- **Primary Action:** `#ffffff` background with `#08080a` text (hover `#e4e4e7`)
- **Functional Focus Accent:** `#38bdf8` (focus ring and text selection only)

## 5. Content & Asset Discipline
- **Zero Fake Mockups:** No invented product dashboards, fake terminal windows, decorative SVG illustrations, or placeholder charts.
- **Zero AI Copywriting:** No em-dashes, no en-dashes, no semicolons in prose, no mid-dot metadata strings, no uppercase eyebrow labels above headings, and no emoji.
- **Touch & Accessibility:** Minimum `44x44px` interactive touch targets on mobile, semantic HTML5 landmarks, WCAG AA contrast, and visible `:focus-visible` outlines.

## 6. Motion Grammar
- **Entrance:** Masked line reveals (`overflow-hidden` + `y` translation) using physical exponential ease-out `cubic-bezier(0.16, 1, 0.3, 1)`.
- **Scroll Choreography:** Subtle scroll-linked progress hairline via `useScroll` / `useTransform`.
- **CSS Transitions:** Tokenized via `--duration-*`, `--ease-*`, `--distance-*` in `globals.css`. No `transition-all`. Respects `prefers-reduced-motion: reduce`.
