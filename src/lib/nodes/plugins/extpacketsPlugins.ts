import { trStatic } from "@/i18n/translator";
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
  get description() {
    return trStatic(
      "Analyze PDFs (tax codes, VAT numbers, IBANs, amounts), generate DDT payloads for PdfVisualizer, and prepare forms for PdfCompiler.",
      "Analizza PDF (codici fiscali, P.IVA, IBAN, importi), genera DDT pronti per PdfVisualizer e prepara moduli per PdfCompiler."
    );
  },
  authType: "none",
  credentialFields: [
    {
      name: "webhookToken",
      get label() {
        return trStatic(
          "PDF Callback Signature Key (optional)",
          "Signature Key PDF Callback (opzionale)"
        );
      },
      type: "password",
      placeholder: "ep_pdf_...",
    },
  ],
  configFields: [
    {
      name: "defaultTheme",
      get label() {
        return trStatic("Default theme", "Tema predefinito");
      },
      type: "select",
      defaultValue: "studio-dark",
      options: [
        {
          value: "studio-dark",
          get label() {
            return trStatic("Studio Dark (default)", "Studio Dark (predefinito)");
          },
        },
        { value: "studio-light", label: "Studio Light" },
      ],
    },
    {
      name: "embedCertificatePage",
      get label() {
        return trStatic(
          "Embed certificate page on signature",
          "Allega pagina certificato su firma"
        );
      },
      type: "boolean",
      defaultValue: false,
    },
  ],
  triggers: [
    {
      id: "pdf.analyzed",
      get label() {
        return trStatic("PDF document analyzed", "Documento PDF analizzato");
      },
      get description() {
        return trStatic(
          "Fires when PdfVisualizer extracts tax metadata or links from a document.",
          "Scatta quando PdfVisualizer estrae metadati fiscali o link da un documento."
        );
      },
      inboundWebhook: true,
      samplePayload: {
        get filename() {
          return trStatic("supplier-invoice-142.pdf", "fattura-fornitore-142.pdf");
        },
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
      get label() {
        return trStatic("PDF form filled or signed", "Modulo PDF compilato o firmato");
      },
      get description() {
        return trStatic(
          "Fires when an operator finalizes or digitally signs a PDF with PdfCompiler.",
          "Scatta quando un operatore finalizza o appone firma digitale con PdfCompiler."
        );
      },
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
      get label() {
        return trStatic(
          "Prepare DDT package for PdfVisualizer / PdfCompiler",
          "Prepara pacchetto DDT per PdfVisualizer / PdfCompiler"
        );
      },
      get description() {
        return trStatic(
          "Extracts project accounting data and produces a manifest ready for PDF preview or form filling.",
          "Estrae i dati contabili del progetto e produce un manifest pronto per anteprima o compilazione PDF."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic(
              "Chrono project (ID, slug, or identifier)",
              "Progetto Chrono (ID, slug o identifier)"
            );
          },
          type: "text",
          required: true,
          placeholder: "PRJ-321",
        },
        {
          name: "recipientName",
          get label() {
            return trStatic("Recipient", "Destinatario");
          },
          type: "text",
          get placeholder() {
            return trStatic("Client LLC", "Cliente S.r.l.");
          },
        },
        {
          name: "mode",
          get label() {
            return trStatic("Opening mode", "Modalita apertura");
          },
          type: "select",
          defaultValue: "visualizer",
          options: [
            {
              value: "visualizer",
              get label() {
                return trStatic(
                  "PdfVisualizer (view and inspect)",
                  "PdfVisualizer (lettura e ispezione)"
                );
              },
            },
            {
              value: "compiler",
              get label() {
                return trStatic(
                  "PdfCompiler (fill and sign)",
                  "PdfCompiler (compilazione e firma)"
                );
              },
            },
          ],
        },
      ],
    },
    {
      id: "analyze_pdf_entities",
      get label() {
        return trStatic(
          "Extract tax entities from text or PDF URL",
          "Estrai entita fiscali da testo o URL PDF"
        );
      },
      get description() {
        return trStatic(
          "Scans tax codes, VAT numbers, IBANs, and EUR totals from PDF text or callback payloads.",
          "Scansiona codice fiscale, Partita IVA, IBAN e totali in euro dal testo o callback di un PDF."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "sourceText",
          get label() {
            return trStatic("Text extracted from document", "Testo estratto dal documento");
          },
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
      message: trStatic(
        "ExtPackets PDF (@cristianobleve/pdfvisualizer & pdfcompiler) active locally.",
        "ExtPackets PDF (@cristianobleve/pdfvisualizer & pdfcompiler) attivo in locale."
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "prepare_ddt_compiler_payload") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      if (!projectRef) return { ok: false, error: trStatic("projectId required", "projectId richiesto") };
      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) {
        return {
          ok: false,
          error: trStatic("Project '{{ref}}' not found", "Progetto '{{ref}}' non trovato", {
            ref: projectRef,
          }),
        };
      }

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
      if (!raw) {
        return {
          ok: false,
          error: trStatic("Document text missing", "Testo documento mancante"),
        };
      }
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

    return {
      ok: false,
      error: trStatic(
        "Unsupported ExtPackets PDF action: {{action}}",
        "Azione ExtPackets PDF non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};

export const extpacketsMediaPlugin: NodePluginDefinition = {
  id: "extpackets_media",
  name: "ExtPackets Media",
  category: "storage",
  get description() {
    return trStatic(
      "Orchestrate HLS/MP4 video (ExtPlayer), audio (ExtAudio), lightbox, and chunked uploads to chrono-media.",
      "Orchestrazione video HLS/MP4 (ExtPlayer), audio (ExtAudio), lightbox e upload chunked verso chrono-media."
    );
  },
  authType: "none",
  credentialFields: [
    {
      name: "clearKeySecret",
      get label() {
        return trStatic(
          "DRM ClearKey hex (optional for protected streams)",
          "DRM ClearKey hex (opzionale per stream protetti)"
        );
      },
      type: "password",
      placeholder: "kid:key",
    },
  ],
  configFields: [
    {
      name: "playerTheme",
      get label() {
        return trStatic("ExtPlayer / ExtAudio Theme", "Tema ExtPlayer / ExtAudio");
      },
      type: "select",
      defaultValue: "monochrome",
      options: [
        { value: "monochrome", label: "Monochrome" },
        { value: "dark", label: "Dark" },
      ],
    },
    {
      name: "hlsBaseUrl",
      get label() {
        return trStatic("HLS stream CDN Base URL", "Base URL CDN stream HLS");
      },
      type: "url",
      placeholder: "https://cdn.cristianobleve.com/streams",
    },
  ],
  triggers: [
    {
      id: "media.uploaded",
      get label() {
        return trStatic("Media uploaded with ExtUploader", "Media caricato con ExtUploader");
      },
      get description() {
        return trStatic(
          "Fires when a PDF, video, audio, or image attachment is uploaded to Chrono.",
          "Scatta quando un allegato PDF, video, audio o immagine viene caricato su Chrono."
        );
      },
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
      get label() {
        return trStatic("HLS stream ready from Transcoder", "Stream HLS pronto da Transcoder");
      },
      get description() {
        return trStatic(
          "Fires when MP4 -> HLS ABR conversion completes with @cristianobleve/transcoder.",
          "Scatta al termine della conversione MP4 -> HLS ABR con @cristianobleve/transcoder."
        );
      },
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
      get label() {
        return trStatic(
          "Register stream manifest for ExtPlayer / ExtAudio",
          "Registra manifest stream per ExtPlayer / ExtAudio"
        );
      },
      get description() {
        return trStatic(
          "Prepares adaptive playback metadata for the integrated video/audio player.",
          "Prepara metadati di riproduzione adattivi per player video/audio integrato."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "mediaUrl",
          get label() {
            return trStatic(
              "Stream or file URL (.m3u8, .mp4, .mp3, .pdf)",
              "URL stream o file (.m3u8, .mp4, .mp3, .pdf)"
            );
          },
          type: "url",
          required: true,
          placeholder: "{{url}}",
        },
        {
          name: "title",
          get label() {
            return trStatic("Content title", "Titolo contenuto");
          },
          type: "text",
          placeholder: "{{filename}}",
        },
        {
          name: "kind",
          get label() {
            return trStatic("Target player", "Player target");
          },
          type: "select",
          defaultValue: "video",
          options: [
            { value: "video", label: "ExtPlayer (Video / HLS)" },
            { value: "audio", label: "ExtAudio (Waveform)" },
            {
              value: "lightbox",
              get label() {
                return trStatic("ExtLightbox (Zoom gallery)", "ExtLightbox (Galleria zoom)");
              },
            },
          ],
        },
      ],
    },
    {
      id: "probe_stream_manifest",
      get label() {
        return trStatic(
          "Check HLS or media manifest reachability",
          "Verifica raggiungibilita manifest HLS o media"
        );
      },
      get description() {
        return trStatic(
          "Sends a HEAD/GET request to the remote stream to check its status and Content-Type.",
          "Esegue una richiesta HEAD/GET verso lo stream remoto per controllarne stato e Content-Type."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "mediaUrl",
          get label() {
            return trStatic("Stream URL", "URL stream");
          },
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
      message: trStatic(
        "ExtPackets Media (@cristianobleve/player, audio, lightbox, uploader) ready.",
        "ExtPackets Media (@cristianobleve/player, audio, lightbox, uploader) pronto."
      ),
    };
  },
  async executeAction(actionId, params, ctx) {
    if (actionId === "register_media_asset") {
      const mediaUrl = readTemplateParam(params, "mediaUrl", ctx);
      if (!mediaUrl) {
        return { ok: false, error: trStatic("Media URL required", "URL media richiesto") };
      }
      assertSafeOutboundUrl(mediaUrl);
      const title =
        readTemplateParam(params, "title", ctx) ||
        trStatic("Media Attachment", "Allegato Media");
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
      if (!mediaUrl) {
        return { ok: false, error: trStatic("Media URL required", "URL media richiesto") };
      }
      const safe = assertSafeOutboundUrl(mediaUrl);
      const res = await fetchJsonWithTimeout(safe.toString(), { method: "HEAD" });
      return {
        ok: res.ok,
        output: { status: res.status, url: safe.toString() },
        ...(res.ok
          ? {}
          : {
              error: trStatic(
                "Stream unreachable (HTTP {{status}})",
                "Stream non raggiungibile (HTTP {{status}})",
                { status: res.status }
              ),
            }),
      };
    }

    return {
      ok: false,
      error: trStatic(
        "Unsupported ExtPackets Media action: {{action}}",
        "Azione ExtPackets Media non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};
