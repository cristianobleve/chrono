# Chrono Design System (DESIGN.md)

## 1. Visual Direction and Structural Grammar
Chrono separates the public marketing and editorial documentation site from the internal workspace app (`Operate` vs `Persuade`/`Read`), keeping one disciplined monochromatic palette:
- **Public Site (`/` and marketing/legal routes):** Flat monochrome zinc/stone ground (`#09090b`), crisp `1px` `border-zinc-800` structural hairlines between bands, genuine product screenshots (`public/screenshots/*.webp`), and a linear SVG offline architecture diagram. Avoids rounded box nesting, glowing badges, colored legal status pills, or footer cards.
- **Internal Workspace (`/issues`, `/projects`, `/nodes`, `/settings`):** Dark workbench layer hierarchy (`.chrono-rework-shell`, `.rw-squircle-*`) defined in `src/components/rework/tokens.css`.

## 2. Typography and Scale
- **Display Voice:** `Stack Sans Headline` (`rw-font-display`), falling back to `Inter Display`.
- **Body Voice:** `Stack Sans Text` and `Inter Display`.
- **Technical Monospace:** `DM Mono`, `tabular-nums`, used strictly for CLI commands, SHA256 verification snippets, storage keys, ports, and code tables.

### Scale (Public Site)
- **Hero Display (`h1`):** `clamp(2.5rem, 5.5vw, 4.75rem)`, `font-weight: 600`, `letter-spacing: -0.02em`, `line-height: 1.08`.
- **Section Display (`h2`):** `clamp(1.85rem, 3.6vw, 3rem)`, `font-weight: 600`, `letter-spacing: -0.02em`, `line-height: 1.1`.
- **Body Copy:** `1rem` (`16px`), `line-height: 1.6`, `max-width: 60ch`, `color: #a1a1aa` (`zinc-400`).
- **Editorial Reading Column (`/privacy`):** Single centered `max-w-3xl` column with flat `border-b border-zinc-800` tables.

## 3. Accessibility, Code Blocks, and Privacy Discipline
- **Full-Width Command Bars:** CLI snippets and PowerShell `Get-FileHash` sit inside horizontal overflow containers (`flex-1 min-w-0 overflow-x-auto`) paired with a separated `shrink-0 border-l border-zinc-800` Copy button so text never truncates or collides.
- **Monochrome GDPR Controls:** `/privacy`, `CookieBanner`, and `CookiePreferencesDialog` keep neutral zinc/white/black contrast only, pre-emptive script blocking until consent, and full key visibility without ellipsis clipping.
- **Keyboard and Motion:** Minimum `44x44px` touch targets, `:focus-visible` contrast rings, and `prefers-reduced-motion: reduce` support across scroll hairlines and CSS accordions.
