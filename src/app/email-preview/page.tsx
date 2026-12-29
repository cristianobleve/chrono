"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Mail,
  Monitor,
  Send,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

type EmailType = "invite" | "recovery" | "welcome";
type ViewportMode = "desktop" | "mobile";
type TabMode = "visual" | "html" | "text";

interface EmailPayload {
  subject: string;
  text: string;
  html: string;
}

interface TemplateOption {
  id: EmailType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export default function EmailPreviewPage() {
  const { tr, tf } = useTranslation();
  const currentUser = useLinearStore((state) => state.currentUser);

  const templates = useMemo<TemplateOption[]>(
    () => [
      {
        id: "invite",
        label: tr("Workspace Invite", "Invito Workspace"),
        description: tr(
          "Notification sent to new collaborators with their assigned role.",
          "Notifica inviata ai nuovi collaboratori con ruolo assegnato."
        ),
        icon: Mail,
      },
      {
        id: "recovery",
        label: tr("Password Recovery", "Recupero Password"),
        description: tr(
          "Temporary link to reset account access.",
          "Collegamento temporaneo per reimpostare l'accesso."
        ),
        icon: KeyRound,
      },
      {
        id: "welcome",
        label: tr("Account Welcome", "Benvenuto Account"),
        description: tr(
          "Initial confirmation upon profile creation.",
          "Conferma iniziale alla creazione del profilo."
        ),
        icon: Sparkles,
      },
    ],
    [tr]
  );

  const [selectedType, setSelectedType] = useState<EmailType>("invite");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [tab, setTab] = useState<TabMode>("visual");
  const [emailData, setEmailData] = useState<EmailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [testEmail, setTestEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeHeight, setIframeHeight] = useState<number>(640);

  useEffect(() => {
    if (!testEmail && currentUser?.email) {
      setTestEmail(currentUser.email);
    }
  }, [currentUser?.email, testEmail]);

  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setLoadError(null);

    fetch(`/api/email-preview?type=${selectedType}&format=json`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(tf("Invalid response ({status})", "Risposta non valida ({status})", { status: res.status }));
        }
        return res.json();
      })
      .then((data: EmailPayload) => {
        if (!isCancelled) {
          setEmailData(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          const message = err instanceof Error ? err.message : tr("Unable to load template.", "Impossibile caricare il template.");
          setLoadError(message);
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedType, tf, tr]);

  const measureIframeHeight = useCallback(() => {
    const node = iframeRef.current;
    if (!node) return;
    try {
      const doc = node.contentDocument;
      if (!doc) return;
      const measured = Math.max(
        doc.documentElement?.scrollHeight || 0,
        doc.body?.scrollHeight || 0
      );
      if (measured > 200) {
        setIframeHeight(measured + 12);
      }
    } catch {
      // Fallback height already set cleanly
    }
  }, []);

  useEffect(() => {
    if (tab !== "visual") return;
    const timer = setTimeout(measureIframeHeight, 240);
    return () => clearTimeout(timer);
  }, [viewport, tab, selectedType, measureIframeHeight]);

  const handleCopy = (value: string, key: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = testEmail.trim();
    if (!target || !target.includes("@")) {
      setSendFeedback({
        ok: false,
        text: tr("Enter a valid email address with @.", "Inserisci un indirizzo email valido completo di @."),
      });
      return;
    }
    if (isSending) return;

    setIsSending(true);
    setSendFeedback(null);

    try {
      const res = await fetch("/api/email-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: target,
          type: selectedType,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSendFeedback({
          ok: true,
          text: tf("Test email sent to {email}.", "Email di prova inviata a {email}.", { email: target }),
        });
      } else {
        const detail =
          data?.results?.[selectedType]?.error ||
          data?.error ||
          tr("SMTP delivery failed. Check server credentials.", "Invio SMTP non riuscito. Verifica le credenziali server.");
        setSendFeedback({ ok: false, text: detail });
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : tr("Network error during test delivery.", "Errore di rete durante l'invio di prova.");
      setSendFeedback({ ok: false, text: message });
    } finally {
      setIsSending(false);
    }
  };

  const activeTemplate = templates.find((item) => item.id === selectedType) || templates[0];

  return (
    <div className="flex-1 p-6 md:p-10 w-full max-w-5xl flex flex-col gap-7 text-ink select-none pb-24">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Link href="/settings/members" className="hover:text-white transition-colors">
              {tr("Members", "Collaboratori")}
            </Link>
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-300">{tr("Email Templates", "Template Email")}</span>
          </div>
          <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
            {tr("Email Templates", "Template Email")}
          </h1>
          <p className="text-xs text-zinc-400 max-w-[65ch]">
            {tr(
              "Preview, inspect source, and send test deliveries for Chrono emails.",
              "Anteprima, ispezione sorgente e invio di prova delle comunicazioni inviate da Chrono."
            )}
          </p>
        </div>

        <a
          href={`/api/email-preview?type=${selectedType}`}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[40px] sm:min-h-0 h-9 px-3 rounded-[8px] border border-white/10 bg-[#101014] hover:border-white/25 text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors shrink-0 self-start sm:self-auto"
        >
          <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
          <span>{tr("Open raw HTML", "Apri HTML isolato")}</span>
        </a>
      </header>

      {/* Template Switcher + View Controls */}
      <section className="rounded-[12px] bg-[#101014] border border-white/10 p-4 md:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label={tr("Select email template", "Seleziona template email")}
            className="flex flex-wrap items-center gap-1.5"
          >
            {templates.map((tpl) => {
              const Icon = tpl.icon;
              const isSelected = selectedType === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedType(tpl.id)}
                  className={cn(
                    "min-h-[44px] sm:min-h-[36px] px-3 rounded-[8px] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer border",
                    isSelected
                      ? "bg-white text-zinc-950 border-white font-semibold"
                      : "bg-[#08080a] text-zinc-400 border-white/10 hover:text-white hover:border-white/20"
                  )}
                >
                  <Icon
                    className={cn("w-3.5 h-3.5", isSelected ? "text-zinc-950" : "text-zinc-500")}
                  />
                  <span>{tpl.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab === "visual" && (
              <div className="flex items-center gap-1 p-1 rounded-[8px] bg-[#08080a] border border-white/10">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  aria-label={tr("Desktop preview", "Anteprima desktop")}
                  aria-pressed={viewport === "desktop"}
                  className={cn(
                    "min-h-[36px] sm:min-h-[28px] px-2.5 rounded-[6px] text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                    viewport === "desktop"
                      ? "bg-zinc-800 text-white font-medium"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  aria-label={tr("Mobile preview", "Anteprima mobile")}
                  aria-pressed={viewport === "mobile"}
                  className={cn(
                    "min-h-[36px] sm:min-h-[28px] px-2.5 rounded-[6px] text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                    viewport === "mobile"
                      ? "bg-zinc-800 text-white font-medium"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            )}

            <div className="flex items-center gap-1 p-1 rounded-[8px] bg-[#08080a] border border-white/10">
              {(
                [
                  { id: "visual", label: tr("Preview", "Anteprima") },
                  { id: "html", label: "HTML" },
                  { id: "text", label: tr("Text", "Testo") },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  aria-pressed={tab === item.id}
                  className={cn(
                    "min-h-[36px] sm:min-h-[28px] px-2.5 rounded-[6px] text-xs transition-colors cursor-pointer",
                    tab === item.id
                      ? "bg-zinc-800 text-white font-medium"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-xs text-zinc-500">{activeTemplate.description}</p>

        {/* Subject + Test Send Row */}
        <div className="pt-3 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-medium text-zinc-500 shrink-0">{tr("Subject:", "Oggetto:")}</span>
            <span className="text-xs font-medium text-white truncate">
              {emailData?.subject || tr("Loading...", "Caricamento...")}
            </span>
            {emailData && (
              <button
                type="button"
                onClick={() => handleCopy(emailData.subject, "subject")}
                aria-label={tr("Copy email subject", "Copia oggetto email")}
                className="min-h-[32px] px-2 rounded-[6px] border border-white/10 bg-[#08080a] hover:border-white/25 text-[11px] text-zinc-300 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                {copiedKey === "subject" ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedKey === "subject" ? tr("Copied", "Copiato") : tr("Copy", "Copia")}</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSendTestEmail} className="flex items-center gap-2 shrink-0">
            <label htmlFor="preview-test-email" className="sr-only">
              {tr("Test email recipient", "Destinatario invio di prova")}
            </label>
            <input
              id="preview-test-email"
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder={tr("recipient@domain.com", "destinatario@dominio.it")}
              className="h-9 w-52 sm:w-60 px-3 rounded-[8px] bg-[#08080a] border border-white/10 focus:border-white/30 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={isSending}
              className="h-9 px-3 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSending ? tr("Sending...", "Invio...") : tr("Send test", "Invia prova")}</span>
            </button>
          </form>
        </div>

        {sendFeedback && (
          <div
            role="status"
            className={cn(
              "text-xs px-3 py-2 rounded-[8px] border",
              sendFeedback.ok
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                : "bg-red-500/10 border-red-500/25 text-red-300"
            )}
          >
            {sendFeedback.text}
          </div>
        )}
      </section>

      {/* Main Preview Stage */}
      <section aria-label={tr("Email preview area", "Area anteprima email")}>
        {loading ? (
          <div className="rounded-[12px] border border-white/10 bg-[#08080a] h-72 flex items-center justify-center text-xs text-zinc-500">
            {tr("Loading email preview...", "Caricamento anteprima email...")}
          </div>
        ) : loadError || !emailData ? (
          <div className="rounded-[12px] border border-red-500/25 bg-red-500/10 p-6 text-xs text-red-300">
            {loadError || tr("Unable to load the selected template.", "Impossibile caricare il template selezionato.")}
          </div>
        ) : tab === "visual" ? (
          <div className="rounded-[12px] border border-white/10 bg-[#08080a] p-4 sm:p-6 flex justify-center">
            <div
              className={cn(
                "w-full transition-[max-width] duration-200 rounded-[10px] overflow-hidden border border-white/10 bg-[#f4f4f5]",
                viewport === "desktop" ? "max-w-[640px]" : "max-w-[390px]"
              )}
            >
              <iframe
                ref={iframeRef}
                key={`${selectedType}`}
                src={`/api/email-preview?type=${selectedType}`}
                title={tf("{label} preview", "Anteprima {label}", { label: activeTemplate.label })}
                scrolling="no"
                onLoad={measureIframeHeight}
                style={{ height: `${iframeHeight}px` }}
                className="w-full border-0 bg-[#f4f4f5] block"
              />
            </div>
          </div>
        ) : tab === "html" ? (
          <div className="rounded-[12px] border border-white/10 bg-[#101014] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-zinc-400">{tr("Full HTML source", "Codice HTML completo")}</span>
              <button
                type="button"
                onClick={() => handleCopy(emailData.html, "html")}
                className="h-8 px-2.5 rounded-[7px] bg-[#08080a] border border-white/10 hover:border-white/25 text-xs text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedKey === "html" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === "html" ? tr("HTML copied", "HTML copiato") : tr("Copy HTML", "Copia HTML")}</span>
              </button>
            </div>
            <pre className="p-5 font-mono text-xs text-zinc-300 overflow-x-auto leading-relaxed max-h-[680px] select-text">
              {emailData.html}
            </pre>
          </div>
        ) : (
          <div className="rounded-[12px] border border-white/10 bg-[#101014] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-zinc-400">{tr("Plain text version", "Versione testo semplice")}</span>
              <button
                type="button"
                onClick={() => handleCopy(emailData.text, "text")}
                className="h-8 px-2.5 rounded-[7px] bg-[#08080a] border border-white/10 hover:border-white/25 text-xs text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedKey === "text" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === "text" ? tr("Text copied", "Testo copiato") : tr("Copy text", "Copia testo")}</span>
              </button>
            </div>
            <pre className="p-5 font-mono text-xs text-zinc-300 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[680px] select-text">
              {emailData.text}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
