"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CloudUpload,
  CodeFile,
  Sparkles,
  Calendar,
  Check,
  Copy,
  Trash2,
  DocumentText,
  Loader,
  ChevronRight,
  Clock,
  Layers,
  Camera,
  Image as ImageIcon,
} from "reicon-react";
import {
  parseBulkProjectsMarkdown,
  ParsedProjectImport,
} from "@/lib/markdownProjectParser";
import {
  sampleProjectMarkdown,
  sampleBulkProjectsMarkdown,
} from "@/lib/projectTemplateExample";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation } from "@/i18n";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { PriorityIcon } from "@/components/ui/PriorityIcon";
import { ProjectIconBadge } from "@/components/ui/ProjectIconBadge";
import { ProjectIconPicker } from "@/components/projects/ProjectIconPicker";
import { ProjectCoverPicker } from "@/components/projects/ProjectCoverPicker";
import { cn } from "@/lib/utils";

const BLANK_TEMPLATE_EN = `# New Project Name

> Short summary of the main project objectives in one or two sentences.

## Metadata
- **Status**: Planned
- **Priority**: High
- **Target Date**: 2026-11-30
- **Icon**: cube
- **Icon Color**: #5e6ad2
- **Icon Bg**: #121419
- **Cover**: https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80

## Description
Detailed initiative overview, strategic context, technical requirements, and acceptance criteria.

## Milestones
- [ ] Phase 1: Initial setup and architecture (Target: 2026-10-15)
- [ ] Phase 2: Core feature development (Target: 2026-11-15)
- [ ] Phase 3: Testing and production release (Target: 2026-11-30)

## Issues
### Initial environment setup and configuration
- **Status**: Todo
- **Priority**: High
- **Estimate**: 3
- **Labels**: Setup, Core
Initial repository setup, environment variables, and project dependencies.

### Core business logic implementation
- **Status**: Backlog
- **Priority**: Urgent
- **Estimate**: 5
- **Labels**: Backend, API
Development of key components and database integration.
`;

const BLANK_TEMPLATE_IT = `# Nome del Nuovo Progetto

> Breve riassunto degli obiettivi principali del progetto in una o due frasi.

## Metadata
- **Status**: Planned
- **Priority**: High
- **Target Date**: 2026-11-30
- **Icon**: cube
- **Icon Color**: #5e6ad2
- **Icon Bg**: #121419
- **Cover**: https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80

## Description
Descrizione dettagliata dell'iniziativa, contesto strategico, requisiti tecnici e criteri di accettazione.

## Milestones
- [ ] Fase 1: Setup iniziale e architettura (Target: 2026-10-15)
- [ ] Fase 2: Sviluppo funzionalità core (Target: 2026-11-15)
- [ ] Fase 3: Testing e rilascio in produzione (Target: 2026-11-30)

## Issues
### Setup iniziale ambiente e configurazioni
- **Status**: Todo
- **Priority**: High
- **Estimate**: 3
- **Labels**: Setup, Core
Configurazione iniziale del repository, variabili d'ambiente e dipendenze del progetto.

### Implementazione logica principale
- **Status**: Backlog
- **Priority**: Urgent
- **Estimate**: 5
- **Labels**: Backend, API
Sviluppo dei componenti chiave e integrazione con il database.
`;

const SAMPLE_SINGLE_EN = `# Cloud Infrastructure & Database Migration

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
This project modernizes the entire workspace data persistence pipeline.
It covers creating the relational schema on PostgreSQL, enabling Row Level Security (RLS) for multi-tenancy, and optimizing composite indexes for minimal query latency.

## Milestones
- [x] Milestone 1: Supabase Project Setup & Client SDK (Target: 2026-09-15)
- [ ] Milestone 2: Table Migration & Relational Seed Scripts (Target: 2026-10-15)
- [ ] Milestone 3: Performance Benchmarks & Production Release (Target: 2026-11-30)

## Issues
### Setup Supabase Client & Environment Variables
- **Status**: Done
- **Priority**: Urgent
- **Estimate**: 2
- **Labels**: Backend, Security
Install @supabase/supabase-js, set NEXT_PUBLIC_SUPABASE_URL and secret keys in .env.local.

### Define RLS Policies for Multi-Tenancy & Isolation
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: Security, PostgreSQL
Implement workspace isolation policies across all tables based on team_id and auth.uid().

### Optimize Composite Indexes for Query Latency
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: Database, Performance
Create indexes on issues and projects to speed up Kanban board loading.
`;

