import type {
  AccountRole,
  ClientRecord,
  IssueAttachment,
  IssuePriority,
  IssueStatus,
  NodeConnection,
  NodeProviderId,
  NodeStepCondition,
  ProjectLink,
  ProjectMember,
  ProjectStatus,
  ProjectUpdate,
  UserAvailabilityStatus,
} from "@/types";
import type { ProjectIconKey } from "./ProjectSquircleBadge";

export interface DemoUser {
  id: string;
  name: string;
  handle: string;
  initials: string;
  role: string;
  roleLevel?: AccountRole;
  avatarUrl?: string | null;
  email?: string;
  department?: string | null;
  title?: string | null;
  bio?: string | null;
  location?: string | null;
  timezone?: string | null;
  phone?: string | null;
  github?: string | null;
  twitter?: string | null;
  website?: string | null;
  coverUrl?: string | null;
  coverGradient?: string | null;
  availabilityStatus?: UserAvailabilityStatus | null;
  statusText?: string | null;
  lastSeenAt?: string | null;
}

export interface DemoMilestone {
  id: string;
  name: string;
  targetDate: string;
  completed: boolean;
}

export interface DemoProject {
  id: string;
  identifier: string;
  slug?: string;
  name: string;
  summary: string;
  description?: string;
  coverUrl: string;
  coverGradient?: string | null;
  iconKey: ProjectIconKey;
  icon?: string | null;
  iconBg?: string | null;
  iconColor?: string | null;
  status: ProjectStatus;
  priority: IssuePriority;
  leadId: string;
  memberIds: string[];
  projectMembers?: ProjectMember[];
  startDate?: string | null;
  targetDate: string;
  repoUrl?: string;
  links?: ProjectLink[];
  updates?: ProjectUpdate[];
  parentProjectId?: string | null;
  relatedProjectIds?: string[];
  clientId?: string | null;
  clientIds?: string[];
  milestones: DemoMilestone[];
}

export interface DemoIssue {
  id: string;
  identifier: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  projectId: string | null;
  assigneeId: string | null;
  label: string;
  dueDate: string | null;
  attachments?: IssueAttachment[];
  comments: Array<{
    id: string;
    authorName: string;
    body: string;
    createdAt: string;
  }>;
}

export interface DemoCostRow {
  id: string;
  projectId: string;
  type: "material" | "labor" | "cost" | "revenue";
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  vatRate: number;
  clientId?: string | null;
  counterparty: string;
  counterpartyVat?: string | null;
  docStatus: "draft" | "synced";
  docNumber?: string;
  externalDocUrl?: string | null;
  date: string;
}

export interface DemoNodeStep {
  id: string;
  provider: NodeProviderId;
  action: string;
  label: string;
  connectionId?: string | null;
  connectionName?: string | null;
  customLogoUrl?: string | null;
  params?: Record<string, string | number | boolean | null>;
  continueOnError?: boolean;
  retryCount?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  condition?: NodeStepCondition | null;
}

export interface DemoNodeItem {
  id: string;
  name: string;
  description?: string | null;
  enabled: boolean;
  projectId: string | null;
  triggerProvider: NodeProviderId;
  triggerEvent: string;
  triggerLabel: string;
  triggerConnectionId?: string | null;
  triggerConnectionName?: string | null;
  triggerCustomLogoUrl?: string | null;
  triggerConfig?: Record<string, unknown>;
  steps: DemoNodeStep[];
  runCount: number;
  avgDurationMs: number;
  lastRun: string;
  inboundUrl?: string;
}

export interface DemoPluginConnection {
  id: string;
  connectionId?: string;
  provider: NodeProviderId;
  name: string;
  category: "Comunicazione" | "Email" | "Costi e Fisco" | "Sviluppo" | "Storage" | "Automazione";
  connected: boolean;
  native?: boolean;
  hint?: string;
  status?: "active" | "paused" | "error";
  lastTestedAt?: string | null;
  lastError?: string | null;
  customLogoUrl?: string | null;
  detail: string;
  triggersCount: number;
  actionsCount: number;
  instances?: NodeConnection[];
  connectionsCount?: number;
}

export type DemoRunSpanStatus = "pending" | "running" | "success" | "failed" | "skipped";

export interface DemoRunSpan {
  id: string;
  provider: NodeProviderId;
  operation: string;
  startMs: number;
  durationMs: number;
  status: DemoRunSpanStatus;
  detail: string;
  logs?: string[];
  error?: string | null;
  output?: unknown;
}

export interface DemoNodeRunItem {
  id: string;
  nodeId?: string;
  nodeName: string;
  providers: NodeProviderId[];
  trigger: string;
  status: DemoRunSpanStatus;
  durationMs: number;
  executedAt: string;
  summary: string;
  spans: DemoRunSpan[];
}

export const DEMO_COVER_PRESETS: Array<{ id: string; label: string; url: string }> = [
  { id: "chrono", label: "Cronometro Titanio", url: "/demo-covers/chrono.jpg" },
  { id: "everything", label: "Prisma Ossidiana", url: "/demo-covers/everything.jpg" },
  { id: "verdant", label: "Cemento Brutalista", url: "/demo-covers/verdant.jpg" },
  { id: "keystone", label: "Alluminio CNC", url: "/demo-covers/keystone.jpg" },
  { id: "impianto", label: "Moduli Industriali", url: "/demo-covers/impianto.jpg" },
];

