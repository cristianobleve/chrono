"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import "@/components/rework/tokens.css";
import { CompactDropdown, type CompactOption } from "@/components/rework/SaaSPrimitives";
import { useTranslation, SupportedLanguage, MARKETING_LANGUAGES } from "@/i18n";
import { CookieSettingsTrigger } from "@/components/privacy/CookieSettingsTrigger";
import { cn } from "@/lib/utils";

interface MarketingChromeProps {
  children: React.ReactNode;
  fullBleed?: boolean;
}

export function MarketingChrome({ children, fullBleed = false }: MarketingChromeProps) {
  const { t, lang, setLanguage } = useTranslation();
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

  const activeMarketingLang = lang === "it" ? "it" : "en";
  const languageOptions: CompactOption[] = MARKETING_LANGUAGES.map((l) => ({
    value: l.code,
    label: l.nativeName,
    hint: l.badge,
  }));

  const navLinks = [
    { href: "/product", label: t.nav.product },
    { href: "/method", label: t.nav.method },
    { href: "/security", label: t.nav.security },
    { href: "/resources", label: t.nav.resources },
    { href: "/download", label: "Download" },
  ];

  return (
    <div className="chrono-rework-shell min-h-screen bg-[#090a0d] text-[#f1f3f5] flex flex-col">
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[1px] bg-[#f1f3f5]/80 origin-left z-50 pointer-events-none"
          style={{ scaleX }}
        />
      )}

      <header className="sticky top-0 z-40 bg-[#090a0d]/92 backdrop-blur-md">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 h-20 flex items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="Chrono home"
            className="inline-flex items-center gap-2.5 px-2 -ml-2 rw-squircle-control hover:bg-white/[0.045] transition-colors duration-150 shrink-0 min-h-[44px]"
          >
            <img
              src="/chrono-icon.svg"
              alt=""
              width={22}
              height={22}
              className="w-[22px] h-[22px] shrink-0 block"
            />
            <img
              src="/chrono-wordmark.svg"
              alt="Chrono"
              width={82}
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
                    "min-h-[44px] px-3.5 rw-squircle-control inline-flex items-center text-[13px] font-medium transition-colors duration-150",
                    active
                      ? "bg-[#1c1e25] text-[#f1f3f5]"
                      : "text-[#9ea4b0] hover:text-[#f1f3f5] hover:bg-white/[0.045]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="hidden md:inline-flex min-h-[44px] px-3.5 rw-squircle-control items-center text-[13px] font-medium text-[#9ea4b0] hover:text-[#f1f3f5] hover:bg-white/[0.045] transition-colors duration-150"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rw-squircle-control bg-[#f1f3f5] hover:bg-white px-4 text-[13px] font-semibold text-[#0c0d10] transition-colors duration-150"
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
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rw-squircle-control border border-[#262932] bg-[#17191f] text-[#f1f3f5] hover:bg-[#242730] hover:border-[#323642] transition-colors duration-150 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="marketing-mobile-nav"
            aria-label={isIt ? "Navigazione mobile" : "Mobile navigation"}
            className="md:hidden px-6 pb-4"
          >
            <div className="rw-squircle-tray p-2 flex flex-col gap-1">
              {navLinks.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "min-h-[44px] px-3 rw-squircle-control flex items-center text-sm font-medium transition-colors duration-150",
                      active
                        ? "bg-[#242730] text-[#f1f3f5]"
                        : "text-[#9ea4b0] hover:bg-[#1c1e25] hover:text-[#f1f3f5]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-3 rw-squircle-control flex items-center text-sm font-medium text-[#9ea4b0] hover:bg-[#1c1e25] hover:text-[#f1f3f5] transition-colors duration-150"
              >
                {t.nav.login}
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1 w-full">
        {fullBleed ? (
          children
        ) : (
          <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-16 md:py-24">
            {children}
          </div>
        )}
      </main>

      <footer className="bg-[#090a0d] pt-8 pb-10">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16">
          <div className="rw-squircle-tray px-6 py-7 md:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-[13px] text-[#9ea4b0]">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 min-w-0">
              <Link
                href="/"
                aria-label="Chrono home"
                className="inline-flex items-center gap-2 shrink-0 min-h-[44px] hover:opacity-85 transition-opacity duration-150"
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
                  width={70}
                  height={12}
                  className="h-[12px] w-auto shrink-0 block"
                />
              </Link>
              <span className="text-[#6c727f] min-w-0">{t.footer.copyright}</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 min-w-0">
              <Link
                href="/download"
                className="min-h-[44px] inline-flex items-center hover:text-[#f1f3f5] transition-colors duration-150"
              >
                Download v3.0.0
              </Link>
              <Link
                href="/installer"
                className="min-h-[44px] inline-flex items-center hover:text-[#f1f3f5] transition-colors duration-150"
              >
                Installer
              </Link>
              <Link
                href="/privacy"
                className="min-h-[44px] inline-flex items-center hover:text-[#f1f3f5] transition-colors duration-150"
              >
                {t.footer.privacy}
              </Link>
              <CookieSettingsTrigger
                variant="link"
                className="min-h-[44px] inline-flex items-center text-[13px] text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors duration-150"
              />
              <Link
                href="/terms"
                className="min-h-[44px] inline-flex items-center hover:text-[#f1f3f5] transition-colors duration-150"
              >
                {t.footer.terms}
              </Link>
              <a
                href="https://github.com/cristianobleve/chrono"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center hover:text-[#f1f3f5] transition-colors duration-150"
              >
                GitHub
              </a>
              <CompactDropdown
                options={languageOptions}
                value={activeMarketingLang}
                onChange={(val) => setLanguage(val as SupportedLanguage)}
                align="right"
                ariaLabel={t.footer.language}
                triggerClassName="min-h-[44px] px-3 bg-[#1c1e25] border-[#262932] hover:bg-[#242730] hover:border-[#323642] text-[#f1f3f5] text-[12px]"
              />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
