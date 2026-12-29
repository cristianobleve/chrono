"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Image as ImageIcon,
  Loader2,
  Palette,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch, hasRemoteApiBackend } from "@/lib/cloudConfig";
import { uploadMediaFile } from "@/lib/storage";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { UnsplashPhotoSkeleton } from "@/components/ui/Skeleton";
import { RwNativeDialog } from "@/components/rework/SaaSPrimitives";
import { useOptionalCookieConsent } from "@/components/privacy/ConsentProvider";
import { dispatchOpenCookiePreferences, hasConsent } from "@/lib/privacy/consent";
import { useTranslation } from "@/i18n";

export interface SupabaseCoverAsset {
  path: string;
  name: string;
  kind: string;
  url: string;
}

export interface CoverPreset {
  id: string;
  title: string;
  url: string;
  thumbUrl?: string;
  author: string;
  authorUrl?: string;
}

export interface GradientPreset {
  id: string;
  title: string;
  gradient: string;
}

export const INITIAL_UNSPLASH_COVERS: CoverPreset[] = [
  {
    id: "unsplash-1",
    title: "Abstract Neon Waves",
    url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=70",
    author: "Milad Fakurian",
    authorUrl: "https://unsplash.com/@fakurian",
  },
  {
    id: "unsplash-2",
    title: "Deep Space Nebula",
    url: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=400&q=70",
    author: "NASA",
    authorUrl: "https://unsplash.com/@nasa",
  },
  {
    id: "unsplash-3",
    title: "Cyberpunk Geometry",
    url: "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=70",
    author: "Google DeepMind",
    authorUrl: "https://unsplash.com/@googledeepmind",
  },
  {
    id: "unsplash-4",
    title: "Dark Minimal Architecture",
    url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=70",
    author: "Simone Hutsch",
    authorUrl: "https://unsplash.com/@heysupersimi",
  },
  {
    id: "unsplash-5",
    title: "Cybernetic Mesh Fluid",
    url: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=400&q=70",
    author: "DeepMind AI",
    authorUrl: "https://unsplash.com/@googledeepmind",
  },
  {
    id: "unsplash-6",
    title: "Aurora Night Glow",
    url: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=400&q=70",
    author: "Jonatan Pie",
    authorUrl: "https://unsplash.com/@jonatanpie",
  },
  {
    id: "unsplash-7",
    title: "Obsidian Mountain Mist",
    url: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=400&q=70",
    author: "Benjamin Davies",
    authorUrl: "https://unsplash.com/@bendavisual",
  },
  {
    id: "unsplash-8",
    title: "Abstract Carbon Waves",
    url: "https://images.unsplash.com/photo-1557682250-33bd709cbe85?auto=format&fit=crop&w=1600&q=80",
    thumbUrl: "https://images.unsplash.com/photo-1557682250-33bd709cbe85?auto=format&fit=crop&w=400&q=70",
    author: "Codioful",
    authorUrl: "https://unsplash.com/@codioful",
  },
];

export const SEARCH_TOPIC_CHIPS = [
  { label: "All", query: "" },
  { label: "Dark Abstract", query: "dark minimal abstract" },
  { label: "3D Geometry", query: "abstract 3d geometric" },
  { label: "Minimalist", query: "dark architecture monochrome" },
  { label: "Nature Dusk", query: "mountains night dark" },
  { label: "Tech Neon", query: "cyberpunk neon dark" },
  { label: "Liquid Glass", query: "liquid mesh gradient" },
];

export const GRADIENT_PRESETS: GradientPreset[] = [
  { id: "grad-obsidian", title: "Obsidian Slate", gradient: "linear-gradient(135deg, #09090b 0%, #1c1e26 50%, #27272a 100%)" },
  { id: "grad-indigo", title: "Linear Indigo", gradient: "linear-gradient(135deg, #0b1121 0%, #1e1b4b 50%, #312e81 100%)" },
  { id: "grad-emerald", title: "Forest Emerald", gradient: "linear-gradient(135deg, #022c22 0%, #064e3b 50%, #047857 100%)" },
  { id: "grad-crimson", title: "Crimson Velvet", gradient: "linear-gradient(135deg, #1f0606 0%, #450a0a 50%, #7f1d1d 100%)" },
  { id: "grad-amber", title: "Solar Amber", gradient: "linear-gradient(135deg, #1c1204 0%, #451a03 50%, #78350f 100%)" },
  { id: "grad-cyan", title: "Deep Abyss", gradient: "linear-gradient(135deg, #08121e 0%, #0c4a6e 50%, #0369a1 100%)" },
];

