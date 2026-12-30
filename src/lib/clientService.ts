import { randomBytes } from "crypto";
import { trStatic } from "@/i18n/translator";
import type { AuthenticatedApiContext } from "@/lib/apiAuth";
import { isMissingRelationError } from "@/lib/costService";
import { extractChronoMediaPath, normalizeStoredMediaUrl } from "@/lib/mediaUrl";
import {
  assertSafeOutboundUrl,
  buildCredentialHint,
  decryptSecrets,
  encryptSecrets,
} from "@/lib/nodes/crypto";
import { ensureRuntimeConfigLoaded, getRuntimeEnv } from "@/lib/runtimeConfig";
import {
  decodeDataUrlOrBase64,
  fetchRemoteImageBuffer,
  getSupabaseAdmin,
  uploadOptimizedMedia,
} from "@/lib/supabaseStorage";
import type {
  ClientContactPerson,
  ClientRecord,
  ClientStatus,
  ClientType,
} from "@/types";

export interface UpsertClientInput {
  clientType?: ClientType;
  status?: ClientStatus;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  legalForm?: string | null;
  companyClientId?: string | null;
  companyRole?: string | null;
  vatNumber?: string | null;
  taxCode?: string | null;
  sdiCode?: string | null;
  pec?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  domain?: string | null;
  addressStreet?: string | null;
  addressZip?: string | null;
  addressCity?: string | null;
  addressProvince?: string | null;
  addressCountry?: string | null;
  atecoCode?: string | null;
  logoUrl?: string | null;
  notes?: string | null;
  contacts?: ClientContactPerson[];
  externalProvider?: string | null;
  externalId?: string | null;
  enrichmentMeta?: Record<string, unknown>;
}

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "yahoo.com",
  "yahoo.it",
  "libero.it",
  "virgilio.it",
  "tiscali.it",
  "alice.it",
  "tim.it",
  "pec.it",
  "legalmail.it",
  "arubapec.it",
  "postecert.it",
]);

export function normalizeVatNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[\s.-]+/g, "").toUpperCase();
  return cleaned || null;
}

