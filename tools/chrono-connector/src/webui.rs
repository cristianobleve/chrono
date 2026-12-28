pub fn render_web_ui_html() -> &'static str {
    r####"<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Chrono Connector</title>
<style>
  :root {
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
    --rw-text-secondary: #9ea4b0;
    --rw-text-muted: #6c727f;
    --rw-squircle-k: 1.65;
    --rw-font-sans: "Stack Sans Text", "Inter Display", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    --rw-font-display: "Stack Sans Headline", "Inter Display", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    --rw-font-mono: "DM Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    background: var(--rw-bg-shell);
    color: var(--rw-text-primary);
    font-family: var(--rw-font-sans);
    font-size: 13.5px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    font-feature-settings: "cv02", "cv03", "cv04", "cv11";
  }

  .rw-shell {
    min-height: 100vh;
    width: 100%;
    display: flex;
    background: var(--rw-bg-shell);
  }

  .rw-sidebar {
    width: 262px;
    flex-shrink: 0;
    display: none;
    flex-direction: column;
    justify-content: space-between;
    background: var(--rw-bg-shell);
    padding: 14px 10px 12px;
  }

  @media (min-width: 1024px) {
    .rw-shell {
      height: 100vh;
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
    background: rgba(0, 0, 0, 0.72);
  }

  .rw-sidebar-drawer-backdrop.open {
    display: flex;
  }

  .rw-sidebar-drawer {
    width: 276px;
    max-width: 85vw;
    height: 100%;
    background: var(--rw-bg-shell);
    border-right: 1px solid var(--rw-border);
    padding: 14px 10px 12px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .rw-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 10px 14px;
  }

  .rw-nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .rw-nav-btn {
    width: 100%;
    min-height: 40px;
    padding: 0 10px;
    border: 0;
    border-radius: 9px;
    corner-shape: squircle;
    background: transparent;
    color: #d4d8e0;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 500;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    cursor: pointer;
    text-align: left;
    transition: background-color 150ms ease, color 150ms ease;
  }

  .rw-nav-btn:hover {
    background: var(--rw-bg-hover);
    color: #ffffff;
  }

  .rw-nav-btn.active {
    background: #22252e;
    color: #ffffff;
  }

  .rw-nav-left {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .rw-nav-count {
    font-family: var(--rw-font-mono);
    font-size: 11.5px;
    color: var(--rw-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  .rw-sidebar-footer {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 4px 4px 0;
  }

  .rw-status-card {
    padding: 10px 12px;
    border-radius: 12px;
    corner-shape: squircle;
    background: var(--rw-bg-layer-1);
    border: 1px solid var(--rw-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 8px;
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
    background: #9ea4b0;
  }

  .rw-dot.online { background: #34d399; }
  .rw-dot.offline { background: #9ea4b0; }
  .rw-dot.paused { background: #fbbf24; }
  .rw-dot.error { background: #f87171; }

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
    color: var(--rw-text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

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

  .rw-header {
    min-height: 48px;
    padding: 8px 18px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
  }

  .rw-header-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .rw-menu-btn {
    min-width: 40px;
    min-height: 40px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: var(--rw-bg-layer-1);
    color: var(--rw-text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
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
    min-width: 0;
  }

  .rw-breadcrumb strong {
    color: var(--rw-text-primary);
    font-weight: 500;
  }

  .rw-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .rw-btn {
    min-height: 36px;
    padding: 0 12px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: var(--rw-bg-layer-2);
    color: #d4d8e0;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
  }

  .rw-btn:hover {
    background: var(--rw-bg-layer-3);
    border-color: var(--rw-border-strong);
    color: #ffffff;
  }

  .rw-btn.primary {
    background: #f1f3f5;
    border-color: #f1f3f5;
    color: #0c0d10;
    font-weight: 600;
  }

  .rw-btn.primary:hover {
    background: #ffffff;
    border-color: #ffffff;
  }

  .rw-btn.sm {
    min-height: 30px;
    padding: 0 10px;
    font-size: 12px;
  }

  .rw-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 8px 18px 40px;
  }

  @media (min-width: 768px) {
    .rw-scroll {
      padding: 8px 28px 48px;
    }
  }

  .rw-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
  .rw-scroll::-webkit-scrollbar-track { background: transparent; }
  .rw-scroll::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.12); border-radius: 9999px; }

  .rw-container {
    width: 100%;
    max-width: 1060px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .rw-title-block {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .rw-title-block h1 {
    margin: 0;
    font-family: var(--rw-font-display);
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.025em;
    color: var(--rw-text-primary);
  }

  .rw-title-block p {
    margin: 0;
    font-size: 12.5px;
    color: var(--rw-text-secondary);
    max-width: 68ch;
  }

  .rw-banner {
    padding: 12px 14px;
    border-radius: 12px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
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
    border-color: rgba(248, 113, 113, 0.35);
    background: rgba(127, 29, 29, 0.25);
    color: #fca5a5;
  }

  .rw-banner.offline {
    border-color: var(--rw-border-strong);
    background: var(--rw-bg-layer-1);
    color: var(--rw-text-primary);
  }

  .rw-stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 10px;
  }

  .rw-tray-stat {
    padding: 12px 14px;
    border-radius: 12px;
    corner-shape: squircle;
    corner-shape: superellipse(1.6);
    background: var(--rw-bg-layer-1);
    border: 1px solid var(--rw-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .rw-stat-k {
    font-size: 11.5px;
    color: var(--rw-text-muted);
  }

  .rw-stat-v {
    font-family: var(--rw-font-mono);
    font-size: 17px;
    font-weight: 500;
    color: var(--rw-text-primary);
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .rw-card {
    padding: 18px;
    border-radius: 14px;
    corner-shape: squircle;
    corner-shape: superellipse(var(--rw-squircle-k));
    background: var(--rw-bg-layer-2);
    border: 1px solid var(--rw-border);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .rw-card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .rw-card-title {
    font-family: var(--rw-font-display);
    font-size: 14px;
    font-weight: 600;
    color: var(--rw-text-primary);
    margin: 0;
  }

  .rw-rows {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .rw-row {
    padding: 10px 12px;
    border-radius: 10px;
    corner-shape: squircle;
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: background-color 140ms ease;
  }

  @media (min-width: 640px) {
    .rw-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
  }

  .rw-row:hover {
    background: rgba(255, 255, 255, 0.03);
  }

  .rw-row-label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .rw-row-name {
    font-size: 13px;
    font-weight: 500;
    color: var(--rw-text-primary);
  }

  .rw-row-hint {
    font-family: var(--rw-font-mono);
    font-size: 11px;
    color: var(--rw-text-muted);
  }

  input[type="text"],
  input[type="password"],
  input[type="number"],
  select {
    height: 36px;
    padding: 0 11px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--rw-border);
    background: #14151a;
    color: var(--rw-text-primary);
    font-family: var(--rw-font-mono);
    font-size: 12px;
    width: 100%;
    max-width: 100%;
  }

  @media (min-width: 640px) {
    input[type="text"],
    input[type="password"],
    input[type="number"],
    select {
      width: 260px;
    }
  }

  .rw-switch {
    position: relative;
    width: 38px;
    height: 22px;
    border-radius: 9999px;
    border: 0;
    padding: 2px;
    background: #2c303b;
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 150ms ease;
  }

  .rw-switch[aria-checked="true"] {
    background: #f1f3f5;
  }

  .rw-switch-thumb {
    width: 18px;
    height: 18px;
    border-radius: 9999px;
    background: #9ea4b0;
    transition: transform 150ms ease, background-color 150ms ease;
  }

  .rw-switch[aria-checked="true"] .rw-switch-thumb {
    transform: translateX(16px);
    background: #0c0d10;
  }

  .rw-logs {
    margin: 0;
    padding: 14px;
    border-radius: 10px;
    corner-shape: squircle;
    background: #090a0d;
    border: 1px solid var(--rw-border-subtle);
    font-family: var(--rw-font-mono);
    font-size: 11.5px;
    line-height: 1.55;
    color: var(--rw-text-secondary);
    max-height: 360px;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .rw-view { display: none; flex-direction: column; gap: 18px; }
  .rw-view.active { display: flex; }

  .rw-toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    padding: 10px 14px;
    border-radius: 10px;
    corner-shape: squircle;
    background: var(--rw-bg-layer-2);
    border: 1px solid var(--rw-border-strong);
    color: var(--rw-text-primary);
    font-size: 12.5px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 150ms ease;
    z-index: 60;
  }

  .rw-toast.show { opacity: 1; }

  :focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.55);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .rw-nav-btn,
    .rw-btn,
    .rw-row,
    .rw-switch,
    .rw-switch-thumb,
    .rw-toast {
      transition: none !important;
    }
  }
</style>
</head>
<body>
<div class="rw-shell">
  <aside class="rw-sidebar" aria-label="Menu laterale connettore">
    <div>
      <div class="rw-brand">
        <svg width="22" height="22" viewBox="0 0 50 50" fill="none" aria-hidden="true">
          <path d="M22.917 25.0003C22.917 25.5529 23.1365 26.0828 23.5272 26.4735C23.9179 26.8642 24.4478 27.0837 25.0003 27.0837C25.5529 27.0837 26.0828 26.8642 26.4735 26.4735C26.8642 26.0828 27.0837 25.5529 27.0837 25.0003C27.0837 24.4478 26.8642 23.9179 26.4735 23.5272C26.0828 23.1365 25.5529 22.917 25.0003 22.917C24.4478 22.917 23.9179 23.1365 23.5272 23.5272C23.1365 23.9179 22.917 24.4478 22.917 25.0003Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M17.634 32.3654C15.6805 30.4119 14.583 27.7623 14.583 24.9997C14.583 22.237 15.6805 19.5875 17.634 17.634C19.5875 15.6805 22.237 14.583 24.9997 14.583C27.7623 14.583 30.4119 15.6805 32.3654 17.634C34.3189 19.5875 35.4163 22.237 35.4163 24.9997C35.4163 27.7623 34.3189 30.4119 32.3654 32.3654C30.4119 34.3189 27.7623 35.4163 24.9997 35.4163C22.237 35.4163 19.5875 34.3189 17.634 32.3654Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M7.67726 32.1753C6.73498 29.9005 6.25 27.4623 6.25 25C6.25 22.5377 6.73498 20.0995 7.67726 17.8247C8.61953 15.5498 10.0006 13.4828 11.7417 11.7417C13.4828 10.0006 15.5498 8.61953 17.8247 7.67726C20.0995 6.73498 22.5377 6.25 25 6.25C27.4623 6.25 29.9005 6.73498 32.1753 7.67726C34.4502 8.61953 36.5172 10.0006 38.2583 11.7417C39.9993 13.4828 41.3805 15.5498 42.3227 17.8247C43.265 20.0995 43.75 22.5377 43.75 25C43.75 27.4623 43.265 29.9005 42.3227 32.1753C41.3805 34.4502 39.9993 36.5172 38.2583 38.2583C36.5172 39.9993 34.4502 41.3805 32.1753 42.3227C29.9005 43.265 27.4623 43.75 25 43.75C22.5377 43.75 20.0995 43.265 17.8247 42.3227C15.5498 41.3805 13.4828 39.9993 11.7417 38.2583C10.0006 36.5172 8.61953 34.4502 7.67726 32.1753Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <svg width="86" height="15" viewBox="0 0 542 92" fill="none" aria-label="Chrono">
          <path d="M496.562 91.776C469.682 91.776 451.25 72.704 451.25 45.824C451.25 18.944 469.682 0 496.562 0C523.442 0 541.746 18.944 541.746 45.824C541.746 72.704 523.442 91.776 496.562 91.776ZM496.562 79.616C515.122 79.616 528.946 65.28 528.946 45.824C528.946 26.496 515.122 12.16 496.562 12.16C477.874 12.16 464.05 26.496 464.05 45.824C464.05 65.28 477.874 79.616 496.562 79.616Z" fill="#f1f3f5"/>
          <path d="M363.561 90.7523V1.15234H396.585L414.377 79.2323H425.001V1.15234H437.161V90.7523H404.137L386.345 12.6723H375.721V90.7523H363.561Z" fill="#f1f3f5"/>
          <path d="M304.312 91.776C277.432 91.776 259 72.704 259 45.824C259 18.944 277.432 0 304.312 0C331.192 0 349.496 18.944 349.496 45.824C349.496 72.704 331.192 91.776 304.312 91.776ZM304.312 79.616C322.872 79.616 336.696 65.28 336.696 45.824C336.696 26.496 322.872 12.16 304.312 12.16C285.624 12.16 271.8 26.496 271.8 45.824C271.8 65.28 285.624 79.616 304.312 79.616Z" fill="#f1f3f5"/>
          <path d="M183.56 90.7523V1.15234H219.528C239.24 1.15234 250.632 12.8003 250.632 29.1843C250.632 40.5763 245.256 49.5363 235.528 54.0163L255.112 90.7523H241.544L223.368 56.7043C222.472 56.8323 221.576 56.8324 220.68 56.8324H195.72V90.7523H183.56ZM195.72 44.6723H220.68C232.2 44.6723 237.832 38.2723 237.832 29.1843C237.832 19.4563 231.816 12.6723 219.656 12.6723H195.72V44.6723Z" fill="#f1f3f5"/>
          <path d="M94.4351 90.7523V1.15234H106.595V36.2243H152.291V1.15234H164.451V90.7523H152.291V47.1043H106.595V90.7523H94.4351Z" fill="#f1f3f5"/>
          <path d="M44.032 91.776C18.304 91.776 0 72.704 0 45.824C0 18.944 18.304 0 44.032 0C59.776 0 72.704 7.04 80.384 18.816L71.04 28.16C65.792 18.304 56.064 12.16 44.032 12.16C25.728 12.16 12.8 26.112 12.8 45.824C12.8 65.664 25.728 79.616 44.032 79.616C56.192 79.616 66.048 73.344 71.168 63.232L80.384 72.832C72.832 84.608 59.904 91.776 44.032 91.776Z" fill="#f1f3f5"/>
        </svg>
      </div>
      <nav class="rw-nav" id="desktopNav">
        <button type="button" class="rw-nav-btn active" data-tab="overview" onclick="switchTab('overview')"><span class="rw-nav-left">Panoramica</span></button>
        <button type="button" class="rw-nav-btn" data-tab="network" onclick="switchTab('network')"><span class="rw-nav-left">Endpoint e Rete</span></button>
        <button type="button" class="rw-nav-btn" data-tab="queue" onclick="switchTab('queue')"><span class="rw-nav-left">Coda e Cache</span><span class="rw-nav-count" id="navQueueCount">0</span></button>
        <button type="button" class="rw-nav-btn" data-tab="media" onclick="switchTab('media')"><span class="rw-nav-left">Media e Sicurezza</span></button>
        <button type="button" class="rw-nav-btn" data-tab="logs" onclick="switchTab('logs')"><span class="rw-nav-left">Log</span></button>
      </nav>
    </div>

    <div class="rw-sidebar-footer">
      <div class="rw-status-card">
        <div class="rw-status-row">
          <span class="rw-dot offline" id="sbDot"></span>
          <span class="rw-status-label" id="sbStatusLabel">Verifica stato...</span>
        </div>
        <div class="rw-status-meta" id="sbAddrLabel">127.0.0.1:4789</div>
      </div>
    </div>
  </aside>

  <div class="rw-sidebar-drawer-backdrop" id="mobileDrawer" onclick="closeMobileNav()">
    <div class="rw-sidebar-drawer" onclick="event.stopPropagation()">
      <div>
        <div class="rw-brand">
          <strong style="font-family:var(--rw-font-display);font-size:15px;">Chrono Connector</strong>
        </div>
        <nav class="rw-nav" id="mobileNav">
          <button type="button" class="rw-nav-btn active" data-tab="overview" onclick="switchTab('overview'); closeMobileNav()"><span class="rw-nav-left">Panoramica</span></button>
          <button type="button" class="rw-nav-btn" data-tab="network" onclick="switchTab('network'); closeMobileNav()"><span class="rw-nav-left">Endpoint e Rete</span></button>
          <button type="button" class="rw-nav-btn" data-tab="queue" onclick="switchTab('queue'); closeMobileNav()"><span class="rw-nav-left">Coda e Cache</span></button>
          <button type="button" class="rw-nav-btn" data-tab="media" onclick="switchTab('media'); closeMobileNav()"><span class="rw-nav-left">Media e Sicurezza</span></button>
          <button type="button" class="rw-nav-btn" data-tab="logs" onclick="switchTab('logs'); closeMobileNav()"><span class="rw-nav-left">Log</span></button>
        </nav>
      </div>
      <div class="rw-sidebar-footer">
        <div class="rw-status-card">
          <div class="rw-status-row">
            <span class="rw-dot offline" id="sbDotMobile"></span>
            <span class="rw-status-label" id="sbStatusLabelMobile">Modalita locale</span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="rw-workbench-frame">
    <main class="rw-workbench-sheet">
      <header class="rw-header">
        <div class="rw-header-left">
          <button type="button" class="rw-menu-btn" aria-label="Apri navigazione" onclick="openMobileNav()">Menu</button>
          <div class="rw-breadcrumb">
            <span>Connector</span>
            <span>/</span>
            <strong id="crumbTitle">Panoramica</strong>
          </div>
        </div>
        <div class="rw-actions">
          <button type="button" class="rw-btn sm" onclick="postAction('/connector/flush', 'Coda sincronizzata')">Sincronizza coda</button>
          <button type="button" class="rw-btn sm" onclick="postAction('/connector/cache/clear', 'Cache svuotata')">Svuota cache</button>
          <button type="button" class="rw-btn sm" onclick="postAction('/connector/reload', 'Configurazione ricaricata')">Ricarica disco</button>
          <button type="button" class="rw-btn sm primary" onclick="saveSettings()">Salva impostazioni</button>
        </div>
      </header>

      <div class="rw-scroll">
        <div class="rw-container">
          <div id="offlineBanner" class="rw-banner offline">
            <span id="offlineBannerText">Modalita locale offline attiva. Gli eventi restano in coda sicura su disco fino alla connessione con Supabase.</span>
            <button type="button" class="rw-btn sm" id="offlineBannerAction" onclick="toggleQuickOffline()">Passa a Cloud</button>
          </div>

          <div id="errBanner" class="rw-banner error"></div>

          <!-- VIEW 1: PANORAMICA -->
          <section class="rw-view active" id="view-overview">
            <div class="rw-title-block">
              <h1>Connettore Locale Chrono</h1>
              <p>Gestione coda offline, cache locale, compressione WebP ed endpoint diretti Supabase su questa macchina.</p>
            </div>

            <div class="rw-stats-grid">
              <div class="rw-tray-stat"><span class="rw-stat-k">Modalita</span><span class="rw-stat-v" id="stMode">-</span></div>
              <div class="rw-tray-stat"><span class="rw-stat-k">Coda pendente</span><span class="rw-stat-v" id="stQueue">0</span></div>
              <div class="rw-tray-stat"><span class="rw-stat-k">Flush totali</span><span class="rw-stat-v" id="stFlushed">0</span></div>
              <div class="rw-tray-stat"><span class="rw-stat-k">Cache hit</span><span class="rw-stat-v" id="stCache">0</span></div>
              <div class="rw-tray-stat"><span class="rw-stat-k">Patch dedup</span><span class="rw-stat-v" id="stDedup">0</span></div>
              <div class="rw-tray-stat"><span class="rw-stat-k">Retry rete</span><span class="rw-stat-v" id="stRetry">0</span></div>
              <div class="rw-tray-stat"><span class="rw-stat-k">Richieste HTTP</span><span class="rw-stat-v" id="stReqs">0</span></div>
            </div>

            <div class="rw-card">
              <div class="rw-card-head">
                <h2 class="rw-card-title">Modalita operativa</h2>
              </div>
              <div class="rw-rows">
                <div class="rw-row">
                  <div class="rw-row-label">
                    <span class="rw-row-name">Modalita locale offline</span>
                    <span class="rw-row-hint">Disattiva ogni richiesta verso Supabase remoto e conserva gli eventi su disco</span>
                  </div>
                  <button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_localOfflineMode" onclick="toggleSwitch('localOfflineMode')"><span class="rw-switch-thumb"></span></button>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label">
                    <span class="rw-row-name">Pausa sincronizzazione coda</span>
                    <span class="rw-row-hint">Accumula gli eventi nella coda locale senza inviarli</span>
                  </div>
                  <button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_pauseSync" onclick="toggleSwitch('pauseSync')"><span class="rw-switch-thumb"></span></button>
                </div>
                <div class="rw-row">
                  <div class="rw-row-label">
                    <span class="rw-row-name">Solo connettore locale</span>
                    <span class="rw-row-hint">Evita traffico verso API web esterne per le operazioni CLI e agenti</span>
                  </div>
                  <button type="button" class="rw-switch" role="switch" aria-checked="true" id="sw_strictLocalOnly" onclick="toggleSwitch('strictLocalOnly')"><span class="rw-switch-thumb"></span></button>
                </div>
              </div>
            </div>
          </section>

          <!-- VIEW 2: ENDPOINT E RETE -->
          <section class="rw-view" id="view-network">
            <div class="rw-title-block">
              <h1>Endpoint e Rete</h1>
              <p>Configurazione indirizzo locale, URL dashboard e connessione diretta Supabase.</p>
            </div>
            <div class="rw-card">
              <div class="rw-rows">
                <div class="rw-row"><div class="rw-row-label"><label for="f_listenAddr" class="rw-row-name">Indirizzo ascolto locale</label><span class="rw-row-hint">listenAddr</span></div><input type="text" id="f_listenAddr" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_dashboardUrl" class="rw-row-name">Dashboard Web URL</label><span class="rw-row-hint">dashboardUrl</span></div><input type="text" id="f_dashboardUrl" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_publicMediaBaseUrl" class="rw-row-name">Media Base URL</label><span class="rw-row-hint">publicMediaBaseUrl</span></div><input type="text" id="f_publicMediaBaseUrl" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_supabaseUrl" class="rw-row-name">Supabase URL</label><span class="rw-row-hint">supabaseUrl (vuoto in modalita offline)</span></div><input type="text" id="f_supabaseUrl" placeholder="https://xxxx.supabase.co" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_supabaseRestPath" class="rw-row-name">REST Path</label><span class="rw-row-hint">supabaseRestPath</span></div><input type="text" id="f_supabaseRestPath" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_supabaseStoragePath" class="rw-row-name">Storage Path</label><span class="rw-row-hint">supabaseStoragePath</span></div><input type="text" id="f_supabaseStoragePath" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_supabaseBucket" class="rw-row-name">Bucket Storage</label><span class="rw-row-hint">supabaseBucket</span></div><input type="text" id="f_supabaseBucket" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_httpTimeoutSecs" class="rw-row-name">Timeout HTTP (s)</label><span class="rw-row-hint">httpTimeoutSecs</span></div><input type="number" id="f_httpTimeoutSecs" min="3" max="120" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_maxRetryAttempts" class="rw-row-name">Retry massimi</label><span class="rw-row-hint">maxRetryAttempts</span></div><input type="number" id="f_maxRetryAttempts" min="0" max="10" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_retryBackoffMs" class="rw-row-name">Backoff retry (ms)</label><span class="rw-row-hint">retryBackoffMs</span></div><input type="number" id="f_retryBackoffMs" min="200" max="30000" /></div>
              </div>
            </div>
          </section>

          <!-- VIEW 3: CODA E CACHE -->
          <section class="rw-view" id="view-queue">
            <div class="rw-title-block">
              <h1>Coda, Cache e Sistema</h1>
              <p>Parametri di esecuzione Windows, flush batch, persistenza coda offline e deduplica.</p>
            </div>
            <div class="rw-card">
              <div class="rw-rows">
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Avvio automatico Windows</span><span class="rw-row-hint">autostart</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_autostart" onclick="toggleSwitch('autostart')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_startupPriority" class="rw-row-name">Priorita processo</label><span class="rw-row-hint">startupPriority</span></div><select id="f_startupPriority"><option value="normal">normal</option><option value="above_normal">above_normal</option><option value="high">high</option></select></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Flush automatico coda</span><span class="rw-row-hint">autoFlushEnabled</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_autoFlushEnabled" onclick="toggleSwitch('autoFlushEnabled')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_flushIntervalSecs" class="rw-row-name">Intervallo flush (s)</label><span class="rw-row-hint">flushIntervalSecs</span></div><input type="number" id="f_flushIntervalSecs" min="2" max="3600" /></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Coda offline su disco</span><span class="rw-row-hint">offlineQueueEnabled</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_offlineQueueEnabled" onclick="toggleSwitch('offlineQueueEnabled')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_maxQueueSize" class="rw-row-name">Dimensione max coda</label><span class="rw-row-hint">maxQueueSize</span></div><input type="number" id="f_maxQueueSize" min="10" max="10000" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_batchFlushMaxSize" class="rw-row-name">Batch max per flush</label><span class="rw-row-hint">batchFlushMaxSize</span></div><input type="number" id="f_batchFlushMaxSize" min="1" max="200" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_coalesceActions" class="rw-row-name">Azioni coalescenti</label><span class="rw-row-hint">coalesceActions (CSV)</span></div><input type="text" id="f_coalesceActions" /></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Cache snapshot</span><span class="rw-row-hint">enableCache</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_enableCache" onclick="toggleSwitch('enableCache')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_cacheTtlSecs" class="rw-row-name">TTL cache (s)</label><span class="rw-row-hint">cacheTtlSecs</span></div><input type="number" id="f_cacheTtlSecs" min="2" max="3600" /></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Deduplica patch issue</span><span class="rw-row-hint">dedupIssuePatches</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_dedupIssuePatches" onclick="toggleSwitch('dedupIssuePatches')"><span class="rw-switch-thumb"></span></button></div>
              </div>
            </div>
          </section>

          <!-- VIEW 4: MEDIA E SICUREZZA -->
          <section class="rw-view" id="view-media">
            <div class="rw-title-block">
              <h1>Media, Sicurezza e Tray</h1>
              <p>Regole di accesso locale, ottimizzazione immagini WebP e comportamento icona di sistema.</p>
            </div>
            <div class="rw-card">
              <div class="rw-rows">
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Auth API richiesta in locale</span><span class="rw-row-hint">localAuthRequired</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_localAuthRequired" onclick="toggleSwitch('localAuthRequired')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_allowedWorkspaces" class="rw-row-name">Workspace consentiti</label><span class="rw-row-hint">allowedWorkspaces (CSV)</span></div><input type="text" id="f_allowedWorkspaces" /></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Converti sempre in WebP lossless</span><span class="rw-row-hint">mediaAlwaysWebp</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_mediaAlwaysWebp" onclick="toggleSwitch('mediaAlwaysWebp')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_mediaCoverMaxWidth" class="rw-row-name">Larghezza max cover (px)</label><span class="rw-row-hint">mediaCoverMaxWidth</span></div><input type="number" id="f_mediaCoverMaxWidth" min="640" max="4096" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_mediaCoverMaxHeight" class="rw-row-name">Altezza max cover (px)</label><span class="rw-row-hint">mediaCoverMaxHeight</span></div><input type="number" id="f_mediaCoverMaxHeight" min="320" max="4096" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_mediaIconMaxSize" class="rw-row-name">Dimensione max icone (px)</label><span class="rw-row-hint">mediaIconMaxSize</span></div><input type="number" id="f_mediaIconMaxSize" min="64" max="2048" /></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_mediaMaxUploadMb" class="rw-row-name">Upload max media (MB)</label><span class="rw-row-hint">mediaMaxUploadMb</span></div><input type="number" id="f_mediaMaxUploadMb" min="1" max="50" /></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Sanifica file SVG</span><span class="rw-row-hint">mediaSvgSanitize</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_mediaSvgSanitize" onclick="toggleSwitch('mediaSvgSanitize')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Menu anche con clic sinistro</span><span class="rw-row-hint">trayMenuOnLeftClick</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_trayMenuOnLeftClick" onclick="toggleSwitch('trayMenuOnLeftClick')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Indicatore errore su icona</span><span class="rw-row-hint">trayNotificationsOnError</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_trayNotificationsOnError" onclick="toggleSwitch('trayNotificationsOnError')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Scrivi log su file</span><span class="rw-row-hint">logToFile</span></div><button type="button" class="rw-switch" role="switch" aria-checked="false" id="sw_logToFile" onclick="toggleSwitch('logToFile')"><span class="rw-switch-thumb"></span></button></div>
                <div class="rw-row"><div class="rw-row-label"><label for="f_logMaxSizeMb" class="rw-row-name">Dimensione max log (MB)</label><span class="rw-row-hint">logMaxSizeMb</span></div><input type="number" id="f_logMaxSizeMb" min="1" max="50" /></div>
                <div class="rw-row"><div class="rw-row-label"><span class="rw-row-name">Pannello web locale attivo</span><span class="rw-row-hint">enableLocalWebUi</span></div><button type="button" class="rw-switch" role="switch" aria-checked="true" id="sw_enableLocalWebUi" onclick="toggleSwitch('enableLocalWebUi')"><span class="rw-switch-thumb"></span></button></div>
              </div>
            </div>
          </section>

          <!-- VIEW 5: LOG -->
          <section class="rw-view" id="view-logs">
            <div class="rw-title-block">
              <h1>Log di esecuzione</h1>
              <p>Ultime righe registrate in chrono-connector.log.</p>
            </div>
            <div class="rw-card">
              <div class="rw-card-head">
                <span class="rw-card-title">Registro locale</span>
                <div class="rw-actions">
                  <button type="button" class="rw-btn sm" onclick="loadLogs()">Aggiorna log</button>
                  <button type="button" class="rw-btn sm" onclick="postAction('/connector/queue/clear', 'Coda svuotata')">Scarta coda</button>
                </div>
              </div>
              <pre id="logBox" class="rw-logs">Caricamento log...</pre>
            </div>
          </section>
        </div>
      </div>
    </main>
  </div>
</div>

<div id="toast" class="rw-toast" role="status" aria-live="polite"></div>

<script>
const TEXT_FIELDS = [
  "listenAddr", "dashboardUrl", "publicMediaBaseUrl", "supabaseUrl",
  "supabaseRestPath", "supabaseStoragePath", "supabaseBucket"
];
const NUM_FIELDS = [
  "httpTimeoutSecs", "maxRetryAttempts", "retryBackoffMs", "flushIntervalSecs",
  "maxQueueSize", "batchFlushMaxSize", "cacheTtlSecs", "mediaCoverMaxWidth",
  "mediaCoverMaxHeight", "mediaIconMaxSize", "mediaMaxUploadMb", "logMaxSizeMb"
];
const BOOL_FIELDS = [
  "localOfflineMode", "autostart", "pauseSync", "autoFlushEnabled", "offlineQueueEnabled",
  "enableCache", "dedupIssuePatches", "strictLocalOnly", "localAuthRequired",
  "mediaAlwaysWebp", "mediaSvgSanitize", "trayMenuOnLeftClick",
  "trayNotificationsOnError", "logToFile", "enableLocalWebUi"
];
const TAB_TITLES = {
  overview: "Panoramica",
  network: "Endpoint e Rete",
  queue: "Coda e Cache",
  media: "Media e Sicurezza",
  logs: "Log"
};
const boolState = {};
let lastSupabaseConfigured = false;

function switchTab(tab) {
  document.querySelectorAll(".rw-view").forEach((el) => {
    el.classList.toggle("active", el.id === "view-" + tab);
  });
  document.querySelectorAll(".rw-nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  document.getElementById("crumbTitle").textContent = TAB_TITLES[tab] || "Panoramica";
  if (tab === "logs") loadLogs();
}

function openMobileNav() {
  document.getElementById("mobileDrawer").classList.add("open");
}

function closeMobileNav() {
  document.getElementById("mobileDrawer").classList.remove("open");
}

function setSwitch(key, val) {
  boolState[key] = Boolean(val);
  const el = document.getElementById("sw_" + key);
  if (el) el.setAttribute("aria-checked", boolState[key] ? "true" : "false");
}

function toggleSwitch(key) {
  setSwitch(key, !boolState[key]);
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2200);
}

async function toggleQuickOffline() {
  const nextVal = !boolState.localOfflineMode;
  const res = await fetch("/connector/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ localOfflineMode: nextVal })
  });
  if (res.ok) {
    setSwitch("localOfflineMode", nextVal);
    toast(nextVal ? "Modalita locale offline attivata" : "Modalita Cloud ripristinata");
    await loadStats();
    await loadSettings();
  }
}

async function loadStats() {
  try {
    const s = await (await fetch("/connector/stats")).json();
    const isOffline = Boolean(s.offlineMode);
    lastSupabaseConfigured = Boolean(s.supabaseConfigured);
    const pending = s.queuePending ?? 0;

    document.getElementById("stMode").textContent = isOffline
      ? "OFFLINE"
      : s.pauseSync
        ? "IN PAUSA"
        : "CLOUD";
    document.getElementById("stQueue").textContent = pending;
    document.getElementById("navQueueCount").textContent = pending;
    document.getElementById("stFlushed").textContent = s.totalFlushed ?? 0;
    document.getElementById("stCache").textContent = s.cacheHits ?? 0;
    document.getElementById("stDedup").textContent = s.dedupSkips ?? 0;
    document.getElementById("stRetry").textContent = s.totalRetries ?? 0;
    document.getElementById("stReqs").textContent = s.requestsServed ?? 0;
    document.getElementById("sbAddrLabel").textContent = s.listenAddr || "127.0.0.1:4789";

    const dotClass = isOffline
      ? "offline"
      : s.lastError
        ? "error"
        : s.pauseSync
          ? "paused"
          : "online";
    const statusText = isOffline
      ? (s.supabaseConfigured ? "Modalita Locale Offline" : "Locale (Cloud non configurato)")
      : s.lastError
        ? "Errore sync Supabase"
        : s.pauseSync
          ? "Sincronizzazione in pausa"
          : "Cloud Supabase Connesso";

    document.getElementById("sbDot").className = "rw-dot " + dotClass;
    document.getElementById("sbDotMobile").className = "rw-dot " + dotClass;
    document.getElementById("sbStatusLabel").textContent = statusText;
    document.getElementById("sbStatusLabelMobile").textContent = statusText;

    const offlineBanner = document.getElementById("offlineBanner");
    const offlineBannerText = document.getElementById("offlineBannerText");
    const offlineBannerAction = document.getElementById("offlineBannerAction");
    if (isOffline) {
      offlineBanner.classList.add("show");
      if (!s.supabaseConfigured) {
        offlineBannerText.textContent = "Modalita locale offline attiva. Nessuna credenziale Supabase configurata su questa macchina.";
        offlineBannerAction.textContent = "Configura Endpoint";
        offlineBannerAction.onclick = () => switchTab("network");
      } else {
        offlineBannerText.textContent = "Modalita locale offline attiva. Le modifiche restano nella coda sicura su disco.";
        offlineBannerAction.textContent = "Attiva Cloud";
        offlineBannerAction.onclick = () => toggleQuickOffline();
      }
    } else {
      offlineBanner.classList.remove("show");
    }

    const banner = document.getElementById("errBanner");
    if (!isOffline && s.lastError) {
      banner.textContent = "Ultimo errore: " + s.lastError;
      banner.classList.add("show");
    } else {
      banner.classList.remove("show");
    }
  } catch {}
}

async function loadSettings() {
  const cfg = await (await fetch("/connector/settings")).json();
  for (const k of TEXT_FIELDS) {
    const el = document.getElementById("f_" + k);
    if (el) el.value = cfg[k] || "";
  }
  for (const k of NUM_FIELDS) {
    const el = document.getElementById("f_" + k);
    if (el) el.value = cfg[k] ?? "";
  }
  for (const k of BOOL_FIELDS) {
    setSwitch(k, Boolean(cfg[k]));
  }
  document.getElementById("f_startupPriority").value = cfg.startupPriority || "above_normal";
  document.getElementById("f_coalesceActions").value = (cfg.coalesceActions || []).join(", ");
  document.getElementById("f_allowedWorkspaces").value = (cfg.allowedWorkspaces || []).join(", ");
}

async function saveSettings() {
  const body = {
    startupPriority: document.getElementById("f_startupPriority").value,
    coalesceActions: document.getElementById("f_coalesceActions").value.split(",").map(s => s.trim()).filter(Boolean),
    allowedWorkspaces: document.getElementById("f_allowedWorkspaces").value.split(",").map(s => s.trim()).filter(Boolean),
  };
  for (const k of TEXT_FIELDS) {
    body[k] = document.getElementById("f_" + k).value.trim();
  }
  for (const k of NUM_FIELDS) {
    body[k] = Number(document.getElementById("f_" + k).value);
  }
  for (const k of BOOL_FIELDS) {
    body[k] = Boolean(boolState[k]);
  }
  const res = await fetch("/connector/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (res.ok) {
    toast("Impostazioni salvate e applicate");
    await loadStats();
    await loadLogs();
  } else {
    toast("Errore durante il salvataggio");
  }
}

async function postAction(path, okMsg) {
  const res = await fetch(path, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  toast(res.ok ? (data.message || okMsg) : "Operazione non riuscita");
  await loadStats();
  await loadSettings();
  await loadLogs();
}

async function loadLogs() {
  try {
    const res = await (await fetch("/connector/logs")).json();
    const box = document.getElementById("logBox");
    box.textContent = (res.lines && res.lines.length) ? res.lines.join("\n") : "Nessuna voce nel log.";
    box.scrollTop = box.scrollHeight;
  } catch {}
}

loadSettings();
loadStats();
loadLogs();
setInterval(() => { loadStats(); }, 3000);
</script>
</body>
</html>
"####
}
