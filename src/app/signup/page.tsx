"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useTranslation } from "@/i18n";

export default function SignupPage() {
  const searchParams = useSearchParams();
  const { lang } = useTranslation();
  const isIt = lang === "it";

  const next = searchParams.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/projects";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
    <main className="min-h-screen bg-[#09090b] text-white flex items-center justify-center p-6">
      <section className="w-full max-w-md rounded-[16px] border border-white/10 bg-zinc-950 p-8 shadow-2xl text-left">
        <div className="mb-6">
          <Link href="/" className="text-xs font-medium text-zinc-400 hover:text-white transition-colors">
            Chrono
          </Link>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isIt ? "Crea il tuo account" : "Create your account"}
        </h1>
        <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
          {isIt
            ? "Registrati con la tua identità reale per accedere ai workspace condivisi."
            : "Sign up with your verified email address to access shared workspaces."}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-3.5 text-xs">
          <div className="flex flex-col gap-1">
            <label htmlFor="signup-name" className="text-[11px] font-medium text-zinc-400">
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
              className="rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-2.5 text-xs text-white outline-none focus:border-white/30"
            />
            {nameError && (
              <p id="signup-name-error" role="alert" className="text-[11px] text-red-400">
                {nameError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="signup-email" className="text-[11px] font-medium text-zinc-400">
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
              className="rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-2.5 text-xs text-white outline-none focus:border-white/30"
            />
            {emailError && (
              <p id="signup-email-error" role="alert" className="text-[11px] text-red-400">
                {emailError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="signup-password" className="text-[11px] font-medium text-zinc-400">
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
                className="w-full rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-2.5 pr-10 text-xs text-white outline-none focus:border-white/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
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
              <p id="signup-password-error" role="alert" className="text-[11px] text-red-400">
                {passwordError}
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 min-h-[42px] inline-flex items-center justify-center rounded-lg bg-white hover:bg-zinc-200 px-4 py-2.5 text-xs font-semibold text-black disabled:opacity-50 transition-colors cursor-pointer"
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

        <p className="mt-6 text-left text-xs text-zinc-500">
          {isIt ? "Hai già un account? " : "Already have an account? "}
          <Link href={loginHref} className="text-white underline underline-offset-4">
            {isIt ? "Accedi" : "Sign in"}
          </Link>
        </p>
      </section>
    </main>
  );
}
