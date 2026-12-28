import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  createGoogleOAuthStart,
  GoogleOAuthError,
  isGoogleOAuthServiceId,
} from "@/lib/nodes/googleOAuth";

function resolveAppOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (proto && host && /^[a-z]+$/i.test(proto) && !host.includes("/")) {
    return `${proto}://${host}`;
  }
  return req.nextUrl.origin;
}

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
    if (auth.role !== "owner" && auth.role !== "admin") {
      return NextResponse.json(
        { error: "Servono permessi owner o admin del workspace per collegare Google." },
        { status: 403 }
      );
    }

    const serviceRaw = typeof body.service === "string" ? body.service.trim() : "";
    if (!isGoogleOAuthServiceId(serviceRaw)) {
      return NextResponse.json(
        { error: "Servizio Google non supportato (atteso google_drive, google_sheets o gmail)." },
        { status: 400 }
      );
    }

    const { authorizeUrl, expiresAt } = await createGoogleOAuthStart({
      workspaceId: auth.workspaceId,
      accountId: auth.accountId,
      service: serviceRaw,
      appOrigin: resolveAppOrigin(req),
      connectionId: typeof body.connectionId === "string" ? body.connectionId : null,
      identityId: typeof body.identityId === "string" ? body.identityId : null,
      redirectAfter: typeof body.redirectAfter === "string" ? body.redirectAfter : null,
      forceConsent: body.forceConsent === true,
    });

    return NextResponse.json({
      success: true,
      authorizeUrl,
      expiresAt,
    });
  } catch (err: unknown) {
    if (err instanceof GoogleOAuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    const msg = err instanceof Error ? err.message : "Errore avvio OAuth Google";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.redirect(new URL("/login?next=/settings/nodes", req.url));
    }
    if (auth.role !== "owner" && auth.role !== "admin") {
      return NextResponse.json({ error: "Permessi insufficienti" }, { status: 403 });
    }

    const serviceRaw = req.nextUrl.searchParams.get("service")?.trim() || "";
    if (!isGoogleOAuthServiceId(serviceRaw)) {
      return NextResponse.json({ error: "Servizio Google non valido" }, { status: 400 });
    }

    const { authorizeUrl } = await createGoogleOAuthStart({
      workspaceId: auth.workspaceId,
      accountId: auth.accountId,
      service: serviceRaw,
      appOrigin: resolveAppOrigin(req),
      connectionId: req.nextUrl.searchParams.get("connectionId"),
      identityId: req.nextUrl.searchParams.get("identityId"),
      redirectAfter: req.nextUrl.searchParams.get("redirectAfter"),
      forceConsent: req.nextUrl.searchParams.get("forceConsent") === "1",
    });

    return NextResponse.redirect(authorizeUrl);
  } catch (err: unknown) {
    if (err instanceof GoogleOAuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    const msg = err instanceof Error ? err.message : "Errore avvio OAuth Google";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
