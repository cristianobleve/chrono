import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  createProjectUpdateRecord,
  findProjectInWorkspace,
  getProjectSnapshot,
  normalizeRepoUrl,
  recordActivityLog,
  upsertIssuesBatch,
  upsertMilestonesBatch,
  upsertProjectLinks,
  upsertProjectRecord,
} from "@/lib/chronoApiService";
import { dispatchChronoNodeEvent } from "@/lib/nodes/engine";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { projectId } = await context.params;
    const decodedRef = decodeURIComponent(projectId);
    const body = await req.json();

    let project = await findProjectInWorkspace(auth.workspaceId, decodedRef);

    if (!project) {
      if (!body?.project?.name) {
        return NextResponse.json({ error: "Project not found" }, { status: 404 });
      }
      const created = await upsertProjectRecord(auth, {
        ...body.project,
        externalRef: body.project.externalRef || decodedRef,
      });
      project = created.project;
    } else if (body?.project && typeof body.project === "object") {
      const updated = await upsertProjectRecord(auth, {
        id: project.id,
        name: body.project.name || project.name,
        summary: body.project.summary,
        description: body.project.description,
        status: body.project.status,
        priority: body.project.priority,
        startDate: body.project.startDate,
        targetDate: body.project.targetDate,
        category: body.project.category,
        icon: body.project.icon,
        iconBg: body.project.iconBg,
        iconColor: body.project.iconColor,
        coverUrl: body.project.coverUrl,
        coverGradient: body.project.coverGradient,
        repoUrl: normalizeRepoUrl(body.project.repoUrl),
        externalRef: body.project.externalRef,
      });
      project = updated.project;
    }

    const syncedMilestones = Array.isArray(body?.milestones)
      ? await upsertMilestonesBatch(project.id, body.milestones)
      : [];

    if (Array.isArray(body?.links) && body.links.length > 0) {
      await upsertProjectLinks(project.id, body.links, body.replaceLinks ? "replace" : "merge");
    }

    const syncedIssues = Array.isArray(body?.issues)
      ? await upsertIssuesBatch(auth, project.id, body.issues)
      : [];

    let createdUpdate: any = null;
    if (body?.update?.body && typeof body.update.body === "string" && body.update.body.trim()) {
      createdUpdate = await createProjectUpdateRecord(auth, project.id, {
        body: body.update.body,
        status: body.update.status,
        source: body.update.source || "agent",
        metadata: body.update.metadata,
      });
    }

    await recordActivityLog(auth, {
      action: "project.synced",
      details:
        body?.activityDetails ||
        `Synced ${syncedMilestones.length} milestones and ${syncedIssues.length} issues`,
      projectId: project.id,
      entityType: "project",
      entityId: project.id,
      source: body?.source || (auth.authType === "api_key" ? "agent" : "user"),
      metadata: {
        milestonesCount: syncedMilestones.length,
        issuesCount: syncedIssues.length,
        hasUpdate: Boolean(createdUpdate),
      },
    });

    if (createdUpdate) {
      void dispatchChronoNodeEvent({
        workspaceId: auth.workspaceId,
        accountId: auth.accountId,
        event: "project.update_posted",
        projectId: project.id,
        payload: {
          project: { id: project.id, identifier: project.identifier, name: project.name },
          update: createdUpdate,
        },
        idempotencyKey: `project.update:${createdUpdate.id}`,
      });
    }

    const snapshot = await getProjectSnapshot(auth.workspaceId, project.id, { compact: true });
    return NextResponse.json({
      success: true,
      synced: {
        milestones: syncedMilestones.length,
        issues: syncedIssues.length,
        updateId: createdUpdate?.id || null,
      },
      ...snapshot,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to sync project" }, { status: 500 });
  }
}
