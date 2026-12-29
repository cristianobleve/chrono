"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ProjectIconBadge } from "@/components/ui/ProjectIconBadge";
import {
  ICON_CATEGORIES,
  IconCategory,
  searchReicons,
} from "@/lib/icons/reiconRegistry";
import {
  Bolt,
  Check,
  Image as ImageIcon,
  Palette,
  Search,
  Upload,
  X,
} from "reicon-react";
import { cn } from "@/lib/utils";
import { hasRemoteApiBackend } from "@/lib/cloudConfig";
import { uploadMediaFile } from "@/lib/storage";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { RwNativeDialog } from "@/components/rework/SaaSPrimitives";
import { useTranslation } from "@/i18n";

export interface SupabaseIconAsset {
  path: string;
  name: string;
  kind: string;
  url: string;
}

export interface ColorPreset {
  id: string;
  name: string;
  bg: string;
  color: string;
}

export const COLOR_PRESETS: ColorPreset[] = [
  { id: "mono-dark", name: "Obsidian Mono", bg: "#18181b", color: "#f4f4f5" },
  { id: "white", name: "High Contrast", bg: "#ffffff", color: "#000000" },
  { id: "slate", name: "Obsidian Slate", bg: "#15171d", color: "#ffffff" },
  { id: "crimson", name: "Crimson Red", bg: "#2a0808", color: "#e53e3e" },
  { id: "violet", name: "Cyber Violet", bg: "#1e0b2b", color: "#c084fc" },
  { id: "emerald", name: "Emerald Mint", bg: "#062316", color: "#34d399" },
  { id: "cyan", name: "Electric Cyan", bg: "#061e26", color: "#38bdf8" },
  { id: "amber", name: "Solar Amber", bg: "#2b1c06", color: "#fbbf24" },
];

interface ProjectIconPickerProps {
  isOpen: boolean;
  onClose: () => void;
  icon?: string | null;
  iconBg?: string | null;
  iconColor?: string | null;
  projectName: string;
  supabaseAssets?: SupabaseIconAsset[];
  onSave: (customization: { icon: string; iconBg: string; iconColor: string }) => void;
}

