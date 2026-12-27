import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { isMissingRelationError } from "@/lib/costService";
import { buildCredentialHint, decryptSecrets, encryptSecrets } from "@/lib/nodes/crypto";
import { mapNodeConnectionRow } from "@/lib/nodes/engine";
import {
  normalizeRejectUnauthorized,
  normalizeSmtpEncryption,
  normalizeSmtpPort,
  sanitizeHeaderText,
  sendSmtpTestEmail,
  type SmtpTransportParams,
  verifySmtpConnection,
} from "@/lib/smtpTransport";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

function isAdminRole(role?: string | null) {
  return role === "owner" || role === "admin";
}

function buildPublicSmtpView(row: Record<string, any> | null) {
  const cfg = (row?.config && typeof row.config === "object" ? row.config : {}) as Record<
    string,
    unknown
  >;
  const rawPort = Number(cfg.smtpPort || 587);
  const encryption = normalizeSmtpEncryption(cfg.encryption, rawPort);
  return {
    configured: Boolean(row && cfg.smtpHost),
    connectionId: row ? String(row.id) : null,
    name: row ? String(row.name || "Server SMTP Workspace") : "Server SMTP Workspace",
    status: row ? String(row.status || "active") : "inactive",
    hasCredentials: Boolean(row?.has_credentials),
    credentialHint: row?.credential_hint ? String(row.credential_hint) : null,
    lastTestedAt: row?.last_tested_at ? String(row.last_tested_at) : null,
    lastError: row?.last_error ? String(row.last_error) : null,
    config: {
      smtpHost: sanitizeHeaderText(cfg.smtpHost, 253),
      smtpPort: normalizeSmtpPort(rawPort, encryption),
      encryption,
      fromEmail: sanitizeHeaderText(cfg.fromEmail, 180),
      fromName: sanitizeHeaderText(cfg.fromName, 100),
      rejectUnauthorized: normalizeRejectUnauthorized(cfg.rejectUnauthorized),
    },
  };
}

