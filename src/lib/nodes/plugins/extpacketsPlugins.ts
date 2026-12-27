import { findProjectInWorkspace } from "@/lib/chronoApiService";
import { buildDdtDocumentPayload, listCostEntries } from "@/lib/costService";
import { assertSafeOutboundUrl } from "@/lib/nodes/crypto";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { fetchJsonWithTimeout, readTemplateParam } from "@/lib/nodes/plugins/shared";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

export const extpacketsPdfPlugin: NodePluginDefinition = {
  id: "extpackets_pdf",
  name: "ExtPackets PDF",
  category: "storage",
  description:
    "Analizza PDF (codici fiscali, P.IVA, IBAN, importi), genera DDT pronti per PdfVisualizer e prepara moduli per PdfCompiler.",
  authType: "none",
  credentialFields: [
    {
      name: "webhookToken",
      label: "Signature Key PDF Callback (opzionale)",
      type: "password",
      placeholder: "ep_pdf_...",
    },
  ],
  configFields: [
    {
      name: "defaultTheme",
      label: "Tema predefinito",
      type: "select",
      defaultValue: "studio-dark",
      options: [
        { value: "studio-dark", label: "Studio Dark (predefinito)" },
        { value: "studio-light", label: "Studio Light" },
      ],
    },
    {
      name: "embedCertificatePage",
      label: "Allega pagina certificato su firma",
      type: "boolean",
      defaultValue: false,
    },
  ],
  triggers: [
    {
      id: "pdf.analyzed",
      label: "Documento PDF analizzato",
      description: "Scatta quando PdfVisualizer estrae metadati fiscali o link da un documento.",
      inboundWebhook: true,
      samplePayload: {
        filename: "fattura-fornitore-142.pdf",
        pageCount: 2,
        entities: {
          vatNumbers: ["IT09876543210"],
          fiscalCodes: ["BLVCST95A01H501X"],
          amounts: ["1240.00 EUR"],
        },
        projectRef: "PRJ-321",
      },
    },
    {
      id: "pdf.compiled_signed",
      label: "Modulo PDF compilato o firmato",
      description: "Scatta quando un operatore finalizza o appone firma digitale con PdfCompiler.",
      inboundWebhook: true,
      samplePayload: {
        filename: "DDT-20261227-signed.pdf",
        signedBy: "Cristiano Bleve",
        fieldsFilled: 11,
        certificateEmbedded: false,
        url: "https://chrono.cristianobleve.com/media/demo/ddt-signed.pdf",
      },
    },
  ],
  actions: [
    {
      id: "prepare_ddt_compiler_payload",
      label: "Prepara pacchetto DDT per PdfVisualizer / PdfCompiler",
      description:
        "Estrae i dati contabili del progetto e produce un manifest pronto per anteprima o compilazione PDF.",
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          label: "Progetto Chrono (ID, slug o identifier)",
          type: "text",
          required: true,
          placeholder: "PRJ-321",
        },
        {
          name: "recipientName",
          label: "Destinatario",
          type: "text",
          placeholder: "Cliente S.r.l.",
        },
        {
          name: "mode",
          label: "Modalita apertura",
          type: "select",
          defaultValue: "visualizer",
          options: [
            { value: "visualizer", label: "PdfVisualizer (lettura e ispezione)" },
            { value: "compiler", label: "PdfCompiler (compilazione e firma)" },
          ],
        },
      ],
    },
    {
      id: "analyze_pdf_entities",
      label: "Estrai entita fiscali da testo o URL PDF",
      description:
        "Scansiona codice fiscale, Partita IVA, IBAN e totali in euro dal testo o callback di un PDF.",
      requiresConnection: false,
      paramFields: [
        {
          name: "sourceText",
          label: "Testo estratto dal documento",
          type: "textarea",
          required: true,
          placeholder: "{{text}}",
        },
      ],
    },
  ],
  async testConnection() {
    return {
      ok: true,
      message: "ExtPackets PDF (@cristianobleve/pdfvisualizer & pdfcompiler) attivo in locale.",
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "prepare_ddt_compiler_payload") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      if (!projectRef) return { ok: false, error: "projectId richiesto" };
      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) return { ok: false, error: `Progetto '${projectRef}' non trovato` };

      const supabase = getSupabaseAdmin();
      const [{ data: ws }, { entries }] = await Promise.all([
        supabase.from("workspaces").select("name").eq("id", ctx.workspaceId).maybeSingle(),
        listCostEntries({ workspaceId: ctx.workspaceId, projectId: project.id }),
      ]);
      const ddt = buildDdtDocumentPayload({
        workspaceName: ws?.name || "Chrono Workspace",
        project,
        entries,
        recipientName: readTemplateParam(params, "recipientName", ctx) || undefined,
      });

      return {
        ok: true,
        output: {
          suite: "extpackets_pdf",
          targetViewer: readTemplateParam(params, "mode", ctx, "visualizer"),
          workerSrc: "/workers/pdf.worker.min.mjs",
          ddt,
        },
      };
    }

    if (actionId === "analyze_pdf_entities") {
      const raw = readTemplateParam(params, "sourceText", ctx);
      if (!raw) return { ok: false, error: "Testo documento mancante" };
      const vatNumbers = Array.from(new Set(raw.match(/\b(?:IT)?\d{11}\b/gi) || []));
      const fiscalCodes = Array.from(
        new Set(raw.toUpperCase().match(/\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/g) || [])
      );
      const ibans = Array.from(
        new Set(raw.toUpperCase().match(/\bIT\d{2}[A-Z]\d{22}\b/g) || [])
      );
      return {
        ok: true,
        output: { vatNumbers, fiscalCodes, ibans, length: raw.length },
      };
    }

    return { ok: false, error: `Azione ExtPackets PDF non supportata: ${actionId}` };
  },
};

