pub fn render_web_ui_html() -> &'static str {
    r#"<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Chrono Connector</title>
<style>
  :root {
    --bg: #08080a;
    --surface: #101014;
    --surface-2: #16161c;
    --border: #222227;
    --border-hover: #34343c;
    --ink: #fafafa;
    --muted: #a1a1aa;
    --dim: #71717a;
    --danger: #fca5a5;
    --danger-bg: rgba(127, 29, 29, 0.35);
    --ok: #86efac;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 13px;
    line-height: 1.5;
  }
  .wrap {
    max-width: 1120px;
    margin: 0 auto;
    padding: 28px 20px 64px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--border);
  }
  h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }
  .sub {
    margin: 4px 0 0;
    color: var(--muted);
    font-size: 12px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  button {
    height: 34px;
    padding: 0 12px;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--ink);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  button:hover {
    border-color: var(--border-hover);
    background: #1d1d24;
  }
  button.primary {
    background: #ffffff;
    color: #08080a;
    border-color: #ffffff;
    font-weight: 600;
  }
  button.primary:hover {
    background: #e4e4e7;
    border-color: #e4e4e7;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }
  .stat {
    background: var(--surface);
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .stat-k {
    font-size: 11px;
    color: var(--dim);
  }
  .stat-v {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 16px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .banner {
    padding: 12px 14px;
    border-radius: 8px;
    border: 1px solid rgba(252, 165, 165, 0.35);
    background: var(--danger-bg);
    color: var(--danger);
    font-size: 12px;
    display: none;
  }
  .banner.show { display: block; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 18px;
  }
  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .panel-h {
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .rows {
    display: flex;
    flex-direction: column;
  }
  .row {
    padding: 10px 16px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .row:last-child { border-bottom: 0; }
  .row label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .row .name {
    font-size: 12px;
    color: var(--ink);
    font-weight: 500;
  }
  .row .hint {
    font-size: 11px;
    color: var(--dim);
  }
  input[type="text"], input[type="number"], select {
    height: 32px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--ink);
    font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    min-width: 150px;
    max-width: 240px;
  }
  input[type="text"]:focus, input[type="number"]:focus, select:focus {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
  input[type="checkbox"] {
    width: 16px;
    height: 16px;
    accent-color: #ffffff;
    cursor: pointer;
    flex-shrink: 0;
  }
  .logs {
    background: var(--bg);
    padding: 12px 16px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    color: var(--muted);
    max-height: 240px;
    overflow: auto;
    white-space: pre-wrap;
    margin: 0;
  }
  .toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    padding: 10px 14px;
    border-radius: 8px;
    background: var(--surface-2);
    border: 1px solid var(--border-hover);
    color: var(--ink);
    font-size: 12px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 150ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .toast.show { opacity: 1; }
  @media (prefers-reduced-motion: reduce) {
    button, .toast { transition: none; }
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>Chrono Connector</h1>
      <p class="sub">Controllo locale, code offline, compressione media ed endpoint diretti Supabase</p>
    </div>
    <div class="actions">
      <button type="button" onclick="postAction('/connector/flush', 'Coda sincronizzata')">Sincronizza coda</button>
      <button type="button" onclick="postAction('/connector/cache/clear', 'Cache svuotata')">Svuota cache</button>
      <button type="button" onclick="postAction('/connector/reload', 'Configurazione ricaricata')">Ricarica disco</button>
      <button type="button" class="primary" onclick="saveSettings()">Salva impostazioni</button>
    </div>
  </header>

  <div id="errBanner" class="banner"></div>

  <section class="stats" id="statsGrid">
    <div class="stat"><span class="stat-k">Stato</span><span class="stat-v" id="stMode">-</span></div>
    <div class="stat"><span class="stat-k">Coda pendente</span><span class="stat-v" id="stQueue">0</span></div>
    <div class="stat"><span class="stat-k">Flush totali</span><span class="stat-v" id="stFlushed">0</span></div>
    <div class="stat"><span class="stat-k">Cache hit</span><span class="stat-v" id="stCache">0</span></div>
    <div class="stat"><span class="stat-k">Patch dedup</span><span class="stat-v" id="stDedup">0</span></div>
    <div class="stat"><span class="stat-k">Retry rete</span><span class="stat-v" id="stRetry">0</span></div>
    <div class="stat"><span class="stat-k">Richieste HTTP</span><span class="stat-v" id="stReqs">0</span></div>
  </section>

  <div class="grid">
    <section class="panel">
      <div class="panel-h"><span>Endpoint e Rete</span></div>
      <div class="rows">
        <div class="row"><label><span class="name">Indirizzo ascolto locale</span><span class="hint">listenAddr</span></label><input type="text" id="f_listenAddr" /></div>
        <div class="row"><label><span class="name">Dashboard Web URL</span><span class="hint">dashboardUrl</span></label><input type="text" id="f_dashboardUrl" /></div>
        <div class="row"><label><span class="name">Media Base URL</span><span class="hint">publicMediaBaseUrl</span></label><input type="text" id="f_publicMediaBaseUrl" /></div>
        <div class="row"><label><span class="name">Supabase URL</span><span class="hint">supabaseUrl</span></label><input type="text" id="f_supabaseUrl" /></div>
        <div class="row"><label><span class="name">REST Path</span><span class="hint">supabaseRestPath</span></label><input type="text" id="f_supabaseRestPath" /></div>
        <div class="row"><label><span class="name">Storage Path</span><span class="hint">supabaseStoragePath</span></label><input type="text" id="f_supabaseStoragePath" /></div>
        <div class="row"><label><span class="name">Bucket Storage</span><span class="hint">supabaseBucket</span></label><input type="text" id="f_supabaseBucket" /></div>
        <div class="row"><label><span class="name">Timeout HTTP (s)</span><span class="hint">httpTimeoutSecs</span></label><input type="number" id="f_httpTimeoutSecs" min="3" max="120" /></div>
        <div class="row"><label><span class="name">Retry massimi</span><span class="hint">maxRetryAttempts</span></label><input type="number" id="f_maxRetryAttempts" min="0" max="10" /></div>
        <div class="row"><label><span class="name">Backoff retry (ms)</span><span class="hint">retryBackoffMs</span></label><input type="number" id="f_retryBackoffMs" min="200" max="30000" /></div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-h"><span>Coda, Cache e Sistema</span></div>
      <div class="rows">
        <div class="row"><label><span class="name">Avvio automatico Windows</span><span class="hint">autostart</span></label><input type="checkbox" id="f_autostart" /></div>
        <div class="row"><label><span class="name">Priorita processo</span><span class="hint">startupPriority</span></label><select id="f_startupPriority"><option value="normal">normal</option><option value="above_normal">above_normal</option><option value="high">high</option></select></div>
        <div class="row"><label><span class="name">Pausa sincronizzazione</span><span class="hint">pauseSync</span></label><input type="checkbox" id="f_pauseSync" /></div>
        <div class="row"><label><span class="name">Flush automatico coda</span><span class="hint">autoFlushEnabled</span></label><input type="checkbox" id="f_autoFlushEnabled" /></div>
        <div class="row"><label><span class="name">Intervallo flush (s)</span><span class="hint">flushIntervalSecs</span></label><input type="number" id="f_flushIntervalSecs" min="2" max="3600" /></div>
        <div class="row"><label><span class="name">Coda offline su disco</span><span class="hint">offlineQueueEnabled</span></label><input type="checkbox" id="f_offlineQueueEnabled" /></div>
        <div class="row"><label><span class="name">Dimensione max coda</span><span class="hint">maxQueueSize</span></label><input type="number" id="f_maxQueueSize" min="10" max="10000" /></div>
        <div class="row"><label><span class="name">Batch max per flush</span><span class="hint">batchFlushMaxSize</span></label><input type="number" id="f_batchFlushMaxSize" min="1" max="200" /></div>
        <div class="row"><label><span class="name">Azioni coalescenti</span><span class="hint">coalesceActions (CSV)</span></label><input type="text" id="f_coalesceActions" /></div>
        <div class="row"><label><span class="name">Cache snapshot</span><span class="hint">enableCache</span></label><input type="checkbox" id="f_enableCache" /></div>
        <div class="row"><label><span class="name">TTL cache (s)</span><span class="hint">cacheTtlSecs</span></label><input type="number" id="f_cacheTtlSecs" min="2" max="3600" /></div>
        <div class="row"><label><span class="name">Deduplica patch issue</span><span class="hint">dedupIssuePatches</span></label><input type="checkbox" id="f_dedupIssuePatches" /></div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-h"><span>Media, Sicurezza e Tray</span></div>
      <div class="rows">
        <div class="row"><label><span class="name">Solo connettore locale</span><span class="hint">strictLocalOnly</span></label><input type="checkbox" id="f_strictLocalOnly" /></div>
        <div class="row"><label><span class="name">Auth API richiesta in locale</span><span class="hint">localAuthRequired</span></label><input type="checkbox" id="f_localAuthRequired" /></div>
        <div class="row"><label><span class="name">Workspace consentiti</span><span class="hint">allowedWorkspaces (CSV)</span></label><input type="text" id="f_allowedWorkspaces" /></div>
        <div class="row"><label><span class="name">Converti sempre in WebP lossless</span><span class="hint">mediaAlwaysWebp</span></label><input type="checkbox" id="f_mediaAlwaysWebp" /></div>
        <div class="row"><label><span class="name">Larghezza max cover (px)</span><span class="hint">mediaCoverMaxWidth</span></label><input type="number" id="f_mediaCoverMaxWidth" min="640" max="4096" /></div>
        <div class="row"><label><span class="name">Altezza max cover (px)</span><span class="hint">mediaCoverMaxHeight</span></label><input type="number" id="f_mediaCoverMaxHeight" min="320" max="4096" /></div>
        <div class="row"><label><span class="name">Dimensione max icone (px)</span><span class="hint">mediaIconMaxSize</span></label><input type="number" id="f_mediaIconMaxSize" min="64" max="2048" /></div>
        <div class="row"><label><span class="name">Upload max media (MB)</span><span class="hint">mediaMaxUploadMb</span></label><input type="number" id="f_mediaMaxUploadMb" min="1" max="50" /></div>
        <div class="row"><label><span class="name">Sanifica file SVG</span><span class="hint">mediaSvgSanitize</span></label><input type="checkbox" id="f_mediaSvgSanitize" /></div>
        <div class="row"><label><span class="name">Menu anche con clic sinistro</span><span class="hint">trayMenuOnLeftClick</span></label><input type="checkbox" id="f_trayMenuOnLeftClick" /></div>
        <div class="row"><label><span class="name">Indicatore errore su icona</span><span class="hint">trayNotificationsOnError</span></label><input type="checkbox" id="f_trayNotificationsOnError" /></div>
        <div class="row"><label><span class="name">Scrivi log su file</span><span class="hint">logToFile</span></label><input type="checkbox" id="f_logToFile" /></div>
        <div class="row"><label><span class="name">Dimensione max log (MB)</span><span class="hint">logMaxSizeMb</span></label><input type="number" id="f_logMaxSizeMb" min="1" max="50" /></div>
        <div class="row"><label><span class="name">Pannello web locale attivo</span><span class="hint">enableLocalWebUi</span></label><input type="checkbox" id="f_enableLocalWebUi" /></div>
      </div>
    </section>
  </div>

  <section class="panel">
    <div class="panel-h">
      <span>Ultime righe log (chrono-connector.log)</span>
      <div class="actions">
        <button type="button" onclick="loadLogs()">Aggiorna log</button>
        <button type="button" onclick="postAction('/connector/queue/clear', 'Coda svuotata')">Scarta coda</button>
      </div>
    </div>
    <pre id="logBox" class="logs">Caricamento log...</pre>
  </section>
</div>

<div id="toast" class="toast"></div>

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
  "autostart", "pauseSync", "autoFlushEnabled", "offlineQueueEnabled",
  "enableCache", "dedupIssuePatches", "strictLocalOnly", "localAuthRequired",
  "mediaAlwaysWebp", "mediaSvgSanitize", "trayMenuOnLeftClick",
  "trayNotificationsOnError", "logToFile", "enableLocalWebUi"
];

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2200);
}

async function loadStats() {
  try {
    const s = await (await fetch("/connector/stats")).json();
    document.getElementById("stMode").textContent = s.pauseSync ? "IN PAUSA" : "ATTIVO";
    document.getElementById("stQueue").textContent = s.queuePending ?? 0;
    document.getElementById("stFlushed").textContent = s.totalFlushed ?? 0;
    document.getElementById("stCache").textContent = s.cacheHits ?? 0;
    document.getElementById("stDedup").textContent = s.dedupSkips ?? 0;
    document.getElementById("stRetry").textContent = s.totalRetries ?? 0;
    document.getElementById("stReqs").textContent = s.requestsServed ?? 0;
    const banner = document.getElementById("errBanner");
    if (s.lastError) {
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
    const el = document.getElementById("f_" + k);
    if (el) el.checked = Boolean(cfg[k]);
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
    body[k] = document.getElementById("f_" + k).checked;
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
  toast(res.ok ? okMsg : "Operazione non riuscita");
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
"#
}
