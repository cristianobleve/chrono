import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  loadClientEnrichmentSecrets,
  saveClientEnrichmentSecrets,
} from "@/lib/clientService";

function isAdminRole(role?: string | null) {
  return role === "owner" || role === "admin";
}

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

    const { hints } = await loadClientEnrichmentSecrets(auth.workspaceId);
    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      hints,
      canEdit: isAdminRole(auth.role),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile leggere le chiavi enrichment" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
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
    if (!isAdminRole(auth.role)) {
      return NextResponse.json(
        { error: "Permessi owner/admin richiesti per modificare le chiavi API" },
        { status: 403 }
      );
    }

    const hints = await saveClientEnrichmentSecrets(auth.workspaceId, auth.accountId, {
      openapiApiKey:
        typeof body?.openapiApiKey === "string" ? body.openapiApiKey : undefined,
      brandfetchClientId:
        typeof body?.brandfetchClientId === "string" ? body.brandfetchClientId : undefined,
      logoDevPublicKey:
        typeof body?.logoDevPublicKey === "string" ? body.logoDevPublicKey : undefined,
    });

    return NextResponse.json({
      success: true,
      hints,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile salvare le chiavi enrichment" },
      { status: 500 }
    );
  }
}
