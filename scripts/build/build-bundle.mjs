import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync, execSync } from "node:child_process";

const rootDir = process.cwd();
const args = new Set(process.argv.slice(2));

const tauriConfPath = path.join(rootDir, "src-tauri", "tauri.conf.json");
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, "utf8"));
const VERSION = String(process.env.CHRONO_RELEASE_VERSION || tauriConf.version || "3.0.0").trim();

const connectorCargoPath = path.join(rootDir, "tools", "chrono-connector", "Cargo.toml");
const connectorCargoRaw = fs.readFileSync(connectorCargoPath, "utf8");
const connectorVerMatch = connectorCargoRaw.match(/^version\s*=\s*"([^"]+)"/m);
const CONNECTOR_VERSION = String(
  process.env.CHRONO_CONNECTOR_VERSION || (connectorVerMatch ? connectorVerMatch[1] : "0.4.0")
).trim();

const DESKTOP_RELEASE_TAG = process.env.CHRONO_RELEASE_TAG || `v${VERSION}`;
const CONNECTOR_RELEASE_TAG = process.env.CHRONO_CONNECTOR_RELEASE_TAG || DESKTOP_RELEASE_TAG;
const REPO_SLUG = process.env.CHRONO_GITHUB_REPO || "cristianobleve/chrono";
const DOWNLOAD_BASE = `https://github.com/${REPO_SLUG}/releases/download`;

const skipConnector = args.has("--skip-connector");
const skipDesktop = args.has("--skip-desktop");
const skipInstaller = args.has("--skip-installer");
const skipUpdater = args.has("--no-updater");
const skipSign = args.has("--skip-sign");
const requireSign = args.has("--require-sign");

const connectorManifest = path.join(rootDir, "tools", "chrono-connector", "Cargo.toml");
const cliDir = path.join(rootDir, "tools", "chrono-cli");
const defaultLocalSigningKey = path.join(rootDir, "src-tauri", "chrono.key");
const nsisBundleDir = path.join(
  rootDir,
  "src-tauri",
  "target",
  "release",
  "bundle",
  "nsis"
);
const connectorExe = path.join(
  rootDir,
  "tools",
  "chrono-connector",
  "target",
  "release",
  "chrono-connector.exe"
);

const desktopExe = path.join(
  rootDir,
  "src-tauri",
  "target",
  "release",
  "chrono_desktop.exe"
);

const installerDir = path.join(rootDir, "tools", "chrono-installer");
const installerManifest = path.join(installerDir, "Cargo.toml");
const installerPayloadDir = path.join(installerDir, "payload");
const installerExe = path.join(
  installerDir,
  "target",
  "release",
  "chrono-installer.exe"
);

const distBundleDir = path.join(rootDir, "dist", "bundle");
const finalSetupName = `Chrono_${VERSION}_x64-setup.exe`;

function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function formatMiB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function runCommand(cmd, extraEnv = {}) {
  const env = { ...process.env, ...extraEnv };
  execSync(cmd, {
    cwd: rootDir,
    stdio: "inherit",
    env,
  });
}

