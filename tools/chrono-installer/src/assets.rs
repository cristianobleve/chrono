use serde::{Deserialize, Serialize};
use std::borrow::Cow;
use std::io::Cursor;
use tao::window::Icon;
use wry::http::{header::CONTENT_TYPE, Request, Response};

pub const INSTALLER_VERSION: &str = "3.0.0";

const FONT_STACK_TEXT_LATIN: &[u8] =
    include_bytes!("../../../public/fonts/stack-sans/stack-sans-text-latin.woff2");
const FONT_STACK_TEXT_LATIN_EXT: &[u8] =
    include_bytes!("../../../public/fonts/stack-sans/stack-sans-text-latin-ext.woff2");
const FONT_STACK_HEADLINE_LATIN: &[u8] =
    include_bytes!("../../../public/fonts/stack-sans/stack-sans-headline-latin.woff2");
const FONT_STACK_HEADLINE_LATIN_EXT: &[u8] =
    include_bytes!("../../../public/fonts/stack-sans/stack-sans-headline-latin-ext.woff2");

const FONT_INTER_REGULAR: &[u8] =
    include_bytes!("../../../public/fonts/InterDisplay-Regular.woff2");
const FONT_INTER_MEDIUM: &[u8] =
    include_bytes!("../../../public/fonts/InterDisplay-Medium.woff2");
const FONT_INTER_SEMIBOLD: &[u8] =
    include_bytes!("../../../public/fonts/InterDisplay-SemiBold.woff2");

const FONT_DM_MONO_400_LATIN: &[u8] =
    include_bytes!("../../chrono-connector/assets/fonts/dm-mono-400-latin.woff2");
const FONT_DM_MONO_400_LATIN_EXT: &[u8] =
    include_bytes!("../../chrono-connector/assets/fonts/dm-mono-400-latin-ext.woff2");
const FONT_DM_MONO_500_LATIN: &[u8] =
    include_bytes!("../../chrono-connector/assets/fonts/dm-mono-500-latin.woff2");
const FONT_DM_MONO_500_LATIN_EXT: &[u8] =
    include_bytes!("../../chrono-connector/assets/fonts/dm-mono-500-latin-ext.woff2");

const CHRONO_ICON_PNG: &[u8] = include_bytes!("../../../src-tauri/icons/128x128.png");
const CHRONO_ICON_SVG: &[u8] = include_bytes!("../../../public/chrono-icon.svg");

pub const PAYLOAD_MANIFEST_JSON: &str = include_str!(env!("CHRONO_PAYLOAD_MANIFEST"));
pub const PAYLOAD_DESKTOP_GZ: &[u8] = include_bytes!(env!("CHRONO_PAYLOAD_DESKTOP_GZ"));
pub const PAYLOAD_CONNECTOR_GZ: &[u8] = include_bytes!(env!("CHRONO_PAYLOAD_CONNECTOR_GZ"));

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BinaryAssetInfo {
    pub file_name: String,
    pub raw_bytes: u64,
    pub compressed_bytes: u64,
    pub sha256: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PayloadManifest {
    #[serde(default = "default_version")]
    pub version: String,
    #[serde(default)]
    pub has_payload: bool,
    pub desktop: Option<BinaryAssetInfo>,
    pub connector: Option<BinaryAssetInfo>,
}

fn default_version() -> String {
    INSTALLER_VERSION.to_string()
}

pub fn load_payload_manifest() -> PayloadManifest {
    serde_json::from_str(PAYLOAD_MANIFEST_JSON).unwrap_or(PayloadManifest {
        version: INSTALLER_VERSION.to_string(),
        has_payload: false,
        desktop: None,
        connector: None,
    })
}

pub fn load_window_icon() -> Option<Icon> {
    let decoder = png::Decoder::new(Cursor::new(CHRONO_ICON_PNG));
    let mut reader = decoder.read_info().ok()?;
    let buf_size = reader.output_buffer_size()?;
    let mut buf = vec![0u8; buf_size];
    let info = reader.next_frame(&mut buf).ok()?;
    let raw = &buf[..info.buffer_size()];
    let rgba = match info.color_type {
        png::ColorType::Rgba => raw.to_vec(),
        png::ColorType::Rgb => {
            let mut out = Vec::with_capacity((info.width * info.height * 4) as usize);
            for chunk in raw.chunks_exact(3) {
                out.extend_from_slice(&[chunk[0], chunk[1], chunk[2], 255]);
            }
            out
        }
        _ => return None,
    };
    Icon::from_rgba(rgba, info.width, info.height).ok()
}

fn build_response(status: u16, mime: &str, body: Cow<'static, [u8]>) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(status)
        .header(CONTENT_TYPE, mime)
        .header("Cache-Control", "no-store")
        .body(body)
        .unwrap_or_else(|_| Response::new(Cow::Borrowed(b"")))
}

pub fn serve_custom_protocol(request: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let path = request.uri().path();
    match path {
        "/" | "/index.html" => build_response(
            200,
            "text/html; charset=utf-8",
            Cow::Borrowed(crate::ui::render_installer_html().as_bytes()),
        ),
        "/fonts/stack-sans-text-latin.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_STACK_TEXT_LATIN))
        }
        "/fonts/stack-sans-text-latin-ext.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_STACK_TEXT_LATIN_EXT))
        }
        "/fonts/stack-sans-headline-latin.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_STACK_HEADLINE_LATIN))
        }
        "/fonts/stack-sans-headline-latin-ext.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_STACK_HEADLINE_LATIN_EXT))
        }
        "/fonts/InterDisplay-Regular.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_INTER_REGULAR))
        }
        "/fonts/InterDisplay-Medium.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_INTER_MEDIUM))
        }
        "/fonts/InterDisplay-SemiBold.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_INTER_SEMIBOLD))
        }
        "/fonts/dm-mono-400-latin.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_DM_MONO_400_LATIN))
        }
        "/fonts/dm-mono-400-latin-ext.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_DM_MONO_400_LATIN_EXT))
        }
        "/fonts/dm-mono-500-latin.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_DM_MONO_500_LATIN))
        }
        "/fonts/dm-mono-500-latin-ext.woff2" => {
            build_response(200, "font/woff2", Cow::Borrowed(FONT_DM_MONO_500_LATIN_EXT))
        }
        "/chrono-icon.svg" => {
            build_response(200, "image/svg+xml", Cow::Borrowed(CHRONO_ICON_SVG))
        }
        "/icon.png" => build_response(200, "image/png", Cow::Borrowed(CHRONO_ICON_PNG)),
        _ => build_response(404, "text/plain; charset=utf-8", Cow::Borrowed(b"Not Found")),
    }
}
