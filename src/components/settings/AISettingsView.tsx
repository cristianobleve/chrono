"use client";

import React, { useEffect, useState } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { LinearSelect, SelectOption } from "@/components/ui/LinearSelect";
import { AVAILABLE_AI_MODELS, AIModelDefinition } from "@/lib/aiModels";
import { AgentDetailDrawer } from "@/components/settings/AgentDetailDrawer";
import { WorkspaceApiKeysSection } from "@/components/settings/WorkspaceApiKeysSection";
import { Check, Copy, Eye, EyeOff, SlidersHorizontal, Terminal } from "lucide-react";
import { useTranslation } from "@/i18n";

const PROVIDER_FIELDS = [
  { key: "gemini", label: "Google Gemini API Key", placeholder: "AIzaSy...", isSecret: true },
  { key: "claude", label: "Anthropic Claude API Key", placeholder: "sk-ant-...", isSecret: true },
  { key: "openai", label: "OpenAI API Key", placeholder: "sk-proj-...", isSecret: true },
  { key: "deepseek", label: "DeepSeek API Key", placeholder: "sk-...", isSecret: true },
  { key: "openrouter", label: "OpenRouter API Key", placeholder: "sk-or-v1-...", isSecret: true },
  { key: "ollama", label: "Ollama Local Host URL", labelIt: "URL Host Locale Ollama", placeholder: "http://localhost:11434", isSecret: false },
] as const;

