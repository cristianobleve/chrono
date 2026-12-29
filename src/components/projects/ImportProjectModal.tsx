"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import {
  X,
  UploadCloud,
  FileCode,
  Sparkles,
  Layers,
  Calendar,
  Download,
  ArrowRight,
  Edit3,
  Box,
  Split,
  Check,
} from "lucide-react";
import {
  parseBulkProjectsMarkdown,
  ParsedProjectImport,
} from "@/lib/markdownProjectParser";
import {
  sampleProjectMarkdown,
  sampleBulkProjectsMarkdown,
} from "@/lib/projectTemplateExample";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { PriorityIcon } from "@/components/ui/PriorityIcon";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

const EN_SAMPLE_PROJECT_MARKDOWN = `# Cloud Infrastructure & Database Migration

> Complete migration of the data architecture to Supabase PostgreSQL and distributed S3/R2 storage.

## Metadata
- **Status**: In Progress
- **Priority**: High
- **Target Date**: 2026-11-30
- **Icon**: database
- **Icon Color**: #38bdf8
- **Icon Bg**: #082f49
- **Cover**: https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80
- **Lead**: Team Lead

## Description
This project aims to modernize the entire workspace data persistence pipeline.
It includes creating the relational schema on PostgreSQL, enabling Row Level Security (RLS) for multi-tenancy, and optimizing composite indexes for minimal latency.

## Milestones
- [x] Milestone 1: Supabase Project & Client SDK Setup (Target: 2026-09-15)
- [ ] Milestone 2: Table Migration & Relational Seed Scripts (Target: 2026-10-15)
- [ ] Milestone 3: Performance Benchmarks & Production Release (Target: 2026-11-30)

## Issues
### Setup Supabase Client & Environment Variables
- **Status**: Done
- **Priority**: Urgent
- **Estimate**: 2
- **Labels**: Backend, Security
Install @supabase/supabase-js and configure NEXT_PUBLIC_SUPABASE_URL and secret keys in .env.local.

### Define RLS Policies for Multi-Tenancy Isolation
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: Security, PostgreSQL
Implement workspace isolation policies across all tables using team_id and auth.uid().

### Optimize Composite Indexes for Query Latency
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: Database, Performance
Create indexes on issues and projects to speed up Kanban board loading.
`;

const EN_SAMPLE_BULK_PROJECTS_MARKDOWN = `# Cloud Infrastructure & Database Migration

> Complete migration of the data architecture to Supabase PostgreSQL and distributed S3/R2 storage.

## Metadata
- **Status**: In Progress
- **Priority**: High
- **Target Date**: 2026-11-30
- **Icon**: database
- **Icon Color**: #38bdf8
- **Icon Bg**: #082f49
- **Cover**: https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80

## Description
Modernize the entire workspace data persistence pipeline with indexes and multi-tenant RLS.

## Milestones
- [x] Phase 1: Supabase Setup & Relational Schema (Target: 2026-09-15)
- [ ] Phase 2: Migration Scripts & Latency Benchmarks (Target: 2026-10-30)

## Issues
### Setup Supabase Client SDK & Connection Pooling
- **Status**: Done
- **Priority**: Urgent
- **Estimate**: 3
- **Labels**: Database, Infra
Configure Supabase connection pooling for high-concurrency queries.

### Implement Row Level Security (RLS)
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: Security
Enforce strict per-workspace data isolation.

__sep

# AI Autonomous Agent & Neural Router

> Integrated multi-model system for autonomous task execution, summaries, and sprint planning.

## Metadata
- **Status**: Planned
- **Priority**: Urgent
- **Target Date**: 2026-12-15
- **Icon**: sparkles
- **Icon Color**: #c084fc
- **Icon Bg**: #2e1065
- **Cover**: https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80

## Description
Integrate language models to orchestrate tasks and update project status directly from chat.

## Milestones
- [ ] Milestone 1: Function Calling & Action Tags Architecture (Target: 2026-10-10)
- [ ] Milestone 2: Docker Containers & Local LLM Support (Target: 2026-11-20)
- [ ] Milestone 3: End-to-End Testing & Voice Input (Target: 2026-12-15)

## Issues
### Bulk Action Parser & Exclusion Filters
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: AI, Core
Support natural language bulk commands and exclusion filters ("all except X").

### Multi-Provider API Key Hub & Custom Endpoints
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: AI, Settings
Configure tokens and custom Docker endpoints (Ollama, vLLM).

__sep

# Superquadrato Design System & Dark Craft UI

> Full interface refactoring with continuous Lame curves and precision typography.

## Metadata
- **Status**: Completed
- **Priority**: Medium
- **Target Date**: 2026-09-30
- **Icon**: layers
- **Icon Color**: #34d399
- **Icon Bg**: #062316
- **Cover**: https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1600&q=80

## Description
Create the high-precision Chrono design system with continuous superellipse corners, dark surface palette, and crisp display typography.

## Milestones
- [x] Phase 1: Superellipse CSS Engine Implementation (Target: 2026-08-30)
- [x] Phase 2: Vector Chrono Logo & Typography Integration (Target: 2026-08-31)

## Issues
### Webfont Integration & Weight Hierarchy
- **Status**: Done
- **Priority**: High
- **Estimate**: 2
- **Labels**: Design, Typography
Configure display and body weights for headings and high-density tables.

### Standardize ID Badges & Micro-interactions
- **Status**: Done
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: UI, UX
Adopt InternalIdBadge with instant clipboard copy and toast feedback.
`;

