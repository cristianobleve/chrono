# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Self-hosted operators and engineering teams running Chrono web and desktop workspaces.
- **Expansion horizon:** External technical teams adopting Chrono as an open-source, self-hosted workspace, scaling toward broader multi-organization deployments.

## Product Purpose

Chrono unifies software project planning, issue execution, milestone roadmaps, and personal productivity rituals inside a single keyboard-first workspace, paired directly with AI agent automation and local low-overhead synchronization.

## Positioning

- **Team delivery meets personal focus:** Combines Kanban/list issue tracking, milestone roadmaps and timelines, a 4-quadrant Eisenhower matrix, a weekly habit tracker, and a ticket-linked Pomodoro timer in one system.
- **AI-native sync with zero Vercel waste:** Ships with an embedded Model Context Protocol server, versioned `/api/v1` endpoints, workspace AI assistants (Gemini, OpenAI, Groq), and the local pure-Rust `chrono-connector` tray daemon (`127.0.0.1:4789`) handling request caching, patch coalescing, lossless WebP optimization, and direct Supabase Postgres/Storage sync.
- **Tenant-isolated cloud plus Windows desktop:** Enforces workspace boundaries at the PostgreSQL layer via Supabase RLS, supports custom Nodemailer SMTP relays for invitations and recovery, and provides an offline-first Tauri 2 Windows companion backed by local SQLite.

## Operating Context

- **Live deployment:** Self-hosted Next.js web app (Vercel, Node.js, or Docker) connected to Supabase Cloud or local PostgreSQL, documented in [README.md](../README.md).
- **Desktop and local connector environment:** Windows 10/11 desktop package (`Cristiano.Chrono` on Winget, NSIS/MSI/portable builds) backed by local SQLite, plus the standalone `chrono-connector` Windows tray daemon syncing local projects cleanly.
- **Asset infrastructure:** Self-hosted fonts (`Inter Display`, `Stack Sans`) and static media bundled directly or proxied via configurable `/media` or R2 endpoints.

## Capabilities and Constraints

- **Technical foundation:** Next.js 15 App Router, strict TypeScript, Tailwind CSS, Zustand, Supabase (Auth, PostgreSQL RLS, Realtime, Storage), Nodemailer SMTP, Reicon vector icons, Driver.js onboarding, and Tauri 2.12 (`src-tauri/`).
- **Scalability trajectory:** Architecture decisions must support scaling smoothly from personal/small-team usage on one live instance to open-source self-hosting and multi-organization workloads. Prioritize paginated sync queries, strict RLS scoping, zero hardcoded single-owner assumptions in invites/profiles/auth, and routing bulk automation and image processing through `chrono-connector` to protect Vercel serverless budgets.
- **Security and copy boundaries:** Never leak `SUPABASE_SECRET_KEY` or `service_role` tokens into client code or tracked configs. Keep copy direct and free of fabricated metrics, fake testimonials, decorative placeholder widgets, emoji clutter, em dashes, en dashes, or semicolons in UI prose.

## Brand Commitments

- **Identity:** Chrono across web, Windows desktop, transactional email templates, and system tray tooling.
- **Owned media and typography pipeline:** Prefer self-hosted bundled fonts and configurable object storage/media proxies (`/media`, S3/R2) with lossless WebP optimization rather than third-party asset bloat.
- **Custom SMTP readiness:** Keep workspace invites, password resets, and welcome emails functional via user-configured SMTP relays with safe local fallback when SMTP credentials are absent.

## Evidence on Hand

- Self-hostable web deployment configured via environment variables.
- Full repository implementation across Next.js routes, Supabase migrations (`supabase/migrations/`), Tauri desktop app (`src-tauri/`), Winget manifest (`packaging/winget/`), release notes ([v2.0.0](releases/v2.0.0.md), [v3.0.0](releases/v3.0.0.md)), local Rust connector (`tools/chrono-connector/`), and product screenshots (`docs/screenshots/`).
- **Explicit absences (do not invent):** No third-party enterprise customer logos, customer testimonials, SLA uptime claims, or billing tiers exist for external sales proof.

## Product Principles

1. **Protect serverless bandwidth at the architecture level:** Route routine agent telemetry, coalesced updates, and raster image encoding through local `chrono-connector` directly to Supabase.
2. **Isolate tenants inside the database:** Enforce membership and workspace role boundaries (`owner`, `admin`, `member`, `guest`) consistently across Postgres RLS, API routes, public profiles, and realtime subscriptions.
3. **Connect high-level roadmaps to daily focus:** Link milestones, issues, Eisenhower quadrants, habits, and Pomodoro sessions without splitting workflows across separate apps.
4. **Engineer for clean self-hosted growth:** Keep schemas, environment configuration, SMTP templates, and multi-workspace switching ready for external teams and open-source contributors.
5. **Respect real user content:** Present genuine project states, concise actionable errors, and functional empty states rather than decorative filler.

## Accessibility & Inclusion

- Keyboard-first flows (`Cmd/Ctrl+K` command menu, layered `Escape` modal dismissal, `Cmd/Ctrl+Enter` modal submission), semantic `role="dialog"` modals, visible `:focus-visible` states, WCAG AA text contrast, and `prefers-reduced-motion: reduce` compliance.
- Built-in multi-language UI support covering English (`en`), Italian (`it`), Spanish (`es`), French (`fr`), German (`de`), and Russian (`ru`).
