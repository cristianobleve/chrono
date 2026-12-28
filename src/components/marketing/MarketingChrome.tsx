"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import "@/components/rework/tokens.css";
import { useTranslation } from "@/i18n";
import { CookieSettingsTrigger } from "@/components/privacy/CookieSettingsTrigger";
import { cn } from "@/lib/utils";

interface MarketingChromeProps {
  children: React.ReactNode;
  fullBleed?: boolean;
}

export function MarketingChrome({ children, fullBleed = false }: MarketingChromeProps) {
  const { t, lang } = useTranslation();
  const pathname = usePathname() || "/";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const isIt = lang === "it";

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  const navLinks = [
    { href: "/product", label: t.nav.product },
    { href: "/method", label: t.nav.method },
    { href: "/security", label: t.nav.security },
    { href: "/resources", label: t.nav.resources },
    { href: "/download", label: "Download" },
  ];

  return (
    <div className="chrono-rework-shell min-h-screen bg-[#09090b] text-zinc-100 flex flex-col selection:bg-zinc-100 selection:text-zinc-950">
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[1px] bg-zinc-200 origin-left z-50 pointer-events-none"
          style={{ scaleX }}
        />
      )}

      <header className="sticky top-0 z-40 border-b border-zinc-800 bg-[#09090b]/95 backdrop-blur-sm">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 min-h-[72px] flex items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="Chrono home"
            className="inline-flex items-center gap-2.5 min-h-[44px] py-2 hover:opacity-85 transition-opacity duration-150 shrink-0"
          >
            <img
              src="/chrono-icon.svg"
              alt=""
              width={20}
              height={20}
              className="w-5 h-5 shrink-0 block"
            />
            <img
              src="/chrono-wordmark.svg"
              alt="Chrono"
              width={80}
              height={14}
              className="h-[14px] w-auto shrink-0 block"
            />
          </Link>

          <nav
            className="hidden md:flex items-center gap-1"
            aria-label={isIt ? "Navigazione principale" : "Main navigation"}
          >
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "min-h-[44px] px-3.5 inline-flex items-center text-[13px] font-medium transition-colors duration-150",
                    active
                      ? "text-zinc-50 border-b border-zinc-100"
                      : "text-zinc-400 hover:text-zinc-100"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/login"
              className="hidden md:inline-flex min-h-[44px] px-3 items-center text-[13px] font-medium text-zinc-400 hover:text-zinc-100 transition-colors duration-150"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center rounded-[4px] bg-zinc-50 hover:bg-white px-4 text-[13px] font-semibold text-zinc-950 transition-colors duration-150"
            >
              {isIt ? "Apri Dashboard" : "Open Dashboard"}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="marketing-mobile-nav"
              aria-label={
                mobileMenuOpen
                  ? isIt
                    ? "Chiudi menu"
                    : "Close menu"
                  : isIt
                    ? "Apri menu"
                    : "Open menu"
              }
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-[4px] border border-zinc-800 bg-[#09090b] text-zinc-100 hover:border-zinc-700 transition-colors duration-150 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="marketing-mobile-nav"
            aria-label={isIt ? "Navigazione mobile" : "Mobile navigation"}
            className="md:hidden border-t border-zinc-800 bg-[#09090b] px-6 py-3 flex flex-col"
          >
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "min-h-[44px] flex items-center text-sm font-medium border-b border-zinc-800/80 transition-colors duration-150",
                    active ? "text-zinc-50" : "text-zinc-400 hover:text-zinc-100"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] flex items-center text-sm font-medium text-zinc-400 hover:text-zinc-100 transition-colors duration-150"
            >
              {t.nav.login}
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-1 w-full bg-[#09090b]">
        {fullBleed ? (
          children
        ) : (
          <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-16 md:py-24">
            {children}
          </div>
        )}
      </main>

      <footer className="w-full border-t border-zinc-800 bg-[#09090b]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-14 md:py-16 grid grid-cols-1 md:grid-cols-12 gap-10 text-sm">
          <div className="md:col-span-5 flex flex-col gap-3 min-w-0">
            <Link
              href="/"
              aria-label="Chrono home"
              className="inline-flex items-center gap-2.5 self-start min-h-[44px] hover:opacity-85 transition-opacity duration-150"
            >
              <img
                src="/chrono-icon.svg"
                alt=""
                width={20}
                height={20}
                className="w-5 h-5 shrink-0 block"
              />
              <img
                src="/chrono-wordmark.svg"
                alt="Chrono"
                width={74}
                height={13}
                className="h-[13px] w-auto shrink-0 block"
              />
            </Link>
            <p className="text-[13.5px] leading-[1.6] text-zinc-400 max-w-[40ch]">
              {isIt
                ? "Workspace operativo per progetti, issue, automazioni e modalita offline locale su SQLite."
                : "Operational workspace for projects, issues, workflow automation, and local SQLite offline mode."}
            </p>
            <p className="text-xs text-zinc-500 pt-2">{t.footer.copyright}</p>
          </div>

          <div className="md:col-span-2 flex flex-col gap-2 min-w-0">
            <span className="text-xs font-medium text-zinc-500 pb-1">
              {isIt ? "Piattaforma" : "Platform"}
            </span>
            <Link
              href="/product"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              {t.nav.product}
            </Link>
            <Link
              href="/method"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              {t.nav.method}
            </Link>
            <Link
              href="/security"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              {t.nav.security}
            </Link>
          </div>

          <div className="md:col-span-2 flex flex-col gap-2 min-w-0">
            <span className="text-xs font-medium text-zinc-500 pb-1">
              {isIt ? "Distribuzione" : "Distribution"}
            </span>
            <Link
              href="/download"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              Download v3.0.0
            </Link>
            <Link
              href="/installer"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              Installer
            </Link>
            <Link
              href="/resources"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              {t.nav.resources}
            </Link>
            <a
              href="https://github.com/cristianobleve/chrono"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              GitHub
            </a>
          </div>

          <div className="md:col-span-3 flex flex-col gap-2 min-w-0">
            <span className="text-xs font-medium text-zinc-500 pb-1">
              {isIt ? "Conformita e Legale" : "Privacy & Legal"}
            </span>
            <Link
              href="/privacy"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              {t.footer.privacy}
            </Link>
            <Link
              href="/terms"
              className="min-h-[40px] inline-flex items-center text-[13px] text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              {t.footer.terms}
            </Link>
            <div className="min-h-[40px] flex items-center">
              <CookieSettingsTrigger
                variant="link"
                showStatus
                className="text-[13px] text-zinc-400 hover:text-zinc-100"
              />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
