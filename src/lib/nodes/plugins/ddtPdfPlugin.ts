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
  name: "DDT & Rapportini Interno",
  category: "finance",
  description:
    "Genera un Documento di Trasporto (DDT) strutturato e stampabile a partire dai costi e materiali di un progetto.",
  authType: "none",
  credentialFields: [],
  configFields: [],
  triggers: [],
  actions: [
    {
      id: "generate_ddt_document",
      label: "Genera payload DDT progetto",
      description: "Aggrega le voci di costo del progetto e genera un numero DDT tracciato.",
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          label: "Progetto Chrono (ID, slug o identifier)",
          type: "text",
          required: true,
          placeholder: "PRJ-1",
        },
        {
          name: "recipientName",
          label: "Destinatario",
          type: "text",
          placeholder: "Cliente S.r.l.",
        },
        {
          name: "transportReason",
          label: "Causale trasporto",
          type: "text",
          defaultValue: "Vendita / Consegna materiale",
        },
      ],
    },
    {
      id: "export_costs_summary_csv",
      label: "Genera riepilogo CSV costi di progetto",
      description: "Produce righe CSV (descrizione, quantita, netto, IVA, totale) pronte per report o import.",
      requiresConnection: false,
      paramFields: [
        { name: "projectId", label: "Progetto Chrono (ID, slug o identifier)", type: "text", required: true, placeholder: "PRJ-1" },
      ],
    },
  ],
  async executeAction(actionId, params, ctx) {
    const projectRef = readTemplateParam(params, "projectId", ctx);
    if (!projectRef) return { ok: false, error: "projectId richiesto" };

    const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
    if (!project) return { ok: false, error: `Progetto '${projectRef}' non trovato` };

    if (actionId === "export_costs_summary_csv") {
      const { entries } = await listCostEntries({ workspaceId: ctx.workspaceId, projectId: project.id });
      const lines = ["Descrizione,Quantita,Unita,PrezzoNetto,IVA%"];
      for (const e of entries) {
        lines.push(`"${e.description.replace(/"/g, '""')}",${e.quantity},${e.unit},${e.unitPrice},${e.vatRate}`);
      }
      return { ok: true, output: { csv: lines.join("\n"), rowsCount: entries.length, projectIdentifier: project.identifier } };
    }

    if (actionId !== "generate_ddt_document") {
      return { ok: false, error: `Azione DDT non supportata: ${actionId}` };
    }

    const supabase = getSupabaseAdmin();
    const [{ data: ws }, { entries }] = await Promise.all([
      supabase.from("workspaces").select("name").eq("id", ctx.workspaceId).maybeSingle(),
      listCostEntries({ workspaceId: ctx.workspaceId, projectId: project.id }),
    ]);

    if (entries.length === 0) {
      return { ok: false, error: "Nessuna voce di costo da includere nel DDT" };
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
