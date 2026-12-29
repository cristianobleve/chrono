import { getRuntimeLanguage, tf, trStatic, type SupportedLanguage } from "@/i18n/translator";

const SAMPLE_PROJECT_MARKDOWN_EN = `# Cloud Infrastructure & Database Migration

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
It includes designing the relational schema on PostgreSQL, enabling Row Level Security (RLS) for multi-tenancy, and tuning composite indexes to keep query latency minimal.

## Milestones
- [x] Milestone 1: Supabase Project Setup and Client SDK (Target: 2026-09-15)
- [ ] Milestone 2: Table Migration and Relational Seed Scripts (Target: 2026-10-15)
- [ ] Milestone 3: Performance Benchmarks and Production Rollout (Target: 2026-11-30)

## Issues
### Setup Supabase Client and Environment Variables
- **Status**: Done
- **Priority**: Urgent
- **Estimate**: 2
- **Labels**: Backend, Security
Install @supabase/supabase-js, set NEXT_PUBLIC_SUPABASE_URL and secret keys in .env.local.

### Define RLS Policies for Multi-Tenancy and Isolation
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: Security, PostgreSQL
Implement "Workspace isolation" policies on all tables scoped by team_id and auth.uid().

### Optimize Composite Indexes for Query Latency
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: Database, Performance
Create indexes on issues and projects to speed up Kanban board loading.
`;

const SAMPLE_PROJECT_MARKDOWN_IT = `# Cloud Infrastructure & Database Migration

> Migrazione completa dell'architettura dati su Supabase PostgreSQL e storage distribuito S3/R2.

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
Questo progetto ha l'obiettivo di modernizzare l'intera pipeline di persistenza dati del workspace.
Include la creazione dello schema relazionale su PostgreSQL, l'abilitazione di Row Level Security (RLS) per la multi-tenancy e l'ottimizzazione degli indici composti per garantire latenze minime.

## Milestones
- [x] Milestone 1: Configurazione Progetto Supabase e Client SDK (Target: 2026-09-15)
- [ ] Milestone 2: Migrazione Tabelle e Script di Seed Relazionale (Target: 2026-10-15)
- [ ] Milestone 3: Benchmark Prestazioni e Rilascio in Produzione (Target: 2026-11-30)

## Issues
### Setup Client Supabase e Variabili d'Ambiente
- **Status**: Done
- **Priority**: Urgent
- **Estimate**: 2
- **Labels**: Backend, Security
Installare @supabase/supabase-js, impostare NEXT_PUBLIC_SUPABASE_URL e chiavi segrete nel file .env.local.

### Definizione Policy RLS per Multi-Tenancy e Isolamento
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: Security, PostgreSQL
Implementare le policy create policy "Workspace isolation" su tutte le tabelle basate su team_id e auth.uid().

### Ottimizzazione Indici Compositi per Latenza Query
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: Database, Performance
Creare indici su issues e projects per velocizzare il caricamento della Kanban board.
`;

const SAMPLE_BULK_PROJECTS_MARKDOWN_EN = `# Cloud Infrastructure & Database Migration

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
Modernize the entire workspace data persistence pipeline with composite indexes and multi-tenant RLS.

## Milestones
- [x] Phase 1: Supabase Setup and Relational Schema (Target: 2026-09-15)
- [ ] Phase 2: Migration Scripts and Latency Benchmarks (Target: 2026-10-30)

## Issues
### Setup Supabase SDK Client and Connection Pooling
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
Strict per-workspace data isolation.

__sep

# AI Autonomous Agent & Neural Router

> Integrated multi-model system for autonomous action execution, summarization, and sprint planning.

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
- [ ] Milestone 1: Function Calling Architecture and Action Tags (Target: 2026-10-10)
- [ ] Milestone 2: Docker Container Support and Local LLMs (Target: 2026-11-20)
- [ ] Milestone 3: End-to-End Testing and Voice Input (Target: 2026-12-15)

## Issues
### Bulk Action Parser and Exclusion Filters
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: AI, Core
Support natural bulk commands and exclusion filters ("all except X").

### Multi-Provider API Key Hub and Custom Endpoints
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: AI, Settings
Configure tokens and custom Docker endpoints (Ollama, vLLM).

__sep

# Squircle Design System & Dark Craft UI

> Full interface refactoring with continuous Lame curves and Sohne typography.

## Metadata
- **Status**: Completed
- **Priority**: Medium
- **Target Date**: 2026-09-30
- **Icon**: layers
- **Icon Color**: #34d399
- **Icon Bg**: #062316
- **Cover**: https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1600&q=80

## Description
Create the Chrono design system with continuous squircle corners, OLED dark color palette, and Sohne Breit display headings.

## Milestones
- [x] Phase 1: CSS Squircle Engine Implementation (Target: 2026-08-30)
- [x] Phase 2: Chrono Vector Logo and Sohne Webfont Integration (Target: 2026-08-31)

## Issues
### Sohne and Sohne Breit Webfont Integration
- **Status**: Done
- **Priority**: High
- **Estimate**: 2
- **Labels**: Design, Typography
Configure @font-face for Buch, Kraftig, Halbfett, Dreiviertelfett, and Breit display weights.

### Standardize ID Badges and Micro-Interactions
- **Status**: Done
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: UI, UX
Adopt the InternalIdBadge component with instant copy and toast notification.
`;