export const DEMO_USERS: DemoUser[] = [
  {
    id: "u-1",
    name: "Cristiano Bleve",
    handle: "cristiano",
    initials: "CB",
    role: "Owner",
    roleLevel: "owner",
    title: "Founder e System Architect",
    department: "Engineering",
    email: "cristiano@chrono.local",
    phone: "+39 02 9475 1100",
    location: "Milano, Italia",
    timezone: "Europe/Rome (UTC+1)",
    bio: "Architettura Chrono, sincronizzazione Rust locale, automazioni Nodes e contabilità commesse.",
    github: "cristianobleve",
    website: "https://chrono.cristianobleve.com",
    availabilityStatus: "online",
    statusText: "Operativo su rilascio v2.1",
  },
  {
    id: "u-2",
    name: "Marco Conti",
    handle: "mconti",
    initials: "MC",
    role: "Backend",
    roleLevel: "admin",
    title: "Senior Backend Engineer",
    department: "Engineering",
    email: "marco.conti@chrono.local",
    phone: "+39 02 9475 1122",
    location: "Torino, Italia",
    timezone: "Europe/Rome (UTC+1)",
    bio: "API Next.js, Postgres RLS e integrazioni con Fatture in Cloud.",
    github: "mconti-dev",
    availabilityStatus: "away",
    statusText: "Rientro alle 16:30",
  },
  {
    id: "u-3",
    name: "Elena Ferri",
    handle: "eferri",
    initials: "EF",
    role: "Ops e Amministrazione",
    roleLevel: "member",
    title: "Operations Specialist",
    department: "Operations",
    email: "elena.ferri@chrono.local",
    phone: "+39 06 8821 4401",
    location: "Roma, Italia",
    timezone: "Europe/Rome (UTC+1)",
    bio: "Coordinamento fornitori, DDT e pianificazione cantieri.",
    availabilityStatus: "busy",
    statusText: "Revisione DDT fino alle 18",
  },
];

