use std::sync::OnceLock;

static RENDERED_UI_HTML: OnceLock<String> = OnceLock::new();

pub fn render_web_ui_html() -> &'static str {
    RENDERED_UI_HTML
        .get_or_init(|| {
            format!(
                "{}{}{}{}{}{}{}",
                HTML_HEAD_CSS,
                crate::webui_setup::SETUP_CSS,
                HTML_PRE_SHELL,
                crate::webui_setup::SETUP_HTML,
                HTML_MAIN_AND_SCRIPT,
                crate::webui_setup::SETUP_JS,
                HTML_BOOT_TAIL,
            )
        })
        .as_str()
}

const HTML_HEAD_CSS: &str = r####"<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Chrono Connector</title>
<link rel="icon" type="image/png" href="/icon.png" />
<style>
  @font-face {
    font-family: "Stack Sans Headline";
    font-style: normal;
    font-weight: 400 700;
    font-display: swap;
    src: url("/fonts/stack-sans-headline-latin-ext.woff2") format("woff2");
    unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
  }
  @font-face {
    font-family: "Stack Sans Headline";
    font-style: normal;
    font-weight: 400 700;
    font-display: swap;
    src: url("/fonts/stack-sans-headline-latin.woff2") format("woff2");
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
  }
  @font-face {
    font-family: "Stack Sans Text";
    font-style: normal;
    font-weight: 400 700;
    font-display: swap;
    src: url("/fonts/stack-sans-text-latin-ext.woff2") format("woff2");
    unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
  }
  @font-face {
    font-family: "Stack Sans Text";
    font-style: normal;
    font-weight: 400 700;
    font-display: swap;
    src: url("/fonts/stack-sans-text-latin.woff2") format("woff2");
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
  }
  @font-face {
    font-family: "Inter Display";
    src: url("/fonts/inter-display-400.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "Inter Display";
    src: url("/fonts/inter-display-500.woff2") format("woff2");
    font-weight: 500;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "Inter Display";
    src: url("/fonts/inter-display-600.woff2") format("woff2");
    font-weight: 600;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "Inter Display";
    src: url("/fonts/inter-display-700.woff2") format("woff2");
    font-weight: 700;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "DM Mono";
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    src: url("/fonts/dm-mono-400-latin-ext.woff2") format("woff2");
    unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
  }
  @font-face {
    font-family: "DM Mono";
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    src: url("/fonts/dm-mono-400-latin.woff2") format("woff2");
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
  }
  @font-face {
    font-family: "DM Mono";
    font-style: normal;
    font-weight: 500;
    font-display: swap;
    src: url("/fonts/dm-mono-500-latin-ext.woff2") format("woff2");
    unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
  }
  @font-face {
    font-family: "DM Mono";
    font-style: normal;
    font-weight: 500;
    font-display: swap;
    src: url("/fonts/dm-mono-500-latin.woff2") format("woff2");
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
  }

  :root {
    color-scheme: dark;
    --rw-bg-shell: #090a0d;
    --rw-bg-canvas: #121317;
    --rw-bg-layer-1: #17191f;
    --rw-bg-layer-2: #1c1e25;
    --rw-bg-layer-3: #242730;
    --rw-bg-hover: rgba(255, 255, 255, 0.045);
    --rw-border: #262932;
    --rw-border-subtle: #20222b;
    --rw-border-strong: #323642;
    --rw-text-primary: #f1f3f5;
    --rw-text-secondary: #a4aab6;
    --rw-text-muted: #8e95a3;
    --rw-emerald: #34d399;
    --rw-amber: #fbbf24;
    --rw-rose: #f87171;
    --rw-gray-dot: #7d8492;
    --rw-font-sans: "Stack Sans Text", "Inter Display", system-ui, -apple-system, sans-serif;
    --rw-font-display: "Stack Sans Headline", "Stack Sans Text", "Inter Display", system-ui, sans-serif;
    --rw-font-mono: "DM Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --rw-ctrl-h: 40px;
    --rw-ctrl-w: 360px;
    --rw-page-max: 980px;
    --rw-squircle-k: 1.62;
    --ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1);
  }

  @media (min-width: 768px) {
    :root {
      --rw-ctrl-h: 36px;
    }
  }

  * {
    box-sizing: border-box;
  }

  html, body {
    margin: 0;
    padding: 0;
    background: var(--rw-bg-shell);
    color: var(--rw-text-primary);
    font-family: var(--rw-font-sans);
    font-size: 13.5px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    font-feature-settings: "cv02", "cv03", "cv04", "cv11";
    caret-color: var(--rw-text-primary);
  }

  ::selection {
    background-color: rgba(255, 255, 255, 0.16);
    color: var(--rw-text-primary);
  }

  :focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.58);
    outline-offset: 2px;
  }

  :focus:not(:focus-visible) {
    outline: none;
  }

  .rw-mono {
    font-family: var(--rw-font-mono);
    font-variant-numeric: tabular-nums;
  }

  .rw-shell {
    min-height: 100dvh;
    width: 100%;
    display: flex;
    background: var(--rw-bg-shell);
  }

  /* Sidebar */
  .rw-sidebar {
    width: 264px;
    flex-shrink: 0;
    display: none;
    flex-direction: column;
    justify-content: space-between;
    background: var(--rw-bg-shell);
    padding: 16px 12px 14px;
  }

  @media (min-width: 1024px) {
    .rw-shell {
      height: 100dvh;
      overflow: hidden;
    }
    .rw-sidebar {
      display: flex;
    }
  }

  .rw-sidebar-drawer-backdrop {
    display: none;
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(6, 7, 10, 0.78);
  }

  .rw-sidebar-drawer-backdrop.open {
    display: flex;
  }

  .rw-sidebar-drawer {
    width: 280px;
    max-width: 84vw;
    height: 100%;
    background: var(--rw-bg-shell);
    padding: 16px 12px 14px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-shadow: 24px 0 48px rgba(0, 0, 0, 0.7);
  }

  .rw-brand {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 10px 18px;
  }

  .rw-brand-mark {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .rw-brand-sub {
    font-family: var(--rw-font-display);
    font-size: 14.5px;
    font-weight: 500;
    letter-spacing: -0.02em;
    line-height: 1;
    color: #d7dce4;
    white-space: nowrap;
  }

  .rw-nav {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .rw-nav-btn {
    width: 100%;
    height: 40px;
    padding: 0 11px;
    border: 0;
    border-radius: 10px;
    corner-shape: squircle;
    background: transparent;
    color: #c9ced8;
    font-family: var(--rw-font-sans);
    font-size: 13.5px;
    font-weight: 500;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 10px;
    cursor: pointer;
    text-align: left;
    transition: background-color 150ms var(--ease-smooth-out), color 150ms var(--ease-smooth-out);
  }

  .rw-nav-btn:hover {
    background: var(--rw-bg-hover);
    color: #ffffff;
  }

  .rw-nav-btn.active {
    background: var(--rw-bg-layer-3);
    color: #ffffff;
  }

  .rw-nav-left {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .rw-nav-ico {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    color: var(--rw-text-muted);
    transition: color 150ms var(--ease-smooth-out);
  }

  .rw-nav-btn.active .rw-nav-ico,
  .rw-nav-btn:hover .rw-nav-ico {
    color: var(--rw-text-primary);
  }

  .rw-sidebar-footer {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px 4px;
  }

  .rw-status-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .rw-dot {
    width: 8px;
    height: 8px;
    border-radius: 9999px;
    flex-shrink: 0;
    background: var(--rw-gray-dot);
    display: inline-block;
  }

  .rw-dot.online { background: var(--rw-emerald); }
  .rw-dot.offline { background: var(--rw-gray-dot); }
  .rw-dot.paused { background: var(--rw-amber); }
  .rw-dot.error { background: var(--rw-rose); }

  .rw-status-label {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--rw-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rw-status-meta {
    font-family: var(--rw-font-mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--rw-text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding-left: 16px;
  }

  /* Main Workbench Sheet */
  .rw-workbench-frame {
    flex: 1;
    min-width: 0;
    display: flex;
  }

  @media (min-width: 1024px) {
    .rw-workbench-frame {
      padding: 10px 10px 10px 0;
    }
  }

  .rw-workbench-sheet {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: var(--rw-bg-canvas);
    overflow: hidden;
  }

  @media (min-width: 1024px) {
    .rw-workbench-sheet {
      border-radius: 20px;
      corner-shape: squircle;
      corner-shape: superellipse(1.68);
      border: 1px solid #232630;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.045), 0 22px 48px -28px rgba(0, 0, 0, 0.85);
    }
  }

  /* Unified Horizontal Grid Across Header, Content, and Save Bar */
  .rw-header {
    padding: 12px 18px 8px;
    flex-shrink: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
  }

  @media (min-width: 768px) {
    .rw-header {
      padding: 14px 32px 10px;
    }
  }

  .rw-header-inner {
    width: 100%;
    max-width: var(--rw-page-max);
    margin: 0 auto;
    min-height: var(--rw-ctrl-h);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .rw-header-left {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 1;
    min-width: 0;
  }

  .rw-menu-btn {
    width: var(--rw-ctrl-h);
    height: var(--rw-ctrl-h);
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: var(--rw-bg-layer-1);
    color: var(--rw-text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  @media (min-width: 1024px) {
    .rw-menu-btn { display: none; }
  }

  .rw-breadcrumb {
    font-size: 12.5px;
    color: var(--rw-text-muted);
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
    line-height: 1.2;
  }

  .rw-breadcrumb strong {
    color: var(--rw-text-primary);
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 519px) {
    .rw-crumb-prefix { display: none; }
  }

  .rw-header-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  /* Cloud Status Icon Button + Accessible Hover Tooltip */
  .rw-cloud-btn {
    width: var(--rw-ctrl-h);
    height: var(--rw-ctrl-h);
    padding: 0;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: var(--rw-bg-layer-1);
    color: var(--rw-text-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: default;
    position: relative;
    transition: background-color 140ms var(--ease-smooth-out), border-color 140ms var(--ease-smooth-out);
  }

  .rw-cloud-btn:hover,
  .rw-cloud-btn:focus-visible {
    background: var(--rw-bg-layer-2);
    border-color: var(--rw-border-strong);
  }

  .rw-cloud-btn[data-state="error"] {
    border-color: rgba(248, 113, 113, 0.48);
  }

  .rw-cloud-btn[data-state="paused"] {
    border-color: rgba(251, 191, 36, 0.42);
  }

  .rw-tooltip {
    margin: 0;
    padding: 6px 10px;
    border-radius: 8px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border-strong);
    background: #1a1c23;
    color: var(--rw-text-primary);
    font-family: var(--rw-font-sans);
    font-size: 12px;
    font-weight: 500;
    line-height: 1.3;
    white-space: nowrap;
    box-shadow: 0 12px 28px -8px rgba(0, 0, 0, 0.88);
    pointer-events: auto;
  }

  @supports (position-area: block-end) {
    .rw-tooltip {
      position: fixed;
      inset: auto;
      position-area: block-end span-inline-start;
      position-try-fallbacks: flip-block, flip-inline;
      margin-block-start: 6px;
    }
  }

  @supports not (position-area: block-end) {
    .rw-tooltip {
      position: fixed;
      top: var(--rw-tip-top, 0px);
      left: var(--rw-tip-left, 0px);
      margin: 0;
    }
  }

  /* Inline Status Icons (Green Check-Tick / Dots) */
  .rw-status-ind {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: middle;
    cursor: default;
  }

  .rw-check-ico {
    width: 15px;
    height: 15px;
    color: var(--rw-emerald);
    flex-shrink: 0;
  }

  /* Uniform Buttons */
  .rw-btn {
    height: var(--rw-ctrl-h);
    min-height: var(--rw-ctrl-h);
    padding: 0 14px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: var(--rw-bg-layer-2);
    color: #d4d8e0;
    font-family: var(--rw-font-sans);
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    cursor: pointer;
    white-space: nowrap;
    text-decoration: none;
    transition: background-color 150ms var(--ease-smooth-out), border-color 150ms var(--ease-smooth-out), color 150ms var(--ease-smooth-out);
  }

  .rw-btn.uniform {
    min-width: 112px;
  }

  .rw-btn.row-act {
    height: 36px;
    min-height: 36px;
    min-width: 72px;
    padding: 0 11px;
    font-size: 12px;
  }

  @media (min-width: 768px) {
    .rw-btn.row-act {
      height: 30px;
      min-height: 30px;
    }
  }

  .rw-btn:hover:not(:disabled) {
    background: var(--rw-bg-layer-3);
    border-color: var(--rw-border-strong);
    color: #ffffff;
  }

  .rw-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .rw-btn.primary {
    background: #f1f3f5;
    border-color: #f1f3f5;
    color: #090a0d;
    font-weight: 600;
  }

  .rw-btn.primary:hover:not(:disabled),
  .rw-btn.primary:focus-visible,
  .rw-btn.primary:active {
    background: #ffffff;
    border-color: #ffffff;
    color: #090a0d;
  }

  .rw-btn.danger {
    background: rgba(127, 29, 29, 0.25);
    border-color: rgba(248, 113, 113, 0.35);
    color: #fca5a5;
  }

  .rw-btn.danger:hover:not(:disabled) {
    background: rgba(153, 27, 27, 0.42);
    border-color: rgba(248, 113, 113, 0.55);
    color: #fecaca;
  }

  .rw-btn.ghost {
    background: transparent;
    border-color: transparent;
    color: var(--rw-text-secondary);
  }

  .rw-btn.ghost:hover:not(:disabled) {
    background: var(--rw-bg-hover);
    color: var(--rw-text-primary);
  }

  .rw-btn.icon-only {
    width: var(--rw-ctrl-h);
    padding: 0;
  }

  /* Scroll Region */
  .rw-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
    padding: 12px 18px 44px;
  }

  @media (min-width: 768px) {
    .rw-scroll {
      padding: 14px 32px 56px;
    }
  }

  /* Scroll & Gutter Parity Across Header, Scroll Region, and Save Bar */
  .rw-header,
  .rw-scroll,
  .rw-save-bar {
    scrollbar-width: thin;
  }

  .rw-header::-webkit-scrollbar,
  .rw-scroll::-webkit-scrollbar,
  .rw-save-bar::-webkit-scrollbar { width: 6px; height: 6px; }
  .rw-header::-webkit-scrollbar-track,
  .rw-scroll::-webkit-scrollbar-track,
  .rw-save-bar::-webkit-scrollbar-track { background: transparent; }
  .rw-scroll::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.12); border-radius: 9999px; }
  .rw-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.22); }

  .rw-container {
    width: 100%;
    max-width: var(--rw-page-max);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }

  .rw-page-head {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  @media (min-width: 768px) {
    .rw-page-head.split {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .rw-page-head.split .rw-title-block {
      flex: 1;
      min-width: 0;
    }
    .rw-page-head.split > .rw-actions {
      flex-shrink: 0;
      flex-wrap: nowrap;
    }
  }

  .rw-title-block {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .rw-title-block h1 {
    margin: 0;
    font-family: var(--rw-font-display);
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.025em;
    line-height: 1.2;
    color: var(--rw-text-primary);
  }

  .rw-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .rw-actions.compact-mobile {
    gap: 8px;
  }

  @media (max-width: 639px) {
    .rw-actions.compact-mobile .rw-btn {
      padding: 0 11px;
      font-size: 12px;
      white-space: nowrap;
      flex-shrink: 0;
    }
  }

  /* Alert Banner */
  .rw-banner {
    padding: 12px 14px;
    border-radius: 10px;
    corner-shape: squircle;
    background: var(--rw-bg-layer-1);
    color: #d4d8e0;
    font-size: 12.5px;
    display: none;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .rw-banner.show { display: flex; }

  .rw-banner.error {
    background: rgba(127, 29, 29, 0.34);
    color: #fca5a5;
  }

  /* Metrics Grid (Flowless editorial strip) */
  .rw-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 18px;
    padding: 4px 0;
    background: transparent;
  }

  .rw-stats-grid.cols-5 .rw-stat-tile:first-child {
    grid-column: 1 / -1;
  }

  @media (min-width: 640px) {
    .rw-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px 0;
    }
    .rw-stats-grid.cols-5 {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
    .rw-stats-grid.cols-5 .rw-stat-tile:first-child {
      grid-column: auto;
    }
  }

  @media (min-width: 1120px) {
    .rw-stats-grid {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
    .rw-stats-grid.cols-5 {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }

  .rw-stat-tile {
    padding: 6px 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  @media (min-width: 640px) {
    .rw-stat-tile {
      position: relative;
      padding: 6px 16px;
    }
    .rw-stat-tile + .rw-stat-tile::before {
      content: "";
      position: absolute;
      left: 0;
      top: 8px;
      bottom: 8px;
      width: 1px;
      background: rgba(255, 255, 255, 0.08);
    }
    .rw-stat-tile:first-child {
      padding-left: 0;
    }
  }

  .rw-stat-k {
    font-size: 11.5px;
    color: var(--rw-text-muted);
  }

  .rw-stat-v {
    font-family: var(--rw-font-mono);
    font-size: 18px;
    font-weight: 500;
    color: var(--rw-text-primary);
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Two-column landing body */
  .rw-landing-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    min-width: 0;
  }

  @media (min-width: 860px) {
    .rw-landing-grid {
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
      gap: 36px;
      align-items: start;
    }
  }

  /* Flowless Sections */
  .rw-section {
    min-width: 0;
    padding: 4px 0;
    background: transparent;
    border: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .rw-section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: var(--rw-ctrl-h);
  }

  .rw-section-title {
    font-family: var(--rw-font-display);
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--rw-text-primary);
    margin: 0;
  }

  /* Category Headings in Column Settings */
  .rw-cat-section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 6px;
  }

  .rw-cat-header {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 4px 0;
  }

  .rw-cat-header svg {
    width: 16px;
    height: 16px;
    color: var(--rw-text-secondary);
    flex-shrink: 0;
  }

  .rw-cat-header h2 {
    margin: 0;
    font-family: var(--rw-font-display);
    font-size: 15.5px;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--rw-text-primary);
  }

  /* Aligned Settings & Environment Rows */
  .rw-rows {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .rw-row {
    min-width: 0;
    margin: 0 -8px;
    padding: 10px 8px;
    border-radius: 10px;
    corner-shape: squircle;
    display: flex;
    flex-direction: column;
    gap: 10px;
    transition: background-color 140ms var(--ease-smooth-out);
  }

  @media (min-width: 640px) {
    .rw-row {
      margin: 0 -12px;
      padding: 10px 12px;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
  }

  .rw-row:hover {
    background: rgba(255, 255, 255, 0.03);
  }

  .rw-row.rw-row-inline {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }

  .rw-row.rw-row-inline .rw-row-ctrl {
    width: auto;
    flex-shrink: 0;
  }

  .rw-row-label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }

  .rw-row-name {
    font-size: 13px;
    font-weight: 500;
    color: var(--rw-text-primary);
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .rw-row-hint {
    font-family: var(--rw-font-mono);
    font-size: 11px;
    color: var(--rw-text-muted);
    word-break: break-word;
  }

  .rw-row-hint.ellipsis {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    word-break: normal;
  }

  .rw-row-desc {
    font-family: var(--rw-font-sans);
    font-size: 12px;
    line-height: 1.45;
    color: var(--rw-text-secondary);
  }

  .rw-row-ctrl {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
  }

  @media (min-width: 640px) {
    .rw-row-ctrl {
      width: var(--rw-ctrl-w);
      justify-content: flex-end;
      flex-shrink: 0;
    }
  }

  .rw-secret-row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  /* Precision Inputs & Select Matching Exact Height & Width */
  .rw-input {
    height: var(--rw-ctrl-h);
    padding: 0 12px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: #14151a;
    color: var(--rw-text-primary);
    font-family: var(--rw-font-mono);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    width: 100%;
    max-width: 100%;
    transition: border-color 140ms var(--ease-smooth-out), background-color 140ms var(--ease-smooth-out);
  }

  .rw-input::placeholder {
    color: #848b99;
  }

  .rw-input:focus {
    outline: none;
    border-color: rgba(255, 255, 255, 0.36);
    background: #16181f;
  }

  .rw-input-wrap {
    position: relative;
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
  }

  .rw-input-wrap .rw-input {
    padding-right: 38px;
    width: 100%;
  }

  .rw-eye-btn {
    position: absolute;
    right: 5px;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--rw-text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .rw-eye-btn:hover {
    background: var(--rw-bg-layer-3);
    color: var(--rw-text-primary);
  }

  /* Custom Monochrome Chrono Range Slider (Zero Native Chrome Track/Spinners) */
  .rw-slider-wrap {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  input[type="range"].rw-range {
    --slider-track-size: 4px;
    --slider-thumb-size: 15px;
    --slider-track-color: #282c37;
    --slider-fill-color: #f1f3f5;
    --slider-thumb-color: #f1f3f5;
    --slider-progress: 50%;
    -webkit-appearance: none;
    appearance: none;
    flex: 1;
    min-width: 0;
    height: var(--rw-ctrl-h);
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  input[type="range"].rw-range::-webkit-slider-runnable-track {
    height: var(--slider-track-size);
    border: 0;
    border-radius: 999px;
    background: linear-gradient(
      to right,
      var(--slider-fill-color) var(--slider-progress),
      var(--slider-track-color) var(--slider-progress)
    );
  }

  input[type="range"].rw-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: var(--slider-thumb-size);
    height: var(--slider-thumb-size);
    margin-top: calc((var(--slider-track-size) - var(--slider-thumb-size)) / 2);
    border-radius: 999px;
    border: 2px solid #090a0d;
    background: var(--slider-thumb-color);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
    transition: transform 120ms var(--ease-smooth-out), background-color 120ms var(--ease-smooth-out);
  }

  input[type="range"].rw-range:hover::-webkit-slider-thumb {
    background: #ffffff;
    transform: scale(1.08);
  }

  input[type="range"].rw-range::-moz-range-track {
    height: var(--slider-track-size);
    border: 0;
    border-radius: 999px;
    background: var(--slider-track-color);
  }

  input[type="range"].rw-range::-moz-range-progress {
    height: var(--slider-track-size);
    border-radius: 999px;
    background: var(--slider-fill-color);
  }

  input[type="range"].rw-range::-moz-range-thumb {
    width: var(--slider-thumb-size);
    height: var(--slider-thumb-size);
    border-radius: 999px;
    border: 2px solid #090a0d;
    background: var(--slider-thumb-color);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
  }

  .rw-slider-valbox {
    width: 96px;
    height: var(--rw-ctrl-h);
    padding: 0 10px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: #14151a;
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 5px;
    flex-shrink: 0;
    transition: border-color 140ms var(--ease-smooth-out), background-color 140ms var(--ease-smooth-out);
  }

  .rw-slider-valbox:focus-within {
    border-color: rgba(255, 255, 255, 0.36);
    background: #16181f;
  }

  .rw-slider-num {
    width: 100%;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--rw-text-primary);
    font-family: var(--rw-font-mono);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    text-align: right;
    padding: 0;
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .rw-slider-num:focus {
    outline: none;
  }

  .rw-slider-num::-webkit-inner-spin-button,
  .rw-slider-num::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .rw-slider-unit {
    font-family: var(--rw-font-mono);
    font-size: 11px;
    color: var(--rw-text-muted);
    flex-shrink: 0;
    user-select: none;
  }

  /* Switch */
  .rw-switch {
    position: relative;
    width: 40px;
    height: 22px;
    border-radius: 9999px;
    border: 0;
    padding: 2px;
    background: #2c303b;
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 150ms var(--ease-smooth-out);
  }

  .rw-switch[aria-checked="true"] {
    background: #f1f3f5;
  }

  .rw-switch-thumb {
    width: 18px;
    height: 18px;
    border-radius: 9999px;
    background: #9ea4b0;
    transition: transform 150ms var(--ease-smooth-out), background-color 150ms var(--ease-smooth-out);
  }

  .rw-switch[aria-checked="true"] .rw-switch-thumb {
    transform: translateX(18px);
    background: #0c0d10;
  }

  /* Custom Popover + Anchor Dropdown (ChronoSelect) */
  .rw-select-wrap {
    width: 100%;
    display: flex;
  }

  .rw-select-trigger {
    height: var(--rw-ctrl-h);
    min-height: var(--rw-ctrl-h);
    padding: 0 12px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: #14151a;
    color: var(--rw-text-primary);
    font-family: var(--rw-font-sans);
    font-size: 12.5px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    cursor: pointer;
    width: 100%;
    min-width: 150px;
    transition: background-color 140ms var(--ease-smooth-out), border-color 140ms var(--ease-smooth-out);
  }

  .rw-select-trigger:hover {
    background: #191b22;
    border-color: var(--rw-border-strong);
  }

  .rw-select-val {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: left;
  }

  .rw-select-chevron {
    width: 14px;
    height: 14px;
    color: var(--rw-text-muted);
    flex-shrink: 0;
    transition: transform 150ms var(--ease-smooth-out);
  }

  .rw-select-trigger[aria-expanded="true"] .rw-select-chevron {
    transform: rotate(180deg);
  }

  .rw-select-menu {
    inset: auto;
    margin: 0;
    padding: 5px;
    min-width: 200px;
    max-width: min(360px, calc(100vw - 24px));
    max-height: min(272px, calc(100dvh - 24px));
    border-radius: 12px;
    corner-shape: squircle;
    border: 1px solid #323642;
    background: #1a1c23;
    color: var(--rw-text-primary);
    box-shadow: 0 20px 48px -12px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    flex-direction: column;
    gap: 2px;
    overflow-y: auto;
    font-family: var(--rw-font-sans);
  }

  .rw-select-menu:popover-open {
    display: flex;
    animation: rw-panel-enter 120ms ease-out;
  }

  @supports (position-area: block-end) {
    .rw-select-menu {
      position: fixed;
      position-area: block-end span-inline-end;
      position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      margin-block-start: 6px;
      min-width: max(anchor-size(width), 200px);
      max-height: min(272px, calc(100dvh - 24px));
    }
    .rw-select-menu[data-align="right"] {
      position-area: block-end span-inline-start;
    }
  }

  @supports not (position-area: block-end) {
    .rw-select-menu {
      position: fixed;
      top: var(--rw-pop-top, 0px);
      left: var(--rw-pop-left, 0px);
      min-width: var(--rw-pop-minw, 200px);
      max-height: 272px;
    }
  }

  .rw-select-opt {
    width: 100%;
    min-height: 34px;
    padding: 6px 10px;
    border: 0;
    border-radius: 8px;
    corner-shape: squircle;
    background: transparent;
    color: var(--rw-text-secondary);
    font-family: var(--rw-font-sans);
    font-size: 12.5px;
    text-align: left;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    cursor: pointer;
    transition: background-color 120ms ease, color 120ms ease;
  }

  .rw-select-opt:hover,
  .rw-select-opt:focus-visible {
    background: var(--rw-bg-layer-3);
    color: var(--rw-text-primary);
  }

  .rw-select-opt[aria-selected="true"] {
    background: #2a2d38;
    color: #ffffff;
    font-weight: 500;
  }

  .rw-select-hint {
    font-family: var(--rw-font-mono);
    font-size: 11px;
    color: var(--rw-text-muted);
  }

  /* Segmented Tabs */
  .rw-tabs-bar {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    white-space: nowrap;
    max-width: 100%;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  .rw-tabs-bar::-webkit-scrollbar {
    display: none;
  }

  .rw-tab-btn {
    height: var(--rw-ctrl-h);
    min-height: var(--rw-ctrl-h);
    padding: 0 12px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 0;
    background: transparent;
    color: var(--rw-text-secondary);
    font-family: var(--rw-font-sans);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    transition: background-color 140ms ease, color 140ms ease;
  }

  @media (min-width: 768px) {
    .rw-tab-btn {
      height: 32px;
      min-height: 32px;
    }
  }

  .rw-tab-btn:hover {
    background: var(--rw-bg-hover);
    color: var(--rw-text-primary);
  }

  .rw-tab-btn.active {
    background: var(--rw-bg-layer-2);
    color: var(--rw-text-primary);
  }

  /* Database Console */
  .rw-db-health {
    padding: 6px 0;
    background: transparent;
    border: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  @media (min-width: 768px) {
    .rw-db-health {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .rw-db-tables-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .rw-table-chip {
    min-height: 34px;
    padding: 5px 11px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 0;
    background: var(--rw-bg-layer-1);
    color: var(--rw-text-secondary);
    font-family: var(--rw-font-sans);
    font-size: 12px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    transition: background-color 130ms ease, color 130ms ease;
  }

  .rw-table-chip:hover {
    background: var(--rw-bg-layer-2);
    color: var(--rw-text-primary);
  }

  .rw-table-chip.active {
    background: var(--rw-bg-layer-3);
    color: #ffffff;
  }

  .rw-table-chip.unavailable {
    opacity: 0.45;
  }

  .rw-chip-count {
    font-family: var(--rw-font-mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--rw-text-muted);
  }

  .rw-table-chip.active .rw-chip-count {
    color: var(--rw-text-secondary);
  }

  .rw-filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .rw-search-input {
    flex: 1;
    min-width: 190px;
  }

  .rw-table-wrap {
    width: 100%;
    overflow-x: auto;
    padding: 0;
    border: 0;
    background: transparent;
  }

  table.rw-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
    text-align: left;
  }

  table.rw-table th {
    padding: 9px 10px;
    font-family: var(--rw-font-mono);
    font-size: 11px;
    font-weight: 500;
    color: var(--rw-text-muted);
    background: #171920;
    white-space: nowrap;
  }

  table.rw-table th:first-child {
    border-top-left-radius: 8px;
    border-bottom-left-radius: 8px;
  }

  table.rw-table th:last-child {
    border-top-right-radius: 8px;
    border-bottom-right-radius: 8px;
  }

  table.rw-table td {
    padding: 9px 10px;
    color: #d7dce4;
    vertical-align: middle;
    max-width: 210px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  table.rw-table tbody tr {
    transition: background-color 120ms ease;
  }

  table.rw-table tbody tr:hover {
    background: rgba(255, 255, 255, 0.035);
  }

  .rw-td-mono {
    font-family: var(--rw-font-mono);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    color: var(--rw-text-secondary);
  }

  .rw-badge {
    display: inline-flex;
    align-items: center;
    width: fit-content;
    flex-shrink: 0;
    gap: 5px;
    padding: 3px 8px;
    border-radius: 7px;
    corner-shape: squircle;
    font-family: var(--rw-font-mono);
    font-size: 11px;
    background: var(--rw-bg-layer-3);
    color: #d4d8e0;
  }

  .rw-badge.ok {
    background: rgba(16, 185, 129, 0.14);
    color: #6ee7b7;
  }

  .rw-badge.err {
    background: rgba(239, 68, 68, 0.14);
    color: #fca5a5;
  }

  /* Storage grid */
  .rw-media-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 12px;
  }

  .rw-media-card {
    padding: 4px;
    background: transparent;
    border: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }

  .rw-media-thumb {
    width: 100%;
    height: 116px;
    border-radius: 9px;
    corner-shape: squircle;
    background: #0d0e12;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--rw-text-muted);
  }

  .rw-media-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    display: block;
  }

  .rw-media-name {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--rw-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rw-media-meta {
    font-family: var(--rw-font-mono);
    font-size: 11px;
    color: var(--rw-text-muted);
  }

  /* Logs */
  .rw-logs {
    margin: 0;
    padding: 14px;
    border-radius: 11px;
    corner-shape: squircle;
    background: #090a0d;
    border: 0;
    font-family: var(--rw-font-mono);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    line-height: 1.6;
    color: var(--rw-text-secondary);
    max-height: 460px;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }

  /* Pinned Settings Save Bar (Shares Exact Width & Margin Grid) */
  .rw-save-bar {
    display: none;
    flex-shrink: 0;
    z-index: 15;
    padding: 12px 18px;
    background: #17191f;
    overflow-y: auto;
    scrollbar-gutter: stable;
  }

  @media (min-width: 768px) {
    .rw-save-bar {
      padding: 12px 32px;
    }
  }

  @media (max-width: 1023px) {
    .rw-save-bar {
      position: sticky;
      bottom: 0;
    }
  }

  .rw-workbench-sheet[data-page="settings"] > .rw-save-bar {
    display: block;
  }

  .rw-save-bar-inner {
    width: 100%;
    max-width: var(--rw-page-max);
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .rw-dirty-state {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--rw-text-secondary);
  }

  .rw-dirty-state.dirty {
    color: var(--rw-text-primary);
    font-weight: 500;
  }

  .rw-view { display: none; flex-direction: column; gap: 20px; }
  .rw-view.active { display: flex; }

  .rw-subview { display: none; flex-direction: column; gap: 16px; }
  .rw-subview.active { display: flex; }

  /* Native Dialog Modal */
  dialog.rw-dialog {
    margin: auto;
    padding: 0;
    width: min(640px, calc(100vw - 24px));
    max-height: calc(100dvh - 28px);
    border-radius: 16px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border-strong);
    background: #14161c;
    color: var(--rw-text-primary);
    box-shadow: 0 28px 64px -16px rgba(0, 0, 0, 0.9);
    overflow: hidden;
  }

  dialog.rw-dialog:not([open]) { display: none; }
  dialog.rw-dialog[open] { display: flex; flex-direction: column; animation: rw-panel-enter 130ms ease-out; }
  dialog.rw-dialog::backdrop { background: rgba(6, 7, 10, 0.78); overscroll-behavior: contain; }

  .rw-dialog-head {
    padding: 15px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .rw-dialog-title {
    margin: 0;
    font-family: var(--rw-font-display);
    font-size: 15.5px;
    font-weight: 600;
    color: var(--rw-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rw-dialog-body {
    padding: 4px 18px 18px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .rw-dialog-foot {
    padding: 12px 18px 16px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    background: #121318;
  }

  .rw-kv-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 8px;
  }

  @media (min-width: 560px) {
    .rw-kv-grid { grid-template-columns: 1fr 1fr; }
  }

  .rw-kv-item {
    padding: 9px 11px;
    border-radius: 9px;
    background: #1a1c24;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .rw-kv-k {
    font-family: var(--rw-font-mono);
    font-size: 10.5px;
    color: var(--rw-text-muted);
  }

  .rw-kv-v {
    font-family: var(--rw-font-mono);
    font-size: 12px;
    color: var(--rw-text-primary);
    word-break: break-word;
  }

  .rw-field-stack {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .rw-field-stack label {
    font-size: 12px;
    color: var(--rw-text-secondary);
  }

  .rw-textarea {
    width: 100%;
    min-height: 78px;
    padding: 9px 11px;
    border-radius: 9px;
    border: 1px solid var(--rw-border);
    background: #0f1014;
    color: var(--rw-text-primary);
    font-family: var(--rw-font-sans);
    font-size: 12.5px;
    resize: vertical;
  }

  /* Toast */
  .rw-toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 60;
    padding: 9px 14px;
    border-radius: 10px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border-strong);
    background: #1a1c23;
    color: var(--rw-text-primary);
    font-size: 12.5px;
    box-shadow: 0 18px 36px rgba(0, 0, 0, 0.72);
    opacity: 0;
    pointer-events: none;
    transform: translateY(8px);
    transition: opacity 160ms var(--ease-smooth-out), transform 160ms var(--ease-smooth-out);
  }

  .rw-toast.show {
    opacity: 1;
    transform: translateY(0);
  }

  @keyframes rw-panel-enter {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @media (prefers-reduced-motion: reduce) {
    .rw-nav-btn,
    .rw-btn,
    .rw-row,
    .rw-switch,
    .rw-switch-thumb,
    .rw-toast,
    .rw-select-chevron,
    .rw-select-menu:popover-open,
    dialog.rw-dialog[open] {
      animation: none !important;
      transition: none !important;
    }
  }
"####;

const HTML_PRE_SHELL: &str = r####"
</style>
</head>
<body>
"####;

const HTML_MAIN_AND_SCRIPT: &str = r####"
<div class="rw-shell">
  <aside class="rw-sidebar" aria-label="Main navigation">
    <div>
      <div class="rw-brand">
        <div class="rw-brand-mark">
          <svg width="20" height="20" viewBox="0 0 50 50" fill="none" aria-hidden="true">
            <path d="M22.917 25.0003C22.917 25.5529 23.1365 26.0828 23.5272 26.4735C23.9179 26.8642 24.4478 27.0837 25.0003 27.0837C25.5529 27.0837 26.0828 26.8642 26.4735 26.4735C26.8642 26.0828 27.0837 25.5529 27.0837 25.0003C27.0837 24.4478 26.8642 23.9179 26.4735 23.5272C26.0828 23.1365 25.5529 22.917 25.0003 22.917C24.4478 22.917 23.9179 23.1365 23.5272 23.5272C23.1365 23.9179 22.917 24.4478 22.917 25.0003Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M17.634 32.3654C15.6805 30.4119 14.583 27.7623 14.583 24.9997C14.583 22.237 15.6805 19.5875 17.634 17.634C19.5875 15.6805 22.237 14.583 24.9997 14.583C27.7623 14.583 30.4119 15.6805 32.3654 17.634C34.3189 19.5875 35.4163 22.237 35.4163 24.9997C35.4163 27.7623 34.3189 30.4119 32.3654 32.3654C30.4119 34.3189 27.7623 35.4163 24.9997 35.4163C22.237 35.4163 19.5875 34.3189 17.634 32.3654Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M7.67726 32.1753C6.73498 29.9005 6.25 27.4623 6.25 25C6.25 22.5377 6.73498 20.0995 7.67726 17.8247C8.61953 15.5498 10.0006 13.4828 11.7417 11.7417C13.4828 10.0006 15.5498 8.61953 17.8247 7.67726C20.0995 6.73498 22.5377 6.25 25 6.25C27.4623 6.25 29.9005 6.73498 32.1753 7.67726C34.4502 8.61953 36.5172 10.0006 38.2583 11.7417C39.9993 13.4828 41.3805 15.5498 42.3227 17.8247C43.265 20.0995 43.75 22.5377 43.75 25C43.75 27.4623 43.265 29.9005 42.3227 32.1753C41.3805 34.4502 39.9993 36.5172 38.2583 38.2583C36.5172 39.9993 34.4502 41.3805 32.1753 42.3227C29.9005 43.265 27.4623 43.75 25 43.75C22.5377 43.75 20.0995 43.265 17.8247 42.3227C15.5498 41.3805 13.4828 39.9993 11.7417 38.2583C10.0006 36.5172 8.61953 34.4502 7.67726 32.1753Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <svg width="70" height="12" viewBox="0 0 542 92" fill="none" aria-label="Chrono">
            <path d="M496.562 91.776C469.682 91.776 451.25 72.704 451.25 45.824C451.25 18.944 469.682 0 496.562 0C523.442 0 541.746 18.944 541.746 45.824C541.746 72.704 523.442 91.776 496.562 91.776ZM496.562 79.616C515.122 79.616 528.946 65.28 528.946 45.824C528.946 26.496 515.122 12.16 496.562 12.16C477.874 12.16 464.05 26.496 464.05 45.824C464.05 65.28 477.874 79.616 496.562 79.616Z" fill="#f1f3f5"/>
            <path d="M363.561 90.7523V1.15234H396.585L414.377 79.2323H425.001V1.15234H437.161V90.7523H404.137L386.345 12.6723H375.721V90.7523H363.561Z" fill="#f1f3f5"/>
            <path d="M304.312 91.776C277.432 91.776 259 72.704 259 45.824C259 18.944 277.432 0 304.312 0C331.192 0 349.496 18.944 349.496 45.824C349.496 72.704 331.192 91.776 304.312 91.776ZM304.312 79.616C322.872 79.616 336.696 65.28 336.696 45.824C336.696 26.496 322.872 12.16 304.312 12.16C285.624 12.16 271.8 26.496 271.8 45.824C271.8 65.28 285.624 79.616 304.312 79.616Z" fill="#f1f3f5"/>
            <path d="M183.56 90.7523V1.15234H219.528C239.24 1.15234 250.632 12.8003 250.632 29.1843C250.632 40.5763 245.256 49.5363 235.528 54.0163L255.112 90.7523H241.544L223.368 56.7043C222.472 56.8323 221.576 56.8324 220.68 56.8324H195.72V90.7523H183.56ZM195.72 44.6723H220.68C232.2 44.6723 237.832 38.2723 237.832 29.1843C237.832 19.4563 231.816 12.6723 219.656 12.6723H195.72V44.6723Z" fill="#f1f3f5"/>
            <path d="M94.4351 90.7523V1.15234H106.595V36.2243H152.291V1.15234H164.451V90.7523H152.291V47.1043H106.595V90.7523H94.4351Z" fill="#f1f3f5"/>
            <path d="M44.032 91.776C18.304 91.776 0 72.704 0 45.824C0 18.944 18.304 0 44.032 0C59.776 0 72.704 7.04 80.384 18.816L71.04 28.16C65.792 18.304 56.064 12.16 44.032 12.16C25.728 12.16 12.8 26.112 12.8 45.824C12.8 65.664 25.728 79.616 44.032 79.616C56.192 79.616 66.048 73.344 71.168 63.232L80.384 72.832C72.832 84.608 59.904 91.776 44.032 91.776Z" fill="#f1f3f5"/>
          </svg>
          <span class="rw-brand-sub">Connector</span>
        </div>
      </div>

      <nav class="rw-nav" id="desktopNav">
        <button type="button" class="rw-nav-btn active" data-page="overview" onclick="switchPage('overview')">
          <span class="rw-nav-left">
            <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>
            <span>Overview</span>
          </span>
        </button>
        <button type="button" class="rw-nav-btn" data-page="database" onclick="switchPage('database')">
          <span class="rw-nav-left">
            <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>
            <span>Database</span>
          </span>
        </button>
        <button type="button" class="rw-nav-btn" data-page="settings" onclick="switchPage('settings')">
          <span class="rw-nav-left">
            <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>Settings</span>
          </span>
        </button>
        <button type="button" class="rw-nav-btn" data-page="logs" onclick="switchPage('logs')">
          <span class="rw-nav-left">
            <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
            <span>Logs</span>
          </span>
        </button>
      </nav>
    </div>

    <div class="rw-sidebar-footer">
      <div class="rw-status-row">
        <span class="rw-dot offline" id="sbDot"></span>
        <span class="rw-status-label" id="sbStatusLabel">Checking status...</span>
      </div>
      <div class="rw-status-meta" id="sbAddrLabel">127.0.0.1:4789</div>
    </div>
  </aside>

  <div class="rw-sidebar-drawer-backdrop" id="mobileDrawer" onclick="closeMobileNav()">
    <div class="rw-sidebar-drawer" onclick="event.stopPropagation()">
      <div>
        <div class="rw-brand">
          <div class="rw-brand-mark">
            <svg width="20" height="20" viewBox="0 0 50 50" fill="none" aria-hidden="true">
              <path d="M22.917 25.0003C22.917 25.5529 23.1365 26.0828 23.5272 26.4735C23.9179 26.8642 24.4478 27.0837 25.0003 27.0837C25.5529 27.0837 26.0828 26.8642 26.4735 26.4735C26.8642 26.0828 27.0837 25.5529 27.0837 25.0003C27.0837 24.4478 26.8642 23.9179 26.4735 23.5272C26.0828 23.1365 25.5529 22.917 25.0003 22.917C24.4478 22.917 23.9179 23.1365 23.5272 23.5272C23.1365 23.9179 22.917 24.4478 22.917 25.0003Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M17.634 32.3654C15.6805 30.4119 14.583 27.7623 14.583 24.9997C14.583 22.237 15.6805 19.5875 17.634 17.634C19.5875 15.6805 22.237 14.583 24.9997 14.583C27.7623 14.583 30.4119 15.6805 32.3654 17.634C34.3189 19.5875 35.4163 22.237 35.4163 24.9997C35.4163 27.7623 34.3189 30.4119 32.3654 32.3654C30.4119 34.3189 27.7623 35.4163 24.9997 35.4163C22.237 35.4163 19.5875 34.3189 17.634 32.3654Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M7.67726 32.1753C6.73498 29.9005 6.25 27.4623 6.25 25C6.25 22.5377 6.73498 20.0995 7.67726 17.8247C8.61953 15.5498 10.0006 13.4828 11.7417 11.7417C13.4828 10.0006 15.5498 8.61953 17.8247 7.67726C20.0995 6.73498 22.5377 6.25 25 6.25C27.4623 6.25 29.9005 6.73498 32.1753 7.67726C34.4502 8.61953 36.5172 10.0006 38.2583 11.7417C39.9993 13.4828 41.3805 15.5498 42.3227 17.8247C43.265 20.0995 43.75 22.5377 43.75 25C43.75 27.4623 43.265 29.9005 42.3227 32.1753C41.3805 34.4502 39.9993 36.5172 38.2583 38.2583C36.5172 39.9993 34.4502 41.3805 32.1753 42.3227C29.9005 43.265 27.4623 43.75 25 43.75C22.5377 43.75 20.0995 43.265 17.8247 42.3227C15.5498 41.3805 13.4828 39.9993 11.7417 38.2583C10.0006 36.5172 8.61953 34.4502 7.67726 32.1753Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <svg width="70" height="12" viewBox="0 0 542 92" fill="none" aria-label="Chrono">
              <path d="M496.562 91.776C469.682 91.776 451.25 72.704 451.25 45.824C451.25 18.944 469.682 0 496.562 0C523.442 0 541.746 18.944 541.746 45.824C541.746 72.704 523.442 91.776 496.562 91.776ZM496.562 79.616C515.122 79.616 528.946 65.28 528.946 45.824C528.946 26.496 515.122 12.16 496.562 12.16C477.874 12.16 464.05 26.496 464.05 45.824C464.05 65.28 477.874 79.616 496.562 79.616Z" fill="#f1f3f5"/>
              <path d="M363.561 90.7523V1.15234H396.585L414.377 79.2323H425.001V1.15234H437.161V90.7523H404.137L386.345 12.6723H375.721V90.7523H363.561Z" fill="#f1f3f5"/>
              <path d="M304.312 91.776C277.432 91.776 259 72.704 259 45.824C259 18.944 277.432 0 304.312 0C331.192 0 349.496 18.944 349.496 45.824C349.496 72.704 331.192 91.776 304.312 91.776ZM304.312 79.616C322.872 79.616 336.696 65.28 336.696 45.824C336.696 26.496 322.872 12.16 304.312 12.16C285.624 12.16 271.8 26.496 271.8 45.824C271.8 65.28 285.624 79.616 304.312 79.616Z" fill="#f1f3f5"/>
              <path d="M183.56 90.7523V1.15234H219.528C239.24 1.15234 250.632 12.8003 250.632 29.1843C250.632 40.5763 245.256 49.5363 235.528 54.0163L255.112 90.7523H241.544L223.368 56.7043C222.472 56.8323 221.576 56.8324 220.68 56.8324H195.72V90.7523H183.56ZM195.72 44.6723H220.68C232.2 44.6723 237.832 38.2723 237.832 29.1843C237.832 19.4563 231.816 12.6723 219.656 12.6723H195.72V44.6723Z" fill="#f1f3f5"/>
              <path d="M94.4351 90.7523V1.15234H106.595V36.2243H152.291V1.15234H164.451V90.7523H152.291V47.1043H106.595V90.7523H94.4351Z" fill="#f1f3f5"/>
              <path d="M44.032 91.776C18.304 91.776 0 72.704 0 45.824C0 18.944 18.304 0 44.032 0C59.776 0 72.704 7.04 80.384 18.816L71.04 28.16C65.792 18.304 56.064 12.16 44.032 12.16C25.728 12.16 12.8 26.112 12.8 45.824C12.8 65.664 25.728 79.616 44.032 79.616C56.192 79.616 66.048 73.344 71.168 63.232L80.384 72.832C72.832 84.608 59.904 91.776 44.032 91.776Z" fill="#f1f3f5"/>
            </svg>
            <span class="rw-brand-sub">Connector</span>
          </div>
          <button type="button" class="rw-btn ghost icon-only" aria-label="Close navigation" onclick="closeMobileNav()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <nav class="rw-nav" id="mobileNav">
          <button type="button" class="rw-nav-btn active" data-page="overview" onclick="switchPage('overview'); closeMobileNav()">
            <span class="rw-nav-left">
              <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>
              <span>Overview</span>
            </span>
          </button>
          <button type="button" class="rw-nav-btn" data-page="database" onclick="switchPage('database'); closeMobileNav()">
            <span class="rw-nav-left">
              <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>
              <span>Database</span>
            </span>
          </button>
          <button type="button" class="rw-nav-btn" data-page="settings" onclick="switchPage('settings'); closeMobileNav()">
            <span class="rw-nav-left">
              <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
              <span>Settings</span>
            </span>
          </button>
          <button type="button" class="rw-nav-btn" data-page="logs" onclick="switchPage('logs'); closeMobileNav()">
            <span class="rw-nav-left">
              <svg class="rw-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
              <span>Logs</span>
            </span>
          </button>
        </nav>
      </div>
      <div class="rw-sidebar-footer">
        <div class="rw-status-row">
          <span class="rw-dot offline" id="sbDotMobile"></span>
          <span class="rw-status-label" id="sbStatusLabelMobile">Checking status...</span>
        </div>
        <div class="rw-status-meta" id="sbAddrLabelMobile">127.0.0.1:4789</div>
      </div>
    </div>
  </div>

  <div class="rw-workbench-frame">
    <main class="rw-workbench-sheet" id="mainSheet" data-page="overview">
      <header class="rw-header">
        <div class="rw-header-inner">
          <div class="rw-header-left">
            <button type="button" class="rw-menu-btn" aria-label="Open navigation" onclick="openMobileNav()">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
            </button>
            <div class="rw-breadcrumb">
              <span class="rw-crumb-prefix">Connector</span>
              <span class="rw-crumb-prefix" aria-hidden="true">/</span>
              <strong id="crumbTitle">Overview</strong>
            </div>
          </div>
          <div class="rw-header-right">
            <button type="button" class="rw-cloud-btn" id="hdrStatusBtn" aria-describedby="hdrStatusTip" aria-label="Cloud status" style="anchor-name: --rw_cloud_anc;">
              <span id="hdrCloudIcon" style="display:inline-flex;align-items:center;justify-content:center;"></span>
            </button>
            <div id="hdrStatusTip" popover="hint" role="tooltip" class="rw-tooltip" style="position-anchor: --rw_cloud_anc;">Checking status...</div>
            <a class="rw-btn" id="hdrWebLink" href="http://127.0.0.1:4789/ui" target="_blank" rel="noopener noreferrer" hidden>Open Dashboard</a>
          </div>
        </div>
      </header>

      <div class="rw-scroll" id="mainScroll">
        <div class="rw-container">
          <div id="offlineBanner" class="rw-banner">
            <span id="offlineBannerText">Local offline mode active. Queued events remain stored on disk.</span>
            <button type="button" class="rw-btn" id="offlineBannerAction" onclick="toggleQuickOffline()">Enable Cloud</button>
          </div>

          <div id="updateBanner" class="rw-banner" hidden style="display:none;">
            <span id="updateBannerText">A new version of Chrono Connector is available.</span>
            <button type="button" class="rw-btn primary" id="updateBannerAction" onclick="applyConnectorUpdate()">Update now</button>
          </div>

          <div id="errBanner" class="rw-banner error"></div>

          <!-- PAGE 1: OVERVIEW -->
          <section class="rw-view active" id="view-overview">
            <div class="rw-page-head split">
              <div class="rw-title-block">
                <h1>Chrono Connector</h1>
              </div>
              <div class="rw-actions compact-mobile">
                <button type="button" class="rw-btn" onclick="postAction('/connector/flush', 'Queue flushed')">Flush queue</button>
                <button type="button" class="rw-btn" onclick="postAction('/connector/cache/clear', 'Cache cleared')">Clear cache</button>
                <button type="button" class="rw-btn primary" onclick="switchPage('database')">Manage DB</button>
              </div>
            </div>

            <div class="rw-stats-grid cols-5">
              <div class="rw-stat-tile"><span class="rw-stat-k">DB latency</span><span class="rw-stat-v" id="stLatency">-</span></div>
              <div class="rw-stat-tile"><span class="rw-stat-k">Queued events</span><span class="rw-stat-v" id="stQueue">0</span></div>
              <div class="rw-stat-tile"><span class="rw-stat-k">Total flushed</span><span class="rw-stat-v" id="stFlushed">0</span></div>
              <div class="rw-stat-tile"><span class="rw-stat-k">Cache hits</span><span class="rw-stat-v" id="stCache">0</span></div>
              <div class="rw-stat-tile"><span class="rw-stat-k">HTTP requests</span><span class="rw-stat-v" id="stReqs">0</span></div>
            </div>

            <div class="rw-landing-grid">
              <div class="rw-section">
                <div class="rw-section-head">
                  <h2 class="rw-section-title">Quick controls</h2>
                  <button type="button" class="rw-btn" onclick="switchPage('settings')">All settings</button>
                </div>
                <div class="rw-rows">
                  <div class="rw-row rw-row-inline">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Local offline mode</span>
                      <span class="rw-row-desc">Store events on disk and skip all remote Supabase traffic</span>
                    </div>
                    <button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Local offline mode" id="ov_sw_localOfflineMode" onclick="toggleQuickFlag('localOfflineMode')"><span class="rw-switch-thumb"></span></button>
                  </div>
                  <div class="rw-row rw-row-inline">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Pause queue sync</span>
                      <span class="rw-row-desc">Hold automatic queue flushes while staying connected</span>
                    </div>
                    <button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Pause queue sync" id="ov_sw_pauseSync" onclick="toggleQuickFlag('pauseSync')"><span class="rw-switch-thumb"></span></button>
                  </div>
                  <div class="rw-row rw-row-inline">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Strict local connector</span>
                      <span class="rw-row-desc">Route agent sync locally and block direct Vercel traffic</span>
                    </div>
                    <button type="button" class="rw-switch" role="switch" aria-checked="true" aria-label="Strict local connector" id="ov_sw_strictLocalOnly" onclick="toggleQuickFlag('strictLocalOnly')"><span class="rw-switch-thumb"></span></button>
                  </div>
                </div>
              </div>

              <div class="rw-section">
                <div class="rw-section-head">
                  <h2 class="rw-section-title">Environment</h2>
                  <span class="rw-mono" style="font-size:12px;color:var(--rw-text-muted);" id="ovUptimeText">Up 0s</span>
                </div>
                <div class="rw-rows">
                  <div class="rw-row rw-row-inline">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Local endpoint</span>
                      <span class="rw-row-hint ellipsis" id="ovAddr">127.0.0.1:4789</span>
                    </div>
                    <span class="rw-mono" style="font-size:11.5px;color:var(--rw-text-muted);" id="ovPidText">PID -</span>
                  </div>
                  <div class="rw-row">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Default workspace</span>
                      <span class="rw-row-hint ellipsis" id="ovWs">-</span>
                    </div>
                  </div>
                  <div class="rw-row rw-row-inline">
                    <div class="rw-row-label">
                      <span class="rw-row-name" id="ovSbTitle">Supabase Postgres</span>
                      <span class="rw-row-hint ellipsis" id="ovSbHost">-</span>
                    </div>
                    <span class="rw-status-ind" id="ovSbInd" title="Checking configuration"></span>
                  </div>
                  <div class="rw-row rw-row-inline">
                    <div class="rw-row-label">
                      <span class="rw-row-name" id="ovBucketTitle">Media storage</span>
                      <span class="rw-row-hint ellipsis" id="ovBucket">chrono-media</span>
                    </div>
                    <button type="button" class="rw-btn ghost" style="min-height:30px;padding:0 10px;font-size:12px;" onclick="openSetupWizard('initial', true)">Run setup</button>
                  </div>
                  <div class="rw-row rw-row-inline">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Connector version</span>
                      <span class="rw-row-hint ellipsis" id="ovVersionText">v0.4.0</span>
                    </div>
                    <button type="button" class="rw-btn ghost" id="ovCheckUpdateBtn" style="min-height:30px;padding:0 10px;font-size:12px;" onclick="checkConnectorUpdates()">Check updates</button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- PAGE 2: DATABASE & STORAGE -->
          <section class="rw-view" id="view-database">
            <div class="rw-page-head split">
              <div class="rw-title-block">
                <h1>Database &amp; Storage</h1>
              </div>
              <div class="rw-actions">
                <div id="dbWsDropdownSlot"></div>
                <button type="button" class="rw-btn" id="dbProbeBtn" onclick="loadDbOverview(true)">Probe connection</button>
              </div>
            </div>

            <div class="rw-db-health">
              <div class="rw-status-row">
                <span class="rw-dot offline" id="dbDot"></span>
                <div class="rw-row-label">
                  <span class="rw-row-name" id="dbHealthTitle">PostgreSQL connection</span>
                  <span class="rw-row-desc" id="dbHealthSub">Checking Supabase health and REST latency...</span>
                </div>
              </div>
              <div class="rw-actions">
                <span class="rw-badge" id="dbLatencyBadge">-</span>
                <span class="rw-status-ind" id="dbBucketInd" style="gap:6px;"></span>
              </div>
            </div>

            <div class="rw-tabs-bar" role="tablist" aria-label="Database sections">
              <button type="button" class="rw-tab-btn active" role="tab" aria-selected="true" data-dbtab="tables" onclick="switchDbTab('tables')">Tables</button>
              <button type="button" class="rw-tab-btn" role="tab" aria-selected="false" data-dbtab="storage" onclick="switchDbTab('storage')">Storage</button>
              <button type="button" class="rw-tab-btn" role="tab" aria-selected="false" data-dbtab="queue" onclick="switchDbTab('queue')">Queue &amp; Cache</button>
              <button type="button" class="rw-tab-btn" role="tab" aria-selected="false" data-dbtab="backup" onclick="switchDbTab('backup')">Backup</button>
            </div>

            <!-- DB SUB-TAB 1: TABLES -->
            <div class="rw-subview active" id="db-sub-tables">
              <div class="rw-db-tables-grid" id="dbTableChips"></div>

              <div class="rw-filter-bar">
                <input type="text" class="rw-input rw-search-input" id="dbSearchInput" placeholder="Search by title, name, ID, or external_ref..." onkeydown="if(event.key==='Enter') loadDbRows(true)" />
                <div id="dbStatusFilterSlot"></div>
                <div id="dbLimitDropdownSlot"></div>
                <button type="button" class="rw-btn primary uniform" onclick="loadDbRows(true)">Search</button>
              </div>

              <div class="rw-table-wrap">
                <table class="rw-table" id="dbRowsTable">
                  <thead id="dbRowsHead"><tr><th>Loading...</th></tr></thead>
                  <tbody id="dbRowsBody"></tbody>
                </table>
              </div>

              <div class="rw-section-head">
                <span class="rw-mono" style="font-size:12px;color:var(--rw-text-muted);" id="dbPageInfo">0 records</span>
                <div class="rw-actions">
                  <button type="button" class="rw-btn uniform" id="dbPrevBtn" onclick="pageDbRows(-1)" disabled>Previous</button>
                  <button type="button" class="rw-btn uniform" id="dbNextBtn" onclick="pageDbRows(1)" disabled>Next</button>
                </div>
              </div>
            </div>

            <!-- DB SUB-TAB 2: STORAGE -->
            <div class="rw-subview" id="db-sub-storage">
              <div class="rw-section">
                <div class="rw-section-head">
                  <h2 class="rw-section-title">Media Bucket</h2>
                  <div class="rw-actions">
                    <div id="stPrefixSlot"></div>
                    <button type="button" class="rw-btn" id="stUpBtn" onclick="storageGoUp()" style="display:none;">Up one level</button>
                    <button type="button" class="rw-btn" onclick="loadStorageObjects()">Refresh</button>
                  </div>
                </div>

                <div class="rw-filter-bar">
                  <div id="stUploadKindSlot"></div>
                  <input type="file" id="stUploadFile" accept="image/*" style="display:none;" onchange="handleStorageFileSelected(this)" />
                  <button type="button" class="rw-btn primary" id="stUploadBtn" onclick="document.getElementById('stUploadFile').click()">Upload &amp; optimize image</button>
                </div>
              </div>

              <div class="rw-media-grid" id="storageGrid"></div>
            </div>

            <!-- DB SUB-TAB 3: QUEUE & CACHE -->
            <div class="rw-subview" id="db-sub-queue">
              <div class="rw-section">
                <div class="rw-section-head">
                  <h2 class="rw-section-title">Local Queue &amp; Memory Cache</h2>
                  <div class="rw-actions">
                    <button type="button" class="rw-btn primary" onclick="postAction('/connector/flush', 'Queue flushed'); loadQueueView()">Flush queue</button>
                    <button type="button" class="rw-btn" onclick="postAction('/connector/cache/clear', 'Cache cleared')">Clear cache</button>
                    <button type="button" class="rw-btn danger" onclick="confirmClearQueue()">Discard queue</button>
                  </div>
                </div>
              </div>

              <div class="rw-stats-grid">
                <div class="rw-stat-tile"><span class="rw-stat-k">Pending</span><span class="rw-stat-v" id="qPending">0</span></div>
                <div class="rw-stat-tile"><span class="rw-stat-k">Total queued</span><span class="rw-stat-v" id="qTotal">0</span></div>
                <div class="rw-stat-tile"><span class="rw-stat-k">Coalesced</span><span class="rw-stat-v" id="qCoalesced">0</span></div>
                <div class="rw-stat-tile"><span class="rw-stat-k">Patch dedup</span><span class="rw-stat-v" id="qDedup">0</span></div>
                <div class="rw-stat-tile"><span class="rw-stat-k">Network retries</span><span class="rw-stat-v" id="qRetry">0</span></div>
                <div class="rw-stat-tile"><span class="rw-stat-k">Dropped</span><span class="rw-stat-v" id="qDropped">0</span></div>
              </div>

              <div class="rw-table-wrap">
                <table class="rw-table">
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Workspace</th>
                      <th>Details</th>
                      <th>Source</th>
                      <th>Count</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody id="queueTableBody"></tbody>
                </table>
              </div>
            </div>

            <!-- DB SUB-TAB 4: BACKUP -->
            <div class="rw-subview" id="db-sub-backup">
              <div class="rw-section">
                <div class="rw-section-head">
                  <h2 class="rw-section-title">Workspace Snapshot Export</h2>
                  <button type="button" class="rw-btn primary" id="backupDownloadBtn" onclick="downloadWorkspaceBackup()">Download JSON snapshot</button>
                </div>
                <div class="rw-rows" id="backupResultInfo">
                  <div class="rw-row">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Local configuration file</span>
                      <span class="rw-row-desc">JSON settings stored outside project repositories</span>
                      <span class="rw-row-hint" id="bkConfigPath">-</span>
                    </div>
                  </div>
                  <div class="rw-row">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Persistent queue file</span>
                      <span class="rw-row-desc">Offline activity buffer saved across daemon restarts</span>
                      <span class="rw-row-hint" id="bkQueuePath">-</span>
                    </div>
                  </div>
                  <div class="rw-row">
                    <div class="rw-row-label">
                      <span class="rw-row-name">Rotating runtime log file</span>
                      <span class="rw-row-desc">Local execution log automatically rotated by size</span>
                      <span class="rw-row-hint" id="bkLogPath">-</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- PAGE 3: SETTINGS (PRECISION CATEGORIZED COLUMN) -->
          <section class="rw-view" id="view-settings">
            <div class="rw-page-head split">
              <div class="rw-title-block">
                <h1>Connector Settings</h1>
              </div>
              <div class="rw-actions">
                <button type="button" class="rw-btn uniform" onclick="openSetupWizard('initial', true)">Setup wizard</button>
                <button type="button" class="rw-btn uniform" onclick="postAction('/connector/reload', 'Configuration reloaded from disk')">Reload disk</button>
                <button type="button" class="rw-btn primary uniform" id="saveSettingsBtn" onclick="saveSettings()">Save settings</button>
              </div>
            </div>

            <div class="rw-tabs-bar" aria-label="Settings category filter">
              <button type="button" class="rw-tab-btn active" data-cat="all" onclick="filterSettingsCat('all')">All</button>
              <button type="button" class="rw-tab-btn" data-cat="conn" onclick="filterSettingsCat('conn')">Connection</button>
              <button type="button" class="rw-tab-btn" data-cat="sync" onclick="filterSettingsCat('sync')">Sync &amp; Network</button>
              <button type="button" class="rw-tab-btn" data-cat="queue" onclick="filterSettingsCat('queue')">Queue &amp; Cache</button>
              <button type="button" class="rw-tab-btn" data-cat="media" onclick="filterSettingsCat('media')">Media</button>
              <button type="button" class="rw-tab-btn" data-cat="sec" onclick="filterSettingsCat('sec')">Security</button>
              <button type="button" class="rw-tab-btn" data-cat="sys" onclick="filterSettingsCat('sys')">System</button>
            </div>

            <!-- CATEGORY 1: CONNECTION & SUPABASE -->
            <div class="rw-cat-section" data-cat-group="conn">
              <div class="rw-cat-header">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                <h2>Connection &amp; Supabase</h2>
              </div>
              <div class="rw-rows">
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_listenAddr" class="rw-row-name">Local listen address</label><span class="rw-row-desc">HTTP bind host and port used by CLI and agents</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_listenAddr" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_dashboardUrl" class="rw-row-name">Dashboard web URL</label><span class="rw-row-desc">Base URL opened by quick web dashboard links</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_dashboardUrl" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_publicMediaBaseUrl" class="rw-row-name">Public media base URL</label><span class="rw-row-desc">Origin used when generating public asset URLs</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_publicMediaBaseUrl" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_supabaseUrl" class="rw-row-name">Supabase URL</label><span class="rw-row-desc">Project endpoint URL, leave empty for offline-only mode</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_supabaseUrl" placeholder="https://xxxx.supabase.co" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label">
                    <label for="f_supabaseSecretKey" class="rw-row-name">Supabase Secret Key <span class="rw-status-ind" id="sbKeyStatusInd"></span></label>
                    <span class="rw-row-desc">Leave blank to keep the existing key in chrono-connector.json</span>
                  </div>
                  <div class="rw-row-ctrl">
                    <div class="rw-secret-row">
                      <div class="rw-input-wrap">
                        <input type="password" class="rw-input" id="f_supabaseSecretKey" autocomplete="new-password" placeholder="Enter new secret key..." />
                        <button type="button" class="rw-eye-btn" aria-label="Show or hide secret key" onclick="toggleSecretInput('f_supabaseSecretKey')">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        </button>
                      </div>
                      <button type="button" class="rw-btn danger" id="clearSbKeyBtn" onclick="clearSecretFlag('supabaseSecretKey')" style="display:none;">Remove</button>
                    </div>
                  </div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_supabaseRestPath" class="rw-row-name">Supabase REST path</label><span class="rw-row-desc">Relative PostgREST API path on the Supabase host</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_supabaseRestPath" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_supabaseStoragePath" class="rw-row-name">Supabase Storage path</label><span class="rw-row-desc">Relative Storage API path for media uploads and browsing</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_supabaseStoragePath" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_supabaseBucket" class="rw-row-name">Media storage bucket</label><span class="rw-row-desc">Target Supabase Storage bucket for optimized assets</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_supabaseBucket" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_localDbHost" class="rw-row-name">Local database host</label><span class="rw-row-desc">Hostname or IP used when Local backend mode is active</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_localDbHost" placeholder="127.0.0.1" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_localDbName" class="rw-row-name">Local database name</label><span class="rw-row-desc">Target schema or database name for Local backend mode</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_localDbName" placeholder="chrono" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_sqlitePath" class="rw-row-name">Offline SQLite path</label><span class="rw-row-desc">Embedded SQLite storage file path for zero-network mode</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_sqlitePath" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Detected workspace</span><span class="rw-row-desc">Select a Supabase workspace to fill the default ID below</span></div>
                  <div class="rw-row-ctrl"><div class="rw-select-wrap" id="setDefaultWsDropdownSlot"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_defaultWorkspaceId" class="rw-row-name">Default workspace ID</label><span class="rw-row-desc">Fallback workspace ID used when a request omits one</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_defaultWorkspaceId" placeholder="workspace-id" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label">
                    <label for="f_defaultApiKey" class="rw-row-name">Default agent API key <span class="rw-status-ind" id="apiKeyStatusInd"></span></label>
                    <span class="rw-row-desc">Optional local fallback key when local API auth is disabled</span>
                  </div>
                  <div class="rw-row-ctrl">
                    <div class="rw-secret-row">
                      <div class="rw-input-wrap">
                        <input type="password" class="rw-input" id="f_defaultApiKey" autocomplete="new-password" placeholder="chr_..." />
                        <button type="button" class="rw-eye-btn" aria-label="Show or hide API key" onclick="toggleSecretInput('f_defaultApiKey')">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        </button>
                      </div>
                      <button type="button" class="rw-btn danger" id="clearApiKeyBtn" onclick="clearSecretFlag('defaultApiKey')" style="display:none;">Remove</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- CATEGORY 2: SYNC & NETWORK -->
            <div class="rw-cat-section" data-cat-group="sync">
              <div class="rw-cat-header">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                <h2>Sync &amp; Network</h2>
              </div>
              <div class="rw-rows">
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Local offline mode</span><span class="rw-row-desc">Store events on disk and skip all remote Supabase traffic</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Local offline mode" id="sw_localOfflineMode" onclick="toggleSwitch('localOfflineMode')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Pause queue sync</span><span class="rw-row-desc">Hold automatic queue flushes while staying connected</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Pause queue sync" id="sw_pauseSync" onclick="toggleSwitch('pauseSync')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Strict local connector</span><span class="rw-row-desc">Route agent sync locally and block direct Vercel traffic</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="true" aria-label="Strict local connector" id="sw_strictLocalOnly" onclick="toggleSwitch('strictLocalOnly')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Forward node workflow events</span><span class="rw-row-desc">Notify dashboard webhooks on agent mutations when strict local mode is off</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Forward node workflow events" id="sw_forwardNodeEvents" onclick="toggleSwitch('forwardNodeEvents')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_httpTimeoutSecs" class="rw-row-name">HTTP request timeout</label><span class="rw-row-desc">Maximum wait time in seconds per Supabase request (3 to 120s)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_httpTimeoutSecs"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_maxRetryAttempts" class="rw-row-name">Max retry attempts</label><span class="rw-row-desc">Automatic retries after transient Supabase transport failures (0 to 10)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_maxRetryAttempts"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_retryBackoffMs" class="rw-row-name">Initial retry backoff</label><span class="rw-row-desc">Starting delay in milliseconds before exponential backoff (200 to 30000ms)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_retryBackoffMs"></div></div>
                </div>
              </div>
            </div>

            <!-- CATEGORY 3: QUEUE & CACHE -->
            <div class="rw-cat-section" data-cat-group="queue">
              <div class="rw-cat-header">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
                <h2>Queue &amp; Cache</h2>
              </div>
              <div class="rw-rows">
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Auto flush queue</span><span class="rw-row-desc">Periodically flush queued telemetry batches in the background</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Auto flush queue" id="sw_autoFlushEnabled" onclick="toggleSwitch('autoFlushEnabled')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_flushIntervalSecs" class="rw-row-name">Flush interval</label><span class="rw-row-desc">Seconds between scheduled queue flush runs (2 to 3600s)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_flushIntervalSecs"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Persistent offline queue</span><span class="rw-row-desc">Persist buffered events to disk to survive restarts</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Persistent offline queue" id="sw_offlineQueueEnabled" onclick="toggleSwitch('offlineQueueEnabled')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_maxQueueSize" class="rw-row-name">Max queue size</label><span class="rw-row-desc">Maximum buffered events retained in the disk queue (10 to 10000)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_maxQueueSize"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_batchFlushMaxSize" class="rw-row-name">Max batch flush size</label><span class="rw-row-desc">Maximum events dispatched in one batch write to Supabase (1 to 200)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_batchFlushMaxSize"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_coalesceActions" class="rw-row-name">Coalesced actions</label><span class="rw-row-desc">Comma-separated action names merged before flushing to Postgres</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_coalesceActions" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Local snapshot cache</span><span class="rw-row-desc">Serve repeated read requests directly from in-memory cache</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Local snapshot cache" id="sw_enableCache" onclick="toggleSwitch('enableCache')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_cacheTtlSecs" class="rw-row-name">Cache TTL</label><span class="rw-row-desc">Expiration lifetime in seconds for cached read snapshots (2 to 3600s)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_cacheTtlSecs"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Deduplicate issue patches</span><span class="rw-row-desc">Skip redundant issue updates that repeat unchanged fields</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Deduplicate issue patches" id="sw_dedupIssuePatches" onclick="toggleSwitch('dedupIssuePatches')"><span class="rw-switch-thumb"></span></button></div>
                </div>
              </div>
            </div>

            <!-- CATEGORY 4: MEDIA & WEBP -->
            <div class="rw-cat-section" data-cat-group="media">
              <div class="rw-cat-header">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                <h2>Media &amp; WebP</h2>
              </div>
              <div class="rw-rows">
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_localMediaDir" class="rw-row-name">Local media directory</label><span class="rw-row-desc">Disk directory used when Local Directory media storage is active</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_localMediaDir" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaS3Endpoint" class="rw-row-name">Custom or S3 media endpoint</label><span class="rw-row-desc">Optional remote R2, S3, or custom object storage origin</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_mediaS3Endpoint" placeholder="https://..." /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaS3Bucket" class="rw-row-name">S3/R2 bucket name</label><span class="rw-row-desc">Target bucket for S3 or Cloudflare R2 media uploads</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_mediaS3Bucket" placeholder="chrono-media" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaS3Region" class="rw-row-name">S3/R2 region</label><span class="rw-row-desc">Use auto for Cloudflare R2 or AWS region name</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_mediaS3Region" placeholder="auto" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaS3PublicUrl" class="rw-row-name">S3/R2 public media domain</label><span class="rw-row-desc">Public CDN origin mapped to your S3/R2 bucket</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_mediaS3PublicUrl" placeholder="https://img.example.com" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaS3AccessKeyId" class="rw-row-name">S3/R2 access key ID</label><span class="rw-row-desc">Access key used to sign SigV4 requests for R2/S3</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_mediaS3AccessKeyId" placeholder="Access key ID..." /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label">
                    <label for="f_mediaS3SecretAccessKey" class="rw-row-name">S3/R2 secret access key <span class="rw-status-ind" id="s3KeyStatusInd"></span></label>
                    <span class="rw-row-desc">Leave blank to keep the existing S3 secret in chrono-connector.json</span>
                  </div>
                  <div class="rw-row-ctrl">
                    <div class="rw-secret-row">
                      <div class="rw-input-wrap">
                        <input type="password" class="rw-input" id="f_mediaS3SecretAccessKey" autocomplete="new-password" placeholder="Enter new S3 secret key..." />
                        <button type="button" class="rw-eye-btn" aria-label="Show or hide S3 secret key" onclick="toggleSecretInput('f_mediaS3SecretAccessKey')">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        </button>
                      </div>
                      <button type="button" class="rw-btn danger" id="clearS3KeyBtn" onclick="clearSecretFlag('mediaS3SecretAccessKey')" style="display:none;">Remove</button>
                    </div>
                  </div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Always encode lossless WebP</span><span class="rw-row-desc">Re-encode uploaded raster assets locally into lossless WebP</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Always encode lossless WebP" id="sw_mediaAlwaysWebp" onclick="toggleSwitch('mediaAlwaysWebp')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaCoverMaxWidth" class="rw-row-name">Max cover width</label><span class="rw-row-desc">Maximum pixel width when resizing cover banners (640 to 4096px)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_mediaCoverMaxWidth"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaCoverMaxHeight" class="rw-row-name">Max cover height</label><span class="rw-row-desc">Maximum pixel height when resizing cover banners (320 to 4096px)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_mediaCoverMaxHeight"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaIconMaxSize" class="rw-row-name">Max icon dimension</label><span class="rw-row-desc">Maximum square pixel dimension for workspace icons (64 to 2048px)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_mediaIconMaxSize"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_mediaMaxUploadMb" class="rw-row-name">Max upload file size</label><span class="rw-row-desc">Maximum source upload payload accepted in megabytes (1 to 50 MB)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_mediaMaxUploadMb"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Sanitize SVG uploads</span><span class="rw-row-desc">Strip scripts and unsafe attributes from uploaded vector graphics</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Sanitize SVG uploads" id="sw_mediaSvgSanitize" onclick="toggleSwitch('mediaSvgSanitize')"><span class="rw-switch-thumb"></span></button></div>
                </div>
              </div>
            </div>

            <!-- CATEGORY 5: SECURITY & ACCESS -->
            <div class="rw-cat-section" data-cat-group="sec">
              <div class="rw-cat-header">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                <h2>Security &amp; Access</h2>
              </div>
              <div class="rw-rows">
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Require local API auth</span><span class="rw-row-desc">Require a valid Bearer or agent API key on local REST calls</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Require local API auth" id="sw_localAuthRequired" onclick="toggleSwitch('localAuthRequired')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_allowedWorkspaces" class="rw-row-name">Allowed workspaces</label><span class="rw-row-desc">Comma-separated workspace ID allowlist (leave empty to allow all)</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_allowedWorkspaces" placeholder="workspace-1, workspace-2" /></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Enable local Web UI</span><span class="rw-row-desc">Serve this browser dashboard on /ui when starting the daemon</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="true" aria-label="Enable local Web UI" id="sw_enableLocalWebUi" onclick="toggleSwitch('enableLocalWebUi')"><span class="rw-switch-thumb"></span></button></div>
                </div>
              </div>
            </div>

            <!-- CATEGORY 6: WINDOWS SYSTEM & LOGS -->
            <div class="rw-cat-section" data-cat-group="sys">
              <div class="rw-cat-header">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                <h2>Windows System &amp; Logs</h2>
              </div>
              <div class="rw-rows">
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Windows autostart</span><span class="rw-row-desc">Launch Chrono Connector automatically upon Windows user sign-in</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Windows autostart" id="sw_autostart" onclick="toggleSwitch('autostart')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Process priority</span><span class="rw-row-desc">Windows OS scheduling priority assigned to the connector process</span></div>
                  <div class="rw-row-ctrl"><div class="rw-select-wrap" id="setPriorityDropdownSlot"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Left-click tray menu</span><span class="rw-row-desc">Open the Windows tray menu on primary left click</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Left-click tray menu" id="sw_trayMenuOnLeftClick" onclick="toggleSwitch('trayMenuOnLeftClick')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Tray error notifications</span><span class="rw-row-desc">Surface error indicators in the Windows tray when sync fails</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Tray error notifications" id="sw_trayNotificationsOnError" onclick="toggleSwitch('trayNotificationsOnError')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Write logs to file</span><span class="rw-row-desc">Append daemon diagnostics to chrono-connector.log on disk</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="false" aria-label="Write logs to file" id="sw_logToFile" onclick="toggleSwitch('logToFile')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_logMaxSizeMb" class="rw-row-name">Max log file size</label><span class="rw-row-desc">Maximum log file size in megabytes before automatic rotation (1 to 50 MB)</span></div>
                  <div class="rw-row-ctrl"><div class="rw-slider-wrap" id="sl_logMaxSizeMb"></div></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><span class="rw-row-name">Check for updates on startup</span><span class="rw-row-desc">Verify connector releases on GitHub automatically when online</span></div>
                  <div class="rw-row-ctrl"><button type="button" class="rw-switch" role="switch" aria-checked="true" aria-label="Check for updates on startup" id="sw_autoCheckUpdates" onclick="toggleSwitch('autoCheckUpdates')"><span class="rw-switch-thumb"></span></button></div>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label"><label for="f_updateManifestUrl" class="rw-row-name">Update manifest URL</label><span class="rw-row-desc">JSON manifest endpoint for standalone Connector updates</span></div>
                  <div class="rw-row-ctrl"><input type="text" class="rw-input" id="f_updateManifestUrl" placeholder="https://github.com/cristianobleve/chrono/releases/latest/download/connector-latest.json" /></div>
                </div>
              </div>
            </div>
          </section>

          <!-- PAGE 4: LOGS -->
          <section class="rw-view" id="view-logs">
            <div class="rw-page-head split">
              <div class="rw-title-block">
                <h1>Runtime Logs</h1>
              </div>
              <div class="rw-actions">
                <button type="button" class="rw-btn uniform" onclick="copyLogs()">Copy logs</button>
                <button type="button" class="rw-btn primary uniform" onclick="loadLogs()">Refresh logs</button>
              </div>
            </div>

            <div class="rw-section">
              <div class="rw-filter-bar">
                <input type="text" class="rw-input rw-search-input" id="logSearchInput" placeholder="Filter log entries..." oninput="renderFilteredLogs()" />
                <div id="logLevelDropdownSlot"></div>
                <div id="logLimitDropdownSlot"></div>
              </div>
              <div class="rw-section-head">
                <span class="rw-mono" style="font-size:11.5px;color:var(--rw-text-muted);" id="logPathLabel">-</span>
                <span class="rw-mono" style="font-size:11.5px;color:var(--rw-text-muted);" id="logCountLabel">0 lines</span>
              </div>
              <pre id="logBox" class="rw-logs">Loading logs...</pre>
            </div>
          </section>
        </div>
      </div>

      <div class="rw-save-bar" id="settingsSaveBar">
        <div class="rw-save-bar-inner">
          <div class="rw-dirty-state" id="settingsDirtyState">
            <span class="rw-dot online" id="settingsDirtyDot"></span>
            <span id="settingsDirtyText">All changes saved</span>
          </div>
          <div class="rw-actions">
            <button type="button" class="rw-btn uniform" id="settingsResetBtn" onclick="resetUnsavedSettings()" disabled>Reset</button>
            <button type="button" class="rw-btn primary uniform" onclick="saveSettings()">Save settings</button>
          </div>
        </div>
      </div>
    </main>
  </div>
</div>

<!-- Native Top-Layer Dialog: Row Inspector & Quick Edit -->
<dialog id="rowDialog" class="rw-dialog" aria-labelledby="rowDialogTitle">
  <div class="rw-dialog-head">
    <h2 class="rw-dialog-title" id="rowDialogTitle">Record details</h2>
    <button type="button" class="rw-btn ghost" onclick="closeDialog('rowDialog')">Close</button>
  </div>
  <div class="rw-dialog-body" id="rowDialogBody"></div>
  <div class="rw-dialog-foot" id="rowDialogFoot"></div>
</dialog>

<!-- Native Top-Layer Dialog: Confirm Destructive Action -->
<dialog id="confirmDialog" class="rw-dialog" aria-labelledby="confirmDialogTitle" style="width:min(440px,calc(100vw - 24px));">
  <div class="rw-dialog-head">
    <h2 class="rw-dialog-title" id="confirmDialogTitle">Confirm action</h2>
    <button type="button" class="rw-btn ghost" onclick="closeDialog('confirmDialog')">Close</button>
  </div>
  <div class="rw-dialog-body">
    <p id="confirmDialogMsg" style="margin:0;font-size:13px;color:var(--rw-text-secondary);"></p>
  </div>
  <div class="rw-dialog-foot">
    <button type="button" class="rw-btn uniform" onclick="closeDialog('confirmDialog')">Cancel</button>
    <button type="button" class="rw-btn danger uniform" id="confirmDialogBtn">Confirm</button>
  </div>
</dialog>

<div id="toast" class="rw-toast" role="status" aria-live="polite"></div>

<script>
const TEXT_FIELDS = [
  "listenAddr", "dashboardUrl", "publicMediaBaseUrl", "supabaseUrl",
  "supabaseRestPath", "supabaseStoragePath", "supabaseBucket",
  "localDbHost", "localDbName", "sqlitePath", "localMediaDir",
  "mediaS3Endpoint", "mediaS3Region", "mediaS3Bucket", "mediaS3PublicUrl",
  "mediaS3AccessKeyId", "updateManifestUrl"
];
const SLIDER_SPECS = [
  { key: "httpTimeoutSecs", min: 3, max: 120, step: 1, unit: "s", label: "HTTP request timeout" },
  { key: "maxRetryAttempts", min: 0, max: 10, step: 1, unit: "x", label: "Max retry attempts" },
  { key: "retryBackoffMs", min: 200, max: 30000, step: 1, unit: "ms", label: "Initial retry backoff" },
  { key: "flushIntervalSecs", min: 2, max: 3600, step: 1, unit: "s", label: "Flush interval" },
  { key: "maxQueueSize", min: 10, max: 10000, step: 1, unit: "ev", label: "Max queue size" },
  { key: "batchFlushMaxSize", min: 1, max: 200, step: 1, unit: "ev", label: "Max batch flush size" },
  { key: "cacheTtlSecs", min: 2, max: 3600, step: 1, unit: "s", label: "Cache TTL" },
  { key: "mediaCoverMaxWidth", min: 640, max: 4096, step: 1, unit: "px", label: "Max cover width" },
  { key: "mediaCoverMaxHeight", min: 320, max: 4096, step: 1, unit: "px", label: "Max cover height" },
  { key: "mediaIconMaxSize", min: 64, max: 2048, step: 1, unit: "px", label: "Max icon dimension" },
  { key: "mediaMaxUploadMb", min: 1, max: 50, step: 1, unit: "MB", label: "Max upload file size" },
  { key: "logMaxSizeMb", min: 1, max: 50, step: 1, unit: "MB", label: "Max log file size" }
];
const NUM_FIELDS = SLIDER_SPECS.map((s) => s.key);
const BOOL_FIELDS = [
  "localOfflineMode", "autostart", "pauseSync", "autoFlushEnabled", "offlineQueueEnabled",
  "enableCache", "dedupIssuePatches", "strictLocalOnly", "forwardNodeEvents", "localAuthRequired",
  "mediaAlwaysWebp", "mediaSvgSanitize", "trayMenuOnLeftClick",
  "trayNotificationsOnError", "logToFile", "enableLocalWebUi", "autoCheckUpdates"
];
const PAGE_TITLES = {
  overview: "Overview",
  database: "Database",
  settings: "Settings",
  logs: "Logs"
};

const PRIORITY_OPTIONS = [
  { value: "normal", label: "Normal", hint: "normal" },
  { value: "above_normal", label: "Above Normal", hint: "above_normal" },
  { value: "high", label: "High", hint: "high" }
];

const LIMIT_OPTIONS = [
  { value: "15", label: "15 rows" },
  { value: "25", label: "25 rows" },
  { value: "50", label: "50 rows" },
  { value: "100", label: "100 rows" }
];

const UPLOAD_KIND_OPTIONS = [
  { value: "attachment", label: "Attachment", hint: "attachment" },
  { value: "cover", label: "Cover 2560px", hint: "cover" },
  { value: "icon", label: "Icon 512px", hint: "icon" },
  { value: "avatar", label: "Avatar", hint: "avatar" }
];

const LOG_LEVEL_OPTIONS = [
  { value: "ALL", label: "All levels" },
  { value: "INFO", label: "INFO only" },
  { value: "WARN", label: "WARN only" },
  { value: "ERROR", label: "ERROR only" }
];

const LOG_LIMIT_OPTIONS = [
  { value: "100", label: "Last 100" },
  { value: "250", label: "Last 250" },
  { value: "500", label: "Last 500" },
  { value: "1000", label: "Last 1000" }
];

const TABLE_STATUS_OPTIONS = {
  projects: [
    { value: "__all__", label: "All statuses" },
    { value: "Planned", label: "Planned" },
    { value: "In Progress", label: "In Progress" },
    { value: "Completed", label: "Completed" },
    { value: "Backlog", label: "Backlog" },
    { value: "Paused", label: "Paused" },
    { value: "Canceled", label: "Canceled" }
  ],
  issues: [
    { value: "__all__", label: "All statuses" },
    { value: "backlog", label: "Backlog", hint: "backlog" },
    { value: "todo", label: "Todo", hint: "todo" },
    { value: "in_progress", label: "In Progress", hint: "in_progress" },
    { value: "done", label: "Done", hint: "done" },
    { value: "canceled", label: "Canceled", hint: "canceled" }
  ]
};

const boolState = {};
const selectRegistry = {};
const sliderRegistry = {};
let activePage = "overview";
let activeDbTab = "tables";
let currentConfig = {};
let clearSecretFlags = { supabaseSecretKey: false, defaultApiKey: false, mediaS3SecretAccessKey: false };
let dbOverviewData = null;
let selectedDbWorkspace = "";
let selectedDbTable = "projects";
let selectedDbStatus = "__all__";
let selectedDbLimit = 25;
let selectedDbOffset = 0;
let dbRowsTotal = 0;
let currentDbRows = [];
let storagePrefix = "";
let selectedUploadKind = "attachment";
let currentLogLines = [];
let selectedLogLevel = "ALL";
let selectedLogLimit = "250";
let selectedPriority = "above_normal";
let settingsDirty = false;
let toastTimer = null;
let cloudTipHideTimer = null;

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function checkSvgHtml(titleText) {
  return '<svg class="rw-check-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-label="' + esc(titleText || "Configured") + '"><polyline points="20 6 9 17 4 12"/></svg>';
}

function renderStatusIndicator(el, kind, titleText) {
  if (!el) return;
  el.title = titleText || "";
  el.setAttribute("aria-label", titleText || "");
  if (kind === "ok") {
    el.innerHTML = checkSvgHtml(titleText || "Configured");
  } else {
    const dotCls = kind === "warn" ? "paused" : kind === "err" ? "error" : "offline";
    el.innerHTML = '<span class="rw-dot ' + dotCls + '" aria-hidden="true"></span>';
  }
}

function updateCloudHeaderIcon(modeKind, statusLabel, tipText) {
  const iconEl = document.getElementById("hdrCloudIcon");
  const tipEl = document.getElementById("hdrStatusTip");
  const btnEl = document.getElementById("hdrStatusBtn");
  if (!iconEl || !tipEl || !btnEl) return;

  btnEl.dataset.state = modeKind;
  btnEl.setAttribute("aria-label", statusLabel);
  tipEl.textContent = tipText || statusLabel;

  let strokeColor = "#d4d8e0";
  let badgeSvg = "";
  if (modeKind === "online") {
    badgeSvg = '<circle cx="18.2" cy="17.2" r="4.8" fill="#090a0d"/><path d="M16.2 17.3l1.4 1.4 2.8-3" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
  } else if (modeKind === "paused") {
    badgeSvg = '<circle cx="18.2" cy="17.2" r="4.8" fill="#090a0d"/><line x1="16.9" y1="15.3" x2="16.9" y2="19.1" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/><line x1="19.5" y1="15.3" x2="19.5" y2="19.1" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>';
  } else if (modeKind === "error") {
    strokeColor = "#fca5a5";
    badgeSvg = '<circle cx="18.2" cy="17.2" r="4.8" fill="#090a0d"/><line x1="16.3" y1="15.3" x2="20.1" y2="19.1" stroke="#f87171" stroke-width="2.1" stroke-linecap="round"/><line x1="20.1" y1="15.3" x2="16.3" y2="19.1" stroke="#f87171" stroke-width="2.1" stroke-linecap="round"/>';
  } else {
    strokeColor = "#8e95a3";
    badgeSvg = '<circle cx="18.2" cy="17.2" r="4.6" fill="#090a0d"/><circle cx="18.2" cy="17.2" r="2.7" fill="#7d8492"/>';
  }

  iconEl.innerHTML =
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M17.5 19H7a4.5 4.5 0 0 1-.4-8.98A6 6 0 0 1 18.2 8.7 4 4 0 0 1 17.5 19Z" stroke="' + strokeColor + '" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>' +
      badgeSvg +
    '</svg>';
}

function initCloudTooltip() {
  const btn = document.getElementById("hdrStatusBtn");
  const tip = document.getElementById("hdrStatusTip");
  if (!btn || !tip) return;

  function placeFallbackTip() {
    if (typeof CSS === "undefined" || !CSS.supports || !CSS.supports("position-area", "block-end")) {
      const rect = btn.getBoundingClientRect();
      tip.style.setProperty("--rw-tip-top", Math.round(rect.bottom + 6) + "px");
      tip.style.setProperty("--rw-tip-left", Math.max(12, Math.round(rect.right - tip.offsetWidth)) + "px");
    }
  }

  function showTip() {
    if (cloudTipHideTimer) { clearTimeout(cloudTipHideTimer); cloudTipHideTimer = null; }
    try {
      if (tip.showPopover && !tip.matches(":popover-open")) tip.showPopover();
    } catch {}
    placeFallbackTip();
  }

  function scheduleHideTip() {
    if (cloudTipHideTimer) clearTimeout(cloudTipHideTimer);
    cloudTipHideTimer = setTimeout(() => {
      try {
        if (tip.hidePopover && tip.matches(":popover-open")) tip.hidePopover();
      } catch {}
    }, 90);
  }

  btn.addEventListener("pointerenter", showTip);
  btn.addEventListener("pointerleave", scheduleHideTip);
  btn.addEventListener("focus", showTip);
  btn.addEventListener("blur", scheduleHideTip);
  tip.addEventListener("pointerenter", showTip);
  tip.addEventListener("pointerleave", scheduleHideTip);
}

function formatDuration(secs) {
  const s = Math.max(0, Number(secs || 0));
  if (s < 60) return s + "s";
  const m = Math.floor(s / 60);
  if (m < 60) return m + "m " + (s % 60) + "s";
  const h = Math.floor(m / 60);
  return h + "h " + (m % 60) + "m";
}

function formatBytes(bytes) {
  const b = Number(bytes);
  if (!Number.isFinite(b) || b <= 0) return "-";
  if (b < 1024) return b + " B";
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
  return (b / (1024 * 1024)).toFixed(2) + " MB";
}

function shortDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-US", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2500);
}

/* Custom Range Sliders (ChronoSlider) */
function mountChronoSlider(spec) {
  const host = document.getElementById("sl_" + spec.key);
  if (!host) return null;

  host.innerHTML =
    '<input type="range" class="rw-range" id="rng_' + spec.key + '" min="' + spec.min + '" max="' + spec.max + '" step="' + spec.step + '" aria-label="' + esc(spec.label) + '" />' +
    '<div class="rw-slider-valbox">' +
      '<input type="text" inputmode="numeric" class="rw-slider-num" id="f_' + spec.key + '" aria-label="' + esc(spec.label + " numeric value") + '" />' +
      '<span class="rw-slider-unit">' + esc(spec.unit) + '</span>' +
    '</div>';

  const rangeEl = document.getElementById("rng_" + spec.key);
  const numEl = document.getElementById("f_" + spec.key);

  function clampVal(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return spec.min;
    return Math.max(spec.min, Math.min(spec.max, Math.round(n)));
  }

  function updateVisual(val) {
    const pct = spec.max > spec.min ? ((val - spec.min) / (spec.max - spec.min)) * 100 : 0;
    rangeEl.style.setProperty("--slider-progress", Math.max(0, Math.min(100, pct)) + "%");
    rangeEl.setAttribute("aria-valuetext", val + " " + spec.unit);
  }

  function setValue(raw, markDirty) {
    const val = clampVal(raw);
    rangeEl.value = String(val);
    numEl.value = String(val);
    updateVisual(val);
    if (markDirty) setSettingsDirty(true);
    return val;
  }

  rangeEl.addEventListener("input", () => {
    const val = clampVal(rangeEl.value);
    numEl.value = String(val);
    updateVisual(val);
    setSettingsDirty(true);
  });

  numEl.addEventListener("input", () => {
    const raw = numEl.value.trim();
    if (/^\d+$/.test(raw)) {
      const n = Number(raw);
      if (n >= spec.min && n <= spec.max) {
        rangeEl.value = String(n);
        updateVisual(n);
      }
    }
    setSettingsDirty(true);
  });

  numEl.addEventListener("blur", () => {
    setValue(numEl.value, false);
  });

  setValue(spec.min, false);

  const api = {
    setValue(v) { return setValue(v, false); },
    getValue() { return clampVal(numEl.value || rangeEl.value); }
  };
  sliderRegistry[spec.key] = api;
  return api;
}

function initSliders() {
  for (const spec of SLIDER_SPECS) {
    mountChronoSlider(spec);
  }
}

/* Custom Popover + Anchor Positioned Dropdown (ChronoSelect) */
let selectUid = 0;
function mountChronoSelect(containerId, config) {
  const host = document.getElementById(containerId);
  if (!host) return null;
  selectUid += 1;
  const uid = "cs_" + selectUid;
  const triggerId = config.triggerId || (uid + "_btn");
  const popId = "rw_pop_" + uid;
  const anchorName = "--rw_anc_" + uid;
  const align = config.align || "left";
  const state = {
    value: config.value ?? "",
    options: config.options || [],
    onChange: config.onChange || (() => {})
  };

  host.innerHTML =
    '<button type="button" class="rw-select-trigger" id="' + triggerId + '" ' +
    'popovertarget="' + popId + '" popovertargetaction="toggle" aria-haspopup="listbox" aria-expanded="false" ' +
    'aria-controls="' + popId + '" aria-label="' + esc(config.ariaLabel || "Select option") + '" ' +
    'style="anchor-name:' + anchorName + ';">' +
      '<span class="rw-select-val" id="' + uid + '_val"></span>' +
      '<svg class="rw-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>' +
    '</button>' +
    '<div id="' + popId + '" popover="auto" role="listbox" aria-label="' + esc(config.ariaLabel || "Options") + '" class="rw-select-menu" data-align="' + align + '" style="position-anchor:' + anchorName + ';"></div>';

  const trigger = document.getElementById(triggerId);
  const valSpan = document.getElementById(uid + "_val");
  const menu = document.getElementById(popId);

  function renderOptions() {
    const current = state.options.find((o) => o.value === state.value);
    valSpan.textContent = current ? current.label : (config.placeholder || "Select");
    menu.innerHTML = "";
    for (const opt of state.options) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rw-select-opt";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", opt.value === state.value ? "true" : "false");
      btn.dataset.val = opt.value;

      const left = document.createElement("span");
      left.style.overflow = "hidden";
      left.style.textOverflow = "ellipsis";
      left.style.whiteSpace = "nowrap";
      left.textContent = opt.label;
      btn.appendChild(left);

      const right = document.createElement("span");
      right.style.display = "inline-flex";
      right.style.alignItems = "center";
      right.style.gap = "6px";
      right.style.flexShrink = "0";
      if (opt.hint) {
        const hint = document.createElement("span");
        hint.className = "rw-select-hint";
        hint.textContent = opt.hint;
        right.appendChild(hint);
      }
      if (opt.value === state.value) {
        const chk = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        chk.setAttribute("width", "14");
        chk.setAttribute("height", "14");
        chk.setAttribute("viewBox", "0 0 24 24");
        chk.setAttribute("fill", "none");
        chk.setAttribute("stroke", "currentColor");
        chk.setAttribute("stroke-width", "2.2");
        chk.setAttribute("aria-hidden", "true");
        chk.innerHTML = '<polyline points="20 6 9 17 4 12"/>';
        right.appendChild(chk);
      }
      btn.appendChild(right);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.value = opt.value;
        renderOptions();
        if (menu.hidePopover) menu.hidePopover();
        state.onChange(opt.value);
      });
      menu.appendChild(btn);
    }
  }

  menu.addEventListener("toggle", (ev) => {
    const isOpen = ev.newState === "open";
    trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
    if (isOpen && typeof CSS !== "undefined" && (!CSS.supports || !CSS.supports("position-area", "block-end"))) {
      const rect = trigger.getBoundingClientRect();
      const width = Math.max(rect.width, 200);
      const estH = Math.min(272, state.options.length * 36 + 12);
      const left = align === "right" ? Math.max(12, rect.right - width) : Math.min(rect.left, window.innerWidth - width - 12);
      const fitsBelow = rect.bottom + 6 + estH <= window.innerHeight - 12;
      const top = fitsBelow ? rect.bottom + 6 : Math.max(12, rect.top - 6 - estH);
      menu.style.setProperty("--rw-pop-top", Math.round(top) + "px");
      menu.style.setProperty("--rw-pop-left", Math.round(left) + "px");
      menu.style.setProperty("--rw-pop-minw", Math.round(width) + "px");
    }
  });

  menu.addEventListener("keydown", (e) => {
    const btns = Array.from(menu.querySelectorAll("button.rw-select-opt"));
    if (!btns.length) return;
    const idx = btns.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); btns[(idx + 1) % btns.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); btns[(idx - 1 + btns.length) % btns.length].focus(); }
    else if (e.key === "Home") { e.preventDefault(); btns[0].focus(); }
    else if (e.key === "End") { e.preventDefault(); btns[btns.length - 1].focus(); }
  });

  renderOptions();

  const api = {
    setValue(v) { state.value = v; renderOptions(); },
    setOptions(opts, nextVal) {
      state.options = opts || [];
      if (nextVal !== undefined) state.value = nextVal;
      renderOptions();
    },
    getValue() { return state.value; }
  };
  selectRegistry[containerId] = api;
  return api;
}

/* Navigation */
function applyPageDom(page) {
  if (!PAGE_TITLES[page]) page = "overview";
  activePage = page;
  const sheet = document.getElementById("mainSheet");
  if (sheet) sheet.dataset.page = page;
  document.querySelectorAll(".rw-view").forEach((el) => {
    el.classList.toggle("active", el.id === "view-" + page);
  });
  document.querySelectorAll(".rw-nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });
  document.getElementById("crumbTitle").textContent = PAGE_TITLES[page] || "Overview";
  const scroller = document.getElementById("mainScroll");
  if (scroller) scroller.scrollTop = 0;
  return page;
}

function switchPage(page, skipUrlUpdate) {
  page = applyPageDom(page);

  if (!skipUrlUpdate && window.history && window.history.replaceState) {
    const basePath = window.location.pathname.endsWith("/setup") ? "/ui" : window.location.pathname;
    const nextUrl = page === "overview" ? basePath : (basePath + "?tab=" + page);
    window.history.replaceState(null, "", nextUrl);
  }

  if (page === "logs") loadLogs();
  if (page === "overview" && !dbOverviewData) loadDbOverview(false, true);
  if (page === "settings" && !dbOverviewData) loadDbOverview(false, true);
  if (page === "database") {
    if (!dbOverviewData || !dbOverviewData.full) loadDbOverview(false, false);
    else if (activeDbTab === "queue") loadQueueView();
  }
}

function switchDbTab(tab) {
  activeDbTab = tab;
  document.querySelectorAll("[data-dbtab]").forEach((btn) => {
    const active = btn.dataset.dbtab === tab;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll(".rw-subview").forEach((el) => {
    el.classList.toggle("active", el.id === "db-sub-" + tab);
  });
  if (tab === "tables") loadDbRows(false);
  if (tab === "storage") loadStorageObjects();
  if (tab === "queue") loadQueueView();
}

function filterSettingsCat(cat) {
  document.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.cat === cat);
  });
  document.querySelectorAll("[data-cat-group]").forEach((sec) => {
    sec.style.display = (cat === "all" || sec.dataset.catGroup === cat) ? "flex" : "none";
  });
}

function openMobileNav() { document.getElementById("mobileDrawer").classList.add("open"); }
function closeMobileNav() { document.getElementById("mobileDrawer").classList.remove("open"); }

/* Dialogs */
function openDialog(id) {
  const dlg = document.getElementById(id);
  if (dlg && !dlg.open) dlg.showModal();
}
function closeDialog(id) {
  const dlg = document.getElementById(id);
  if (dlg && dlg.open) dlg.close();
}
["rowDialog", "confirmDialog"].forEach((id) => {
  const dlg = document.getElementById(id);
  if (dlg) {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) closeDialog(id);
    });
  }
});

function askConfirm(title, message, btnText, onConfirm) {
  document.getElementById("confirmDialogTitle").textContent = title;
  document.getElementById("confirmDialogMsg").textContent = message;
  const btn = document.getElementById("confirmDialogBtn");
  btn.textContent = btnText || "Confirm";
  btn.onclick = async () => {
    closeDialog("confirmDialog");
    await onConfirm();
  };
  openDialog("confirmDialog");
}

/* Switches, Dirty State & Secrets */
function setSettingsDirty(dirty) {
  settingsDirty = Boolean(dirty);
  const stateEl = document.getElementById("settingsDirtyState");
  const dotEl = document.getElementById("settingsDirtyDot");
  const textEl = document.getElementById("settingsDirtyText");
  const resetBtn = document.getElementById("settingsResetBtn");
  if (stateEl) stateEl.classList.toggle("dirty", settingsDirty);
  if (dotEl) dotEl.className = settingsDirty ? "rw-dot paused" : "rw-dot online";
  if (textEl) textEl.textContent = settingsDirty ? "Unsaved changes" : "All changes saved";
  if (resetBtn) resetBtn.disabled = !settingsDirty;
}

async function resetUnsavedSettings() {
  await loadSettings();
  toast("Changes discarded");
}

function setSwitch(key, val) {
  boolState[key] = Boolean(val);
  const valStr = boolState[key] ? "true" : "false";
  const sw = document.getElementById("sw_" + key);
  if (sw) sw.setAttribute("aria-checked", valStr);
  const ovSw = document.getElementById("ov_sw_" + key);
  if (ovSw) ovSw.setAttribute("aria-checked", valStr);
}

function toggleSwitch(key) {
  setSwitch(key, !boolState[key]);
  setSettingsDirty(true);
}

async function toggleQuickFlag(key) {
  const nextVal = !boolState[key];
  const body = {};
  body[key] = nextVal;
  const res = await fetch("/connector/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (res.ok) {
    setSwitch(key, nextVal);
    toast("Setting updated");
    await loadStats();
    await loadSettings();
  } else {
    toast("Failed to update setting");
  }
}

async function toggleQuickOffline() {
  await toggleQuickFlag("localOfflineMode");
}

function toggleSecretInput(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.type = el.type === "password" ? "text" : "password";
}

function clearSecretFlag(which) {
  clearSecretFlags[which] = true;
  if (which === "supabaseSecretKey") {
    document.getElementById("f_supabaseSecretKey").value = "";
    renderStatusIndicator(document.getElementById("sbKeyStatusInd"), "warn", "Will be removed on save");
  } else if (which === "defaultApiKey") {
    document.getElementById("f_defaultApiKey").value = "";
    renderStatusIndicator(document.getElementById("apiKeyStatusInd"), "warn", "Will be removed on save");
  } else if (which === "mediaS3SecretAccessKey") {
    document.getElementById("f_mediaS3SecretAccessKey").value = "";
    renderStatusIndicator(document.getElementById("s3KeyStatusInd"), "warn", "Will be removed on save");
  }
  setSettingsDirty(true);
}

/* Stats & Overview */
async function loadStats() {
  try {
    const s = await (await fetch("/connector/stats")).json();
    const isLocalDb = s.dbBackend === "local";
    const hasAnySetup = Boolean(s.supabaseUrlSet || s.supabaseSecretKeySet);
    const isPureOffline = Boolean(s.localOfflineMode) || (!isLocalDb && !hasAnySetup);
    const hasErr = !isLocalDb && !isPureOffline && Boolean(s.lastError || !s.supabaseConfigured);
    const pending = s.queuePending ?? 0;

    if (isPureOffline) {
      document.getElementById("stLatency").textContent = "Offline";
    } else if (isLocalDb) {
      document.getElementById("stLatency").textContent = "Local";
    } else if (hasErr) {
      document.getElementById("stLatency").textContent = "Error";
    }
    document.getElementById("stQueue").textContent = pending;
    document.getElementById("stFlushed").textContent = s.totalFlushed ?? 0;
    document.getElementById("stCache").textContent = s.cacheHits ?? 0;
    document.getElementById("stReqs").textContent = s.requestsServed ?? 0;
    const upEl = document.getElementById("ovUptimeText");
    if (upEl) upEl.textContent = "Up " + formatDuration(s.uptimeSecs);

    document.getElementById("qPending").textContent = pending;
    document.getElementById("qTotal").textContent = s.totalQueued ?? 0;
    document.getElementById("qCoalesced").textContent = s.totalCoalesced ?? 0;
    document.getElementById("qDedup").textContent = s.dedupSkips ?? 0;
    document.getElementById("qRetry").textContent = s.totalRetries ?? 0;
    document.getElementById("qDropped").textContent = s.totalDropped ?? 0;

    const ovVer = document.getElementById("ovVersionText");
    const updBanner = document.getElementById("updateBanner");
    const updText = document.getElementById("updateBannerText");
    const updBtn = document.getElementById("ovCheckUpdateBtn");
    const verLabel = "v" + (s.connectorVersion || "0.4.0");
    if (ovVer) {
      ovVer.textContent = (s.updateStatus && s.updateStatus.available && s.updateStatus.latestVersion)
        ? (verLabel + " (v" + s.updateStatus.latestVersion + " available)")
        : verLabel;
    }
    if (updBtn && s.updateStatus && s.updateStatus.available) {
      updBtn.textContent = "Update to v" + (s.updateStatus.latestVersion || "");
      updBtn.onclick = applyConnectorUpdate;
    } else if (updBtn) {
      updBtn.textContent = "Check updates";
      updBtn.onclick = checkConnectorUpdates;
    }
    if (updBanner && updText) {
      if (s.updateStatus && s.updateStatus.available && s.updateStatus.latestVersion) {
        updText.textContent = "Chrono Connector v" + s.updateStatus.latestVersion + " is available (current " + verLabel + ").";
        updBanner.hidden = false;
        updBanner.style.display = "flex";
      } else {
        updBanner.hidden = true;
        updBanner.style.display = "none";
      }
    }

    const addr = s.listenAddr || "127.0.0.1:4789";
    document.getElementById("sbAddrLabel").textContent = addr;
    document.getElementById("sbAddrLabelMobile").textContent = addr;
    document.getElementById("ovAddr").textContent = addr;
    document.getElementById("ovPidText").textContent = "PID " + (s.pid || "-");
    document.getElementById("ovWs").textContent = s.defaultWorkspaceId || "Not set";
    const hdrWebLink = document.getElementById("hdrWebLink");
    if (hdrWebLink) {
      const dash = (s.dashboardUrl || "").trim();
      hdrWebLink.hidden = !dash;
      if (dash) hdrWebLink.href = dash;
    }

    const dotClass = isLocalDb
      ? (s.pauseSync ? "paused" : "online")
      : isPureOffline
        ? "offline"
        : hasErr
          ? "error"
          : s.pauseSync
            ? "paused"
            : "online";
    const statusText = isLocalDb
      ? ("Local DB (" + (s.dbProvider || "local") + ")")
      : isPureOffline
        ? "Offline mode"
        : hasErr
          ? "Setup error"
          : s.pauseSync
            ? "Queue sync paused"
            : "Cloud connected";
    const errRaw = s.lastError || "Incomplete Supabase setup";
    const errShort = errRaw.length > 68 ? (errRaw.slice(0, 65) + "...") : errRaw;
    const tipText = isLocalDb
      ? ("Local database target " + (s.localDbHost || "127.0.0.1") + ":" + (s.localDbPort || 5432))
      : isPureOffline
        ? (hasAnySetup ? "Offline mode (local only)" : "Offline mode (Supabase setup empty)")
        : hasErr
          ? ("Setup error: " + errShort)
          : statusText;

    ["sbDot", "sbDotMobile"].forEach((id) => {
      document.getElementById(id).className = "rw-dot " + dotClass;
    });
    document.getElementById("sbStatusLabel").textContent = statusText;
    document.getElementById("sbStatusLabelMobile").textContent = statusText;
    updateCloudHeaderIcon(dotClass, statusText, tipText);

    const offlineBanner = document.getElementById("offlineBanner");
    const offlineBannerText = document.getElementById("offlineBannerText");
    const offlineBannerAction = document.getElementById("offlineBannerAction");
    if (isPureOffline) {
      offlineBanner.classList.add("show");
      if (!hasAnySetup) {
        offlineBannerText.textContent = "Offline mode active (Supabase setup is empty). Queued events remain stored on disk.";
        offlineBannerAction.textContent = "Launch Wizard";
        offlineBannerAction.onclick = () => openSetupWizard("initial", true);
      } else {
        offlineBannerText.textContent = "Local offline mode active. Queued events remain safely on disk.";
        offlineBannerAction.textContent = "Enable Cloud";
        offlineBannerAction.onclick = () => toggleQuickOffline();
      }
    } else {
      offlineBanner.classList.remove("show");
    }

    const errBanner = document.getElementById("errBanner");
    if (hasErr) {
      errBanner.textContent = "Setup error: " + errRaw;
      errBanner.classList.add("show");
    } else {
      errBanner.classList.remove("show");
    }
  } catch {}
}

/* Settings Load & Save */
async function loadSettings() {
  const cfg = await (await fetch("/connector/settings")).json();
  currentConfig = cfg;
  clearSecretFlags = { supabaseSecretKey: false, defaultApiKey: false, mediaS3SecretAccessKey: false };

  for (const k of TEXT_FIELDS) {
    const el = document.getElementById("f_" + k);
    if (el) el.value = cfg[k] || "";
  }
  for (const k of NUM_FIELDS) {
    if (sliderRegistry[k]) sliderRegistry[k].setValue(cfg[k] ?? 0);
  }
  for (const k of BOOL_FIELDS) {
    setSwitch(k, Boolean(cfg[k]));
  }
  document.getElementById("f_defaultWorkspaceId").value = cfg.defaultWorkspaceId || "";
  document.getElementById("f_coalesceActions").value = (cfg.coalesceActions || []).join(", ");
  document.getElementById("f_allowedWorkspaces").value = (cfg.allowedWorkspaces || []).join(", ");
  document.getElementById("f_supabaseSecretKey").value = "";
  document.getElementById("f_defaultApiKey").value = "";
  document.getElementById("f_mediaS3SecretAccessKey").value = "";

  renderStatusIndicator(
    document.getElementById("sbKeyStatusInd"),
    cfg.supabaseSecretKeySet ? "ok" : "muted",
    cfg.supabaseSecretKeySet ? "Configured on disk" : "Not set"
  );
  document.getElementById("clearSbKeyBtn").style.display = cfg.supabaseSecretKeySet ? "inline-flex" : "none";

  renderStatusIndicator(
    document.getElementById("apiKeyStatusInd"),
    cfg.defaultApiKeySet ? "ok" : "muted",
    cfg.defaultApiKeySet ? "Configured on disk" : "Not set"
  );
  document.getElementById("clearApiKeyBtn").style.display = cfg.defaultApiKeySet ? "inline-flex" : "none";

  renderStatusIndicator(
    document.getElementById("s3KeyStatusInd"),
    cfg.mediaS3SecretAccessKeySet ? "ok" : "muted",
    cfg.mediaS3SecretAccessKeySet ? "Configured on disk" : "Not set"
  );
  document.getElementById("clearS3KeyBtn").style.display = cfg.mediaS3SecretAccessKeySet ? "inline-flex" : "none";

  selectedPriority = cfg.startupPriority || "above_normal";
  if (selectRegistry.setPriorityDropdownSlot) {
    selectRegistry.setPriorityDropdownSlot.setValue(selectedPriority);
  }
  if (selectRegistry.setDefaultWsDropdownSlot) {
    selectRegistry.setDefaultWsDropdownSlot.setValue(cfg.defaultWorkspaceId || "__manual__");
  }

  const sbTitleEl = document.getElementById("ovSbTitle");
  const sbEl = document.getElementById("ovSbHost");
  if (cfg.dbBackend === "local") {
    if (sbTitleEl) sbTitleEl.textContent = "Local Database (" + (cfg.dbProvider || "local") + ")";
    sbEl.textContent = (cfg.localDbHost || "127.0.0.1") + ":" + (cfg.localDbPort || 5432) + " / " + (cfg.localDbName || "chrono");
    sbEl.title = sbEl.textContent;
    renderStatusIndicator(document.getElementById("ovSbInd"), "ok", "Local profile active");
  } else if (cfg.dbBackend === "offline") {
    if (sbTitleEl) sbTitleEl.textContent = "Offline SQLite";
    sbEl.textContent = cfg.sqlitePath || "chrono-local.db";
    sbEl.title = sbEl.textContent;
    renderStatusIndicator(document.getElementById("ovSbInd"), "ok", "Offline storage active");
  } else {
    if (sbTitleEl) sbTitleEl.textContent = "Supabase Postgres";
    sbEl.textContent = cfg.supabaseUrl || "Not configured";
    sbEl.title = cfg.supabaseUrl || "";
    renderStatusIndicator(
      document.getElementById("ovSbInd"),
      cfg.supabaseConfigured ? "ok" : "warn",
      cfg.supabaseConfigured ? "Configured" : "Credentials missing"
    );
  }

  const bucketTitleEl = document.getElementById("ovBucketTitle");
  const bucketEl = document.getElementById("ovBucket");
  if (cfg.mediaBackend === "local") {
    if (bucketTitleEl) bucketTitleEl.textContent = "Local media directory";
    bucketEl.textContent = cfg.localMediaDir || "Default directory";
    bucketEl.title = cfg.localMediaDir || "";
  } else {
    if (bucketTitleEl) bucketTitleEl.textContent = "Media storage bucket";
    bucketEl.textContent = cfg.supabaseBucket || "chrono-media";
    bucketEl.title = cfg.supabaseBucket || "";
  }

  document.getElementById("bkConfigPath").textContent = cfg.configFilePath || "-";
  document.getElementById("bkQueuePath").textContent = cfg.queueFilePath || "-";
  document.getElementById("bkLogPath").textContent = cfg.logFilePath || "-";
  setSettingsDirty(false);
}

async function saveSettings() {
  const body = {
    startupPriority: selectedPriority,
    defaultWorkspaceId: document.getElementById("f_defaultWorkspaceId").value.trim() || null,
    coalesceActions: document.getElementById("f_coalesceActions").value.split(",").map((s) => s.trim()).filter(Boolean),
    allowedWorkspaces: document.getElementById("f_allowedWorkspaces").value.split(",").map((s) => s.trim()).filter(Boolean)
  };
  for (const k of TEXT_FIELDS) {
    body[k] = document.getElementById("f_" + k).value.trim();
  }
  for (const k of NUM_FIELDS) {
    body[k] = sliderRegistry[k] ? sliderRegistry[k].getValue() : Number(document.getElementById("f_" + k).value);
  }
  for (const k of BOOL_FIELDS) {
    body[k] = Boolean(boolState[k]);
  }
  const newSbKey = document.getElementById("f_supabaseSecretKey").value.trim();
  if (newSbKey) body.supabaseSecretKey = newSbKey;
  else if (clearSecretFlags.supabaseSecretKey) body.clearSupabaseSecretKey = true;

  const newApiKey = document.getElementById("f_defaultApiKey").value.trim();
  if (newApiKey) body.defaultApiKey = newApiKey;
  else if (clearSecretFlags.defaultApiKey) body.clearDefaultApiKey = true;

  const newS3Secret = document.getElementById("f_mediaS3SecretAccessKey").value.trim();
  if (newS3Secret) body.mediaS3SecretAccessKey = newS3Secret;
  else if (clearSecretFlags.mediaS3SecretAccessKey) body.clearMediaS3SecretAccessKey = true;

  const res = await fetch("/connector/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (res.ok) {
    toast("Settings saved and applied");
    dbOverviewData = null;
    await loadSettings();
    await loadStats();
    if (activePage === "database") await loadDbOverview(false, false);
  } else {
    const err = await res.json().catch(() => ({}));
    toast(err.error || "Failed to save settings");
  }
}

async function postAction(path, okMsg) {
  const res = await fetch(path, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  toast(res.ok ? (data.message || okMsg) : (data.error || "Operation failed"));
  await loadStats();
  await loadSettings();
  if (activePage === "logs") await loadLogs();
}

async function checkConnectorUpdates() {
  const btn = document.getElementById("ovCheckUpdateBtn");
  if (btn) btn.disabled = true;
  try {
    const res = await fetch("/connector/update/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    const data = await res.json().catch(() => ({}));
    const upd = data.update || {};
    if (upd.lastError) {
      toast(upd.lastError);
    } else if (upd.available) {
      toast("Update v" + upd.latestVersion + " available");
    } else {
      toast("Chrono Connector is up to date (v" + (upd.currentVersion || "0.4.0") + ")");
    }
    await loadStats();
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function applyConnectorUpdate() {
  toast("Downloading verified connector update...");
  const res = await fetch("/connector/update/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    toast(data.error || "Update failed");
    return;
  }
  if (!data.applied) {
    toast("Already on the latest version");
    await loadStats();
    return;
  }
  toast("Restarting connector on new version...");
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 400));
    try {
      const ping = await fetch("/health");
      if (ping.ok) {
        await loadStats();
        await loadSettings();
        toast("Connector updated and restarted cleanly");
        return;
      }
    } catch {}
  }
}

/* Database Console */
async function loadDbOverview(showToast, quick) {
  const btn = document.getElementById("dbProbeBtn");
  if (btn) btn.disabled = true;
  try {
    const params = [];
    if (selectedDbWorkspace) params.push("workspaceId=" + encodeURIComponent(selectedDbWorkspace));
    if (quick) params.push("quick=1");
    const wsQuery = params.length ? ("?" + params.join("&")) : "";
    const data = await (await fetch("/connector/db/overview" + wsQuery)).json();
    dbOverviewData = data;

    const dot = document.getElementById("dbDot");
    const title = document.getElementById("dbHealthTitle");
    const sub = document.getElementById("dbHealthSub");
    const lat = document.getElementById("dbLatencyBadge");
    const bktInd = document.getElementById("dbBucketInd");
    const ovLat = document.getElementById("stLatency");
    const bktName = data.bucket?.name || "chrono-media";

    if (data.offlineMode) {
      dot.className = "rw-dot offline";
      title.textContent = "Local offline mode";
      sub.textContent = data.error || "Enable Cloud to query Supabase PostgreSQL.";
      lat.textContent = "Offline";
      lat.className = "rw-badge";
      bktInd.innerHTML = '<span class="rw-dot offline"></span><span class="rw-mono" style="font-size:11.5px;color:var(--rw-text-muted);">' + esc(bktName) + '</span>';
      if (ovLat) ovLat.textContent = "Offline";
    } else if (!data.ok || data.error) {
      dot.className = "rw-dot error";
      title.textContent = "Supabase connection error";
      sub.textContent = data.error || "Unable to reach PostgreSQL REST endpoint.";
      lat.textContent = data.latencyMs != null ? (data.latencyMs + " ms") : "Error";
      lat.className = "rw-badge err";
      bktInd.innerHTML = '<span class="rw-dot error"></span><span class="rw-mono" style="font-size:11.5px;color:var(--rw-text-muted);">' + esc(bktName) + '</span>';
      if (ovLat) ovLat.textContent = data.latencyMs != null ? (data.latencyMs + " ms") : "Error";
    } else {
      dot.className = "rw-dot online";
      title.textContent = "PostgreSQL Connected";
      sub.textContent = "Direct REST and Storage bucket access active.";
      lat.textContent = (data.latencyMs ?? "-") + " ms";
      lat.className = "rw-badge ok";
      bktInd.innerHTML = (data.bucket?.available ? checkSvgHtml("Bucket ready") : '<span class="rw-dot paused"></span>') +
        '<span class="rw-mono" style="font-size:11.5px;color:var(--rw-text-secondary);">' + esc(bktName) + '</span>';
      if (ovLat) ovLat.textContent = data.latencyMs != null ? (data.latencyMs + " ms") : "-";
    }

    const workspaces = Array.isArray(data.workspaces) ? data.workspaces : [];
    if (!selectedDbWorkspace && data.activeWorkspaceId) {
      selectedDbWorkspace = data.activeWorkspaceId;
    }

    const wsOpts = [{ value: "__all__", label: "All workspaces" }].concat(
      workspaces.map((w) => ({
        value: w.id,
        label: w.name || w.slug || w.id,
        hint: w.slug || w.identifier || ""
      }))
    );
    if (selectRegistry.dbWsDropdownSlot) {
      selectRegistry.dbWsDropdownSlot.setOptions(wsOpts, selectedDbWorkspace || "__all__");
    }

    const settingsWsOpts = [{ value: "__manual__", label: "Manual entry" }].concat(
      workspaces.map((w) => ({
        value: w.id,
        label: w.name || w.slug || w.id,
        hint: w.id
      }))
    );
    if (selectRegistry.setDefaultWsDropdownSlot) {
      const curWs = document.getElementById("f_defaultWorkspaceId").value.trim();
      const matched = workspaces.some((w) => w.id === curWs);
      selectRegistry.setDefaultWsDropdownSlot.setOptions(settingsWsOpts, matched ? curWs : "__manual__");
    }

    const prefixOpts = [{ value: "", label: "Bucket root", hint: "/" }];
    if (selectedDbWorkspace && selectedDbWorkspace !== "__all__") {
      prefixOpts.push({ value: selectedDbWorkspace, label: "Active workspace", hint: selectedDbWorkspace.slice(0, 12) });
      prefixOpts.push({ value: selectedDbWorkspace + "/cover", label: "Workspace covers", hint: "cover/" });
      prefixOpts.push({ value: selectedDbWorkspace + "/icon", label: "Workspace icons", hint: "icon/" });
    }
    if (selectRegistry.stPrefixSlot) {
      selectRegistry.stPrefixSlot.setOptions(prefixOpts, storagePrefix);
    }

    if (showToast) toast(data.ok && !data.offlineMode ? "Connection verified (" + data.latencyMs + " ms)" : "Status updated");

    if (quick && data.full === false) return;

    renderDbTableChips(data.tables || []);
    if (activePage === "database") {
      if (activeDbTab === "tables") await loadDbRows(false);
      else if (activeDbTab === "storage") await loadStorageObjects();
      else if (activeDbTab === "queue") await loadQueueView();
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderDbTableChips(tables) {
  const host = document.getElementById("dbTableChips");
  host.innerHTML = "";
  for (const t of tables) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rw-table-chip" + (t.name === selectedDbTable ? " active" : "") + (!t.available && !dbOverviewData?.offlineMode ? " unavailable" : "");
    btn.onclick = () => {
      selectedDbTable = t.name;
      selectedDbOffset = 0;
      selectedDbStatus = "__all__";
      updateDbStatusFilterOptions();
      renderDbTableChips(tables);
      loadDbRows(true);
    };
    const nameEl = document.createElement("span");
    nameEl.textContent = t.label;
    const cntEl = document.createElement("span");
    cntEl.className = "rw-chip-count";
    cntEl.textContent = t.count === null || t.count === undefined ? "-" : String(t.count);
    btn.appendChild(nameEl);
    btn.appendChild(cntEl);
    host.appendChild(btn);
  }
}

function updateDbStatusFilterOptions() {
  const slot = document.getElementById("dbStatusFilterSlot");
  const opts = TABLE_STATUS_OPTIONS[selectedDbTable];
  if (!opts) {
    slot.style.display = "none";
    return;
  }
  slot.style.display = "block";
  if (selectRegistry.dbStatusFilterSlot) {
    selectRegistry.dbStatusFilterSlot.setOptions(opts, selectedDbStatus);
  }
}

async function loadDbRows(resetOffset) {
  if (resetOffset) selectedDbOffset = 0;
  const head = document.getElementById("dbRowsHead");
  const body = document.getElementById("dbRowsBody");
  const info = document.getElementById("dbPageInfo");

  if (dbOverviewData?.offlineMode) {
    head.innerHTML = "<tr><th>Status</th></tr>";
    body.innerHTML = '<tr><td style="color:var(--rw-text-muted);padding:20px;">Supabase tables cannot be queried in offline mode. Switch to Cloud or inspect Queue &amp; Cache.</td></tr>';
    info.textContent = "Offline mode";
    document.getElementById("dbPrevBtn").disabled = true;
    document.getElementById("dbNextBtn").disabled = true;
    return;
  }

  const search = document.getElementById("dbSearchInput").value.trim();
  const params = new URLSearchParams({
    table: selectedDbTable,
    limit: String(selectedDbLimit),
    offset: String(selectedDbOffset)
  });
  if (selectedDbWorkspace) params.set("workspaceId", selectedDbWorkspace);
  if (search) params.set("search", search);
  if (selectedDbStatus && selectedDbStatus !== "__all__") params.set("status", selectedDbStatus);

  body.innerHTML = '<tr><td style="color:var(--rw-text-muted);padding:18px;">Loading records...</td></tr>';
  const res = await fetch("/connector/db/rows?" + params.toString());
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    head.innerHTML = "<tr><th>Error</th></tr>";
    body.innerHTML = '<tr><td style="color:var(--rw-rose);padding:18px;">' + esc(data.error || "Query failed") + "</td></tr>";
    info.textContent = "0 records";
    return;
  }

  const rows = Array.isArray(data.rows) ? data.rows : [];
  currentDbRows = rows;
  dbRowsTotal = Number(data.total ?? rows.length);

  if (rows.length === 0) {
    head.innerHTML = "<tr><th>" + esc(data.label || selectedDbTable) + "</th></tr>";
    body.innerHTML = '<tr><td style="color:var(--rw-text-muted);padding:20px;">No records matched the current filters.</td></tr>';
    info.textContent = "0 records";
    document.getElementById("dbPrevBtn").disabled = selectedDbOffset <= 0;
    document.getElementById("dbNextBtn").disabled = true;
    return;
  }

  const VISIBLE_COLS_MAP = {
    projects: ["identifier", "name", "status", "priority", "updated_at"],
    issues: ["identifier", "title", "status", "priority", "updated_at"],
    project_milestones: ["name", "completed", "target_date", "sort_order", "updated_at"],
    project_updates: ["status", "body", "source", "created_at"],
    activity_logs: ["action", "details", "source", "created_at"],
    clients: ["name", "client_type", "status", "vat_number", "updated_at"],
    nodes: ["name", "enabled", "trigger_provider", "run_count", "updated_at"],
    node_runs: ["trigger_event", "status", "duration_ms", "executed_at"],
    cost_entries: ["entry_type", "description", "unit_price", "sync_status", "entry_date"],
    api_keys: ["name", "key_prefix", "revoked_at", "created_at"],
    habits: ["title", "category", "frequency", "streak", "updated_at"],
    tags: ["name", "color", "description", "created_at"],
    workspaces: ["identifier", "name", "slug", "updated_at"],
    accounts: ["name", "username", "email", "role"]
  };
  const preferred = VISIBLE_COLS_MAP[data.table];
  const allKeys = Object.keys(rows[0]);
  const cols = preferred ? preferred.filter((c) => allKeys.includes(c)) : allKeys.slice(0, 5);
  if (!cols.length) cols.push(...allKeys.slice(0, 5));
  head.innerHTML = "";
  const trHead = document.createElement("tr");
  for (const col of cols) {
    const th = document.createElement("th");
    th.textContent = col;
    trHead.appendChild(th);
  }
  const thAct = document.createElement("th");
  thAct.textContent = "Actions";
  trHead.appendChild(thAct);
  head.appendChild(trHead);

  body.innerHTML = "";
  rows.forEach((row) => {
    const tr = document.createElement("tr");
    for (const col of cols) {
      const td = document.createElement("td");
      const val = row[col];
      if (col === "status" && val) {
        const b = document.createElement("span");
        b.className = "rw-badge " + ((val === "done" || val === "Completed" || val === "active" || val === "success") ? "ok" : (val === "error" || val === "failed" || val === "Canceled") ? "err" : "");
        b.textContent = String(val);
        td.appendChild(b);
      } else if (col.endsWith("_at") || col === "entry_date") {
        td.className = "rw-td-mono";
        td.textContent = shortDate(val);
      } else if (col === "id" || col === "identifier" || col === "key_prefix" || col === "external_ref") {
        td.className = "rw-td-mono";
        td.textContent = val == null ? "-" : String(val);
      } else if (typeof val === "boolean") {
        const b = document.createElement("span");
        b.className = "rw-badge " + (val ? "ok" : "");
        b.textContent = val ? "true" : "false";
        td.appendChild(b);
      } else if (val && typeof val === "object") {
        td.className = "rw-td-mono";
        td.textContent = JSON.stringify(val);
      } else {
        td.textContent = val == null || val === "" ? "-" : String(val);
      }
      tr.appendChild(td);
    }

    const tdAct = document.createElement("td");
    tdAct.style.whiteSpace = "nowrap";
    const actWrap = document.createElement("div");
    actWrap.className = "rw-actions";
    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "rw-btn row-act";
    viewBtn.textContent = "Inspect";
    viewBtn.onclick = () => openRowInspector(data.table, row.id);
    actWrap.appendChild(viewBtn);

    if (data.deletable && row.id) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "rw-btn row-act danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = () => confirmDeleteRow(data.table, row.id, row.identifier || row.name || row.title || row.id);
      actWrap.appendChild(delBtn);
    }
    tdAct.appendChild(actWrap);
    tr.appendChild(tdAct);
    body.appendChild(tr);
  });

  const start = selectedDbOffset + 1;
  const end = selectedDbOffset + rows.length;
  info.textContent = "Showing " + start + " - " + end + " of " + dbRowsTotal;
  document.getElementById("dbPrevBtn").disabled = selectedDbOffset <= 0;
  document.getElementById("dbNextBtn").disabled = end >= dbRowsTotal;
}

function pageDbRows(dir) {
  selectedDbOffset = Math.max(0, selectedDbOffset + dir * selectedDbLimit);
  loadDbRows(false);
}

async function openRowInspector(table, id) {
  const body = document.getElementById("rowDialogBody");
  const foot = document.getElementById("rowDialogFoot");
  document.getElementById("rowDialogTitle").textContent = table + " / " + id;
  body.innerHTML = '<p style="color:var(--rw-text-muted);margin:0;">Loading record details...</p>';
  foot.innerHTML = '<button type="button" class="rw-btn" onclick="closeDialog(\'rowDialog\')">Close</button>';
  openDialog("rowDialog");

  const res = await fetch("/connector/db/row?table=" + encodeURIComponent(table) + "&id=" + encodeURIComponent(id));
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.row) {
    body.innerHTML = '<p style="color:var(--rw-rose);margin:0;">' + esc(data.error || "Record not found") + "</p>";
    return;
  }

  const row = data.row;
  const editable = Array.isArray(data.editableFields) ? data.editableFields : [];
  body.innerHTML = "";

  const kv = document.createElement("div");
  kv.className = "rw-kv-grid";
  Object.entries(row).forEach(([k, v]) => {
    if (editable.includes(k)) return;
    const item = document.createElement("div");
    item.className = "rw-kv-item";
    const keyEl = document.createElement("span");
    keyEl.className = "rw-kv-k";
    keyEl.textContent = k;
    const valEl = document.createElement("span");
    valEl.className = "rw-kv-v";
    valEl.textContent = v === null || v === undefined ? "null" : (typeof v === "object" ? JSON.stringify(v) : String(v));
    item.appendChild(keyEl);
    item.appendChild(valEl);
    kv.appendChild(item);
  });
  body.appendChild(kv);

  if (editable.length > 0) {
    const formTitle = document.createElement("div");
    formTitle.style.cssText = "font-family:var(--rw-font-display);font-size:13.5px;font-weight:600;margin-top:6px;";
    formTitle.textContent = "Edit allowed fields";
    body.appendChild(formTitle);

    const editInputs = {};
    for (const field of editable) {
      const ctrlId = "insp_" + field;
      const wrap = document.createElement("div");
      wrap.className = "rw-field-stack";
      const lbl = document.createElement("label");
      lbl.setAttribute("for", ctrlId);
      lbl.textContent = field;
      wrap.appendChild(lbl);

      const curVal = row[field];
      if (field === "completed" || field === "enabled") {
        const slotId = "dlg_sel_" + field;
        const slot = document.createElement("div");
        slot.id = slotId;
        wrap.appendChild(slot);
        body.appendChild(wrap);
        mountChronoSelect(slotId, {
          triggerId: ctrlId,
          ariaLabel: field,
          value: Boolean(curVal) ? "true" : "false",
          options: [{ value: "true", label: "true" }, { value: "false", label: "false" }],
          onChange: () => {}
        });
        editInputs[field] = () => (selectRegistry[slotId].getValue() === "true");
      } else if ((field === "status" && TABLE_STATUS_OPTIONS[table]) || (field === "priority" && (table === "projects" || table === "issues"))) {
        const slotId = "dlg_sel_" + field;
        const slot = document.createElement("div");
        slot.id = slotId;
        wrap.appendChild(slot);
        body.appendChild(wrap);
        const opts = field === "status"
          ? TABLE_STATUS_OPTIONS[table].filter((o) => o.value !== "__all__")
          : [
              { value: "urgent", label: "Urgent", hint: "urgent" },
              { value: "high", label: "High", hint: "high" },
              { value: "medium", label: "Medium", hint: "medium" },
              { value: "low", label: "Low", hint: "low" },
              { value: "none", label: "None", hint: "none" }
            ];
        mountChronoSelect(slotId, {
          triggerId: ctrlId,
          ariaLabel: field,
          value: String(curVal || opts[0].value),
          options: opts,
          onChange: () => {}
        });
        editInputs[field] = () => selectRegistry[slotId].getValue();
      } else if (field === "description" || field === "summary" || field === "body" || field === "notes") {
        const ta = document.createElement("textarea");
        ta.id = ctrlId;
        ta.className = "rw-textarea";
        ta.value = curVal == null ? "" : String(curVal);
        wrap.appendChild(ta);
        body.appendChild(wrap);
        editInputs[field] = () => ta.value;
      } else {
        const inp = document.createElement("input");
        inp.id = ctrlId;
        inp.type = "text";
        inp.className = "rw-input";
        inp.value = curVal == null ? "" : String(curVal);
        wrap.appendChild(inp);
        body.appendChild(wrap);
        editInputs[field] = () => {
          const v = inp.value.trim();
          if (field === "sort_order") return Number(v || 0);
          return v === "" ? null : v;
        };
      }
    }

    foot.innerHTML = "";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "rw-btn uniform";
    closeBtn.textContent = "Cancel";
    closeBtn.onclick = () => closeDialog("rowDialog");
    foot.appendChild(closeBtn);

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "rw-btn primary uniform";
    saveBtn.textContent = "Save changes";
    saveBtn.onclick = async () => {
      const patch = {};
      Object.entries(editInputs).forEach(([k, getter]) => { patch[k] = getter(); });
      saveBtn.disabled = true;
      const patchRes = await fetch("/connector/db/rows", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table, id, patch })
      });
      saveBtn.disabled = false;
      if (patchRes.ok) {
        closeDialog("rowDialog");
        toast("Record updated");
        await loadDbRows(false);
      } else {
        const err = await patchRes.json().catch(() => ({}));
        toast(err.error || "Failed to update record");
      }
    };
    foot.appendChild(saveBtn);
  }
}

function confirmDeleteRow(table, id, label) {
  askConfirm(
    "Delete record",
    "This permanently deletes '" + label + "' from table " + table + " in Supabase.",
    "Delete",
    async () => {
      const res = await fetch("/connector/db/rows?table=" + encodeURIComponent(table) + "&id=" + encodeURIComponent(id), {
        method: "DELETE"
      });
      if (res.ok) {
        toast("Record deleted");
        await loadDbOverview(false, false);
      } else {
        const err = await res.json().catch(() => ({}));
        toast(err.error || "Unable to delete record");
      }
    }
  );
}

/* Storage Browser */
async function loadStorageObjects() {
  const grid = document.getElementById("storageGrid");
  const upBtn = document.getElementById("stUpBtn");
  upBtn.style.display = storagePrefix ? "inline-flex" : "none";

  if (dbOverviewData?.offlineMode && currentConfig?.mediaBackend !== "local") {
    grid.innerHTML = '<div style="grid-column:1/-1;color:var(--rw-text-muted);padding:12px 0;">Remote storage is unavailable in offline mode. Switch media storage to Local Directory in Setup Wizard or enable Cloud.</div>';
    return;
  }

  grid.innerHTML = '<div style="grid-column:1/-1;color:var(--rw-text-muted);padding:12px 0;">Loading bucket objects...</div>';
  const res = await fetch("/connector/storage/list?prefix=" + encodeURIComponent(storagePrefix) + "&limit=100");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    grid.innerHTML = '<div style="grid-column:1/-1;color:var(--rw-rose);padding:12px 0;">' + esc(data.error || "Storage read error") + "</div>";
    return;
  }

  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;color:var(--rw-text-muted);padding:12px 0;">No files or folders in this prefix.</div>';
    return;
  }

  grid.innerHTML = "";
  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "rw-media-card";

    const thumb = document.createElement("div");
    thumb.className = "rw-media-thumb";
    if (item.isFolder) {
      thumb.innerHTML = '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
    } else if (item.publicUrl) {
      const img = document.createElement("img");
      img.src = item.publicUrl;
      img.alt = item.name || "Media asset";
      img.loading = "lazy";
      img.onerror = () => {
        thumb.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>';
      };
      thumb.appendChild(img);
    }
    card.appendChild(thumb);

    const name = document.createElement("div");
    name.className = "rw-media-name";
    name.title = item.path || item.name;
    name.textContent = item.name || item.path;
    card.appendChild(name);

    const meta = document.createElement("div");
    meta.className = "rw-media-meta";
    meta.textContent = item.isFolder
      ? "Folder"
      : formatBytes(item.size) + (item.mimeType ? (" - " + item.mimeType) : "");
    card.appendChild(meta);

    const act = document.createElement("div");
    act.className = "rw-actions";
    if (item.isFolder) {
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "rw-btn row-act";
      openBtn.textContent = "Open";
      openBtn.onclick = () => {
        storagePrefix = item.path;
        loadStorageObjects();
      };
      act.appendChild(openBtn);
    } else {
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "rw-btn row-act";
      copyBtn.textContent = "Copy URL";
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(item.publicUrl || "");
        toast("Public URL copied");
      };
      act.appendChild(copyBtn);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "rw-btn row-act danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = () => {
        askConfirm(
          "Delete storage object",
          "Delete '" + item.path + "' from Supabase Storage?",
          "Delete",
          async () => {
            const delRes = await fetch("/connector/storage/object?path=" + encodeURIComponent(item.path), { method: "DELETE" });
            if (delRes.ok) {
              toast("Object deleted");
              loadStorageObjects();
            } else {
              const e = await delRes.json().catch(() => ({}));
              toast(e.error || "Failed to delete object");
            }
          }
        );
      };
      act.appendChild(delBtn);
    }
    card.appendChild(act);
    grid.appendChild(card);
  });
}

