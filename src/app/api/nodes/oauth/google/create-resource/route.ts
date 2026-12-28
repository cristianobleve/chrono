import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  googleAuthorizedFetch,
  GoogleOAuthError,
} from "@/lib/nodes/googleOAuth";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

interface CreatedDriveFileJson {
  id?: string;
  name?: string;
  webViewLink?: string;
}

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

    const resourceType =
      body.kind === "spreadsheet" ? "spreadsheet" : "folder";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const parentFolderId =
      typeof body.parentFolderId === "string" ? body.parentFolderId.trim() : "";
    if (!name) {
      return NextResponse.json(
        { error: "Inserisci un nome valido." },
        { status: 400 }
      );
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
          error: "Collega prima un account Google OAuth.",
          code: "IDENTITY_NOT_FOUND",
        },
        { status: 400 }
      );
    }

    if (resourceType === "spreadsheet") {
      const res = await googleAuthorizedFetch({
        workspaceId: auth.workspaceId,
        identityId,
        requiredScopes: [
          "https://www.googleapis.com/auth/spreadsheets",
          "https://www.googleapis.com/auth/drive.file",
        ],
        url: "https://sheets.googleapis.com/v4/spreadsheets?fields=spreadsheetId,properties.title,sheets(properties(sheetId,title,index))",
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ properties: { title: name.slice(0, 120) } }),
        },
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `Errore creazione foglio Google (HTTP ${res.status}): ${res.text.slice(0, 180)}` },
          { status: 502 }
        );
      }
      const created = (res.data || {}) as {
        spreadsheetId?: string;
        properties?: { title?: string };
        sheets?: Array<{ properties?: { sheetId?: number; title?: string; index?: number } }>;
      };
      return NextResponse.json({
        success: true,
        kind: "spreadsheet",
        id: String(created.spreadsheetId || ""),
        name: String(created.properties?.title || name),
        sheets: (created.sheets || []).map((s) => ({
          sheetId: Number(s.properties?.sheetId ?? 0),
          title: String(s.properties?.title || "Foglio1"),
          index: Number(s.properties?.index ?? 0),
        })),
      });
    }

    const res = await googleAuthorizedFetch({
      workspaceId: auth.workspaceId,
      identityId,
      requiredScopes: ["https://www.googleapis.com/auth/drive.file"],
      url: "https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink",
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.slice(0, 120),
          mimeType: "application/vnd.google-apps.folder",
          ...(parentFolderId ? { parents: [parentFolderId] } : {}),
        }),
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Errore creazione cartella Drive (HTTP ${res.status}): ${res.text.slice(0, 180)}` },
        { status: 502 }
      );
    }

    const created = (res.data || {}) as CreatedDriveFileJson;
    return NextResponse.json({
      success: true,
      kind: "folder",
      id: String(created.id || ""),
      name: String(created.name || name),
      webViewLink: created.webViewLink || null,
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
    const msg = err instanceof Error ? err.message : "Errore creazione risorsa Google";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
