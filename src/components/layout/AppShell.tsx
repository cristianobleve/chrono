"use client";

import React, { useEffect, useState } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { ImportProjectModal } from "@/components/projects/ImportProjectModal";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { usePathname, useRouter } from "next/navigation";
import { NewWorkspaceModal } from "@/components/workspaces/NewWorkspaceModal";
import { NewAccountModal } from "@/components/accounts/NewAccountModal";
import { TimelineDrawer } from "@/components/timeline/TimelineDrawer";
import { NoWorkspaceAccess } from "@/components/layout/NoWorkspaceAccess";
import { DemoWorkspaceShell } from "@/components/rework/DemoWorkspaceShell";
import type { DemoRouteId } from "@/components/rework/DemoSidebar";
import type { SettingsSectionId } from "@/components/rework/DemoSettingsView";
import { ChronoLogo } from "@/components/ui/ChronoLogo";
import { useTranslation } from "@/i18n";
import { isDesktopApp } from "@/lib/desktop";
import { getCloudConfig, isOfflineModeActive } from "@/lib/cloudConfig";

const TOOL_TITLES: Record<string, [string, string]> = {
  "/agent": ["Chrono Agent", "Chrono Agent"],
  "/timeline": ["Timeline", "Timeline"],
  "/calendar": ["Calendar", "Calendario"],
  "/eisenhower": ["Eisenhower Matrix", "Matrice Eisenhower"],
  "/habits": ["Habit Tracker", "Habit Tracker"],
  "/pomodoro": ["Pomodoro", "Pomodoro"],
  "/trash": ["Trash", "Cestino"],
  "/lists": ["Lists", "Liste"],
  "/tags": ["Tags", "Tag"],
  "/views": ["Views", "Viste"],
  "/projects/import": ["Import Project", "Importa Progetto"],
  "/email-preview": ["Email Templates", "Template Email"],
  "/reviews": ["Reviews", "Revisioni"],
};

function resolveSettingsSection(pathname: string): SettingsSectionId {
  if (pathname === "/settings/preferences") return "preferences";
  if (pathname === "/settings/workspace") return "workspace";
  if (pathname === "/settings/members") return "members";
  if (pathname === "/settings/ai") return "ai";
  if (pathname === "/settings/database") return "database";
  return "general";
}

