import dotenv from "dotenv";
import path from "path";
import { migrateWorkspaceSupabaseAssetsToR2 } from "../src/lib/assetMigration";
import { getS3StorageConfig } from "../src/lib/s3Storage";
import { getSupabaseAdmin } from "../src/lib/supabaseStorage";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });
dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const includePublicMedia = args.has("--include-public");

  const s3Cfg = getS3StorageConfig();
  console.log("[Asset Migration] R2/S3 config:", {
    configured: s3Cfg.configured,
    provider: s3Cfg.provider,
    bucket: s3Cfg.bucket,
    jurisdiction: s3Cfg.jurisdiction,
    endpoint: s3Cfg.endpoint,
  });

  if (!s3Cfg.configured && !dryRun) {
    console.error(
      "Missing R2/S3 credentials in .env.local. Re-run with --dry-run to inspect or fill R2_* variables first."
    );
    process.exit(1);
  }

  const supabase = getSupabaseAdmin();
  const { data: workspaces, error } = await supabase
    .from("workspaces")
    .select("id, name, slug");

  if (error || !workspaces) {
    console.error("Failed to list workspaces:", error?.message || "Unknown error");
    process.exit(1);
  }

  for (const ws of workspaces) {
    const { data: ownerMember } = await supabase
      .from("workspace_members")
      .select("account_id, role, accounts(email)")
      .eq("workspace_id", ws.id)
      .in("role", ["owner", "admin"])
      .limit(1)
      .maybeSingle();

    const acc = ownerMember?.accounts
      ? Array.isArray(ownerMember.accounts)
        ? ownerMember.accounts[0]
        : ownerMember.accounts
      : null;

    const report = await migrateWorkspaceSupabaseAssetsToR2({
      auth: {
        authType: "api_key",
        accountId: String(ownerMember?.account_id || "system"),
        workspaceId: String(ws.id),
        role: String(ownerMember?.role || "owner"),
        email: String((acc as { email?: string } | null)?.email || "system@chrono.local"),
        scopes: ["read", "write", "upload"],
      },
      dryRun,
      includePublicMedia,
    });

    console.log(`[Workspace ${ws.name} (${ws.id})]`, JSON.stringify(report, null, 2));
  }
}

void main().catch((err) => {
  console.error("[Asset Migration] Fatal error:", err);
  process.exit(1);
});
