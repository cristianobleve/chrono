import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
    });

    if (!auth) {
      return NextResponse.json({ error: "Invalid or missing API key" }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const [{ data: workspace }, { data: account }] = await Promise.all([
      supabase
        .from("workspaces")
        .select("id, name, slug, plan")
        .eq("id", auth.workspaceId)
        .maybeSingle(),
      supabase
        .from("accounts")
        .select("id, name, username, email")
        .eq("id", auth.accountId)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      ok: true,
      authType: auth.authType,
      scopes: auth.scopes,
      workspace,
      account,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Health check failed" }, { status: 500 });
  }
}
