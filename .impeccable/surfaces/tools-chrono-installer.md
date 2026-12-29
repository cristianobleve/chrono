---
version: 1
slug: "tools-chrono-installer"
primary_target: "tools/chrono-installer/src/ui.rs"
related_targets:
  - "tools/chrono-installer/src/main.rs"
  - "tools/chrono-installer/src/engine.rs"
  - "tools/chrono-installer/src/win_ops.rs"
  - "tools/chrono-installer/src/assets.rs"
  - "tools/chrono-installer/app.rc"
  - "tools/chrono-installer/installer.manifest"
---

# Chrono Windows Installer Surface Brief

- **Target:** `tools/chrono-installer/src/ui.rs` (`chrono://localhost/` inside a `780x560` frameless WebView2 window)
- **Mode:** `Operate`
- **Audience & Job:** Windows operator installing, modifying, or removing Chrono Desktop (`chrono_desktop.exe`) and/or standalone Chrono Connector (`chrono-connector.exe`) without pre-seeding Connector configuration.

## Direction contract

- **THESIS:** Replace boxed left-rail installer chrome with a flowless obsidian `780x560` setup surface anchored in `tools-chrono-connector-setup`, prioritizing clean component independence (`Chrono Desktop and Connector`, `Chrono Desktop Only`, `Chrono Connector Only`).
- **OWN-WORLD:** Deep obsidian frame `#090a0d`, rounded canvas `#0d0e11` (`16px` radius, `1px solid rgba(255,255,255,0.12)`), flat `#14161b` surfaces, `#e1e2e4` inverted active selector card with `#090a0d` ink, `#6ee7b7` SHA-256 verification accent, `#fca5a5` error surface, `Stack Sans Headline`, `Stack Sans Text`, `DM Mono`.
- **STORY:** Operator inspects OS/release readiness and selects components on Stage 1 -> configures install path and Windows shortcuts/startup toggles on Stage 2 -> tracks real extraction and SHA-256 checksum verification on Stage 3 -> launches selected components on completion (or manages uninstall/purge).
- **FIRST VIEWPORT:** Frameless `780x560` window with true `18x18` Chrono mark + `CHRONO Setup` top-left, step counter + minimize/close controls top-right, asymmetric 2-column split (`Install Chrono` metadata left, 3-option component radiogroup right), and clean bottom `Cancel` / `Continue` actions.
- **FORM:** Code-led native desktop wizard inheriting the pinned `tools-chrono-connector-setup` monochrome dark visual system (`seed: none (pinned)`).
