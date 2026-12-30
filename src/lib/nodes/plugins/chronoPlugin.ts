import { trStatic } from "@/i18n/translator";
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
  get description() {
    return trStatic(
      "Native workspace events and automated actions on projects, issues, updates, and costs.",
      "Eventi nativi del workspace e azioni automatiche su progetti, issue, aggiornamenti e costi."
    );
  },
  authType: "none",
  credentialFields: [],
  configFields: [],
  triggers: [
    {
      id: "issue.created",
      get label() {
        return trStatic("Issue created", "Issue creata");
      },
      get description() {
        return trStatic(
          "Fires when a new issue is opened in the workspace or project.",
          "Scatta quando viene aperta una nuova issue nel workspace o progetto."
        );
      },
      samplePayload: {
        issue: {
          id: "issue-demo",
          identifier: "CHR-42",
          get title() {
            return trStatic("Electrical panel installation", "Installazione quadro elettrico");
          },
          status: "todo",
          priority: "high",
        },
        project: {
          id: "proj-demo",
          get name() {
            return trStatic("Site Alpha", "Cantiere Alpha");
          },
        },
      },
    },
    {
      id: "issue.updated",
      get label() {
        return trStatic("Issue updated", "Issue aggiornata");
      },
      get description() {
        return trStatic(
          "Fires when an issue status, priority, or details change.",
          "Scatta quando cambiano stato, priorita o dettagli di una issue."
        );
      },
      samplePayload: {
        issue: {
          id: "issue-demo",
          identifier: "CHR-42",
          get title() {
            return trStatic("Electrical panel installation", "Installazione quadro elettrico");
          },
          status: "in_progress",
          priority: "high",
        },
      },
    },
    {
      id: "issue.completed",
      get label() {
        return trStatic("Issue completed", "Issue completata");
      },
      get description() {
        return trStatic(
          "Fires when an issue moves to the done status.",
          "Scatta quando una issue passa allo stato done."
        );
      },
      samplePayload: {
        issue: {
          id: "issue-demo",
          identifier: "CHR-42",
          get title() {
            return trStatic("Site material delivery", "Consegna materiale cantiere");
          },
          status: "done",
        },
      },
    },
    {
      id: "project.update_posted",
      get label() {
        return trStatic("Project update posted", "Aggiornamento progetto pubblicato");
      },
      get description() {
        return trStatic(
          "Fires when a project update is published (on_track, at_risk, off_track).",
          "Scatta alla pubblicazione di un project update (on_track, at_risk, off_track)."
        );
      },
      samplePayload: {
        project: {
          id: "proj-demo",
          identifier: "PRJ-1",
          get name() {
            return trStatic("Site Alpha", "Cantiere Alpha");
          },
        },
        update: {
          status: "on_track",
          get body() {
            return trStatic(
              "Commissioning completed with no issues.",
              "Collaudo completato senza anomalie."
            );
          },
        },
      },
    },
    {
      id: "cost.created",
      get label() {
        return trStatic("New cost recorded", "Nuovo costo registrato");
      },
      get description() {
        return trStatic(
          "Fires when a cost, material, or labor entry is saved.",
          "Scatta quando viene salvata una riga costo, materiale o manodopera."
        );
      },
      samplePayload: {
        cost: {
          id: "cost-demo",
          get description() {
            return trStatic("Shielded cables 3x2.5", "Cavi schermati 3x2.5");
          },
          quantity: 10,
          unit: "m",
          unitPrice: 12.5,
          vatRate: 22,
          currency: "EUR",
        },
        project: {
          id: "proj-demo",
          get name() {
            return trStatic("Site Alpha", "Cantiere Alpha");
          },
        },
      },
    },
    {
      id: "cost.ddt_exported",
      get label() {
        return trStatic("Delivery note or draft invoice exported", "DDT o bozza fattura esportata");
      },
      get description() {
        return trStatic(
          "Fires when project cost entries are exported into a delivery note.",
          "Scatta quando le voci di costo di un progetto vengono esportate in DDT."
        );
      },
      samplePayload: {
        documentNumber: "DDT-20261226-001",
        project: {
          id: "proj-demo",
          get name() {
            return trStatic("Site Alpha", "Cantiere Alpha");
          },
        },
        totals: { netTotal: 125, vatTotal: 27.5, grossTotal: 152.5, currency: "EUR" },
      },
    },
    {
      id: "milestone.completed",
      get label() {
        return trStatic("Milestone completed", "Milestone completata");
      },
      get description() {
        return trStatic(
          "Fires when a project milestone is marked completed.",
          "Scatta quando una milestone del progetto viene contrassegnata completata."
        );
      },
      samplePayload: {
        project: { id: "proj-demo", identifier: "PRJ-321", name: "chrono" },
        milestone: {
          id: "ms-1",
          get name() {
            return trStatic("Nodes v2 Release", "Rilascio Nodes v2");
          },
          completed: true,
        },
      },
    },
    {
      id: "attachment.uploaded",
      get label() {
        return trStatic("Attachment uploaded with ExtUploader", "Allegato caricato con ExtUploader");
      },
      get description() {
        return trStatic(
          "Fires when a PDF, video, or document is attached to issues or costs.",
          "Scatta quando un PDF, video o documento viene allegato su issue o costi."
        );
      },
      samplePayload: {
        attachment: {
          get name() {
            return trStatic("supplier-ddt.pdf", "ddt-fornitore.pdf");
          },
          mimeType: "application/pdf",
          url: "https://chrono.cristianobleve.com/media/demo/ddt.pdf",
        },
        project: { id: "proj-demo", identifier: "PRJ-321" },
      },
    },
    {
      id: "project_asset.uploaded",
      get label() {
        return trStatic("Project file uploaded", "File caricato nel progetto");
      },
      get description() {
        return trStatic(
          "Fires when a document, contract, DDT, or asset is uploaded to Project Files (R2/S3).",
          "Scatta quando un documento, contratto, DDT o asset viene caricato nei File di progetto (R2/S3)."
        );
      },
      samplePayload: {
        assetId: "ast_demo123",
        projectId: "proj-demo",
        projectIdentifier: "PRJ-321",
        title: "Contratto Servizi 2027.pdf",
        mimeType: "application/pdf",
        category: "contract",
        version: 1,
      },
    },
    {
      id: "project_asset.signed",
      get label() {
        return trStatic("Project PDF compiled or signed", "PDF progetto compilato o firmato");
      },
      get description() {
        return trStatic(
          "Fires when a signed PDF version is saved back into Project Files.",
          "Scatta quando una versione firmata di un PDF viene salvata nei File di progetto."
        );
      },
      samplePayload: {
        assetId: "ast_demo124",
        projectId: "proj-demo",
        projectIdentifier: "PRJ-321",
        title: "Contratto Servizi 2027-signed.pdf",
        mimeType: "application/pdf",
        category: "contract",
        version: 2,
      },
    },
  ],
  actions: [
    {
      id: "upsert_issue",
      get label() {
        return trStatic("Create or update Issue", "Crea o aggiorna Issue");
      },
      get description() {
        return trStatic(
          "Creates a Chrono ticket or updates the one linked to externalRef.",
          "Crea un ticket su Chrono oppure aggiorna quello associato a externalRef."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic("Project (ID, slug, or identifier)", "Progetto (ID, slug o identifier)");
          },
          type: "text",
          required: false,
          placeholder: "PRJ-1",
        },
        {
          name: "title",
          get label() {
            return trStatic("Issue title", "Titolo issue");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic(
              "{{steps.ai.issueTitle}} or {{subject}}",
              "{{steps.ai.issueTitle}} oppure {{subject}}"
            );
          },
        },
        {
          name: "description",
          get label() {
            return trStatic("Description", "Descrizione");
          },
          type: "textarea",
          placeholder: "{{text}}",
        },
        {
          name: "status",
          get label() {
            return trStatic("Status", "Stato");
          },
          type: "select",
          defaultValue: "todo",
          options: [
            { value: "backlog", label: "Backlog" },
            {
              value: "todo",
              get label() {
                return trStatic("To Do", "Da fare");
              },
            },
            {
              value: "in_progress",
              get label() {
                return trStatic("In Progress", "In corso");
              },
            },
            {
              value: "done",
              get label() {
                return trStatic("Done", "Completata");
              },
            },
            {
              value: "canceled",
              get label() {
                return trStatic("Canceled", "Annullata");
              },
            },
          ],
        },
        {
          name: "priority",
          get label() {
            return trStatic("Priority", "Priorita");
          },
          type: "select",
          defaultValue: "medium",
          options: [
            {
              value: "urgent",
              get label() {
                return trStatic("Urgent", "Urgente");
              },
            },
            {
              value: "high",
              get label() {
                return trStatic("High", "Alta");
              },
            },
            {
              value: "medium",
              get label() {
                return trStatic("Medium", "Media");
              },
            },
            {
              value: "low",
              get label() {
                return trStatic("Low", "Bassa");
              },
            },
            {
              value: "none",
              get label() {
                return trStatic("None", "Nessuna");
              },
            },
          ],
        },
        {
          name: "externalRef",
          get label() {
            return trStatic(
              "External Ref (optional for idempotency)",
              "External Ref (opzionale per idempotenza)"
            );
          },
          type: "text",
          placeholder: "node:{{externalId}}",
        },
      ],
    },
    {
      id: "create_project_update",
      get label() {
        return trStatic("Post project update", "Pubblica aggiornamento progetto");
      },
      get description() {
        return trStatic(
          "Adds a progress note to the project timeline.",
          "Aggiunge una nota di avanzamento nella timeline del progetto."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic("Project (ID, slug, or identifier)", "Progetto (ID, slug o identifier)");
          },
          type: "text",
          required: true,
          placeholder: "PRJ-1",
        },
        {
          name: "status",
          get label() {
            return trStatic("Health status", "Stato salute");
          },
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
          get label() {
            return trStatic("Update text", "Testo aggiornamento");
          },
          type: "textarea",
          required: true,
          get placeholder() {
            return trStatic(
              "{{steps.ai.updateBody}} or {{message}}",
              "{{steps.ai.updateBody}} oppure {{message}}"
            );
          },
        },
      ],
    },
    {
      id: "create_cost_entry",
      get label() {
        return trStatic("Record cost entry", "Registra voce di costo");
      },
      get description() {
        return trStatic(
          "Saves a structured cost or material item on a Chrono project.",
          "Salva un costo o materiale strutturato su un progetto Chrono."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic("Project (ID, slug, or identifier)", "Progetto (ID, slug o identifier)");
          },
          type: "text",
          required: true,
          placeholder: "PRJ-1",
        },
        {
          name: "description",
          get label() {
            return trStatic("Item description", "Descrizione voce");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic(
              "{{steps.ai.costDescription}} or Material supply",
              "{{steps.ai.costDescription}} oppure Fornitura materiale"
            );
          },
        },
        {
          name: "quantity",
          get label() {
            return trStatic("Quantity", "Quantita");
          },
          type: "number",
          defaultValue: 1,
        },
        {
          name: "unit",
          get label() {
            return trStatic("Unit", "Unita");
          },
          type: "text",
          get defaultValue() {
            return trStatic("pcs", "pz");
          },
        },
        {
          name: "unitPrice",
          get label() {
            return trStatic("Net unit price", "Prezzo unitario netto");
          },
          type: "number",
          defaultValue: 0,
        },
        {
          name: "vatRate",
          get label() {
            return trStatic("VAT rate %", "Aliquota IVA %");
          },
          type: "number",
          defaultValue: 22,
        },
        {
          name: "counterpartyName",
          get label() {
            return trStatic("Supplier or Client", "Fornitore o Cliente");
          },
          type: "text",
        },
      ],
    },
    {
      id: "create_milestone",
      get label() {
        return trStatic("Create or complete Project Milestone", "Crea o completa Milestone progetto");
      },
      get description() {
        return trStatic(
          "Adds a new milestone step on a Chrono project or marks it completed.",
          "Aggiunge una nuova tappa milestone su un progetto Chrono o la marca completata."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic("Project (ID, slug, or identifier)", "Progetto (ID, slug o identifier)");
          },
          type: "text",
          required: true,
          placeholder: "PRJ-321",
        },
        {
          name: "name",
          get label() {
            return trStatic("Milestone name", "Nome milestone");
          },
          type: "text",
          required: true,
          get placeholder() {
            return trStatic("Final Commissioning", "Collaudo Finale");
          },
        },
        {
          name: "targetDate",
          get label() {
            return trStatic("Due date (YYYY-MM-DD)", "Scadenza (YYYY-MM-DD)");
          },
          type: "text",
          placeholder: "2027-01-31",
        },
        {
          name: "completed",
          get label() {
            return trStatic("Completed", "Completata");
          },
          type: "boolean",
          defaultValue: false,
        },
      ],
    },
    {
      id: "update_project_status",
      get label() {
        return trStatic("Update Chrono project status", "Aggiorna stato progetto Chrono");
      },
      get description() {
        return trStatic(
          "Changes the progress status or summary of a project in the workspace.",
          "Cambia lo stato avanzamento o priorita di un progetto nel workspace."
        );
      },
      requiresConnection: false,
      paramFields: [
        {
          name: "projectId",
          get label() {
            return trStatic("Project (ID, slug, or identifier)", "Progetto (ID, slug o identifier)");
          },
          type: "text",
          required: true,
          placeholder: "PRJ-321",
        },
        {
          name: "status",
          get label() {
            return trStatic("New status", "Nuovo stato");
          },
          type: "select",
          defaultValue: "In Progress",
          options: [
            {
              value: "Planned",
              get label() {
                return trStatic("Planned", "Pianificato");
              },
            },
            {
              value: "In Progress",
              get label() {
                return trStatic("In Progress", "In corso");
              },
            },
            {
              value: "Completed",
              get label() {
                return trStatic("Completed", "Completato");
              },
            },
            { value: "Backlog", label: "Backlog" },
          ],
        },
        {
          name: "summary",
          get label() {
            return trStatic("Optional summary", "Riepilogo opzionale");
          },
          type: "text",
        },
      ],
    },
  ],
  async executeAction(actionId, params, ctx) {
    const auth = buildSystemApiContext(ctx);

    if (actionId === "upsert_issue") {
      const projectRef = readTemplateParam(params, "projectId", ctx);
      const title =
        readTemplateParam(params, "title", ctx) ||
        trStatic("Update from Node", "Aggiornamento da Node");
      const description = readTemplateParam(params, "description", ctx);
      const rawStatus = readTemplateParam(params, "status", ctx, "todo");
      const rawPriority = readTemplateParam(params, "priority", ctx, "medium");
      const externalRef = readTemplateParam(params, "externalRef", ctx) || undefined;

      let resolvedProjectId: string | null = null;
      if (projectRef) {
        const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
        if (!project) {
          return {
            ok: false,
            error: trStatic(
              "Project '{{ref}}' not found in workspace",
              "Progetto '{{ref}}' non trovato nel workspace",
              { ref: projectRef }
            ),
          };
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
        details: trStatic(
          "Node saved {{identifier}}: {{title}}",
          "Node ha salvato {{identifier}}: {{title}}",
          {
            identifier: issue?.identifier || "",
            title: issue?.title || "",
          }
        ),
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

      if (!projectRef) return { ok: false, error: trStatic("projectId required", "projectId richiesto") };
      if (!body) {
        return {
          ok: false,
          error: trStatic("Update text required", "Testo aggiornamento richiesto"),
        };
      }

      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) {
        return {
          ok: false,
          error: trStatic("Project '{{ref}}' not found", "Progetto '{{ref}}' non trovato", {
            ref: projectRef,
          }),
        };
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
      if (!projectRef) return { ok: false, error: trStatic("projectId required", "projectId richiesto") };
      if (!description) {
        return {
          ok: false,
          error: trStatic("Cost description required", "Descrizione costo richiesta"),
        };
      }

      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) {
        return {
          ok: false,
          error: trStatic("Project '{{ref}}' not found", "Progetto '{{ref}}' non trovato", {
            ref: projectRef,
          }),
        };
      }

      const qty = Number(readTemplateParam(params, "quantity", ctx, "1"));
      const unitPrice = Number(readTemplateParam(params, "unitPrice", ctx, "0"));
      const vatRate = Number(readTemplateParam(params, "vatRate", ctx, "22"));
      const defaultUnit = trStatic("pcs", "pz");
      const unit = readTemplateParam(params, "unit", ctx, defaultUnit) || defaultUnit;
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
        return {
          ok: false,
          error: trStatic(
            "projectId and milestone name required",
            "projectId e nome milestone richiesti"
          ),
        };
      }
      const project = await findProjectInWorkspace(ctx.workspaceId, projectRef);
      if (!project) {
        return {
          ok: false,
          error: trStatic("Project '{{ref}}' not found", "Progetto '{{ref}}' non trovato", {
            ref: projectRef,
          }),
        };
      }

      const targetDate = readTemplateParam(params, "targetDate", ctx) || null;
      const completed = String(params.completed) === "true" || params.completed === true;
      const saved = await upsertMilestonesBatch(project.id, [{ name, targetDate, completed }]);
      return { ok: true, output: { milestone: saved[0], projectId: project.id } };
    }

    if (actionId === "update_project_status") {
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

    return {
      ok: false,
      error: trStatic(
        "Unsupported Chrono action: {{action}}",
        "Azione Chrono non supportata: {{action}}",
        { action: actionId }
      ),
    };
  },
};