const SAMPLE_BULK_EN = `# Cloud Infrastructure & Database Migration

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
- [ ] Phase 2: Migration Scripts & Latency Benchmark (Target: 2026-10-30)

## Issues
### Setup Supabase SDK Client & Connection Pooling
- **Status**: Done
- **Priority**: Urgent
- **Estimate**: 3
- **Labels**: Database, Infra
Configure Supabase connection pooling for high-frequency concurrent queries.

### Implement Row Level Security (RLS)
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: Security
Strict data isolation per workspace.

__sep

# AI Autonomous Agent & Neural Router

> Integrated multi-model system for autonomous action execution, synthesis, and sprint planning.

## Metadata
- **Status**: Planned
- **Priority**: Urgent
- **Target Date**: 2026-12-15
- **Icon**: sparkles
- **Icon Color**: #c084fc
- **Icon Bg**: #2e1065
- **Cover**: https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80

## Description
Language model integration to orchestrate tasks and update project status directly from chat.

## Milestones
- [ ] Milestone 1: Function Calling & Action Tags Architecture (Target: 2026-10-10)
- [ ] Milestone 2: Docker Container & Local LLM Support (Target: 2026-11-20)
- [ ] Milestone 3: End-to-End Testing & Voice Input (Target: 2026-12-15)

## Issues
### Bulk Action Parser & Exclusion Filters
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: AI, Core
Support for natural-language bulk commands and exclusion filters ("all except X").

### Multi-Provider API Key Hub & Custom Endpoints
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: AI, Settings
Configuration of tokens and custom Docker endpoints (Ollama, vLLM).

__sep

# Design System Superquadrato & Dark Craft UI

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
Creation of the high-precision Chrono design system with continuous superellipse corners and dark surfaces.

## Milestones
- [x] Phase 1: Superquadrato CSS Engine Implementation (Target: 2026-08-30)
- [x] Phase 2: Vector Chrono Logo & Display Typography Integration (Target: 2026-08-31)

## Issues
### Display & Monospace Font Integration
- **Status**: Done
- **Priority**: High
- **Estimate**: 2
- **Labels**: Design, Typography
Setup @font-face weights and optical sizing for display headings and mono identifiers.

### Standardize ID Badges & Micro-interactions
- **Status**: Done
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: UI, UX
Adopt the InternalIdBadge component with instant copy and toast notification.
`;

function getTemplateMarkdown(template: "bulk" | "single" | "blank", isIt: boolean): string {
  if (template === "single") {
    return isIt ? sampleProjectMarkdown : SAMPLE_SINGLE_EN;
  }
  if (template === "blank") {
    return isIt ? BLANK_TEMPLATE_IT : BLANK_TEMPLATE_EN;
  }
  return isIt ? sampleBulkProjectsMarkdown : SAMPLE_BULK_EN;
}