async function loadExistingSmtpConnection(workspaceId: string): Promise<{
  conn: Record<string, any> | null;
  secrets: Record<string, string>;
  error: any;
}> {
  const supabase = getSupabaseAdmin();
  const { data: conn, error } = await supabase
    .from("node_connections")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("provider", "smtp")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return { conn: null, secrets: {}, error };
  if (!conn) return { conn: null, secrets: {}, error: null };

  const { data: secRow } = await supabase
    .from("node_connection_secrets")
    .select("credentials_encrypted")
    .eq("connection_id", conn.id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  const secrets: Record<string, string> = secRow?.credentials_encrypted
    ? decryptSecrets(secRow.credentials_encrypted)
    : {};
  return { conn, secrets, error: null };
}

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

    const { conn, error } = await loadExistingSmtpConnection(auth.workspaceId);
    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({
          success: true,
          workspaceId: auth.workspaceId,
          missingTable: true,
          encryptionKeyConfigured: Boolean(process.env.NODES_ENCRYPTION_KEY?.trim()),
          envFallbackConfigured: Boolean(process.env.SMTP_PASS),
          smtp: buildPublicSmtpView(null),
        });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      workspaceId: auth.workspaceId,
      encryptionKeyConfigured: Boolean(process.env.NODES_ENCRYPTION_KEY?.trim()),
      envFallbackConfigured: Boolean(process.env.SMTP_PASS),
      smtp: buildPublicSmtpView(conn),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Errore lettura configurazione SMTP" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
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
    if (!isAdminRole(auth.role)) {
      return NextResponse.json(
        { error: "Solo owner o admin possono modificare il server SMTP del workspace." },
        { status: 403 }
      );
    }

    const cfgInput = body?.config && typeof body.config === "object" ? body.config : {};
    const credInput =
      body?.credentials && typeof body.credentials === "object" ? body.credentials : {};

    const smtpHost = sanitizeHeaderText(cfgInput.smtpHost, 253);
    const encryption = normalizeSmtpEncryption(cfgInput.encryption, Number(cfgInput.smtpPort));
    const smtpPort = normalizeSmtpPort(cfgInput.smtpPort, encryption);
    const fromEmail = sanitizeHeaderText(cfgInput.fromEmail, 180);
    const fromName = sanitizeHeaderText(cfgInput.fromName, 100);
    const rejectUnauthorized = normalizeRejectUnauthorized(cfgInput.rejectUnauthorized);

    if (!smtpHost || /\s/.test(smtpHost)) {
      return NextResponse.json({ error: "Host SMTP non valido o mancante." }, { status: 400 });
    }
    if (!fromEmail || !fromEmail.includes("@")) {
      return NextResponse.json({ error: "Indirizzo email mittente non valido." }, { status: 400 });
    }

    const { conn: existing, secrets: existingSecrets, error: lookupErr } =
      await loadExistingSmtpConnection(auth.workspaceId);

    if (lookupErr) {
      if (isMissingRelationError(lookupErr)) {
        return NextResponse.json(
          { error: "Tabelle Nodes non presenti su Supabase. Applica la migrazione SQL." },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: lookupErr.message }, { status: 500 });
    }

    const mergedSecrets: Record<string, string> = {};
    const nextUser = sanitizeHeaderText(credInput.smtpUser || "", 200);
    const nextPass = typeof credInput.smtpPass === "string" ? credInput.smtpPass : "";

    if (nextUser) mergedSecrets.smtpUser = nextUser;
    else if (existingSecrets.smtpUser) mergedSecrets.smtpUser = existingSecrets.smtpUser;

    if (nextPass.trim()) mergedSecrets.smtpPass = nextPass;
    else if (existingSecrets.smtpPass) mergedSecrets.smtpPass = existingSecrets.smtpPass;

    if (!mergedSecrets.smtpPass && !mergedSecrets.smtpUser) {
      return NextResponse.json(
        { error: "Inserisci username o password SMTP per il primo salvataggio." },
        { status: 400 }
      );
    }

    const cleanConfig = {
      smtpHost,
      smtpPort,
      encryption,
      fromEmail,
      fromName,
      rejectUnauthorized,
    };

    const hasCredentials = Object.keys(mergedSecrets).length > 0;
    const credentialHint = hasCredentials ? buildCredentialHint(mergedSecrets) : null;
    const now = new Date().toISOString();
    const supabase = getSupabaseAdmin();
    const connectionId = existing?.id || `nconn-smtp-${Date.now()}-${randomBytes(2).toString("hex")}`;

    if (existing) {
      const { error: updErr } = await supabase
        .from("node_connections")
        .update({
          name: "Server SMTP Workspace",
          status: "active",
          auth_type: "api_key",
          config: cleanConfig,
          has_credentials: hasCredentials,
          credential_hint: credentialHint,
          updated_at: now,
        })
        .eq("id", connectionId)
        .eq("workspace_id", auth.workspaceId);

      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });
    } else {
      const { error: insErr } = await supabase.from("node_connections").insert({
        id: connectionId,
        workspace_id: auth.workspaceId,
        provider: "smtp",
        name: "Server SMTP Workspace",
        status: "active",
        auth_type: "api_key",
        config: cleanConfig,
        has_credentials: hasCredentials,
        credential_hint: credentialHint,
        created_by: auth.accountId,
        created_at: now,
        updated_at: now,
      });

      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    if (hasCredentials) {
      const encrypted = encryptSecrets(mergedSecrets);
      const { error: secErr } = await supabase.from("node_connection_secrets").upsert({
        connection_id: connectionId,
        workspace_id: auth.workspaceId,
        credentials_encrypted: encrypted,
        updated_at: now,
      });
      if (secErr) return NextResponse.json({ error: secErr.message }, { status: 500 });
    }

    const { data: saved } = await supabase
      .from("node_connections")
      .select("*")
      .eq("id", connectionId)
      .single();

    return NextResponse.json({
      success: true,
      smtp: buildPublicSmtpView(saved),
      connection: saved ? mapNodeConnectionRow(saved) : null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Errore salvataggio configurazione SMTP" },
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
    if (!isAdminRole(auth.role)) {
      return NextResponse.json(
        { error: "Solo owner o admin possono verificare il server SMTP." },
        { status: 403 }
      );
    }

    const { conn: existing, secrets: existingSecrets } = await loadExistingSmtpConnection(
      auth.workspaceId
    );
    const cfgInput = body?.config && typeof body.config === "object" ? body.config : {};
    const credInput =
      body?.credentials && typeof body.credentials === "object" ? body.credentials : {};

    const encryption = normalizeSmtpEncryption(
      cfgInput.encryption ?? existing?.config?.encryption,
      Number(cfgInput.smtpPort ?? existing?.config?.smtpPort)
    );
    const port = normalizeSmtpPort(
      cfgInput.smtpPort ?? existing?.config?.smtpPort,
      encryption
    );
    const params: SmtpTransportParams = {
      host: sanitizeHeaderText(cfgInput.smtpHost ?? existing?.config?.smtpHost ?? "", 253),
      port,
      encryption,
      user: sanitizeHeaderText(credInput.smtpUser || existingSecrets.smtpUser || "", 200),
      pass:
        typeof credInput.smtpPass === "string" && credInput.smtpPass.trim()
          ? credInput.smtpPass
          : existingSecrets.smtpPass || "",
      fromEmail: sanitizeHeaderText(
        cfgInput.fromEmail ?? existing?.config?.fromEmail ?? "",
        180
      ),
      fromName: sanitizeHeaderText(cfgInput.fromName ?? existing?.config?.fromName ?? "", 100),
      rejectUnauthorized: normalizeRejectUnauthorized(
        cfgInput.rejectUnauthorized ?? existing?.config?.rejectUnauthorized
      ),
    };

    const action = body?.action === "send_test" ? "send_test" : "test";
    const result =
      action === "send_test"
        ? await sendSmtpTestEmail(
            params,
            sanitizeHeaderText(body?.testRecipient || auth.email || "", 254)
          )
        : await verifySmtpConnection(params);

    if (existing) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from("node_connections")
        .update({
          last_tested_at: new Date().toISOString(),
          last_error: result.ok ? null : result.message,
          status: result.ok ? "active" : "error",
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .eq("workspace_id", auth.workspaceId);
    }

    return NextResponse.json({
      success: result.ok,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, message: err?.message || "Verifica SMTP fallita" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!isAdminRole(auth.role)) {
      return NextResponse.json(
        { error: "Solo owner o admin possono rimuovere il server SMTP." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("node_connections")
      .delete()
      .eq("workspace_id", auth.workspaceId)
      .eq("provider", "smtp");

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Eliminazione configurazione SMTP non riuscita" },
      { status: 500 }
    );
  }
}