function findSignTool() {
  if (process.platform !== "win32") return null;
  const kitsBin = "C:\\Program Files (x86)\\Windows Kits\\10\\bin";
  if (fs.existsSync(kitsBin)) {
    const versions = fs
      .readdirSync(kitsBin)
      .filter((name) => /^\d+\./.test(name))
      .sort()
      .reverse();
    for (const ver of versions) {
      const candidate = path.join(kitsBin, ver, "x64", "signtool.exe");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  try {
    const resolved = execSync("where.exe signtool.exe", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    return resolved || null;
  } catch {
    return null;
  }
}

function resolveSigningConfig() {
  if (skipSign) return null;
  const thumbprint = (process.env.CHRONO_SIGN_THUMBPRINT || "").trim();
  const pfxPath = (process.env.CHRONO_SIGN_PFX || "").trim();
  const pfxPassword = process.env.CHRONO_SIGN_PASSWORD || "";
  const timestampUrl = (process.env.CHRONO_SIGN_TIMESTAMP_URL || "").trim();
  const useMachineStore = process.env.CHRONO_SIGN_MACHINE === "1";

  if (!thumbprint && !pfxPath) {
    return null;
  }

  const signtool = findSignTool();
  if (!signtool) {
    throw new Error("signtool.exe not found in Windows Kits 10 bin directory.");
  }

  return {
    signtool,
    thumbprint,
    pfxPath,
    pfxPassword,
    timestampUrl,
    useMachineStore,
  };
}

function signBinary(targetPath, description, signCfg) {
  if (!signCfg || !fs.existsSync(targetPath)) return false;

  const signArgs = ["sign", "/fd", "SHA256", "/d", description];
  if (signCfg.pfxPath) {
    signArgs.push("/f", path.resolve(signCfg.pfxPath));
    if (signCfg.pfxPassword) {
      signArgs.push("/p", signCfg.pfxPassword);
    }
  } else if (signCfg.thumbprint) {
    signArgs.push("/sha1", signCfg.thumbprint);
    if (signCfg.useMachineStore) {
      signArgs.push("/sm");
    }
  }

  if (signCfg.timestampUrl) {
    signArgs.push("/tr", signCfg.timestampUrl, "/td", "SHA256");
  }

  signArgs.push(targetPath);
  execFileSync(signCfg.signtool, signArgs, { stdio: "inherit" });
  return true;
}

function compressAsset(srcPath, destGzPath, fileName) {
  const raw = fs.readFileSync(srcPath);
  const gz = zlib.gzipSync(raw, { level: 9 });
  fs.writeFileSync(destGzPath, gz);
  return {
    fileName,
    rawBytes: raw.length,
    compressedBytes: gz.length,
    sha256: sha256Hex(raw),
  };
}

function updateWingetInstallerSha(setupShaHex) {
  const yamlPath = path.join(
    rootDir,
    "packaging",
    "winget",
    "Cristiano.Chrono",
    VERSION,
    "Cristiano.Chrono.installer.yaml"
  );
  if (!fs.existsSync(yamlPath)) return;
  const content = fs.readFileSync(yamlPath, "utf8");
  const updated = content.replace(
    /(InstallerSha256:\s*)[A-Fa-f0-9]{64}/,
    `$1${setupShaHex.toUpperCase()}`
  );
  if (updated !== content) {
    fs.writeFileSync(yamlPath, updated, "utf8");
  }
}

function resolveTauriUpdaterEnv() {
  const env = { ...process.env };
  const hasInline = Boolean((env.TAURI_SIGNING_PRIVATE_KEY || "").trim());
  const hasPath = Boolean((env.TAURI_SIGNING_PRIVATE_KEY_PATH || "").trim());
  if (!hasInline && !hasPath && fs.existsSync(defaultLocalSigningKey)) {
    env.TAURI_SIGNING_PRIVATE_KEY_PATH = defaultLocalSigningKey;
  }
  if (env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD === undefined) {
    env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "";
  }
  const hasKey = Boolean(
    (env.TAURI_SIGNING_PRIVATE_KEY || "").trim() ||
      (env.TAURI_SIGNING_PRIVATE_KEY_PATH || "").trim()
  );
  return { env, hasKey };
}

function signTauriArtifact(filePath, appVersion, signingEnv) {
  if (!fs.existsSync(filePath)) return null;
  if (process.platform === "win32") {
    execFileSync(
      "cmd.exe",
      ["/d", "/c", "npx.cmd", "tauri", "signer", "sign", "--app-version", appVersion, filePath],
      {
        cwd: rootDir,
        stdio: "inherit",
        env: signingEnv,
      }
    );
  } else {
    execFileSync(
      "npx",
      ["tauri", "signer", "sign", "--app-version", appVersion, filePath],
      {
        cwd: rootDir,
        stdio: "inherit",
        env: signingEnv,
      }
    );
  }
  const sigPath = `${filePath}.sig`;
  return fs.existsSync(sigPath) ? fs.readFileSync(sigPath, "utf8").trim() : null;
}

function readReleaseNotes(version) {
  const candidates = [
    path.join(rootDir, "docs", "releases", `v${version}.md`),
    path.join(rootDir, `RELEASE_NOTES_v${version}.md`),
  ];
  const noteFile = candidates.find((p) => fs.existsSync(p));
  if (!noteFile) {
    return `Chrono v${version}`;
  }
  const lines = fs
    .readFileSync(noteFile, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .slice(0, 6);
  return lines.join("\n") || `Chrono v${version}`;
}

function findNsisUpdaterArtifact() {
  if (!fs.existsSync(nsisBundleDir)) return null;
  const entries = fs.readdirSync(nsisBundleDir);
  const sigName = entries
    .filter((name) => name.endsWith(".sig") && (name.endsWith(".exe.sig") || name.endsWith(".nsis.zip.sig")))
    .sort()
    .reverse()[0];
  if (sigName) {
    const binName = sigName.slice(0, -4);
    const binPath = path.join(nsisBundleDir, binName);
    const sigPath = path.join(nsisBundleDir, sigName);
    if (fs.existsSync(binPath)) {
      return { binPath, sigPath, binName };
    }
  }
  const exeName = entries.find((name) => name.endsWith("-setup.exe"));
  if (!exeName) return null;
  return {
    binPath: path.join(nsisBundleDir, exeName),
    sigPath: null,
    binName: exeName,
  };
}

function main() {
  console.log(`[Bundle] Starting Chrono v${VERSION} (Connector v${CONNECTOR_VERSION}) release build`);

  const signCfg = resolveSigningConfig();
  const { env: tauriSignEnv, hasKey: hasUpdaterKey } = resolveTauriUpdaterEnv();
  if (requireSign && !signCfg) {
    throw new Error(
      "Signing required (--require-sign) but neither CHRONO_SIGN_THUMBPRINT nor CHRONO_SIGN_PFX is set."
    );
  }
  if (signCfg) {
    console.log(`[Bundle] Authenticode signing enabled via ${path.basename(signCfg.signtool)}`);
  } else {
    console.log("[Bundle] Authenticode signing skipped (set CHRONO_SIGN_THUMBPRINT or CHRONO_SIGN_PFX to sign).");
  }
  if (hasUpdaterKey && !skipUpdater) {
    console.log("[Bundle] Tauri Minisign updater key detected.");
  } else {
    console.log("[Bundle] Tauri Minisign signing unavailable or skipped.");
  }

  if (!skipConnector) {
    console.log("[Bundle 1/5] Building chrono-connector (release)...");
    runCommand(`cargo build --release --manifest-path "${connectorManifest}"`);
  } else {
    console.log("[Bundle 1/5] Using existing chrono-connector.exe (--skip-connector).");
  }

  if (!fs.existsSync(connectorExe)) {
    throw new Error(`Binary not found: ${connectorExe}`);
  }

  if (!skipDesktop) {
    const buildUpdaterNsis = !skipUpdater && hasUpdaterKey;
    console.log(
      buildUpdaterNsis
        ? "[Bundle 2/5] Exporting Next.js desktop app and compiling chrono_desktop.exe + signed NSIS updater..."
        : "[Bundle 2/5] Exporting Next.js desktop app and compiling chrono_desktop.exe..."
    );
    runCommand(
      buildUpdaterNsis ? "npx tauri build --bundles nsis" : "npx tauri build --no-bundle",
      tauriSignEnv
    );
  } else {
    console.log("[Bundle 2/5] Using existing chrono_desktop.exe (--skip-desktop).");
  }

  if (!fs.existsSync(desktopExe)) {
    throw new Error(`Binary not found: ${desktopExe}`);
  }

  if (signCfg) {
    console.log("[Bundle] Signing extracted payload binaries before compression...");
    signBinary(desktopExe, "Chrono Desktop", signCfg);
    signBinary(connectorExe, "Chrono Connector", signCfg);
  }

  console.log("[Bundle 3/5] Compressing gzip installer payloads...");
  fs.mkdirSync(installerPayloadDir, { recursive: true });

  const desktopMeta = compressAsset(
    desktopExe,
    path.join(installerPayloadDir, "chrono_desktop.exe.gz"),
    "chrono_desktop.exe"
  );
  const connectorMeta = compressAsset(
    connectorExe,
    path.join(installerPayloadDir, "chrono-connector.exe.gz"),
    "chrono-connector.exe"
  );

  const manifest = {
    version: VERSION,
    hasPayload: true,
    generatedAt: new Date().toISOString(),
    desktop: desktopMeta,
    connector: connectorMeta,
  };
  fs.writeFileSync(
    path.join(installerPayloadDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );

  console.log(
    `[Bundle 3/5] chrono_desktop.exe: ${formatMiB(desktopMeta.rawBytes)} -> ${formatMiB(desktopMeta.compressedBytes)}`
  );
  console.log(
    `[Bundle 3/5] chrono-connector.exe: ${formatMiB(connectorMeta.rawBytes)} -> ${formatMiB(connectorMeta.compressedBytes)}`
  );

  if (!skipInstaller) {
    console.log("[Bundle 4/5] Building chrono-installer (release)...");
    const cleanEnv = { ...process.env };
    delete cleanEnv.CHRONO_INSTALLER_EMPTY_PAYLOAD;
    execSync(`cargo build --release --manifest-path "${installerManifest}"`, {
      cwd: rootDir,
      stdio: "inherit",
      env: cleanEnv,
    });
  }

  if (!fs.existsSync(installerExe)) {
    throw new Error(`Compiled installer not found: ${installerExe}`);
  }

  console.log("[Bundle 5/5] Assembling dist/bundle artifacts...");
  fs.mkdirSync(distBundleDir, { recursive: true });

  const outSetup = path.join(distBundleDir, finalSetupName);
  const outDesktop = path.join(distBundleDir, "chrono_desktop.exe");
  const outConnector = path.join(distBundleDir, "chrono-connector.exe");

  fs.copyFileSync(installerExe, outSetup);
  fs.copyFileSync(desktopExe, outDesktop);
  fs.copyFileSync(connectorExe, outConnector);

  if (signCfg) {
    console.log(`[Bundle] Signing ${finalSetupName}...`);
    signBinary(outSetup, "Chrono Setup", signCfg);
  }

  const artifacts = [
    { name: finalSetupName, filePath: outSetup },
    { name: "chrono_desktop.exe", filePath: outDesktop },
    { name: "chrono-connector.exe", filePath: outConnector },
  ];

  // Assemble signed Tauri Desktop updater artifact + latest.json
  const nsisUpdater = !skipUpdater ? findNsisUpdaterArtifact() : null;
  if (nsisUpdater) {
    const updaterExt = nsisUpdater.binName.endsWith(".nsis.zip") ? ".nsis.zip" : "-updater.exe";
    const outUpdaterName = `Chrono_${VERSION}_x64${updaterExt}`;
    const outUpdaterPath = path.join(distBundleDir, outUpdaterName);
    fs.copyFileSync(nsisUpdater.binPath, outUpdaterPath);

    let sigContent = null;
    if (nsisUpdater.sigPath && fs.existsSync(nsisUpdater.sigPath)) {
      sigContent = fs.readFileSync(nsisUpdater.sigPath, "utf8").trim();
      fs.writeFileSync(`${outUpdaterPath}.sig`, `${sigContent}\n`, "utf8");
    } else if (hasUpdaterKey) {
      sigContent = signTauriArtifact(outUpdaterPath, VERSION, tauriSignEnv);
    }

    if (sigContent) {
      const latestManifest = {
        version: VERSION,
        notes: readReleaseNotes(VERSION),
        pub_date: new Date().toISOString(),
        platforms: {
          "windows-x86_64": {
            signature: sigContent,
            url: `${DOWNLOAD_BASE}/${DESKTOP_RELEASE_TAG}/${outUpdaterName}`,
          },
        },
      };
      fs.writeFileSync(
        path.join(distBundleDir, "latest.json"),
        `${JSON.stringify(latestManifest, null, 2)}\n`,
        "utf8"
      );
      artifacts.push({ name: outUpdaterName, filePath: outUpdaterPath });
      console.log(`[Bundle] Generated Desktop updater manifest dist/bundle/latest.json (${outUpdaterName})`);
    }
  } else if (!skipUpdater) {
    console.warn("[Bundle] NSIS updater artifact not found; skipping latest.json generation.");
  }

  // Copy CLI agent scripts and generate standalone connector-latest.json
  const cliFiles = ["chrono.mjs", "chrono-hook.mjs", "chrono.cmd"];
  const cliManifestEntries = {};
  for (const fileName of cliFiles) {
    const srcCli = path.join(cliDir, fileName);
    if (!fs.existsSync(srcCli)) continue;
    const destCli = path.join(distBundleDir, fileName);
    fs.copyFileSync(srcCli, destCli);
    const cliBuf = fs.readFileSync(destCli);
    cliManifestEntries[fileName] = {
      url: `${DOWNLOAD_BASE}/${CONNECTOR_RELEASE_TAG}/${fileName}`,
      sha256: sha256Hex(cliBuf),
      size: cliBuf.length,
    };
    artifacts.push({ name: fileName, filePath: destCli });
  }

  const connectorBuf = fs.readFileSync(outConnector);
  let connectorSig = null;
  if (hasUpdaterKey && !skipUpdater) {
    connectorSig = signTauriArtifact(outConnector, CONNECTOR_VERSION, tauriSignEnv);
  }
  const connectorLatestManifest = {
    version: CONNECTOR_VERSION,
    pub_date: new Date().toISOString(),
    notes: `Chrono Connector v${CONNECTOR_VERSION} standalone AI Agents daemon and CLI.`,
    platforms: {
      "windows-x86_64": {
        url: `${DOWNLOAD_BASE}/${CONNECTOR_RELEASE_TAG}/chrono-connector.exe`,
        sha256: sha256Hex(connectorBuf),
        size: connectorBuf.length,
        ...(connectorSig ? { signature: connectorSig } : {}),
      },
    },
    cli: cliManifestEntries,
  };
  fs.writeFileSync(
    path.join(distBundleDir, "connector-latest.json"),
    `${JSON.stringify(connectorLatestManifest, null, 2)}\n`,
    "utf8"
  );
  console.log(`[Bundle] Generated Connector updater manifest dist/bundle/connector-latest.json`);

  const checksumLines = [];
  let setupSha = "";
  for (const item of artifacts) {
    const buf = fs.readFileSync(item.filePath);
    const hash = sha256Hex(buf);
    if (item.name === finalSetupName) {
      setupSha = hash;
    }
    checksumLines.push(`${hash}  ${item.name}`);
    console.log(`  - ${item.name} (${formatMiB(buf.length)}) SHA256: ${hash}`);
  }

  fs.writeFileSync(
    path.join(distBundleDir, "SHA256SUMS.txt"),
    `${checksumLines.join("\n")}\n`,
    "utf8"
  );

  if (setupSha) {
    updateWingetInstallerSha(setupSha);
  }

  console.log(`[Bundle] Completed cleanly in ${distBundleDir}`);
}

main();