export const INITIAL_DEMO_PROJECTS: DemoProject[] = [
  {
    id: "p-chrono",
    identifier: "PRJ-321",
    slug: "chrono",
    name: "chrono",
    summary: "Piattaforma project tracking ad alta densita con sync locale Rust, Nodes a plugin, costi/DDT e moduli ExtPackets integrati.",
    description:
      "Chrono gestisce roadmap, issue, trace esecuzioni Nodes, contabilità commessa con DDT esportabile e visualizzatori PDF/Media integrati.\n\n- Demone locale Rust su `127.0.0.1:4789` con upload WebP su bucket Supabase `chrono-media`.\n- Motore Nodes orchestrato con 25 connettori, Custom Tool con logo personalizzato e firme HMAC SHA-256.\n- Pacchetti `@cristianobleve/*` caricati in modo asincrono al posto dei visualizzatori standard browser.",
    coverUrl: "/demo-covers/chrono.jpg",
    iconKey: "chrono",
    status: "In Progress",
    priority: "urgent",
    leadId: "u-1",
    memberIds: ["u-1", "u-2", "u-3"],
    targetDate: "2026-12-30",
    repoUrl: "https://github.com/cristianobleve/chrono",
    links: [
      { id: "lnk-c1", title: "Repository GitHub Chrono", url: "https://github.com/cristianobleve/chrono", category: "github" },
      { id: "lnk-c2", title: "Portale Web Chrono", url: "https://chrono.cristianobleve.com", category: "web" },
    ],
    milestones: [
      { id: "m-1", name: "API v1 e Media Proxy", targetDate: "2026-12-25", completed: true },
      { id: "m-2", name: "Motore Nodes e Costi/DDT", targetDate: "2026-12-28", completed: true },
      { id: "m-3", name: "Moduli ExtPackets Async e Home Progetto", targetDate: "2026-12-30", completed: true },
      { id: "m-3b", name: "Documentazione connettori Custom Nodes", targetDate: "2027-01-04", completed: false },
    ],
  },
  {
    id: "p-extpackets",
    identifier: "PRJ-316",
    slug: "extpackets",
    name: "ExtPackets",
    summary: "Pacchetti modulari headless/UI per Player video HLS/DASH, Audio Waveform, Lightbox, Uploader chunked, PdfVisualizer e PdfCompiler.",
    description: "Libreria multipacket su npm `@cristianobleve/*` ottimizzata per caricamento asincrono senza dipendenze pesanti sul bundle iniziale.",
    coverUrl: "/demo-covers/keystone.jpg",
    iconKey: "everything",
    status: "Completed",
    priority: "high",
    leadId: "u-1",
    memberIds: ["u-1", "u-2"],
    targetDate: "2026-12-27",
    repoUrl: "https://extpackets.cristianobleve.com/docs",
    links: [
      { id: "lnk-ep1", title: "ExtPackets Docs & llms.txt", url: "https://extpackets.cristianobleve.com/docs", category: "docs" },
    ],
    milestones: [
      { id: "m-ep1", name: "@cristianobleve/player v1.0.24", targetDate: "2026-12-20", completed: true },
      { id: "m-ep2", name: "PdfVisualizer & PdfCompiler", targetDate: "2026-12-27", completed: true },
    ],
  },
  {
    id: "p-everything",
    identifier: "PRJ-320",
    slug: "everything",
    name: "Everything",
    summary: "Motore di ricerca locale in Rust per codice, configurazioni, Markdown e PDF con indice ibrido BM25.",
    coverUrl: "/demo-covers/everything.jpg",
    iconKey: "everything",
    status: "Completed",
    priority: "medium",
    leadId: "u-1",
    memberIds: ["u-1"],
    targetDate: "2026-12-22",
    milestones: [
      { id: "m-4", name: "Indicizzazione BM25 + semantica", targetDate: "2026-12-18", completed: true },
      { id: "m-5", name: "Tray Windows e hotkey globale", targetDate: "2026-12-22", completed: true },
    ],
  },
  {
    id: "p-verdant",
    identifier: "PRJ-319",
    slug: "verdant-studio",
    name: "Verdant Studio",
    summary: "Compilatore token editoriali e pipeline icone SVG per build statiche ad alta leggibilità.",
    coverUrl: "/demo-covers/verdant.jpg",
    iconKey: "verdant",
    status: "In Progress",
    priority: "medium",
    leadId: "u-2",
    memberIds: ["u-2", "u-1"],
    targetDate: "2027-01-08",
    clientId: "cli-verdi",
    milestones: [
      { id: "m-6", name: "CLI export CSS variables", targetDate: "2027-01-03", completed: true },
      { id: "m-7", name: "Plugin Figma sync", targetDate: "2027-01-08", completed: false },
    ],
  },
  {
    id: "p-keystone",
    identifier: "PRJ-318",
    slug: "keystone-vault",
    name: "Keystone Vault",
    summary: "Sincronizzazione cifrata zero-knowledge AES-GCM per variabili ambiente e segreti CLI tra workstation.",
    coverUrl: "/demo-covers/keystone.jpg",
    iconKey: "keystone",
    status: "Planned",
    priority: "urgent",
    leadId: "u-2",
    memberIds: ["u-2", "u-3"],
    targetDate: "2027-01-15",
    milestones: [
      { id: "m-8", name: "Rotazione chiavi AES-GCM", targetDate: "2027-01-10", completed: false },
    ],
  },
  {
    id: "p-cantiere",
    identifier: "PRJ-317",
    slug: "impianto-sede-nord",
    name: "Impianto Sede Nord",
    summary: "Commessa cablaggio rete, quadro principale e gestione DDT verso Fatture in Cloud e PdfCompiler.",
    coverUrl: "/demo-covers/impianto.jpg",
    iconKey: "impianto",
    status: "In Progress",
    priority: "high",
    leadId: "u-3",
    memberIds: ["u-3", "u-1"],
    targetDate: "2027-01-05",
    clientId: "cli-impianti",
    milestones: [
      { id: "m-9", name: "Fornitura materiali e cablaggio", targetDate: "2026-12-29", completed: true },
      { id: "m-10", name: "Collaudo ed emissione DDT", targetDate: "2027-01-05", completed: false },
    ],
  },
  {
    id: "p-clavis",
    identifier: "PRJ-315",
    slug: "clavis-drm",
    name: "Clavis DRM",
    summary: "Servizio di licensing Widevine / FairPlay / ClearKey e firma manifest HLS edge per player client.",
    coverUrl: "/demo-covers/chrono.jpg",
    iconKey: "keystone",
    status: "In Progress",
    priority: "high",
    leadId: "u-1",
    memberIds: ["u-1", "u-2"],
    targetDate: "2027-01-18",
    milestones: [
      { id: "m-cl1", name: "Token ClearKey effimeri JWT", targetDate: "2027-01-09", completed: true },
      { id: "m-cl2", name: "Key rotation worker Cloudflare", targetDate: "2027-01-18", completed: false },
    ],
  },
  {
    id: "p-chronodiff",
    identifier: "PRJ-314",
    slug: "chronodiff",
    name: "ChronoDiff",
    summary: "Ispettore semantico AST multi-linguaggio per PR GitHub/GitLab con webhook verso Chrono issues.",
    coverUrl: "/demo-covers/everything.jpg",
    iconKey: "chrono",
    status: "In Progress",
    priority: "medium",
    leadId: "u-2",
    memberIds: ["u-2", "u-1"],
    targetDate: "2027-01-22",
    milestones: [
      { id: "m-cd1", name: "Parser AST Rust/TS", targetDate: "2027-01-12", completed: true },
    ],
  },
  {
    id: "p-paperlens",
    identifier: "PRJ-313",
    slug: "paperlens-ocr",
    name: "PaperLens OCR",
    summary: "Estrazione automatizzata righe DDT, fatture XML e codici fiscali integrata con Gemini e PdfVisualizer.",
    coverUrl: "/demo-covers/verdant.jpg",
    iconKey: "verdant",
    status: "In Progress",
    priority: "high",
    leadId: "u-3",
    memberIds: ["u-3", "u-1"],
    targetDate: "2027-01-29",
    milestones: [
      { id: "m-pl1", name: "Pipeline regex CF / P.IVA / IBAN", targetDate: "2027-01-14", completed: true },
    ],
  },
  {
    id: "p-findb",
    identifier: "PRJ-312",
    slug: "findb-core",
    name: "FindB Core",
    summary: "Database indicizzato in memoria per ricerca instantanea su anagrafiche clienti e tracciati contabili.",
    coverUrl: "/demo-covers/keystone.jpg",
    iconKey: "keystone",
    status: "Completed",
    priority: "low",
    leadId: "u-2",
    memberIds: ["u-2"],
    targetDate: "2026-12-19",
    milestones: [
      { id: "m-fb1", name: "Motore query sub-millisecondo", targetDate: "2026-12-19", completed: true },
    ],
  },
  {
    id: "p-mailapp",
    identifier: "PRJ-311",
    slug: "mailapp-smtp",
    name: "MailApp Relay",
    summary: "Client e gateway SMTP STARTTLS/TLS cifrato con audit DKIM, inoltri webhook e template DDT.",
    coverUrl: "/demo-covers/impianto.jpg",
    iconKey: "chrono",
    status: "In Progress",
    priority: "medium",
    leadId: "u-1",
    memberIds: ["u-1", "u-3"],
    targetDate: "2027-02-02",
    milestones: [
      { id: "m-ma1", name: "Verifica STARTTLS 587 & cipher AES-256-GCM", targetDate: "2026-12-27", completed: true },
    ],
  },
  {
    id: "p-ittools",
    identifier: "PRJ-310",
    slug: "it-tools-web",
    name: "IT-Tools Web",
    summary: "Raccolta utilita client-side per ispezione JWT, HMAC SHA-256, JSON Schema e debugging payload webhook.",
    coverUrl: "/demo-covers/everything.jpg",
    iconKey: "everything",
    status: "Planned",
    priority: "low",
    leadId: "u-2",
    memberIds: ["u-2"],
    targetDate: "2027-02-14",
    milestones: [],
  },
];

