import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { dispatchChronoNodeEvent } from "@/lib/nodes/engine";

const EVENT_ALIASES: Record<string, string> = {
  "chrono.project_updated": "project.update_posted",
  "chrono.issue_upserted": "issue.created",
  "chrono.issue_updated": "issue.updated",
  "chrono.issue_completed": "issue.completed",
  "chrono.milestone_completed": "milestone.completed",
  "chrono.attachment_uploaded": "attachment.uploaded",
  "chrono.project_asset_uploaded": "project_asset.uploaded",
  "chrono.project_asset_signed": "project_asset.signed",
};

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const rawEvent =
      typeof body?.eventType === "string"
        ? body.eventType.trim()
        : typeof body?.event === "string"
          ? body.event.trim()
          : "";
    if (!rawEvent) {
      return NextResponse.json({ error: "eventType is required" }, { status: 400 });
    }

    const event = EVENT_ALIASES[rawEvent] || rawEvent;
    const projectId =
      typeof body?.projectId === "string" && body.projectId.trim()
        ? body.projectId.trim()
        : null;
    const payload =
      body?.payload && typeof body.payload === "object" && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : {};
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : undefined;

    await dispatchChronoNodeEvent({
      workspaceId: auth.workspaceId,
      accountId: auth.accountId,
      event,
      projectId,
      payload,
      idempotencyKey,
    });

    return NextResponse.json({
      success: true,
      dispatched: event,
      workspaceId: auth.workspaceId,
      projectId,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to dispatch node event";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
