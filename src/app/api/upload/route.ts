import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { MediaRequestError, parseMediaUploadRequest } from "@/lib/mediaRequestParser";
import { uploadOptimizedMedia } from "@/lib/supabaseStorage";

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "upload",
      allowCookieSession: true,
    });

    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = await parseMediaUploadRequest(req);
    const stored = await uploadOptimizedMedia({
      buffer: parsed.buffer,
      mimeType: parsed.mimeType,
      filename: parsed.filename,
      workspaceId: auth.workspaceId,
      kind: parsed.kind,
      format: parsed.format,
    });

    return NextResponse.json(stored);
  } catch (error: any) {
    const status = error instanceof MediaRequestError ? error.status : 500;
    console.error("[API Upload] error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process upload" },
      { status }
    );
  }
}
