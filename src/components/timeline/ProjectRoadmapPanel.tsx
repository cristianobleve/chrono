"use client";

import React, { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Check,
  Clock,
  ExternalLink,
  Milestone as MilestoneIcon,
  Layers,
  Ban,
} from "lucide-react";
import { useLinearStore } from "@/store/useLinearStore";
import { Milestone, Project } from "@/types";
import { ProjectIconBadge } from "@/components/ui/ProjectIconBadge";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
import { cn, sortMilestones } from "@/lib/utils";
import { getLocalizedProjectStatusMeta, useTranslation } from "@/i18n";

export interface ProjectRoadmapPanelProps {
  initialProjectFilter?: string;
}

type HorizonMonths = 3 | 6 | 12;

interface DateSpan {
  start: Date;
  end: Date;
  isEstimated: boolean;
}

function toDayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseIsoDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return toDayStart(parsed);
}

function formatInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function resolveProjectSpan(project: Project, milestones: Milestone[]): DateSpan {
  const explicitStart = parseIsoDate(project.startDate);
  const explicitEnd = parseIsoDate(project.targetDate);

  const milestoneDates = milestones
    .map((m) => parseIsoDate(m.targetDate))
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => a.getTime() - b.getTime());

  const fallbackCreated = parseIsoDate(project.createdAt) || toDayStart(new Date());
  const start = explicitStart || fallbackCreated;

  let end = explicitEnd;
  if (!end) {
    const lastMilestone = milestoneDates[milestoneDates.length - 1];
    if (lastMilestone && lastMilestone.getTime() > start.getTime()) {
      end = lastMilestone;
    } else {
      end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 30);
    }
  }

  if (end.getTime() < start.getTime()) {
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  }

  return {
    start,
    end,
    isEstimated: !explicitStart || !explicitEnd,
  };
}

function getStatusPillClass(status: Project["status"]): string {
  switch (status) {
    case "Completed":
      return "bg-emerald-500/10 border-emerald-500/25 text-emerald-300";
    case "In Progress":
      return "bg-white/10 border-white/20 text-white";
    case "Paused":
    case "Canceled":
      return "bg-zinc-900 border-white/10 text-zinc-500";
    default:
      return "bg-zinc-900 border-white/10 text-zinc-300";
  }
}