interface ProjectCoverPickerProps {
  isOpen: boolean;
  onClose: () => void;
  currentCoverUrl?: string | null;
  currentCoverGradient?: string | null;
  supabaseAssets?: SupabaseCoverAsset[];
  onSave: (cover: { coverUrl: string | null; coverGradient: string | null }) => void;
}

export const ProjectCoverPicker: React.FC<ProjectCoverPickerProps> = ({
  isOpen,
  onClose,
  currentCoverUrl,
  currentCoverGradient,
  supabaseAssets = [],
  onSave,
}) => {
  const { t, tr, tf } = useTranslation();
  const consentCtx = useOptionalCookieConsent();
  const thirdPartyAllowed = consentCtx
    ? consentCtx.consent.categories.third_party
    : hasConsent("third_party");
  const [selectedUrl, setSelectedUrl] = useState<string | null>(currentCoverUrl || null);
  const [selectedGradient, setSelectedGradient] = useState<string | null>(currentCoverGradient || null);
  const [activeTab, setActiveTab] = useState<"supabase" | "unsplash" | "gradients" | "custom">(
    supabaseAssets.length > 0 ? "supabase" : thirdPartyAllowed ? "unsplash" : "gradients"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeChipQuery, setActiveChipQuery] = useState("");
  const [customInputUrl, setCustomInputUrl] = useState("");
  const [photos, setPhotos] = useState<CoverPreset[]>(INITIAL_UNSPLASH_COVERS);
  const [isSearching, setIsSearching] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedUrl(currentCoverUrl || null);
    setSelectedGradient(currentCoverGradient || null);
    setUploadNotice(null);
    setSearchQuery("");
    if (currentCoverUrl) {
      const normalizedCurrent = resolveClientMediaUrl(currentCoverUrl) || currentCoverUrl;
      const inSupabase = supabaseAssets.some(
        (a) => a.url === currentCoverUrl || (resolveClientMediaUrl(a.url) || a.url) === normalizedCurrent
      );
      setActiveTab(inSupabase ? "supabase" : thirdPartyAllowed ? "unsplash" : "custom");
    } else if (currentCoverGradient) {
      setActiveTab("gradients");
    } else {
      setActiveTab(supabaseAssets.length > 0 ? "supabase" : thirdPartyAllowed ? "unsplash" : "gradients");
    }
  }, [isOpen, currentCoverUrl, currentCoverGradient, supabaseAssets, thirdPartyAllowed]);

  const performSearch = async (query: string) => {
    if (!thirdPartyAllowed) {
      return;
    }
    if (!query.trim()) {
      setPhotos(INITIAL_UNSPLASH_COVERS);
      return;
    }
    setIsSearching(true);
    try {
      const res = await apiFetch(`/api/unsplash/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (data.photos && Array.isArray(data.photos)) {
        setPhotos(data.photos);
      }
    } catch (err) {
      console.error("Failed to fetch unsplash photos", err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    if (activeTab === "unsplash") {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        void performSearch(val);
      }, 450);
    }
  };

  const handleChipClick = (chip: { label: string; query: string }) => {
    setActiveChipQuery(chip.query);
    setSearchQuery(chip.query);
    if (!chip.query) {
      setPhotos(INITIAL_UNSPLASH_COVERS);
    } else {
      void performSearch(chip.query);
    }
  };

  const supabaseCovers = useMemo(() => {
    const base = supabaseAssets.filter(
      (a) => a.kind === "cover" || a.kind === "other" || a.kind === "attachment"
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q || activeTab !== "supabase") return base;
    return base.filter((a) => a.name.toLowerCase().includes(q));
  }, [supabaseAssets, searchQuery, activeTab]);

  if (!isOpen) return null;

  const handleSelectImage = (url: string) => {
    setSelectedUrl(url);
    setSelectedGradient(null);
  };

  const handleSelectGradient = (gradient: string) => {
    setSelectedGradient(gradient);
    setSelectedUrl(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNotice(null);

    if (hasRemoteApiBackend()) {
      setIsUploading(true);
      try {
        const uploaded = await uploadMediaFile(file, { kind: "cover" });
        setSelectedUrl(uploaded.url);
        setSelectedGradient(null);
        if (typeof uploaded.savingsPct === "number" && uploaded.savingsPct > 0) {
          setUploadNotice(
            tf("Optimized to WebP (-{{pct}}%)", "Ottimizzata in WebP (-{{pct}}%)", {
              pct: uploaded.savingsPct,
            })
          );
        }
        return;
      } catch (err: any) {
        setUploadNotice(
          err?.message ||
            tr("Cloud upload failed, using local preview", "Upload cloud fallito, uso anteprima locale")
        );
      } finally {
        setIsUploading(false);
      }
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const rawDataUrl = uploadEvent.target?.result as string;
      if (!rawDataUrl) return;

      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 1600;
        let width = img.width;
        let height = img.height;

        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/webp", 0.85);
          setSelectedUrl(compressed);
          setSelectedGradient(null);
        } else {
          setSelectedUrl(rawDataUrl);
          setSelectedGradient(null);
        }
      };
      img.onerror = () => {
        setSelectedUrl(rawDataUrl);
        setSelectedGradient(null);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCustomUrl = () => {
    if (!customInputUrl.trim()) return;
    setSelectedUrl(customInputUrl.trim());
    setSelectedGradient(null);
  };

  const handleRemoveCover = () => {
    setSelectedUrl(null);
    setSelectedGradient(null);
    onSave({ coverUrl: null, coverGradient: null });
    onClose();
  };

  const handleSave = () => {
    onSave({
      coverUrl: selectedUrl,
      coverGradient: selectedGradient,
    });
    onClose();
  };

  return (
    <RwNativeDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="rw-cover-picker-title"
      maxWidth="45rem"
      className="bg-[#14161c] p-5 sm:p-6 flex flex-col gap-4 max-h-[86dvh] overflow-hidden select-none"
    >
      {/* Clean Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ImageIcon className="w-4 h-4 text-[#9ea4b0] shrink-0" />
          <div className="flex flex-col min-w-0">
            <h1
              id="rw-cover-picker-title"
              className="rw-font-display text-[15px] font-semibold text-[#f1f3f5] tracking-tight"
            >
              {tr("Project cover", "Copertina progetto")}
            </h1>
            <p className="text-[11.5px] text-[#8b92a1] truncate">
              {tr(
                "Supabase chrono-media assets, Unsplash photos, gradients, or direct upload.",
                "Asset Supabase chrono-media, fotografie Unsplash, superfici sfumate o upload diretto."
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="w-7 h-7 rw-squircle-control text-[#6c727f] hover:text-[#f1f3f5] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Seamless Live Cover Strip */}
      <div className="w-full h-28 rw-squircle-control overflow-hidden relative flex items-end p-3.5 bg-[#191b22]">
        {selectedUrl ? (
          <img
            src={resolveClientMediaUrl(selectedUrl) || selectedUrl}
            alt={tr("Cover preview", "Anteprima copertina")}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : selectedGradient ? (
          <div
            className="absolute inset-0 w-full h-full"
            style={{ background: selectedGradient }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#6c727f]">
            {tr("No cover selected", "Nessuna copertina selezionata")}
          </div>
        )}

        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "linear-gradient(180deg, rgba(14,16,20,0.12) 0%, rgba(14,16,20,0.88) 100%)",
          }}
        />

        <div className="relative z-10 flex items-center justify-between w-full gap-3">
          <div className="flex flex-col">
            <span className="rw-font-display text-[13px] font-medium text-[#f1f3f5]">
              {tr("Header preview", "Anteprima intestazione")}
            </span>
            <span className="text-[11px] text-[#9ea4b0] font-mono">
              {selectedUrl
                ? tr("Image selected", "Immagine selezionata")
                : selectedGradient
                  ? tr("Gradient surface active", "Superficie gradient attiva")
                  : tr("No background", "Nessun background")}
            </span>
          </div>
        </div>
      </div>

      {/* Flowless Mode Tabs */}
      <div className="p-1 rw-squircle-tray grid grid-cols-4 gap-1 bg-[#181a21]">
        {[
          {
            id: "supabase" as const,
            label: `Media (${supabaseAssets.filter((a) => a.kind === "cover" || a.kind === "other" || a.kind === "attachment").length})`,
            icon: <Sparkles className="w-3.5 h-3.5" />,
          },
          { id: "unsplash" as const, label: "Unsplash", icon: <Search className="w-3.5 h-3.5" /> },
          { id: "gradients" as const, label: tr("Gradients", "Gradienti"), icon: <Palette className="w-3.5 h-3.5" /> },
          { id: "custom" as const, label: tr("Upload / URL", "Upload / URL"), icon: <Upload className="w-3.5 h-3.5" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "h-8 px-2 rw-squircle-control text-[12px] font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap",
              activeTab === tab.id
                ? "bg-[#252832] text-[#f1f3f5]"
                : "text-[#8b92a1] hover:text-[#f1f3f5]"
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Unified Search Input (Autofocused cleanly so X does not hold initial dialog outline) */}
      {(activeTab === "supabase" || activeTab === "unsplash") && (
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 pointer-events-none" />
          <input
            type="text"
            autoFocus
            data-autofocus="true"
            placeholder={
              activeTab === "supabase"
                ? tr("Filter assets on chrono-media...", "Filtra asset su chrono-media...")
                : tr(
                    "Search Unsplash (e.g. dark minimal, architecture, night)...",
                    "Cerca su Unsplash (es. dark minimal, architecture, night)..."
                  )
            }
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full h-9 pl-9 pr-9 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[#f1f3f5] text-[12.5px] placeholder:text-[#6c727f] focus:outline-none transition-colors"
          />
          {isSearching && (
            <Loader2 className="w-3.5 h-3.5 text-[#9ea4b0] animate-spin absolute right-3" />
          )}
        </div>
      )}

      {/* Scrollable Selection Grid */}
      <div className="flex-1 overflow-y-auto chrono-rework-scroll min-h-[210px] max-h-[300px] pr-1">
        {activeTab === "supabase" && (
          <div className="flex flex-col gap-3">
            {supabaseCovers.length === 0 ? (
              <div className="py-10 text-center text-[12px] text-[#8b92a1]">
                {tr(
                  "No covers found on chrono-media. Use Upload / URL to add one.",
                  "Nessuna copertina trovata su chrono-media. Usa Upload / URL per aggiungerne una."
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {supabaseCovers.map((asset) => {
                  const isSelected = selectedUrl === asset.url;
                  const resolved = resolveClientMediaUrl(asset.url) || asset.url;
                  return (
                    <button
                      key={asset.path}
                      type="button"
                      onClick={() => handleSelectImage(asset.url)}
                      className={cn(
                        "h-28 rw-squircle-control overflow-hidden relative cursor-pointer text-left transition-all bg-[#191b22]",
                        isSelected
                          ? "ring-2 ring-[#f1f3f5]"
                          : "hover:ring-1 hover:ring-[#4c5160]"
                      )}
                    >
                      <img
                        src={resolved}
                        alt={asset.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent flex flex-col justify-end p-2.5">
                        <span className="text-[11px] font-medium text-white truncate">
                          {asset.name}
                        </span>
                        <span className="text-[9.5px] font-mono text-[#b8bec9] truncate">
                          chrono-media/{asset.kind}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#f1f3f5] text-[#0c0d10] flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "unsplash" && (
          <div className="flex flex-col gap-3">
            {!thirdPartyAllowed ? (
              <div className="p-4 rw-squircle-control bg-[#14161c] border border-[#2c303b] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium text-[#f1f3f5]">
                    {tr("Unsplash external service blocked", "Servizio esterno Unsplash bloccato")}
                  </div>
                  <p className="text-[11.5px] text-[#9ea4b0] mt-1 leading-relaxed">
                    {tr(
                      "Enable Third-party Services in privacy preferences to load previews from Unsplash. You can still use local gradients or uploaded files.",
                      "Per caricare anteprime da Unsplash abilita la categoria Servizi terzi nelle preferenze privacy. Puoi comunque usare gradienti locali o file caricati."
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (consentCtx) {
                      consentCtx.openPreferences();
                    } else {
                      dispatchOpenCookiePreferences();
                    }
                  }}
                  className="min-h-[36px] px-3 rw-squircle-control bg-[#f1f3f5] text-[#090a0d] text-[12px] font-medium shrink-0 cursor-pointer"
                >
                  {tr("Manage permissions", "Gestisci permessi")}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  {SEARCH_TOPIC_CHIPS.map((chip) => {
                    const isActive = activeChipQuery === chip.query && !searchQuery;
                    const chipLabel = chip.query === "" ? t.common.all : chip.label;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => handleChipClick(chip)}
                        className={cn(
                          "px-2.5 py-1 rw-squircle-control text-[11.5px] transition-colors whitespace-nowrap cursor-pointer",
                          isActive
                            ? "bg-[#252832] text-[#f1f3f5] font-medium"
                            : "text-[#8b92a1] hover:text-[#f1f3f5] hover:bg-white/[0.045]"
                        )}
                      >
                        {chipLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {isSearching ? (
                    <>
                      <UnsplashPhotoSkeleton />
                      <UnsplashPhotoSkeleton />
                      <UnsplashPhotoSkeleton />
                      <UnsplashPhotoSkeleton />
                      <UnsplashPhotoSkeleton />
                      <UnsplashPhotoSkeleton />
                      <UnsplashPhotoSkeleton />
                      <UnsplashPhotoSkeleton />
                    </>
                  ) : (
                    photos.map((item) => {
                      const isSelected = selectedUrl === item.url;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectImage(item.url)}
                          className={cn(
                            "h-28 rw-squircle-control overflow-hidden relative cursor-pointer text-left transition-all bg-[#191b22]",
                            isSelected
                              ? "ring-2 ring-[#f1f3f5]"
                              : "hover:ring-1 hover:ring-[#4c5160]"
                          )}
                    >
                      <img
                        src={item.thumbUrl || item.url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex flex-col justify-end p-2">
                        <span className="text-[10.5px] font-medium text-white truncate">
                          {item.title}
                        </span>
                        <span className="text-[9px] text-[#b8bec9] truncate">
                          {item.author}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#f1f3f5] text-[#0c0d10] flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
              </>
            )}
          </div>
        )}

        {activeTab === "gradients" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {GRADIENT_PRESETS.map((g, idx) => {
              const isSelected = selectedGradient === g.gradient;
              return (
                <button
                  key={g.id}
                  type="button"
                  data-autofocus={idx === 0 ? "true" : undefined}
                  onClick={() => handleSelectGradient(g.gradient)}
                  className={cn(
                    "h-28 rw-squircle-control p-3 flex flex-col justify-end relative cursor-pointer text-left transition-all",
                    isSelected
                      ? "ring-2 ring-[#f1f3f5]"
                      : "hover:ring-1 hover:ring-[#4c5160]"
                  )}
                  style={{ background: g.gradient }}
                >
                  <span className="text-[12px] font-medium text-white">
                    {g.title}
                  </span>
                  {isSelected && (
                    <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#f1f3f5] text-[#0c0d10] flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {activeTab === "custom" && (
          <div className="flex flex-col gap-4">
            <label className="border border-dashed border-[#323642] hover:border-[#4f5565] rw-squircle-control p-6 flex flex-col items-center justify-center gap-2 cursor-pointer bg-[#191b22]/75 transition-colors">
              {isUploading ? (
                <Loader2 className="w-5 h-5 text-white animate-spin" />
              ) : (
                <Upload className="w-5 h-5 text-[#9ea4b0]" />
              )}
              <span className="text-[12.5px] text-[#f1f3f5] font-medium">
                {isUploading
                  ? tr("WebP compression in progress...", "Compressione WebP in corso...")
                  : tr("Upload image from device", "Carica immagine dal dispositivo")}
              </span>
              <span className="text-[11px] text-[#6c727f]">
                {uploadNotice ||
                  tr(
                    "PNG, JPG, WebP or SVG saved directly to chrono-media",
                    "PNG, JPG, WebP o SVG con salvataggio diretto su chrono-media"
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
              <label htmlFor="rw-cover-custom-url" className="text-[11.5px] text-[#8b92a1]">
                {tr("Or paste an image URL", "Oppure incolla URL immagine")}
              </label>
              <div className="flex gap-2">
                <input
                  id="rw-cover-custom-url"
                  type="text"
                  autoFocus
                  placeholder="https://images.unsplash.com/..."
                  value={customInputUrl}
                  onChange={(e) => setCustomInputUrl(e.target.value)}
                  className="flex-1 h-9 px-3 rw-squircle-control bg-[#191b22] border border-[#262932] focus:border-[#4c5160] text-[#f1f3f5] text-[12px] font-mono focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyCustomUrl}
                  disabled={!customInputUrl.trim()}
                  className="h-9 px-4 rw-squircle-control bg-[#252832] hover:bg-[#323642] text-[#f1f3f5] font-medium text-[12px] transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {tr("Preview", "Anteprima")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Flowless Footer (Zero horizontal divider bar) */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={handleRemoveCover}
          className="text-[12px] text-rose-400 hover:text-rose-300 cursor-pointer"
        >
          {tr("Remove cover", "Rimuovi copertina")}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-8 px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] font-semibold text-[12px] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{tr("Save cover", "Salva copertina")}</span>
          </button>
        </div>
      </div>
    </RwNativeDialog>
  );
};
