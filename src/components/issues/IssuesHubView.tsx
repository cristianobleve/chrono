"use client";

import React, { useMemo, useState } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { IssuePriority, IssueStatus } from "@/types";
import {
  List,
  Kanban,
  Plus,
  Box,
  CheckCircle2,
  Search,
  X,
  RotateCcw,
  BookmarkPlus,
  Ban,
  MessageSquare,
  Paperclip,
  GitPullRequest,
  Trash2,
  UserX,
  Tag,
} from "lucide-react";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { PriorityIcon } from "@/components/ui/PriorityIcon";
import { InternalIdBadge } from "@/components/ui/InternalIdBadge";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

export const IssuesHubView: React.FC = () => {
  const {
    issues,
    issueComments,
    issueLists,
    accounts,
    updateIssue,
    moveIssueToStatus,
    bulkUpdateIssues,
    bulkDeleteIssues,
    createIssueList,
    currentWorkspaceId,
    setActiveModal,
    setSelectedIssueId,
    projects,
    addToast,
  } = useLinearStore();
  const { t, tr, tf } = useTranslation();

  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterProject, setFilterProject] = useState<string>("all");
  const [filterAssignee, setFilterAssignee] = useState<string>("all");
  const [filterLabel, setFilterLabel] = useState<string>("all");
  const [activeSavedListId, setActiveSavedListId] = useState<string | null>(null);
  const [showSaveViewForm, setShowSaveViewForm] = useState(false);
  const [saveViewName, setSaveViewName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [draggedIssueId, setDraggedIssueId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<IssueStatus | null>(null);

  const statuses: { key: IssueStatus; label: string }[] = [
    { key: "backlog", label: t.issues.backlog },
    { key: "todo", label: t.issues.todo },
    { key: "in_progress", label: t.issues.inProgress },
    { key: "done", label: t.issues.done },
    { key: "canceled", label: t.issues.canceled },
  ];

  const workspaceIssues = useMemo(
    () =>
      issues.filter((i) => currentWorkspaceId && i.workspaceId === currentWorkspaceId),
    [issues, currentWorkspaceId]
  );

  const workspaceProjects = useMemo(
    () =>
      projects.filter((p) => currentWorkspaceId && p.workspaceId === currentWorkspaceId),
    [projects, currentWorkspaceId]
  );

  const workspaceSavedLists = useMemo(
    () =>
      issueLists.filter(
        (l) => currentWorkspaceId && l.workspaceId === currentWorkspaceId
      ),
    [issueLists, currentWorkspaceId]
  );

  const availableLabels = useMemo(() => {
    const labelSet = new Set<string>();
    workspaceIssues.forEach((issue) => {
      (issue.labels || []).forEach((lbl) => {
        if (lbl.trim()) labelSet.add(lbl.trim());
      });
    });
    return Array.from(labelSet).sort((a, b) => a.localeCompare(b));
  }, [workspaceIssues]);

  const projectOptions: SelectOption[] = [
    { value: "all", label: t.projects.all, icon: <Box className="w-3.5 h-3.5 text-ink-tertiary" /> },
    ...workspaceProjects.map((p) => ({
      value: p.id,
      label: p.name,
      icon: <Box className="w-3.5 h-3.5 text-zinc-400" />,
    })),
  ];

  const statusFilterOptions: SelectOption[] = [
    { value: "all", label: tr("All statuses", "Tutti gli stati") },
    ...statuses.map((st) => ({
      value: st.key,
      label: st.label,
      icon: <StatusIcon status={st.key} />,
    })),
  ];

  const priorityOptions: SelectOption[] = [
    { value: "all", label: tr("All priorities", "Tutte le priorità") },
    { value: "urgent", label: t.issues.urgent, icon: <PriorityIcon priority="urgent" /> },
    { value: "high", label: t.issues.high, icon: <PriorityIcon priority="high" /> },
    { value: "medium", label: t.issues.medium, icon: <PriorityIcon priority="medium" /> },
    { value: "low", label: t.issues.low, icon: <PriorityIcon priority="low" /> },
    { value: "none", label: t.common.priority, icon: <PriorityIcon priority="none" /> },
  ];

  const assigneeOptions: SelectOption[] = [
    { value: "all", label: tr("All members", "Tutti i membri") },
    {
      value: "unassigned",
      label: tr("Unassigned", "Non assegnate"),
      icon: <UserX className="w-3.5 h-3.5 text-zinc-400" />,
    },
    ...accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      icon: (
        <UserAvatar
          name={acc.name}
          avatarUrl={acc.avatarUrl}
          size="xs"
          className="w-3.5 h-3.5 rounded-[4px] text-[8px]"
        />
      ),
    })),
  ];

  const labelOptions: SelectOption[] = [
    { value: "all", label: tr("All labels", "Tutte le etichette"), icon: <Tag className="w-3.5 h-3.5 text-zinc-400" /> },
    ...availableLabels.map((lbl) => ({
      value: lbl,
      label: lbl,
    })),
  ];

  const issueStatusMap = useMemo(() => {
    const map = new Map<string, IssueStatus>();
    issues.forEach((i) => map.set(i.id, i.status));
    return map;
  }, [issues]);

  const commentCounts = useMemo(() => {
    const counts = new Map<string, number>();
    (issueComments || []).forEach((c) => {
      counts.set(c.issueId, (counts.get(c.issueId) || 0) + 1);
    });
    return counts;
  }, [issueComments]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspaceIssues.filter((issue) => {
      if (filterStatus !== "all" && issue.status !== filterStatus) return false;
      if (filterPriority !== "all" && issue.priority !== filterPriority) return false;
      if (filterProject !== "all" && issue.projectId !== filterProject) return false;
      if (filterAssignee === "unassigned" && issue.assigneeId) return false;
      if (
        filterAssignee !== "all" &&
        filterAssignee !== "unassigned" &&
        issue.assigneeId !== filterAssignee
      ) {
        return false;
      }
      if (filterLabel !== "all" && !(issue.labels || []).includes(filterLabel)) {
        return false;
      }
      if (q) {
        const inTitle = issue.title.toLowerCase().includes(q);
        const inIdentifier = (issue.identifier || "").toLowerCase().includes(q);
        const inLabels = (issue.labels || []).some((l) => l.toLowerCase().includes(q));
        if (!inTitle && !inIdentifier && !inLabels) return false;
      }
      return true;
    });
  }, [
    workspaceIssues,
    filterStatus,
    filterPriority,
    filterProject,
    filterAssignee,
    filterLabel,
    searchQuery,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    filterStatus !== "all" ||
    filterPriority !== "all" ||
    filterProject !== "all" ||
    filterAssignee !== "all" ||
    filterLabel !== "all";

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allFilteredSelected =
    filteredIssues.length > 0 && filteredIssues.every((i) => selectedSet.has(i.id));

  const resetFilters = () => {
    setSearchQuery("");
    setFilterStatus("all");
    setFilterPriority("all");
    setFilterProject("all");
    setFilterAssignee("all");
    setFilterLabel("all");
    setActiveSavedListId(null);
  };

  const applySavedList = (listId: string) => {
    if (activeSavedListId === listId) {
      resetFilters();
      return;
    }
    const list = workspaceSavedLists.find((l) => l.id === listId);
    if (!list) return;
    setActiveSavedListId(list.id);
    setSearchQuery("");
    setFilterStatus(list.filters?.status?.[0] || "all");
    setFilterPriority(list.filters?.priority?.[0] || "all");
    setFilterProject(list.filters?.projectId?.[0] || "all");
    setFilterAssignee(list.filters?.assigneeId?.[0] || "all");
    setFilterLabel(list.filters?.labels?.[0] || "all");
  };

  const handleSaveView = () => {
    const cleanName = saveViewName.trim();
    if (!cleanName || !currentWorkspaceId) return;
    const created = createIssueList({
      name: cleanName,
      workspaceId: currentWorkspaceId,
      filters: {
        ...(filterStatus !== "all" ? { status: [filterStatus as IssueStatus] } : {}),
        ...(filterPriority !== "all" ? { priority: [filterPriority as IssuePriority] } : {}),
        ...(filterProject !== "all" ? { projectId: [filterProject] } : {}),
        ...(filterAssignee !== "all" && filterAssignee !== "unassigned"
          ? { assigneeId: [filterAssignee] }
          : {}),
        ...(filterLabel !== "all" ? { labels: [filterLabel] } : {}),
      },
    });
    setActiveSavedListId(created.id);
    setSaveViewName("");
    setShowSaveViewForm(false);
    addToast({
      title: tf('View "{{name}}" saved', 'Vista "{{name}}" salvata', { name: cleanName }),
      type: "success",
    });
  };

  const toggleSelectIssue = (issueId: string) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) =>
      prev.includes(issueId) ? prev.filter((id) => id !== issueId) : [...prev, issueId]
    );
  };

  const toggleSelectGroup = (groupIds: string[]) => {
    setConfirmBulkDelete(false);
    const allInGroup = groupIds.every((id) => selectedSet.has(id));
    if (allInGroup) {
      const removeSet = new Set(groupIds);
      setSelectedIds((prev) => prev.filter((id) => !removeSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...groupIds])));
    }
  };

  const toggleSelectAllFiltered = () => {
    setConfirmBulkDelete(false);
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredIssues.map((i) => i.id));
    }
  };

  const handleBulkStatus = (statusValue: string) => {
    if (statusValue === "pick" || selectedIds.length === 0) return;
    bulkUpdateIssues(selectedIds, { status: statusValue as IssueStatus });
    addToast({
      title: tf("{{count}} issues updated", "{{count}} issue aggiornate", {
        count: selectedIds.length,
      }),
      type: "success",
    });
  };

  const handleBulkPriority = (priorityValue: string) => {
    if (priorityValue === "pick" || selectedIds.length === 0) return;
    bulkUpdateIssues(selectedIds, { priority: priorityValue as IssuePriority });
    addToast({
      title: tf("{{count}} issues updated", "{{count}} issue aggiornate", {
        count: selectedIds.length,
      }),
      type: "success",
    });
  };

  const handleBulkAssignee = (assigneeVal: string) => {
    if (assigneeVal === "pick" || selectedIds.length === 0) return;
    if (assigneeVal === "unassigned") {
      bulkUpdateIssues(selectedIds, { assigneeId: null, assignee: null });
    } else {
      const acc = accounts.find((a) => a.id === assigneeVal);
      bulkUpdateIssues(selectedIds, {
        assigneeId: assigneeVal,
        assignee: acc
          ? {
              id: acc.id,
              name: acc.name,
              email: acc.email,
              username: acc.username,
              avatarUrl: acc.avatarUrl || undefined,
            }
          : null,
      });
    }
    addToast({ title: tr("Assignee updated", "Assegnatario aggiornato"), type: "success" });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    if (!confirmBulkDelete) {
      setConfirmBulkDelete(true);
      return;
    }
    const count = selectedIds.length;
    bulkDeleteIssues(selectedIds);
    setSelectedIds([]);
    setConfirmBulkDelete(false);
    addToast({
      title: tf("{{count}} issues deleted", "{{count}} issue eliminate", { count }),
      type: "info",
    });
  };

  const handleMoveStatus = (issueId: string, newStatus: IssueStatus) => {
    updateIssue(issueId, { status: newStatus });
  };

  const getUnresolvedBlockersCount = (blockedByIds?: string[]) => {
    if (!blockedByIds || blockedByIds.length === 0) return 0;
    return blockedByIds.filter((id) => {
      const st = issueStatusMap.get(id);
      return st !== undefined && st !== "done" && st !== "canceled";
    }).length;
  };

  const resolveIssueAssignee = (assigneeId?: string | null, fallbackName?: string) => {
    const acc = assigneeId ? accounts.find((a) => a.id === assigneeId) : undefined;
    if (!acc && !fallbackName) return null;
    return {
      name: acc?.name || fallbackName || tr("User", "Utente"),
      avatarUrl: acc?.avatarUrl,
    };
  };

  const bulkStatusOptions: SelectOption[] = [
    { value: "pick", label: tr("Status...", "Stato...") },
    ...statuses.map((st) => ({
      value: st.key,
      label: st.label,
      icon: <StatusIcon status={st.key} />,
    })),
  ];

  const bulkPriorityOptions: SelectOption[] = [
    { value: "pick", label: tr("Priority...", "Priorità...") },
    { value: "urgent", label: t.issues.urgent, icon: <PriorityIcon priority="urgent" /> },
    { value: "high", label: t.issues.high, icon: <PriorityIcon priority="high" /> },
    { value: "medium", label: t.issues.medium, icon: <PriorityIcon priority="medium" /> },
    { value: "low", label: t.issues.low, icon: <PriorityIcon priority="low" /> },
    { value: "none", label: tr("None", "Nessuna"), icon: <PriorityIcon priority="none" /> },
  ];

  const bulkAssigneeOptions: SelectOption[] = [
    { value: "pick", label: tr("Assign...", "Assegna...") },
    { value: "unassigned", label: t.issueDrawer.unassigned, icon: <UserX className="w-3.5 h-3.5 text-zinc-400" /> },
    ...accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      icon: (
        <UserAvatar
          name={acc.name}
          avatarUrl={acc.avatarUrl}
          size="xs"
          className="w-3.5 h-3.5 rounded-[4px] text-[8px]"
        />
      ),
    })),
  ];

  const visibleStatuses =
    filterStatus === "all"
      ? statuses
      : statuses.filter((st) => st.key === filterStatus);

  return (
    <div className="flex-1 flex flex-col h-full bg-[#09090b] select-none text-ink pb-24">
      {/* Header filter bar */}
      <div className="w-full px-4 sm:px-6 md:px-10 lg:px-12 py-3 border-b border-white/5 flex flex-col gap-3 text-xs text-zinc-400 shrink-0 bg-[#09090b]">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* List / Board Switcher */}
            <div className="flex items-center gap-1 bg-zinc-900/80 p-0.5 rounded-lg border border-white/5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors font-medium cursor-pointer",
                  viewMode === "list"
                    ? "bg-zinc-800 text-white shadow-sm border border-white/10"
                    : "text-zinc-400 hover:text-white"
                )}
                title={tr("List view", "Vista lista")}
              >
                <List className="w-3.5 h-3.5" />
                <span>{tr("List", "Lista")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("board")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors font-medium cursor-pointer",
                  viewMode === "board"
                    ? "bg-zinc-800 text-white shadow-sm border border-white/10"
                    : "text-zinc-400 hover:text-white"
                )}
                title={tr("Board view", "Vista bacheca")}
              >
                <Kanban className="w-3.5 h-3.5" />
                <span>{tr("Board", "Bacheca")}</span>
              </button>
            </div>

            <div className="hidden sm:block h-4 w-px bg-white/5" />

            {/* Search Input */}
            <div className="relative min-w-[190px] sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveSavedListId(null);
                }}
                placeholder={tr("Search title, ID, label...", "Cerca titolo, ID, tag...")}
                className="h-8 w-full bg-zinc-900/80 border border-white/10 focus:border-white/25 rounded-lg pl-8 pr-7 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
                  aria-label={tr("Clear search", "Svuota ricerca")}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <LinearSelect
              options={projectOptions}
              value={filterProject}
              onChange={(val) => {
                setFilterProject(val);
                setActiveSavedListId(null);
              }}
              size="sm"
            />

            <LinearSelect
              options={statusFilterOptions}
              value={filterStatus}
              onChange={(val) => {
                setFilterStatus(val);
                setActiveSavedListId(null);
              }}
              size="sm"
            />

            <LinearSelect
              options={priorityOptions}
              value={filterPriority}
              onChange={(val) => {
                setFilterPriority(val);
                setActiveSavedListId(null);
              }}
              size="sm"
            />

            <LinearSelect
              options={assigneeOptions}
              value={filterAssignee}
              onChange={(val) => {
                setFilterAssignee(val);
                setActiveSavedListId(null);
              }}
              size="sm"
            />

            {availableLabels.length > 0 && (
              <LinearSelect
                options={labelOptions}
                value={filterLabel}
                onChange={(val) => {
                  setFilterLabel(val);
                  setActiveSavedListId(null);
                }}
                size="sm"
              />
            )}

            {hasActiveFilters && (
              <>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-8 px-2.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-white/25 text-zinc-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{tr("Reset", "Reimposta")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSaveViewForm((v) => !v)}
                  className="h-8 px-2.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-white/25 text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{tr("Save view", "Salva vista")}</span>
                </button>
              </>
            )}
          </div>

          <div className="flex w-full xl:w-auto items-center justify-between xl:justify-end gap-2 shrink-0">
            {viewMode === "list" && filteredIssues.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="h-8 px-2.5 rounded-lg bg-zinc-900/70 border border-white/10 hover:border-white/20 text-zinc-300 hover:text-white text-xs transition-colors cursor-pointer"
              >
                {allFilteredSelected
                  ? tr("Deselect all", "Deseleziona tutto")
                  : tf("Select all ({{count}})", "Seleziona tutto ({{count}})", {
                      count: filteredIssues.length,
                    })}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveModal("new_issue")}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-zinc-200 text-zinc-950 squircle-control text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{t.issues.newIssue}</span>
              <span className="kbd-shortcut bg-zinc-200 border-zinc-300 text-zinc-950 text-[9px] ml-1">
                C
              </span>
            </button>
          </div>
        </div>

        {/* Save view inline prompt */}
        {showSaveViewForm && (
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={saveViewName}
              onChange={(e) => setSaveViewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveView();
                }
                if (e.key === "Escape") {
                  setShowSaveViewForm(false);
                  setSaveViewName("");
                }
              }}
              placeholder={tr("Filtered view name...", "Nome della vista filtrata...")}
              autoFocus
              className="h-8 w-64 px-3 rounded-lg bg-zinc-900 border border-white/15 text-xs text-white focus:outline-none focus:border-white/30"
            />
            <button
              type="button"
              onClick={handleSaveView}
              disabled={!saveViewName.trim()}
              className="h-8 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              {tr("Save list", "Salva lista")}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSaveViewForm(false);
                setSaveViewName("");
              }}
              className="h-8 px-2.5 rounded-lg text-zinc-400 hover:text-white text-xs cursor-pointer"
            >
              {t.common.cancel}
            </button>
          </div>
        )}

        {/* Saved views quick pills */}
        {workspaceSavedLists.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] text-zinc-500 shrink-0 mr-1">{tr("Views:", "Viste:")}</span>
            {workspaceSavedLists.map((list) => {
              const isActive = activeSavedListId === list.id;
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => applySavedList(list.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer shrink-0",
                    isActive
                      ? "bg-white text-zinc-950 border-white"
                      : "bg-zinc-900/80 text-zinc-300 border-white/10 hover:border-white/25 hover:text-white"
                  )}
                >
                  {list.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Content: List or Board */}
      {viewMode === "list" ? (
        <div className="flex-1 w-full px-4 sm:px-6 md:px-10 lg:px-12 py-6">
          <div className="flex flex-col gap-6">
            {visibleStatuses.map((st) => {
              const groupIssues = filteredIssues.filter((i) => i.status === st.key);
              const groupIds = groupIssues.map((i) => i.id);
              const groupAllSelected =
                groupIds.length > 0 && groupIds.every((id) => selectedSet.has(id));

              return (
                <div key={st.key} className="squircle-card flex flex-col overflow-hidden">
                  {/* Group Header */}
                  <div className="h-11 px-5 bg-[#141418] border-b border-white/[0.07] flex items-center justify-between text-xs text-zinc-400">
                    <div className="flex items-center gap-2.5">
                      {groupIssues.length > 0 && (
                        <input
                          type="checkbox"
                          checked={groupAllSelected}
                          onChange={() => toggleSelectGroup(groupIds)}
                          className="w-3.5 h-3.5 rounded border-white/20 bg-zinc-900 accent-white cursor-pointer"
                          aria-label={tf("Select all issues in {{status}}", "Seleziona tutte le issue in {{status}}", {
                            status: st.label,
                          })}
                        />
                      )}
                      <StatusIcon status={st.key} />
                      <span className="font-semibold text-white text-xs">{st.label}</span>
                      <span className="text-[10px] font-mono text-zinc-300 px-2 py-0.5 squircle-badge bg-[#1c1c22] border border-white/[0.08]">
                        {groupIssues.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveModal("new_issue")}
                      className="p-1.5 squircle-badge hover:bg-white/[0.06] hover:text-white text-zinc-400 transition-colors cursor-pointer"
                      aria-label={t.issues.newIssue}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Group Rows */}
                  {groupIssues.length === 0 ? (
                    <div className="px-6 py-4 text-xs text-zinc-500">
                      {tf("No issues in {{status}}", "Nessuna issue in stato {{status}}", {
                        status: st.label,
                      })}
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {groupIssues.map((issue) => {
                        const proj = projects.find((p) => p.id === issue.projectId);
                        const isSelected = selectedSet.has(issue.id);
                        const unresolvedBlockers = getUnresolvedBlockersCount(issue.blockedByIds);
                        const cCount = commentCounts.get(issue.id) || 0;
                        const attCount = (issue.attachments || []).length;
                        const assigneeInfo = resolveIssueAssignee(
                          issue.assigneeId,
                          issue.assignee?.name
                        );

                        return (
                          <div
                            key={issue.id}
                            onClick={() => setSelectedIssueId(issue.id)}
                            className={cn(
                              "min-h-12 py-2 min-w-0 px-4 sm:px-5 flex items-center justify-between gap-3 transition-colors text-xs group cursor-pointer",
                              isSelected ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleSelectIssue(issue.id)}
                                className="w-3.5 h-3.5 rounded border-white/20 bg-zinc-900 accent-white cursor-pointer shrink-0"
                                aria-label={tf("Select {{id}}", "Seleziona {{id}}", {
                                  id: issue.identifier,
                                })}
                              />

                              <PriorityIcon priority={issue.priority} />

                              <InternalIdBadge
                                id={issue.identifier}
                                internalId={issue.internalId || issue.id}
                                size="xs"
                              />

                              <span className="text-white font-medium truncate">
                                {issue.title}
                              </span>

                              {unresolvedBlockers > 0 && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/10 border border-red-500/25 text-red-300 text-[10px] font-medium shrink-0"
                                  title={tf(
                                    "Blocked by {{count}} open issues",
                                    "Bloccata da {{count}} issue aperte",
                                    { count: unresolvedBlockers }
                                  )}
                                >
                                  <Ban className="w-2.5 h-2.5" />
                                  <span>{tr("Blocked", "Bloccata")}</span>
                                </span>
                              )}

                              {issue.labels && issue.labels.length > 0 && (
                                <div className="hidden md:flex items-center gap-1 shrink-0">
                                  {issue.labels.slice(0, 2).map((lbl, idx) => (
                                    <span
                                      key={idx}
                                      className="px-2 py-0.5 rounded-full text-[10px] bg-zinc-800 text-zinc-400 border border-white/5"
                                    >
                                      {lbl}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Right attributes */}
                            <div className="flex items-center gap-3 shrink-0 text-xs text-zinc-400">
                              {issue.prUrl && (
                                <span
                                  className="hidden sm:inline-flex items-center text-zinc-400"
                                  title={tr("Linked PR", "PR collegata")}
                                >
                                  <GitPullRequest className="w-3.5 h-3.5" />
                                </span>
                              )}

                              {attCount > 0 && (
                                <span
                                  className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-zinc-500"
                                  title={tf("{{count}} attachments", "{{count}} allegati", {
                                    count: attCount,
                                  })}
                                >
                                  <Paperclip className="w-3 h-3" />
                                  <span>{attCount}</span>
                                </span>
                              )}

                              {cCount > 0 && (
                                <span
                                  className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-zinc-500"
                                  title={tf("{{count}} comments", "{{count}} commenti", {
                                    count: cCount,
                                  })}
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>{cCount}</span>
                                </span>
                              )}

                              {proj && (
                                <span className="hidden lg:flex items-center gap-1 text-[11px] text-zinc-500">
                                  <Box className="w-3 h-3 text-zinc-400" />
                                  <span className="truncate max-w-[120px]">{proj.name}</span>
                                </span>
                              )}

                              {assigneeInfo ? (
                                <UserAvatar
                                  name={assigneeInfo.name}
                                  avatarUrl={assigneeInfo.avatarUrl}
                                  size="xs"
                                  className="w-6 h-6 rounded-[7px] text-[10px]"
                                />
                              ) : (
                                <div
                                  className="w-6 h-6 rounded-[7px] bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-600"
                                  title={t.issueDrawer.unassigned}
                                >
                                  <UserX className="w-3 h-3" />
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const nextStatus =
                                    st.key === "backlog"
                                      ? "todo"
                                      : st.key === "todo"
                                      ? "in_progress"
                                      : st.key === "in_progress"
                                      ? "done"
                                      : "todo";
                                  handleMoveStatus(issue.id, nextStatus);
                                }}
                                className="p-1 hover:text-white text-zinc-500 cursor-pointer transition-colors"
                                title={tr("Advance status", "Avanza stato")}
                              >
                                <StatusIcon status={issue.status} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Board / Kanban View with Interactive Drag & Drop */
        <div className="flex-1 w-full px-6 md:px-10 lg:px-12 py-6 overflow-x-auto flex gap-5 bg-[#09090b]">
          {visibleStatuses.map((st) => {
            const colIssues = filteredIssues.filter((i) => i.status === st.key);
            const isDragOver = dragOverCol === st.key;

            return (
              <div
                key={st.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverCol !== st.key) setDragOverCol(st.key);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverCol(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const issueId = e.dataTransfer.getData("text/plain") || draggedIssueId;
                  if (issueId) {
                    moveIssueToStatus(issueId, st.key);
                  }
                  setDragOverCol(null);
                  setDraggedIssueId(null);
                }}
                className={cn(
                  "w-80 flex flex-col bg-zinc-900/40 border rounded-[16px] overflow-hidden shrink-0 max-h-full shadow-xl transition-colors duration-200",
                  isDragOver
                    ? "border-primary ring-2 ring-primary/40 bg-zinc-900/80"
                    : "border-white/5"
                )}
              >
                {/* Column Header */}
                <div className="h-11 px-4 border-b border-white/5 flex items-center justify-between text-xs text-zinc-400 bg-zinc-900/80">
                  <div className="flex items-center gap-2">
                    <StatusIcon status={st.key} />
                    <span className="font-bold text-white text-xs">{st.label}</span>
                    <span className="text-[10px] font-mono text-zinc-400 px-2 py-0.5 rounded bg-zinc-800">
                      {colIssues.length}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveModal("new_issue")}
                    className="p-1 hover:text-white text-zinc-500 rounded hover:bg-zinc-800 transition-colors cursor-pointer"
                    aria-label={t.issues.newIssue}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Column Cards List */}
                <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 min-h-[140px]">
                  {colIssues.map((issue) => {
                    const proj = projects.find((p) => p.id === issue.projectId);
                    const isBeingDragged = draggedIssueId === issue.id;
                    const unresolvedBlockers = getUnresolvedBlockersCount(issue.blockedByIds);
                    const cCount = commentCounts.get(issue.id) || 0;
                    const assigneeInfo = resolveIssueAssignee(
                      issue.assigneeId,
                      issue.assignee?.name
                    );

                    return (
                      <div
                        key={issue.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", issue.id);
                          e.dataTransfer.effectAllowed = "move";
                          setDraggedIssueId(issue.id);
                        }}
                        onDragEnd={() => {
                          setDraggedIssueId(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => setSelectedIssueId(issue.id)}
                        className={cn(
                          "p-4 rounded-[14px] bg-zinc-900/80 hover:bg-zinc-850 border border-white/5 hover:border-white/15 transition-[border-color,background-color,opacity] shadow-md flex flex-col gap-2.5 group cursor-grab active:cursor-grabbing",
                          isBeingDragged && "opacity-40 border-dashed border-primary"
                        )}
                      >
                        <div className="flex items-center justify-between text-[11px] text-zinc-500">
                          <InternalIdBadge
                            id={issue.identifier}
                            internalId={issue.internalId || issue.id}
                            size="xs"
                          />
                          <div className="flex items-center gap-1.5">
                            {unresolvedBlockers > 0 && (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/10 border border-red-500/25 text-red-300 text-[9px]"
                                title={tf(
                                  "Blocked by {{count}} open issues",
                                  "Bloccata da {{count}} issue aperte",
                                  { count: unresolvedBlockers }
                                )}
                              >
                                <Ban className="w-2.5 h-2.5" />
                                <span>{tr("Blocked", "Bloccata")}</span>
                              </span>
                            )}
                            <PriorityIcon priority={issue.priority} />
                          </div>
                        </div>

                        <span className="text-xs font-semibold text-white leading-snug">
                          {issue.title}
                        </span>

                        {proj && (
                          <div className="flex items-center gap-1 text-[10px] text-zinc-500">
                            <Box className="w-3 h-3 text-zinc-400" />
                            <span className="truncate">{proj.name}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            {issue.labels && issue.labels.length > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] bg-zinc-800 text-zinc-400 border border-white/5 truncate max-w-[100px]">
                                {issue.labels[0]}
                              </span>
                            )}
                            {cCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-500">
                                <MessageSquare className="w-3 h-3" />
                                <span>{cCount}</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {st.key !== "done" && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveIssueToStatus(issue.id, "done");
                                }}
                                className="text-[10px] text-zinc-500 hover:text-emerald-400 cursor-pointer transition-colors"
                                title={tr("Mark as done", "Segna come completato")}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {assigneeInfo ? (
                              <UserAvatar
                                name={assigneeInfo.name}
                                avatarUrl={assigneeInfo.avatarUrl}
                                size="xs"
                                className="w-6 h-6 rounded-[7px] text-[10px]"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-[7px] bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-600">
                                <UserX className="w-3 h-3" />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {colIssues.length === 0 && (
                    <div
                      className={cn(
                        "flex-1 border border-dashed rounded-[14px] p-6 text-center text-xs flex flex-col items-center justify-center gap-1.5 transition-colors",
                        isDragOver
                          ? "border-white/40 bg-white/5 text-white font-semibold"
                          : "border-white/10 text-zinc-500"
                      )}
                    >
                      <span>{tr("Drop an issue here", "Trascina una task qui")}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-2rem)] px-3.5 py-2.5 rounded-xl bg-[#101014] border border-white/15 shadow-2xl flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-2 pr-2 border-r border-white/10">
            <span className="px-2 py-0.5 rounded bg-white text-zinc-950 font-mono font-bold text-[11px]">
              {selectedIds.length}
            </span>
            <span className="text-zinc-200 font-medium">{tr("selected", "selezionate")}</span>
          </div>

          <LinearSelect
            options={bulkStatusOptions}
            value="pick"
            onChange={handleBulkStatus}
            size="sm"
          />

          <LinearSelect
            options={bulkPriorityOptions}
            value="pick"
            onChange={handleBulkPriority}
            size="sm"
          />

          <LinearSelect
            options={bulkAssigneeOptions}
            value="pick"
            onChange={handleBulkAssignee}
            size="sm"
          />

          <button
            type="button"
            onClick={handleBulkDelete}
            className={cn(
              "h-7 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer",
              confirmBulkDelete
                ? "bg-red-500/20 border-red-500/50 text-red-200"
                : "bg-zinc-900 border-white/10 hover:border-red-500/40 text-zinc-300 hover:text-red-300"
            )}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {confirmBulkDelete
                ? tr("Confirm delete", "Conferma eliminazione")
                : t.common.delete}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedIds([]);
              setConfirmBulkDelete(false);
            }}
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title={tr("Clear selection", "Deseleziona")}
            aria-label={tr("Deselect all", "Deseleziona tutto")}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
