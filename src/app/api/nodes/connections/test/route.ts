import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { loadConnectionMaterial } from "@/lib/nodes/engine";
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

    if (connectionId) {
      const material = await loadConnectionMaterial(auth.workspaceId, connectionId);
      if (!material) {
        return NextResponse.json({ error: "Connessione non trovata" }, { status: 404 });
      }
      providerId = material.provider;
      config = material.config;
      credentials = material.credentials;
    } else {
      if (body?.credentials && typeof body.credentials === "object") {
        for (const [k, v] of Object.entries(body.credentials)) {
          if (typeof v === "string" && v.trim()) credentials[k] = v.trim();
        }
      }
      if (typeof body?.existingConnectionId === "string" && body.existingConnectionId.trim()) {
        const material = await loadConnectionMaterial(
          auth.workspaceId,
          body.existingConnectionId.trim()
        );
        if (material) {
          credentials = { ...material.credentials, ...credentials };
        }
      }
    }

    const plugin = getNodePlugin(providerId);
    if (!plugin) {
      return NextResponse.json({ error: "Plugin non riconosciuto" }, { status: 400 });
    }

    const result = plugin.testConnection
      ? await plugin.testConnection({ config, credentials })
      : { ok: true, message: `${plugin.name} non richiede verifica remota.` };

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
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, message: err?.message || "Test connessione fallito" },
      { status: 500 }
    );
  }
}