export const INITIAL_DEMO_ISSUES: DemoIssue[] = [
  {
    id: "iss-1",
    identifier: "CHR-24",
    title: "Unificare workspace dentro cornice rialzata Plane con cold-start async",
    description: "Precaricamento SMTP, membri, API keys e catalogo 25 connettori a inizio sessione senza slittamenti di larghezza.",
    status: "done",
    priority: "urgent",
    projectId: "p-chrono",
    assigneeId: "u-1",
    label: "Performance",
    dueDate: "27 dic",
    comments: [
      {
        id: "c-1",
        authorName: "Cristiano Bleve",
        body: "Preload completo SMTP/API Keys attivo e vista Home impostata di default sui progetti.",
        createdAt: "1 ora fa",
      },
    ],
  },
  {
    id: "iss-2",
    identifier: "CHR-25",
    title: "Sostituire visualizzatori standard browser con ExtPackets async",
    description: "Caricamento lazy di PdfVisualizer, PdfCompiler, ExtPlayer, ExtAudio, ExtLightbox ed ExtUploader verso chrono-media.",
    status: "in_progress",
    priority: "high",
    projectId: "p-chrono",
    assigneeId: "u-1",
    label: "ExtPackets",
    dueDate: "28 dic",
    comments: [],
  },
  {
    id: "iss-3",
    identifier: "CHR-26",
    title: "Esposizione stack e modale dettaglio flussi Nodes con Custom Tool logo",
    description: "Rendere cliccabile ogni flusso nella lista, mostrare loghi/stack esteso e guida Custom Nodes completa.",
    status: "in_progress",
    priority: "medium",
    projectId: "p-chrono",
    assigneeId: "u-2",
    label: "Nodes",
    dueDate: "29 dic",
    comments: [],
  },
  {
    id: "iss-4",
    identifier: "CHR-27",
    title: "Verifica bozza DDT in PdfVisualizer e firma digitale con PdfCompiler",
    description: "Controllare generazione PDF reale con pdf-lib, rilevamento P.IVA e invio verso Fatture in Cloud / SDI.",
    status: "todo",
    priority: "high",
    projectId: "p-cantiere",
    assigneeId: "u-3",
    label: "Amministrazione",
    dueDate: "30 dic",
    comments: [],
  },
  {
    id: "iss-5",
    identifier: "CHR-28",
    title: "Pubblicare @cristianobleve/pdfcompiler con esportazione moduli AcroForm",
    description: "Integrare worker self-hosted /workers/pdf.worker.min.mjs per rendering locale.",
    status: "done",
    priority: "high",
    projectId: "p-extpackets",
    assigneeId: "u-1",
    label: "Release",
    dueDate: "27 dic",
    comments: [],
  },
  {
    id: "iss-6",
    identifier: "CHR-29",
    title: "Collegamento webhook GitHub/Vercel verso Slack e Discord Changelog",
    description: "Attivare propagazione automatica dei deployment READY verso i canali operativi.",
    status: "todo",
    priority: "medium",
    projectId: "p-chronodiff",
    assigneeId: "u-2",
    label: "DevOps",
    dueDate: "3 gen",
    comments: [],
  },
  {
    id: "iss-7",
    identifier: "CHR-30",
    title: "Estrazione CF/P.IVA su PaperLens via ExtPackets PDF",
    description: "Collegare trigger pdf.analyzed all'azione Estrattore AI + create_cost_entry.",
    status: "backlog",
    priority: "high",
    projectId: "p-paperlens",
    assigneeId: "u-3",
    label: "OCR",
    dueDate: "8 gen",
    comments: [],
  },
];

export const INITIAL_DEMO_CLIENTS: ClientRecord[] = [
  {
    id: "cli-impianti",
    workspaceId: "demo-ws",
    clientType: "company",
    status: "active",
    name: "Impianti Nord S.r.l.",
    legalForm: "S.r.l.",
    vatNumber: "IT08452190152",
    taxCode: "08452190152",
    sdiCode: "KRRH6B9",
    pec: "impiantinord@pec.it",
    email: "amministrazione@impiantinord.it",
    phone: "+39 02 9184520",
    website: "https://siemens.com",
    domain: "siemens.com",
    addressStreet: "Via Giovanni da Procida 24",
    addressZip: "20149",
    addressCity: "Milano",
    addressProvince: "MI",
    addressCountry: "IT",
    atecoCode: "43.21.01",
    logoUrl: "https://www.google.com/s2/favicons?domain=siemens.com&sz=128",
    notes: "Pagamento 30gg DFFM. Riferimento DDT cantiere sede Milano Nord.",
    contacts: [
      {
        id: "cnt-1",
        name: "Ing. Lorenzo Ferri",
        role: "Responsabile Impianti",
        email: "l.ferri@impiantinord.it",
        phone: "+39 348 9912041",
        isPrimary: true,
      },
      {
        id: "cnt-2",
        name: "Sara Conti",
        role: "Ufficio Amministrazione",
        email: "s.conti@impiantinord.it",
        phone: "+39 02 9184522",
      },
    ],
    createdAt: "2026-12-15T09:00:00Z",
    updatedAt: "2026-12-27T12:00:00Z",
  },
  {
    id: "cli-verdi",
    workspaceId: "demo-ws",
    clientType: "company",
    status: "active",
    name: "Studio Architettura Verdi S.r.l.",
    legalForm: "S.r.l. STP",
    vatNumber: "IT04129850961",
    taxCode: "04129850961",
    sdiCode: "M5UXCR1",
    pec: "studioverdi@legalmail.it",
    email: "progetti@studioverdi.it",
    phone: "+39 011 5409812",
    website: "https://figma.com",
    domain: "figma.com",
    addressStreet: "Corso Vittorio Emanuele II 68",
    addressZip: "10121",
    addressCity: "Torino",
    addressProvince: "TO",
    addressCountry: "IT",
    logoUrl: "https://www.google.com/s2/favicons?domain=figma.com&sz=128",
    contacts: [
      {
        id: "cnt-3",
        name: "Arch. Giulia Verdi",
        role: "Partner & Design Lead",
        email: "g.verdi@studioverdi.it",
        phone: "+39 347 1102944",
        isPrimary: true,
      },
    ],
    createdAt: "2026-12-18T11:20:00Z",
    updatedAt: "2026-12-26T16:10:00Z",
  },
  {
    id: "cli-bianchi",
    workspaceId: "demo-ws",
    clientType: "individual",
    status: "active",
    name: "Marco Bianchi",
    firstName: "Marco",
    lastName: "Bianchi",
    companyClientId: "cli-impianti",
    companyRole: "Direttore Lavori",
    taxCode: "BNCMRC81C14F205Z",
    email: "m.bianchi@impiantinord.it",
    phone: "+39 335 8810234",
    addressStreet: "Viale Certosa 105",
    addressZip: "20151",
    addressCity: "Milano",
    addressProvince: "MI",
    addressCountry: "IT",
    contacts: [],
    createdAt: "2026-12-20T08:00:00Z",
    updatedAt: "2026-12-26T10:00:00Z",
  },
  {
    id: "cli-neri",
    workspaceId: "demo-ws",
    clientType: "individual",
    status: "prospect",
    name: "Elena Neri",
    firstName: "Elena",
    lastName: "Neri",
    vatNumber: "IT09811420963",
    taxCode: "NRELNE90M55H501T",
    sdiCode: "0000000",
    pec: "elena.neri@pec.it",
    email: "elena@nericonsulenza.it",
    phone: "+39 340 7741290",
    addressStreet: "Via Flaminia 42",
    addressZip: "00196",
    addressCity: "Roma",
    addressProvince: "RM",
    addressCountry: "IT",
    notes: "Consulente indipendente in regime forfettario",
    contacts: [],
    createdAt: "2026-12-22T14:30:00Z",
    updatedAt: "2026-12-27T09:15:00Z",
  },
];