export const ProjectIconPicker: React.FC<ProjectIconPickerProps> = ({
  isOpen,
  onClose,
  icon,
  iconBg,
  iconColor,
  projectName,
  supabaseAssets = [],
  onSave,
}) => {
  const { t, tr, tf } = useTranslation();
  const [selectedBg, setSelectedBg] = useState(iconBg || "#18181b");
  const [selectedColor, setSelectedColor] = useState(iconColor || "#f4f4f5");
  const [currentSelectedIcon, setCurrentSelectedIcon] = useState(
    icon && !icon.startsWith("http") && !icon.startsWith("/") && !icon.startsWith("data:")
      ? icon
      : "database"
  );
  const [imageUrl, setImageUrl] = useState(
    icon && (icon.startsWith("http") || icon.startsWith("/") || icon.startsWith("data:"))
      ? icon
      : ""
  );
  const [mode, setMode] = useState<"reicon" | "supabase" | "presets" | "image">("reicon");
  const [selectedCategory, setSelectedCategory] = useState<IconCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedBg(iconBg || "#18181b");
    setSelectedColor(iconColor || "#f4f4f5");
    setSearchQuery("");
    if (icon && (icon.startsWith("http") || icon.startsWith("/") || icon.startsWith("data:"))) {
      setImageUrl(icon);
    } else {
      setImageUrl("");
      setCurrentSelectedIcon(icon || "database");
    }
  }, [isOpen, icon, iconBg, iconColor]);

  const filteredIcons = useMemo(() => {
    return searchReicons(searchQuery, selectedCategory);
  }, [searchQuery, selectedCategory]);

  const supabaseIcons = useMemo(() => {
    const base = supabaseAssets.filter((a) => a.kind === "icon" || a.kind === "other");
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) => a.name.toLowerCase().includes(q));
  }, [supabaseAssets, searchQuery]);

  if (!isOpen) return null;

  const handleApplyPreset = (preset: ColorPreset) => {
    setSelectedBg(preset.bg);
    setSelectedColor(preset.color);
  };

  const handleSelectReicon = (iconId: string) => {
    setCurrentSelectedIcon(iconId);
    setImageUrl("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (hasRemoteApiBackend()) {
      setIsUploading(true);
      try {
        const uploaded = await uploadMediaFile(file, { kind: "icon" });
        setImageUrl(uploaded.url);
        setMode("image");
        return;
      } catch {
        // Fallback to local reader if cloud upload is unavailable
      } finally {
        setIsUploading(false);
      }
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (dataUrl) {
        setImageUrl(dataUrl);
        setMode("image");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = () => {
    onSave({
      icon: imageUrl.trim() ? imageUrl.trim() : currentSelectedIcon.trim() || "database",
      iconBg: selectedBg,
      iconColor: selectedColor,
    });
    onClose();
  };

  const categoryLabelMap: Record<IconCategory, string> = {
    all: tr("All (331)", "Tutte (331)"),
    dev: tr("Development (23)", "Sviluppo (23)"),
    design: tr("Design (33)", "Design (33)"),
    business: tr("Business (38)", "Business (38)"),
    security: tr("Security (28)", "Sicurezza (28)"),
    workflow: tr("Workflow (53)", "Attività (53)"),
    communication: tr("Communication (35)", "Comunicazione (35)"),
    system: tr("System (121)", "Sistema (121)"),
  };

  return (
    <RwNativeDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="rw-icon-picker-title"
      maxWidth="35rem"
      className="bg-[#14161c] p-5 sm:p-6 flex flex-col gap-4 select-none max-h-[86dvh] overflow-y-auto chrono-rework-scroll"
    >
      {/* Inline Header with Seamless Live Badge Preview (Zero nested boxes) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ProjectIconBadge
            size="lg"
            icon={imageUrl || currentSelectedIcon}
            iconBg={selectedBg}
            iconColor={selectedColor}
            name={projectName}
          />
          <div className="flex flex-col min-w-0">
            <h1
              id="rw-icon-picker-title"
              className="rw-font-display text-[15px] font-semibold text-[#f1f3f5] tracking-tight truncate"
            >
              {projectName || tr("Project icon", "Icona progetto")}
            </h1>
            <span className="text-[12px] text-[#8b92a1] truncate">
              {imageUrl
                ? tr("Custom image asset", "Asset immagine personalizzato")
                : tf("Active icon: {{icon}}", "Simbolo attivo: {{icon}}", {
                    icon: currentSelectedIcon,
                  })}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="w-7 h-7 rw-squircle-control text-[#6c727f] hover:text-[#f1f3f5] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X size={15} />
        </button>
      </div>

      {/* Flowless Mode Tray */}
      <div className="p-1 rw-squircle-tray grid grid-cols-4 gap-1 bg-[#181a21]">
        {[
          { id: "reicon" as const, label: tr("Icons", "Simboli"), icon: <Bolt size={13} /> },
          {
            id: "supabase" as const,
            label: `Media (${supabaseAssets.filter((a) => a.kind === "icon" || a.kind === "other").length})`,
            icon: <ImageIcon size={13} />,
          },
          { id: "presets" as const, label: tr("Colors", "Colori"), icon: <Palette size={13} /> },
          { id: "image" as const, label: tr("Upload", "Upload"), icon: <Upload size={13} /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={cn(
              "h-8 px-2 rw-squircle-control text-[12px] font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap",
              mode === tab.id
                ? "bg-[#252832] text-[#f1f3f5]"
                : "text-[#8b92a1] hover:text-[#f1f3f5]"
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Unified Filter Search (focused on open so close X does not receive autofocus ring) */}
      {(mode === "reicon" || mode === "supabase") && (
        <div className="relative flex items-center">
          <Search size={14} className="absolute left-3 text-[#6c727f] pointer-events-none" />
          <input
            type="text"
            autoFocus
            data-autofocus="true"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              mode === "supabase"
                ? tr("Filter assets on Supabase chrono-media...", "Filtra asset su Supabase chrono-media...")
                : tr(
                    "Search 331 icons (database, terminal, git, security)...",
                    "Cerca tra 331 simboli (database, terminal, git, security)..."
                  )
            }
            className="w-full h-9 pl-9 pr-3 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[12.5px] text-[#f1f3f5] placeholder:text-[#6c727f] focus:outline-none"
          />
        </div>
      )}

      {mode === "reicon" && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {ICON_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "px-2.5 py-1 rw-squircle-control text-[11.5px] whitespace-nowrap transition-colors cursor-pointer",
                    active
                      ? "bg-[#252832] text-[#f1f3f5] font-medium"
                      : "text-[#8b92a1] hover:text-[#f1f3f5] hover:bg-white/[0.045]"
                  )}
                >
                  {categoryLabelMap[cat.id] || cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-7 sm:grid-cols-8 gap-1 max-h-[208px] overflow-y-auto chrono-rework-scroll pr-1">
            {filteredIcons.map((item) => {
              const IconComp = item.component;
              const isSelected = currentSelectedIcon.toLowerCase() === item.id && !imageUrl;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.name}
                  onClick={() => handleSelectReicon(item.id)}
                  className={cn(
                    "h-9 rw-squircle-control flex items-center justify-center transition-colors cursor-pointer",
                    isSelected
                      ? "bg-[#f1f3f5] text-[#0c0d10]"
                      : "text-[#9ea4b0] hover:text-[#f1f3f5] hover:bg-white/[0.06]"
                  )}
                >
                  <IconComp size={17} color="currentColor" />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <label htmlFor="rw-custom-reicon-id" className="text-[11.5px] text-[#8b92a1] shrink-0">
              {tr("Manual icon ID", "Simbolo manuale")}
            </label>
            <input
              id="rw-custom-reicon-id"
              type="text"
              value={currentSelectedIcon}
              onChange={(e) => {
                setCurrentSelectedIcon(e.target.value);
                setImageUrl("");
              }}
              placeholder={tr("e.g. database, rocket, flame...", "Es. database, rocket, flame...")}
              className="flex-1 h-8 px-2.5 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[#f1f3f5] text-[12px] font-mono focus:outline-none"
            />
          </div>
        </div>
      )}

      {mode === "supabase" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[240px] overflow-y-auto chrono-rework-scroll pr-1">
          {supabaseIcons.length === 0 ? (
            <div className="col-span-full py-8 text-center text-[12px] text-[#8b92a1]">
              {tr(
                "No matching icon found in chrono-media. Upload one from Upload.",
                "Nessuna icona corrispondente su chrono-media. Caricala da Upload."
              )}
            </div>
          ) : (
            supabaseIcons.map((asset) => {
              const selected = imageUrl === asset.url;
              const resolved = resolveClientMediaUrl(asset.url) || asset.url;
              return (
                <button
                  key={asset.path}
                  type="button"
                  onClick={() => setImageUrl(asset.url)}
                  className={cn(
                    "p-2.5 rw-squircle-control flex flex-col items-center gap-2 cursor-pointer transition-colors",
                    selected
                      ? "bg-[#252832] ring-1 ring-[#f1f3f5]"
                      : "bg-[#191b22] hover:bg-[#21242d]"
                  )}
                >
                  <img
                    src={resolved}
                    alt={asset.name}
                    className="w-10 h-10 object-contain rounded-lg p-0.5"
                  />
                  <span className="text-[11px] text-[#d4d8e0] truncate w-full text-center">
                    {asset.name}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}

      {mode === "presets" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-2">
            {COLOR_PRESETS.map((p) => {
              const isSelected = selectedBg === p.bg && selectedColor === p.color;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  className={cn(
                    "h-13 py-3 rw-squircle-control flex flex-col items-center justify-center transition-all cursor-pointer",
                    isSelected
                      ? "ring-2 ring-[#f1f3f5]"
                      : "opacity-90 hover:opacity-100"
                  )}
                  style={{ backgroundColor: p.bg }}
                >
                  <span
                    className="text-[11px] font-medium leading-none truncate max-w-[84px]"
                    style={{ color: p.color }}
                  >
                    {p.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="flex flex-col gap-1.5">
              <label className="text-[11.5px] text-[#8b92a1]">{tr("Background (Hex)", "Sfondo (Hex)")}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label={tr("Choose background color", "Scegli colore sfondo")}
                  value={/^#[0-9a-f]{6}$/i.test(selectedBg) ? selectedBg : "#18181b"}
                  onChange={(e) => setSelectedBg(e.target.value)}
                  className="w-8 h-8 rounded-lg bg-transparent border-0 p-0 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  autoFocus
                  value={selectedBg}
                  onChange={(e) => setSelectedBg(e.target.value)}
                  className="w-full h-8 px-2.5 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[#f1f3f5] text-[12px] font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11.5px] text-[#8b92a1]">{tr("Icon (Hex)", "Simbolo (Hex)")}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label={tr("Choose icon color", "Scegli colore simbolo")}
                  value={/^#[0-9a-f]{6}$/i.test(selectedColor) ? selectedColor : "#f4f4f5"}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="w-8 h-8 rounded-lg bg-transparent border-0 p-0 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="w-full h-8 px-2.5 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[#f1f3f5] text-[12px] font-mono focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === "image" && (
        <div className="flex flex-col gap-3.5">
          <label className="border border-dashed border-[#323642] hover:border-[#4f5565] rw-squircle-control p-6 flex flex-col items-center justify-center gap-2 cursor-pointer bg-[#191b22]/75 transition-colors">
            <Upload size={18} className="text-[#9ea4b0]" />
            <span className="text-[12.5px] text-[#f1f3f5] font-medium">
              {isUploading
                ? tr("Optimizing icon...", "Ottimizzazione icona in corso...")
                : tr("Upload icon from device", "Carica icona dal dispositivo")}
            </span>
            <span className="text-[11px] text-[#6c727f]">
              {tr(
                "PNG, JPG, SVG or WebP saved automatically to chrono-media",
                "PNG, JPG, SVG o WebP con salvataggio automatico in chrono-media"
              )}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              disabled={isUploading}
              className="hidden"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="rw-icon-custom-url" className="text-[11.5px] text-[#8b92a1]">
              {tr("Direct image URL", "URL immagine diretto")}
            </label>
            <input
              id="rw-icon-custom-url"
              type="text"
              autoFocus
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder={tr("https://... or /chrono-icon.svg", "https://... o /chrono-icon.svg")}
              className="h-9 px-3 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[#f1f3f5] text-[12px] font-mono focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Flowless Footer (Zero horizontal divider bar) */}
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="h-8 px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors cursor-pointer"
        >
          {t.common.cancel}
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          className="h-8 px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold text-[12px] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Check size={14} strokeWidth={2.5} />
          <span>{tr("Save icon", "Salva icona")}</span>
        </button>
      </div>
    </RwNativeDialog>
  );
};
