"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { motion, useScroll, useSpring } from "motion/react";
import { useTranslation, SupportedLanguage, MARKETING_LANGUAGES } from "@/i18n";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";

interface MarketingChromeProps {
  children: React.ReactNode;
  fullBleed?: boolean;
}

export function MarketingChrome({ children, fullBleed = false }: MarketingChromeProps) {
  const { t, lang, setLanguage } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isIt = lang === "it";

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  const activeMarketingLang = lang === "it" ? "it" : "en";
  const languageOptions: SelectOption[] = MARKETING_LANGUAGES.map((l) => ({
    value: l.code,
    label: l.nativeName,
  }));

  const navLinks = [
    { href: "/product", label: t.nav.product },
    { href: "/method", label: t.nav.method },
    { href: "/security", label: t.nav.security },
    { href: "/download", label: "Download" },
  ];

  return (
    <div className="min-h-screen bg-[#08080a] text-[#fafafa] flex flex-col selection:bg-white selection:text-[#08080a]">
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[1px] bg-white origin-left z-50 pointer-events-none"
        style={{ scaleX }}
      />

      <header className="sticky top-0 z-40 bg-[#08080a]/95 backdrop-blur-sm border-b border-[#222227]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 h-20 flex items-center justify-between gap-6">
          <Link
            href="/"
            aria-label="Chrono home"
            className="inline-flex items-center gap-2.5 hover:opacity-80 transition-opacity duration-150 shrink-0 min-h-[44px]"
          >
            <img
              src="/chrono-icon.svg"
              alt=""
              width={24}
              height={24}
              className="w-6 h-6 shrink-0"
            />
            <img
              src="/chrono-wordmark.svg"
              alt="Chrono"
              width={82}
              height={14}
              className="h-[14px] w-auto shrink-0"
            />
          </Link>

          <nav
            className="hidden md:flex items-center gap-1"
            aria-label={isIt ? "Navigazione principale" : "Main navigation"}
          >
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="min-h-[44px] px-3.5 inline-flex items-center text-[13px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors duration-150"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/login"
              className="hidden sm:inline-flex min-h-[44px] px-3 items-center text-[13px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors duration-150"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[4px] bg-white px-4 text-[13px] font-semibold text-[#08080a] hover:bg-zinc-200 transition-colors duration-150"
            >
              {t.nav.getStarted}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={
                mobileMenuOpen
                  ? isIt
                    ? "Chiudi menu"
                    : "Close menu"
                  : isIt
                    ? "Apri menu"
                    : "Open menu"
              }
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-[4px] border border-[#222227] bg-[#101014] text-[#fafafa] hover:border-[#34343c] transition-colors duration-150"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label={isIt ? "Navigazione mobile" : "Mobile navigation"}
            className="md:hidden border-t border-[#222227] bg-[#08080a] px-6 py-4 flex flex-col gap-1"
          >
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center text-sm font-medium text-[#fafafa]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] flex items-center text-sm font-medium text-[#a1a1aa]"
            >
              {t.nav.login}
            </Link>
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

      <footer className="border-t border-[#222227] bg-[#08080a]">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-[13px] text-[#a1a1aa]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
            <Link href="/" aria-label="Chrono home" className="inline-flex items-center gap-2 shrink-0 hover:opacity-80 transition-opacity duration-150">
              <img
                src="/chrono-icon.svg"
                alt=""
                width={20}
                height={20}
                className="w-5 h-5 shrink-0"
              />
              <img
                src="/chrono-wordmark.svg"
                alt="Chrono"
                width={70}
                height={12}
                className="h-[12px] w-auto shrink-0"
              />
            </Link>
            <span className="text-[#71717a]">{t.footer.copyright}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="min-h-[44px] inline-flex items-center hover:text-[#fafafa] transition-colors duration-150">
              {t.footer.privacy}
            </Link>
            <Link href="/terms" className="min-h-[44px] inline-flex items-center hover:text-[#fafafa] transition-colors duration-150">
              {t.footer.terms}
            </Link>
            <Link href="/download" className="min-h-[44px] inline-flex items-center hover:text-[#fafafa] transition-colors duration-150">
              Download
            </Link>
            <a
              href="https://github.com/cristianobleve/chrono"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center hover:text-[#fafafa] transition-colors duration-150"
            >
              GitHub
            </a>
            <LinearSelect
              options={languageOptions}
              value={activeMarketingLang}
              onChange={(val) => setLanguage(val as SupportedLanguage)}
              searchable={false}
              align="right"
              triggerClassName="bg-[#101014] border border-[#222227] hover:border-[#34343c] text-[#a1a1aa] hover:text-[#fafafa] px-3 min-h-[36px] text-xs rounded-[4px]"
            />
          </div>
        </div>
      </footer>
    </div>
  );
}
