import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { findProjectSummaryInWorkspace, recordActivityLog } from "@/lib/chronoApiService";
import { formatClientFullAddress, getWorkspaceClientById } from "@/lib/clientService";
import {
  buildDdtDocumentPayload,
  listCostEntries,
  renderDdtPrintableHtml,
} from "@/lib/costService";
import { dispatchChronoNodeEvent, loadConnectionMaterial } from "@/lib/nodes/engine";
import { fattureInCloudPlugin } from "@/lib/nodes/plugins/fattureInCloudPlugin";
import { runPostResponseTask } from "@/lib/serverBackground";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const projectRef = typeof body?.projectId === "string" ? body.projectId.trim() : "";
    if (!projectRef) {
      return NextResponse.json({ error: "projectId richiesto" }, { status: 400 });
    }

    const project = await findProjectSummaryInWorkspace(auth.workspaceId, projectRef);
    if (!project) {
      return NextResponse.json({ error: "Progetto non trovato" }, { status: 404 });
    }

    const { entries, missingTable } = await listCostEntries({
      workspaceId: auth.workspaceId,
      projectId: project.id,
    });

    if (missingTable) {
      return NextResponse.json(
        {
          error:
            "Tabella cost_entries non presente su Supabase. Applica la migrazione 20261226000000_nodes_and_costs.sql.",
        },
        { status: 503 }
      );
    }

    const selectedIds = Array.isArray(body?.costIds) ? new Set(body.costIds.map(String)) : null;
    const targetEntries =
      selectedIds && selectedIds.size > 0
        ? entries.filter((e) => selectedIds.has(e.id))
        : entries;

    if (targetEntries.length === 0) {
      return NextResponse.json(
        { error: "Nessuna voce di costo disponibile per generare il documento" },
        { status: 400 }
      );
    }

    const mode =
      body?.mode === "fatture_in_cloud" ? "fatture_in_cloud" : "internal_pdf";

    const resolvedClientId =
      (typeof body?.clientId === "string" ? body.clientId.trim() : "") ||
      targetEntries.find((e) => e.clientId)?.clientId ||
      (typeof (project as any).client_id === "string" ? String((project as any).client_id) : "") ||
      "";
    const linkedClient = resolvedClientId
      ? await getWorkspaceClientById(auth.workspaceId, resolvedClientId)
      : null;

    const effectiveRecipientName =
      (typeof body?.recipientName === "string" && body.recipientName.trim()) ||
      linkedClient?.name ||
      undefined;
    const effectiveRecipientVat =
      (typeof body?.recipientVat === "string" && body.recipientVat.trim()) ||
      linkedClient?.vatNumber ||
      linkedClient?.taxCode ||
      undefined;
    const effectiveRecipientAddress =
      (typeof body?.recipientAddress === "string" && body.recipientAddress.trim()) ||
      formatClientFullAddress(linkedClient) ||
      undefined;

    const supabase = getSupabaseAdmin();
    const { data: ws } = await supabase
      .from("workspaces")
      .select("name")
      .eq("id", auth.workspaceId)
      .maybeSingle();

    if (mode === "fatture_in_cloud") {
      let connectionId =
        typeof body?.connectionId === "string" ? body.connectionId.trim() : "";

      if (!connectionId) {
        const { data: firstConn } = await supabase
          .from("node_connections")
          .select("id")
          .eq("workspace_id", auth.workspaceId)
          .eq("provider", "fatture_in_cloud")
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        connectionId = firstConn?.id || "";
      }

      if (!connectionId) {
        return NextResponse.json(
          {
            error:
              "Nessuna connessione Fatture in Cloud attiva in questo workspace. Collegala in Impostazioni > Nodes.",
          },
          { status: 400 }
        );
      }

      const material = await loadConnectionMaterial(auth.workspaceId, connectionId);
      if (!material) {
        return NextResponse.json(
          { error: "Connessione Fatture in Cloud non trovata" },
          { status: 404 }
        );
      }

      const result = await fattureInCloudPlugin.executeAction(
        "create_delivery_note_draft",
        {
          projectId: project.id,
          recipientName: effectiveRecipientName || "",
          recipientVat: effectiveRecipientVat || "",
          documentType: body?.documentType === "invoice" ? "invoice" : "delivery_note",
          notes: body?.notes || "",
        },
        {
          workspaceId: auth.workspaceId,
          accountId: auth.accountId,
          nodeId: "direct-export",
          triggerProvider: "chrono",
          triggerEvent: "cost.ddt_exported",
          payload: {},
          stepOutputs: {},
          connection: material,
        }
      );

      if (!result.ok) {
        return NextResponse.json(
          { error: result.error || "Esportazione verso Fatture in Cloud non riuscita" },
          { status: 502 }
        );
      }

      runPostResponseTask(async () => {
        await Promise.all([
          recordActivityLog(auth, {
            action: "cost.exported_fatture_in_cloud",
            details: `Esportate ${targetEntries.length} voci in bozza su Fatture in Cloud (ID: ${result.output?.documentId || "-"})`,
            projectId: project.id,
            entityType: "project",
            entityId: project.id,
          }),
          dispatchChronoNodeEvent({
            workspaceId: auth.workspaceId,
            accountId: auth.accountId,
            event: "cost.ddt_exported",
            projectId: project.id,
            payload: {
              mode: "fatture_in_cloud",
              project: { id: project.id, identifier: project.identifier, name: project.name },
              ...(result.output || {}),
            },
          }),
        ]);
      });

      return NextResponse.json({
        success: true,
        mode: "fatture_in_cloud",
        ...result.output,
      });
    }

    const ddt = buildDdtDocumentPayload({
      workspaceName: ws?.name || "Chrono Workspace",
      project,
      entries: targetEntries,
      recipientName: effectiveRecipientName,
      recipientVat: effectiveRecipientVat,
      recipientAddress: effectiveRecipientAddress,
      transportReason: body?.transportReason,
      notes: body?.notes,
    });

    const html = renderDdtPrintableHtml(ddt);

    await supabase
      .from("cost_entries")
      .update({
        external_doc_provider: "ddt_internal",
        external_doc_id: ddt.documentNumber,
        sync_status: "synced",
        updated_at: new Date().toISOString(),
      })
      .in(
        "id",
        targetEntries.map((e) => e.id)
      )
      .eq("workspace_id", auth.workspaceId);

    runPostResponseTask(async () => {
      await Promise.all([
        recordActivityLog(auth, {
          action: "cost.ddt_generated",
          details: `Generato ${ddt.documentNumber} (${targetEntries.length} righe, totale ${ddt.totals.grossTotal.toFixed(2)} ${ddt.totals.currency})`,
          projectId: project.id,
          entityType: "project",
          entityId: project.id,
        }),
        dispatchChronoNodeEvent({
          workspaceId: auth.workspaceId,
          accountId: auth.accountId,
          event: "cost.ddt_exported",
          projectId: project.id,
          payload: {
            mode: "internal_pdf",
            documentNumber: ddt.documentNumber,
            totals: ddt.totals,
            project: { id: project.id, identifier: project.identifier, name: project.name },
          },
          idempotencyKey: `ddt:${ddt.documentNumber}`,
        }),
      ]);
    });

    return NextResponse.json({
      success: true,
      mode: "internal_pdf",
      ddt,
      html,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Errore durante esportazione DDT" },
      { status: 500 }
    );
  }
}