function storageGoUp() {
  if (!storagePrefix) return;
  const parts = storagePrefix.split("/").filter(Boolean);
  parts.pop();
  storagePrefix = parts.join("/");
  loadStorageObjects();
}

async function handleStorageFileSelected(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const btn = document.getElementById("stUploadBtn");
  btn.disabled = true;
  btn.textContent = "Optimizing WebP...";
  try {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", selectedUploadKind);
    if (selectedDbWorkspace && selectedDbWorkspace !== "__all__") {
      fd.append("workspaceId", selectedDbWorkspace);
    }
    const res = await fetch("/connector/storage/upload", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.media) {
      toast("Uploaded " + data.media.filename + " (-" + data.media.savingsPct + "%)");
      await loadStorageObjects();
    } else {
      toast(data.error || "Upload failed");
    }
  } finally {
    btn.disabled = false;
    btn.textContent = "Upload & optimize image";
    input.value = "";
  }
}

/* Queue View */
async function loadQueueView() {
  const tbody = document.getElementById("queueTableBody");
  const data = await (await fetch("/connector/queue?limit=100")).json().catch(() => ({}));
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="color:var(--rw-text-muted);padding:20px;">Local offline queue is empty.</td></tr>';
    return;
  }
  tbody.innerHTML = "";
  items.forEach((ev) => {
    const tr = document.createElement("tr");
    const cells = [
      ev.action || "-",
      ev.workspace_id || "-",
      ev.details || "-",
      ev.source || "-",
      String(ev.count || 1)
    ];
    cells.forEach((txt, idx) => {
      const td = document.createElement("td");
      if (idx !== 2) td.className = "rw-td-mono";
      td.textContent = txt;
      tr.appendChild(td);
    });
    const tdAct = document.createElement("td");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rw-btn row-act";
    btn.textContent = "JSON";
    btn.onclick = () => {
      document.getElementById("rowDialogTitle").textContent = "Queued event";
      const body = document.getElementById("rowDialogBody");
      body.innerHTML = "";
      const pre = document.createElement("pre");
      pre.className = "rw-logs";
      pre.textContent = JSON.stringify(ev, null, 2);
      body.appendChild(pre);
      document.getElementById("rowDialogFoot").innerHTML = '<button type="button" class="rw-btn" onclick="closeDialog(\'rowDialog\')">Close</button>';
      openDialog("rowDialog");
    };
    tdAct.appendChild(btn);
    tr.appendChild(tdAct);
    tbody.appendChild(tr);
  });
}

