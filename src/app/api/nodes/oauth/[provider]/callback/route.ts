import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { validateSafeRedirectPath } from "@/lib/nodes/googleOAuth";
import {
  getProviderOAuthSpec,
  handleProviderOAuthCallback,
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

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderPopupOrRedirectHtml(params: {
  ok: boolean;
  appOrigin: string;
  redirectUrl: string;
  payload: Record<string, unknown>;
  title: string;
  detail: string;
}): NextResponse {
  const serializedPayload = JSON.stringify({
    type: "chrono:provider-oauth-result",
    ...params.payload,
  }).replace(/</g, "\\u003c");
  const serializedOrigin = JSON.stringify(params.appOrigin);
  const serializedRedirect = JSON.stringify(params.redirectUrl);
  const safeTitle = escapeHtml(params.title);
  const safeDetail = escapeHtml(params.detail);
  const safeHref = escapeHtml(params.redirectUrl);

  const html = `<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: #090a0d;
      color: #f1f3f5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #121317;
      border: 1px solid #262932;
      border-radius: 16px;
      padding: 24px;
    }
    .status {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 8px;
      background: #17191f;
      border: 1px solid #262932;
      font-size: 12px;
      color: ${params.ok ? "#86efac" : "#fca5a5"};
      margin-bottom: 12px;
    }
    h1 { margin: 0 0 8px; font-size: 18px; font-weight: 600; }
    p { margin: 0 0 16px; color: #9ea4b0; font-size: 13px; line-height: 1.5; }
    a {
      display: inline-block;
      padding: 8px 14px;
      border-radius: 8px;
      background: #f1f3f5;
      color: #090a0d;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="status">${params.ok ? "Collegato" : "Operazione interrotta"}</div>
    <h1>${safeTitle}</h1>
    <p>${safeDetail}</p>
    <a href="${safeHref}">Torna a Chrono</a>
  </main>
  <script>
    (function () {
      var msg = ${serializedPayload};
      var origin = ${serializedOrigin};
      var fallbackUrl = ${serializedRedirect};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(msg, origin);
          setTimeout(function () {
            try { window.close(); } catch (_) {}
          }, 350);
          return;
        }
      } catch (_) {}
      setTimeout(function () {
        window.location.replace(fallbackUrl);
      }, 650);
    })();
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: params.ok ? 200 : 400,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const providerClean = (provider || "").trim();
  const appOrigin = resolveAppOrigin(req);

  if (!isProviderOAuthSupported(providerClean)) {
    const desc = `Provider OAuth '${providerClean}' non supportato.`;
    return renderPopupOrRedirectHtml({
      ok: false,
      appOrigin,
      redirectUrl: `${appOrigin}/settings/nodes?oauth_error=${encodeURIComponent(desc)}`,
      payload: { ok: false, provider: providerClean, error: desc },
      title: "Provider OAuth non valido",
      detail: desc,
    });
  }

  const spec = getProviderOAuthSpec(providerClean);
  const oauthErr = req.nextUrl.searchParams.get("error")?.trim();
  const rawState = req.nextUrl.searchParams.get("state")?.trim() || "";
  const code = req.nextUrl.searchParams.get("code")?.trim() || "";

  if (oauthErr) {
    const desc =
      req.nextUrl.searchParams.get("error_description")?.trim() ||
      (oauthErr === "access_denied"
        ? "Autorizzazione negata dall'utente."
        : `Errore ${spec.label} OAuth: ${oauthErr}`);
    return renderPopupOrRedirectHtml({
      ok: false,
      appOrigin,
      redirectUrl: `${appOrigin}/settings/nodes?oauth_error=${encodeURIComponent(desc)}`,
      payload: { ok: false, provider: providerClean, error: desc },
      title: `Collegamento ${spec.label} annullato`,
      detail: desc,
    });
  }

  if (!rawState || !code) {
    const desc = `Parametri code o state mancanti nel callback ${spec.label}.`;
    return renderPopupOrRedirectHtml({
      ok: false,
      appOrigin,
      redirectUrl: `${appOrigin}/settings/nodes?oauth_error=${encodeURIComponent(desc)}`,
      payload: { ok: false, provider: providerClean, error: desc },
      title: `Callback ${spec.label} non valido`,
      detail: desc,
    });
  }

  try {
    const auth = await authenticateApiRequest(req, { allowCookieSession: true });
    const result = await handleProviderOAuthCallback({
      provider: providerClean,
      rawState,
      code,
      currentAccountId: auth?.accountId || null,
      appOrigin,
    });

    const targetPath = validateSafeRedirectPath(result.redirectAfter);
    const sep = targetPath.includes("?") ? "&" : "?";
    const redirectUrl = `${appOrigin}${targetPath}${sep}oauth_status=connected&service=${encodeURIComponent(
      result.provider
    )}&connectionId=${encodeURIComponent(result.connectionId)}`;

    return renderPopupOrRedirectHtml({
      ok: true,
      appOrigin,
      redirectUrl,
      payload: {
        ok: true,
        workspaceId: result.workspaceId,
        provider: result.provider,
        connectionId: result.connectionId,
        identityId: result.identityId,
        email: result.email,
        grantedScopes: result.grantedScopes,
      },
      title: `Account ${spec.label} collegato (${result.email})`,
      detail: "Autorizzazione salvata in modo sicuro. Questa finestra si chiuderà automaticamente.",
    });
  } catch (err: unknown) {
    const msg =
      err instanceof ProviderOAuthError || err instanceof Error
        ? err.message
        : `Errore imprevisto durante il salvataggio OAuth ${spec.label}.`;
    return renderPopupOrRedirectHtml({
      ok: false,
      appOrigin,
      redirectUrl: `${appOrigin}/settings/nodes?oauth_error=${encodeURIComponent(msg)}`,
      payload: { ok: false, provider: providerClean, error: msg },
      title: `Errore collegamento ${spec.label}`,
      detail: msg,
    });
  }
}
