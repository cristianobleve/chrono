#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";

const GLOBAL_CONFIG_PATH = path.join(os.homedir(), ".gemini", "config", "chrono.json");
const DEFAULT_CONNECTOR_MANIFEST_URL =
  process.env.CHRONO_CONNECTOR_UPDATE_URL ||
  "https://github.com/cristianobleve/chrono/releases/latest/download/connector-latest.json";
const BIN_NAME = process.platform === "win32" ? "chrono-connector.exe" : "chrono-connector";
const DEFAULT_TOOL_BIN_PATH = path.join(os.homedir(), ".gemini", "tools", "chrono", BIN_NAME);

function readWindowsRegistryConnectorPath() {
  if (process.platform !== "win32") return null;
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
    // Registry key optional
  }

  try {
    const uninstOut = execFileSync(
      "reg.exe",
      [
        "query",
        "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\com.cristianobleve.chrono",
        "/v",
        "InstallLocation",
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    );
    const match = uninstOut.match(/InstallLocation\s+REG_\w+\s+(.+)/i);
    if (match?.[1]) {
      const dir = match[1].trim().replace(/^"(.*)"$/, "$1");
      const candidate = path.join(dir, BIN_NAME);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  } catch {
    // Registry key optional
  }
  return null;
}

function resolveConnectorBinary(cwd) {
  const envBin = (process.env.CHRONO_CONNECTOR_BIN || "").trim();
  if (envBin && fs.existsSync(envBin)) {
    return envBin;
  }
  if (fs.existsSync(DEFAULT_TOOL_BIN_PATH)) {
    return DEFAULT_TOOL_BIN_PATH;
  }
  const { root } = findProjectRoot(cwd || process.cwd());
  const repoRelease = path.join(root, "tools", "chrono-connector", "target", "release", BIN_NAME);
  if (fs.existsSync(repoRelease)) {
    return repoRelease;
  }
  const regBin = readWindowsRegistryConnectorPath();
  if (regBin) {
    return regBin;
  }
  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    const localProg = path.join(process.env.LOCALAPPDATA, "Programs", "Chrono", BIN_NAME);
    if (fs.existsSync(localProg)) {
      return localProg;
    }
  }
  return null;
}

function loadGlobalConfig() {
  const envUrl = (process.env.CHRONO_API_URL || "").trim().replace(/\/+$/, "");
  const envConnectorUrl = (process.env.CHRONO_CONNECTOR_URL || "").trim().replace(/\/+$/, "");
  const envKey = (process.env.CHRONO_API_KEY || "").trim();
  const envWs = (process.env.CHRONO_WORKSPACE_ID || "").trim();
  const forceRemote = process.env.CHRONO_FORCE_REMOTE === "1";

  let fileCfg = {};
  if (fs.existsSync(GLOBAL_CONFIG_PATH)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(GLOBAL_CONFIG_PATH, "utf8"));
    } catch {
      fileCfg = {};
    }
  }

  return {
    baseUrl: envUrl || String(fileCfg.baseUrl || "https://chrono.cristianobleve.com").replace(/\/+$/, ""),
    connectorUrl: envConnectorUrl || String(fileCfg.connectorUrl || "http://127.0.0.1:4789").replace(/\/+$/, ""),
    preferConnector: fileCfg.preferConnector !== false && !forceRemote,
    strictLocalOnly: fileCfg.strictLocalOnly !== false,
    apiKey: envKey || String(fileCfg.apiKey || "").trim(),
    defaultWorkspaceId: envWs || String(fileCfg.defaultWorkspaceId || "").trim(),
  };
}

