<p align="left">
  <img src="docs/assets/chrono_readme_bg.png" alt="Chrono - Issues, workflows, and delivery in one workspace." width="100%" />
</p>

<p align="left">
  <img src="https://img.shields.io/badge/Version-3.0.0-111111?style=flat" alt="Chrono 3.0.0" />
  <img src="https://img.shields.io/badge/Next.js_15-000000?style=flat&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Tauri_2-FFC131?style=flat&logo=tauri&logoColor=black" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/License-MIT-gray?style=flat" alt="MIT License" />
</p>

**Chrono v3.0** is an open-source, self-hostable workspace for engineering and product teams. It combines keyboard-first issue tracking, milestone roadmaps, a pluggable automation workflow engine (**Nodes**), centralized **Clients CRM**, project **Cost Ledger & DDT PDF export**, team **RBAC profiles**, custom per-workspace **SMTP delivery**, and local **Rust sync tooling** (`chrono-connector`) on top of PostgreSQL Row Level Security.

<p align="left">
  <img src="docs/screenshots/home.png" alt="Chrono v3.0 Projects Workspace Overview" width="100%" />
</p>

## <img src="docs/assets/icons/layers.svg" width="18" height="18" align="absmiddle" /> Projects Workbench & Delivery Tracking

Chrono organizes multi-workspace delivery around a persistent left project tree and high-density operational views:

- **Projects & Milestones**: Project Home with rich Markdown briefs, external repository links, custom SVG symbols (`331+` icons) or uploaded artwork, project covers, member assignments, client links, and real-time color-coded completion rings (`0-25%` red, `25-50%` orange, `50-75%` green, `75-99%` sky blue, `100%` blue).
- **Issues & Kanban**: Sequential project identifiers, priority levels, story point estimates, interactive Kanban columns, list/table views, slide-out editing drawers, immutable activity logs, and global command palette (`Cmd+K` / `Ctrl+K`).
- **Focus & Personal Rituals**: Four-quadrant Eisenhower matrix, weekly habit tracker, calendar view, and a Pomodoro timer tied directly to workspace issues.
- **ExtPackets Asynchronous Viewers**: Dynamic client loading of `@cristianobleve/*` packages (`PdfVisualizer`, `PdfCompiler`, `ExtPlayer`, `ExtAudio`, `ExtLightbox`, `ExtUploader`) for inspecting PDFs, HLS/MP4 media, and uploaded attachments directly inside the workspace.

<p align="left">
  <img src="docs/screenshots/project_detail.png" alt="Chrono Project Home, Milestones and Completion Rings" width="100%" />
</p>

## <img src="docs/assets/icons/cpu.svg" width="18" height="18" align="absmiddle" /> Pluggable Nodes & Full-Page Workflow Builder

Chrono includes an event-driven automation engine connecting issue, milestone, cost, and client events to external tools and internal webhooks.

<p align="left">
  <img src="docs/screenshots/nodes_workflows.png" alt="Chrono Nodes Active Workflows" width="100%" />
</p>

- **25 Built-In Connectors & Multi-Instance Setups**: Includes `Chrono Core`, `Discord`, `Telegram Bot`, `Slack`, `Gmail`, `Custom SMTP`, `WhatsApp`, `Fatture in Cloud`, `GitHub`, `GitLab`, `Vercel`, `Supabase`, `Stripe`, `Linear`, `Notion`, `Google Workspace`, `Cloudflare`, `ExtPackets PDF`, `ExtPackets Media`, `AI Parser`, `HTTP/Webhook`, and `Custom Tool` (`My Custom Tool #N` with custom URL endpoints and custom SVG/PNG logos). Each provider supports multiple saved configurations (for example separate production and staging setups).

<p align="left">
  <img src="docs/screenshots/nodes_plugins.png" alt="Chrono Nodes 25 Connectors and Custom Tools Catalog" width="100%" />
</p>