export const INITIAL_DEMO_COSTS: DemoCostRow[] = [
  {
    id: "cost-1",
    projectId: "p-cantiere",
    type: "material",
    description: "Cavo schermato Cat.6A matassa 305m",
    quantity: 3,
    unit: "pz",
    unitPrice: 148,
    vatRate: 22,
    clientId: "cli-impianti",
    counterparty: "Impianti Nord S.r.l.",
    counterpartyVat: "IT08452190152",
    docStatus: "synced",
    docNumber: "DDT-20261226-104",
    date: "2026-12-26",
  },
  {
    id: "cost-2",
    projectId: "p-cantiere",
    type: "material",
    description: "Armadio rack 19\" 12U con patch panel",
    quantity: 1,
    unit: "pz",
    unitPrice: 390,
    vatRate: 22,
    clientId: "cli-impianti",
    counterparty: "Impianti Nord S.r.l.",
    counterpartyVat: "IT08452190152",
    docStatus: "draft",
    date: "2026-12-26",
  },
  {
    id: "cost-3",
    projectId: "p-cantiere",
    type: "labor",
    description: "Installazione e certificazione prese di rete",
    quantity: 12,
    unit: "ore",
    unitPrice: 55,
    vatRate: 22,
    clientId: "cli-impianti",
    counterparty: "Impianti Nord S.r.l.",
    counterpartyVat: "IT08452190152",
    docStatus: "draft",
    date: "2026-12-26",
  },
  {
    id: "cost-4",
    projectId: "p-chrono",
    type: "cost",
    description: "Dominio e certificati infrastruttura annuali",
    quantity: 1,
    unit: "servizio",
    unitPrice: 48,
    vatRate: 22,
    counterparty: "Cloudflare Registrar",
    docStatus: "draft",
    date: "2026-12-25",
  },
];

export const INITIAL_DEMO_CONNECTIONS: NodeConnection[] = [
  {
    id: "dconn-vercel-web",
    workspaceId: "demo-ws",
    provider: "vercel",
    name: "Vercel Frontend Production",
    status: "active",
    authType: "api_key",
    config: {
      identifier: "vercel-frontend-prod",
      projectId: "prj_chrono_web_prod",
    },
    hasCredentials: true,
    credentialHint: "vercel-frontend-prod",
    createdAt: "2026-12-20T09:00:00Z",
    updatedAt: "2026-12-26T18:00:00Z",
  },
  {
    id: "dconn-vercel-docs",
    workspaceId: "demo-ws",
    provider: "vercel",
    name: "Vercel Docs Preview",
    status: "active",
    authType: "api_key",
    config: {
      identifier: "vercel-docs-preview",
      projectId: "prj_chrono_docs_prev",
    },
    hasCredentials: true,
    credentialHint: "vercel-docs-preview",
    createdAt: "2026-12-22T10:30:00Z",
    updatedAt: "2026-12-26T19:15:00Z",
  },
  {
    id: "dconn-discord-main",
    workspaceId: "demo-ws",
    provider: "discord",
    name: "Discord #rilasci",
    status: "active",
    authType: "webhook",
    config: {
      identifier: "discord-rilasci",
    },
    hasCredentials: true,
    credentialHint: "...8k2a",
    createdAt: "2026-12-18T11:00:00Z",
    updatedAt: "2026-12-26T16:40:00Z",
  },
  {
    id: "dconn-slack-ops",
    workspaceId: "demo-ws",
    provider: "slack",
    name: "Slack #operazioni",
    status: "active",
    authType: "webhook",
    config: {
      identifier: "slack-operazioni",
      channel: "#operazioni",
    },
    hasCredentials: true,
    credentialHint: "#operazioni",
    createdAt: "2026-12-19T08:00:00Z",
    updatedAt: "2026-12-26T15:10:00Z",
  },
  {
    id: "dconn-gmail-ops",
    workspaceId: "demo-ws",
    provider: "gmail",
    name: "Gmail Fornitori",
    status: "active",
    authType: "oauth2",
    config: {
      identifier: "gmail-fornitori",
      fromEmail: "ops@azienda.it",
    },
    hasCredentials: true,
    credentialHint: "ops@azienda.it",
    createdAt: "2026-12-19T09:30:00Z",
    updatedAt: "2026-12-26T14:20:00Z",
  },
  {
    id: "dconn-fic-main",
    workspaceId: "demo-ws",
    provider: "fatture_in_cloud",
    name: "Fatture in Cloud Principale",
    status: "active",
    authType: "api_key",
    config: {
      identifier: "fatture-in-cloud-1",
      companyId: "409812",
    },
    hasCredentials: true,
    credentialHint: "...91f4",
    createdAt: "2026-12-20T14:00:00Z",
    updatedAt: "2026-12-26T17:00:00Z",
  },
  {
    id: "dconn-custom-1",
    workspaceId: "demo-ws",
    provider: "custom_tool",
    name: "My Custom Tool #1",
    status: "active",
    authType: "api_key",
    config: {
      identifier: "my-custom-tool-1",
      baseUrl: "https://erp.azienda.it/hooks/magazzino",
      authHeaderName: "X-ERP-Secret",
    },
    hasCredentials: true,
    credentialHint: "my-custom-tool-1",
    createdAt: "2026-12-23T11:00:00Z",
    updatedAt: "2026-12-27T09:00:00Z",
  },
  {
    id: "dconn-custom-2",
    workspaceId: "demo-ws",
    provider: "custom_tool",
    name: "My Custom Tool #2",
    status: "active",
    authType: "api_key",
    config: {
      identifier: "my-custom-tool-2",
      baseUrl: "https://bilancia.cantiere.lan/api/pesate",
      authHeaderName: "Authorization",
    },
    hasCredentials: true,
    credentialHint: "my-custom-tool-2",
    createdAt: "2026-12-24T16:15:00Z",
    updatedAt: "2026-12-27T10:30:00Z",
  },
];

