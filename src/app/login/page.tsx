"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Fingerprint, HardDrive, Sliders, WifiOff } from "lucide-react";
import { ChronoBrandLockup } from "@/components/ui/ChronoLogo";
import { Silk } from "@/components/ui/react-bits/Silk";
import { isPasskeySupported } from "@/lib/passkeyAuth";
import { refreshSupabaseClient, supabase } from "@/lib/supabase";
import { signInWithChronoOAuth } from "@/lib/oauth";
import { isDesktopApp } from "@/lib/desktop";
import {
  getCloudConfig,
  hasNetworkConnection,
  isSupabaseConfigured,
  probeChronoServer,
  saveCloudConfig,
} from "@/lib/cloudConfig";
import { useTranslation } from "@/i18n";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToast, ensureLocalStandaloneWorkspace } = useLinearStore();
  const { tr, tf, isIt } = useTranslation();

  const nextParam = searchParams?.get("next");
  const signupHref = nextParam ? `/signup?next=${encodeURIComponent(nextParam)}` : "/signup";
  const resetHref = nextParam ? `/reset-password?next=${encodeURIComponent(nextParam)}` : "/reset-password";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [passkeyAvailable, setPasskeyAvailable] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [networkOnline, setNetworkOnline] = useState(true);
  const [serverUrl, setServerUrl] = useState("");
  const [instanceSlug, setInstanceSlug] = useState(
    (process.env.NEXT_PUBLIC_INSTANCE_SLUG || process.env.NEXT_PUBLIC_INSTANCE_NAME || "").trim()
  );
  const [unconfiguredWeb, setUnconfiguredWeb] = useState(false);

  useEffect(() => {
    setPasskeyAvailable(isPasskeySupported());
    const desktop = isDesktopApp();
    setIsDesktop(desktop);
    setNetworkOnline(hasNetworkConnection());
    if (desktop) {
      const cfg = getCloudConfig();
      setServerUrl(cfg.serverUrl || "");
      if (cfg.instanceSlug) {
        setInstanceSlug(cfg.instanceSlug);
      }
    } else {
      fetch("/api/public-config", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) return;
          const slug = typeof data.instanceSlug === "string" && data.instanceSlug.trim()
            ? data.instanceSlug.trim()
            : typeof data.instanceName === "string"
              ? data.instanceName.trim()
              : "";
          if (slug) setInstanceSlug(slug);
          if (data.mode === "unconfigured") {
            setUnconfiguredWeb(true);
          }
        })
        .catch(() => {});
    }
    const onOnline = () => setNetworkOnline(true);
    const onOffline = () => setNetworkOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const handleContinueOfflineLocal = () => {
    saveCloudConfig({ mode: "local", offlineMode: true });
    useLinearStore.setState({ supabaseStatus: "local" });
    ensureLocalStandaloneWorkspace();
    const target =
      nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
        ? nextParam
        : "/issues";
    router.replace(target);
  };

  const validateEmailValue = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return isIt ? "Inserisci il tuo indirizzo email." : "Enter your email address.";
    }
    if (!trimmed.includes("@") || !trimmed.split("@")[1]?.includes(".")) {
      return isIt ? "L'email deve includere una chiocciola (@) e un dominio valido." : "Email must include @ and a valid domain.";
    }
    return null;
  };

  const validatePasswordValue = (raw: string): string | null => {
    if (!raw) {
      return isIt ? "Inserisci la password." : "Enter your password.";
    }
    return null;
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasNetworkConnection()) {
      setFormError(
        tr(
          "No internet connection. Use Chrono in local offline mode.",
          "Connessione internet assente. Usa Chrono in modalità locale (Offline)."
        )
      );
      return;
    }

    const eErr = validateEmailValue(email);
    const pErr = validatePasswordValue(password);
    setEmailError(eErr);
    setPasswordError(pErr);
    setFormError(null);
    if (eErr || pErr) return;

    setLoading(true);

    try {
      if (isDesktop && serverUrl.trim()) {
        const res = await probeChronoServer(serverUrl.trim());
        if (!res.ok || !res.supabaseUrl || !res.supabaseAnonKey) {
          throw new Error(res.error || tr("Chrono server unreachable.", "Server Chrono non raggiungibile."));
        }
        saveCloudConfig({
          mode: "cloud",
          offlineMode: false,
          serverUrl: res.serverUrl,
          supabaseUrl: res.supabaseUrl,
          supabaseAnonKey: res.supabaseAnonKey,
        });
        refreshSupabaseClient();
      } else if (isDesktop && !isSupabaseConfigured()) {
        throw new Error(
          tr(
            "Enter a Chrono instance URL (e.g. https://chrono.your-domain.com) or continue in local mode.",
            "Inserisci URL istanza Chrono (es. https://chrono.tuaazienda.it) o continua in modalità locale."
          )
        );
      } else {
        saveCloudConfig({ mode: "cloud", offlineMode: false });
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }
      if (!data.session) {
        throw new Error(tr("Session unavailable. Try again in a few seconds.", "Sessione non disponibile. Riprova tra qualche secondo."));
      }

      saveCloudConfig({
        mode: "cloud",
        offlineMode: false,
        linkedEmail: data.session.user?.email || email.trim(),
      });

      addToast({
        title: tr("Signed in", "Accesso Effettuato"),
        description: tr("Welcome to Chrono.", "Benvenuto su Chrono."),
        type: "success",
      });

      const destination =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : isDesktop
            ? "/issues"
            : "/projects";
      window.location.assign(destination);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : tr(
              "Unable to sign in. Check your credentials.",
              "Impossibile completare l'accesso. Verifica le credenziali."
            );
      setFormError(msg);
      addToast({
        title: tr("Sign in failed", "Accesso non riuscito"),
        description: msg,
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyAuth = async () => {
    addToast({
      title: tr("Passkey not configured", "Passkey non configurata"),
      description: tr(
        "WebAuthn verification must be connected to Supabase Auth before use.",
        "La verifica WebAuthn deve essere collegata a Supabase Auth prima di poter essere usata."
      ),
      type: "warning",
    });
  };

  const handleOAuthLogin = async (provider: "google" | "github" | "discord") => {
    setFormError(null);
    setLoading(true);
    const defaultTarget = isDesktop ? "/issues" : "/projects";
    const safeNextPath =
      nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
        ? nextParam
        : defaultTarget;

    const result = await signInWithChronoOAuth({
      provider,
      nextPath: safeNextPath,
      serverUrl: isDesktop ? serverUrl : undefined,
    });

    if (!result.ok) {
      const msg =
        result.error ||
        tf("Sign in with {provider} failed.", "Accesso con {provider} non riuscito.", {
          provider: provider.toUpperCase(),
        });
      setFormError(msg);
      addToast({
        title: tf("Sign in with {provider} failed", "Accesso con {provider} non riuscito", {
          provider: provider.toUpperCase(),
        }),
        description: msg,
        type: "error",
      });
      setLoading(false);
      return;
    }

    if (result.redirected) {
      return;
    }

    addToast({
      title: isIt ? "Accesso effettuato" : "Signed in",
      description: isIt ? "Account collegato su Chrono Desktop." : "Account linked on Chrono Desktop.",
      type: "success",
    });
    window.location.assign(safeNextPath);
  };

  return (
    <div className="chrono-rework-shell min-h-screen w-full bg-[#090a0d] flex flex-col lg:flex-row select-none text-[#f1f3f5]">
      <div className="w-full lg:w-[470px] xl:w-[500px] flex flex-col justify-between p-6 sm:p-10 md:p-12 z-20 bg-[#121317] shrink-0">
        <header className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center rw-squircle-control focus-visible:outline-2" aria-label="Chrono home">
            <ChronoBrandLockup instanceSlug={instanceSlug} logoSize={15} iconSize={22} />
          </Link>
        </header>

        <div className="my-auto w-full flex flex-col gap-5 py-6">
          <div className="flex flex-col gap-1">
            <h1 className="rw-font-display text-2xl sm:text-[1.75rem] font-semibold text-[#f1f3f5] tracking-tight leading-tight">
              {isIt ? "Accesso a Chrono" : "Sign in to Chrono"}
            </h1>
            <p className="text-[12.5px] text-[#9ea4b0]">
              {isDesktop
                ? isIt
                  ? "Lavora in locale su SQLite oppure collega un account Cloud Supabase."
                  : "Work locally with SQLite or connect a Supabase Cloud account."
                : isIt
                  ? "Accedi al tuo workspace Chrono."
                  : "Sign in to your Chrono workspace."}
            </p>
          </div>

          {!isDesktop && unconfiguredWeb && (
            <div className="rw-squircle-tray p-3.5 border border-[#262932] flex flex-col gap-2.5">
              <div className="flex items-start gap-2.5 text-[12px] text-[#d4d8e0]">
                <Sliders className="w-4 h-4 shrink-0 mt-0.5 text-[#9ea4b0]" />
                <span>
                  {isIt
                    ? "Istanza non ancora configurata. Completa Supabase, Cloudflare R2 e le chiavi API dal wizard web."
                    : "Instance not configured yet. Set up Supabase, Cloudflare R2, and API keys from the web wizard."}
                </span>
              </div>
              <Link
                href="/setup"
                className="min-h-10 px-3.5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12px] font-semibold inline-flex items-center justify-center self-start"
              >
                {isIt ? "Configura istanza (/setup)" : "Configure instance (/setup)"}
              </Link>
            </div>
          )}

          {isDesktop && (
            <button
              type="button"
              onClick={handleContinueOfflineLocal}
              className="w-full min-h-[44px] px-4 py-2.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <HardDrive className="w-4 h-4 shrink-0" />
              <span>
                {isIt
                  ? "Usa Chrono in modalità locale (Offline)"
                  : "Use Chrono in local mode (Offline)"}
              </span>
            </button>
          )}

          {!networkOnline && (
            <div
              role="status"
              className="rw-squircle-tray px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-amber-300"
            >
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                {isIt
                  ? "Rete assente. L'accesso Cloud richiede connessione internet."
                  : "Network offline. Cloud sign-in requires an internet connection."}
              </span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!networkOnline || loading}
              onClick={() => handleOAuthLogin("google")}
              className="min-h-[40px] flex items-center justify-center gap-2 py-2 px-3 rw-squircle-control bg-[#17191f] hover:bg-[#1c1e25] border border-[#262932] hover:border-[#323642] disabled:opacity-45 text-[#f1f3f5] text-[12px] font-medium transition-colors cursor-pointer"
              aria-label={tr("Sign in with Google", "Accedi con Google")}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" className="shrink-0">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>Google</span>
            </button>

            <button
              type="button"
              disabled={!networkOnline || loading}
              onClick={() => handleOAuthLogin("github")}
              className="min-h-[40px] flex items-center justify-center gap-2 py-2 px-3 rw-squircle-control bg-[#17191f] hover:bg-[#1c1e25] border border-[#262932] hover:border-[#323642] disabled:opacity-45 text-[#f1f3f5] text-[12px] font-medium transition-colors cursor-pointer"
              aria-label={tr("Sign in with GitHub", "Accedi con GitHub")}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" className="shrink-0 text-[#f1f3f5]">
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
              </svg>
              <span>GitHub</span>
            </button>

            <button
              type="button"
              disabled={!networkOnline || loading}
              onClick={() => handleOAuthLogin("discord")}
              className="min-h-[40px] flex items-center justify-center gap-2 py-2 px-3 rw-squircle-control bg-[#17191f] hover:bg-[#1c1e25] border border-[#262932] hover:border-[#323642] disabled:opacity-45 text-[#f1f3f5] text-[12px] font-medium transition-colors cursor-pointer"
              aria-label={tr("Sign in with Discord", "Accedi con Discord")}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="#5865F2" className="shrink-0">
                <path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.09.09 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.09 16.09 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09c-.01-.02-.04-.03-.07-.03c-1.5.26-2.93.71-4.27 1.33c-.01 0-.02.01-.03.02c-2.72 4.07-3.47 8.03-3.1 11.95c0 .02.01.04.03.05c1.8 1.32 3.53 2.12 5.24 2.65c.03.01.06 0 .07-.02c.4-.55.76-1.13 1.07-1.74c.02-.04 0-.08-.04-.09c-.57-.22-1.11-.48-1.64-.78c-.04-.02-.04-.08-.01-.11c.11-.08.22-.17.33-.25c.02-.02.05-.02.07-.01c3.44 1.57 7.15 1.57 10.55 0c.02-.01.05-.01.07.01c.11.09.22.17.33.26c.04.03.04.09-.01.11c-.52.31-1.07.56-1.64.78c-.04.01-.05.06-.04.09c.32.61.68 1.19 1.07 1.74c.02.02.05.03.08.02c1.71-.53 3.45-1.33 5.25-2.65c.02-.01.03-.03.03-.05c.44-4.53-.73-8.46-3.1-11.95c-.01-.01-.02-.02-.04-.02zM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.84 2.12-1.89 2.12zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.83 2.12-1.89 2.12z"/>
              </svg>
              <span>Discord</span>
            </button>
          </div>

          <form onSubmit={handlePasswordLogin} noValidate className="flex flex-col gap-3 text-[12.5px]">
            {isDesktop && (
              <div className="flex flex-col gap-1">
                <label htmlFor="login-server-url" className="text-[11.5px] text-[#9ea4b0]">
                  {isIt ? "URL istanza Chrono (opzionale)" : "Chrono instance URL (optional)"}
                </label>
                <input
                  id="login-server-url"
                  type="text"
                  placeholder="https://chrono.your-domain.com"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  className="w-full h-[38px] px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[#f1f3f5] text-[12px] font-mono placeholder:text-[#6c727f] outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="login-email" className="text-[11.5px] text-[#9ea4b0]">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                placeholder={isIt ? "nome@azienda.com" : "name@company.com"}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                  if (formError) setFormError(null);
                }}
                onBlur={() => setEmailError(validateEmailValue(email))}
                autoComplete="email"
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? "login-email-error" : undefined}
                className="w-full h-[38px] px-3.5 rw-squircle-control bg-[#14151a] border border-[#262932] text-[#f1f3f5] text-[12.5px] placeholder:text-[#6c727f] outline-none"
              />
              {emailError && (
                <p id="login-email-error" role="alert" className="text-[11px] text-rose-300 mt-0.5">
                  {emailError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="login-password" className="text-[11.5px] text-[#9ea4b0]">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (formError) setFormError(null);
                  }}
                  onBlur={() => setPasswordError(validatePasswordValue(password))}
                  autoComplete="current-password"
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? "login-password-error" : undefined}
                  className="w-full h-[38px] px-3.5 pr-10 rw-squircle-control bg-[#14151a] border border-[#262932] text-[#f1f3f5] text-[12.5px] placeholder:text-[#6c727f] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-[#6c727f] hover:text-[#f1f3f5] transition-colors cursor-pointer"
                  aria-label={
                    showPassword
                      ? isIt
                        ? "Nascondi password"
                        : "Hide password"
                      : isIt
                        ? "Mostra password"
                        : "Show password"
                  }
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordError && (
                <p id="login-password-error" role="alert" className="text-[11px] text-rose-300 mt-0.5">
                  {passwordError}
                </p>
              )}
            </div>

            {formError && (
              <p role="alert" className="text-[11.5px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rw-squircle-control px-3 py-2">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !networkOnline}
              className={
                isDesktop
                  ? "mt-1 w-full min-h-[42px] py-2.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] disabled:opacity-45 text-[#f1f3f5] font-semibold text-[12.5px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                  : "mt-1 w-full min-h-[42px] py-2.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] font-semibold text-[12.5px] transition-colors cursor-pointer flex items-center justify-center gap-2"
              }
            >
              {loading ? (
                <span>{isIt ? "Accesso in corso..." : "Signing in..."}</span>
              ) : (
                <span>{isIt ? "Accedi con Cloud" : "Sign in with Cloud"}</span>
              )}
            </button>
          </form>

          <div className="flex flex-col gap-2.5 text-left text-[12px] text-[#9ea4b0] pt-1">
            {passkeyAvailable && (
              <button
                type="button"
                onClick={handlePasskeyAuth}
                className="text-[#9ea4b0] hover:text-[#f1f3f5] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 self-start"
              >
                <Fingerprint className="w-3.5 h-3.5" />
                <span>{isIt ? "Accedi con passkey" : "Sign in with passkey"}</span>
              </button>
            )}

            <div className="text-[11.5px] text-[#6c727f] flex flex-wrap items-center justify-between gap-2">
              <span>
                {isIt ? "Non hai ancora un account? " : "Need an account? "}
                <Link
                  href={signupHref}
                  className="text-[#d4d8e0] hover:text-white font-medium transition-colors underline underline-offset-4"
                >
                  {isIt ? "Registrati" : "Sign up"}
                </Link>
              </span>

              <Link href={resetHref} className="text-[#9ea4b0] hover:text-white transition-colors underline underline-offset-4">
                {isIt ? "Reimposta password" : "Reset password"}
              </Link>
            </div>
          </div>
        </div>

        <footer className="text-[11px] font-mono text-[#6c727f] pt-4">
          <span>Chrono Platform</span>
        </footer>
      </div>

      <div className="hidden lg:flex flex-1 relative bg-[#090a0d] items-center justify-center overflow-hidden p-3">
        <div className="w-full h-full rw-workbench-sheet overflow-hidden relative bg-[#121317]">
          <Silk
            className="w-full h-full"
            color="#3f3f46"
            speed={0.8}
            scale={1.15}
            noiseIntensity={0.20}
            rotation={0.52}
          />
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen w-full bg-[#090a0d]" />}>
      <LoginContent />
    </Suspense>
  );
}
