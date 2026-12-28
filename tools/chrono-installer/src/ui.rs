pub fn render_installer_html() -> &'static str {
    r#"<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Chrono 3.0.0 Setup</title>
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
    font-family: "Inter Display";
    src: url("/fonts/InterDisplay-Bold.woff2") format("woff2");
    font-weight: 700;
    font-style: normal;
    font-display: swap;
  }

  :root {
    --shell: #090a0d;
    --panel: #121317;
    --layer-1: #17191f;
    --layer-2: #1c1e25;
    --layer-3: #242730;
    --border: #262932;
    --border-strong: #323642;
    --text-primary: #f1f3f5;
    --text-secondary: #9ea4b0;
    --text-muted: #6c727f;
    --ok: #86efac;
    --warn: #fcd34d;
    --danger: #fca5a5;
    --danger-bg: rgba(127, 29, 29, 0.28);
    --font-ui: "Stack Sans Text", "Inter Display", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    --font-display: "Stack Sans Headline", "Inter Display", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    --font-mono: "DM Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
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
    font-size: 13px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    user-select: none;
  }

  .app {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    background: var(--shell);
    padding: 0 12px 12px;
  }

  .titlebar {
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 2px 0 6px;
    flex-shrink: 0;
  }

  .title-drag {
    flex: 1;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    app-region: drag;
  }

  .brand-mark {
    width: 18px;
    height: 18px;
    display: block;
    flex-shrink: 0;
  }

  .brand-title {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    letter-spacing: -0.02em;
  }

  .brand-version {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .win-controls {
    display: flex;
    align-items: center;
    gap: 4px;
    app-region: no-drag;
  }

  .win-btn {
    width: 32px;
    height: 28px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 140ms ease, color 140ms ease;
  }

  .win-btn:hover {
    background: var(--layer-2);
    color: var(--text-primary);
  }

  .win-btn.close:hover {
    background: rgba(220, 38, 38, 0.24);
    color: #fecaca;
  }

  .workspace {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 188px 1fr;
    gap: 12px;
  }

  .rail {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 12px 4px 8px 6px;
  }

  .steps {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .step-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    color: var(--text-muted);
    font-size: 12.5px;
    font-weight: 500;
    transition: background-color 140ms ease, color 140ms ease;
  }

  .step-item.active {
    background: var(--layer-1);
    color: var(--text-primary);
  }

  .step-item.done {
    color: var(--text-secondary);
  }

  .step-dot {
    width: 18px;
    height: 18px;
    border-radius: 6px;
    background: var(--layer-1);
    border: 1px solid var(--border);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .step-item.active .step-dot {
    background: var(--text-primary);
    border-color: var(--text-primary);
    color: var(--shell);
    font-weight: 700;
  }

  .step-item.done .step-dot {
    background: var(--layer-2);
    border-color: var(--border-strong);
    color: var(--ok);
  }

  .rail-meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border-radius: 10px;
    background: var(--panel);
    border: 1px solid var(--border);
  }

  .meta-row {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .meta-k {
    font-size: 11px;
    color: var(--text-muted);
  }

  .meta-v {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .sheet {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 14px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.045);
    display: flex;
    flex-direction: column;
    padding: 26px 28px 22px;
    min-height: 0;
  }

  .sheet-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding-right: 4px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .sheet-body::-webkit-scrollbar {
    width: 5px;
  }
  .sheet-body::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.12);
    border-radius: 999px;
  }

  .step-view {
    display: flex;
    flex-direction: column;
    gap: 18px;
    animation: fadeSlide 160ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  @keyframes fadeSlide {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .step-view {
      animation: none;
    }
  }

  h1 {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1.15;
    color: var(--text-primary);
  }

  .lead {
    font-size: 13px;
    color: var(--text-secondary);
    line-height: 1.6;
    max-width: 56ch;
  }

  .info-block {
    background: var(--layer-1);
    border: 1px solid var(--border);
    border-radius: 11px;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .kv-k {
    font-size: 11px;
    color: var(--text-muted);
  }

  .kv-v {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text-primary);
    margin-top: 2px;
    word-break: break-all;
  }

  .notice {
    padding: 12px 14px;
    border-radius: 10px;
    background: var(--layer-1);
    border: 1px solid var(--border-strong);
    font-size: 12px;
    color: var(--text-secondary);
    line-height: 1.5;
  }

  .notice.warn {
    border-color: rgba(252, 211, 77, 0.3);
    color: #fde68a;
  }

  .notice.error {
    background: var(--danger-bg);
    border-color: rgba(252, 165, 165, 0.38);
    color: var(--danger);
  }

  .radio-group {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .mode-card {
    width: 100%;
    text-align: left;
    background: var(--layer-1);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 16px 18px;
    color: var(--text-primary);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: border-color 140ms ease, background-color 140ms ease;
  }

  .mode-card:hover {
    border-color: var(--border-strong);
    background: var(--layer-2);
  }

  .mode-card[aria-checked="true"] {
    background: var(--layer-2);
    border-color: var(--text-primary);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  }

  .mode-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .mode-title-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .radio-circle {
    width: 16px;
    height: 16px;
    border-radius: 999px;
    border: 1.5px solid var(--border-strong);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .mode-card[aria-checked="true"] .radio-circle {
    border-color: var(--text-primary);
  }

  .radio-inner {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--text-primary);
    opacity: 0;
    transition: opacity 120ms ease;
  }

  .mode-card[aria-checked="true"] .radio-inner {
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
    color: var(--text-secondary);
    font-variant-numeric: tabular-nums;
  }

  .mode-desc {
    font-size: 12.5px;
    color: var(--text-secondary);
    padding-left: 26px;
    line-height: 1.55;
  }

  .mode-bins {
    padding-left: 26px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-muted);
  }

  .mode-bin {
    padding: 3px 8px;
    border-radius: 6px;
    background: var(--panel);
    border: 1px solid var(--border);
    color: var(--text-secondary);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field-label {
    font-size: 12px;
    font-weight: 500;
    color: var(--text-secondary);
  }

  .path-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .path-input {
    flex: 1;
    min-width: 0;
    height: 40px;
    padding: 0 12px;
    border-radius: 9px;
    background: var(--layer-1);
    border: 1px solid var(--border);
    color: var(--text-primary);
    font-family: var(--font-mono);
    font-size: 12px;
    user-select: text;
    transition: border-color 140ms ease;
  }

  .path-input:focus {
    outline: none;
    border-color: var(--text-primary);
  }

  .space-note {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .checks {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .check-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 9px 12px;
    border-radius: 9px;
    background: var(--layer-1);
    border: 1px solid transparent;
    cursor: pointer;
    transition: background-color 120ms ease, border-color 120ms ease;
  }

  .check-row:hover:not(.disabled) {
    background: var(--layer-2);
    border-color: var(--border);
  }

  .check-row.disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }

  .check-row input[type="checkbox"] {
    width: 16px;
    height: 16px;
    margin-top: 1px;
    accent-color: var(--text-primary);
    cursor: inherit;
    flex-shrink: 0;
  }

  .check-copy {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .check-title {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--text-primary);
  }

  .check-sub {
    font-size: 11.5px;
    color: var(--text-muted);
  }

  .progress-wrap {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .progress-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  .progress-status {
    font-size: 12.5px;
    color: var(--text-secondary);
  }

  .progress-pct {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    font-variant-numeric: tabular-nums;
  }

  .track {
    width: 100%;
    height: 7px;
    border-radius: 999px;
    background: var(--layer-2);
    overflow: hidden;
  }

  .fill {
    height: 100%;
    width: 0%;
    border-radius: 999px;
    background: var(--text-primary);
    transition: width 200ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .task-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .task-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 12px;
    border-radius: 9px;
    background: var(--layer-1);
    color: var(--text-muted);
    font-size: 12.5px;
  }

  .task-row.active {
    color: var(--text-primary);
    background: var(--layer-2);
  }

  .task-row.done {
    color: var(--text-secondary);
  }

  .task-badge {
    font-family: var(--font-mono);
    font-size: 11px;
  }

  .task-row.done .task-badge {
    color: var(--ok);
  }

  .hash-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .hash-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px;
    border-radius: 8px;
    background: var(--layer-1);
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-secondary);
  }

  .hash-val {
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sheet-footer {
    padding-top: 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
  }

  .footer-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .footer-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .btn {
    min-height: 40px;
    padding: 0 16px;
    border-radius: 9px;
    font-family: var(--font-ui);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--text-primary);
    color: var(--shell);
    border: 1px solid var(--text-primary);
  }

  .btn-primary:hover:not(:disabled) {
    background: #ffffff;
  }

  .btn-secondary {
    background: var(--layer-1);
    color: var(--text-primary);
    border: 1px solid var(--border);
  }

  .btn-secondary:hover:not(:disabled) {
    background: var(--layer-2);
    border-color: var(--border-strong);
  }

  .btn-danger {
    background: var(--danger-bg);
    color: var(--danger);
    border: 1px solid rgba(252, 165, 165, 0.35);
  }

  .btn-danger:hover:not(:disabled) {
    background: rgba(153, 27, 27, 0.45);
  }

  :where(button, input):focus-visible {
    outline: 2px solid rgba(241, 243, 245, 0.55);
    outline-offset: 2px;
  }
</style>
</head>
<body>
<div class="app">
  <header class="titlebar">
    <div class="title-drag" id="drag-region">
      <img class="brand-mark" src="/chrono-icon.svg" alt="" />
      <span class="brand-title">Chrono</span>
      <span class="brand-version" id="hdr-version">3.0.0</span>
    </div>
    <div class="win-controls">
      <button type="button" class="win-btn" id="btn-min" aria-label="Riduci a icona">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2.5 6H9.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
        </svg>
      </button>
      <button type="button" class="win-btn close" id="btn-close" aria-label="Chiudi">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M3 3L9 9M9 3L3 9" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
        </svg>
      </button>
    </div>
  </header>

  <div class="workspace">
    <aside class="rail" aria-label="Fasi installazione">
      <div class="steps" id="rail-steps"></div>
      <div class="rail-meta">
        <div class="meta-row">
          <span class="meta-k">Sistema rilevato</span>
          <span class="meta-v" id="meta-os">Windows x64</span>
        </div>
        <div class="meta-row">
          <span class="meta-k">Spazio disponibile</span>
          <span class="meta-v" id="meta-space">-</span>
        </div>
      </div>
    </aside>

    <main class="sheet">
      <div class="sheet-body" id="sheet-body"></div>
      <footer class="sheet-footer" id="sheet-footer"></footer>
    </main>
  </div>
</div>

<script>
(function () {
  const INSTALL_STEPS = [
    "Panoramica",
    "Componenti",
    "Percorso e servizi",
    "Installazione",
    "Avvio"
  ];

  const UNINSTALL_STEPS = [
    "Conferma",
    "Rimozione",
    "Completato"
  ];

  const INSTALL_TASK_LABELS = [
    "Arresto processi attivi",
    "Estrazione binari selezionati",
    "Verifica integrita SHA256",
    "Inizializzazione configurazione locale",
    "Registrazione Windows e collegamenti"
  ];

  const UNINSTALL_TASK_LABELS = [
    "Arresto processi attivi",
    "Rimozione collegamenti",
    "Pulizia registro Windows",
    "Rimozione file applicazione"
  ];

  const state = {
    boot: null,
    flow: "install",
    step: 1,
    mode: "full",
    installDir: "",
    freeSpaceBytes: 0,
    desktopShortcut: true,
    startMenuShortcut: true,
    autostartDashboard: false,
    autostartConnector: true,
    offlineDefault: true,
    launchDashboard: true,
    launchConnector: true,
    purgeData: false,
    busy: false,
    progress: null,
    error: null,
    installedFiles: []
  };

  function postIpc(payload) {
    if (window.ipc && typeof window.ipc.postMessage === "function") {
      window.ipc.postMessage(JSON.stringify(payload));
    }
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "0 MB";
    if (bytes >= 1024 * 1024 * 1024) {
      return (bytes / (1024 * 1024 * 1024)).toFixed(1) + " GB";
    }
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function requiredBytes() {
    if (!state.boot) return 0;
    const dash = state.boot.desktopSizeRaw || 0;
    const conn = state.mode === "full" ? (state.boot.connectorSizeRaw || 0) : 0;
    return dash + conn;
  }

  function renderRail() {
    const rail = document.getElementById("rail-steps");
    const list = state.flow === "uninstall" ? UNINSTALL_STEPS : INSTALL_STEPS;
    rail.innerHTML = list
      .map((label, idx) => {
        const num = idx + 1;
        const isDone = state.step > num || (state.flow === "install" && state.step === 5 && state.installedFiles.length > 0 && num < 5);
        const isActive = state.step === num;
        const cls = isActive ? "step-item active" : isDone ? "step-item done" : "step-item";
        const mark = isDone ? "OK" : String(num);
        return '<div class="' + cls + '"><span class="step-dot">' + mark + '</span><span>' + escapeHtml(label) + '</span></div>';
      })
      .join("");

    if (state.boot) {
      document.getElementById("hdr-version").textContent = state.boot.version || "3.0.0";
      document.getElementById("meta-os").textContent = state.boot.osLabel || "Windows x64";
      document.getElementById("meta-space").textContent = state.freeSpaceBytes > 0 ? formatBytes(state.freeSpaceBytes) : "-";
    }
  }

  function renderInstallStep1() {
    const ex = state.boot && state.boot.existing;
    const heading = ex
      ? "Chrono " + escapeHtml(ex.version) + " gia installato"
      : "Installa Chrono " + escapeHtml((state.boot && state.boot.version) || "3.0.0");
    const lead = ex
      ? "Puoi aggiornare o modificare i componenti installati oppure rimuovere Chrono dal sistema."
      : "Configura l'installazione locale di Chrono con client desktop SQLite e servizio locale opzionale.";

    let existingCard = "";
    if (ex) {
      const modeLabel = ex.mode === "full"
        ? "Installazione completa (Dashboard + Connector)"
        : "Installazione parziale (solo Dashboard)";
      existingCard =
        '<div class="info-block">' +
          '<div class="info-grid">' +
            '<div><div class="kv-k">Versione installata</div><div class="kv-v">' + escapeHtml(ex.version) + '</div></div>' +
            '<div><div class="kv-k">Modalita attuale</div><div class="kv-v">' + escapeHtml(modeLabel) + '</div></div>' +
          '</div>' +
          '<div><div class="kv-k">Percorso attuale</div><div class="kv-v">' + escapeHtml(ex.installLocation) + '</div></div>' +
        '</div>';
    } else {
      const fullSize = formatBytes(((state.boot && state.boot.desktopSizeRaw) || 0) + ((state.boot && state.boot.connectorSizeRaw) || 0));
      const dashSize = formatBytes((state.boot && state.boot.desktopSizeRaw) || 0);
      existingCard =
        '<div class="info-block">' +
          '<div class="info-grid">' +
            '<div><div class="kv-k">Pacchetto completo</div><div class="kv-v">' + fullSize + ' (Dashboard + Connector)</div></div>' +
            '<div><div class="kv-k">Pacchetto parziale</div><div class="kv-v">' + dashSize + ' (solo Dashboard)</div></div>' +
          '</div>' +
          '<div><div class="kv-k">Cartella predefinita</div><div class="kv-v">' + escapeHtml(state.installDir) + '</div></div>' +
        '</div>';
    }

    const previewWarn = state.boot && !state.boot.hasPayload
      ? '<div class="notice warn">Modalita anteprima: questo eseguibile non contiene i binari compressi. Genera il bundle finale con npm run build:bundle.</div>'
      : "";

    return (
      '<div class="step-view">' +
        '<div><h1>' + heading + '</h1><p class="lead">' + lead + '</p></div>' +
        existingCard +
        previewWarn +
      '</div>'
    );
  }

  function renderInstallStep2() {
    const dashBytes = (state.boot && state.boot.desktopSizeRaw) || 0;
    const connBytes = (state.boot && state.boot.connectorSizeRaw) || 0;
    const totalFull = formatBytes(dashBytes + connBytes);
    const totalDash = formatBytes(dashBytes);
    const ex = state.boot && state.boot.existing;
    const downgradeNote = ex && ex.mode === "full" && state.mode === "dashboard_only"
      ? '<div class="notice">Passando a solo Dashboard, chrono-connector.exe e il relativo avvio automatico saranno rimossi in modo pulito.</div>'
      : "";

    return (
      '<div class="step-view">' +
        '<div><h1>Installazione personalizzata</h1><p class="lead">Scegli se installare entrambi i componenti oppure il solo client desktop.</p></div>' +
        '<div class="radio-group" role="radiogroup" aria-label="Tipo di installazione">' +
          '<button type="button" class="mode-card" role="radio" data-mode="full" aria-checked="' + (state.mode === "full") + '">' +
            '<div class="mode-head">' +
              '<span class="mode-title-wrap"><span class="radio-circle"><span class="radio-inner"></span></span><span class="mode-title">Installazione completa (Dashboard + Connector Locale)</span></span>' +
              '<span class="mode-size">' + totalFull + '</span>' +
            '</div>' +
            '<p class="mode-desc">Installa la Dashboard Tauri 2 con SQLite offline e il demone tray Rust su 127.0.0.1:4789 per coda locale, WebP e sync agenti.</p>' +
            '<div class="mode-bins"><span class="mode-bin">chrono_desktop.exe (' + formatBytes(dashBytes) + ')</span><span class="mode-bin">chrono-connector.exe (' + formatBytes(connBytes) + ')</span></div>' +
          '</button>' +
          '<button type="button" class="mode-card" role="radio" data-mode="dashboard_only" aria-checked="' + (state.mode === "dashboard_only") + '">' +
            '<div class="mode-head">' +
              '<span class="mode-title-wrap"><span class="radio-circle"><span class="radio-inner"></span></span><span class="mode-title">Installazione parziale (solo Dashboard)</span></span>' +
              '<span class="mode-size">' + totalDash + '</span>' +
            '</div>' +
            '<p class="mode-desc">Installa esclusivamente chrono_desktop.exe con SQLite locale o workspace cloud, senza servizi locali in background.</p>' +
            '<div class="mode-bins"><span class="mode-bin">chrono_desktop.exe (' + formatBytes(dashBytes) + ')</span></div>' +
          '</button>' +
        '</div>' +
        downgradeNote +
      '</div>'
    );
  }

  function renderInstallStep3() {
    const connDisabled = state.mode !== "full";
    const req = formatBytes(requiredBytes());
    const avail = state.freeSpaceBytes > 0 ? formatBytes(state.freeSpaceBytes) : "-";
    return (
      '<div class="step-view">' +
        '<div><h1>Destinazione e servizi</h1><p class="lead">Configura la cartella di installazione e le opzioni di avvio su Windows.</p></div>' +
        '<div class="field">' +
          '<label class="field-label" for="input-install-dir">Cartella di destinazione</label>' +
          '<div class="path-row">' +
            '<input id="input-install-dir" class="path-input" type="text" value="' + escapeHtml(state.installDir) + '" />' +
            '<button type="button" class="btn btn-secondary" id="btn-browse">Sfoglia</button>' +
          '</div>' +
          '<div class="space-note">Spazio richiesto: ' + req + ' | Disponibile: ' + avail + '</div>' +
        '</div>' +
        '<div class="checks">' +
          '<label class="check-row"><input type="checkbox" id="chk-desktop" ' + (state.desktopShortcut ? "checked" : "") + ' /><span class="check-copy"><span class="check-title">Crea collegamento sul Desktop</span><span class="check-sub">Aggiunge Chrono.lnk sul Desktop dell\'utente corrente</span></span></label>' +
          '<label class="check-row"><input type="checkbox" id="chk-startmenu" ' + (state.startMenuShortcut ? "checked" : "") + ' /><span class="check-copy"><span class="check-title">Aggiungi al Menu Start</span><span class="check-sub">Crea i collegamenti per Chrono, Connector se incluso e Disinstalla</span></span></label>' +
          '<label class="check-row"><input type="checkbox" id="chk-auto-dash" ' + (state.autostartDashboard ? "checked" : "") + ' /><span class="check-copy"><span class="check-title">Avvia Dashboard con Windows</span><span class="check-sub">Apre la Dashboard ridotta nella tray all\'accesso</span></span></label>' +
          '<label class="check-row ' + (connDisabled ? "disabled" : "") + '"><input type="checkbox" id="chk-auto-conn" ' + (!connDisabled && state.autostartConnector ? "checked" : "") + ' ' + (connDisabled ? "disabled" : "") + ' /><span class="check-copy"><span class="check-title">Avvia Connector Locale all\'accesso</span><span class="check-sub">Disponibile solo con Installazione completa</span></span></label>' +
          '<label class="check-row"><input type="checkbox" id="chk-offline" ' + (state.offlineDefault ? "checked" : "") + ' /><span class="check-copy"><span class="check-title">Avvio predefinito in Modalita Locale Offline</span><span class="check-sub">Imposta la modalita SQLite locale iniziale senza bloccare il cloud</span></span></label>' +
        '</div>' +
      '</div>'
    );
  }

  function renderInstallStep4() {
    const p = state.progress;
    const pct = p ? p.percent : 4;
    const detail = state.error ? state.error : (p ? p.detail : "Avvio procedura di installazione...");
    const currentStep = p ? p.stepIndex : 1;

    const tasksHtml = INSTALL_TASK_LABELS.map((label, idx) => {
      const n = idx + 1;
      const done = !state.error && ((p && p.done) || currentStep > n);
      const active = !state.error && !(p && p.done) && currentStep === n;
      const cls = active ? "task-row active" : done ? "task-row done" : "task-row";
      const badge = done ? "Completato" : active ? "In corso" : "In attesa";
      return '<div class="' + cls + '"><span>' + escapeHtml(label) + '</span><span class="task-badge">' + badge + '</span></div>';
    }).join("");

    const errBlock = state.error ? '<div class="notice error">' + escapeHtml(state.error) + '</div>' : "";

    return (
      '<div class="step-view">' +
        '<div><h1>Installazione in corso</h1><p class="lead">Estrazione dei file e registrazione dei collegamenti su Windows.</p></div>' +
        '<div class="progress-wrap">' +
          '<div class="progress-top"><span class="progress-status">' + escapeHtml(detail) + '</span><span class="progress-pct">' + pct + '%</span></div>' +
          '<div class="track"><div class="fill" style="width:' + pct + '%"></div></div>' +
        '</div>' +
        '<div class="task-list">' + tasksHtml + '</div>' +
        errBlock +
      '</div>'
    );
  }

  function renderInstallStep5() {
    const isFull = state.mode === "full";
    const filesHtml = state.installedFiles
      .map((f) =>
        '<div class="hash-row"><span>' + escapeHtml(f.fileName) + ' (' + formatBytes(f.sizeBytes) + ')</span><span class="hash-val">SHA256 ' + escapeHtml(f.sha256.slice(0, 16)) + '...</span></div>'
      )
      .join("");

    return (
      '<div class="step-view">' +
        '<div><h1>Installazione completata</h1><p class="lead">Chrono e pronto in ' + escapeHtml(state.installDir) + '.</p></div>' +
        '<div class="hash-list">' + filesHtml + '</div>' +
        '<div class="checks">' +
          '<label class="check-row"><input type="checkbox" id="chk-launch-dash" ' + (state.launchDashboard ? "checked" : "") + ' /><span class="check-copy"><span class="check-title">Avvia Chrono Dashboard</span><span class="check-sub">Apre l\'applicazione desktop</span></span></label>' +
          (isFull
            ? '<label class="check-row"><input type="checkbox" id="chk-launch-conn" ' + (state.launchConnector ? "checked" : "") + ' /><span class="check-copy"><span class="check-title">Avvia Chrono Connector Locale</span><span class="check-sub">Avvia il servizio tray su 127.0.0.1:4789</span></span></label>'
            : '') +
        '</div>' +
      '</div>'
    );
  }

  function renderUninstallStep1() {
    const ex = state.boot && state.boot.existing;
    const loc = ex ? ex.installLocation : state.installDir;
    const ver = ex ? ex.version : ((state.boot && state.boot.version) || "3.0.0");
    return (
      '<div class="step-view">' +
        '<div><h1>Disinstalla Chrono</h1><p class="lead">Rimuove i binari, i collegamenti e le voci dal registro di Windows.</p></div>' +
        '<div class="info-block">' +
          '<div class="info-grid">' +
            '<div><div class="kv-k">Versione</div><div class="kv-v">' + escapeHtml(ver) + '</div></div>' +
            '<div><div class="kv-k">Cartella installazione</div><div class="kv-v">' + escapeHtml(loc) + '</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="checks">' +
          '<label class="check-row"><input type="checkbox" id="chk-purge-data" ' + (state.purgeData ? "checked" : "") + ' /><span class="check-copy"><span class="check-title">Rimuovi anche dati SQLite locali e configurazione</span><span class="check-sub">Lascia deselezionato per conservare workspace locali e chiavi in .gemini/config</span></span></label>' +
        '</div>' +
      '</div>'
    );
  }

  function renderUninstallStep2() {
    const p = state.progress;
    const pct = p ? p.percent : 10;
    const detail = state.error ? state.error : (p ? p.detail : "Rimozione in corso...");
    const currentStep = p ? p.stepIndex : 1;

    const tasksHtml = UNINSTALL_TASK_LABELS.map((label, idx) => {
      const n = idx + 1;
      const done = !state.error && ((p && p.done) || currentStep > n);
      const active = !state.error && !(p && p.done) && currentStep === n;
      const cls = active ? "task-row active" : done ? "task-row done" : "task-row";
      const badge = done ? "Completato" : active ? "In corso" : "In attesa";
      return '<div class="' + cls + '"><span>' + escapeHtml(label) + '</span><span class="task-badge">' + badge + '</span></div>';
    }).join("");

    const errBlock = state.error ? '<div class="notice error">' + escapeHtml(state.error) + '</div>' : "";
    return (
      '<div class="step-view">' +
        '<div><h1>Rimozione in corso</h1><p class="lead">Pulizia dei processi, collegamenti e file locali.</p></div>' +
        '<div class="progress-wrap">' +
          '<div class="progress-top"><span class="progress-status">' + escapeHtml(detail) + '</span><span class="progress-pct">' + pct + '%</span></div>' +
          '<div class="track"><div class="fill" style="width:' + pct + '%"></div></div>' +
        '</div>' +
        '<div class="task-list">' + tasksHtml + '</div>' +
        errBlock +
      '</div>'
    );
  }

  function renderUninstallStep3() {
    return (
      '<div class="step-view">' +
        '<div><h1>Chrono e stato rimosso</h1><p class="lead">Tutti i componenti applicativi e le voci di sistema sono stati eliminati.</p></div>' +
        '<div class="info-block"><div class="kv-k">Dati utente</div><div class="kv-v">' +
          (state.purgeData ? "Dati locali e configurazione rimossi." : "Database SQLite locale e configurazione conservati.") +
        '</div></div>' +
      '</div>'
    );
  }

  function renderFooter() {
    const footer = document.getElementById("sheet-footer");
    if (!state.boot) {
      footer.innerHTML = "";
      return;
    }

    if (state.flow === "uninstall") {
      if (state.step === 1) {
        const backBtn = state.boot.operation !== "uninstall"
          ? '<button type="button" class="btn btn-secondary" id="btn-back-to-install">Indietro</button>'
          : '<button type="button" class="btn btn-secondary" id="btn-cancel">Annulla</button>';
        footer.innerHTML =
          '<div class="footer-left">' + backBtn + '</div>' +
          '<div class="footer-right"><button type="button" class="btn btn-danger" id="btn-run-uninstall">Disinstalla</button></div>';
      } else if (state.step === 2) {
        footer.innerHTML =
          '<div class="footer-left"></div>' +
          '<div class="footer-right">' +
            (state.error ? '<button type="button" class="btn btn-secondary" id="btn-retry-uninstall">Riprova</button>' : '<button type="button" class="btn btn-secondary" disabled>Rimozione in corso...</button>') +
          '</div>';
      } else {
        footer.innerHTML =
          '<div class="footer-left"></div>' +
          '<div class="footer-right"><button type="button" class="btn btn-primary" id="btn-close-uninstall">Chiudi</button></div>';
      }
      return;
    }

    if (state.step === 1) {
      const ex = state.boot.existing;
      const left = ex
        ? '<button type="button" class="btn btn-danger" id="btn-switch-uninstall">Disinstalla</button>'
        : "";
      const nextLbl = ex ? "Modifica o aggiorna" : "Configura installazione";
      footer.innerHTML =
        '<div class="footer-left">' + left + '</div>' +
        '<div class="footer-right"><button type="button" class="btn btn-primary" id="btn-next">' + nextLbl + '</button></div>';
    } else if (state.step === 2) {
      footer.innerHTML =
        '<div class="footer-left"><button type="button" class="btn btn-secondary" id="btn-prev">Indietro</button></div>' +
        '<div class="footer-right"><button type="button" class="btn btn-primary" id="btn-next">Avanti</button></div>';
    } else if (state.step === 3) {
      const canInstall = state.boot.hasPayload && state.installDir.trim().length > 0;
      footer.innerHTML =
        '<div class="footer-left"><button type="button" class="btn btn-secondary" id="btn-prev">Indietro</button></div>' +
        '<div class="footer-right"><button type="button" class="btn btn-primary" id="btn-install" ' + (canInstall ? "" : "disabled") + '>Installa ora</button></div>';
    } else if (state.step === 4) {
      footer.innerHTML =
        '<div class="footer-left">' + (state.error ? '<button type="button" class="btn btn-secondary" id="btn-prev">Indietro</button>' : '') + '</div>' +
        '<div class="footer-right">' + (state.error ? '<button type="button" class="btn btn-primary" id="btn-retry">Riprova</button>' : '<button type="button" class="btn btn-secondary" disabled>Installazione in corso...</button>') + '</div>';
    } else {
      const willLaunch = state.launchDashboard || (state.mode === "full" && state.launchConnector);
      footer.innerHTML =
        '<div class="footer-left"></div>' +
        '<div class="footer-right"><button type="button" class="btn btn-primary" id="btn-finish">' + (willLaunch ? "Avvia e chiudi" : "Chiudi") + '</button></div>';
    }
  }

  function bindDynamicEvents() {
    document.querySelectorAll(".mode-card").forEach((card) => {
      card.addEventListener("click", () => {
        const nextMode = card.getAttribute("data-mode");
        if (nextMode === "full" || nextMode === "dashboard_only") {
          state.mode = nextMode;
          if (nextMode === "dashboard_only") {
            state.autostartConnector = false;
            state.launchConnector = false;
          } else {
            state.autostartConnector = true;
            state.launchConnector = true;
          }
          render();
        }
      });
    });

    const dirInput = document.getElementById("input-install-dir");
    if (dirInput) {
      dirInput.addEventListener("input", (e) => {
        state.installDir = e.target.value;
      });
      dirInput.addEventListener("blur", () => {
        postIpc({ type: "check_space", path: state.installDir });
      });
    }

    const browseBtn = document.getElementById("btn-browse");
    if (browseBtn) {
      browseBtn.addEventListener("click", () => {
        postIpc({ type: "pick_folder", currentPath: state.installDir });
      });
    }

    const bindCheck = (id, key) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("change", (e) => {
          state[key] = Boolean(e.target.checked);
          if (state.step === 5) renderFooter();
        });
      }
    };
    bindCheck("chk-desktop", "desktopShortcut");
    bindCheck("chk-startmenu", "startMenuShortcut");
    bindCheck("chk-auto-dash", "autostartDashboard");
    bindCheck("chk-auto-conn", "autostartConnector");
    bindCheck("chk-offline", "offlineDefault");
    bindCheck("chk-launch-dash", "launchDashboard");
    bindCheck("chk-launch-conn", "launchConnector");
    bindCheck("chk-purge-data", "purgeData");

    const onClick = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", fn);
    };

    onClick("btn-next", () => {
      state.step += 1;
      render();
    });
    onClick("btn-prev", () => {
      state.error = null;
      state.step = Math.max(1, state.step - 1);
      render();
    });
    onClick("btn-switch-uninstall", () => {
      state.flow = "uninstall";
      state.step = 1;
      state.error = null;
      render();
    });
    onClick("btn-back-to-install", () => {
      state.flow = "install";
      state.step = 1;
      state.error = null;
      render();
    });
    onClick("btn-cancel", () => postIpc({ type: "close" }));

    const triggerInstall = () => {
      state.busy = true;
      state.error = null;
      state.progress = null;
      state.step = 4;
      render();
      postIpc({
        type: "start_install",
        config: {
          mode: state.mode,
          installDir: state.installDir,
          desktopShortcut: state.desktopShortcut,
          startMenuShortcut: state.startMenuShortcut,
          autostartDashboard: state.autostartDashboard,
          autostartConnector: state.mode === "full" && state.autostartConnector,
          offlineDefault: state.offlineDefault,
          launchDashboard: state.launchDashboard,
          launchConnector: state.mode === "full" && state.launchConnector
        }
      });
    };

    onClick("btn-install", triggerInstall);
    onClick("btn-retry", triggerInstall);

    onClick("btn-finish", () => {
      postIpc({
        type: "finish_launch",
        installDir: state.installDir,
        mode: state.mode,
        launchDashboard: state.launchDashboard,
        launchConnector: state.mode === "full" && state.launchConnector
      });
    });

    const triggerUninstall = () => {
      state.busy = true;
      state.error = null;
      state.progress = null;
      state.step = 2;
      render();
      postIpc({
        type: "start_uninstall",
        config: { purgeData: state.purgeData }
      });
    };

    onClick("btn-run-uninstall", triggerUninstall);
    onClick("btn-retry-uninstall", triggerUninstall);
    onClick("btn-close-uninstall", () => {
      postIpc({ type: "finish_uninstall_close" });
    });
  }

  function render() {
    renderRail();
    const body = document.getElementById("sheet-body");
    if (!state.boot) {
      body.innerHTML = "";
      renderFooter();
      return;
    }

    if (state.flow === "uninstall") {
      if (state.step === 1) body.innerHTML = renderUninstallStep1();
      else if (state.step === 2) body.innerHTML = renderUninstallStep2();
      else body.innerHTML = renderUninstallStep3();
    } else {
      if (state.step === 1) body.innerHTML = renderInstallStep1();
      else if (state.step === 2) body.innerHTML = renderInstallStep2();
      else if (state.step === 3) body.innerHTML = renderInstallStep3();
      else if (state.step === 4) body.innerHTML = renderInstallStep4();
      else body.innerHTML = renderInstallStep5();
    }

    renderFooter();
    bindDynamicEvents();
  }

  window.__chronoInit = function (boot) {
    state.boot = boot;
    state.installDir = boot.defaultInstallDir || "";
    state.freeSpaceBytes = boot.freeSpaceBytes || 0;
    if (boot.existing) {
      state.mode = boot.existing.mode === "dashboard_only" ? "dashboard_only" : "full";
      state.desktopShortcut = Boolean(boot.existing.desktopShortcut);
      state.startMenuShortcut = Boolean(boot.existing.startMenuShortcut);
      state.autostartDashboard = Boolean(boot.existing.autostartDashboard);
      state.autostartConnector = state.mode === "full" && Boolean(boot.existing.autostartConnector);
      state.offlineDefault = Boolean(boot.existing.offlineDefault);
    }
    if (boot.operation === "uninstall") {
      state.flow = "uninstall";
      state.step = 1;
    } else if (boot.operation === "modify") {
      state.flow = "install";
      state.step = 2;
    } else {
      state.flow = "install";
      state.step = 1;
    }
    render();
  };

  window.__chronoFolderPicked = function (folderPath, freeBytes) {
    if (folderPath) {
      state.installDir = folderPath;
    }
    if (typeof freeBytes === "number") {
      state.freeSpaceBytes = freeBytes;
    }
    render();
  };

  window.__chronoSpaceChecked = function (freeBytes) {
    if (typeof freeBytes === "number") {
      state.freeSpaceBytes = freeBytes;
      renderRail();
      const note = document.querySelector(".space-note");
      if (note) {
        note.textContent = "Spazio richiesto: " + formatBytes(requiredBytes()) + " | Disponibile: " + (freeBytes > 0 ? formatBytes(freeBytes) : "-");
      }
    }
  };

  window.__chronoProgress = function (ev) {
    state.progress = ev;
    if (ev.error) {
      state.busy = false;
      state.error = ev.error;
      render();
      return;
    }
    if (ev.done) {
      state.busy = false;
      if (ev.kind === "install") {
        state.installedFiles = ev.installedFiles || [];
        state.step = 5;
      } else if (ev.kind === "uninstall") {
        state.step = 3;
      }
    }
    render();
  };

  document.getElementById("drag-region").addEventListener("mousedown", (e) => {
    if (e.button === 0) {
      postIpc({ type: "drag_window" });
    }
  });
  document.getElementById("btn-min").addEventListener("click", () => postIpc({ type: "minimize" }));
  document.getElementById("btn-close").addEventListener("click", () => postIpc({ type: "close" }));

  document.addEventListener("DOMContentLoaded", () => {
    postIpc({ type: "ready" });
  });
})();
</script>
</body>
</html>
"#
}
