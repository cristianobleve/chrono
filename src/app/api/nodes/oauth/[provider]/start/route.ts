import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  createProviderOAuthStart,
  isProviderOAuthSupported,
  ProviderOAuthError,
} from "@/lib/nodes/providerOAuth";

function resolveAppOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (proto && host && /^[a-z]+$/i.test(proto) && !host.includes("/")) {
    return `${proto}://${host}`;
  }
  return req.nextUrl.origin;
}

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
        { error: "Servono permessi owner o admin del workspace per collegare integrazioni OAuth." },
        { status: 403 }
      );
    }

    const { authorizeUrl, expiresAt } = await createProviderOAuthStart({
      workspaceId: auth.workspaceId,
      accountId: auth.accountId,
      provider: providerClean,
      appOrigin: resolveAppOrigin(req),
      connectionId: typeof body.connectionId === "string" ? body.connectionId : null,
      redirectAfter: typeof body.redirectAfter === "string" ? body.redirectAfter : null,
    });

    return NextResponse.json({
      success: true,
      authorizeUrl,
      expiresAt,
    });
  } catch (err: unknown) {
    if (err instanceof ProviderOAuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    const msg = err instanceof Error ? err.message : "Errore avvio OAuth";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
