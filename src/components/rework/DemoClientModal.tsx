"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Building2,
  Check,
  FolderKanban,
  Globe,
  Plus,
  Receipt,
  Search,
  Star,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/cloudConfig";
import { resolveClientMediaUrl } from "@/lib/mediaUrl";
import { buildClientAuthHeaders } from "@/lib/nodes/clientAuth";
import type { SupabaseCoverAsset } from "@/components/projects/ProjectCoverPicker";
import type {
  ClientContactPerson,
  ClientRecord,
  ClientStatus,
  ClientType,
} from "@/types";
import type { EnrichmentCandidate } from "@/lib/clientEnrichment";
import type { DemoCostRow, DemoProject } from "./demoData";
import { ClientLogoBadge, ClientSelectDropdown } from "./ClientSelector";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { CompactDropdown, ConfirmDestructiveDialog, RwNativeDialog } from "./SaaSPrimitives";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

export interface DemoClientModalProps {
  open: boolean;
  client: ClientRecord | null;
  allClients: ClientRecord[];
  projects?: DemoProject[];
  costs?: DemoCostRow[];
  supabaseMedia?: SupabaseCoverAsset[];
  isLiveBackend: boolean;
  activeWorkspaceId?: string;
  onClose: () => void;
  onSave: (
    payload: Omit<ClientRecord, "id" | "workspaceId" | "createdAt" | "updatedAt"> & {
      id?: string;
    }
  ) => Promise<boolean>;
  onDelete?: (clientId: string) => Promise<void> | void;
  onOpenProject?: (projectId: string) => void;
  onSelectClient?: (clientId: string) => void;
}

function getOfflineEnrichmentPresets(isIt: boolean): EnrichmentCandidate[] {
  return [
    {
      id: "preset-vercel",
      source: "wikidata",
      sourceLabel: "Wikidata",
      name: "Vercel Inc.",
      legalForm: "Corporation",
      website: "https://vercel.com",
      domain: "vercel.com",
      addressCity: "San Francisco",
      addressCountry: "US",
      logoUrl: "https://www.google.com/s2/favicons?domain=vercel.com&sz=128",
      summary: isIt
        ? "Piattaforma cloud frontend ed Edge Runtime"
        : "Frontend cloud platform & Edge Runtime",
    },
    {
      id: "preset-ferrero",
      source: "vies",
      sourceLabel: "EU VIES",
      name: "FERRERO COMMERCIALE ITALIA S.R.L.",
      legalForm: "S.r.l.",
      vatNumber: "IT03629090048",
      taxCode: "03629090048",
      website: "https://ferrero.it",
      domain: "ferrero.it",
      addressStreet: "PIAZZALE PIETRO FERRERO 1",
      addressZip: "12051",
      addressCity: "ALBA",
      addressProvince: "CN",
      addressCountry: "IT",
      logoUrl: "https://www.google.com/s2/favicons?domain=ferrero.it&sz=128",
      summary: isIt
        ? "Partita IVA verificata VIES UE"
        : "EU VIES verified VAT number",
    },
  ];
}