export function extractDomainFromInput(
  website?: string | null,
  explicitDomain?: string | null,
  email?: string | null
): string | null {
  const tryParseHost = (value?: string | null): string | null => {
    const trimmed = (value || "").trim().toLowerCase();
    if (!trimmed) return null;
    try {
      const url = trimmed.includes("://") ? new URL(trimmed) : new URL(`https://${trimmed}`);
      const host = url.hostname.replace(/^www\./, "");
      return host.includes(".") ? host : null;
    } catch {
      return null;
    }
  };

  const fromExplicit = tryParseHost(explicitDomain);
  if (fromExplicit) return fromExplicit;

  const fromWebsite = tryParseHost(website);
  if (fromWebsite) return fromWebsite;

  if (email && email.includes("@")) {
    const candidate = email.split("@")[1]?.trim().toLowerCase();
    if (candidate && candidate.includes(".") && !FREE_EMAIL_DOMAINS.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function formatClientFullAddress(client?: Partial<ClientRecord> | null): string | null {
  if (!client) return null;
  const cityLine = [client.addressZip, client.addressCity, client.addressProvince]
    .filter(Boolean)
    .join(" ");
  const parts = [
    client.addressStreet,
    cityLine || null,
    client.addressCountry && client.addressCountry !== "IT" ? client.addressCountry : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" - ") : null;
}

export function sanitizeContacts(input: unknown): ClientContactPerson[] {
  if (!Array.isArray(input)) return [];
  const cleaned: ClientContactPerson[] = [];
  for (let i = 0; i < input.length; i++) {
    const raw = input[i];
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const firstName = typeof item.firstName === "string" ? item.firstName.trim() : "";
    const lastName = typeof item.lastName === "string" ? item.lastName.trim() : "";
    const rawName = typeof item.name === "string" ? item.name.trim() : "";
    const name = rawName || [firstName, lastName].filter(Boolean).join(" ");
    if (!name && !item.email && !item.phone) continue;
    cleaned.push({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : `cnt-${Date.now()}-${i}`,
      name: name || String(item.email || trStatic("Contact", "Referente")),
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(typeof item.role === "string" && item.role.trim() ? { role: item.role.trim() } : {}),
      ...(typeof item.email === "string" && item.email.trim() ? { email: item.email.trim() } : {}),
      ...(typeof item.phone === "string" && item.phone.trim() ? { phone: item.phone.trim() } : {}),
      isPrimary: Boolean(item.isPrimary),
    });
  }
  return cleaned;
}

export function mapClientRow(row: Record<string, any>): ClientRecord {
  const clientType: ClientType = row.client_type === "individual" ? "individual" : "company";
  const status: ClientStatus =
    row.status === "prospect" || row.status === "archived" ? row.status : "active";

  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    clientType,
    status,
    name: String(row.name || ""),
    firstName: row.first_name ? String(row.first_name) : null,
    lastName: row.last_name ? String(row.last_name) : null,
    legalForm: row.legal_form ? String(row.legal_form) : null,
    companyClientId: row.company_client_id ? String(row.company_client_id) : null,
    companyRole: row.company_role ? String(row.company_role) : null,
    vatNumber: row.vat_number ? String(row.vat_number) : null,
    taxCode: row.tax_code ? String(row.tax_code) : null,
    sdiCode: row.sdi_code ? String(row.sdi_code) : null,
    pec: row.pec ? String(row.pec) : null,
    email: row.email ? String(row.email) : null,
    phone: row.phone ? String(row.phone) : null,
    website: row.website ? String(row.website) : null,
    domain: row.domain ? String(row.domain) : null,
    addressStreet: row.address_street ? String(row.address_street) : null,
    addressZip: row.address_zip ? String(row.address_zip) : null,
    addressCity: row.address_city ? String(row.address_city) : null,
    addressProvince: row.address_province ? String(row.address_province) : null,
    addressCountry: row.address_country ? String(row.address_country) : "IT",
    atecoCode: row.ateco_code ? String(row.ateco_code) : null,
    logoUrl: row.logo_url ? normalizeStoredMediaUrl(String(row.logo_url)) : null,
    notes: row.notes ? String(row.notes) : null,
    contacts: sanitizeContacts(row.contacts),
    externalProvider: row.external_provider ? String(row.external_provider) : null,
    externalId: row.external_id ? String(row.external_id) : null,
    enrichmentMeta:
      row.enrichment_meta && typeof row.enrichment_meta === "object" ? row.enrichment_meta : {},
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function listWorkspaceClients(
  workspaceId: string
): Promise<{ clients: ClientRecord[]; missingTable?: boolean }> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("name", { ascending: true });

  if (error) {
    if (isMissingRelationError(error)) {
      return { clients: [], missingTable: true };
    }
    throw new Error(error.message);
  }

  return { clients: (data || []).map(mapClientRow) };
}

export async function getWorkspaceClientById(
  workspaceId: string,
  clientId: string
): Promise<ClientRecord | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("id", clientId)
    .maybeSingle();

  if (error || !data) return null;
  return mapClientRow(data);
}

function isBrandfetchCdnHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "brandfetch.io" || lower.endsWith(".brandfetch.io");
}

function isAutoLookupLogoHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "img.logo.dev" ||
    lower === "www.google.com" ||
    lower === "commons.wikimedia.org" ||
    lower === "upload.wikimedia.org"
  );
}

/**
 * Downloads external client logos (Logo.dev, Wikimedia, website favicons) once on save,
 * optimizes them to WebP inside the workspace media catalog, and reuses existing catalog
 * assets by domain to avoid redundant third-party API calls.
 * Brandfetch CDN URLs remain hotlinked to respect Brandfetch Terms of Service.
 */
