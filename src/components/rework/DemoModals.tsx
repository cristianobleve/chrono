"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Code2,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link2,
  Pause,
  Pencil,
  Play,
  Plug,
  Plus,
  Search,
  Trash2,
  Upload,
  Webhook,
  Workflow,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/cloudConfig";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import type {
  ClientRecord,
  GoogleOAuthIdentitySummary,
  GoogleOAuthServiceId,
  IssuePriority,
  IssueStatus,
  NodeConnection,
  NodeProviderId,
  OAuthProviderId,
  ProjectStatus,
} from "@/types";
import {
  CloudflareZoneDiscoveryBar,
  ProviderOAuthAccountPanel,
} from "@/components/nodes/ProviderOAuthControls";
import {
  isProviderOAuthIdClient,
  PROVIDER_OAUTH_UI_META,
} from "@/lib/nodes/providerOAuthClient";
import {
  GoogleOAuthAccountPanel,
  GoogleResourceConfigPanel,
} from "@/components/nodes/GoogleConnectionControls";
import type { NodePluginCatalogEntry } from "@/lib/nodes/types";
import {
  DEMO_COVER_PRESETS,
  type DemoIssue,
  type DemoNodeItem,
  type DemoNodeRunItem,
  type DemoProject,
  type DemoUser,
} from "./demoData";
import {
  CompactDropdown,
  ISSUE_STATUS_META,
  IssueStatusGlyph,
  KbdHint,
  PRIORITY_META,
  PROJECT_STATUS_META,
  PriorityGlyph,
  RunProgressIndicator,
  RwNativeDialog,
  resolveProjectCover,
} from "./SaaSPrimitives";
import { NodeProviderBadge, getProviderDisplayName } from "./NodeProviderIcon";
import { ProjectSquircleBadge, inferProjectIconKey } from "./ProjectSquircleBadge";
import { ClientMultiSelectDropdown } from "./ClientSelector";
import {
  ProjectCoverPicker,
  type SupabaseCoverAsset,
} from "@/components/projects/ProjectCoverPicker";
import { ProjectIconPicker } from "@/components/projects/ProjectIconPicker";
import { cn } from "@/lib/utils";

interface DemoNewIssueModalProps {
  open: boolean;
  projects: DemoProject[];
  users: DemoUser[];
  onClose: () => void;
  onCreate: (issue: DemoIssue) => void;
}

export const DemoNewIssueModal: React.FC<DemoNewIssueModalProps> = ({
  open,
  projects,
  users,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<IssueStatus>("todo");
  const [priority, setPriority] = useState<IssuePriority>("none");
  const [assigneeId, setAssigneeId] = useState<string>(users[0]?.id || "none");
  const [projectId, setProjectId] = useState<string>(projects[0]?.id || "none");

  useEffect(() => {
    if (!open) return;
    if ((!projectId || projectId === "none") && projects[0]?.id) {
      setProjectId(projects[0].id);
    }
    if ((!assigneeId || assigneeId === "none") && users[0]?.id) {
      setAssigneeId(users[0].id);
    }
  }, [open, projects, users, projectId, assigneeId]);

  const statusOptions = (["backlog", "todo", "in_progress", "done"] as const).map((s) => ({
    value: s,
    label: ISSUE_STATUS_META[s].label,
    icon: <IssueStatusGlyph status={s} />,
  }));

  const priorityOptions = (["urgent", "high", "medium", "low", "none"] as const).map((p) => ({
    value: p,
    label: PRIORITY_META[p].label,
    icon: <PriorityGlyph priority={p} />,
  }));

  const assigneeOptions = [
    { value: "none", label: "Non assegnata" },
    ...users.map((u) => ({
      value: u.id,
      label: u.name,
      hint: u.initials,
    })),
  ];

  const projectOptions = [
    { value: "none", label: "Nessun progetto" },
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
  ];

  if (!open) return null;

  const submit = () => {
    if (!title.trim()) return;
    onCreate({
      id: `iss-${Date.now()}`,
      identifier: `CHR-${Math.floor(30 + Math.random() * 60)}`,
      title: title.trim(),
      description: description.trim() || "",
      status,
      priority,
      projectId: projectId === "none" ? null : projectId,
      assigneeId: assigneeId === "none" ? null : assigneeId,
      label: "Core",
      dueDate: null,
      comments: [],
    });
    setTitle("");
    setDescription("");
    onClose();
  };

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rw-new-issue-title"
      maxWidth="38rem"
      alignTop
      className="p-5 sm:p-6 flex flex-col gap-4"
    >
      <div
        className="flex flex-col gap-4"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CompactDropdown
              options={projectOptions}
              value={projectId}
              onChange={setProjectId}
              triggerClassName="min-h-[1.75rem]"
            />
            <span id="rw-new-issue-title" className="text-[12px] text-[#9ea4b0]">
              Nuova issue
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2 py-1">
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titolo dell'issue"
            className="rw-borderless-input rw-font-display w-full bg-transparent text-[19px] font-semibold tracking-tight text-[#f1f3f5] placeholder:text-[#5e6573] focus:outline-none focus-visible:outline-none"
          />
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Scrivi contesto, dettagli tecnici o criteri di accettazione..."
            className="rw-borderless-input w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-[#d4d8e0] placeholder:text-[#5e6573] focus:outline-none focus-visible:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <CompactDropdown
              options={statusOptions}
              value={status}
              onChange={(v) => setStatus(v as IssueStatus)}
              triggerClassName="min-h-[1.75rem]"
              showChevron={false}
            />
            <CompactDropdown
              options={priorityOptions}
              value={priority}
              onChange={(v) => setPriority(v as IssuePriority)}
              triggerClassName="min-h-[1.75rem]"
              showChevron={false}
            />
            <CompactDropdown
              options={assigneeOptions}
              value={assigneeId}
              onChange={setAssigneeId}
              triggerClassName="min-h-[1.75rem]"
              showChevron={false}
            />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[1.875rem] px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              disabled={!title.trim()}
              onClick={submit}
              className="min-h-[1.875rem] px-3.5 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-35 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <span>Crea issue</span>
              <KbdHint className="bg-black/10 border-black/15 text-[#0c0d10]">↵</KbdHint>
            </button>
          </div>
        </div>
      </div>
    </RwNativeDialog>
  );
};

interface DemoCreateNodeModalProps {
  open: boolean;
  projects: DemoProject[];
  connections?: NodeConnection[];
  catalog?: NodePluginCatalogEntry[];
  editingNode?: DemoNodeItem | null;
  onClose: () => void;
  onCreate: (node: DemoNodeItem) => Promise<void> | void;
  onUpdate?: (node: DemoNodeItem) => Promise<void> | void;
}

