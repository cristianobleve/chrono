"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLinearStore } from "@/store/useLinearStore";
import { isDesktopApp } from "@/lib/desktop";
import { getCloudConfig } from "@/lib/cloudConfig";
import {
  Sparkles,
  Box,
  TaskSquare,
  Settings,
  Search,
  Add,
  Logout,
  User,
  Clock,
  Timer,
  Image as ImageIcon,
  Target,
  Grid2,
} from "reicon-react";
import { cn } from "@/lib/utils";
import { WorkspaceSwitcherDropdown } from "@/components/workspaces/WorkspaceSwitcherDropdown";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { performClientSignOut } from "@/lib/authClient";
import { useHydrated } from "@/lib/userUtils";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { useTranslation } from "@/i18n";

export const ChronoNavbar: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const {
    currentUser,
    setActiveModal,
    addToast,
    getUserDisplayName,
  } = useLinearStore();
  const { t, tr } = useTranslation();

  const isHydrated = useHydrated();
  const currentUserName = isHydrated
    ? getUserDisplayName(currentUser)
    : (currentUser.name || tr("User", "Utente"));

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    if (userMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [userMenuOpen]);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    if (isDesktopApp() && getCloudConfig().mode === "cloud") {
      await useLinearStore.getState().disconnectCloudAccount();
      return;
    }
    await performClientSignOut("/login");
  };

  const mainNavItems = [
    { label: t.nav.projects, href: "/projects", icon: Box, match: (p: string) => p.startsWith("/project") },
    { label: t.nav.issues, href: "/issues", icon: TaskSquare, match: (p: string) => p === "/issues" || p === "/my-issues" },
    { label: t.nav.timeline, href: "/timeline", icon: Clock, match: (p: string) => p.startsWith("/timeline") },
    { label: t.nav.views, href: "/views", icon: Target, match: (p: string) => p.startsWith("/views") },
    { label: t.nav.agent, href: "/agent", icon: Sparkles, match: (p: string) => p.startsWith("/agent") },
  ];

  return (
    <header className="fixed top-0 inset-x-0 z-40 w-full px-3 sm:px-5 md:px-8 pt-2.5 sm:pt-3 select-none pointer-events-none">
      {/* Three True Floating SaaS Squircle Islands */}
      <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-2.5">
        {/* Island 1 (Left): Workspace Switcher Island */}
        <div
          data-tour="workspace-switcher"
          className="pointer-events-auto h-11 px-1.5 squircle-tray bg-[#101013] border border-white/[0.09] shadow-[0_10px_28px_-10px_rgba(0,0,0,0.7)] flex items-center min-w-0 shrink-0"
        >
          <WorkspaceSwitcherDropdown variant="navbar" />
        </div>

        {/* Island 2 (Center): Navigation Tabs Island */}
        <nav
          data-tour="main-nav"
          className="pointer-events-auto hidden lg:flex items-center gap-0.5 h-11 px-1.5 squircle-tray bg-[#101013] border border-white/[0.09] shadow-[0_10px_28px_-10px_rgba(0,0,0,0.7)] shrink-0"
        >
          {mainNavItems.map((item) => {
            const isActive = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "h-8 px-3 squircle-control text-xs font-medium tracking-tight transition-colors inline-flex items-center gap-1.5 select-none shrink-0 whitespace-nowrap",
                  isActive
                    ? "bg-white text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
                )}
              >
                <Icon size={14} className={cn("shrink-0", isActive ? "text-zinc-950" : "text-zinc-400")} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Island 3 (Right): Search, Quick Create, Notifications & Profile Island */}
        <div className="pointer-events-auto flex items-center gap-1 h-11 px-1.5 squircle-tray bg-[#101013] border border-white/[0.09] shadow-[0_10px_28px_-10px_rgba(0,0,0,0.7)] shrink-0">
          {/* Search Trigger */}
          <button
            data-tour="search-command"
            type="button"
            onClick={() => setActiveModal("command_menu")}
            className="flex items-center justify-center lg:justify-between w-8 h-8 lg:w-32 xl:w-40 px-2 lg:px-2.5 squircle-control bg-[#18181e] border border-white/[0.06] hover:border-white/[0.15] text-zinc-400 hover:text-zinc-100 transition-colors text-xs cursor-pointer group shrink-0"
            title={tr("Search workspace or type a command (⌘K)", "Cerca nel workspace o digita un comando (⌘K)")}
            aria-label={tr("Search workspace or type a command", "Cerca nel workspace o digita un comando")}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Search size={14} className="text-zinc-500 group-hover:text-zinc-200 shrink-0" />
              <span className="hidden lg:inline text-[11px] text-zinc-400 group-hover:text-zinc-200 truncate select-none">
                {t.common.search}
              </span>
            </div>
            <kbd className="hidden lg:inline-flex items-center justify-center px-1.5 py-0.5 text-[9px] font-mono text-zinc-400 bg-[#101013] border border-white/[0.08] squircle-badge shrink-0">
              ⌘K
            </kbd>
          </button>

          {/* New Issue Button */}
          <button
            data-tour="new-issue-btn"
            type="button"
            onClick={() => setActiveModal("new_issue")}
            className="h-8 px-2.5 sm:px-3 squircle-control bg-white hover:bg-zinc-200 text-zinc-950 flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title={tr("New Issue (C)", "Nuova Issue (C)")}
            aria-label={t.issues.newIssue}
          >
            <Add size={14} strokeWidth={2.5} className="shrink-0" />
            <span className="hidden sm:inline">{tr("New", "Nuovo")}</span>
          </button>

          <NotificationCenter />

          {/* User Profile Avatar */}
          <div className="relative shrink-0 flex items-center" ref={userMenuRef}>
            <button
              suppressHydrationWarning
              type="button"
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className={cn(
                "h-8 w-8 p-0 squircle-control border border-white/15 hover:border-white/35 bg-[#19191f] flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none overflow-hidden select-none",
                userMenuOpen && "border-white/45 ring-1 ring-white/25"
              )}
              title={currentUserName}
              aria-label={tr("User menu", "Menu utente")}
            >
              <UserAvatar
                name={currentUser.name}
                avatarUrl={currentUser.avatarUrl || currentUser.avatar}
                size="md"
                className="w-full h-full border-0 rounded-none bg-transparent"
              />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2.5 w-64 bg-[#101013] border border-white/[0.11] squircle-shell shadow-[0_24px_48px_-12px_rgba(0,0,0,0.85)] p-1.5 z-50 flex flex-col animate-slide-up select-none">
                {/* User Info Header with Avatar */}
                <div className="px-2.5 py-2 flex items-center gap-2.5 border-b border-white/5">
                  <UserAvatar
                    name={currentUser.name}
                    avatarUrl={currentUser.avatarUrl || currentUser.avatar}
                    size="md"
                    className="w-8 h-8 rounded-[6px]"
                  />
                  <div className="flex flex-col min-w-0">
                    <span suppressHydrationWarning className="text-xs font-semibold text-white truncate leading-tight">
                      {currentUserName}
                    </span>
                    <span className="text-[11px] text-zinc-400 font-sans truncate leading-tight mt-0.5">
                      {currentUser.email ||
                        (isDesktopApp() && getCloudConfig().mode === "local"
                          ? tr("Local mode (SQLite)", "Modalita locale (SQLite)")
                          : tr("Not signed in", "Non autenticato"))}
                    </span>
                  </div>
                </div>

                {/* Navigation Items */}
                <div className="flex flex-col gap-0.5 py-1">
                  <Link
                    href={currentUser.username ? `/u/@${encodeURIComponent(currentUser.username)}` : "/u"}
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors group cursor-pointer"
                  >
                    <User size={14} className="text-zinc-400 group-hover:text-white transition-colors" />
                    <span>{tr("Public profile", "Profilo pubblico")}</span>
                  </Link>

                  <Link
                    href="/settings/general"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors group cursor-pointer"
                  >
                    <Settings size={14} className="text-zinc-400 group-hover:text-white transition-colors" />
                    <span>{t.nav.profileAndAccount}</span>
                  </Link>

                  <Link
                    href="/settings/workspace"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors group cursor-pointer"
                  >
                    <Settings size={14} className="text-zinc-400 group-hover:text-white transition-colors" />
                    <span>{t.nav.workspaceSettings}</span>
                  </Link>

                  <Link
                    href="/timeline"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors group cursor-pointer"
                  >
                    <Clock size={14} className="text-zinc-400 group-hover:text-white transition-colors" />
                    <span>{t.nav.timeline}</span>
                  </Link>

                  <Link
                    href="/pomodoro"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors group cursor-pointer"
                  >
                    <Timer size={14} className="text-zinc-400 group-hover:text-white transition-colors" />
                    <span>{t.nav.pomodoro}</span>
                  </Link>

                  <Link
                    href="/ascii-generator"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors group cursor-pointer"
                  >
                    <ImageIcon size={14} className="text-zinc-400 group-hover:text-white transition-colors" />
                    <span>ASCII</span>
                  </Link>
                </div>

                {/* Logout Action */}
                <div className="pt-1 border-t border-white/5">
                  {isDesktopApp() && getCloudConfig().mode === "local" ? (
                    <Link
                      href="/settings/database"
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer text-left group font-normal"
                    >
                      <Settings size={14} className="text-zinc-400 group-hover:text-white transition-colors" />
                      <span>{tr("Connect Chrono account", "Collega account Chrono")}</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[7px] text-xs text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer text-left group font-normal"
                    >
                      <Logout size={14} className="text-zinc-400 group-hover:text-red-400 transition-colors" />
                      <span>
                        {isDesktopApp() ? tr("Switch to local mode", "Torna in modalita locale") : t.nav.signOut}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile/Tablet Navigation Drawer Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-8 w-8 items-center justify-center squircle-control border border-white/10 bg-[#18181e] text-zinc-300 hover:text-white lg:hidden shrink-0 transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? t.common.close : tr("Open navigation menu", "Apri menu di navigazione")}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <span className="text-lg leading-none">×</span> : <Grid2 size={16} />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="mx-auto mt-2 w-full max-w-7xl squircle-shell border border-white/[0.11] bg-[#101013] p-2.5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.85)] pointer-events-auto lg:hidden animate-slide-up select-none">
          <nav className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" aria-label={tr("Mobile and tablet navigation", "Navigazione mobile e tablet")}>
            {mainNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.match(pathname);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex min-h-[44px] items-center gap-2.5 squircle-control px-3 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-white text-zinc-950 font-semibold"
                      : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  <Icon size={16} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setActiveModal("new_issue");
              }}
              className="flex min-h-[44px] items-center gap-2.5 squircle-control px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.06] hover:text-white transition-colors cursor-pointer"
            >
              <Add size={16} className="shrink-0" />
              <span className="truncate">{t.issues.newIssue}</span>
            </button>
            <Link
              href="/settings/general"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] items-center gap-2.5 squircle-control px-3 text-xs font-medium text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              <Settings size={16} className="shrink-0" />
              <span className="truncate">{t.nav.settings}</span>
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
};
