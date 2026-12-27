import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { getWorkspaceClientById, updateClientRecord } from "@/lib/clientService";
import { isMissingRelationError } from "@/lib/costService";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

type RouteContext = { params: Promise<{ clientId: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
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

    const { clientId } = await context.params;
    const client = await getWorkspaceClientById(auth.workspaceId, decodeURIComponent(clientId));
    if (!client) {
      return NextResponse.json({ error: "Cliente non trovato" }, { status: 404 });
    }

    return NextResponse.json({ success: true, client });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile caricare il cliente" },
      { status: 500 }
    );
  }
}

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

    const { clientId } = await context.params;
    const updated = await updateClientRecord(
      auth.workspaceId,
      decodeURIComponent(clientId),
      body
    );

    if (!updated) {
      return NextResponse.json({ error: "Cliente non trovato" }, { status: 404 });
    }

    return NextResponse.json({ success: true, client: updated });
  } catch (err: any) {
    if (isMissingRelationError(err)) {
      return NextResponse.json(
        {
          error:
            "Tabella clients non presente su Supabase. Applica la migrazione 20261227000000_clients_crm.sql.",
          missingTable: true,
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: err?.message || "Impossibile aggiornare la scheda cliente" },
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

    const { clientId } = await context.params;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("clients")
      .delete()
      .eq("id", decodeURIComponent(clientId))
      .eq("workspace_id", auth.workspaceId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile eliminare il cliente" },
      { status: 500 }
    );
  }
}