export const OFFLINE_FALLBACK_CATALOG: NodePluginCatalogEntry[] = [
  {
    id: "chrono",
    name: "Chrono Core",
    category: "automation",
    description: "Trigger nativi su issue, costi e milestone.",
    authType: "none",
    credentialFields: [],
    configFields: [],
    triggers: [
      { id: "issue.completed", label: "Issue completata", description: "Quando una issue entra in Completata", samplePayload: {} },
      { id: "cost.created", label: "Nuovo costo registrato", description: "Alla registrazione di materiali o manodopera", samplePayload: {} },
      { id: "milestone.reached", label: "Milestone raggiunta", description: "Al completamento di tutte le attività", samplePayload: {} },
    ],
    actions: [
      {
        id: "upsert_issue",
        label: "Crea o aggiorna Issue",
        description: "Crea un ticket automatico su Chrono",
        requiresConnection: false,
        paramFields: [
          { name: "title", label: "Titolo issue", type: "text", defaultValue: "Nuovo task da automazione" },
          { name: "description", label: "Descrizione", type: "textarea", defaultValue: "{{payload.text}}" },
        ],
      },
      {
        id: "create_cost_entry",
        label: "Registra spesa commessa",
        description: "Aggiunge una riga al registro costi",
        requiresConnection: false,
        paramFields: [
          { name: "description", label: "Descrizione voce", type: "text", defaultValue: "Fornitura materiale" },
          { name: "unitPrice", label: "Importo unitario (EUR)", type: "number", defaultValue: 100 },
        ],
      },
    ],
  },
  {
    id: "discord",
    name: "Discord",
    category: "communication",
    description: "Invia embed e aggiornamenti ai canali team.",
    authType: "webhook",
    credentialFields: [],
    configFields: [],
    triggers: [],
    actions: [
      {
        id: "send_webhook_message",
        label: "Invia messaggio Webhook",
        description: "Pubblica un embed sul canale collegato",
        requiresConnection: true,
        paramFields: [
          { name: "title", label: "Titolo embed", type: "text", defaultValue: "Aggiornamento {{issue.identifier}}" },
          { name: "content", label: "Messaggio", type: "textarea", required: true, defaultValue: "{{issue.title}} - stato: {{issue.status}}" },
        ],
      },
    ],
  },
  {
    id: "smtp",
    name: "SMTP Personalizzato",
    category: "email",
    description: "Invio email via server SMTP custom TLS/STARTTLS.",
    authType: "api_key",
    credentialFields: [],
    configFields: [],
    triggers: [],
    actions: [
      {
        id: "send_email",
        label: "Invia Email via SMTP",
        description: "Spedisce email attraverso il relay configurato",
        requiresConnection: true,
        paramFields: [
          { name: "to", label: "Destinatario", type: "text", required: true, placeholder: "cliente@azienda.it" },
          { name: "subject", label: "Oggetto", type: "text", required: true, defaultValue: "[{{project.identifier}}] Aggiornamento" },
          {
            name: "format",
            label: "Formato email",
            type: "select",
            defaultValue: "plain",
            options: [
              { value: "plain", label: "Testo semplice" },
              { value: "markdown", label: "Markdown (Email HTML)" },
              { value: "html", label: "HTML personalizzato" },
            ],
          },
          { name: "body", label: "Testo email", type: "textarea", required: true, defaultValue: "{{issue.title}} completata." },
        ],
      },
    ],
  },
  {
    id: "gmail",
    name: "Gmail / Email SMTP",
    category: "email",
    description: "Inoltri in ingresso e invio email tramite Gmail API o SMTP.",
    authType: "oauth2",
    credentialFields: [],
    configFields: [],
    triggers: [
      { id: "gmail.inbound_email", label: "Email in arrivo", description: "Intercetta email su webhook inbound", inboundWebhook: true, samplePayload: {} },
    ],
    actions: [
      {
        id: "send_email",
        label: "Invia Email",
        description: "Invia email tramite connessione Gmail/SMTP",
        requiresConnection: true,
        paramFields: [
          { name: "to", label: "Destinatario", type: "text", required: true, placeholder: "cliente@azienda.it" },
          { name: "subject", label: "Oggetto", type: "text", required: true, defaultValue: "Aggiornamento da Chrono" },
          {
            name: "format",
            label: "Formato email",
            type: "select",
            defaultValue: "plain",
            options: [
              { value: "plain", label: "Testo semplice" },
              { value: "markdown", label: "Markdown (Email HTML)" },
              { value: "html", label: "HTML personalizzato" },
            ],
          },
          { name: "body", label: "Corpo messaggio", type: "textarea", required: true, defaultValue: "{{issue.title}}" },
        ],
      },
    ],
  },
  {
    id: "google_drive",
    name: "Google Drive",
    category: "storage",
    description: "Crea cartelle progetto e report Markdown su Google Drive via OAuth 2.0 e Google Picker.",
    authType: "oauth2",
    credentialFields: [],
    configFields: [
      { name: "parentFolderId", label: "Cartella radice", type: "text" },
      { name: "parentFolderName", label: "Nome cartella selezionata", type: "text" },
    ],
    triggers: [
      { id: "drive.file_uploaded", label: "File caricato su Drive", description: "Scatta quando un webhook Drive notifica un upload", inboundWebhook: true, samplePayload: {} },
    ],
    actions: [
      {
        id: "create_project_folder",
        label: "Crea cartella su Google Drive",
        description: "Crea una nuova cartella per commessa o progetto dentro Drive.",
        requiresConnection: true,
        paramFields: [
          { name: "folderName", label: "Nome cartella", type: "text", required: true, placeholder: "{{project.identifier}} - {{project.name}}" },
          { name: "parentFolderId", label: "Parent Folder ID (opzionale)", type: "text" },
        ],
      },
      {
        id: "create_markdown_report",
        label: "Salva report testuale / README su Drive",
        description: "Crea un file Markdown dentro Google Drive.",
        requiresConnection: true,
        paramFields: [
          { name: "filename", label: "Nome file", type: "text", required: true, placeholder: "report-{{project.identifier}}.md" },
          { name: "content", label: "Contenuto testuale", type: "textarea", required: true, placeholder: "{{update.body}}" },
          { name: "parentFolderId", label: "Parent Folder ID (opzionale)", type: "text" },
        ],
      },
    ],
  },
  {
    id: "google_sheets",
    name: "Google Sheets",
    category: "storage",
    description: "Appende righe su Google Sheets tramite OAuth 2.0, Google Picker e trigger Apps Script HMAC.",
    authType: "oauth2",
    credentialFields: [],
    configFields: [
      { name: "spreadsheetId", label: "Foglio di calcolo", type: "text" },
      { name: "spreadsheetTitle", label: "Titolo foglio", type: "text" },
      { name: "range", label: "Scheda e intervallo", type: "text", defaultValue: "Foglio1!A:F" },
    ],
    triggers: [
      { id: "sheets.row_added", label: "Nuova riga su Google Sheets", description: "Scatta via Apps Script firmato HMAC", inboundWebhook: true, samplePayload: {} },
    ],
    actions: [
      {
        id: "append_row",
        label: "Aggiungi riga su Google Sheets",
        description: "Appende i valori separati da | al foglio selezionato.",
        requiresConnection: true,
        paramFields: [
          { name: "spreadsheetId", label: "Spreadsheet ID (vuoto = predefinito)", type: "text" },
          { name: "range", label: "Intervallo (es. Costi!A:E)", type: "text", defaultValue: "Foglio1!A:E" },
          { name: "rowValues", label: "Valori riga (separati da | )", type: "text", required: true },
        ],
      },
    ],
  },
  {
    id: "telegram",
    name: "Telegram Bot",
    category: "communication",
    description: "Invia notifiche formattate su chat o gruppi Telegram e ricevi comandi dal campo.",
    authType: "bot_token",
    credentialFields: [],
    configFields: [],
    triggers: [
      { id: "telegram.message", label: "Messaggio ricevuto su Bot Telegram", description: "Scatta su update webhook Telegram", inboundWebhook: true, samplePayload: {} },
    ],
    actions: [
      {
        id: "send_message",
        label: "Invia messaggio Telegram",
        description: "Invia un messaggio su una chat o gruppo.",
        requiresConnection: true,
        paramFields: [
          { name: "chatId", label: "Chat ID (vuoto = predefinito)", type: "text", placeholder: "-100123456789" },
          {
            name: "parseMode",
            label: "Formato testo",
            type: "select",
            defaultValue: "plain",
            options: [
              { value: "plain", label: "Testo semplice" },
              { value: "markdown", label: "Markdown (convertito in HTML)" },
              { value: "HTML", label: "HTML Telegram diretto" },
              { value: "MarkdownV2", label: "MarkdownV2" },
            ],
          },
          { name: "text", label: "Testo messaggio", type: "textarea", required: true, defaultValue: "**{{issue.identifier}}**: {{issue.title}}" },
        ],
      },
      {
        id: "send_document_or_link",
        label: "Invia file o PDF su Telegram Bot",
        description: "Inoltra un URL documento su chat Telegram.",
        requiresConnection: true,
        paramFields: [
          { name: "chatId", label: "Chat ID (vuoto = predefinito)", type: "text" },
          {
            name: "parseMode",
            label: "Formato testo",
            type: "select",
            defaultValue: "plain",
            options: [
              { value: "plain", label: "Testo semplice" },
              { value: "markdown", label: "Markdown (convertito in HTML)" },
              { value: "HTML", label: "HTML Telegram diretto" },
              { value: "MarkdownV2", label: "MarkdownV2" },
            ],
          },
          { name: "documentUrl", label: "URL documento o PDF", type: "url", required: true },
          { name: "caption", label: "Didascalia", type: "textarea", defaultValue: "Documento {{project.name}}" },
        ],
      },
    ],
  },
  {
    id: "fatture_in_cloud",
    name: "Fatture in Cloud",
    category: "finance",
    description: "Esporta bozze DDT su Fatture in Cloud v2.",
    authType: "api_key",
    credentialFields: [],
    configFields: [],
    triggers: [],
    actions: [
      {
        id: "create_delivery_note_draft",
        label: "Crea bozza DDT",
        description: "Genera documento di trasporto da voci costi",
        requiresConnection: true,
        paramFields: [
          { name: "clientName", label: "Nome cliente", type: "text", defaultValue: "Cliente Commessa" },
          { name: "subject", label: "Oggetto documento", type: "text", defaultValue: "Consegna commessa {{project.identifier}}" },
        ],
      },
    ],
  },
  {
    id: "ddt_pdf",
    name: "Generatore DDT PDF",
    category: "finance",
    description: "Genera bozza DDT HTML/PDF conforme.",
    authType: "none",
    credentialFields: [],
    configFields: [],
    triggers: [],
    actions: [
      {
        id: "generate_ddt_pdf",
        label: "Genera documento DDT PDF",
        description: "Compila il DDT per i costi del progetto",
        requiresConnection: false,
        paramFields: [
          { name: "recipientName", label: "Destinatario DDT", type: "text", defaultValue: "Cliente Commessa" },
        ],
      },
    ],
  },
  {
    id: "vercel",
    name: "Vercel",
    category: "dev",
    description: "Monitora deployment e attiva Deploy Hooks su piu progetti Vercel.",
    authType: "api_key",
    credentialFields: [
      { name: "accessToken", label: "Vercel API Token", type: "password", placeholder: "vcp_..." },
      { name: "deployHookUrl", label: "Deploy Hook URL", type: "url", placeholder: "https://api.vercel.com/v1/integrations/deploy/..." },
    ],
    configFields: [
      { name: "projectId", label: "Vercel Project ID (opzionale)", type: "text" },
    ],
    triggers: [
      { id: "vercel.deployment_ready", label: "Deployment completato su Vercel", description: "Scatta quando una build raggiunge READY", inboundWebhook: true, samplePayload: {} },
      { id: "vercel.deployment_error", label: "Errore build deployment Vercel", description: "Scatta su errore build", inboundWebhook: true, samplePayload: {} },
    ],
    actions: [
      {
        id: "trigger_deploy_hook",
        label: "Attiva Deploy Hook Vercel",
        description: "Lancia un redeploy immediato tramite Deploy Hook",
        requiresConnection: true,
        paramFields: [{ name: "deployHookUrl", label: "Override Deploy Hook URL", type: "url" }],
      },
      {
        id: "inspect_deployment",
        label: "Leggi stato deployment",
        description: "Recupera stato e URL dell'ultimo deploy",
        requiresConnection: true,
        paramFields: [{ name: "projectId", label: "Vercel Project ID", type: "text" }],
      },
    ],
  },
  {
    id: "custom_tool",
    name: "Custom Tool",
    category: "automation",
    description: "Connettore programmabile con endpoint REST, auth header custom e logo dedicato.",
    authType: "webhook",
    credentialFields: [
      { name: "apiKeyHeader", label: "Valore Header Authorization / X-API-Key", type: "password", placeholder: "Bearer ... o secret" },
      { name: "hmacSecret", label: "Secret Firma HMAC SHA-256 (opzionale)", type: "password", placeholder: "whsec_..." },
    ],
    configFields: [
      { name: "customLogoUrl", label: "Logo tool personalizzato", type: "url", placeholder: "https://chrono.cristianobleve.com/media/..." },
      { name: "baseUrl", label: "Endpoint base REST API", type: "url", placeholder: "https://api.tuosistema.it/v1" },
      { name: "authHeaderName", label: "Nome header auth", type: "text", defaultValue: "Authorization" },
    ],
    triggers: [
      { id: "custom.webhook_event", label: "Evento da Custom Tool", description: "Scatta su chiamata webhook del tool custom", inboundWebhook: true, samplePayload: {} },
      { id: "custom.manual_dispatch", label: "Esecuzione manuale Custom Tool", description: "Esegue la sequenza on-demand", samplePayload: {} },
    ],
    actions: [
      {
        id: "execute_custom_endpoint",
        label: "Esegui endpoint Custom Tool (REST / JSON)",
        description: "Chiama un endpoint HTTP usando il setup custom selezionato",
        requiresConnection: false,
        paramFields: [
          { name: "pathOrUrl", label: "URL completo o path relativo", type: "text", required: true, placeholder: "/sync/work" },
          {
            name: "method",
            label: "Metodo",
            type: "select",
            defaultValue: "POST",
            options: [
              { value: "POST", label: "POST" },
              { value: "PUT", label: "PUT" },
              { value: "PATCH", label: "PATCH" },
              { value: "GET", label: "GET" },
            ],
          },
          { name: "bodyTemplate", label: "Payload JSON", type: "textarea", placeholder: "{\"trigger\":\"{{trigger.event}}\"}" },
        ],
      },
      {
        id: "transform_json_payload",
        label: "Trasforma e normalizza payload JSON",
        description: "Produce un oggetto strutturato riutilizzabile negli step successivi",
        requiresConnection: false,
        paramFields: [
          { name: "templateJson", label: "Mappa JSON di uscita", type: "textarea", required: true, placeholder: "{\"title\":\"{{title}}\"}" },
        ],
      },
    ],
  },
];

