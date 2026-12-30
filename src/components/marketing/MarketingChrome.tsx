"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { Theme } from "@astryxdesign/core/theme";
import { LinkProvider } from "@astryxdesign/core/Link";
import { themes, defaultThemeSlug } from "@/astryx-themes";
import { useTranslation } from "@/i18n";
import { CookieSettingsTrigger } from "@/components/privacy/CookieSettingsTrigger";
import { cn } from "@/lib/utils";

interface MarketingChromeProps {
  children: React.ReactNode;
  fullBleed?: boolean;
}

interface LanguageToggleProps {
  lang: string;
  onSelect: (code: "it" | "en") => void;
}

function LanguageToggle({ lang, onSelect }: LanguageToggleProps) {
  const isIt = lang === "it";
  return (
    <div
      role="group"
      aria-label={isIt ? "Seleziona lingua" : "Select language"}
      className="inline-flex items-center rounded-[8px] bg-neutral-100/90 border border-black/[0.06] p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => onSelect("it")}
        aria-pressed={isIt}
        aria-label="Italiano"
        className={cn(
          "min-h-[34px] md:min-h-[26px] px-2 text-[11px] font-mono uppercase tracking-[0.04em] rounded-[6px] cursor-pointer hl-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600",
          isIt
            ? "bg-white text-emerald-700 font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
            : "text-neutral-500 hover:text-[#0a0a0a]"
        )}
      >
        ITA
      </button>
      <button
        type="button"
        onClick={() => onSelect("en")}
        aria-pressed={!isIt}
        aria-label="English"
        className={cn(
          "min-h-[34px] md:min-h-[26px] px-2 text-[11px] font-mono uppercase tracking-[0.04em] rounded-[6px] cursor-pointer hl-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600",
          !isIt
            ? "bg-white text-emerald-700 font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
            : "text-neutral-500 hover:text-[#0a0a0a]"
        )}
      >
        ENG
      </button>
    </div>
  );
}

export function MarketingChrome({ children, fullBleed = false }: MarketingChromeProps) {
  const { t, lang, setLanguage } = useTranslation();
  const pathname = usePathname() || "/";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const isIt = lang === "it";

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.chronoSite = "paper";
    return () => {
      delete root.dataset.chronoSite;
    };
  }, []);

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
    <LinkProvider component={Link}>
      <Theme theme={themes[defaultThemeSlug]} mode="light">
        <div className="chrono-paper-site min-h-screen bg-white text-[#0a0a0a] flex flex-col">
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              className="fixed top-0 left-0 right-0 h-[1.5px] bg-emerald-600 origin-left z-50 pointer-events-none"
              style={{ scaleX }}
            />
          )}

          <header className="sticky top-0 z-40 border-b border-black/[0.07] bg-white/80 backdrop-blur-md">
            <div className="w-full max-w-[1080px] mx-auto px-4 sm:px-7 h-[54px] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/"
                  aria-label="Chrono home"
                  className="inline-flex items-center gap-2 min-h-[36px] py-1 hover:opacity-75 transition-opacity duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                >
                  <img
                    src="/chrono-icon.svg"
                    alt=""
                    width={18}
                    height={18}
                    className="w-[18px] h-[18px] shrink-0 block invert"
                  />
                  <img
                    src="/chrono-wordmark.svg"
                    alt="Chrono"
                    width={72}
                    height={12}
                    className="h-[12px] w-auto shrink-0 block invert"
                  />
                </Link>
                <span className="hidden sm:inline text-[12px] font-mono tabular-nums text-neutral-400 leading-none">
                  v3.0.0
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <nav
                  className="hidden md:flex items-center gap-0.5 mr-1"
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
                          "h-[30px] px-2.5 rounded-[7px] inline-flex items-center text-[13px] leading-none transition-colors duration-150 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600",
                          active
                            ? "bg-neutral-100 text-[#0a0a0a] font-medium"
                            : "text-neutral-500 hover:text-[#0a0a0a] hover:bg-neutral-50"
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>

                <LanguageToggle
                  lang={lang}
                  onSelect={(nextLang) => setLanguage(nextLang)}
                />

                <Link
                  href="/#self-host"
                  className="hidden sm:inline-flex h-[32px] items-center rounded-[8px] bg-[#0a0a0a] hover:bg-neutral-800 px-3 text-[12.5px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)] hl-press whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                >
                  {isIt ? "Self-Host" : "Self-Host"}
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
                  className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-[8px] border border-black/[0.08] bg-white text-[#0a0a0a] hover:bg-neutral-50 cursor-pointer hl-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                >
                  {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mobileMenuOpen && (
              <nav
                id="marketing-mobile-nav"
                aria-label={isIt ? "Navigazione mobile" : "Mobile navigation"}
                className="md:hidden border-t border-black/[0.07] bg-white px-5 py-3 flex flex-col"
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
                        "min-h-[44px] flex items-center justify-between text-[14px] border-b border-black/[0.06] transition-colors duration-150",
                        active ? "text-emerald-700 font-medium" : "text-neutral-600 hover:text-[#0a0a0a]"
                      )}
                    >
                      <span>{item.label}</span>
                      {active && (
                        <span className="text-[11px] font-mono text-emerald-700">
                          {isIt ? "Attiva" : "Active"}
                        </span>
                      )}
                    </Link>
                  );
                })}
                <div className="pt-3 flex flex-col gap-2">
                  <Link
                    href="/#self-host"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-h-[44px] flex items-center justify-center rounded-[9px] bg-[#0a0a0a] hover:bg-neutral-800 text-[13.5px] font-medium text-white hl-press"
                  >
                    {isIt ? "Configura istanza" : "Self-Host Setup"}
                  </Link>
                </div>
              </nav>
            )}
          </header>

          <main className="flex-1 w-full bg-white">
            {fullBleed ? (
              children
            ) : (
              <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 py-14 md:py-20">
                {children}
              </div>
            )}
          </main>

          <footer className="w-full bg-white">
            <div className="w-full max-w-[1080px] mx-auto px-5 sm:px-7 border-t border-black/[0.08] py-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between text-[13px] text-neutral-500">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-neutral-400">{t.footer.copyright}</span>
                <LanguageToggle
                  lang={lang}
                  onSelect={(nextLang) => setLanguage(nextLang)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link href="/product" className="hl-footer-link min-h-[36px] inline-flex items-center">
                  {t.nav.product}
                </Link>
                <Link href="/method" className="hl-footer-link min-h-[36px] inline-flex items-center">
                  {t.nav.method}
                </Link>
                <Link href="/security" className="hl-footer-link min-h-[36px] inline-flex items-center">
                  {t.nav.security}
                </Link>
                <Link href="/resources" className="hl-footer-link min-h-[36px] inline-flex items-center">
                  {t.nav.resources}
                </Link>
                <Link href="/download" className="hl-footer-link min-h-[36px] inline-flex items-center">
                  Download
                </Link>
                <Link href="/privacy" className="hl-footer-link min-h-[36px] inline-flex items-center">
                  {t.footer.privacy}
                </Link>
                <Link href="/terms" className="hl-footer-link min-h-[36px] inline-flex items-center">
                  {t.footer.terms}
                </Link>
                <CookieSettingsTrigger
                  variant="link"
                  tone="light"
                  showStatus={false}
                  className="hl-footer-link text-[13px] text-neutral-500"
                />
              </div>
            </div>
          </footer>
        </div>
      </Theme>
    </LinkProvider>
  );
}
