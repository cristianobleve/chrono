import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { ensureRuntimeConfigLoaded } from "@/lib/runtimeConfig";
import {
  getGooglePickerPublicConfig,
  getValidGoogleAccessToken,
  GoogleOAuthError,
} from "@/lib/nodes/googleOAuth";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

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

    let identityId = typeof body.identityId === "string" ? body.identityId.trim() : "";
    const connectionId =
      typeof body.connectionId === "string" ? body.connectionId.trim() : "";

    if (!identityId && connectionId) {
      const supabase = getSupabaseAdmin();
      const { data: connRow } = await supabase
        .from("node_connections")
        .select("oauth_identity_id")
        .eq("id", connectionId)
        .eq("workspace_id", auth.workspaceId)
        .maybeSingle();
      if (typeof connRow?.oauth_identity_id === "string" && connRow.oauth_identity_id) {
        identityId = connRow.oauth_identity_id;
      }
    }

    if (!identityId) {
      return NextResponse.json(
        {
          error: "Collega prima un account Google OAuth per aprire il selettore risorse.",
          code: "IDENTITY_NOT_FOUND",
        },
        { status: 400 }
      );
    }

    const tokenData = await getValidGoogleAccessToken({
      workspaceId: auth.workspaceId,
      identityId,
      requiredScopes: ["https://www.googleapis.com/auth/drive.file"],
      appOrigin: req.nextUrl.origin,
    });

    await ensureRuntimeConfigLoaded();
    const pickerPublic = getGooglePickerPublicConfig();

    return NextResponse.json({
      success: true,
      accessToken: tokenData.accessToken,
      expiresAt: tokenData.expiresAt,
      email: tokenData.email,
      identityId: tokenData.identityId,
      apiKey: pickerPublic.apiKey,
      appId: pickerPublic.appId,
    });
  } catch (err: unknown) {
    if (err instanceof GoogleOAuthError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          missingScopes: err.missingScopes,
        },
        { status: err.statusCode }
      );
    }
    const msg = err instanceof Error ? err.message : "Errore emissione token Picker";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
