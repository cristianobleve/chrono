pub const SETUP_CSS: &str = r####"
  :root {
    --t-dur-stagger: 40ms;
    --t-dur-micro: 80ms;
    --t-dur-quick: 150ms;
    --t-dur-fast: 250ms;
    --t-dur-medium: 350ms;
    --t-dur-slow: 400ms;
    --t-dur-very-slow: 500ms;
    --t-ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1);
    --t-ease-bounce: cubic-bezier(0.34, 1.36, 0.64, 1);
    --t-ease-in-out: ease-in-out;
    --t-dist-small: 6px;
    --t-dist-overshoot: 4px;
    --t-dist-slide: 10px;
    --t-dist-reveal: 12px;
    --t-dist-check: 24px;
    --t-blur-medium: 3px;
    --t-blur-large: 8px;
  }

  .rw-vh {
    position: absolute !important;
    clip-path: inset(50%) !important;
    overflow: hidden !important;
    width: 1px !important;
    height: 1px !important;
    margin: -1px !important;
    padding: 0 !important;
    border: 0 !important;
    white-space: nowrap !important;
  }

  .rw-setup-shell {
    position: relative;
    width: 100%;
    min-height: 100dvh;
    background: var(--rw-bg-shell, #090a0d);
    color: var(--rw-text-primary, #f1f3f5);
    padding: max(14px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left));
    display: flex;
    flex-direction: column;
    font-family: var(--rw-font-sans, "Stack Sans Text", system-ui, sans-serif);
  }

  .rw-setup-shell[hidden],
  .rw-setup-shell [hidden] {
    display: none !important;
  }

  body.is-setup-open {
    overflow-x: hidden;
    overflow-y: auto;
  }

  body.is-setup-open > .rw-shell {
    display: none !important;
  }

  .rw-setup-shell::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }
  .rw-setup-shell::-webkit-scrollbar-track {
    background: transparent;
  }
  .rw-setup-shell::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.14);
    border-radius: 9999px;
  }
  .rw-setup-shell::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.24);
  }

  @media (min-width: 768px) {
    .rw-setup-shell {
      padding: 20px 24px;
    }
  }

  .rw-setup-canvas {
    flex: 1 0 auto;
    width: 100%;
    min-height: 100%;
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: #0d0e11;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.045), 0 28px 64px -24px rgba(0, 0, 0, 0.88);
    display: flex;
    flex-direction: column;
    padding: 18px 18px 28px;
  }

  @media (min-width: 768px) {
    .rw-setup-canvas {
      padding: 22px 28px 36px;
    }
  }

  .rw-setup-topbar {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 38px;
    flex-shrink: 0;
  }

  .rw-setup-brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex-shrink: 0;
  }

  .rw-setup-brand svg {
    flex-shrink: 0;
  }

  .rw-setup-top-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
  }

  .rw-setup-top-actions .rw-btn {
    min-height: 32px;
    padding: 0 11px;
    font-size: 12.5px;
    white-space: nowrap;
  }

  @media (max-width: 639px) {
    .rw-setup-topbar {
      flex-wrap: wrap;
      align-items: center;
    }
    .rw-setup-brand {
      gap: 6px;
    }
    .rw-setup-brand svg[role="img"] {
      width: 58px;
      height: 10px;
    }
    .rw-setup-top-actions {
      flex-direction: column;
      align-items: flex-end;
      gap: 6px;
      margin-left: auto;
    }
    .rw-setup-top-btns {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .rw-setup-top-actions .rw-btn {
      min-height: 30px;
      padding: 0 9px;
      font-size: 12px;
    }
    .rw-setup-step-ind {
      order: 3;
      width: fit-content;
      flex: 0 0 auto;
    }
  }

  .rw-setup-top-btns {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .rw-setup-step-ind {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 6px 11px;
    border-radius: 9px;
    background: #121317;
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: #c8cdd6;
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
  }

  .rw-setup-step-ind[hidden] {
    display: none;
  }

  .rw-setup-dots {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .rw-setup-dot {
    width: 6px;
    height: 6px;
    border-radius: 9999px;
    background: rgba(255, 255, 255, 0.2);
    transition: background-color var(--t-dur-quick) var(--t-ease-smooth-out), transform var(--t-dur-quick) var(--t-ease-smooth-out);
  }

  .rw-setup-dot.is-done {
    background: #c8cdd6;
  }

  .rw-setup-dot.is-current {
    background: #f1f3f5;
    transform: scale(1.2);
  }

  .rw-setup-stage {
    flex: 1 0 auto;
    width: 100%;
    max-width: 980px;
    margin: 0 auto;
    padding: 14px 0 8px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
  }

  .rw-setup-step {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .rw-setup-step[hidden] {
    display: none;
  }

  .rw-setup-stage[data-dir="forward"] .rw-setup-step.is-active {
    animation: rw-setup-slide-up 150ms var(--t-ease-smooth-out);
  }

  .rw-setup-stage[data-dir="back"] .rw-setup-step.is-active {
    animation: rw-setup-fade-in 120ms ease-out;
  }

  .rw-setup-stage[data-dir="none"] .rw-setup-step.is-active {
    animation: none;
  }

  @keyframes rw-setup-slide-up {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes rw-setup-fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .t-stagger-item {
    opacity: 1;
    transform: none;
    filter: none;
    animation: none;
  }

  .rw-setup-h1 {
    margin: 0 0 12px;
    font-family: var(--rw-font-display, "Stack Sans Headline", system-ui, sans-serif);
    font-size: clamp(21px, 2.2vw, 24px);
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.18;
    color: #f1f3f5;
  }

  #setup-step-why .rw-setup-h1 {
    margin-bottom: 24px;
  }

  .rw-setup-h1:focus {
    outline: none;
  }

  .rw-setup-lead {
    margin: 0 0 26px;
    max-width: 74ch;
    text-wrap: balance;
    font-family: var(--rw-font-sans, "Stack Sans Text", system-ui, sans-serif);
    font-size: 13.5px;
    line-height: 1.56;
    color: #c8cdd6;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .rw-setup-lead-line {
    display: block;
  }

  /* Step 1: Why Chrono Connector Pills */
  .rw-why-list {
    width: 100%;
    max-width: 510px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 28px;
  }

  .rw-why-pill {
    width: 100%;
    background: #1c1e26;
    border: 1px solid rgba(255, 255, 255, 0.03);
    border-radius: 10px;
    padding: 15px 20px;
    text-align: left;
    font-size: 13px;
    line-height: 1.54;
    color: #f1f3f5;
  }

  .rw-setup-cta-primary {
    min-width: 156px;
    min-height: 42px;
    padding: 0 22px;
    border-radius: 9px;
    border: 1px solid #f1f3f5;
    background: #f1f3f5;
    color: #090a0d;
    font-family: var(--rw-font-sans, "Stack Sans Text", system-ui, sans-serif);
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color var(--t-dur-quick) var(--t-ease-smooth-out), border-color var(--t-dur-quick) var(--t-ease-smooth-out);
  }

  .rw-setup-cta-primary:hover:not(:disabled) {
    background: #ffffff;
    border-color: #ffffff;
  }

  .rw-setup-cta-primary:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }

  .rw-setup-cta-dark {
    width: 100%;
    min-height: 42px;
    padding: 0 20px;
    border-radius: 9px;
    border: 1px solid #090a0d;
    background: #090a0d;
    color: #ffffff;
    font-family: var(--rw-font-sans, "Stack Sans Text", system-ui, sans-serif);
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color var(--t-dur-quick) var(--t-ease-smooth-out);
  }

  .rw-setup-cta-dark:hover:not(:disabled) {
    background: #17191f;
  }

  /* Choice Grids (Steps 2, 4, 8) */
  .rw-choice-grid-2 {
    width: 100%;
    max-width: 700px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    align-items: stretch;
  }

  @media (min-width: 720px) {
    .rw-choice-grid-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }
  }

  .rw-choice-grid-2.compact {
    max-width: 520px;
  }

  @media (min-width: 680px) {
    .rw-choice-grid-2.compact {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .rw-choice-grid-3 {
    width: 100%;
    max-width: 780px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    align-items: stretch;
  }

  @media (min-width: 820px) {
    .rw-choice-grid-3 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .rw-setup-card {
    min-width: 0;
    border-radius: 14px;
    background: #0b0c0f;
    border: 1px solid rgba(255, 255, 255, 0.22);
    padding: 36px 24px 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 14px;
    transition: border-color var(--t-dur-quick) var(--t-ease-smooth-out), background-color var(--t-dur-quick) var(--t-ease-smooth-out);
  }

  .rw-choice-grid-2:not(.compact) .rw-setup-card {
    min-height: 360px;
    padding: 52px 26px 24px;
    gap: 16px;
  }

  .rw-choice-grid-3 .rw-setup-card {
    min-height: 315px;
    padding: 42px 20px 22px;
  }

  .rw-choice-grid-2.compact .rw-setup-card {
    min-height: 295px;
    padding: 40px 22px 22px;
  }

  .rw-setup-card:hover {
    border-color: rgba(255, 255, 255, 0.44);
    background: #101217;
  }

  .rw-setup-card-drop {
    background: #0b0c0f;
    border: 1.5px dashed rgba(255, 255, 255, 0.65);
  }

  .rw-setup-card-drop:hover {
    border-color: rgba(255, 255, 255, 0.92);
    background: #0f1116;
  }

  .rw-setup-card-drop.is-dragover {
    border-color: #ffffff;
    background: #16181f;
  }

  .rw-setup-card-drop.is-error {
    border-color: rgba(248, 113, 113, 0.72);
  }

  .rw-setup-card-light {
    background: #e1e2e4;
    border: 1px solid #d0d2d6;
    color: #090a0d;
  }

  .rw-setup-card-light:hover {
    background: #e8e9eb;
    border-color: #ffffff;
  }

  .rw-setup-card-ico {
    width: 48px;
    height: 48px;
    color: #f1f3f5;
    flex-shrink: 0;
    margin-bottom: 4px;
  }

  .rw-choice-grid-3 .rw-setup-card-ico,
  .rw-choice-grid-2.compact .rw-setup-card-ico {
    width: 42px;
    height: 42px;
  }

  .rw-setup-card-light .rw-setup-card-ico {
    color: #090a0d;
  }

  .rw-setup-card-title {
    margin: 0;
    font-family: var(--rw-font-display, "Stack Sans Headline", system-ui, sans-serif);
    font-size: 16.5px;
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: 1.25;
    color: inherit;
  }

  .rw-setup-card-copy {
    margin: 0 0 10px;
    font-size: 13px;
    line-height: 1.55;
    color: #c8cdd6;
    flex: 1 0 auto;
    max-width: 34ch;
  }

  .rw-setup-card-copy strong {
    font-weight: 600;
    color: #f1f3f5;
  }

  .rw-setup-card-light .rw-setup-card-copy {
    color: #272b33;
  }

  .rw-setup-card-foot {
    width: 100%;
    margin-top: auto;
    padding-top: 6px;
  }

  .rw-setup-card-foot .rw-setup-cta-primary {
    width: 100%;
  }

  .rw-setup-card-light .rw-setup-cta-dark:focus-visible {
    outline: 2px solid #090a0d;
    outline-offset: 2px;
  }

  /* Sub-page Form Panels */
  .rw-setup-panel {
    width: 100%;
    max-width: 640px;
    background: #121317;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 14px;
    padding: 18px;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .rw-setup-panel.wide {
    max-width: 680px;
  }

  @media (min-width: 640px) {
    .rw-setup-panel {
      padding: 20px 22px;
    }
  }

  .rw-setup-section-block {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .rw-setup-section-title {
    margin: 0;
    font-family: var(--rw-font-display, "Stack Sans Headline", system-ui, sans-serif);
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: #f1f3f5;
  }

  .rw-setup-fields {
    display: flex;
    flex-direction: column;
    gap: 11px;
  }

  .rw-setup-grid-2 {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }

  @media (min-width: 560px) {
    .rw-setup-grid-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .rw-setup-field {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
    min-width: 0;
  }

  .rw-setup-field[hidden] {
    display: none;
  }

  .rw-setup-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .rw-setup-label {
    font-size: 12.5px;
    font-weight: 500;
    color: #f1f3f5;
    line-height: 1.3;
  }

  .rw-setup-hint {
    font-size: 12px;
    line-height: 1.45;
    color: #8e96a3;
  }

  .rw-setup-saved-tag {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    font-weight: 500;
    color: #6ee7b7;
  }

  .rw-setup-saved-tag[hidden] {
    display: none;
  }

  .rw-setup-toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 8px 10px;
    margin: 0 -10px;
    border-radius: 10px;
    corner-shape: squircle;
    transition: background-color var(--t-dur-quick) var(--t-ease-smooth-out);
  }

  .rw-setup-toggle-row:hover {
    background: rgba(255, 255, 255, 0.03);
  }

  .rw-setup-toggle-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .rw-setup-toggle-title {
    font-size: 13px;
    font-weight: 500;
    color: #f1f3f5;
  }

  .rw-setup-toggle-desc {
    font-size: 12px;
    line-height: 1.45;
    color: #8e96a3;
  }

  .rw-setup-field .rw-input,
  .rw-setup-field .rw-select-trigger,
  .rw-setup-field .rw-slider-wrap {
    min-height: 40px;
  }

  .rw-setup-field .rw-input.is-error {
    border-color: rgba(248, 113, 113, 0.65);
    background: rgba(127, 29, 29, 0.14);
  }

  /* Toggle spring overshoot (27-toggle) */
  .rw-setup-switch.is-init[aria-checked="true"] .rw-switch-thumb {
    animation: rw-toggle-on var(--t-dur-medium) var(--t-ease-bounce) both;
  }

  .rw-setup-switch.is-init[aria-checked="false"] .rw-switch-thumb {
    animation: rw-toggle-off var(--t-dur-medium) var(--t-ease-bounce) both;
  }

  @keyframes rw-toggle-on {
    0% { transform: translateX(0); }
    60% { transform: translateX(19px); }
    100% { transform: translateX(18px); }
  }

  @keyframes rw-toggle-off {
    0% { transform: translateX(18px); }
    60% { transform: translateX(-1px); }
    100% { transform: translateX(0); }
  }

  /* Inline Error & Shake (12-error-state-shake) */
  .t-error-msg {
    margin: 0;
    font-size: 12px;
    line-height: 1.4;
    color: #fca5a5;
    opacity: 0;
    max-height: 0;
    overflow: hidden;
    transition: opacity var(--t-dur-quick) ease-out, max-height var(--t-dur-quick) ease-out;
  }

  .t-input-wrap.is-error .t-error-msg,
  .t-error-msg.is-visible {
    opacity: 1;
    max-height: 72px;
  }

  .t-error-shake.is-shaking {
    animation: t-error-shake-kf 280ms linear;
  }

  @keyframes t-error-shake-kf {
    0% {
      transform: translateX(0);
      animation-timing-function: var(--t-ease-smooth-out);
    }
    28.57% {
      transform: translateX(var(--t-dist-small));
      animation-timing-function: var(--t-ease-smooth-out);
    }
    57.14% {
      transform: translateX(calc(var(--t-dist-small) * -1));
      animation-timing-function: var(--t-ease-smooth-out);
    }
    78.57% {
      transform: translateX(var(--t-dist-overshoot));
      animation-timing-function: var(--t-ease-smooth-out);
    }
    100% {
      transform: translateX(0);
    }
  }

  /* SVG Stroke-Draw Success Checkmark (10-success-check, crisp vector without blur) */
  .t-success-check {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transform-origin: center;
    opacity: 0;
    flex-shrink: 0;
  }

  .t-success-check svg {
    display: block;
    overflow: visible;
  }

  .t-success-check svg path,
  .t-success-check svg polyline {
    stroke-dasharray: 28;
    stroke-dashoffset: 28;
  }

  .t-success-check[data-state="in"] {
    animation: t-check-fade 180ms var(--t-ease-smooth-out) forwards;
  }

  .t-success-check[data-state="in"] svg path,
  .t-success-check[data-state="in"] svg polyline {
    animation: t-check-draw 320ms var(--t-ease-smooth-out) 60ms forwards;
  }

  @keyframes t-check-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes t-check-draw {
    to { stroke-dashoffset: 0; }
  }

  .rw-setup-hero-check {
    width: 52px;
    height: 52px;
    border-radius: 9999px;
    background: rgba(52, 211, 153, 0.12);
    border: 1px solid rgba(52, 211, 153, 0.34);
    color: #34d399;
    margin-bottom: 14px;
  }

  /* Live Probe & Info Banners */
  .rw-probe-box {
    border-radius: 10px;
    padding: 12px 14px;
    background: #16181f;
    border: 1px solid rgba(255, 255, 255, 0.12);
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 12.5px;
    line-height: 1.45;
    color: #c8cdd6;
  }

  .rw-probe-box[hidden] {
    display: none;
  }

  .rw-probe-box.is-ok {
    background: rgba(16, 185, 129, 0.1);
    border-color: rgba(52, 211, 153, 0.34);
    color: #d1fae5;
  }

  .rw-probe-box.is-err {
    background: rgba(127, 29, 29, 0.28);
    border-color: rgba(248, 113, 113, 0.45);
    color: #fecaca;
  }

  .rw-probe-main {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    min-width: 0;
    flex: 1;
  }

  .rw-probe-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    word-break: break-word;
  }

  .rw-probe-title {
    font-weight: 600;
    color: inherit;
  }

  .rw-probe-sub {
    font-size: 12px;
    color: inherit;
    opacity: 0.9;
  }

  .rw-probe-latency {
    font-family: var(--rw-font-mono, "DM Mono", monospace);
    font-variant-numeric: tabular-nums;
    font-size: 11.5px;
    padding: 3px 8px;
    border-radius: 7px;
    background: rgba(0, 0, 0, 0.32);
    color: inherit;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .rw-setup-note {
    border-radius: 10px;
    padding: 11px 14px;
    background: #16181f;
    border: 1px solid rgba(255, 255, 255, 0.1);
    font-size: 12px;
    line-height: 1.5;
    color: #c8cdd6;
  }

  /* Import Preview Meta & Summary Tiles */
  .rw-import-meta {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  @media (min-width: 560px) {
    .rw-import-meta {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .rw-import-tile {
    padding: 11px 13px;
    border-radius: 10px;
    background: #16181f;
    border: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .rw-import-k {
    font-size: 11.5px;
    color: #8e96a3;
  }

  .rw-import-v {
    font-family: var(--rw-font-mono, "DM Mono", monospace);
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    color: #f1f3f5;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rw-cred-ticks {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
    padding: 4px 0;
  }

  .rw-cred-tick {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12.5px;
    color: #c8cdd6;
  }

  .rw-cred-tick.is-ok {
    color: #6ee7b7;
  }

  .rw-warn-list {
    margin: 0;
    padding: 10px 14px 10px 28px;
    border-radius: 10px;
    corner-shape: squircle;
    background: rgba(251, 191, 36, 0.09);
    border: 1px solid rgba(251, 191, 36, 0.28);
    color: #fde68a;
    font-size: 12px;
    line-height: 1.5;
  }

  .rw-warn-list[hidden] {
    display: none;
  }

  .rw-summary-grid {
    width: 100%;
    max-width: 680px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    text-align: left;
  }

  @media (min-width: 640px) {
    .rw-summary-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .rw-summary-tile {
    padding: 16px 18px;
    border-radius: 12px;
    background: #121317;
    border: 1px solid rgba(255, 255, 255, 0.12);
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }

  .rw-summary-tile.full {
    grid-column: 1 / -1;
  }

  .rw-summary-head {
    font-family: var(--rw-font-display, "Stack Sans Headline", system-ui, sans-serif);
    font-size: 14px;
    font-weight: 600;
    color: #f1f3f5;
  }

  .rw-summary-list {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }

  .rw-summary-item {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    font-size: 12.5px;
    min-width: 0;
  }

  .rw-summary-k {
    color: #8e96a3;
    flex-shrink: 0;
  }

  .rw-summary-v {
    font-family: var(--rw-font-mono, "DM Mono", monospace);
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    color: #f1f3f5;
    text-align: right;
    white-space: normal;
    word-break: break-word;
    overflow-wrap: anywhere;
    min-width: 0;
  }

  /* Sub-page Footer Actions */
  .rw-setup-actions {
    width: 100%;
    max-width: 640px;
    margin-top: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .rw-setup-actions.wide {
    max-width: 680px;
  }

  .rw-setup-actions-left,
  .rw-setup-actions-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .rw-setup-actions .rw-btn,
  .rw-setup-actions .rw-setup-cta-primary {
    min-height: 40px;
    width: 100%;
  }

  @media (min-width: 600px) {
    .rw-setup-actions {
      flex-direction: row;
      align-items: center;
      justify-content: flex-end;
    }
    .rw-setup-actions.split-pair {
      justify-content: space-between;
    }
    .rw-setup-actions .rw-btn,
    .rw-setup-actions .rw-setup-cta-primary {
      width: auto;
    }
  }

  @media (pointer: coarse) {
    .rw-setup-field .rw-input,
    .rw-setup-field .rw-select-trigger,
    .rw-setup-actions .rw-btn,
    .rw-setup-actions .rw-setup-cta-primary,
    .rw-setup-cta-dark {
      min-height: 44px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .rw-setup-stage .rw-setup-step.is-active,
    .rw-setup-step.is-active .t-stagger-item,
    .t-error-shake.is-shaking,
    .t-success-check[data-state="in"],
    .t-success-check[data-state="in"] svg path,
    .t-success-check[data-state="in"] svg polyline,
    .rw-setup-switch.is-init .rw-switch-thumb {
      animation: none !important;
      transform: none !important;
      filter: none !important;
      opacity: 1 !important;
    }
    .t-success-check svg path,
    .t-success-check svg polyline {
      stroke-dashoffset: 0 !important;
    }
    .rw-setup-card,
    .rw-setup-card-ico,
    .rw-setup-dot,
    .rw-setup-cta-primary,
    .rw-setup-cta-dark,
    .t-error-msg {
      transition: none !important;
      transform: none !important;
    }
  }
"####;

pub const SETUP_HTML: &str = r####"
<section id="setupShell" class="rw-setup-shell" aria-label="Chrono Connector First Setup" hidden>
  <div class="rw-setup-canvas">
    <header class="rw-setup-topbar">
      <div class="rw-setup-brand">
        <svg width="20" height="20" viewBox="0 0 50 50" fill="none" aria-hidden="true">
          <path d="M22.917 25.0003C22.917 25.5529 23.1365 26.0828 23.5272 26.4735C23.9179 26.8642 24.4478 27.0837 25.0003 27.0837C25.5529 27.0837 26.0828 26.8642 26.4735 26.4735C26.8642 26.0828 27.0837 25.5529 27.0837 25.0003C27.0837 24.4478 26.8642 23.9179 26.4735 23.5272C26.0828 23.1365 25.5529 22.917 25.0003 22.917C24.4478 22.917 23.9179 23.1365 23.5272 23.5272C23.1365 23.9179 22.917 24.4478 22.917 25.0003Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M17.634 32.3654C15.6805 30.4119 14.583 27.7623 14.583 24.9997C14.583 22.237 15.6805 19.5875 17.634 17.634C19.5875 15.6805 22.237 14.583 24.9997 14.583C27.7623 14.583 30.4119 15.6805 32.3654 17.634C34.3189 19.5875 35.4163 22.237 35.4163 24.9997C35.4163 27.7623 34.3189 30.4119 32.3654 32.3654C30.4119 34.3189 27.7623 35.4163 24.9997 35.4163C22.237 35.4163 19.5875 34.3189 17.634 32.3654Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M7.67726 32.1753C6.73498 29.9005 6.25 27.4623 6.25 25C6.25 22.5377 6.73498 20.0995 7.67726 17.8247C8.61953 15.5498 10.0006 13.4828 11.7417 11.7417C13.4828 10.0006 15.5498 8.61953 17.8247 7.67726C20.0995 6.73498 22.5377 6.25 25 6.25C27.4623 6.25 29.9005 6.73498 32.1753 7.67726C34.4502 8.61953 36.5172 10.0006 38.2583 11.7417C39.9993 13.4828 41.3805 15.5498 42.3227 17.8247C43.265 20.0995 43.75 22.5377 43.75 25C43.75 27.4623 43.265 29.9005 42.3227 32.1753C41.3805 34.4502 39.9993 36.5172 38.2583 38.2583C36.5172 39.9993 34.4502 41.3805 32.1753 42.3227C29.9005 43.265 27.4623 43.75 25 43.75C22.5377 43.75 20.0995 43.265 17.8247 42.3227C15.5498 41.3805 13.4828 39.9993 11.7417 38.2583C10.0006 36.5172 8.61953 34.4502 7.67726 32.1753Z" stroke="#f1f3f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <svg width="70" height="12" viewBox="0 0 542 92" fill="none" role="img" aria-label="Chrono">
          <path d="M496.562 91.776C469.682 91.776 451.25 72.704 451.25 45.824C451.25 18.944 469.682 0 496.562 0C523.442 0 541.746 18.944 541.746 45.824C541.746 72.704 523.442 91.776 496.562 91.776ZM496.562 79.616C515.122 79.616 528.946 65.28 528.946 45.824C528.946 26.496 515.122 12.16 496.562 12.16C477.874 12.16 464.05 26.496 464.05 45.824C464.05 65.28 477.874 79.616 496.562 79.616Z" fill="#f1f3f5"/>
          <path d="M363.561 90.7523V1.15234H396.585L414.377 79.2323H425.001V1.15234H437.161V90.7523H404.137L386.345 12.6723H375.721V90.7523H363.561Z" fill="#f1f3f5"/>
          <path d="M304.312 91.776C277.432 91.776 259 72.704 259 45.824C259 18.944 277.432 0 304.312 0C331.192 0 349.496 18.944 349.496 45.824C349.496 72.704 331.192 91.776 304.312 91.776ZM304.312 79.616C322.872 79.616 336.696 65.28 336.696 45.824C336.696 26.496 322.872 12.16 304.312 12.16C285.624 12.16 271.8 26.496 271.8 45.824C271.8 65.28 285.624 79.616 304.312 79.616Z" fill="#f1f3f5"/>
          <path d="M183.56 90.7523V1.15234H219.528C239.24 1.15234 250.632 12.8003 250.632 29.1843C250.632 40.5763 245.256 49.5363 235.528 54.0163L255.112 90.7523H241.544L223.368 56.7043C222.472 56.8323 221.576 56.8324 220.68 56.8324H195.72V90.7523H183.56ZM195.72 44.6723H220.68C232.2 44.6723 237.832 38.2723 237.832 29.1843C237.832 19.4563 231.816 12.6723 219.656 12.6723H195.72V44.6723Z" fill="#f1f3f5"/>
          <path d="M94.4351 90.7523V1.15234H106.595V36.2243H152.291V1.15234H164.451V90.7523H152.291V47.1043H106.595V90.7523H94.4351Z" fill="#f1f3f5"/>
          <path d="M44.032 91.776C18.304 91.776 0 72.704 0 45.824C0 18.944 18.304 0 44.032 0C59.776 0 72.704 7.04 80.384 18.816L71.04 28.16C65.792 18.304 56.064 12.16 44.032 12.16C25.728 12.16 12.8 26.112 12.8 45.824C12.8 65.664 25.728 79.616 44.032 79.616C56.192 79.616 66.048 73.344 71.168 63.232L80.384 72.832C72.832 84.608 59.904 91.776 44.032 91.776Z" fill="#f1f3f5"/>
        </svg>
        <span class="rw-brand-sub">Connector</span>
      </div>
      <div class="rw-setup-top-actions">
        <div class="rw-setup-top-btns">
          <button type="button" id="setupBackBtn" class="rw-btn ghost" hidden>Back</button>
          <button type="button" id="setupExitBtn" class="rw-btn ghost" hidden>Exit Setup</button>
        </div>
        <div id="setupStepIndicator" class="rw-setup-step-ind" aria-live="polite" hidden>
          <span id="setupStepDots" class="rw-setup-dots" aria-hidden="true"></span>
          <span id="setupStepLabel">Step 1 of 4</span>
        </div>
      </div>
    </header>

    <div id="setupStage" class="rw-setup-stage" data-dir="none">
      <!-- STEP 1: WHY CHRONO CONNECTOR -->
      <section id="setup-step-why" class="rw-setup-step is-active" data-step="why">
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Why Chrono Connector</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">
          <span class="rw-setup-lead-line">Hello! Welcome on Chrono.</span>
          <span class="rw-setup-lead-line">Chrono Connector runs on your machine as an independent sync layer between AI coding agents, the CLI, and your chosen storage backend.</span>
        </p>
        <div class="rw-why-list">
          <div class="rw-why-pill t-stagger-item" style="--stagger-idx: 2;">1. Backend-agnostic sync for cloud APIs, local database servers, or embedded offline stores such as SQLite.</div>
          <div class="rw-why-pill t-stagger-item" style="--stagger-idx: 3;">2. Idempotent event handling with action coalescing, retries, and local snapshot caching.</div>
          <div class="rw-why-pill t-stagger-item" style="--stagger-idx: 4;">3. On-device image resizing, WebP conversion, and SVG sanitization before saving to remote buckets or local disk.</div>
        </div>
        <div class="t-stagger-item" style="--stagger-idx: 5;">
          <button type="button" id="setupWhyContinueBtn" class="rw-setup-cta-primary">Continue</button>
        </div>
      </section>

      <!-- STEP 2: INITIAL SETUP -->
      <section id="setup-step-initial" class="rw-setup-step" data-step="initial" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Initial Setup</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Load an existing configuration file or set up your database, media storage, and sync rules step by step.</p>
        <div class="rw-choice-grid-2">
          <div id="importDropZone" class="rw-setup-card rw-setup-card-drop t-error-shake t-stagger-item" style="--stagger-idx: 2;">
            <svg class="rw-setup-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 13v8"/>
              <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/>
              <path d="m8 17 4-4 4 4"/>
            </svg>
            <h2 class="rw-setup-card-title">Import Configuration</h2>
            <p class="rw-setup-card-copy">Load an existing <strong>chrono-connector.json</strong> or exported settings file to restore endpoints, credentials, and workspace bindings.</p>
            <p id="importDropError" class="t-error-msg" role="alert"></p>
            <input type="file" id="setupImportFile" class="rw-vh" accept=".json,application/json" aria-label="Choose JSON configuration file" />
            <div class="rw-setup-card-foot">
              <button type="button" id="setupImportBtn" class="rw-setup-cta-primary">Upload</button>
            </div>
          </div>

          <div class="rw-setup-card rw-setup-card-light t-stagger-item" style="--stagger-idx: 3;">
            <svg class="rw-setup-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/>
              <circle cx="12" cy="12" r="4"/>
              <line x1="4.93" y1="4.93" x2="9.17" y2="9.17"/>
              <line x1="14.83" y1="14.83" x2="19.07" y2="19.07"/>
              <line x1="14.83" y1="9.17" x2="19.07" y2="4.93"/>
              <line x1="4.93" y1="19.07" x2="9.17" y2="14.83"/>
            </svg>
            <h2 class="rw-setup-card-title">Guided Setup</h2>
            <p class="rw-setup-card-copy">Choose your database backend, media target, security rules, and queue behavior one block at a time.</p>
            <div class="rw-setup-card-foot">
              <button type="button" id="setupGuidedBtn" class="rw-setup-cta-dark">Start Setup</button>
            </div>
          </div>
        </div>
      </section>

      <!-- STEP 3: REVIEW IMPORTED CONFIGURATION -->
      <section id="setup-step-import-preview" class="rw-setup-step" data-step="import-preview" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Review Imported Configuration</h1>
        <p id="importPreviewLead" class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Detected chrono-connector configuration. Verify endpoints and secrets before connecting.</p>

        <form id="formImportPreview" class="rw-setup-panel wide t-stagger-item" style="--stagger-idx: 2;" novalidate>
          <div class="rw-import-meta">
            <div class="rw-import-tile">
              <span class="rw-import-k">Detected type</span>
              <span class="rw-import-v" id="impDetectedType">-</span>
            </div>
            <div class="rw-import-tile">
              <span class="rw-import-k">Source file</span>
              <span class="rw-import-v" id="impFileName">-</span>
            </div>
            <div class="rw-import-tile">
              <span class="rw-import-k">Database mode</span>
              <span class="rw-import-v" id="impDbMode">-</span>
            </div>
          </div>

          <ul id="impWarningsList" class="rw-warn-list" hidden></ul>

          <div class="rw-cred-ticks">
            <div id="impSbKeyTick" class="rw-cred-tick"></div>
            <div id="impApiKeyTick" class="rw-cred-tick"></div>
          </div>

          <div class="rw-setup-fields">
            <div class="rw-setup-field t-input-wrap" id="wrap_imp_supabaseUrl">
              <label for="imp_supabaseUrl" class="rw-setup-label">Supabase or Local Endpoint URL</label>
              <input type="url" id="imp_supabaseUrl" class="rw-input t-input t-error-shake" placeholder="https://xxxx.supabase.co" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_imp_supabaseUrl" />
              <p id="err_imp_supabaseUrl" class="t-error-msg"></p>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field">
                <label for="imp_supabaseSecretKey" class="rw-setup-label">Secret Key override</label>
                <div class="rw-input-wrap">
                  <input type="password" id="imp_supabaseSecretKey" class="rw-input" placeholder="Keep imported key or enter new..." autocomplete="new-password" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
                  <button type="button" class="rw-eye-btn" data-toggle-secret="imp_supabaseSecretKey" aria-pressed="false" aria-label="Show secret key">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                </div>
              </div>

              <div class="rw-setup-field">
                <label for="imp_defaultWorkspaceId" class="rw-setup-label">Default Workspace ID</label>
                <input type="text" id="imp_defaultWorkspaceId" class="rw-input" placeholder="workspace-id" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field">
                <label for="imp_dashboardUrl" class="rw-setup-label">Web Dashboard URL</label>
                <input type="url" id="imp_dashboardUrl" class="rw-input" placeholder="https://app.example.com" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>

              <div class="rw-setup-field">
                <label for="imp_supabaseBucket" class="rw-setup-label">Media Target / Bucket</label>
                <input type="text" id="imp_supabaseBucket" class="rw-input" placeholder="chrono-media" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>
            </div>

            <div class="rw-setup-field t-input-wrap" id="wrap_imp_listenAddr">
              <label for="imp_listenAddr" class="rw-setup-label">Local Listen Address</label>
              <input type="text" id="imp_listenAddr" class="rw-input t-input t-error-shake" placeholder="127.0.0.1:4789" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_imp_listenAddr" />
              <p id="err_imp_listenAddr" class="t-error-msg"></p>
            </div>
          </div>

          <div id="probeResult_import" class="rw-probe-box t-error-shake" role="status" aria-live="polite" hidden></div>
        </form>

        <div class="rw-setup-actions wide split-pair t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-left">
            <button type="button" id="impUploadAnotherBtn" class="rw-btn">Upload another file</button>
          </div>
          <div class="rw-setup-actions-right">
            <button type="button" id="impTestBtn" class="rw-btn">Test Connection</button>
            <button type="button" id="impApplyBtn" class="rw-setup-cta-primary">Apply & Connect</button>
          </div>
        </div>
      </section>

      <!-- STEP 4: CHOOSE DATABASE CONNECTION -->
      <section id="setup-step-db-choice" class="rw-setup-step" data-step="db-choice" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Choose Database Connection</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Select where Chrono Connector stores and reads project data. You can switch or pair backends later in Settings.</p>
        <div class="rw-choice-grid-3">
          <div class="rw-setup-card t-stagger-item" style="--stagger-idx: 2;">
            <svg class="rw-setup-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
            </svg>
            <h2 class="rw-setup-card-title">Cloud Based</h2>
            <p class="rw-setup-card-copy">Connect to a remote database or HTTP endpoint such as Supabase, managed Postgres, or an external NoSQL API.</p>
            <div class="rw-setup-card-foot">
              <button type="button" id="chooseDbCloudBtn" class="rw-setup-cta-primary">Setup</button>
            </div>
          </div>

          <div class="rw-setup-card t-stagger-item" style="--stagger-idx: 3;">
            <svg class="rw-setup-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="5" r="2"/>
              <path d="M12 2v1"/>
              <path d="M10.7 6.5 5 20"/>
              <path d="M13.3 6.5 19 20"/>
              <path d="M6.8 14.5a7.5 7.5 0 0 0 10.4 0"/>
            </svg>
            <h2 class="rw-setup-card-title">Local</h2>
            <p class="rw-setup-card-copy">Connect to a database engine running on your machine or LAN, such as local Postgres, MySQL, MongoDB, or a custom local server.</p>
            <div class="rw-setup-card-foot">
              <button type="button" id="chooseDbLocalBtn" class="rw-setup-cta-primary">Setup</button>
            </div>
          </div>

          <div class="rw-setup-card t-stagger-item" style="--stagger-idx: 4;">
            <svg class="rw-setup-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <ellipse cx="12" cy="5" rx="8" ry="3"/>
              <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/>
              <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/>
            </svg>
            <h2 class="rw-setup-card-title">Offline</h2>
            <p class="rw-setup-card-copy">Keep all workspace data, issues, and sync logs inside a local SQLite file with zero external network dependencies.</p>
            <div class="rw-setup-card-foot">
              <button type="button" id="chooseDbOfflineBtn" class="rw-setup-cta-primary">Setup</button>
            </div>
          </div>
        </div>
      </section>

      <!-- STEP 5: CLOUD DATABASE SETUP -->
      <section id="setup-step-db-cloud" class="rw-setup-step" data-step="db-cloud" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Cloud Database Setup</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Configure remote API endpoints, authentication credentials, and workspace targeting.</p>

        <form id="formDbCloud" class="rw-setup-panel t-stagger-item" style="--stagger-idx: 2;" novalidate>
          <div class="rw-setup-fields">
            <div class="rw-setup-field">
              <span class="rw-setup-label" id="lbl_wizDbCloudProvider">Provider</span>
              <div class="rw-select-wrap" id="wizDbCloudProviderSlot"></div>
            </div>

            <div class="rw-setup-field t-input-wrap" id="wrap_wiz_supabaseUrl">
              <label for="wiz_supabaseUrl" class="rw-setup-label">Endpoint URL</label>
              <input type="url" id="wiz_supabaseUrl" class="rw-input t-input t-error-shake" placeholder="https://xxxx.supabase.co" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_supabaseUrl" required />
              <p id="err_wiz_supabaseUrl" class="t-error-msg"></p>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field">
                <label for="wiz_supabaseRestPath" class="rw-setup-label">REST API Path</label>
                <input type="text" id="wiz_supabaseRestPath" class="rw-input" placeholder="/rest/v1" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>

              <div class="rw-setup-field">
                <label for="wiz_defaultWorkspaceId" class="rw-setup-label">Default Workspace ID</label>
                <input type="text" id="wiz_defaultWorkspaceId" class="rw-input" placeholder="workspace-id" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>
            </div>

            <div class="rw-setup-field t-input-wrap" id="wrap_wiz_supabaseSecretKey">
              <div class="rw-setup-label-row">
                <label for="wiz_supabaseSecretKey" class="rw-setup-label">Secret Key</label>
                <span id="wizSbKeySavedBadge" class="rw-setup-saved-tag" hidden>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                  <span>Configured on disk</span>
                </span>
              </div>
              <div class="rw-input-wrap">
                <input type="password" id="wiz_supabaseSecretKey" class="rw-input t-input t-error-shake" placeholder="Enter service or API secret key..." autocomplete="new-password" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_supabaseSecretKey" />
                <button type="button" class="rw-eye-btn" data-toggle-secret="wiz_supabaseSecretKey" aria-pressed="false" aria-label="Show secret key">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
              </div>
              <span class="rw-setup-hint" id="wizSbKeyHint">Leave blank to keep the key saved on disk, or paste a new key.</span>
              <p id="err_wiz_supabaseSecretKey" class="t-error-msg"></p>
            </div>

            <div class="rw-setup-field">
              <label for="wiz_dashboardUrl" class="rw-setup-label">Web Dashboard URL</label>
              <input type="url" id="wiz_dashboardUrl" class="rw-input" placeholder="https://app.example.com" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
            </div>
          </div>

          <div id="probeResult_cloud" class="rw-probe-box t-error-shake" role="status" aria-live="polite" hidden></div>
        </form>

        <div class="rw-setup-actions t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-right">
            <button type="button" id="dbCloudTestBtn" class="rw-btn">Test Connection</button>
            <button type="button" id="dbCloudNextBtn" class="rw-setup-cta-primary">Continue to Media Storage</button>
          </div>
        </div>
      </section>

      <!-- STEP 6: LOCAL DATABASE SETUP -->
      <section id="setup-step-db-local" class="rw-setup-step" data-step="db-local" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Local Database Setup</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Connect Chrono Connector to a database service running on localhost or your local network.</p>

        <form id="formDbLocal" class="rw-setup-panel t-stagger-item" style="--stagger-idx: 2;" novalidate>
          <div class="rw-setup-fields">
            <div class="rw-setup-field">
              <span class="rw-setup-label" id="lbl_wizDbLocalProvider">Database Engine</span>
              <div class="rw-select-wrap" id="wizDbLocalProviderSlot"></div>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field t-input-wrap" id="wrap_wiz_localHost">
                <label for="wiz_localHost" class="rw-setup-label">Host</label>
                <input type="text" id="wiz_localHost" class="rw-input t-input t-error-shake" placeholder="127.0.0.1" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_localHost" required />
                <p id="err_wiz_localHost" class="t-error-msg"></p>
              </div>

              <div class="rw-setup-field t-input-wrap" id="wrap_wiz_localPort">
                <label for="wiz_localPort" class="rw-setup-label">Port</label>
                <input type="text" inputmode="numeric" id="wiz_localPort" class="rw-input t-input t-error-shake" placeholder="5432" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_localPort" required />
                <p id="err_wiz_localPort" class="t-error-msg"></p>
              </div>
            </div>

            <div class="rw-setup-field t-input-wrap" id="wrap_wiz_localDbName">
              <label for="wiz_localDbName" class="rw-setup-label">Database Name</label>
              <input type="text" id="wiz_localDbName" class="rw-input t-input t-error-shake" placeholder="chrono" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_localDbName" />
              <p id="err_wiz_localDbName" class="t-error-msg"></p>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field">
                <label for="wiz_localUser" class="rw-setup-label">Username</label>
                <input type="text" id="wiz_localUser" class="rw-input" placeholder="postgres" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>

              <div class="rw-setup-field">
                <label for="wiz_localPass" class="rw-setup-label">Password (optional)</label>
                <div class="rw-input-wrap">
                  <input type="password" id="wiz_localPass" class="rw-input" placeholder="Leave blank if trust auth" autocomplete="new-password" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
                  <button type="button" class="rw-eye-btn" data-toggle-secret="wiz_localPass" aria-pressed="false" aria-label="Show password">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                </div>
              </div>
            </div>

            <div class="rw-setup-field t-input-wrap" id="wiz_localHttpWrap">
              <label for="wiz_localHttpUrl" class="rw-setup-label" id="lbl_wiz_localHttpUrl">Optional HTTP Endpoint URL</label>
              <input type="url" id="wiz_localHttpUrl" class="rw-input t-input t-error-shake" placeholder="http://127.0.0.1:8080/api" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_localHttpUrl" />
              <span class="rw-setup-hint">Used for Custom Local HTTP Server bridges or local REST gateways.</span>
              <p id="err_wiz_localHttpUrl" class="t-error-msg"></p>
            </div>
          </div>

          <div class="rw-setup-note" role="note">
            For non-Supabase local database engines, your local adapter profile and disk queue remain active alongside connector sync.
          </div>

          <div id="probeResult_local_db" class="rw-probe-box t-error-shake" role="status" aria-live="polite" hidden></div>
        </form>

        <div class="rw-setup-actions t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-right">
            <button type="button" id="dbLocalTestBtn" class="rw-btn">Test Connection</button>
            <button type="button" id="dbLocalNextBtn" class="rw-setup-cta-primary">Continue to Media Storage</button>
          </div>
        </div>
      </section>

      <!-- STEP 7: OFFLINE SQLITE STORAGE -->
      <section id="setup-step-db-offline" class="rw-setup-step" data-step="db-offline" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Offline SQLite Storage</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Keep all workspace state, issue snapshots, and sync queues locally with zero outbound requests.</p>

        <form id="formDbOffline" class="rw-setup-panel t-stagger-item" style="--stagger-idx: 2;" novalidate>
          <div class="rw-setup-fields">
            <div class="rw-setup-field t-input-wrap" id="wrap_wiz_sqlitePath">
              <label for="wiz_sqlitePath" class="rw-setup-label">SQLite Database File Path</label>
              <input type="text" id="wiz_sqlitePath" class="rw-input t-input t-error-shake" placeholder="~/chrono-connector/chrono-local.db" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_sqlitePath" required />
              <span class="rw-setup-hint">Stored outside git repositories inside your local configuration directory.</span>
              <p id="err_wiz_sqlitePath" class="t-error-msg"></p>
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Persist offline queue on disk</span>
                <span class="rw-setup-toggle-desc">Retain buffered events in chrono-connector-queue.json across restarts</span>
              </div>
              <button type="button" id="wiz_sw_offlineQueueEnabled" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Persist offline queue on disk"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-field">
              <label for="f_wizMaxQueueSize" class="rw-setup-label">Max offline queue size</label>
              <div class="rw-slider-wrap" id="sl_wizMaxQueueSize"></div>
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Strict local mode</span>
                <span class="rw-setup-toggle-desc">Block direct remote API calls and keep all agent traffic local</span>
              </div>
              <button type="button" id="wiz_sw_strictLocalOnly" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Strict local mode"><span class="rw-switch-thumb"></span></button>
            </div>
          </div>

          <div id="probeResult_offline_sqlite" class="rw-probe-box t-error-shake" role="status" aria-live="polite" hidden></div>
        </form>

        <div class="rw-setup-actions t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-right">
            <button type="button" id="dbOfflineTestBtn" class="rw-btn">Verify Path</button>
            <button type="button" id="dbOfflineNextBtn" class="rw-setup-cta-primary">Continue to Media Storage</button>
          </div>
        </div>
      </section>

      <!-- STEP 8: CHOOSE MEDIA STORAGE -->
      <section id="setup-step-media-choice" class="rw-setup-step" data-step="media-choice" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Choose Media Storage</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Choose where processed WebP covers, icons, and attachments are stored after local optimization.</p>
        <div class="rw-choice-grid-2 compact">
          <div class="rw-setup-card t-stagger-item" style="--stagger-idx: 2;">
            <svg class="rw-setup-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 13v8"/>
              <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/>
              <path d="m8 17 4-4 4 4"/>
            </svg>
            <h2 class="rw-setup-card-title">Remote Object Storage</h2>
            <p class="rw-setup-card-copy">Upload optimized assets to Supabase Storage, an S3-compatible bucket, or a custom media endpoint.</p>
            <div class="rw-setup-card-foot">
              <button type="button" id="chooseMediaRemoteBtn" class="rw-setup-cta-primary">Setup</button>
            </div>
          </div>

          <div class="rw-setup-card t-stagger-item" style="--stagger-idx: 3;">
            <svg class="rw-setup-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>
            </svg>
            <h2 class="rw-setup-card-title">Local Directory</h2>
            <p class="rw-setup-card-copy">Store optimized WebP assets and attachments directly on disk and serve them from the local connector.</p>
            <div class="rw-setup-card-foot">
              <button type="button" id="chooseMediaLocalBtn" class="rw-setup-cta-primary">Setup</button>
            </div>
          </div>
        </div>
      </section>

      <!-- STEP 9: REMOTE OBJECT STORAGE -->
      <section id="setup-step-media-remote" class="rw-setup-step" data-step="media-remote" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Remote Object Storage</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Configure your storage provider, bucket name, public media origin, and image optimization defaults.</p>

        <form id="formMediaRemote" class="rw-setup-panel t-stagger-item" style="--stagger-idx: 2;" novalidate>
          <div class="rw-setup-fields">
            <div class="rw-setup-field">
              <span class="rw-setup-label" id="lbl_wizMediaRemoteProvider">Storage Provider</span>
              <div class="rw-select-wrap" id="wizMediaRemoteProviderSlot"></div>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field t-input-wrap" id="wrap_wiz_supabaseBucket">
                <label for="wiz_supabaseBucket" class="rw-setup-label" id="lbl_wiz_supabaseBucket">Bucket Name</label>
                <input type="text" id="wiz_supabaseBucket" class="rw-input t-input t-error-shake" placeholder="chrono-media" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_supabaseBucket" required />
                <p id="err_wiz_supabaseBucket" class="t-error-msg"></p>
              </div>

              <div class="rw-setup-field" id="wiz_supabaseStoragePathWrap">
                <label for="wiz_supabaseStoragePath" class="rw-setup-label">Storage API Path</label>
                <input type="text" id="wiz_supabaseStoragePath" class="rw-input" placeholder="/storage/v1" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>

              <div class="rw-setup-field t-input-wrap" id="wiz_mediaS3EndpointWrap" hidden>
                <label for="wiz_mediaS3Endpoint" class="rw-setup-label">S3 / R2 or Custom Endpoint URL</label>
                <input type="url" id="wiz_mediaS3Endpoint" class="rw-input t-input t-error-shake" placeholder="https://&lt;account&gt;.eu.r2.cloudflarestorage.com" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_mediaS3Endpoint" />
                <p id="err_wiz_mediaS3Endpoint" class="t-error-msg"></p>
              </div>
            </div>

            <div class="rw-setup-fields" id="wiz_mediaS3CredsWrap" hidden>
              <div class="rw-setup-grid-2">
                <div class="rw-setup-field t-input-wrap" id="wrap_wiz_mediaS3Bucket">
                  <label for="wiz_mediaS3Bucket" class="rw-setup-label">S3 / R2 Bucket Name</label>
                  <input type="text" id="wiz_mediaS3Bucket" class="rw-input t-input t-error-shake" placeholder="chrono-assets" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_mediaS3Bucket" />
                  <p id="err_wiz_mediaS3Bucket" class="t-error-msg"></p>
                </div>

                <div class="rw-setup-field">
                  <label for="wiz_mediaS3Region" class="rw-setup-label">Region</label>
                  <input type="text" id="wiz_mediaS3Region" class="rw-input" placeholder="auto" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
                </div>
              </div>

              <div class="rw-setup-grid-2">
                <div class="rw-setup-field t-input-wrap" id="wrap_wiz_mediaS3AccessKeyId">
                  <label for="wiz_mediaS3AccessKeyId" class="rw-setup-label">S3 / R2 Access Key ID</label>
                  <input type="text" id="wiz_mediaS3AccessKeyId" class="rw-input t-input t-error-shake" placeholder="Access key ID..." autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_mediaS3AccessKeyId" />
                  <p id="err_wiz_mediaS3AccessKeyId" class="t-error-msg"></p>
                </div>

                <div class="rw-setup-field t-input-wrap" id="wrap_wiz_mediaS3SecretAccessKey">
                  <div class="rw-setup-label-row">
                    <label for="wiz_mediaS3SecretAccessKey" class="rw-setup-label">S3 / R2 Secret Access Key</label>
                    <span id="wizMediaS3KeySavedBadge" class="rw-setup-saved-tag" hidden>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                      <span>Configured</span>
                    </span>
                  </div>
                  <div class="rw-input-wrap">
                    <input type="password" id="wiz_mediaS3SecretAccessKey" class="rw-input t-input t-error-shake" placeholder="Leave blank to keep existing..." autocomplete="new-password" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_mediaS3SecretAccessKey" />
                    <button type="button" class="rw-eye-btn" data-toggle-secret="wiz_mediaS3SecretAccessKey" aria-pressed="false" aria-label="Show S3 secret key">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                    </button>
                  </div>
                  <p id="err_wiz_mediaS3SecretAccessKey" class="t-error-msg"></p>
                </div>
              </div>

              <div class="rw-setup-field">
                <label for="wiz_mediaS3PublicUrl" class="rw-setup-label">S3 / R2 Public Media Domain (optional)</label>
                <input type="url" id="wiz_mediaS3PublicUrl" class="rw-input" placeholder="https://assets.example.com" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
              </div>
            </div>

            <div class="rw-setup-grid-2" id="wiz_mediaRemoteSupabaseAuthWrap" hidden>
              <div class="rw-setup-field t-input-wrap" id="wrap_wiz_mediaSupabaseUrl">
                <label for="wiz_mediaSupabaseUrl" class="rw-setup-label">Supabase Endpoint URL</label>
                <input type="url" id="wiz_mediaSupabaseUrl" class="rw-input t-input t-error-shake" placeholder="https://xxxx.supabase.co" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_mediaSupabaseUrl" />
                <p id="err_wiz_mediaSupabaseUrl" class="t-error-msg"></p>
              </div>

              <div class="rw-setup-field t-input-wrap" id="wrap_wiz_mediaSupabaseSecretKey">
                <div class="rw-setup-label-row">
                  <label for="wiz_mediaSupabaseSecretKey" class="rw-setup-label">Supabase Secret Key</label>
                  <span id="wizMediaSbKeySavedBadge" class="rw-setup-saved-tag" hidden>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                    <span>Configured</span>
                  </span>
                </div>
                <div class="rw-input-wrap">
                  <input type="password" id="wiz_mediaSupabaseSecretKey" class="rw-input t-input t-error-shake" placeholder="Leave blank to keep existing..." autocomplete="new-password" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_mediaSupabaseSecretKey" />
                  <button type="button" class="rw-eye-btn" data-toggle-secret="wiz_mediaSupabaseSecretKey" aria-pressed="false" aria-label="Show storage secret key">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                </div>
                <p id="err_wiz_mediaSupabaseSecretKey" class="t-error-msg"></p>
              </div>
            </div>

            <div class="rw-setup-field">
              <label for="wiz_publicMediaBaseUrl" class="rw-setup-label">Public Media Base URL</label>
              <input type="url" id="wiz_publicMediaBaseUrl" class="rw-input" placeholder="https://app.example.com" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Always encode lossless WebP</span>
                <span class="rw-setup-toggle-desc">Convert raster images locally before uploading to object storage</span>
              </div>
              <button type="button" id="wiz_sw_remote_mediaAlwaysWebp" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Always encode lossless WebP"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Sanitize SVG uploads</span>
                <span class="rw-setup-toggle-desc">Remove inline scripts and unsafe handlers from vector graphics</span>
              </div>
              <button type="button" id="wiz_sw_remote_mediaSvgSanitize" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Sanitize SVG uploads"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field">
                <label for="f_wizRemoteCoverMaxWidth" class="rw-setup-label">Cover max width</label>
                <div class="rw-slider-wrap" id="sl_wizRemoteCoverMaxWidth"></div>
              </div>
              <div class="rw-setup-field">
                <label for="f_wizRemoteMaxUploadMb" class="rw-setup-label">Max upload size</label>
                <div class="rw-slider-wrap" id="sl_wizRemoteMaxUploadMb"></div>
              </div>
            </div>
          </div>

          <div id="probeResult_remote_media" class="rw-probe-box t-error-shake" role="status" aria-live="polite" hidden></div>
        </form>

        <div class="rw-setup-actions t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-right">
            <button type="button" id="mediaRemoteTestBtn" class="rw-btn">Verify Storage</button>
            <button type="button" id="mediaRemoteNextBtn" class="rw-setup-cta-primary">Continue to Sync & Security</button>
          </div>
        </div>
      </section>

      <!-- STEP 10: LOCAL DIRECTORY STORAGE -->
      <section id="setup-step-media-local" class="rw-setup-step" data-step="media-local" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Local Directory Storage</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Save optimized WebP covers, icons, and attachments to disk and serve them directly from this connector.</p>

        <form id="formMediaLocal" class="rw-setup-panel t-stagger-item" style="--stagger-idx: 2;" novalidate>
          <div class="rw-setup-fields">
            <div class="rw-setup-field t-input-wrap" id="wrap_wiz_localMediaDir">
              <label for="wiz_localMediaDir" class="rw-setup-label">Local Media Directory Path</label>
              <input type="text" id="wiz_localMediaDir" class="rw-input t-input t-error-shake" placeholder="~/chrono-connector/media" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_localMediaDir" required />
              <p id="err_wiz_localMediaDir" class="t-error-msg"></p>
            </div>

            <div class="rw-setup-field">
              <label for="wiz_localMediaBaseUrl" class="rw-setup-label">Public Media Base URL</label>
              <input type="url" id="wiz_localMediaBaseUrl" class="rw-input" placeholder="http://127.0.0.1:4789" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Always encode lossless WebP</span>
                <span class="rw-setup-toggle-desc">Re-encode raster assets locally into lossless WebP before saving</span>
              </div>
              <button type="button" id="wiz_sw_local_mediaAlwaysWebp" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Always encode lossless WebP"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Sanitize SVG uploads</span>
                <span class="rw-setup-toggle-desc">Strip inline scripts and unsafe attributes from vector graphics</span>
              </div>
              <button type="button" id="wiz_sw_local_mediaSvgSanitize" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Sanitize SVG uploads"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field">
                <label for="f_wizLocalCoverMaxWidth" class="rw-setup-label">Cover max width</label>
                <div class="rw-slider-wrap" id="sl_wizLocalCoverMaxWidth"></div>
              </div>
              <div class="rw-setup-field">
                <label for="f_wizLocalMaxUploadMb" class="rw-setup-label">Max upload size</label>
                <div class="rw-slider-wrap" id="sl_wizLocalMaxUploadMb"></div>
              </div>
            </div>
          </div>

          <div id="probeResult_local_media" class="rw-probe-box t-error-shake" role="status" aria-live="polite" hidden></div>
        </form>

        <div class="rw-setup-actions t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-right">
            <button type="button" id="mediaLocalTestBtn" class="rw-btn">Verify Directory</button>
            <button type="button" id="mediaLocalNextBtn" class="rw-setup-cta-primary">Continue to Sync & Security</button>
          </div>
        </div>
      </section>

      <!-- STEP 11: SYNC & SECURITY RULES -->
      <section id="setup-step-sync-rules" class="rw-setup-step" data-step="sync-rules" hidden inert>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Sync & Security Rules</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Tune local API access, batch flushing, snapshot caching, and startup behavior.</p>

        <form id="formSyncRules" class="rw-setup-panel t-stagger-item" style="--stagger-idx: 2;" novalidate>
          <div class="rw-setup-section-block">
            <h2 class="rw-setup-section-title">Access & Security</h2>
            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Require local API authentication</span>
                <span class="rw-setup-toggle-desc">Require a valid Bearer or agent API key on local REST calls</span>
              </div>
              <button type="button" id="wiz_sw_localAuthRequired" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Require local API authentication"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-grid-2">
              <div class="rw-setup-field">
                <div class="rw-setup-label-row">
                  <label for="wiz_defaultApiKey" class="rw-setup-label">Local API Key</label>
                  <span id="wizApiKeySavedBadge" class="rw-setup-saved-tag" hidden>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                    <span>Configured on disk</span>
                  </span>
                </div>
                <div class="rw-input-wrap">
                  <input type="password" id="wiz_defaultApiKey" class="rw-input" placeholder="chr_..." autocomplete="new-password" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" />
                  <button type="button" class="rw-eye-btn" data-toggle-secret="wiz_defaultApiKey" aria-pressed="false" aria-label="Show API key">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                </div>
                <span class="rw-setup-hint">Leave blank to keep the key saved on disk.</span>
              </div>

              <div class="rw-setup-field t-input-wrap" id="wrap_wiz_listenAddr">
                <label for="wiz_listenAddr" class="rw-setup-label">Local Listen Address</label>
                <input type="text" id="wiz_listenAddr" class="rw-input t-input t-error-shake" placeholder="127.0.0.1:4789" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-invalid="false" data-error="err_wiz_listenAddr" required />
                <p id="err_wiz_listenAddr" class="t-error-msg"></p>
              </div>
            </div>
          </div>

          <div class="rw-setup-section-block">
            <h2 class="rw-setup-section-title">Sync & System Behavior</h2>
            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Automatic queue flush</span>
                <span class="rw-setup-toggle-desc">Flush buffered telemetry batches periodically in the background</span>
              </div>
              <button type="button" id="wiz_sw_autoFlushEnabled" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Automatic queue flush"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-field">
              <label for="f_wizFlushIntervalSecs" class="rw-setup-label">Flush interval</label>
              <div class="rw-slider-wrap" id="sl_wizFlushIntervalSecs"></div>
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Snapshot response cache</span>
                <span class="rw-setup-toggle-desc">Serve repeated read requests directly from in-memory cache</span>
              </div>
              <button type="button" id="wiz_sw_enableCache" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Snapshot response cache"><span class="rw-switch-thumb"></span></button>
            </div>

            <div class="rw-setup-toggle-row">
              <div class="rw-setup-toggle-copy">
                <span class="rw-setup-toggle-title">Start connector with Windows</span>
                <span class="rw-setup-toggle-desc">Launch Chrono Connector automatically when signing in to Windows</span>
              </div>
              <button type="button" id="wiz_sw_autostart" class="rw-switch rw-setup-switch" role="switch" aria-checked="true" aria-label="Start connector with Windows"><span class="rw-switch-thumb"></span></button>
            </div>
          </div>
        </form>

        <div class="rw-setup-actions t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-right">
            <button type="button" id="syncRulesNextBtn" class="rw-setup-cta-primary">Continue to Review</button>
          </div>
        </div>
      </section>

      <!-- STEP 12: CONFIGURATION READY SUMMARY -->
      <section id="setup-step-summary" class="rw-setup-step" data-step="summary" hidden inert>
        <div id="summarySuccessCheck" class="t-success-check rw-setup-hero-check" data-state="out" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7"/>
          </svg>
        </div>
        <h1 class="rw-setup-h1 t-stagger-item" style="--stagger-idx: 0;" tabindex="-1">Configuration Ready</h1>
        <p class="rw-setup-lead t-stagger-item" style="--stagger-idx: 1;">Review your selected database, media pipeline, and runtime defaults before applying settings.</p>

        <div class="rw-summary-grid t-stagger-item" style="--stagger-idx: 2;">
          <div class="rw-summary-tile">
            <div class="rw-summary-head">Database Backend & Target</div>
            <div class="rw-summary-list" id="summaryDbList"></div>
          </div>

          <div class="rw-summary-tile">
            <div class="rw-summary-head">Media Storage & Optimization</div>
            <div class="rw-summary-list" id="summaryMediaList"></div>
          </div>

          <div class="rw-summary-tile full">
            <div class="rw-summary-head">Sync & Access Summary</div>
            <div class="rw-summary-list" id="summarySyncList"></div>
          </div>

          <div class="rw-summary-tile full">
            <div class="rw-setup-label-row">
              <div class="rw-summary-head">Final Check</div>
              <button type="button" id="summaryCheckBtn" class="rw-btn">Run Final Check</button>
            </div>
            <div id="summaryValidationBanner" class="rw-probe-box t-error-shake" role="status" aria-live="polite" hidden></div>
          </div>
        </div>

        <div class="rw-setup-actions wide t-stagger-item" style="--stagger-idx: 3;">
          <div class="rw-setup-actions-right">
            <button type="button" id="summaryCompleteBtn" class="rw-setup-cta-primary">Save & Open Overview</button>
          </div>
        </div>
      </section>
    </div>
  </div>
</section>
"####;

pub const SETUP_JS: &str = r####"
(function () {
  const STEP_ORDER = {
    "why": 0,
    "initial": 1,
    "import-preview": 2,
    "db-choice": 2,
    "db-cloud": 3,
    "db-local": 3,
    "db-offline": 3,
    "media-choice": 4,
    "media-remote": 5,
    "media-local": 5,
    "sync-rules": 6,
    "summary": 7
  };

  const SUBCONFIG_META = {
    "import-preview": { label: "Import Review", index: 1, total: 2 },
    "db-cloud": { label: "Step 1 of 4: Database", index: 1, total: 4 },
    "db-local": { label: "Step 1 of 4: Database", index: 1, total: 4 },
    "db-offline": { label: "Step 1 of 4: Database", index: 1, total: 4 },
    "media-remote": { label: "Step 2 of 4: Media Storage", index: 2, total: 4 },
    "media-local": { label: "Step 2 of 4: Media Storage", index: 2, total: 4 },
    "sync-rules": { label: "Step 3 of 4: Sync & Security", index: 3, total: 4 },
    "summary": { label: "Step 4 of 4: Review", index: 4, total: 4 }
  };

  const LOCAL_DB_PORTS = {
    postgres: "5432",
    mysql: "3306",
    mongodb: "27017",
    custom: "8080"
  };

  const WIZARD_SLIDERS = [
    { key: "wizMaxQueueSize", min: 10, max: 10000, step: 1, unit: "ev", label: "Max offline queue size" },
    { key: "wizRemoteCoverMaxWidth", min: 640, max: 4096, step: 1, unit: "px", label: "Remote cover max width" },
    { key: "wizRemoteMaxUploadMb", min: 1, max: 50, step: 1, unit: "MB", label: "Remote max upload size" },
    { key: "wizLocalCoverMaxWidth", min: 640, max: 4096, step: 1, unit: "px", label: "Local cover max width" },
    { key: "wizLocalMaxUploadMb", min: 1, max: 50, step: 1, unit: "MB", label: "Local max upload size" },
    { key: "wizFlushIntervalSecs", min: 2, max: 3600, step: 1, unit: "s", label: "Flush interval" }
  ];

  const wizardState = {
    initialized: false,
    currentStep: "why",
    fromDashboard: false,
    alreadyConfigured: false,
    dbBranch: "cloud",
    mediaBranch: "remote",
    dbCloudProvider: "supabase",
    dbLocalProvider: "postgres",
    mediaRemoteProvider: "supabase",
    portEditedByUser: false,
    importFileName: "",
    importRawJson: "",
    importDetectedType: "",
    importDbMode: "cloud",
    importSecretKeyFallback: "",
    importWarnings: [],
    importSbKeyIncluded: false,
    importApiKeyIncluded: false,
    bools: {
      offlineQueueEnabled: true,
      strictLocalOnly: true,
      mediaAlwaysWebp: true,
      mediaSvgSanitize: true,
      localAuthRequired: true,
      autoFlushEnabled: true,
      enableCache: true,
      autostart: true
    }
  };

  let dragDepth = 0;

  function byId(id) {
    return document.getElementById(id);
  }

  function safeEsc(val) {
    if (typeof esc === "function") return esc(val);
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function notifyToast(msg) {
    if (typeof toast === "function") toast(msg);
  }

  function deriveNeighborPath(configFilePath, filename, fallback) {
    const raw = String(configFilePath || "").trim();
    if (!raw) return fallback;
    const sep = raw.includes("\\") ? "\\" : "/";
    const idx = Math.max(raw.lastIndexOf("/"), raw.lastIndexOf("\\"));
    if (idx <= 0) return fallback;
    return raw.slice(0, idx + 1) + filename;
  }

  function calibrateCheckPath(wrapper) {
    if (!wrapper) return;
    const paths = wrapper.querySelectorAll("svg path, svg polyline");
    paths.forEach((p) => {
      if (typeof p.getTotalLength === "function") {
        try {
          const len = Math.ceil(p.getTotalLength()) + 1;
          p.style.strokeDasharray = String(len);
          p.style.strokeDashoffset = String(len);
        } catch {}
      }
    });
  }

  function triggerSuccessCheck(wrapper) {
    if (!wrapper) return;
    calibrateCheckPath(wrapper);
    wrapper.setAttribute("data-state", "out");
    void wrapper.offsetWidth;
    wrapper.setAttribute("data-state", "in");
  }

  function createInlineCheckEl(sizePx) {
    const s = sizePx || 18;
    const span = document.createElement("span");
    span.className = "t-success-check";
    span.setAttribute("data-state", "out");
    span.setAttribute("aria-hidden", "true");
    span.innerHTML =
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M5 12.5l4.5 4.5L19 7"/>' +
      "</svg>";
    return span;
  }

  function triggerShake(el) {
    if (!el) return;
    el.classList.remove("is-shaking");
    void el.offsetWidth;
    el.classList.add("is-shaking");
    setTimeout(() => {
      el.classList.remove("is-shaking");
    }, 320);
  }

  function setFieldError(inputId, msg) {
    const input = byId(inputId);
    if (!input) return;
    const wrap = input.closest(".t-input-wrap");
    const errId = input.dataset.error || ("err_" + inputId);
    const errEl = byId(errId);
    const hasErr = Boolean(msg);
    input.setAttribute("aria-invalid", hasErr ? "true" : "false");
    input.classList.toggle("is-error", hasErr);
    if (wrap) wrap.classList.toggle("is-error", hasErr);
    if (errEl) {
      errEl.textContent = msg || "";
      errEl.classList.toggle("is-visible", hasErr);
    }
    if (hasErr) {
      input.setAttribute("aria-describedby", errId);
      triggerShake(input);
    } else {
      input.removeAttribute("aria-describedby");
    }
  }

  function clearStepErrors(stepId) {
    const step = byId("setup-step-" + stepId);
    if (!step) return;
    step.querySelectorAll("input[data-error]").forEach((inp) => {
      setFieldError(inp.id, "");
    });
  }

  function renderProbeBanner(bannerKey, status, title, subText, latencyMs) {
    const box = byId("probeResult_" + bannerKey);
    if (!box) return;
    if (status === "clear") {
      box.hidden = true;
      box.className = "rw-probe-box t-error-shake";
      box.innerHTML = "";
      return;
    }

    box.hidden = false;
    box.className = "rw-probe-box t-error-shake " + (status === "ok" ? "is-ok" : status === "err" ? "is-err" : "");
    box.innerHTML = "";

    const main = document.createElement("div");
    main.className = "rw-probe-main";

    if (status === "ok") {
      const chk = createInlineCheckEl(18);
      main.appendChild(chk);
      requestAnimationFrame(() => triggerSuccessCheck(chk));
    } else if (status === "err") {
      const ico = document.createElement("span");
      ico.setAttribute("aria-hidden", "true");
      ico.innerHTML =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fca5a5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>' +
        "</svg>";
      main.appendChild(ico);
    }

    const txt = document.createElement("div");
    txt.className = "rw-probe-text";
    const tEl = document.createElement("span");
    tEl.className = "rw-probe-title";
    tEl.textContent = title || "";
    txt.appendChild(tEl);
    if (subText) {
      const sEl = document.createElement("span");
      sEl.className = "rw-probe-sub";
      sEl.textContent = subText;
      txt.appendChild(sEl);
    }
    main.appendChild(txt);
    box.appendChild(main);

    if (latencyMs !== null && latencyMs !== undefined && Number.isFinite(Number(latencyMs))) {
      const lat = document.createElement("span");
      lat.className = "rw-probe-latency";
      lat.textContent = Math.round(Number(latencyMs)) + " ms";
      box.appendChild(lat);
    }

    if (status === "err") {
      triggerShake(box);
    }
  }

  async function runProbe(bannerKey, probeTarget, payload, triggerBtn) {
    if (triggerBtn) triggerBtn.disabled = true;
    renderProbeBanner(bannerKey, "pending", "Testing connection...", "Checking reachability and credentials.");
    try {
      const res = await fetch("/connector/setup/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({ target: probeTarget }, payload))
      });
      const data = await res.json().catch(() => ({}));
      const passed = res.ok && (data.reachable !== undefined ? Boolean(data.reachable) : (data.writable !== undefined ? Boolean(data.writable) : Boolean(data.ok)));
      if (passed) {
        const detail = data.message || data.details || (data.assetCount !== undefined ? ("Writable directory, " + data.assetCount + " assets found") : "Reachable and ready.");
        renderProbeBanner(bannerKey, "ok", "Connection verified", detail, data.latencyMs);
        return true;
      } else {
        const errMsg = data.message || data.error || "Could not verify target. Check host, path, or credentials.";
        renderProbeBanner(bannerKey, "err", "Verification failed", errMsg, data.latencyMs);
        return false;
      }
    } catch (err) {
      renderProbeBanner(bannerKey, "err", "Request failed", String(err && err.message ? err.message : "Connector request did not complete."));
      return false;
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }

  function setWizardSwitch(elId, key, val, fromUser) {
    wizardState.bools[key] = Boolean(val);
    const str = wizardState.bools[key] ? "true" : "false";
    const targets = [];
    if (elId) {
      const el = byId(elId);
      if (el) targets.push(el);
    }
    if (key === "mediaAlwaysWebp") {
      const r = byId("wiz_sw_remote_mediaAlwaysWebp");
      const l = byId("wiz_sw_local_mediaAlwaysWebp");
      if (r && !targets.includes(r)) targets.push(r);
      if (l && !targets.includes(l)) targets.push(l);
    } else if (key === "mediaSvgSanitize") {
      const r = byId("wiz_sw_remote_mediaSvgSanitize");
      const l = byId("wiz_sw_local_mediaSvgSanitize");
      if (r && !targets.includes(r)) targets.push(r);
      if (l && !targets.includes(l)) targets.push(l);
    }

    targets.forEach((btn) => {
      if (fromUser) btn.classList.add("is-init");
      else btn.classList.remove("is-init");
      btn.setAttribute("aria-checked", str);
    });
  }

  function syncMediaSlidersFrom(sourcePrefix) {
    const wKey = sourcePrefix === "local" ? "wizLocalCoverMaxWidth" : "wizRemoteCoverMaxWidth";
    const mKey = sourcePrefix === "local" ? "wizLocalMaxUploadMb" : "wizRemoteMaxUploadMb";
    const otherW = sourcePrefix === "local" ? "wizRemoteCoverMaxWidth" : "wizLocalCoverMaxWidth";
    const otherM = sourcePrefix === "local" ? "wizRemoteMaxUploadMb" : "wizLocalMaxUploadMb";
    if (typeof sliderRegistry === "object") {
      if (sliderRegistry[wKey] && sliderRegistry[otherW]) {
        sliderRegistry[otherW].setValue(sliderRegistry[wKey].getValue());
      }
      if (sliderRegistry[mKey] && sliderRegistry[otherM]) {
        sliderRegistry[otherM].setValue(sliderRegistry[mKey].getValue());
      }
    }
  }

  function getSliderVal(key, fallback) {
    if (typeof sliderRegistry === "object" && sliderRegistry[key]) {
      return sliderRegistry[key].getValue();
    }
    const inp = byId("f_" + key);
    if (inp && inp.value !== "") {
      const n = Number(inp.value);
      if (Number.isFinite(n)) return n;
    }
    return fallback;
  }

  function setSliderVal(key, val) {
    if (typeof sliderRegistry === "object" && sliderRegistry[key]) {
      sliderRegistry[key].setValue(val);
    }
  }

  function updateProviderVisibility() {
    const localProv = wizardState.dbLocalProvider;
    const httpWrap = byId("wiz_localHttpWrap");
    const httpLabel = byId("lbl_wiz_localHttpUrl");
    if (httpWrap) {
      const isHttp = localProv === "custom";
      httpWrap.style.opacity = isHttp ? "1" : "0.86";
      if (httpLabel) {
        httpLabel.textContent = isHttp ? "Local HTTP Endpoint URL" : "Optional HTTP Endpoint URL";
      }
    }

    const mediaProv = wizardState.mediaRemoteProvider;
    const sbBucketWrap = byId("wrap_wiz_supabaseBucket");
    const sbPathWrap = byId("wiz_supabaseStoragePathWrap");
    const s3Wrap = byId("wiz_mediaS3EndpointWrap");
    const s3CredsWrap = byId("wiz_mediaS3CredsWrap");
    const mediaSbAuthWrap = byId("wiz_mediaRemoteSupabaseAuthWrap");
    const isSupabaseStorage = mediaProv === "supabase";
    const isS3OrR2 = mediaProv === "r2" || mediaProv === "s3";
    if (sbBucketWrap) sbBucketWrap.hidden = isS3OrR2;
    if (sbPathWrap) sbPathWrap.hidden = !isSupabaseStorage;
    if (s3Wrap) s3Wrap.hidden = isSupabaseStorage;
    if (s3CredsWrap) s3CredsWrap.hidden = !isS3OrR2;
    if (mediaSbAuthWrap) {
      const showAuth = isSupabaseStorage && wizardState.dbBranch !== "cloud";
      mediaSbAuthWrap.hidden = !showAuth;
      if (showAuth) {
        const mUrl = byId("wiz_mediaSupabaseUrl");
        const cUrl = byId("wiz_supabaseUrl");
        if (mUrl && !mUrl.value.trim() && cUrl && cUrl.value.trim()) {
          mUrl.value = cUrl.value.trim();
        }
      }
    }
  }

  function updateTopControls(stepName) {
    const rank = STEP_ORDER[stepName] ?? 0;
    const backBtn = byId("setupBackBtn");
    const exitBtn = byId("setupExitBtn");
    const ind = byId("setupStepIndicator");
    const dotsEl = byId("setupStepDots");
    const labelEl = byId("setupStepLabel");

    if (backBtn) {
      backBtn.hidden = rank < 1;
    }
    if (exitBtn) {
      exitBtn.hidden = !(wizardState.fromDashboard || wizardState.alreadyConfigured);
    }

    const meta = SUBCONFIG_META[stepName];
    if (ind && dotsEl && labelEl) {
      if (!meta) {
        ind.hidden = true;
      } else {
        ind.hidden = false;
        labelEl.textContent = meta.label;
        dotsEl.innerHTML = "";
        for (let i = 1; i <= meta.total; i++) {
          const dot = document.createElement("span");
          dot.className = "rw-setup-dot" + (i < meta.index ? " is-done" : i === meta.index ? " is-current" : "");
          dotsEl.appendChild(dot);
        }
      }
    }
  }

  function getBackTarget(stepName) {
    switch (stepName) {
      case "initial": return "why";
      case "import-preview": return "initial";
      case "db-choice": return "initial";
      case "db-cloud":
      case "db-local":
      case "db-offline": return "db-choice";
      case "media-choice":
        if (wizardState.dbBranch === "local") return "db-local";
        if (wizardState.dbBranch === "offline") return "db-offline";
        return "db-cloud";
      case "media-remote":
      case "media-local": return "media-choice";
      case "sync-rules":
        return wizardState.mediaBranch === "local" ? "media-local" : "media-remote";
      case "summary": return "sync-rules";
      default: return "why";
    }
  }

  function goToStep(nextStep, explicitDir, skipFocus) {
    const stage = byId("setupStage");
    if (!stage) return;
    if (STEP_ORDER[nextStep] === undefined) nextStep = "why";

    const prevStep = wizardState.currentStep;
    const dir = explicitDir || ((STEP_ORDER[nextStep] ?? 0) >= (STEP_ORDER[prevStep] ?? 0) ? "forward" : "back");
    stage.setAttribute("data-dir", dir);

    const steps = stage.querySelectorAll(".rw-setup-step");
    let targetEl = null;
    steps.forEach((sec) => {
      const isTarget = sec.dataset.step === nextStep;
      sec.classList.remove("is-active");
      if (isTarget) {
        targetEl = sec;
      } else {
        sec.hidden = true;
        sec.inert = true;
      }
    });

    wizardState.currentStep = nextStep;
    updateTopControls(nextStep);
    updateProviderVisibility();

    if (nextStep === "summary") {
      populateSummaryView();
    }

    if (targetEl) {
      targetEl.hidden = false;
      targetEl.inert = false;
      void targetEl.offsetWidth;
      targetEl.classList.add("is-active");

      const scroller = byId("setupShell");
      if (scroller) scroller.scrollTop = 0;

      if (nextStep === "summary") {
        const heroCheck = byId("summarySuccessCheck");
        requestAnimationFrame(() => triggerSuccessCheck(heroCheck));
      }

      if (!skipFocus) {
        const h1 = targetEl.querySelector("h1.rw-setup-h1");
        if (h1 && typeof h1.focus === "function") {
          h1.focus({ preventScroll: true });
        }
      }
    }
  }

  function isValidUrlString(raw) {
    const v = String(raw || "").trim();
    if (!v) return false;
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }

  function validateCloudStep() {
    clearStepErrors("db-cloud");
    const urlVal = (byId("wiz_supabaseUrl")?.value || "").trim();
    if (!isValidUrlString(urlVal)) {
      setFieldError("wiz_supabaseUrl", "Enter a valid HTTP or HTTPS endpoint URL.");
      byId("wiz_supabaseUrl")?.focus();
      return false;
    }
    const keyVal = (byId("wiz_supabaseSecretKey")?.value || "").trim();
    const hasSavedKey = Boolean(typeof currentConfig === "object" && currentConfig && currentConfig.supabaseSecretKeySet);
    if (!keyVal && !hasSavedKey) {
      setFieldError("wiz_supabaseSecretKey", "Enter a secret key to authenticate remote requests.");
      byId("wiz_supabaseSecretKey")?.focus();
      return false;
    }
    return true;
  }

  function validateLocalDbStep() {
    clearStepErrors("db-local");
    const hostVal = (byId("wiz_localHost")?.value || "").trim();
    const portVal = (byId("wiz_localPort")?.value || "").trim();
    const portNum = Number(portVal);
    if (!hostVal) {
      setFieldError("wiz_localHost", "Enter a local host or IP address such as 127.0.0.1.");
      byId("wiz_localHost")?.focus();
      return false;
    }
    if (!/^\d+$/.test(portVal) || portNum < 1 || portNum > 65535) {
      setFieldError("wiz_localPort", "Enter a valid port between 1 and 65535.");
      byId("wiz_localPort")?.focus();
      return false;
    }
    const httpUrl = (byId("wiz_localHttpUrl")?.value || "").trim();
    if ((wizardState.dbLocalProvider === "custom" && !isValidUrlString(httpUrl)) || (httpUrl && !isValidUrlString(httpUrl))) {
      setFieldError("wiz_localHttpUrl", "Enter a valid HTTP or HTTPS local URL.");
      byId("wiz_localHttpUrl")?.focus();
      return false;
    }
    return true;
  }

  function validateOfflineStep() {
    clearStepErrors("db-offline");
    const pathVal = (byId("wiz_sqlitePath")?.value || "").trim();
    if (!pathVal) {
      setFieldError("wiz_sqlitePath", "Specify a local file path for the SQLite database.");
      byId("wiz_sqlitePath")?.focus();
      return false;
    }
    return true;
  }

  function validateMediaRemoteStep() {
    clearStepErrors("media-remote");
    if (wizardState.mediaRemoteProvider === "supabase") {
      const bucket = (byId("wiz_supabaseBucket")?.value || "").trim();
      if (!bucket) {
        setFieldError("wiz_supabaseBucket", "Enter a target bucket or container name.");
        byId("wiz_supabaseBucket")?.focus();
        return false;
      }
      if (wizardState.dbBranch !== "cloud") {
        const sbUrl = (byId("wiz_mediaSupabaseUrl")?.value || "").trim();
        if (!isValidUrlString(sbUrl)) {
          setFieldError("wiz_mediaSupabaseUrl", "Enter a valid Supabase endpoint URL for remote object storage.");
          byId("wiz_mediaSupabaseUrl")?.focus();
          return false;
        }
        const mKey = (byId("wiz_mediaSupabaseSecretKey")?.value || "").trim();
        const hasSavedKey = Boolean(typeof currentConfig === "object" && currentConfig && currentConfig.supabaseSecretKeySet);
        if (!mKey && !hasSavedKey) {
          setFieldError("wiz_mediaSupabaseSecretKey", "Enter a Supabase secret key for bucket access.");
          byId("wiz_mediaSupabaseSecretKey")?.focus();
          return false;
        }
      }
    } else if (wizardState.mediaRemoteProvider === "r2" || wizardState.mediaRemoteProvider === "s3") {
      const s3Url = (byId("wiz_mediaS3Endpoint")?.value || "").trim();
      if (!isValidUrlString(s3Url)) {
        setFieldError("wiz_mediaS3Endpoint", "Enter a valid R2 or S3 endpoint URL.");
        byId("wiz_mediaS3Endpoint")?.focus();
        return false;
      }
      const s3Bucket = (byId("wiz_mediaS3Bucket")?.value || "").trim();
      if (!s3Bucket) {
        setFieldError("wiz_mediaS3Bucket", "Enter the target R2 or S3 bucket name.");
        byId("wiz_mediaS3Bucket")?.focus();
        return false;
      }
      const ak = (byId("wiz_mediaS3AccessKeyId")?.value || "").trim();
      if (!ak) {
        setFieldError("wiz_mediaS3AccessKeyId", "Enter your R2 or S3 access key ID.");
        byId("wiz_mediaS3AccessKeyId")?.focus();
        return false;
      }
      const sk = (byId("wiz_mediaS3SecretAccessKey")?.value || "").trim();
      const hasSavedS3Key = Boolean(typeof currentConfig === "object" && currentConfig && currentConfig.mediaS3SecretAccessKeySet);
      if (!sk && !hasSavedS3Key) {
        setFieldError("wiz_mediaS3SecretAccessKey", "Enter your R2 or S3 secret access key.");
        byId("wiz_mediaS3SecretAccessKey")?.focus();
        return false;
      }
    } else {
      const bucket = (byId("wiz_supabaseBucket")?.value || "").trim();
      if (!bucket) {
        setFieldError("wiz_supabaseBucket", "Enter a target container name.");
        byId("wiz_supabaseBucket")?.focus();
        return false;
      }
      const s3Url = (byId("wiz_mediaS3Endpoint")?.value || "").trim();
      if (!isValidUrlString(s3Url)) {
        setFieldError("wiz_mediaS3Endpoint", "Enter a valid storage endpoint URL.");
        byId("wiz_mediaS3Endpoint")?.focus();
        return false;
      }
    }
    return true;
  }

  function validateMediaLocalStep() {
    clearStepErrors("media-local");
    const dirVal = (byId("wiz_localMediaDir")?.value || "").trim();
    if (!dirVal) {
      setFieldError("wiz_localMediaDir", "Specify a local directory path for storing optimized media.");
      byId("wiz_localMediaDir")?.focus();
      return false;
    }
    return true;
  }

  function validateSyncRulesStep() {
    clearStepErrors("sync-rules");
    const addr = (byId("wiz_listenAddr")?.value || "").trim();
    if (!addr || !addr.includes(":")) {
      setFieldError("wiz_listenAddr", "Enter a valid host and port such as 127.0.0.1:4789.");
      byId("wiz_listenAddr")?.focus();
      return false;
    }
    return true;
  }

  function buildWizardCompletePayload() {
    const isCloud = wizardState.dbBranch === "cloud";
    const isLocal = wizardState.dbBranch === "local";
    const isOffline = wizardState.dbBranch === "offline";
    const isRemoteMedia = wizardState.mediaBranch === "remote";

    const coverMaxW = getSliderVal(isRemoteMedia ? "wizRemoteCoverMaxWidth" : "wizLocalCoverMaxWidth", 2560);
    const maxUploadMb = getSliderVal(isRemoteMedia ? "wizRemoteMaxUploadMb" : "wizLocalMaxUploadMb", 15);

    const effectiveSupabaseUrl = isCloud
      ? (byId("wiz_supabaseUrl")?.value || "").trim()
      : (isRemoteMedia && wizardState.mediaRemoteProvider === "supabase")
        ? ((byId("wiz_mediaSupabaseUrl")?.value || "").trim() || (byId("wiz_supabaseUrl")?.value || "").trim())
        : ((typeof currentConfig === "object" && currentConfig && currentConfig.supabaseUrl) ? String(currentConfig.supabaseUrl) : "");

    const payload = {
      setupCompleted: true,
      dbBackend: wizardState.dbBranch,
      dbProvider: isCloud ? wizardState.dbCloudProvider : isLocal ? wizardState.dbLocalProvider : "sqlite",
      mediaBackend: wizardState.mediaBranch,
      mediaProvider: isRemoteMedia ? wizardState.mediaRemoteProvider : "local",
      listenAddr: (byId("wiz_listenAddr")?.value || "127.0.0.1:4789").trim(),
      dashboardUrl: (byId("wiz_dashboardUrl")?.value || "").trim(),
      publicMediaBaseUrl: (isRemoteMedia ? (byId("wiz_publicMediaBaseUrl")?.value || "") : (byId("wiz_localMediaBaseUrl")?.value || "")).trim(),
      supabaseUrl: effectiveSupabaseUrl,
      supabaseRestPath: (byId("wiz_supabaseRestPath")?.value || "/rest/v1").trim(),
      supabaseStoragePath: (byId("wiz_supabaseStoragePath")?.value || "/storage/v1").trim(),
      supabaseBucket: (byId("wiz_supabaseBucket")?.value || "chrono-media").trim(),
      defaultWorkspaceId: (byId("wiz_defaultWorkspaceId")?.value || "").trim() || null,
      localOfflineMode: isOffline,
      strictLocalOnly: Boolean(wizardState.bools.strictLocalOnly),
      offlineQueueEnabled: Boolean(wizardState.bools.offlineQueueEnabled),
      maxQueueSize: getSliderVal("wizMaxQueueSize", 500),
      localAuthRequired: Boolean(wizardState.bools.localAuthRequired),
      autoFlushEnabled: Boolean(wizardState.bools.autoFlushEnabled),
      flushIntervalSecs: getSliderVal("wizFlushIntervalSecs", 12),
      enableCache: Boolean(wizardState.bools.enableCache),
      autostart: Boolean(wizardState.bools.autostart),
      mediaAlwaysWebp: Boolean(wizardState.bools.mediaAlwaysWebp),
      mediaSvgSanitize: Boolean(wizardState.bools.mediaSvgSanitize),
      mediaCoverMaxWidth: coverMaxW,
      mediaMaxUploadMb: maxUploadMb,
      sqlitePath: (byId("wiz_sqlitePath")?.value || "").trim(),
      mediaS3Endpoint: (byId("wiz_mediaS3Endpoint")?.value || "").trim(),
      mediaS3Bucket: (byId("wiz_mediaS3Bucket")?.value || "").trim(),
      mediaS3Region: (byId("wiz_mediaS3Region")?.value || "auto").trim(),
      mediaS3PublicUrl: (byId("wiz_mediaS3PublicUrl")?.value || "").trim(),
      mediaS3AccessKeyId: (byId("wiz_mediaS3AccessKeyId")?.value || "").trim(),
      localMediaDir: (byId("wiz_localMediaDir")?.value || "").trim(),
      localDbHost: (byId("wiz_localHost")?.value || "127.0.0.1").trim(),
      localDbPort: Number((byId("wiz_localPort")?.value || "5432").trim()) || 5432,
      localDbName: (byId("wiz_localDbName")?.value || "chrono").trim(),
      localDbUser: (byId("wiz_localUser")?.value || "postgres").trim(),
      localDbUrl: (byId("wiz_localHttpUrl")?.value || "").trim()
    };

    const localPass = (byId("wiz_localPass")?.value || "").trim();
    if (localPass) payload.localDbPassword = localPass;

    const sbKey = isCloud
      ? (byId("wiz_supabaseSecretKey")?.value || "").trim()
      : (isRemoteMedia && wizardState.mediaRemoteProvider === "supabase")
        ? ((byId("wiz_mediaSupabaseSecretKey")?.value || "").trim() || (byId("wiz_supabaseSecretKey")?.value || "").trim())
        : "";
    if (sbKey) payload.supabaseSecretKey = sbKey;

    const apiKey = (byId("wiz_defaultApiKey")?.value || "").trim();
    if (apiKey) payload.defaultApiKey = apiKey;

    const s3Secret = (byId("wiz_mediaS3SecretAccessKey")?.value || "").trim();
    if (s3Secret) payload.mediaS3SecretAccessKey = s3Secret;

    return payload;
  }

  function addSummaryRow(listEl, keyText, valText) {
    const row = document.createElement("div");
    row.className = "rw-summary-item";
    const k = document.createElement("span");
    k.className = "rw-summary-k";
    k.textContent = keyText;
    const v = document.createElement("span");
    v.className = "rw-summary-v";
    v.textContent = valText || "-";
    v.title = valText || "";
    row.appendChild(k);
    row.appendChild(v);
    listEl.appendChild(row);
  }

  function populateSummaryView() {
    const dbList = byId("summaryDbList");
    const mediaList = byId("summaryMediaList");
    const syncList = byId("summarySyncList");
    if (!dbList || !mediaList || !syncList) return;

    const data = buildWizardCompletePayload();
    dbList.innerHTML = "";
    mediaList.innerHTML = "";
    syncList.innerHTML = "";

    if (wizardState.dbBranch === "cloud") {
      addSummaryRow(dbList, "Mode", "Cloud (" + wizardState.dbCloudProvider + ")");
      addSummaryRow(dbList, "Endpoint", data.supabaseUrl || "Not set");
      addSummaryRow(dbList, "Workspace", data.defaultWorkspaceId || "Auto");
    } else if (wizardState.dbBranch === "local") {
      addSummaryRow(dbList, "Engine", wizardState.dbLocalProvider);
      addSummaryRow(dbList, "Address", data.localDbHost + ":" + data.localDbPort);
      addSummaryRow(dbList, "Database", data.localDbName);
    } else {
      addSummaryRow(dbList, "Mode", "Offline SQLite");
      addSummaryRow(dbList, "File path", data.sqlitePath || "Default");
      addSummaryRow(dbList, "Queue cap", String(data.maxQueueSize) + " events");
    }

    if (wizardState.mediaBranch === "remote") {
      addSummaryRow(mediaList, "Target", "Remote (" + wizardState.mediaRemoteProvider + ")");
      const effectiveBucket = (wizardState.mediaRemoteProvider === "r2" || wizardState.mediaRemoteProvider === "s3")
        ? (data.mediaS3Bucket || "chrono-assets")
        : (data.supabaseBucket || "chrono-media");
      addSummaryRow(mediaList, "Bucket", effectiveBucket);
      addSummaryRow(mediaList, "WebP / Max", (data.mediaAlwaysWebp ? "Lossless WebP" : "Original") + ", " + data.mediaCoverMaxWidth + "px / " + data.mediaMaxUploadMb + "MB");
    } else {
      addSummaryRow(mediaList, "Target", "Local Directory");
      addSummaryRow(mediaList, "Path", data.localMediaDir || "Default");
      addSummaryRow(mediaList, "WebP / Max", (data.mediaAlwaysWebp ? "Lossless WebP" : "Original") + ", " + data.mediaCoverMaxWidth + "px / " + data.mediaMaxUploadMb + "MB");
    }

    addSummaryRow(syncList, "Local listen address", data.listenAddr);
    addSummaryRow(syncList, "API authentication", data.localAuthRequired ? "Required" : "Disabled");
    addSummaryRow(syncList, "Queue flush", data.autoFlushEnabled ? ("Every " + data.flushIntervalSecs + "s") : "Manual");
    addSummaryRow(syncList, "Response cache", data.enableCache ? "Enabled" : "Disabled");
    addSummaryRow(syncList, "Windows autostart", data.autostart ? "Enabled" : "Disabled");

    const valBanner = byId("summaryValidationBanner");
    if (valBanner) {
      const hasSavedKey = Boolean(typeof currentConfig === "object" && currentConfig && currentConfig.supabaseSecretKeySet);
      if (wizardState.dbBranch === "cloud" && (!isValidUrlString(data.supabaseUrl) || (!data.supabaseSecretKey && !hasSavedKey))) {
        renderSummaryValidation("err", "Incomplete cloud settings", "Provide a valid Endpoint URL and Secret Key before saving.");
      } else {
        valBanner.hidden = true;
      }
    }
  }

  function renderSummaryValidation(status, title, subText, latencyMs) {
    const box = byId("summaryValidationBanner");
    if (!box) return;
    if (status === "clear") {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.className = "rw-probe-box t-error-shake " + (status === "ok" ? "is-ok" : status === "err" ? "is-err" : "");
    box.innerHTML = "";
    const main = document.createElement("div");
    main.className = "rw-probe-main";
    if (status === "ok") {
      const chk = createInlineCheckEl(18);
      main.appendChild(chk);
      requestAnimationFrame(() => triggerSuccessCheck(chk));
    }
    const txt = document.createElement("div");
    txt.className = "rw-probe-text";
    const t = document.createElement("span");
    t.className = "rw-probe-title";
    t.textContent = title;
    txt.appendChild(t);
    if (subText) {
      const s = document.createElement("span");
      s.className = "rw-probe-sub";
      s.textContent = subText;
      txt.appendChild(s);
    }
    main.appendChild(txt);
    box.appendChild(main);
    if (latencyMs !== null && latencyMs !== undefined && Number.isFinite(Number(latencyMs))) {
      const lat = document.createElement("span");
      lat.className = "rw-probe-latency";
      lat.textContent = Math.round(Number(latencyMs)) + " ms";
      box.appendChild(lat);
    }
    if (status === "err") triggerShake(box);
  }

  async function handleImportFile(file) {
    const dropZone = byId("importDropZone");
    const dropErr = byId("importDropError");
    if (!file) return;

    const lower = (file.name || "").toLowerCase();
    if (!lower.endsWith(".json") && file.type && file.type !== "application/json") {
      if (dropZone) {
        dropZone.classList.add("is-error");
        triggerShake(dropZone);
      }
      if (dropErr) {
        dropErr.textContent = "Unsupported file format. Select a .json configuration file.";
        dropErr.classList.add("is-visible");
      }
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      if (dropZone) {
        dropZone.classList.add("is-error");
        triggerShake(dropZone);
      }
      if (dropErr) {
        dropErr.textContent = "File exceeds the 2 MB limit for configuration imports.";
        dropErr.classList.add("is-visible");
      }
      return;
    }

    let rawText = "";
    let parsedLocal = null;
    try {
      rawText = await file.text();
      parsedLocal = JSON.parse(rawText);
    } catch {
      if (dropZone) {
        dropZone.classList.add("is-error");
        triggerShake(dropZone);
      }
      if (dropErr) {
        dropErr.textContent = "Invalid JSON syntax. Verify the file contents and try again.";
        dropErr.classList.add("is-visible");
      }
      return;
    }

    if (dropZone) dropZone.classList.remove("is-error");
    if (dropErr) {
      dropErr.textContent = "";
      dropErr.classList.remove("is-visible");
    }

    const importBtn = byId("setupImportBtn");
    if (importBtn) {
      importBtn.disabled = true;
      importBtn.textContent = "Reading...";
    }

    try {
      const res = await fetch("/connector/setup/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apply: false,
          fileName: file.name,
          content: rawText
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.valid === false) {
        const firstWarn = Array.isArray(data.warnings) && data.warnings[0] ? String(data.warnings[0]) : "";
        if (dropZone) {
          dropZone.classList.add("is-error");
          triggerShake(dropZone);
        }
        if (dropErr) {
          dropErr.textContent = data.error || firstWarn || "Unable to parse this configuration file.";
          dropErr.classList.add("is-visible");
        }
        return;
      }

      const cfg = data.fields || data.config || data.resolvedConfig || data.preview || {};
      wizardState.importFileName = data.fileName || data.filename || file.name;
      wizardState.importRawJson = rawText;
      wizardState.importSecretKeyFallback = (parsedLocal && typeof parsedLocal.supabaseSecretKey === "string") ? parsedLocal.supabaseSecretKey : "";
      wizardState.importDetectedType = data.detectedFormat || data.detectedType || data.schemaType || "connector-config";
      wizardState.importDbMode = cfg.localOfflineMode ? "offline" : (cfg.dbBackend || cfg.dbMode || "cloud");
      wizardState.importWarnings = Array.isArray(data.warnings) ? data.warnings : [];
      wizardState.importSbKeyIncluded = Boolean(cfg.supabaseSecretKeyIncluded ?? cfg.supabaseSecretKeySet ?? data.supabaseSecretKeyIncluded);
      wizardState.importApiKeyIncluded = Boolean(cfg.defaultApiKeyIncluded ?? cfg.defaultApiKeySet ?? data.defaultApiKeyIncluded);

      byId("importPreviewLead").textContent = "Detected " + wizardState.importDetectedType + ". Verify endpoints and secrets before connecting.";
      byId("impDetectedType").textContent = wizardState.importDetectedType;
      byId("impFileName").textContent = wizardState.importFileName;
      byId("impDbMode").textContent = cfg.localOfflineMode ? "Offline" : (cfg.dbBackend || cfg.dbMode || "Cloud");

      const warnList = byId("impWarningsList");
      if (warnList) {
        warnList.innerHTML = "";
        if (wizardState.importWarnings.length > 0) {
          wizardState.importWarnings.forEach((w) => {
            const li = document.createElement("li");
            li.textContent = String(w);
            warnList.appendChild(li);
          });
          warnList.hidden = false;
        } else {
          warnList.hidden = true;
        }
      }

      const sbTick = byId("impSbKeyTick");
      if (sbTick) {
        sbTick.className = "rw-cred-tick" + (wizardState.importSbKeyIncluded ? " is-ok" : "");
        sbTick.innerHTML = wizardState.importSbKeyIncluded
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg><span>Supabase Secret Key included</span>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>Supabase Secret Key missing</span>';
      }

      const apiTick = byId("impApiKeyTick");
      if (apiTick) {
        apiTick.className = "rw-cred-tick" + (wizardState.importApiKeyIncluded ? " is-ok" : "");
        apiTick.innerHTML = wizardState.importApiKeyIncluded
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg><span>CLI API Key included</span>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>CLI API Key missing</span>';
      }

      byId("imp_supabaseUrl").value = cfg.supabaseUrl || "";
      byId("imp_supabaseSecretKey").value = "";
      byId("imp_defaultWorkspaceId").value = cfg.defaultWorkspaceId || "";
      byId("imp_dashboardUrl").value = cfg.dashboardUrl || "";
      byId("imp_supabaseBucket").value = cfg.supabaseBucket || "chrono-media";
      byId("imp_listenAddr").value = cfg.listenAddr || "127.0.0.1:4789";

      const pp = data.previewProbe;
      if (pp && typeof pp === "object") {
        const ppOk = pp.reachable !== undefined ? Boolean(pp.reachable) : Boolean(pp.ok);
        renderProbeBanner("import", ppOk ? "ok" : "err", ppOk ? "Preview probe passed" : "Preview probe failed", pp.message || pp.error || "", pp.latencyMs);
      } else {
        renderProbeBanner("import", "clear");
      }

      goToStep("import-preview", "forward");
    } catch (err) {
      if (dropZone) {
        dropZone.classList.add("is-error");
        triggerShake(dropZone);
      }
      if (dropErr) {
        dropErr.textContent = String(err && err.message ? err.message : "Failed reading configuration file.");
        dropErr.classList.add("is-visible");
      }
    } finally {
      if (importBtn) {
        importBtn.disabled = false;
        importBtn.textContent = "Upload";
      }
    }
  }

  function bindInputClearing(stepId) {
    const step = byId("setup-step-" + stepId);
    if (!step) return;
    step.querySelectorAll("input[data-error]").forEach((inp) => {
      inp.addEventListener("input", () => {
        if (inp.getAttribute("aria-invalid") === "true") {
          setFieldError(inp.id, "");
        }
      });
    });
  }

  function mountSetupControls() {
    WIZARD_SLIDERS.forEach((spec) => {
      if (typeof mountChronoSlider === "function" && byId("sl_" + spec.key)) {
        mountChronoSlider(spec);
      }
    });

    if (typeof mountChronoSelect === "function") {
      if (!selectRegistry.wizDbCloudProviderSlot) {
        mountChronoSelect("wizDbCloudProviderSlot", {
          triggerId: "wizDbCloudProviderBtn",
          ariaLabel: "Cloud database provider",
          value: wizardState.dbCloudProvider,
          options: [
            { value: "supabase", label: "Supabase (PostgREST + Auth)", hint: "default" },
            { value: "managed_postgres", label: "Managed Postgres API" },
            { value: "nosql_http", label: "External NoSQL HTTP Endpoint" }
          ],
          onChange: (val) => {
            wizardState.dbCloudProvider = val;
          }
        });
      }

      if (!selectRegistry.wizDbLocalProviderSlot) {
        mountChronoSelect("wizDbLocalProviderSlot", {
          triggerId: "wizDbLocalProviderBtn",
          ariaLabel: "Local database engine",
          value: wizardState.dbLocalProvider,
          options: [
            { value: "postgres", label: "PostgreSQL", hint: "5432" },
            { value: "mysql", label: "MySQL", hint: "3306" },
            { value: "mongodb", label: "MongoDB", hint: "27017" },
            { value: "custom", label: "Custom Local HTTP Server", hint: "8080" }
          ],
          onChange: (val) => {
            wizardState.dbLocalProvider = val;
            if (!wizardState.portEditedByUser && LOCAL_DB_PORTS[val]) {
              const p = byId("wiz_localPort");
              if (p) p.value = LOCAL_DB_PORTS[val];
            }
            updateProviderVisibility();
          }
        });
      }

      if (!selectRegistry.wizMediaRemoteProviderSlot) {
        mountChronoSelect("wizMediaRemoteProviderSlot", {
          triggerId: "wizMediaRemoteProviderBtn",
          ariaLabel: "Remote media storage provider",
          value: wizardState.mediaRemoteProvider,
          options: [
            { value: "supabase", label: "Supabase Storage Bucket", hint: "default" },
            { value: "r2", label: "Cloudflare R2 (SigV4)", hint: "auto" },
            { value: "s3", label: "S3-Compatible Bucket" },
            { value: "custom", label: "Custom Media Endpoint" }
          ],
          onChange: (val) => {
            wizardState.mediaRemoteProvider = val;
            updateProviderVisibility();
          }
        });
      }
    }
  }

  function bindSetupEvents() {
    byId("setupBackBtn")?.addEventListener("click", () => {
      goToStep(getBackTarget(wizardState.currentStep), "back");
    });

    byId("setupExitBtn")?.addEventListener("click", () => {
      window.closeSetupWizardToDashboard();
    });

    byId("setupWhyContinueBtn")?.addEventListener("click", () => {
      goToStep("initial", "forward");
    });

    byId("setupGuidedBtn")?.addEventListener("click", () => {
      goToStep("db-choice", "forward");
    });

    // Dropzone drag-drop & dedicated Upload button trigger
    const dropZone = byId("importDropZone");
    const fileInput = byId("setupImportFile");
    const importBtn = byId("setupImportBtn");

    importBtn?.addEventListener("click", () => {
      if (fileInput) {
        fileInput.value = "";
        fileInput.click();
      }
    });

    fileInput?.addEventListener("change", () => {
      const f = fileInput.files && fileInput.files[0];
      if (f) handleImportFile(f);
      fileInput.value = "";
    });

    dropZone?.addEventListener("dragenter", (e) => {
      e.preventDefault();
      dragDepth += 1;
      dropZone.classList.add("is-dragover");
    });

    dropZone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      dropZone.classList.add("is-dragover");
    });

    dropZone?.addEventListener("dragleave", (e) => {
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dropZone.classList.remove("is-dragover");
    });

    dropZone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dragDepth = 0;
      dropZone.classList.remove("is-dragover");
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) handleImportFile(files[0]);
    });

    // Import Preview actions
    byId("impUploadAnotherBtn")?.addEventListener("click", () => {
      if (fileInput) {
        fileInput.value = "";
        fileInput.click();
      }
    });

    byId("impTestBtn")?.addEventListener("click", async () => {
      clearStepErrors("import-preview");
      const urlVal = (byId("imp_supabaseUrl")?.value || "").trim();
      const keyVal = (byId("imp_supabaseSecretKey")?.value || "").trim() || wizardState.importSecretKeyFallback;
      const targetName = wizardState.importDbMode === "offline"
        ? "offline_sqlite"
        : wizardState.importDbMode === "local"
          ? "local_db"
          : "cloud";
      if (targetName === "cloud" && !isValidUrlString(urlVal)) {
        setFieldError("imp_supabaseUrl", "Enter a valid HTTP or HTTPS endpoint URL before testing.");
        byId("imp_supabaseUrl")?.focus();
        return;
      }
      await runProbe("import", targetName, {
        supabaseUrl: urlVal,
        supabaseSecretKey: keyVal || undefined,
        defaultWorkspaceId: (byId("imp_defaultWorkspaceId")?.value || "").trim() || null,
        dashboardUrl: (byId("imp_dashboardUrl")?.value || "").trim(),
        supabaseBucket: (byId("imp_supabaseBucket")?.value || "").trim()
      }, byId("impTestBtn"));
    });

    byId("impApplyBtn")?.addEventListener("click", async () => {
      clearStepErrors("import-preview");
      const listenAddr = (byId("imp_listenAddr")?.value || "").trim();
      if (!listenAddr || !listenAddr.includes(":")) {
        setFieldError("imp_listenAddr", "Enter a valid host and port such as 127.0.0.1:4789.");
        byId("imp_listenAddr")?.focus();
        return;
      }
      const btn = byId("impApplyBtn");
      btn.disabled = true;
      const origText = btn.textContent;
      btn.textContent = "Applying...";
      try {
        const overrides = {
          supabaseUrl: (byId("imp_supabaseUrl")?.value || "").trim(),
          defaultWorkspaceId: (byId("imp_defaultWorkspaceId")?.value || "").trim() || null,
          dashboardUrl: (byId("imp_dashboardUrl")?.value || "").trim(),
          supabaseBucket: (byId("imp_supabaseBucket")?.value || "").trim(),
          listenAddr
        };
        const sk = (byId("imp_supabaseSecretKey")?.value || "").trim();
        if (sk) overrides.supabaseSecretKey = sk;

        const res = await fetch("/connector/setup/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            apply: true,
            fileName: wizardState.importFileName,
            content: wizardState.importRawJson,
            overrides
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.valid === false || data.applied === false) {
          const warnMsg = Array.isArray(data.warnings) && data.warnings[0] ? String(data.warnings[0]) : "";
          renderProbeBanner("import", "err", "Failed applying configuration", data.error || warnMsg || "Check values and retry.");
          return;
        }
        wizardState.importSecretKeyFallback = "";
        renderProbeBanner("import", "ok", "Configuration applied", "Connecting to workbench.");
        notifyToast("Configuration imported and applied");
        if (typeof loadSettings === "function") await loadSettings();
        if (typeof loadStats === "function") await loadStats();
        window.exitSetupWizard("overview");
      } catch (err) {
        renderProbeBanner("import", "err", "Apply error", String(err && err.message ? err.message : "Request failed."));
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    });

    // DB Choice cards
    byId("chooseDbCloudBtn")?.addEventListener("click", () => {
      wizardState.dbBranch = "cloud";
      goToStep("db-cloud", "forward");
    });

    byId("chooseDbLocalBtn")?.addEventListener("click", () => {
      wizardState.dbBranch = "local";
      goToStep("db-local", "forward");
    });

    byId("chooseDbOfflineBtn")?.addEventListener("click", () => {
      wizardState.dbBranch = "offline";
      goToStep("db-offline", "forward");
    });

    // DB Cloud actions
    byId("dbCloudTestBtn")?.addEventListener("click", async () => {
      if (!validateCloudStep()) return;
      await runProbe("cloud", "cloud", {
        provider: wizardState.dbCloudProvider,
        supabaseUrl: (byId("wiz_supabaseUrl")?.value || "").trim(),
        supabaseRestPath: (byId("wiz_supabaseRestPath")?.value || "/rest/v1").trim(),
        supabaseSecretKey: (byId("wiz_supabaseSecretKey")?.value || "").trim() || undefined,
        defaultWorkspaceId: (byId("wiz_defaultWorkspaceId")?.value || "").trim() || null,
        dashboardUrl: (byId("wiz_dashboardUrl")?.value || "").trim()
      }, byId("dbCloudTestBtn"));
    });
    byId("dbCloudNextBtn")?.addEventListener("click", () => {
      if (!validateCloudStep()) return;
      wizardState.dbBranch = "cloud";
      goToStep("media-choice", "forward");
    });

    // DB Local actions
    byId("wiz_localPort")?.addEventListener("input", () => {
      wizardState.portEditedByUser = true;
    });
    byId("dbLocalTestBtn")?.addEventListener("click", async () => {
      if (!validateLocalDbStep()) return;
      await runProbe("local_db", "local_db", {
        dbProvider: wizardState.dbLocalProvider,
        localDbHost: (byId("wiz_localHost")?.value || "127.0.0.1").trim(),
        localDbPort: Number((byId("wiz_localPort")?.value || "5432").trim()),
        localDbName: (byId("wiz_localDbName")?.value || "chrono").trim(),
        localDbUser: (byId("wiz_localUser")?.value || "postgres").trim(),
        localDbPassword: (byId("wiz_localPass")?.value || ""),
        localDbUrl: (byId("wiz_localHttpUrl")?.value || "").trim()
      }, byId("dbLocalTestBtn"));
    });
    byId("dbLocalNextBtn")?.addEventListener("click", () => {
      if (!validateLocalDbStep()) return;
      wizardState.dbBranch = "local";
      goToStep("media-choice", "forward");
    });

    // DB Offline actions
    byId("dbOfflineTestBtn")?.addEventListener("click", async () => {
      if (!validateOfflineStep()) return;
      await runProbe("offline_sqlite", "offline_sqlite", {
        sqlitePath: (byId("wiz_sqlitePath")?.value || "").trim()
      }, byId("dbOfflineTestBtn"));
    });
    byId("dbOfflineNextBtn")?.addEventListener("click", () => {
      if (!validateOfflineStep()) return;
      wizardState.dbBranch = "offline";
      goToStep("media-choice", "forward");
    });

    // Media Choice cards
    byId("chooseMediaRemoteBtn")?.addEventListener("click", () => {
      wizardState.mediaBranch = "remote";
      goToStep("media-remote", "forward");
    });
    byId("chooseMediaLocalBtn")?.addEventListener("click", () => {
      wizardState.mediaBranch = "local";
      goToStep("media-local", "forward");
    });

    // Media Remote actions
    byId("mediaRemoteTestBtn")?.addEventListener("click", async () => {
      if (!validateMediaRemoteStep()) return;
      const probeSbUrl = wizardState.dbBranch === "cloud"
        ? (byId("wiz_supabaseUrl")?.value || "").trim()
        : ((byId("wiz_mediaSupabaseUrl")?.value || "").trim() || (byId("wiz_supabaseUrl")?.value || "").trim());
      const probeSbKey = wizardState.dbBranch === "cloud"
        ? (byId("wiz_supabaseSecretKey")?.value || "").trim()
        : ((byId("wiz_mediaSupabaseSecretKey")?.value || "").trim() || (byId("wiz_supabaseSecretKey")?.value || "").trim());
      await runProbe("remote_media", "remote_media", {
        mediaProvider: wizardState.mediaRemoteProvider,
        supabaseUrl: probeSbUrl,
        supabaseStoragePath: (byId("wiz_supabaseStoragePath")?.value || "/storage/v1").trim(),
        supabaseSecretKey: probeSbKey || undefined,
        supabaseBucket: (byId("wiz_supabaseBucket")?.value || "chrono-media").trim(),
        mediaS3Endpoint: (byId("wiz_mediaS3Endpoint")?.value || "").trim(),
        mediaS3Bucket: (byId("wiz_mediaS3Bucket")?.value || "").trim(),
        mediaS3Region: (byId("wiz_mediaS3Region")?.value || "auto").trim(),
        mediaS3PublicUrl: (byId("wiz_mediaS3PublicUrl")?.value || "").trim(),
        mediaS3AccessKeyId: (byId("wiz_mediaS3AccessKeyId")?.value || "").trim(),
        mediaS3SecretAccessKey: (byId("wiz_mediaS3SecretAccessKey")?.value || "").trim() || undefined,
        publicMediaBaseUrl: (byId("wiz_publicMediaBaseUrl")?.value || "").trim()
      }, byId("mediaRemoteTestBtn"));
    });
    byId("mediaRemoteNextBtn")?.addEventListener("click", () => {
      if (!validateMediaRemoteStep()) return;
      wizardState.mediaBranch = "remote";
      syncMediaSlidersFrom("remote");
      goToStep("sync-rules", "forward");
    });

    // Media Local actions
    byId("mediaLocalTestBtn")?.addEventListener("click", async () => {
      if (!validateMediaLocalStep()) return;
      await runProbe("local_media", "local_media", {
        localMediaDir: (byId("wiz_localMediaDir")?.value || "").trim(),
        publicMediaBaseUrl: (byId("wiz_localMediaBaseUrl")?.value || "").trim()
      }, byId("mediaLocalTestBtn"));
    });
    byId("mediaLocalNextBtn")?.addEventListener("click", () => {
      if (!validateMediaLocalStep()) return;
      wizardState.mediaBranch = "local";
      syncMediaSlidersFrom("local");
      goToStep("sync-rules", "forward");
    });

    // Sync Rules actions
    byId("syncRulesNextBtn")?.addEventListener("click", () => {
      if (!validateSyncRulesStep()) return;
      goToStep("summary", "forward");
    });

    // Summary actions
    byId("summaryCheckBtn")?.addEventListener("click", async () => {
      const btn = byId("summaryCheckBtn");
      btn.disabled = true;
      const data = buildWizardCompletePayload();
      const probeTarget = data.dbBackend === "cloud"
        ? "cloud"
        : data.dbBackend === "local"
          ? "local_db"
          : "offline_sqlite";
      try {
        const res = await fetch("/connector/setup/probe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            probeTarget === "cloud"
              ? {
                  target: "cloud",
                  dbProvider: data.dbProvider,
                  supabaseUrl: data.supabaseUrl,
                  supabaseRestPath: data.supabaseRestPath,
                  supabaseSecretKey: data.supabaseSecretKey
                }
              : probeTarget === "local_db"
                ? {
                    target: "local_db",
                    dbProvider: data.dbProvider,
                    localDbHost: data.localDbHost,
                    localDbPort: data.localDbPort,
                    localDbUrl: data.localDbUrl
                  }
                : { target: "offline_sqlite", sqlitePath: data.sqlitePath }
          )
        });
        const out = await res.json().catch(() => ({}));
        const passed = res.ok && (out.reachable !== undefined ? Boolean(out.reachable) : (out.writable !== undefined ? Boolean(out.writable) : Boolean(out.ok)));
        if (passed) {
          renderSummaryValidation("ok", "Final check passed", out.message || "Selected backend is reachable and ready.", out.latencyMs);
        } else {
          renderSummaryValidation("err", "Final check failed", out.message || out.error || "Unable to verify backend connectivity.", out.latencyMs);
        }
      } catch (err) {
        renderSummaryValidation("err", "Final check failed", String(err && err.message ? err.message : "Network request error."));
      } finally {
        btn.disabled = false;
      }
    });

    byId("summaryCompleteBtn")?.addEventListener("click", async () => {
      const btn = byId("summaryCompleteBtn");
      btn.disabled = true;
      const origText = btn.textContent;
      btn.textContent = "Saving...";
      try {
        const payload = buildWizardCompletePayload();
        const res = await fetch("/connector/setup/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          renderSummaryValidation("err", "Could not save configuration", data.error || "Verify all required fields and try again.");
          return;
        }
        wizardState.alreadyConfigured = true;
        if (typeof loadSettings === "function") await loadSettings();
        if (typeof loadStats === "function") await loadStats();
        if (typeof loadDbOverview === "function" && payload.dbBackend === "cloud") {
          loadDbOverview(false, true).catch(() => {});
        }
        notifyToast("Setup saved and applied");
        window.exitSetupWizard("overview");
      } catch (err) {
        renderSummaryValidation("err", "Save failed", String(err && err.message ? err.message : "Request failed."));
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    });

    // Switches inside Setup
    const switchBindings = [
      ["wiz_sw_offlineQueueEnabled", "offlineQueueEnabled"],
      ["wiz_sw_strictLocalOnly", "strictLocalOnly"],
      ["wiz_sw_remote_mediaAlwaysWebp", "mediaAlwaysWebp"],
      ["wiz_sw_remote_mediaSvgSanitize", "mediaSvgSanitize"],
      ["wiz_sw_local_mediaAlwaysWebp", "mediaAlwaysWebp"],
      ["wiz_sw_local_mediaSvgSanitize", "mediaSvgSanitize"],
      ["wiz_sw_localAuthRequired", "localAuthRequired"],
      ["wiz_sw_autoFlushEnabled", "autoFlushEnabled"],
      ["wiz_sw_enableCache", "enableCache"],
      ["wiz_sw_autostart", "autostart"]
    ];
    switchBindings.forEach(([id, key]) => {
      byId(id)?.addEventListener("click", () => {
        setWizardSwitch(id, key, !wizardState.bools[key], true);
      });
    });

    // Eye toggles for password fields inside #setupShell
    const shell = byId("setupShell");
    shell?.querySelectorAll("[data-toggle-secret]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.toggleSecret;
        const inp = byId(targetId);
        if (!inp) return;
        const reveal = inp.type === "password";
        inp.type = reveal ? "text" : "password";
        btn.setAttribute("aria-pressed", reveal ? "true" : "false");
        btn.setAttribute("aria-label", reveal ? "Hide value" : "Show value");
      });
    });

    // Prevent native form submission & support Enter on form inputs safely
    const formNextMap = {
      formImportPreview: "impApplyBtn",
      formDbCloud: "dbCloudNextBtn",
      formDbLocal: "dbLocalNextBtn",
      formDbOffline: "dbOfflineNextBtn",
      formMediaRemote: "mediaRemoteNextBtn",
      formMediaLocal: "mediaLocalNextBtn",
      formSyncRules: "syncRulesNextBtn"
    };
    Object.entries(formNextMap).forEach(([formId, nextBtnId]) => {
      const form = byId(formId);
      if (!form) return;
      form.addEventListener("submit", (e) => e.preventDefault());
      form.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing && e.target && e.target.tagName === "INPUT") {
          e.preventDefault();
          if (e.target.classList && e.target.classList.contains("rw-slider-num")) {
            e.target.blur();
            return;
          }
          byId(nextBtnId)?.click();
        }
      });
    });

    ["import-preview", "db-cloud", "db-local", "db-offline", "media-remote", "media-local", "sync-rules"].forEach(bindInputClearing);

    // Keyboard Escape handling strictly scoped when #setupShell is open
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const setupEl = byId("setupShell");
      if (!setupEl || setupEl.hidden) return;
      if (document.querySelector(":popover-open") || document.querySelector("dialog[open]")) return;
      if (wizardState.currentStep === "why" || wizardState.currentStep === "initial") {
        if (wizardState.fromDashboard || wizardState.alreadyConfigured) {
          e.preventDefault();
          window.closeSetupWizardToDashboard();
        }
        return;
      }
      e.preventDefault();
      goToStep(getBackTarget(wizardState.currentStep), "back");
    });
  }

  function hydrateWizardFromConfig(cfg) {
    const c = (cfg && typeof cfg === "object") ? cfg : {};
    wizardState.alreadyConfigured = Boolean(c.setupCompleted || c.supabaseConfigured || c.localOfflineMode);
    wizardState.importSecretKeyFallback = "";

    if (c.dbBackend === "local") wizardState.dbBranch = "local";
    else if (c.dbBackend === "offline" || c.localOfflineMode === true) wizardState.dbBranch = "offline";
    else wizardState.dbBranch = "cloud";

    if (c.mediaBackend === "local") wizardState.mediaBranch = "local";
    else wizardState.mediaBranch = "remote";

    if (c.dbProvider && ["supabase", "managed_postgres", "nosql_http"].includes(c.dbProvider)) {
      wizardState.dbCloudProvider = c.dbProvider;
    }
    if (c.dbProvider && LOCAL_DB_PORTS[c.dbProvider]) {
      wizardState.dbLocalProvider = c.dbProvider;
    }
    if (c.mediaProvider && ["supabase", "r2", "s3", "custom"].includes(c.mediaProvider)) {
      wizardState.mediaRemoteProvider = c.mediaProvider;
    }

    if (selectRegistry.wizDbCloudProviderSlot) selectRegistry.wizDbCloudProviderSlot.setValue(wizardState.dbCloudProvider);
    if (selectRegistry.wizDbLocalProviderSlot) selectRegistry.wizDbLocalProviderSlot.setValue(wizardState.dbLocalProvider);
    if (selectRegistry.wizMediaRemoteProviderSlot) selectRegistry.wizMediaRemoteProviderSlot.setValue(wizardState.mediaRemoteProvider);

    const setVal = (id, v) => {
      const el = byId(id);
      if (el) el.value = v ?? "";
    };

    setVal("wiz_supabaseUrl", c.supabaseUrl || "");
    setVal("wiz_supabaseRestPath", c.supabaseRestPath || "/rest/v1");
    setVal("wiz_defaultWorkspaceId", c.defaultWorkspaceId || "");
    setVal("wiz_supabaseSecretKey", "");
    setVal("wiz_dashboardUrl", c.dashboardUrl || "");

    const sbSaved = byId("wizSbKeySavedBadge");
    if (sbSaved) sbSaved.hidden = !c.supabaseSecretKeySet;

    wizardState.portEditedByUser = Boolean(c.localDbPort);
    setVal("wiz_localHost", c.localDbHost || "127.0.0.1");
    setVal("wiz_localPort", String(c.localDbPort || LOCAL_DB_PORTS[wizardState.dbLocalProvider] || "5432"));
    setVal("wiz_localDbName", c.localDbName || "chrono");
    setVal("wiz_localUser", c.localDbUser || "postgres");
    setVal("wiz_localPass", "");
    setVal("wiz_localHttpUrl", c.localDbUrl || "");

    const defaultSqlite = deriveNeighborPath(c.configFilePath, "chrono-local.db", "~/chrono-connector/chrono-local.db");
    setVal("wiz_sqlitePath", c.sqlitePath || defaultSqlite);

    setVal("wiz_supabaseBucket", c.supabaseBucket || "chrono-media");
    setVal("wiz_supabaseStoragePath", c.supabaseStoragePath || "/storage/v1");
    setVal("wiz_mediaS3Endpoint", c.mediaS3Endpoint || "");
    setVal("wiz_mediaS3Bucket", c.mediaS3Bucket || "chrono-assets");
    setVal("wiz_mediaS3Region", c.mediaS3Region || "auto");
    setVal("wiz_mediaS3PublicUrl", c.mediaS3PublicUrl || "");
    setVal("wiz_mediaS3AccessKeyId", c.mediaS3AccessKeyId || "");
    setVal("wiz_mediaS3SecretAccessKey", "");
    const s3Saved = byId("wizMediaS3KeySavedBadge");
    if (s3Saved) s3Saved.hidden = !c.mediaS3SecretAccessKeySet;
    setVal("wiz_mediaSupabaseUrl", c.supabaseUrl || "");
    setVal("wiz_mediaSupabaseSecretKey", "");
    const mediaSbSaved = byId("wizMediaSbKeySavedBadge");
    if (mediaSbSaved) mediaSbSaved.hidden = !c.supabaseSecretKeySet;
    setVal("wiz_publicMediaBaseUrl", c.publicMediaBaseUrl || c.dashboardUrl || "");

    const defaultMediaDir = deriveNeighborPath(c.configFilePath, "media", "~/chrono-connector/media");
    setVal("wiz_localMediaDir", c.localMediaDir || defaultMediaDir);
    const localAddr = c.listenAddr || "127.0.0.1:4789";
    setVal("wiz_localMediaBaseUrl", c.publicMediaBaseUrl || ("http://" + localAddr));

    setVal("wiz_defaultApiKey", "");
    setVal("wiz_listenAddr", localAddr);

    const apiSaved = byId("wizApiKeySavedBadge");
    if (apiSaved) apiSaved.hidden = !c.defaultApiKeySet;

    setWizardSwitch("wiz_sw_offlineQueueEnabled", "offlineQueueEnabled", c.offlineQueueEnabled !== false, false);
    setWizardSwitch("wiz_sw_strictLocalOnly", "strictLocalOnly", c.strictLocalOnly !== false, false);
    setWizardSwitch(null, "mediaAlwaysWebp", c.mediaAlwaysWebp !== false, false);
    setWizardSwitch(null, "mediaSvgSanitize", c.mediaSvgSanitize !== false, false);
    setWizardSwitch("wiz_sw_localAuthRequired", "localAuthRequired", c.localAuthRequired !== false, false);
    setWizardSwitch("wiz_sw_autoFlushEnabled", "autoFlushEnabled", c.autoFlushEnabled !== false, false);
    setWizardSwitch("wiz_sw_enableCache", "enableCache", c.enableCache !== false, false);
    setWizardSwitch("wiz_sw_autostart", "autostart", c.autostart !== false, false);

    setSliderVal("wizMaxQueueSize", c.maxQueueSize ?? 500);
    const coverW = c.mediaCoverMaxWidth ?? 2560;
    const uploadMb = c.mediaMaxUploadMb ?? 15;
    setSliderVal("wizRemoteCoverMaxWidth", coverW);
    setSliderVal("wizRemoteMaxUploadMb", uploadMb);
    setSliderVal("wizLocalCoverMaxWidth", coverW);
    setSliderVal("wizLocalMaxUploadMb", uploadMb);
    setSliderVal("wizFlushIntervalSecs", c.flushIntervalSecs ?? 12);

    ["import", "cloud", "local_db", "offline_sqlite", "remote_media", "local_media"].forEach((k) => {
      renderProbeBanner(k, "clear");
    });
    ["import-preview", "db-cloud", "db-local", "db-offline", "media-remote", "media-local", "sync-rules"].forEach(clearStepErrors);
    const dropZone = byId("importDropZone");
    if (dropZone) dropZone.classList.remove("is-error", "is-dragover");
    const dropErr = byId("importDropError");
    if (dropErr) {
      dropErr.textContent = "";
      dropErr.classList.remove("is-visible");
    }
    const sumVal = byId("summaryValidationBanner");
    if (sumVal) sumVal.hidden = true;

    updateProviderVisibility();
  }

  window.initSetupWizard = function initSetupWizard() {
    if (wizardState.initialized) return;
    if (!byId("setupShell")) return;
    mountSetupControls();
    bindSetupEvents();
    wizardState.initialized = true;
  };

  window.openSetupWizard = async function openSetupWizard(stepName, fromDashboard) {
    window.initSetupWizard();
    const shell = byId("setupShell");
    if (!shell) return;

    wizardState.fromDashboard = Boolean(fromDashboard);

    let cfg = (typeof currentConfig === "object" && currentConfig && Object.keys(currentConfig).length > 0)
      ? currentConfig
      : null;

    if (!cfg) {
      try {
        cfg = await (await fetch("/connector/settings")).json();
      } catch {
        cfg = {};
      }
    }

    hydrateWizardFromConfig(cfg);

    const appShell = document.querySelector(".rw-shell");
    if (appShell && !appShell.contains(shell)) {
      appShell.inert = true;
    }

    document.body.classList.add("is-setup-open");
    shell.hidden = false;
    const startStep = (stepName && STEP_ORDER[stepName] !== undefined) ? stepName : "why";
    goToStep(startStep, "none", false);
  };

  window.exitSetupWizard = function exitSetupWizard(targetPage) {
    const shell = byId("setupShell");
    if (shell) shell.hidden = true;
    document.body.classList.remove("is-setup-open");

    const appShell = document.querySelector(".rw-shell");
    if (appShell) appShell.inert = false;

    const effectivePage = targetPage || (window.location.pathname.endsWith("/setup") ? (typeof activePage === "string" && activePage ? activePage : "overview") : null);
    if (effectivePage && typeof switchPage === "function") {
      switchPage(effectivePage);
    } else if (effectivePage && typeof applyPageDom === "function") {
      applyPageDom(effectivePage);
    } else if (window.location.pathname.endsWith("/setup") && window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "/ui");
    }
  };

  window.closeSetupWizardToDashboard = function closeSetupWizardToDashboard() {
    const target = (wizardState.fromDashboard && !window.location.pathname.endsWith("/setup")) ? null : "overview";
    window.exitSetupWizard(target);
  };
})();
"####;
