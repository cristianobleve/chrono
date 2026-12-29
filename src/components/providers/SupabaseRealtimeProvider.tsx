"use client";

import React, { useEffect, useState, useRef } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { supabaseSync } from "@/lib/supabaseSync";
import { supabase } from "@/lib/supabase";
import { isDesktopApp } from "@/lib/desktop";
import {
  getCloudConfig,
  hasNetworkConnection,
  isOfflineModeActive,
  isSupabaseConfigured,
  subscribeCloudConfig,
} from "@/lib/cloudConfig";
import { describeCron } from "@/lib/cronUtils";
import { normalizeStoredMediaUrl } from "@/lib/mediaUrl";
import { trStatic, useTranslation } from "@/i18n";

export const SupabaseRealtimeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  useTranslation();
  const pullFromSupabase = useLinearStore((s) => s.pullFromSupabase);
  const addToast = useLinearStore((s) => s.addToast);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const initialSyncRef = useRef(false);

  useEffect(() => {
    if (initialSyncRef.current) return;
    initialSyncRef.current = true;

    const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && typeof window !== "undefined") {
        if (window.location.pathname !== "/reset-password") {
          window.location.replace("/reset-password?recovery=1");
        }
      }
    });

    // 1. Hydrate desktop SQLite store first, then run cloud auth/sync when connected
    void (async () => {
      await useLinearStore.getState().bootstrapDesktopStorage();
      const cfg = getCloudConfig();
      if (isOfflineModeActive() || !isSupabaseConfigured()) {
        const offlineStatus =
          isDesktopApp() || cfg.mode === "local" || cfg.offlineMode ? "local" : "offline";
        useLinearStore.setState({ supabaseStatus: offlineStatus, isWorkspaceLoading: false });
        if (isDesktopApp() && cfg.mode === "local") {
          useLinearStore.getState().ensureLocalStandaloneWorkspace();
        }
        return;
      }

      if (typeof window !== "undefined") {
        const hash = window.location.hash;
        if (hash && hash.includes("access_token=")) {
          const hashParams = new URLSearchParams(hash.substring(1));
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          const hashType = hashParams.get("type");

          let isJwtRecovery = false;
          if (accessToken) {
            try {
              const payloadBase64 = accessToken.split(".")[1];
              if (payloadBase64) {
                const decoded = JSON.parse(atob(payloadBase64.replace(/-/g, "+").replace(/_/g, "/")));
                if (Array.isArray(decoded?.amr) && decoded.amr.some((entry: any) => entry?.method === "recovery")) {
                  isJwtRecovery = true;
                }
              }
            } catch (_) {}
          }

          if (accessToken && refreshToken) {
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });

            if (hashType === "recovery" || isJwtRecovery || window.location.pathname === "/reset-password") {
              window.location.replace("/reset-password?recovery=1");
              return;
            } else if (window.location.pathname === "/") {
              window.location.replace("/projects");
              return;
            }
          }
        }

        const searchParams = new URLSearchParams(window.location.search);
        const tokenHash = searchParams.get("token_hash");
        const queryType = searchParams.get("type");
        if (tokenHash && queryType === "recovery" && window.location.pathname !== "/reset-password") {
          window.location.replace(
            `/reset-password?recovery=1&token_hash=${encodeURIComponent(tokenHash)}&type=recovery`
          );
          return;
        }
      }

      const { data: { session } } = await supabase.auth.getSession();
      const authenticatedEmail = session?.user?.email?.toLowerCase();
      if (authenticatedEmail) {
        const state = useLinearStore.getState();
        const storedEmail = state.currentUser.email?.toLowerCase();

        // If local storage has data from a different user, purge everything immediately
        if (storedEmail && storedEmail !== authenticatedEmail) {
          useLinearStore.setState({
            workspaces: [],
            workspace: {
              id: "",
              identifier: "",
              internalId: "",
              name: "",
              slug: "",
              icon: "chrono",
              iconBg: "#121419",
              iconColor: "#5e6ad2",
              createdAt: "",
              updatedAt: "",
            },
            currentWorkspaceId: "",
            projects: [],
            issues: [],
            habits: [],
            tags: [],
            projectFolders: [],
            trash: [],
            timelineEvents: [],
            accounts: [],
            currentAccountId: session?.user?.id || "",
            currentUser: {
              id: session?.user?.id || "",
              name: session?.user?.user_metadata?.full_name || authenticatedEmail.split("@")[0],
              username: authenticatedEmail.split("@")[0],
              email: authenticatedEmail,
              role: "member",
            },
          });
        } else {
          const account = state.accounts.find((item) => item.email.toLowerCase() === authenticatedEmail);
          if (account) {
            useLinearStore.setState({
              currentAccountId: account.id,
              currentUser: {
                id: account.id,
                identifier: account.identifier,
                internalId: account.internalId,
                name: account.name,
                username: account.username,
                email: account.email,
                role: account.role,
                avatarUrl: normalizeStoredMediaUrl(account.avatarUrl) || undefined,
              },
            });
          } else if (session?.user) {
            const fallbackName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || authenticatedEmail.split("@")[0];
            useLinearStore.setState({
              currentAccountId: session.user.id,
              currentUser: {
                id: session.user.id,
                name: fallbackName,
                username: authenticatedEmail.split("@")[0],
                email: session.user.email || authenticatedEmail,
                role: "member",
              },
            });
          }
        }
      }

      // Initial fetch of remote Supabase data
      await pullFromSupabase();
    })();

    // 3. Setup Postgres Realtime Channel only when Cloud Mode is active
    let realtimeUnsubscribe: (() => void) | null = null;
    let realtimePullTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRealtimePull = () => {
      if (realtimePullTimer) clearTimeout(realtimePullTimer);
      realtimePullTimer = setTimeout(() => {
        realtimePullTimer = null;
        void pullFromSupabase();
      }, 1500);
    };

    const attachRealtime = () => {
      if (realtimeUnsubscribe) return;
      if (isOfflineModeActive() || !isSupabaseConfigured()) {
        return;
      }
      realtimeUnsubscribe = supabaseSync.subscribeToRealtime(
      // On Project Change
      (eventType, row) => {
        if (!row) return;
        const store = useLinearStore.getState();
        const userWsIds = new Set(store.workspaces.map((w) => w.id));

        // Strict guard: ignore project event if not in user's authorized workspaces
        if (!row.workspace_id || !userWsIds.has(row.workspace_id)) return;

        if (eventType === "INSERT") {
          const exists = store.projects.some((p) => p.id === row.id || p.slug === row.slug);
          if (!exists) {
            const formatted = {
              id: row.id,
              identifier: row.identifier || `PRJ-${store.projects.length + 1}`,
              internalId: row.internal_id || `prj_${row.id}`,
              workspaceId: row.workspace_id,
              teamId: row.team_id || "team-1",
              name: row.name,
              slug: row.slug,
              summary: row.summary || "",
              description: row.description || "",
              status: row.status || "Planned",
              priority: row.priority || "medium",
              leadId: row.lead_id,
              startDate: row.start_date,
              targetDate: row.target_date,
              icon: (row.icon ? normalizeStoredMediaUrl(row.icon) : null) || row.icon || "P",
              iconBg: (row.icon_bg ? normalizeStoredMediaUrl(row.icon_bg) : null) || row.icon_bg || "#121419",
              iconColor: row.icon_color || "#5e6ad2",
              iconSymbol: row.icon_symbol,
              iconShape: row.icon_shape || "squircle",
              coverUrl: normalizeStoredMediaUrl(row.cover_url),
              coverGradient: row.cover_gradient,
              parentProjectId: row.parent_project_id,
              createdAt: row.created_at || new Date().toISOString(),
              updatedAt: row.updated_at || new Date().toISOString(),
            };

            useLinearStore.setState({
              projects: [formatted, ...store.projects],
            });

            addToast({
              title: trStatic("New Project Received (Realtime)", "Nuovo Progetto Ricevuto (Realtime)"),
              description: trStatic(
                '"{name}" synced instantly via Supabase Cloud',
                '"{name}" sincronizzato istantaneamente via Supabase Cloud',
                { name: row.name }
              ),
              type: "info",
            });
          }
          scheduleRealtimePull();
        } else if (eventType === "UPDATE") {
          scheduleRealtimePull();
          useLinearStore.setState({
            projects: store.projects.map((p) => {
              if (p.id === row.id) {
                return {
                  ...p,
                  name: row.name ?? p.name,
                  slug: row.slug ?? p.slug,
                  status: row.status ?? p.status,
                  priority: row.priority ?? p.priority,
                  summary: row.summary ?? p.summary,
                  description: row.description ?? p.description,
                  targetDate: row.target_date ?? p.targetDate,
                  startDate: row.start_date ?? p.startDate,
                  coverUrl: row.cover_url !== undefined ? normalizeStoredMediaUrl(row.cover_url) : p.coverUrl,
                  coverGradient: row.cover_gradient ?? p.coverGradient,
                  icon: (row.icon !== undefined ? normalizeStoredMediaUrl(row.icon) : null) ?? row.icon ?? p.icon,
                  iconBg: (row.icon_bg !== undefined ? normalizeStoredMediaUrl(row.icon_bg) : null) ?? row.icon_bg ?? p.iconBg,
                  iconColor: row.icon_color ?? p.iconColor,
                  updatedAt: row.updated_at || new Date().toISOString(),
                };
              }
              return p;
            }),
          });
        } else if (eventType === "DELETE") {
          useLinearStore.setState({
            projects: store.projects.filter((p) => p.id !== row.id),
          });
        }
      },

      // On Issue Change
      (eventType, row) => {
        if (!row) return;
        const store = useLinearStore.getState();
        const userWsIds = new Set(store.workspaces.map((w) => w.id));

        // Strict guard: ignore issue event if not in user's authorized workspaces
        if (!row.workspace_id || !userWsIds.has(row.workspace_id)) return;

        if (eventType === "INSERT") {
          const exists = store.issues.some((i) => i.id === row.id || i.identifier === row.identifier);
          if (!exists) {
            const formatted = {
              id: row.id,
              identifier: row.identifier || `ISS-${store.issues.length + 1}`,
              internalId: row.internal_id || `iss_${row.id}`,
              workspaceId: row.workspace_id,
              teamId: row.team_id || "team-1",
              projectId: row.project_id,
              title: row.title,
              description: row.description || "",
              status: row.status || "todo",
              priority: row.priority || "none",
              dueDate: row.due_date,
              dueTime: row.due_time,
              reminderDate: row.reminder_date,
              reminderTime: row.reminder_time,
              recurrence: (row.recurrence && row.recurrence.startsWith("cron:")) ? "custom" : (row.recurrence || "none"),
              recurrenceDays: row.recurrence_days || [],
              cronExpression: (row.recurrence && row.recurrence.startsWith("cron:")) ? row.recurrence.replace("cron:", "") : null,
              cronHumanReadable: (row.recurrence && row.recurrence.startsWith("cron:")) ? describeCron(row.recurrence.replace("cron:", "")) : null,
              eisenhowerQuadrant: row.eisenhower_quadrant,
              labels: row.labels || [],
              tags: row.tags || [],
              estimate: row.estimate,
              sortOrder: row.sort_order || 1,
              blockedByIds: Array.isArray(row.blocked_by_ids) ? row.blocked_by_ids : [],
              attachments: Array.isArray(row.attachments)
                ? row.attachments.map((att: any) => ({
                    ...att,
                    url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
                  }))
                : [],
              prUrl: row.pr_url || null,
              completedAt: row.completed_at,
              createdAt: row.created_at || new Date().toISOString(),
              updatedAt: row.updated_at || new Date().toISOString(),
            };

            useLinearStore.setState({
              issues: [formatted, ...store.issues],
            });
          }
        } else if (eventType === "UPDATE") {
          useLinearStore.setState({
            issues: store.issues.map((i) => {
              if (i.id === row.id) {
                return {
                  ...i,
                  title: row.title ?? i.title,
                  status: row.status ?? i.status,
                  priority: row.priority ?? i.priority,
                  description: row.description ?? i.description,
                  dueDate: row.due_date ?? i.dueDate,
                  dueTime: row.due_time ?? i.dueTime,
                  completedAt: row.completed_at ?? i.completedAt,
                  eisenhowerQuadrant: row.eisenhower_quadrant ?? i.eisenhowerQuadrant,
                  labels: row.labels ?? i.labels,
                  tags: row.tags ?? i.tags,
                  estimate: row.estimate ?? i.estimate,
                  blockedByIds: Array.isArray(row.blocked_by_ids) ? row.blocked_by_ids : i.blockedByIds,
                  attachments: Array.isArray(row.attachments)
                    ? row.attachments.map((att: any) => ({
                        ...att,
                        url: att?.url ? normalizeStoredMediaUrl(att.url) || att.url : att?.url,
                      }))
                    : i.attachments,
                  prUrl: row.pr_url !== undefined ? row.pr_url : i.prUrl,
                  updatedAt: row.updated_at || new Date().toISOString(),
                };
              }
              return i;
            }),
          });
        } else if (eventType === "DELETE") {
          useLinearStore.setState({
            issues: store.issues.filter((i) => i.id !== row.id),
          });
        }
      },

      // On Workspace Change
      (eventType, row) => {
        if (!row) return;
        const store = useLinearStore.getState();

        if (eventType === "INSERT") {
          // Never blindly add workspaces. Refresh from server to verify explicit membership!
          scheduleRealtimePull();
        } else if (eventType === "UPDATE") {
          if (!store.workspaces.some((w) => w.id === row.id)) return;
          useLinearStore.setState({
            workspaces: store.workspaces.map((w) => {
              if (w.id === row.id) {
                return {
                  ...w,
                  name: row.name ?? w.name,
                  slug: row.slug ?? w.slug,
                  icon: row.icon ?? w.icon,
                  iconBg: row.icon_bg ?? w.iconBg,
                  iconColor: row.icon_color ?? w.iconColor,
                  plan: row.plan ?? w.plan,
                  updatedAt: row.updated_at || new Date().toISOString(),
                };
              }
              return w;
            }),
          });
        } else if (eventType === "DELETE") {
          if (!store.workspaces.some((w) => w.id === row.id)) return;
          const remaining = store.workspaces.filter((w) => w.id !== row.id);
          useLinearStore.setState({
            workspaces: remaining,
          });
          if (store.currentWorkspaceId === row.id) {
            scheduleRealtimePull();
          }
        }
      },

      // On Workspace Invitation Change (Realtime stream)
      (eventType, row) => {
        if (!row) return;
        console.log("[Supabase Realtime] Invitation event received:", eventType, row);
        window.dispatchEvent(new CustomEvent("chrono:invitations-changed", { detail: { eventType, row } }));
        scheduleRealtimePull();

        const currentUserEmail = useLinearStore.getState().currentUser.email?.toLowerCase();
        if (eventType === "INSERT" && row.email && currentUserEmail === row.email.toLowerCase()) {
          addToast({
            title: trStatic("New Invitation Received", "Nuovo Invito Ricevuto"),
            description: trStatic(
              "You received a workspace invitation with role {role}.",
              "Hai ricevuto un invito al workspace con ruolo {role}.",
              { role: row.role }
            ),
            type: "info",
          });
        }
      },

      // On Workspace Member Change (Realtime stream)
      (eventType, row) => {
        if (!row) return;
        console.log("[Supabase Realtime] Member event received:", eventType, row);
        window.dispatchEvent(new CustomEvent("chrono:members-changed", { detail: { eventType, row } }));
        scheduleRealtimePull();
      },

      // On Workspace Notification Change (Realtime stream)
      (eventType, row) => {
        if (!row) return;
        console.log("[Supabase Realtime] Notification event received:", eventType, row);
        window.dispatchEvent(new CustomEvent("chrono:notifications-changed", { detail: { eventType, row } }));
      },

      // On Any Database Modification (Global Streaming)
      (table, eventType, row) => {
        window.dispatchEvent(new CustomEvent("chrono:realtime-change", { detail: { table, eventType, row } }));
      }
    );

    setIsSubscribed(true);
    };

    attachRealtime();

    const syncRealtimeConnection = () => {
      const cfg = getCloudConfig();
      if (isOfflineModeActive() || !isSupabaseConfigured()) {
        if (realtimeUnsubscribe) {
          realtimeUnsubscribe();
          realtimeUnsubscribe = null;
        }
        setIsSubscribed(false);
        useLinearStore.setState({
          supabaseStatus:
            isDesktopApp() || cfg.mode === "local" || cfg.offlineMode ? "local" : "offline",
        });
        if (isDesktopApp() && cfg.mode === "local") {
          useLinearStore.getState().ensureLocalStandaloneWorkspace();
        }
      } else if (cfg.mode === "cloud" && !cfg.offlineMode && hasNetworkConnection()) {
        attachRealtime();
        void pullFromSupabase();
      }
    };

    const unsubscribeCloudCfg = subscribeCloudConfig(syncRealtimeConnection);
    if (typeof window !== "undefined") {
      window.addEventListener("online", syncRealtimeConnection);
      window.addEventListener("offline", syncRealtimeConnection);
    }

    return () => {
      authSubscription.unsubscribe();
      unsubscribeCloudCfg();
      if (typeof window !== "undefined") {
        window.removeEventListener("online", syncRealtimeConnection);
        window.removeEventListener("offline", syncRealtimeConnection);
      }
      if (realtimePullTimer) {
        clearTimeout(realtimePullTimer);
      }
      if (realtimeUnsubscribe) {
        realtimeUnsubscribe();
        realtimeUnsubscribe = null;
      }
    };
  }, [pullFromSupabase, addToast]);

  return <>{children}</>;
};