async function isConnectorHealthy(connectorUrl) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 500);
  try {
    const res = await fetch(`${connectorUrl}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function ensureConnectorRunning(connectorUrl, cwd) {
  if (await isConnectorHealthy(connectorUrl)) {
    return true;
  }
  const binPath = resolveConnectorBinary(cwd);
  if (!binPath) {
    throw new Error(
      `Rust connector binary not found. Run "npm run connector:install" or check ${DEFAULT_TOOL_BIN_PATH}`
    );
  }
  const child = spawn(binPath, [], {
    detached: true,
    windowsHide: true,
    stdio: "ignore",
  });
  child.unref();

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 100));
    if (await isConnectorHealthy(connectorUrl)) {
      return true;
    }
  }
  throw new Error(`Timed out waiting for Rust connector at ${connectorUrl}`);
}

function findProjectRoot(startDir) {
  let current = path.resolve(startDir || process.cwd());
  while (true) {
    if (fs.existsSync(path.join(current, ".chrono.json"))) {
      return { root: current, hasChronoFile: true };
    }
    if (fs.existsSync(path.join(current, ".git"))) {
      return { root: current, hasChronoFile: false };
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return { root: path.resolve(startDir || process.cwd()), hasChronoFile: false };
}

function loadLocalChronoConfig(cwd) {
  const { root, hasChronoFile } = findProjectRoot(cwd);
  const filePath = path.join(root, ".chrono.json");
  if (!hasChronoFile) {
    return { root, filePath, data: null };
  }
  try {
    return {
      root,
      filePath,
      data: JSON.parse(fs.readFileSync(filePath, "utf8")),
    };
  } catch {
    return { root, filePath, data: null };
  }
}

function getGitMetadata(rootDir) {
  const runGit = (args) => {
    try {
      return execFileSync("git", args, {
        cwd: rootDir,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      return "";
    }
  };

  const topLevel = runGit(["rev-parse", "--show-toplevel"]);
  const effectiveRoot = topLevel ? path.resolve(topLevel) : rootDir;
  const repoUrl = runGit(["remote", "get-url", "origin"]);
  const branch = runGit(["branch", "--show-current"]);
  const statusPorcelain = runGit(["status", "--porcelain"]);

  let pkgName = "";
  let pkgDesc = "";
  const pkgPath = path.join(effectiveRoot, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (typeof pkg.name === "string") pkgName = pkg.name;
      if (typeof pkg.description === "string") pkgDesc = pkg.description;
    } catch {
      // Ignore invalid package.json
    }
  }

  return {
    root: effectiveRoot,
    repoUrl: repoUrl || null,
    branch: branch || null,
    changedFiles: statusPorcelain ? statusPorcelain.split(/\r?\n/).filter(Boolean).length : 0,
    folderName: path.basename(effectiveRoot),
    pkgName: pkgName || null,
    pkgDesc: pkgDesc || null,
  };
}

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx !== -1) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(token);
    }
  }
  return { positional, flags };
}

function readJsonInput(flags) {
  if (typeof flags.file === "string") {
    return JSON.parse(fs.readFileSync(path.resolve(flags.file), "utf8"));
  }
  if (flags.stdin) {
    const raw = fs.readFileSync(0, "utf8");
    return JSON.parse(raw);
  }
  return null;
}

function readTextInput(flags, fieldName) {
  if (typeof flags.file === "string") {
    return fs.readFileSync(path.resolve(flags.file), "utf8");
  }
  if (typeof flags[fieldName] === "string") {
    return flags[fieldName];
  }
  if (flags.stdin) {
    return fs.readFileSync(0, "utf8");
  }
  return null;
}

async function apiRequest(cfg, apiPath, options = {}, flags = {}) {
  const wantsRemote = Boolean(flags.remote) || process.env.CHRONO_FORCE_REMOTE === "1";
  if (wantsRemote && cfg.strictLocalOnly) {
    throw new Error(
      "Modalita solo locale attiva nelle impostazioni del connettore (disattivala dal menu tray se vuoi usare --remote)"
    );
  }
  const useRemote = wantsRemote || !cfg.preferConnector;
  const targetBase = useRemote ? cfg.baseUrl : cfg.connectorUrl;

  if (!useRemote) {
    await ensureConnectorRunning(cfg.connectorUrl, flags.cwd);
  }

  if (!cfg.apiKey) {
    throw new Error(`Missing Chrono API key in ${GLOBAL_CONFIG_PATH} or CHRONO_API_KEY`);
  }

  const url = `${targetBase}${apiPath.startsWith("/") ? apiPath : `/${apiPath}`}`;
  const headers = {
    Authorization: `Bearer ${cfg.apiKey}`,
    ...(cfg.defaultWorkspaceId ? { "x-workspace-id": cfg.defaultWorkspaceId } : {}),
    ...(options.headers || {}),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 20000);
  try {
    const res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      throw new Error(json?.error || `HTTP ${res.status} from ${apiPath}`);
    }
    return json;
  } finally {
    clearTimeout(timeout);
  }
}

function detectMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".avif") return "image/avif";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".gif") return "image/gif";
  return "application/octet-stream";
}

function formatProjectSummary(snap) {
  const p = snap.project;
  const m = snap.metrics || {};
  const lines = [
    `Project: ${p.name} (${p.identifier}) [${p.status}]`,
    `Slug: ${p.slug} | ID: ${p.id}`,
    `Progress: ${m.overallPct ?? 0}% | Issues: ${m.openIssues ?? 0} open / ${m.doneIssues ?? 0} done | Milestones: ${m.completedMilestones ?? 0}/${m.totalMilestones ?? 0}`,
  ];
  if (snap.milestones?.length) {
    lines.push("Milestones:");
    for (const ms of snap.milestones.slice(0, 8)) {
      lines.push(`  - [${ms.completed ? "x" : " "}] ${ms.name} (${ms.id})`);
    }
  }
  const openIssues = (snap.issues || []).filter((i) => i.status !== "done" && i.status !== "canceled");
  if (openIssues.length) {
    lines.push("Open Issues:");
    for (const iss of openIssues.slice(0, 12)) {
      lines.push(`  - ${iss.identifier} [${iss.status}/${iss.priority}] ${iss.title}`);
    }
  }
  if (snap.updates?.length) {
    const latest = snap.updates[0];
    lines.push(`Latest Update (${latest.status}, ${latest.created_at}): ${latest.body.split(/\r?\n/)[0].slice(0, 140)}`);
  }
  return lines.join("\n");
}

async function resolveOrInitProject(cfg, cwd, flags = {}) {
  const local = loadLocalChronoConfig(cwd);
  if (local.data?.projectId && !flags.force) {
    return local;
  }
  const git = getGitMetadata(local.root);
  const name =
    (typeof flags.name === "string" && flags.name.trim()) ||
    git.pkgName ||
    git.folderName;
  const summary =
    (typeof flags.summary === "string" && flags.summary.trim()) ||
    git.pkgDesc ||
    null;

  const payload = {
    name,
    summary,
    repoUrl: git.repoUrl,
    localPath: git.root,
    status: typeof flags.status === "string" ? flags.status : "In Progress",
    createIfMissing: flags["no-create"] ? false : true,
  };

  const res = await apiRequest(
    cfg,
    "/api/v1/projects/resolve",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    flags
  );

  if (!res.project) {
    return { root: git.root, filePath: path.join(git.root, ".chrono.json"), data: null, resolved: res };
  }

  const chronoFile = {
    workspaceId: res.project.workspace_id,
    projectId: res.project.id,
    projectSlug: res.project.slug,
    identifier: res.project.identifier,
    externalRef: res.project.external_ref || null,
    repoUrl: res.project.repo_url || git.repoUrl || null,
  };
  const targetPath = path.join(git.root, ".chrono.json");
  fs.writeFileSync(targetPath, JSON.stringify(chronoFile, null, 2) + "\n", "utf8");

  return { root: git.root, filePath: targetPath, data: chronoFile, resolved: res };
}

async function main() {
  const cfg = loadGlobalConfig();
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const cmd = positional[0];
  const sub = positional[1];
  const cwd = typeof flags.cwd === "string" ? flags.cwd : process.cwd();
  flags.cwd = cwd;

  if (!cmd || cmd === "help" || flags.help) {
    console.log(
      [
        "Chrono CLI (Rust Connector Mode - Standalone AI Agent Tool)",
        "Commands:",
        "  whoami",
        "  connector [status|start|flush|reload|stop|config|update]",
        "  flush",
        "  init [--name ...] [--summary ...] [--status ...]",
        "  status [--json]",
        "  sync --file <sync.json> | --stdin",
        "  issue list [--status ...] [--search ...]",
        "  issue create [--title ...] [--status ...] [--priority ...] [--ext ...] [--parent ...] [--file <json>]",
        "  issue update <id-or-identifier> [--status ...] [--priority ...] [--title ...] [--pr ...] [--file <json>]",
        "  issue delete <id-or-identifier>",
        "  issue comment <id-or-identifier> --body ... | --file <md>",
        "  milestone list",
        "  milestone upsert --name ... [--completed true|false] [--date YYYY-MM-DD]",
        "  milestone update <milestone-id> [--name ...] [--completed true|false] [--date YYYY-MM-DD]",
        "  update --body ... [--status on_track|at_risk|off_track] [--file <md>]",
        "  media upload <file-or-url> [--kind cover|icon|avatar|attachment] [--format webp|png|jpeg] [--attach]",
      ].join("\n")
    );
    return;
  }

  if (cmd === "connector" || cmd === "daemon") {
    const action = sub || "status";
    if (action === "config") {
      const resolvedBin = resolveConnectorBinary(cwd);
      const healthy = await isConnectorHealthy(cfg.connectorUrl);
      console.log(
        JSON.stringify(
          {
            connectorUrl: cfg.connectorUrl,
            healthy,
            resolvedBinary: resolvedBin,
            defaultToolBinary: DEFAULT_TOOL_BIN_PATH,
            cliConfigPath: GLOBAL_CONFIG_PATH,
            defaultWorkspaceId: cfg.defaultWorkspaceId || null,
          },
          null,
          2
        )
      );
      return;
    }
    if (action === "start" || action === "status") {
      await ensureConnectorRunning(cfg.connectorUrl, cwd);
      const res = await fetch(`${cfg.connectorUrl}/connector/stats`);
      console.log(await res.text());
      return;
    }
    if (action === "flush") {
      await ensureConnectorRunning(cfg.connectorUrl, cwd);
      const res = await fetch(`${cfg.connectorUrl}/connector/flush`, { method: "POST" });
      console.log(await res.text());
      return;
    }
    if (action === "reload") {
      await ensureConnectorRunning(cfg.connectorUrl, cwd);
      const res = await fetch(`${cfg.connectorUrl}/connector/reload`, { method: "POST" });
      console.log(await res.text());
      return;
    }
    if (action === "stop") {
      const res = await fetch(`${cfg.connectorUrl}/connector/shutdown`, { method: "POST" });
      console.log(await res.text());
      return;
    }
    if (action === "update") {
      const checkOnly = Boolean(flags.check);
      const force = Boolean(flags.force);
      const manifestUrl =
        typeof flags.manifest === "string" && flags.manifest.trim()
          ? flags.manifest.trim()
          : undefined;
      const online = await isConnectorHealthy(cfg.connectorUrl);

      if (online) {
        const endpoint = checkOnly ? "/connector/update/check" : "/connector/update/apply";
        const res = await fetch(`${cfg.connectorUrl}${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ manifestUrl, force }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Connector update HTTP ${res.status}`);
        }
        if (!checkOnly && data.applied) {
          let restartedStats = null;
          for (let i = 0; i < 25; i++) {
            await new Promise((r) => setTimeout(r, 350));
            if (await isConnectorHealthy(cfg.connectorUrl)) {
              const stRes = await fetch(`${cfg.connectorUrl}/connector/stats`).catch(() => null);
              if (stRes?.ok) {
                restartedStats = await stRes.json().catch(() => null);
                break;
              }
            }
          }
          console.log(
            JSON.stringify(
              {
                success: true,
                applied: true,
                restarted: Boolean(restartedStats),
                currentVersion: restartedStats?.connectorVersion || data.update?.latestVersion || null,
                update: data.update,
              },
              null,
              2
            )
          );
          return;
        }
        console.log(JSON.stringify(data, null, 2));
        return;
      }

      // Offline daemon fallback: check manifest and install into ~/.gemini/tools/chrono/
      const targetUrl = manifestUrl || DEFAULT_CONNECTOR_MANIFEST_URL;
      const manRes = await fetch(targetUrl);
      if (!manRes.ok) {
        throw new Error(`Failed fetching manifest ${targetUrl} (HTTP ${manRes.status})`);
      }
      const manifest = await manRes.json();
      const plat = manifest.platforms?.["windows-x86_64"] || manifest;
      if (checkOnly) {
        console.log(JSON.stringify({ success: true, daemonRunning: false, manifest }, null, 2));
        return;
      }
      if (!plat?.url) {
        throw new Error("Manifest missing download URL for this platform");
      }
      const binRes = await fetch(plat.url);
      if (!binRes.ok) {
        throw new Error(`Failed downloading connector binary (HTTP ${binRes.status})`);
      }
      const binBuf = Buffer.from(await binRes.arrayBuffer());
      if (plat.sha256) {
        const digest = crypto.createHash("sha256").update(binBuf).digest("hex");
        if (digest.toLowerCase() !== String(plat.sha256).toLowerCase()) {
          throw new Error(`SHA-256 mismatch for connector binary (${digest})`);
        }
      }
      const targetDir = path.dirname(DEFAULT_TOOL_BIN_PATH);
      fs.mkdirSync(targetDir, { recursive: true });
      const tmpBin = `${DEFAULT_TOOL_BIN_PATH}.new`;
      fs.writeFileSync(tmpBin, binBuf);
      fs.renameSync(tmpBin, DEFAULT_TOOL_BIN_PATH);

      if (manifest.cli && typeof manifest.cli === "object") {
        for (const [name, entry] of Object.entries(manifest.cli)) {
          if (!["chrono.mjs", "chrono-hook.mjs", "chrono.cmd"].includes(name) || !entry?.url) {
            continue;
          }
          const cRes = await fetch(entry.url);
          if (!cRes.ok) continue;
          const cBuf = Buffer.from(await cRes.arrayBuffer());
          if (entry.sha256) {
            const cHash = crypto.createHash("sha256").update(cBuf).digest("hex");
            if (cHash.toLowerCase() !== String(entry.sha256).toLowerCase()) continue;
          }
          const cliDest = path.join(targetDir, name);
          const cliTmp = `${cliDest}.new`;
          fs.writeFileSync(cliTmp, cBuf);
          fs.renameSync(cliTmp, cliDest);
        }
      }
      console.log(
        JSON.stringify(
          {
            success: true,
            daemonRunning: false,
            installedVersion: manifest.version || null,
            binaryPath: DEFAULT_TOOL_BIN_PATH,
          },
          null,
          2
        )
      );
      return;
    }
    throw new Error(`Unknown connector action: ${action}`);
  }

  if (cmd === "flush") {
    await ensureConnectorRunning(cfg.connectorUrl, cwd);
    const res = await fetch(`${cfg.connectorUrl}/connector/flush`, { method: "POST" });
    console.log(await res.text());
    return;
  }

  if (cmd === "whoami") {
    const res = await apiRequest(cfg, "/api/v1/health", {}, flags);
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === "init") {
    const out = await resolveOrInitProject(cfg, cwd, flags);
    if (flags.json) {
      console.log(JSON.stringify(out.resolved, null, 2));
    } else if (out.data) {
      console.log(`${out.resolved?.created ? "Created and linked" : "Linked"}: ${out.data.identifier} (${out.data.projectSlug})`);
      console.log(`Config saved: ${out.filePath}`);
    } else {
      console.log("No matching Chrono project found.");
    }
    return;
  }

  if (cmd === "status") {
    const local = await resolveOrInitProject(cfg, cwd, { ...flags, "no-create": true });
    if (!local.data?.projectId) {
      throw new Error("Project not linked to Chrono yet. Run: chrono init");
    }
    const snap = await apiRequest(
      cfg,
      `/api/v1/projects/${encodeURIComponent(local.data.projectId)}?compact=1`,
      {},
      flags
    );
    if (flags.json) {
      console.log(JSON.stringify(snap, null, 2));
    } else {
      console.log(formatProjectSummary(snap));
    }
    return;
  }

  if (cmd === "sync") {
    const payload = readJsonInput(flags);
    if (!payload) throw new Error("Provide --file <sync.json> or --stdin");
    const local = await resolveOrInitProject(cfg, cwd, flags);
    const projectId = flags.project || local.data?.projectId;
    if (!projectId) throw new Error("Could not resolve projectId");

    const res = await apiRequest(
      cfg,
      `/api/v1/projects/${encodeURIComponent(projectId)}/sync`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
      flags
    );
    console.log(JSON.stringify({ success: true, synced: res.synced, metrics: res.metrics }, null, 2));
    return;
  }

  if (cmd === "issue") {
    if (sub === "list") {
      const local = loadLocalChronoConfig(cwd);
      const qs = new URLSearchParams();
      if (flags.project || local.data?.projectId) qs.set("projectId", String(flags.project || local.data.projectId));
      if (typeof flags.status === "string") qs.set("status", flags.status);
      if (typeof flags.priority === "string") qs.set("priority", flags.priority);
      if (typeof flags.search === "string") qs.set("search", flags.search);
      const res = await apiRequest(cfg, `/api/v1/issues?${qs.toString()}`, {}, flags);
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "create") {
      const jsonBody = readJsonInput(flags);
      const local = await resolveOrInitProject(cfg, cwd, flags);
      const body = jsonBody || {
        projectId: flags.project || local.data?.projectId,
        title: flags.title,
        description: readTextInput(flags, "desc") || flags.description || undefined,
        status: flags.status || "todo",
        priority: flags.priority || "medium",
        externalRef: flags.ext || undefined,
        parentExternalRef: flags.parent || undefined,
        milestoneName: flags.milestone || undefined,
        labels: typeof flags.labels === "string" ? flags.labels.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        estimate: flags.estimate ? Number(flags.estimate) : undefined,
        prUrl: typeof flags.pr === "string" ? flags.pr : undefined,
      };
      if (!body.projectId && local.data?.projectId) body.projectId = local.data.projectId;
      const res = await apiRequest(
        cfg,
        "/api/v1/issues",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
        flags
      );
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "update") {
      const issueRef = positional[2];
      if (!issueRef) throw new Error("Issue ID or identifier required");
      const jsonBody = readJsonInput(flags);
      const body = jsonBody || {};
      if (typeof flags.title === "string") body.title = flags.title;
      if (typeof flags.status === "string") body.status = flags.status;
      if (typeof flags.priority === "string") body.priority = flags.priority;
      if (typeof flags.desc === "string") body.description = flags.desc;
      if (typeof flags.ext === "string") body.externalRef = flags.ext;
      if (typeof flags.pr === "string") body.prUrl = flags.pr;
      const res = await apiRequest(
        cfg,
        `/api/v1/issues/${encodeURIComponent(issueRef)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
        flags
      );
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "delete") {
      const issueRef = positional[2];
      if (!issueRef) throw new Error("Issue ID or identifier required");
      const res = await apiRequest(
        cfg,
        `/api/v1/issues/${encodeURIComponent(issueRef)}`,
        { method: "DELETE" },
        flags
      );
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "comment") {
      const issueRef = positional[2];
      if (!issueRef) throw new Error("Issue ID or identifier required");
      const bodyText = readTextInput(flags, "body");
      if (!bodyText || !bodyText.trim()) throw new Error("Comment body is required (--body or --file)");
      const res = await apiRequest(
        cfg,
        `/api/v1/issues/${encodeURIComponent(issueRef)}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: bodyText.trim(),
            source: "agent",
          }),
        },
        flags
      );
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    throw new Error(`Unknown issue subcommand: ${sub || "(none)"}`);
  }

  if (cmd === "milestone") {
    if (sub === "update") {
      const milestoneId = positional[2];
      if (!milestoneId) throw new Error("Milestone ID required");
      const jsonBody = readJsonInput(flags);
      const body = jsonBody || {
        milestoneId,
        ...(typeof flags.name === "string" ? { name: flags.name } : {}),
        ...(flags.date !== undefined ? { targetDate: flags.date } : {}),
        ...(flags.completed !== undefined
          ? { completed: flags.completed === "true" || flags.completed === true }
          : {}),
        ...(flags.order !== undefined ? { sortOrder: Number(flags.order) } : {}),
      };
      if (!body.milestoneId) body.milestoneId = milestoneId;
      const res = await apiRequest(
        cfg,
        "/api/v1/milestones",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
        flags
      );
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    const local = await resolveOrInitProject(cfg, cwd, flags);
    const projectId = flags.project || local.data?.projectId;
    if (!projectId) throw new Error("Project not resolved");

    if (sub === "list") {
      const res = await apiRequest(cfg, `/api/v1/milestones?projectId=${encodeURIComponent(projectId)}`, {}, flags);
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "upsert") {
      const jsonBody = readJsonInput(flags);
      const body = jsonBody || {
        projectId,
        name: flags.name,
        targetDate: flags.date || undefined,
        completed: flags.completed === "true" || flags.completed === true ? true : flags.completed === "false" ? false : undefined,
        sortOrder: flags.order ? Number(flags.order) : undefined,
      };
      if (!body.projectId) body.projectId = projectId;
      const res = await apiRequest(
        cfg,
        "/api/v1/milestones",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
        flags
      );
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    throw new Error(`Unknown milestone subcommand: ${sub || "(none)"}`);
  }

  if (cmd === "update") {
    const local = await resolveOrInitProject(cfg, cwd, flags);
    const projectId = flags.project || local.data?.projectId;
    if (!projectId) throw new Error("Project not resolved");

    const bodyText = readTextInput(flags, "body");
    if (!bodyText || !bodyText.trim()) throw new Error("Update body is required (--body or --file)");

    const git = getGitMetadata(local.root);
    const res = await apiRequest(
      cfg,
      `/api/v1/projects/${encodeURIComponent(projectId)}/updates`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: bodyText.trim(),
          status: flags.status || "on_track",
          source: "agent",
          metadata: {
            branch: git.branch,
            changedFiles: git.changedFiles,
          },
        }),
      },
      flags
    );
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === "media" && sub === "upload") {
    const target = positional[2];
    if (!target) throw new Error("Provide a local image path or remote URL");

    const local = loadLocalChronoConfig(cwd);
    const kind = flags.kind || "attachment";
    const format = flags.format || "webp";
    const attachProjectId =
      flags.project || (flags.attach || kind === "cover" || kind === "icon" ? local.data?.projectId : undefined);

    if (/^https?:\/\//i.test(target)) {
      const res = await apiRequest(
        cfg,
        "/api/v1/media",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: target,
            kind,
            format,
            projectId: attachProjectId || undefined,
          }),
        },
        flags
      );
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    const absPath = path.resolve(target);
    if (!fs.existsSync(absPath)) {
      throw new Error(`File not found: ${absPath}`);
    }
    const fileBytes = fs.readFileSync(absPath);
    const form = new FormData();
    const blob = new Blob([fileBytes], { type: detectMimeType(absPath) });
    form.append("file", blob, path.basename(absPath));
    form.append("kind", String(kind));
    form.append("format", String(format));
    if (attachProjectId) form.append("projectId", String(attachProjectId));

    const res = await apiRequest(
      cfg,
      "/api/v1/media",
      {
        method: "POST",
        body: form,
      },
      flags
    );
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  throw new Error(`Unknown command: ${cmd}`);
}

main().catch((err) => {
  console.error(`[chrono] ${err?.message || err}`);
  process.exit(1);
});