function resolvePreferredHomePath(defaultHomeView?: string): string {
  switch (defaultHomeView) {
    case "my_issues":
      return "/my-issues";
    case "all_issues":
      return "/issues";
    case "inbox":
      return "/inbox";
    default:
      return "/projects";
  }
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t, tr } = useTranslation();
  const router = useRouter();
  const isWorkspaceLoading = useLinearStore((state) => state.isWorkspaceLoading);
  const _hasHydrated = useLinearStore((state) => state._hasHydrated);
  const _desktopStorageReady = useLinearStore((state) => state._desktopStorageReady);
  const bootstrapDesktopStorage = useLinearStore((state) => state.bootstrapDesktopStorage);
  const ensureLocalStandaloneWorkspace = useLinearStore(
    (state) => state.ensureLocalStandaloneWorkspace
  );
  const workspace = useLinearStore((state) => state.workspace);
  const workspaces = useLinearStore((state) => state.workspaces);
  const defaultHomeView = useLinearStore((state) => state.preferences?.defaultHomeView);
  const pathname = usePathname() || "/";
  const [desktopClient, setDesktopClient] = useState(false);

  const isLogin =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/reset-password" ||
    pathname.startsWith("/invite/");
  const isHome = pathname === "/";
  const isMarketing = [
    "/product",
    "/method",
    "/security",
    "/resources",
    "/download",
    "/installer",
    "/privacy",
    "/terms",
  ].some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const isAsciiGenerator = pathname === "/ascii-generator";
  const isDemo = pathname === "/demo" || pathname.startsWith("/demo/");
  const isStandalone = isHome || isLogin || isMarketing || isAsciiGenerator || isDemo;

  useEffect(() => {
    setDesktopClient(isDesktopApp());
    void bootstrapDesktopStorage();
  }, [bootstrapDesktopStorage]);

  useEffect(() => {
    if (!isDesktopApp() || !_hasHydrated || !_desktopStorageReady) return;

    const cfg = getCloudConfig();
    const localActive = isOfflineModeActive() || cfg.mode === "local";

    if (isHome) {
      if (localActive) {
        ensureLocalStandaloneWorkspace();
      }
      const targetHome = resolvePreferredHomePath(defaultHomeView);
      router.replace(targetHome);
      return;
    }

    if (!isStandalone && !isWorkspaceLoading && workspaces.length === 0 && localActive) {
      ensureLocalStandaloneWorkspace();
    }
  }, [
    isHome,
    isStandalone,
    _hasHydrated,
    _desktopStorageReady,
    isWorkspaceLoading,
    workspaces.length,
    defaultHomeView,
    ensureLocalStandaloneWorkspace,
    router,
  ]);

  if (desktopClient && isHome) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#090a0d] text-[#9ea4b0] text-[12.5px]">
        <ToastContainer />
      </div>
    );
  }

  if (isStandalone) {
    return (
      <div className="min-h-screen w-full flex flex-col bg-[#090a0d] text-[#f1f3f5] overflow-x-clip">
        {children}
        <ToastContainer />
      </div>
    );
  }

  if (workspaces.length === 0 && !isWorkspaceLoading) {
    if (desktopClient && (isOfflineModeActive() || getCloudConfig().mode === "local")) {
      return (
        <div className="h-screen w-screen bg-[#090a0d] flex items-center justify-center text-[12.5px] text-[#9ea4b0]">
          {tr("Initializing local workspace...", "Inizializzazione workspace locale...")}
          <ToastContainer />
        </div>
      );
    }
    return (
      <div className="h-screen min-h-screen w-full flex flex-col bg-[#090a0d] text-[#f1f3f5] overflow-y-auto">
        <NoWorkspaceAccess />
        <ToastContainer />
      </div>
    );
  }

  let initialRoute: DemoRouteId = "projects";
  let initialProjectSlug: string | undefined;
  let initialIssuesScope: "mine" | "all" = "all";
  let initialSettingsSection: SettingsSectionId = "general";
  let initialProfileHandle: string | undefined;
  let initialClientId: string | undefined;
  let initialNodeBuilderId: string | undefined;
  let useExternalTool = false;

  if (pathname === "/inbox") {
    initialRoute = "inbox";
  } else if (pathname === "/my-issues") {
    initialRoute = "issues";
    initialIssuesScope = "mine";
  } else if (pathname === "/issues") {
    initialRoute = "issues";
    initialIssuesScope = "all";
  } else if (pathname === "/projects") {
    initialRoute = "projects";
  } else if (pathname === "/clients" || pathname.startsWith("/clients/")) {
    initialRoute = "clients";
    if (pathname.startsWith("/clients/")) {
      const rawClientId = pathname.slice("/clients/".length);
      try {
        initialClientId = decodeURIComponent(rawClientId);
      } catch {
        initialClientId = rawClientId;
      }
      if (initialClientId === "default") {
        initialClientId = undefined;
      }
    }
  } else if (pathname === "/costs") {
    initialRoute = "costs";
  } else if (pathname === "/files") {
    initialRoute = "files";
  } else if (pathname === "/nodes/new") {
    initialRoute = "node_builder";
    initialNodeBuilderId = "new";
  } else if (pathname.startsWith("/nodes/")) {
    const rawNodeId = pathname.slice("/nodes/".length).split("/")[0];
    let decodedNodeId = rawNodeId;
    try {
      decodedNodeId = decodeURIComponent(rawNodeId);
    } catch {
      decodedNodeId = rawNodeId;
    }
    if (decodedNodeId && decodedNodeId !== "default") {
      initialRoute = "node_builder";
      initialNodeBuilderId = decodedNodeId;
    } else {
      initialRoute = "nodes";
    }
  } else if (pathname === "/nodes" || pathname === "/settings/nodes") {
    initialRoute = "nodes";
  } else if (pathname.startsWith("/project/")) {
    initialRoute = "project_detail";
    const slugSeg = pathname.replace("/project/", "");
    initialProjectSlug = slugSeg === "default" ? undefined : slugSeg;
  } else if (
    pathname === "/u" ||
    pathname.startsWith("/u/") ||
    pathname === "/profiles" ||
    pathname.startsWith("/profiles/")
  ) {
    initialRoute = "profile";
    const rawSeg = pathname.replace(/^\/(u|profiles)\/?/, "");
    let decodedSeg = rawSeg;
    try {
      decodedSeg = decodeURIComponent(rawSeg);
    } catch {
      decodedSeg = rawSeg;
    }
    initialProfileHandle = decodedSeg.replace(/^@+/, "") || "me";
  } else if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    initialRoute = "settings";
    initialSettingsSection = resolveSettingsSection(pathname);
  } else {
    useExternalTool = true;
  }

  const matchedToolKey = Object.keys(TOOL_TITLES).find(
    (k) => pathname === k || pathname.startsWith(`${k}/`)
  );

  return (
    <>
      <DemoWorkspaceShell
        mode="app"
        initialRoute={initialRoute}
        initialProjectSlug={initialProjectSlug}
        initialIssuesScope={initialIssuesScope}
        initialSettingsSection={initialSettingsSection}
        initialProfileHandle={initialProfileHandle}
        initialClientId={initialClientId}
        initialNodeBuilderId={initialNodeBuilderId}
        externalToolChildren={useExternalTool ? children : undefined}
        externalToolTitle={
          matchedToolKey
            ? tr(TOOL_TITLES[matchedToolKey][0], TOOL_TITLES[matchedToolKey][1])
            : undefined
        }
        externalToolHref={useExternalTool ? pathname : undefined}
      />

      <ImportProjectModal />
      <NewWorkspaceModal />
      <NewAccountModal />
      <TimelineDrawer />
      <ToastContainer />

      {isWorkspaceLoading && (
        <div className="fixed inset-0 z-[999] bg-[#090a0d]/95 flex flex-col items-center justify-center gap-3.5 select-none">
          <div className="w-12 h-12 rw-squircle-badge bg-[#17191f] border border-[#262932] flex items-center justify-center">
            <ChronoLogo size={24} glow={false} />
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[13.5px] font-semibold text-[#f1f3f5] tracking-tight">
              {t.common.workspaceLoading} &quot;{workspace.name}&quot;
            </span>
            <span className="text-[12px] text-[#9ea4b0]">
              {t.common.workspaceSyncing}
            </span>
          </div>
        </div>
      )}
    </>
  );
};
