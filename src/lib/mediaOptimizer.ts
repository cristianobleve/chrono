import sharp from "sharp";

export type MediaKind = "cover" | "icon" | "avatar" | "attachment";
export type MediaTargetFormat = "webp" | "avif";

export interface OptimizeMediaOptions {
  kind?: MediaKind;
  mimeType?: string;
  format?: MediaTargetFormat;
}

export interface OptimizedMediaResult {
  buffer: Buffer;
  contentType: string;
  extension: string;
  width: number | null;
  height: number | null;
  originalSize: number;
  optimizedSize: number;
  savingsPct: number;
}

interface MediaPreset {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  alphaQuality: number;
  effort: number;
  smartSubsample: boolean;
}

const MEDIA_PRESETS: Record<MediaKind, MediaPreset> = {
  cover: {
    maxWidth: 2560,
    maxHeight: 1440,
    quality: 93,
    alphaQuality: 100,
    effort: 5,
    smartSubsample: false,
  },
  icon: {
    maxWidth: 512,
    maxHeight: 512,
    quality: 90,
    alphaQuality: 100,
    effort: 5,
    smartSubsample: false,
  },
  avatar: {
    maxWidth: 512,
    maxHeight: 512,
    quality: 86,
    alphaQuality: 95,
    effort: 5,
    smartSubsample: false,
  },
  attachment: {
    maxWidth: 2048,
    maxHeight: 2048,
    quality: 85,
    alphaQuality: 92,
    effort: 4,
    smartSubsample: true,
  },
};

function isSvgPayload(buffer: Buffer, mimeType?: string): boolean {
  if (mimeType?.toLowerCase().includes("svg")) return true;
  const head = buffer.subarray(0, 512).toString("utf8").trimStart().toLowerCase();
  return head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"));
}

function sanitizeSvg(rawSvg: string): string {
  return rawSvg
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<foreignObject\b[^<]*(?:(?!<\/foreignObject>)<[^<]*)*<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function computeSavingsPct(originalSize: number, optimizedSize: number): number {
  if (originalSize <= 0) return 0;
  return Math.max(0, Math.round(((originalSize - optimizedSize) / originalSize) * 1000) / 10);
}

/**
 * Compresses and converts raster images to WebP/AVIF using sharp while preserving visual quality.
 * SVG assets are sanitized and kept as vector SVG unless AVIF/WebP conversion is explicitly forced.
 */
export async function optimizeMediaBuffer(
  inputBuffer: Buffer,
  options: OptimizeMediaOptions = {}
): Promise<OptimizedMediaResult> {
  const kind: MediaKind = options.kind || "attachment";
  const format: MediaTargetFormat = options.format || "webp";
  const originalSize = inputBuffer.length;

  if (isSvgPayload(inputBuffer, options.mimeType)) {
    const cleaned = Buffer.from(sanitizeSvg(inputBuffer.toString("utf8")), "utf8");
    let width: number | null = null;
    let height: number | null = null;
    try {
      const meta = await sharp(cleaned).metadata();
      width = meta.width ?? null;
      height = meta.height ?? null;
    } catch {
      // Metadata optional for SVG
    }

    return {
      buffer: cleaned,
      contentType: "image/svg+xml",
      extension: "svg",
      width,
      height,
      originalSize,
      optimizedSize: cleaned.length,
      savingsPct: computeSavingsPct(originalSize, cleaned.length),
    };
  }

  const preset = MEDIA_PRESETS[kind];
  const probe = sharp(inputBuffer, { animated: true, limitInputPixels: 40_000_000 });
  const meta = await probe.metadata();
  const isAnimated = Boolean(meta.pages && meta.pages > 1);

  const pipeline = sharp(inputBuffer, {
    animated: isAnimated,
    limitInputPixels: 40_000_000,
  })
    .rotate()
    .resize({
      width: preset.maxWidth,
      height: preset.maxHeight,
      fit: "inside",
      withoutEnlargement: true,
    });

  let outBuffer: Buffer;
  let contentType: string;
  let extension: string;

  if (format === "avif" && !isAnimated) {
    outBuffer = await pipeline
      .avif({
        quality: Math.max(60, preset.quality - 12),
        effort: 5,
      })
      .toBuffer();
    contentType = "image/avif";
    extension = "avif";
  } else {
    outBuffer = await pipeline
      .webp({
        quality: preset.quality,
        alphaQuality: preset.alphaQuality,
        effort: preset.effort,
        smartSubsample: preset.smartSubsample,
      })
      .toBuffer();
    contentType = "image/webp";
    extension = "webp";
  }

  // Keep the smaller file only when original already matches target dimensions and safe web format
  const alreadyMatchesFormat =
    (extension === "webp" && meta.format === "webp") ||
    (extension === "avif" && meta.format === "heif" && meta.compression === "av1");
  const withinBounds =
    Boolean(meta.width && meta.height) &&
    (meta.width ?? 0) <= preset.maxWidth &&
    (meta.height ?? 0) <= preset.maxHeight;

  if (alreadyMatchesFormat && withinBounds && outBuffer.length >= originalSize) {
    return {
      buffer: inputBuffer,
      contentType,
      extension,
      width: meta.width ?? null,
      height: meta.height ?? null,
      originalSize,
      optimizedSize: originalSize,
      savingsPct: 0,
    };
  }

  const outMeta = await sharp(outBuffer).metadata();

  return {
    buffer: outBuffer,
    contentType,
    extension,
    width: outMeta.width ?? null,
    height: outMeta.height ?? null,
    originalSize,
    optimizedSize: outBuffer.length,
    savingsPct: computeSavingsPct(originalSize, outBuffer.length),
  };
}
