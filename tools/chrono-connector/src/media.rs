use image::codecs::webp::WebPEncoder;
use image::imageops::FilterType;
use image::ImageFormat;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::Cursor;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MediaKind {
    Cover,
    Icon,
    Avatar,
    Attachment,
}

#[derive(Clone, Debug)]
pub struct MediaOptimizeOptions {
    pub cover_max_width: u32,
    pub cover_max_height: u32,
    pub icon_max_size: u32,
    pub max_upload_mb: u64,
    pub always_webp: bool,
    pub svg_sanitize: bool,
}

impl MediaKind {
    pub fn parse(raw: Option<&str>) -> Self {
        match raw.unwrap_or("attachment").trim().to_ascii_lowercase().as_str() {
            "cover" => Self::Cover,
            "icon" => Self::Icon,
            "avatar" => Self::Avatar,
            _ => Self::Attachment,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Cover => "cover",
            Self::Icon => "icon",
            Self::Avatar => "avatar",
            Self::Attachment => "attachment",
        }
    }

    pub fn max_dimensions(self, opts: &MediaOptimizeOptions) -> (u32, u32) {
        match self {
            Self::Cover => (opts.cover_max_width.max(640), opts.cover_max_height.max(320)),
            Self::Icon | Self::Avatar => (opts.icon_max_size.max(64), opts.icon_max_size.max(64)),
            Self::Attachment => (2048, 2048),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OptimizedMedia {
    pub bytes: Vec<u8>,
    pub content_type: String,
    pub extension: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub original_size: usize,
    pub optimized_size: usize,
    pub savings_pct: f64,
}

pub struct MultipartUpload {
    pub fields: HashMap<String, String>,
    pub file_bytes: Option<Vec<u8>>,
    pub filename: Option<String>,
    pub mime_type: Option<String>,
}

fn find_subslice(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    if needle.is_empty() || needle.len() > haystack.len() {
        return None;
    }
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn extract_attr(header: &str, attr_name: &str) -> Option<String> {
    let needle = format!("{}=\"", attr_name);
    let idx = header.find(&needle)?;
    let rest = &header[idx + needle.len()..];
    let end = rest.find('"')?;
    Some(rest[..end].to_string())
}

pub fn parse_multipart_form_data(content_type: &str, body: &[u8]) -> Result<MultipartUpload, String> {
    let boundary_raw = content_type
        .split(';')
        .find_map(|part| {
            let trimmed = part.trim();
            trimmed
                .strip_prefix("boundary=")
                .map(|b| b.trim().trim_matches('"').to_string())
        })
        .ok_or_else(|| "Missing multipart boundary".to_string())?;

    let delimiter = format!("--{}", boundary_raw).into_bytes();
    let mut pos = find_subslice(body, &delimiter).ok_or_else(|| "Boundary not found".to_string())?;
    pos += delimiter.len();

    let mut fields = HashMap::new();
    let mut file_bytes = None;
    let mut filename = None;
    let mut mime_type = None;

    while pos < body.len() {
        if body[pos..].starts_with(b"--") {
            break;
        }
        if body[pos..].starts_with(b"\r\n") {
            pos += 2;
        } else if body[pos..].starts_with(b"\n") {
            pos += 1;
        }

        let (header_end, sep_len) = if let Some(idx) = find_subslice(&body[pos..], b"\r\n\r\n") {
            (pos + idx, 4)
        } else if let Some(idx) = find_subslice(&body[pos..], b"\n\n") {
            (pos + idx, 2)
        } else {
            break;
        };

        let header_str = String::from_utf8_lossy(&body[pos..header_end]).to_string();
        let data_start = header_end + sep_len;
        let next_delim = find_subslice(&body[data_start..], &delimiter)
            .ok_or_else(|| "Unterminated multipart section".to_string())?;
        let mut data_end = data_start + next_delim;
        if data_end >= 2 && &body[data_end - 2..data_end] == b"\r\n" {
            data_end -= 2;
        } else if data_end >= 1 && body[data_end - 1] == b'\n' {
            data_end -= 1;
        }

        let part_bytes = &body[data_start..data_end];
        let field_name = header_str
            .lines()
            .find(|l| l.to_ascii_lowercase().starts_with("content-disposition:"))
            .and_then(|l| extract_attr(l, "name"))
            .unwrap_or_default();
        let part_filename = header_str
            .lines()
            .find(|l| l.to_ascii_lowercase().starts_with("content-disposition:"))
            .and_then(|l| extract_attr(l, "filename"));
        let part_mime = header_str
            .lines()
            .find(|l| l.to_ascii_lowercase().starts_with("content-type:"))
            .and_then(|l| l.split_once(':').map(|(_, v)| v.trim().to_string()));

        if part_filename.is_some() || field_name == "file" {
            file_bytes = Some(part_bytes.to_vec());
            if let Some(fname) = part_filename {
                if !fname.is_empty() {
                    filename = Some(fname);
                }
            }
            if part_mime.is_some() {
                mime_type = part_mime;
            }
        } else if !field_name.is_empty() {
            fields.insert(field_name, String::from_utf8_lossy(part_bytes).trim().to_string());
        }

        pos = data_start + next_delim + delimiter.len();
    }

    Ok(MultipartUpload {
        fields,
        file_bytes,
        filename,
        mime_type,
    })
}

pub fn decode_base64_data_url(input: &str) -> Result<(Vec<u8>, Option<String>), String> {
    let (mime, b64) = if let Some(rest) = input.strip_prefix("data:") {
        if let Some((meta, data)) = rest.split_once(";base64,") {
            (Some(meta.trim().to_string()), data.trim())
        } else {
            return Err("Unsupported data URL encoding".to_string());
        }
    } else {
        (None, input.trim())
    };

    let mut out = Vec::with_capacity((b64.len() * 3) / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;

    for b in b64.bytes() {
        if b == b'=' || b.is_ascii_whitespace() {
            continue;
        }
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => return Err("Invalid base64 payload".to_string()),
        };
        buf = (buf << 6) | (val as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xFF) as u8);
        }
    }

    Ok((out, mime))
}

fn is_svg_payload(bytes: &[u8], mime_type: Option<&str>) -> bool {
    if mime_type
        .map(|m| m.to_ascii_lowercase().contains("svg"))
        .unwrap_or(false)
    {
        return true;
    }
    let head = String::from_utf8_lossy(&bytes[..bytes.len().min(512)])
        .trim_start()
        .to_ascii_lowercase();
    head.starts_with("<svg") || (head.starts_with("<?xml") && head.contains("<svg"))
}

fn strip_tag_block(input: &str, open_tag: &str, close_tag: &str) -> String {
    let lower = input.to_ascii_lowercase();
    let mut result = String::with_capacity(input.len());
    let mut idx = 0;
    while idx < input.len() {
        if let Some(rel_start) = lower[idx..].find(open_tag) {
            let start = idx + rel_start;
            result.push_str(&input[idx..start]);
            if let Some(rel_end) = lower[start..].find(close_tag) {
                idx = start + rel_end + close_tag.len();
            } else {
                break;
            }
        } else {
            result.push_str(&input[idx..]);
            break;
        }
    }
    result
}

fn sanitize_svg(raw: &str) -> String {
    let no_script = strip_tag_block(raw, "<script", "</script>");
    let no_foreign = strip_tag_block(&no_script, "<foreignobject", "</foreignobject>");
    no_foreign
        .replace("javascript:", "")
        .replace("JAVASCRIPT:", "")
        .replace("onload=", "data-removed=")
        .replace("onerror=", "data-removed=")
        .replace("onclick=", "data-removed=")
}

fn compute_savings_pct(orig: usize, opt: usize) -> f64 {
    if orig == 0 || opt >= orig {
        return 0.0;
    }
    (((orig - opt) as f64 / orig as f64) * 1000.0).round() / 10.0
}

pub fn optimize_media_bytes(
    input: &[u8],
    mime_type: Option<&str>,
    kind: MediaKind,
    opts: &MediaOptimizeOptions,
) -> Result<OptimizedMedia, String> {
    optimize_media_bytes_with_format(input, mime_type, kind, opts, None)
}

pub fn optimize_media_bytes_with_format(
    input: &[u8],
    mime_type: Option<&str>,
    kind: MediaKind,
    opts: &MediaOptimizeOptions,
    format_override: Option<&str>,
) -> Result<OptimizedMedia, String> {
    if input.is_empty() {
        return Err("Empty media payload".to_string());
    }
    let max_bytes = (opts.max_upload_mb.max(1) as usize) * 1024 * 1024;
    if input.len() > max_bytes {
        return Err(format!("Media exceeds {} MB limit", opts.max_upload_mb.max(1)));
    }

    let original_size = input.len();
    if is_svg_payload(input, mime_type) {
        let raw = String::from_utf8_lossy(input);
        let cleaned = if opts.svg_sanitize {
            sanitize_svg(&raw).into_bytes()
        } else {
            input.to_vec()
        };
        let opt_size = cleaned.len();
        return Ok(OptimizedMedia {
            bytes: cleaned,
            content_type: "image/svg+xml".to_string(),
            extension: "svg".to_string(),
            width: None,
            height: None,
            original_size,
            optimized_size: opt_size,
            savings_pct: compute_savings_pct(original_size, opt_size),
        });
    }

    let mut img = image::load_from_memory(input)
        .map_err(|e| format!("Failed to decode raster image: {}", e))?;

    let (max_w, max_h) = kind.max_dimensions(opts);
    let was_resized = img.width() > max_w || img.height() > max_h;
    if was_resized {
        img = img.resize(max_w, max_h, FilterType::Lanczos3);
    }

    let width = img.width();
    let height = img.height();

    let normalized_format = format_override
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| matches!(s.as_str(), "webp" | "png" | "jpeg" | "jpg"));

    if normalized_format.is_none() && !opts.always_webp && !was_resized {
        if let Some(mt) = mime_type {
            let low = mt.to_ascii_lowercase();
            let ext = if low.contains("png") {
                Some(("image/png", "png"))
            } else if low.contains("jpeg") || low.contains("jpg") {
                Some(("image/jpeg", "jpg"))
            } else if low.contains("gif") {
                Some(("image/gif", "gif"))
            } else if low.contains("webp") {
                Some(("image/webp", "webp"))
            } else {
                None
            };
            if let Some((ct, extension)) = ext {
                return Ok(OptimizedMedia {
                    bytes: input.to_vec(),
                    content_type: ct.to_string(),
                    extension: extension.to_string(),
                    width: Some(width),
                    height: Some(height),
                    original_size,
                    optimized_size: original_size,
                    savings_pct: 0.0,
                });
            }
        }
    }

    if let Some(fmt) = normalized_format.as_deref() {
        if fmt == "png" {
            let mut png_out = Vec::new();
            img.write_to(&mut Cursor::new(&mut png_out), ImageFormat::Png)
                .map_err(|e| format!("PNG encoding failed: {}", e))?;
            let opt_size = png_out.len();
            return Ok(OptimizedMedia {
                bytes: png_out,
                content_type: "image/png".to_string(),
                extension: "png".to_string(),
                width: Some(width),
                height: Some(height),
                original_size,
                optimized_size: opt_size,
                savings_pct: compute_savings_pct(original_size, opt_size),
            });
        }
        if fmt == "jpeg" || fmt == "jpg" {
            let mut jpg_out = Vec::new();
            let rgb = img.to_rgb8();
            image::DynamicImage::ImageRgb8(rgb)
                .write_to(&mut Cursor::new(&mut jpg_out), ImageFormat::Jpeg)
                .map_err(|e| format!("JPEG encoding failed: {}", e))?;
            let opt_size = jpg_out.len();
            return Ok(OptimizedMedia {
                bytes: jpg_out,
                content_type: "image/jpeg".to_string(),
                extension: "jpg".to_string(),
                width: Some(width),
                height: Some(height),
                original_size,
                optimized_size: opt_size,
                savings_pct: compute_savings_pct(original_size, opt_size),
            });
        }
    }

    let rgba = img.to_rgba8();
    let mut webp_out = Vec::new();
    let encoder = WebPEncoder::new_lossless(&mut webp_out);
    encoder
        .encode(
            rgba.as_raw(),
            width,
            height,
            image::ExtendedColorType::Rgba8,
        )
        .map_err(|e| format!("WebP encoding failed: {}", e))?;

    let opt_size = webp_out.len();
    Ok(OptimizedMedia {
        bytes: webp_out,
        content_type: "image/webp".to_string(),
        extension: "webp".to_string(),
        width: Some(width),
        height: Some(height),
        original_size,
        optimized_size: opt_size,
        savings_pct: compute_savings_pct(original_size, opt_size),
    })
}

pub fn sanitize_filename_stem(raw: &str) -> String {
    let base = raw
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("asset");
    let stem = match base.rfind('.') {
        Some(idx) if idx > 0 => &base[..idx],
        _ => base,
    };
    let clean: String = stem
        .to_ascii_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '_' || c == '-' { c } else { '-' })
        .collect();
    let trimmed = clean.trim_matches('-');
    let truncated: String = trimmed.chars().take(48).collect();
    if truncated.is_empty() {
        "asset".to_string()
    } else {
        truncated
    }
}

pub fn unique_stamp() -> String {
    let ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    format!("{}-{}", ms, (ms ^ 0x5A5A) & 0xFFFF)
}
