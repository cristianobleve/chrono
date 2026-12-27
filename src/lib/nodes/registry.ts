import type { NodeProviderId } from "@/types";
import type {
  NodeOutputFieldDef,
  NodePluginCatalogEntry,
  NodePluginDefinition,
} from "@/lib/nodes/types";
import { chronoPlugin } from "@/lib/nodes/plugins/chronoPlugin";
import { discordPlugin } from "@/lib/nodes/plugins/discordPlugin";
import { gmailPlugin } from "@/lib/nodes/plugins/gmailPlugin";
import { smtpPlugin } from "@/lib/nodes/plugins/smtpPlugin";
import { telegramPlugin } from "@/lib/nodes/plugins/telegramPlugin";
import { fattureInCloudPlugin } from "@/lib/nodes/plugins/fattureInCloudPlugin";
import { ddtPdfPlugin } from "@/lib/nodes/plugins/ddtPdfPlugin";
import { webhookPlugin } from "@/lib/nodes/plugins/webhookPlugin";
import { githubPlugin } from "@/lib/nodes/plugins/githubPlugin";
import {
  googleDrivePlugin,
  googleSheetsPlugin,
} from "@/lib/nodes/plugins/googleWorkspacePlugin";
import { aiParserPlugin } from "@/lib/nodes/plugins/aiParserPlugin";
import {
  extpacketsPdfPlugin,
  extpacketsMediaPlugin,
} from "@/lib/nodes/plugins/extpacketsPlugins";
import {
  slackPlugin,
  whatsappPlugin,
  notionPlugin,
} from "@/lib/nodes/plugins/messagingOpsPlugins";
import {
  linearPlugin,
  gitlabPlugin,
  vercelPlugin,
  supabasePlugin,
  cloudflarePlugin,
} from "@/lib/nodes/plugins/devCloudPlugins";
import {
  stripePlugin,
  arubaSdiPlugin,
  customToolPlugin,
} from "@/lib/nodes/plugins/financeCustomPlugins";

const ALL_PLUGINS: NodePluginDefinition[] = [
  chronoPlugin,
  extpacketsPdfPlugin,
  extpacketsMediaPlugin,
  discordPlugin,
  slackPlugin,
  telegramPlugin,
  whatsappPlugin,
  gmailPlugin,
  smtpPlugin,
  fattureInCloudPlugin,
  arubaSdiPlugin,
  stripePlugin,
  ddtPdfPlugin,
  aiParserPlugin,
  githubPlugin,
  gitlabPlugin,
  linearPlugin,
  notionPlugin,
  vercelPlugin,
  supabasePlugin,
  cloudflarePlugin,
  googleDrivePlugin,
  googleSheetsPlugin,
  webhookPlugin,
  customToolPlugin,
];

const PLUGIN_MAP = new Map<NodeProviderId, NodePluginDefinition>(
  ALL_PLUGINS.map((plugin) => [plugin.id, plugin])
);

export function getNodePlugin(providerId: string): NodePluginDefinition | null {
  return PLUGIN_MAP.get(providerId as NodeProviderId) || null;
}

export function listNodePlugins(): NodePluginDefinition[] {
  return ALL_PLUGINS;
}

