import dotenv from "dotenv";
import path from "path";
import {
  createS3PresignedGetUrl,
  createS3PresignedPutUrl,
  deleteS3Object,
  getS3StorageConfig,
  headS3Object,
  putS3Object,
} from "../../src/lib/s3Storage";
import { getSupabaseAdmin } from "../../src/lib/supabaseStorage";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });
dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });

async function main() {
  const cfg = getS3StorageConfig();
  console.log("[R2 Test] Configuration:", {
    configured: cfg.configured,
    provider: cfg.provider,
    bucket: cfg.bucket,
    jurisdiction: cfg.jurisdiction,
    region: cfg.region,
    hasEndpoint: Boolean(cfg.endpoint),
  });

  const supabase = getSupabaseAdmin();
  const { error: tableError } = await supabase
    .from("project_assets")
    .select("id")
    .limit(1);

  if (tableError) {
    console.error("[R2 Test] Supabase project_assets check FAILED:", tableError.message);
    process.exit(1);
  }
  console.log("[R2 Test] Supabase project_assets table: OK");

  if (!cfg.configured) {
    console.error(
      "[R2 Test] R2/S3 credentials are missing or incomplete in .env.local."
    );
    process.exit(1);
  }

  const testKey = `__healthcheck/r2-smoke-${Date.now()}.txt`;
  const sample = Buffer.from("chrono-r2-smoke-test-ok", "utf8");

  try {
    const presignedPut = await createS3PresignedPutUrl({
      key: testKey,
      contentType: "text/plain",
      expiresInSec: 120,
    });

    const putRes = await fetch(presignedPut.url, {
      method: presignedPut.method,
      headers: presignedPut.headers,
      body: sample,
    });

    if (!putRes.ok) {
      const detail = await putRes.text().catch(() => "");
      throw new Error(`Presigned PUT failed (${putRes.status}): ${detail.slice(0, 240)}`);
    }
    console.log("[R2 Test] Presigned PUT:", putRes.status, "OK");

    const head = await headS3Object({ key: testKey });
    if (!head.exists || head.sizeBytes !== sample.byteLength) {
      throw new Error(
        `HEAD mismatch: exists=${head.exists}, sizeBytes=${head.sizeBytes}`
      );
    }
    console.log("[R2 Test] HEAD:", {
      exists: head.exists,
      sizeBytes: head.sizeBytes,
      contentType: head.contentType,
    });

    const presignedGet = await createS3PresignedGetUrl({
      key: testKey,
      expiresInSec: 120,
    });
    const getRes = await fetch(presignedGet.url);
    const downloaded = await getRes.text();
    if (!getRes.ok || downloaded !== "chrono-r2-smoke-test-ok") {
      throw new Error(`Presigned GET failed (${getRes.status})`);
    }
    console.log("[R2 Test] Presigned GET:", getRes.status, "OK");

    await putS3Object({
      key: testKey,
      body: sample,
      contentType: "text/plain",
    });
    console.log("[R2 Test] Server PUT: OK");
  } finally {
    await deleteS3Object({ key: testKey }).catch((err: unknown) => {
      console.warn("[R2 Test] Cleanup delete warning:", err);
    });
    const afterDelete = await headS3Object({ key: testKey }).catch(() => null);
    console.log("[R2 Test] Cleanup DELETE:", afterDelete && !afterDelete.exists ? "GONE (verified)" : "OK");
  }
}

main()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error("[R2 Test] FAILED:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
