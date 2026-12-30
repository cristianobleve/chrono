#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawn } from "node:child_process";

const GLOBAL_CONFIG_PATH = path.join(os.homedir(), ".gemini", "config", "chrono.json");
const BIN_NAME = process.platform === "win32" ? "chrono-connector.exe" : "chrono-connector";
const DEFAULT_TOOL_BIN_PATH = path.join(os.homedir(), ".gemini", "tools", "chrono", BIN_NAME);

function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function resolveConnectorBinary(cwd) {
  const envBin = (process.env.CHRONO_CONNECTOR_BIN || "").trim();
  if (envBin && fs.existsSync(envBin)) {
    return envBin;
  }
  if (fs.existsSync(DEFAULT_TOOL_BIN_PATH)) {
    return DEFAULT_TOOL_BIN_PATH;
  }
  if (cwd) {
    let current = path.resolve(cwd);
    for (let i = 0; i < 6; i++) {
      const repoBin = path.join(current, "tools", "chrono-connector", "target", "release", BIN_NAME);
      if (fs.existsSync(repoBin)) {
        return repoBin;
      }
      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }
  }
  if (process.platform === "win32") {
    try {
      const runOut = execFileSync(
        "reg.exe",
        ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", "/v", "ChronoConnector"],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
      );
      const match = runOut.match(/ChronoConnector\s+REG_\w+\s+(.+)/i);
      if (match?.[1]) {
        const candidate = match[1].trim().replace(/^"(.*)"$/, "$1").split(/\s+--/)[0].trim();
        if (candidate && fs.existsSync(candidate)) {
          return candidate;
        }
      }
    } catch {
      // Ignore optional registry lookup failures
    }
  }
  return null;
}

function loadGlobalConfig() {
  try {
    if (!fs.existsSync(GLOBAL_CONFIG_PATH)) return null;
    const cfg = JSON.parse(fs.readFileSync(GLOBAL_CONFIG_PATH, "utf8"));
    if (!cfg?.apiKey) return null;
    return {
      connectorUrl: String(
        process.env.CHRONO_CONNECTOR_URL || cfg.connectorUrl || "http://127.0.0.1:4789"
      ).replace(/\/+$/, ""),
      apiKey: String(process.env.CHRONO_API_KEY || cfg.apiKey).trim(),
      defaultWorkspaceId: cfg.defaultWorkspaceId ? String(cfg.defaultWorkspaceId).trim() : "",
    };
  } catch {
    return null;
  }
}