- **Full-Page Workflow Builder (`/nodes/new` & `/nodes/[nodeId]`)**: Dual visual blocks editor and JSON mode with drag-and-drop workflow JSON import, live clickable context variable chips (`{{trigger.*}}` and `{{steps.<index>.*}}`), and step reordering.
- **Rich Text, Markdown & HTML Messaging**: Native formatting selectors for **Telegram Bot** (`parseMode`: `plain`, `markdown`, `HTML`, `MarkdownV2` on `send_message` and `send_document_or_link`) and **Email** (`Gmail` / `Custom SMTP` `format`: `plain`, `markdown`, `html` generating RFC `multipart/alternative` MIME payloads and optional `Reply-To`), paired with a contextual formatting toolbar and an isolated `<iframe sandbox="">` live preview.

<p align="left">
  <img src="docs/screenshots/nodes_builder.png" alt="Chrono Full-Page Workflow Builder with Variable Chips and Sandboxed Email Preview" width="100%" />
</p>

- **Security & Live Execution Traces**: Plugin credentials are encrypted server-side with **AES-256-GCM** (`NODES_ENCRYPTION_KEY`, with legacy key fallback compatibility). Inbound webhooks verify **HMAC SHA-256** signatures, outbound HTTP requests block SSRF loopback/private ranges, and live execution runs stream step progress with `X/Y` counters and per-step diagnostic logs.

<p align="left">
  <img src="docs/screenshots/nodes_traces.png" alt="Chrono Nodes Real-Time Execution Traces and Logs" width="100%" />
</p>

## <img src="docs/assets/icons/globe.svg" width="18" height="18" align="absmiddle" /> Clients CRM, Cost Ledger & DDT Export

- **Centralized Clients Directory (`/clients`)**: Manage Companies (`Azienda / Ente`) and Individuals (`Persona Fisica`) with VAT/Tax IDs, SDI codes, PEC emails, contact details, custom client logos, and multi-entity project linking. Individuals linked to a company automatically inherit corporate billing fields while allowing local overrides.
- **Company Registry Enrichment & Fatture in Cloud**: Autocomplete company profiles and logos from public registries and domains (EU VIES VAT, GLEIF LEI, Wikidata, OpenAPI.it, Brandfetch, Logo.dev) or import existing records directly from Fatture in Cloud.
- **Project Costs & DDT PDF (`/costs`)**: Track billable and operational expenses linked to projects and clients, export PDF Delivery Notes (DDT), and inspect compiled documents with `PdfVisualizer` and `PdfCompiler`.

<p align="left">
  <img src="docs/screenshots/clients_crm.png" alt="Chrono Centralized Clients CRM Directory" width="100%" />
</p>

## <img src="docs/assets/icons/shield.svg" width="18" height="18" align="absmiddle" /> Profiles, RBAC & Custom Workspace SMTP

- **Member Profiles & Presence (`/u/[username]` & `/@username`)**: Custom member banners, availability status (`online`, `away`, `busy`, `offline`), status notes, assigned issues, and associated projects. Administrative fields and sensitive records are filtered server-side by workspace role (`owner`/`admin` vs collaborator).
- **Per-Workspace SMTP Relays (`/api/workspace/smtp`)**: Configure custom SMTP hosts, ports, `TLS` / `STARTTLS` encryption modes, sender identity, and live connection verification per workspace alongside a fallback system relay.

## <img src="docs/assets/icons/terminal.svg" width="18" height="18" align="absmiddle" /> Rust Connector (`chrono-connector`), REST API v1 & MCP

- **Local Rust Sync Daemon (`127.0.0.1:4789`)**: The local `chrono-connector` daemon and CLI (`chrono.mjs`) cache requests, coalesce step telemetry, resize and compress raster images into lossless WebP locally with Lanczos3, and sync plans, milestones, issues, comments, and media directly to Supabase Postgres and the `chrono-media` bucket without consuming Vercel serverless bandwidth.
- **REST API v1 & Branded Media Proxy**: Versioned `/api/v1/*` endpoints authenticated via scoped workspace API keys (`chn_*`), plus `/media/*` signed/canonical proxy routes backed by Supabase Storage.
- **Embedded MCP Server & AI Triage**: Run `npm run mcp` to connect local agents (Claude Desktop, Cursor, Antigravity) directly to workspace issues and roadmaps, or import multi-project roadmaps from structured Markdown files.

## <img src="docs/assets/icons/database.svg" width="18" height="18" align="absmiddle" /> Architecture & Tenant Isolation

Chrono enforces multi-tenant boundaries inside PostgreSQL on Supabase via Row Level Security policies (`chrono_is_workspace_member`). Every query for projects, issues, clients, cost entries, node connections, workflows, execution runs, and storage objects validates workspace membership at the database layer alongside Zod request validation in API route handlers.

