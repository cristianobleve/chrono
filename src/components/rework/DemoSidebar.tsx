"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckSquare,
  ChevronRight,
  Clock,
  FolderKanban,
  FolderOpen,
  Home,
  Inbox,
  LayoutGrid,
  Milestone,
  Receipt,
  Repeat,
  Search,
  Settings,
  Timer,
  Trash2,
  Users,
  Workflow,
  X,
} from "lucide-react";
import type { DemoProject, DemoUser } from "./demoData";
import { KbdHint, RwUserAvatar, UserPresenceDot } from "./SaaSPrimitives";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { WorkspaceIcon } from "@/components/workspaces/WorkspaceIcon";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

export type DemoRouteId =
  | "inbox"
  | "issues"
  | "projects"
  | "project_detail"
  | "clients"
  | "costs"
  | "files"
  | "nodes"
  | "settings"
  | "profile"
  | "node_builder";
export type ProjectDetailTab = "overview" | "issues" | "milestones" | "costs" | "files" | "nodes";

export interface SidebarToolLink {
  label: string;
  href: string;
  iconKey?:
    | "timeline"
    | "calendar"
    | "eisenhower"
    | "habits"
    | "pomodoro"
    | "trash";
}

interface DemoSidebarProps {
  activeRoute: DemoRouteId;
  activeProjectId: string;
  activeDetailTab: ProjectDetailTab;
  projects: DemoProject[];
  clientCount?: number;
  fileCount?: number;
  openIssueCount: number;
  nodeCount: number;
  inboxCount?: number;
  workspaceName?: string;
  activeWorkspace?: {
    name?: string | null;
    icon?: string | null;
    iconBg?: string | null;
    iconColor?: string | null;
    logoUrl?: string | null;
  } | null;
  activeOperator?: DemoUser | null;
  toolLinks?: SidebarToolLink[];
  activeToolHref?: string | null;
  onNavigateToolHref?: (href: string) => void;
  onNavigate: (route: DemoRouteId, projectId?: string, detailTab?: ProjectDetailTab) => void;
  onOpenCommand: () => void;
  onOpenNewIssue?: () => void;
  onOpenProfile?: () => void;
  connectionModeLabel?: string;
  connectionTone?: "cloud" | "local" | "offline";
  connectorStatusLabel?: string | null;
  onOpenConnectionSettings?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const SidebarTreeBranch: React.FC<{ isLast: boolean }> = ({ isLast }) => (
  <>
    {!isLast && (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-[15px] top-0 h-full border-l-[1.5px] border-[#2b2f3c]"
      />
    )}
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-[15px] top-0 h-1/2 w-[12px] border-l-[1.5px] border-b-[1.5px] border-[#2b2f3c] rounded-bl-[6px]"
    />
  </>
);

export const DemoSidebar: React.FC<DemoSidebarProps> = ({
  activeRoute,
  activeProjectId,
  activeDetailTab,
  projects,
  clientCount,
  fileCount,
  openIssueCount,
  nodeCount,
  inboxCount = 3,
  workspaceName,
  activeWorkspace,
  activeOperator,
  toolLinks,
  activeToolHref,
  onNavigateToolHref,
  onNavigate,
  onOpenCommand,
  onOpenProfile,
  connectionModeLabel,
  connectionTone = "local",
  connectorStatusLabel,
  onOpenConnectionSettings,
  mobileOpen,
  onCloseMobile,
}) => {
  const { tr, tf } = useTranslation();
  const effectiveWorkspaceName = workspaceName ?? tr("Personal Workspace", "Workspace Personale");
  const [expandedProjectIds, setExpandedProjectIds] = useState<Record<string, boolean>>(() =>
    projects[0]?.id ? { [projects[0].id]: true } : { "p-chrono": true }
  );
  const [toolsExpanded, setToolsExpanded] = useState<boolean>(true);

  useEffect(() => {
    if (activeToolHref) {
      setToolsExpanded(true);
    }
  }, [activeToolHref]);

  const toggleProjectExpand = (pid: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedProjectIds((prev) => ({ ...prev, [pid]: !prev[pid] }));
  };

  const navItems = useMemo<
    Array<{
      id: DemoRouteId;
      label: string;
      badge?: number;
      icon: React.ComponentType<{ className?: string }>;
    }>
  >(
    () => [
      { id: "inbox", label: tr("Inbox", "Inbox"), badge: inboxCount, icon: Inbox },
      { id: "issues", label: tr("My Issues", "Le mie Issue"), badge: openIssueCount, icon: CheckSquare },
      { id: "projects", label: tr("Projects", "Progetti"), badge: projects.length, icon: FolderKanban },
      { id: "clients", label: tr("Clients", "Clienti"), badge: clientCount, icon: Users },
      { id: "costs", label: tr("Costs & DDT", "Costi e DDT"), icon: Receipt },
      { id: "files", label: tr("Files", "Files"), badge: fileCount, icon: FolderOpen },
      { id: "nodes", label: tr("Nodes & Plugins", "Nodes e Plugin"), badge: nodeCount, icon: Workflow },
      { id: "settings", label: tr("Settings", "Impostazioni"), icon: Settings },
    ],
    [tr, inboxCount, openIssueCount, projects.length, clientCount, fileCount, nodeCount]
  );

  const subProjectTabs = useMemo<
    Array<{
      id: ProjectDetailTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }>
  >(
    () => [
      { id: "overview", label: tr("Home", "Home"), icon: Home },
      { id: "issues", label: tr("Issues", "Issue"), icon: CheckSquare },
      { id: "milestones", label: tr("Milestones", "Milestone"), icon: Milestone },
      { id: "costs", label: tr("Costs & DDT", "Costi e DDT"), icon: Receipt },
      { id: "files", label: tr("Files", "Files"), icon: FolderOpen },
      { id: "nodes", label: tr("Nodes", "Nodes"), icon: Workflow },
    ],
    [tr]
  );

  const renderToolIcon = (key?: SidebarToolLink["iconKey"], active?: boolean) => {
    const cls = cn(
      "w-3.5 h-3.5 shrink-0 transition-colors",
      active ? "text-white" : "text-[#9ea4b0] group-hover/tool:text-white"
    );
    switch (key) {
      case "timeline":
        return <Clock className={cls} />;
      case "calendar":
        return <Calendar className={cls} />;
      case "eisenhower":
        return <LayoutGrid className={cls} />;
      case "habits":
        return <Repeat className={cls} />;
      case "pomodoro":
        return <Timer className={cls} />;
      case "trash":
        return <Trash2 className={cls} />;
      default:
        return <FolderKanban className={cls} />;
    }
  };

  const dockContent = (
    <div className="flex flex-col h-full justify-between select-none text-[0.875rem] bg-[var(--rw-bg-shell)]">
      {/* Upper Navigation Dock */}
      <div className="flex flex-col min-h-0 flex-1">
        {/* Top SVG Wordmark Header */}
        <div className="px-3.5 pt-3.5 pb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onNavigate("projects");
              onCloseMobile();
            }}
            aria-label={tr("Chrono Workspace", "Workspace Chrono")}
            className="flex items-center px-2 py-1.5 rw-squircle-control hover:bg-white/[0.045] min-w-0 cursor-pointer transition-colors"
          >
            <img
              src="/name.svg"
              alt="Chrono"
              className="h-[1.0625rem] w-auto object-contain opacity-95"
            />
          </button>

          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={tr("Close menu", "Chiudi menu")}
              className="lg:hidden w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Search Trigger */}
        <div className="px-3 pb-2.5">
          <button
            type="button"
            onClick={onOpenCommand}
            className="w-full min-h-[2.0625rem] px-2.5 rw-squircle-control bg-[#14161b] border border-[#23262f] hover:border-[#323642] text-[#9ea4b0] hover:text-[#f1f3f5] flex items-center justify-between gap-2 text-[0.8125rem] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0 text-[#9ea4b0]" />
              <span className="truncate">{tr("Search or command...", "Cerca o comando...")}</span>
            </span>
            <KbdHint>⌘K</KbdHint>
          </button>
        </div>

        {/* Scrollable Nav & Plane Nested Project Tree */}
        <div className="px-2.5 py-1 flex flex-col gap-5 overflow-y-auto chrono-rework-scroll">
          <nav aria-label={tr("Main navigation", "Navigazione principale")} className="flex flex-col gap-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onCloseMobile();
                  }}
                  className={cn(
                    "w-full min-h-[2.25rem] px-2.5 py-1 rw-squircle-control flex items-center justify-between gap-2 text-[0.875rem] font-medium cursor-pointer transition-colors text-left",
                    active
                      ? "bg-[#22252e] text-white"
                      : "text-[#d4d8e0] hover:bg-white/[0.045] hover:text-white"
                  )}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0 truncate">
                    <Icon
                      className={cn(
                        "w-[1.0625rem] h-[1.0625rem] shrink-0",
                        active ? "text-white" : "text-[#9ea4b0]"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={cn(
                        "text-[0.75rem] font-mono tabular-nums shrink-0",
                        active ? "text-[#f1f3f5]" : "text-[#9ea4b0]"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Plane-Style Expandable Nested Project Tree */}
          <div className="flex flex-col gap-1">
            <div className="px-2.5 pb-0.5 flex items-center justify-between text-[0.8125rem] font-semibold text-[#9ea4b0]">
              <span>{tr("Projects", "Progetti")}</span>
              <span className="font-mono text-[0.75rem]">{projects.length}</span>
            </div>

            <div className="flex flex-col gap-0.5">
              {projects.map((proj) => {
                const isProjectActive =
                  activeRoute === "project_detail" && activeProjectId === proj.id;
                const isExpanded = Boolean(expandedProjectIds[proj.id]);

                return (
                  <div key={proj.id} className="t-acc flex flex-col" data-open={isExpanded ? "true" : "false"}>
                    <div
                      className={cn(
                        "w-full min-h-[2.125rem] px-1.5 rw-squircle-control flex items-center justify-between gap-1 transition-colors",
                        isProjectActive && !isExpanded
                          ? "bg-[#22252e] text-white"
                          : isProjectActive
                            ? "text-white"
                            : "text-[#d4d8e0] hover:bg-white/[0.045] hover:text-white"
                      )}
                    >
                      <button
                        type="button"
                        onClick={(e) => toggleProjectExpand(proj.id, e)}
                        aria-label={tf("Expand {name}", "Espandi {name}", { name: proj.name })}
                        aria-expanded={isExpanded}
                        className="w-5 h-5 rw-squircle-control hover:bg-white/[0.07] flex items-center justify-center text-[#9ea4b0] hover:text-white shrink-0 cursor-pointer"
                      >
                        <ChevronRight
                          className={cn(
                            "w-3.5 h-3.5 transition-transform duration-150 motion-reduce:transition-none",
                            isExpanded && "rotate-90"
                          )}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setExpandedProjectIds((prev) => ({ ...prev, [proj.id]: true }));
                          onNavigate("project_detail", proj.id, "overview");
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 min-h-[2rem] flex items-center justify-between gap-2 pr-1.5 text-left cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0 truncate">
                          <ProjectSquircleBadge
                            iconKey={proj.iconKey}
                            icon={proj.icon}
                            iconBg={proj.iconBg}
                            iconColor={proj.iconColor}
                            name={proj.name}
                            size="xs"
                          />
                          <span className="truncate text-[0.84375rem] font-medium">{proj.name}</span>
                        </span>
                        <span className="text-[0.6875rem] font-mono text-[#8b92a1] shrink-0">
                          {proj.identifier}
                        </span>
                      </button>
                    </div>

                    <div
                      className={cn("t-acc-panel", !isExpanded && "pointer-events-none")}
                      aria-hidden={!isExpanded}
                    >
                      <div className="t-acc-panel-inner min-h-0">
                        <div className="flex flex-col pb-1">
                          {subProjectTabs.map((sub, idx) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              isProjectActive && activeDetailTab === sub.id;
                            const isLast = idx === subProjectTabs.length - 1;
                            return (
                              <div
                                key={sub.id}
                                className="relative pl-[30px] py-[1px] flex items-center"
                              >
                                <SidebarTreeBranch isLast={isLast} />
                                <button
                                  type="button"
                                  tabIndex={isExpanded ? 0 : -1}
                                  onClick={() => {
                                    onNavigate("project_detail", proj.id, sub.id);
                                    onCloseMobile();
                                  }}
                                  className={cn(
                                    "w-full min-h-[1.875rem] px-2 rw-squircle-control flex items-center gap-2 text-[0.8125rem] cursor-pointer transition-colors text-left",
                                    subActive
                                      ? "bg-[#22252e] text-white font-medium"
                                      : "text-[#aeb5c2] hover:bg-white/[0.045] hover:text-white"
                                  )}
                                >
                                  <SubIcon className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{sub.label}</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {toolLinks && toolLinks.length > 0 && onNavigateToolHref && (
            <div className="t-acc flex flex-col" data-open={toolsExpanded ? "true" : "false"}>
              <button
                type="button"
                onClick={() => setToolsExpanded((v) => !v)}
                aria-expanded={toolsExpanded}
                className="w-full min-h-[2rem] px-1.5 rw-squircle-control flex items-center justify-between gap-1 text-[0.8125rem] font-semibold text-[#9ea4b0] hover:bg-white/[0.045] hover:text-[#f1f3f5] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1 min-w-0">
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">
                    <ChevronRight
                      className={cn(
                        "w-3.5 h-3.5 transition-transform duration-150 motion-reduce:transition-none",
                        toolsExpanded && "rotate-90"
                      )}
                    />
                  </span>
                  <span className="truncate">{tr("Tools", "Strumenti")}</span>
                </span>
                <span className="pr-1.5 font-mono text-[0.75rem] text-[#8b92a1]">
                  {toolLinks.length}
                </span>
              </button>

              <div
                className={cn("t-acc-panel", !toolsExpanded && "pointer-events-none")}
                aria-hidden={!toolsExpanded}
              >
                <div className="t-acc-panel-inner min-h-0">
                  <div className="flex flex-col pb-1">
                    {toolLinks.map((tl, idx) => {
                      const activeTool = activeToolHref === tl.href;
                      const isLast = idx === toolLinks.length - 1;
                      return (
                        <div
                          key={tl.href}
                          className="relative pl-[30px] py-[1px] flex items-center"
                        >
                          <SidebarTreeBranch isLast={isLast} />
                          <button
                            type="button"
                            tabIndex={toolsExpanded ? 0 : -1}
                            onClick={() => {
                              onNavigateToolHref(tl.href);
                              onCloseMobile();
                            }}
                            className={cn(
                              "group/tool w-full min-h-[1.875rem] px-2 rw-squircle-control flex items-center gap-2 text-[0.8125rem] cursor-pointer transition-colors text-left truncate",
                              activeTool
                                ? "bg-[#22252e] text-white font-medium"
                                : "text-[#aeb5c2] hover:bg-white/[0.045] hover:text-white"
                            )}
                          >
                            {renderToolIcon(tl.iconKey, activeTool)}
                            <span className="truncate">{tl.label}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Connection Status & Operator Row */}
      <div className="px-3 pb-3 pt-1.5 flex flex-col gap-1.5">
        {connectionModeLabel && (
          <button
            type="button"
            onClick={() => {
              if (onOpenConnectionSettings) onOpenConnectionSettings();
              else onNavigate("settings");
              onCloseMobile();
            }}
            className="w-full px-2.5 py-2 rw-squircle-control bg-[#14161b] border border-[#23262f] hover:border-[#323642] flex flex-col gap-0.5 text-left cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className={cn(
                  "w-2 h-2 rounded-full shrink-0",
                  connectionTone === "cloud"
                    ? "bg-emerald-400"
                    : connectionTone === "offline"
                      ? "bg-amber-400"
                      : "bg-[#9ea4b0]"
                )}
              />
              <span className="text-[0.75rem] font-medium text-[#f1f3f5] truncate">
                {connectionModeLabel}
              </span>
            </span>
            {connectorStatusLabel && (
              <span className="pl-4 text-[0.6875rem] font-mono text-[#6c727f] truncate">
                {connectorStatusLabel}
              </span>
            )}
          </button>
        )}

        <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={tr("Open your profile", "Apri il tuo profilo")}
          onClick={() => {
            if (onOpenProfile) onOpenProfile();
            else onNavigate("settings");
            onCloseMobile();
          }}
          className={cn(
            "flex-1 min-w-0 px-2.5 py-2 rw-squircle-control hover:bg-white/[0.045] flex items-center gap-2.5 transition-colors text-left cursor-pointer",
            activeRoute === "profile" && "bg-[#22252e]"
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative shrink-0">
              <RwUserAvatar
                name={activeOperator?.name || "Cristiano Bleve"}
                avatarUrl={activeOperator?.avatarUrl}
                initials={activeOperator?.initials || "CB"}
                size="md"
                className="w-7 h-7 text-[11px]"
              />
              {activeOperator?.availabilityStatus && (
                <UserPresenceDot
                  status={activeOperator.availabilityStatus}
                  className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-[var(--rw-bg-shell)]"
                />
              )}
            </div>
            <div className="flex flex-col min-w-0 gap-0.5">
              <span className="text-[0.84375rem] font-medium text-[#f1f3f5] truncate">
                {activeOperator?.name || "Cristiano Bleve"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[0.75rem] text-[#9ea4b0] min-w-0">
                <WorkspaceIcon
                  icon={activeWorkspace?.icon || "chrono"}
                  iconBg={activeWorkspace?.iconBg}
                  iconColor={activeWorkspace?.iconColor}
                  logoUrl={activeWorkspace?.logoUrl}
                  name={activeWorkspace?.name || effectiveWorkspaceName}
                  size="xs"
                />
                <span className="truncate">{activeWorkspace?.name || effectiveWorkspaceName}</span>
              </span>
            </div>
          </div>
        </button>
        <button
          type="button"
          aria-label={tr("Settings", "Impostazioni")}
          onClick={() => {
            onNavigate("settings");
            onCloseMobile();
          }}
          className="w-9 h-9 rw-squircle-control hover:bg-white/[0.045] flex items-center justify-center text-[#9ea4b0] hover:text-white cursor-pointer shrink-0"
        >
          <Settings className="w-4 h-4" />
        </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[262px] h-full shrink-0">
        {dockContent}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[276px] max-w-[85vw] h-full bg-[var(--rw-bg-shell)] border-r border-[#262932] shadow-2xl">
            {dockContent}
          </aside>
        </div>
      )}
    </>
  );
};