export const AISettingsView: React.FC = () => {
  const { preferences, updatePreferences, addToast } = useLinearStore();
  const { tr, tf, isIt } = useTranslation();

  const [selectedModel, setSelectedModel] = useState(
    preferences.aiModel || "gemini-flash-lite-latest"
  );
  const [drawerModel, setDrawerModel] = useState<AIModelDefinition | null>(null);
  const [apiBaseUrl, setApiBaseUrl] = useState("https://chrono.cristianobleve.com/api/v1");
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  const apiKeys = preferences.apiKeys || {};
  const [keyState, setKeyState] = useState<{ [key: string]: string }>({
    gemini: apiKeys.gemini || preferences.geminiApiKey || "",
    claude: apiKeys.claude || "",
    openai: apiKeys.openai || "",
    deepseek: apiKeys.deepseek || "",
    openrouter: apiKeys.openrouter || "",
    ollama: apiKeys.ollama || "http://localhost:11434",
  });
  const [showKeys, setShowKeys] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      setApiBaseUrl(`${window.location.origin}/api/v1`);
    }
  }, []);

  const activeModelDef =
    AVAILABLE_AI_MODELS.find((m) => m.id === selectedModel) || AVAILABLE_AI_MODELS[0];

  const modelOptions: SelectOption[] = AVAILABLE_AI_MODELS.map((m) => ({
    value: m.id,
    label: `${m.name} (${m.provider})`,
    icon: m.icon,
  }));

  const handleUpdateKey = (provider: string, val: string) => {
    setKeyState((prev) => ({ ...prev, [provider]: val }));
  };

  const handleSaveAllKeys = () => {
    updatePreferences({
      aiModel: selectedModel,
      geminiApiKey: keyState.gemini.trim(),
      apiKeys: {
        ...(preferences.apiKeys || {}),
        ...keyState,
      },
    });
    addToast({
      title: tr("Agent configuration saved", "Configurazione agente salvata"),
      description: tf("Active model set to {name}.", "Modello attivo impostato su {name}.", {
        name: activeModelDef.name,
      }),
      type: "success",
    });
  };

  const handleCopyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(apiBaseUrl);
      setCopiedEndpoint(true);
      setTimeout(() => setCopiedEndpoint(false), 1800);
    } catch {}
  };

  return (
    <div className="flex-1 p-6 md:p-10 w-full max-w-4xl flex flex-col gap-10 text-ink select-none pb-24">
      <header className="flex flex-col gap-1 border-b border-white/10 pb-5">
        <h1 className="text-xl md:text-2xl font-semibold text-white tracking-tight">
          {tr("Agents and API", "Agenti e API")}
        </h1>
        <p className="text-xs text-zinc-400 max-w-[65ch]">
          {tr(
            "Manage REST tokens for Antigravity, CLI, and automated scripts, plus the LLM model used by Chrono Agent in the app.",
            "Gestisci i token REST per Antigravity, CLI e script automatici, piu il modello LLM usato da Chrono Agent in app."
          )}
        </p>
      </header>

      {/* 1. API Endpoint & Workspace API Keys FIRST */}
      <section className="flex flex-col gap-4 pb-8 border-b border-white/10">
        <div className="rounded-[12px] bg-[#101014] border border-white/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Terminal className="w-4 h-4 text-zinc-400 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-medium text-white">
                {tr("REST API v1 Endpoint", "Endpoint API REST v1")}
              </span>
              <code className="text-[11px] font-mono text-zinc-400 truncate">{apiBaseUrl}</code>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyEndpoint}
            className="h-8 px-3 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            {copiedEndpoint ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-zinc-400" />}
            <span>{copiedEndpoint ? tr("Copied", "Copiato") : tr("Copy URL", "Copia URL")}</span>
          </button>
        </div>

        <WorkspaceApiKeysSection />
      </section>

      {/* 2. Chrono Agent Model & Provider Credentials */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-medium text-white">
            {tr("In-app Chrono Agent", "Chrono Agent in-app")}
          </h2>
          <p className="text-xs text-zinc-400">
            {tr(
              "Choose the default model for Chrono operational chat and store its API keys in your browser.",
              "Scegli il modello predefinito per la chat operativa di Chrono e salva le relative chiavi API nel browser."
            )}
          </p>
        </div>

        <div className="rounded-[12px] bg-[#101014] border border-white/10 p-5 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[10px] bg-[#18191d] border border-white/10 flex items-center justify-center shrink-0">
                {activeModelDef.icon}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-semibold text-white truncate">{activeModelDef.name}</span>
                <span className="text-xs text-zinc-400 truncate">{activeModelDef.provider}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <LinearSelect
                options={modelOptions}
                value={selectedModel}
                onChange={setSelectedModel}
                align="right"
              />
              <button
                type="button"
                onClick={() => setDrawerModel(activeModelDef)}
                className="h-8 px-3 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 text-zinc-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
                <span>{tr("Prompt and endpoint", "Prompt e endpoint")}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PROVIDER_FIELDS.map((field) => {
              const inputId = `ai-key-${field.key}`;
              const visible = showKeys[field.key];
              const fieldLabel = isIt && "labelIt" in field ? field.labelIt : field.label;
              return (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <label htmlFor={inputId} className="text-xs font-medium text-zinc-300">
                    {fieldLabel}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id={inputId}
                      type={field.isSecret && !visible ? "password" : "text"}
                      value={keyState[field.key] || ""}
                      onChange={(e) => handleUpdateKey(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className="h-9 w-full bg-[#121316] border border-white/10 focus:border-white/30 text-white text-xs font-mono rounded-[8px] px-3 pr-9 focus:outline-none transition-colors"
                    />
                    {field.isSecret && (
                      <button
                        type="button"
                        onClick={() => setShowKeys((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                        aria-label={tf("Show or hide {label}", "Mostra o nascondi {label}", { label: fieldLabel })}
                        className="absolute right-2.5 text-zinc-500 hover:text-white cursor-pointer"
                      >
                        {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/10">
            <span className="text-[11px] text-zinc-500">
              {tr(
                "LLM keys entered here remain stored on the current device.",
                "Le chiavi LLM inserite qui restano salvate sul dispositivo corrente."
              )}
            </span>
            <button
              type="button"
              onClick={handleSaveAllKeys}
              className="h-9 px-4 bg-white hover:bg-zinc-200 text-zinc-950 text-xs rounded-[8px] font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              {tr("Save agent configuration", "Salva configurazione agente")}
            </button>
          </div>
        </div>
      </section>

      <AgentDetailDrawer model={drawerModel} onClose={() => setDrawerModel(null)} />
    </div>
  );
};
