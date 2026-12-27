import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { isMissingRelationError } from "@/lib/costService";
import { buildCredentialHint, decryptSecrets, encryptSecrets } from "@/lib/nodes/crypto";
import { mapNodeConnectionRow } from "@/lib/nodes/engine";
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
      .from("node_connections")
      .select("*")
      .eq("workspace_id", auth.workspaceId)
      .neq("provider", "_workspace_enrichment")
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({
          success: true,
          workspaceId: auth.workspaceId,
          missingTable: true,
          connections: [],
        });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      connections: (data || []).map(mapNodeConnectionRow),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Impossibile caricare le connessioni" },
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

    if (auth.role !== "owner" && auth.role !== "admin") {
      return NextResponse.json(
        { error: "Servono permessi owner o admin del workspace per collegare plugin" },
        { status: 403 }
      );
    }

    const provider = typeof body?.provider === "string" ? body.provider.trim() : "";
    const plugin = getNodePlugin(provider);
    if (!plugin) {
      return NextResponse.json({ error: "Provider plugin non valido" }, { status: 400 });
    }

    const name =
      typeof body?.name === "string" && body.name.trim()
        ? body.name.trim().slice(0, 80)
        : plugin.name;

    const rawSecrets =
      body?.credentials && typeof body.credentials === "object" ? body.credentials : {};
    const cleanSecrets: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawSecrets)) {
      if (typeof v === "string" && v.trim()) {
        cleanSecrets[k] = v.trim();
      }
    }

    const hasCredentials = Object.keys(cleanSecrets).length > 0;
    const credentialHint = hasCredentials ? buildCredentialHint(cleanSecrets) : null;
    const cloneFromConnectionId =
      typeof body?.cloneFromConnectionId === "string"
        ? body.cloneFromConnectionId.trim()
        : "";
    const config =
      body?.config && typeof body.config === "object"
        ? { ...(body.config as Record<string, unknown>) }
        : {};
    if (typeof config.identifier === "string") {
      config.identifier = config.identifier.trim();
    }

    const id = `nconn-${Date.now()}-${randomBytes(2).toString("hex")}`;
    const now = new Date().toISOString();
    const supabase = getSupabaseAdmin();

    let clonedEncrypted: string | null = null;
    let clonedHint: string | null = null;
    if (!hasCredentials && cloneFromConnectionId) {
      const [{ data: sourceConn }, { data: sourceSecret }] = await Promise.all([
        supabase
          .from("node_connections")
          .select("id, credential_hint, has_credentials")
          .eq("id", cloneFromConnectionId)
          .eq("workspace_id", auth.workspaceId)
          .eq("provider", plugin.id)
          .maybeSingle(),
        supabase
          .from("node_connection_secrets")
          .select("credentials_encrypted")
          .eq("connection_id", cloneFromConnectionId)
          .eq("workspace_id", auth.workspaceId)
          .maybeSingle(),
      ]);
      if (sourceConn && sourceSecret?.credentials_encrypted) {
        clonedEncrypted = String(sourceSecret.credentials_encrypted);
        clonedHint =
          typeof sourceConn.credential_hint === "string"
            ? sourceConn.credential_hint
            : null;
      }
    }

    const effectiveHasCredentials = hasCredentials || Boolean(clonedEncrypted);
    const effectiveCredentialHint = hasCredentials ? credentialHint : clonedHint;

    const { data: created, error: connErr } = await supabase
      .from("node_connections")
      .insert({
        id,
        workspace_id: auth.workspaceId,
        provider: plugin.id,
        name,
        status: "active",
        auth_type: plugin.authType,
        config,
        has_credentials: effectiveHasCredentials,
        credential_hint: effectiveCredentialHint,
        created_by: auth.accountId,
        created_at: now,
        updated_at: now,
      })
      .select()
      .single();

    if (connErr) {
      if (isMissingRelationError(connErr)) {
        return NextResponse.json(
          {
            error:
              "Tabella node_connections non presente su Supabase. Applica la migrazione 20261226000000_nodes_and_costs.sql.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: connErr.message }, { status: 500 });
    }

    const encryptedToStore = hasCredentials
      ? encryptSecrets(cleanSecrets)
      : clonedEncrypted;
    if (encryptedToStore) {
      const { error: secErr } = await supabase.from("node_connection_secrets").insert({
        connection_id: id,
        workspace_id: auth.workspaceId,
        credentials_encrypted: encryptedToStore,
        updated_at: now,
      });
      if (secErr) {
        await supabase.from("node_connections").delete().eq("id", id);
        return NextResponse.json({ error: secErr.message }, { status: 500 });
      }
    }

    return NextResponse.json(
      {
        success: true,
        connection: mapNodeConnectionRow(created),
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Errore durante salvataggio connessione" },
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
    if (!id) return NextResponse.json({ error: "Missing connection id" }, { status: 400 });

    const now = new Date().toISOString();
    const updates: Record<string, any> = { updated_at: now };
    if (typeof body?.name === "string" && body.name.trim()) updates.name = body.name.trim().slice(0, 80);
    if (body?.status === "active" || body?.status === "paused") updates.status = body.status;
    if (body?.config && typeof body.config === "object") updates.config = body.config;

    const supabase = getSupabaseAdmin();
    const rawSecrets =
      body?.credentials && typeof body.credentials === "object" ? body.credentials : null;

    if (rawSecrets) {
      const cleanSecrets: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawSecrets)) {
        if (typeof v === "string" && v.trim()) cleanSecrets[k] = v.trim();
      }
      if (Object.keys(cleanSecrets).length > 0) {
        const { data: existingSec } = await supabase
          .from("node_connection_secrets")
          .select("credentials_encrypted")
          .eq("connection_id", id)
          .eq("workspace_id", auth.workspaceId)
          .maybeSingle();

        const prevSecrets = existingSec?.credentials_encrypted
          ? decryptSecrets(existingSec.credentials_encrypted)
          : {};
        const mergedSecrets = { ...prevSecrets, ...cleanSecrets };

        updates.has_credentials = true;
        updates.credential_hint = buildCredentialHint(mergedSecrets);
        const encrypted = encryptSecrets(mergedSecrets);
        await supabase.from("node_connection_secrets").upsert({
          connection_id: id,
          workspace_id: auth.workspaceId,
          credentials_encrypted: encrypted,
          updated_at: now,
        });
      }
    }

    const { data, error } = await supabase
      .from("node_connections")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .select()
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Connessione non trovata" }, { status: 404 });

    return NextResponse.json({ success: true, connection: mapNodeConnectionRow(data) });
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
    if (!id) return NextResponse.json({ error: "Missing connection id" }, { status: 400 });

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("node_connections")
      .delete()
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Eliminazione fallita" }, { status: 500 });
  }
}