function confirmClearQueue() {
  askConfirm(
    "Discard local queue",
    "All unsynchronized events stored in chrono-connector-queue.json will be permanently discarded.",
    "Discard",
    async () => {
      await postAction("/connector/queue/clear", "Queue cleared");
      await loadQueueView();
    }
  );
}

/* Backup JSON */
async function downloadWorkspaceBackup() {
  const btn = document.getElementById("backupDownloadBtn");
  btn.disabled = true;
  btn.textContent = "Exporting...";
  try {
    const wsParam = (selectedDbWorkspace && selectedDbWorkspace !== "__all__")
      ? ("?workspaceId=" + encodeURIComponent(selectedDbWorkspace))
      : "";
    const res = await fetch("/connector/db/backup" + wsParam);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(data.error || "Backup export failed");
      return;
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = "chrono-backup-" + (data.workspaceId || "local") + "-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("JSON snapshot downloaded");
  } finally {
    btn.disabled = false;
    btn.textContent = "Download JSON snapshot";
  }
}

/* Logs */
async function loadLogs() {
  try {
    const res = await (await fetch("/connector/logs?limit=" + encodeURIComponent(selectedLogLimit))).json();
    currentLogLines = Array.isArray(res.lines) ? res.lines : [];
    document.getElementById("logPathLabel").textContent = res.logFilePath || "-";
    renderFilteredLogs();
  } catch {}
}