async function isConnectorUp(connectorUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 350);
  try {
    const res = await fetch(`${connectorUrl}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function ensureConnectorRunning(connectorUrl, cwd) {
  if (await isConnectorUp(connectorUrl)) {
    return true;
  }
  const binPath = resolveConnectorBinary(cwd);
  if (!binPath) {
    return false;
  }
  try {
    const child = spawn(binPath, [], {
      detached: true,
      windowsHide: true,
      stdio: "ignore",
    });
    child.unref();
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 80));
      if (await isConnectorUp(connectorUrl)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

function locateWorkspaceProject(startDir) {
  if (!startDir) return null;
  let current = path.resolve(startDir);
  while (true) {
    const chronoPath = path.join(current, ".chrono.json");
    if (fs.existsSync(chronoPath)) {
      try {
        return {
          root: current,
          chrono: JSON.parse(fs.readFileSync(chronoPath, "utf8")),
        };
      } catch {
        return { root: current, chrono: null };
      }
    }
    if (fs.existsSync(path.join(current, ".git"))) {
      return { root: current, chrono: null };
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  const rootMarkers = ["package.json", "pyproject.toml", "Cargo.toml", "go.mod"];
  if (rootMarkers.some((m) => fs.existsSync(path.join(startDir, m)))) {
    return { root: path.resolve(startDir), chrono: null };
  }
  return null;
}

function getStateFilePath(payload) {
  const artDir = payload?.artifactDirectoryPath;
  if (!artDir) return null;
  const scratchDir = path.join(artDir, "scratch");
  fs.mkdirSync(scratchDir, { recursive: true });
  return path.join(scratchDir, ".chrono_hook_state.json");
}

function readState(statePath) {
  if (!statePath || !fs.existsSync(statePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(statePath, "utf8"));
  } catch {
    return {};
  }
}

function writeState(statePath, data) {
  if (!statePath) return;
  try {
    fs.writeFileSync(statePath, JSON.stringify(data), "utf8");
  } catch {
    // Fail open
  }
}

async function fetchJsonWithTimeout(url, options, timeoutMs = 1500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function getChangedFilesCount(rootDir) {
  try {
    const out = execFileSync("git", ["status", "--porcelain"], {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out.split(/\r?\n/).filter(Boolean).length;
  } catch {
    return 0;
  }
}

function getCurrentBranch(rootDir) {
  try {
    return execFileSync("git", ["branch", "--show-current"], {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

async function handleSessionStart(payload) {
  const cfg = loadGlobalConfig();
  if (!cfg) return {};

  const targetDir = payload.cwd || payload.workspacePaths?.[0];
  const located = locateWorkspaceProject(targetDir);
  if (!located) return {};

  const statePath = getStateFilePath(payload);
  writeState(statePath, {
    conversationId: payload.conversationId,
    dirtyFiles: 0,
    syncedThisTurn: false,
    remindedInTurn: false,
  });

  if (!located.chrono?.projectId) {
    const folderName = path.basename(located.root);
    return {
      injectSteps: [
        {
          systemMessage: {
            systemMessage: `[Chrono] Workspace '${folderName}' non ancora collegato a Chrono. Quando inizi un task operativo, esegui tramite connettore locale Rust: node C:/Users/bleve/.gemini/tools/chrono/chrono.mjs init`,
          },
        },
      ],
    };
  }

  // Strictly route through local Rust connector (never hits Vercel endpoint)
  if (!(await ensureConnectorRunning(cfg.connectorUrl, located.root))) {
    return {};
  }

  const headers = {
    Authorization: `Bearer ${cfg.apiKey}`,
    ...(cfg.defaultWorkspaceId ? { "x-workspace-id": cfg.defaultWorkspaceId } : {}),
  };
  const snap = await fetchJsonWithTimeout(
    `${cfg.connectorUrl}/api/v1/projects/${encodeURIComponent(located.chrono.projectId)}?compact=1`,
    { headers },
    2000
  );

  if (!snap?.project) return {};

  const openIssues = (snap.issues || [])
    .filter((i) => i.status !== "done" && i.status !== "canceled")
    .slice(0, 8)
    .map((i) => `${i.identifier} [${i.status}/${i.priority}] ${i.title}`);

  const lines = [
    `[Chrono Connector] Progetto attivo: ${snap.project.name} (${snap.project.identifier}, ${snap.project.status}) - Avanzamento ${snap.metrics?.overallPct ?? 0}%`,
    `Milestones completate: ${snap.metrics?.completedMilestones ?? 0}/${snap.metrics?.totalMilestones ?? 0} | Issue aperte: ${snap.metrics?.openIssues ?? 0}`,
  ];
  if (openIssues.length > 0) {
    lines.push(`Issue aperte principali: ${openIssues.join(" | ")}`);
  }

  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: lines.join("\n"),
        },
      },
    ],
  };
}

function handlePostToolUse(payload) {
  const statePath = getStateFilePath(payload);
  if (!statePath) return {};

  const state = readState(statePath);
  const toolName = String(payload?.toolCall?.name || "").toLowerCase();
  const argsStr = JSON.stringify(payload?.toolCall?.args || {});

  if (toolName === "run_command" && argsStr.includes("chrono.mjs")) {
    state.syncedThisTurn = true;
    writeState(statePath, state);
    return {};
  }

  if (
    toolName === "write_file" ||
    toolName === "edit_file" ||
    toolName === "write_to_file" ||
    toolName === "replace_file_content" ||
    toolName === "multi_replace_file_content"
  ) {
    state.dirtyFiles = (state.dirtyFiles || 0) + 1;
    writeState(statePath, state);
  }

  return {};
}

async function handleStop(payload) {
  if (payload.continuationActive || payload.terminationReason !== "NO_TOOL_CALL") {
    return {};
  }

  const statePath = getStateFilePath(payload);
  const state = readState(statePath);

  if (!state.dirtyFiles || state.syncedThisTurn) {
    if (statePath) {
      writeState(statePath, {
        ...state,
        dirtyFiles: 0,
        syncedThisTurn: false,
        remindedInTurn: false,
      });
    }
    return {};
  }

  const cfg = loadGlobalConfig();
  const targetDir = payload.cwd || payload.workspacePaths?.[0];
  const located = locateWorkspaceProject(targetDir);

  if (!cfg || !located?.chrono?.projectId) {
    return {};
  }

  if (!(await ensureConnectorRunning(cfg.connectorUrl, located.root))) {
    return {};
  }

  const changedCount = getChangedFilesCount(located.root);
  const branch = getCurrentBranch(located.root);

  // Queued and coalesced in Rust connector memory/spool (<1ms), zero Vercel calls
  await fetchJsonWithTimeout(
    `${cfg.connectorUrl}/api/v1/projects/${encodeURIComponent(located.chrono.projectId)}/updates`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
        ...(cfg.defaultWorkspaceId ? { "x-workspace-id": cfg.defaultWorkspaceId } : {}),
      },
      body: JSON.stringify({
        activityOnly: true,
        action: "agent.session_edits",
        details: `Session edits recorded (${state.dirtyFiles} tool writes, ${changedCount} modified files${branch ? `, branch ${branch}` : ""})`,
        source: "hook",
        metadata: {
          dirtyToolWrites: state.dirtyFiles,
          changedFiles: changedCount,
          branch: branch || null,
        },
      }),
    },
    1200
  );

  if (statePath) {
    writeState(statePath, {
      ...state,
      dirtyFiles: 0,
      syncedThisTurn: false,
      remindedInTurn: false,
    });
  }

  return {};
}

async function main() {
  const mode = process.argv[2] || "";
  const payload = readStdinJson();
  let output = {};

  if (mode === "session-start") {
    output = await handleSessionStart(payload);
  } else if (mode === "post-tool") {
    output = handlePostToolUse(payload);
  } else if (mode === "stop") {
    output = await handleStop(payload);
  }

  process.stdout.write(JSON.stringify(output));
}

main().catch(() => {
  process.stdout.write("{}");
});