<p align="left">
  <img src="docs/screenshots/architecture.png" alt="Chrono System Architecture and Multi-Tenant Isolation" width="100%" />
</p>

## <img src="docs/assets/icons/command.svg" width="18" height="18" align="absmiddle" /> Desktop Companion (Windows)

The standalone Tauri 2 desktop packages for Windows x64 (`Chrono_2.1.0_x64-setup.exe`, `chrono_desktop.exe`, `Chrono_2.1.0_x64_en-US.msi`) remain available on Winget and GitHub Releases while the `v3.0` standalone binaries are finalized:

```powershell
winget install Cristiano.Chrono
```

Prebuilt Windows installers and checksums are published on [GitHub Releases](https://github.com/cristianobleve/chrono/releases).

## <img src="docs/assets/icons/sliders.svg" width="18" height="18" align="absmiddle" /> Getting Started & Environment Setup

Chrono requires **Node.js 18.18+** (or Node 20/22 LTS), npm, and a Supabase project (Supabase Cloud or local Supabase CLI).

```bash
git clone https://github.com/cristianobleve/chrono.git
cd chrono
npm install
cp .env.example .env.local
```

Configure the environment variables in `.env.local` (and in your Vercel Project Settings under **Secret** for sensitive keys):

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | HTTPS endpoint of the Supabase project |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anonymous key for client Supabase auth and queries |
| `SUPABASE_URL` | Yes | Server-side Supabase URL for API routes |
| `SUPABASE_SECRET_KEY` | Yes (Secret) | Service role secret key for admin queries and storage |
| `NODES_ENCRYPTION_KEY` | Recommended (Secret) | Dedicated AES-256-GCM key for Nodes credentials (falls back to `SUPABASE_SECRET_KEY` if omitted, must match across environments) |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical web origin of your deployment (e.g. `https://chrono.your-domain.com`) |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Optional | Canonical base URL for the `/media` proxy |
| `GEMINI_API_KEY` | Optional (Secret) | Server default key for Chrono Agent and `AI Parser` node |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | Optional (Secret) | System fallback SMTP relay when a workspace has no custom SMTP setup |
| `SMTP_ENCRYPTION` / `SMTP_TLS_REJECT_UNAUTHORIZED` | Optional | Transport security mode (`tls`, `starttls`, `none`) and TLS verification flag |
| `OPENAPI_IT_API_KEY` / `BRANDFETCH_CLIENT_ID` / `LOGODEV_PUBLIC_KEY` | Optional (Secret) | Optional enrichment providers for the Clients CRM lookup |
| `AI_ALLOWED_BASE_URLS` | Optional | Comma-separated allowlist for custom OpenAI-compatible agent endpoints |

## <img src="docs/assets/icons/server.svg" width="18" height="18" align="absmiddle" /> Supabase Migrations

All tables, indexes, and RLS policies live in `supabase/migrations/`. When upgrading to Chrono v3.0, apply all migrations in chronological order (`20260831*` through `20261227030000_project_clients.sql`):

```bash
npx supabase db push
```

Or run the SQL files in order inside the Supabase SQL Editor, notably including the latest additions:

- `20261226000000_nodes_and_costs.sql`
- `20261227000000_clients_crm.sql`
- `20261227010000_profile_presence.sql`
- `20261227020000_project_members.sql`
- `20261227030000_project_clients.sql`

Configure **Authentication -> Providers** (Email, GitHub, Google) and **URL Configuration** (`Site URL` and redirect wildcards such as `http://localhost:3000/**` and your Vercel domain) in Supabase Dashboard.

## <img src="docs/assets/icons/code.svg" width="18" height="18" align="absmiddle" /> Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Starts Next.js development server with Turbopack |
| `npm run build` | Builds the Next.js production bundle and checks TypeScript types |
| `npm run start` | Runs the compiled production server |
| `npm run mcp` | Starts the embedded Model Context Protocol stdio server |
| `npm run desktop:build` | Builds the Tauri Windows companion application |

## <img src="docs/assets/icons/book.svg" width="18" height="18" align="absmiddle" /> License

Chrono is open-source software licensed under the MIT License.
