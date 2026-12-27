import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { findProjectInWorkspace } from "@/lib/chronoApiService";
import { isMissingRelationError } from "@/lib/costService";
import { generateInboundToken } from "@/lib/nodes/crypto";
import { mapNodeWorkflowRow } from "@/lib/nodes/engine";
import { getNodePlugin } from "@/lib/nodes/registry";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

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

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("nodes")
      .select("*")
      .eq("workspace_id", auth.workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({
          success: true,
          workspaceId: auth.workspaceId,
          missingTable: true,
          nodes: [],
        });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      nodes: (data || []).map(mapNodeWorkflowRow),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile caricare i Nodes" },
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

    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const triggerProvider =
      typeof body?.triggerProvider === "string" ? body.triggerProvider.trim() : "";
    const triggerEvent = typeof body?.triggerEvent === "string" ? body.triggerEvent.trim() : "";
    const steps = Array.isArray(body?.steps) ? body.steps : [];

    if (!name || !triggerProvider || !triggerEvent || steps.length === 0) {
      return NextResponse.json(
        { error: "Nome, trigger e almeno uno step di azione sono obbligatori" },
        { status: 400 }
      );
    }

    const plugin = getNodePlugin(triggerProvider);
    const triggerDef = plugin?.triggers.find((t) => t.id === triggerEvent);
    if (!plugin || !triggerDef) {
      return NextResponse.json(
        { error: "Trigger plugin o evento non valido" },
        { status: 400 }
      );
    }

    let resolvedProjectId: string | null = null;
    if (typeof body?.projectId === "string" && body.projectId.trim()) {
      const proj = await findProjectInWorkspace(auth.workspaceId, body.projectId.trim());
      if (!proj) {
        return NextResponse.json({ error: "Progetto associato non trovato" }, { status: 404 });
      }
      resolvedProjectId = proj.id;
    }

    let rawInboundToken: string | null = null;
    let inboundTokenHash: string | null = null;
    if (triggerDef.inboundWebhook) {
      const generated = generateInboundToken();
      rawInboundToken = generated.rawToken;
      inboundTokenHash = generated.tokenHash;
    }

    const id = `node-${Date.now()}-${randomBytes(2).toString("hex")}`;
    const now = new Date().toISOString();
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("nodes")
      .insert({
        id,
        workspace_id: auth.workspaceId,
        project_id: resolvedProjectId,
        name: name.slice(0, 100),
        description:
          typeof body?.description === "string" ? body.description.trim() || null : null,
        enabled: body?.enabled !== false,
        trigger_provider: triggerProvider,
        trigger_event: triggerEvent,
        trigger_connection_id:
          typeof body?.triggerConnectionId === "string" && body.triggerConnectionId.trim()
            ? body.triggerConnectionId.trim()
            : null,
        trigger_config:
          body?.triggerConfig && typeof body.triggerConfig === "object" ? body.triggerConfig : {},
        inbound_token_hash: inboundTokenHash,
        steps,
        created_by: auth.accountId,
        created_at: now,
        updated_at: now,
      })
      .select()
      .single();

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json(
          {
            error:
              "Tabella nodes non presente su Supabase. Applica la migrazione 20261226000000_nodes_and_costs.sql.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        success: true,
        node: mapNodeWorkflowRow(data),
        inboundToken: rawInboundToken,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile creare il Node" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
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

    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) return NextResponse.json({ error: "Missing node id" }, { status: 400 });

    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (typeof body?.enabled === "boolean") updates.enabled = body.enabled;
    if (typeof body?.name === "string" && body.name.trim()) {
      updates.name = body.name.trim().slice(0, 100);
    }
    if (body?.description !== undefined) {
      updates.description =
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim().slice(0, 300)
          : null;
    }
    if (typeof body?.triggerProvider === "string" && body.triggerProvider.trim()) {
      const tp = body.triggerProvider.trim();
      const plugin = (await import("@/lib/nodes/registry")).getNodePlugin(tp);
      if (!plugin) {
        return NextResponse.json({ error: "Provider trigger non valido" }, { status: 400 });
      }
      updates.trigger_provider = plugin.id;
    }
    if (typeof body?.triggerEvent === "string" && body.triggerEvent.trim()) {
      updates.trigger_event = body.triggerEvent.trim().slice(0, 120);
    }
    if (body?.triggerConnectionId !== undefined) {
      updates.trigger_connection_id =
        typeof body.triggerConnectionId === "string" && body.triggerConnectionId.trim()
          ? body.triggerConnectionId.trim()
          : null;
    }
    if (body?.triggerConfig && typeof body.triggerConfig === "object") {
      updates.trigger_config = body.triggerConfig;
    }
    if (Array.isArray(body?.steps)) {
      if (body.steps.length === 0) {
        return NextResponse.json({ error: "Aggiungi almeno uno step di azione." }, { status: 400 });
      }
      updates.steps = body.steps;
    }
    if (body?.projectId !== undefined) {
      if (!body.projectId) {
        updates.project_id = null;
      } else {
        const proj = await findProjectInWorkspace(auth.workspaceId, String(body.projectId));
        if (!proj) return NextResponse.json({ error: "Progetto non trovato" }, { status: 404 });
        updates.project_id = proj.id;
      }
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("nodes")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .select()
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Node non trovato" }, { status: 404 });

    return NextResponse.json({ success: true, node: mapNodeWorkflowRow(data) });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Aggiornamento fallito" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id")?.trim();
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!id) return NextResponse.json({ error: "Missing node id" }, { status: 400 });

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("nodes")
      .delete()
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Eliminazione fallita" }, { status: 500 });
  }
}
