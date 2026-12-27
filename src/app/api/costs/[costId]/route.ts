import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { mapCostEntryRow } from "@/lib/costService";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

type RouteContext = { params: Promise<{ costId: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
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

    const { costId } = await context.params;
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };

    if (typeof body?.description === "string" && body.description.trim()) {
      updates.description = body.description.trim();
    }
    if (body?.entryType !== undefined) updates.entry_type = body.entryType;
    if (body?.quantity !== undefined) updates.quantity = Number(body.quantity);
    if (body?.unit !== undefined) updates.unit = String(body.unit).trim() || "pz";
    if (body?.unitPrice !== undefined) updates.unit_price = Number(body.unitPrice);
    if (body?.vatRate !== undefined) updates.vat_rate = Number(body.vatRate);
    if (body?.counterpartyName !== undefined) updates.counterparty_name = body.counterpartyName;
    if (body?.counterpartyVat !== undefined) updates.counterparty_vat = body.counterpartyVat;
    if (body?.clientId !== undefined) updates.client_id = body.clientId || null;
    if (body?.documentRef !== undefined) updates.document_ref = body.documentRef;
    if (body?.entryDate !== undefined) updates.entry_date = body.entryDate;

    const supabase = getSupabaseAdmin();
    let { data, error } = await supabase
      .from("cost_entries")
      .update(updates)
      .eq("id", decodeURIComponent(costId))
      .eq("workspace_id", auth.workspaceId)
      .select()
      .maybeSingle();

    if (
      error &&
      updates.client_id !== undefined &&
      String(error.message || "").includes("client_id")
    ) {
      const { client_id: _omitted, ...fallbackUpdates } = updates;
      const retry = await supabase
        .from("cost_entries")
        .update(fallbackUpdates)
        .eq("id", decodeURIComponent(costId))
        .eq("workspace_id", auth.workspaceId)
        .select()
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Voce di costo non trovata" }, { status: 404 });

    return NextResponse.json({ success: true, entry: mapCostEntryRow(data) });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile aggiornare la voce" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { costId } = await context.params;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("cost_entries")
      .delete()
      .eq("id", decodeURIComponent(costId))
      .eq("workspace_id", auth.workspaceId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile eliminare la voce" },
      { status: 500 }
    );
  }
}
