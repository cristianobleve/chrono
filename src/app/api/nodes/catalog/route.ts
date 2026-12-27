import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { hasDedicatedNodesEncryptionKey } from "@/lib/nodes/crypto";
import { listNodeCatalog } from "@/lib/nodes/registry";

export async function GET(req: NextRequest) {
  const auth = await authenticateApiRequest(req, {
    requiredScope: "read",
    allowCookieSession: true,
  });

  return NextResponse.json(
    {
      success: true,
      dedicatedEncryptionKeyConfigured: auth ? hasDedicatedNodesEncryptionKey() : false,
      plugins: listNodeCatalog(),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    }
  );
}
