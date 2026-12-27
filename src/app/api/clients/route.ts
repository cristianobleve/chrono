import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { createClientRecord, listWorkspaceClients } from "@/lib/clientService";
import { isMissingRelationError } from "@/lib/costService";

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

    const result = await listWorkspaceClients(auth.workspaceId);
    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile caricare la rubrica clienti" },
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

    const clientType = body?.clientType === "individual" ? "individual" : "company";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const firstName = typeof body?.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body?.lastName === "string" ? body.lastName.trim() : "";
    const resolvedName = name || [firstName, lastName].filter(Boolean).join(" ");

    if (!resolvedName) {
      return NextResponse.json(
        {
          error:
            clientType === "company"
              ? "La ragione sociale del cliente è obbligatoria"
              : "Nome e cognome del cliente sono obbligatori",
        },
        { status: 400 }
      );
    }

    const client = await createClientRecord(auth, {
      ...body,
      clientType,
      name: resolvedName,
      firstName,
      lastName,
    });

    return NextResponse.json({ success: true, client }, { status: 201 });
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
      { error: err?.message || "Impossibile creare la scheda cliente" },
      { status: 500 }
    );
  }
}
