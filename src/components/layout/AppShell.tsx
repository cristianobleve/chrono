"use client";

import React, { useEffect, useRef } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { ChronoNavbar } from "@/components/layout/ChronoNavbar";
import { ChronoFooter } from "@/components/layout/ChronoFooter";
import { SettingsSidebar, SettingsMobileNav } from "@/components/settings/SettingsSidebar";
import { CommandMenu } from "@/components/command-menu/CommandMenu";
import { NewProjectModal } from "@/components/projects/NewProjectModal";
import { NewIssueModal } from "@/components/issues/NewIssueModal";
import { ImportProjectModal } from "@/components/projects/ImportProjectModal";
import { IssueDetailDrawer } from "@/components/issues/IssueDetailDrawer";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { ChronoLogo } from "@/components/ui/ChronoLogo";
import { useTranslation } from "@/i18n";

import { NewWorkspaceModal } from "@/components/workspaces/NewWorkspaceModal";
import { NewAccountModal } from "@/components/accounts/NewAccountModal";
import { TimelineDrawer } from "@/components/timeline/TimelineDrawer";
import { NoWorkspaceAccess } from "@/components/layout/NoWorkspaceAccess";
import { isDesktopApp } from "@/lib/desktop";
import { getCloudConfig } from "@/lib/cloudConfig";
import { startChronoTour } from "@/lib/onboarding/chronoTour";

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const setActiveModal = useLinearStore((state) => state.setActiveModal);
  const activeModal = useLinearStore((state) => state.activeModal);
  const isWorkspaceLoading = useLinearStore((state) => state.isWorkspaceLoading);
  const _hasHydrated = useLinearStore((state) => state._hasHydrated);
  const _desktopStorageReady = useLinearStore((state) => state._desktopStorageReady);
  const bootstrapDesktopStorage = useLinearStore((state) => state.bootstrapDesktopStorage);
  const ensureLocalStandaloneWorkspace = useLinearStore(
    (state) => state.ensureLocalStandaloneWorkspace
  );
  const workspace = useLinearStore((state) => state.workspace);
  const workspaces = useLinearStore((state) => state.workspaces);
  const supabaseStatus = useLinearStore((state) => state.supabaseStatus);
  const pathname = usePathname();
  const router = useRouter();
  const lastKeyRef = useRef<string | null>(null);
  const keyTimerRef = useRef<NodeJS.Timeout | null>(null);
  const settingsScrollRef = useRef<HTMLDivElement | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    settingsScrollRef.current?.scrollTo({ top: 0 });
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  const isSettings = pathname?.startsWith("/settings") || pathname === "/email-preview";
  const isAgent = pathname?.startsWith("/agent");
  const isImport = pathname === "/projects/import" || pathname?.startsWith("/projects/import");
  const isLogin = pathname === "/login" || pathname === "/signup" || pathname === "/reset-password" || pathname?.startsWith("/invite/");
  const isHome = pathname === "/";
  const isMarketing = ["/product", "/method", "/security", "/resources", "/download", "/installer", "/privacy", "/terms"].some(
    (route) => pathname === route || pathname?.startsWith(`${route}/`)
  );
  const isAsciiGenerator = pathname === "/ascii-generator";
  const isStandalone = isHome || isLogin || isMarketing || isAsciiGenerator;
  const isProjectDetail = pathname?.startsWith("/project/") && pathname !== "/projects";
  const isProfilePage =
    pathname === "/u" ||
    pathname?.startsWith("/u/") ||
    pathname?.startsWith("/@") ||
    pathname?.startsWith("/profiles/");
  const isFullBleed = isProjectDetail || isProfilePage;

  useEffect(() => {
    if (isStandalone) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        if (e.key === "Escape" && activeModal) {
          setActiveModal(null);
        }
        return;
      }

      // Command/Ctrl + K -> Command Menu
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveModal(activeModal === "command_menu" ? null : "command_menu");
        return;
      }

      // Escape -> close any modal
      if (e.key === "Escape") {
        setActiveModal(null);
        return;
      }

      // 'c' -> New Issue
      if (e.key.toLowerCase() === "c" && !activeModal && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setActiveModal("new_issue");
        return;
      }

      // 'i' -> Import Project Page
      if (e.key.toLowerCase() === "i" && !activeModal && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        router.push("/projects/import");
        return;
      }

      // 'n' then 'p' sequence -> New Project
      if (e.key.toLowerCase() === "n" && !activeModal && !e.metaKey && !e.ctrlKey) {
        lastKeyRef.current = "n";
        if (keyTimerRef.current) clearTimeout(keyTimerRef.current);
        keyTimerRef.current = setTimeout(() => {
          lastKeyRef.current = null;
        }, 1000);
        return;
      }

      if (e.key.toLowerCase() === "p" && lastKeyRef.current === "n" && !activeModal) {
        e.preventDefault();
        lastKeyRef.current = null;
        if (keyTimerRef.current) clearTimeout(keyTimerRef.current);
        setActiveModal("new_project");
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal, setActiveModal, isStandalone, router]);

  useEffect(() => {
    if (isDesktopApp()) {
      void bootstrapDesktopStorage();
    }
  }, [bootstrapDesktopStorage]);

  useEffect(() => {
    if (
      isDesktopApp() &&
      !isStandalone &&
      _hasHydrated &&
      _desktopStorageReady &&
      !isWorkspaceLoading &&
      workspaces.length === 0 &&
      getCloudConfig().mode === "local"
    ) {
      ensureLocalStandaloneWorkspace();
    }
  }, [
    isStandalone,
    _hasHydrated,
    _desktopStorageReady,
    isWorkspaceLoading,
    workspaces.length,
    ensureLocalStandaloneWorkspace,
  ]);

  useEffect(() => {
    if (workspaces.length > 0 && !isStandalone && !isWorkspaceLoading) {
      const timer = setTimeout(() => {
        startChronoTour();
      }, 750);
      return () => clearTimeout(timer);
    }
  }, [workspaces.length, isStandalone, isWorkspaceLoading]);

  if (isStandalone) {
    return (
      <div className="min-h-screen w-full flex flex-col bg-[#09090b] text-ink overflow-x-hidden">
        {children}
        <ToastContainer />
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className="h-screen min-h-screen w-full flex flex-col bg-[#08090a] text-white overflow-y-auto">
        <NoWorkspaceAccess />
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="h-screen min-h-screen w-full flex flex-col bg-[#09090b] text-ink overflow-x-hidden select-none">
      <ChronoNavbar />

      {supabaseStatus !== "connected" && supabaseStatus !== "local" && (
        <div
          className={cn(
            "fixed top-[4.85rem] right-4 z-[80] flex items-center gap-2 squircle-badge border px-3 py-1.5 text-[11px] shadow-md animate-fade-in",
            supabaseStatus === "syncing" && "border-amber-400/25 bg-[#1b160c] text-amber-200",
            supabaseStatus === "offline" && "border-white/10 bg-[#141418] text-zinc-300",
            supabaseStatus === "error" && "border-red-400/30 bg-[#1d1012] text-red-200"
          )}
          role="status"
          aria-live="polite"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              supabaseStatus === "syncing" && "bg-amber-300",
              supabaseStatus === "offline" && "bg-zinc-400",
              supabaseStatus === "error" && "bg-red-400"
            )}
          />
          {supabaseStatus === "syncing" ? t.common.syncing : supabaseStatus === "offline" ? t.common.offline : t.common.syncFailed}
        </div>
      )}

      {workspaces.length === 0 ? (
        <main className="flex-1 flex flex-col w-full min-h-0 pt-20 md:pt-24 bg-[#09090b]">
          <NoWorkspaceAccess />
          <ChronoFooter />
        </main>
      ) : isAgent || isImport ? (
        <main className="flex-1 flex flex-col w-full min-h-0 overflow-hidden bg-[#09090b] pt-20 md:pt-24">
          {children}
        </main>
      ) : isSettings ? (
        <div className="flex-1 flex min-h-0 w-full overflow-hidden bg-[#09090b]">
          <aside className="w-64 border-r border-white/10 bg-[#09090b] shrink-0 overflow-y-auto hidden md:flex flex-col pt-20 md:pt-24">
            <SettingsSidebar />
          </aside>
          <div
            ref={settingsScrollRef}
            className="flex-1 flex flex-col min-h-0 overflow-y-auto scroll-stable bg-[#09090b] pt-20 md:pt-[5.25rem]"
          >
            <SettingsMobileNav />
            <main className="flex-1 flex flex-col w-full">{children}</main>
            <ChronoFooter />
          </div>
        </div>
      ) : (
        <div
          ref={mainScrollRef}
          className={cn(
            "flex-1 flex flex-col min-h-0 overflow-y-auto scroll-stable overflow-x-hidden bg-[#09090b]",
            !isFullBleed && "pt-20 md:pt-[5.25rem]"
          )}
        >
          <main className="flex-1 flex flex-col w-full">{children}</main>
          <ChronoFooter />
        </div>
      )}

      {/* 3. Global Chrono Modals & Drawers */}
      <CommandMenu />
      <NewProjectModal />
      <NewIssueModal />
      <ImportProjectModal />
      <NewWorkspaceModal />
      <NewAccountModal />
      <IssueDetailDrawer />
      <TimelineDrawer />
      <ToastContainer />

      {/* Global Workspace Transition Overlay */}
      {isWorkspaceLoading && (
        <div className="fixed inset-0 z-[999] bg-[#09090b]/95 flex flex-col items-center justify-center gap-3.5 animate-fade-in select-none">
          <div className="w-14 h-14 squircle-card flex items-center justify-center">
            <ChronoLogo size={28} glow={false} />
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-sm font-semibold text-white tracking-tight">
              {t.common.workspaceLoading} "{workspace.name}"
            </span>
            <span className="text-xs text-zinc-400">
              {t.common.workspaceSyncing}
            </span>
          </div>
          <div className="w-48 h-1 bg-[#16161a] rounded-full overflow-hidden mt-1 border border-white/[0.06]">
            <div className="w-1/2 h-full bg-white rounded-full" />
          </div>
        </div>
      )}
    </div>
  );
};
