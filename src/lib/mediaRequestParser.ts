import { trStatic } from "@/i18n/translator";
import { type MediaKind, type MediaTargetFormat } from "./mediaOptimizer";
import { decodeDataUrlOrBase64, fetchRemoteImageBuffer } from "./supabaseStorage";

export interface ParsedMediaUpload {
  buffer: Buffer;
  mimeType: string;
  filename: string;
  kind: MediaKind;
  format: MediaTargetFormat;
  projectId: string | null;
  attachAs: "cover" | "icon" | null;
}

export class MediaRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function parseMediaKind(value: unknown): MediaKind {
  if (value === "cover" || value === "icon" || value === "avatar" || value === "attachment") {
    return value;
  }
  return "attachment";
}

function parseTargetFormat(value: unknown): MediaTargetFormat {
  return value === "avif" ? "avif" : "webp";
}

export async function parseMediaUploadRequest(req: Request): Promise<ParsedMediaUpload> {
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      throw new MediaRequestError("Missing file in form-data", 400);
    }
    if (file.size > 50 * 1024 * 1024) {
      throw new MediaRequestError("File exceeds the 50 MB limit", 413);
    }
    const allowedPrefixes = ["image/", "video/", "audio/"];
    const allowedExact = new Set([
      "application/pdf",
      "text/plain",
      "text/csv",
      "application/json",
    ]);
    const fileMime = (file.type || "").split(";")[0].trim().toLowerCase();
    const isAllowed =
      allowedPrefixes.some((p) => fileMime.startsWith(p)) || allowedExact.has(fileMime);
    if (!isAllowed) {
      throw new MediaRequestError(
        trStatic(
          "Unsupported format: upload images, PDF, video (MP4/WebM), audio, or CSV/JSON",
          "Formato non supportato: carica immagini, PDF, video (MP4/WebM), audio o CSV/JSON"
        ),
        415
      );
    }

    const rawProject = formData.get("projectId");
    const rawAttach = formData.get("attachAs");

    return {
      buffer: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
      filename: file.name || "asset",
      kind: parseMediaKind(formData.get("kind")),
      format: parseTargetFormat(formData.get("format")),
      projectId: typeof rawProject === "string" && rawProject.trim() ? rawProject.trim() : null,
      attachAs: rawAttach === "cover" || rawAttach === "icon" ? rawAttach : null,
    };
  }

  if (contentType.includes("application/json")) {
    const body = await req.json();
    const kind = parseMediaKind(body?.kind);
    const format = parseTargetFormat(body?.format);
    const filename =
      typeof body?.filename === "string" && body.filename.trim() ? body.filename.trim() : "asset";
    const projectId =
      typeof body?.projectId === "string" && body.projectId.trim() ? body.projectId.trim() : null;
    const attachAs =
      body?.attachAs === "cover" || body?.attachAs === "icon" ? body.attachAs : null;

    if (typeof body?.svg === "string" && body.svg.trim()) {
      return {
        buffer: Buffer.from(body.svg, "utf8"),
        mimeType: "image/svg+xml",
        filename,
        kind,
        format,
        projectId,
        attachAs,
      };
    }

    if (typeof body?.dataUrl === "string" && body.dataUrl.trim()) {
      const decoded = decodeDataUrlOrBase64(body.dataUrl.trim());
      return {
        buffer: decoded.buffer,
        mimeType: decoded.mimeType,
        filename,
        kind,
        format,
        projectId,
        attachAs,
      };
    }

    if (typeof body?.base64 === "string" && body.base64.trim()) {
      const decoded = decodeDataUrlOrBase64(
        body.base64.trim(),
        typeof body?.mimeType === "string" ? body.mimeType : "image/png"
      );
      return {
        buffer: decoded.buffer,
        mimeType: decoded.mimeType,
        filename,
        kind,
        format,
        projectId,
        attachAs,
      };
    }

    if (typeof body?.url === "string" && body.url.trim()) {
      const remote = await fetchRemoteImageBuffer(body.url.trim());
      return {
        buffer: remote.buffer,
        mimeType: remote.mimeType,
        filename,
        kind,
        format,
        projectId,
        attachAs,
      };
    }

    throw new MediaRequestError(
      "Provide a multipart file or JSON url, dataUrl, base64, or svg payload",
      400
    );
  }

  throw new MediaRequestError("Unsupported Content-Type", 415);
}
