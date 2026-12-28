import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  googleAuthorizedFetch,
  GoogleOAuthError,
} from "@/lib/nodes/googleOAuth";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

interface SheetsMetadataApiResponse {
  properties?: { title?: string };
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
      index?: number;
    };
  }>;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const spreadsheetId =
      typeof body.spreadsheetId === "string" ? body.spreadsheetId.trim() : "";
    if (!spreadsheetId || !/^[a-zA-Z0-9_-]{8,128}$/.test(spreadsheetId)) {
      return NextResponse.json({ error: "Spreadsheet ID non valido." }, { status: 400 });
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
          error: "Connessione Google OAuth non trovata per leggere i tab del foglio.",
          code: "IDENTITY_NOT_FOUND",
        },
        { status: 400 }
      );
    }

    const res = await googleAuthorizedFetch({
      workspaceId: auth.workspaceId,
      identityId,
      requiredScopes: ["https://www.googleapis.com/auth/spreadsheets"],
      url: `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}?fields=properties.title,sheets(properties(sheetId,title,index))`,
      init: { method: "GET" },
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: `Impossibile leggere i tab del foglio (HTTP ${res.status}): ${res.text.slice(0, 180)}`,
        },
        { status: res.status === 403 || res.status === 404 ? res.status : 502 }
      );
    }

    const meta = (res.data || {}) as SheetsMetadataApiResponse;
    const sheets = (meta.sheets || [])
      .map((s) => ({
        sheetId: Number(s.properties?.sheetId ?? 0),
        title: String(s.properties?.title || "Foglio1"),
        index: Number(s.properties?.index ?? 0),
      }))
      .sort((a, b) => a.index - b.index);

    return NextResponse.json({
      success: true,
      spreadsheetId,
      title: String(meta.properties?.title || spreadsheetId),
      sheets,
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
    const msg = err instanceof Error ? err.message : "Errore lettura metadati Google Sheets";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
