use std::env;
use std::fs;
use std::path::{Path, PathBuf};

fn resolve_payload_file(
    manifest_dir: &Path,
    out_dir: &Path,
    force_empty: bool,
    rel_name: &str,
    fallback_bytes: &[u8],
) -> PathBuf {
    let candidate = manifest_dir.join("payload").join(rel_name);
    if !force_empty && candidate.is_file() {
        candidate
    } else {
        let stub_path = out_dir.join(format!("stub_{}", rel_name));
        let _ = fs::write(&stub_path, fallback_bytes);
        stub_path
    }
}

fn main() {
    println!("cargo:rerun-if-changed=app.rc");
    println!("cargo:rerun-if-changed=assets/icon.ico");
    println!("cargo:rerun-if-changed=payload/manifest.json");
    println!("cargo:rerun-if-changed=payload/chrono_desktop.exe.gz");
    println!("cargo:rerun-if-changed=payload/chrono-connector.exe.gz");
    println!("cargo:rerun-if-env-changed=CHRONO_INSTALLER_EMPTY_PAYLOAD");

    #[cfg(target_os = "windows")]
    {
        let _ = embed_resource::compile("app.rc", embed_resource::NONE);
    }

    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap_or_else(|_| ".".into()));
    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR missing"));
    let force_empty = env::var("CHRONO_INSTALLER_EMPTY_PAYLOAD")
        .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
        .unwrap_or(false);

    let default_manifest = br#"{"version":"3.0.0","hasPayload":false,"desktop":null,"connector":null}"#;

    let manifest_path = resolve_payload_file(
        &manifest_dir,
        &out_dir,
        force_empty,
        "manifest.json",
        default_manifest,
    );
    let desktop_path = resolve_payload_file(
        &manifest_dir,
        &out_dir,
        force_empty,
        "chrono_desktop.exe.gz",
        b"",
    );
    let connector_path = resolve_payload_file(
        &manifest_dir,
        &out_dir,
        force_empty,
        "chrono-connector.exe.gz",
        b"",
    );

    println!(
        "cargo:rustc-env=CHRONO_PAYLOAD_MANIFEST={}",
        manifest_path.display()
    );
    println!(
        "cargo:rustc-env=CHRONO_PAYLOAD_DESKTOP_GZ={}",
        desktop_path.display()
    );
    println!(
        "cargo:rustc-env=CHRONO_PAYLOAD_CONNECTOR_GZ={}",
        connector_path.display()
    );
}
