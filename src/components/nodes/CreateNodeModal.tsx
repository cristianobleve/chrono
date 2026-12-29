"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, Plus, Trash2, Workflow, X } from "lucide-react";
import { apiFetch } from "@/lib/cloudConfig";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import type { NodePluginCatalogEntry } from "@/lib/nodes/types";
import type { NodeConnection, NodeProviderId, NodeStepConfig, NodeWorkflow, Project } from "@/types";
import { useTranslation } from "@/i18n";

export interface CreateNodeModalProps {
  isOpen: boolean;
  workspaceId: string;
  catalog: NodePluginCatalogEntry[];
  connections: NodeConnection[];
  projects: Project[];
  onClose: () => void;
  onCreated: (node: NodeWorkflow, inboundToken?: string | null) => void;
}

export const CreateNodeModal: React.FC<CreateNodeModalProps> = ({
  isOpen,
  workspaceId,
  catalog,
  connections,
  projects,
  onClose,
  onCreated,
}) => {
  const { t, tr, tf } = useTranslation();
  const triggerPlugins = useMemo(
    () => catalog.filter((p) => p.triggers.length > 0),
    [catalog]
  );
  const actionPlugins = useMemo(
    () => catalog.filter((p) => p.actions.length > 0),
    [catalog]
  );

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState("");
  const [triggerProvider, setTriggerProvider] = useState<NodeProviderId>("chrono");
  const [triggerEvent, setTriggerEvent] = useState("issue.completed");
  const [triggerConnectionId, setTriggerConnectionId] = useState("");
  const [steps, setSteps] = useState<NodeStepConfig[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName("");
    setDescription("");
    setProjectId("");
    setTriggerProvider("chrono");
    setTriggerEvent("issue.completed");
    setTriggerConnectionId("");
    setSteps([
      {
        id: "step1",
        provider: "discord",
        action: "send_webhook_message",
        connectionId: "",
        params: {
          title: tr("Update {{issue.identifier}}", "Aggiornamento {{issue.identifier}}"),
          content: tr(
            "{{issue.title}} - status: {{issue.status}}",
            "{{issue.title}} - stato: {{issue.status}}"
          ),
        },
      },
    ]);
    setErrorMsg(null);
  }, [isOpen, tr]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedTriggerPlugin =
    triggerPlugins.find((p) => p.id === triggerProvider) || triggerPlugins[0];
  const triggerEvents = selectedTriggerPlugin?.triggers || [];
  const triggerConnections = connections.filter((c) => c.provider === triggerProvider);

  const handleChangeTriggerProvider = (nextProvider: NodeProviderId) => {
    setTriggerProvider(nextProvider);
    const plugin = triggerPlugins.find((p) => p.id === nextProvider);
    setTriggerEvent(plugin?.triggers[0]?.id || "");
    setTriggerConnectionId("");
  };

  const handleAddStep = () => {
    const nextIdx = steps.length + 1;
    setSteps((prev) => [
      ...prev,
      {
        id: `step${nextIdx}`,
        provider: "chrono",
        action: "upsert_issue",
        connectionId: "",
        params: {},
      },
    ]);
  };

  const handleUpdateStep = (idx: number, patch: Partial<NodeStepConfig>) => {
    setSteps((prev) =>
      prev.map((step, i) => (i === idx ? { ...step, ...patch } : step))
    );
  };

  const handleChangeStepProvider = (idx: number, nextProvider: NodeProviderId) => {
    const plugin = actionPlugins.find((p) => p.id === nextProvider);
    const firstAction = plugin?.actions[0];
    const defaults: Record<string, string | number | boolean | null> = {};
    for (const f of firstAction?.paramFields || []) {
      if (f.defaultValue !== undefined) defaults[f.name] = f.defaultValue;
    }
    const matchingConn = connections.find((c) => c.provider === nextProvider);
    handleUpdateStep(idx, {
      provider: nextProvider,
      action: firstAction?.id || "",
      connectionId: matchingConn?.id || "",
      params: defaults,
    });
  };

  const handleChangeStepAction = (idx: number, nextActionId: string) => {
    const step = steps[idx];
    const plugin = actionPlugins.find((p) => p.id === step.provider);
    const actionDef = plugin?.actions.find((a) => a.id === nextActionId);
    const defaults: Record<string, string | number | boolean | null> = {};
    for (const f of actionDef?.paramFields || []) {
      if (f.defaultValue !== undefined) defaults[f.name] = f.defaultValue;
    }
    handleUpdateStep(idx, { action: nextActionId, params: defaults });
  };

  const handleRemoveStep = (idx: number) => {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !triggerEvent || steps.length === 0) return;

    setSaving(true);
    setErrorMsg(null);
    try {
      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/nodes", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId,
          name: name.trim(),
          description: description.trim() || null,
          projectId: projectId || null,
          triggerProvider,
          triggerEvent,
          triggerConnectionId: triggerConnectionId || null,
          steps,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || tr("Failed to create Node.", "Creazione del Node non riuscita."));
        return;
      }
      onCreated(data.node, data.inboundToken || null);
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message || tr("Network error during creation.", "Errore di rete durante la creazione.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-node-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-[12px] bg-[#101014] border border-white/15 shadow-2xl overflow-hidden t-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-[#18191d] border border-white/10 flex items-center justify-center text-white shrink-0">
              <Workflow className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="create-node-modal-title" className="text-sm font-semibold text-white">
                {tr("New Automation Node", "Nuovo Node di Automazione")}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {tr(
                  "Connect an inbound or internal trigger to a sequence of actions across external apps.",
                  "Collega un trigger in ingresso o interno a una sequenza di azioni su app esterne."
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-[8px] text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-5 max-h-[78vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="node-name" className="text-xs font-medium text-zinc-300">
                {tr("Node Name", "Nome del Node")}
              </label>
              <input
                id="node-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr("Discord Notification + DDT Draft", "Notifica Discord + Bozza DDT")}
                className="h-9 px-3 rounded-[8px] bg-[#141519] border border-white/10 focus:border-white/30 text-xs text-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="node-project" className="text-xs font-medium text-zinc-300">
                {tr("Project scope (optional)", "Ambito progetto (opzionale)")}
              </label>
              <select
                id="node-project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="h-9 px-3 rounded-[8px] bg-[#141519] border border-white/10 focus:border-white/30 text-xs text-white focus:outline-none"
              >
                <option value="">{tr("All workspace projects", "Tutti i progetti del workspace")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.identifier ? `${p.identifier} - ${p.name}` : p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Trigger Section */}
          <div className="p-4 rounded-[10px] bg-[#141519] border border-white/10 flex flex-col gap-3">
            <span className="text-xs font-semibold text-white">
              {tr("1. When this happens (Trigger)", "1. Quando succede questo (Trigger)")}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="trigger-provider" className="text-[11px] text-zinc-400">
                  {tr("Source", "Sorgente")}
                </label>
                <select
                  id="trigger-provider"
                  value={triggerProvider}
                  onChange={(e) => handleChangeTriggerProvider(e.target.value as NodeProviderId)}
                  className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs text-white focus:outline-none"
                >
                  {triggerPlugins.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="trigger-event" className="text-[11px] text-zinc-400">
                  {tr("Event", "Evento")}
                </label>
                <select
                  id="trigger-event"
                  value={triggerEvent}
                  onChange={(e) => setTriggerEvent(e.target.value)}
                  className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs text-white focus:outline-none"
                >
                  {triggerEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {triggerConnections.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="trigger-conn" className="text-[11px] text-zinc-400">
                  {tr(
                    "Source connection (optional for webhook signature verification)",
                    "Connessione sorgente (opzionale per verifica firma webhook)"
                  )}
                </label>
                <select
                  id="trigger-conn"
                  value={triggerConnectionId}
                  onChange={(e) => setTriggerConnectionId(e.target.value)}
                  className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs text-white focus:outline-none"
                >
                  <option value="">
                    {tr("Use dedicated webhook token only", "Usa solo token webhook dedicato")}
                  </option>
                  {triggerConnections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Steps Section */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">
                {tf("2. Run in sequence ({{count}})", "2. Esegui in sequenza ({{count}})", {
                  count: steps.length,
                })}
              </span>
              <button
                type="button"
                onClick={handleAddStep}
                className="h-8 px-3 rounded-[8px] bg-[#18191d] hover:bg-[#22242a] border border-white/10 text-xs text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr("Add step", "Aggiungi step")}</span>
              </button>
            </div>

            {steps.map((step, idx) => {
              const plugin = actionPlugins.find((p) => p.id === step.provider) || actionPlugins[0];
              const actionDef =
                plugin?.actions.find((a) => a.id === step.action) || plugin?.actions[0];
              const matchingConns = connections.filter((c) => c.provider === step.provider);

              return (
                <div
                  key={`${step.id}-${idx}`}
                  className="p-4 rounded-[10px] bg-[#141519] border border-white/10 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-400">
                      Step {idx + 1}
                    </span>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveStep(idx)}
                        aria-label={tf("Remove step {{num}}", "Rimuovi step {{num}}", { num: idx + 1 })}
                        className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-zinc-400">
                        {tr("Target plugin", "Plugin destinazione")}
                      </label>
                      <select
                        value={step.provider}
                        onChange={(e) =>
                          handleChangeStepProvider(idx, e.target.value as NodeProviderId)
                        }
                        className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {actionPlugins.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-zinc-400">{tr("Action", "Azione")}</label>
                      <select
                        value={step.action}
                        onChange={(e) => handleChangeStepAction(idx, e.target.value)}
                        className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {(plugin?.actions || []).map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {actionDef?.requiresConnection && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-zinc-400">
                        {tr("Active connection", "Connessione attiva")}
                      </label>
                      {matchingConns.length === 0 ? (
                        <span className="text-[11px] text-amber-300">
                          {tf(
                            "No {{name}} connection saved. Connect it first in the Connections tab.",
                            "Nessuna connessione {{name}} salvata. Collegala prima nel tab Connessioni.",
                            { name: plugin?.name || "" }
                          )}
                        </span>
                      ) : (
                        <select
                          value={step.connectionId || ""}
                          onChange={(e) =>
                            handleUpdateStep(idx, { connectionId: e.target.value })
                          }
                          required
                          className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs text-white focus:outline-none"
                        >
                          <option value="">{tr("Select connection...", "Seleziona connessione...")}</option>
                          {matchingConns.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} {c.credentialHint ? `(${c.credentialHint})` : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {(actionDef?.paramFields || []).map((field) => {
                    const paramVal = step.params?.[field.name];
                    const stringVal =
                      paramVal !== undefined && paramVal !== null ? String(paramVal) : "";

                    return (
                      <div key={field.name} className="flex flex-col gap-1">
                        <label className="text-[11px] text-zinc-400">
                          {field.label}
                          {field.required && <span className="text-zinc-500 ml-1">*</span>}
                        </label>

                        {field.type === "textarea" ? (
                          <textarea
                            rows={2}
                            required={field.required}
                            value={stringVal}
                            onChange={(e) =>
                              handleUpdateStep(idx, {
                                params: { ...step.params, [field.name]: e.target.value },
                              })
                            }
                            placeholder={field.placeholder}
                            className="px-3 py-2 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs font-mono text-white focus:outline-none"
                          />
                        ) : field.type === "select" ? (
                          <select
                            value={stringVal || String(field.defaultValue || "")}
                            onChange={(e) =>
                              handleUpdateStep(idx, {
                                params: { ...step.params, [field.name]: e.target.value },
                              })
                            }
                            className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {(field.options || []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type === "number" ? "number" : "text"}
                            required={field.required}
                            value={stringVal}
                            onChange={(e) =>
                              handleUpdateStep(idx, {
                                params: {
                                  ...step.params,
                                  [field.name]:
                                    field.type === "number"
                                      ? Number(e.target.value)
                                      : e.target.value,
                                },
                              })
                            }
                            placeholder={field.placeholder}
                            className="h-9 px-3 rounded-[8px] bg-[#0e0f12] border border-white/10 text-xs font-mono text-white focus:outline-none"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-[8px] bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-3.5 rounded-[8px] text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="min-h-[38px] px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              {saving ? tr("Creating...", "Creazione...") : tr("Create Node", "Crea Node")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
