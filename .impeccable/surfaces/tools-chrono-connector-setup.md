---
version: 1
slug: "tools-chrono-connector-setup"
primary_target: "tools/chrono-connector/src/webui_setup.rs"
related_targets:
  - "tools/chrono-connector/src/webui.rs"
  - "tools/chrono-connector/src/setup.rs"
  - "tools/chrono-connector/src/config.rs"
  - "tools/chrono-connector/src/db_admin.rs"
  - "tools/chrono-connector/src/handlers.rs"
---

# Chrono Connector First Setup Surface Brief

- **Target:** `tools/chrono-connector/src/webui_setup.rs` (`/setup`, `?tab=setup`)
- **Mode:** `Operate`
- **Audience & Job:** Local Chrono operator completing first-run or backend re-configuration cleanly via `.json` configuration upload or guided modular setup across Cloud/Local/Offline databases, Remote/Local media storage, and sync/security policies.

## Direction contract

- **THESIS:** Preserve the four exact minimalist onboarding frames supplied by the user (`Why Chrono Connector`, `Initial Setup`, `Choose Database Connection`, `Choose Media Storage`) while expanding every branch into clean, real-probing configuration sub-pages with restrained motion and strict contrast.
- **OWN-WORLD:** Deep obsidian shell `#090a0d`, rounded canvas `#0d0e11` with `1px solid rgba(255,255,255,0.12)` squircle border, `#121317` form panels, `#1b1d24` slate blocks, `#e1e2e4` inverted light `Guided Setup` card with `#090a0d` ink, `#6ee7b7` / `#f87171` semantic verification states, `Stack Sans Headline` + `Stack Sans Text` + `DM Mono` served from `/fonts/*`.
- **STORY:** User lands on `Why Chrono Connector` -> continues to `Initial Setup` (`Import Configuration` drag/drop `.json` OR `Guided Setup`) -> either reviews & applies imported config or steps cleanly through Database Connection choice + backend subpage, Media Storage choice + storage subpage, `Sync & Security Rules`, and `Configuration Ready` summary with live probe verification before opening `/ui`.
- **FIRST VIEWPORT:** Minimalist full-canvas frame with `CHRONO Connector` top-left, subtle `Exit Setup` top-right when already configured, centered title, concise two-line welcome lead, 3 stacked numbered obsidian pills, and solid `#f1f3f5` `Continue` trigger.
- **FORM:** Code-led modular wizard anchored in the 4 user mockups and `webui.rs` Chrono primitives (`ChronoSelect`, `ChronoSlider`, `.rw-switch`); `seed: none (pinned)` from explicit user visual comps (`media_1798551602627_2bbb4d87.png`, `media_1798551602639_1e677970.png`, `media_1798551602649_fa3b2bf3.png`, `media_1798551602643_f8f92c14.png`, "NON cambiare troppo").