export const INITIAL_DEMO_NODES: DemoNodeItem[] = [
  {
    id: "node-1",
    name: "Aggiornamento Discord & Slack su Issue Completata",
    description: "Quando una issue viene chiusa su Chrono, pubblica changelog su Discord e notifica Slack #operazioni.",
    enabled: true,
    projectId: "p-chrono",
    triggerProvider: "chrono",
    triggerEvent: "issue.completed",
    triggerLabel: "Issue completata",
    steps: [
      {
        id: "st-1",
        provider: "discord",
        action: "send_release_changelog",
        label: "Pubblica Changelog Discord",
        connectionId: "dconn-discord-main",
        connectionName: "Discord #rilasci",
      },
      {
        id: "st-1b",
        provider: "slack",
        action: "post_message",
        label: "Notifica Slack #operazioni",
        connectionId: "dconn-slack-ops",
        connectionName: "Slack #operazioni",
      },
    ],
    runCount: 18,
    avgDurationMs: 142,
    lastRun: "14 min fa",
  },
  {
    id: "node-2",
    name: "Email Fornitore -> AI Parser -> Costi & Bozza DDT",
    description: "Analizza fatture/bolle ricevute via Gmail, salva i costi sul progetto ed esporta su Fatture in Cloud.",
    enabled: true,
    projectId: "p-cantiere",
    triggerProvider: "gmail",
    triggerEvent: "gmail.inbound_email",
    triggerLabel: "Email ricevuta",
    triggerConnectionId: "dconn-gmail-ops",
    triggerConnectionName: "Gmail Fornitori",
    steps: [
      {
        id: "st-2",
        provider: "ai_parser",
        action: "extract_structured_work",
        label: "Estrai righe AI",
      },
      {
        id: "st-3",
        provider: "chrono",
        action: "create_cost_entry",
        label: "Salva costo commessa",
      },
      {
        id: "st-4",
        provider: "fatture_in_cloud",
        action: "create_delivery_note_draft",
        label: "Crea bozza DDT",
        connectionId: "dconn-fic-main",
        connectionName: "Fatture in Cloud Principale",
      },
    ],
    runCount: 6,
    avgDurationMs: 684,
    lastRun: "3 ore fa",
    inboundUrl: "https://chrono.cristianobleve.com/api/nodes/webhooks/node-2",
  },
  {
    id: "node-3",
    name: "Analisi PDF ExtPackets -> DDT Studio & WhatsApp",
    description: "Alla scansione di un PDF in PdfVisualizer prepara il modulo PdfCompiler e invia link su WhatsApp cantiere.",
    enabled: true,
    projectId: "p-cantiere",
    triggerProvider: "extpackets_pdf",
    triggerEvent: "pdf.analyzed",
    triggerLabel: "Documento PDF analizzato",
    steps: [
      {
        id: "st-3a",
        provider: "extpackets_pdf",
        action: "prepare_ddt_compiler_payload",
        label: "Prepara manifest PdfCompiler",
      },
      {
        id: "st-3b",
        provider: "whatsapp",
        action: "send_document_link",
        label: "Inoltra PDF WhatsApp",
      },
    ],
    runCount: 9,
    avgDurationMs: 215,
    lastRun: "35 min fa",
    inboundUrl: "https://chrono.cristianobleve.com/api/nodes/webhooks/node-3",
  },
  {
    id: "node-4",
    name: "Errore Build Vercel -> Ticket Chrono & Purge Cloudflare",
    description: "Se un deploy fallisce su Vercel crea una issue urgente su Chrono e registra l'evento su Supabase.",
    enabled: true,
    projectId: "p-chrono",
    triggerProvider: "vercel",
    triggerEvent: "vercel.deployment_error",
    triggerLabel: "Errore deploy Vercel",
    triggerConnectionId: "dconn-vercel-web",
    triggerConnectionName: "Vercel Frontend Production",
    steps: [
      {
        id: "st-4a",
        provider: "chrono",
        action: "upsert_issue",
        label: "Apri issue urgente",
      },
      {
        id: "st-4b",
        provider: "supabase",
        action: "insert_table_row",
        label: "Log su Postgres",
      },
    ],
    runCount: 4,
    avgDurationMs: 196,
    lastRun: "2 ore fa",
    inboundUrl: "https://chrono.cristianobleve.com/api/nodes/webhooks/node-4",
  },
  {
    id: "node-5",
    name: "Custom Tool ERP Magazzino -> Chrono & XML FatturaPA SDI",
    description: "Connettore custom aziendale con logo personalizzato che sincronizza prelievi magazzino in tracciato XML.",
    enabled: true,
    projectId: "p-cantiere",
    triggerProvider: "custom_tool",
    triggerEvent: "custom.webhook_event",
    triggerLabel: "Evento da Custom Tool",
    triggerConnectionId: "dconn-custom-1",
    triggerConnectionName: "My Custom Tool #1",
    steps: [
      {
        id: "st-5a",
        provider: "chrono",
        action: "create_cost_entry",
        label: "Registra costo",
      },
      {
        id: "st-5b",
        provider: "aruba_sdi",
        action: "generate_fatturapa_xml",
        label: "Genera tracciato SDI",
      },
    ],
    runCount: 11,
    avgDurationMs: 260,
    lastRun: "1 ora fa",
    inboundUrl: "https://chrono.cristianobleve.com/api/nodes/webhooks/node-5",
  },
  {
    id: "node-6",
    name: "Comando Bot Telegram -> Nuova Issue Campo",
    description: "Trasforma messaggi e conferme dai tecnici sul bot Telegram in issue tracciate nel workspace.",
    enabled: false,
    projectId: null,
    triggerProvider: "telegram",
    triggerEvent: "telegram.message",
    triggerLabel: "Messaggio ricevuto",
    steps: [
      {
        id: "st-6a",
        provider: "chrono",
        action: "upsert_issue",
        label: "Crea o aggiorna issue",
      },
    ],
    runCount: 2,
    avgDurationMs: 89,
    lastRun: "2 giorni fa",
    inboundUrl: "https://chrono.cristianobleve.com/api/nodes/webhooks/node-6",
  },
];

