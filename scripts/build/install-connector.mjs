#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync, spawn } from "node:child_process";

const rootDir = process.cwd();
const args = new Set(process.argv.slice(2));
const skipBuild = args.has("--skip-build");
const restartDaemon = args.has("--restart");

const binName = process.platform === "win32" ? "chrono-connector.exe" : "chrono-connector";
const connectorManifest = path.join(rootDir, "tools", "chrono-connector", "Cargo.toml");
const builtBin = path.join(rootDir, "tools", "chrono-connector", "target", "release", binName);
const cliDir = path.join(rootDir, "tools", "chrono-cli");
const targetDir = path.join(os.homedir(), ".gemini", "tools", "chrono");
const targetBin = path.join(targetDir, binName);

async function isHealthy(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 500);
  try {
    const res = await fetch(`${url}/health`, { signal: c.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  if (!skipBuild) {
    console.log("[Connector Install] Building chrono-connector (release)...");
    execSync(`cargo build --release --manifest-path "${connectorManifest}"`, {
      cwd: rootDir,
      stdio: "inherit",
    });
  }

  if (!fs.existsSync(builtBin)) {
    throw new Error(`Compiled connector binary not found: ${builtBin}`);
  }

  fs.mkdirSync(targetDir, { recursive: true });

  const wasRunning = await isHealthy("http://127.0.0.1:4789");
  if (wasRunning && restartDaemon) {
    console.log("[Connector Install] Stopping active connector instance before copying binary...");
    try {
      await fetch("http://127.0.0.1:4789/connector/shutdown", { method: "POST" });
      for (let i = 0; i < 25; i++) {
        await new Promise((r) => setTimeout(r, 150));
        if (!(await isHealthy("http://127.0.0.1:4789"))) break;
      }
    } catch {
      // Ignore shutdown errors
    }
    await new Promise((r) => setTimeout(r, 350));
  }

  let copied = false;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      fs.copyFileSync(builtBin, targetBin);
      copied = true;
      break;
    } catch (err) {
      if (err?.code === "EBUSY" || err?.code === "EPERM") {
        if (attempt === 4 && fs.existsSync(targetBin)) {
          const oldBin = `${targetBin}.old`;
          try {
            if (fs.existsSync(oldBin)) fs.rmSync(oldBin, { force: true });
            fs.renameSync(targetBin, oldBin);
            fs.copyFileSync(builtBin, targetBin);
            copied = true;
            break;
          } catch {
            // Fall through to wait/warning
          }
        }
        await new Promise((r) => setTimeout(r, 250));
      } else {
        throw err;
      }
    }
  }
  if (copied) {
    console.log(`[Connector Install] Installed binary: ${targetBin}`);
  } else {
    console.warn(
      `[Connector Install] Binary ${targetBin} is busy. Re-run with --restart to replace it.`
    );
  }

  for (const fileName of ["chrono.mjs", "chrono-hook.mjs", "chrono.cmd"]) {
    const src = path.join(cliDir, fileName);
    const dest = path.join(targetDir, fileName);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      console.log(`[Connector Install] Synced ${dest}`);
    }
  }

  if (restartDaemon) {
    console.log("[Connector Install] Starting standalone connector daemon...");
    const child = spawn(targetBin, [], {
      detached: true,
      windowsHide: true,
      stdio: "ignore",
    });
    child.unref();
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (await isHealthy("http://127.0.0.1:4789")) {
        console.log("[Connector Install] Connector is online at http://127.0.0.1:4789");
        break;
      }
    }
  }
}

main().catch((err) => {
  console.error(`[Connector Install] Error: ${err?.message || err}`);
  process.exit(1);
});
