"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Camera,
  Check,
  ChevronDown,
  Edit3,
  ExternalLink,
  Figma,
  FileEdit,
  FileSearch,
  FileText,
  FolderGit2,
  Globe,
  Layers,
  Link as LinkIcon,
  Milestone,
  Palette,
  PanelRight,
  Plus,
  Receipt,
  Save,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type {
  ClientRecord,
  IssueStatus,
  Priority,
  ProjectAsset,
  ProjectAssetCategory,
  ProjectAssetSourceKind,
  ProjectAssetVisibility,
  ProjectLink,
  ProjectMemberRole,
} from "@/types";
import type { DemoCostRow, DemoIssue, DemoNodeItem, DemoProject, DemoUser } from "./demoData";
import type { ProjectDetailTab } from "./DemoSidebar";
import {
  ClientLogoBadge,
  ClientMultiSelectDropdown,
  ClientSelectDropdown,
} from "./ClientSelector";
import {
  CompactDropdown,
  CompletionRing,
  ConfirmDestructiveDialog,
  IssueStatusGlyph,
  PlaneSectionHeadingTabs,
  PriorityGlyph,
  RwUserAvatar,
  TabPanelTransition,
  resolveProjectCover,
  useReworkMeta,
} from "./SaaSPrimitives";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { NodeProviderBadge } from "./NodeProviderIcon";
import { ProjectFilesSection } from "./ProjectFilesSection";
import { MarkdownContent } from "@/components/ui/MarkdownContent";
import { ProjectCoverPicker, type SupabaseCoverAsset } from "@/components/projects/ProjectCoverPicker";
import { ProjectIconPicker } from "@/components/projects/ProjectIconPicker";
import { detectLinkCategory } from "@/components/projects/ProjectSettingsModal";
import type { AdaptiveMediaMode } from "@/components/extpackets/AdaptiveMediaModal";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const AdaptiveMediaModal = dynamic(
  () => import("@/components/extpackets/AdaptiveMediaModal").then((m) => m.AdaptiveMediaModal),
  { ssr: false }
);

interface DemoProjectDetailViewProps {
  project: DemoProject;
  allProjects?: DemoProject[];
  clients?: ClientRecord[];
  supabaseMedia?: SupabaseCoverAsset[];
  activeTab: ProjectDetailTab;
  onChangeTab: (tab: ProjectDetailTab) => void;
  issues: DemoIssue[];
  costs: DemoCostRow[];
  assets?: ProjectAsset[];
  storageProviderLabel?: string;
  assetsMissingTable?: boolean;
  nodes: DemoNodeItem[];
  users: DemoUser[];
  onUpdateProject: (patch: Partial<DemoProject>) => void;
  onToggleMilestone: (milestoneId: string) => void;
  onAddMilestone?: (name: string, targetDate: string | null) => void;
  onAddProjectUpdate?: (body: string, status: "on_track" | "at_risk" | "off_track") => void;
  onOpenProject?: (projectId: string) => void;
  onOpenIssue: (issueId: string) => void;
  onCreateCost: (
    cost: Omit<DemoCostRow, "id" | "docStatus" | "date"> & { clientRequestId?: string }
  ) => Promise<void> | void;
  onDeleteCost?: (costId: string) => Promise<void> | void;
  onExportFattureInCloud: (costIds: string[]) => void;
  onExportDdtPdf?: (costIds: string[]) => Promise<void> | void;
  onUploadAsset?: (input: {
    projectId: string;
    file: File | Blob;
    filename: string;
    mimeType?: string;
    title?: string;
    category?: ProjectAssetCategory;
    visibility?: ProjectAssetVisibility;
    sourceKind?: ProjectAssetSourceKind;
    issueId?: string | null;
    costEntryId?: string | null;
    clientId?: string | null;
    versionGroupId?: string | null;
  }) => Promise<ProjectAsset>;
  onGetAssetUrl?: (asset: ProjectAsset, download?: boolean) => Promise<string>;
  onUpdateAsset?: (
    asset: ProjectAsset,
    patch: {
      title?: string;
      category?: ProjectAssetCategory;
      visibility?: ProjectAssetVisibility;
      issueId?: string | null;
      clientId?: string | null;
    }
  ) => Promise<ProjectAsset>;
  onDeleteAsset?: (asset: ProjectAsset, permanent?: boolean) => Promise<void>;
  onGetAssetVersions?: (
    asset: ProjectAsset
  ) => Promise<{ current: ProjectAsset; versions: ProjectAsset[] }>;
  onRestoreAssetVersion?: (
    asset: ProjectAsset
  ) => Promise<{ asset: ProjectAsset; versions: ProjectAsset[] }>;
  onRequestNewClient?: () => void;
  onNotify: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
  onNavigateNodes: () => void;
}

function renderLinkBadgeIcon(category?: string) {
  switch (category) {
    case "github":
    case "gitlab":
      return <FolderGit2 className="w-3.5 h-3.5 text-[#f1f3f5] shrink-0" />;
    case "figma":
      return <Figma className="w-3.5 h-3.5 text-[#f24e1e] shrink-0" />;
    case "docs":
      return <FileText className="w-3.5 h-3.5 text-[#d4d8e0] shrink-0" />;
    default:
      return <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  }
}