export const DemoClientModal: React.FC<DemoClientModalProps> = ({
  open,
  client,
  allClients,
  projects = [],
  costs = [],
  supabaseMedia = [],
  isLiveBackend,
  activeWorkspaceId,
  onClose,
  onSave,
  onDelete,
  onOpenProject,
  onSelectClient,
}) => {
  const { isIt, tr, tf, formatCurrency } = useTranslation();
  const formId = useId();
  const isEditing = Boolean(client);

  const [tab, setTab] = useState<"details" | "links">("details");
  const [clientType, setClientType] = useState<ClientType>("company");
  const [status, setStatus] = useState<ClientStatus>("active");
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [legalForm, setLegalForm] = useState("");
  const [companyClientId, setCompanyClientId] = useState<string | null>(null);
  const [companyRole, setCompanyRole] = useState("");

  const [vatNumber, setVatNumber] = useState("");
  const [taxCode, setTaxCode] = useState("");
  const [sdiCode, setSdiCode] = useState("");
  const [pec, setPec] = useState("");
  const [atecoCode, setAtecoCode] = useState("");

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [domain, setDomain] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  const [addressStreet, setAddressStreet] = useState("");
  const [addressZip, setAddressZip] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressProvince, setAddressProvince] = useState("");
  const [addressCountry, setAddressCountry] = useState("IT");
  const [notes, setNotes] = useState("");
  const [contacts, setContacts] = useState<ClientContactPerson[]>([]);

  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupResults, setLookupResults] = useState<EnrichmentCandidate[]>([]);
  const [lookupNotice, setLookupNotice] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const [confirmDeleteClientOpen, setConfirmDeleteClientOpen] = useState(false);
  const [confirmRemoveContact, setConfirmRemoveContact] = useState<ClientContactPerson | null>(
    null
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmDeleteClientOpen(false);
    setConfirmRemoveContact(null);
    setTab("details");
    setLookupResults([]);
    setLookupNotice(null);
    setFormError(null);

    if (client) {
      setClientType(client.clientType);
      setStatus(client.status);
      setName(client.name);
      setNameTouched(true);
      setFirstName(client.firstName || "");
      setLastName(client.lastName || "");
      setLegalForm(client.legalForm || "");
      setCompanyClientId(client.companyClientId || null);
      setCompanyRole(client.companyRole || "");
      setVatNumber(client.vatNumber || "");
      setTaxCode(client.taxCode || "");
      setSdiCode(client.sdiCode || "");
      setPec(client.pec || "");
      setAtecoCode(client.atecoCode || "");
      setEmail(client.email || "");
      setPhone(client.phone || "");
      setWebsite(client.website || "");
      setDomain(client.domain || "");
      setLogoUrl(client.logoUrl || "");
      setAddressStreet(client.addressStreet || "");
      setAddressZip(client.addressZip || "");
      setAddressCity(client.addressCity || "");
      setAddressProvince(client.addressProvince || "");
      setAddressCountry(client.addressCountry || "IT");
      setNotes(client.notes || "");
      setContacts(client.contacts || []);
      setLookupQuery(client.vatNumber || client.domain || "");
      return;
    }

    setClientType("company");
    setStatus("active");
    setName("");
    setNameTouched(false);
    setFirstName("");
    setLastName("");
    setLegalForm("");
    setCompanyClientId(null);
    setCompanyRole("");
    setVatNumber("");
    setTaxCode("");
    setSdiCode("");
    setPec("");
    setAtecoCode("");
    setEmail("");
    setPhone("");
    setWebsite("");
    setDomain("");
    setLogoUrl("");
    setAddressStreet("");
    setAddressZip("");
    setAddressCity("");
    setAddressProvince("");
    setAddressCountry("IT");
    setNotes("");
    setContacts([]);
    setLookupQuery("");
  }, [open, client]);

  const linkedIndividuals = useMemo(
    () =>
      client && client.clientType === "company"
        ? allClients.filter(
            (c) => c.clientType === "individual" && c.companyClientId === client.id
          )
        : [],
    [client, allClients]
  );

  const linkedProjects = useMemo(
    () =>
      client
        ? projects.filter(
            (project) =>
              project.clientIds?.includes(client.id) || project.clientId === client.id
          )
        : [],
    [client, projects]
  );

  const linkedCosts = useMemo(() => {
    if (!client) return [];
    const projIds = new Set(linkedProjects.map((p) => p.id));
    return costs.filter(
      (c) =>
        c.clientId === client.id ||
        (!c.clientId && projIds.has(c.projectId))
    );
  }, [client, costs, linkedProjects]);

  const runEnrichmentLookup = async (customQuery?: string) => {
    const q = (customQuery ?? lookupQuery).trim() || vatNumber.trim() || domain.trim() || name.trim();
    if (!q) {
      setLookupNotice(
        tr(
          "Enter an IT/EU VAT number, company name, or web domain before searching.",
          "Inserisci una P.IVA IT/UE, ragione sociale o dominio web prima di cercare."
        )
      );
      return;
    }

    setLookupBusy(true);
    setLookupNotice(null);

    try {
      if (!isLiveBackend) {
        const ql = q.toLowerCase();
        const matches = getOfflineEnrichmentPresets(isIt).filter(
          (p) =>
            p.name.toLowerCase().includes(ql) ||
            (p.vatNumber || "").toLowerCase().includes(ql) ||
            (p.domain || "").toLowerCase().includes(ql)
        );
        if (matches.length > 0) {
          setLookupResults(matches);
          applyCandidate(matches[0]);
          setLookupNotice(
            tf("Data found from {source}.", "Trovati dati da {source}.", {
              source: matches[0].sourceLabel,
            })
          );
        } else {
          const cleanDom = ql.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
          if (cleanDom.includes(".")) {
            const synthetic: EnrichmentCandidate = {
              id: `dom-${cleanDom}`,
              source: "domain",
              sourceLabel: tr("Web Domain", "Dominio Web"),
              name: cleanDom.split(".")[0].toUpperCase(),
              website: `https://${cleanDom}`,
              domain: cleanDom,
              logoUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanDom)}&sz=128`,
              summary: tf("Logo fetched from {domain}", "Logo recuperato da {domain}", {
                domain: cleanDom,
              }),
            };
            setLookupResults([synthetic]);
            applyCandidate(synthetic);
            setLookupNotice(
              tr(
                "Fetched domain and logo in local preview.",
                "Recuperato dominio e logo in anteprima locale."
              )
            );
          } else {
            setLookupResults([]);
            setLookupNotice(
              tr(
                "In local preview, try a domain (e.g. vercel.com) or IT03629090048. Connect Supabase for live VIES/GLEIF/Wikidata queries.",
                "In anteprima locale prova con un dominio (es. vercel.com) o IT03629090048. Collega Supabase per query live su VIES/GLEIF/Wikidata."
              )
            );
          }
        }
        return;
      }

      const headers = await buildClientAuthHeaders({ "Content-Type": "application/json" });
      const res = await apiFetch("/api/clients/lookup", {
        method: "POST",
        headers,
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          query: q,
          vatNumber: vatNumber.trim() || undefined,
          taxCode: taxCode.trim() || undefined,
          domain: domain.trim() || website.trim() || undefined,
          countryCode: addressCountry || "IT",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLookupNotice(data.error || tr("Metadata lookup failed.", "Ricerca metadati non riuscita."));
        return;
      }

      const cands = Array.isArray(data.candidates) ? (data.candidates as EnrichmentCandidate[]) : [];
      setLookupResults(cands);
      if (data.prefill) {
        applyCandidate(data.prefill);
      }

      const sources = Array.isArray(data.sourcesUsed) ? data.sourcesUsed.join(", ") : "";
      const warnings = Array.isArray(data.warnings) ? data.warnings.join(" ") : "";
      if (cands.length > 0) {
        setLookupNotice(
          tf(
            "Filled from: {sources}. Select a variant below to refine.",
            "Compilato da: {sources}. Seleziona una variante sotto per perfezionare.",
            { sources }
          )
        );
      } else {
        setLookupNotice(
          warnings ||
            tf(
              "No automatic match from {sources}. You can enter the details manually.",
              "Nessun riscontro automatico da {sources}. Puoi inserire i dati manualmente.",
              { sources: sources || tr("public registries", "registri pubblici") }
            )
        );
      }
    } finally {
      setLookupBusy(false);
    }
  };

  const applyCandidate = (cand: Partial<EnrichmentCandidate>) => {
    if (cand.name) {
      setName(cand.name);
      setNameTouched(true);
    }
    if (cand.legalForm) setLegalForm(cand.legalForm);
    if (cand.vatNumber) setVatNumber(cand.vatNumber);
    if (cand.taxCode) setTaxCode(cand.taxCode);
    if (cand.sdiCode) setSdiCode(cand.sdiCode);
    if (cand.pec) setPec(cand.pec);
    if (cand.atecoCode) setAtecoCode(cand.atecoCode);
    if (cand.website) setWebsite(cand.website);
    if (cand.domain) setDomain(cand.domain);
    if (cand.logoUrl) setLogoUrl(cand.logoUrl);
    if (cand.addressStreet) setAddressStreet(cand.addressStreet);
    if (cand.addressZip) setAddressZip(cand.addressZip);
    if (cand.addressCity) setAddressCity(cand.addressCity);
    if (cand.addressProvince) setAddressProvince(cand.addressProvince);
    if (cand.addressCountry) setAddressCountry(cand.addressCountry);
  };

  const applyCompanyDefaults = (
    nextComp: ClientRecord,
    prevComp: ClientRecord | null,
    force = false
  ) => {
    const mergeField = (
      currentVal: string,
      nextVal: string | null | undefined,
      prevVal: string | null | undefined,
      setter: (val: string) => void
    ) => {
      const n = (nextVal || "").trim();
      const c = currentVal.trim();
      const p = (prevVal || "").trim();
      if (force || !c || (p && c === p)) {
        setter(n);
      }
    };

    mergeField(vatNumber, nextComp.vatNumber, prevComp?.vatNumber, setVatNumber);
    mergeField(taxCode, nextComp.taxCode, prevComp?.taxCode, setTaxCode);
    mergeField(sdiCode, nextComp.sdiCode, prevComp?.sdiCode, setSdiCode);
    mergeField(pec, nextComp.pec, prevComp?.pec, setPec);
    mergeField(atecoCode, nextComp.atecoCode, prevComp?.atecoCode, setAtecoCode);
    mergeField(email, nextComp.email, prevComp?.email, setEmail);
    mergeField(phone, nextComp.phone, prevComp?.phone, setPhone);
    mergeField(website, nextComp.website, prevComp?.website, setWebsite);
    mergeField(domain, nextComp.domain, prevComp?.domain, setDomain);
    mergeField(logoUrl, nextComp.logoUrl, prevComp?.logoUrl, setLogoUrl);
    mergeField(addressStreet, nextComp.addressStreet, prevComp?.addressStreet, setAddressStreet);
    mergeField(addressZip, nextComp.addressZip, prevComp?.addressZip, setAddressZip);
    mergeField(addressCity, nextComp.addressCity, prevComp?.addressCity, setAddressCity);
    mergeField(
      addressProvince,
      nextComp.addressProvince,
      prevComp?.addressProvince,
      setAddressProvince
    );
    mergeField(
      addressCountry,
      nextComp.addressCountry || "IT",
      prevComp?.addressCountry,
      setAddressCountry
    );
  };

  const handleSelectAssociatedCompany = (nextCompanyId: string | null) => {
    const prevComp = companyClientId
      ? allClients.find((c) => c.id === companyClientId) || null
      : null;
    const nextComp = nextCompanyId
      ? allClients.find((c) => c.id === nextCompanyId) || null
      : null;
    setCompanyClientId(nextCompanyId);
    if (nextComp) {
      applyCompanyDefaults(nextComp, prevComp, false);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "icon");
      const headers = await buildClientAuthHeaders();
      const res = await apiFetch("/api/upload", {
        method: "POST",
        headers,
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        setLogoUrl(String(data.url));
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") setLogoUrl(reader.result);
        };
        reader.readAsDataURL(file);
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  const addContactRow = () => {
    setContacts((prev) => [
      ...prev,
      {
        id: `cnt-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        name: "",
        firstName: "",
        lastName: "",
        role: "",
        email: "",
        phone: "",
        isPrimary: prev.length === 0,
      },
    ]);
  };

  const updateContact = (id: string, patch: Partial<ClientContactPerson>) => {
    setContacts((prev) =>
      prev.map((c) => {
        if (patch.isPrimary && c.id !== id) return { ...c, isPrimary: false };
        if (c.id !== id) return c;
        const next = { ...c, ...patch };
        if (patch.firstName !== undefined || patch.lastName !== undefined) {
          next.name = [next.firstName, next.lastName].filter(Boolean).join(" ") || next.name;
        }
        return next;
      })
    );
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current || deletingRef.current) return;
    const resolvedName =
      name.trim() || [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
    if (!resolvedName) {
      setFormError(
        clientType === "company"
          ? tr("Enter the company name.", "Inserisci la ragione sociale.")
          : tr("Enter first and last name.", "Inserisci nome e cognome.")
      );
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setFormError(null);
    try {
      const ok = await onSave({
        ...(client?.id ? { id: client.id } : {}),
        clientType,
        status,
        name: resolvedName,
        firstName: clientType === "individual" ? firstName.trim() || null : null,
        lastName: clientType === "individual" ? lastName.trim() || null : null,
        legalForm: clientType === "company" ? legalForm.trim() || null : null,
        companyClientId: clientType === "individual" ? companyClientId : null,
        companyRole: clientType === "individual" ? companyRole.trim() || null : null,
        vatNumber: vatNumber.trim() || null,
        taxCode: taxCode.trim() || null,
        sdiCode: sdiCode.trim() || null,
        pec: pec.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        website: website.trim() || null,
        domain: domain.trim() || null,
        addressStreet: addressStreet.trim() || null,
        addressZip: addressZip.trim() || null,
        addressCity: addressCity.trim() || null,
        addressProvince: addressProvince.trim() || null,
        addressCountry: (addressCountry.trim() || "IT").toUpperCase(),
        atecoCode: atecoCode.trim() || null,
        logoUrl: logoUrl.trim() || null,
        notes: notes.trim() || null,
        contacts: clientType === "company" ? contacts : [],
        externalProvider: client?.externalProvider || null,
        externalId: client?.externalId || null,
        enrichmentMeta: client?.enrichmentMeta || {},
      });
      if (ok) onClose();
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : tr("Failed to save client.", "Errore salvataggio cliente.")
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <RwNativeDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rw-client-modal-title"
      maxWidth="54rem"
      className="p-5 sm:p-6 max-h-[92dvh] flex flex-col bg-[#14161c]"
    >
      {/* Top Header */}
      <div className="flex items-start justify-between gap-3 pb-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <ClientLogoBadge
            name={name || tr("New client", "Nuovo cliente")}
            logoUrl={logoUrl}
            clientType={clientType}
            size="md"
          />
          <div className="flex flex-col min-w-0">
            <h2
              id="rw-client-modal-title"
              className="rw-font-display text-[17px] font-semibold text-[#f1f3f5] truncate"
            >
              {isEditing ? client?.name : tr("New client record", "Nuova scheda cliente")}
            </h2>
            {isEditing && (
              <span className="text-[11.5px] font-mono text-[#7c8290]">
                {clientType === "company"
                  ? tr("Company / VAT", "Azienda / P.IVA")
                  : tr("Individual", "Persona Fisica")}
                {vatNumber ? ` - ${vatNumber}` : ""}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isEditing && (
            <div className="p-0.5 rw-squircle-tray inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setTab("details")}
                className={cn(
                  "h-[25px] px-2.5 rw-squircle-control text-[11.5px] cursor-pointer",
                  tab === "details"
                    ? "bg-[#262933] text-[#f1f3f5] font-medium"
                    : "text-[#8a909e] hover:text-white"
                )}
              >
                {tr("Details", "Anagrafica")}
              </button>
              <button
                type="button"
                onClick={() => setTab("links")}
                className={cn(
                  "h-[25px] px-2.5 rw-squircle-control text-[11.5px] cursor-pointer",
                  tab === "links"
                    ? "bg-[#262933] text-[#f1f3f5] font-medium"
                    : "text-[#8a909e] hover:text-white"
                )}
              >
                {tf("Links ({count})", "Collegamenti ({count})", {
                  count: linkedProjects.length + linkedCosts.length + linkedIndividuals.length,
                })}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Close client record", "Chiudi scheda cliente")}
            className="w-7 h-7 rw-squircle-control hover:bg-white/[0.06] text-[#9ea4b0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {tab === "links" && client ? (
        <div className="flex-1 min-h-0 overflow-y-auto chrono-rework-scroll pr-1 flex flex-col gap-5">
          {client.clientType === "company" && (
            <section className="flex flex-col gap-2">
              <h3 className="text-[12.5px] font-medium text-[#f1f3f5] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#9ea4b0]" />
                <span>
                  {tf("Associated individuals ({count})", "Persone fisiche associate ({count})", {
                    count: linkedIndividuals.length,
                  })}
                </span>
              </h3>
              {linkedIndividuals.length === 0 ? (
                <div className="rw-squircle-tray p-4 text-[12px] text-[#7c8290]">
                  {tr(
                    "No individuals associated with this company.",
                    "Nessuna persona fisica associata a questa azienda."
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {linkedIndividuals.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => onSelectClient?.(person.id)}
                      className="p-3 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3c4152] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ClientLogoBadge
                          name={person.name}
                          logoUrl={person.logoUrl}
                          clientType="individual"
                          size="sm"
                        />
                        <span className="flex flex-col min-w-0">
                          <span className="text-[12.5px] font-medium text-[#f1f3f5] truncate">
                            {person.name}
                          </span>
                          <span className="text-[11px] text-[#8a909e] truncate">
                            {person.companyRole || person.email || tr("Member", "Associato")}
                          </span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h3 className="text-[12.5px] font-medium text-[#f1f3f5] flex items-center gap-1.5">
              <FolderKanban className="w-3.5 h-3.5 text-[#9ea4b0]" />
              <span>
                {tf("Linked projects ({count})", "Progetti collegati ({count})", {
                  count: linkedProjects.length,
                })}
              </span>
            </h3>
            {linkedProjects.length === 0 ? (
              <div className="rw-squircle-tray p-4 text-[12px] text-[#7c8290]">
                {tr(
                  "No project linked to this client. Select it from a project's properties.",
                  "Nessun progetto collegato a questo cliente. Selezionalo dalle proprietà di un progetto."
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {linkedProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProject?.(p.id);
                    }}
                    className="px-3.5 py-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] hover:border-[#3c4152] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <ProjectSquircleBadge
                        iconKey={p.iconKey}
                        icon={p.icon}
                        iconBg={p.iconBg}
                        iconColor={p.iconColor}
                        name={p.name}
                        size="sm"
                      />
                      <span className="text-[13px] font-medium text-[#f1f3f5] truncate">
                        {p.name}
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-[#7c8290]">
                      {p.identifier}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-[12.5px] font-medium text-[#f1f3f5] flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-[#9ea4b0]" />
              <span>
                {tf("Cost entries & delivery notes ({count})", "Voci costo e DDT intestati ({count})", {
                  count: linkedCosts.length,
                })}
              </span>
            </h3>
            {linkedCosts.length === 0 ? (
              <div className="rw-squircle-tray p-4 text-[12px] text-[#7c8290]">
                {tr(
                  "No cost entries directly associated.",
                  "Nessuna voce economica associata direttamente."
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {linkedCosts.map((c) => (
                  <div
                    key={c.id}
                    className="px-3.5 py-2 rw-squircle-control bg-[#17191f] border border-[#23262f] flex items-center justify-between gap-3 text-[12px]"
                  >
                    <span className="text-[#f1f3f5] truncate">{c.description}</span>
                    <span className="font-mono text-[#d4d8e0] shrink-0">
                      {formatCurrency(c.quantity * c.unitPrice)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <form onSubmit={submitForm} className="flex flex-col min-h-0 flex-1">
          <div className="flex-1 min-h-0 overflow-y-auto chrono-rework-scroll pr-1 flex flex-col gap-4">
            {/* Subject Type & Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="p-0.5 rw-squircle-tray inline-flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setClientType("company")}
                  className={cn(
                    "h-[28px] px-3 rw-squircle-control text-[12px] inline-flex items-center gap-1.5 cursor-pointer",
                    clientType === "company"
                      ? "bg-[#f1f3f5] text-[#0c0d10] font-semibold"
                      : "text-[#9ea4b0] hover:text-white"
                  )}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{tr("Company / Organization", "Azienda / Ente")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setClientType("individual")}
                  className={cn(
                    "h-[28px] px-3 rw-squircle-control text-[12px] inline-flex items-center gap-1.5 cursor-pointer",
                    clientType === "individual"
                      ? "bg-[#f1f3f5] text-[#0c0d10] font-semibold"
                      : "text-[#9ea4b0] hover:text-white"
                  )}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{tr("Individual", "Persona Fisica")}</span>
                </button>
              </div>

              <div className="w-40">
                <CompactDropdown
                  fullWidth
                  options={[
                    { value: "active", label: tr("Status: Active", "Stato: Attivo") },
                    { value: "prospect", label: tr("Status: Prospect", "Stato: Prospect") },
                    { value: "archived", label: tr("Status: Archived", "Stato: Archiviato") },
                  ]}
                  value={status}
                  onChange={(v) => setStatus(v as ClientStatus)}
                />
              </div>
            </div>

            {/* Automatic Registry & Web Enrichment Box (for companies or self-employed individuals) */}
            <div className="rw-squircle-tray p-3.5 bg-[#111318] border border-[#242834] flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`${formId}-lookup`}
                  className="text-[12px] font-medium text-[#d4d8e0]"
                >
                  {tr(
                    "Auto-fill from registry or domain (VIES, GLEIF, Wikidata, Openapi)",
                    "Autocompila da registro o dominio (VIES, GLEIF, Wikidata, Openapi)"
                  )}
                </label>
                {domain && (
                  <button
                    type="button"
                    onClick={() => void runEnrichmentLookup(domain)}
                    className="text-[11px] text-[#9ea4b0] hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    {tf("Update logo from {domain}", "Aggiorna logo da {domain}", { domain })}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-3.5 h-3.5 text-[#6c727f] absolute left-3 pointer-events-none" />
                  <input
                    id={`${formId}-lookup`}
                    type="search"
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void runEnrichmentLookup();
                      }
                    }}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder={tr(
                      "e.g. IT03629090048, vercel.com, or Ferrero",
                      "Es. IT03629090048, vercel.com o Ferrero"
                    )}
                    className="w-full h-[34px] pl-8 pr-3 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12.5px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={lookupBusy}
                  onClick={() => void runEnrichmentLookup()}
                  className="h-[34px] px-3.5 rw-squircle-control bg-[#232632] hover:bg-[#2c3040] border border-[#323644] text-[12px] font-medium text-[#f1f3f5] shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {lookupBusy ? tr("Searching...", "Ricerca...") : tr("Search & fill", "Cerca e compila")}
                </button>
              </div>

              {lookupNotice && (
                <div role="status" className="text-[11.5px] text-[#9ea4b0]">
                  {lookupNotice}
                </div>
              )}

              {lookupResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {lookupResults.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => applyCandidate(cand)}
                      className="p-2.5 rw-squircle-control bg-[#17191f] hover:bg-[#1e212a] border border-[#262932] hover:border-[#3c4152] flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <ClientLogoBadge
                        name={cand.name}
                        logoUrl={cand.logoUrl}
                        clientType="company"
                        size="sm"
                      />
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-[#f1f3f5] truncate">
                            {cand.name}
                          </span>
                          <span className="text-[10px] font-mono text-[#7c8290] shrink-0">
                            {cand.sourceLabel}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#8a909e] truncate">
                          {cand.vatNumber || cand.domain || cand.summary || tr("Apply data", "Applica dati")}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Identity Fields */}
            {clientType === "company" ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 flex flex-col gap-1 text-[12px]">
                  <label htmlFor={`${formId}-company-name`} className="text-[#9ea4b0]">
                    {tr("Company name *", "Ragione sociale *")}
                  </label>
                  <input
                    id={`${formId}-company-name`}
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={tr("e.g. North Systems Ltd.", "Es. Impianti Nord S.r.l.")}
                    className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1 text-[12px]">
                  <label htmlFor={`${formId}-legal-form`} className="text-[#9ea4b0]">
                    {tr("Legal form", "Forma giuridica")}
                  </label>
                  <input
                    id={`${formId}-legal-form`}
                    type="text"
                    value={legalForm}
                    onChange={(e) => setLegalForm(e.target.value)}
                    placeholder={tr("LLC, Ltd., Sole Prop.", "S.r.l., S.p.A., Ditta ind.")}
                    className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1 text-[12px]">
                    <label htmlFor={`${formId}-first-name`} className="text-[#9ea4b0]">
                      {tr("First name *", "Nome *")}
                    </label>
                    <input
                      id={`${formId}-first-name`}
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFirstName(val);
                        if (!nameTouched) {
                          setName([val.trim(), lastName.trim()].filter(Boolean).join(" "));
                        }
                      }}
                      placeholder={tr("Alex", "Mario")}
                      className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1 text-[12px]">
                    <label htmlFor={`${formId}-last-name`} className="text-[#9ea4b0]">
                      {tr("Last name *", "Cognome *")}
                    </label>
                    <input
                      id={`${formId}-last-name`}
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLastName(val);
                        if (!nameTouched) {
                          setName([firstName.trim(), val.trim()].filter(Boolean).join(" "));
                        }
                      }}
                      placeholder={tr("Morgan", "Rossi")}
                      className="rw-validated-input h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1 text-[12px]">
                    <label htmlFor={`${formId}-display-name`} className="text-[#9ea4b0]">
                      {tr("Display name", "Nome scheda")}
                    </label>
                    <input
                      id={`${formId}-display-name`}
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setNameTouched(true);
                        setName(e.target.value);
                      }}
                      placeholder={tr("Alex Morgan", "Mario Rossi")}
                      className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12.5px] text-[#f1f3f5] outline-none"
                    />
                  </div>
                </div>

                {/* Individual <-> Company Association */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rw-squircle-tray p-3 bg-[#17191f]/75 border border-[#242731]">
                  <div className="flex flex-col gap-1 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#9ea4b0]">
                        {tr("Company association", "Associazione azienda")}
                      </span>
                      {companyClientId && (
                        <button
                          type="button"
                          onClick={() => {
                            const comp = allClients.find((c) => c.id === companyClientId);
                            if (comp) applyCompanyDefaults(comp, null, true);
                          }}
                          className="text-[11px] text-[#9ea4b0] hover:text-white underline underline-offset-2 cursor-pointer"
                        >
                          {tr("Re-apply company data", "Riapplica dati azienda")}
                        </button>
                      )}
                    </div>
                    <ClientSelectDropdown
                      clients={allClients}
                      filterType="company"
                      excludeClientId={client?.id}
                      value={companyClientId}
                      emptyLabel={tr(
                        "Independent client (no company)",
                        "Cliente autonomo (nessuna azienda)"
                      )}
                      placeholder={tr("Select associated company", "Seleziona azienda associata")}
                      fullWidth
                      onChange={handleSelectAssociatedCompany}
                    />
                  </div>
                  <div className="flex flex-col gap-1 text-[12px]">
                    <label htmlFor={`${formId}-comp-role`} className="text-[#9ea4b0]">
                      {tr("Role in company", "Ruolo in azienda")}
                    </label>
                    <input
                      id={`${formId}-comp-role`}
                      type="text"
                      disabled={!companyClientId}
                      value={companyRole}
                      onChange={(e) => setCompanyRole(e.target.value)}
                      placeholder={
                        companyClientId
                          ? tr("e.g. Procurement Manager", "Es. Responsabile Acquisti")
                          : tr("Available when associated", "Disponibile se associata")
                      }
                      className="h-[32px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] disabled:opacity-45 text-[12px] text-[#f1f3f5] outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Fiscal & E-Invoicing Section */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-vat`} className="text-[#9ea4b0]">
                  {tr("VAT Number", "Partita IVA")}
                </label>
                <input
                  id={`${formId}-vat`}
                  type="text"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={vatNumber}
                  onChange={(e) => setVatNumber(e.target.value.toUpperCase())}
                  placeholder="IT01234567890"
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-tax`} className="text-[#9ea4b0]">
                  {tr("Tax Code", "Codice Fiscale")}
                </label>
                <input
                  id={`${formId}-tax`}
                  type="text"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value.toUpperCase())}
                  placeholder="01234567890"
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-sdi`} className="text-[#9ea4b0]">
                  {tr("SDI Code", "Codice SDI")}
                </label>
                <input
                  id={`${formId}-sdi`}
                  type="text"
                  maxLength={7}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={sdiCode}
                  onChange={(e) => setSdiCode(e.target.value.toUpperCase())}
                  placeholder="0000000"
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-pec`} className="text-[#9ea4b0]">
                  {tr("PEC Email", "Indirizzo PEC")}
                </label>
                <input
                  id={`${formId}-pec`}
                  type="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={pec}
                  onChange={(e) => setPec(e.target.value.toLowerCase())}
                  placeholder={tr("company@pec.it", "azienda@pec.it")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                />
              </div>
            </div>

            {/* Contacts & Web Section */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-email`} className="text-[#9ea4b0]">
                  {tr("Primary email", "Email principale")}
                </label>
                <input
                  id={`${formId}-email`}
                  type="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={tr("billing@company.com", "amministrazione@azienda.it")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-phone`} className="text-[#9ea4b0]">
                  {tr("Phone", "Telefono")}
                </label>
                <input
                  id={`${formId}-phone`}
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={tr("+1 555 123 4567", "+39 02 1234567")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-website`} className="text-[#9ea4b0]">
                  {tr("Website / Domain", "Sito web / Dominio")}
                </label>
                <div className="relative flex items-center">
                  <Globe className="w-3.5 h-3.5 text-[#6c727f] absolute left-2.5 pointer-events-none" />
                  <input
                    id={`${formId}-website`}
                    type="text"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={website || domain}
                    onChange={(e) => {
                      const val = e.target.value;
                      setWebsite(val);
                      setDomain(
                        val
                          .trim()
                          .toLowerCase()
                          .replace(/^https?:\/\//, "")
                          .replace(/^www\./, "")
                          .split("/")[0] || ""
                      );
                    }}
                    placeholder={tr("company.com", "azienda.it")}
                    className="w-full h-[34px] pl-8 pr-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Address Block */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <div className="col-span-2 sm:col-span-3 flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-street`} className="text-[#9ea4b0]">
                  {tr("Street address", "Indirizzo sede")}
                </label>
                <input
                  id={`${formId}-street`}
                  type="text"
                  value={addressStreet}
                  onChange={(e) => setAddressStreet(e.target.value)}
                  placeholder={tr("12 Main Street", "Via Roma 12")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-zip`} className="text-[#9ea4b0]">
                  {tr("Postal code", "CAP")}
                </label>
                <input
                  id={`${formId}-zip`}
                  type="text"
                  inputMode="numeric"
                  value={addressZip}
                  onChange={(e) => setAddressZip(e.target.value)}
                  placeholder={tr("10001", "20121")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-city`} className="text-[#9ea4b0]">
                  {tr("City", "Città")}
                </label>
                <input
                  id={`${formId}-city`}
                  type="text"
                  value={addressCity}
                  onChange={(e) => setAddressCity(e.target.value)}
                  placeholder={tr("New York", "Milano")}
                  className="h-[34px] px-3 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                />
              </div>
              <div className="flex flex-col gap-1 text-[12px]">
                <label htmlFor={`${formId}-prov`} className="text-[#9ea4b0]">
                  {tr("State / Prov", "Prov / Stato")}
                </label>
                <div className="flex gap-1.5">
                  <input
                    id={`${formId}-prov`}
                    type="text"
                    maxLength={4}
                    value={addressProvince}
                    onChange={(e) => setAddressProvince(e.target.value.toUpperCase())}
                    placeholder={tr("NY", "MI")}
                    className="w-1/2 h-[34px] px-2 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                  />
                  <input
                    aria-label={tr("Country", "Paese")}
                    type="text"
                    maxLength={2}
                    value={addressCountry}
                    onChange={(e) => setAddressCountry(e.target.value.toUpperCase())}
                    placeholder={tr("US", "IT")}
                    className="w-1/2 h-[34px] px-2 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Company Logo / Avatar Customization */}
            <div className="rw-squircle-tray p-3 bg-[#121317] border border-[#242731] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#d4d8e0]">
                  {tr(
                    "Client logo / photo (shown in selectors and delivery notes)",
                    "Logo / Foto cliente (mostrato nei selettori e DDT)"
                  )}
                </span>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl("")}
                    className="text-[11px] text-[#7c8290] hover:text-rose-300 cursor-pointer"
                  >
                    {tr("Remove", "Rimuovi")}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <ClientLogoBadge
                  name={name}
                  logoUrl={logoUrl}
                  clientType={clientType}
                  size="md"
                />
                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder={tr(
                    "SVG/PNG logo URL or upload local image",
                    "URL logo SVG/PNG o carica immagine locale"
                  )}
                  className="flex-1 h-[32px] px-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] placeholder:text-[#5c6270] outline-none"
                />
                <label className="h-[32px] px-3 rw-squircle-control border border-[#323642] bg-[#1c1e25] hover:bg-[#242730] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingLogo ? tr("Uploading...", "Carico...") : tr("Upload", "Carica")}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => void handleUploadLogo(e)}
                  />
                </label>
              </div>
              {supabaseMedia.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto chrono-rework-scroll pt-0.5">
                  {supabaseMedia.slice(0, 8).map((asset) => {
                    const resolvedThumbUrl = resolveClientMediaUrl(asset.url) || asset.url;
                    return (
                      <button
                        key={asset.path}
                        type="button"
                        title={asset.name}
                        onClick={() => setLogoUrl(asset.url)}
                        className={cn(
                          "w-7 h-7 rw-squircle-badge-sm border overflow-hidden shrink-0 cursor-pointer",
                          logoUrl === asset.url
                            ? "border-white ring-1 ring-white/40"
                            : "border-[#2a2d38] hover:border-[#4b5163]"
                        )}
                      >
                        <img src={resolvedThumbUrl} alt={asset.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Company Contact Persons Editor */}
            {clientType === "company" && (
              <div className="rw-squircle-tray p-3.5 bg-[#121317] border border-[#242731] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[#d4d8e0]">
                    {tf("Company contacts ({count})", "Referenti aziendali ({count})", {
                      count: contacts.length,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={addContactRow}
                    className="h-[26px] px-2.5 rw-squircle-control bg-[#1c1e25] hover:bg-[#242730] border border-[#323642] text-[11.5px] text-[#f1f3f5] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{tr("Add contact", "Aggiungi referente")}</span>
                  </button>
                </div>

                {contacts.length === 0 ? (
                  <span className="text-[11.5px] text-[#7c8290]">
                    {tr(
                      "No contacts added. Add name, role, and direct contact details for sales or billing.",
                      "Nessun referente aggiunto. Aggiungi nome, ruolo e recapiti diretti del referente commerciale o amministrativo."
                    )}
                  </span>
                ) : (
                  <div className="flex flex-col gap-2">
                    {contacts.map((cnt) => (
                      <div
                        key={cnt.id}
                        className="p-2.5 rw-squircle-control bg-[#17191f] border border-[#262932] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={cnt.name}
                          onChange={(e) => updateContact(cnt.id, { name: e.target.value })}
                          placeholder={tr("Full name", "Nome e cognome")}
                          className="sm:col-span-3 h-[30px] px-2.5 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                        />
                        <input
                          type="text"
                          value={cnt.role || ""}
                          onChange={(e) => updateContact(cnt.id, { role: e.target.value })}
                          placeholder={tr("Role (e.g. Technical Lead)", "Ruolo (es. Resp. Ufficio Tecnico)")}
                          className="sm:col-span-3 h-[30px] px-2.5 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                        />
                        <input
                          type="email"
                          value={cnt.email || ""}
                          onChange={(e) => updateContact(cnt.id, { email: e.target.value })}
                          placeholder={tr("Contact email", "Email referente")}
                          className="sm:col-span-3 h-[30px] px-2.5 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none"
                        />
                        <input
                          type="tel"
                          value={cnt.phone || ""}
                          onChange={(e) => updateContact(cnt.id, { phone: e.target.value })}
                          placeholder={tr("Phone", "Telefono")}
                          className="sm:col-span-2 h-[30px] px-2.5 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] font-mono text-[#f1f3f5] outline-none"
                        />
                        <div className="sm:col-span-1 flex items-center justify-end gap-1">
                          <button
                            type="button"
                            title={tr("Primary contact", "Referente principale")}
                            aria-label={tr(
                              "Set as primary contact",
                              "Imposta come referente principale"
                            )}
                            onClick={() => updateContact(cnt.id, { isPrimary: !cnt.isPrimary })}
                            className={cn(
                              "w-7 h-7 rw-squircle-control flex items-center justify-center cursor-pointer",
                              cnt.isPrimary
                                ? "text-amber-300 bg-amber-500/15"
                                : "text-[#6c727f] hover:text-white"
                            )}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={tr("Remove contact", "Rimuovi referente")}
                            onClick={() => setConfirmRemoveContact(cnt)}
                            className="w-7 h-7 rw-squircle-control text-[#6c727f] hover:text-rose-400 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Notes */}
            <div className="flex flex-col gap-1 text-[12px]">
              <label htmlFor={`${formId}-notes`} className="text-[#9ea4b0]">
                {tr("Operational notes / payment terms", "Note operative / condizioni pagamento")}
              </label>
              <textarea
                id={`${formId}-notes`}
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr(
                  "Payment terms, contract references, delivery notes...",
                  "Condizioni pagamento, riferimenti contratto, note DDT..."
                )}
                className="p-2.5 rw-squircle-control bg-[#121317] border border-[#262932] text-[12px] text-[#f1f3f5] outline-none resize-y"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="px-3 py-2 rw-squircle-control bg-rose-500/10 border border-rose-500/30 text-[12px] text-rose-300"
              >
                {formError}
              </div>
            )}
          </div>

          {/* Flowless Footer (Zero horizontal bar) */}
          <div className="pt-4 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div>
              {isEditing && client && onDelete && (
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={() => {
                    if (deletingRef.current || savingRef.current) return;
                    setConfirmDeleteClientOpen(true);
                  }}
                  className="h-[32px] px-3 rw-squircle-control border border-rose-500/35 text-[12px] text-rose-300 hover:bg-rose-500/10 disabled:opacity-45 cursor-pointer disabled:cursor-wait"
                >
                  {deleting ? tr("Deleting...", "Eliminazione...") : tr("Delete client", "Elimina cliente")}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-[32px] px-3 rw-squircle-control text-[12px] text-[#9ea4b0] hover:text-white cursor-pointer"
              >
                {tr("Cancel", "Annulla")}
              </button>
              <button
                type="submit"
                disabled={saving || deleting}
                className="h-[32px] px-4 rw-squircle-control bg-[#f1f3f5] hover:bg-white disabled:opacity-45 text-[#0c0d10] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {saving
                    ? tr("Saving...", "Salvataggio...")
                    : isEditing
                      ? tr("Save changes", "Salva modifiche")
                      : tr("Create client record", "Crea scheda cliente")}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      <ConfirmDestructiveDialog
        open={confirmDeleteClientOpen}
        title={
          clientType === "company"
            ? tr("Delete this company?", "Eliminare questa azienda?")
            : tr("Delete this client?", "Eliminare questo cliente?")
        }
        itemName={client?.name || name}
        itemMeta={[client?.vatNumber || vatNumber, client?.addressCity || addressCity]
          .filter(Boolean)
          .join(" - ") || undefined}
        description={tr(
          "The client record will be removed from Chrono. Linked projects and costs will stay intact without a client link.",
          "La scheda cliente verrà rimossa da Chrono. Progetti e costi collegati resteranno intatti senza collegamento al cliente."
        )}
        confirmLabel={
          clientType === "company"
            ? tr("Delete company", "Elimina azienda")
            : tr("Delete client", "Elimina cliente")
        }
        busy={deleting}
        onCancel={() => {
          if (!deleting) setConfirmDeleteClientOpen(false);
        }}
        onConfirm={async () => {
          if (!client || !onDelete || deletingRef.current) return;
          deletingRef.current = true;
          setDeleting(true);
          try {
            await onDelete(client.id);
            setConfirmDeleteClientOpen(false);
            onClose();
          } finally {
            deletingRef.current = false;
            setDeleting(false);
          }
        }}
      />

      <ConfirmDestructiveDialog
        open={Boolean(confirmRemoveContact)}
        title={tr("Remove this contact?", "Rimuovere questo referente?")}
        itemName={
          confirmRemoveContact?.name ||
          [confirmRemoveContact?.firstName, confirmRemoveContact?.lastName]
            .filter(Boolean)
            .join(" ") ||
          confirmRemoveContact?.email ||
          tr("Contact person", "Referente aziendale")
        }
        itemMeta={confirmRemoveContact?.role || confirmRemoveContact?.email || undefined}
        description={tr(
          "The contact person will be removed from this company record.",
          "Il referente verrà rimosso da questa scheda aziendale."
        )}
        confirmLabel={tr("Remove contact", "Rimuovi referente")}
        onCancel={() => setConfirmRemoveContact(null)}
        onConfirm={() => {
          if (!confirmRemoveContact) return;
          setContacts((prev) => prev.filter((item) => item.id !== confirmRemoveContact.id));
          setConfirmRemoveContact(null);
        }}
      />
    </RwNativeDialog>
  );
};
