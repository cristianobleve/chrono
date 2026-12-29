use std::{env, fs, io::Write, path::Path};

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

fn main() {
    println!("cargo:rerun-if-changed=app.rc");
    println!("cargo:rerun-if-changed=connector.manifest");
    println!("cargo:rerun-if-changed=assets/icon.ico");
    #[cfg(target_os = "windows")]
    {
        let _ = embed_resource::compile("app.rc", embed_resource::NONE);
        static_vcruntime();
    }
}
