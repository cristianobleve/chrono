"use client";

import React, { useMemo, useState } from "react";
import { Kanban, List, Plus, Search } from "lucide-react";
import type { IssuePriority, IssueStatus } from "@/types";
import type { DemoIssue, DemoProject, DemoUser } from "./demoData";
import {
  CompactDropdown,
  IssueStatusGlyph,
  PriorityGlyph,
  RwUserAvatar,
  useReworkMeta,
} from "./SaaSPrimitives";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

interface DemoIssuesViewProps {
  issues: DemoIssue[];
  projects: DemoProject[];
  users: DemoUser[];
  currentUserId?: string | null;
  defaultScope?: "mine" | "all";
  onSelectIssue: (issueId: string) => void;
  onUpdateIssue: (issueId: string, patch: Partial<DemoIssue>) => void;
  onQuickCreateIssue: (issue: DemoIssue) => void;
  onOpenNewIssue: () => void;
}

const GROUPS: IssueStatus[] = ["in_progress", "todo", "backlog", "done"];

export const DemoIssuesView: React.FC<DemoIssuesViewProps> = ({
  issues,
  projects,
  users,
  currentUserId,
  defaultScope = "all",
  onSelectIssue,
  onUpdateIssue,
  onQuickCreateIssue,
  onOpenNewIssue,
}) => {
  const { tr, tf } = useTranslation();
  const { issueStatusMeta, priorityMeta } = useReworkMeta();
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [scope, setScope] = useState<"mine" | "all">(defaultScope);
  const [query, setQuery] = useState("");
  const [quickAddStatus, setQuickAddStatus] = useState<IssueStatus | null>(null);
  const [quickAddTitle, setQuickAddTitle] = useState("");

  const visibleIssues = issues.filter((iss) => {
    if (scope === "mine" && currentUserId && iss.assigneeId !== currentUserId) return false;
    if (projectFilter !== "all" && iss.projectId !== projectFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        iss.title.toLowerCase().includes(q) ||
        iss.identifier.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const statusOptions = useMemo(
    () =>
      (["backlog", "todo", "in_progress", "done", "canceled"] as const).map((s) => ({
        value: s,
        label: issueStatusMeta[s].label,
        icon: <IssueStatusGlyph status={s} />,
      })),
    [issueStatusMeta]
  );

  const priorityOptions = useMemo(
    () =>
      (["urgent", "high", "medium", "low", "none"] as const).map((p) => ({
        value: p,
        label: priorityMeta[p].label,
        icon: <PriorityGlyph priority={p} />,
      })),
    [priorityMeta]
  );

  const projectOptions = useMemo(
    () => [
      { value: "all", label: tr("All projects", "Tutti i progetti") },
      ...projects.map((p) => ({
        value: p.id,
        label: p.name,
        hint: p.identifier,
        icon: (
          <ProjectSquircleBadge
            iconKey={p.iconKey}
            icon={p.icon}
            iconBg={p.iconBg}
            iconColor={p.iconColor}
            size="xs"
          />
        ),
      })),
    ],
    [projects, tr]
  );

  const handleQuickAddSubmit = (status: IssueStatus, e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAddTitle.trim()) return;
    onQuickCreateIssue({
      id: `iss-${Date.now()}`,
      identifier: `CHR-${30 + issues.length}`,
      title: quickAddTitle.trim(),
      description: "",
      status,
      priority: "medium",
      projectId: projectFilter === "all" ? projects[0]?.id || null : projectFilter,
      assigneeId: currentUserId || users[0]?.id || null,
      label: "Core",
      dueDate: null,
      comments: [],
    });
    setQuickAddTitle("");
    setQuickAddStatus(null);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Unified Header Toolbar */}
      <div className="px-5 md:px-7 pt-2 pb-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="rw-font-display text-[18px] font-semibold tracking-tight text-[#f1f3f5]">
            {scope === "mine"
              ? tr("My Issues", "Le mie Issue")
              : tr("All Issues", "Tutte le Issue")}
          </h1>
          <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
            {visibleIssues.length}
          </span>

          <div className="hidden sm:block w-px h-4 bg-[#262932] mx-1" />

          {currentUserId && (
            <div className="p-0.5 rw-squircle-tray inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setScope("all")}
                className={cn(
                  "h-[24px] px-2.5 rw-squircle-control text-[11.5px] cursor-pointer transition-colors",
                  scope === "all"
                    ? "bg-[#262933] text-[#f1f3f5] font-medium"
                    : "text-[#6c727f] hover:text-[#f1f3f5]"
                )}
              >
                {tr("All", "Tutte")}
              </button>
              <button
                type="button"
                onClick={() => setScope("mine")}
                className={cn(
                  "h-[24px] px-2.5 rw-squircle-control text-[11.5px] cursor-pointer transition-colors",
                  scope === "mine"
                    ? "bg-[#262933] text-[#f1f3f5] font-medium"
                    : "text-[#6c727f] hover:text-[#f1f3f5]"
                )}
              >
                {tr("Assigned to me", "Assegnate a me")}
              </button>
            </div>
          )}

          <CompactDropdown
            options={projectOptions}
            value={projectFilter}
            onChange={setProjectFilter}
            triggerClassName="h-[28px]"
          />

          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Search issues...", "Cerca issue...")}
              className="h-[28px] w-36 sm:w-44 pl-7 pr-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="p-0.5 rw-squircle-tray flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={cn(
                "h-[24px] px-2.5 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                viewMode === "board"
                  ? "bg-[#262933] text-[#f1f3f5] font-medium"
                  : "text-[#6c727f] hover:text-[#f1f3f5]"
              )}
            >
              <Kanban className="w-3 h-3" />
              <span>{tr("Board", "Kanban")}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "h-[24px] px-2.5 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                viewMode === "list"
                  ? "bg-[#262933] text-[#f1f3f5] font-medium"
                  : "text-[#6c727f] hover:text-[#f1f3f5]"
              )}
            >
              <List className="w-3 h-3" />
              <span>{tr("Table", "Tabella")}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenNewIssue}
            className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>{tr("New issue", "Nuova issue")}</span>
          </button>
        </div>
      </div>

      {/* Main Content: Plane Kanban Default vs Twenty Spreadsheet Table */}
      {viewMode === "board" ? (
        <div className="flex-1 overflow-x-auto overflow-y-hidden chrono-rework-scroll px-5 md:px-7 pb-5">
          <div className="grid grid-flow-col auto-cols-[296px] gap-3.5 h-full">
            {GROUPS.map((status) => {
              const colItems = visibleIssues.filter((i) => i.status === status);
              const meta = issueStatusMeta[status];

              return (
                <div
                  key={status}
                  className="flex flex-col min-h-0 rw-squircle-tray p-2.5 bg-[#17191f] border border-[#22252f]"
                >
                  {/* Plane Column Header */}
                  <div className="h-[32px] px-1.5 flex items-center justify-between text-[12.5px] shrink-0 mb-1.5">
                    <div className="flex items-center gap-2">
                      <IssueStatusGlyph status={status} />
                      <span className="font-medium text-[#f1f3f5]">{meta.label}</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
                        {colItems.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickAddStatus(status);
                        setQuickAddTitle("");
                      }}
                      aria-label={tf("Add to {status}", "Aggiungi in {status}", { status: meta.label })}
                      className="w-6 h-6 rw-squircle-control hover:bg-[#242730] text-[#6c727f] hover:text-[#f1f3f5] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Scrollable Kanban Cards */}
                  <div className="flex-1 overflow-y-auto chrono-rework-scroll flex flex-col gap-2 pr-0.5">
                    {colItems.map((issue) => {
                      const proj = projects.find((p) => p.id === issue.projectId);
                      const assignee = users.find((u) => u.id === issue.assigneeId);

                      return (
                        <div
                          key={issue.id}
                          onClick={() => onSelectIssue(issue.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelectIssue(issue.id);
                            }
                          }}
                          className="w-full p-3 rw-squircle-card text-left flex flex-col gap-2.5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-[#6c727f]">
                              {issue.identifier}
                            </span>
                            <div onClick={(e) => e.stopPropagation()}>
                              <CompactDropdown
                                options={priorityOptions}
                                value={issue.priority}
                                onChange={(v) =>
                                  onUpdateIssue(issue.id, { priority: v as IssuePriority })
                                }
                                iconOnly
                                ariaLabel={tf("Priority for {id}", "Priorità per {id}", { id: issue.identifier })}
                                triggerClassName="h-[22px] w-[22px] px-0 justify-center border-transparent bg-transparent hover:bg-[#242730]"
                              />
                            </div>
                          </div>

                          <span className="text-[13px] font-medium text-[#f1f3f5] leading-snug line-clamp-2">
                            {issue.title}
                          </span>

                          {/* Plane Display Properties Row */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {proj && (
                                <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rw-squircle-badge-sm bg-[#17191f] border border-[#262932] text-[10.5px] text-[#9ea4b0] max-w-[130px] truncate">
                                  <ProjectSquircleBadge
                                    iconKey={proj.iconKey}
                                    icon={proj.icon}
                                    iconBg={proj.iconBg}
                                    iconColor={proj.iconColor}
                                    size="xs"
                                  />
                                  <span className="truncate">{proj.name}</span>
                                </span>
                              )}
                              {issue.label && (
                                <span className="px-1.5 py-0.5 rw-squircle-badge-sm border border-[#262932] text-[10.5px] text-[#9ea4b0]">
                                  {issue.label}
                                </span>
                              )}
                            </div>

                            {assignee && (
                              <RwUserAvatar
                                name={assignee.name}
                                avatarUrl={assignee.avatarUrl}
                                initials={assignee.initials}
                                size="sm"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Plane Inline Column Quick-Add */}
                    {quickAddStatus === status ? (
                      <form
                        onSubmit={(e) => handleQuickAddSubmit(status, e)}
                        className="p-2.5 rw-squircle-card flex flex-col gap-2"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={quickAddTitle}
                          onChange={(e) => setQuickAddTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setQuickAddStatus(null);
                          }}
                          placeholder={tr("New issue title...", "Titolo nuova issue...")}
                          className="rw-borderless-input w-full bg-transparent text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] focus:outline-none"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQuickAddStatus(null)}
                            className="h-[24px] px-2 rw-squircle-control text-[11px] text-[#9ea4b0] hover:text-white cursor-pointer"
                          >
                            {tr("Cancel", "Annulla")}
                          </button>
                          <button
                            type="submit"
                            className="h-[24px] px-2.5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[11px] font-semibold cursor-pointer"
                          >
                            {tr("Add", "Aggiungi")}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddStatus(status);
                          setQuickAddTitle("");
                        }}
                        className="w-full h-[30px] px-2 rw-squircle-control text-[#6c727f] hover:text-[#f1f3f5] hover:bg-white/[0.04] text-[12px] inline-flex items-center gap-1.5 cursor-pointer transition-colors mt-0.5 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{tr("New issue", "Nuova issue")}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Twenty / Plane Spreadsheet Table View */
        <div className="flex-1 overflow-y-auto chrono-rework-scroll px-5 md:px-7 pb-10">
          <div className="w-full overflow-x-auto max-w-[1440px]">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="text-[11px] font-medium text-[#6c727f]">
                  <th className="pt-2.5 pb-3 pr-3 font-medium">ID</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Title", "Titolo")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Status", "Stato")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Priority", "Priorità")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Project", "Progetto")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Assignee", "Assegnatario")}</th>
                  <th className="pt-2.5 pb-3 pl-3 font-medium text-right">{tr("Due date", "Scadenza")}</th>
                </tr>
              </thead>
              <tbody>
                {visibleIssues.map((issue) => {
                  const proj = projects.find((p) => p.id === issue.projectId);
                  const assignee = users.find((u) => u.id === issue.assigneeId);

                  return (
                    <tr
                      key={issue.id}
                      onClick={() => onSelectIssue(issue.id)}
                      className="hover:bg-white/[0.035] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-mono text-[11.5px] text-[#6c727f] whitespace-nowrap">
                        {issue.identifier}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#f1f3f5] max-w-[380px] truncate">
                        {issue.title}
                      </td>
                      <td
                        className="py-2.5 px-3 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <CompactDropdown
                          options={statusOptions}
                          value={issue.status}
                          onChange={(val) =>
                            onUpdateIssue(issue.id, { status: val as IssueStatus })
                          }
                          triggerClassName="h-[26px]"
                        />
                      </td>
                      <td
                        className="py-2.5 px-3 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <CompactDropdown
                          options={priorityOptions}
                          value={issue.priority}
                          onChange={(val) =>
                            onUpdateIssue(issue.id, { priority: val as IssuePriority })
                          }
                          triggerClassName="h-[26px]"
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {proj ? (
                          <span className="inline-flex items-center gap-1.5 text-[#9ea4b0]">
                            <ProjectSquircleBadge
                              iconKey={proj.iconKey}
                              icon={proj.icon}
                              iconBg={proj.iconBg}
                              iconColor={proj.iconColor}
                              size="xs"
                            />
                            <span>{proj.name}</span>
                          </span>
                        ) : (
                          <span className="text-[#6c727f]">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[#9ea4b0]">
                        {assignee?.name || "-"}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-[#6c727f] whitespace-nowrap">
                        {issue.dueDate || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
