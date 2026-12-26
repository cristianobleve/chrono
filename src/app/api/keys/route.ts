import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest, generateApiKey } from "@/lib/apiAuth";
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
      .from("api_keys")
      .select("id, workspace_id, account_id, name, key_prefix, scopes, last_used_at, revoked_at, expires_at, created_at")
      .eq("workspace_id", auth.workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      workspaceId: auth.workspaceId,
      keys: data || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list API keys" }, { status: 500 });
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
      return NextResponse.json({ error: "Workspace admin or owner role required" }, { status: 403 });
    }

    const name = typeof body?.name === "string" && body.name.trim()
      ? body.name.trim().slice(0, 80)
      : "Antigravity Agent";
    const scopes = Array.isArray(body?.scopes) && body.scopes.length > 0
      ? body.scopes.filter((s: unknown) => s === "read" || s === "write" || s === "upload")
      : ["read", "write", "upload"];

    const { rawKey, keyPrefix, keyHash } = generateApiKey();
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("api_keys")
      .insert({
        workspace_id: auth.workspaceId,
        account_id: auth.accountId,
        name,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        scopes,
      })
      .select("id, workspace_id, account_id, name, key_prefix, scopes, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        key: data,
        rawKey,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to create API key" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const keyId = req.nextUrl.searchParams.get("id");
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });

    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!keyId) {
      return NextResponse.json({ error: "Missing key id" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", keyId)
      .eq("workspace_id", auth.workspaceId)
      .select("id, revoked_at")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "API key not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, revoked: data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to revoke API key" }, { status: 500 });
  }
}
