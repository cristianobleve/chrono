"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { hasNetworkConnection } from "@/lib/cloudConfig";
import { useTranslation } from "@/i18n";
import { ChronoWordmark } from "@/components/ui/ChronoLogo";

function SignupContent() {
  const searchParams = useSearchParams();
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const next = searchParams.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/projects";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [networkOnline, setNetworkOnline] = useState(true);

  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setNetworkOnline(hasNetworkConnection());
    const onOnline = () => setNetworkOnline(true);
    const onOffline = () => setNetworkOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const validateName = (val: string): string | null => {
    if (!val.trim()) {
      return isIt ? "Inserisci il tuo nome completo." : "Enter your full name.";
    }
    return null;
  };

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

  const validatePassword = (val: string): string | null => {
    if (val.length < 8) {
      return isIt ? "La password deve avere almeno 8 caratteri." : "Password must be at least 8 characters.";
    }
    return null;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!hasNetworkConnection()) {
      setError(
        isIt
          ? "Connessione internet assente. La registrazione richiede la rete attiva."
          : "No internet connection. Creating a cloud account requires network access."
      );
      return;
    }

    const nErr = validateName(name);
    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    setNameError(nErr);
    setEmailError(eErr);
    setPasswordError(pErr);
    setError("");
    setMessage("");
    if (nErr || eErr || pErr || loading) return;

    setLoading(true);
    try {
      const { data, error: signupError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: name.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });
      if (signupError) {
        setError(signupError.message);
      } else if (data.session) {
        window.location.assign(safeNext);
      } else {
        setMessage(
          isIt
            ? "Controlla la tua email per confermare la registrazione."
            : "Check your email inbox to confirm your account."
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isIt ? "Errore durante la registrazione." : "Unable to create account.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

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
            {isIt ? "Crea il tuo account" : "Create your account"}
          </h1>
          <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">
            {isIt
              ? "Registrati con la tua email per accedere ai workspace condivisi."
              : "Sign up with your email address to access shared workspaces."}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5 text-[12.5px]">
          <div className="flex flex-col gap-1">
            <label htmlFor="signup-name" className="text-[11.5px] font-medium text-[#9ea4b0]">
              {isIt ? "Nome completo" : "Full name"}
            </label>
            <input
              id="signup-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError(null);
              }}
              onBlur={() => setNameError(validateName(name))}
              placeholder={isIt ? "Mario Rossi" : "Alex Mercer"}
              autoComplete="name"
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "signup-name-error" : undefined}
              className="h-[38px] rw-squircle-control border border-[#262932] bg-[#14151a] px-3.5 text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
            />
            {nameError && (
              <p id="signup-name-error" role="alert" className="text-[11px] text-rose-300">
                {nameError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="signup-email" className="text-[11.5px] font-medium text-[#9ea4b0]">
              Email
            </label>
            <input
              id="signup-email"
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
              aria-describedby={emailError ? "signup-email-error" : undefined}
              className="h-[38px] rw-squircle-control border border-[#262932] bg-[#14151a] px-3.5 text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
            />
            {emailError && (
              <p id="signup-email-error" role="alert" className="text-[11px] text-rose-300">
                {emailError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="signup-password" className="text-[11.5px] font-medium text-[#9ea4b0]">
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                onBlur={() => setPasswordError(validatePassword(password))}
                placeholder={isIt ? "Minimo 8 caratteri" : "At least 8 characters"}
                autoComplete="new-password"
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? "signup-password-error" : undefined}
                className="w-full h-[38px] rw-squircle-control border border-[#262932] bg-[#14151a] px-3.5 pr-10 text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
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
              <p id="signup-password-error" role="alert" className="text-[11px] text-rose-300">
                {passwordError}
              </p>
            )}
          </div>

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
            disabled={loading || !networkOnline}
            className="mt-1 min-h-[42px] inline-flex items-center justify-center rw-squircle-control bg-[#f1f3f5] hover:bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#0c0d10] disabled:opacity-45 transition-colors cursor-pointer"
          >
            {loading
              ? isIt
                ? "Creazione account..."
                : "Creating account..."
              : isIt
                ? "Crea account"
                : "Create account"}
          </button>
        </form>

        <p className="text-left text-[12px] text-[#6c727f]">
          {isIt ? "Hai gia un account? " : "Already have an account? "}
          <Link href={loginHref} className="text-[#f1f3f5] underline underline-offset-4">
            {isIt ? "Accedi" : "Sign in"}
          </Link>
        </p>
      </section>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090a0d]" />}>
      <SignupContent />
    </Suspense>
  );
}
