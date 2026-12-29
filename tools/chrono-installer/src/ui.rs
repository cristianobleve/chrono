pub fn render_installer_html() -> &'static str {
    r####"<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Chrono Setup</title>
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
    src: url("/fonts/InterDisplay-Regular.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "Inter Display";
    src: url("/fonts/InterDisplay-Medium.woff2") format("woff2");
    font-weight: 500;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "Inter Display";
    src: url("/fonts/InterDisplay-SemiBold.woff2") format("woff2");
    font-weight: 600;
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
    accent-color: #f1f3f5;
    --shell: #090a0d;
    --canvas: #0d0e11;
    --surface: #14161b;
    --surface-hover: #1a1d24;
    --surface-light: #e1e2e4;
    --ink-light: #090a0d;
    --ink-light-sub: #4b5563;
    --text-primary: #f1f3f5;
    --text-secondary: #9ea4b0;
    --text-muted: #8a909d;
    --border-canvas: rgba(255, 255, 255, 0.12);
    --border-ctrl: rgba(255, 255, 255, 0.14);
    --border-focus: #f1f3f5;
    --ok: #6ee7b7;
    --ok-surface: rgba(16, 185, 129, 0.10);
    --err: #fca5a5;
    --err-surface: rgba(239, 68, 68, 0.12);
    --warn: #fcd34d;
    --font-display: "Stack Sans Headline", "Inter Display", system-ui, -apple-system, sans-serif;
    --font-ui: "Stack Sans Text", "Inter Display", system-ui, -apple-system, sans-serif;
    --font-mono: "DM Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--shell);
    color: var(--text-primary);
    font-family: var(--font-ui);
    font-size: 13.5px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
    scrollbar-width: auto;
  }

  ::selection {
    background: #f1f3f5;
    color: #090a0d;
  }

  .main-stage::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  .main-stage::-webkit-scrollbar-track {
    background: transparent;
  }

  .main-stage::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.16);
    border-radius: 9999px;
  }

  .main-stage::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.28);
  }

  .app-shell {
    width: 100%;
    height: 100%;
    padding: 12px;
    display: flex;
    flex-direction: column;
    background: var(--shell);
  }

  .app-canvas {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    background: var(--canvas);
    border: 1px solid var(--border-canvas);
    border-radius: 16px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.045);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .topbar {
    height: 50px;
    padding: 0 16px 0 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
  }

  .brand-drag {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 9px;
    user-select: none;
    cursor: default;
    app-region: drag;
  }

  .brand-wordmark {
    display: inline-flex;
    align-items: center;
    color: var(--text-primary);
    flex-shrink: 0;
  }

  .brand-sub {
    font-family: var(--font-ui);
    font-size: 13.5px;
    font-weight: 500;
    color: var(--text-secondary);
    letter-spacing: -0.01em;
    line-height: 1;
  }

  .topbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    user-select: none;
    app-region: no-drag;
  }

  .step-counter {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    padding-right: 4px;
  }

  .win-btn {
    width: 30px;
    height: 28px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 140ms var(--ease-out), color 140ms var(--ease-out);
  }

  .win-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-primary);
  }

  .win-btn.close:hover {
    background: rgba(220, 38, 38, 0.24);
    color: #fecaca;
  }

  .win-btn:focus-visible,
  .btn:focus-visible,
  .mode-option:focus-visible,
  .switch-btn:focus-visible,
  .text-input:focus-visible,
  .inline-link:focus-visible {
    outline: 2px solid var(--border-focus);
    outline-offset: 2px;
  }

  .main-stage {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 12px 24px 10px;
    display: flex;
    flex-direction: column;
  }

  .stage-view {
    margin: auto 0;
    width: 100%;
    display: flex;
    flex-direction: column;
  }

  .stage-view.is-entering {
    animation: stageEnter 150ms var(--ease-out);
  }

  @keyframes stageEnter {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  h1 {
    font-family: var(--font-display);
    font-size: 27px;
    font-weight: 600;
    line-height: 1.1;
    letter-spacing: -0.03em;
    color: var(--text-primary);
  }

  h1[tabindex="-1"]:focus {
    outline: none;
  }

  .lead {
    margin-top: 8px;
    font-size: 13.5px;
    line-height: 1.48;
    color: var(--text-secondary);
    max-width: 58ch;
  }

  /* Overview Asymmetrical Split */
  .overview-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr);
    gap: 28px;
    align-items: start;
  }

  .overview-meta {
    margin-top: 22px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .meta-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 14px;
    padding: 4px 0;
  }

  .meta-k {
    font-size: 12.5px;
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .meta-v {
    font-size: 12.5px;
    color: var(--text-primary);
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mono-num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .existing-banner {
    margin-top: 18px;
    padding: 11px 13px;
    border-radius: 10px;
    background: var(--surface);
    border: 1px solid var(--border-ctrl);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .existing-text {
    font-size: 12px;
    color: var(--text-secondary);
    line-height: 1.4;
    word-break: break-all;
  }

  .inline-link {
    align-self: flex-start;
    border: 0;
    background: transparent;
    padding: 0;
    font-family: var(--font-ui);
    font-size: 12px;
    font-weight: 500;
    color: var(--err);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .alert-box {
    margin-top: 14px;
    padding: 11px 13px;
    border-radius: 10px;
    font-size: 12.5px;
    line-height: 1.45;
  }

  .alert-box.err {
    background: var(--err-surface);
    border: 1px solid rgba(252, 165, 165, 0.34);
    color: var(--err);
  }

  .alert-box.ok {
    background: var(--ok-surface);
    border: 1px solid rgba(110, 231, 183, 0.30);
    color: var(--ok);
  }

  /* Component Radio Selector */
  .mode-group {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .mode-option {
    width: 100%;
    text-align: left;
    border-radius: 12px;
    padding: 13px 15px;
    background: var(--surface);
    border: 1px solid var(--border-ctrl);
    color: var(--text-primary);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 5px;
    transition: background-color 140ms var(--ease-out), border-color 140ms var(--ease-out), color 140ms var(--ease-out);
  }

  .mode-option:hover {
    background: var(--surface-hover);
    border-color: rgba(255, 255, 255, 0.24);
  }

  .mode-option[aria-checked="true"] {
    background: var(--surface-light);
    border-color: var(--surface-light);
    color: var(--ink-light);
  }

  .mode-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
  }

  .mode-title-wrap {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
  }

  .mode-radio-dot {
    width: 16px;
    height: 16px;
    border-radius: 9999px;
    border: 1.5px solid rgba(255, 255, 255, 0.36);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .mode-option[aria-checked="true"] .mode-radio-dot {
    border-color: var(--ink-light);
    background: var(--ink-light);
  }

  .mode-radio-dot::after {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 9999px;
    background: var(--surface-light);
    opacity: 0;
  }

  .mode-option[aria-checked="true"] .mode-radio-dot::after {
    opacity: 1;
  }

  .mode-title {
    font-family: var(--font-display);
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }

  .mode-size {
    font-family: var(--font-mono);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .mode-option[aria-checked="true"] .mode-size {
    color: var(--ink-light-sub);
  }

  .mode-desc {
    padding-left: 25px;
    font-size: 12.5px;
    line-height: 1.42;
    color: var(--text-secondary);
  }

  .mode-option[aria-checked="true"] .mode-desc {
    color: var(--ink-light-sub);
  }

  /* Destination & Integration Step */
  .step-body {
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .field-block {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field-label {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--text-primary);
  }

  .path-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .text-input {
    flex: 1 1 auto;
    min-width: 0;
    height: 38px;
    padding: 0 12px;
    border-radius: 10px;
    border: 1px solid var(--border-ctrl);
    background: var(--surface);
    color: var(--text-primary);
    caret-color: var(--text-primary);
    font-family: var(--font-mono);
    font-size: 12.5px;
    transition: border-color 140ms var(--ease-out);
  }

  .text-input:hover {
    border-color: rgba(255, 255, 255, 0.24);
  }

  .text-input[aria-invalid="true"] {
    border-color: var(--err);
  }

  .space-readout {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .space-readout.is-low {
    color: var(--err);
  }

  .switch-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .switch-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 5px 10px;
    margin: 0;
    border-radius: 10px;
    min-height: 36px;
    transition: background-color 140ms var(--ease-out);
  }

  .switch-row:hover {
    background: rgba(255, 255, 255, 0.03);
  }

  .switch-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .switch-title {
    font-size: 13px;
    font-weight: 500;
    color: var(--text-primary);
  }

  .switch-desc {
    font-size: 12px;
    color: var(--text-muted);
    line-height: 1.35;
  }

  .switch-btn {
    position: relative;
    width: 40px;
    height: 22px;
    border-radius: 9999px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: #1a1c23;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out);
  }

  .switch-btn[aria-checked="true"] {
    background: #f1f3f5;
    border-color: #f1f3f5;
  }

  .switch-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 9999px;
    background: #989ea9;
    transition: transform 160ms var(--ease-out), background-color 160ms var(--ease-out);
  }

  .switch-btn[aria-checked="true"] .switch-thumb {
    transform: translateX(18px);
    background: #090a0d;
  }

  .note-line {
    font-size: 12px;
    color: var(--text-secondary);
    line-height: 1.45;
  }

  /* Progress & Verification Views */
  .progress-head {
    margin-top: 20px;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  .progress-status {
    font-size: 12.5px;
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .progress-pct {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 500;
    color: var(--text-primary);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }

  .inst-progress {
    margin-top: 10px;
    display: block;
    width: 100%;
    height: 6px;
    appearance: none;
    border: 0 solid;
    border-radius: 9999px;
    background: #1b1e26;
    overflow: clip;
  }

  .inst-progress::-webkit-progress-bar {
    background: transparent;
  }

  .inst-progress::-webkit-progress-value {
    background: #f1f3f5;
    border-radius: 9999px;
    transition: inline-size 220ms var(--ease-out);
  }

  .inst-progress::-moz-progress-bar {
    background: #f1f3f5;
    border-radius: 9999px;
    transition: inline-size 220ms var(--ease-out);
  }

  .phase-list {
    margin-top: 22px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .phase-row {
    display: flex;
    align-items: center;
    gap: 11px;
    font-size: 13px;
    color: var(--text-muted);
  }

  .phase-row.is-active {
    color: var(--text-primary);
    font-weight: 500;
  }

  .phase-row.is-done {
    color: var(--text-secondary);
  }

  .phase-ind {
    width: 16px;
    height: 16px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .phase-dot {
    width: 6px;
    height: 6px;
    border-radius: 9999px;
    background: rgba(255, 255, 255, 0.22);
  }

  .phase-spinner {
    width: 13px;
    height: 13px;
    border-radius: 9999px;
    border: 1.8px solid rgba(241, 243, 245, 0.22);
    border-top-color: #f1f3f5;
    animation: spin 720ms linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .done-header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .done-check {
    width: 30px;
    height: 30px;
    border-radius: 9999px;
    background: var(--ok-surface);
    border: 1px solid rgba(110, 231, 183, 0.34);
    color: var(--ok);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .done-check path {
    stroke-dasharray: 24;
    stroke-dashoffset: 0;
    animation: drawCheck 260ms var(--ease-out);
  }

  @keyframes drawCheck {
    from { stroke-dashoffset: 24; }
    to { stroke-dashoffset: 0; }
  }

  .artifact-table {
    margin-top: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .artifact-row {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 14px;
    padding: 9px 12px;
    border-radius: 10px;
    background: var(--surface);
    border: 1px solid var(--border-ctrl);
    font-size: 12.5px;
  }

  .artifact-name {
    color: var(--text-primary);
    font-family: var(--font-mono);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .artifact-size {
    color: var(--text-secondary);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .artifact-hash {
    color: var(--ok);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Footer Actions */
  .footerbar {
    height: 64px;
    padding: 0 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
  }

  .footer-left,
  .footer-right {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .btn {
    height: 38px;
    padding: 0 16px;
    border-radius: 10px;
    font-family: var(--font-ui);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    white-space: nowrap;
    transition: background-color 140ms var(--ease-out), border-color 140ms var(--ease-out), color 140ms var(--ease-out);
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-secondary {
    background: var(--surface);
    border: 1px solid var(--border-ctrl);
    color: var(--text-primary);
  }

  .btn-secondary:hover:not(:disabled) {
    background: var(--surface-hover);
    border-color: rgba(255, 255, 255, 0.24);
  }

  .btn-primary {
    background: #f1f3f5;
    border: 1px solid #f1f3f5;
    color: #090a0d;
    font-weight: 600;
    min-width: 132px;
  }

  .btn-primary:hover:not(:disabled) {
    background: #ffffff;
  }

  .btn-danger {
    background: rgba(220, 38, 38, 0.16);
    border: 1px solid rgba(252, 165, 165, 0.36);
    color: #fecaca;
    min-width: 132px;
  }

  .btn-danger:hover:not(:disabled) {
    background: rgba(220, 38, 38, 0.26);
  }

  .btn-ghost {
    background: transparent;
    border: 1px solid transparent;
    color: var(--text-secondary);
    padding: 0 10px;
  }

  .btn-ghost:hover:not(:disabled) {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.06);
  }

  @media (prefers-reduced-motion: reduce) {
    .stage-view.is-entering,
    .done-check path,
    .phase-spinner {
      animation: none;
    }
    .btn,
    .mode-option,
    .switch-btn,
    .switch-thumb,
    .text-input,
    .inst-progress::-webkit-progress-value {
      transition: none;
    }
  }
</style>
</head>
<body>
  <div class="app-shell">
    <div class="app-canvas">
      <header class="topbar">
        <div class="brand-drag" id="drag-zone">
          <span class="brand-wordmark">
            <svg width="18" height="18" viewBox="0 0 50 50" fill="none" aria-hidden="true">
              <path d="M22.917 25.0003C22.917 25.5529 23.1365 26.0828 23.5272 26.4735C23.9179 26.8642 24.4478 27.0837 25.0003 27.0837C25.5529 27.0837 26.0828 26.8642 26.4735 26.4735C26.8642 26.0828 27.0837 25.5529 27.0837 25.0003C27.0837 24.4478 26.8642 23.9179 26.4735 23.5272C26.0828 23.1365 25.5529 22.917 25.0003 22.917C24.4478 22.917 23.9179 23.1365 23.5272 23.5272C23.1365 23.9179 22.917 24.4478 22.917 25.0003Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M17.634 32.3654C15.6805 30.4119 14.583 27.7623 14.583 24.9997C14.583 22.237 15.6805 19.5875 17.634 17.634C19.5875 15.6805 22.237 14.583 24.9997 14.583C27.7623 14.583 30.4119 15.6805 32.3654 17.634C34.3189 19.5875 35.4163 22.237 35.4163 24.9997C35.4163 27.7623 34.3189 30.4119 32.3654 32.3654C30.4119 34.3189 27.7623 35.4163 24.9997 35.4163C22.237 35.4163 19.5875 34.3189 17.634 32.3654Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M7.67726 32.1753C6.73498 29.9005 6.25 27.4623 6.25 25C6.25 22.5377 6.73498 20.0995 7.67726 17.8247C8.61953 15.5498 10.0006 13.4828 11.7417 11.7417C13.4828 10.0006 15.5498 8.61953 17.8247 7.67726C20.0995 6.73498 22.5377 6.25 25 6.25C27.4623 6.25 29.9005 6.73498 32.1753 7.67726C34.4502 8.61953 36.5172 10.0006 38.2583 11.7417C39.9993 13.4828 41.3805 15.5498 42.3227 17.8247C43.265 20.0995 43.75 22.5377 43.75 25C43.75 27.4623 43.265 29.9005 42.3227 32.1753C41.3805 34.4502 39.9993 36.5172 38.2583 38.2583C36.5172 39.9993 34.4502 41.3805 32.1753 42.3227C29.9005 43.265 27.4623 43.75 25 43.75C22.5377 43.75 20.0995 43.265 17.8247 42.3227C15.5498 41.3805 13.4828 39.9993 11.7417 38.2583C10.0006 36.5172 8.61953 34.4502 7.67726 32.1753Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <svg width="68" height="12" viewBox="0 0 542 92" fill="none" role="img" aria-label="CHRONO">
              <path d="M496.562 91.776C469.682 91.776 451.25 72.704 451.25 45.824C451.25 18.944 469.682 0 496.562 0C523.442 0 541.746 18.944 541.746 45.824C541.746 72.704 523.442 91.776 496.562 91.776ZM496.562 79.616C515.122 79.616 528.946 65.28 528.946 45.824C528.946 26.496 515.122 12.16 496.562 12.16C477.874 12.16 464.05 26.496 464.05 45.824C464.05 65.28 477.874 79.616 496.562 79.616Z" fill="#f1f3f5"/>
              <path d="M363.561 90.7523V1.15234H396.585L414.377 79.2323H425.001V1.15234H437.161V90.7523H404.137L386.345 12.6723H375.721V90.7523H363.561Z" fill="#f1f3f5"/>
              <path d="M304.312 91.776C277.432 91.776 259 72.704 259 45.824C259 18.944 277.432 0 304.312 0C331.192 0 349.496 18.944 349.496 45.824C349.496 72.704 331.192 91.776 304.312 91.776ZM304.312 79.616C322.872 79.616 336.696 65.28 336.696 45.824C336.696 26.496 322.872 12.16 304.312 12.16C285.624 12.16 271.8 26.496 271.8 45.824C271.8 65.28 285.624 79.616 304.312 79.616Z" fill="#f1f3f5"/>
              <path d="M183.56 90.7523V1.15234H219.528C239.24 1.15234 250.632 12.8003 250.632 29.1843C250.632 40.5763 245.256 49.5363 235.528 54.0163L255.112 90.7523H241.544L223.368 56.7043C222.472 56.8323 221.576 56.8324 220.68 56.8324H195.72V90.7523H183.56ZM195.72 44.6723H220.68C232.2 44.6723 237.832 38.2723 237.832 29.1843C237.832 19.4563 231.816 12.6723 219.656 12.6723H195.72V44.6723Z" fill="#f1f3f5"/>
              <path d="M94.4351 90.7523V1.15234H106.595V36.2243H152.291V1.15234H164.451V90.7523H152.291V47.1043H106.595V90.7523H94.4351Z" fill="#f1f3f5"/>
              <path d="M44.032 91.776C18.304 91.776 0 72.704 0 45.824C0 18.944 18.304 0 44.032 0C59.776 0 72.704 7.04 80.384 18.816L71.04 28.16C65.792 18.304 56.064 12.16 44.032 12.16C25.728 12.16 12.8 26.112 12.8 45.824C12.8 65.664 25.728 79.616 44.032 79.616C56.192 79.616 66.048 73.344 71.168 63.232L80.384 72.832C72.832 84.608 59.904 91.776 44.032 91.776Z" fill="#f1f3f5"/>
            </svg>
          </span>
          <span class="brand-sub">Setup</span>
        </div>

        <div class="topbar-right">
          <span class="step-counter" id="step-counter" hidden>1 / 3</span>
          <button type="button" class="win-btn" id="btn-min" aria-label="Minimize window">
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><line x1="2" y1="6" x2="10" y2="6"/></svg>
          </button>
          <button type="button" class="win-btn close" id="btn-close" aria-label="Close installer">
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><line x1="2.5" y1="2.5" x2="9.5" y2="9.5"/><line x1="9.5" y1="2.5" x2="2.5" y2="9.5"/></svg>
          </button>
        </div>
      </header>

      <main class="main-stage" id="main-stage"></main>

      <footer class="footerbar" id="footerbar"></footer>
    </div>
  </div>

<script>
(function () {
  const INSTALL_PHASES = [
    "Stopping running processes",
    "Extracting components",
    "Verifying SHA-256 integrity",
    "Writing install manifest",
    "Registering shortcuts and startup"
  ];

  const UNINSTALL_PHASES = [
    "Stopping running processes",
    "Removing shortcuts",
    "Cleaning Windows registry",
    "Removing application files"
  ];

  const state = {
    boot: null,
    view: "overview",
    mode: "full",
    installDir: "",
    freeSpaceBytes: 0,
    desktopShortcut: true,
    startMenuShortcut: true,
    autostartDashboard: false,
    autostartConnector: true,
    launchDashboard: true,
    launchConnector: true,
    purgeData: false,
    busy: false,
    progress: null,
    installedFiles: [],
    dirError: "",
    needsSelfCleanup: false,
    lastViewRendered: ""
  };

  function postIpc(payload) {
    if (window.ipc && typeof window.ipc.postMessage === "function") {
      window.ipc.postMessage(JSON.stringify(payload));
    }
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatSize(bytes) {
    const n = Number(bytes || 0);
    if (!Number.isFinite(n) || n <= 0) return "0 MB";
    if (n >= 1024 * 1024 * 1024) return (n / (1024 * 1024 * 1024)).toFixed(1) + " GB";
    return (n / (1024 * 1024)).toFixed(1) + " MB";
  }

  function modeIncludesDesktop(mode) {
    return mode !== "connector_only";
  }

  function modeIncludesConnector(mode) {
    return mode !== "dashboard_only";
  }

  function payloadBytesForMode(mode) {
    const b = state.boot || {};
    const desk = modeIncludesDesktop(mode) ? Number(b.desktopSizeRaw || 18600000) : 0;
    const conn = modeIncludesConnector(mode) ? Number(b.connectorSizeRaw || 2800000) : 0;
    return desk + conn;
  }

  function requiredSpaceBytesForMode(mode) {
    return payloadBytesForMode(mode) + 12000000;
  }

  function isSpaceInsufficient() {
    if (!state.freeSpaceBytes || state.freeSpaceBytes <= 0) return false;
    return state.freeSpaceBytes < requiredSpaceBytesForMode(state.mode);
  }

  function renderSwitchRow(id, title, desc, checked) {
    const descId = id + "_desc";
    return (
      '<div class="switch-row">' +
        '<div class="switch-copy">' +
          '<label class="switch-title" for="' + id + '">' + esc(title) + '</label>' +
          '<span id="' + descId + '" class="switch-desc">' + esc(desc) + '</span>' +
        '</div>' +
        '<button type="button" id="' + id + '" class="switch-btn" role="switch" aria-checked="' + (checked ? "true" : "false") + '" aria-describedby="' + descId + '" aria-label="' + esc(title) + '">' +
          '<span class="switch-thumb"></span>' +
        '</button>' +
      '</div>'
    );
  }

  function renderModeOption(value, title, desc, sizeBytes) {
    const active = state.mode === value;
    return (
      '<button type="button" class="mode-option" data-mode="' + value + '" role="radio" aria-checked="' + (active ? "true" : "false") + '">' +
        '<span class="mode-head">' +
          '<span class="mode-title-wrap">' +
            '<span class="mode-radio-dot" aria-hidden="true"></span>' +
            '<span class="mode-title">' + esc(title) + '</span>' +
          '</span>' +
          '<span class="mode-size">' + esc(formatSize(sizeBytes)) + '</span>' +
        '</span>' +
        '<span class="mode-desc">' + esc(desc) + '</span>' +
      '</button>'
    );
  }

  function renderOverviewView() {
    const b = state.boot || {};
    const ex = b.existing;
    const isModify = Boolean(ex) || b.operation === "modify";
    const heading = isModify ? "Update or Modify Chrono" : "Install Chrono";
    const lead = isModify
      ? "Update binaries, switch installed components, or adjust Windows integration shortcuts."
      : "Choose what to install on this machine. Chrono Desktop and Chrono Connector run independently with isolated storage.";

    const fullSize = Number(b.desktopSizeRaw || 18600000) + Number(b.connectorSizeRaw || 2800000);
    const deskSize = Number(b.desktopSizeRaw || 18600000);
    const connSize = Number(b.connectorSizeRaw || 2800000);

    let leftExtra = "";
    if (!b.hasPayload) {
      leftExtra = '<div class="alert-box err" role="alert">Compressed release binaries are not embedded in this build. Run the bundle builder first.</div>';
    } else if (ex) {
      leftExtra =
        '<div class="existing-banner">' +
          '<span class="existing-text">Installed <span class="mono-num">v' + esc(ex.version || "2.x") + '</span> in <span class="mono-num">' + esc(ex.installLocation) + '</span></span>' +
          '<button type="button" class="inline-link" id="btn-go-uninstall">Uninstall existing installation</button>' +
        '</div>';
    }

    return (
      '<div class="overview-grid">' +
        '<div>' +
          '<h1 tabindex="-1">' + esc(heading) + '</h1>' +
          '<p class="lead">' + esc(lead) + '</p>' +
          '<div class="overview-meta">' +
            '<div class="meta-row"><span class="meta-k">Release version</span><span class="meta-v mono-num">' + esc(b.version || "3.0.0") + '</span></div>' +
            '<div class="meta-row"><span class="meta-k">Target OS</span><span class="meta-v">' + esc(b.osLabel || "Windows x64") + '</span></div>' +
            '<div class="meta-row"><span class="meta-k">Free disk space</span><span class="meta-v mono-num">' + (state.freeSpaceBytes > 0 ? esc(formatSize(state.freeSpaceBytes)) : "Checking...") + '</span></div>' +
          '</div>' +
          leftExtra +
        '</div>' +
        '<div class="mode-group" role="radiogroup" aria-label="Components to install">' +
          renderModeOption("full", "Chrono Desktop and Connector", "Full local workspace app plus the standalone Rust sync daemon.", fullSize) +
          renderModeOption("dashboard_only", "Chrono Desktop Only", "Desktop application with embedded SQLite and remote workspace access.", deskSize) +
          renderModeOption("connector_only", "Chrono Connector Only", "Standalone local sync daemon and Web UI without the desktop app.", connSize) +
        '</div>' +
      '</div>'
    );
  }

  function renderOptionsView() {
    const hasDesktop = modeIncludesDesktop(state.mode);
    const hasConnector = modeIncludesConnector(state.mode);
    const reqText = "Payload size: " + formatSize(payloadBytesForMode(state.mode));
    const freeText = state.freeSpaceBytes > 0 ? ("Available: " + formatSize(state.freeSpaceBytes)) : "";
    const lowSpace = isSpaceInsufficient();

    let switchesHtml =
      renderSwitchRow("sw-desktop-shortcut", "Desktop shortcut", "Place a launch shortcut on your desktop", state.desktopShortcut) +
      renderSwitchRow("sw-start-menu", "Start Menu folder", "Add shortcuts and uninstaller entry to Start Menu", state.startMenuShortcut);

    if (hasDesktop) {
      switchesHtml += renderSwitchRow("sw-autostart-dash", "Start Chrono Desktop on login", "Open the desktop app minimized when signing in to Windows", state.autostartDashboard);
    }
    if (hasConnector) {
      switchesHtml += renderSwitchRow("sw-autostart-conn", "Start Chrono Connector on login", "Keep the local HTTP daemon ready in the system tray", state.autostartConnector);
    }

    const dirErr = state.dirError || (lowSpace ? ("Not enough free disk space (" + formatSize(requiredSpaceBytesForMode(state.mode)) + " needed with staging buffer).") : "");

    return (
      '<div>' +
        '<h1 tabindex="-1">Destination &amp; Shortcuts</h1>' +
        '<p class="lead">Select the installation directory and system startup preferences.</p>' +
        '<div class="step-body">' +
          '<div class="field-block">' +
            '<label class="field-label" for="inp-dir">Install directory</label>' +
            '<div class="path-row">' +
              '<input type="text" id="inp-dir" class="text-input" value="' + esc(state.installDir) + '" autocomplete="off" spellcheck="false" aria-invalid="' + (dirErr ? "true" : "false") + '" aria-describedby="space-readout" />' +
              '<button type="button" class="btn btn-secondary" id="btn-browse">Browse...</button>' +
            '</div>' +
            '<div id="space-readout" class="space-readout' + (dirErr ? " is-low" : "") + '">' +
              '<span>' + esc(dirErr || reqText) + '</span>' +
              '<span class="mono-num">' + esc(freeText) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="switch-list">' + switchesHtml + '</div>' +
          (hasConnector ? '<p class="note-line">Chrono Connector installs without pre-filled configuration and opens its own setup wizard on first launch.</p>' : '') +
        '</div>' +
      '</div>'
    );
  }

  function renderProgressView() {
    const p = state.progress;
    const isUninstall = state.view === "uninstall-progress";
    const phases = isUninstall ? UNINSTALL_PHASES : INSTALL_PHASES;
    const pct = p ? Math.min(100, Math.max(0, Number(p.percent || 0))) : 5;
    const activeIdx = p && p.stepIndex ? Number(p.stepIndex) - 1 : 0;
    const hasErr = Boolean(p && p.error);
    const detail = hasErr
      ? (isUninstall ? "Uninstall failed at current step" : "Installation halted with an error")
      : (p && p.detail ? p.detail : (isUninstall ? "Preparing removal..." : "Preparing installation..."));
    const title = isUninstall ? "Uninstalling Chrono" : "Installing Chrono";

    let listHtml = "";
    for (let i = 0; i < phases.length; i++) {
      const done = Boolean(p && p.done) || i < activeIdx;
      const active = !done && !hasErr && i === activeIdx;
      let ind = '<span class="phase-dot"></span>';
      if (done) {
        ind = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6ee7b7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
      } else if (active) {
        ind = '<span class="phase-spinner" aria-hidden="true"></span>';
      }
      listHtml +=
        '<div class="phase-row' + (done ? " is-done" : active ? " is-active" : "") + '">' +
          '<span class="phase-ind" data-kind="' + (done ? "done" : active ? "active" : "pending") + '">' + ind + '</span>' +
          '<span>' + esc(phases[i]) + '</span>' +
        '</div>';
    }

    return (
      '<div>' +
        '<h1 tabindex="-1">' + esc(title) + '</h1>' +
        '<div class="progress-head">' +
          '<span class="progress-status" role="status" aria-live="polite">' + esc(detail) + '</span>' +
          '<span class="progress-pct">' + esc(String(pct)) + '%</span>' +
        '</div>' +
        '<progress class="inst-progress" max="100" value="' + esc(String(pct)) + '" aria-label="Setup progress"></progress>' +
        '<div class="phase-list">' + listHtml + '</div>' +
        (hasErr ? '<div class="alert-box err" role="alert">' + esc(p.error) + '</div>' : '') +
      '</div>'
    );
  }

  function renderDoneView() {
    const hasDesktop = modeIncludesDesktop(state.mode);
    const hasConnector = modeIncludesConnector(state.mode);
    const files = state.installedFiles || [];

    let filesHtml = "";
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const fullSha = String(f.sha256 || "");
      const shortSha = fullSha ? (fullSha.slice(0, 14) + "...") : "verified";
      filesHtml +=
        '<div class="artifact-row" title="SHA-256: ' + esc(fullSha) + '">' +
          '<span class="artifact-name">' + esc(f.fileName) + '</span>' +
          '<span class="artifact-size">' + esc(formatSize(f.sizeBytes)) + '</span>' +
          '<span class="artifact-hash">' + esc(shortSha) + '</span>' +
        '</div>';
    }

    let launchRows = "";
    if (hasDesktop) {
      launchRows += renderSwitchRow("sw-launch-dash", "Launch Chrono Desktop", "Open the desktop workspace immediately on close", state.launchDashboard);
    }
    if (hasConnector) {
      launchRows += renderSwitchRow("sw-launch-conn", "Launch Chrono Connector", "Start the local tray daemon and open its setup wizard", state.launchConnector);
    }

    return (
      '<div>' +
        '<div class="done-header">' +
          '<span class="done-check" aria-hidden="true">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' +
          '</span>' +
          '<h1 tabindex="-1">Installation Complete</h1>' +
        '</div>' +
        '<p class="lead">Installed and verified in <span class="mono-num">' + esc(state.installDir) + '</span>.</p>' +
        (filesHtml ? '<div class="artifact-table">' + filesHtml + '</div>' : '') +
        (launchRows ? '<div class="step-body"><div class="switch-list">' + launchRows + '</div></div>' : '') +
      '</div>'
    );
  }

  function renderUninstallView() {
    const b = state.boot || {};
    const ex = b.existing;
    const loc = ex ? ex.installLocation : state.installDir;
    const ver = ex ? ex.version : (b.version || "3.0.0");

    return (
      '<div>' +
        '<h1 tabindex="-1">Uninstall Chrono</h1>' +
        '<p class="lead">Remove installed binaries, Windows registry startup keys, and system shortcuts.</p>' +
        '<div class="step-body">' +
          '<div class="overview-meta" style="margin-top:0;">' +
            '<div class="meta-row"><span class="meta-k">Detected version</span><span class="meta-v mono-num">' + esc(ver) + '</span></div>' +
            '<div class="meta-row"><span class="meta-k">Install folder</span><span class="meta-v mono-num">' + esc(loc) + '</span></div>' +
          '</div>' +
          '<div class="switch-list">' +
            renderSwitchRow(
              "sw-purge-data",
              "Also delete local app data and connector settings",
              "Removes Desktop app data and standalone ChronoConnector files in AppData",
              state.purgeData
            ) +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderUninstallDoneView() {
    return (
      '<div>' +
        '<div class="done-header">' +
          '<span class="done-check" aria-hidden="true">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' +
          '</span>' +
          '<h1 tabindex="-1">Uninstall Complete</h1>' +
        '</div>' +
        '<p class="lead">Chrono components, shortcuts, and Windows registry entries have been removed.</p>' +
        (state.purgeData ? '<div class="alert-box ok" role="status">Local Chrono Desktop and ChronoConnector data directories were deleted.</div>' : '') +
      '</div>'
    );
  }

  function renderFooter() {
    const b = state.boot || {};
    const hasErr = Boolean(state.progress && state.progress.error);
    const hasPayload = Boolean(b.hasPayload);

    if (state.view === "overview") {
      return (
        '<div class="footer-left"></div>' +
        '<div class="footer-right">' +
          '<button type="button" class="btn btn-secondary" id="btn-cancel">Cancel</button>' +
          '<button type="button" class="btn btn-primary" id="btn-next" ' + (!hasPayload ? "disabled" : "") + '>Continue</button>' +
        '</div>'
      );
    }

    if (state.view === "options") {
      const canInstall = hasPayload && !isSpaceInsufficient() && state.installDir.trim().length > 0;
      return (
        '<div class="footer-left">' +
          '<button type="button" class="btn btn-ghost" id="btn-back">Back</button>' +
        '</div>' +
        '<div class="footer-right">' +
          '<button type="button" class="btn btn-primary" id="btn-install" ' + (!canInstall ? "disabled" : "") + '>Install</button>' +
        '</div>'
      );
    }

    if (state.view === "progress") {
      return (
        '<div class="footer-left">' +
          (hasErr ? '<button type="button" class="btn btn-ghost" id="btn-err-back">Back</button>' : '') +
        '</div>' +
        '<div class="footer-right">' +
          (hasErr
            ? '<button type="button" class="btn btn-primary" id="btn-retry">Retry</button>'
            : '<button type="button" class="btn btn-secondary" disabled>Installing...</button>') +
        '</div>'
      );
    }

    if (state.view === "done") {
      const willLaunch =
        (modeIncludesDesktop(state.mode) && state.launchDashboard) ||
        (modeIncludesConnector(state.mode) && state.launchConnector);
      return (
        '<div class="footer-left"></div>' +
        '<div class="footer-right">' +
          '<button type="button" class="btn btn-primary" id="btn-finish">' + (willLaunch ? "Finish &amp; Launch" : "Finish") + '</button>' +
        '</div>'
      );
    }

    if (state.view === "uninstall") {
      return (
        '<div class="footer-left">' +
          (b.hasPayload && b.operation !== "uninstall" ? '<button type="button" class="btn btn-ghost" id="btn-uninst-back">Back</button>' : '') +
        '</div>' +
        '<div class="footer-right">' +
          '<button type="button" class="btn btn-secondary" id="btn-cancel">Cancel</button>' +
          '<button type="button" class="btn btn-danger" id="btn-start-uninstall">Uninstall</button>' +
        '</div>'
      );
    }

    if (state.view === "uninstall-progress") {
      return (
        '<div class="footer-left">' +
          (hasErr ? '<button type="button" class="btn btn-ghost" id="btn-uninst-err-back">Back</button>' : '') +
        '</div>' +
        '<div class="footer-right">' +
          (hasErr
            ? '<button type="button" class="btn btn-secondary" id="btn-cancel">Cancel</button><button type="button" class="btn btn-primary" id="btn-uninst-retry">Retry</button>'
            : '<button type="button" class="btn btn-secondary" disabled>Removing...</button>') +
        '</div>'
      );
    }

    return (
      '<div class="footer-left"></div>' +
      '<div class="footer-right">' +
        '<button type="button" class="btn btn-primary" id="btn-uninst-close">Close</button>' +
      '</div>'
    );
  }

  function updateHeaderCounter() {
    const counter = document.getElementById("step-counter");
    if (!counter) return;
    const map = { overview: "1 / 3", options: "2 / 3", progress: "3 / 3", done: "3 / 3" };
    if (map[state.view]) {
      counter.hidden = false;
      counter.textContent = map[state.view];
    } else {
      counter.hidden = true;
    }
  }

  function toggleMode(nextMode) {
    state.mode = nextMode;
    if (!modeIncludesConnector(nextMode)) {
      state.autostartConnector = false;
      state.launchConnector = false;
    } else {
      state.autostartConnector = true;
      state.launchConnector = true;
    }
    if (!modeIncludesDesktop(nextMode)) {
      state.autostartDashboard = false;
      state.launchDashboard = false;
    } else {
      state.launchDashboard = true;
    }
  }

  function bindStageEvents() {
    const main = document.getElementById("main-stage");

    main.querySelectorAll(".mode-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleMode(btn.getAttribute("data-mode") || "full");
        render();
      });
      btn.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowDown" || ev.key === "ArrowRight" || ev.key === "ArrowUp" || ev.key === "ArrowLeft") {
          ev.preventDefault();
          const order = ["full", "dashboard_only", "connector_only"];
          const cur = order.indexOf(state.mode);
          const dir = (ev.key === "ArrowDown" || ev.key === "ArrowRight") ? 1 : -1;
          const next = order[(cur + dir + order.length) % order.length];
          toggleMode(next);
          render();
          const target = main.querySelector('.mode-option[data-mode="' + next + '"]');
          if (target) target.focus();
        }
      });
    });

    const btnUninst = document.getElementById("btn-go-uninstall");
    if (btnUninst) {
      btnUninst.addEventListener("click", () => {
        state.view = "uninstall";
        render();
      });
    }

    const inpDir = document.getElementById("inp-dir");
    if (inpDir) {
      inpDir.addEventListener("input", () => {
        state.installDir = inpDir.value;
        state.dirError = state.installDir.trim() ? "" : "Specify an installation directory.";
        const low = isSpaceInsufficient();
        const errText = state.dirError || (low ? ("Not enough free disk space (" + formatSize(requiredSpaceBytesForMode(state.mode)) + " needed with staging buffer).") : "");
        inpDir.setAttribute("aria-invalid", errText ? "true" : "false");
        const readout = document.getElementById("space-readout");
        if (readout) {
          readout.className = "space-readout" + (errText ? " is-low" : "");
          const spans = readout.querySelectorAll("span");
          if (spans[0]) spans[0].textContent = errText || ("Payload size: " + formatSize(payloadBytesForMode(state.mode)));
        }
        postIpc({ type: "check_space", path: state.installDir });
        document.getElementById("footerbar").innerHTML = renderFooter();
        bindFooterEvents();
      });
    }

    const btnBrowse = document.getElementById("btn-browse");
    if (btnBrowse) {
      btnBrowse.addEventListener("click", () => {
        postIpc({ type: "pick_folder", currentPath: state.installDir });
      });
    }

    function wireSwitch(id, key) {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("click", () => {
        state[key] = !state[key];
        el.setAttribute("aria-checked", state[key] ? "true" : "false");
        document.getElementById("footerbar").innerHTML = renderFooter();
        bindFooterEvents();
      });
    }

    wireSwitch("sw-desktop-shortcut", "desktopShortcut");
    wireSwitch("sw-start-menu", "startMenuShortcut");
    wireSwitch("sw-autostart-dash", "autostartDashboard");
    wireSwitch("sw-autostart-conn", "autostartConnector");
    wireSwitch("sw-launch-dash", "launchDashboard");
    wireSwitch("sw-launch-conn", "launchConnector");
    wireSwitch("sw-purge-data", "purgeData");
  }

  function startInstallFlow() {
    if (!state.installDir.trim()) {
      state.dirError = "Specify an installation directory.";
      render();
      return;
    }
    state.busy = true;
    state.progress = {
      kind: "install",
      stepIndex: 1,
      totalSteps: 5,
      percent: 8,
      title: "Installing Chrono",
      detail: "Starting installation...",
      done: false,
      error: null
    };
    state.view = "progress";
    render();
    postIpc({
      type: "start_install",
      config: {
        mode: state.mode,
        installDir: state.installDir.trim(),
        desktopShortcut: state.desktopShortcut,
        startMenuShortcut: state.startMenuShortcut,
        autostartDashboard: modeIncludesDesktop(state.mode) && state.autostartDashboard,
        autostartConnector: modeIncludesConnector(state.mode) && state.autostartConnector,
        offlineDefault: false,
        launchDashboard: modeIncludesDesktop(state.mode) && state.launchDashboard,
        launchConnector: modeIncludesConnector(state.mode) && state.launchConnector
      }
    });
  }

  function startUninstallFlow() {
    state.busy = true;
    state.progress = {
      kind: "uninstall",
      stepIndex: 1,
      totalSteps: 4,
      percent: 10,
      title: "Uninstalling Chrono",
      detail: "Stopping running processes...",
      done: false,
      error: null
    };
    state.view = "uninstall-progress";
    render();
    postIpc({
      type: "start_uninstall",
      config: { purgeData: state.purgeData }
    });
  }

  function bindFooterEvents() {
    const cancel = document.getElementById("btn-cancel");
    if (cancel) cancel.addEventListener("click", () => postIpc({ type: "close" }));

    const next = document.getElementById("btn-next");
    if (next) next.addEventListener("click", () => {
      state.view = "options";
      render();
    });

    const back = document.getElementById("btn-back");
    if (back) back.addEventListener("click", () => {
      state.view = "overview";
      render();
    });

    const install = document.getElementById("btn-install");
    if (install) install.addEventListener("click", startInstallFlow);

    const errBack = document.getElementById("btn-err-back");
    if (errBack) errBack.addEventListener("click", () => {
      state.busy = false;
      state.progress = null;
      state.view = "options";
      render();
    });

    const retry = document.getElementById("btn-retry");
    if (retry) retry.addEventListener("click", startInstallFlow);

    const finish = document.getElementById("btn-finish");
    if (finish) finish.addEventListener("click", () => {
      postIpc({
        type: "finish_launch",
        installDir: state.installDir.trim(),
        mode: state.mode,
        launchDashboard: modeIncludesDesktop(state.mode) && state.launchDashboard,
        launchConnector: modeIncludesConnector(state.mode) && state.launchConnector
      });
    });

    const uninstBack = document.getElementById("btn-uninst-back");
    if (uninstBack) uninstBack.addEventListener("click", () => {
      state.view = "overview";
      render();
    });

    const uninstErrBack = document.getElementById("btn-uninst-err-back");
    if (uninstErrBack) uninstErrBack.addEventListener("click", () => {
      state.busy = false;
      state.progress = null;
      state.view = "uninstall";
      render();
    });

    const startUninst = document.getElementById("btn-start-uninstall");
    if (startUninst) startUninst.addEventListener("click", startUninstallFlow);

    const uninstRetry = document.getElementById("btn-uninst-retry");
    if (uninstRetry) uninstRetry.addEventListener("click", startUninstallFlow);

    const uninstClose = document.getElementById("btn-uninst-close");
    if (uninstClose) uninstClose.addEventListener("click", () => postIpc({ type: "finish_uninstall_close" }));
  }

  function updateProgressInPlace() {
    const main = document.getElementById("main-stage");
    const stageDiv = main.querySelector(".stage-view > div");
    const p = state.progress;
    const isUninstall = state.view === "uninstall-progress";
    const phases = isUninstall ? UNINSTALL_PHASES : INSTALL_PHASES;
    const pct = p ? Math.min(100, Math.max(0, Number(p.percent || 0))) : 5;
    const activeIdx = p && p.stepIndex ? Number(p.stepIndex) - 1 : 0;
    const hasErr = Boolean(p && p.error);
    const detail = hasErr
      ? (isUninstall ? "Uninstall failed at current step" : "Installation halted with an error")
      : (p && p.detail ? p.detail : (isUninstall ? "Preparing removal..." : "Preparing installation..."));

    const statusEl = main.querySelector(".progress-status");
    const pctEl = main.querySelector(".progress-pct");
    const barEl = main.querySelector(".inst-progress");
    const listEl = main.querySelector(".phase-list");
    if (!stageDiv || !statusEl || !pctEl || !barEl || !listEl) return false;

    statusEl.textContent = detail;
    pctEl.textContent = String(pct) + "%";
    barEl.value = pct;

    const rows = listEl.querySelectorAll(".phase-row");
    for (let i = 0; i < phases.length && i < rows.length; i++) {
      const done = Boolean(p && p.done) || i < activeIdx;
      const active = !done && !hasErr && i === activeIdx;
      rows[i].className = "phase-row" + (done ? " is-done" : active ? " is-active" : "");
      const indEl = rows[i].querySelector(".phase-ind");
      if (indEl) {
        const nextKind = done ? "done" : active ? "active" : "pending";
        if (indEl.getAttribute("data-kind") !== nextKind) {
          indEl.setAttribute("data-kind", nextKind);
          indEl.innerHTML = done
            ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6ee7b7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'
            : active
              ? '<span class="phase-spinner" aria-hidden="true"></span>'
              : '<span class="phase-dot"></span>';
        }
      }
    }

    let alertEl = stageDiv.querySelector(":scope > .alert-box.err");
    if (hasErr) {
      if (!alertEl) {
        alertEl = document.createElement("div");
        alertEl.className = "alert-box err";
        alertEl.setAttribute("role", "alert");
        stageDiv.appendChild(alertEl);
      }
      alertEl.textContent = p.error;
    } else if (alertEl) {
      alertEl.remove();
    }

    document.getElementById("footerbar").innerHTML = renderFooter();
    bindFooterEvents();
    return true;
  }

  function render() {
    updateHeaderCounter();

    const main = document.getElementById("main-stage");
    const footer = document.getElementById("footerbar");
    const viewChanged = state.lastViewRendered !== state.view;

    if (!viewChanged && (state.view === "progress" || state.view === "uninstall-progress")) {
      if (updateProgressInPlace()) {
        return;
      }
    }

    let inner = "";
    if (state.view === "overview") inner = renderOverviewView();
    else if (state.view === "options") inner = renderOptionsView();
    else if (state.view === "progress" || state.view === "uninstall-progress") inner = renderProgressView();
    else if (state.view === "done") inner = renderDoneView();
    else if (state.view === "uninstall") inner = renderUninstallView();
    else if (state.view === "uninstall-done") inner = renderUninstallDoneView();

    main.innerHTML = '<div class="stage-view' + (viewChanged ? " is-entering" : "") + '">' + inner + '</div>';
    footer.innerHTML = renderFooter();

    bindStageEvents();
    bindFooterEvents();

    if (viewChanged) {
      state.lastViewRendered = state.view;
      const h1 = main.querySelector("h1");
      if (h1) h1.focus();
    }
  }

  window.__chronoInit = function (boot) {
    state.boot = boot || {};
    state.installDir = boot.defaultInstallDir || "";
    state.freeSpaceBytes = Number(boot.freeSpaceBytes || 0);

    if (boot.existing) {
      const ex = boot.existing;
      if (ex.mode === "dashboard_only" || ex.mode === "connector_only" || ex.mode === "full") {
        state.mode = ex.mode;
      }
      state.desktopShortcut = Boolean(ex.desktopShortcut);
      state.startMenuShortcut = Boolean(ex.startMenuShortcut);
      state.autostartDashboard = Boolean(ex.autostartDashboard);
      state.autostartConnector = Boolean(ex.autostartConnector);
    }

    toggleMode(state.mode);
    if (boot.operation === "uninstall") {
      state.view = "uninstall";
    } else {
      state.view = "overview";
    }
    render();
  };

  window.__chronoFolderPicked = function (pickedPath, freeBytes) {
    if (typeof pickedPath === "string" && pickedPath.trim()) {
      state.installDir = pickedPath.trim();
      state.dirError = "";
    }
    if (typeof freeBytes === "number" && freeBytes >= 0) {
      state.freeSpaceBytes = freeBytes;
    }
    if (state.view === "options") {
      render();
    }
  };

  window.__chronoSpaceChecked = function (freeBytes) {
    if (typeof freeBytes === "number" && freeBytes >= 0) {
      state.freeSpaceBytes = freeBytes;
      const readout = document.getElementById("space-readout");
      const inpDir = document.getElementById("inp-dir");
      if (readout && state.view === "options") {
        const low = isSpaceInsufficient();
        const errText = state.dirError || (low ? ("Not enough free disk space (" + formatSize(requiredSpaceBytesForMode(state.mode)) + " needed with staging buffer).") : "");
        if (inpDir) inpDir.setAttribute("aria-invalid", errText ? "true" : "false");
        readout.className = "space-readout" + (errText ? " is-low" : "");
        const spans = readout.querySelectorAll("span");
        if (spans[0]) {
          spans[0].textContent = errText || ("Payload size: " + formatSize(payloadBytesForMode(state.mode)));
        }
        if (spans[1]) {
          spans[1].textContent = state.freeSpaceBytes > 0 ? ("Available: " + formatSize(state.freeSpaceBytes)) : "";
        }
        const instBtn = document.getElementById("btn-install");
        if (instBtn) instBtn.disabled = !state.boot?.hasPayload || low || !state.installDir.trim();
      }
    }
  };

  window.__chronoProgress = function (ev) {
    state.progress = ev || {};
    if (ev && ev.needsSelfCleanup) {
      state.needsSelfCleanup = true;
    }
    if (ev && ev.done && !ev.error) {
      state.busy = false;
      if (ev.kind === "uninstall") {
        state.view = "uninstall-done";
      } else {
        state.installedFiles = Array.isArray(ev.installedFiles) ? ev.installedFiles : [];
        state.view = "done";
      }
      render();
      return;
    }
    if (ev && ev.error) {
      state.busy = false;
    }
    render();
  };

  document.getElementById("btn-min").addEventListener("click", () => postIpc({ type: "minimize" }));
  document.getElementById("btn-close").addEventListener("click", () => postIpc({ type: "close" }));
  document.getElementById("drag-zone").addEventListener("mousedown", (ev) => {
    if (ev.button === 0) postIpc({ type: "drag_window" });
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !state.busy) {
      if (state.view === "options" || (state.view === "uninstall" && state.boot && state.boot.operation !== "uninstall")) {
        state.view = "overview";
        render();
      } else if (state.view === "overview" || state.view === "uninstall") {
        postIpc({ type: "close" });
      }
    }
  });

  postIpc({ type: "ready" });
})();
</script>
</body>
</html>
"####
}
