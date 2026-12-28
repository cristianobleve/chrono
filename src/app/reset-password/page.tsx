"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { apiFetch, hasNetworkConnection, isOfflineModeActive } from "@/lib/cloudConfig";
import { useTranslation } from "@/i18n";
import { ChronoWordmark } from "@/components/ui/ChronoLogo";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [verifyingLink, setVerifyingLink] = useState(true);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY" || (session && searchParams.get("recovery") === "1")) {
        setHasSession(true);
        setVerifyingLink(false);
      }
    });

    void (async () => {
      try {
        const recoveryParam = searchParams.get("recovery") === "1" || searchParams.get("type") === "recovery";
        const code = searchParams.get("code");
        const tokenHash = searchParams.get("token_hash");
        const hash = typeof window !== "undefined" ? window.location.hash : "";

        if (hash && hash.includes("access_token=")) {
          const hashParams = new URLSearchParams(hash.substring(1));
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          if (accessToken && refreshToken) {
            const { data, error: sessionErr } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (!sessionErr && data.session && mounted) {
              setHasSession(true);
              window.history.replaceState(null, "", "/reset-password?recovery=1");
              setVerifyingLink(false);
              return;
            }
          }
        }

        if (tokenHash) {
          const { data, error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });
          if (!otpErr && data.session && mounted) {
            setHasSession(true);
            window.history.replaceState(null, "", "/reset-password?recovery=1");
            setVerifyingLink(false);
            return;
          }
        }

        if (code) {
          const { data, error: codeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (!codeErr && data.session && mounted) {
            setHasSession(true);
            window.history.replaceState(null, "", "/reset-password?recovery=1");
            setVerifyingLink(false);
            return;
          }
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (mounted) {
          setHasSession(Boolean(session && recoveryParam));
        }
      } catch (err: unknown) {
        if (mounted) {
          const msg = err instanceof Error ? err.message : isIt ? "Impossibile verificare il link." : "Unable to verify recovery link.";
          setError(msg);
        }
      } finally {
        if (mounted) {
          setVerifyingLink(false);
        }
      }
    })();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [searchParams, isIt]);

  const validateEmail = (val: string): string | null => {
    const trimmed = val.trim();
    if (!trimmed) {
      return isIt ? "Inserisci il tuo indirizzo email." : "Enter your email address.";
    }
    if (!trimmed.includes("@") || !trimmed.split("@")[1]?.includes(".")) {
      return isIt ? "L'email deve contenere @ e un dominio valido." : "Email must include @ and a valid domain.";
    }
    return null;
  };

  const requestReset = async (event: FormEvent) => {
    event.preventDefault();
    if (!hasNetworkConnection() || isOfflineModeActive()) {
      setError(
        isIt
          ? "Connessione Cloud non attiva o rete assente."
          : "Cloud mode is disabled or network is offline."
      );
      return;
    }

    const eErr = validateEmail(email);
    setEmailError(eErr);
    setError("");
    setMessage("");
    if (eErr || loading) return;

    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isIt ? "Impossibile inviare il link di recupero." : "Failed to send reset link."));
      } else {
        setMessage(
          isIt
            ? "Se l'indirizzo email e registrato, riceverai a breve un collegamento per reimpostare la password."
            : "If this email is registered, you will receive a password reset link shortly."
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isIt ? "Errore di rete durante l'invio." : "Network error while sending reset link.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const updatePassword = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const pErr = password.length < 8
      ? isIt ? "La password deve contenere almeno 8 caratteri." : "Password must be at least 8 characters."
      : null;
    const cErr = password !== confirmPassword
      ? isIt ? "Le due password non coincidono." : "Passwords do not match."
      : null;
    setPasswordError(pErr);
    setConfirmError(cErr);
    if (pErr || cErr || loading) return;

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
    } else {
      setPasswordUpdated(true);
      setMessage(
        isIt
          ? "Password aggiornata. Puoi accedere al workspace."
          : "Password updated. You can now access your workspace."
      );
      setTimeout(() => {
        router.push("/projects");
      }, 1500);
    }
    setLoading(false);
  };

  return (
    <main className="chrono-rework-shell min-h-screen bg-[#090a0d] text-[#f1f3f5] flex items-center justify-center p-6">
      <section className="w-full max-w-[440px] rw-squircle-card bg-[#121317] p-7 sm:p-8 text-left flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 rw-squircle-control" aria-label="Chrono home">
            <div className="w-7 h-7 rw-squircle-badge bg-[#17191f] border border-[#262932] flex items-center justify-center">
              <img src="/icon.png" alt="" className="h-4 w-4 object-contain" />
            </div>
            <ChronoWordmark logoSize={14} />
          </Link>
        </div>

        <div className="flex flex-col gap-1">
          <h1 className="rw-font-display text-2xl font-semibold tracking-tight text-[#f1f3f5]">
            {hasSession
              ? isIt
                ? "Imposta nuova password"
                : "Set a new password"
              : isIt
                ? "Reimposta password"
                : "Reset your password"}
          </h1>
          <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
            {verifyingLink
              ? isIt
                ? "Verifica del collegamento in corso..."
                : "Verifying recovery session..."
              : hasSession
                ? isIt
                  ? "Inserisci e conferma la nuova password per il tuo account."
                  : "Enter and confirm the new password for your account."
                : isIt
                  ? "Inserisci la tua email per ricevere il link di ripristino."
                  : "Enter your email address to receive a password recovery link."}
          </p>
        </div>

        {verifyingLink ? (
          <div className="py-4 text-[12px] text-[#9ea4b0]">
            {isIt ? "Caricamento sessione di recupero..." : "Loading recovery session..."}
          </div>
        ) : passwordUpdated ? (
          <div className="flex flex-col gap-4">
            <div className="rw-squircle-control border border-emerald-500/25 bg-emerald-500/10 p-4 text-[12px] text-emerald-300 flex items-center gap-2.5">
              <Check className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
            <Link
              href="/projects"
              className="inline-flex min-h-[42px] items-center justify-center rw-squircle-control bg-[#f1f3f5] hover:bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#0c0d10] transition-colors"
            >
              <span>{isIt ? "Continua su Chrono" : "Continue to Chrono"}</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={hasSession ? updatePassword : requestReset} noValidate className="flex flex-col gap-3.5 text-[12.5px]">
            {!hasSession ? (
              <div className="flex flex-col gap-1">
                <label htmlFor="reset-email" className="text-[11.5px] font-medium text-[#9ea4b0]">
                  {isIt ? "Indirizzo email" : "Email address"}
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  onBlur={() => setEmailError(validateEmail(email))}
                  placeholder={isIt ? "nome@azienda.com" : "name@company.com"}
                  autoComplete="email"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? "reset-email-error" : undefined}
                  className="h-[38px] rw-squircle-control border border-[#262932] bg-[#14151a] px-3.5 text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                />
                {emailError && (
                  <p id="reset-email-error" role="alert" className="text-[11px] text-rose-300">
                    {emailError}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-1">
                  <label htmlFor="new-password" className="text-[11.5px] font-medium text-[#9ea4b0]">
                    {isIt ? "Nuova password" : "New password"}
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (passwordError) setPasswordError(null);
                      }}
                      placeholder={isIt ? "Minimo 8 caratteri" : "At least 8 characters"}
                      autoComplete="new-password"
                      aria-invalid={Boolean(passwordError)}
                      aria-describedby={passwordError ? "reset-pass-error" : undefined}
                      className="w-full h-[38px] rw-squircle-control border border-[#262932] bg-[#14151a] px-3.5 pr-10 text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6c727f] hover:text-[#f1f3f5] cursor-pointer"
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
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {passwordError && (
                    <p id="reset-pass-error" role="alert" className="text-[11px] text-rose-300">
                      {passwordError}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="confirm-password" className="text-[11.5px] font-medium text-[#9ea4b0]">
                    {isIt ? "Conferma nuova password" : "Confirm new password"}
                  </label>
                  <input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      if (confirmError) setConfirmError(null);
                    }}
                    placeholder={isIt ? "Ripeti la nuova password" : "Repeat your new password"}
                    autoComplete="new-password"
                    aria-invalid={Boolean(confirmError)}
                    aria-describedby={confirmError ? "reset-confirm-error" : undefined}
                    className="h-[38px] rw-squircle-control border border-[#262932] bg-[#14151a] px-3.5 text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                  />
                  {confirmError && (
                    <p id="reset-confirm-error" role="alert" className="text-[11px] text-rose-300">
                      {confirmError}
                    </p>
                  )}
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rw-squircle-control px-3 py-2">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-[12px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rw-squircle-control px-3 py-2">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 min-h-[42px] inline-flex items-center justify-center rw-squircle-control bg-[#f1f3f5] hover:bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#0c0d10] transition-colors disabled:opacity-45 cursor-pointer"
            >
              <span>
                {loading
                  ? isIt
                    ? "Invio..."
                    : "Submitting..."
                  : hasSession
                    ? isIt
                      ? "Salva nuova password"
                      : "Save new password"
                    : isIt
                      ? "Invia link di recupero"
                      : "Send recovery link"}
              </span>
            </button>
          </form>
        )}

        <p className="text-left text-[12px] text-[#6c727f]">
          <Link href="/login" className="text-[#f1f3f5] underline underline-offset-4">
            {isIt ? "Torna al login" : "Back to sign in"}
          </Link>
        </p>
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090a0d]" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
