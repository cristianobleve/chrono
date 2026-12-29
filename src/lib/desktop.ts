import { getRuntimeLanguage, trStatic } from "@/i18n/translator";

/**
 * Desktop integration layer for Chrono (Tauri 2.0).
 * Gracefully no-ops when running in standard web or browser environments.
 */

export function isDesktopApp(): boolean {
  if (typeof window === "undefined") return false;
  return "__TAURI_INTERNALS__" in window;
}

export type DesktopPlatform = "windows" | "macos" | "linux" | "unknown";

export function getClientPlatform(): DesktopPlatform {
  if (typeof window === "undefined" || typeof navigator === "undefined") return "unknown";
  const userAgent = navigator.userAgent.toLowerCase();
  if (userAgent.includes("mac") || userAgent.includes("darwin")) return "macos";
  if (userAgent.includes("win")) return "windows";
  if (userAgent.includes("linux")) return "linux";
  return "unknown";
}

export interface DesktopUpdateInfo {
  available: boolean;
  version?: string;
  body?: string;
  date?: string;
}

export interface DesktopRuntimeInfo {
  appVersion: string;
  installMode: "full" | "dashboard_only";
  connectorInstalled: boolean;
  connectorPath: string | null;
  connectorUrl: string;
}

export interface LocalConnectorHealth {
  reachable: boolean;
  mode?: string | null;
  offlineMode?: boolean | null;
  supabaseConfigured?: boolean | null;
  queuePending?: number | null;
}

export interface DesktopOAuthLoopbackSession {
  sessionId: string;
  redirectUrl: string;
  port: number;
}

export interface DesktopOAuthLoopbackResult {
  ok: boolean;
  code?: string | null;
  error?: string | null;
  errorDescription?: string | null;
}

export async function beginDesktopOAuthLoopback(): Promise<DesktopOAuthLoopbackSession> {
  if (!isDesktopApp()) {
    throw new Error(
      trStatic(
        "OAuth loopback is only available on Chrono Desktop.",
        "Loopback OAuth disponibile solo su Chrono Desktop."
      )
    );
  }
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<DesktopOAuthLoopbackSession>("begin_oauth_loopback", {
    lang: getRuntimeLanguage(),
  });
}

export async function completeDesktopOAuthLoopback(
  sessionId: string,
  authUrl: string
): Promise<DesktopOAuthLoopbackResult> {
  if (!isDesktopApp()) {
    throw new Error(
      trStatic(
        "OAuth loopback is only available on Chrono Desktop.",
        "Loopback OAuth disponibile solo su Chrono Desktop."
      )
    );
  }
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<DesktopOAuthLoopbackResult>("complete_oauth_loopback", {
    sessionId,
    authUrl,
  });
}

export async function cancelDesktopOAuthLoopback(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke<void>("cancel_oauth_loopback");
  } catch {
    // Ignore cleanup errors
  }
}

export async function getDesktopRuntimeInfo(): Promise<DesktopRuntimeInfo | null> {
  if (!isDesktopApp()) return null;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<DesktopRuntimeInfo>("get_desktop_runtime_info");
  } catch (err) {
    console.warn("[Desktop] Failed reading runtime info:", err);
    return null;
  }
}

export async function checkLocalConnector(addr?: string): Promise<LocalConnectorHealth> {
  if (isDesktopApp()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      return await invoke<LocalConnectorHealth>("check_local_connector", {
        addr: addr || null,
      });
    } catch {
      return { reachable: false };
    }
  }
  return { reachable: false };
}

export async function startLocalConnector(): Promise<{ ok: boolean; error?: string }> {
  if (!isDesktopApp()) {
    return { ok: false, error: "Disponibile solo nella app Desktop." };
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke<boolean>("start_local_connector");
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Avvio connettore locale non riuscito.",
    };
  }
}

export async function stopLocalConnector(): Promise<{ ok: boolean; error?: string }> {
  if (!isDesktopApp()) {
    return { ok: false, error: "Disponibile solo nella app Desktop." };
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke<boolean>("stop_local_connector");
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Arresto connettore locale non riuscito.",
    };
  }
}

export function openLocalConnectorUi(connectorUrl = "http://127.0.0.1:4789"): void {
  if (typeof window === "undefined") return;
  const cleanBase = connectorUrl.replace(/\/+$/, "");
  window.open(`${cleanBase}/ui`, "_blank", "noopener,noreferrer");
}

/**
 * Autostartup management
 */
export async function isAutostartEnabled(): Promise<boolean> {
  if (!isDesktopApp()) return false;
  try {
    const { isEnabled } = await import("@tauri-apps/plugin-autostart");
    return await isEnabled();
  } catch (err) {
    console.warn("[Desktop] Failed to check autostart status:", err);
    return false;
  }
}

export async function setAutostartEnabled(enabled: boolean): Promise<boolean> {
  if (!isDesktopApp()) return false;
  try {
    const { enable, disable, isEnabled } = await import("@tauri-apps/plugin-autostart");
    if (enabled) {
      await enable();
    } else {
      await disable();
    }
    return await isEnabled();
  } catch (err) {
    console.error("[Desktop] Failed to update autostart:", err);
    return false;
  }
}

/**
 * Native desktop notifications
 */
export async function sendDesktopNotification(title: string, body: string): Promise<boolean> {
  if (!isDesktopApp()) return false;
  try {
    const { isPermissionGranted, requestPermission, sendNotification } = await import("@tauri-apps/plugin-notification");
    let hasPermission = await isPermissionGranted();
    if (!hasPermission) {
      const permission = await requestPermission();
      hasPermission = permission === "granted";
    }
    if (hasPermission) {
      sendNotification({ title, body });
      return true;
    }
    return false;
  } catch (err) {
    console.warn("[Desktop] Failed to send desktop notification:", err);
    return false;
  }
}

/**
 * Desktop auto-updater
 */
export async function checkDesktopUpdate(): Promise<DesktopUpdateInfo> {
  if (!isDesktopApp()) return { available: false };
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (update && update.available) {
      return {
        available: true,
        version: update.version,
        body: update.body || undefined,
        date: update.date || undefined,
      };
    }
    return { available: false };
  } catch (err) {
    console.warn("[Desktop] Update check error:", err);
    return { available: false };
  }
}

export async function downloadAndInstallDesktopUpdate(): Promise<boolean> {
  if (!isDesktopApp()) return false;
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const { relaunch } = await import("@tauri-apps/plugin-process");
    const update = await check();
    if (update && update.available) {
      await update.downloadAndInstall();
      await relaunch();
      return true;
    }
    return false;
  } catch (err) {
    console.error("[Desktop] Failed to install update:", err);
    return false;
  }
}

/**
 * Window controls
 */
export async function minimizeDesktopWindow(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().minimize();
  } catch (err) {
    console.warn("[Desktop] Failed to minimize window:", err);
  }
}

export async function hideDesktopWindowToTray(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().hide();
  } catch (err) {
    console.warn("[Desktop] Failed to hide window to tray:", err);
  }
}

export async function quitDesktopApp(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    const { exit } = await import("@tauri-apps/plugin-process");
    await exit(0);
  } catch (err) {
    console.warn("[Desktop] Failed to exit desktop app:", err);
  }
}
