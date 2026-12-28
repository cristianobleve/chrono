import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { loadConnectionMaterial } from "@/lib/nodes/engine";
import { verifyGmailOAuthConnection } from "@/lib/nodes/plugins/gmailPlugin";
import { verifyGoogleOAuthConnection } from "@/lib/nodes/plugins/googleWorkspacePlugin";
import {
  getProviderOAuthSpec,
  getValidProviderAccessToken,
  isProviderOAuthSupported,
  resolveSupabaseServiceKeyFromOAuth,
} from "@/lib/nodes/providerOAuth";
import { getNodePlugin } from "@/lib/nodes/registry";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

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

    const connectionId =
      typeof body?.connectionId === "string" ? body.connectionId.trim() : "";

    let providerId = typeof body?.provider === "string" ? body.provider.trim() : "";
    let config: Record<string, string | number | boolean | null> =
      body?.config && typeof body.config === "object" ? body.config : {};
    let credentials: Record<string, string> = {};
    let oauthIdentityId: string | null = null;

    if (connectionId) {
      const material = await loadConnectionMaterial(auth.workspaceId, connectionId);
      if (!material) {
        return NextResponse.json({ error: "Connessione non trovata" }, { status: 404 });
      }
      providerId = material.provider;
      config = material.config;
      credentials = material.credentials;
      oauthIdentityId = material.oauthIdentityId || null;
    } else {
      if (body?.credentials && typeof body.credentials === "object") {
        for (const [k, v] of Object.entries(body.credentials)) {
          if (typeof v === "string" && v.trim()) credentials[k] = v.trim();
        }
      }
      if (typeof body?.oauthIdentityId === "string" && body.oauthIdentityId.trim()) {
        oauthIdentityId = body.oauthIdentityId.trim();
      }
      if (typeof body?.existingConnectionId === "string" && body.existingConnectionId.trim()) {
        const material = await loadConnectionMaterial(
          auth.workspaceId,
          body.existingConnectionId.trim()
        );
        if (material) {
          credentials = { ...material.credentials, ...credentials };
          oauthIdentityId = oauthIdentityId || material.oauthIdentityId || null;
        }
      }
    }

    const plugin = getNodePlugin(providerId);
    if (!plugin) {
      return NextResponse.json({ error: "Plugin non riconosciuto" }, { status: 400 });
    }

    if (oauthIdentityId && isProviderOAuthSupported(providerId)) {
      const spec = getProviderOAuthSpec(providerId);
      if (spec.credentialFieldKey && !credentials[spec.credentialFieldKey]) {
        const tok = await getValidProviderAccessToken({
          workspaceId: auth.workspaceId,
          identityId: oauthIdentityId,
          provider: providerId,
        });
        credentials[spec.credentialFieldKey] = tok.accessToken;
      } else if (providerId === "supabase" && !credentials.serviceKey) {
        const serviceKey = await resolveSupabaseServiceKeyFromOAuth({
          workspaceId: auth.workspaceId,
          identityId: oauthIdentityId,
          projectUrl: typeof config.projectUrl === "string" ? config.projectUrl : null,
          projectRef: typeof config.supabaseProjectRef === "string" ? config.supabaseProjectRef : null,
        });
        if (serviceKey) {
          credentials.serviceKey = serviceKey;
        }
      }
    }

    let result: { ok: boolean; message: string; details?: Record<string, unknown> };
    if (
      oauthIdentityId &&
      (providerId === "google_drive" || providerId === "google_sheets")
    ) {
      result = await verifyGoogleOAuthConnection({
        workspaceId: auth.workspaceId,
        identityId: oauthIdentityId,
        provider: providerId,
        config,
      });
    } else if (oauthIdentityId && providerId === "gmail") {
      result = await verifyGmailOAuthConnection({
        workspaceId: auth.workspaceId,
        identityId: oauthIdentityId,
      });
    } else {
      result = plugin.testConnection
        ? await plugin.testConnection({ config, credentials })
        : { ok: true, message: `${plugin.name} non richiede verifica remota.` };
    }

    if (connectionId) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from("node_connections")
        .update({
          last_tested_at: new Date().toISOString(),
          last_error: result.ok ? null : result.message,
          status: result.ok ? "active" : "error",
          updated_at: new Date().toISOString(),
        })
        .eq("id", connectionId)
        .eq("workspace_id", auth.workspaceId);
    }

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Test connessione fallito";
    return NextResponse.json(
      { ok: false, message: msg },
      { status: 500 }
    );
  }
}