export const INITIAL_DEMO_PLUGINS: DemoPluginConnection[] = [
  { id: "pl-chrono", provider: "chrono", name: "Chrono Core", category: "Automazione", connected: true, native: true, detail: "Eventi interni su issue, milestone, progetti, allegati e voci costo.", triggersCount: 8, actionsCount: 5 },
  { id: "pl-ext-pdf", provider: "extpackets_pdf", name: "ExtPackets PDF", category: "Storage", connected: true, native: true, detail: "PdfVisualizer (ispezione ed estrazione CF/P.IVA) e PdfCompiler (moduli e firma).", triggersCount: 2, actionsCount: 2 },
  { id: "pl-ext-media", provider: "extpackets_media", name: "ExtPackets Media", category: "Storage", connected: true, native: true, detail: "Player HLS/MP4, Audio Waveform, Lightbox zoom e Uploader chunked.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-discord", provider: "discord", name: "Discord #rilasci", category: "Comunicazione", connected: true, hint: "...8k2a", detail: "Webhook canale operativo, changelog embed e messaggi con Bot Token.", triggersCount: 2, actionsCount: 3 },
  { id: "pl-slack", provider: "slack", name: "Slack", category: "Comunicazione", connected: true, hint: "#operazioni", detail: "Notifiche su canali Slack, blocchi progetto e slash command.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-telegram", provider: "telegram", name: "Telegram Bot Campo", category: "Comunicazione", connected: false, detail: "Segnalazioni rapide da mobile, invio PDF e comandi dal cantiere.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-whatsapp", provider: "whatsapp", name: "WhatsApp Cloud API", category: "Comunicazione", connected: false, detail: "Invio messaggi e link DDT/PDF via Meta Graph API.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-gmail", provider: "gmail", name: "Gmail / Inbound Parse", category: "Email", connected: true, hint: "ops@azienda.it", detail: "Ingresso email ordini e invio notifiche DDT tramite OAuth2 o SMTP.", triggersCount: 1, actionsCount: 2 },
  { id: "pl-smtp", provider: "smtp", name: "SMTP Personalizzato", category: "Email", connected: true, hint: "STARTTLS 587", detail: "Server SMTP cifrato con STARTTLS/TLS per invii e digest.", triggersCount: 0, actionsCount: 2 },
  { id: "pl-fic", provider: "fatture_in_cloud", name: "Fatture in Cloud", category: "Costi e Fisco", connected: true, hint: "...91f4", detail: "Esportazione bozze DDT/fatture e lettura clienti API v2.", triggersCount: 1, actionsCount: 2 },
  { id: "pl-sdi", provider: "aruba_sdi", name: "Fattura Elettronica SDI", category: "Costi e Fisco", connected: true, hint: "FatturaPA v1.2", detail: "Tracciati XML FatturaPA e monitoraggio ricevute di consegna SdI.", triggersCount: 1, actionsCount: 1 },
  { id: "pl-stripe", provider: "stripe", name: "Stripe", category: "Costi e Fisco", connected: false, detail: "Eventi invoice.paid, checkout completati e creazione invoice item.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-ddt", provider: "ddt_pdf", name: "DDT & Rapportini Interno", category: "Costi e Fisco", connected: true, native: true, detail: "Generazione payload DDT, esportazione CSV e stampa tramite PdfVisualizer.", triggersCount: 0, actionsCount: 2 },
  { id: "pl-aiparser", provider: "ai_parser", name: "Estrattore AI", category: "Automazione", connected: true, native: true, detail: "Estrae voci spesa, materiali, stato lavori e sintesi da testi.", triggersCount: 0, actionsCount: 2 },
  { id: "pl-github", provider: "github", name: "GitHub Repository Sync", category: "Sviluppo", connected: true, hint: "cristianobleve/chrono", detail: "Push, Pull Request, Release, apertura issue e repository_dispatch.", triggersCount: 3, actionsCount: 3 },
  { id: "pl-gitlab", provider: "gitlab", name: "GitLab CI/CD", category: "Sviluppo", connected: false, detail: "Webhook Merge Request/Push, creazione ticket e trigger pipeline GitLab.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-linear", provider: "linear", name: "Linear GraphQL", category: "Sviluppo", connected: false, detail: "Sincronizzazione bidirezionale issue e commenti tramite GraphQL API.", triggersCount: 1, actionsCount: 2 },
  { id: "pl-notion", provider: "notion", name: "Notion Workspace", category: "Storage", connected: false, detail: "Creazione record database Notion e blocchi note di avanzamento.", triggersCount: 1, actionsCount: 2 },
  { id: "pl-vercel", provider: "vercel", name: "Vercel Deploy", category: "Sviluppo", connected: true, hint: "Production Hook", detail: "Trigger su build pronte o fallite ed esecuzione Deploy Hook.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-supabase", provider: "supabase", name: "Supabase Postgres & Edge", category: "Sviluppo", connected: true, hint: "PostgREST + Functions", detail: "Database Webhooks, insert PostgREST e invocazione Edge Functions.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-cloudflare", provider: "cloudflare", name: "Cloudflare Edge", category: "Sviluppo", connected: false, detail: "Invalidazione cache CDN (Purge), Logpush Worker e dispatch RPC.", triggersCount: 1, actionsCount: 2 },
  { id: "pl-gdrive", provider: "google_drive", name: "Google Drive", category: "Storage", connected: false, detail: "Creazione cartelle commessa e archiviazione report Markdown su Drive.", triggersCount: 1, actionsCount: 2 },
  { id: "pl-gsheets", provider: "google_sheets", name: "Google Sheets", category: "Storage", connected: false, detail: "Accodamento continuo di spese e consuntivi su foglio condiviso.", triggersCount: 1, actionsCount: 1 },
  { id: "pl-webhook", provider: "webhook", name: "Webhook HTTP / REST", category: "Automazione", connected: true, native: true, detail: "Endpoint HMAC in ingresso e chiamate JSON POST/GET verso sistemi terzi.", triggersCount: 2, actionsCount: 2 },
  { id: "pl-custom", provider: "custom_tool", name: "Custom Tool", category: "Automazione", connected: true, native: true, detail: "Connettore programmabile con endpoint custom, header Auth e logo personalizzato.", triggersCount: 2, actionsCount: 2 },
];

