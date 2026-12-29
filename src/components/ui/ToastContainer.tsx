"use client";

import React from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { CheckCircle2, X, AlertTriangle, Info, AlertCircle } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";

export const ToastContainer: React.FC = () => {
  const { tr } = useTranslation();
  const { toasts, removeToast } = useLinearStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 z-50 flex w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 flex-col items-center gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const tone =
          toast.type === "success"
            ? "border-emerald-500/35"
            : toast.type === "error"
              ? "border-rose-500/35"
              : toast.type === "warning"
                ? "border-amber-500/35"
                : "border-[#323642]";
        const getIcon = () => {
          switch (toast.type) {
            case "success":
              return <CheckCircle2 className="w-4 h-4 text-semantic-success shrink-0" />;
            case "error":
              return <AlertCircle className="w-4 h-4 text-priority-urgent shrink-0" />;
            case "warning":
              return <AlertTriangle className="w-4 h-4 text-priority-high shrink-0" />;
            default:
              return <Info className="w-4 h-4 text-primary shrink-0" />;
          }
        };

        return (
          <div
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
            aria-live={toast.type === "error" ? "assertive" : "polite"}
            aria-atomic="true"
            className={cn(
              "pointer-events-auto flex w-full items-center justify-between gap-3 rounded-full border bg-[#17191f]/95 px-4 py-2.5 text-xs shadow-2xl backdrop-blur-md animate-slide-up",
              tone
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {getIcon()}
              <div className="flex flex-col min-w-0">
                <span className="font-medium text-ink truncate">{toast.title}</span>
                {toast.description && (
                  <span className="text-ink-subtle text-[11px] truncate">{toast.description}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {toast.actionLabel && toast.actionHref && (
                <Link
                  href={toast.actionHref}
                  className="text-primary hover:text-primary-hover font-medium text-[11px] underline underline-offset-2"
                >
                  {toast.actionLabel}
                </Link>
              )}
              <button
                onClick={() => removeToast(toast.id)}
                type="button"
                aria-label={tr("Close notification", "Chiudi notifica")}
                className="text-ink-tertiary hover:text-ink transition-colors p-0.5 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