async function persistClientLogoToCatalog(params: {
  workspaceId: string;
  rawLogoUrl?: string | null;
  domain?: string | null;
  clientName?: string | null;
}): Promise<string | null> {
  const trimmed = (params.rawLogoUrl || "").trim();
  if (!trimmed) return null;

  if (extractChronoMediaPath(trimmed)) {
    return normalizeStoredMediaUrl(trimmed);
  }

  const labelStem = (params.domain || params.clientName || "client")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  const filenameBase = `client-${labelStem || "logo"}`;

  if (trimmed.startsWith("data:")) {
    try {
      const { buffer, mimeType } = decodeDataUrlOrBase64(trimmed);
      if (buffer.length > 0 && buffer.length <= 10 * 1024 * 1024) {
        const stored = await uploadOptimizedMedia({
          buffer,
          mimeType,
          filename: filenameBase,
          workspaceId: params.workspaceId,
          kind: "icon",
        });
        return stored.url;
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }

  let safeUrl: URL;
  try {
    safeUrl = assertSafeOutboundUrl(trimmed);
  } catch {
    return trimmed;
  }

  if (isBrandfetchCdnHost(safeUrl.hostname)) {
    return trimmed;
  }

  if (params.domain && isAutoLookupLogoHost(safeUrl.hostname)) {
    try {
      const supabase = getSupabaseAdmin();
      const { data: siblings } = await supabase
        .from("clients")
        .select("logo_url")
        .eq("workspace_id", params.workspaceId)
        .eq("domain", params.domain)
        .not("logo_url", "is", null)
        .limit(10);

      if (Array.isArray(siblings)) {
        for (const sibling of siblings) {
          const candUrl = typeof sibling.logo_url === "string" ? sibling.logo_url.trim() : "";
          if (candUrl && extractChronoMediaPath(candUrl)) {
            return normalizeStoredMediaUrl(candUrl);
          }
        }
      }
    } catch {
      // Non-fatal catalog dedup lookup
    }
  }

  try {
    const { buffer, mimeType } = await fetchRemoteImageBuffer(safeUrl.toString());
    const stored = await uploadOptimizedMedia({
      buffer,
      mimeType,
      filename: filenameBase,
      workspaceId: params.workspaceId,
      kind: "icon",
    });
    return stored.url;
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Unknown error";
    console.warn(
      `[Client Logo Cache] Skipped catalog import for ${safeUrl.origin}${safeUrl.pathname}: ${detail}`
    );
    return trimmed;
  }
}

export async function createClientRecord(
  auth: AuthenticatedApiContext,
  input: UpsertClientInput
): Promise<ClientRecord> {
  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();
  const id = `cli-${Date.now()}-${randomBytes(2).toString("hex")}`;
  const clientType: ClientType = input.clientType === "individual" ? "individual" : "company";
  const computedName =
    input.name?.trim() ||
    [input.firstName?.trim(), input.lastName?.trim()].filter(Boolean).join(" ") ||
    trStatic("New client", "Nuovo cliente");

  const domain = extractDomainFromInput(input.website, input.domain, input.email);
  const persistedLogoUrl = await persistClientLogoToCatalog({
    workspaceId: auth.workspaceId,
    rawLogoUrl: input.logoUrl,
    domain,
    clientName: computedName,
  });

  const row = {
    id,
    workspace_id: auth.workspaceId,
    client_type: clientType,
    status:
      input.status === "prospect" || input.status === "archived" ? input.status : "active",
    name: computedName,
    first_name: input.firstName?.trim() || null,
    last_name: input.lastName?.trim() || null,
    legal_form: input.legalForm?.trim() || null,
    company_client_id:
      clientType === "individual" && input.companyClientId?.trim()
        ? input.companyClientId.trim()
        : null,
    company_role:
      clientType === "individual" && input.companyRole?.trim()
        ? input.companyRole.trim()
        : null,
    vat_number: normalizeVatNumber(input.vatNumber),
    tax_code: input.taxCode?.trim().toUpperCase() || null,
    sdi_code: input.sdiCode?.trim().toUpperCase() || null,
    pec: input.pec?.trim().toLowerCase() || null,
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    website: input.website?.trim() || null,
    domain,
    address_street: input.addressStreet?.trim() || null,
    address_zip: input.addressZip?.trim() || null,
    address_city: input.addressCity?.trim() || null,
    address_province: input.addressProvince?.trim().toUpperCase() || null,
    address_country: (input.addressCountry || "IT").trim().toUpperCase(),
    ateco_code: input.atecoCode?.trim() || null,
    logo_url: persistedLogoUrl,
    notes: input.notes?.trim() || null,
    contacts: sanitizeContacts(input.contacts),
    external_provider: input.externalProvider?.trim() || null,
    external_id: input.externalId?.trim() || null,
    enrichment_meta: input.enrichmentMeta || {},
    created_by: auth.accountId,
    created_at: now,
    updated_at: now,
  };

  const { data, error } = await supabase.from("clients").insert(row).select().single();
  if (error) {
    throw new Error(error.message);
  }
  return mapClientRow(data);
}

export async function updateClientRecord(
  workspaceId: string,
  clientId: string,
  patch: Partial<UpsertClientInput>
): Promise<ClientRecord | null> {
  const supabase = getSupabaseAdmin();
  const existing = await getWorkspaceClientById(workspaceId, clientId);
  if (!existing) return null;

  const nextType: ClientType =
    patch.clientType !== undefined
      ? patch.clientType === "individual"
        ? "individual"
        : "company"
      : existing.clientType;

  const nextName =
    patch.name !== undefined
      ? patch.name.trim()
      : nextType === "individual" && (patch.firstName !== undefined || patch.lastName !== undefined)
        ? [
            (patch.firstName ?? existing.firstName ?? "").trim(),
            (patch.lastName ?? existing.lastName ?? "").trim(),
          ]
            .filter(Boolean)
            .join(" ") || existing.name
        : existing.name;

  const nextWebsite = patch.website !== undefined ? patch.website : existing.website;
  const nextEmail = patch.email !== undefined ? patch.email : existing.email;
  const nextExplicitDomain = patch.domain !== undefined ? patch.domain : existing.domain;
  const resolvedDomain = extractDomainFromInput(nextWebsite, nextExplicitDomain, nextEmail);

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
    client_type: nextType,
    name: nextName || existing.name,
    domain: resolvedDomain,
  };

  if (patch.status !== undefined) {
    updates.status =
      patch.status === "prospect" || patch.status === "archived" ? patch.status : "active";
  }
  if (patch.firstName !== undefined) updates.first_name = patch.firstName?.trim() || null;
  if (patch.lastName !== undefined) updates.last_name = patch.lastName?.trim() || null;
  if (patch.legalForm !== undefined) updates.legal_form = patch.legalForm?.trim() || null;
  if (nextType === "company") {
    updates.company_client_id = null;
    updates.company_role = null;
  } else {
    if (patch.companyClientId !== undefined) {
      updates.company_client_id =
        patch.companyClientId && patch.companyClientId !== clientId
          ? patch.companyClientId.trim()
          : null;
    }
    if (patch.companyRole !== undefined) {
      updates.company_role = patch.companyRole?.trim() || null;
    }
  }

  if (patch.vatNumber !== undefined) updates.vat_number = normalizeVatNumber(patch.vatNumber);
  if (patch.taxCode !== undefined) {
    updates.tax_code = patch.taxCode?.trim().toUpperCase() || null;
  }
  if (patch.sdiCode !== undefined) {
    updates.sdi_code = patch.sdiCode?.trim().toUpperCase() || null;
  }
  if (patch.pec !== undefined) updates.pec = patch.pec?.trim().toLowerCase() || null;
  if (patch.email !== undefined) updates.email = patch.email?.trim() || null;
  if (patch.phone !== undefined) updates.phone = patch.phone?.trim() || null;
  if (patch.website !== undefined) updates.website = patch.website?.trim() || null;
  if (patch.addressStreet !== undefined) {
    updates.address_street = patch.addressStreet?.trim() || null;
  }
  if (patch.addressZip !== undefined) updates.address_zip = patch.addressZip?.trim() || null;
  if (patch.addressCity !== undefined) updates.address_city = patch.addressCity?.trim() || null;
  if (patch.addressProvince !== undefined) {
    updates.address_province = patch.addressProvince?.trim().toUpperCase() || null;
  }
  if (patch.addressCountry !== undefined) {
    updates.address_country = (patch.addressCountry || "IT").trim().toUpperCase();
  }
  if (patch.atecoCode !== undefined) updates.ateco_code = patch.atecoCode?.trim() || null;
  if (patch.logoUrl !== undefined) {
    updates.logo_url = await persistClientLogoToCatalog({
      workspaceId,
      rawLogoUrl: patch.logoUrl,
      domain: resolvedDomain,
      clientName: nextName || existing.name,
    });
  }
  if (patch.notes !== undefined) updates.notes = patch.notes?.trim() || null;
  if (patch.contacts !== undefined) updates.contacts = sanitizeContacts(patch.contacts);
  if (patch.enrichmentMeta !== undefined) updates.enrichment_meta = patch.enrichmentMeta || {};

  const { data, error } = await supabase
    .from("clients")
    .update(updates)
    .eq("workspace_id", workspaceId)
    .eq("id", clientId)
    .select()
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;

  const updated = mapClientRow(data);

  // Propagate centralized name/VAT snapshot to linked cost_entries safely
  try {
    await supabase
      .from("cost_entries")
      .update({
        counterparty_name: updated.name,
        counterparty_vat: updated.vatNumber || updated.taxCode || null,
        updated_at: new Date().toISOString(),
      })
      .eq("workspace_id", workspaceId)
      .eq("client_id", clientId);
  } catch {
    // Non-fatal if cost_entries.client_id migration is pending
  }

  return updated;
}

const ENRICHMENT_PROVIDER = "_workspace_enrichment";

export interface ClientEnrichmentSecrets {
  openapiApiKey?: string;
  brandfetchClientId?: string;
  logoDevPublicKey?: string;
}

export async function loadClientEnrichmentSecrets(workspaceId: string): Promise<{
  secrets: ClientEnrichmentSecrets;
  hints: Record<string, string>;
}> {
  await ensureRuntimeConfigLoaded();
  const envDefaults: ClientEnrichmentSecrets = {
    openapiApiKey: getRuntimeEnv("OPENAPI_IT_API_KEY"),
    brandfetchClientId: getRuntimeEnv("BRANDFETCH_CLIENT_ID"),
    logoDevPublicKey: getRuntimeEnv("LOGODEV_PUBLIC_KEY"),
  };

  try {
    const supabase = getSupabaseAdmin();
    const { data: conn } = await supabase
      .from("node_connections")
      .select("id, config")
      .eq("workspace_id", workspaceId)
      .eq("provider", ENRICHMENT_PROVIDER)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!conn) {
      const fromEnvLabel = trStatic("Configured from environment", "Configurata da ambiente");
      return {
        secrets: envDefaults,
        hints: {
          openapiApiKey: envDefaults.openapiApiKey ? fromEnvLabel : "",
          brandfetchClientId: envDefaults.brandfetchClientId ? fromEnvLabel : "",
          logoDevPublicKey: envDefaults.logoDevPublicKey ? fromEnvLabel : "",
        },
      };
    }

    const { data: secRow } = await supabase
      .from("node_connection_secrets")
      .select("credentials_encrypted")
      .eq("connection_id", conn.id)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    const stored = secRow?.credentials_encrypted
      ? decryptSecrets(secRow.credentials_encrypted)
      : {};

    const merged: ClientEnrichmentSecrets = {
      openapiApiKey: stored.openapiApiKey || envDefaults.openapiApiKey || "",
      brandfetchClientId: stored.brandfetchClientId || envDefaults.brandfetchClientId || "",
      logoDevPublicKey: stored.logoDevPublicKey || envDefaults.logoDevPublicKey || "",
    };

    const maskHint = (val?: string) => {
      if (!val) return "";
      if (val.length <= 6) return trStatic("Configured", "Configurata");
      return `...${val.slice(-4)}`;
    };

    const fromEnvLabel = trStatic("Configured from environment", "Configurata da ambiente");
    return {
      secrets: merged,
      hints: {
        openapiApiKey: stored.openapiApiKey
          ? maskHint(stored.openapiApiKey)
          : envDefaults.openapiApiKey
            ? fromEnvLabel
            : "",
        brandfetchClientId: stored.brandfetchClientId
          ? maskHint(stored.brandfetchClientId)
          : envDefaults.brandfetchClientId
            ? fromEnvLabel
            : "",
        logoDevPublicKey: stored.logoDevPublicKey
          ? maskHint(stored.logoDevPublicKey)
          : envDefaults.logoDevPublicKey
            ? fromEnvLabel
            : "",
      },
    };
  } catch {
    return {
      secrets: envDefaults,
      hints: {},
    };
  }
}

