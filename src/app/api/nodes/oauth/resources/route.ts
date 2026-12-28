import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  discoverProviderResources,
  ProviderOAuthError,
} from "@/lib/nodes/providerOAuth";

export async function POST(req: NextRequest) {
  try {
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

    const provider = typeof body.provider === "string" ? body.provider.trim() : "";
    if (!provider) {
      return NextResponse.json({ error: "Provider mancante" }, { status: 400 });
    }

    const { resources, targetField } = await discoverProviderResources({
      workspaceId: auth.workspaceId,
      provider,
      identityId: typeof body.identityId === "string" ? body.identityId : null,
      connectionId: typeof body.connectionId === "string" ? body.connectionId : null,
      inlineToken: typeof body.inlineToken === "string" ? body.inlineToken : null,
      baseUrl: typeof body.baseUrl === "string" ? body.baseUrl : null,
    });

    return NextResponse.json({
      success: true,
      targetField,
      resources,
    });
  } catch (err: unknown) {
    if (err instanceof ProviderOAuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    const msg = err instanceof Error ? err.message : "Errore scoperta risorse provider";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