const SAMPLE_BULK_PROJECTS_MARKDOWN_IT = `# Cloud Infrastructure & Database Migration

> Migrazione completa dell'architettura dati su Supabase PostgreSQL e storage distribuito S3/R2.

## Metadata
- **Status**: In Progress
- **Priority**: High
- **Target Date**: 2026-11-30
- **Icon**: database
- **Icon Color**: #38bdf8
- **Icon Bg**: #082f49
- **Cover**: https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80

## Description
Modernizzare l'intera pipeline di persistenza dati del workspace con indici e RLS multi-tenant.

## Milestones
- [x] Fase 1: Configurazione Supabase e Schema Relazionale (Target: 2026-09-15)
- [ ] Fase 2: Script di migrazione e benchmark latenza (Target: 2026-10-30)

## Issues
### Setup Client Supabase SDK e Connection Pooling
- **Status**: Done
- **Priority**: Urgent
- **Estimate**: 3
- **Labels**: Database, Infra
Configurazione di Supabase connection pooling per query concorrenti ad alta frequenza.

### Implementazione Row Level Security (RLS)
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: Security
Isolamento rigido dei dati per singolo workspace.

__sep

# AI Autonomous Agent & Neural Router

> Sistema integrato multi-modello per esecuzione autonoma di azioni, sintesi e pianificazione sprint.

## Metadata
- **Status**: Planned
- **Priority**: Urgent
- **Target Date**: 2026-12-15
- **Icon**: sparkles
- **Icon Color**: #c084fc
- **Icon Bg**: #2e1065
- **Cover**: https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80

## Description
Integrazione di modelli linguistici per orchestrare task e aggiornare lo stato dei progetti direttamente dalla chat.

## Milestones
- [ ] Milestone 1: Architettura Function Calling e Action Tags (Target: 2026-10-10)
- [ ] Milestone 2: Supporto Container Docker e Local LLM (Target: 2026-11-20)
- [ ] Milestone 3: Testing End-to-End e Voice Input (Target: 2026-12-15)

## Issues
### Parser Azioni di Massa e Aggiornamenti con Esclusione
- **Status**: In Progress
- **Priority**: High
- **Estimate**: 5
- **Labels**: AI, Core
Supporto per comandi naturali di massa e filtri di esclusione ("tutti tranne X").

### Multi-Provider API Key Hub e Custom Endpoints
- **Status**: Todo
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: AI, Settings
Configurazione di token e endpoint Docker personalizzati (Ollama, vLLM).

__sep

# Design System Superquadrato & Dark Craft UI

> Refactoring completo dell'interfaccia con curve continue di Lamé e tipografia Söhne.

## Metadata
- **Status**: Completed
- **Priority**: Medium
- **Target Date**: 2026-09-30
- **Icon**: layers
- **Icon Color**: #34d399
- **Icon Bg**: #062316
- **Cover**: https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1600&q=80

## Description
Creazione del design system Chrono ad altissima precisione con angoli superquadrati continui, palette colori oled dark e tipografia Söhne Breit per i titoli.

## Milestones
- [x] Fase 1: Implementazione motore Superquadrato CSS (Target: 2026-08-30)
- [x] Fase 2: Integrazione Logo Vettoriale Chrono e Webfont Söhne (Target: 2026-08-31)

## Issues
### Integrazione Webfont Söhne e Söhne Breit
- **Status**: Done
- **Priority**: High
- **Estimate**: 2
- **Labels**: Design, Typography
Setup di @font-face per i pesi Buch, Kräftig, Halbfett, Dreiviertelfett e Breit per titoli.

### Standardizzazione Badge ID e Micro-animazioni
- **Status**: Done
- **Priority**: Medium
- **Estimate**: 3
- **Labels**: UI, UX
Adozione del nuovo componente InternalIdBadge con copia istantanea e notifica Toast.
`;

export function getSampleProjectMarkdown(lang?: SupportedLanguage): string {
  return tf(
    lang || getRuntimeLanguage(),
    SAMPLE_PROJECT_MARKDOWN_EN,
    SAMPLE_PROJECT_MARKDOWN_IT
  );
}

export function getSampleBulkProjectsMarkdown(lang?: SupportedLanguage): string {
  return tf(
    lang || getRuntimeLanguage(),
    SAMPLE_BULK_PROJECTS_MARKDOWN_EN,
    SAMPLE_BULK_PROJECTS_MARKDOWN_IT
  );
}

export function getProjectTemplateExample(lang?: SupportedLanguage): {
  single: string;
  bulk: string;
} {
  const activeLang = lang || getRuntimeLanguage();
  return {
    single: getSampleProjectMarkdown(activeLang),
    bulk: getSampleBulkProjectsMarkdown(activeLang),
  };
}

export const sampleProjectMarkdown: string = trStatic(
  SAMPLE_PROJECT_MARKDOWN_EN,
  SAMPLE_PROJECT_MARKDOWN_IT
);

export const sampleBulkProjectsMarkdown: string = trStatic(
  SAMPLE_BULK_PROJECTS_MARKDOWN_EN,
  SAMPLE_BULK_PROJECTS_MARKDOWN_IT
);