function renderFilteredLogs() {
  const q = (document.getElementById("logSearchInput").value || "").trim().toLowerCase();
  const filtered = currentLogLines.filter((line) => {
    if (selectedLogLevel !== "ALL" && !line.includes("[" + selectedLogLevel + "]")) return false;
    if (q && !line.toLowerCase().includes(q)) return false;
    return true;
  });
  document.getElementById("logCountLabel").textContent = filtered.length + " lines";
  const box = document.getElementById("logBox");
  box.textContent = filtered.length ? filtered.join("\n") : "No entries matched your filters.";
  box.scrollTop = box.scrollHeight;
}

async function copyLogs() {
  const txt = document.getElementById("logBox").textContent || "";
  await navigator.clipboard.writeText(txt);
  toast("Logs copied to clipboard");
}

/* Boot */
function initDropdowns() {
  mountChronoSelect("setPriorityDropdownSlot", {
    value: selectedPriority,
    align: "right",
    ariaLabel: "Process priority",
    options: PRIORITY_OPTIONS,
    onChange: (val) => {
      selectedPriority = val;
      setSettingsDirty(true);
    }
  });

  mountChronoSelect("setDefaultWsDropdownSlot", {
    value: "__manual__",
    align: "right",
    ariaLabel: "Detected workspace",
    options: [{ value: "__manual__", label: "Manual entry" }],
    onChange: (val) => {
      if (val && val !== "__manual__") {
        document.getElementById("f_defaultWorkspaceId").value = val;
        setSettingsDirty(true);
      }
    }
  });

  mountChronoSelect("dbWsDropdownSlot", {
    value: "__all__",
    align: "right",
    ariaLabel: "Database workspace",
    options: [{ value: "__all__", label: "All workspaces" }],
    onChange: (val) => {
      selectedDbWorkspace = val === "__all__" ? "__all__" : val;
      selectedDbOffset = 0;
      loadDbOverview(false, false);
    }
  });

  mountChronoSelect("dbStatusFilterSlot", {
    value: "__all__",
    ariaLabel: "Status filter",
    options: TABLE_STATUS_OPTIONS.projects,
    onChange: (val) => {
      selectedDbStatus = val;
      loadDbRows(true);
    }
  });

  mountChronoSelect("dbLimitDropdownSlot", {
    value: "25",
    align: "right",
    ariaLabel: "Rows per page",
    options: LIMIT_OPTIONS,
    onChange: (val) => {
      selectedDbLimit = Number(val || 25);
      loadDbRows(true);
    }
  });

  mountChronoSelect("stPrefixSlot", {
    value: "",
    ariaLabel: "Bucket prefix",
    options: [{ value: "", label: "Bucket root", hint: "/" }],
    onChange: (val) => {
      storagePrefix = val;
      loadStorageObjects();
    }
  });

  mountChronoSelect("stUploadKindSlot", {
    value: "attachment",
    ariaLabel: "Media upload kind",
    options: UPLOAD_KIND_OPTIONS,
    onChange: (val) => { selectedUploadKind = val; }
  });

  mountChronoSelect("logLevelDropdownSlot", {
    value: "ALL",
    ariaLabel: "Log level",
    options: LOG_LEVEL_OPTIONS,
    onChange: (val) => {
      selectedLogLevel = val;
      renderFilteredLogs();
    }
  });

  mountChronoSelect("logLimitDropdownSlot", {
    value: "250",
    align: "right",
    ariaLabel: "Log line limit",
    options: LOG_LIMIT_OPTIONS,
    onChange: (val) => {
      selectedLogLimit = val;
      loadLogs();
    }
  });
}

