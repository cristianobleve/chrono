import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { ensureRuntimeConfigLoaded } from "@/lib/runtimeConfig";
import { isMissingRelationError } from "@/lib/costService";
import { buildCredentialHint, decryptSecrets, encryptSecrets } from "@/lib/nodes/crypto";
import { mapNodeConnectionRow } from "@/lib/nodes/engine";
import {
  getGooglePickerPublicConfig,
  isGoogleOAuthConfigured,
  mapOAuthIdentityRow,
} from "@/lib/nodes/googleOAuth";
import {
  getConfiguredOAuthProvidersMap,
  mapProviderOAuthIdentityRow,
} from "@/lib/nodes/providerOAuth";
import { getNodePlugin } from "@/lib/nodes/registry";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";
import type { GoogleOAuthIdentitySummary } from "@/types";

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

    await ensureRuntimeConfigLoaded();
    const supabase = getSupabaseAdmin();
    const [{ data, error }, { data: idRows, error: idErr }] = await Promise.all([
      supabase
        .from("node_connections")
        .select("*")
        .eq("workspace_id", auth.workspaceId)
        .neq("provider", "_workspace_enrichment")
        .order("created_at", { ascending: false }),
      supabase
        .from("node_oauth_identities")
        .select(
          "id, workspace_id, provider_family, email, display_name, granted_scopes, provider_metadata, status, last_error, token_expires_at, updated_at"
        )
        .eq("workspace_id", auth.workspaceId)
        .neq("status", "revoked")
        .order("updated_at", { ascending: false }),
    ]);

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({
          success: true,
          workspaceId: auth.workspaceId,
          missingTable: true,
          connections: [],
          googleIdentities: [],
          oauthIdentities: [],
          googleOAuthConfigured: isGoogleOAuthConfigured(),
          oauthProvidersConfigured: getConfiguredOAuthProvidersMap(),
          googlePickerConfig: getGooglePickerPublicConfig(),
        });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const oauthIdentities: GoogleOAuthIdentitySummary[] =
      !idErr && Array.isArray(idRows)
        ? idRows.map((row) =>
            row.provider_family === "google"
              ? mapOAuthIdentityRow(row)
              : mapProviderOAuthIdentityRow(row)
          )
        : [];
    const googleIdentities = oauthIdentities.filter(
      (idRow) => (idRow.providerFamily || "google") === "google"
    );
    const identitiesById = new Map(oauthIdentities.map((idRow) => [idRow.id, idRow]));

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      connections: (data || []).map((row) => mapNodeConnectionRow(row, identitiesById)),
      googleIdentities,
      oauthIdentities,
      googleOAuthConfigured: isGoogleOAuthConfigured(),
      oauthProvidersConfigured: getConfiguredOAuthProvidersMap(),
      googlePickerConfig: getGooglePickerPublicConfig(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Impossibile caricare le connessioni";
    return NextResponse.json(
      { error: msg },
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

    const manualGoogleToken = cleanSecrets.accessToken || cleanSecrets.oauthAccessToken || "";
    if (
      manualGoogleToken &&
      (plugin.id === "google_drive" || plugin.id === "google_sheets" || plugin.id === "gmail")
    ) {
      return NextResponse.json(
        {
          error:
            "I token manuali Google (ya29... / AIza...) non sono più accettati nei nuovi setup. Usa il pulsante Collega account Google OAuth.",
        },
        { status: 400 }
      );
    }

    const requestedOAuthIdentityId =
      typeof body?.oauthIdentityId === "string" && body.oauthIdentityId.trim()
        ? body.oauthIdentityId.trim()
        : null;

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

    let linkedIdentityEmail: string | null = null;
    if (requestedOAuthIdentityId) {
      const { data: idCheck } = await supabase
        .from("node_oauth_identities")
        .select("id, email")
        .eq("id", requestedOAuthIdentityId)
        .eq("workspace_id", auth.workspaceId)
        .maybeSingle();
      if (!idCheck) {
        return NextResponse.json(
          { error: "Identita OAuth non trovata nel workspace." },
          { status: 404 }
        );
      }
      linkedIdentityEmail = String(idCheck.email || "");
    }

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

    const effectiveHasCredentials =
      hasCredentials || Boolean(clonedEncrypted) || Boolean(requestedOAuthIdentityId);
    const effectiveCredentialHint = linkedIdentityEmail
      ? linkedIdentityEmail
      : hasCredentials
        ? credentialHint
        : clonedHint;

    const effectiveAuthType = requestedOAuthIdentityId ? "oauth2" : plugin.authType;

    const { data: created, error: connErr } = await supabase
      .from("node_connections")
      .insert({
        id,
        workspace_id: auth.workspaceId,
        provider: plugin.id,
        name,
        status: "active",
        auth_type: effectiveAuthType,
        config,
        has_credentials: effectiveHasCredentials,
        credential_hint: effectiveCredentialHint,
        oauth_identity_id: requestedOAuthIdentityId,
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
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Errore durante salvataggio connessione";
    return NextResponse.json(
      { error: msg },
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

    if (typeof body?.oauthIdentityId === "string" && body.oauthIdentityId.trim()) {
      const oid = body.oauthIdentityId.trim();
      const { data: idCheck } = await supabase
        .from("node_oauth_identities")
        .select("id, email")
        .eq("id", oid)
        .eq("workspace_id", auth.workspaceId)
        .maybeSingle();
      if (!idCheck) {
        return NextResponse.json(
          { error: "Identita OAuth non trovata nel workspace." },
          { status: 404 }
        );
      }
      updates.oauth_identity_id = oid;
      updates.auth_type = "oauth2";
      updates.has_credentials = true;
      updates.credential_hint = String(idCheck.email || "OAuth");
      updates.status = "active";
      updates.last_error = null;
    } else if (body?.oauthIdentityId === null) {
      updates.oauth_identity_id = null;
    }

    if (rawSecrets) {
      const { data: existingTarget } = await supabase
        .from("node_connections")
        .select("provider")
        .eq("id", id)
        .eq("workspace_id", auth.workspaceId)
        .maybeSingle();
      const targetProvider = String(existingTarget?.provider || "");
      const isGoogleTarget =
        targetProvider === "google_drive" ||
        targetProvider === "google_sheets" ||
        targetProvider === "gmail";

      const cleanSecrets: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawSecrets)) {
        if (typeof v === "string" && v.trim()) cleanSecrets[k] = v.trim();
      }
      if (isGoogleTarget && (cleanSecrets.accessToken || cleanSecrets.oauthAccessToken)) {
        return NextResponse.json(
          {
            error:
              "L'aggiornamento manuale di token Google statici non è consentito. Usa Collega account Google OAuth.",
          },
          { status: 400 }
        );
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
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Aggiornamento fallito";
    return NextResponse.json({ error: msg }, { status: 500 });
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
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Eliminazione fallita";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
