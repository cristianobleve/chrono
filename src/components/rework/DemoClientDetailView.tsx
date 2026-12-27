"use client";

import React, { useMemo } from "react";
import { ArrowLeft, Building2, Globe2, Mail, MapPin, Pencil, Phone, Receipt, User } from "lucide-react";
import type { ClientRecord } from "@/types";
import type { DemoCostRow, DemoProject } from "./demoData";
import { ClientLogoBadge } from "./ClientSelector";
import { ProjectSquircleBadge } from "./ProjectSquircleBadge";
import { cn } from "@/lib/utils";

interface DemoClientDetailViewProps {
  client: ClientRecord;
  clients: ClientRecord[];
  projects: DemoProject[];
  costs: DemoCostRow[];
  onBack: () => void;
  onEdit: () => void;
  onOpenProject: (projectId: string) => void;
}

const DetailValue: React.FC<{
  label: string;
  value?: string | null;
  icon?: React.ReactNode;
}> = ({ label, value, icon }) => (
  <div className="min-w-0">
    <span className="text-[11px] text-[#6c727f]">{label}</span>
    <div className="mt-1 flex min-w-0 items-center gap-2 text-[12px] text-[#d4d8e0]">
      {icon}
      <span className={cn("min-w-0 truncate", !value && "text-[#6c727f]")}>
        {value || "Non indicato"}
      </span>
    </div>
  </div>
);

