import {
  createProjectUpdateRecord,
  findProjectInWorkspace,
  recordActivityLog,
  upsertIssuesBatch,
  upsertMilestonesBatch,
  upsertProjectRecord,
} from "@/lib/chronoApiService";
import { createCostEntryRecord } from "@/lib/costService";
import type { NodePluginDefinition } from "@/lib/nodes/types";
import { buildSystemApiContext, readTemplateParam } from "@/lib/nodes/plugins/shared";

export const chronoPlugin: NodePluginDefinition = {
  id: "chrono",
  name: "Chrono Core",
  category: "automation",
  description:
    "Eventi nativi del workspace e azioni automatiche su progetti, issue, aggiornamenti e costi.",
  authType: "none",
  credentialFields: [],
  configFields: [],
  triggers: [
    {
      id: "issue.created",
      label: "Issue creata",
      description: "Scatta quando viene aperta una nuova issue nel workspace o progetto.",
      samplePayload: {
        issue: {
          id: "issue-demo",
          identifier: "CHR-42",
          title: "Installazione quadro elettrico",
          status: "todo",
          priority: "high",
        },
        project: { id: "proj-demo", name: "Cantiere Alpha" },
      },
    },
    {
      id: "issue.updated",
      label: "Issue aggiornata",
      description: "Scatta quando cambiano stato, priorita o dettagli di una issue.",
      samplePayload: {
        issue: {
          id: "issue-demo",
          identifier: "CHR-42",
          title: "Installazione quadro elettrico",
          status: "in_progress",
          priority: "high",
        },
      },
    },
    {
      id: "issue.completed",
      label: "Issue completata",
      description: "Scatta quando una issue passa allo stato done.",
      samplePayload: {
        issue: {
          id: "issue-demo",
          identifier: "CHR-42",
          title: "Consegna materiale cantiere",
          status: "done",
        },
      },
    },
    {
      id: "project.update_posted",
      label: "Aggiornamento progetto pubblicato",
      description: "Scatta alla pubblicazione di un project update (on_track, at_risk, off_track).",
      samplePayload: {
        project: { id: "proj-demo", identifier: "PRJ-1", name: "Cantiere Alpha" },
        update: { status: "on_track", body: "Collaudo completato senza anomalie." },
      },
    },
    {
      id: "cost.created",
      label: "Nuovo costo registrato",
      description: "Scatta quando viene salvata una riga costo, materiale o manodopera.",
      samplePayload: {
        cost: {
          id: "cost-demo",
          description: "Cavi schermati 3x2.5",
          quantity: 10,
          unit: "m",
          unitPrice: 12.5,
          vatRate: 22,
          currency: "EUR",
        },
        project: { id: "proj-demo", name: "Cantiere Alpha" },
      },
    },
    {
      id: "cost.ddt_exported",
      label: "DDT o bozza fattura esportata",
      description: "Scatta quando le voci di costo di un progetto vengono esportate in DDT.",
      samplePayload: {
        documentNumber: "DDT-20261226-001",
        project: { id: "proj-demo", name: "Cantiere Alpha" },
        totals: { netTotal: 125, vatTotal: 27.5, grossTotal: 152.5, currency: "EUR" },
      },
    },
    {
      id: "milestone.completed",
      label: "Milestone completata",
      description: "Scatta quando una milestone del progetto viene contrassegnata completata.",
      samplePayload: {
        project: { id: "proj-demo", identifier: "PRJ-321", name: "chrono" },
        milestone: { id: "ms-1", name: "Rilascio Nodes v2", completed: true },
      },
    },
    {
      id: "attachment.uploaded",
      label: "Allegato caricato con ExtUploader",
      description: "Scatta quando un PDF, video o documento viene allegato su issue o costi.",
      samplePayload: {
        attachment: {
          name: "ddt-fornitore.pdf",
          mimeType: "application/pdf",
          url: "https://chrono.cristianobleve.com/media/demo/ddt.pdf",
        },
        project: { id: "proj-demo", identifier: "PRJ-321" },
      },
    },
  ],
  actions: [
    {
      id: "upsert_issue",
      label: "Crea o aggiorna Issue",
      description: "Crea un ticket su Chrono oppure aggiorna quello associato a externalRef.",
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          label: "Progetto (ID, slug o identifier)",
          type: "text",
          required: false,
          placeholder: "PRJ-1",
        },
        {
          name: "title",
          label: "Titolo issue",
          type: "text",
          required: true,
          placeholder: "{{steps.ai.issueTitle}} oppure {{subject}}",
        },
        {
          name: "description",
          label: "Descrizione",
          type: "textarea",
          placeholder: "{{text}}",
        },
        {
          name: "status",
          label: "Stato",
          type: "select",
          defaultValue: "todo",
          options: [
            { value: "backlog", label: "Backlog" },
            { value: "todo", label: "Da fare" },
            { value: "in_progress", label: "In corso" },
            { value: "done", label: "Completata" },
            { value: "canceled", label: "Annullata" },
          ],
        },
        {
          name: "priority",
          label: "Priorita",
          type: "select",
          defaultValue: "medium",
          options: [
            { value: "urgent", label: "Urgente" },
            { value: "high", label: "Alta" },
            { value: "medium", label: "Media" },
            { value: "low", label: "Bassa" },
            { value: "none", label: "Nessuna" },
          ],
        },
        {
          name: "externalRef",
          label: "External Ref (opzionale per idempotenza)",
          type: "text",
          placeholder: "node:{{externalId}}",
        },
      ],
    },
    {
      id: "create_project_update",
      label: "Pubblica aggiornamento progetto",
      description: "Aggiunge una nota di avanzamento nella timeline del progetto.",
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          label: "Progetto (ID, slug o identifier)",
          type: "text",
          required: true,
          placeholder: "PRJ-1",
        },
        {
          name: "status",
          label: "Stato salute",
          type: "select",
          defaultValue: "on_track",
          options: [
            { value: "on_track", label: "On track" },
            { value: "at_risk", label: "At risk" },
            { value: "off_track", label: "Off track" },
          ],
        },
        {
          name: "body",
          label: "Testo aggiornamento",
          type: "textarea",
          required: true,
          placeholder: "{{steps.ai.updateBody}} oppure {{message}}",
        },
      ],
    },
    {
      id: "create_cost_entry",
      label: "Registra voce di costo",
      description: "Salva un costo o materiale strutturato su un progetto Chrono.",
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          label: "Progetto (ID, slug o identifier)",
          type: "text",
          required: true,
          placeholder: "PRJ-1",
        },
        {
          name: "description",
          label: "Descrizione voce",
          type: "text",
          required: true,
          placeholder: "{{steps.ai.costDescription}} oppure Fornitura materiale",
        },
        {
          name: "quantity",
          label: "Quantita",
          type: "number",
          defaultValue: 1,
        },
        {
          name: "unit",
          label: "Unita",
          type: "text",
          defaultValue: "pz",
        },
        {
          name: "unitPrice",
          label: "Prezzo unitario netto",
          type: "number",
          defaultValue: 0,
        },
        {
          name: "vatRate",
          label: "Aliquota IVA %",
          type: "number",
          defaultValue: 22,
        },
        {
          name: "counterpartyName",
          label: "Fornitore o Cliente",
          type: "text",
        },
      ],
    },
    {
      id: "create_milestone",
      label: "Crea o completa Milestone progetto",
      description: "Aggiunge una nuova tappa milestone su un progetto Chrono o la marca completata.",
      requiresConnection: false,
      paramFields: [
        { name: "projectId", label: "Progetto (ID, slug o identifier)", type: "text", required: true, placeholder: "PRJ-321" },
        { name: "name", label: "Nome milestone", type: "text", required: true, placeholder: "Collaudo Finale" },
        { name: "targetDate", label: "Scadenza (YYYY-MM-DD)", type: "text", placeholder: "2027-01-31" },
        { name: "completed", label: "Completata", type: "boolean", defaultValue: false },
      ],
    },
    {
      id: "update_project_status",
      label: "Aggiorna stato progetto Chrono",
      description: "Cambia lo stato avanzamento o priorita di un progetto nel workspace.",
      requiresConnection: false,
      paramFields: [
        { name: "projectId", label: "Progetto (ID, slug o identifier)", type: "text", required: true, placeholder: "PRJ-321" },
        {
          name: "status",
          label: "Nuovo stato",
          type: "select",
          defaultValue: "In Progress",
          options: [
            { value: "Planned", label: "Pianificato" },
            { value: "In Progress", label: "In corso" },
            { value: "Completed", label: "Completato" },
            { value: "Backlog", label: "Backlog" },
          ],
        },
        { name: "summary", label: "Riepilogo opzionale", type: "text" },
      ],
    },
  ],
  async executeAction(actionId, params, ctx) {
    const auth = buildSystemApiContext(ctx);

    if (actionId === "upsert_issue") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      const title = readTemplateParam(params, "title", ctx) || "Aggiornamento da Node";
      const description = readTemplateParam(params, "description", ctx);
      const rawStatus = readTemplateParam(params, "status", ctx, "todo");
      const rawPriority = readTemplateParam(params, "priority", ctx, "medium");
      const externalRef = readTemplateParam(params, "externalRef", ctx) || undefined;

      let resolvedProjectId: string | null = null;
      if (projectRef) {
        const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
        if (!project) {
          return { ok: false, error: `Progetto '${projectRef}' non trovato nel workspace` };
        }
        resolvedProjectId = project.id;
      }

      const validStatuses = new Set(["backlog", "todo", "in_progress", "done", "canceled"]);
      const validPriorities = new Set(["urgent", "high", "medium", "low", "none"]);

      const saved = await upsertIssuesBatch(auth, resolvedProjectId, [
        {
          title,
          description: description || null,
          status: validStatuses.has(rawStatus) ? (rawStatus as any) : "todo",
          priority: validPriorities.has(rawPriority) ? (rawPriority as any) : "medium",
          externalRef,
        },
      ]);

      const issue = saved[0];
      await recordActivityLog(auth, {
        action: "node.issue_upserted",
        details: `Node ha salvato ${issue?.identifier}: ${issue?.title}`,
        projectId: resolvedProjectId,
        issueId: issue?.id || null,
        entityType: "issue",
        entityId: issue?.id || null,
        source: "hook",
      });

      return { ok: true, output: { issue } };
    }

    if (actionId === "create_project_update") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      const body = readTemplateParam(params, "body", ctx);
      const rawStatus = readTemplateParam(params, "status", ctx, "on_track");

      if (!projectRef) return { ok: false, error: "projectId richiesto" };
      if (!body) return { ok: false, error: "Testo aggiornamento richiesto" };

      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) {
        return { ok: false, error: `Progetto '${projectRef}' non trovato` };
      }

      const status =
        rawStatus === "at_risk" || rawStatus === "off_track" ? rawStatus : "on_track";

      const update = await createProjectUpdateRecord(auth, project.id, {
        body,
        status,
        source: "hook",
        metadata: { nodeId: ctx.nodeId, triggerEvent: ctx.triggerEvent },
      });

      return { ok: true, output: { update, projectId: project.id } };
    }

    if (actionId === "create_cost_entry") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      const description = readTemplateParam(params, "description", ctx);
      if (!projectRef) return { ok: false, error: "projectId richiesto" };
      if (!description) return { ok: false, error: "Descrizione costo richiesta" };

      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) {
        return { ok: false, error: `Progetto '${projectRef}' non trovato` };
      }

      const qty = Number(readTemplateParam(params, "quantity", ctx, "1"));
      const unitPrice = Number(readTemplateParam(params, "unitPrice", ctx, "0"));
      const vatRate = Number(readTemplateParam(params, "vatRate", ctx, "22"));
      const unit = readTemplateParam(params, "unit", ctx, "pz") || "pz";
      const counterpartyName = readTemplateParam(params, "counterpartyName", ctx) || null;

      const entry = await createCostEntryRecord(auth, {
        projectId: project.id,
        description,
        quantity: Number.isFinite(qty) ? qty : 1,
        unit,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
        vatRate: Number.isFinite(vatRate) ? vatRate : 22,
        counterpartyName,
        metadata: { nodeId: ctx.nodeId, triggerEvent: ctx.triggerEvent },
      });

      return { ok: true, output: { costEntry: entry } };
    }

    if (actionId === "create_milestone") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      const name = readTemplateParam(params, "name", ctx);
      if (!projectRef || !name) {
        return { ok: false, error: "projectId e nome milestone richiesti" };
      }
      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) return { ok: false, error: `Progetto '${projectRef}' non trovato` };

      const targetDate = readTemplateParam(params, "targetDate", ctx) || null;
      const completed = String(params.completed) === "true" || params.completed === true;
      const saved = await upsertMilestonesBatch(project.id, [{ name, targetDate, completed }]);
      return { ok: true, output: { milestone: saved[0], projectId: project.id } };
    }

    if (actionId === "update_project_status") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      if (!projectRef) return { ok: false, error: "projectId richiesto" };
      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) return { ok: false, error: `Progetto '${projectRef}' non trovato` };

      const rawStatus = readTemplateParam(params, "status", ctx, "In Progress");
      const valid = new Set(["Planned", "In Progress", "Completed", "Backlog", "Paused", "Canceled"]);
      const status = valid.has(rawStatus) ? (rawStatus as any) : "In Progress";
      const summary = readTemplateParam(params, "summary", ctx);

      const res = await upsertProjectRecord(auth, {
        id: project.id,
        name: project.name,
        status,
        ...(summary ? { summary } : {}),
      });
      return { ok: true, output: { project: res.project } };
    }

    return { ok: false, error: `Azione Chrono non supportata: ${actionId}` };
  },
};