export const ImportProjectModal: React.FC = () => {
  const { t, isIt, tr, tf, pick, translateTerm } = useTranslation();
  const {
    activeModal,
    setActiveModal,
    importProjectFromMarkdown,
    importBulkProjectsFromMarkdown,
  } = useLinearStore();
  const router = useRouter();

  const localizedBulkSample = pick(EN_SAMPLE_BULK_PROJECTS_MARKDOWN, sampleBulkProjectsMarkdown);
  const localizedSingleSample = pick(EN_SAMPLE_PROJECT_MARKDOWN, sampleProjectMarkdown);

  const [markdown, setMarkdown] = useState<string>(localizedBulkSample);
  const [activeTab, setActiveTab] = useState<"editor" | "preview">("preview");
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    setMarkdown((prev) => {
      if (prev === EN_SAMPLE_BULK_PROJECTS_MARKDOWN || prev === sampleBulkProjectsMarkdown) {
        return isIt ? sampleBulkProjectsMarkdown : EN_SAMPLE_BULK_PROJECTS_MARKDOWN;
      }
      if (prev === EN_SAMPLE_PROJECT_MARKDOWN || prev === sampleProjectMarkdown) {
        return isIt ? sampleProjectMarkdown : EN_SAMPLE_PROJECT_MARKDOWN;
      }
      return prev;
    });
  }, [isIt]);

  const parsedList = useMemo(() => parseBulkProjectsMarkdown(markdown), [markdown]);

  useEffect(() => {
    if (selectedIdx >= parsedList.length && parsedList.length > 0) {
      setSelectedIdx(0);
    }
  }, [parsedList.length, selectedIdx]);

  useEffect(() => {
    if (activeModal === "import_project") {
      setActiveModal(null);
      router.push("/projects/import");
    }
  }, [activeModal, setActiveModal, router]);

  if (activeModal !== "import_project") return null;

  const isBulk = parsedList.length > 1;
  const currentProject = parsedList[selectedIdx] || parsedList[0];

  const totalMilestones = parsedList.reduce((acc, p) => acc + (p.milestones?.length || 0), 0);
  const totalIssues = parsedList.reduce((acc, p) => acc + (p.issues?.length || 0), 0);

  const handleFileUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        setMarkdown(content);
        setActiveTab("preview");
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDownloadTemplate = (bulk: boolean = true) => {
    const content = bulk ? localizedBulkSample : localizedSingleSample;
    const filename = bulk ? "chrono-bulk-projects-template.md" : "chrono-project-template.md";
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExecuteImport = () => {
    if (!parsedList || parsedList.length === 0) return;

    if (parsedList.length === 1) {
      const newProject = importProjectFromMarkdown(parsedList[0]);
      setActiveModal(null);
      router.push(`/project/${newProject.slug}`);
    } else {
      importBulkProjectsFromMarkdown(parsedList);
      setActiveModal(null);
      router.push(`/projects`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-[4px] p-4 animate-fade-in select-none"
      onClick={() => setActiveModal(null)}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-zinc-950 border border-white/10 rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between shrink-0 bg-zinc-900/60">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-zinc-800 border border-white/10 flex items-center justify-center text-white">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight font-heading">
                {t.modals.importProjectsTitle}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {t.modals.importProjectsSubtitle}
              </p>
            </div>
          </div>

          <button
            onClick={() => setActiveModal(null)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Tabs (Matching reference layout) */}
        <div className="flex items-center gap-8 border-b border-white/10 px-6 pt-3 shrink-0 bg-zinc-950">
          <button
            type="button"
            onClick={() => setActiveTab("editor")}
            className={cn(
              "flex items-center gap-2 pb-3 text-xs font-medium transition-all relative cursor-pointer",
              activeTab === "editor"
                ? "text-white font-semibold"
                : "text-zinc-500 hover:text-zinc-300"
            )}
          >
            <span
              className={cn(
                "w-5 h-5 rounded flex items-center justify-center text-[10px] font-mono transition-colors",
                activeTab === "editor"
                  ? "bg-white text-zinc-950 font-bold"
                  : "bg-zinc-900 text-zinc-400 border border-white/10"
              )}
            >
              1
            </span>
            <span>{t.modals.tabFileSource}</span>
            {activeTab === "editor" && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={cn(
              "flex items-center gap-2 pb-3 text-xs font-medium transition-all relative cursor-pointer",
              activeTab === "preview"
                ? "text-white font-semibold"
                : "text-zinc-500 hover:text-zinc-300"
            )}
          >
            <span
              className={cn(
                "w-5 h-5 rounded flex items-center justify-center text-[10px] font-mono transition-colors",
                activeTab === "preview"
                  ? "bg-white text-zinc-950 font-bold"
                  : "bg-zinc-900 text-zinc-400 border border-white/10"
              )}
            >
              2
            </span>
            <span>
              {t.modals.tabSummary} ({parsedList.length}{" "}
              {parsedList.length === 1 ? tr("Project", "Progetto") : tr("Projects", "Progetti")})
            </span>
            {activeTab === "preview" && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
            )}
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 min-h-0">
          {activeTab === "editor" ? (
            /* STEP 1: File & Source Input */
            <div className="flex flex-col gap-4">
              {/* Drag and drop upload zone */}
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onClick={() => document.getElementById("md-file-input")?.click()}
                className={cn(
                  "border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-2",
                  dragActive
                    ? "border-white/40 bg-white/5"
                    : "border-white/10 hover:border-white/20 bg-zinc-900/40 hover:bg-zinc-900/70"
                )}
              >
                <input
                  id="md-file-input"
                  type="file"
                  accept=".md,.markdown,.txt"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                />
                <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-white/10 flex items-center justify-center text-zinc-300">
                  <FileCode className="w-5 h-5" />
                </div>
                <span className="font-semibold text-xs text-white">
                  {t.modals.dragDropText}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {t.modals.sepNote}
                </span>
              </div>

              {/* Template quick loader bar */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-zinc-400 font-medium">
                  {tr("Starter templates:", "Modelli precompilati:")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMarkdown(localizedBulkSample);
                      setActiveTab("preview");
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer text-xs"
                  >
                    {tr("Load Bulk Sample (__sep)", "Carica Esempio Bulk (__sep)")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMarkdown(localizedSingleSample);
                      setActiveTab("preview");
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer text-xs"
                  >
                    {tr("Load Single Sample", "Carica Esempio Singolo")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate(true)}
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    title={tr("Download .md template", "Scarica template .md")}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Markdown Editor */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>{tr("Source Markdown content", "Contenuto Markdown sorgente")}</span>
                  <span className="font-mono">
                    {markdown.split("\n").length} {tr("lines", "righe")}
                  </span>
                </div>
                <textarea
                  value={markdown}
                  onChange={(e) => setMarkdown(e.target.value)}
                  placeholder={tr(
                    "# Project 1...\n\n__sep\n\n# Project 2...",
                    "# Progetto 1...\n\n__sep\n\n# Progetto 2..."
                  )}
                  style={{ fontFamily: "'DM Mono', monospace" }}
                  className="w-full h-48 p-3.5 rounded-xl bg-zinc-900/60 border border-white/10 focus:border-white/25 text-white text-xs leading-relaxed resize-none focus:outline-none select-text font-mono tracking-tight"
                />
              </div>

              {/* Step 1 CTA */}
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("preview")}
                  className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <span>{tr("Continue to summary", "Prosegui al riepilogo")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: Clean Structured Summary (Directly inspired by reference) */
            <div className="flex flex-col gap-5">
              {/* Section Header */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-white font-heading font-bold text-sm">
                  <Box className="w-4 h-4 text-zinc-400" />
                  <span>{tr("Detected Projects Overview", "Informazioni Progetti Rilevati")}</span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  {tr(
                    "Summary of projects and tasks detected in the file.",
                    "Riepilogo essenziale dei progetti e delle attività rilevate nel file."
                  )}
                </p>
              </div>

              {/* [ PROGETTI TROVATI ] Selector Ribbon if multiple */}
              {isBulk && (
                <div className="flex flex-col gap-2">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    {tf("Projects Found ({{count}})", "Progetti Trovati ({{count}})", {
                      count: parsedList.length,
                    })}
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {parsedList.map((p, idx) => {
                      const isSel = idx === selectedIdx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedIdx(idx)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs transition-all flex items-center gap-2 cursor-pointer shrink-0 font-medium",
                            isSel
                              ? "bg-white text-zinc-950 font-semibold shadow-sm"
                              : "bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white border border-white/10"
                          )}
                        >
                          <span className={cn("font-mono text-[10px]", isSel ? "text-zinc-600 font-bold" : "text-zinc-500")}>
                            .{idx + 1}
                          </span>
                          <span className="truncate max-w-[150px]">{p.name}</span>
                          <span className={cn("text-[10px]", isSel ? "text-zinc-600" : "text-zinc-500")}>
                            ({p.issues.length})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Selected Project Summary Card (Clean, minimal, 1 box) */}
              {currentProject && (
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/10 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-zinc-500">
                          {isBulk
                            ? tf("PROJECT {{idx}} OF {{total}}", "PROGETTO {{idx}} DI {{total}}", {
                                idx: selectedIdx + 1,
                                total: parsedList.length,
                              })
                            : tr("DETECTED PROJECT", "PROGETTO RILEVATO")}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-white/10 text-white border border-white/20 text-[10px] font-medium">
                          {translateTerm(currentProject.status)}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-300 border border-white/10 text-[10px] uppercase font-mono">
                          {translateTerm(
                            currentProject.priority.charAt(0).toUpperCase() +
                              currentProject.priority.slice(1)
                          )}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white tracking-tight font-heading truncate">
                        {currentProject.name}
                      </h3>
                    </div>

                    {currentProject.targetDate && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 text-[11px] text-zinc-300 shrink-0">
                        <Calendar className="w-3 h-3 text-zinc-400" />
                        <span>
                          {tr("Due:", "Scadenza:")} {currentProject.targetDate}
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                    {currentProject.summary ||
                      currentProject.description ||
                      tr("No description provided.", "Nessuna descrizione specificata.")}
                  </p>
                </div>
              )}

              {/* [ MILESTONES RILEVATE ] Minimal horizontal list */}
              {currentProject && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                      {tf("Detected Milestones ({{count}})", "Milestone Rilevate ({{count}})", {
                        count: currentProject.milestones.length,
                      })}
                    </span>
                  </div>

                  {currentProject.milestones.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {currentProject.milestones.map((ms, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/60 border border-white/5 text-xs text-zinc-300"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                          <span className="font-medium text-white">{ms.name}</span>
                          {ms.targetDate && (
                            <span className="text-[10px] text-zinc-500 font-mono">
                              ({ms.targetDate})
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-zinc-500 italic">
                      {tr("No milestones specified in the file.", "Nessuna milestone specificata nel file.")}
                    </span>
                  )}
                </div>
              )}

              {/* Horizontal Divider */}
              <div className="border-t border-white/10" />

              {/* [ ISSUE E TASK COLLEGATE ] Compact High-Density List */}
              {currentProject && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                      {tf(
                        "Linked Issues & Tasks to Create ({{count}})",
                        "Issue e Task Collegate da Creare ({{count}})",
                        { count: currentProject.issues.length }
                      )}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      {tf("Assigned to {{name}}", "Assegnate a {{name}}", {
                        name: currentProject.name,
                      })}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1 max-h-48 overflow-y-auto pr-1">
                    {currentProject.issues.map((iss, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-zinc-900/50 hover:bg-zinc-900 border border-white/5 text-xs transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <StatusIcon status={iss.status} />
                          <span className="text-white font-medium truncate">
                            {iss.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {iss.labels && iss.labels.length > 0 && (
                            <span className="text-[10px] text-zinc-400 bg-zinc-800/80 px-1.5 py-0.5 rounded border border-white/5">
                              {iss.labels[0]}
                            </span>
                          )}
                          <PriorityIcon priority={iss.priority} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer (Matching reference bottom actions) */}
        <div className="px-6 py-3.5 border-t border-white/5 bg-zinc-900/60 flex items-center justify-between shrink-0">
          <div className="text-xs text-zinc-400">
            {activeTab === "preview" ? (
              <span>
                {tr("Total:", "Totale:")}{" "}
                <strong className="text-white">
                  {parsedList.length}{" "}
                  {parsedList.length === 1 ? tr("Project", "Progetto") : tr("Projects", "Progetti")}
                </strong>{" "}
                - <strong className="text-white">{totalMilestones} {t.projects.milestones}</strong>{" "}
                - <strong className="text-white">{totalIssues} {tr("Tasks", "Task")}</strong>
              </span>
            ) : (
              <span className="text-zinc-500">
                {tr("Markdown file loaded", "File Markdown caricato")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              {t.common.cancel}
            </button>

            <button
              type="button"
              onClick={handleExecuteImport}
              className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <span>
                {parsedList.length === 1
                  ? tr("Import Project", "Importa il Progetto")
                  : tf("Import all {{count}} Projects", "Importa tutti i {{count}} Progetti", {
                      count: parsedList.length,
                    })}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
