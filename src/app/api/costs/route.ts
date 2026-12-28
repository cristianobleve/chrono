import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { findProjectSummaryInWorkspace, recordActivityLog } from "@/lib/chronoApiService";
import {
  createCostEntryRecord,
  isMissingRelationError,
  listCostEntries,
} from "@/lib/costService";
import { dispatchChronoNodeEvent } from "@/lib/nodes/engine";
import { runPostResponseTask } from "@/lib/serverBackground";

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const projectRef = req.nextUrl.searchParams.get("projectId")?.trim();
    const issueId = req.nextUrl.searchParams.get("issueId")?.trim();

    let resolvedProjectId: string | null = null;
    if (projectRef) {
      const project = await findProjectSummaryInWorkspace(auth.workspaceId, projectRef);
      if (!project) {
        return NextResponse.json({ error: "Progetto non trovato" }, { status: 404 });
      }
      resolvedProjectId = project.id;
    }

    const result = await listCostEntries({
      workspaceId: auth.workspaceId,
      projectId: resolvedProjectId,
      issueId: issueId || null,
    });

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile caricare le voci di costo" },
      { status: 500 }
    );
  }
}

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
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    if (!projectRef || !description) {
      return NextResponse.json(
        { error: "Progetto e descrizione voce sono obbligatori" },
        { status: 400 }
      );
    }

    const project = await findProjectSummaryInWorkspace(auth.workspaceId, projectRef);
    if (!project) {
      return NextResponse.json({ error: "Progetto non trovato" }, { status: 404 });
    }

    const idempotencyKey =
      req.headers.get("idempotency-key")?.trim() ||
      (typeof body?.clientRequestId === "string" ? body.clientRequestId.trim() : "") ||
      null;

    const entry = await createCostEntryRecord(auth, {
      projectId: project.id,
      issueId: typeof body?.issueId === "string" ? body.issueId.trim() || null : null,
      clientId: typeof body?.clientId === "string" ? body.clientId.trim() || null : null,
      idempotencyKey,
      entryType: body?.entryType,
      description,
      quantity: Number(body?.quantity ?? 1),
      unit: typeof body?.unit === "string" ? body.unit : "pz",
      unitPrice: Number(body?.unitPrice ?? 0),
      vatRate: Number(body?.vatRate ?? 22),
      currency: typeof body?.currency === "string" ? body.currency : "EUR",
      counterpartyName: body?.counterpartyName,
      counterpartyVat: body?.counterpartyVat,
      documentRef: body?.documentRef,
      attachmentUrl: body?.attachmentUrl,
      entryDate: body?.entryDate,
    });

    runPostResponseTask(async () => {
      await Promise.all([
        recordActivityLog(auth, {
          action: "cost.created",
          details: `${entry.description}: ${entry.quantity} ${entry.unit} x ${entry.unitPrice.toFixed(2)} ${entry.currency}`,
          projectId: project.id,
          issueId: entry.issueId,
          entityType: "cost",
          entityId: entry.id,
        }),
        dispatchChronoNodeEvent({
          workspaceId: auth.workspaceId,
          accountId: auth.accountId,
          event: "cost.created",
          projectId: project.id,
          payload: {
            cost: entry,
            project: { id: project.id, identifier: project.identifier, name: project.name },
          },
          idempotencyKey: `cost.created:${entry.id}`,
        }),
      ]);
    });

    return NextResponse.json({ success: true, entry }, { status: 201 });
  } catch (err: any) {
    if (isMissingRelationError(err)) {
      return NextResponse.json(
        {
          error:
            "Tabella cost_entries non presente su Supabase. Applica la migrazione 20261226000000_nodes_and_costs.sql.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: err?.message || "Impossibile registrare il costo" },
      { status: 500 }
    );
  }
}
