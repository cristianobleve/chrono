import { trStatic } from "@/i18n/translator";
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
    { key: "issue.id", get label() { return trStatic("Issue ID", "ID Issue"); }, sample: "issue-123" },
    { key: "issue.identifier", get label() { return trStatic("Issue Identifier", "Identificativo Issue"); }, sample: "CHR-42" },
    {
      key: "issue.title",
      get label() { return trStatic("Issue Title", "Titolo Issue"); },
      get sample() { return trStatic("Check electrical panel", "Verifica quadro elettrico"); },
    },
    { key: "issue.status", get label() { return trStatic("Issue Status", "Stato Issue"); }, sample: "todo" },
    { key: "issue.priority", get label() { return trStatic("Issue Priority", "Priorita Issue"); }, sample: "medium" },
  ],
  "chrono:create_project_update": [
    { key: "update.id", get label() { return trStatic("Update ID", "ID Aggiornamento"); }, sample: "upd-123" },
    { key: "update.status", get label() { return trStatic("Health status", "Stato salute"); }, sample: "on_track" },
    {
      key: "update.body",
      get label() { return trStatic("Update text", "Testo aggiornamento"); },
      get sample() { return trStatic("Commissioning completed", "Collaudo completato"); },
    },
    { key: "projectId", get label() { return trStatic("Project ID", "ID Progetto"); }, sample: "proj-123" },
  ],
  "chrono:create_cost_entry": [
    { key: "costEntry.id", get label() { return trStatic("Cost Entry ID", "ID Voce Costo"); }, sample: "cost-123" },
    {
      key: "costEntry.description",
      get label() { return trStatic("Item description", "Descrizione voce"); },
      get sample() { return trStatic("Cables 3x2.5", "Cavi 3x2.5"); },
    },
    { key: "costEntry.quantity", get label() { return trStatic("Quantity", "Quantita"); }, sample: "10" },
    { key: "costEntry.unitPrice", get label() { return trStatic("Unit price", "Prezzo unitario"); }, sample: "12.5" },
    { key: "costEntry.currency", get label() { return trStatic("Currency", "Valuta"); }, sample: "EUR" },
  ],
  "chrono:create_milestone": [
    { key: "milestone.id", get label() { return trStatic("Milestone ID", "ID Milestone"); }, sample: "ms-1" },
    {
      key: "milestone.name",
      get label() { return trStatic("Milestone Name", "Nome Milestone"); },
      get sample() { return trStatic("Final Commissioning", "Collaudo Finale"); },
    },
    { key: "milestone.completed", get label() { return trStatic("Completed", "Completata"); }, sample: "false" },
    { key: "projectId", get label() { return trStatic("Project ID", "ID Progetto"); }, sample: "proj-123" },
  ],
  "chrono:update_project_status": [
    { key: "project.id", get label() { return trStatic("Project ID", "ID Progetto"); }, sample: "proj-123" },
    { key: "project.identifier", get label() { return trStatic("Project Identifier", "Identificativo Progetto"); }, sample: "PRJ-321" },
    {
      key: "project.name",
      get label() { return trStatic("Project Name", "Nome Progetto"); },
      get sample() { return trStatic("Site Alpha", "Cantiere Alpha"); },
    },
    { key: "project.status", get label() { return trStatic("New status", "Nuovo stato"); }, sample: "In Progress" },
  ],
  "extpackets_pdf:prepare_ddt_compiler_payload": [
    { key: "suite", get label() { return trStatic("PDF Suite", "Suite PDF"); }, sample: "extpackets_pdf" },
    { key: "targetViewer", get label() { return trStatic("Viewer mode", "Modalita viewer"); }, sample: "visualizer" },
    { key: "workerSrc", get label() { return trStatic("PDF Worker path", "Path worker PDF"); }, sample: "/workers/pdf.worker.min.mjs" },
    { key: "ddt.documentNumber", get label() { return trStatic("DDT Number", "Numero DDT"); }, sample: "DDT-20261227-001" },
    { key: "ddt.issueDate", get label() { return trStatic("DDT Issue Date", "Data emissione DDT"); }, sample: "2026-12-27" },
    { key: "ddt.totals.grossTotal", get label() { return trStatic("DDT Gross Total", "Totale lordo DDT"); }, sample: "152.5" },
  ],
  "extpackets_pdf:analyze_pdf_entities": [
    { key: "vatNumbers", get label() { return trStatic("Detected VAT numbers", "Partite IVA rilevate"); }, sample: "[\"IT09876543210\"]" },
    { key: "fiscalCodes", get label() { return trStatic("Detected tax codes", "Codici fiscali rilevati"); }, sample: "[\"BLVCST95A01H501X\"]" },
    { key: "ibans", get label() { return trStatic("Detected IBANs", "IBAN rilevati"); }, sample: "[]" },
    { key: "length", get label() { return trStatic("Analyzed text length", "Lunghezza testo analizzato"); }, sample: "1240" },
  ],
  "extpackets_media:register_media_asset": [
    { key: "title", get label() { return trStatic("Content title", "Titolo contenuto"); }, sample: "Demo Release" },
    { key: "mediaUrl", get label() { return trStatic("Stream or file URL", "URL stream o file"); }, sample: "https://cdn.cristianobleve.com/streams/demo/master.m3u8" },
    { key: "kind", get label() { return trStatic("Target player", "Player target"); }, sample: "video" },
    { key: "theme", get label() { return trStatic("Player theme", "Tema player"); }, sample: "monochrome" },
  ],
  "extpackets_media:probe_stream_manifest": [
    { key: "status", get label() { return trStatic("HTTP Status", "Codice HTTP"); }, sample: "200" },
    { key: "url", get label() { return trStatic("Verified stream URL", "URL stream verificato"); }, sample: "https://cdn.cristianobleve.com/streams/demo/master.m3u8" },
  ],
  "discord:send_webhook_message": [
    { key: "delivered", get label() { return trStatic("Delivered", "Consegnato"); }, sample: "true" },
    { key: "status", get label() { return trStatic("HTTP Status", "Codice HTTP"); }, sample: "204" },
  ],
  "discord:send_channel_message": [
    { key: "messageId", get label() { return trStatic("Discord Message ID", "ID Messaggio Discord"); }, sample: "12901234567890" },
    { key: "channelId", get label() { return trStatic("Discord Channel ID", "ID Canale Discord"); }, sample: "1234567890" },
  ],
  "discord:send_release_changelog": [
    { key: "delivered", get label() { return trStatic("Delivered", "Consegnato"); }, sample: "true" },
    { key: "version", get label() { return trStatic("Released version", "Versione rilasciata"); }, sample: "v2.4.0" },
  ],
  "slack:post_message": [
    { key: "delivered", get label() { return trStatic("Delivered via Webhook", "Consegnato via Webhook"); }, sample: "true" },
    { key: "ts", get label() { return trStatic("Slack message timestamp", "Timestamp messaggio Slack"); }, sample: "1735300000.000100" },
    { key: "channel", get label() { return trStatic("Slack Channel ID", "ID Canale Slack"); }, sample: "C01234567" },
  ],
  "slack:post_block_update": [
    { key: "delivered", get label() { return trStatic("Delivered via Webhook", "Consegnato via Webhook"); }, sample: "true" },
    { key: "ts", get label() { return trStatic("Slack message timestamp", "Timestamp messaggio Slack"); }, sample: "1735300000.000100" },
    { key: "channel", get label() { return trStatic("Slack Channel ID", "ID Canale Slack"); }, sample: "C01234567" },
  ],
  "telegram:send_message": [
    { key: "messageId", get label() { return trStatic("Telegram Message ID", "ID Messaggio Telegram"); }, sample: "412" },
    { key: "chatId", get label() { return trStatic("Telegram Chat ID", "Chat ID Telegram"); }, sample: "-100123456789" },
  ],
  "telegram:send_document_or_link": [
    { key: "messageId", get label() { return trStatic("Telegram Message ID", "ID Messaggio Telegram"); }, sample: "413" },
    { key: "chatId", get label() { return trStatic("Telegram Chat ID", "Chat ID Telegram"); }, sample: "-100123456789" },
  ],
  "whatsapp:send_text_message": [
    { key: "messageId", get label() { return trStatic("WhatsApp Message ID", "ID Messaggio WhatsApp"); }, sample: "wamid.HBg..." },
    { key: "to", get label() { return trStatic("Recipient number", "Numero destinatario"); }, sample: "393401234567" },
  ],
  "whatsapp:send_document_link": [
    { key: "messageId", get label() { return trStatic("WhatsApp Message ID", "ID Messaggio WhatsApp"); }, sample: "wamid.HBg..." },
    { key: "to", get label() { return trStatic("Recipient number", "Numero destinatario"); }, sample: "393401234567" },
  ],
  "gmail:send_email": [
    { key: "provider", get label() { return trStatic("Delivery channel", "Canale invio"); }, sample: "gmail_api" },
    { key: "id", get label() { return trStatic("Gmail API Message ID", "ID Messaggio Gmail API"); }, sample: "18fa20c9" },
    { key: "messageId", label: "Message-ID SMTP", sample: "<msg@gmail.com>" },
    {
      key: "to",
      get label() { return trStatic("Recipient", "Destinatario"); },
      get sample() { return trStatic("client@company.com", "cliente@azienda.it"); },
    },
  ],
  "gmail:send_ddt_notification_email": [
    { key: "provider", get label() { return trStatic("Delivery channel", "Canale invio"); }, sample: "gmail_api" },
    { key: "id", get label() { return trStatic("Gmail API Message ID", "ID Messaggio Gmail API"); }, sample: "18fa20c9" },
    { key: "messageId", label: "Message-ID SMTP", sample: "<msg@gmail.com>" },
    {
      key: "to",
      get label() { return trStatic("Recipient", "Destinatario"); },
      get sample() { return trStatic("billing@client.com", "amministrazione@cliente.it"); },
    },
  ],
  "smtp:send_email": [
    { key: "provider", label: "Provider", sample: "smtp" },
    {
      key: "host",
      get label() { return trStatic("SMTP Host", "Host SMTP"); },
      get sample() { return trStatic("smtp.yourdomain.com", "smtp.tuodominio.it"); },
    },
    { key: "port", get label() { return trStatic("SMTP Port", "Porta SMTP"); }, sample: "587" },
    { key: "encryption", get label() { return trStatic("Encryption", "Crittografia"); }, sample: "starttls" },
    {
      key: "messageId",
      label: "Message-ID SMTP",
      get sample() { return trStatic("<msg@yourdomain.com>", "<msg@tuodominio.it>"); },
    },
    {
      key: "to",
      get label() { return trStatic("Recipient", "Destinatario"); },
      get sample() { return trStatic("client@company.com", "cliente@azienda.it"); },
    },
  ],
  "smtp:send_digest_report": [
    { key: "provider", label: "Provider", sample: "smtp" },
    {
      key: "host",
      get label() { return trStatic("SMTP Host", "Host SMTP"); },
      get sample() { return trStatic("smtp.yourdomain.com", "smtp.tuodominio.it"); },
    },
    { key: "port", get label() { return trStatic("SMTP Port", "Porta SMTP"); }, sample: "587" },
    { key: "encryption", get label() { return trStatic("Encryption", "Crittografia"); }, sample: "starttls" },
    {
      key: "messageId",
      label: "Message-ID SMTP",
      get sample() { return trStatic("<msg@yourdomain.com>", "<msg@tuodominio.it>"); },
    },
    {
      key: "to",
      get label() { return trStatic("Recipient", "Destinatario"); },
      get sample() { return trStatic("manager@company.com", "responsabile@azienda.it"); },
    },
  ],
  "fatture_in_cloud:create_delivery_note_draft": [
    { key: "provider", get label() { return trStatic("Accounting provider", "Provider contabile"); }, sample: "fatture_in_cloud" },
    { key: "documentType", get label() { return trStatic("Document type", "Tipo documento"); }, sample: "delivery_note" },
    { key: "documentId", get label() { return trStatic("Document ID", "ID Documento"); }, sample: "448120" },
    { key: "documentUrl", get label() { return trStatic("Document URL", "URL Documento"); }, sample: "https://secure.fattureincloud.it/invoices/view/448120" },
    { key: "itemsCount", get label() { return trStatic("Line count", "Numero righe"); }, sample: "4" },
  ],
  "fatture_in_cloud:list_company_clients": [
    {
      key: "clients",
      get label() { return trStatic("Clients list JSON", "Elenco clienti JSON"); },
      get sample() { return trStatic("[{\"id\":1,\"name\":\"Client LLC\"}]", "[{\"id\":1,\"name\":\"Cliente S.r.l.\"}]"); },
    },
  ],
  "aruba_sdi:generate_fatturapa_xml": [
    { key: "format", get label() { return trStatic("Schema format", "Formato tracciato"); }, sample: "FatturaPA v1.2" },
    { key: "supplierVat", get label() { return trStatic("Supplier VAT Number", "Partita IVA Cedente"); }, sample: "IT01234567890" },
    { key: "recipientSdi", get label() { return trStatic("SdI Recipient Code", "Codice Destinatario SdI"); }, sample: "0000000" },
    { key: "linesCount", get label() { return trStatic("Line count", "Numero righe"); }, sample: "3" },
    { key: "netTotal", get label() { return trStatic("Net total", "Totale imponibile"); }, sample: "450" },
    { key: "projectIdentifier", get label() { return trStatic("Project Code", "Codice Progetto"); }, sample: "PRJ-1" },
  ],
  "stripe:create_customer": [
    { key: "customerId", get label() { return trStatic("Stripe Customer ID", "Customer ID Stripe"); }, sample: "cus_123" },
    {
      key: "email",
      get label() { return trStatic("Client email", "Email cliente"); },
      get sample() { return trStatic("client@example.com", "cliente@esempio.it"); },
    },
  ],
  "stripe:create_invoice_item": [
    { key: "invoiceItemId", get label() { return trStatic("Stripe InvoiceItem ID", "InvoiceItem ID Stripe"); }, sample: "ii_123" },
    { key: "amount", get label() { return trStatic("Amount in cents", "Importo in centesimi"); }, sample: "15000" },
  ],
  "ddt_pdf:generate_ddt_document": [
    { key: "documentNumber", get label() { return trStatic("DDT Number", "Numero DDT"); }, sample: "DDT-20261227-001" },
    { key: "issueDate", get label() { return trStatic("Issue date", "Data emissione"); }, sample: "2026-12-27" },
    { key: "totals.netTotal", get label() { return trStatic("Net total", "Totale netto"); }, sample: "100" },
    { key: "totals.vatTotal", get label() { return trStatic("VAT total", "Totale IVA"); }, sample: "22" },
    { key: "totals.grossTotal", get label() { return trStatic("Gross total", "Totale lordo"); }, sample: "122" },
    { key: "itemsCount", get label() { return trStatic("DDT line count", "Numero righe DDT"); }, sample: "3" },
  ],
  "ddt_pdf:export_costs_summary_csv": [
    {
      key: "csv",
      get label() { return trStatic("CSV content", "Contenuto CSV"); },
      get sample() {
        return trStatic(
          "Description,Quantity,Unit,NetPrice,VAT%",
          "Descrizione,Quantita,Unita,PrezzoNetto,IVA%"
        );
      },
    },
    { key: "rowsCount", get label() { return trStatic("Exported rows count", "Numero righe esportate"); }, sample: "5" },
    { key: "projectIdentifier", get label() { return trStatic("Project Code", "Codice Progetto"); }, sample: "PRJ-1" },
  ],
  "ai_parser:extract_structured_work": [
    { key: "intent", get label() { return trStatic("Detected intent", "Intento rilevato"); }, sample: "mixed" },
    { key: "projectRef", get label() { return trStatic("Project reference", "Riferimento progetto"); }, sample: "PRJ-1" },
    {
      key: "issueTitle",
      get label() { return trStatic("Extracted issue title", "Titolo issue estratto"); },
      get sample() { return trStatic("Inverter delivery", "Consegna inverter"); },
    },
    { key: "issueStatus", get label() { return trStatic("Extracted issue status", "Stato issue estratto"); }, sample: "todo" },
    {
      key: "updateBody",
      get label() { return trStatic("Extracted update body", "Testo aggiornamento estratto"); },
      get sample() { return trStatic("Delivered 4 inverters", "Consegnati 4 inverter"); },
    },
    {
      key: "costDescription",
      get label() { return trStatic("Extracted cost description", "Descrizione costo estratta"); },
      get sample() { return trStatic("6kW Inverter", "Inverter 6kW"); },
    },
    { key: "quantity", get label() { return trStatic("Extracted quantity", "Quantita estratta"); }, sample: "4" },
    { key: "unitPrice", get label() { return trStatic("Extracted unit price", "Prezzo unitario estratto"); }, sample: "350" },
    { key: "vatRate", get label() { return trStatic("Extracted VAT rate", "Aliquota IVA estratta"); }, sample: "22" },
    {
      key: "counterpartyName",
      get label() { return trStatic("Extracted Supplier or Client", "Fornitore o Cliente estratto"); },
      get sample() { return trStatic("Supplier LLC", "Fornitore S.r.l."); },
    },
  ],
  "ai_parser:summarize_thread_or_issue": [
    {
      key: "summary",
      get label() { return trStatic("Generated summary", "Riassunto generato"); },
      get sample() {
        return trStatic(
          "Completed panel assembly on site.",
          "Completato montaggio quadro in cantiere."
        );
      },
    },
  ],
  "github:create_issue": [
    { key: "number", get label() { return trStatic("GitHub Issue Number", "Numero Issue GitHub"); }, sample: "48" },
    { key: "url", get label() { return trStatic("GitHub Issue URL", "URL Issue GitHub"); }, sample: "https://github.com/cristianobleve/chrono/issues/48" },
  ],
  "github:comment_issue": [
    { key: "commentId", get label() { return trStatic("GitHub Comment ID", "ID Commento GitHub"); }, sample: "981234" },
    { key: "url", get label() { return trStatic("GitHub Comment URL", "URL Commento GitHub"); }, sample: "https://github.com/cristianobleve/chrono/issues/48#issuecomment-981234" },
  ],
  "github:dispatch_repository_event": [
    { key: "dispatched", get label() { return trStatic("Dispatch sent", "Dispatch inviato"); }, sample: "true" },
    { key: "repo", get label() { return trStatic("Target repository", "Repository target"); }, sample: "cristianobleve/chrono" },
    { key: "eventType", get label() { return trStatic("Workflow event type", "Event type workflow"); }, sample: "chrono-deploy" },
  ],
  "gitlab:create_issue": [
    { key: "iid", get label() { return trStatic("GitLab Issue IID", "IID Issue GitLab"); }, sample: "14" },
    { key: "webUrl", get label() { return trStatic("GitLab Issue URL", "URL Issue GitLab"); }, sample: "https://gitlab.com/group/proj/-/issues/14" },
  ],
  "gitlab:trigger_pipeline": [
    { key: "pipelineId", get label() { return trStatic("GitLab Pipeline ID", "ID Pipeline GitLab"); }, sample: "88101" },
    { key: "status", get label() { return trStatic("Pipeline status", "Stato pipeline"); }, sample: "pending" },
    { key: "webUrl", get label() { return trStatic("GitLab Pipeline URL", "URL Pipeline GitLab"); }, sample: "https://gitlab.com/group/proj/-/pipelines/88101" },
  ],
  "linear:graphql_create_issue": [
    { key: "id", get label() { return trStatic("Linear Issue ID", "ID Issue Linear"); }, sample: "lin-101" },
    { key: "identifier", get label() { return trStatic("Linear Identifier", "Identificativo Linear"); }, sample: "ENG-42" },
    { key: "url", get label() { return trStatic("Linear Issue URL", "URL Issue Linear"); }, sample: "https://linear.app/team/issue/ENG-42" },
  ],
  "linear:graphql_add_comment": [
    { key: "commentId", get label() { return trStatic("Linear Comment ID", "ID Commento Linear"); }, sample: "com-101" },
  ],
  "notion:create_database_page": [
    { key: "pageId", get label() { return trStatic("Notion Page ID", "ID Pagina Notion"); }, sample: "1a2b3c4d" },
    { key: "url", get label() { return trStatic("Notion Page URL", "URL Pagina Notion"); }, sample: "https://notion.so/1a2b3c4d" },
  ],
  "notion:append_block_note": [
    { key: "appended", get label() { return trStatic("Block appended", "Blocco aggiunto"); }, sample: "true" },
    { key: "pageId", get label() { return trStatic("Notion Page ID", "ID Pagina Notion"); }, sample: "1a2b3c4d" },
  ],
  "vercel:trigger_deploy_hook": [
    { key: "job.id", get label() { return trStatic("Vercel Deploy Job ID", "ID Job Deploy Vercel"); }, sample: "job_123" },
    { key: "job.state", get label() { return trStatic("Deploy Job Status", "Stato Job Deploy"); }, sample: "PENDING" },
    { key: "job.createdAt", get label() { return trStatic("Job creation timestamp", "Timestamp creazione job"); }, sample: "1735300000000" },
  ],
  "vercel:inspect_deployment": [
    { key: "deployment.uid", get label() { return trStatic("Vercel Deployment ID", "ID Deployment Vercel"); }, sample: "dpl_123" },
    { key: "deployment.url", get label() { return trStatic("Vercel Deployment URL", "URL Deployment Vercel"); }, sample: "chrono-app.vercel.app" },
    { key: "deployment.state", get label() { return trStatic("Deployment Status", "Stato Deployment"); }, sample: "READY" },
  ],
  "supabase:insert_table_row": [
    { key: "inserted", get label() { return trStatic("Inserted records JSON", "Record inseriti JSON"); }, sample: "[{\"id\":1}]" },
  ],
  "supabase:invoke_edge_function": [
    { key: "result", get label() { return trStatic("Edge Function response", "Risposta Edge Function"); }, sample: "{\"ok\":true}" },
  ],
  "cloudflare:purge_cache": [
    { key: "purged", get label() { return trStatic("Cache purged", "Cache svuotata"); }, sample: "true" },
    { key: "zoneId", get label() { return trStatic("Cloudflare Zone ID", "Zone ID Cloudflare"); }, sample: "023e105f4ecef8ad9ca31a8372d0c353" },
  ],
  "cloudflare:dispatch_worker_webhook": [
    { key: "status", get label() { return trStatic("Worker HTTP Status", "Codice HTTP Worker"); }, sample: "200" },
    { key: "response", get label() { return trStatic("Worker response", "Risposta Worker"); }, sample: "{\"ok\":true}" },
  ],
  "google_drive:create_project_folder": [
    { key: "folderId", get label() { return trStatic("Drive Folder ID", "ID Cartella Drive"); }, sample: "1AbCdEf" },
    {
      key: "name",
      get label() { return trStatic("Drive Folder Name", "Nome Cartella Drive"); },
      get sample() { return trStatic("PRJ-1 - Site Alpha", "PRJ-1 - Cantiere Alpha"); },
    },
    { key: "webViewLink", get label() { return trStatic("Google Drive Link", "Link Google Drive"); }, sample: "https://drive.google.com/drive/folders/1AbCdEf" },
  ],
  "google_drive:create_markdown_report": [
    { key: "fileId", get label() { return trStatic("Drive File ID", "ID File Drive"); }, sample: "1XyZ" },
    { key: "name", get label() { return trStatic("Drive File Name", "Nome File Drive"); }, sample: "report-PRJ-1.md" },
    { key: "webViewLink", get label() { return trStatic("Google Drive Link", "Link Google Drive"); }, sample: "https://drive.google.com/file/d/1XyZ" },
  ],
  "google_sheets:append_row": [
    {
      key: "updatedRange",
      get label() { return trStatic("Updated range", "Intervallo aggiornato"); },
      get sample() { return trStatic("Sheet1!A10:E10", "Foglio1!A10:E10"); },
    },
    { key: "updatedRows", get label() { return trStatic("Appended rows", "Righe aggiunte"); }, sample: "1" },
  ],
  "webhook:http_request": [
    { key: "status", get label() { return trStatic("HTTP Status", "Codice HTTP"); }, sample: "200" },
    { key: "response", get label() { return trStatic("Response body", "Corpo risposta"); }, sample: "{\"ok\":true}" },
  ],
  "webhook:poll_json_endpoint": [
    { key: "status", get label() { return trStatic("HTTP Status", "Codice HTTP"); }, sample: "200" },
    { key: "data", get label() { return trStatic("Received JSON payload", "Payload JSON ricevuto"); }, sample: "{\"status\":\"healthy\"}" },
  ],
  "custom_tool:execute_custom_endpoint": [
    { key: "status", get label() { return trStatic("HTTP Status", "Codice HTTP"); }, sample: "200" },
    { key: "response", get label() { return trStatic("Endpoint response", "Risposta endpoint"); }, sample: "{\"ok\":true}" },
  ],
  "custom_tool:transform_json_payload": [
    {
      key: "data",
      get label() { return trStatic("Normalized JSON object", "Oggetto JSON normalizzato"); },
      get sample() { return trStatic("{\"title\":\"Note\"}", "{\"title\":\"Nota\"}"); },
    },
    {
      key: "text",
      get label() { return trStatic("Fallback text output", "Output testuale fallback"); },
      get sample() { return trStatic("Note", "Nota"); },
    },
  ],
};

export function listNodeCatalog(): NodePluginCatalogEntry[] {
  return ALL_PLUGINS.map((plugin) => ({
    id: plugin.id,
    get name() {
      return plugin.name;
    },
    category: plugin.category,
    get description() {
      return plugin.description;
    },
    authType: plugin.authType,
    credentialFields: plugin.credentialFields,
    configFields: plugin.configFields,
    triggers: plugin.triggers,
    actions: plugin.actions.map((action) => ({
      id: action.id,
      get label() {
        return action.label;
      },
      get description() {
        return action.description;
      },
      requiresConnection: action.requiresConnection,
      paramFields: action.paramFields,
      get outputFields() {
        return action.outputFields ?? ACTION_OUTPUT_FIELDS[`${plugin.id}:${action.id}`];
      },
    })),
  }));
}

export function getNodePluginCatalog(): NodePluginCatalogEntry[] {
  return listNodeCatalog();
}
