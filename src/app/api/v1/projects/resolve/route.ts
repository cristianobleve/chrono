import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import {
  deriveExternalRefFromRepoOrPath,
  getProjectSnapshot,
  normalizeRepoUrl,
  recordActivityLog,
  resolveWorkspaceProjectMatch,
  upsertIssuesBatch,
  upsertMilestonesBatch,
  upsertProjectRecord,
} from "@/lib/chronoApiService";

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const repoUrl = normalizeRepoUrl(body?.repoUrl);
    const localPath = typeof body?.localPath === "string" ? body.localPath.trim() : null;
    const rawName = typeof body?.name === "string" ? body.name.trim() : "";
    const externalRef =
      (typeof body?.externalRef === "string" && body.externalRef.trim()) ||
      deriveExternalRefFromRepoOrPath(repoUrl, localPath, rawName);

    const existing = await resolveWorkspaceProjectMatch(auth.workspaceId, {
      projectId: body?.projectId,
      externalRef,
      repoUrl,
      slug: body?.slug,
      name: rawName || null,
    });

    if (existing) {
      // Backfill external_ref / repo_url if missing
      if ((externalRef && !existing.external_ref) || (repoUrl && !existing.repo_url)) {
        await upsertProjectRecord(auth, {
          id: existing.id,
          name: existing.name,
          externalRef: existing.external_ref || externalRef,
          repoUrl: existing.repo_url || repoUrl,
        });
      }

      const snapshot = await getProjectSnapshot(auth.workspaceId, existing.id, { compact: true });
      return NextResponse.json({
        success: true,
        created: false,
        ...snapshot,
      });
    }

    if (body?.createIfMissing === false) {
      return NextResponse.json({
        success: true,
        created: false,
        project: null,
      });
    }

    const fallbackName =
      rawName ||
      (localPath ? localPath.replace(/[/\\]+$/, "").split(/[/\\]/).pop() || "" : "") ||
      (repoUrl ? repoUrl.split("/").pop() || "" : "") ||
      "Untitled Project";

    const createdResult = await upsertProjectRecord(auth, {
      name: fallbackName,
      slug: body?.slug,
      externalRef,
      repoUrl,
      summary: body?.summary ?? null,
      description: body?.description ?? null,
      status: body?.status || "In Progress",
      priority: body?.priority || "medium",
      icon: body?.icon,
      iconBg: body?.iconBg,
      iconColor: body?.iconColor,
      coverUrl: body?.coverUrl,
      coverGradient: body?.coverGradient,
      links: Array.isArray(body?.links) ? body.links : undefined,
    });

    if (Array.isArray(body?.milestones) && body.milestones.length > 0) {
      await upsertMilestonesBatch(createdResult.project.id, body.milestones);
    }

    if (Array.isArray(body?.issues) && body.issues.length > 0) {
      await upsertIssuesBatch(auth, createdResult.project.id, body.issues);
    }

    await recordActivityLog(auth, {
      action: "project.auto_registered",
      details: `Auto-created project ${createdResult.project.name} from workspace (${externalRef || "local"})`,
      projectId: createdResult.project.id,
      entityType: "project",
      entityId: createdResult.project.id,
      metadata: { externalRef, repoUrl },
    });

    const snapshot = await getProjectSnapshot(auth.workspaceId, createdResult.project.id, {
      compact: true,
    });

    return NextResponse.json(
      {
        success: true,
        created: true,
        ...snapshot,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to resolve project" },
      { status: 500 }
    );
  }
}
