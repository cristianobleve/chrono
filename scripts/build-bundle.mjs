import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execSync } from "node:child_process";

const VERSION = "3.0.0";
const rootDir = process.cwd();
const args = new Set(process.argv.slice(2));

const skipConnector = args.has("--skip-connector");
const skipDesktop = args.has("--skip-desktop");
const skipInstaller = args.has("--skip-installer");

const connectorManifest = path.join(rootDir, "tools", "chrono-connector", "Cargo.toml");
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
    "winget-manifest",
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

function main() {
  console.log(`[Bundle] Avvio build unificata Chrono v${VERSION}`);

  if (!skipConnector) {
    console.log("[Bundle 1/5] Compilazione chrono-connector (release)...");
    runCommand(`cargo build --release --manifest-path "${connectorManifest}"`);
  } else {
    console.log("[Bundle 1/5] Uso chrono-connector.exe esistente (--skip-connector).");
  }

  if (!fs.existsSync(connectorExe)) {
    throw new Error(`Binario non trovato: ${connectorExe}`);
  }

  if (!skipDesktop) {
    console.log("[Bundle 2/5] Export Next.js desktop e compilazione chrono_desktop.exe...");
    runCommand("npx tauri build --no-bundle");
  } else {
    console.log("[Bundle 2/5] Uso chrono_desktop.exe esistente (--skip-desktop).");
  }

  if (!fs.existsSync(desktopExe)) {
    throw new Error(`Binario non trovato: ${desktopExe}`);
  }

  console.log("[Bundle 3/5] Compressione payload gzip per chrono-installer...");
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
    console.log("[Bundle 4/5] Compilazione chrono-installer custom WebView2...");
    const cleanEnv = { ...process.env };
    delete cleanEnv.CHRONO_INSTALLER_EMPTY_PAYLOAD;
    execSync(`cargo build --release --manifest-path "${installerManifest}"`, {
      cwd: rootDir,
      stdio: "inherit",
      env: cleanEnv,
    });
  }

  if (!fs.existsSync(installerExe)) {
    throw new Error(`Installer compilato non trovato: ${installerExe}`);
  }

  console.log("[Bundle 5/5] Assemblaggio pacchetti in dist/bundle...");
  fs.mkdirSync(distBundleDir, { recursive: true });

  const outSetup = path.join(distBundleDir, finalSetupName);
  const outDesktop = path.join(distBundleDir, "chrono_desktop.exe");
  const outConnector = path.join(distBundleDir, "chrono-connector.exe");

  fs.copyFileSync(installerExe, outSetup);
  fs.copyFileSync(desktopExe, outDesktop);
  fs.copyFileSync(connectorExe, outConnector);

  const artifacts = [
    { name: finalSetupName, filePath: outSetup },
    { name: "chrono_desktop.exe", filePath: outDesktop },
    { name: "chrono-connector.exe", filePath: outConnector },
  ];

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

  console.log(`[Bundle] Completato in ${distBundleDir}`);
}

main();