export default function ImportProjectsPage() {
  const router = useRouter();
  const { isIt, tr, tf, translateTerm } = useTranslation();
  const {
    currentWorkspaceId,
    workspace,
    workspaces,
    importProjectFromMarkdown,
    importBulkProjectsFromMarkdown,
    addToast,
  } = useLinearStore();

  const [markdown, setMarkdown] = useState<string>(SAMPLE_BULK_EN);
  const [activeTemplate, setActiveTemplate] = useState<"bulk" | "single" | "blank">("bulk");
  const [hasEdited, setHasEdited] = useState<boolean>(false);
  const [parsedList, setParsedList] = useState<ParsedProjectImport[]>(() =>
    parseBulkProjectsMarkdown(SAMPLE_BULK_EN)
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);

  // Modals for custom icon and cover upload
  const [showIconPicker, setShowIconPicker] = useState<boolean>(false);
  const [showCoverPicker, setShowCoverPicker] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const iconFileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasEdited) {
      setMarkdown(getTemplateMarkdown(activeTemplate, isIt));
    }
  }, [activeTemplate, isIt, hasEdited]);

  // Real-time parsing on markdown change
  useEffect(() => {
    try {
      const results = parseBulkProjectsMarkdown(markdown);
      setParsedList(results);
      if (selectedIdx >= results.length) {
        setSelectedIdx(0);
      }
    } catch (err) {
      console.error("Markdown parse error:", err);
    }
  }, [markdown, selectedIdx]);

  const activeWorkspaceName =
    workspace?.name ||
    workspaces.find((w) => w.id === currentWorkspaceId)?.name ||
    "Workspace";

  const totalMilestones = parsedList.reduce(
    (acc, p) => acc + (p.milestones?.length || 0),
    0
  );
  const totalIssues = parsedList.reduce(
    (acc, p) => acc + (p.issues?.length || 0),
    0
  );
  const currentProject = parsedList[selectedIdx] || parsedList[0];
  const isBulk = parsedList.length > 1;

  // Synchronized scrolling between gutter and textarea
  const handleEditorScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // Helper to update project icon in markdown
  const updateChunkIcon = (
    chunk: string,
    newIcon: string,
    newBg?: string,
    newColor?: string
  ) => {
    let res = chunk;
    const iconRegex = /(^|\n)([-*]\s*(?:\*\*)?(?:icon[-_ ]?image|icon[-_ ]?url|icon|icona)(?:\*\*)?:\s*)([^\n]+)/i;
    if (iconRegex.test(res)) {
      res = res.replace(iconRegex, `$1$2${newIcon}`);
    } else {
      const metaRegex = /(##\s*(?:metadata|dati|info)[^\n]*\n)/i;
      if (metaRegex.test(res)) {
        res = res.replace(metaRegex, `$1- **Icon**: ${newIcon}\n`);
      } else {
        res = `- **Icon**: ${newIcon}\n` + res;
      }
    }

    if (newBg) {
      const bgRegex = /(^|\n)([-*]\s*(?:\*\*)?(?:icon[-_ ]?bg|sfondo[-_ ]?icona)(?:\*\*)?:\s*)([^\n]+)/i;
      if (bgRegex.test(res)) {
        res = res.replace(bgRegex, `$1$2${newBg}`);
      } else {
        const metaRegex = /(##\s*(?:metadata|dati|info)[^\n]*\n)/i;
        if (metaRegex.test(res)) {
          res = res.replace(metaRegex, `$1- **Icon Bg**: ${newBg}\n`);
        }
      }
    }

    if (newColor) {
      const colorRegex = /(^|\n)([-*]\s*(?:\*\*)?(?:icon[-_ ]?color|colore[-_ ]?icona)(?:\*\*)?:\s*)([^\n]+)/i;
      if (colorRegex.test(res)) {
        res = res.replace(colorRegex, `$1$2${newColor}`);
      } else {
        const metaRegex = /(##\s*(?:metadata|dati|info)[^\n]*\n)/i;
        if (metaRegex.test(res)) {
          res = res.replace(metaRegex, `$1- **Icon Color**: ${newColor}\n`);
        }
      }
    }

    return res;
  };

  const updateProjectIconInMarkdown = (
    newIcon: string,
    newBg?: string,
    newColor?: string
  ) => {
    if (!markdown) return;
    const sepRegex = /(?:^|\n)\s*(?:---|<!--)?\s*__sep\s*(?:-->|---)?\s*(?:\n|$)/i;
    if (sepRegex.test(markdown)) {
      const chunks = markdown.split(sepRegex);
      if (chunks[selectedIdx] !== undefined) {
        chunks[selectedIdx] = updateChunkIcon(chunks[selectedIdx], newIcon, newBg, newColor);
        setMarkdown(chunks.join("\n\n__sep\n\n"));
        return;
      }
    }
    setMarkdown(updateChunkIcon(markdown, newIcon, newBg, newColor));
  };

  // Helper to update project cover in markdown
  const updateChunkCover = (chunk: string, coverVal: string) => {
    let res = chunk;
    const coverRegex = /(^|\n)([-*]\s*(?:\*\*)?(?:cover|copertina|hero)(?:\*\*)?:\s*)([^\n]+)/i;
    if (coverRegex.test(res)) {
      res = res.replace(coverRegex, `$1$2${coverVal}`);
    } else {
      const metaRegex = /(##\s*(?:metadata|dati|info)[^\n]*\n)/i;
      if (metaRegex.test(res)) {
        res = res.replace(metaRegex, `$1- **Cover**: ${coverVal}\n`);
      } else {
        res = `- **Cover**: ${coverVal}\n` + res;
      }
    }
    return res;
  };

  const updateProjectCoverInMarkdown = (
    newCoverUrl: string | null,
    newGradient: string | null
  ) => {
    if (!markdown) return;
    const coverVal = newCoverUrl || newGradient || "";
    if (!coverVal) return;

    const sepRegex = /(?:^|\n)\s*(?:---|<!--)?\s*__sep\s*(?:-->|---)?\s*(?:\n|$)/i;
    if (sepRegex.test(markdown)) {
      const chunks = markdown.split(sepRegex);
      if (chunks[selectedIdx] !== undefined) {
        chunks[selectedIdx] = updateChunkCover(chunks[selectedIdx], coverVal);
        setMarkdown(chunks.join("\n\n__sep\n\n"));
        return;
      }
    }
    setMarkdown(updateChunkCover(markdown, coverVal));
  };

  // Direct icon file upload handler
  const handleIconDirectUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (dataUrl) {
        setHasEdited(true);
        updateProjectIconInMarkdown(dataUrl);
        addToast({
          title: tr("Custom icon uploaded", "Icona personalizzata caricata"),
          description: file.name,
          type: "success",
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // File upload handling for entire markdown specification
  const handleFileUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        setHasEdited(true);
        setMarkdown(content);
        setSelectedIdx(0);
        addToast({
          title: tr("File loaded", "File caricato"),
          description: file.name,
          type: "info",
        });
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

  const handleCopy = () => {
    if (!markdown) return;
    navigator.clipboard.writeText(markdown);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleImport = async () => {
    if (!parsedList || parsedList.length === 0) {
      addToast({
        title: tr("No project detected", "Nessun progetto rilevato"),
        description: tr("Enter a valid Markdown specification before importing.", "Inserisci una specifica Markdown valida prima di importare."),
        type: "error",
      });
      return;
    }

    try {
      setIsImporting(true);

      if (parsedList.length === 1) {
        const created = importProjectFromMarkdown(parsedList[0]);
        setTimeout(() => {
          setIsImporting(false);
          router.push(`/project/${created.slug}`);
        }, 350);
      } else {
        importBulkProjectsFromMarkdown(parsedList);
        setTimeout(() => {
          setIsImporting(false);
          router.push("/projects");
        }, 350);
      }
    } catch (err: any) {
      console.error("Project import error:", err);
      setIsImporting(false);
      addToast({
        title: tr("Import failed", "Errore durante l'importazione"),
        description: err?.message || tr("An unexpected error occurred.", "Si è verificato un errore imprevisto."),
        type: "error",
      });
    }
  };

  const lines = markdown.split("\n");
  const lineCount = lines.length;
  const charCount = markdown.length;

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden bg-[#08090a] text-zinc-100 select-none">
      {/* 1. Ultra-clean Top Bar */}
      <header className="h-11 px-4 border-b border-white/5 bg-[#090a0d] flex items-center justify-between shrink-0 gap-3">
        {/* Left: Navigation and File Tag */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/projects"
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors group shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span className="font-medium">{tr("Projects", "Progetti")}</span>
          </Link>
          <span className="text-zinc-700 text-xs">/</span>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-zinc-900/80 border border-white/5 text-[11px] text-zinc-300 font-mono shrink-0">
            <CodeFile className="w-3 h-3 text-zinc-400" />
            <span>specification.md</span>
          </div>

          {/* Template Switcher Pills */}
          <div className="hidden sm:flex items-center gap-1 ml-2 p-0.5 rounded-[6px] bg-zinc-900/50 border border-white/5">
            <button
              type="button"
              onClick={() => {
                setActiveTemplate("bulk");
                setHasEdited(false);
                setMarkdown(getTemplateMarkdown("bulk", isIt));
                setSelectedIdx(0);
              }}
              className={cn(
                "px-2 py-0.5 text-[11px] rounded-[4px] transition-colors",
                activeTemplate === "bulk"
                  ? "bg-zinc-800 text-white font-medium"
                  : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              {tr("Multi-project", "Multi-progetto")}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTemplate("single");
                setHasEdited(false);
                setMarkdown(getTemplateMarkdown("single", isIt));
                setSelectedIdx(0);
              }}
              className={cn(
                "px-2 py-0.5 text-[11px] rounded-[4px] transition-colors",
                activeTemplate === "single"
                  ? "bg-zinc-800 text-white font-medium"
                  : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              {tr("Single", "Singolo")}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTemplate("blank");
                setHasEdited(false);
                setMarkdown(getTemplateMarkdown("blank", isIt));
                setSelectedIdx(0);
              }}
              className={cn(
                "px-2 py-0.5 text-[11px] rounded-[4px] transition-colors",
                activeTemplate === "blank"
                  ? "bg-zinc-800 text-white font-medium"
                  : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              {tr("Blank", "Vuoto")}
            </button>
          </div>
        </div>

        {/* Right: Quick Tools */}
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileUpload(e.target.files[0]);
              }
            }}
            className="hidden"
          />

          <span className="text-[11px] font-mono text-zinc-500 hidden md:inline">
            {tf("{lines} lines, {chars} chars", "{lines} righe, {chars} caratteri", {
              lines: lineCount,
              chars: charCount,
            })}
          </span>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/5 text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <CloudUpload className="w-3 h-3 text-zinc-400" />
            <span className="hidden sm:inline">{tr("Load .md", "Carica .md")}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/5 text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isCopied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">{tr("Copied", "Copiato")}</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-zinc-400" />
                <span className="hidden sm:inline">{tr("Copy", "Copia")}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setHasEdited(true);
              setMarkdown("");
              setParsedList([]);
            }}
            title={tr("Clear editor", "Svuota editor")}
            aria-label={tr("Clear editor", "Svuota editor")}
            className="p-1 rounded-[6px] hover:bg-zinc-800 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 2. Claude Artifact Split View */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Left Pane: Clean Markdown Editor */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className="w-full md:w-1/2 h-1/2 md:h-full flex flex-col bg-[#090a0d] border-b md:border-b-0 md:border-r border-white/5 relative overflow-hidden"
        >
          {/* Drop Overlay */}
          {dragActive && (
            <div className="absolute inset-0 bg-blue-950/80 border-2 border-dashed border-blue-500 z-30 flex flex-col items-center justify-center p-6 text-center backdrop-blur-sm">
              <CloudUpload className="w-10 h-10 text-blue-400 mb-2 animate-bounce" />
              <p className="text-sm font-medium text-white">{tr("Drop Markdown file here", "Rilascia il file Markdown qui")}</p>
            </div>
          )}

          {/* Editor Header Tab */}
          <div className="h-8 px-3 border-b border-white/5 bg-[#0a0b0f] flex items-center justify-between text-[11px] text-zinc-400 shrink-0">
            <span className="font-mono text-zinc-400">editor</span>
            <span className="text-[10px] text-zinc-500">{tr("GitHub Markdown format supported", "Formato GitHub Markdown supportato")}</span>
          </div>

          {/* Code Area with Line Numbers Gutter */}
          <div className="flex-1 flex overflow-hidden relative">
            <div
              ref={gutterRef}
              className="w-10 py-3 pr-2 select-none text-right font-mono text-[12px] leading-6 text-zinc-600 border-r border-white/5 bg-[#08090b] overflow-hidden"
            >
              {lines.map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              value={markdown}
              onChange={(e) => {
                setHasEdited(true);
                setMarkdown(e.target.value);
              }}
              onScroll={handleEditorScroll}
              placeholder={tr("Paste your project specification in Markdown format here...", "Incolla qui la specifica del progetto in formato Markdown...")}
              aria-label={tr("Markdown project specification editor", "Editor specifica progetto Markdown")}
              className="flex-1 w-full h-full p-3 bg-transparent text-zinc-200 font-mono text-[13px] leading-6 resize-none focus:outline-none selection:bg-white/20 whitespace-pre overflow-auto"
              spellCheck={false}
            />
          </div>
        </div>

        {/* Right Pane: Live Visual Artifact Result */}
        <div className="w-full md:w-1/2 h-1/2 md:h-full flex flex-col bg-[#08090a] relative overflow-hidden">
          {/* Artifact Preview Header */}
          <div className="h-8 px-4 border-b border-white/5 bg-[#0a0b0f] flex items-center justify-between text-[11px] shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-zinc-400">{tr("preview", "risultato")}</span>
              <span className="text-zinc-700">/</span>
              <span className="text-zinc-400 font-medium">
                {parsedList.length}{" "}
                {parsedList.length === 1 ? tr("project", "progetto") : tr("projects", "progetti")}
              </span>
            </div>

            <div className="flex items-center gap-3 text-zinc-500 text-[11px]">
              <span>{tf("{count} milestones", "{count} milestone", { count: totalMilestones })}</span>
              <span>{tf("{count} issues", "{count} issue", { count: totalIssues })}</span>
            </div>
          </div>

          {/* Multi-Project Switcher Tabs (if isBulk) */}
          {isBulk && (
            <div className="px-4 py-2 border-b border-white/5 bg-[#090a0d] flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-none">
              {parsedList.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={cn(
                    "flex items-center gap-2 px-2.5 py-1 h-7 rounded-[6px] text-xs font-medium transition-all shrink-0 cursor-pointer border max-w-[200px] overflow-hidden",
                    selectedIdx === idx
                      ? "bg-zinc-800 text-white border-white/10 shadow-sm"
                      : "bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 border-white/5"
                  )}
                >
                  <ProjectIconBadge
                    icon={p.icon}
                    iconBg={p.iconBg}
                    iconColor={p.iconColor}
                    name={p.name}
                    size="xs"
                    className="shrink-0"
                  />
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* Rendered Preview Scroll Area */}
          <div className="flex-1 overflow-y-auto relative pb-28">
            {currentProject ? (
              <div className="w-full flex flex-col">
                {/* 1. Hero Cover Banner */}
                <div className="w-full h-44 md:h-52 relative overflow-hidden bg-zinc-950 shrink-0 group">
                  {currentProject.coverUrl ? (
                    <img
                      src={currentProject.coverUrl}
                      alt="Project Cover"
                      className="w-full h-full object-cover"
                    />
                  ) : currentProject.coverGradient ? (
                    <div
                      className="w-full h-full"
                      style={{ background: currentProject.coverGradient }}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-r from-zinc-900 via-zinc-950 to-zinc-900" />
                  )}
                  {/* Subtle dark gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#08090a] via-[#08090a]/50 to-transparent pointer-events-none" />

                  {/* Change Cover Button on Hero Hover */}
                  <button
                    type="button"
                    onClick={() => setShowCoverPicker(true)}
                    className="absolute top-3 right-3 px-2.5 py-1 rounded-[6px] bg-black/70 hover:bg-black text-white text-[11px] font-medium flex items-center gap-1.5 border border-white/20 shadow-lg transition-all cursor-pointer backdrop-blur-sm z-20 opacity-0 group-hover:opacity-100"
                  >
                    <Camera className="w-3 h-3 text-zinc-400" />
                    <span>{tr("Change cover", "Cambia copertina")}</span>
                  </button>
                </div>

                {/* 2. Project Header & Identity Deck */}
                <div className="px-6 md:px-8 -mt-9 relative z-10 flex flex-col gap-5">
                  <div className="flex items-start gap-4">
                    {/* Project Icon Badge with click-to-edit / upload overlay */}
                    <div className="relative group shrink-0">
                      <ProjectIconBadge
                        icon={currentProject.icon}
                        iconBg={currentProject.iconBg}
                        iconColor={currentProject.iconColor}
                        name={currentProject.name}
                        size="xl"
                        className="shadow-xl ring-2 ring-black shrink-0 cursor-pointer"
                        onClick={() => setShowIconPicker(true)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowIconPicker(true)}
                        title={tr("Customize or upload icon", "Personalizza o carica icona")}
                        className="absolute inset-0 rounded-[22px] bg-black/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-0.5 text-white transition-opacity cursor-pointer z-10"
                      >
                        <Camera className="w-4 h-4 text-white" />
                        <span className="text-[9px] font-semibold">{tr("Change", "Cambia")}</span>
                      </button>
                    </div>

                    <div className="flex-1 pt-2 min-w-0">
                      <div className="flex items-center justify-between gap-3">
                        <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight break-words">
                          {currentProject.name || tr("New Project", "Nuovo Progetto")}
                        </h1>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShowIconPicker(true)}
                            className="px-2.5 py-1 rounded-[6px] bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/5 text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Camera className="w-3 h-3 text-zinc-400" />
                            <span>{tr("Upload icon", "Carica icona")}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        {/* Status Chip */}
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-white/10 text-xs text-zinc-300">
                          <StatusIcon
                            status={
                              currentProject.status === "In Progress"
                                ? "in_progress"
                                : currentProject.status === "Completed"
                                ? "done"
                                : "todo"
                            }
                            className="w-3.5 h-3.5"
                          />
                          <span>{translateTerm(currentProject.status)}</span>
                        </div>

                        {/* Priority Chip */}
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-white/10 text-xs text-zinc-300">
                          <PriorityIcon
                            priority={currentProject.priority}
                            className="w-3.5 h-3.5"
                          />
                          <span className="capitalize">
                            {translateTerm(
                              currentProject.priority.charAt(0).toUpperCase() +
                                currentProject.priority.slice(1)
                            )}
                          </span>
                        </div>

                        {/* Target Date Chip */}
                        {currentProject.targetDate && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-white/10 text-xs text-zinc-300">
                            <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                            <span>{currentProject.targetDate}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Summary Block */}
                  {currentProject.summary && (
                    <div className="p-3.5 rounded-[8px] bg-zinc-900/60 border border-white/5 text-sm text-zinc-300 leading-relaxed">
                      {currentProject.summary}
                    </div>
                  )}

                  {/* Description */}
                  {currentProject.description && (
                    <div className="text-xs text-zinc-400 leading-relaxed whitespace-pre-line">
                      {currentProject.description}
                    </div>
                  )}

                  {/* 3. Milestones Roadmap */}
                  {currentProject.milestones && currentProject.milestones.length > 0 && (
                    <div className="flex flex-col gap-3 pt-2">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-zinc-200">
                          {tf("Milestones and Roadmap ({count})", "Milestone e Roadmap ({count})", {
                            count: currentProject.milestones.length,
                          })}
                        </h2>
                      </div>
                      <div className="space-y-1.5">
                        {currentProject.milestones.map((ms, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2.5 rounded-[8px] bg-zinc-900/40 border border-white/5 text-xs text-zinc-300"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={cn(
                                  "w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0",
                                  ms.completed
                                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400"
                                    : "border-white/20 text-transparent"
                                )}
                              >
                                {ms.completed && <Check className="w-3 h-3" />}
                              </div>
                              <span
                                className={cn(
                                  "truncate",
                                  ms.completed && "line-through text-zinc-500"
                                )}
                              >
                                {ms.name}
                              </span>
                            </div>
                            {ms.targetDate && (
                              <div className="flex items-center gap-1 text-[11px] text-zinc-500 shrink-0 font-mono ml-2">
                                <Clock className="w-3 h-3 text-zinc-600" />
                                <span>{ms.targetDate}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 4. Issues & Tasks */}
                  {currentProject.issues && currentProject.issues.length > 0 && (
                    <div className="flex flex-col gap-3 pt-2">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-zinc-200">
                          {tf("Tasks and Issues ({count})", "Attività e Issue ({count})", {
                            count: currentProject.issues.length,
                          })}
                        </h2>
                      </div>
                      <div className="space-y-1.5">
                        {currentProject.issues.map((iss, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2.5 rounded-[8px] bg-zinc-900/40 border border-white/5 text-xs text-zinc-300"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <StatusIcon status={iss.status} className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{iss.title}</span>
                              {iss.labels && iss.labels.length > 0 && (
                                <div className="hidden sm:flex items-center gap-1 ml-1 shrink-0">
                                  {iss.labels.map((lbl, lIdx) => (
                                    <span
                                      key={lIdx}
                                      className="px-1.5 py-0.2 rounded bg-zinc-800 text-[10px] text-zinc-400"
                                    >
                                      {lbl}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0 ml-2">
                              {iss.estimate && (
                                <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400">
                                  {iss.estimate} pt
                                </span>
                              )}
                              <PriorityIcon priority={iss.priority} className="w-3.5 h-3.5" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center text-zinc-500">
                <DocumentText className="w-12 h-12 mb-3 stroke-[1.2] text-zinc-600" />
                <p className="text-sm font-medium text-zinc-400">{tr("No project detected", "Nessun progetto rilevato")}</p>
                <p className="text-xs mt-1 max-w-sm">
                  {tr(
                    "Write or paste a Markdown specification in the editor to view the instant preview.",
                    "Scrivi o incolla una specifica in formato Markdown nell'editor per visualizzare l'anteprima istantanea."
                  )}
                </p>
              </div>
            )}
          </div>

          {/* 3. Floating Import CTA Docked Over Preview */}
          <div className="absolute bottom-6 right-6 z-30 pointer-events-auto">
            <button
              type="button"
              onClick={handleImport}
              disabled={isImporting || parsedList.length === 0}
              className="px-5 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-black font-semibold text-xs shadow-2xl flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer border border-white/20 disabled:opacity-50 disabled:pointer-events-none"
            >
              {isImporting ? (
                <>
                  <Loader className="w-4 h-4 animate-spin text-black" />
                  <span>{tr("Importing...", "Importazione in corso...")}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-black" />
                  <span>
                    {parsedList.length > 1
                      ? tf("Import {count} projects into workspace", "Importa {count} progetti nel workspace", {
                          count: parsedList.length,
                        })
                      : tr("Import project into workspace", "Importa progetto nel workspace")}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-black" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Hidden file input for direct icon image selection */}
      <input
        ref={iconFileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleIconDirectUpload(e.target.files[0]);
          }
        }}
        className="hidden"
      />

      {/* Project Icon Customization Modal */}
      {showIconPicker && (
        <ProjectIconPicker
          isOpen={showIconPicker}
          onClose={() => setShowIconPicker(false)}
          icon={currentProject?.icon}
          iconBg={currentProject?.iconBg}
          iconColor={currentProject?.iconColor}
          projectName={currentProject?.name || tr("Project", "Progetto")}
          onSave={(customization) => {
            setHasEdited(true);
            updateProjectIconInMarkdown(
              customization.icon,
              customization.iconBg,
              customization.iconColor
            );
            addToast({
              title: tr("Project icon updated", "Icona progetto aggiornata"),
              type: "success",
            });
          }}
        />
      )}

      {/* Project Cover Customization Modal */}
      {showCoverPicker && (
        <ProjectCoverPicker
          isOpen={showCoverPicker}
          onClose={() => setShowCoverPicker(false)}
          currentCoverUrl={currentProject?.coverUrl}
          currentCoverGradient={currentProject?.coverGradient}
          onSave={(cover) => {
            setHasEdited(true);
            updateProjectCoverInMarkdown(cover.coverUrl, cover.coverGradient);
            addToast({
              title: tr("Project cover updated", "Copertina progetto aggiornata"),
              type: "success",
            });
          }}
        />
      )}
    </div>
  );
}