export const ProjectRoadmapPanel: React.FC<ProjectRoadmapPanelProps> = ({
  initialProjectFilter,
}) => {
  const { t, lang, isIt, tr, tf, formatDate } = useTranslation();
  const projectStatusMeta = useMemo(() => getLocalizedProjectStatusMeta(lang), [lang]);
  const {
    projects,
    issues,
    accounts,
    currentWorkspaceId,
    updateProject,
    addToast,
  } = useLinearStore();

  const [horizonMonths, setHorizonMonths] = useState<HorizonMonths>(6);
  const [windowOffsetMonths, setWindowOffsetMonths] = useState<number>(-1);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [highlightedProjectId, setHighlightedProjectId] = useState<string>(
    initialProjectFilter || "all"
  );
  const [editingDatesProjectId, setEditingDatesProjectId] = useState<string | null>(null);
  const [selectedMilestoneKey, setSelectedMilestoneKey] = useState<string | null>(null);

  useEffect(() => {
    if (initialProjectFilter) {
      setHighlightedProjectId(initialProjectFilter);
    }
  }, [initialProjectFilter]);

  const workspaceProjects = useMemo(() => {
    return projects.filter(
      (p) => !currentWorkspaceId || p.workspaceId === currentWorkspaceId
    );
  }, [projects, currentWorkspaceId]);

  const statusOptions: SelectOption[] = [
    { value: "all", label: tr("All statuses", "Tutti gli stati"), icon: <Layers className="w-3.5 h-3.5 text-zinc-400" /> },
    { value: "In Progress", label: t.projects.inProgress },
    { value: "Planned", label: t.projects.planned },
    { value: "Backlog", label: t.projects.backlog },
    { value: "Completed", label: t.projects.completed },
    { value: "Paused", label: t.projects.paused },
    { value: "Canceled", label: t.projects.canceled },
  ];

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspaceProjects.filter((p) => {
      if (highlightedProjectId !== "all" && p.id !== highlightedProjectId) {
        return false;
      }
      if (statusFilter !== "all" && p.status !== statusFilter) {
        return false;
      }
      if (q) {
        const inName = p.name.toLowerCase().includes(q);
        const inId = (p.identifier || "").toLowerCase().includes(q);
        const inSummary = (p.summary || "").toLowerCase().includes(q);
        if (!inName && !inId && !inSummary) return false;
      }
      return true;
    });
  }, [workspaceProjects, highlightedProjectId, statusFilter, searchQuery]);

  const { windowStart, windowEnd, months } = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + windowOffsetMonths, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + horizonMonths, 0, 23, 59, 59);
    const cols: { key: string; label: string; yearLabel: string; startMs: number; endMs: number }[] = [];

    for (let i = 0; i < horizonMonths; i += 1) {
      const mStart = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const mEnd = new Date(start.getFullYear(), start.getMonth() + i + 1, 0, 23, 59, 59);
      const monthName = mStart.toLocaleDateString(isIt ? "it-IT" : "en-US", { month: "short" });
      cols.push({
        key: `${mStart.getFullYear()}-${mStart.getMonth()}`,
        label: monthName.charAt(0).toUpperCase() + monthName.slice(1),
        yearLabel: String(mStart.getFullYear()),
        startMs: mStart.getTime(),
        endMs: mEnd.getTime(),
      });
    }

    return { windowStart: start, windowEnd: end, months: cols };
  }, [horizonMonths, windowOffsetMonths, isIt]);

  const totalSpanMs = Math.max(1, windowEnd.getTime() - windowStart.getTime());
  const todayMs = toDayStart(new Date()).getTime();
  const todayPct = ((todayMs - windowStart.getTime()) / totalSpanMs) * 100;
  const showTodayMarker = todayPct >= 0 && todayPct <= 100;

  const summaryStats = useMemo(() => {
    const total = filteredProjects.length;
    const active = filteredProjects.filter((p) => p.status === "In Progress").length;
    const completed = filteredProjects.filter((p) => p.status === "Completed").length;
    const overdue = filteredProjects.filter((p) => {
      if (p.status === "Completed" || p.status === "Canceled") return false;
      const target = parseIsoDate(p.targetDate);
      return Boolean(target && target.getTime() < todayMs);
    }).length;
    return { total, active, completed, overdue };
  }, [filteredProjects, todayMs]);

  const toggleMilestoneCompletion = (project: Project, milestoneId: string) => {
    const updated = (project.milestones || []).map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    updateProject(project.id, { milestones: updated });
    addToast({ title: tr("Milestone updated", "Milestone aggiornata"), type: "success" });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Roadmap Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-zinc-400">
              {tr("Projects in view", "Progetti in vista")}
            </span>
            <span className="text-xl font-bold text-white font-mono">{summaryStats.total}</span>
          </div>
          <Layers className="w-4 h-4 text-zinc-500" />
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-zinc-400">{t.projects.inProgress}</span>
            <span className="text-xl font-bold text-white font-mono">{summaryStats.active}</span>
          </div>
          <Clock className="w-4 h-4 text-zinc-500" />
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-zinc-400">{t.projects.completed}</span>
            <span className="text-xl font-bold text-white font-mono">{summaryStats.completed}</span>
          </div>
          <Check className="w-4 h-4 text-emerald-400" />
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-zinc-400">
              {tr("Overdue", "Oltre scadenza")}
            </span>
            <span
              className={cn(
                "text-xl font-bold font-mono",
                summaryStats.overdue > 0 ? "text-red-300" : "text-white"
              )}
            >
              {summaryStats.overdue}
            </span>
          </div>
          <Ban
            className={cn(
              "w-4 h-4",
              summaryStats.overdue > 0 ? "text-red-400" : "text-zinc-500"
            )}
          />
        </div>
      </div>

      {/* Controls Bar */}
      <div className="p-3 rounded-xl bg-zinc-900/40 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr("Filter projects in roadmap...", "Filtra progetti nella roadmap...")}
              className="h-8 w-full bg-zinc-900/80 border border-white/10 focus:border-white/25 rounded-lg pl-8 pr-7 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
                aria-label={tr("Clear filter", "Svuota filtro")}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <LinearSelect
            options={statusOptions}
            value={statusFilter}
            onChange={setStatusFilter}
            size="md"
          />

          {highlightedProjectId !== "all" && (
            <button
              type="button"
              onClick={() => setHighlightedProjectId("all")}
              className="h-8 px-2.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-zinc-200 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{tr("Show all projects", "Mostra tutti i progetti")}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Horizon Pan Controls */}
          <div className="flex items-center h-8 rounded-lg bg-zinc-900/80 border border-white/10 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setWindowOffsetMonths((prev) => prev - 1)}
              className="h-full px-2 rounded-md text-zinc-400 hover:text-white transition-colors cursor-pointer"
              title={tr("Previous month", "Mese precedente")}
              aria-label={tr("Previous month", "Mese precedente")}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWindowOffsetMonths(-1)}
              className="h-full px-2.5 rounded-md text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              {t.timeline.groupToday}
            </button>
            <button
              type="button"
              onClick={() => setWindowOffsetMonths((prev) => prev + 1)}
              className="h-full px-2 rounded-md text-zinc-400 hover:text-white transition-colors cursor-pointer"
              title={tr("Next month", "Mese successivo")}
              aria-label={tr("Next month", "Mese successivo")}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Horizon Zoom */}
          <div className="flex items-center h-8 rounded-lg bg-zinc-900/80 border border-white/10 p-0.5 text-xs">
            {([
              { value: 3 as HorizonMonths, label: tr("Quarter", "Trimestre") },
              { value: 6 as HorizonMonths, label: tr("6 Months", "Semestre") },
              { value: 12 as HorizonMonths, label: tr("Year", "Anno") },
            ]).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setHorizonMonths(opt.value)}
                className={cn(
                  "h-full px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer",
                  horizonMonths === opt.value
                    ? "bg-zinc-800 text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="p-14 rounded-xl bg-zinc-900/40 border border-white/10 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-400">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-white">
              {tr("No projects in roadmap", "Nessun progetto nella roadmap")}
            </h3>
            <p className="text-xs text-zinc-400 max-w-sm">
              {tr(
                "Adjust your current filters or create a new project to display dates and milestones.",
                "Modifica i filtri attuali oppure crea un nuovo progetto per visualizzare date e milestone."
              )}
            </p>
          </div>
          <Link
            href="/projects"
            className="mt-1 px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
          >
            {tr("Go to projects", "Vai ai progetti")}
          </Link>
        </div>
      ) : (
        /* Horizontal Gantt Matrix */
        <div className="rounded-xl border border-white/10 bg-zinc-900/30 overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[820px] flex flex-col">
              {/* Time Scale Header Row */}
              <div className="flex border-b border-white/10 bg-[#101014]">
                <div className="w-72 shrink-0 px-4 py-3 border-r border-white/10 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <span>{tr("Project", "Progetto")}</span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {tr("Progress", "Avanzamento")}
                  </span>
                </div>

                <div
                  className="flex-1 grid relative"
                  style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}
                >
                  {months.map((m, idx) => (
                    <div
                      key={m.key}
                      className={cn(
                        "px-3 py-2.5 border-r last:border-r-0 border-white/[0.06] flex items-baseline justify-between",
                        idx % 2 === 1 && "bg-white/[0.015]"
                      )}
                    >
                      <span className="text-xs font-semibold text-zinc-200">{m.label}</span>
                      <span className="text-[10px] font-mono text-zinc-500">{m.yearLabel}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Project Rows */}
              <div className="divide-y divide-white/[0.06] relative">
                {filteredProjects.map((proj) => {
                  const sortedMilestones = sortMilestones(proj.milestones || []);
                  const span = resolveProjectSpan(proj, sortedMilestones);
                  const projIssues = issues.filter((i) => i.projectId === proj.id);
                  const doneCount = projIssues.filter((i) => i.status === "done").length;
                  const progressPct =
                    projIssues.length > 0
                      ? Math.round((doneCount / projIssues.length) * 100)
                      : proj.status === "Completed"
                      ? 100
                      : 0;

                  const barStartMs = span.start.getTime();
                  const barEndMs = span.end.getTime();
                  const clampedStartMs = Math.max(barStartMs, windowStart.getTime());
                  const clampedEndMs = Math.min(barEndMs, windowEnd.getTime());
                  const barVisible =
                    clampedEndMs >= windowStart.getTime() &&
                    clampedStartMs <= windowEnd.getTime();

                  const leftPct = Math.max(
                    0,
                    ((clampedStartMs - windowStart.getTime()) / totalSpanMs) * 100
                  );
                  const rawWidthPct =
                    ((Math.max(clampedEndMs, clampedStartMs) - clampedStartMs) / totalSpanMs) * 100;
                  const widthPct = barVisible
                    ? Math.min(100 - leftPct, Math.max(2.5, rawWidthPct))
                    : 0;

                  const isOverdue =
                    proj.status !== "Completed" &&
                    proj.status !== "Canceled" &&
                    span.end.getTime() < todayMs &&
                    Boolean(proj.targetDate);

                  const leadAcc = proj.leadId
                    ? accounts.find((a) => a.id === proj.leadId)
                    : undefined;
                  const leadName = proj.lead?.name || leadAcc?.name;
                  const leadAvatar = proj.lead?.avatarUrl || leadAcc?.avatarUrl;
                  const isEditingDates = editingDatesProjectId === proj.id;

                  return (
                    <div key={proj.id} className="flex flex-col">
                      <div className="flex min-h-[72px] hover:bg-white/[0.02] transition-colors">
                        {/* Pinned Project Column */}
                        <div className="w-72 shrink-0 px-4 py-3 border-r border-white/10 flex flex-col justify-center gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              href={`/project/${proj.slug}`}
                              className="flex items-center gap-2 min-w-0 group"
                            >
                              <ProjectIconBadge
                                project={proj}
                                size="xs"
                                className="w-5 h-5 rounded-[5px] shrink-0"
                              />
                              <span className="text-xs font-semibold text-white group-hover:underline truncate">
                                {proj.name}
                              </span>
                            </Link>
                            <span className="text-[11px] font-mono text-zinc-300 shrink-0">
                              {progressPct}%
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={cn(
                                  "px-1.5 py-0.5 rounded border text-[10px] font-medium shrink-0",
                                  getStatusPillClass(proj.status)
                                )}
                              >
                                {projectStatusMeta[proj.status]?.label || proj.status}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingDatesProjectId(isEditingDates ? null : proj.id)
                                }
                                className="text-zinc-500 hover:text-white font-mono truncate cursor-pointer transition-colors"
                                title={tr("Edit start and target dates", "Modifica date inizio e target")}
                              >
                                {formatDate(span.start, {
                                  day: "2-digit",
                                  month: "short",
                                })}{" "}
                                -{" "}
                                {formatDate(span.end, {
                                  day: "2-digit",
                                  month: "short",
                                })}
                              </button>
                            </div>

                            {leadName && (
                              <UserAvatar
                                name={leadName}
                                avatarUrl={leadAvatar}
                                size="xs"
                                className="w-4 h-4 rounded-[4px] text-[8px] shrink-0"
                              />
                            )}
                          </div>
                        </div>

                        {/* Timeline Bar Canvas */}
                        <div className="flex-1 relative flex items-center">
                          {/* Month column vertical hairlines */}
                          <div
                            className="absolute inset-0 grid pointer-events-none"
                            style={{
                              gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))`,
                            }}
                          >
                            {months.map((m, idx) => (
                              <div
                                key={m.key}
                                className={cn(
                                  "h-full border-r last:border-r-0 border-white/[0.05]",
                                  idx % 2 === 1 && "bg-white/[0.015]"
                                )}
                              />
                            ))}
                          </div>

                          {/* Today Vertical Hairline */}
                          {showTodayMarker && (
                            <div
                              className="absolute top-0 bottom-0 w-px bg-white/35 pointer-events-none z-10"
                              style={{ left: `${todayPct}%` }}
                            />
                          )}

                          {/* Project Span Bar */}
                          {barVisible ? (
                            <div
                              className={cn(
                                "absolute h-8 rounded-lg border flex items-center overflow-hidden z-10 group transition-colors",
                                isOverdue
                                  ? "bg-red-950/30 border-red-500/40"
                                  : span.isEstimated
                                  ? "bg-zinc-900/70 border-dashed border-white/20"
                                  : "bg-zinc-900 border-white/20"
                              )}
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                              }}
                              title={tf("{{name}} ({{pct}}% completed)", "{{name}} ({{pct}}% completato)", {
                                name: proj.name,
                                pct: progressPct,
                              })}
                            >
                              {/* Completion Fill */}
                              <div
                                className={cn(
                                  "h-full transition-[width] duration-300",
                                  proj.status === "Completed"
                                    ? "bg-emerald-500/25"
                                    : isOverdue
                                    ? "bg-red-500/20"
                                    : "bg-white/15"
                                )}
                                style={{ width: `${progressPct}%` }}
                              />

                              <Link
                                href={`/project/${proj.slug}`}
                                className="absolute inset-0 px-2.5 pb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-white truncate"
                              >
                                <span className="truncate">{proj.name}</span>
                                <span className="text-[10px] font-mono text-zinc-300 shrink-0">
                                  {doneCount}/{projIssues.length}
                                </span>
                              </Link>
                            </div>
                          ) : (
                            <div className="px-4 text-[11px] text-zinc-600 font-mono z-10">
                              {tr("Outside visible range", "Fuori dall'intervallo visualizzato")}
                            </div>
                          )}

                          {/* Interactive Milestone Diamonds */}
                          {sortedMilestones.map((ms) => {
                            const msDate = parseIsoDate(ms.targetDate);
                            if (!msDate) return null;
                            const msPct =
                              ((msDate.getTime() - windowStart.getTime()) / totalSpanMs) * 100;
                            if (msPct < 0 || msPct > 100) return null;
                            const msKey = `${proj.id}:${ms.id}`;
                            const isSelected = selectedMilestoneKey === msKey;
                            const msOverdue = !ms.completed && msDate.getTime() < todayMs;

                            return (
                              <div
                                key={ms.id}
                                className="absolute bottom-0 translate-y-1/2 -translate-x-1/2 z-20"
                                style={{ left: `${msPct}%` }}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedMilestoneKey(isSelected ? null : msKey)
                                  }
                                  className={cn(
                                    "w-3 h-3 rotate-45 border transition-colors cursor-pointer block",
                                    ms.completed
                                      ? "bg-emerald-400 border-emerald-200"
                                      : msOverdue
                                      ? "bg-[#09090b] border-red-400"
                                      : "bg-[#09090b] border-white hover:bg-white/20"
                                  )}
                                  title={`${ms.name} - ${formatDate(msDate)}`}
                                  aria-label={`Milestone ${ms.name}`}
                                />

                                {isSelected && (
                                  <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-56 p-3 rounded-xl bg-[#101014] border border-white/15 shadow-2xl z-30 flex flex-col gap-2 text-left">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-400">
                                        <MilestoneIcon className="w-3 h-3" />
                                        <span>
                                          {formatDate(msDate, {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                          })}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedMilestoneKey(null)}
                                        className="text-zinc-500 hover:text-white cursor-pointer"
                                        aria-label={tr("Close milestone detail", "Chiudi dettaglio milestone")}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <p className="text-xs font-semibold text-white leading-snug">
                                      {ms.name}
                                    </p>
                                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                                      <button
                                        type="button"
                                        onClick={() => toggleMilestoneCompletion(proj, ms.id)}
                                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white cursor-pointer transition-colors"
                                      >
                                        {ms.completed
                                          ? tr("Reopen", "Riapri")
                                          : tr("Mark complete", "Segna completata")}
                                      </button>
                                      <Link
                                        href={`/project/${proj.slug}`}
                                        className="text-[11px] text-zinc-400 hover:text-white inline-flex items-center gap-1"
                                      >
                                        <span>{t.common.open}</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </Link>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Inline Quick Date Editor Drawer Strip */}
                      {isEditingDates && (
                        <div className="px-4 py-2.5 bg-[#101014] border-t border-white/5 flex flex-wrap items-center gap-4 text-xs">
                          <span className="text-zinc-400 font-medium">
                            {tr("Scheduled dates for", "Date pianificate per")}{" "}
                            <strong className="text-white">{proj.name}</strong>
                          </span>
                          <label className="flex items-center gap-2 text-zinc-400">
                            <span>{tr("Start", "Inizio")}</span>
                            <input
                              type="date"
                              value={proj.startDate ? proj.startDate.slice(0, 10) : formatInputDate(span.start)}
                              onChange={(e) =>
                                updateProject(proj.id, {
                                  startDate: e.target.value || null,
                                })
                              }
                              className="h-7 px-2 rounded bg-zinc-900 border border-white/15 text-xs text-white focus:outline-none focus:border-white/30"
                            />
                          </label>
                          <label className="flex items-center gap-2 text-zinc-400">
                            <span>{tr("Target", "Scadenza")}</span>
                            <input
                              type="date"
                              value={proj.targetDate ? proj.targetDate.slice(0, 10) : formatInputDate(span.end)}
                              onChange={(e) =>
                                updateProject(proj.id, {
                                  targetDate: e.target.value || null,
                                })
                              }
                              className="h-7 px-2 rounded bg-zinc-900 border border-white/15 text-xs text-white focus:outline-none focus:border-white/30"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setEditingDatesProjectId(null)}
                            className="ml-auto px-2.5 py-1 rounded bg-white text-zinc-950 text-[11px] font-semibold cursor-pointer"
                          >
                            {t.common.close}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Subtle Legend Footer */}
          <div className="px-4 py-2.5 border-t border-white/10 bg-[#101014] flex flex-wrap items-center justify-between gap-3 text-[11px] text-zinc-500">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rotate-45 bg-emerald-400 border border-emerald-200 inline-block" />
                <span>{tr("Completed milestone", "Milestone completata")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rotate-45 bg-[#09090b] border border-white inline-block" />
                <span>{tr("Planned milestone", "Milestone pianificata")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-2 rounded-sm border border-dashed border-white/30 bg-zinc-900 inline-block" />
                <span>
                  {tr(
                    "Estimated range (click dates on the left to customize)",
                    "Intervallo stimato (clicca le date a sinistra per impostarlo)"
                  )}
                </span>
              </span>
            </div>
            {showTodayMarker && (
              <span className="font-mono text-zinc-400">
                {tf("Vertical line: Today ({{date}})", "Linea verticale: Oggi ({{date}})", {
                  date: formatDate(new Date()),
                })}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