export const INITIAL_DEMO_RUNS: DemoNodeRunItem[] = [
  {
    id: "run-2",
    nodeId: "node-2",
    nodeName: "Email Fornitore -> AI Parser -> Costi & Bozza DDT",
    providers: ["gmail", "ai_parser", "chrono", "fatture_in_cloud"],
    trigger: "gmail.inbound_email",
    status: "success",
    durationMs: 684,
    executedAt: "Oggi, 20:04",
    summary: "Estratte 2 righe materiale, registrato costo su PRJ-317.",
    spans: [
      {
        id: "sp-21",
        provider: "gmail",
        operation: "gmail.inbound_email",
        startMs: 0,
        durationMs: 28,
        status: "success",
        detail: "Payload allegato PDF ricevuto da fornitori@elettroforniture.it",
        logs: [
          "[+0ms] Webhook inbound Gmail validato",
          "[+28ms] Allegato rilevato: ddt-elettroforniture-104.pdf",
        ],
      },
      {
        id: "sp-22",
        provider: "ai_parser",
        operation: "ai_parser.extract_structured_work",
        startMs: 28,
        durationMs: 386,
        status: "success",
        detail: "Estratti 2 articoli (Cat.6A + Armadio Rack) e aliquota 22%",
        logs: [
          "[+28ms] Avvio estrazione strutturata documento",
          "[+414ms] Righe normalizzate: 2 materiali trovati",
        ],
        output: { items: 2, vatRate: 22, totalNet: 640 },
      },
      {
        id: "sp-23",
        provider: "chrono",
        operation: "chrono.create_cost_entry",
        startMs: 414,
        durationMs: 92,
        status: "success",
        detail: "Salvate 2 voci su commessa PRJ-317 Impianto Sede Nord",
        logs: [
          "[+414ms] Scrittura su cost_entries progetto p-cantiere",
          "[+506ms] Record salvati correttamente",
        ],
      },
      {
        id: "sp-24",
        provider: "fatture_in_cloud",
        operation: "fatture_in_cloud.create_delivery_note_draft",
        startMs: 506,
        durationMs: 178,
        status: "success",
        detail: "Creata bozza DDT-20261226-104 via API v2",
        logs: [
          "[+506ms] POST api-v2.fattureincloud.it/c/409812/issued_documents",
          "[+684ms] HTTP 200 OK - Bozza DDT-20261226-104 creata",
        ],
        output: { documentNumber: "DDT-20261226-104", status: "draft" },
      },
    ],
  },
  {
    id: "run-4",
    nodeId: "node-3",
    nodeName: "Analisi PDF ExtPackets -> DDT Studio & WhatsApp",
    providers: ["extpackets_pdf", "whatsapp"],
    trigger: "extpackets_pdf.pdf.analyzed",
    status: "success",
    durationMs: 215,
    executedAt: "Oggi, 19:40",
    summary: "Manifest PdfCompiler pronto e documento notificato al tecnico campo.",
    spans: [
      { id: "sp-41", provider: "extpackets_pdf", operation: "extpackets_pdf.prepare_ddt_compiler_payload", startMs: 0, durationMs: 74, status: "success", detail: "Generato manifest DDT-20261227 per PdfCompiler" },
      { id: "sp-42", provider: "whatsapp", operation: "whatsapp.send_document_link", startMs: 74, durationMs: 141, status: "success", detail: "Documento inviato via Meta Cloud API (+39...)" },
    ],
  },
  {
    id: "run-1",
    nodeId: "node-1",
    nodeName: "Aggiornamento Discord & Slack su Issue Completata",
    providers: ["chrono", "discord", "slack"],
    trigger: "issue.completed (CHR-28)",
    status: "success",
    durationMs: 142,
    executedAt: "Oggi, 23:12",
    summary: "Changelog pubblicato su Discord #rilasci e notificato Slack.",
    spans: [
      { id: "sp-11", provider: "chrono", operation: "chrono.issue.completed", startMs: 0, durationMs: 18, status: "success", detail: "CHR-28 spostata in Completata da Cristiano Bleve" },
      { id: "sp-12", provider: "discord", operation: "discord.send_release_changelog", startMs: 18, durationMs: 68, status: "success", detail: "Embed pubblicato su Discord #rilasci (HTTP 204)" },
      { id: "sp-13", provider: "slack", operation: "slack.post_message", startMs: 86, durationMs: 56, status: "success", detail: "Messaggio consegnato su #operazioni" },
    ],
  },
  {
    id: "run-3",
    nodeId: "node-6",
    nodeName: "Comando Bot Telegram -> Nuova Issue Campo",
    providers: ["telegram", "chrono"],
    trigger: "telegram.message",
    status: "failed",
    durationMs: 89,
    executedAt: "Ieri, 17:41",
    summary: "Bot Token mancante o scaduto nella connessione Telegram.",
    spans: [
      {
        id: "sp-31",
        provider: "telegram",
        operation: "telegram.message",
        startMs: 0,
        durationMs: 24,
        status: "success",
        detail: "Comando /issue ricevuto dal gruppo Squadra Tecnica",
        logs: ["[+0ms] Webhook Telegram ricevuto", "[+24ms] Parsed command /issue"],
      },
      {
        id: "sp-32",
        provider: "chrono",
        operation: "chrono.upsert_issue",
        startMs: 24,
        durationMs: 65,
        status: "failed",
        detail: "Errore verifica firma token Telegram Bot nella connessione",
        error: "HTTP 401 Unauthorized: token Telegram Bot scaduto o non valido nelle credenziali workspace",
        logs: [
          "[+24ms] Caricamento credenziali Telegram dal vault cifrato",
          "[+54ms] Verifica autenticazione webhook bot",
          "[+89ms] Errore 401: verifica firma token fallita",
        ],
      },
    ],
  },
];
