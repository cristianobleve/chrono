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
  {
    src: path.join(rootDir, ".env"),
    bak: path.join(rootDir, "._env_desktop_bak"),
    alwaysMove: true,
  },
  {
    src: path.join(rootDir, ".env.local"),
    bak: path.join(rootDir, "._env_local_desktop_bak"),
    alwaysMove: true,
  },
  {
    src: path.join(rootDir, ".env.development.local"),
    bak: path.join(rootDir, "._env_dev_local_desktop_bak"),
    alwaysMove: true,
  },
  {
    src: path.join(rootDir, ".env.production"),
    bak: path.join(rootDir, "._env_prod_desktop_bak"),
    alwaysMove: true,
  },
  {
    src: path.join(rootDir, ".env.production.local"),
    bak: path.join(rootDir, "._env_prod_local_desktop_bak"),
    alwaysMove: true,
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

  console.log("[Desktop Build] Exporting Next.js static bundle for Tauri (agnostic offline-first mode)...");
  const isolatedEnv = { ...process.env };
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_CHRONO_API_URL",
    "NEXT_PUBLIC_SITE_URL",
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_MEDIA_BASE_URL",
    "NEXT_PUBLIC_GOOGLE_PICKER_API_KEY",
    "NEXT_PUBLIC_GOOGLE_APP_ID",
    "NEXT_PUBLIC_INSTANCE_SLUG",
    "NEXT_PUBLIC_INSTANCE_NAME",
    "NEXT_PUBLIC_DISABLE_LANDING",
    "NEXT_PUBLIC_DEFAULT_THEME",
    "NEXT_PUBLIC_DEFAULT_PALETTE",
  ]) {
    delete isolatedEnv[key];
  }
  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...isolatedEnv,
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
