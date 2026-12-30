"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Database,
  Globe,
  HardDrive,
  RefreshCw,
  Server,
  ShieldCheck,
} from "lucide-react";
import {
  getCloudConfig,
  hasNetworkConnection,
  normalizeServerUrl,
  probeChronoServer,
  saveCloudConfig,
  type ChronoStorageMode,
} from "@/lib/cloudConfig";
import { refreshSupabaseClient } from "@/lib/supabase";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

export type DesktopDatabaseChoice = "local_sqlite" | "chrono_instance" | "custom_supabase";

export interface DesktopOnboardingWizardProps {
  isReconfigure?: boolean;
  onComplete: (options: { mode: "local" | "cloud"; openLogin?: boolean }) => void;
  onDismiss?: () => void;
}

interface ProbeVerificationState {
  status: "idle" | "checking" | "ok" | "error";
  message: string;
  latencyMs?: number;
}

export const DesktopOnboardingWizard: React.FC<DesktopOnboardingWizardProps> = ({
  isReconfigure = false,
  onComplete,
  onDismiss,
}) => {
  const { tr, tf } = useTranslation();

  const initialCfg = getCloudConfig();
  const initialDbChoice: DesktopDatabaseChoice =
    initialCfg.mode === "cloud"
      ? initialCfg.serverUrl
        ? "chrono_instance"
        : "custom_supabase"
      : "local_sqlite";

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dbChoice, setDbChoice] = useState<DesktopDatabaseChoice>(initialDbChoice);
  const [serverUrl, setServerUrl] = useState(initialCfg.serverUrl || "");
  const [instanceSlug, setInstanceSlug] = useState(initialCfg.instanceSlug || "");
  const [connectorUrl, setConnectorUrl] = useState(initialCfg.connectorUrl || "http://127.0.0.1:4789");
  const [supabaseUrl, setSupabaseUrl] = useState(initialCfg.supabaseUrl || "");
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(initialCfg.supabaseAnonKey || "");
  const [storageMode, setStorageMode] = useState<ChronoStorageMode>(
    initialCfg.storageMode || (initialDbChoice === "local_sqlite" ? "local" : "instance_proxy")
  );
  const [mediaBaseUrl, setMediaBaseUrl] = useState(initialCfg.mediaBaseUrl || "");
  const [connectorProbeMsg, setConnectorProbeMsg] = useState<string | null>(null);
  const [probingConnector, setProbingConnector] = useState(false);

  const [probeState, setProbeState] = useState<ProbeVerificationState>({
    status: "idle",
    message: "",
  });
  const [stepError, setStepError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && (isReconfigure || onDismiss)) {
        event.preventDefault();
        if (onDismiss) {
          onDismiss();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isReconfigure, onDismiss]);

  const handleSelectDbChoice = (next: DesktopDatabaseChoice) => {
    setDbChoice(next);
    setStepError(null);
    setProbeState({ status: "idle", message: "" });
    if (next === "local_sqlite") {
      setStorageMode("local");
    } else if (storageMode === "local") {
      setStorageMode(next === "chrono_instance" ? "instance_proxy" : "custom_cdn");
    }
  };

  const handleProbeChronoInstance = async () => {
    setStepError(null);
    if (!serverUrl.trim()) {
      setProbeState({
        status: "error",
        message: tr(
          "Enter the HTTPS URL of your Chrono instance before verifying.",
          "Inserisci l'indirizzo HTTPS della tua istanza Chrono prima di verificare."
        ),
      });
      return;
    }

    setProbeState({ status: "checking", message: "" });
    const res = await probeChronoServer(serverUrl.trim());
    if (!res.ok || !res.supabaseUrl || !res.supabaseAnonKey) {
      setProbeState({
        status: "error",
        message:
          res.error ||
          tr(
            "Unable to read /api/public-config from the target instance.",
            "Impossibile leggere /api/public-config dall'istanza indicata."
          ),
      });
      return;
    }

    setServerUrl(res.serverUrl);
    if (res.instanceSlug !== undefined) {
      setInstanceSlug(res.instanceSlug);
    }
    setSupabaseUrl(res.supabaseUrl);
    setSupabaseAnonKey(res.supabaseAnonKey);
    if (res.mediaBaseUrl) {
      setMediaBaseUrl(res.mediaBaseUrl);
    }
    setStorageMode("instance_proxy");
    setProbeState({
      status: "ok",
      latencyMs: res.latencyMs,
      message: res.r2Configured
        ? tf(
            "Loaded /api/public-config + R2 Storage active ({ms} ms).",
            "Caricato /api/public-config con R2 Storage attivo ({ms} ms).",
            { ms: res.latencyMs ?? 0 }
          )
        : tf(
            "Runtime configuration loaded from /api/public-config ({ms} ms).",
            "Configurazione caricata a runtime da /api/public-config ({ms} ms).",
            { ms: res.latencyMs ?? 0 }
          ),
    });
  };

  const handleProbeLocalConnector = async () => {
    const cleanConn = normalizeServerUrl(connectorUrl) || "http://127.0.0.1:4789";
    setConnectorUrl(cleanConn);
    setProbingConnector(true);
    setConnectorProbeMsg(null);
    try {
      const res = await fetch(`${cleanConn}/v1/health`, { method: "GET" });
      if (res.status === 401 || res.ok) {
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; version?: string; engine?: string };
        setConnectorProbeMsg(
          data?.ok
            ? tr("Chrono Connector reachable on ", "Chrono Connector attivo su ") + cleanConn
            : tr("Chrono Connector listening (API auth active) on ", "Chrono Connector in ascolto (auth API attiva) su ") + cleanConn
        );
      } else {
        setConnectorProbeMsg(
          tf("Connector returned HTTP {status}.", "Connector ha risposto HTTP {status}.", { status: res.status })
        );
      }
    } catch {
      setConnectorProbeMsg(
        tr(
          "Chrono Connector not running locally (optional). Launch it if AI agents use local sync.",
          "Chrono Connector non avviato in locale (opzionale). Avvialo se gli AI Agent usano la sync locale."
        )
      );
    } finally {
      setProbingConnector(false);
    }
  };

  const handleProbeSupabaseDirect = async () => {
    setStepError(null);
    const cleanUrl = normalizeServerUrl(supabaseUrl);
    const cleanKey = supabaseAnonKey.trim();

    if (!cleanUrl || !cleanKey) {
      setProbeState({
        status: "error",
        message: tr(
          "Both Supabase URL and Anon Key are required to test the connection.",
          "Inserisci sia l'URL Supabase sia la chiave Anon Key per verificare il collegamento."
        ),
      });
      return;
    }

    if (!hasNetworkConnection()) {
      setProbeState({
        status: "error",
        message: tr("No internet connection available.", "Nessuna connessione internet disponibile."),
      });
      return;
    }

    setProbeState({ status: "checking", message: "" });
    const started = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const res = await fetch(`${cleanUrl}/rest/v1/`, {
        method: "GET",
        headers: {
          apikey: cleanKey,
          Authorization: `Bearer ${cleanKey}`,
          Accept: "application/json",
        },
      });
      const elapsed = Math.round(
        (typeof performance !== "undefined" ? performance.now() : Date.now()) - started
      );

      if (!res.ok && res.status !== 401 && res.status !== 404) {
        setProbeState({
          status: "error",
          message: tf(
            "Supabase returned status {status}. Check the project URL and Anon Key.",
            "Supabase ha risposto con stato {status}. Verifica URL e Anon Key.",
            { status: res.status }
          ),
        });
        return;
      }

      setSupabaseUrl(cleanUrl);
      setSupabaseAnonKey(cleanKey);
      setProbeState({
        status: "ok",
        latencyMs: elapsed,
        message: tf(
          "Supabase endpoint reachable ({ms} ms).",
          "Endpoint Supabase raggiungibile ({ms} ms).",
          { ms: elapsed }
        ),
      });
    } catch (err: unknown) {
      setProbeState({
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : tr("Unable to reach Supabase endpoint.", "Impossibile raggiungere l'endpoint Supabase."),
      });
    }
  };

  const handleNextFromStep1 = async () => {
    setStepError(null);
    if (dbChoice === "chrono_instance") {
      if (!serverUrl.trim()) {
        setStepError(
          tr(
            "Enter your Chrono instance domain or switch to local SQLite mode.",
            "Inserisci il dominio della tua istanza Chrono oppure scegli la modalita SQLite locale."
          )
        );
        return;
      }
      if (!supabaseUrl.trim() || !supabaseAnonKey.trim()) {
        const res = await probeChronoServer(serverUrl.trim());
        if (!res.ok || !res.supabaseUrl || !res.supabaseAnonKey) {
          setStepError(
            res.error ||
              tr(
                "Verify the instance via /api/public-config before continuing.",
                "Verifica l'istanza tramite /api/public-config prima di proseguire."
              )
          );
          return;
        }
        setServerUrl(res.serverUrl);
        if (res.instanceSlug !== undefined) setInstanceSlug(res.instanceSlug);
        setSupabaseUrl(res.supabaseUrl);
        setSupabaseAnonKey(res.supabaseAnonKey);
        if (res.mediaBaseUrl) setMediaBaseUrl(res.mediaBaseUrl);
      }
    }

    if (dbChoice === "custom_supabase") {
      const cleanUrl = normalizeServerUrl(supabaseUrl);
      const cleanKey = supabaseAnonKey.trim();
      if (!cleanUrl || !cleanKey) {
        setStepError(
          tr(
            "Enter both Supabase URL and Anon Key to connect a custom database.",
            "Inserisci sia l'URL Supabase sia la chiave Anon Key per collegare un database personalizzato."
          )
        );
        return;
      }
      setSupabaseUrl(cleanUrl);
      setSupabaseAnonKey(cleanKey);
    }

    setStep(2);
  };

  const handleNextFromStep2 = () => {
    setStepError(null);
    if (storageMode === "custom_cdn" && mediaBaseUrl.trim() && !normalizeServerUrl(mediaBaseUrl)) {
      setStepError(
        tr(
          "Enter a valid media domain URL or keep local storage.",
          "Inserisci un URL valido per il dominio media o usa l'archivio locale."
        )
      );
      return;
    }
    setStep(3);
  };

  const handleSkipWithLocalSqlite = () => {
    saveCloudConfig({
      mode: "local",
      offlineMode: true,
      setupCompleted: true,
      storageMode: "local",
      serverUrl: "",
      supabaseUrl: "",
      supabaseAnonKey: "",
      mediaBaseUrl: "",
    });
    refreshSupabaseClient();
    onComplete({ mode: "local", openLogin: false });
  };

  const handleFinish = (openLogin = false) => {
    setSaving(true);
    try {
      const isLocal = dbChoice === "local_sqlite";
      const cleanServer = isLocal ? "" : normalizeServerUrl(serverUrl);
      const cleanSupabaseUrl = isLocal ? "" : normalizeServerUrl(supabaseUrl);
      const cleanAnon = isLocal ? "" : supabaseAnonKey.trim();
      const resolvedStorage: ChronoStorageMode = isLocal ? "local" : storageMode;
      const resolvedMedia =
        resolvedStorage === "custom_cdn"
          ? normalizeServerUrl(mediaBaseUrl)
          : resolvedStorage === "instance_proxy" && cleanServer
            ? `${cleanServer}/media`
            : "";

      saveCloudConfig({
        mode: isLocal ? "local" : "cloud",
        offlineMode: isLocal,
        setupCompleted: true,
        instanceSlug: isLocal ? "" : instanceSlug.trim(),
        connectorUrl: normalizeServerUrl(connectorUrl) || "http://127.0.0.1:4789",
        serverUrl: cleanServer,
        supabaseUrl: cleanSupabaseUrl,
        supabaseAnonKey: cleanAnon,
        storageMode: resolvedStorage,
        mediaBaseUrl: resolvedMedia,
      });
      refreshSupabaseClient();
      onComplete({ mode: isLocal ? "local" : "cloud", openLogin });
    } finally {
      setSaving(false);
    }
  };

  const stepLabels = [
    tr("Database", "Database"),
    tr("Storage", "Storage"),
    tr("Ready", "Riepilogo"),
  ];

  const dbChoiceOptions: Array<{
    id: DesktopDatabaseChoice;
    title: string;
    detail: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "local_sqlite",
      title: tr("Local SQLite (Offline)", "SQLite Locale (Offline)"),
      detail: tr(
        "Immediate startup with chrono.db on disk. Zero external servers or login required.",
        "Avvio immediato con database chrono.db su disco. Nessun server esterno o login richiesto."
      ),
      icon: HardDrive,
    },
    {
      id: "chrono_instance",
      title: tr("Online Chrono Instance", "Istanza Chrono Online"),
      detail: tr(
        "Connect your self-hosted domain and load runtime configuration from /api/public-config.",
        "Collega il tuo dominio self-hosted caricando la configurazione a runtime da /api/public-config."
      ),
      icon: Globe,
    },
    {
      id: "custom_supabase",
      title: tr("Direct Supabase Credentials", "Credenziali Supabase Dirette"),
      detail: tr(
        "Provide your own Supabase project URL and public Anon Key directly.",
        "Inserisci manualmente l'URL del tuo progetto Supabase e la relativa Anon Key pubblica."
      ),
      icon: Database,
    },
  ];

  return (
    <div
      className="h-full w-full overflow-y-auto chrono-rework-scroll bg-[#090a0d] text-[#f1f3f5] px-4 py-6 sm:px-8 sm:py-10 flex flex-col items-center"
      role="region"
      aria-label={tr("Chrono Desktop instance setup", "Configurazione istanza Chrono Desktop")}
    >
      <div className="w-full max-w-[740px] flex flex-col gap-6">
        {/* Top bar (flowless, no divider line) */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/chrono-icon.svg" alt="" className="w-6 h-6 shrink-0" />
            <div className="flex flex-col min-w-0">
              <h1 className="rw-font-display text-[18px] font-semibold tracking-[-0.02em] text-[#f1f3f5]">
                {tr("Configure Chrono Desktop", "Configura Chrono Desktop")}
              </h1>
              <p className="text-[12.5px] text-[#9ea4b0]">
                {tr(
                  "Choose where projects, issues, and attachments live on this machine.",
                  "Scegli dove salvare progetti, issue e allegati su questo dispositivo."
                )}
              </p>
            </div>
          </div>

          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-11 md:min-h-[34px] px-3.5 rw-squircle-control bg-[#14151a] hover:bg-[#1c1e25] border border-[#262932] text-[12px] text-[#d4d8e0] cursor-pointer shrink-0 self-start sm:self-auto"
            >
              {tr("Cancel", "Annulla")}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSkipWithLocalSqlite}
              className="min-h-11 md:min-h-[34px] px-3.5 rw-squircle-control bg-[#14151a] hover:bg-[#1c1e25] border border-[#262932] text-[12px] text-[#d4d8e0] cursor-pointer shrink-0 self-start sm:self-auto"
            >
              {tr("Skip and use SQLite", "Salta e usa SQLite")}
            </button>
          )}
        </div>

        {/* Sequence progress indicator */}
        <ol className="grid grid-cols-3 gap-2">
          {stepLabels.map((label, idx) => {
            const num = (idx + 1) as 1 | 2 | 3;
            const active = step === num;
            const completed = step > num;
            return (
              <li key={label} className="min-w-0">
                <button
                  type="button"
                  disabled={!completed && !active}
                  onClick={() => {
                    if (completed) {
                      setStepError(null);
                      setStep(num);
                    }
                  }}
                  className={cn(
                    "w-full min-h-11 px-3 py-2 rw-squircle-control flex items-center gap-2 text-left",
                    active
                      ? "bg-[#f1f3f5] text-[#090a0d] font-semibold"
                      : completed
                        ? "bg-[#14151a] text-[#d4d8e0] hover:bg-[#1b1d24] cursor-pointer"
                        : "bg-[#101115] text-[#6c727f] cursor-default"
                  )}
                >
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    {completed ? "OK" : `0${num}`}
                  </span>
                  <span className="text-[12px] truncate">{label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* Step surface */}
        <div className="rounded-[18px] bg-[#0d0e11] border border-white/[0.08] p-5 sm:p-6 flex flex-col gap-5">
          {step === 1 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
                  {tr("1. Select database connection", "1. Seleziona connessione database")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Desktop launches locally by default with no preconfigured cloud keys.",
                    "Il client Desktop parte in locale per impostazione predefinita senza chiavi cloud incorporate."
                  )}
                </p>
              </div>

              <div className="flex flex-col gap-2.5" role="radiogroup" aria-label={tr("Database mode", "Modalita database")}>
                {dbChoiceOptions.map((opt) => {
                  const Icon = opt.icon;
                  const selected = dbChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectDbChoice(opt.id)}
                      className={cn(
                        "w-full min-h-[60px] p-4 rounded-[12px] border text-left flex items-start gap-3.5 cursor-pointer transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white",
                        selected
                          ? "bg-[#171920] border-[#e1e2e4]"
                          : "bg-[#111216] border-[#232630] hover:border-[#343846]"
                      )}
                    >
                      <Icon
                        className={cn(
                          "w-4 h-4 mt-0.5 shrink-0",
                          selected ? "text-[#f1f3f5]" : "text-[#8a909d]"
                        )}
                      />
                      <div className="flex flex-col gap-1 min-w-0">
                        <span className="text-[13px] font-semibold text-[#f1f3f5]">
                          {opt.title}
                        </span>
                        <span className="text-[12px] text-[#9ea4b0] leading-[1.45]">
                          {opt.detail}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {dbChoice === "chrono_instance" && (
                <div className="rounded-[12px] bg-[#121317] border border-[#232630] p-4 flex flex-col gap-3">
                  <label htmlFor="wizard-instance-url" className="text-[12px] font-medium text-[#d4d8e0]">
                    {tr("Chrono instance URL", "Indirizzo istanza Chrono")}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="wizard-instance-url"
                      type="url"
                      value={serverUrl}
                      onChange={(e) => {
                        setServerUrl(e.target.value);
                        setProbeState({ status: "idle", message: "" });
                        setStepError(null);
                      }}
                      placeholder="https://chrono.your-domain.com"
                      aria-invalid={probeState.status === "error"}
                      aria-describedby={probeState.message ? "wizard-probe-msg" : undefined}
                      className="flex-1 min-h-11 px-3.5 rw-squircle-control bg-[#0c0d10] border border-[#2a2e39] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] focus:border-[#e1e2e4] outline-none"
                    />
                    <button
                      type="button"
                      disabled={probeState.status === "checking"}
                      onClick={() => void handleProbeChronoInstance()}
                      className="min-h-11 px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-50 text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                    >
                      <RefreshCw
                        className={cn("w-3.5 h-3.5", probeState.status === "checking" && "animate-spin")}
                      />
                      <span>
                        {probeState.status === "checking"
                          ? tr("Checking...", "Verifica...")
                          : tr("Verify /api/public-config", "Verifica /api/public-config")}
                      </span>
                    </button>
                  </div>

                  {probeState.message && (
                    <p
                      id="wizard-probe-msg"
                      className={cn(
                        "text-[12px]",
                        probeState.status === "ok" ? "text-emerald-400" : "text-rose-400"
                      )}
                    >
                      {probeState.message}
                    </p>
                  )}

                  {supabaseUrl && (
                    <div className="text-[11.5px] font-mono text-[#8a909d] break-all">
                      Supabase: {supabaseUrl}
                    </div>
                  )}
                </div>
              )}

              {dbChoice === "custom_supabase" && (
                <div className="rounded-[12px] bg-[#121317] border border-[#232630] p-4 flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="wizard-supabase-url" className="text-[12px] font-medium text-[#d4d8e0]">
                      {tr("Supabase Project URL", "URL Progetto Supabase")}
                    </label>
                    <input
                      id="wizard-supabase-url"
                      type="url"
                      value={supabaseUrl}
                      onChange={(e) => {
                        setSupabaseUrl(e.target.value);
                        setProbeState({ status: "idle", message: "" });
                        setStepError(null);
                      }}
                      placeholder="https://your-project-ref.supabase.co"
                      className="w-full min-h-11 px-3.5 rw-squircle-control bg-[#0c0d10] border border-[#2a2e39] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] focus:border-[#e1e2e4] outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="wizard-supabase-anon" className="text-[12px] font-medium text-[#d4d8e0]">
                      {tr("Supabase Public Anon Key", "Supabase Anon Key pubblica")}
                    </label>
                    <input
                      id="wizard-supabase-anon"
                      type="password"
                      value={supabaseAnonKey}
                      onChange={(e) => {
                        setSupabaseAnonKey(e.target.value);
                        setProbeState({ status: "idle", message: "" });
                        setStepError(null);
                      }}
                      placeholder="eyJ..."
                      className="w-full min-h-11 px-3.5 rw-squircle-control bg-[#0c0d10] border border-[#2a2e39] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] focus:border-[#e1e2e4] outline-none"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={probeState.status === "checking"}
                      onClick={() => void handleProbeSupabaseDirect()}
                      className="min-h-11 md:min-h-[34px] px-4 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[12px] font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-2 cursor-pointer self-start"
                    >
                      <RefreshCw
                        className={cn("w-3.5 h-3.5", probeState.status === "checking" && "animate-spin")}
                      />
                      <span>{tr("Test Supabase endpoint", "Verifica endpoint Supabase")}</span>
                    </button>

                    {probeState.message && (
                      <span
                        className={cn(
                          "text-[12px]",
                          probeState.status === "ok" ? "text-emerald-400" : "text-rose-400"
                        )}
                      >
                        {probeState.message}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
                  {tr("2. Media storage and web domain", "2. Storage media e dominio online")}
                </h2>
                <p className="text-[12.5px] text-[#9ea4b0]">
                  {tr(
                    "Set how Desktop resolves attachments and optional online API routes.",
                    "Imposta come il client Desktop risolve allegati e rotte API dell'istanza online."
                  )}
                </p>
              </div>

              <div className="flex flex-col gap-2.5" role="radiogroup" aria-label={tr("Storage mode", "Modalita storage")}>
                {(
                  [
                    {
                      id: "local" as const,
                      title: tr("Local storage (chrono.db)", "Archivio locale (chrono.db)"),
                      detail: tr(
                        "Store file metadata and local workspace state directly on disk.",
                        "Salva allegati e metadati del workspace direttamente sul dispositivo."
                      ),
                    },
                    {
                      id: "instance_proxy" as const,
                      title: tr("Online instance /media proxy", "Proxy /media dell'istanza online"),
                      detail: tr(
                        "Resolve project covers and uploaded assets via your Chrono web server.",
                        "Risolvi copertine e asset caricati attraverso il server web Chrono collegato."
                      ),
                    },
                    {
                      id: "custom_cdn" as const,
                      title: tr("Custom storage or CDN domain", "Dominio storage o CDN personalizzato"),
                      detail: tr(
                        "Point media reads to your own R2 or S3 public domain.",
                        "Indirizza la lettura dei media verso un tuo dominio pubblico R2 o S3."
                      ),
                    },
                  ] as const
                ).map((opt) => {
                  const selected = storageMode === opt.id;
                  const disabledLocalOnly = dbChoice === "local_sqlite" && opt.id !== "local";
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabledLocalOnly}
                      onClick={() => setStorageMode(opt.id)}
                      className={cn(
                        "w-full min-h-[56px] p-4 rounded-[12px] border text-left flex flex-col gap-1 transition-colors duration-150",
                        disabledLocalOnly
                          ? "opacity-40 cursor-not-allowed bg-[#101115] border-[#1f222c]"
                          : selected
                            ? "bg-[#171920] border-[#e1e2e4] cursor-pointer"
                            : "bg-[#111216] border-[#232630] hover:border-[#343846] cursor-pointer"
                      )}
                    >
                      <span className="text-[13px] font-semibold text-[#f1f3f5]">
                        {opt.title}
                      </span>
                      <span className="text-[12px] text-[#9ea4b0]">{opt.detail}</span>
                    </button>
                  );
                })}
              </div>

              {dbChoice !== "local_sqlite" && (
                <div className="rounded-[12px] bg-[#121317] border border-[#232630] p-4 flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="wizard-domain-optional" className="text-[12px] font-medium text-[#d4d8e0]">
                      {tr("Chrono web domain (optional for OAuth and Nodes API)", "Dominio web Chrono (opzionale per OAuth e API Nodes)")}
                    </label>
                    <input
                      id="wizard-domain-optional"
                      type="url"
                      value={serverUrl}
                      onChange={(e) => setServerUrl(e.target.value)}
                      placeholder="https://chrono.your-domain.com"
                      className="w-full min-h-11 px-3.5 rw-squircle-control bg-[#0c0d10] border border-[#2a2e39] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] focus:border-[#e1e2e4] outline-none"
                    />
                  </div>

                  {storageMode === "custom_cdn" && (
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="wizard-media-domain" className="text-[12px] font-medium text-[#d4d8e0]">
                        {tr("Custom Media / R2 Public Base URL", "Base URL pubblico Media o R2")}
                      </label>
                      <input
                        id="wizard-media-domain"
                        type="url"
                        value={mediaBaseUrl}
                        onChange={(e) => setMediaBaseUrl(e.target.value)}
                        placeholder="https://img.your-domain.com"
                        className="w-full min-h-11 px-3.5 rw-squircle-control bg-[#0c0d10] border border-[#2a2e39] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] focus:border-[#e1e2e4] outline-none"
                      />
                      <span className="text-[11.5px] text-[#8a909d]">
                        {tr(
                          "Private S3/R2 signing keys stay strictly on your Web server (/setup) or chrono-connector.",
                          "Le chiavi private S3 o R2 restano esclusivamente sul server Web (/setup) o in chrono-connector."
                        )}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5 pt-1">
                    <label htmlFor="wizard-connector-url" className="text-[12px] font-medium text-[#d4d8e0]">
                      {tr("Optional Local Chrono Connector URL", "Indirizzo Chrono Connector locale (opzionale)")}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="wizard-connector-url"
                        type="url"
                        value={connectorUrl}
                        onChange={(e) => setConnectorUrl(e.target.value)}
                        placeholder="http://127.0.0.1:4789"
                        className="flex-1 min-h-11 px-3.5 rw-squircle-control bg-[#0c0d10] border border-[#2a2e39] text-[12.5px] font-mono text-[#f1f3f5] outline-none"
                      />
                      <button
                        type="button"
                        disabled={probingConnector}
                        onClick={() => void handleProbeLocalConnector()}
                        className="min-h-11 px-3.5 rw-squircle-control bg-[#1c1e25] border border-[#323642] text-[12px] text-[#f1f3f5] cursor-pointer shrink-0"
                      >
                        {probingConnector ? tr("Testing...", "Verifica...") : tr("Verify Connector", "Verifica Connector")}
                      </button>
                    </div>
                    {connectorProbeMsg && (
                      <span className="text-[11.5px] text-[#9ea4b0]">{connectorProbeMsg}</span>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="flex flex-col">
                  <h2 className="rw-font-display text-[15px] font-semibold text-[#f1f3f5]">
                    {tr("3. Ready to launch", "3. Pronto per l'avvio")}
                  </h2>
                  <p className="text-[12.5px] text-[#9ea4b0]">
                    {tr(
                      "Review your choices. You can adjust them anytime under Settings -> Data & Backup.",
                      "Verifica i parametri scelti. Potrai modificarli in qualsiasi momento da Impostazioni -> Dati e Backup."
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-[12px] bg-[#121317] border border-[#232630] flex flex-col gap-1">
                  <span className="text-[11.5px] text-[#8a909d] inline-flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5" />
                    {tr("Database mode", "Modalita database")}
                  </span>
                  <span className="text-[13px] font-semibold text-[#f1f3f5]">
                    {dbChoice === "local_sqlite"
                      ? tr("Local SQLite (chrono.db)", "SQLite Locale (chrono.db)")
                      : dbChoice === "chrono_instance"
                        ? tr("Online Instance (/api/public-config)", "Istanza Online (/api/public-config)")
                        : tr("Direct Supabase Postgres", "Supabase Postgres Diretto")}
                  </span>
                  {dbChoice !== "local_sqlite" && supabaseUrl && (
                    <span className="text-[11px] font-mono text-[#9ea4b0] truncate">
                      {supabaseUrl}
                    </span>
                  )}
                </div>

                <div className="p-3.5 rounded-[12px] bg-[#121317] border border-[#232630] flex flex-col gap-1">
                  <span className="text-[11.5px] text-[#8a909d] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {tr("Storage & Domain", "Storage e Dominio")}
                  </span>
                  <span className="text-[13px] font-semibold text-[#f1f3f5]">
                    {storageMode === "local" || dbChoice === "local_sqlite"
                      ? tr("Local storage only", "Solo archivio locale")
                      : storageMode === "custom_cdn"
                        ? mediaBaseUrl || tr("Custom CDN", "CDN personalizzato")
                        : serverUrl
                          ? `${serverUrl}/media`
                          : tr("Instance /media proxy", "Proxy /media istanza")}
                  </span>
                  <span className="text-[11px] text-[#9ea4b0]">
                    {dbChoice === "local_sqlite"
                      ? tr("No mandatory login gate.", "Nessun login obbligatorio.")
                      : tr("Runtime endpoints saved to SQLite.", "Endpoint salvati in SQLite.")}
                  </span>
                </div>
              </div>
            </>
          )}

          {stepError && (
            <p
              role="alert"
              className="rounded-[10px] bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-[12px] text-rose-300"
            >
              {stepError}
            </p>
          )}

          {/* Action footer without full-width hairline bars */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setStepError(null);
                  setStep((prev) => (prev === 3 ? 2 : 1));
                }}
                className="min-h-11 md:min-h-[36px] px-4 rw-squircle-control bg-[#14151a] hover:bg-[#1c1e25] border border-[#262932] text-[12.5px] font-medium text-[#d4d8e0] cursor-pointer"
              >
                {tr("Back", "Indietro")}
              </button>
            ) : (
              <span />
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {step === 1 && (
                <button
                  type="button"
                  onClick={() => void handleNextFromStep1()}
                  className="min-h-11 md:min-h-[36px] px-5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#090a0d] text-[12.5px] font-semibold cursor-pointer"
                >
                  {tr("Continue", "Continua")}
                </button>
              )}

              {step === 2 && (
                <button
                  type="button"
                  onClick={handleNextFromStep2}
                  className="min-h-11 md:min-h-[36px] px-5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#090a0d] text-[12.5px] font-semibold cursor-pointer"
                >
                  {tr("Review setup", "Verifica riepilogo")}
                </button>
              )}

              {step === 3 && (
                <>
                  {dbChoice !== "local_sqlite" && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleFinish(true)}
                      className="min-h-11 md:min-h-[36px] px-4 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[12.5px] font-medium text-[#f1f3f5] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>{tr("Save and sign in", "Salva e accedi")}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleFinish(false)}
                    className="min-h-11 md:min-h-[36px] px-5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#090a0d] text-[12.5px] font-semibold cursor-pointer"
                  >
                    {dbChoice === "local_sqlite"
                      ? tr("Launch in Local SQLite", "Avvia su SQLite Locale")
                      : tr("Save and open workspace", "Salva e apri workspace")}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
