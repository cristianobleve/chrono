# Chrono v3.0.0

Web Platform major release for Chrono (`https://chrono.cristianobleve.com`). Standalone Windows desktop binaries remain on `v2.1.0` and will be updated to `v3.0.0` in a dedicated desktop release.

## Highlights

- **Plane-Style Workbench UI**: Persistent workspace sidebar with nested project trees, custom Chrono wordmark SVG, bespoke project covers, `331+` symbols, real-time color completion rings (`0-25%` red, `25-50%` orange, `50-75%` green, `75-99%` sky blue, `100%` blue), and stale-while-revalidate async data loading.
- **Full-Page Workflow Builder & 25 Plug-In Nodes**: Dedicated `/nodes/new` and `/nodes/[nodeId]` builder with clickable `{{trigger.*}}` and `{{steps.<idx>.*}}` variable chips, dual Visual/JSON editor, drag-and-drop workflow JSON uploader, multi-instance provider setups, custom REST tools (`My Custom Tool #N` with custom logos), and live `X/Y` step execution traces.
- **Rich Text, Markdown & HTML Node Actions**: Added `parseMode` (`plain`, `markdown`, `HTML`, `MarkdownV2`) for Telegram Bot and `format` (`plain`, `markdown`, `html`) plus `replyTo` for Gmail and Custom SMTP with RFC `multipart/alternative` MIME encoding, HTML sanitization, contextual formatting toolbar, and `<iframe sandbox="">` live preview.
- **Clients CRM & Cost Ledger / DDT**: Centralized `/clients` directory supporting Companies and Individuals with corporate inheritance, registry/domain enrichment (VIES, GLEIF, Wikidata, OpenAPI.it, Brandfetch, Logo.dev), Fatture in Cloud import, and `/costs` DDT PDF export powered by asynchronous `@cristianobleve/*` ExtPackets viewers (`PdfVisualizer`, `PdfCompiler`, `ExtPlayer`, `ExtAudio`, `ExtLightbox`, `ExtUploader`).
- **RBAC Member Profiles & Custom Workspace SMTP**: Role-aware `/u/[username]` (`/@username`) profiles with presence indicators and encrypted per-workspace Nodemailer SMTP settings (`TLS` / `STARTTLS` + connection test).

## Upgrade Notes (Supabase & Vercel)

1. Apply new SQL migrations through `supabase/migrations/20261227030000_project_clients.sql` (`20261226000000_nodes_and_costs.sql` plus all `20261227*` files).
2. Ensure `NODES_ENCRYPTION_KEY`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `DATABASE_URL` are saved as **Secret** environment variables in Vercel matching your deployment environment.
