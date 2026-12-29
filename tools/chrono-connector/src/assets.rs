pub struct EmbeddedAsset {
    pub content_type: &'static str,
    pub bytes: &'static [u8],
    pub cache_control: &'static str,
}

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
const FONT_INTER_BOLD: &[u8] =
    include_bytes!("../../../public/fonts/InterDisplay-Bold.woff2");

const FONT_DM_MONO_400_LATIN: &[u8] =
    include_bytes!("../assets/fonts/dm-mono-400-latin.woff2");
const FONT_DM_MONO_400_LATIN_EXT: &[u8] =
    include_bytes!("../assets/fonts/dm-mono-400-latin-ext.woff2");
const FONT_DM_MONO_500_LATIN: &[u8] =
    include_bytes!("../assets/fonts/dm-mono-500-latin.woff2");
const FONT_DM_MONO_500_LATIN_EXT: &[u8] =
    include_bytes!("../assets/fonts/dm-mono-500-latin-ext.woff2");

const ICON_64_PNG: &[u8] = include_bytes!("../assets/64x64.png");
const ICON_SVG: &[u8] = include_bytes!("../../../public/chrono-icon.svg");

pub fn lookup_static_asset(path: &str) -> Option<EmbeddedAsset> {
    match path {
        "/fonts/stack-sans-text-latin.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_STACK_TEXT_LATIN,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/stack-sans-text-latin-ext.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_STACK_TEXT_LATIN_EXT,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/stack-sans-headline-latin.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_STACK_HEADLINE_LATIN,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/stack-sans-headline-latin-ext.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_STACK_HEADLINE_LATIN_EXT,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/inter-display-400.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_INTER_REGULAR,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/inter-display-500.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_INTER_MEDIUM,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/inter-display-600.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_INTER_SEMIBOLD,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/inter-display-700.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_INTER_BOLD,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/dm-mono-400-latin.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_DM_MONO_400_LATIN,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/dm-mono-400-latin-ext.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_DM_MONO_400_LATIN_EXT,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/dm-mono-500-latin.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_DM_MONO_500_LATIN,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/fonts/dm-mono-500-latin-ext.woff2" => Some(EmbeddedAsset {
            content_type: "font/woff2",
            bytes: FONT_DM_MONO_500_LATIN_EXT,
            cache_control: "public, max-age=31536000, immutable",
        }),
        "/icon.png" | "/favicon.ico" => Some(EmbeddedAsset {
            content_type: "image/png",
            bytes: ICON_64_PNG,
            cache_control: "public, max-age=86400",
        }),
        "/chrono-icon.svg" => Some(EmbeddedAsset {
            content_type: "image/svg+xml",
            bytes: ICON_SVG,
            cache_control: "public, max-age=86400",
        }),
        _ => None,
    }
}