export async function saveClientEnrichmentSecrets(
  workspaceId: string,
  accountId: string,
  payload: ClientEnrichmentSecrets
): Promise<Record<string, string>> {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("node_connections")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("provider", ENRICHMENT_PROVIDER)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const current = await loadClientEnrichmentSecrets(workspaceId);
  const nextSecrets: Record<string, string> = {};

  const applyKey = (key: keyof ClientEnrichmentSecrets, incoming?: string) => {
    if (incoming === undefined) {
      if (current.secrets[key]) nextSecrets[key] = current.secrets[key]!;
      return;
    }
    const trimmed = incoming.trim();
    if (trimmed) {
      nextSecrets[key] = trimmed;
    }
  };

  applyKey("openapiApiKey", payload.openapiApiKey);
  applyKey("brandfetchClientId", payload.brandfetchClientId);
  applyKey("logoDevPublicKey", payload.logoDevPublicKey);

  const hasCredentials = Object.keys(nextSecrets).length > 0;
  const now = new Date().toISOString();
  const connId = existing?.id || `nconn-enrich-${workspaceId}`;

  if (existing) {
    await supabase
      .from("node_connections")
      .update({
        has_credentials: hasCredentials,
        credential_hint: hasCredentials ? buildCredentialHint(nextSecrets) : null,
        updated_at: now,
      })
      .eq("id", connId)
      .eq("workspace_id", workspaceId);
  } else {
    await supabase.from("node_connections").insert({
      id: connId,
      workspace_id: workspaceId,
      provider: ENRICHMENT_PROVIDER,
      name: "Workspace Enrichment Keys",
      status: "active",
      auth_type: "api_key",
      config: {},
      has_credentials: hasCredentials,
      credential_hint: hasCredentials ? buildCredentialHint(nextSecrets) : null,
      created_by: accountId,
      created_at: now,
      updated_at: now,
    });
  }

  if (hasCredentials) {
    const encrypted = encryptSecrets(nextSecrets);
    await supabase.from("node_connection_secrets").upsert({
      connection_id: connId,
      workspace_id: workspaceId,
      credentials_encrypted: encrypted,
      updated_at: now,
    });
  } else {
    await supabase
      .from("node_connection_secrets")
      .delete()
      .eq("connection_id", connId)
      .eq("workspace_id", workspaceId);
  }

  const refreshed = await loadClientEnrichmentSecrets(workspaceId);
  return refreshed.hints;
}
