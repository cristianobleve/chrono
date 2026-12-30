import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { migrateWorkspaceSupabaseAssetsToR2 } from "@/lib/assetMigration";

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

    if (auth.role !== "owner" && auth.role !== "admin") {
      return NextResponse.json(
        { error: "Only workspace owners or admins can run asset migration" },
        { status: 403 }
      );
    }

    const report = await migrateWorkspaceSupabaseAssetsToR2({
      auth,
      dryRun: Boolean(body.dryRun),
      includePublicMedia: Boolean(body.includePublicMedia),
    });

    return NextResponse.json({ success: true, report });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Asset migration failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
