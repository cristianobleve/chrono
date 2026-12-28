import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const rootDir = process.cwd();

const tempMoves = [
  {
    src: path.join(rootDir, "src", "app", "api"),
    bak: path.join(rootDir, "src", "app", "_api_desktop_bak"),
    alwaysMove: true,
  },
  {
    src: path.join(rootDir, "src", "app", "auth"),
    bak: path.join(rootDir, "src", "app", "_auth_desktop_bak"),
    alwaysMove: true,
  },
  {
    src: path.join(rootDir, "src", "app", "media"),
    bak: path.join(rootDir, "src", "app", "_media_desktop_bak"),
    alwaysMove: true,
  },
  {
    src: path.join(rootDir, "src", "app", "clients", "[clientId]"),
    bak: path.join(rootDir, "src", "app", "clients", "_clientId_desktop_bak"),
    alwaysMove: false,
  },
  {
    src: path.join(rootDir, "src", "app", "nodes", "[nodeId]"),
    bak: path.join(rootDir, "src", "app", "nodes", "_nodeId_desktop_bak"),
    alwaysMove: false,
  },
];

function shouldParkDynamicRoute(dirPath) {
  const pagePath = path.join(dirPath, "page.tsx");
  if (!fs.existsSync(pagePath)) return true;
  const content = fs.readFileSync(pagePath, "utf8");
  return !content.includes("generateStaticParams");
}

const moved = [];

try {
  for (const item of tempMoves) {
    if (!fs.existsSync(item.src)) continue;
    if (item.alwaysMove || shouldParkDynamicRoute(item.src)) {
      if (fs.existsSync(item.bak)) {
        fs.rmSync(item.bak, { recursive: true, force: true });
      }
      fs.renameSync(item.src, item.bak);
      moved.push(item);
    }
  }

  console.log("[Desktop Build] Exporting Next.js static bundle for Tauri...");
  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_IS_DESKTOP: "true",
    },
  });
  console.log("[Desktop Build] Static export completed successfully in /out.");
} finally {
  for (let i = moved.length - 1; i >= 0; i -= 1) {
    const item = moved[i];
    if (fs.existsSync(item.bak) && !fs.existsSync(item.src)) {
      fs.renameSync(item.bak, item.src);
    }
  }
}
