import { trStatic } from "@/i18n/translator";
import { findProjectInWorkspace } from "@/lib/chronoApiService";
import {
  buildDdtDocumentPayload,
  listCostEntries,
} from "@/lib/costService";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { readTemplateParam } from "@/lib/nodes/plugins/shared";

export const ddtPdfPlugin: NodePluginDefinition = {
  id: "ddt_pdf",
  get name() {
    return trStatic("Internal DDT & Reports", "DDT & Rapportini Interno");
  },
  category: "finance",
  get description() {
    return trStatic(
      "Generates a structured, printable Delivery Note (DDT) from a project's cost and material entries.",
      "Genera un Documento di Trasporto (DDT) strutturato e stampabile a partire dai costi e materiali di un progetto."
    );
  },
  authType: "none",
  credentialFields: [],
  configFields: [],
  triggers: [],
  actions: [
    {
      id: "generate_ddt_document",
      get label() {
        return trStatic("Generate project DDT payload", "Genera payload DDT progetto");
      },
      get description() {
        return trStatic(
          "Aggregates project cost entries and generates a tracked DDT number.",
          "Aggrega le voci di costo del progetto e genera un numero DDT tracciato."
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
          placeholder: "PRJ-1",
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
          name: "transportReason",
          get label() {
            return trStatic("Transport reason", "Causale trasporto");
          },
          type: "text",
          get defaultValue() {
            return trStatic("Sale / Material delivery", "Vendita / Consegna materiale");
          },
        },
      ],
    },
    {
      id: "export_costs_summary_csv",
      get label() {
        return trStatic(
          "Generate project costs CSV summary",
          "Genera riepilogo CSV costi di progetto"
        );
      },
      get description() {
        return trStatic(
          "Produces CSV rows (description, quantity, net, VAT, total) ready for reports or imports.",
          "Produce righe CSV (descrizione, quantita, netto, IVA, totale) pronte per report o import."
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
          placeholder: "PRJ-1",
        },
      ],
    },
  ],
  async executeAction(actionId, params, ctx) {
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

    if (actionId === "export_costs_summary_csv") {
      const { entries } = await listCostEntries({ workspaceId: ctx.workspaceId, projectId: project.id });
      const lines = [
        trStatic(
          "Description,Quantity,Unit,NetPrice,VAT%",
          "Descrizione,Quantita,Unita,PrezzoNetto,IVA%"
        ),
      ];
      for (const e of entries) {
        lines.push(`"${e.description.replace(/"/g, '""')}",${e.quantity},${e.unit},${e.unitPrice},${e.vatRate}`);
      }
      return { ok: true, output: { csv: lines.join("\n"), rowsCount: entries.length, projectIdentifier: project.identifier } };
    }

    if (actionId !== "generate_ddt_document") {
      return {
        ok: false,
        error: trStatic(
          "Unsupported DDT action: {{action}}",
          "Azione DDT non supportata: {{action}}",
          { action: actionId }
        ),
      };
    }

    const supabase = getSupabaseAdmin();
    const [{ data: ws }, { entries }] = await Promise.all([
      supabase.from("workspaces").select("name").eq("id", ctx.workspaceId).maybeSingle(),
      listCostEntries({ workspaceId: ctx.workspaceId, projectId: project.id }),
    ]);

    if (entries.length === 0) {
      return {
        ok: false,
        error: trStatic(
          "No cost entries to include in the DDT",
          "Nessuna voce di costo da includere nel DDT"
        ),
      };
    }

    const ddt = buildDdtDocumentPayload({
      workspaceName: ws?.name || "Chrono Workspace",
      project,
      entries,
      recipientName: readTemplateParam(params, "recipientName", ctx) || undefined,
      transportReason: readTemplateParam(params, "transportReason", ctx) || undefined,
    });

    return {
      ok: true,
      output: {
        documentNumber: ddt.documentNumber,
        issueDate: ddt.issueDate,
        totals: ddt.totals,
        itemsCount: ddt.items.length,
        ddt,
      },
    };
  },
};