"####;

const HTML_BOOT_TAIL: &str = r####"
(async function boot() {
  initSliders();
  initDropdowns();
  initCloudTooltip();
  updateDbStatusFilterOptions();
  document.querySelectorAll("#view-settings input:not(.rw-range)").forEach((inp) => {
    inp.addEventListener("input", () => setSettingsDirty(true));
    inp.addEventListener("change", () => setSettingsDirty(true));
  });

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get("tab");
  const initialStep = params.get("step");
  const isSetupRoute = window.location.pathname.endsWith("/setup") || initialTab === "setup";

  if (isSetupRoute) {
    const shell = document.getElementById("setupShell");
    const appShell = document.querySelector(".rw-shell");
    document.body.classList.add("is-setup-open");
    if (shell) shell.hidden = false;
    if (appShell) appShell.inert = true;
  } else if (initialTab && PAGE_TITLES[initialTab]) {
    applyPageDom(initialTab);
  }

  await Promise.all([loadSettings(), loadStats()]);

  if (isSetupRoute) {
    await openSetupWizard(initialStep || "why", Boolean(currentConfig.setupCompleted));
  } else if (!currentConfig.setupCompleted && !initialTab) {
    await openSetupWizard(initialStep || "why", false);
  }

  if (activePage === "logs") {
    loadLogs().catch(() => {});
  }
  if (!currentConfig.offlineMode || activePage === "database") {
    loadDbOverview(false, activePage !== "database").catch(() => {});
  }
  setInterval(() => { loadStats(); }, 3500);
})();
</script>
</body>
</html>
"####;