export const DemoClientDetailView: React.FC<DemoClientDetailViewProps> = ({
  client,
  clients,
  projects,
  costs,
  onBack,
  onEdit,
  onOpenProject,
}) => {
  const linkedProjects = useMemo(
    () =>
      projects.filter(
        (project) =>
          project.clientIds?.includes(client.id) || project.clientId === client.id
      ),
    [projects, client.id]
  );
  const linkedProjectIds = useMemo(
    () => new Set(linkedProjects.map((project) => project.id)),
    [linkedProjects]
  );
  const linkedCosts = costs.filter(
    (cost) =>
      cost.clientId === client.id ||
      (!cost.clientId && linkedProjectIds.has(cost.projectId))
  );
  const address = [
    client.addressStreet,
    [client.addressZip, client.addressCity].filter(Boolean).join(" "),
    client.addressProvince,
    client.addressCountry,
  ]
    .filter(Boolean)
    .join(", ");
  const parentCompany = client.companyClientId
    ? clients.find((item) => item.id === client.companyClientId)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto chrono-rework-scroll px-5 pb-12 pt-2 md:px-7">
      <div className="flex w-full max-w-[1280px] flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Torna alla rubrica clienti"
              className="h-8 w-8 shrink-0 rw-squircle-control border border-[#262932] bg-[#17191f] text-[#9ea4b0] hover:text-white inline-flex items-center justify-center"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <ClientLogoBadge
              name={client.name}
              logoUrl={client.logoUrl}
              clientType={client.clientType}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="rw-font-display truncate text-[18px] font-semibold tracking-tight text-[#f1f3f5]">
                  {client.name}
                </h1>
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[10px] capitalize",
                    client.status === "active"
                      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                      : client.status === "prospect"
                        ? "border-amber-500/25 bg-amber-500/10 text-amber-300"
                        : "border-[#323642] bg-[#1c1e25] text-[#9ea4b0]"
                  )}
                >
                  {client.status === "active"
                    ? "Attivo"
                    : client.status === "prospect"
                      ? "Prospect"
                      : "Archiviato"}
                </span>
              </div>
              <p className="text-[11.5px] text-[#6c727f]">
                {client.clientType === "company"
                  ? client.legalForm || "Azienda"
                  : parentCompany
                    ? `${parentCompany.name}${client.companyRole ? ` · ${client.companyRole}` : ""}`
                    : "Persona fisica"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEdit}
            className="h-[30px] px-3 rw-squircle-control border border-[#262932] bg-[#17191f] text-[12px] text-[#d4d8e0] hover:bg-[#242730] inline-flex items-center gap-1.5"
          >
            <Pencil className="h-3.5 w-3.5" />
            Modifica
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: "Progetti associati", value: linkedProjects.length, icon: Building2 },
            { label: "Costi collegati", value: linkedCosts.length, icon: Receipt },
            {
              label: "Tipo scheda",
              value: client.clientType === "company" ? "Azienda" : "Persona",
              icon: User,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rw-squircle-card bg-[#14151a] px-3.5 py-3"
              >
                <div className="flex items-center gap-2 text-[11px] text-[#7c8290]">
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </div>
                <p className="mt-1.5 text-[17px] font-semibold tabular-nums text-[#f1f3f5]">
                  {item.value}
                </p>
              </div>
            );
          })}
        </div>

        <section className="rw-squircle-card bg-[#14151a] p-4 sm:p-5">
          <h2 className="mb-4 text-[13px] font-semibold text-[#f1f3f5]">Dati cliente</h2>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailValue label="Partita IVA" value={client.vatNumber} />
            <DetailValue label="Codice fiscale" value={client.taxCode} />
            <DetailValue label="Codice SDI" value={client.sdiCode} />
            <DetailValue label="PEC" value={client.pec} />
            <DetailValue label="Email" value={client.email} icon={<Mail className="h-3.5 w-3.5 shrink-0 text-[#6c727f]" />} />
            <DetailValue label="Telefono" value={client.phone} icon={<Phone className="h-3.5 w-3.5 shrink-0 text-[#6c727f]" />} />
            <DetailValue label="Sito web" value={client.website || client.domain} icon={<Globe2 className="h-3.5 w-3.5 shrink-0 text-[#6c727f]" />} />
            <DetailValue label="Indirizzo" value={address} icon={<MapPin className="h-3.5 w-3.5 shrink-0 text-[#6c727f]" />} />
            <DetailValue label="Codice ATECO" value={client.atecoCode} />
          </div>
          {client.notes && (
            <div className="mt-4 border-t border-[#262932] pt-3">
              <span className="text-[11px] text-[#6c727f]">Note</span>
              <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-[#c5cad4]">
                {client.notes}
              </p>
            </div>
          )}
          {(client.contacts || []).length > 0 && (
            <div className="mt-4 border-t border-[#262932] pt-3">
              <h3 className="mb-2 text-[11px] font-medium text-[#9ea4b0]">Referenti</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {client.contacts.map((contact) => (
                  <div key={contact.id} className="rw-squircle-tray p-2.5">
                    <p className="text-[12px] font-medium text-[#d4d8e0]">
                      {contact.name}
                      {contact.isPrimary && (
                        <span className="ml-2 text-[10px] text-emerald-300">Principale</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7c8290]">
                      {[contact.role, contact.email, contact.phone].filter(Boolean).join(" · ") ||
                        "Nessun dettaglio"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold text-[#f1f3f5]">Progetti associati</h2>
            <span className="font-mono text-[11px] text-[#6c727f]">{linkedProjects.length}</span>
          </div>
          {linkedProjects.length === 0 ? (
            <div className="rw-squircle-card bg-[#14151a] px-4 py-8 text-center">
              <p className="text-[12px] font-medium text-[#d4d8e0]">Nessun progetto associato</p>
              <p className="mt-1 text-[11px] text-[#6c727f]">
                Associa questo cliente a uno o più progetti dalle proprietà del progetto.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {linkedProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="rw-squircle-card flex min-w-0 items-center gap-3 bg-[#14151a] p-3 text-left transition-colors hover:bg-[#1a1c23]"
                >
                  <ProjectSquircleBadge
                    iconKey={project.iconKey}
                    icon={project.icon}
                    iconBg={project.iconBg}
                    iconColor={project.iconColor}
                    size="md"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-[#f1f3f5]">
                      {project.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-[#7c8290]">
                      {project.identifier} · {project.status}
                    </span>
                  </span>
                  <span className="text-[10px] text-[#6c727f]">Apri</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
