use std::env;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

#[cfg(target_os = "windows")]
fn static_vcruntime() {
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows")
        || env::var("CARGO_CFG_TARGET_ENV").as_deref() != Ok("msvc")
    {
        return;
    }

    let arch = env::var("CARGO_CFG_TARGET_ARCH");
    let machine: &[u8] = if arch.as_deref() == Ok("x86_64") {
        &[0x64, 0x86]
    } else if arch.as_deref() == Ok("x86") {
        &[0x4C, 0x01]
    } else {
        return;
    };

    let bytes: &[u8] = &[
        1, 0, 94, 3, 96, 98, 60, 0, 0, 0, 1, 0, 0, 0, 0, 0, 132, 1, 46, 100, 114, 101, 99, 116, 118,
        101, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        10, 16, 0, 46, 100, 114, 101, 99, 116, 118, 101, 0, 0, 0, 0, 1, 0, 0, 0, 3, 0, 4, 0, 0, 0,
    ];

    if let Ok(out_dir) = env::var("OUT_DIR") {
        let path = Path::new(&out_dir).join("msvcrt.lib");
        if let Ok(mut f) = fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)
        {
            let _ = f.write_all(machine);
            let _ = f.write_all(bytes);
        }
        println!("cargo:rustc-link-search=native={out_dir}");
    }

    println!("cargo:rustc-link-arg=/NODEFAULTLIB:libvcruntimed.lib");
    println!("cargo:rustc-link-arg=/NODEFAULTLIB:vcruntime.lib");
    println!("cargo:rustc-link-arg=/NODEFAULTLIB:vcruntimed.lib");
    println!("cargo:rustc-link-arg=/NODEFAULTLIB:libcmtd.lib");
    println!("cargo:rustc-link-arg=/NODEFAULTLIB:msvcrt.lib");
    println!("cargo:rustc-link-arg=/NODEFAULTLIB:msvcrtd.lib");
    println!("cargo:rustc-link-arg=/NODEFAULTLIB:libucrt.lib");
    println!("cargo:rustc-link-arg=/NODEFAULTLIB:libucrtd.lib");
    println!("cargo:rustc-link-arg=/DEFAULTLIB:libcmt.lib");
    println!("cargo:rustc-link-arg=/DEFAULTLIB:libvcruntime.lib");
    println!("cargo:rustc-link-arg=/DEFAULTLIB:ucrt.lib");
}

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
    println!("cargo:rerun-if-changed=installer.manifest");
    println!("cargo:rerun-if-changed=assets/icon.ico");
    println!("cargo:rerun-if-changed=payload/manifest.json");
    println!("cargo:rerun-if-changed=payload/chrono_desktop.exe.gz");
    println!("cargo:rerun-if-changed=payload/chrono-connector.exe.gz");
    println!("cargo:rerun-if-env-changed=CHRONO_INSTALLER_EMPTY_PAYLOAD");

    #[cfg(target_os = "windows")]
    {
        let _ = embed_resource::compile("app.rc", embed_resource::NONE);
        static_vcruntime();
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