export const DemoProjectDetailView: React.FC<DemoProjectDetailViewProps> = ({
  project,
  allProjects = [],
  clients = [],
  supabaseMedia = [],
  activeTab,
  onChangeTab,
  issues,
  costs,
  assets = [],
  storageProviderLabel = "R2",
  assetsMissingTable = false,
  nodes,
  users,
  onUpdateProject,
  onToggleMilestone,
  onAddMilestone,
  onAddProjectUpdate,
  onOpenProject,
  onOpenIssue,
  onCreateCost,
  onDeleteCost,
  onExportFattureInCloud,
  onExportDdtPdf,
  onUploadAsset,
  onGetAssetUrl,
  onUpdateAsset,
  onDeleteAsset,
  onGetAssetVersions,
  onRestoreAssetVersion,
  onRequestNewClient,
  onNotify,
  onNavigateNodes,
}) => {
  const { tr, tf, formatDate, formatCurrency } = useTranslation();
  const { issueStatusMeta, projectStatusMeta, priorityMeta } = useReworkMeta();
  const [panelOpen, setPanelOpen] = useState(true);
  const [heroLinksOpen, setHeroLinksOpen] = useState(false);
  const [descOpen, setDescOpen] = useState(true);
  const [linksSectionOpen, setLinksSectionOpen] = useState(false);
  const [relationsOpen, setRelationsOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [sideResourcesOpen, setSideResourcesOpen] = useState(false);
  const [savingDdtToFiles, setSavingDdtToFiles] = useState(false);
  const [addingCost, setAddingCost] = useState(false);
  const [addingMilestone, setAddingMilestone] = useState(false);
  const [msName, setMsName] = useState("");
  const [msDate, setMsDate] = useState("");
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(project.name);
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState(project.summary);
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState(project.description || "");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newLinkTitle, setNewLinkTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");
  const [updateStatus, setUpdateStatus] = useState<"on_track" | "at_risk" | "off_track">("on_track");
  const [addingMemberOpen, setAddingMemberOpen] = useState(false);
  const [desc, setDesc] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("120");
  const [costClientId, setCostClientId] = useState<string | null>(project.clientId || null);
  const [counterparty, setCounterparty] = useState("");
  const [ddtOpen, setDdtOpen] = useState(false);
  const [selectedCostId, setSelectedCostId] = useState<string | null>(null);
  const [submittingCost, setSubmittingCost] = useState(false);
  const submittingCostRef = useRef(false);
  const [deletingCostIds, setDeletingCostIds] = useState<Set<string>>(() => new Set());
  const deletingCostIdsRef = useRef<Set<string>>(new Set());
  const [pendingDestructive, setPendingDestructive] = useState<
    | { kind: "cost"; cost: DemoCostRow }
    | { kind: "link"; link: ProjectLink }
    | { kind: "member"; member: DemoUser }
    | null
  >(null);
  const [confirmDeleteBusy, setConfirmDeleteBusy] = useState(false);
  const [extMediaModal, setExtMediaModal] = useState<{
    open: boolean;
    mode: AdaptiveMediaMode;
    src: string | File | Uint8Array | null;
    title: string;
  }>({ open: false, mode: "pdf_visualizer", src: null, title: "" });
  const [buildingDdtPdf, setBuildingDdtPdf] = useState(false);

  const openProjectDdtPdf = async (targetMode: "pdf_visualizer" | "pdf_compiler") => {
    setBuildingDdtPdf(true);
    try {
      const { buildDdtPdfBytes } = await import("@/lib/extpackets/ddtPdfBuilder");
      const items = (projectCosts.length > 0 ? projectCosts : []).map((c) => {
        const net = c.quantity * c.unitPrice;
        const vat = (net * c.vatRate) / 100;
        return {
          description: c.description,
          quantity: c.quantity,
          unit: c.unit,
          unitPrice: c.unitPrice,
          vatRate: c.vatRate,
          netAmount: net,
          grossAmount: net + vat,
        };
      });
      const netTotal = items.reduce((s, i) => s + i.netAmount, 0);
      const grossTotal = items.reduce((s, i) => s + i.grossAmount, 0);
      const docNum =
        projectCosts.find((r) => r.docNumber)?.docNumber ||
        `DDT-${project.identifier}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
      const pdfBytes = await buildDdtPdfBytes({
        documentNumber: docNum,
        issueDate: new Date().toISOString().slice(0, 10),
        workspaceName: "Chrono Operations",
        projectIdentifier: project.identifier,
        projectName: project.name,
        recipientName: ddtRecipientClient?.name || activeCost?.counterparty || tr("Project Client", "Cliente Commessa"),
        recipientVat:
          ddtRecipientClient?.vatNumber ||
          ddtRecipientClient?.taxCode ||
          activeCost?.counterpartyVat ||
          undefined,
        recipientAddress: ddtRecipientAddress || undefined,
        items,
        totals: {
          netTotal,
          vatTotal: grossTotal - netTotal,
          grossTotal,
          currency: "EUR",
        },
      });
      setDdtOpen(false);
      setExtMediaModal({
        open: true,
        mode: targetMode,
        src: pdfBytes,
        title: `${docNum} - ${project.name}`,
      });
    } finally {
      setBuildingDdtPdf(false);
    }
  };

  const handleSaveDdtToFiles = async () => {
    if (!onUploadAsset) return;
    setSavingDdtToFiles(true);
    try {
      const { buildDdtPdfBytes } = await import("@/lib/extpackets/ddtPdfBuilder");
      const items = projectCosts.map((c) => {
        const net = c.quantity * c.unitPrice;
        const vat = (net * c.vatRate) / 100;
        return {
          description: c.description,
          quantity: c.quantity,
          unit: c.unit,
          unitPrice: c.unitPrice,
          vatRate: c.vatRate,
          netAmount: net,
          grossAmount: net + vat,
        };
      });
      const netTotal = items.reduce((s, i) => s + i.netAmount, 0);
      const grossTotal = items.reduce((s, i) => s + i.grossAmount, 0);
      const docNum =
        projectCosts.find((r) => r.docNumber)?.docNumber ||
        `DDT-${project.identifier}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
      const pdfBytes = await buildDdtPdfBytes({
        documentNumber: docNum,
        issueDate: new Date().toISOString().slice(0, 10),
        workspaceName: "Chrono Operations",
        projectIdentifier: project.identifier,
        projectName: project.name,
        recipientName:
          ddtRecipientClient?.name || activeCost?.counterparty || tr("Project Client", "Cliente Commessa"),
        recipientVat:
          ddtRecipientClient?.vatNumber ||
          ddtRecipientClient?.taxCode ||
          activeCost?.counterpartyVat ||
          undefined,
        recipientAddress: ddtRecipientAddress || undefined,
        items,
        totals: {
          netTotal,
          vatTotal: grossTotal - netTotal,
          grossTotal,
          currency: "EUR",
        },
      });
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const blob = new Blob([copy.buffer], { type: "application/pdf" });
      await onUploadAsset({
        projectId: project.id,
        file: blob,
        filename: `${docNum}.pdf`,
        mimeType: "application/pdf",
        title: `${docNum} - ${project.name}`,
        category: "invoice_ddt",
        visibility: "restricted",
        sourceKind: "ddt_generated",
        costEntryId: activeCost?.id || null,
        clientId: ddtRecipientClient?.id || projectClientIds[0] || null,
      });
      onNotify(tr("Delivery note archived in Project Files.", "DDT archiviato nei File del progetto."));
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : tr("Failed to save DDT to Files.", "Salvataggio DDT in Files non riuscito."),
        "error"
      );
    } finally {
      setSavingDdtToFiles(false);
    }
  };

  useEffect(() => {
    setTitleDraft(project.name);
    setSummaryDraft(project.summary);
    setDescriptionDraft(project.description || "");
    setEditingTitle(false);
    setEditingSummary(false);
    setEditingDescription(false);
  }, [project.id, project.name, project.summary, project.description]);

  useEffect(() => {
    if (!ddtOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDdtOpen(false);
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [ddtOpen]);

  const projectIssues = issues.filter((i) => i.projectId === project.id);
  const projectCosts = costs.filter((c) => c.projectId === project.id);
  const projectAssets = assets.filter((a) => a.projectId === project.id);
  const activeCost =
    projectCosts.find((c) => c.id === selectedCostId) || projectCosts[0] || null;
  const projectNodes = nodes.filter((n) => n.projectId === project.id);
  const clientById = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients]
  );
  const projectClientIds = project.clientIds ?? (project.clientId ? [project.clientId] : []);
  const projectClient = projectClientIds[0]
    ? clientById.get(projectClientIds[0]) || null
    : null;
  const ddtRecipientClient =
    (activeCost?.clientId ? clientById.get(activeCost.clientId) : undefined) ||
    projectClient ||
    null;
  const ddtRecipientAddress = ddtRecipientClient
    ? [
        ddtRecipientClient.addressStreet,
        [ddtRecipientClient.addressZip, ddtRecipientClient.addressCity, ddtRecipientClient.addressProvince]
          .filter(Boolean)
          .join(" "),
      ]
        .filter(Boolean)
        .join(" - ")
    : "";

  useEffect(() => {
    setCostClientId(projectClientIds[0] || null);
  }, [project.id, projectClientIds[0]]);

  const doneMs = project.milestones.filter((m) => m.completed).length;
  const msPct =
    project.milestones.length > 0 ? Math.round((doneMs / project.milestones.length) * 100) : 0;
  const doneIssues = projectIssues.filter((i) => i.status === "done").length;
  const issuesPct =
    projectIssues.length > 0 ? Math.round((doneIssues / projectIssues.length) * 100) : 0;

  const projectLinks = project.links || [];
  const projectUpdates = project.updates || [];
  const otherProjects = allProjects.filter((p) => p.id !== project.id);
  const parentProject = project.parentProjectId
    ? allProjects.find((p) => p.id === project.parentProjectId) || null
    : null;
  const relatedProjects = allProjects.filter((p) =>
    (project.relatedProjectIds || []).includes(p.id)
  );
  const availableMembersToAdd = users.filter(
    (u) => u.id !== project.leadId && !project.memberIds.includes(u.id)
  );
  const currentProjectMembers =
    project.projectMembers ??
    project.memberIds.map((accountId) => ({
      accountId,
      role: accountId === project.leadId ? "lead" as const : "member" as const,
    }));

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== project.name) {
      onUpdateProject({ name: trimmed });
    } else {
      setTitleDraft(project.name);
    }
  };

  const commitSummary = () => {
    setEditingSummary(false);
    const trimmed = summaryDraft.trim();
    if (trimmed !== project.summary) {
      onUpdateProject({ summary: trimmed });
    }
  };

  const handleSaveDescription = () => {
    onUpdateProject({ description: descriptionDraft });
    setEditingDescription(false);
    onNotify(tr("Project description saved.", "Descrizione progetto salvata."));
  };

  const handleAddLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLinkUrl.trim()) return;
    let formattedUrl = newLinkUrl.trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = `https://${formattedUrl}`;
    }
    const category = detectLinkCategory(formattedUrl);
    let title = newLinkTitle.trim();
    if (!title) {
      try {
        const domain = new URL(formattedUrl).hostname.replace(/^www\./, "");
        title = category !== "web" ? category.toUpperCase() : domain;
      } catch {
        title = tr("Project resource", "Risorsa progetto");
      }
    }
    const nextLink: ProjectLink = {
      id: `link-${Date.now()}`,
      title,
      url: formattedUrl,
      category,
    };
    onUpdateProject({ links: [...projectLinks, nextLink] });
    setNewLinkUrl("");
    setNewLinkTitle("");
    onNotify(tf('Link "{title}" added.', 'Collegamento "{title}" aggiunto.', { title }));
  };

  const handleRemoveLink = (linkId: string) => {
    onUpdateProject({ links: projectLinks.filter((l) => l.id !== linkId) });
    onNotify(tr("Link removed.", "Collegamento rimosso."));
  };

  const handlePublishUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateBody.trim() || !onAddProjectUpdate) return;
    onAddProjectUpdate(updateBody.trim(), updateStatus);
    setUpdateBody("");
    onNotify(tr("Status update published.", "Aggiornamento di stato pubblicato."));
  };

  const totals = useMemo(() => {
    const net = projectCosts.reduce((sum, r) => sum + r.quantity * r.unitPrice, 0);
    const vat = projectCosts.reduce(
      (sum, r) => sum + (r.quantity * r.unitPrice * r.vatRate) / 100,
      0
    );
    return { net, vat, gross: net + vat };
  }, [projectCosts]);

  const statusOptions = useMemo(
    () =>
      (["Planned", "In Progress", "Completed", "Backlog", "Paused"] as const).map((s) => ({
        value: s,
        label: projectStatusMeta[s].label,
        icon: (
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: projectStatusMeta[s].dotColor }}
          />
        ),
      })),
    [projectStatusMeta]
  );

  const priorityOptions = useMemo(
    () =>
      (["urgent", "high", "medium", "low", "none"] as const).map((p) => ({
        value: p,
        label: priorityMeta[p].label,
        icon: <PriorityGlyph priority={p} />,
      })),
    [priorityMeta]
  );

  const updateStatusLabels = useMemo(
    () => ({
      on_track: tr("On track", "In linea"),
      at_risk: tr("At risk", "A rischio"),
      off_track: tr("Off track", "Fuori linea"),
    }),
    [tr]
  );

  const leadOptions = users.map((u) => ({
    value: u.id,
    label: u.name,
    hint: u.initials,
  }));

  const handleAddCostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCostRef.current) return;
    if (!desc.trim()) return;
    submittingCostRef.current = true;
    setSubmittingCost(true);
    const chosenClient = costClientId ? clientById.get(costClientId) : null;
    const clientRequestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const task = Promise.resolve(
      onCreateCost({
        projectId: project.id,
        type: "material",
        description: desc.trim(),
        quantity: Math.max(1, Number(qty) || 1),
        unit: "pz",
        unitPrice: Math.max(0, Number(price) || 0),
        vatRate: 22,
        clientId: chosenClient?.id || null,
        counterparty: chosenClient?.name || counterparty.trim() || tr("Client", "Cliente"),
        counterpartyVat: chosenClient?.vatNumber || chosenClient?.taxCode || null,
        clientRequestId,
      })
    );
    setDesc("");
    setAddingCost(false);
    try {
      await task;
    } finally {
      submittingCostRef.current = false;
      setSubmittingCost(false);
    }
  };

  const handleDeleteCostClick = async (costId: string) => {
    if (!onDeleteCost || deletingCostIdsRef.current.has(costId)) return;
    deletingCostIdsRef.current.add(costId);
    setDeletingCostIds(new Set(deletingCostIdsRef.current));
    try {
      await onDeleteCost(costId);
    } finally {
      deletingCostIdsRef.current.delete(costId);
      setDeletingCostIds(new Set(deletingCostIdsRef.current));
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-x-hidden overflow-y-auto chrono-rework-scroll relative">
      {/* Compact Hero Cover Banner (Honors Supabase coverUrl OR coverGradient) */}
      <div className="w-full h-[144px] sm:h-[172px] relative overflow-hidden bg-[#14161b] shrink-0 group">
        {project.coverUrl ? (
          <img
            src={resolveProjectCover(project.coverUrl, project.id)}
            alt={project.name}
            className="w-full h-full object-cover"
          />
        ) : project.coverGradient ? (
          <div className="w-full h-full" style={{ background: project.coverGradient }} />
        ) : (
          <img
            src={resolveProjectCover(project.coverUrl, project.id)}
            alt={project.name}
            className="w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "linear-gradient(180deg, rgba(18,19,23,0.12) 0%, #121317 100%)",
          }}
        />

        <div className="absolute top-3 right-5 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowIconPicker(true)}
            className="h-[28px] px-2.5 rw-squircle-control bg-[#0c0d10]/75 hover:bg-[#0c0d10] border border-white/[0.12] backdrop-blur-sm text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Palette className="w-3.5 h-3.5 text-[#9ea4b0]" />
            <span>{tr("Icon", "Icona")}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCoverPicker(true)}
            className="h-[28px] px-2.5 rw-squircle-control bg-[#0c0d10]/75 hover:bg-[#0c0d10] border border-white/[0.12] backdrop-blur-sm text-[11.5px] text-[#d4d8e0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-[#9ea4b0]" />
            <span>{tr("Cover", "Copertina")}</span>
          </button>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="w-full min-w-0 max-w-[1440px] mx-auto px-5 md:px-7 -mt-7 relative z-10 pb-12">
        {/* Identity Header & Quick Links Ribbon (Column on Mobile, Side-by-Side on Desktop) */}
        <div className="flex flex-col gap-3.5 pb-5 md:flex-row md:items-start md:justify-between md:gap-4">
          <div className="flex flex-col items-start gap-3 min-w-0 w-full md:flex-1 md:flex-row md:items-start md:gap-3.5">
            <button
              type="button"
              onClick={() => setShowIconPicker(true)}
              aria-label={tr("Customize project icon", "Personalizza icona progetto")}
              className="relative group/icon shrink-0 cursor-pointer rw-squircle-badge"
            >
              <ProjectSquircleBadge
                iconKey={project.iconKey}
                icon={project.icon}
                iconBg={project.iconBg}
                iconColor={project.iconColor}
                name={project.name}
                size="lg"
                className="ring-[4px] ring-[#121317]"
              />
              <span className="absolute inset-0 rw-squircle-badge bg-black/55 opacity-0 group-hover/icon:opacity-100 flex items-center justify-center text-white transition-opacity">
                <Palette className="w-4 h-4" />
              </span>
            </button>

            <div className="flex flex-col gap-1.5 min-w-0 w-full md:flex-1">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {editingTitle ? (
                  <input
                    type="text"
                    autoFocus
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={commitTitle}
                    onKeyDown={(e) => e.key === "Enter" && commitTitle()}
                    className="rw-font-notch text-[22px] font-semibold tracking-tight text-[#f1f3f5] bg-transparent border border-[#323642] px-2 py-0.5 rw-squircle-control outline-none min-w-[220px] w-full sm:w-auto"
                  />
                ) : (
                  <h1
                    onClick={() => setEditingTitle(true)}
                    title={tr("Click to edit title", "Clicca per modificare il titolo")}
                    className="rw-font-notch text-[22px] font-semibold tracking-tight text-[#f1f3f5] hover:text-white cursor-text"
                  >
                    {project.name}
                  </h1>
                )}
                <span className="text-[11px] font-mono text-[#6c727f]">
                  {project.identifier}
                </span>
              </div>

              {editingSummary ? (
                <input
                  type="text"
                  autoFocus
                  value={summaryDraft}
                  onChange={(e) => setSummaryDraft(e.target.value)}
                  onBlur={commitSummary}
                  onKeyDown={(e) => e.key === "Enter" && commitSummary()}
                  placeholder={tr("Add a short summary...", "Aggiungi un sommario sintetico...")}
                  className="text-[12.5px] text-[#d4d8e0] w-full md:max-w-[66ch] bg-transparent border border-[#323642] px-2 py-1 rw-squircle-control outline-none"
                />
              ) : (
                <p
                  onClick={() => setEditingSummary(true)}
                  title={tr("Click to edit summary", "Clicca per modificare il sommario")}
                  className="text-[12.5px] text-[#9ea4b0] hover:text-[#d4d8e0] w-full md:max-w-[66ch] cursor-text"
                >
                  {project.summary || tr("Click to add an executive summary...", "Clicca per aggiungere un sommario esecutivo...")}
                </p>
              )}

              {/* Collapsible Links, Parent & Related Projects Ribbon */}
              <div
                className="t-acc flex flex-col pt-1 w-full"
                data-open={heroLinksOpen ? "true" : "false"}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-expanded={heroLinksOpen}
                    onClick={() => setHeroLinksOpen((v) => !v)}
                    className="min-h-8 px-2.5 py-1 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <LinkIcon className="w-3 h-3 text-[#9ea4b0]" />
                    <span>
                      {tf("Links & resources ({count})", "Link e risorse ({count})", {
                        count:
                          projectLinks.length +
                          (parentProject ? 1 : 0) +
                          relatedProjects.length +
                          (projectLinks.length === 0 && project.repoUrl ? 1 : 0),
                      })}
                    </span>
                    <span className="t-acc-chevron text-[#6c727f]">
                      <ChevronDown className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>

                <div className="t-acc-panel" aria-hidden={!heroLinksOpen}>
                  <div className="t-acc-panel-inner min-h-0">
                    <div className="flex flex-wrap items-center gap-1.5 pt-2">
                      {parentProject && (
                        <button
                          type="button"
                          onClick={() => onOpenProject?.(parentProject.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rw-squircle-control bg-[#1c1e25] border border-[#323642] hover:border-[#4b5163] text-[11.5px] text-[#f1f3f5] cursor-pointer"
                        >
                          <Layers className="w-3 h-3 text-[#9ea4b0]" />
                          <span>{tf("Part of: {name}", "Parte di: {name}", { name: parentProject.name })}</span>
                        </button>
                      )}

                      {relatedProjects.map((rp) => (
                        <button
                          key={rp.id}
                          type="button"
                          onClick={() => onOpenProject?.(rp.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#323642] text-[11.5px] text-[#d4d8e0] cursor-pointer"
                        >
                          <Layers className="w-3 h-3 text-[#6c727f]" />
                          <span>{rp.name}</span>
                        </button>
                      ))}

                      {projectLinks.map((lnk) => {
                        const lowerUrl = lnk.url.toLowerCase();
                        const isPdf = /\.pdf(\?|$)/.test(lowerUrl);
                        const isVideo = /\.(mp4|webm|mov|m3u8)(\?|$)/.test(lowerUrl);
                        const isAudio = /\.(mp3|wav|m4a|ogg)(\?|$)/.test(lowerUrl);

                        if (isPdf || isVideo || isAudio) {
                          return (
                            <button
                              key={lnk.id}
                              type="button"
                              onClick={() =>
                                setExtMediaModal({
                                  open: true,
                                  mode: isPdf ? "pdf_visualizer" : isVideo ? "video" : "audio",
                                  src: lnk.url,
                                  title: lnk.title,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#f1f3f5] cursor-pointer transition-colors"
                              title={lnk.url}
                            >
                              {isPdf ? (
                                <FileSearch className="w-3 h-3 text-amber-300" />
                              ) : (
                                renderLinkBadgeIcon(lnk.category)
                              )}
                              <span>{lnk.title}</span>
                            </button>
                          );
                        }

                        return (
                          <a
                            key={lnk.id}
                            href={lnk.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] hover:text-white transition-colors"
                            title={lnk.url}
                          >
                            {renderLinkBadgeIcon(lnk.category)}
                            <span>{lnk.title}</span>
                            <ExternalLink className="w-3 h-3 text-[#6c727f]" />
                          </a>
                        );
                      })}

                      <label
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#9ea4b0] hover:text-[#f1f3f5] cursor-pointer transition-colors"
                        title={tr("Open local PDF", "Apri PDF locale")}
                      >
                        <FileSearch className="w-3 h-3 text-amber-300" />
                        <span>{tr("Open PDF", "Apri PDF")}</span>
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setExtMediaModal({
                                open: true,
                                mode: "pdf_visualizer",
                                src: f,
                                title: f.name,
                              });
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>

                      {projectLinks.length === 0 && project.repoUrl && (
                        <a
                          href={project.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[11.5px] text-[#d4d8e0] hover:text-white transition-colors"
                        >
                          <FolderGit2 className="w-3.5 h-3.5 text-[#f1f3f5]" />
                          <span>{tr("Repository", "Repository")}</span>
                          <ExternalLink className="w-3 h-3 text-[#6c727f]" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onChangeTab("overview");
                          setLinksSectionOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rw-squircle-control border border-dashed border-[#323642] hover:border-[#4b5163] text-[11.5px] text-[#9ea4b0] hover:text-[#f1f3f5] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{tr("Manage details & links", "Gestisci dettagli e link")}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            className="min-h-9 md:min-h-0 md:h-[28px] px-3 md:px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#323642] text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer transition-colors self-start md:self-auto shrink-0"
          >
            <PanelRight className="w-3.5 h-3.5" />
            <span>{panelOpen ? tr("Hide properties", "Nascondi proprietà") : tr("Properties", "Proprietà")}</span>
          </button>
        </div>

        {/* Workspace Grid: Properties First on Mobile, Right Column on Desktop */}
        <div
          className={cn(
            "grid grid-cols-1 min-w-0 gap-6 lg:gap-7 items-start",
            panelOpen ? "lg:grid-cols-[minmax(0,1fr)_292px] xl:grid-cols-[minmax(0,1fr)_312px]" : "grid-cols-1"
          )}
        >
          <div className="order-2 lg:order-1 flex flex-col gap-5 min-w-0">
            <PlaneSectionHeadingTabs
              icon={<Layers className="w-4 h-4" />}
              title={tr("Project", "Progetto")}
              tabs={[
                { id: "overview", label: tr("Overview", "Overview") },
                { id: "issues", label: tr("Issues", "Issue"), count: projectIssues.length },
                {
                  id: "milestones",
                  label: tr("Milestones", "Milestone"),
                  count: `${doneMs}/${project.milestones.length}`,
                },
                { id: "costs", label: tr("Costs & DDT", "Costi e DDT"), count: projectCosts.length },
                { id: "files", label: tr("Files", "Files"), count: projectAssets.length },
                { id: "nodes", label: tr("Nodes", "Nodes"), count: projectNodes.length },
              ]}
              activeTab={activeTab}
              onChangeTab={(nextTab) => onChangeTab(nextTab as ProjectDetailTab)}
            />

            <TabPanelTransition tabKey={activeTab}>
            {activeTab === "overview" && (
              <div className="flex flex-col gap-4">
                {/* Full Markdown Description & Brief (Open by default, collapsible) */}
                <section
                  className="t-acc rw-squircle-card p-5 flex flex-col"
                  data-open={descOpen ? "true" : "false"}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-expanded={descOpen}
                      onClick={() => setDescOpen((v) => !v)}
                      className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                    >
                      <span className="t-acc-chevron text-[#9ea4b0]">
                        <ChevronDown className="w-4 h-4" />
                      </span>
                      <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5] truncate">
                        {tr("Project Description & Brief", "Descrizione e Brief del Progetto")}
                      </h2>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDescOpen(true);
                        setEditingDescription((v) => !v);
                      }}
                      className="min-h-[1.75rem] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3a3e4d] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{editingDescription ? tr("Cancel", "Annulla") : tr("Edit", "Modifica")}</span>
                    </button>
                  </div>

                  <div className="t-acc-panel" aria-hidden={!descOpen}>
                    <div className="t-acc-panel-inner min-h-0">
                      <div className="pt-3 flex flex-col gap-3">
                        {editingDescription ? (
                          <div className="flex flex-col gap-3">
                            <label htmlFor="rw-proj-description" className="text-[12px] text-[#9ea4b0]">
                              {tr(
                                "Technical specs, goals, and operational notes (Markdown supported)",
                                "Specifiche tecniche, obiettivi e note operative (supporta Markdown)"
                              )}
                            </label>
                            <textarea
                              id="rw-proj-description"
                              rows={8}
                              value={descriptionDraft}
                              onChange={(e) => setDescriptionDraft(e.target.value)}
                              placeholder={tr(
                                "Enter full project description...",
                                "Inserisci la descrizione completa del progetto..."
                              )}
                              className="w-full p-3 rw-squircle-control bg-[#121317] border border-[#262932] focus:border-[#4b5163] text-[13px] leading-relaxed text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={handleSaveDescription}
                                className="min-h-[1.875rem] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
                              >
                                {tr("Save description", "Salva descrizione")}
                              </button>
                            </div>
                          </div>
                        ) : project.description ? (
                          <MarkdownContent content={project.description} />
                        ) : (
                          <p className="text-[12.5px] text-[#6c727f]">
                            {tr(
                              "No detailed description saved yet. Click Edit to document architecture, deliverables, and project links.",
                              "Nessuna descrizione dettagliata salvata. Clicca Modifica per documentare architettura, deliverable e link di progetto."
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Project Links & External Resources Manager (Collapsed by default) */}
                <section
                  className="t-acc rw-squircle-card p-5 flex flex-col"
                  data-open={linksSectionOpen ? "true" : "false"}
                >
                  <button
                    type="button"
                    aria-expanded={linksSectionOpen}
                    onClick={() => setLinksSectionOpen((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="t-acc-chevron text-[#9ea4b0]">
                        <ChevronDown className="w-4 h-4" />
                      </span>
                      <LinkIcon className="w-4 h-4 text-[#9ea4b0] shrink-0" />
                      <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5] truncate">
                        {tf("Links & Resources ({count})", "Collegamenti e Risorse ({count})", {
                          count: projectLinks.length,
                        })}
                      </h2>
                    </div>
                  </button>

                  <div className="t-acc-panel" aria-hidden={!linksSectionOpen}>
                    <div className="t-acc-panel-inner min-h-0">
                      <div className="pt-4 flex flex-col gap-4">
                        <form
                          onSubmit={handleAddLinkSubmit}
                          className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_180px_auto] gap-2 items-center"
                        >
                          <input
                            type="url"
                            required
                            value={newLinkUrl}
                            onChange={(e) => setNewLinkUrl(e.target.value)}
                            placeholder={tr("https://github.com/... or figma.com/...", "https://github.com/... oppure figma.com/...")}
                            className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                          />
                          <input
                            type="text"
                            value={newLinkTitle}
                            onChange={(e) => setNewLinkTitle(e.target.value)}
                            placeholder={tr("Label (optional)", "Etichetta (opzionale)")}
                            className="h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                          />
                          <button
                            type="submit"
                            className="h-[34px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{tr("Add", "Aggiungi")}</span>
                          </button>
                        </form>

                        {projectLinks.length === 0 ? (
                          <div className="text-[12px] text-[#6c727f]">
                            {tr(
                              "No links added yet. Paste GitHub, Figma, documentation, or production URLs.",
                              "Nessun collegamento aggiunto. Incolla URL GitHub, Figma, Documentazione o produzione."
                            )}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {projectLinks.map((lnk) => (
                              <div
                                key={lnk.id}
                                className="p-3 rw-squircle-control bg-[#14151a] border border-[#262932] flex items-center justify-between gap-2"
                              >
                                <a
                                  href={lnk.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex items-center gap-2.5 min-w-0 flex-1 group/ext"
                                >
                                  {renderLinkBadgeIcon(lnk.category)}
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-[12.5px] font-medium text-[#f1f3f5] group-hover/ext:underline truncate">
                                      {lnk.title}
                                    </span>
                                    <span className="text-[11px] font-mono text-[#6c727f] truncate">
                                      {lnk.url}
                                    </span>
                                  </div>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setPendingDestructive({ kind: "link", link: lnk })}
                                  aria-label={tf("Remove {title}", "Rimuovi {title}", { title: lnk.title })}
                                  className="w-7 h-7 rw-squircle-control text-[#6c727f] hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Relations & Team Collaborators (Collapsed by default) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                  <section
                    className="t-acc rw-squircle-card p-5 flex flex-col"
                    data-open={relationsOpen ? "true" : "false"}
                  >
                    <button
                      type="button"
                      aria-expanded={relationsOpen}
                      onClick={() => setRelationsOpen((v) => !v)}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="t-acc-chevron text-[#9ea4b0]">
                          <ChevronDown className="w-4 h-4" />
                        </span>
                        <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5] truncate">
                          {tr("Project relations", "Relazioni tra progetti")}
                        </h2>
                      </div>
                      {(parentProject || relatedProjects.length > 0) && (
                        <span className="text-[11px] font-mono text-[#6c727f] shrink-0">
                          {(parentProject ? 1 : 0) + relatedProjects.length}
                        </span>
                      )}
                    </button>

                    <div className="t-acc-panel" aria-hidden={!relationsOpen}>
                      <div className="t-acc-panel-inner min-h-0">
                        <div className="pt-3.5 flex flex-col gap-3.5">
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[12px] text-[#9ea4b0]">
                              {tr("Parent project", "Progetto principale")}
                            </span>
                            <CompactDropdown
                              options={[
                                { value: "none", label: tr("None (Standalone)", "Nessuno (Standalone)") },
                                ...otherProjects.map((op) => ({
                                  value: op.id,
                                  label: `${op.identifier} ${op.name}`,
                                })),
                              ]}
                              value={project.parentProjectId || "none"}
                              onChange={(val) =>
                                onUpdateProject({ parentProjectId: val === "none" ? null : val })
                              }
                              fullWidth
                            />
                          </div>
                          {otherProjects.length > 0 && (
                            <div className="flex flex-col gap-1.5">
                              <span className="text-[12px] text-[#9ea4b0]">
                                {tr("Related projects", "Progetti correlati")}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {otherProjects.slice(0, 8).map((op) => {
                                  const selected = (project.relatedProjectIds || []).includes(op.id);
                                  return (
                                    <button
                                      key={op.id}
                                      type="button"
                                      onClick={() => {
                                        const prev = project.relatedProjectIds || [];
                                        const next = selected
                                          ? prev.filter((id) => id !== op.id)
                                          : [...prev, op.id];
                                        onUpdateProject({ relatedProjectIds: next });
                                      }}
                                      className={cn(
                                        "px-2.5 py-1 rw-squircle-control border text-[11.5px] cursor-pointer transition-colors",
                                        selected
                                          ? "bg-[#262933] border-[#424859] text-white"
                                          : "bg-[#14151a] border-[#262932] text-[#9ea4b0] hover:text-white"
                                      )}
                                    >
                                      {op.identifier} {op.name}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </section>

                  <section
                    className="t-acc rw-squircle-card p-5 flex flex-col"
                    data-open={membersOpen ? "true" : "false"}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        aria-expanded={membersOpen}
                        onClick={() => setMembersOpen((v) => !v)}
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                      >
                        <span className="t-acc-chevron text-[#9ea4b0]">
                          <ChevronDown className="w-4 h-4" />
                        </span>
                        <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5] truncate">
                          {tf("Collaborators ({count})", "Collaboratori ({count})", {
                            count: project.memberIds.length,
                          })}
                        </h2>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMembersOpen(true);
                          setAddingMemberOpen((v) => !v);
                        }}
                        className="min-h-[1.75rem] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{tr("Assign", "Associa")}</span>
                      </button>
                    </div>

                    <div className="t-acc-panel" aria-hidden={!membersOpen}>
                      <div className="t-acc-panel-inner min-h-0">
                        <div className="pt-3.5 flex flex-col gap-3.5">
                          {addingMemberOpen && (
                            <div className="p-2.5 rw-squircle-tray flex flex-col gap-1 max-h-[160px] overflow-y-auto">
                              {availableMembersToAdd.length === 0 ? (
                                <span className="text-[12px] text-[#6c727f] px-1">
                                  {tr(
                                    "All workspace members are already linked.",
                                    "Tutti i membri del workspace sono già associati."
                                  )}
                                </span>
                              ) : (
                                availableMembersToAdd.map((acc) => (
                                  <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() => {
                                      const memberIds = [...project.memberIds, acc.id];
                                      onUpdateProject({
                                        memberIds,
                                        projectMembers: [
                                          ...currentProjectMembers,
                                          { accountId: acc.id, role: "member" },
                                        ],
                                      });
                                      setAddingMemberOpen(false);
                                    }}
                                    className="px-2 py-1.5 rw-squircle-control hover:bg-white/[0.05] flex items-center justify-between gap-2 text-left cursor-pointer"
                                  >
                                    <span className="inline-flex items-center gap-2 text-[12px] text-[#f1f3f5]">
                                      <RwUserAvatar
                                        name={acc.name}
                                        avatarUrl={acc.avatarUrl}
                                        initials={acc.initials}
                                        size="xs"
                                      />
                                      <span>{acc.name}</span>
                                    </span>
                                    <Plus className="w-3.5 h-3.5 text-[#9ea4b0]" />
                                  </button>
                                ))
                              )}
                            </div>
                          )}

                          <div className="flex flex-col gap-1.5">
                            {users
                              .filter((u) => u.id === project.leadId || project.memberIds.includes(u.id))
                              .map((member) => {
                                const isOwner = member.id === project.leadId;
                                const memberRole = isOwner
                                  ? "lead"
                                  : currentProjectMembers.find((item) => item.accountId === member.id)
                                      ?.role || "member";
                                return (
                                  <div
                                    key={member.id}
                                    className="px-2.5 py-2 rw-squircle-control bg-[#14151a] flex items-center justify-between gap-2"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <RwUserAvatar
                                        name={member.name}
                                        avatarUrl={member.avatarUrl}
                                        initials={member.initials}
                                        size="sm"
                                      />
                                      <div className="flex flex-col min-w-0">
                                        <span className="text-[12.5px] text-[#f1f3f5] truncate">
                                          {member.name}
                                        </span>
                                        <span className="text-[11px] font-mono text-[#6c727f] truncate">
                                          {member.email || member.role}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {isOwner ? (
                                        <span className="text-[10.5px] font-mono text-[#9ea4b0]">Lead</span>
                                      ) : (
                                        <CompactDropdown
                                          value={memberRole}
                                          options={[
                                            { value: "member", label: tr("Member", "Collaboratore") },
                                            { value: "viewer", label: tr("Viewer", "Visualizzatore") },
                                          ]}
                                          onChange={(role) => {
                                            const nextRole = role as ProjectMemberRole;
                                            onUpdateProject({
                                              projectMembers: currentProjectMembers.map((item) =>
                                                item.accountId === member.id
                                                  ? { ...item, role: nextRole }
                                                  : item
                                              ),
                                            });
                                          }}
                                          triggerClassName="h-6 min-h-0 px-1.5 text-[10.5px]"
                                        />
                                      )}
                                      {!isOwner && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPendingDestructive({ kind: "member", member })
                                          }
                                          aria-label={tf("Remove {name}", "Rimuovi {name}", { name: member.name })}
                                          className="w-6 h-6 rw-squircle-control text-[#6c727f] hover:text-rose-400 flex items-center justify-center cursor-pointer"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>

                {/* Project Status Updates Feed & Composer (Collapsed by default) */}
                <section
                  className="t-acc rw-squircle-card p-5 flex flex-col"
                  data-open={updatesOpen ? "true" : "false"}
                >
                  <button
                    type="button"
                    aria-expanded={updatesOpen}
                    onClick={() => setUpdatesOpen((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="t-acc-chevron text-[#9ea4b0]">
                        <ChevronDown className="w-4 h-4" />
                      </span>
                      <h2 className="rw-font-display text-[14px] font-semibold text-[#f1f3f5] truncate">
                        {tf("Status updates ({count})", "Aggiornamenti di stato ({count})", {
                          count: projectUpdates.length,
                        })}
                      </h2>
                    </div>
                  </button>

                  <div className="t-acc-panel" aria-hidden={!updatesOpen}>
                    <div className="t-acc-panel-inner min-h-0">
                      <div className="pt-4 flex flex-col gap-4">
                        {onAddProjectUpdate && (
                          <form onSubmit={handlePublishUpdate} className="flex flex-col gap-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(["on_track", "at_risk", "off_track"] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => setUpdateStatus(st)}
                                  className={cn(
                                    "px-2.5 py-1 rw-squircle-control border text-[11px] font-mono uppercase cursor-pointer",
                                    updateStatus === st
                                      ? st === "on_track"
                                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                        : st === "at_risk"
                                          ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                          : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                                      : "border-[#262932] bg-[#14151a] text-[#6c727f] hover:text-[#f1f3f5]"
                                  )}
                                >
                                  {updateStatusLabels[st]}
                                </button>
                              ))}
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={updateBody}
                                onChange={(e) => setUpdateBody(e.target.value)}
                                placeholder={tr(
                                  "Publish a short update on project status...",
                                  "Pubblica un aggiornamento breve sullo stato del progetto..."
                                )}
                                className="flex-1 h-[34px] px-3 rw-squircle-control bg-[#14151a] border border-[#262932] text-[12.5px] text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                              />
                              <button
                                type="submit"
                                disabled={!updateBody.trim()}
                                className="h-[34px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold cursor-pointer shrink-0"
                              >
                                {tr("Publish", "Pubblica")}
                              </button>
                            </div>
                          </form>
                        )}

                        {projectUpdates.length === 0 ? (
                          <div className="text-[12px] text-[#6c727f]">
                            {tr("No updates published yet.", "Nessun aggiornamento pubblicato.")}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2.5">
                            {projectUpdates.map((upd) => (
                              <div
                                key={upd.id}
                                className="p-3 rw-squircle-control bg-[#14151a] border border-[#23262f] flex flex-col gap-1.5"
                              >
                                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                                  <span
                                    className={cn(
                                      "px-2 py-0.5 rw-squircle-badge-sm uppercase border",
                                      upd.status === "on_track"
                                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                                        : upd.status === "at_risk"
                                          ? "border-amber-500/35 bg-amber-500/10 text-amber-300"
                                          : "border-rose-500/35 bg-rose-500/10 text-rose-300"
                                    )}
                                  >
                                    {updateStatusLabels[upd.status] || upd.status.replace("_", " ")}
                                  </span>
                                  <span className="text-[#6c727f]">
                                    {upd.createdAt?.slice(0, 10) || tr("Today", "Oggi")}
                                  </span>
                                </div>
                                <MarkdownContent content={upd.body} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {activeTab === "issues" && (
              <div className="flex flex-col gap-1">
                {projectIssues.length === 0 ? (
                  <div className="py-6 text-[13px] text-[#6c727f]">
                    {tr("No issues linked to this project.", "Nessuna issue associata a questo progetto.")}
                  </div>
                ) : (
                  projectIssues.map((iss) => (
                    <button
                      key={iss.id}
                      type="button"
                      onClick={() => onOpenIssue(iss.id)}
                      className="w-full px-3 py-2.5 rw-squircle-control flex items-center justify-between gap-3 hover:bg-white/[0.04] text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <IssueStatusGlyph status={iss.status as IssueStatus} />
                        <span className="text-[11px] font-mono text-[#6c727f] w-[52px] shrink-0">
                          {iss.identifier}
                        </span>
                        <span className="text-[13px] text-[#f1f3f5] truncate">{iss.title}</span>
                      </div>
                      <span className="text-[11.5px] text-[#6c727f] shrink-0">
                        {issueStatusMeta[iss.status].label}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {activeTab === "milestones" && (
              <div className="flex flex-col gap-2">
                {onAddMilestone && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setAddingMilestone((v) => !v)}
                      className="h-[28px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:border-[#323642] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{tr("New milestone", "Nuova milestone")}</span>
                    </button>
                  </div>
                )}

                {addingMilestone && onAddMilestone && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!msName.trim()) return;
                      onAddMilestone(msName.trim(), msDate || null);
                      setMsName("");
                      setMsDate("");
                      setAddingMilestone(false);
                    }}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_150px_auto] gap-2 items-center pb-2"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={msName}
                      onChange={(e) => setMsName(e.target.value)}
                      placeholder={tr("Milestone name (e.g. Beta Release)", "Nome milestone (es. Consegna Beta)")}
                      className="h-[32px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] outline-none"
                    />
                    <input
                      type="date"
                      value={msDate}
                      onChange={(e) => setMsDate(e.target.value)}
                      className="h-[32px] px-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] font-mono text-[#f1f3f5] outline-none"
                    />
                    <button
                      type="submit"
                      className="h-[32px] px-3.5 rw-squircle-control bg-[#f1f3f5] text-[#0c0d10] text-[12px] font-semibold cursor-pointer"
                    >
                      {tr("Add", "Aggiungi")}
                    </button>
                  </form>
                )}

                {project.milestones.length === 0 ? (
                  <div className="py-6 text-[13px] text-[#6c727f]">
                    {tr("No milestones defined for this project.", "Nessuna milestone definita su questo progetto.")}
                  </div>
                ) : (
                  project.milestones.map((ms) => (
                    <button
                      key={ms.id}
                      type="button"
                      onClick={() => onToggleMilestone(ms.id)}
                      className="w-full px-3 py-2.5 rw-squircle-control flex items-center justify-between gap-3 hover:bg-white/[0.04] text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            "w-4 h-4 rw-squircle-badge-sm border flex items-center justify-center shrink-0 transition-colors",
                            ms.completed
                              ? "bg-[#f1f3f5] border-[#f1f3f5] text-[#0c0d10]"
                              : "border-[#3a3e4d]"
                          )}
                        >
                          {ms.completed && <Check className="w-3 h-3 stroke-[2.75]" />}
                        </span>
                        <Milestone className="w-3.5 h-3.5 text-[#6c727f] shrink-0" />
                        <span
                          className={cn(
                            "text-[13px] truncate",
                            ms.completed ? "line-through text-[#6c727f]" : "text-[#f1f3f5] font-medium"
                          )}
                        >
                          {ms.name}
                        </span>
                      </div>
                      <span className="text-[11.5px] font-mono tabular-nums text-[#6c727f] shrink-0">
                        {ms.targetDate || "-"}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {activeTab === "costs" && (
              /* Midday-Inspired Financial Ledger & Action Bar */
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-7 text-[12px]">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#6c727f]">{tr("Subtotal", "Imponibile")}</span>
                      <span className="text-[15px] font-mono tabular-nums font-medium text-[#f1f3f5]">
                        {formatCurrency(totals.net)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#6c727f]">{tr("VAT 22%", "IVA 22%")}</span>
                      <span className="text-[15px] font-mono tabular-nums text-[#9ea4b0]">
                        {formatCurrency(totals.vat)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#6c727f]">{tr("Document total", "Totale documento")}</span>
                      <span className="text-[15px] font-mono tabular-nums font-semibold text-[#f1f3f5]">
                        {formatCurrency(totals.gross)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDdtOpen(true)}
                      className="h-[30px] px-3 rw-squircle-control border border-[#262932] bg-[#1c1e25] hover:border-[#323642] text-[12px] text-[#d4d8e0] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5 text-amber-400" />
                      <span>{tr("DDT Preview", "Anteprima DDT")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onExportFattureInCloud(
                          projectCosts.filter((c) => c.docStatus === "draft").map((c) => c.id)
                        )
                      }
                      className="h-[30px] px-3 rw-squircle-control border border-[#262932] bg-[#1c1e25] hover:border-[#323642] text-[12px] text-[#f1f3f5] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <NodeProviderBadge provider="fatture_in_cloud" size="xs" />
                      <span>{tr("Send DDT draft", "Invia bozza DDT")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingCost((v) => !v)}
                      className="h-[30px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>{tr("New item", "Nuova voce")}</span>
                    </button>
                  </div>
                </div>

                {addingCost && (
                  <form
                    onSubmit={handleAddCostSubmit}
                    className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={desc}
                      onChange={(e) => setDesc(e.target.value)}
                      placeholder={tr("Material or labor description...", "Descrizione materiale o manodopera...")}
                      className="sm:col-span-2 h-[32px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] placeholder:text-[#6c727f] focus:outline-none"
                    />
                    <div className="sm:col-span-1 min-w-0">
                      {clients.length > 0 ? (
                        <ClientSelectDropdown
                          clients={clients}
                          value={costClientId}
                          onChange={(cid, cl) => {
                            setCostClientId(cid);
                            if (cl) setCounterparty(cl.name);
                          }}
                          emptyLabel={tr("Other / Manual", "Altro / Manuale")}
                          placeholder={tr("Client", "Cliente")}
                          fullWidth
                          triggerClassName="h-[32px]"
                          onRequestNewClient={onRequestNewClient}
                        />
                      ) : (
                        <input
                          type="text"
                          value={counterparty}
                          onChange={(e) => setCounterparty(e.target.value)}
                          placeholder={tr("Client / Supplier", "Cliente / Fornitore")}
                          className="w-full h-[32px] px-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#f1f3f5] focus:outline-none"
                        />
                      )}
                    </div>
                    <input
                      type="number"
                      min="1"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      className="h-[32px] px-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] font-mono text-[#f1f3f5] focus:outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="h-[32px] px-2.5 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] font-mono text-[#f1f3f5] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingCost || !desc.trim()}
                      className="h-[32px] px-3 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold cursor-pointer disabled:cursor-not-allowed"
                    >
                      {submittingCost ? tr("Saving...", "Salvataggio...") : tr("Save", "Salva")}
                    </button>
                  </form>
                )}

                {/* Midday Clean Financial Data Table */}
                <div className="w-full overflow-x-auto chrono-rework-scroll">
                  {projectCosts.length === 0 ? (
                    <div className="py-6 text-[13px] text-[#6c727f]">
                      {tr(
                        "No cost or material entries recorded for this project.",
                        "Nessuna voce di costo o materiale registrata su questa commessa."
                      )}
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-[12.5px]">
                      <thead>
                        <tr className="text-[11px] font-medium text-[#6c727f]">
                          <th className="pt-2 pb-3 pr-3 font-medium">{tr("Type", "Tipo")}</th>
                          <th className="pt-2 pb-3 px-3 font-medium">{tr("Description", "Descrizione")}</th>
                          <th className="pt-2 pb-3 px-3 font-medium hidden md:table-cell">{tr("Counterparty", "Controparte")}</th>
                          <th className="pt-2 pb-3 px-3 font-medium text-right">{tr("Qty x Unit", "Qtà x Unitario")}</th>
                          <th className="pt-2 pb-3 px-3 font-medium text-right">{tr("Total", "Totale")}</th>
                          <th className="pt-2 pb-3 pl-3 font-medium text-right">{tr("Document", "Documento")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {projectCosts.map((row) => {
                          const rowTotal = row.quantity * row.unitPrice;
                          return (
                            <tr
                              key={row.id}
                              tabIndex={0}
                              onClick={() => {
                                setSelectedCostId(row.id);
                                setDdtOpen(true);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedCostId(row.id);
                                  setDdtOpen(true);
                                }
                              }}
                              title={tr("Open DDT preview", "Apri anteprima DDT")}
                              className="hover:bg-white/[0.04] cursor-pointer transition-colors"
                            >
                              <td className="py-2.5 pr-3 whitespace-nowrap">
                                <span className="text-[10.5px] font-mono uppercase text-[#9ea4b0]">
                                  {row.type}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-medium text-[#f1f3f5]">
                                {row.description}
                              </td>
                              <td className="py-2.5 px-3 text-[#9ea4b0] hidden md:table-cell">
                                {(() => {
                                  const rowClient = row.clientId
                                    ? clientById.get(row.clientId)
                                    : undefined;
                                  if (!rowClient) return row.counterparty;
                                  return (
                                    <span className="inline-flex items-center gap-2">
                                      <ClientLogoBadge
                                        name={rowClient.name}
                                        logoUrl={rowClient.logoUrl}
                                        clientType={rowClient.clientType}
                                        size="xs"
                                      />
                                      <span className="text-[#d4d8e0]">{rowClient.name}</span>
                                    </span>
                                  );
                                })()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#9ea4b0] whitespace-nowrap">
                                {row.quantity} {row.unit} x {formatCurrency(row.unitPrice)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#f1f3f5] font-medium whitespace-nowrap">
                                {formatCurrency(rowTotal)}
                              </td>
                              <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2 justify-end">
                                  <span
                                    className={cn(
                                      "px-2 py-0.5 rw-squircle-badge-sm text-[10.5px] font-mono border",
                                      row.docStatus === "synced"
                                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                                        : "border-[#262932] text-[#6c727f]"
                                    )}
                                  >
                                    {row.docNumber || tr("draft", "bozza")}
                                  </span>
                                  {onDeleteCost && (
                                    <button
                                      type="button"
                                      disabled={deletingCostIds.has(row.id)}
                                      aria-label={tf("Delete {name}", "Elimina {name}", { name: row.description })}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setPendingDestructive({ kind: "cost", cost: row });
                                      }}
                                      className="w-6 h-6 rw-squircle-control text-[#6c727f] hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-wait"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {activeTab === "files" && (
              onUploadAsset && onGetAssetUrl && onUpdateAsset && onDeleteAsset ? (
                <ProjectFilesSection
                  project={project}
                  assets={assets}
                  issues={issues}
                  clients={clients}
                  storageProviderLabel={storageProviderLabel}
                  missingTable={assetsMissingTable}
                  onUploadAsset={onUploadAsset}
                  onGetAssetUrl={onGetAssetUrl}
                  onUpdateAsset={onUpdateAsset}
                  onDeleteAsset={onDeleteAsset}
                  onGetAssetVersions={onGetAssetVersions}
                  onRestoreAssetVersion={onRestoreAssetVersion}
                  onOpenIssue={onOpenIssue}
                  onNotify={onNotify}
                />
              ) : (
                <div className="py-6 text-[13px] text-[#6c727f]">
                  {tr("Project Files module ready.", "Modulo File di progetto pronto.")}
                </div>
              )
            )}

            {activeTab === "nodes" && (
              <div className="flex flex-col gap-2">
                {projectNodes.length === 0 ? (
                  <div className="py-6 flex items-center justify-between gap-4 text-[13px] text-[#6c727f]">
                    <span>{tr("No Node workflows linked to this project.", "Nessun Node specifico legato a questo progetto.")}</span>
                    <button
                      type="button"
                      onClick={onNavigateNodes}
                      className="h-[28px] px-3 rw-squircle-control bg-[#1c1e25] border border-[#262932] text-[#f1f3f5] text-[12px] cursor-pointer"
                    >
                      {tr("Open Nodes", "Apri Nodes")}
                    </button>
                  </div>
                ) : (
                  projectNodes.map((n) => (
                    <div
                      key={n.id}
                      className="px-3 py-3 rw-squircle-control hover:bg-white/[0.035] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex flex-col gap-2 min-w-0">
                        <span className="text-[13px] font-medium text-[#f1f3f5] truncate">
                          {n.name}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rw-squircle-control bg-[#1c1e25] border border-[#262932] text-[11px] font-mono text-[#d4d8e0]">
                            <NodeProviderBadge provider={n.triggerProvider} size="xs" />
                            <span>{n.triggerEvent}</span>
                          </span>
                          {n.steps.map((s) => (
                            <React.Fragment key={s.id}>
                              <span className="text-[#6c727f] text-[11px]">-&gt;</span>
                              <span className="inline-flex items-center gap-1.5 px-2 py-1 rw-squircle-control bg-[#1c1e25] border border-[#262932] text-[11px] font-mono text-[#d4d8e0]">
                                <NodeProviderBadge provider={s.provider} size="xs" />
                                <span>{s.action}</span>
                              </span>
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onNavigateNodes}
                        className="text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer shrink-0"
                      >
                        {tr("Inspect", "Ispeziona")}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
            </TabPanelTransition>
          </div>

          {/* OpenStatus / Twenty Key-Value Property Panel (Above tabs on mobile, right col on desktop) */}
          {panelOpen && (
            <aside className="order-1 lg:order-2 flex min-w-0 flex-col gap-4 shrink-0 rounded-[12px] border border-[#232630] bg-[#14161c] p-4 lg:rounded-none lg:border-0 lg:border-l lg:border-[#20222b] lg:bg-transparent lg:p-0 lg:pt-1 lg:pl-6">
              <div className="text-[12px] font-medium text-[#9ea4b0]">{tr("Properties", "Proprietà")}</div>

              <div className="grid grid-cols-[78px_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 text-[12.5px]">
                <span className="text-[#6c727f] whitespace-nowrap">{tr("Status", "Stato")}</span>
                <CompactDropdown
                  size="md"
                  options={statusOptions}
                  value={project.status}
                  onChange={(val) =>
                    onUpdateProject({ status: val as DemoProject["status"] })
                  }
                  fullWidth
                />

                <span className="text-[#6c727f] whitespace-nowrap">{tr("Priority", "Priorità")}</span>
                <CompactDropdown
                  size="md"
                  options={priorityOptions}
                  value={project.priority}
                  onChange={(val) => onUpdateProject({ priority: val as Priority })}
                  fullWidth
                />

                <span className="text-[#6c727f] whitespace-nowrap">Lead</span>
                <CompactDropdown
                  size="md"
                  options={leadOptions}
                  value={project.leadId}
                  onChange={(val) => onUpdateProject({ leadId: val })}
                  fullWidth
                />

                <span className="text-[#6c727f] whitespace-nowrap">{tr("Clients", "Clienti")}</span>
                <ClientMultiSelectDropdown
                  clients={clients}
                  value={projectClientIds}
                  onChange={(clientIds) =>
                    onUpdateProject({ clientIds, clientId: clientIds[0] || null })
                  }
                  placeholder={tr("Select clients", "Seleziona clienti")}
                  align="right"
                  fullWidth
                  onRequestNewClient={onRequestNewClient}
                />

                <label htmlFor="rw-proj-start" className="text-[#6c727f] whitespace-nowrap">
                  {tr("Start", "Inizio")}
                </label>
                <input
                  id="rw-proj-start"
                  type="date"
                  value={project.startDate ? project.startDate.slice(0, 10) : ""}
                  onChange={(e) => onUpdateProject({ startDate: e.target.value || null })}
                  className="h-[30px] w-full min-w-0 px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:bg-[#242730] hover:border-[#323642] font-mono text-[12px] text-[#d4d8e0] outline-none [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60 hover:[&::-webkit-calendar-picker-indicator]:opacity-100 transition-colors"
                />

                <label htmlFor="rw-proj-target" className="text-[#6c727f] whitespace-nowrap">
                  Target
                </label>
                <input
                  id="rw-proj-target"
                  type="date"
                  value={project.targetDate && project.targetDate !== "-" ? project.targetDate.slice(0, 10) : ""}
                  onChange={(e) => onUpdateProject({ targetDate: e.target.value || "-" })}
                  className="h-[30px] w-full min-w-0 px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:bg-[#242730] hover:border-[#323642] font-mono text-[12px] text-[#d4d8e0] outline-none [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60 hover:[&::-webkit-calendar-picker-indicator]:opacity-100 transition-colors"
                />

                <span className="text-[#6c727f] whitespace-nowrap">{tr("Milestones", "Milestone")}</span>
                <span className="inline-flex items-center gap-2 font-mono tabular-nums text-[#f1f3f5] min-w-0">
                  <CompletionRing percent={msPct} size={15} strokeWidth={2.2} />
                  <span>
                    {msPct}% ({doneMs}/{project.milestones.length})
                  </span>
                </span>

                <span className="text-[#6c727f] whitespace-nowrap">{tr("Issues", "Issue")}</span>
                <span className="inline-flex items-center gap-2 font-mono tabular-nums text-[#f1f3f5] min-w-0">
                  <CompletionRing percent={issuesPct} size={15} strokeWidth={2.2} />
                  <span>
                    {issuesPct}% ({doneIssues}/{projectIssues.length})
                  </span>
                </span>
              </div>

              {(projectLinks.length > 0 || project.repoUrl) && (
                <div
                  className="t-acc mt-1 flex flex-col"
                  data-open={sideResourcesOpen ? "true" : "false"}
                >
                  <button
                    type="button"
                    aria-expanded={sideResourcesOpen}
                    onClick={() => setSideResourcesOpen((v) => !v)}
                    className="w-full h-[32px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#232630] hover:border-[#323642] flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#9ea4b0] hover:text-[#f1f3f5] text-left cursor-pointer transition-colors"
                  >
                    <span className="truncate">
                      {tf("Active resources ({count})", "Risorse attive ({count})", {
                        count: projectLinks.length || (project.repoUrl ? 1 : 0),
                      })}
                    </span>
                    <span className="t-acc-chevron shrink-0">
                      <ChevronDown className="w-3.5 h-3.5" />
                    </span>
                  </button>
                  <div className="t-acc-panel" aria-hidden={!sideResourcesOpen}>
                    <div className="t-acc-panel-inner min-h-0">
                      <div className="pt-2 px-1 flex flex-col gap-1.5">
                        {projectLinks.map((lnk) => (
                          <a
                            key={`side-${lnk.id}`}
                            href={lnk.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors"
                          >
                            {renderLinkBadgeIcon(lnk.category)}
                            <span className="truncate">{lnk.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 text-[#6c727f]" />
                          </a>
                        ))}
                        {projectLinks.length === 0 && project.repoUrl && (
                          <a
                            href={project.repoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 text-[12px] text-[#9ea4b0] hover:text-[#f1f3f5] transition-colors"
                          >
                            <NodeProviderBadge provider="github" size="xs" />
                            <span className="truncate">{tr("GitHub Repository", "Repository GitHub")}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 text-[#6c727f]" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowIconPicker(true)}
                  className="h-[30px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:bg-[#242730] hover:border-[#323642] text-[11.5px] text-[#d4d8e0] flex items-center justify-center truncate cursor-pointer transition-colors"
                >
                  {tr("Change icon", "Cambia icona")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCoverPicker(true)}
                  className="h-[30px] px-2.5 rw-squircle-control bg-[#1c1e25] border border-[#262932] hover:bg-[#242730] hover:border-[#323642] text-[11.5px] text-[#d4d8e0] flex items-center justify-center truncate cursor-pointer transition-colors"
                >
                  {tr("Change cover", "Cambia copertina")}
                </button>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Midday-Style Slide-Over DDT Document Sheet */}
      {ddtOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setDdtOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-[520px] h-full bg-[#121317] border-l border-[#262932] shadow-2xl p-5 sm:p-6 flex flex-col gap-5 overflow-y-auto chrono-rework-scroll"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 rw-font-display text-[14px] font-semibold text-[#f1f3f5]">
                <NodeProviderBadge provider="ddt_pdf" size="xs" />
                <span>
                  {tf("Delivery Note ({id})", "Documento di Trasporto ({id})", {
                    id: project.identifier,
                  })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDdtOpen(false)}
                aria-label={tr("Close DDT sheet", "Chiudi foglio DDT")}
                className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 rw-squircle-paper flex flex-col gap-5 text-[12px] shadow-sm">
              <div className="flex items-start justify-between pb-1">
                <div>
                  <div className="text-[14px] font-bold tracking-tight text-[#111827]">
                    {tr("DELIVERY NOTE", "DOCUMENTO DI TRASPORTO")}
                  </div>
                  <div className="text-[#525866] mt-0.5">
                    {project.identifier} - {project.name}
                  </div>
                </div>
                <div className="text-right font-mono text-[11.5px] text-[#111827]">
                  <div className="font-bold">{tr("DDT No. 2026/104", "DDT N. 2026/104")}</div>
                  <div className="text-[#525866]">{formatDate("2026-12-26")}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-[#eef0f3] px-3.5 py-2.5 rw-squircle-control">
                <div>
                  <div className="text-[11px] text-[#525866]">{tr("Sender", "Mittente")}</div>
                  <div className="font-semibold text-[#111827]">Chrono Operations S.r.l.</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#525866]">{tr("Recipient", "Destinatario")}</div>
                  <div className="font-semibold text-[#111827] flex items-center gap-2 mt-0.5">
                    {ddtRecipientClient && (
                      <ClientLogoBadge
                        name={ddtRecipientClient.name}
                        logoUrl={ddtRecipientClient.logoUrl}
                        clientType={ddtRecipientClient.clientType}
                        size="xs"
                      />
                    )}
                    <span>
                      {ddtRecipientClient?.name || activeCost?.counterparty || tr("Project Client", "Cliente Commessa")}
                    </span>
                  </div>
                  {(ddtRecipientClient?.vatNumber || ddtRecipientClient?.sdiCode || ddtRecipientAddress) && (
                    <div className="text-[10.5px] text-[#525866] mt-0.5 font-mono">
                      {[
                        ddtRecipientClient?.vatNumber
                          ? `${tr("VAT", "P.IVA")} ${ddtRecipientClient.vatNumber}`
                          : null,
                        ddtRecipientClient?.sdiCode ? `SDI ${ddtRecipientClient.sdiCode}` : null,
                      ]
                        .filter(Boolean)
                        .join(" - ")}
                      {ddtRecipientAddress ? ` - ${ddtRecipientAddress}` : ""}
                    </div>
                  )}
                </div>
              </div>

              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] text-[#525866]">
                    <th className="pt-1 pb-2.5 font-medium">{tr("Description", "Descrizione")}</th>
                    <th className="pt-1 pb-2.5 text-right font-medium">{tr("Qty", "Qta")}</th>
                    <th className="pt-1 pb-2.5 text-right font-medium">{tr("Amount", "Importo")}</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {projectCosts.map((c) => {
                    const isFocused = activeCost?.id === c.id;
                    return (
                      <tr
                        key={c.id}
                        className={cn(
                          "transition-colors",
                          isFocused ? "bg-[#e5e9f0]" : "even:bg-[#f1f3f5]"
                        )}
                      >
                        <td className="py-2 px-1.5 font-sans text-[#111827] font-medium">
                          {c.description}
                        </td>
                        <td className="py-2 px-1.5 text-right text-[#374151]">
                          {c.quantity} {c.unit}
                        </td>
                        <td className="py-2 px-1.5 text-right text-[#111827] font-semibold">
                          {formatCurrency(c.quantity * c.unitPrice)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="flex justify-end bg-[#eef0f3] px-3.5 py-2.5 rw-squircle-control font-mono font-bold text-[12.5px] text-[#111827]">
                {tf("Subtotal: {amount} (excl. VAT)", "Imponibile: {amount} (IVA esclusa)", {
                  amount: formatCurrency(totals.net),
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 mt-auto pt-2">
              <button
                type="button"
                onClick={() => setDdtOpen(false)}
                className="h-[32px] px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
              >
                {tr("Close", "Chiudi")}
              </button>
              {onUploadAsset && (
                <button
                  type="button"
                  disabled={savingDdtToFiles}
                  onClick={() => void handleSaveDdtToFiles()}
                  className="h-[32px] px-3.5 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] disabled:opacity-45 text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#9ea4b0]" />
                  <span>
                    {savingDdtToFiles
                      ? tr("Archiving...", "Archiviazione...")
                      : tr("Save to Files", "Salva in Files")}
                  </span>
                </button>
              )}
              <button
                type="button"
                disabled={buildingDdtPdf}
                onClick={() => void openProjectDdtPdf("pdf_compiler")}
                className="h-[32px] px-3.5 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] text-[12px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileEdit className="w-3.5 h-3.5 text-amber-300" />
                <span>{tr("Fill & Sign", "Compila & Firma")}</span>
              </button>
              <button
                type="button"
                disabled={buildingDdtPdf}
                onClick={async () => {
                  const ids = projectCosts.map((c) => c.id);
                  await openProjectDdtPdf("pdf_visualizer");
                  if (onExportDdtPdf) {
                    void onExportDdtPdf(ids);
                  }
                }}
                className="h-[32px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSearch className="w-3.5 h-3.5" />
                <span>
                  {buildingDdtPdf
                    ? tr("Generating...", "Generazione...")
                    : tr("Open in PdfVisualizer", "Apri in PdfVisualizer")}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {extMediaModal.open && (
        <AdaptiveMediaModal
          open={extMediaModal.open}
          mode={extMediaModal.mode}
          src={extMediaModal.src}
          title={extMediaModal.title}
          onClose={() => setExtMediaModal((prev) => ({ ...prev, open: false }))}
        />
      )}

      <ProjectIconPicker
        isOpen={showIconPicker}
        onClose={() => setShowIconPicker(false)}
        icon={project.icon}
        iconBg={project.iconBg}
        iconColor={project.iconColor}
        projectName={project.name}
        supabaseAssets={supabaseMedia}
        onSave={(cust) => {
          onUpdateProject({
            icon: cust.icon,
            iconBg: cust.iconBg,
            iconColor: cust.iconColor,
          });
          onNotify(tr("Project icon updated.", "Icona progetto aggiornata."));
        }}
      />

      <ProjectCoverPicker
        isOpen={showCoverPicker}
        onClose={() => setShowCoverPicker(false)}
        currentCoverUrl={project.coverUrl || null}
        currentCoverGradient={project.coverGradient || null}
        supabaseAssets={supabaseMedia}
        onSave={(cover) => {
          onUpdateProject({
            coverUrl: cover.coverUrl || "",
            coverGradient: cover.coverGradient || null,
          });
          onNotify(tr("Project cover updated.", "Copertina progetto aggiornata."));
        }}
      />

      <ConfirmDestructiveDialog
        open={Boolean(pendingDestructive)}
        title={
          pendingDestructive?.kind === "cost"
            ? tr("Delete this cost entry?", "Eliminare questa voce di costo?")
            : pendingDestructive?.kind === "link"
              ? tr("Remove this project link?", "Rimuovere questo collegamento?")
              : tr("Remove collaborator from project?", "Rimuovere il collaboratore dal progetto?")
        }
        itemName={
          pendingDestructive?.kind === "cost"
            ? pendingDestructive.cost.description
            : pendingDestructive?.kind === "link"
              ? pendingDestructive.link.title
              : pendingDestructive?.kind === "member"
                ? pendingDestructive.member.name
                : undefined
        }
        itemMeta={
          pendingDestructive?.kind === "cost"
            ? `${pendingDestructive.cost.quantity} ${pendingDestructive.cost.unit} - ${formatCurrency(
                pendingDestructive.cost.quantity *
                  pendingDestructive.cost.unitPrice *
                  (1 + pendingDestructive.cost.vatRate / 100)
              )}`
            : pendingDestructive?.kind === "link"
              ? pendingDestructive.link.url
              : pendingDestructive?.kind === "member"
                ? pendingDestructive.member.email || pendingDestructive.member.handle
                : undefined
        }
        description={
          pendingDestructive?.kind === "cost"
            ? tr(
                "The entry will be permanently deleted from project costs.",
                "La voce verrà eliminata definitivamente dai costi del progetto."
              )
            : pendingDestructive?.kind === "link"
              ? tr(
                  "The link will be removed from the project resources.",
                  "Il collegamento verrà rimosso dalle risorse del progetto."
                )
              : tr(
                  "The member will be unlinked from this project.",
                  "Il collaboratore verrà scollegato da questo progetto."
                )
        }
        confirmLabel={
          pendingDestructive?.kind === "cost"
            ? tr("Delete entry", "Elimina voce")
            : pendingDestructive?.kind === "link"
              ? tr("Remove link", "Rimuovi link")
              : tr("Remove member", "Rimuovi collaboratore")
        }
        busy={confirmDeleteBusy}
        onCancel={() => {
          if (!confirmDeleteBusy) setPendingDestructive(null);
        }}
        onConfirm={async () => {
          if (!pendingDestructive || confirmDeleteBusy) return;
          setConfirmDeleteBusy(true);
          try {
            if (pendingDestructive.kind === "cost") {
              await handleDeleteCostClick(pendingDestructive.cost.id);
            } else if (pendingDestructive.kind === "link") {
              handleRemoveLink(pendingDestructive.link.id);
            } else if (pendingDestructive.kind === "member") {
              const member = pendingDestructive.member;
              const memberIds = project.memberIds.filter((id) => id !== member.id);
              onUpdateProject({
                memberIds,
                projectMembers: currentProjectMembers.filter(
                  (item) => item.accountId !== member.id
                ),
              });
              onNotify(tr("Collaborator removed.", "Collaboratore rimosso."));
            }
            setPendingDestructive(null);
          } finally {
            setConfirmDeleteBusy(false);
          }
        }}
      />
    </div>
  );
};
