"use client";

import React, { useMemo, useState } from "react";
import { LayoutGrid, Plus, Search, Table as TableIcon } from "lucide-react";
import type { ClientRecord, ProjectStatus } from "@/types";
import type { DemoIssue, DemoProject, DemoUser } from "./demoData";
import { ClientLogoBadge } from "./ClientSelector";
import {
  CompactDropdown,
  CompletionRing,
  PriorityGlyph,
  RwUserAvatar,
  resolveProjectCover,
  useReworkMeta,
} from "./SaaSPrimitives";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { DemoNewProjectModal } from "./DemoModals";
import type { SupabaseCoverAsset } from "@/components/projects/ProjectCoverPicker";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

interface DemoProjectsViewProps {
  projects: DemoProject[];
  issues: DemoIssue[];
  users: DemoUser[];
  clients?: ClientRecord[];
  activeOperatorId?: string;
  supabaseMedia?: SupabaseCoverAsset[];
  onOpenProject: (projectId: string) => void;
  onCreateProject: (project: DemoProject) => void;
  onRequestNewClient?: () => void;
}

export const DemoProjectsView: React.FC<DemoProjectsViewProps> = ({
  projects,
  issues,
  users,
  clients = [],
  activeOperatorId,
  supabaseMedia = [],
  onOpenProject,
  onCreateProject,
  onRequestNewClient,
}) => {
  const { tr } = useTranslation();
  const { projectStatusMeta, priorityMeta } = useReworkMeta();
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = projects.filter((p) => {
    if (filterStatus !== "all" && p.status !== filterStatus) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.identifier.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const statusFilterOptions = useMemo(
    () => [
      { value: "all", label: tr("Status: All", "Stato: Tutti") },
      { value: "In Progress", label: tr("Status: In progress", "Stato: In corso") },
      { value: "Planned", label: tr("Status: Planned", "Stato: Pianificati") },
      { value: "Completed", label: tr("Status: Completed", "Stato: Completati") },
    ],
    [tr]
  );

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto chrono-rework-scroll">
      {/* Unified Single-Row Plane/Dub Filter Bar (Zero horizontal border cut) */}
      <div className="px-5 md:px-7 pt-2 pb-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="rw-font-display text-[18px] font-semibold tracking-tight text-[#f1f3f5]">
            {tr("Projects", "Progetti")}
          </h1>
          <span className="text-[11px] font-mono tabular-nums text-[#6c727f]">
            {filtered.length}
          </span>

          <div className="hidden sm:block w-px h-4 bg-[#262932] mx-1" />

          <CompactDropdown
            options={statusFilterOptions}
            value={filterStatus}
            onChange={setFilterStatus}
            triggerClassName="h-[28px]"
          />

          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Search project...", "Cerca progetto...")}
              className="h-[28px] w-40 sm:w-48 pl-7 pr-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="p-0.5 rw-squircle-tray flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "h-[24px] px-2.5 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                viewMode === "grid"
                  ? "bg-[#262933] text-[#f1f3f5] font-medium"
                  : "text-[#6c727f] hover:text-[#f1f3f5]"
              )}
            >
              <LayoutGrid className="w-3 h-3" />
              <span>{tr("Gallery", "Galleria")}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "h-[24px] px-2.5 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                viewMode === "table"
                  ? "bg-[#262933] text-[#f1f3f5] font-medium"
                  : "text-[#6c727f] hover:text-[#f1f3f5]"
              )}
            >
              <TableIcon className="w-3 h-3" />
              <span>{tr("Table", "Tabella")}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-[28px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>{tr("New project", "Nuovo progetto")}</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Canvas */}
      <div className="px-5 md:px-7 pb-10">
        {viewMode === "grid" ? (
          /* Plane-Inspired Project Card Grid with Chrono Covers & Squircles */
          <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 max-w-[1440px]">
            {filtered.map((proj) => {
              const projIssues = issues.filter((i) => i.projectId === proj.id);
              const doneIssues = projIssues.filter((i) => i.status === "done").length;
              const doneMs = proj.milestones.filter((m) => m.completed).length;
              const totalWork = projIssues.length + proj.milestones.length;
              const pct =
                totalWork > 0
                  ? Math.round(((doneIssues + doneMs) / totalWork) * 100)
                  : 0;
              const statusMeta = projectStatusMeta[proj.status as ProjectStatus];
              const lead = users.find((u) => u.id === proj.leadId);
              const members = users.filter((u) => proj.memberIds.includes(u.id));

              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProject(proj.id)}
                  className="rw-squircle-card overflow-hidden text-left flex flex-col justify-between cursor-pointer group"
                >
                  {/* Cover Header (Respects Supabase coverUrl OR coverGradient OR clean fallback) */}
                  <div className="h-[116px] w-full relative overflow-hidden bg-[#14161b] shrink-0">
                    {proj.coverUrl ? (
                      <img
                        src={resolveProjectCover(proj.coverUrl, proj.id)}
                        alt={proj.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : proj.coverGradient ? (
                      <div
                        className="w-full h-full transition-transform duration-500 group-hover:scale-[1.03]"
                        style={{ background: proj.coverGradient }}
                      />
                    ) : (
                      <img
                        src={resolveProjectCover(proj.coverUrl, proj.id)}
                        alt={proj.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    )}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(12,13,16,0.14) 20%, #1c1e25 100%)",
                      }}
                    />

                    {/* Plane-style Pinned Top-Left Squircle Emblem */}
                    <div className="absolute top-3 left-3 z-10">
                      <ProjectSquircleBadge
                        iconKey={proj.iconKey}
                        icon={proj.icon}
                        iconBg={proj.iconBg}
                        iconColor={proj.iconColor}
                        name={proj.name}
                        size="md"
                      />
                    </div>

                    {/* Identifier + Status */}
                    <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 px-2 py-0.5 rw-squircle-badge-sm bg-[#0c0d10]/75 backdrop-blur-sm border border-white/[0.1] text-[11px] text-[#d4d8e0]">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: statusMeta.dotColor }}
                      />
                      <span>{statusMeta.label}</span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="px-4 pt-1 pb-3.5 flex flex-col gap-2.5 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="rw-font-display text-[15px] font-semibold tracking-tight text-[#f1f3f5] truncate">
                        {proj.name}
                      </h2>
                      <span className="text-[11px] font-mono text-[#6c727f] shrink-0">
                        {proj.identifier}
                      </span>
                    </div>

                    <p className="text-[12.5px] text-[#9ea4b0] leading-snug line-clamp-2 min-h-[34px]">
                      {proj.summary}
                    </p>

                    {/* Lead + Client + Progress Footer */}
                    <div className="mt-auto pt-2 flex items-center justify-between gap-3 text-[11.5px]">
                      <div className="flex items-center gap-2 min-w-0">
                        {(proj.clientIds?.[0] || proj.clientId) &&
                        clients.find((c) => c.id === (proj.clientIds?.[0] || proj.clientId)) ? (
                          (() => {
                            const linkedClientIds =
                              proj.clientIds ?? (proj.clientId ? [proj.clientId] : []);
                            const linkedCli = clients.find(
                              (c) => c.id === linkedClientIds[0]
                            )!;
                            return (
                              <>
                                <ClientLogoBadge
                                  name={linkedCli.name}
                                  logoUrl={linkedCli.logoUrl}
                                  clientType={linkedCli.clientType}
                                  size="xs"
                                />
                                <span className="text-[#c5cad4] truncate">
                                  {linkedCli.name}
                                  {linkedClientIds.length > 1
                                    ? ` +${linkedClientIds.length - 1}`
                                    : ""}
                                </span>
                              </>
                            );
                          })()
                        ) : (
                          lead && (
                            <>
                              <RwUserAvatar
                                name={lead.name}
                                avatarUrl={lead.avatarUrl}
                                initials={lead.initials}
                                size="sm"
                              />
                              <span className="text-[#9ea4b0] truncate">{lead.name}</span>
                            </>
                          )
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {members.length > 1 && (
                          <div className="flex items-center -space-x-1.5">
                            {members.slice(0, 3).map((m) => (
                              <RwUserAvatar
                                key={m.id}
                                name={m.name}
                                avatarUrl={m.avatarUrl}
                                initials={m.initials}
                                size="sm"
                                className="ring-1 ring-[#1c1e25]"
                              />
                            ))}
                          </div>
                        )}
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#f1f3f5] font-medium">
                          <CompletionRing percent={pct} size={14} strokeWidth={2} />
                          <span>{pct}%</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* Twenty-Inspired Structured Data Table */
          <div className="w-full overflow-x-auto chrono-rework-scroll max-w-[1440px]">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="text-[11px] font-medium text-[#6c727f]">
                  <th className="pt-2.5 pb-3 pr-4 font-medium">{tr("Project", "Progetto")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">ID</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Client", "Cliente")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Status", "Stato")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">{tr("Priority", "Priorità")}</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium">Lead</th>
                  <th className="pt-2.5 pb-3 px-3 font-medium text-right">{tr("Progress", "Avanzamento")}</th>
                  <th className="pt-2.5 pb-3 pl-3 font-medium text-right">Target</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((proj) => {
                  const projIssues = issues.filter((i) => i.projectId === proj.id);
                  const doneIssues = projIssues.filter((i) => i.status === "done").length;
                  const doneMs = proj.milestones.filter((m) => m.completed).length;
                  const totalWork = projIssues.length + proj.milestones.length;
                  const pct =
                    totalWork > 0 ? Math.round(((doneIssues + doneMs) / totalWork) * 100) : 0;
                  const statusMeta = projectStatusMeta[proj.status as ProjectStatus];
                  const lead = users.find((u) => u.id === proj.leadId);
                  const linkedClientIds =
                    proj.clientIds ?? (proj.clientId ? [proj.clientId] : []);
                  const linkedClient = linkedClientIds[0]
                    ? clients.find((c) => c.id === linkedClientIds[0]) || null
                    : null;

                  return (
                    <tr
                      key={proj.id}
                      onClick={() => onOpenProject(proj.id)}
                      className="hover:bg-white/[0.035] cursor-pointer transition-colors group"
                    >
                      <td className="py-2.5 pr-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="relative w-11 h-7 rw-squircle-badge-sm overflow-hidden border border-[#262932] shrink-0 bg-[#14161b]">
                            {proj.coverUrl ? (
                              <img
                                src={resolveProjectCover(proj.coverUrl, proj.id)}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : proj.coverGradient ? (
                              <div className="w-full h-full" style={{ background: proj.coverGradient }} />
                            ) : (
                              <img
                                src={resolveProjectCover(proj.coverUrl, proj.id)}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <ProjectSquircleBadge
                            iconKey={proj.iconKey}
                            icon={proj.icon}
                            iconBg={proj.iconBg}
                            iconColor={proj.iconColor}
                            size="xs"
                          />
                          <span className="font-medium text-[#f1f3f5] truncate">{proj.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11.5px] text-[#6c727f] whitespace-nowrap">
                        {proj.identifier}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {linkedClient ? (
                          <span className="inline-flex items-center gap-2 text-[#d4d8e0]">
                            <ClientLogoBadge
                              name={linkedClient.name}
                              logoUrl={linkedClient.logoUrl}
                              clientType={linkedClient.clientType}
                              size="xs"
                            />
                            <span className="truncate max-w-[160px]">
                              {linkedClient.name}
                              {linkedClientIds.length > 1
                                ? ` +${linkedClientIds.length - 1}`
                                : ""}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[#5c6270]">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[#d4d8e0]">
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: statusMeta.dotColor }}
                          />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[#9ea4b0]">
                          <PriorityGlyph priority={proj.priority} />
                          <span>{priorityMeta[proj.priority].label}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#9ea4b0] whitespace-nowrap">
                        {lead?.name || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#f1f3f5] whitespace-nowrap">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <CompletionRing percent={pct} size={14} strokeWidth={2} />
                          <span>{pct}%</span>
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-[#6c727f] whitespace-nowrap">
                        {proj.targetDate}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DemoNewProjectModal
        open={createOpen}
        users={users}
        clients={clients}
        activeOperatorId={activeOperatorId}
        existingCount={projects.length}
        supabaseMedia={supabaseMedia}
        onClose={() => setCreateOpen(false)}
        onCreate={onCreateProject}
        onRequestNewClient={onRequestNewClient}
      />
    </div>
  );
};