export const extpacketsMediaPlugin: NodePluginDefinition = {
  id: "extpackets_media",
  name: "ExtPackets Media",
  category: "storage",
  description:
    "Orchestrazione video HLS/MP4 (ExtPlayer), audio (ExtAudio), lightbox e upload chunked verso chrono-media.",
  authType: "none",
  credentialFields: [
    {
      name: "clearKeySecret",
      label: "DRM ClearKey hex (opzionale per stream protetti)",
      type: "password",
      placeholder: "kid:key",
    },
  ],
  configFields: [
    {
      name: "playerTheme",
      label: "Tema ExtPlayer / ExtAudio",
      type: "select",
      defaultValue: "monochrome",
      options: [
        { value: "monochrome", label: "Monochrome" },
        { value: "dark", label: "Dark" },
      ],
    },
    {
      name: "hlsBaseUrl",
      label: "Base URL CDN stream HLS",
      type: "url",
      placeholder: "https://cdn.cristianobleve.com/streams",
    },
  ],
  triggers: [
    {
      id: "media.uploaded",
      label: "Media caricato con ExtUploader",
      description: "Scatta quando un allegato PDF, video, audio o immagine viene caricato su Chrono.",
      inboundWebhook: true,
      samplePayload: {
        filename: "demo-release-1080p.mp4",
        mimeType: "video/mp4",
        url: "https://chrono.cristianobleve.com/media/ws/attachment/demo.mp4",
        sizeBytes: 14200412,
      },
    },
    {
      id: "media.transcode_ready",
      label: "Stream HLS pronto da Transcoder",
      description: "Scatta al termine della conversione MP4 -> HLS ABR con @cristianobleve/transcoder.",
      inboundWebhook: true,
      samplePayload: {
        masterUrl: "https://cdn.cristianobleve.com/streams/demo/master.m3u8",
        durationSec: 128,
        renditions: ["1080p", "720p", "480p"],
      },
    },
  ],
  actions: [
    {
      id: "register_media_asset",
      label: "Registra manifest stream per ExtPlayer / ExtAudio",
      description: "Prepara metadati di riproduzione adattivi per player video/audio integrato.",
      requiresConnection: false,
      paramFields: [
        {
          name: "mediaUrl",
          label: "URL stream o file (.m3u8, .mp4, .mp3, .pdf)",
          type: "url",
          required: true,
          placeholder: "{{url}}",
        },
        {
          name: "title",
          label: "Titolo contenuto",
          type: "text",
          placeholder: "{{filename}}",
        },
        {
          name: "kind",
          label: "Player target",
          type: "select",
          defaultValue: "video",
          options: [
            { value: "video", label: "ExtPlayer (Video / HLS)" },
            { value: "audio", label: "ExtAudio (Waveform)" },
            { value: "lightbox", label: "ExtLightbox (Galleria zoom)" },
          ],
        },
      ],
    },
    {
      id: "probe_stream_manifest",
      label: "Verifica raggiungibilita manifest HLS o media",
      description: "Esegue una richiesta HEAD/GET verso lo stream remoto per controllarne stato e Content-Type.",
      requiresConnection: false,
      paramFields: [
        {
          name: "mediaUrl",
          label: "URL stream",
          type: "url",
          required: true,
          placeholder: "https://cdn.cristianobleve.com/streams/demo/master.m3u8",
        },
      ],
    },
  ],
  async testConnection() {
    return {
      ok: true,
      message: "ExtPackets Media (@cristianobleve/player, audio, lightbox, uploader) pronto.",
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "register_media_asset") {
      const mediaUrl = readTemplateParam(params, "mediaUrl", ctx);
      if (!mediaUrl) return { ok: false, error: "URL media richiesto" };
      assertSafeOutboundUrl(mediaUrl);
      const title = readTemplateParam(params, "title", ctx) || "Allegato Media";
      const kind = readTemplateParam(params, "kind", ctx, "video");
      return {
        ok: true,
        output: {
          title,
          mediaUrl,
          kind,
          theme: String(ctx.connection?.config?.playerTheme || "monochrome"),
        },
      };
    }

    if (actionId === "probe_stream_manifest") {
      const mediaUrl = readTemplateParam(params, "mediaUrl", ctx);
      if (!mediaUrl) return { ok: false, error: "URL media richiesto" };
      const safe = assertSafeOutboundUrl(mediaUrl);
      const res = await fetchJsonWithTimeout(safe.toString(), { method: "HEAD" });
      return {
        ok: res.ok,
        output: { status: res.status, url: safe.toString() },
        ...(res.ok ? {} : { error: `Stream non raggiungibile (HTTP ${res.status})` }),
      };
    }

    return { ok: false, error: `Azione ExtPackets Media non supportata: ${actionId}` };
  },
};
