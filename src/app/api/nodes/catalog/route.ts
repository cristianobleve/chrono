import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { listNodeCatalog } from "@/lib/nodes/registry";

export async function GET(req: NextRequest) {
  const auth = await authenticateApiRequest(req, {
    requiredScope: "read",
    allowCookieSession: true,
  });
  if (!auth) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  return NextResponse.json({
    success: true,
    plugins: listNodeCatalog(),
  });
}
