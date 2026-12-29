"use client";

import React, { useEffect, useRef, useState } from "react";
import { useLinearStore } from "@/store/useLinearStore";
import { useTranslation } from "@/i18n";
import { WorkspaceIcon } from "@/components/workspaces/WorkspaceIcon";
import { WORKSPACE_COLOR_PALETTES } from "@/components/workspaces/WorkspaceIconPicker";
import { hasRemoteApiBackend } from "@/lib/cloudConfig";
import { uploadMediaFile } from "@/lib/storage";
import { Check, Palette, Plus, Save, Upload, X } from "lucide-react";

export default function WorkspaceSettingsPage() {
  const { tr, tf } = useTranslation();
  const {
    workspace,
    workspaces,
    updateWorkspace,
    switchWorkspace,
    deleteWorkspace,
    setActiveModal,
    addToast,
  } = useLinearStore();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(workspace?.name || "");
  const [slug, setSlug] = useState(workspace?.slug || "");
  const [icon, setIcon] = useState(workspace?.icon || "chrono");
  const [iconBg, setIconBg] = useState(workspace?.iconBg || "#121419");
  const [iconColor, setIconColor] = useState(workspace?.iconColor || "#5e6ad2");
  const [logoUrl, setLogoUrl] = useState<string | null>(workspace?.logoUrl || null);

  const [showColorPicker, setShowColorPicker] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (workspace) {
      setName(workspace.name || "");
      setSlug(workspace.slug || "");
      setIcon(workspace.icon || "chrono");
      setIconBg(workspace.iconBg || "#121419");
      setIconColor(workspace.iconColor || "#5e6ad2");
      setLogoUrl(workspace.logoUrl || null);
      setConfirmDelete(false);
    }
  }, [workspace]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (file.size > 5 * 1024 * 1024) {
      addToast({
        title: tr("File too large", "File troppo grande"),
        description: tr("Selected image exceeds the 5 MB limit.", "L'immagine selezionata supera il limite di 5 MB."),
        type: "error",
      });
      return;
    }

    if (hasRemoteApiBackend()) {
      setIsUploadingLogo(true);
      try {
        const uploaded = await uploadMediaFile(file, { kind: "icon" });
        setLogoUrl(uploaded.url);
        if (workspace?.id) {
          updateWorkspace(workspace.id, { logoUrl: uploaded.url });
        }
        addToast({
          title: tr("Logo updated", "Logo aggiornato"),
          description: tr("The new workspace logo was optimized and saved.", "Il nuovo logo del workspace è stato ottimizzato e salvato."),
          type: "success",
        });
        return;
      } catch {
        addToast({
          title: tr("Upload failed", "Upload non riuscito"),
          description: tr("Unable to upload logo to the server.", "Impossibile caricare il logo sul server."),
          type: "error",
        });
      } finally {
        setIsUploadingLogo(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setLogoUrl(result);
      if (workspace?.id) {
        updateWorkspace(workspace.id, { logoUrl: result });
      }
      addToast({
        title: tr("Logo updated", "Logo aggiornato"),
        description: tr("The new workspace logo was saved locally.", "Il nuovo logo del workspace è stato salvato localmente."),
        type: "success",
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLogoUrl(null);
    if (workspace?.id) {
      updateWorkspace(workspace.id, { logoUrl: null });
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    addToast({
      title: tr("Logo removed", "Logo rimosso"),
      description: tr("Restored default workspace icon.", "Ripristinata l'icona predefinita del workspace."),
      type: "info",
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace?.id || !name.trim()) return;

    setIsSaving(true);
    try {
      const nextSlug =
        slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, "-")
          .replace(/^-|-$/g, "") ||
        name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-");

      updateWorkspace(workspace.id, {
        name: name.trim(),
        slug: nextSlug,
        icon,
        iconBg,
        iconColor,
        logoUrl,
      });

      addToast({
        title: tr("Changes saved", "Modifiche salvate"),
        description: tr("Workspace settings updated.", "Impostazioni del workspace aggiornate."),
        type: "success",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = () => {
    if (workspaces.length <= 1) {
      addToast({
        title: tr("Cannot delete", "Impossibile eliminare"),
        description: tr("You must keep at least one active workspace.", "Devi mantenere almeno un workspace attivo."),
        type: "error",
      });
      setConfirmDelete(false);
      return;
    }

    const removedName = workspace.name;
    deleteWorkspace(workspace.id);
    setConfirmDelete(false);
    addToast({
      title: tr("Workspace deleted", "Workspace eliminato"),
      description: tf('Workspace "{name}" has been removed.', 'Il workspace "{name}" è stato rimosso.', {
        name: removedName,
      }),
      type: "info",
    });
  };

  return (
    <div className="flex-1 w-full max-w-4xl p-6 md:p-10 flex flex-col gap-10 text-white select-none pb-28">
      <header className="flex items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-white">
            Workspace
          </h1>
          <p className="text-xs text-zinc-400">
            {tr("Configure name, identifier, and logo for the active workspace.", "Configura nome, identificativo e logo del workspace attivo.")}
          </p>
        </div>
      </header>

      <form onSubmit={handleSave} className="flex flex-col gap-8">
        <section className="flex flex-col divide-y divide-white/10 border border-white/10 rounded-[12px] bg-[#101014]">
          {/* Logo */}
          <div className="p-4 md:px-5 md:py-4 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs md:text-sm font-medium text-white">{tr("Logo and color", "Logo e colore")}</span>
              <span className="text-xs text-zinc-400">
                {tr("Square format recommended (256x256px)", "Formato quadrato consigliato (256x256px)")}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              <div className="relative group">
                <button
                  type="button"
                  disabled={isUploadingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  title={tr("Upload logo", "Carica logo")}
                  className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/10 hover:border-white/30 transition-colors cursor-pointer flex items-center justify-center bg-zinc-900 disabled:opacity-50"
                >
                  <WorkspaceIcon
                    icon={icon}
                    iconBg={iconBg}
                    iconColor={iconColor}
                    logoUrl={logoUrl}
                    name={name || "W"}
                    size="xl"
                    className="w-full h-full rounded-xl"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-xl">
                    <Upload className="w-4 h-4 text-white" />
                  </div>
                </button>

                {logoUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    title={tr("Remove logo", "Rimuovi logo")}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-800 hover:bg-zinc-700 border border-white/20 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer z-10"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {!logoUrl && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowColorPicker(!showColorPicker)}
                    title={tr("Icon color", "Colore icona")}
                    className="h-9 w-9 rounded-[8px] border border-white/10 bg-[#18191d] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Palette className="w-4 h-4" />
                  </button>

                  {showColorPicker && (
                    <div className="absolute right-0 top-11 z-20 p-2 rounded-lg bg-[#18191d] border border-white/10 shadow-xl flex items-center gap-1.5">
                      {WORKSPACE_COLOR_PALETTES.map((pal) => (
                        <button
                          key={pal.name}
                          type="button"
                          onClick={() => {
                            setIconBg(pal.bg);
                            setIconColor(pal.color);
                            setShowColorPicker(false);
                          }}
                          className="w-5 h-5 rounded-full border border-white/20 flex items-center justify-center cursor-pointer"
                          style={{ backgroundColor: pal.color }}
                        >
                          {iconColor === pal.color && <Check className="w-3 h-3 text-black stroke-[3]" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Name */}
          <div className="p-4 md:px-5 md:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <label htmlFor="ws-name" className="text-xs md:text-sm font-medium text-white">
              {tr("Workspace name", "Nome workspace")}
            </label>
            <input
              id="ws-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full md:max-w-xs h-9 px-3 rounded-[8px] bg-[#18191d] border border-white/10 text-xs text-white focus:outline-none focus:border-white/30 transition-colors"
            />
          </div>

          {/* Slug */}
          <div className="p-4 md:px-5 md:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <label htmlFor="ws-slug" className="text-xs md:text-sm font-medium text-white">
              {tr("Identifier slug", "Slug identificativo")}
            </label>
            <div className="w-full md:max-w-xs h-9 px-3 rounded-[8px] bg-[#18191d] border border-white/10 flex items-center text-xs text-zinc-500 focus-within:border-white/30 transition-colors">
              <span className="shrink-0 select-none font-mono text-[11px] text-zinc-500">
                /
              </span>
              <input
                id="ws-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="flex-1 bg-transparent text-white text-xs font-mono focus:outline-none pl-1"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="h-9 px-4 rounded-[8px] bg-white hover:bg-zinc-200 text-black font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? tr("Saving...", "Salvataggio...") : tr("Save changes", "Salva modifiche")}</span>
          </button>
        </div>
      </form>

      {/* Workspace List */}
      <section className="flex flex-col gap-3 pt-4 border-t border-white/10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-white">
            {tf("Your workspaces ({count})", "I tuoi workspace ({count})", { count: workspaces.length })}
          </h2>
          <button
            type="button"
            onClick={() => setActiveModal("new_workspace")}
            className="h-8 px-3 rounded-[8px] bg-[#18191d] hover:bg-[#202227] border border-white/10 text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("New workspace", "Nuovo workspace")}</span>
          </button>
        </div>

        <div className="rounded-[12px] border border-white/10 bg-[#101014] divide-y divide-white/10">
          {workspaces.map((ws) => {
            const isCurrent = ws.id === workspace?.id;
            return (
              <div
                key={ws.id}
                className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <WorkspaceIcon
                    icon={ws.icon}
                    iconBg={ws.iconBg}
                    iconColor={ws.iconColor}
                    logoUrl={ws.logoUrl}
                    name={ws.name}
                    size="sm"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-white truncate">{ws.name}</span>
                    <span className="text-[11px] font-mono text-zinc-500 truncate">/{ws.slug}</span>
                  </div>
                </div>

                {isCurrent ? (
                  <span className="px-2.5 py-1 rounded-[6px] bg-white/10 border border-white/15 text-[11px] font-medium text-white">
                    {tr("Active", "Attivo")}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchWorkspace(ws.id)}
                    className="h-8 px-3 rounded-[7px] bg-[#18191d] hover:bg-[#202227] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {tr("Switch", "Attiva")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Danger zone */}
      <section className="flex flex-col gap-3 pt-4 border-t border-white/10">
        <h2 className="text-sm font-medium text-white">{tr("Delete workspace", "Eliminazione workspace")}</h2>

        <div className="rounded-[12px] border border-white/10 bg-[#101014] p-4 md:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs md:text-sm font-medium text-white">
              {tf('Delete "{name}"', 'Elimina "{name}"', { name: workspace?.name })}
            </span>
            <span className="text-xs text-zinc-400">
              {tr("Permanently removes this workspace and all linked projects and tasks.", "Rimuove questo workspace, i progetti e i task collegati in modo definitivo.")}
            </span>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="h-9 px-3.5 rounded-[8px] border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-medium text-xs transition-colors cursor-pointer shrink-0 self-start md:self-auto"
            >
              {tr("Delete workspace", "Elimina workspace")}
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-9 px-3.5 rounded-[8px] bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                {tr("Confirm deletion", "Conferma eliminazione")}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="h-9 px-3 rounded-[8px] border border-white/10 bg-[#18191d] hover:bg-[#202227] text-zinc-300 text-xs transition-colors cursor-pointer"
              >
                {tr("Cancel", "Annulla")}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