function slugifySetupIdentifier(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function getConnectionLogoUrl(conn?: NodeConnection | null): string | null {
  const raw = conn?.config?.customLogoUrl;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function getConnectionHintText(conn: NodeConnection): string | undefined {
  const ident = typeof conn.config?.identifier === "string" ? conn.config.identifier.trim() : "";
  if (ident && conn.credentialHint && ident !== conn.credentialHint) {
    return `${ident} - ${conn.credentialHint}`;
  }
  return ident || conn.credentialHint || undefined;
}

interface DraftStep {
  id: string;
  provider: NodeProviderId;
  actionId: string;
  connectionId: string | null;
  params: Record<string, string | number | boolean | null>;
}

function buildDefaultParamsForAction(
  pluginList: NodePluginCatalogEntry[],
  provider: NodeProviderId,
  actionId: string
): Record<string, string | number | boolean | null> {
  const pl = pluginList.find((p) => p.id === provider);
  const act = pl?.actions.find((a) => a.id === actionId) || pl?.actions[0];
  const out: Record<string, string | number | boolean | null> = {};
  for (const field of act?.paramFields || []) {
    if (field.defaultValue !== undefined) {
      out[field.name] = field.defaultValue;
    } else if (field.type === "boolean") {
      out[field.name] = false;
    } else {
      out[field.name] = "";
    }
  }
  return out;
}

export const DemoCreateNodeModal: React.FC<DemoCreateNodeModalProps> = ({
  open,
  projects,
  connections = [],
  catalog = [],
  editingNode = null,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const effectiveCatalog = useMemo(
    () => (catalog.length > 0 ? catalog : OFFLINE_FALLBACK_CATALOG),
    [catalog]
  );

  const isEditing = Boolean(editingNode);

  const [name, setName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [projectScope, setProjectScope] = useState<string>("all");
  const [triggerProvider, setTriggerProvider] = useState<NodeProviderId>("chrono");
  const [triggerEvent, setTriggerEvent] = useState("issue.completed");
  const [triggerConnectionId, setTriggerConnectionId] = useState<string | null>(null);
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [builderTab, setBuilderTab] = useState<"visual" | "code">("visual");
  const [builderError, setBuilderError] = useState<string | null>(null);

  const triggerProviders = useMemo(
    () => effectiveCatalog.filter((p) => p.triggers.length > 0),
    [effectiveCatalog]
  );
  const actionProviders = useMemo(
    () => effectiveCatalog.filter((p) => p.actions.length > 0),
    [effectiveCatalog]
  );

  useEffect(() => {
    if (open) {
      setBuilderTab("visual");
      setBuilderError(null);
    }
  }, [open, editingNode?.id]);

  useEffect(() => {
    if (!open) return;
    if (editingNode) {
      setName(editingNode.name);
      setEnabled(editingNode.enabled);
      setProjectScope(editingNode.projectId || "all");
      setTriggerProvider(editingNode.triggerProvider);
      setTriggerEvent(editingNode.triggerEvent);
      setTriggerConnectionId(editingNode.triggerConnectionId || null);
      setSteps(
        editingNode.steps.length > 0
          ? editingNode.steps.map((st, idx) => ({
              id: st.id || `step-${idx + 1}`,
              provider: st.provider,
              actionId: st.action,
              connectionId: st.connectionId || null,
              params: {
                ...buildDefaultParamsForAction(effectiveCatalog, st.provider, st.action),
                ...(st.params || {}),
              },
            }))
          : [
              {
                id: `step-${Date.now()}`,
                provider: "discord",
                actionId: "send_webhook_message",
                connectionId:
                  connections.find((c) => c.provider === "discord" && c.status === "active")?.id ||
                  null,
                params: buildDefaultParamsForAction(
                  effectiveCatalog,
                  "discord",
                  "send_webhook_message"
                ),
              },
            ]
      );
      return;
    }

    const defaultTriggerProv = (triggerProviders[0]?.id || "chrono") as NodeProviderId;
    const defaultTriggerEv = triggerProviders[0]?.triggers[0]?.id || "issue.completed";
    const defaultActionProv = (
      actionProviders.find((p) => p.id === "discord")?.id ||
      actionProviders[0]?.id ||
      "discord"
    ) as NodeProviderId;
    const defaultActionDef =
      actionProviders.find((p) => p.id === defaultActionProv)?.actions[0] ||
      actionProviders[0]?.actions[0];

    setName("");
    setEnabled(true);
    setProjectScope("all");
    setTriggerProvider(defaultTriggerProv);
    setTriggerEvent(defaultTriggerEv);
    setTriggerConnectionId(
      connections.find((c) => c.provider === defaultTriggerProv && c.status === "active")?.id ||
        null
    );
    setSteps([
      {
        id: `step-${Date.now()}`,
        provider: defaultActionProv,
        actionId: defaultActionDef?.id || "send_webhook_message",
        connectionId:
          connections.find((c) => c.provider === defaultActionProv && c.status === "active")?.id ||
          null,
        params: buildDefaultParamsForAction(
          effectiveCatalog,
          defaultActionProv,
          defaultActionDef?.id || ""
        ),
      },
    ]);
  }, [open, editingNode, effectiveCatalog, connections, triggerProviders, actionProviders]);

  const projectOptions = useMemo(
    () => [
      { value: "all", label: "Tutti i progetti" },
      ...projects.map((p) => ({
        value: p.id,
        label: `${p.identifier} ${p.name}`,
        icon: (
          <ProjectSquircleBadge
            iconKey={p.iconKey}
            icon={p.icon}
            iconBg={p.iconBg}
            iconColor={p.iconColor}
            name={p.name}
            size="xs"
          />
        ),
      })),
    ],
    [projects]
  );

  const triggerMeta =
    effectiveCatalog.find((p) => p.id === triggerProvider) ||
    triggerProviders[0] ||
    effectiveCatalog[0];
  const triggerEventMeta =
    triggerMeta?.triggers.find((t) => t.id === triggerEvent) || triggerMeta?.triggers[0];

  const triggerConnOptions = useMemo(() => {
    const matches = connections.filter((c) => c.provider === triggerProvider);
    if (matches.length === 0) return [];
    return [
      { value: "__none__", label: "Automatica / Webhook generico" },
      ...matches.map((c) => ({
        value: c.id,
        label: c.name,
        icon: (
          <NodeProviderBadge
            provider={c.provider}
            customLogoUrl={getConnectionLogoUrl(c)}
            size="xs"
          />
        ),
        hint: getConnectionHintText(c),
      })),
    ];
  }, [connections, triggerProvider]);

  const workflowCode = useMemo(
    () =>
      JSON.stringify(
        {
          format: "chrono.workflow",
          version: 1,
          workflow: {
            name: name.trim(),
            description: editingNode?.description || "",
            enabled,
            projectId: projectScope === "all" ? null : projectScope,
            trigger: {
              provider: triggerProvider,
              event: triggerEvent,
              label: triggerEventMeta?.label || triggerEvent,
              connectionId: triggerConnectionId,
              connectionName:
                connections.find((connection) => connection.id === triggerConnectionId)?.name ||
                null,
            },
            steps: steps.map((step) => ({
              id: step.id,
              provider: step.provider,
              action: step.actionId,
              label:
                effectiveCatalog
                  .find((plugin) => plugin.id === step.provider)
                  ?.actions.find((action) => action.id === step.actionId)?.label ||
                step.actionId,
              connectionId: step.connectionId,
              connectionName:
                connections.find((connection) => connection.id === step.connectionId)?.name ||
                null,
              params: step.params,
            })),
          },
        },
        null,
        2
      ),
    [
      name,
      editingNode?.description,
      enabled,
      projectScope,
      triggerProvider,
      triggerEvent,
      triggerEventMeta?.label,
      triggerConnectionId,
      connections,
      steps,
      effectiveCatalog,
    ]
  );

  const downloadWorkflowCode = () => {
    const blob = new Blob([workflowCode], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const fileName =
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "workflow";
    link.href = url;
    link.download = `${fileName}.chrono.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || steps.length === 0) return;
    const missingRequiredField = steps
      .map((step) => {
        const action = effectiveCatalog
          .find((plugin) => plugin.id === step.provider)
          ?.actions.find((candidate) => candidate.id === step.actionId);
        return action?.paramFields.find((field) => {
          const value = step.params[field.name];
          return (
            field.required &&
            (value === undefined || value === null || String(value).trim() === "")
          );
        });
      })
      .find(Boolean);
    if (missingRequiredField) {
      setBuilderTab("visual");
      setBuilderError(`Completa il campo obbligatorio "${missingRequiredField.label}".`);
      return;
    }
    setBuilderError(null);
    setSubmitting(true);
    try {
      const findConnId = (
        prov: NodeProviderId,
        chosen?: string | null,
        requiresConn?: boolean
      ) => {
        if (chosen === "__none__") return null;
        if (chosen) return chosen;
        if (!requiresConn) return null;
        return connections.find((c) => c.provider === prov && c.status === "active")?.id || null;
      };

      const trigProvMeta = effectiveCatalog.find((p) => p.id === triggerProvider);
      const resolvedTrigConnId = findConnId(triggerProvider, triggerConnectionId, false);
      const resolvedTrigConn = resolvedTrigConnId
        ? connections.find((c) => c.id === resolvedTrigConnId)
        : connections.find((c) => c.provider === triggerProvider && c.status === "active");

      const payload: DemoNodeItem = {
        id: editingNode?.id || `node-${Date.now()}`,
        name: name.trim(),
        description: editingNode?.description || null,
        enabled,
        projectId: projectScope === "all" ? null : projectScope,
        triggerProvider,
        triggerEvent,
        triggerLabel: triggerEventMeta?.label || triggerEvent,
        triggerConnectionId:
          resolvedTrigConnId ||
          (trigProvMeta?.authType !== "none" ? resolvedTrigConn?.id || null : null),
        triggerConnectionName: resolvedTrigConn?.name || null,
        triggerCustomLogoUrl: getConnectionLogoUrl(resolvedTrigConn),
        steps: steps.map((s) => {
          const stAct = effectiveCatalog
            .find((p) => p.id === s.provider)
            ?.actions.find((a) => a.id === s.actionId);
          const resolvedStepConnId = findConnId(
            s.provider,
            s.connectionId,
            Boolean(stAct?.requiresConnection)
          );
          const resolvedStepConn = resolvedStepConnId
            ? connections.find((c) => c.id === resolvedStepConnId)
            : undefined;
          return {
            id: s.id,
            provider: s.provider,
            action: s.actionId,
            label: stAct?.label || s.actionId,
            connectionId: resolvedStepConnId,
            connectionName: resolvedStepConn?.name || null,
            customLogoUrl: getConnectionLogoUrl(resolvedStepConn),
            params: s.params,
          };
        }),
        runCount: editingNode?.runCount || 0,
        avgDurationMs: editingNode?.avgDurationMs || 120,
        lastRun: editingNode?.lastRun || "Mai eseguito",
        inboundUrl: editingNode?.inboundUrl,
      };

      if (isEditing && onUpdate) {
        await onUpdate(payload);
      } else {
        await onCreate(payload);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const addStep = () => {
    const newId = `step-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    const nextProv = (
      actionProviders.find((p) => p.id === "fatture_in_cloud")?.id ||
      actionProviders[0]?.id ||
      "fatture_in_cloud"
    ) as NodeProviderId;
    const nextActId =
      actionProviders.find((p) => p.id === nextProv)?.actions[0]?.id ||
      "create_delivery_note_draft";

    setSteps((prev) => [
      ...prev,
      {
        id: newId,
        provider: nextProv,
        actionId: nextActId,
        connectionId:
          connections.find((c) => c.provider === nextProv && c.status === "active")?.id || null,
        params: buildDefaultParamsForAction(effectiveCatalog, nextProv, nextActId),
      },
    ]);
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(nextIdx, 0, item);
      return next;
    });
  };

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rw-node-modal-title"
      maxWidth="54rem"
      className="p-5 sm:p-6 max-h-[90dvh] flex flex-col bg-[#14161c]"
    >
      <form onSubmit={submit} className="flex flex-col min-h-0 flex-1">
        <div className="flex items-start justify-between gap-4 pb-3 shrink-0">
          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#9ea4b0]">
              <span id="rw-node-modal-title" className="font-medium text-[#f1f3f5]">
                {isEditing ? "Modifica workflow Node" : "Nuovo workflow Node"}
              </span>
              <span>/</span>
              <CompactDropdown
                options={projectOptions}
                value={projectScope}
                onChange={setProjectScope}
                triggerClassName="min-h-[1.625rem] px-2 text-[11.5px]"
              />
              {isEditing && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => setEnabled((v) => !v)}
                  className={cn(
                    "min-h-[1.625rem] px-2.5 rw-squircle-control border text-[11px] font-medium cursor-pointer transition-colors",
                    enabled
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                      : "border-[#262932] bg-[#17191f] text-[#9ea4b0]"
                  )}
                >
                  {enabled ? "Attivo" : "In pausa"}
                </button>
              )}
            </div>

            <label htmlFor="rw-node-name-input" className="sr-only">
              Nome automazione
            </label>
            <input
              id="rw-node-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome automazione (es. Notifica Discord + Email cliente)"
              className="rw-borderless-input rw-validated-input rw-font-notch w-full bg-transparent text-[1.1875rem] font-semibold tracking-tight text-[#f1f3f5] placeholder:text-[#5e6573] focus:outline-none pt-1"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pb-2 shrink-0">
          <div
            role="tablist"
            aria-label="Modalità editor workflow"
            className="p-0.5 rw-squircle-tray inline-flex items-center gap-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={builderTab === "visual"}
              onClick={() => setBuilderTab("visual")}
              className={cn(
                "h-[26px] px-3 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer",
                builderTab === "visual"
                  ? "bg-[#262933] text-[#f1f3f5] font-medium"
                  : "text-[#7c8290] hover:text-[#f1f3f5]"
              )}
            >
              <Workflow className="w-3.5 h-3.5" />
              Visuale
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={builderTab === "code"}
              onClick={() => setBuilderTab("code")}
              className={cn(
                "h-[26px] px-3 rw-squircle-control text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer",
                builderTab === "code"
                  ? "bg-[#262933] text-[#f1f3f5] font-medium"
                  : "text-[#7c8290] hover:text-[#f1f3f5]"
              )}
            >
              <Code2 className="w-3.5 h-3.5" />
              Code
            </button>
          </div>
          {builderTab === "code" && (
            <button
              type="button"
              onClick={downloadWorkflowCode}
              className="h-[28px] px-2.5 rw-squircle-control border border-[#323642] hover:border-[#4b505d] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Scarica JSON
            </button>
          )}
        </div>

        {builderError && (
          <div
            role="alert"
            className="mt-2 rw-squircle-control border border-rose-500/30 bg-rose-500/[0.06] px-3 py-2 text-[11.5px] text-rose-200"
          >
            {builderError}
          </div>
        )}

        {/* Continuous Scrollable Flow Composer (Zero redundant multi-click inspector) */}
        {builderTab === "visual" ? (
        <div className="flex-1 min-h-0 overflow-y-auto chrono-rework-scroll pr-1 flex flex-col gap-3 mt-3">
          {/* 1. Trigger Block */}
          <section className="rw-squircle-card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <NodeProviderBadge
                  provider={triggerProvider}
                  customLogoUrl={getConnectionLogoUrl(
                    connections.find((c) => c.id === triggerConnectionId)
                  )}
                  size="sm"
                />
                <div>
                  <div className="text-[13px] font-semibold text-[#f1f3f5]">
                    Quando accade questo (Trigger)
                  </div>
                  <div className="text-[11.5px] text-[#9ea4b0]">
                    {triggerEventMeta?.description || "Seleziona sorgente ed evento scatenante."}
                  </div>
                </div>
              </div>
              {triggerEventMeta?.inboundWebhook && (
                <span className="text-[11px] font-mono text-[#9ea4b0]">
                  Webhook inbound
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="text-[11.5px] text-[#9ea4b0]">Sorgente trigger</span>
                <CompactDropdown
                  fullWidth
                  size="md"
                  options={triggerProviders.map((tp) => ({
                    value: tp.id,
                    label: tp.name,
                    icon: <NodeProviderBadge provider={tp.id} size="xs" />,
                  }))}
                  value={triggerProvider}
                  onChange={(val) => {
                    const prov = val as NodeProviderId;
                    const found = triggerProviders.find((p) => p.id === prov);
                    setTriggerProvider(prov);
                    setTriggerEvent(found?.triggers[0]?.id || "");
                    setTriggerConnectionId(
                      connections.find((c) => c.provider === prov && c.status === "active")?.id ||
                        null
                    );
                  }}
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11.5px] text-[#9ea4b0]">Evento scatenante</span>
                <CompactDropdown
                  fullWidth
                  size="md"
                  options={(triggerMeta?.triggers || []).map((ev) => ({
                    value: ev.id,
                    label: ev.label,
                  }))}
                  value={triggerEvent}
                  onChange={setTriggerEvent}
                />
              </div>
            </div>

            {triggerConnOptions.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[11.5px] text-[#9ea4b0]">Connessione sorgente</span>
                <CompactDropdown
                  fullWidth
                  size="md"
                  options={triggerConnOptions}
                  value={triggerConnectionId || "__none__"}
                  onChange={(v) => setTriggerConnectionId(v === "__none__" ? null : v)}
                />
              </div>
            )}
          </section>

          <div className="flex justify-center text-[#5e6573]">
            <ArrowDown className="w-3.5 h-3.5" />
          </div>

          {/* 2. Steps Chain */}
          {steps.map((step, index) => {
            const stepProv =
              actionProviders.find((p) => p.id === step.provider) || actionProviders[0];
            const stepAct =
              stepProv?.actions.find((a) => a.id === step.actionId) || stepProv?.actions[0];
            const matchingConns = connections.filter((c) => c.provider === step.provider);
            const activeConnCount = matchingConns.filter((c) => c.status === "active").length;
            const selectedStepConn = step.connectionId
              ? matchingConns.find((c) => c.id === step.connectionId)
              : stepAct?.requiresConnection
                ? matchingConns[0]
                : undefined;

            return (
              <React.Fragment key={step.id}>
                <section className="rw-squircle-card p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <NodeProviderBadge
                        provider={step.provider}
                        customLogoUrl={getConnectionLogoUrl(selectedStepConn)}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#f1f3f5] truncate">
                          Step {index + 1} - {stepAct?.label || step.actionId}
                        </div>
                        <div className="text-[11.5px] text-[#9ea4b0] truncate">
                          {stepAct?.description || getProviderDisplayName(step.provider)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {steps.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveStep(index, -1)}
                            aria-label="Sposta step su"
                            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] disabled:opacity-30 text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === steps.length - 1}
                            onClick={() => moveStep(index, 1)}
                            aria-label="Sposta step giu"
                            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] disabled:opacity-30 text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSteps((prev) => prev.filter((s) => s.id !== step.id))
                            }
                            aria-label="Rimuovi step"
                            className="w-7 h-7 rw-squircle-control hover:bg-rose-500/15 text-[#9ea4b0] hover:text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11.5px] text-[#9ea4b0]">Servizio destinazione</span>
                      <CompactDropdown
                        fullWidth
                        size="md"
                        options={actionProviders.map((ap) => ({
                          value: ap.id,
                          label: ap.name,
                          icon: <NodeProviderBadge provider={ap.id} size="xs" />,
                        }))}
                        value={step.provider}
                        onChange={(val) => {
                          const prov = val as NodeProviderId;
                          const nextProvDef = actionProviders.find((p) => p.id === prov);
                          const firstAct = nextProvDef?.actions[0];
                          const autoConn =
                            connections.find((c) => c.provider === prov && c.status === "active")
                              ?.id || null;
                          setSteps((prev) =>
                            prev.map((s) =>
                              s.id === step.id
                                ? {
                                    ...s,
                                    provider: prov,
                                    actionId: firstAct?.id || "",
                                    connectionId: autoConn,
                                    params: buildDefaultParamsForAction(
                                      effectiveCatalog,
                                      prov,
                                      firstAct?.id || ""
                                    ),
                                  }
                                : s
                            )
                          );
                        }}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[11.5px] text-[#9ea4b0]">Azione</span>
                      <CompactDropdown
                        fullWidth
                        size="md"
                        options={(stepProv?.actions || []).map((act) => ({
                          value: act.id,
                          label: act.label,
                        }))}
                        value={step.actionId}
                        onChange={(nextActId) => {
                          setSteps((prev) =>
                            prev.map((s) =>
                              s.id === step.id
                                ? {
                                    ...s,
                                    actionId: nextActId,
                                    params: {
                                      ...buildDefaultParamsForAction(
                                        effectiveCatalog,
                                        s.provider,
                                        nextActId
                                      ),
                                      ...s.params,
                                    },
                                  }
                                : s
                            )
                          );
                        }}
                      />
                    </div>
                  </div>

                  {(stepAct?.requiresConnection || matchingConns.length > 0) && (
                    <div className="flex flex-col gap-1">
                      <span className="text-[11.5px] text-[#9ea4b0]">
                        Configurazione strumento {matchingConns.length > 1 ? `(${matchingConns.length} disponibili)` : ""}
                      </span>
                      {matchingConns.length > 0 ? (
                        <CompactDropdown
                          fullWidth
                          size="md"
                          options={[
                            ...(!stepAct?.requiresConnection
                              ? [{ value: "__none__", label: "Usa solo parametri manuali dello step" }]
                              : []),
                            ...matchingConns.map((c) => ({
                              value: c.id,
                              label: c.name,
                              icon: (
                                <NodeProviderBadge
                                  provider={c.provider}
                                  customLogoUrl={getConnectionLogoUrl(c)}
                                  size="xs"
                                />
                              ),
                              hint: getConnectionHintText(c),
                            })),
                          ]}
                          value={
                            step.connectionId ||
                            (stepAct?.requiresConnection ? matchingConns[0].id : "__none__")
                          }
                          onChange={(connId) =>
                            setSteps((prev) =>
                              prev.map((s) =>
                                s.id === step.id
                                  ? { ...s, connectionId: connId === "__none__" ? null : connId }
                                  : s
                              )
                            )
                          }
                        />
                      ) : (
                        <div className="px-3 py-2 rw-squircle-control bg-amber-500/10 border border-amber-500/25 text-[11.5px] text-amber-200">
                          Nessuna connessione {getProviderDisplayName(step.provider)} attiva nel workspace. Collegala nel tab Plugin prima di eseguire.
                        </div>
                      )}
                      {stepAct?.requiresConnection && matchingConns.length > 0 && activeConnCount === 0 && (
                        <span className="text-[11px] text-amber-300">
                          Verifica la connessione selezionata nel tab Plugin.
                        </span>
                      )}
                    </div>
                  )}

                  {/* Real Action Parameters */}
                  {stepAct && stepAct.paramFields.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {stepAct.paramFields.map((field) => {
                        const fieldId = `step-${step.id}-${field.name}`;
                        const val = step.params[field.name];
                        const isWide = field.type === "textarea";

                        if (field.type === "select" && field.options) {
                          return (
                            <div key={field.name} className="flex flex-col gap-1">
                              <label htmlFor={fieldId} className="text-[11.5px] text-[#9ea4b0]">
                                {field.label}
                              </label>
                              <CompactDropdown
                                fullWidth
                                options={field.options.map((o) => ({
                                  value: o.value,
                                  label: o.label,
                                }))}
                                value={String(val ?? field.defaultValue ?? field.options[0]?.value ?? "")}
                                onChange={(nextVal) =>
                                  setSteps((prev) =>
                                    prev.map((s) =>
                                      s.id === step.id
                                        ? { ...s, params: { ...s.params, [field.name]: nextVal } }
                                        : s
                                    )
                                  )
                                }
                              />
                            </div>
                          );
                        }

                        if (field.type === "boolean") {
                          const checked = Boolean(val);
                          return (
                            <div
                              key={field.name}
                              className="flex items-center justify-between gap-2 px-3 py-2 rw-squircle-control bg-[#121317] border border-[#262932]"
                            >
                              <span className="text-[12px] text-[#d4d8e0]">{field.label}</span>
                              <button
                                id={fieldId}
                                type="button"
                                role="switch"
                                aria-checked={checked}
                                onClick={() =>
                                  setSteps((prev) =>
                                    prev.map((s) =>
                                      s.id === step.id
                                        ? { ...s, params: { ...s.params, [field.name]: !checked } }
                                        : s
                                    )
                                  )
                                }
                                className={cn(
                                  "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                                  checked ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                                )}
                              >
                                <span
                                  className={cn(
                                    "w-4 h-4 rounded-full transition-transform",
                                    checked ? "translate-x-4 bg-[#0c0d10]" : "translate-x-0 bg-[#9ea4b0]"
                                  )}
                                />
                              </button>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={field.name}
                            className={cn("flex flex-col gap-1", isWide && "sm:col-span-2")}
                          >
                            <label htmlFor={fieldId} className="text-[11.5px] text-[#9ea4b0]">
                              {field.label} {field.required ? "*" : ""}
                            </label>
                            {isWide ? (
                              <textarea
                                id={fieldId}
                                rows={2}
                                required={Boolean(field.required)}
                                value={String(val ?? "")}
                                placeholder={field.placeholder || ""}
                                onChange={(e) =>
                                  setSteps((prev) =>
                                    prev.map((s) =>
                                      s.id === step.id
                                        ? { ...s, params: { ...s.params, [field.name]: e.target.value } }
                                        : s
                                    )
                                  )
                                }
                                className="rw-validated-input p-2.5 rw-squircle-control border border-[#262932] bg-[#121317] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none resize-y"
                              />
                            ) : (
                              <input
                                id={fieldId}
                                type={field.type === "number" ? "number" : "text"}
                                required={Boolean(field.required)}
                                inputMode={field.type === "number" ? "numeric" : undefined}
                                value={String(val ?? "")}
                                placeholder={field.placeholder || ""}
                                onChange={(e) =>
                                  setSteps((prev) =>
                                    prev.map((s) =>
                                      s.id === step.id
                                        ? {
                                            ...s,
                                            params: {
                                              ...s.params,
                                              [field.name]:
                                                field.type === "number"
                                                  ? e.target.value === ""
                                                    ? ""
                                                    : Number(e.target.value)
                                                  : e.target.value,
                                            },
                                          }
                                        : s
                                    )
                                  )
                                }
                                className="rw-validated-input h-[34px] px-3 rw-squircle-control border border-[#262932] bg-[#121317] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {index < steps.length - 1 && (
                  <div className="flex justify-center text-[#5e6573]">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </div>
                )}
              </React.Fragment>
            );
          })}

          <button
            type="button"
            onClick={addStep}
            className="min-h-[2.25rem] rw-squircle-control border border-dashed border-[#323642] hover:border-[#4b5163] bg-transparent hover:bg-white/[0.03] text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Aggiungi step in sequenza</span>
          </button>
        </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto chrono-rework-scroll mt-3 rounded-lg border border-[#262932] bg-[#0d0e12] p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-[10.5px] text-[#7c8290]">
              <span>Definizione completa del workflow</span>
              <span className="font-mono">JSON, chrono.workflow v1</span>
            </div>
            <pre
              aria-label="Codice JSON completo del workflow"
              className="whitespace-pre-wrap break-words text-[11px] leading-relaxed text-[#d4d8e0] font-mono"
            >
              {workflowCode}
            </pre>
          </div>
        )}

        <div className="pt-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-[12px] text-[#9ea4b0]">
            <div className="flex items-center -space-x-1">
              <NodeProviderBadge provider={triggerProvider} size="xs" className="ring-2 ring-[#14161c]" />
              {steps.map((s) => (
                <NodeProviderBadge
                  key={`foot-${s.id}`}
                  provider={s.provider}
                  size="xs"
                  className="ring-2 ring-[#14161c]"
                />
              ))}
            </div>
            <span className="font-mono text-[11px] text-[#9ea4b0]">
              Trigger + {steps.length} {steps.length === 1 ? "azione" : "azioni"}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[1.875rem] px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim() || steps.length === 0}
              className="min-h-[1.875rem] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-35 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>
                {submitting
                  ? "Salvataggio..."
                  : isEditing
                    ? "Salva modifiche"
                    : "Attiva Node"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </form>
    </RwNativeDialog>
  );
};

export interface DemoCommandMenuProps {
  open: boolean;
  projects?: DemoProject[];
  onClose: () => void;
  onAction: (action: string) => void;
  onSelectProject?: (projectId: string) => void;
}

export const DemoCommandMenu: React.FC<DemoCommandMenuProps> = ({
  open,
  projects = [],
  onClose,
  onAction,
  onSelectProject,
}) => {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const commands = [
    { id: "go-projects", label: "Vai a Progetti", shortcut: "G P", run: () => onAction("projects") },
    { id: "go-issues", label: "Vai a Issue", shortcut: "G I", run: () => onAction("issues") },
    { id: "go-nodes", label: "Vai a Nodes e Plugin", shortcut: "G N", run: () => onAction("nodes") },
    { id: "go-costs", label: "Vai a Costi e DDT", shortcut: "G C", run: () => onAction("costs") },
    { id: "go-clients", label: "Vai a Clienti", shortcut: "G L", run: () => onAction("clients") },
    { id: "go-settings", label: "Vai a Impostazioni", shortcut: "G S", run: () => onAction("settings") },
    { id: "new-issue", label: "Nuova issue", shortcut: "C", run: () => onAction("new_issue") },
    { id: "new-node", label: "Nuovo Node", run: () => onAction("new_node") },
  ].filter((c) => !query.trim() || c.label.toLowerCase().includes(query.toLowerCase()));

  const matchingProjects =
    query.trim() && onSelectProject
      ? projects
          .filter(
            (p) =>
              p.name.toLowerCase().includes(query.toLowerCase()) ||
              p.identifier.toLowerCase().includes(query.toLowerCase())
          )
          .slice(0, 5)
      : [];

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabel="Menu comandi rapidi"
      maxWidth="34rem"
      alignTop
      className="p-2.5 flex flex-col gap-2"
    >
      <div className="px-3.5 min-h-[2.5rem] rw-squircle-tray flex items-center gap-2.5">
        <Search className="w-4 h-4 text-[#9ea4b0] shrink-0" />
        <label htmlFor="rw-cmd-search" className="sr-only">
          Cerca comando o progetto
        </label>
        <input
          id="rw-cmd-search"
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Digita un comando o cerca progetto..."
          className="rw-borderless-input flex-1 bg-transparent text-[13px] text-[#f1f3f5] placeholder:text-[#6c727f] focus:outline-none focus-visible:outline-none"
        />
        <KbdHint>ESC</KbdHint>
      </div>

      <div className="flex flex-col gap-0.5 max-h-[300px] overflow-y-auto chrono-rework-scroll px-0.5">
        {commands.map((cmd) => (
          <button
            key={cmd.id}
            type="button"
            onClick={() => {
              cmd.run();
              onClose();
            }}
            className="w-full min-h-[2.125rem] px-3 rw-squircle-control hover:bg-white/[0.06] text-[12.5px] text-[#d4d8e0] hover:text-white flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <span>{cmd.label}</span>
            {cmd.shortcut && <KbdHint>{cmd.shortcut}</KbdHint>}
          </button>
        ))}
        {matchingProjects.map((proj) => (
          <button
            key={proj.id}
            type="button"
            onClick={() => {
              onSelectProject?.(proj.id);
              onClose();
            }}
            className="w-full min-h-[2.125rem] px-3 rw-squircle-control hover:bg-white/[0.06] text-[12.5px] text-[#d4d8e0] hover:text-white flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <ProjectSquircleBadge
                iconKey={proj.iconKey}
                icon={proj.icon}
                iconBg={proj.iconBg}
                iconColor={proj.iconColor}
                name={proj.name}
                size="xs"
              />
              <span className="truncate">{proj.name}</span>
            </span>
            <span className="text-[11px] font-mono text-[#6c727f]">{proj.identifier}</span>
          </button>
        ))}
      </div>
    </RwNativeDialog>
  );
};

export interface DemoPluginConnectionModalProps {
  open: boolean;
  pluginMeta: NodePluginCatalogEntry | null;
  existingConnection: NodeConnection | null;
  cloneFromConnection?: NodeConnection | null;
  existingConnectionsForProvider?: NodeConnection[];
  supabaseMedia?: SupabaseCoverAsset[];
  workspaceId?: string | null;
  googleIdentities?: GoogleOAuthIdentitySummary[];
  oauthIdentities?: GoogleOAuthIdentitySummary[];
  googleOAuthConfigured?: boolean;
  oauthProvidersConfigured?: Record<string, boolean>;
  onRefreshConnections?: () => Promise<void> | void;
  onClose: () => void;
  onTest: (payload: {
    provider: NodeProviderId;
    existingConnectionId?: string;
    cloneFromConnectionId?: string;
    oauthIdentityId?: string | null;
    config: Record<string, string>;
    credentials: Record<string, string>;
  }) => Promise<{ ok: boolean; message: string }>;
  onSave: (payload: {
    existingConnectionId?: string | null;
    cloneFromConnectionId?: string | null;
    provider: NodeProviderId;
    name: string;
    config: Record<string, string>;
    credentials: Record<string, string>;
    oauthIdentityId?: string | null;
  }) => Promise<boolean>;
  onDisconnect?: (connectionId: string) => Promise<void>;
}

export const DemoPluginConnectionModal: React.FC<DemoPluginConnectionModalProps> = ({
  open,
  pluginMeta,
  existingConnection,
  cloneFromConnection = null,
  existingConnectionsForProvider = [],
  supabaseMedia = [],
  workspaceId = null,
  googleIdentities = [],
  oauthIdentities = [],
  googleOAuthConfigured = false,
  oauthProvidersConfigured = {},
  onRefreshConnections,
  onClose,
  onTest,
  onSave,
  onDisconnect,
}) => {
  const formIdPrefix = useId();
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [identifierTouched, setIdentifierTouched] = useState(false);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [config, setConfig] = useState<Record<string, string>>({});
  const [oauthIdentityId, setOAuthIdentityId] = useState<string | null>(null);
  const [oauthLinkedConnectionId, setOAuthLinkedConnectionId] = useState<string | null>(null);
  const [showGmailSmtpFallback, setShowGmailSmtpFallback] = useState(false);
  const [showProviderManualFallback, setShowProviderManualFallback] = useState(false);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!open || !pluginMeta) return;
    const sourceConn = existingConnection || cloneFromConnection;

    if (existingConnection) {
      const existingIdent =
        typeof existingConnection.config?.identifier === "string" &&
        existingConnection.config.identifier.trim()
          ? existingConnection.config.identifier.trim()
          : slugifySetupIdentifier(existingConnection.name);
      setName(existingConnection.name);
      setIdentifier(existingIdent);
      setIdentifierTouched(true);
    } else if (cloneFromConnection) {
      const suggestedName = `${cloneFromConnection.name} (Copia)`;
      const usedIds = new Set(
        existingConnectionsForProvider
          .map((c) =>
            typeof c.config?.identifier === "string"
              ? c.config.identifier.trim().toLowerCase()
              : ""
          )
          .filter(Boolean)
      );
      let candidateId = slugifySetupIdentifier(suggestedName) || `${pluginMeta.id}-copia`;
      let suffix = 2;
      while (usedIds.has(candidateId.toLowerCase())) {
        candidateId = `${slugifySetupIdentifier(cloneFromConnection.name) || pluginMeta.id}-${suffix}`;
        suffix += 1;
      }
      setName(suggestedName);
      setIdentifier(candidateId);
      setIdentifierTouched(false);
    } else {
      const usedNames = new Set(
        existingConnectionsForProvider.map((c) => c.name.trim().toLowerCase())
      );
      const usedIds = new Set(
        existingConnectionsForProvider
          .map((c) =>
            typeof c.config?.identifier === "string"
              ? c.config.identifier.trim().toLowerCase()
              : ""
          )
          .filter(Boolean)
      );
      let nextNum = existingConnectionsForProvider.length + 1;
      const makeDefaultName = (idx: number) =>
        pluginMeta.id === "custom_tool"
          ? `My Custom Tool #${idx}`
          : idx === 1 && existingConnectionsForProvider.length === 0
            ? pluginMeta.name
            : `${pluginMeta.name} #${idx}`;
      const makeDefaultId = (idx: number) =>
        pluginMeta.id === "custom_tool"
          ? `my-custom-tool-${idx}`
          : `${pluginMeta.id.replace(/_/g, "-")}-${idx}`;

      let candidateName = makeDefaultName(nextNum);
      let candidateId = makeDefaultId(nextNum);
      while (
        usedNames.has(candidateName.toLowerCase()) ||
        usedIds.has(candidateId.toLowerCase())
      ) {
        nextNum += 1;
        candidateName = makeDefaultName(nextNum);
        candidateId = makeDefaultId(nextNum);
      }
      setName(candidateName);
      setIdentifier(candidateId);
      setIdentifierTouched(false);
    }

    const nextCreds: Record<string, string> = {};
    for (const f of pluginMeta.credentialFields) nextCreds[f.name] = "";
    const nextCfg: Record<string, string> = {};
    for (const f of pluginMeta.configFields) {
      const existingVal = sourceConn?.config?.[f.name];
      nextCfg[f.name] =
        existingVal !== undefined && existingVal !== null
          ? String(existingVal)
          : f.defaultValue !== undefined
            ? String(f.defaultValue)
            : "";
    }
    const existingLogo = sourceConn?.config?.customLogoUrl;
    nextCfg.customLogoUrl =
      typeof existingLogo === "string" ? existingLogo : nextCfg.customLogoUrl || "";
    setCredentials(nextCreds);
    setConfig(nextCfg);
    setOAuthIdentityId(sourceConn?.oauthIdentityId || null);
    setOAuthLinkedConnectionId(null);
    setShowGmailSmtpFallback(false);
    const providerSupportsMultiOAuth = Boolean(workspaceId && isProviderOAuthIdClient(pluginMeta.id));
    const providerConfigured = Boolean(oauthProvidersConfigured?.[pluginMeta.id]);
    const hasOAuthLinked = Boolean(sourceConn?.oauthIdentityId);
    const hasManualOnlySaved = Boolean(sourceConn?.hasCredentials && !sourceConn?.oauthIdentityId);
    setShowProviderManualFallback(
      !providerSupportsMultiOAuth || (!hasOAuthLinked && (!providerConfigured || hasManualOnlySaved))
    );
    setRevealedSecrets({});
    setTestResult(null);
  }, [
    open,
    pluginMeta,
    existingConnection,
    cloneFromConnection,
    existingConnectionsForProvider,
    workspaceId,
    oauthProvidersConfigured,
  ]);

  if (!pluginMeta) return null;

  const activeConnectionId = existingConnection?.id || oauthLinkedConnectionId || null;
  const hasStoredSecrets = Boolean(
    existingConnection?.hasCredentials ||
      cloneFromConnection?.hasCredentials ||
      oauthLinkedConnectionId
  );
  const storedHintText =
    existingConnection?.credentialHint || cloneFromConnection?.credentialHint || null;
  const resolvedConfigPayload = {
    ...config,
    identifier:
      slugifySetupIdentifier(identifier || name) || `${pluginMeta.id.replace(/_/g, "-")}-1`,
  };

  const handleUploadCustomLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "icon");
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch("/api/upload", {
        method: "POST",
        headers,
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        setConfig((prev) => ({ ...prev, customLogoUrl: String(data.url) }));
        setTestResult({ ok: true, message: "Logo caricato su chrono-media." });
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            setConfig((prev) => ({ ...prev, customLogoUrl: reader.result as string }));
          }
        };
        reader.readAsDataURL(file);
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rw-conn-modal-title"
      maxWidth="36rem"
      className="max-h-[90dvh] overflow-y-auto chrono-rework-scroll p-5 sm:p-6 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <NodeProviderBadge
            provider={pluginMeta.id}
            customLogoUrl={config.customLogoUrl || null}
            size="md"
          />
          <h2 id="rw-conn-modal-title" className="rw-font-display text-[16px] font-semibold text-[#f1f3f5]">
            {existingConnection
              ? `Configura ${existingConnection.name}`
              : cloneFromConnection
                ? `Duplica ${cloneFromConnection.name}`
                : `Nuovo setup ${pluginMeta.name}`}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi"
          className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const isGoogleSvc =
            pluginMeta.id === "google_drive" ||
            pluginMeta.id === "google_sheets" ||
            pluginMeta.id === "gmail";
          const requiresAuth =
            isGoogleSvc ||
            pluginMeta.credentialFields.some((f) => Boolean(f.required));
          const hasAnySecretInput = pluginMeta.credentialFields.some(
            (f) => typeof credentials[f.name] === "string" && credentials[f.name].trim().length > 0
          );
          if (requiresAuth && !oauthIdentityId && !hasStoredSecrets && !hasAnySecretInput) {
            if (isProviderOAuthIdClient(pluginMeta.id) && workspaceId) {
              setShowProviderManualFallback(true);
            }
            setTestResult({
              ok: false,
              message:
                "Collega un account OAuth oppure inserisci le credenziali richieste prima di salvare.",
            });
            return;
          }
          setSaving(true);
          try {
            const ok = await onSave({
              existingConnectionId: activeConnectionId,
              cloneFromConnectionId: !activeConnectionId ? cloneFromConnection?.id || null : null,
              provider: pluginMeta.id,
              name: name.trim(),
              config: resolvedConfigPayload,
              credentials,
              ...(oauthIdentityId !== null ? { oauthIdentityId } : {}),
            });
            if (ok) onClose();
          } finally {
            setSaving(false);
          }
        }}
        className="flex flex-col gap-3.5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1 text-[12px]">
            <label htmlFor={`${formIdPrefix}-conn-name`} className="text-[#9ea4b0]">
              Nome configurazione *
            </label>
            <input
              id={`${formIdPrefix}-conn-name`}
              type="text"
              required
              value={name}
              onChange={(e) => {
                const nextName = e.target.value;
                setName(nextName);
                if (!identifierTouched) {
                  setIdentifier(slugifySetupIdentifier(nextName));
                }
              }}
              placeholder={pluginMeta.id === "custom_tool" ? "My Custom Tool #1" : pluginMeta.name}
              className="rw-validated-input h-[38px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[13px] text-[#f1f3f5] outline-none"
            />
          </div>

          <div className="flex flex-col gap-1 text-[12px]">
            <label htmlFor={`${formIdPrefix}-conn-ident`} className="text-[#9ea4b0]">
              Identificativo setup *
            </label>
            <input
              id={`${formIdPrefix}-conn-ident`}
              type="text"
              required
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={identifier}
              onChange={(e) => {
                setIdentifierTouched(true);
                setIdentifier(slugifySetupIdentifier(e.target.value));
              }}
              placeholder={pluginMeta.id === "custom_tool" ? "my-custom-tool-1" : `${pluginMeta.id}-1`}
              className="rw-validated-input h-[38px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[13px] font-mono text-[#f1f3f5] outline-none"
            />
          </div>
        </div>

        {cloneFromConnection?.hasCredentials && !existingConnection && (
          <div className="px-3 py-2 rw-squircle-control bg-[#171921] border border-[#2b2f3d] text-[11.5px] text-[#c3c8d4]">
            Le credenziali cifrate vengono clonate automaticamente dalla configurazione di origine se lasci vuoti i campi segreti.
          </div>
        )}

        {(pluginMeta.id === "google_drive" ||
          pluginMeta.id === "google_sheets" ||
          pluginMeta.id === "gmail") &&
          workspaceId && (
            <GoogleOAuthAccountPanel
              workspaceId={workspaceId}
              service={pluginMeta.id as GoogleOAuthServiceId}
              existingConnection={existingConnection}
              linkedConnectionId={oauthLinkedConnectionId}
              googleIdentities={googleIdentities}
              googleOAuthConfigured={googleOAuthConfigured}
              selectedIdentityId={oauthIdentityId}
              onSelectIdentityId={setOAuthIdentityId}
              onOAuthCompleted={async (res) => {
                if (res.identityId) setOAuthIdentityId(res.identityId);
                if (!existingConnection && res.connectionId) {
                  setOAuthLinkedConnectionId(res.connectionId);
                } else if (!res.identityId && !res.connectionId) {
                  setOAuthLinkedConnectionId(null);
                }
                await onRefreshConnections?.();
              }}
            />
          )}

        {(pluginMeta.id === "google_drive" || pluginMeta.id === "google_sheets") &&
          workspaceId && (
            <GoogleResourceConfigPanel
              workspaceId={workspaceId}
              provider={pluginMeta.id}
              connectionId={activeConnectionId}
              identityId={oauthIdentityId}
              config={config}
              onChangeConfig={(patch) =>
                setConfig((prev) => ({ ...prev, ...patch }))
              }
            />
          )}

        {workspaceId && isProviderOAuthIdClient(pluginMeta.id) && (
          <>
            <ProviderOAuthAccountPanel
              workspaceId={workspaceId}
              provider={pluginMeta.id as OAuthProviderId}
              existingConnection={existingConnection}
              linkedConnectionId={oauthLinkedConnectionId}
              identities={oauthIdentities}
              oauthConfigured={Boolean(oauthProvidersConfigured?.[pluginMeta.id])}
              selectedIdentityId={oauthIdentityId}
              config={config}
              onSelectIdentityId={setOAuthIdentityId}
              onChangeConfig={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
              onOAuthCompleted={async (res) => {
                if (res.identityId) {
                  setOAuthIdentityId(res.identityId);
                  setShowProviderManualFallback(false);
                }
                if (!existingConnection && res.connectionId) {
                  setOAuthLinkedConnectionId(res.connectionId);
                } else if (!res.identityId && !res.connectionId) {
                  setOAuthLinkedConnectionId(null);
                }
                await onRefreshConnections?.();
              }}
            />

            {pluginMeta.credentialFields.length > 0 && (
              <button
                type="button"
                onClick={() => setShowProviderManualFallback((prev) => !prev)}
                className="self-start text-[11.5px] text-[#8b92a1] hover:text-[#f1f3f5] cursor-pointer"
              >
                {showProviderManualFallback
                  ? "Nascondi credenziali manuali"
                  : `Oppure inserisci ${PROVIDER_OAUTH_UI_META[pluginMeta.id as OAuthProviderId].manualFallbackLabel}`}
              </button>
            )}
          </>
        )}

        {pluginMeta.id === "gmail" && (
          <button
            type="button"
            onClick={() => setShowGmailSmtpFallback((prev) => !prev)}
            className="self-start text-[11.5px] text-[#8b92a1] hover:text-[#f1f3f5] cursor-pointer"
          >
            {showGmailSmtpFallback
              ? "Nascondi impostazioni SMTP manuali"
              : "Usa credenziali SMTP personalizzate invece di Gmail OAuth"}
          </button>
        )}

        {(pluginMeta.id !== "gmail" || showGmailSmtpFallback) &&
          (!workspaceId ||
            !isProviderOAuthIdClient(pluginMeta.id) ||
            showProviderManualFallback) &&
          pluginMeta.credentialFields.map((field) => {
          const inputId = `${formIdPrefix}-cred-${field.name}`;
          const isPassword = field.type === "password";
          const revealed = Boolean(revealedSecrets[field.name]);
          const needsRequired = Boolean(field.required && !hasStoredSecrets && !oauthIdentityId);
          return (
            <div key={field.name} className="flex flex-col gap-1 text-[12px]">
              <label htmlFor={inputId} className="text-[#9ea4b0]">
                {field.label} {needsRequired ? "*" : ""}
              </label>
              <div className="relative flex items-center">
                <input
                  id={inputId}
                  name={field.name}
                  type={isPassword && !revealed ? "password" : "text"}
                  required={needsRequired}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={credentials[field.name] || ""}
                  onChange={(e) =>
                    setCredentials((prev) => ({ ...prev, [field.name]: e.target.value }))
                  }
                  placeholder={
                    storedHintText
                      ? `Salvata (${storedHintText}), lascia vuoto per mantenere`
                      : field.placeholder || ""
                  }
                  className={cn(
                    "rw-validated-input w-full h-[38px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[13px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none",
                    isPassword && "pr-9"
                  )}
                />
                {isPassword && (
                  <button
                    type="button"
                    aria-label={revealed ? `Nascondi ${field.label}` : `Mostra ${field.label}`}
                    aria-pressed={revealed}
                    onClick={() =>
                      setRevealedSecrets((prev) => ({ ...prev, [field.name]: !revealed }))
                    }
                    className="absolute right-2 w-6 h-6 rw-squircle-control text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {pluginMeta.id === "cloudflare" && workspaceId && (
          <CloudflareZoneDiscoveryBar
            workspaceId={workspaceId}
            connectionId={activeConnectionId}
            inlineApiToken={credentials.apiToken || ""}
            selectedZoneId={config.zoneId || ""}
            onSelectZoneId={(zoneId) => setConfig((prev) => ({ ...prev, zoneId }))}
          />
        )}

        {(pluginMeta.id !== "gmail" || showGmailSmtpFallback) &&
          pluginMeta.configFields.map((field) => {
          if (field.name === "customLogoUrl") return null;
          if (
            (pluginMeta.id === "google_drive" &&
              (field.name === "parentFolderId" || field.name === "parentFolderName")) ||
            (pluginMeta.id === "google_sheets" &&
              (field.name === "spreadsheetId" ||
                field.name === "spreadsheetTitle" ||
                field.name === "range"))
          ) {
            return null;
          }
          const inputId = `${formIdPrefix}-cfg-${field.name}`;
          if (field.type === "select" && field.options) {
            return (
              <div key={field.name} className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={inputId} className="text-[#9ea4b0]">
                  {field.label}
                </label>
                <CompactDropdown
                  fullWidth
                  size="md"
                  options={field.options.map((o) => ({ value: o.value, label: o.label }))}
                  value={config[field.name] || String(field.defaultValue || field.options[0]?.value || "")}
                  onChange={(val) => {
                    setConfig((prev) => {
                      const next = { ...prev, [field.name]: val };
                      if (
                        field.name === "encryption" &&
                        (prev.smtpPort === "465" || prev.smtpPort === "587" || prev.smtpPort === "25" || !prev.smtpPort)
                      ) {
                        next.smtpPort = val === "tls" ? "465" : val === "none" ? "25" : "587";
                      }
                      return next;
                    });
                  }}
                />
              </div>
            );
          }

          if (field.type === "boolean") {
            const checked =
              config[field.name] !== undefined
                ? config[field.name] !== "false" && config[field.name] !== "0"
                : Boolean(field.defaultValue);
            return (
              <div
                key={field.name}
                className="flex items-center justify-between gap-3 px-3 py-2 rw-squircle-control bg-[#121317] border border-[#262932]"
              >
                <label htmlFor={inputId} className="text-[12px] text-[#d4d8e0] cursor-pointer">
                  {field.label}
                </label>
                <button
                  id={inputId}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, [field.name]: checked ? "false" : "true" }))
                  }
                  className={cn(
                    "w-9 h-5 rounded-full p-0.5 flex items-center cursor-pointer transition-colors shrink-0",
                    checked ? "bg-[#f1f3f5]" : "bg-[#2c303b]"
                  )}
                >
                  <span
                    className={cn(
                      "w-4 h-4 rounded-full transition-transform",
                      checked ? "translate-x-4 bg-[#0c0d10]" : "translate-x-0 bg-[#9ea4b0]"
                    )}
                  />
                </button>
              </div>
            );
          }

          return (
            <div key={field.name} className="flex flex-col gap-1 text-[12px]">
              <label htmlFor={inputId} className="text-[#9ea4b0]">
                {field.label} {field.required ? "*" : ""}
              </label>
              <input
                id={inputId}
                name={field.name}
                type={field.type === "number" ? "number" : "text"}
                required={Boolean(field.required)}
                min={field.type === "number" ? 1 : undefined}
                max={field.type === "number" ? 65535 : undefined}
                inputMode={field.type === "number" ? "numeric" : undefined}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={config[field.name] || ""}
                onChange={(e) => setConfig((prev) => ({ ...prev, [field.name]: e.target.value }))}
                placeholder={field.placeholder || ""}
                className="rw-validated-input h-[38px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[13px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
              />
            </div>
          );
        })}

        {/* Custom Logo Customizer (supported on EVERY tool & custom node) */}
        <div className="rw-squircle-tray p-3.5 bg-[#121317] border border-[#242731] flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] text-[#d4d8e0] font-medium">
              <ImageIcon className="w-3.5 h-3.5 text-[#9ea4b0]" />
              <span>Logo personalizzato strumento (opzionale)</span>
            </div>
            {config.customLogoUrl && (
              <button
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, customLogoUrl: "" }))}
                className="text-[11px] text-[#6c727f] hover:text-rose-300 cursor-pointer"
              >
                Ripristina default
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="url"
              value={config.customLogoUrl || ""}
              onChange={(e) => setConfig((prev) => ({ ...prev, customLogoUrl: e.target.value }))}
              placeholder="URL SVG/WebP/PNG o carica dal computer"
              className="flex-1 h-[32px] px-2.5 rw-squircle-control bg-[#181a21] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
            />
            <label className="h-[32px] px-3 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingLogo ? "Caricamento..." : "Carica file"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleUploadCustomLogo(e)}
              />
            </label>
          </div>

          {supabaseMedia.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto chrono-rework-scroll pt-0.5">
              {supabaseMedia.slice(0, 8).map((asset) => (
                <button
                  key={asset.path}
                  type="button"
                  title={asset.name}
                  onClick={() => setConfig((prev) => ({ ...prev, customLogoUrl: asset.url }))}
                  className={cn(
                    "w-7 h-7 rw-squircle-badge-sm border overflow-hidden shrink-0 cursor-pointer transition-colors",
                    config.customLogoUrl === asset.url
                      ? "border-white ring-1 ring-white/40"
                      : "border-[#2a2d38] hover:border-[#4b5163]"
                  )}
                >
                  <img src={asset.url} alt={asset.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {testResult && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "rw-squircle-control px-3 py-2 text-[12px] flex items-center gap-2 border",
              testResult.ok
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/35 bg-rose-500/10 text-rose-300"
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={testing}
              onClick={async () => {
                setTesting(true);
                try {
                  const res = await onTest({
                    provider: pluginMeta.id,
                    existingConnectionId: activeConnectionId || undefined,
                    cloneFromConnectionId: !activeConnectionId ? cloneFromConnection?.id : undefined,
                    oauthIdentityId,
                    config: resolvedConfigPayload,
                    credentials,
                  });
                  setTestResult(res);
                } finally {
                  setTesting(false);
                }
              }}
              className="min-h-[1.875rem] px-3 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plug className="w-3.5 h-3.5" />
              <span>{testing ? "Verifica..." : "Testa connessione"}</span>
            </button>

            {existingConnection && onDisconnect && (
              <button
                type="button"
                onClick={async () => {
                  await onDisconnect(existingConnection.id);
                  onClose();
                }}
                className="min-h-[1.875rem] px-3 rw-squircle-control border border-rose-500/35 text-[12px] text-rose-300 hover:bg-rose-500/10 cursor-pointer"
              >
                Elimina setup
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="min-h-[1.875rem] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
          >
            {saving
              ? "Salvataggio..."
              : activeConnectionId
                ? "Salva configurazione"
                : cloneFromConnection
                  ? "Duplica configurazione"
                  : "Crea configurazione"}
          </button>
        </div>
      </form>
    </RwNativeDialog>
  );
};

interface DemoNewProjectModalProps {
  open: boolean;
  users: DemoUser[];
  clients?: ClientRecord[];
  activeOperatorId?: string;
  existingCount: number;
  supabaseMedia?: SupabaseCoverAsset[];
  onClose: () => void;
  onCreate: (project: DemoProject) => void;
  onRequestNewClient?: () => void;
}

export const DemoNewProjectModal: React.FC<DemoNewProjectModalProps> = ({
  open,
  users,
  clients = [],
  activeOperatorId,
  existingCount,
  supabaseMedia = [],
  onClose,
  onCreate,
  onRequestNewClient,
}) => {
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("Planned");
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [leadId, setLeadId] = useState<string>(activeOperatorId || users[0]?.id || "");
  const [clientIds, setClientIds] = useState<string[]>([]);
  const [targetDate, setTargetDate] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [icon, setIcon] = useState("layers");
  const [iconBg, setIconBg] = useState("#18181b");
  const [iconColor, setIconColor] = useState("#f4f4f5");
  const [coverUrl, setCoverUrl] = useState<string | null>(
    DEMO_COVER_PRESETS[existingCount % DEMO_COVER_PRESETS.length]?.url || null
  );
  const [coverGradient, setCoverGradient] = useState<string | null>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!leadId && (activeOperatorId || users[0]?.id)) {
      setLeadId(activeOperatorId || users[0]?.id || "");
    }
  }, [open, leadId, activeOperatorId, users]);

  const statusOptions = (["Planned", "In Progress", "Backlog", "Paused"] as const).map((s) => ({
    value: s,
    label: PROJECT_STATUS_META[s].label,
    icon: (
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: PROJECT_STATUS_META[s].dotColor }}
      />
    ),
  }));

  const priorityOptions = (["urgent", "high", "medium", "low", "none"] as const).map((p) => ({
    value: p,
    label: PRIORITY_META[p].label,
    icon: <PriorityGlyph priority={p} />,
  }));

  const leadOptions =
    users.length > 0
      ? users.map((u) => ({ value: u.id, label: u.name, hint: u.initials }))
      : [{ value: "u-1", label: "Operatore", hint: "OP" }];

  if (!open) return null;

  const submit = () => {
    if (!name.trim()) return;
    const nextNum = 322 + existingCount;
    const cleanName = name.trim();
    const cleanRepo = repoUrl.trim();
    onCreate({
      id: `p-${Date.now()}`,
      identifier: `PRJ-${nextNum}`,
      name: cleanName,
      summary: summary.trim() || "Nuovo progetto workspace con milestone e costi collegati.",
      description: description.trim() || "",
      coverUrl: coverUrl || "",
      coverGradient,
      iconKey: inferProjectIconKey(cleanName, cleanName.toLowerCase(), icon),
      icon,
      iconBg,
      iconColor,
      status,
      priority,
      leadId: leadId || users[0]?.id || "u-1",
      memberIds: leadId ? [leadId] : users[0]?.id ? [users[0].id] : [],
      clientId: clientIds[0] || null,
      clientIds,
      targetDate: targetDate || "-",
      repoUrl: cleanRepo || undefined,
      links: cleanRepo
        ? [
            {
              id: `lnk-${Date.now()}`,
              title: cleanRepo.includes("github") ? "Repository GitHub" : "Risorsa progetto",
              url: cleanRepo,
              category: cleanRepo.includes("github") ? "github" : "custom",
            },
          ]
        : [],
      milestones: [],
    });
    setName("");
    setSummary("");
    setDescription("");
    setClientIds([]);
    setTargetDate("");
    setRepoUrl("");
    onClose();
  };

  return (
    <>
      <RwNativeDialog
        open={open}
        onClose={onClose}
        ariaLabelledBy="rw-new-project-title"
        maxWidth="41rem"
        className="bg-[#14161c] max-h-[90dvh] overflow-hidden flex flex-col gap-0"
      >
        <div
          className="flex flex-col overflow-y-auto chrono-rework-scroll"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
        >
          {/* Seamless Top Cover Preview & Overlapping Squircle Icon */}
          <div className="relative h-24 w-full bg-[#191b22] overflow-hidden shrink-0">
            {coverUrl ? (
              <img
                src={resolveProjectCover(coverUrl, name || "chrono-new")}
                alt="Copertina nuovo progetto"
                className="w-full h-full object-cover"
              />
            ) : coverGradient ? (
              <div className="w-full h-full" style={{ background: coverGradient }} />
            ) : null}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(180deg, rgba(20,22,28,0.18) 0%, #14161c 100%)",
              }}
            />

            <div className="absolute top-3 left-5 right-4 flex items-center justify-between gap-3">
              <span
                id="rw-new-project-title"
                className="text-[12px] font-medium text-[#d4d8e0]/90 bg-[#14161c]/75 backdrop-blur-sm px-2.5 py-1 rw-squircle-control"
              >
                Nuovo progetto
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCoverPickerOpen(true)}
                  className="h-7 px-2.5 rw-squircle-control bg-[#14161c]/80 hover:bg-[#1c1e25] text-[11.5px] text-[#e4e7ed] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Copertina</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Chiudi finestra"
                  className="w-7 h-7 rw-squircle-control bg-[#14161c]/80 hover:bg-[#1c1e25] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-6 pb-5 pt-2 flex flex-col gap-4">
            {/* Project Squircle Trigger + Borderless Monumental Input */}
            <div className="flex items-start gap-3.5">
              <button
                type="button"
                onClick={() => setIconPickerOpen(true)}
                title="Personalizza icona progetto"
                className="shrink-0 mt-0.5 cursor-pointer hover:opacity-90 transition-opacity"
              >
                <ProjectSquircleBadge
                  iconKey={inferProjectIconKey(name || "new", name || "new", icon)}
                  icon={icon}
                  iconBg={iconBg}
                  iconColor={iconColor}
                  name={name || "Nuovo"}
                  size="lg"
                />
              </button>

              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <input
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome del progetto"
                  data-autofocus="true"
                  className="rw-borderless-input rw-font-display w-full bg-transparent text-[20px] font-semibold tracking-tight text-[#f1f3f5] placeholder:text-[#555b68] focus:outline-none"
                />
                <input
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Breve sommario dell'obiettivo..."
                  className="rw-borderless-input w-full bg-transparent text-[13px] text-[#c5cad4] placeholder:text-[#555b68] focus:outline-none"
                />
              </div>
            </div>

            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Specifiche tecniche, architettura o deliverable (supporta Markdown)..."
              className="rw-borderless-input w-full resize-none bg-[#191b22]/65 rw-squircle-control px-3 py-2.5 text-[13px] leading-relaxed text-[#d4d8e0] placeholder:text-[#555b68] focus:outline-none"
            />

            {/* Flowless Inline Properties Strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              <CompactDropdown
                options={statusOptions}
                value={status}
                onChange={(v) => setStatus(v as ProjectStatus)}
                triggerClassName="min-h-[1.875rem]"
                showChevron={false}
              />
              <CompactDropdown
                options={priorityOptions}
                value={priority}
                onChange={(v) => setPriority(v as IssuePriority)}
                triggerClassName="min-h-[1.875rem]"
                showChevron={false}
              />
              <CompactDropdown
                options={leadOptions}
                value={leadId || leadOptions[0]?.value || "u-1"}
                onChange={setLeadId}
                triggerClassName="min-h-[1.875rem]"
                showChevron={false}
              />
              <ClientMultiSelectDropdown
                clients={clients}
                value={clientIds}
                onChange={setClientIds}
                placeholder="Clienti (opzionale)"
                triggerClassName="min-h-[1.875rem]"
                onRequestNewClient={onRequestNewClient}
              />
              <label className="min-h-[1.875rem] px-2.5 rw-squircle-control bg-[#191b22] border border-[#262932] text-[11.5px] text-[#c5cad4] inline-flex items-center gap-1.5">
                <Calendar className="w-3 h-3 text-[#8b92a1]" />
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  style={{ colorScheme: "dark" }}
                  className="bg-transparent text-[11.5px] font-mono text-[#c5cad4] focus:outline-none cursor-pointer"
                />
              </label>
            </div>

            <div className="relative flex items-center">
              <Link2 className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 pointer-events-none" />
              <input
                type="url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="Repository o link principale (https://github.com/...)"
                className="w-full h-8 pl-8 pr-3 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#555b68] focus:outline-none"
              />
            </div>

            {/* Flowless Footer (Zero horizontal divider bar) */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={!name.trim()}
                onClick={submit}
                className="h-8 px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-35 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Crea progetto</span>
                <KbdHint className="bg-black/10 border-black/15 text-[#0c0d10]">↵</KbdHint>
              </button>
            </div>
          </div>
        </div>
      </RwNativeDialog>

      <ProjectIconPicker
        isOpen={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        icon={icon}
        iconBg={iconBg}
        iconColor={iconColor}
        projectName={name || "Nuovo progetto"}
        supabaseAssets={supabaseMedia}
        onSave={({ icon: nextIcon, iconBg: nextBg, iconColor: nextColor }) => {
          setIcon(nextIcon);
          setIconBg(nextBg);
          setIconColor(nextColor);
        }}
      />

      <ProjectCoverPicker
        isOpen={coverPickerOpen}
        onClose={() => setCoverPickerOpen(false)}
        currentCoverUrl={coverUrl}
        currentCoverGradient={coverGradient}
        supabaseAssets={supabaseMedia}
        onSave={({ coverUrl: nextUrl, coverGradient: nextGrad }) => {
          setCoverUrl(nextUrl);
          setCoverGradient(nextGrad);
        }}
      />
    </>
  );
};

export interface DemoNodeDetailModalProps {
  open: boolean;
  node: DemoNodeItem | null;
  projects: DemoProject[];
  runs: DemoNodeRunItem[];
  catalog?: NodePluginCatalogEntry[];
  busyRun?: boolean;
  onClose: () => void;
  onTestRun?: (nodeId: string) => void;
  onEdit?: (node: DemoNodeItem) => void;
  onToggle?: (nodeId: string) => void;
  onDelete?: (nodeId: string) => void;
}

export const DemoNodeDetailModal: React.FC<DemoNodeDetailModalProps> = ({
  open,
  node,
  projects,
  runs,
  catalog = [],
  busyRun = false,
  onClose,
  onTestRun,
  onEdit,
  onToggle,
  onDelete,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedRunId, setCopiedRunId] = useState<string | null>(null);
  const deletingRef = React.useRef(false);

  if (!node) return null;

  const project = node.projectId ? projects.find((p) => p.id === node.projectId) : null;
  const triggerCatalog = catalog.find((c) => c.id === node.triggerProvider);
  const triggerMeta = triggerCatalog?.triggers.find((t) => t.id === node.triggerEvent);
  const matchingRuns = runs.filter((r) => r.nodeName === node.name).slice(0, 6);

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rw-node-detail-title"
      maxWidth="46rem"
      className="max-h-[90dvh] overflow-y-auto chrono-rework-scroll p-6 sm:p-7 flex flex-col gap-5"
    >
      {/* Header Flowless (Zero horizontal divider) */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#d4d8e0]">
              <span
                className={cn(
                  "w-2 h-2 rounded-full shrink-0",
                  node.enabled ? "bg-emerald-400" : "bg-[#525663]"
                )}
              />
              <span>{node.enabled ? "Attivo" : "In pausa"}</span>
            </span>
            {project && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rw-squircle-badge-sm bg-[#1c1e25] border border-[#2c303b] text-[11px] text-[#d4d8e0]">
                <ProjectSquircleBadge
                  iconKey={project.iconKey}
                  icon={project.icon}
                  iconBg={project.iconBg}
                  iconColor={project.iconColor}
                  size="xs"
                />
                <span>{project.name}</span>
              </span>
            )}
            <span className="text-[11px] font-mono text-[#6c727f]">
              {node.runCount} run, ultimo: {node.lastRun}
            </span>
          </div>

          <h2
            id="rw-node-detail-title"
            className="rw-font-display text-[19px] font-semibold tracking-tight text-[#f1f3f5]"
          >
            {node.name}
          </h2>
          {node.description && (
            <p className="text-[12.5px] text-[#9ea4b0] leading-relaxed">{node.description}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi dettaglio flusso"
          className="w-8 h-8 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Section 1: Trigger Ingresso */}
      <div className="rw-squircle-tray p-4 bg-[#17191f] border border-[#262932] flex flex-col gap-3">
        <span className="text-[11.5px] font-medium text-[#9ea4b0]">
          Trigger iniziale
        </span>

        <div className="flex items-center gap-3.5">
          <span className="w-12 h-12 rw-squircle-badge bg-[#121317] border border-[#262932] inline-flex items-center justify-center shrink-0">
            <NodeProviderBadge
              provider={node.triggerProvider}
              customLogoUrl={node.triggerCustomLogoUrl}
              size="lg"
            />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-[14.5px] font-semibold text-[#f1f3f5]">
              {node.triggerConnectionName
                ? `${node.triggerConnectionName} (${getProviderDisplayName(node.triggerProvider)})`
                : getProviderDisplayName(node.triggerProvider)}: {triggerMeta?.label || node.triggerLabel}
            </span>
            <span className="text-[12px] text-[#9ea4b0]">
              {triggerMeta?.description || "Evento configurato come punto di ingresso del workflow."}
            </span>
          </div>
        </div>

        {node.inboundUrl && (
          <div className="mt-1 p-2.5 rw-squircle-control bg-[#111216] border border-[#23262f] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Webhook className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <code className="text-[11.5px] font-mono text-[#d4d8e0] truncate">
                {node.inboundUrl}
              </code>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(node.inboundUrl || "");
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 1600);
              }}
              className="h-[28px] px-2.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#262933] border border-[#323642] text-[11px] text-[#f1f3f5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedUrl ? "Copiato" : "Copia URL"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Section 2: Stack Sequenziale delle Azioni */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-[#f1f3f5]">
            Stack utilizzato ({node.steps.length} {node.steps.length === 1 ? "step" : "step in sequenza"})
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {node.steps.map((step, idx) => {
            const actionMeta = catalog
              .find((p) => p.id === step.provider)
              ?.actions.find((a) => a.id === step.action);
            const paramEntries = Object.entries(step.params || {}).filter(
              ([, v]) => v !== undefined && v !== null && String(v).trim() !== ""
            );

            return (
              <div
                key={step.id}
                className="rw-squircle-card p-4 bg-[#181a21] border border-[#262932] flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rw-squircle-badge-sm bg-[#121317] border border-[#2b2e3a] text-[11px] font-mono text-[#9ea4b0] flex items-center justify-center shrink-0">
                      {idx + 2}
                    </span>
                    <span className="w-10 h-10 rw-squircle-badge bg-[#121317] border border-[#262932] inline-flex items-center justify-center shrink-0">
                      <NodeProviderBadge
                        provider={step.provider}
                        customLogoUrl={step.customLogoUrl}
                        size="md"
                      />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[13.5px] font-semibold text-[#f1f3f5] truncate">
                        {step.connectionName
                          ? `${step.connectionName} (${getProviderDisplayName(step.provider)})`
                          : getProviderDisplayName(step.provider)}: {actionMeta?.label || step.label}
                      </span>
                      <span className="text-[11.5px] text-[#9ea4b0] truncate">
                        {actionMeta?.description || step.action}
                      </span>
                    </div>
                  </div>
                </div>

                {paramEntries.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-9">
                    {paramEntries.map(([k, v]) => (
                      <div
                        key={k}
                        className="px-2.5 py-1.5 rw-squircle-control bg-[#121317] border border-[#22252f] flex flex-col gap-0.5 min-w-0"
                      >
                        <span className="text-[10.5px] font-mono text-[#6c727f]">{k}</span>
                        <span className="text-[12px] text-[#d4d8e0] truncate">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: Ultime Tracce di Esecuzione */}
      <div className="flex flex-col gap-2">
        <span className="text-[12.5px] font-medium text-[#f1f3f5]">
          Esecuzioni recenti ({matchingRuns.length})
        </span>
        {matchingRuns.length === 0 ? (
          <div className="rw-squircle-tray p-4 text-[12px] text-[#6c727f]">
            Nessuna esecuzione registrata per questo flusso. Premi Testa esecuzione per verificarlo.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {matchingRuns.map((r) => {
              const passed = r.spans.filter((s) => s.status === "success").length;
              return (
                <div
                  key={r.id}
                  className="px-3.5 py-2.5 rw-squircle-control bg-[#14151a] border border-[#22252f] flex flex-wrap items-center justify-between gap-2 text-[12px]"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <RunProgressIndicator
                      status={r.status}
                      passedCount={passed}
                      totalCount={r.spans.length}
                    />
                    <span className="text-[#f1f3f5] truncate">{r.summary}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(r.id);
                        setCopiedRunId(r.id);
                        setTimeout(() => setCopiedRunId((prev) => (prev === r.id ? null : prev)), 1400);
                      }}
                      title="Copia Run ID"
                      className="h-[22px] px-2 rw-squircle-badge-sm bg-[#101115] border border-[#252833] hover:border-[#3e4354] text-[10.5px] font-mono text-[#8a909e] hover:text-[#f1f3f5] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{r.id}</span>
                      {copiedRunId === r.id ? (
                        <Check className="w-2.5 h-2.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-2.5 h-2.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono text-[#6c727f] shrink-0">
                    <span>
                      {r.status === "running" || r.status === "pending" ? "In corso..." : `${r.durationMs}ms`}
                    </span>
                    <span>{r.executedAt}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Actions (Zero horizontal divider) */}
      <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onToggle && (
            <button
              type="button"
              onClick={() => onToggle(node.id)}
              className="min-h-[36px] px-3.5 rw-squircle-control border border-[#2e323d] bg-[#17191f] hover:bg-[#1f222b] text-[12.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>{node.enabled ? "Metti in pausa" : "Attiva flusso"}</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                if (deletingRef.current) return;
                deletingRef.current = true;
                onClose();
                void Promise.resolve(onDelete(node.id)).finally(() => {
                  deletingRef.current = false;
                });
              }}
              className="min-h-[36px] px-3.5 rw-squircle-control border border-rose-500/30 text-[12.5px] text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Elimina</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(node);
              }}
              className="min-h-[36px] px-4 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] text-[12.5px] font-medium text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Modifica</span>
            </button>
          )}
          {onTestRun && (
            <button
              type="button"
              disabled={busyRun}
              onClick={() => onTestRun(node.id)}
              className="min-h-[36px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-75 text-[#0c0d10] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {busyRun ? (
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border-2 border-amber-600/30 border-t-amber-600 animate-spin motion-reduce:animate-none"
                />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{busyRun ? "In esecuzione..." : "Testa esecuzione"}</span>
            </button>
          )}
        </div>
      </div>
    </RwNativeDialog>
  );
};