const ACTION_OUTPUT_FIELDS: Record<string, NodeOutputFieldDef[]> = {
  "chrono:upsert_issue": [
    { key: "issue.id", label: "ID Issue", sample: "issue-123" },
    { key: "issue.identifier", label: "Identificativo Issue", sample: "CHR-42" },
    { key: "issue.title", label: "Titolo Issue", sample: "Verifica quadro elettrico" },
    { key: "issue.status", label: "Stato Issue", sample: "todo" },
    { key: "issue.priority", label: "Priorita Issue", sample: "medium" },
  ],
  "chrono:create_project_update": [
    { key: "update.id", label: "ID Aggiornamento", sample: "upd-123" },
    { key: "update.status", label: "Stato salute", sample: "on_track" },
    { key: "update.body", label: "Testo aggiornamento", sample: "Collaudo completato" },
    { key: "projectId", label: "ID Progetto", sample: "proj-123" },
  ],
  "chrono:create_cost_entry": [
    { key: "costEntry.id", label: "ID Voce Costo", sample: "cost-123" },
    { key: "costEntry.description", label: "Descrizione voce", sample: "Cavi 3x2.5" },
    { key: "costEntry.quantity", label: "Quantita", sample: "10" },
    { key: "costEntry.unitPrice", label: "Prezzo unitario", sample: "12.5" },
    { key: "costEntry.currency", label: "Valuta", sample: "EUR" },
  ],
  "chrono:create_milestone": [
    { key: "milestone.id", label: "ID Milestone", sample: "ms-1" },
    { key: "milestone.name", label: "Nome Milestone", sample: "Collaudo Finale" },
    { key: "milestone.completed", label: "Completata", sample: "false" },
    { key: "projectId", label: "ID Progetto", sample: "proj-123" },
  ],
  "chrono:update_project_status": [
    { key: "project.id", label: "ID Progetto", sample: "proj-123" },
    { key: "project.identifier", label: "Identificativo Progetto", sample: "PRJ-321" },
    { key: "project.name", label: "Nome Progetto", sample: "Cantiere Alpha" },
    { key: "project.status", label: "Nuovo stato", sample: "In Progress" },
  ],
  "extpackets_pdf:prepare_ddt_compiler_payload": [
    { key: "suite", label: "Suite PDF", sample: "extpackets_pdf" },
    { key: "targetViewer", label: "Modalita viewer", sample: "visualizer" },
    { key: "workerSrc", label: "Path worker PDF", sample: "/workers/pdf.worker.min.mjs" },
    { key: "ddt.documentNumber", label: "Numero DDT", sample: "DDT-20261227-001" },
    { key: "ddt.issueDate", label: "Data emissione DDT", sample: "2026-12-27" },
    { key: "ddt.totals.grossTotal", label: "Totale lordo DDT", sample: "152.5" },
  ],
  "extpackets_pdf:analyze_pdf_entities": [
    { key: "vatNumbers", label: "Partite IVA rilevate", sample: "[\"IT09876543210\"]" },
    { key: "fiscalCodes", label: "Codici fiscali rilevati", sample: "[\"BLVCST95A01H501X\"]" },
    { key: "ibans", label: "IBAN rilevati", sample: "[]" },
    { key: "length", label: "Lunghezza testo analizzato", sample: "1240" },
  ],
  "extpackets_media:register_media_asset": [
    { key: "title", label: "Titolo contenuto", sample: "Demo Release" },
    { key: "mediaUrl", label: "URL stream o file", sample: "https://cdn.cristianobleve.com/streams/demo/master.m3u8" },
    { key: "kind", label: "Player target", sample: "video" },
    { key: "theme", label: "Tema player", sample: "monochrome" },
  ],
  "extpackets_media:probe_stream_manifest": [
    { key: "status", label: "Codice HTTP", sample: "200" },
    { key: "url", label: "URL stream verificato", sample: "https://cdn.cristianobleve.com/streams/demo/master.m3u8" },
  ],
  "discord:send_webhook_message": [
    { key: "delivered", label: "Consegnato", sample: "true" },
    { key: "status", label: "Codice HTTP", sample: "204" },
  ],
  "discord:send_channel_message": [
    { key: "messageId", label: "ID Messaggio Discord", sample: "12901234567890" },
    { key: "channelId", label: "ID Canale Discord", sample: "1234567890" },
  ],
  "discord:send_release_changelog": [
    { key: "delivered", label: "Consegnato", sample: "true" },
    { key: "version", label: "Versione rilasciata", sample: "v2.4.0" },
  ],
  "slack:post_message": [
    { key: "delivered", label: "Consegnato via Webhook", sample: "true" },
    { key: "ts", label: "Timestamp messaggio Slack", sample: "1735300000.000100" },
    { key: "channel", label: "ID Canale Slack", sample: "C01234567" },
  ],
  "slack:post_block_update": [
    { key: "delivered", label: "Consegnato via Webhook", sample: "true" },
    { key: "ts", label: "Timestamp messaggio Slack", sample: "1735300000.000100" },
    { key: "channel", label: "ID Canale Slack", sample: "C01234567" },
  ],
  "telegram:send_message": [
    { key: "messageId", label: "ID Messaggio Telegram", sample: "412" },
    { key: "chatId", label: "Chat ID Telegram", sample: "-100123456789" },
  ],
  "telegram:send_document_or_link": [
    { key: "messageId", label: "ID Messaggio Telegram", sample: "413" },
    { key: "chatId", label: "Chat ID Telegram", sample: "-100123456789" },
  ],
  "whatsapp:send_text_message": [
    { key: "messageId", label: "ID Messaggio WhatsApp", sample: "wamid.HBg..." },
    { key: "to", label: "Numero destinatario", sample: "393401234567" },
  ],
  "whatsapp:send_document_link": [
    { key: "messageId", label: "ID Messaggio WhatsApp", sample: "wamid.HBg..." },
    { key: "to", label: "Numero destinatario", sample: "393401234567" },
  ],
  "gmail:send_email": [
    { key: "provider", label: "Canale invio", sample: "gmail_api" },
    { key: "id", label: "ID Messaggio Gmail API", sample: "18fa20c9" },
    { key: "messageId", label: "Message-ID SMTP", sample: "<msg@gmail.com>" },
    { key: "to", label: "Destinatario", sample: "cliente@azienda.it" },
  ],
  "gmail:send_ddt_notification_email": [
    { key: "provider", label: "Canale invio", sample: "gmail_api" },
    { key: "id", label: "ID Messaggio Gmail API", sample: "18fa20c9" },
    { key: "messageId", label: "Message-ID SMTP", sample: "<msg@gmail.com>" },
    { key: "to", label: "Destinatario", sample: "amministrazione@cliente.it" },
  ],
  "smtp:send_email": [
    { key: "provider", label: "Provider", sample: "smtp" },
    { key: "host", label: "Host SMTP", sample: "smtp.tuodominio.it" },
    { key: "port", label: "Porta SMTP", sample: "587" },
    { key: "encryption", label: "Crittografia", sample: "starttls" },
    { key: "messageId", label: "Message-ID SMTP", sample: "<msg@tuodominio.it>" },
    { key: "to", label: "Destinatario", sample: "cliente@azienda.it" },
  ],
  "smtp:send_digest_report": [
    { key: "provider", label: "Provider", sample: "smtp" },
    { key: "host", label: "Host SMTP", sample: "smtp.tuodominio.it" },
    { key: "port", label: "Porta SMTP", sample: "587" },
    { key: "encryption", label: "Crittografia", sample: "starttls" },
    { key: "messageId", label: "Message-ID SMTP", sample: "<msg@tuodominio.it>" },
    { key: "to", label: "Destinatario", sample: "responsabile@azienda.it" },
  ],
  "fatture_in_cloud:create_delivery_note_draft": [
    { key: "provider", label: "Provider contabile", sample: "fatture_in_cloud" },
    { key: "documentType", label: "Tipo documento", sample: "delivery_note" },
    { key: "documentId", label: "ID Documento", sample: "448120" },
    { key: "documentUrl", label: "URL Documento", sample: "https://secure.fattureincloud.it/invoices/view/448120" },
    { key: "itemsCount", label: "Numero righe", sample: "4" },
  ],
  "fatture_in_cloud:list_company_clients": [
    { key: "clients", label: "Elenco clienti JSON", sample: "[{\"id\":1,\"name\":\"Cliente S.r.l.\"}]" },
  ],
  "aruba_sdi:generate_fatturapa_xml": [
    { key: "format", label: "Formato tracciato", sample: "FatturaPA v1.2" },
    { key: "supplierVat", label: "Partita IVA Cedente", sample: "IT01234567890" },
    { key: "recipientSdi", label: "Codice Destinatario SdI", sample: "0000000" },
    { key: "linesCount", label: "Numero righe", sample: "3" },
    { key: "netTotal", label: "Totale imponibile", sample: "450" },
    { key: "projectIdentifier", label: "Codice Progetto", sample: "PRJ-1" },
  ],
  "stripe:create_customer": [
    { key: "customerId", label: "Customer ID Stripe", sample: "cus_123" },
    { key: "email", label: "Email cliente", sample: "cliente@esempio.it" },
  ],
  "stripe:create_invoice_item": [
    { key: "invoiceItemId", label: "InvoiceItem ID Stripe", sample: "ii_123" },
    { key: "amount", label: "Importo in centesimi", sample: "15000" },
  ],
  "ddt_pdf:generate_ddt_document": [
    { key: "documentNumber", label: "Numero DDT", sample: "DDT-20261227-001" },
    { key: "issueDate", label: "Data emissione", sample: "2026-12-27" },
    { key: "totals.netTotal", label: "Totale netto", sample: "100" },
    { key: "totals.vatTotal", label: "Totale IVA", sample: "22" },
    { key: "totals.grossTotal", label: "Totale lordo", sample: "122" },
    { key: "itemsCount", label: "Numero righe DDT", sample: "3" },
  ],
  "ddt_pdf:export_costs_summary_csv": [
    { key: "csv", label: "Contenuto CSV", sample: "Descrizione,Quantita,Unita,PrezzoNetto,IVA%" },
    { key: "rowsCount", label: "Numero righe esportate", sample: "5" },
    { key: "projectIdentifier", label: "Codice Progetto", sample: "PRJ-1" },
  ],
  "ai_parser:extract_structured_work": [
    { key: "intent", label: "Intento rilevato", sample: "mixed" },
    { key: "projectRef", label: "Riferimento progetto", sample: "PRJ-1" },
    { key: "issueTitle", label: "Titolo issue estratto", sample: "Consegna inverter" },
    { key: "issueStatus", label: "Stato issue estratto", sample: "todo" },
    { key: "updateBody", label: "Testo aggiornamento estratto", sample: "Consegnati 4 inverter" },
    { key: "costDescription", label: "Descrizione costo estratta", sample: "Inverter 6kW" },
    { key: "quantity", label: "Quantita estratta", sample: "4" },
    { key: "unitPrice", label: "Prezzo unitario estratto", sample: "350" },
    { key: "vatRate", label: "Aliquota IVA estratta", sample: "22" },
    { key: "counterpartyName", label: "Fornitore o Cliente estratto", sample: "Fornitore S.r.l." },
  ],
  "ai_parser:summarize_thread_or_issue": [
    { key: "summary", label: "Riassunto generato", sample: "Completato montaggio quadro in cantiere." },
  ],
  "github:create_issue": [
    { key: "number", label: "Numero Issue GitHub", sample: "48" },
    { key: "url", label: "URL Issue GitHub", sample: "https://github.com/cristianobleve/chrono/issues/48" },
  ],
  "github:comment_issue": [
    { key: "commentId", label: "ID Commento GitHub", sample: "981234" },
    { key: "url", label: "URL Commento GitHub", sample: "https://github.com/cristianobleve/chrono/issues/48#issuecomment-981234" },
  ],
  "github:dispatch_repository_event": [
    { key: "dispatched", label: "Dispatch inviato", sample: "true" },
    { key: "repo", label: "Repository target", sample: "cristianobleve/chrono" },
    { key: "eventType", label: "Event type workflow", sample: "chrono-deploy" },
  ],
  "gitlab:create_issue": [
    { key: "iid", label: "IID Issue GitLab", sample: "14" },
    { key: "webUrl", label: "URL Issue GitLab", sample: "https://gitlab.com/group/proj/-/issues/14" },
  ],
  "gitlab:trigger_pipeline": [
    { key: "pipelineId", label: "ID Pipeline GitLab", sample: "88101" },
    { key: "status", label: "Stato pipeline", sample: "pending" },
    { key: "webUrl", label: "URL Pipeline GitLab", sample: "https://gitlab.com/group/proj/-/pipelines/88101" },
  ],
  "linear:graphql_create_issue": [
    { key: "id", label: "ID Issue Linear", sample: "lin-101" },
    { key: "identifier", label: "Identificativo Linear", sample: "ENG-42" },
    { key: "url", label: "URL Issue Linear", sample: "https://linear.app/team/issue/ENG-42" },
  ],
  "linear:graphql_add_comment": [
    { key: "commentId", label: "ID Commento Linear", sample: "com-101" },
  ],
  "notion:create_database_page": [
    { key: "pageId", label: "ID Pagina Notion", sample: "1a2b3c4d" },
    { key: "url", label: "URL Pagina Notion", sample: "https://notion.so/1a2b3c4d" },
  ],
  "notion:append_block_note": [
    { key: "appended", label: "Blocco aggiunto", sample: "true" },
    { key: "pageId", label: "ID Pagina Notion", sample: "1a2b3c4d" },
  ],
  "vercel:trigger_deploy_hook": [
    { key: "job.id", label: "ID Job Deploy Vercel", sample: "job_123" },
    { key: "job.state", label: "Stato Job Deploy", sample: "PENDING" },
    { key: "job.createdAt", label: "Timestamp creazione job", sample: "1735300000000" },
  ],
  "vercel:inspect_deployment": [
    { key: "deployment.uid", label: "ID Deployment Vercel", sample: "dpl_123" },
    { key: "deployment.url", label: "URL Deployment Vercel", sample: "chrono-app.vercel.app" },
    { key: "deployment.state", label: "Stato Deployment", sample: "READY" },
  ],
  "supabase:insert_table_row": [
    { key: "inserted", label: "Record inseriti JSON", sample: "[{\"id\":1}]" },
  ],
  "supabase:invoke_edge_function": [
    { key: "result", label: "Risposta Edge Function", sample: "{\"ok\":true}" },
  ],
  "cloudflare:purge_cache": [
    { key: "purged", label: "Cache svuotata", sample: "true" },
    { key: "zoneId", label: "Zone ID Cloudflare", sample: "023e105f4ecef8ad9ca31a8372d0c353" },
  ],
  "cloudflare:dispatch_worker_webhook": [
    { key: "status", label: "Codice HTTP Worker", sample: "200" },
    { key: "response", label: "Risposta Worker", sample: "{\"ok\":true}" },
  ],
  "google_drive:create_project_folder": [
    { key: "folderId", label: "ID Cartella Drive", sample: "1AbCdEf" },
    { key: "name", label: "Nome Cartella Drive", sample: "PRJ-1 - Cantiere Alpha" },
    { key: "webViewLink", label: "Link Google Drive", sample: "https://drive.google.com/drive/folders/1AbCdEf" },
  ],
  "google_drive:create_markdown_report": [
    { key: "fileId", label: "ID File Drive", sample: "1XyZ" },
    { key: "name", label: "Nome File Drive", sample: "report-PRJ-1.md" },
    { key: "webViewLink", label: "Link Google Drive", sample: "https://drive.google.com/file/d/1XyZ" },
  ],
  "google_sheets:append_row": [
    { key: "updatedRange", label: "Intervallo aggiornato", sample: "Foglio1!A10:E10" },
    { key: "updatedRows", label: "Righe aggiunte", sample: "1" },
  ],
  "webhook:http_request": [
    { key: "status", label: "Codice HTTP", sample: "200" },
    { key: "response", label: "Corpo risposta", sample: "{\"ok\":true}" },
  ],
  "webhook:poll_json_endpoint": [
    { key: "status", label: "Codice HTTP", sample: "200" },
    { key: "data", label: "Payload JSON ricevuto", sample: "{\"status\":\"healthy\"}" },
  ],
  "custom_tool:execute_custom_endpoint": [
    { key: "status", label: "Codice HTTP", sample: "200" },
    { key: "response", label: "Risposta endpoint", sample: "{\"ok\":true}" },
  ],
  "custom_tool:transform_json_payload": [
    { key: "data", label: "Oggetto JSON normalizzato", sample: "{\"title\":\"Nota\"}" },
    { key: "text", label: "Output testuale fallback", sample: "Nota" },
  ],
};

export function listNodeCatalog(): NodePluginCatalogEntry[] {
  return ALL_PLUGINS.map((plugin) => ({
    id: plugin.id,
    name: plugin.name,
    category: plugin.category,
    description: plugin.description,
    authType: plugin.authType,
    credentialFields: plugin.credentialFields,
    configFields: plugin.configFields,
    triggers: plugin.triggers,
    actions: plugin.actions.map((action) => ({
      ...action,
      outputFields:
        action.outputFields ?? ACTION_OUTPUT_FIELDS[`${plugin.id}:${action.id}`],
    })),
  }));
}

export function getNodePluginCatalog(): NodePluginCatalogEntry[] {
  return listNodeCatalog();
}
