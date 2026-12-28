import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  disconnectProviderOAuth,
  isProviderOAuthSupported,
} from "@/lib/nodes/providerOAuth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;
    const providerClean = (provider || "").trim();
    if (!isProviderOAuthSupported(providerClean)) {
      return NextResponse.json(
        { error: `Provider OAuth '${providerClean}' non supportato.` },
        { status: 400 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (auth.role !== "owner" && auth.role !== "admin") {
      return NextResponse.json(
        { error: "Servono permessi owner o admin del workspace per scollegare account OAuth." },
        { status: 403 }
      );
    }

    const result = await disconnectProviderOAuth({
      workspaceId: auth.workspaceId,
      provider: providerClean,
      connectionId: typeof body.connectionId === "string" ? body.connectionId : null,
      identityId: typeof body.identityId === "string" ? body.identityId : null,
      revokeRemote: body.revokeRemote !== false,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Errore disconnessione OAuth";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
