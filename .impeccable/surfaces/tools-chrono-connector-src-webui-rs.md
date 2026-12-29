---
version: 1
slug: "tools-chrono-connector-src-webui-rs"
primary_target: "tools/chrono-connector/src/webui.rs"
related_targets: []
---

# Connector Web UI Surface Brief

- **Target:** `tools/chrono-connector/src/webui.rs`
- **Mode:** `Operate`
- **Audience & Job:** Developer or Chrono operator running the local Rust daemon at `http://127.0.0.1:4789/ui`, checking daemon mode and sync health at a glance, browsing/managing Supabase Postgres tables, `chrono-media` bucket objects, local queue/cache, exporting JSON backups, inspecting logs, and configuring daemon behavior cleanly by category.

## Direction contract

- **THESIS:** Separate the connector from a dumped single-screen config form into a quiet four-surface local workbench matching Chrono's dark sheet architecture: a restrained operational Landing, a real Database console, a single-column categorized Settings page, and a live Log viewer.
- **OWN-WORLD:** Chrono dark workbench tokens (`#090a0d` shell, `#121317` framed sheet, `#17191f` tray, `#1c1e25` surface, `#242730` active, `#262932`/`#323642` borders, `#f1f3f5` ink, `#9ea4b0` secondary, `#6c727f` muted, `#34d399` online emerald, `#fbbf24` paused amber, `#f87171` error rose), superellipse squircles, self-hosted embedded `Stack Sans Headline`, `Stack Sans Text`, `Inter Display`, and `DM Mono` fonts served directly from `/fonts/*`, and custom popover/anchor-positioned dropdowns (`CompactDropdown` parity) plus native `<dialog>` inspection/confirmation overlays.
- **STORY:** On arrival at `/ui`, the operator sees connection mode (`Cloud`, `Offline`, or `Pausa`), queue/cache/latency counters, and immediate actions (`Sincronizza coda`, `Svuota cache`, `Cambia modalita`) without clutter; switching to Database exposes live Supabase table counts, searchable row browsing with detail/edit/delete actions, `chrono-media` bucket management, local queue/cache inspection, and JSON backup export; switching to Impostazioni lays out all settings in one clean vertical column divided into clear categories with custom dropdowns and explicit `Salva impostazioni`.
- **FIRST VIEWPORT:** Left `260px` shell sidebar (`Chrono` mark + 4 nav items: `Panoramica`, `Database`, `Impostazioni`, `Log` + bottom daemon status tray) paired with a framed `#121317` workbench sheet whose compact top bar shows breadcrumb, sync status badge, and quick action controls above the concise `Panoramica` metrics grid, active workspace summary, and 3 operational mode switches.
- **FORM:** Established Chrono dark workbench (`tokens.css` & `DemoSettingsView` column/section grammar), 4 primary sidebar sections with internal Database sub-tabs (`Tabelle`, `Storage`, `Coda e Cache`, `Backup JSON`); seed: none (pinned) "Chrono dark workbench aesthetic, landing con info base, console DB, pagina settings in colonna suddivisa per categorie, custom dropdown e font caricati".
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
