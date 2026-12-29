import { getRuntimeLanguage, trStatic } from "@/i18n/translator";
import { extractDomainFromInput, loadClientEnrichmentSecrets, normalizeVatNumber } from "./clientService";
import { assertSafeOutboundUrl } from "./nodes/crypto";
import { fetchJsonWithTimeout } from "./nodes/plugins/shared";

export interface EnrichmentCandidate {
  id: string;
  source: "vies" | "openapi" | "gleif" | "wikidata" | "brandfetch" | "domain";
  sourceLabel: string;
  name: string;
  legalForm?: string | null;
  vatNumber?: string | null;
  taxCode?: string | null;
  sdiCode?: string | null;
  pec?: string | null;
  website?: string | null;
  domain?: string | null;
  addressStreet?: string | null;
  addressZip?: string | null;
  addressCity?: string | null;
  addressProvince?: string | null;
  addressCountry?: string | null;
  atecoCode?: string | null;
  logoUrl?: string | null;
  summary?: string | null;
  validVat?: boolean | null;
}

export interface LookupCompanyResponse {
  candidates: EnrichmentCandidate[];
  prefill: Partial<EnrichmentCandidate> | null;
  sourcesUsed: string[];
  warnings: string[];
}

function parseRegisteredAddress(raw?: string | null): {
  addressStreet?: string | null;
  addressZip?: string | null;
  addressCity?: string | null;
  addressProvince?: string | null;
} {
  if (!raw || !raw.trim()) return {};
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return {};

  const last = lines[lines.length - 1];
  const m = last.match(/^(\d{4,6})\s+(.+?)(?:\s+([A-Z]{2}))?$/);
  if (m) {
    return {
      addressStreet: lines.slice(0, -1).join(", ") || null,
      addressZip: m[1] || null,
      addressCity: m[2]?.trim() || null,
      addressProvince: m[3]?.trim() || null,
    };
  }
  return {
    addressStreet: lines.join(", "),
  };
}

function parseVatQuery(rawInput?: string | null, explicitCountry?: string | null): {
  countryCode: string;
  vatDigits: string;
  fullVat: string;
} | null {
  const cleaned = normalizeVatNumber(rawInput);
  if (!cleaned) return null;

  const withPrefix = cleaned.match(/^([A-Z]{2})([A-Z0-9]{6,14})$/);
  if (withPrefix) {
    return {
      countryCode: withPrefix[1],
      vatDigits: withPrefix[2],
      fullVat: `${withPrefix[1]}${withPrefix[2]}`,
    };
  }

  if (/^\d{11}$/.test(cleaned)) {
    const cc = (explicitCountry || "IT").toUpperCase();
    return {
      countryCode: cc,
      vatDigits: cleaned,
      fullVat: `${cc}${cleaned}`,
    };
  }

  return null;
}

async function resolveLogoUrlForDomain(params: {
  domain: string;
  brandfetchClientId?: string;
  logoDevPublicKey?: string;
}): Promise<string> {
  const cleanDomain = params.domain.trim().toLowerCase().replace(/^www\./, "");
  if (params.brandfetchClientId) {
    return `https://cdn.brandfetch.io/${encodeURIComponent(cleanDomain)}?c=${encodeURIComponent(params.brandfetchClientId)}`;
  }
  if (params.logoDevPublicKey) {
    return `https://img.logo.dev/${encodeURIComponent(cleanDomain)}?token=${encodeURIComponent(params.logoDevPublicKey)}&format=png`;
  }

  // Zero-key website icon probe with SSRF guard
  try {
    const targetUrl = assertSafeOutboundUrl(`https://${cleanDomain}`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    try {
      const res = await fetch(targetUrl.toString(), {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": "ChronoBot/1.0 (+https://chrono.cristianobleve.com)",
          Accept: "text/html",
        },
        signal: controller.signal,
      });
      if (res.ok) {
        const html = (await res.text()).slice(0, 60000);
        const iconMatch =
          html.match(
            /<link[^>]+rel=["'](?:apple-touch-icon|icon|shortcut icon)["'][^>]+href=["']([^"']+)["']/i
          ) ||
          html.match(
            /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:apple-touch-icon|icon|shortcut icon)["']/i
          );
        if (iconMatch?.[1]) {
          const resolved = new URL(iconMatch[1], targetUrl).toString();
          assertSafeOutboundUrl(resolved);
          return resolved;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Fallback cleanly below
  }

  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanDomain)}&sz=128`;
}

async function queryViesVat(countryCode: string, vatDigits: string): Promise<{
  candidate: EnrichmentCandidate | null;
  warning?: string;
}> {
  try {
    const res = await fetchJsonWithTimeout(
      "https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ countryCode, vatNumber: vatDigits }),
      },
      6000
    );

    if (!res.ok || !res.data) {
      return {
        candidate: null,
        warning: trStatic(
          "VIES is temporarily unavailable (HTTP {{status}}).",
          "VIES temporaneamente non disponibile (HTTP {{status}}).",
          { status: res.status }
        ),
      };
    }

    const data = res.data as Record<string, any>;
    const parsedAddr = parseRegisteredAddress(typeof data.address === "string" ? data.address : "");
    const valid = Boolean(data.valid);
    const name =
      typeof data.name === "string" && data.name !== "---" && data.name.trim()
        ? data.name.trim()
        : "";

    if (!valid && !name) {
      return {
        candidate: null,
        warning: trStatic(
          "VIES returned a VAT number inactive for EU intra-community operations (it may still be valid nationally).",
          "VIES ha restituito P.IVA non attiva per operazioni intracomunitarie UE (potrebbe comunque essere valida a livello nazionale)."
        ),
      };
    }

    return {
      candidate: {
        id: `vies-${countryCode}${vatDigits}`,
        source: "vies",
        sourceLabel: "EU VIES",
        name: name || `${countryCode}${vatDigits}`,
        vatNumber: `${countryCode}${vatDigits}`,
        addressStreet: parsedAddr.addressStreet || null,
        addressZip: parsedAddr.addressZip || null,
        addressCity: parsedAddr.addressCity || null,
        addressProvince: parsedAddr.addressProvince || null,
        addressCountry: countryCode,
        validVat: valid,
        summary: valid
          ? trStatic("VAT number verified on EU VIES", "Partita IVA verificata su VIES UE")
          : trStatic("Found on VIES (not active for EU)", "Trovato su VIES (non attiva UE)"),
      },
    };
  } catch {
    return {
      candidate: null,
      warning: trStatic("EU VIES verification timed out.", "Timeout nella verifica VIES UE."),
    };
  }
}

async function queryOpenapiItaly(
  vatOrTaxCode: string,
  apiKey: string
): Promise<EnrichmentCandidate | null> {
  try {
    const clean = vatOrTaxCode.replace(/^IT/i, "").trim();
    const res = await fetchJsonWithTimeout(
      `https://company.openapi.com/IT-advanced/${encodeURIComponent(clean)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
      },
      7000
    );

    if (!res.ok || !res.data?.data) return null;
    const raw = Array.isArray(res.data.data) ? res.data.data[0] : res.data.data;
    if (!raw || typeof raw !== "object") return null;

    const reg = raw.address?.registeredOffice || raw.sedeLegale || {};
    return {
      id: `openapi-${clean}`,
      source: "openapi",
      sourceLabel: "Openapi.com",
      name: String(raw.companyName || raw.denominazione || clean),
      legalForm: raw.detailedLegalForm?.description || raw.formaGiuridica || null,
      vatNumber: raw.vatCode ? `IT${String(raw.vatCode).replace(/^IT/i, "")}` : null,
      taxCode: raw.taxCode || raw.codiceFiscale || null,
      sdiCode: raw.sdiCode || raw.codiceDestinatario || null,
      pec: raw.pec || null,
      addressStreet: reg.streetName || reg.indirizzo || null,
      addressZip: reg.zipCode || reg.cap || null,
      addressCity: reg.town || reg.comune || null,
      addressProvince: reg.province || reg.provincia || null,
      addressCountry: "IT",
      atecoCode: raw.atecoClassification?.ateco?.code || raw.codiceAteco || null,
      summary: trStatic(
        "Official Business Registry data via Openapi",
        "Dati ufficiali Registro Imprese via Openapi"
      ),
    };
  } catch {
    return null;
  }
}

async function queryGleifByName(query: string): Promise<EnrichmentCandidate[]> {
  try {
    const url = `https://api.gleif.org/api/v1/lei-records?filter[entity.legalName]=${encodeURIComponent(
      query
    )}&page[size]=5`;
    const res = await fetchJsonWithTimeout(url, { headers: { Accept: "application/vnd.api+json" } }, 5500);
    if (!res.ok || !Array.isArray(res.data?.data)) return [];

    const out: EnrichmentCandidate[] = [];
    for (const item of res.data.data) {
      const entity = item?.attributes?.entity;
      const lei = item?.attributes?.lei || item?.id;
      const name = entity?.legalName?.name;
      if (!name) continue;
      const addr = entity?.legalAddress || entity?.headquartersAddress || {};
      const lines = Array.isArray(addr.addressLines) ? addr.addressLines : [];
      out.push({
        id: `gleif-${lei}`,
        source: "gleif",
        sourceLabel: "GLEIF LEI",
        name: String(name),
        addressStreet: lines.join(", ") || null,
        addressZip: addr.postalCode || null,
        addressCity: addr.city || null,
        addressProvince: addr.region ? String(addr.region).slice(-2) : null,
        addressCountry: addr.country || "IT",
        summary: `LEI ${lei} (${entity?.status || "ACTIVE"})`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function queryWikidataCompanies(query: string): Promise<EnrichmentCandidate[]> {
  try {
    const uiLang = getRuntimeLanguage();
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      query
    )}&language=${uiLang}&uselang=${uiLang}&type=item&limit=5&format=json`;
    const searchRes = await fetchJsonWithTimeout(
      searchUrl,
      { headers: { Accept: "application/json" } },
      5000
    );
    const items = Array.isArray(searchRes.data?.search) ? searchRes.data.search : [];
    const ids = items.map((i: any) => i.id).filter(Boolean).slice(0, 4);
    if (ids.length === 0) return [];

    const entUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      ids.join("|")
    )}&props=labels|descriptions|claims&languages=en|it&format=json`;
    const entRes = await fetchJsonWithTimeout(
      entUrl,
      { headers: { Accept: "application/json" } },
      5000
    );
    const entities = entRes.data?.entities || {};

    const candidates: EnrichmentCandidate[] = [];
    for (const qid of ids) {
      const ent = entities[qid];
      if (!ent) continue;
      const claims = ent.claims || {};
      const readClaimStr = (prop: string): string | null => {
        const c = claims[prop]?.[0]?.mainsnak?.datavalue?.value;
        return typeof c === "string" && c.trim() ? c.trim() : null;
      };

      const website = readClaimStr("P856");
      const vat = readClaimStr("P3608");
      const logoFile = readClaimStr("P154");
      const lei = readClaimStr("P1278");

      // Keep entities that look like organizations/companies (have site, VAT, LEI, or logo)
      if (!website && !vat && !logoFile && !lei) continue;

      const label = ent.labels?.[uiLang]?.value || ent.labels?.en?.value || ent.labels?.it?.value;
      if (!label) continue;
      const desc =
        ent.descriptions?.[uiLang]?.value ||
        ent.descriptions?.en?.value ||
        ent.descriptions?.it?.value ||
        null;
      const domain = extractDomainFromInput(website, null, null);
      const logoUrl = logoFile
        ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
            logoFile.replace(/ /g, "_")
          )}?width=256`
        : domain
          ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
          : null;

      candidates.push({
        id: `wiki-${qid}`,
        source: "wikidata",
        sourceLabel: "Wikidata",
        name: String(label),
        vatNumber: normalizeVatNumber(vat),
        website: website || (domain ? `https://${domain}` : null),
        domain,
        logoUrl,
        summary: desc
          ? String(desc)
          : domain
            ? trStatic("Website: {{domain}}", "Sito: {{domain}}", { domain })
            : `Wikidata ${qid}`,
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

async function queryBrandfetchSearch(
  query: string,
  clientId: string
): Promise<EnrichmentCandidate[]> {
  try {
    const res = await fetchJsonWithTimeout(
      `https://api.brandfetch.io/v2/search/${encodeURIComponent(query)}?c=${encodeURIComponent(
        clientId
      )}`,
      { headers: { Accept: "application/json" } },
      4500
    );
    if (!res.ok || !Array.isArray(res.data)) return [];
    return res.data
      .slice(0, 4)
      .filter((b: any) => b?.domain)
      .map((b: any) => ({
        id: `bf-${b.brandId || b.domain}`,
        source: "brandfetch" as const,
        sourceLabel: "Brandfetch",
        name: String(b.name || b.domain),
        domain: String(b.domain).toLowerCase(),
        website: `https://${b.domain}`,
        logoUrl:
          (typeof b.icon === "string" && b.icon) ||
          `https://cdn.brandfetch.io/${encodeURIComponent(b.domain)}?c=${encodeURIComponent(
            clientId
          )}`,
        summary: trStatic("Official domain: {{domain}}", "Dominio ufficiale: {{domain}}", {
          domain: b.domain,
        }),
      }));
  } catch {
    return [];
  }
}

export async function lookupCompanyMetadata(params: {
  workspaceId: string;
  query?: string;
  vatNumber?: string;
  taxCode?: string;
  domain?: string;
  countryCode?: string;
}): Promise<LookupCompanyResponse> {
  const { secrets } = await loadClientEnrichmentSecrets(params.workspaceId);
  const sourcesUsed: string[] = [];
  const warnings: string[] = [];
  const candidates: EnrichmentCandidate[] = [];

  const rawQuery = (params.query || "").trim();
  const vatInfo =
    parseVatQuery(params.vatNumber, params.countryCode) ||
    parseVatQuery(rawQuery, params.countryCode);

  const explicitDomain = extractDomainFromInput(params.domain || rawQuery, params.domain, null);

  const jobs: Array<Promise<void>> = [];

  if (vatInfo) {
    sourcesUsed.push("EU VIES");
    jobs.push(
      queryViesVat(vatInfo.countryCode, vatInfo.vatDigits).then(({ candidate, warning }) => {
        if (warning) warnings.push(warning);
        if (candidate) candidates.push(candidate);
      })
    );

    if (secrets.openapiApiKey && vatInfo.countryCode === "IT") {
      sourcesUsed.push("Openapi.com");
      jobs.push(
        queryOpenapiItaly(vatInfo.fullVat, secrets.openapiApiKey).then((c) => {
          if (c) candidates.push(c);
        })
      );
    }
  } else if (params.taxCode?.trim() && secrets.openapiApiKey) {
    sourcesUsed.push("Openapi.com");
    jobs.push(
      queryOpenapiItaly(params.taxCode.trim(), secrets.openapiApiKey).then((c) => {
        if (c) candidates.push(c);
      })
    );
  }

  if (explicitDomain) {
    sourcesUsed.push(
      secrets.brandfetchClientId
        ? "Brandfetch"
        : secrets.logoDevPublicKey
          ? "Logo.dev"
          : trStatic("Web Domain", "Dominio Web")
    );
    jobs.push(
      resolveLogoUrlForDomain({
        domain: explicitDomain,
        brandfetchClientId: secrets.brandfetchClientId,
        logoDevPublicKey: secrets.logoDevPublicKey,
      }).then((logoUrl) => {
        candidates.push({
          id: `dom-${explicitDomain}`,
          source: "domain",
          sourceLabel: trStatic("Domain", "Dominio"),
          name: explicitDomain.split(".")[0].replace(/-/g, " "),
          domain: explicitDomain,
          website: `https://${explicitDomain}`,
          logoUrl,
          summary: trStatic("Logo retrieved from {{domain}}", "Logo recuperato da {{domain}}", {
            domain: explicitDomain,
          }),
        });
      })
    );
  }

  if (rawQuery && !vatInfo) {
    sourcesUsed.push("GLEIF", "Wikidata");
    jobs.push(
      queryGleifByName(rawQuery).then((list) => {
        candidates.push(...list);
      })
    );
    jobs.push(
      queryWikidataCompanies(rawQuery).then((list) => {
        candidates.push(...list);
      })
    );

    if (secrets.brandfetchClientId) {
      if (!sourcesUsed.includes("Brandfetch")) sourcesUsed.push("Brandfetch");
      jobs.push(
        queryBrandfetchSearch(rawQuery, secrets.brandfetchClientId).then((list) => {
          candidates.push(...list);
        })
      );
    }
  }

  await Promise.all(jobs);

  // If Brandfetch/LogoDev configured and Wikidata candidate has domain without custom CDN logo, upgrade logo
  const enrichedCandidates = candidates.map((c) => {
    if (c.domain && !c.logoUrl) {
      if (secrets.brandfetchClientId) {
        return {
          ...c,
          logoUrl: `https://cdn.brandfetch.io/${encodeURIComponent(
            c.domain
          )}?c=${encodeURIComponent(secrets.brandfetchClientId)}`,
        };
      }
      if (secrets.logoDevPublicKey) {
        return {
          ...c,
          logoUrl: `https://img.logo.dev/${encodeURIComponent(c.domain)}?token=${encodeURIComponent(
            secrets.logoDevPublicKey
          )}&format=png`,
        };
      }
    }
    return c;
  });

  // Merge top authoritative fields (Openapi > VIES > GLEIF > Brandfetch/Wikidata > Domain)
  const priorityOrder: Record<EnrichmentCandidate["source"], number> = {
    openapi: 1,
    vies: 2,
    gleif: 3,
    brandfetch: 4,
    wikidata: 5,
    domain: 6,
  };
  const sorted = [...enrichedCandidates].sort(
    (a, b) => (priorityOrder[a.source] || 9) - (priorityOrder[b.source] || 9)
  );

  let prefill: Partial<EnrichmentCandidate> | null = null;
  if (sorted.length > 0) {
    prefill = {};
    for (const c of sorted) {
      prefill.name ||= c.name;
      prefill.legalForm ||= c.legalForm;
      prefill.vatNumber ||= c.vatNumber;
      prefill.taxCode ||= c.taxCode;
      prefill.sdiCode ||= c.sdiCode;
      prefill.pec ||= c.pec;
      prefill.website ||= c.website;
      prefill.domain ||= c.domain;
      prefill.addressStreet ||= c.addressStreet;
      prefill.addressZip ||= c.addressZip;
      prefill.addressCity ||= c.addressCity;
      prefill.addressProvince ||= c.addressProvince;
      prefill.addressCountry ||= c.addressCountry;
      prefill.atecoCode ||= c.atecoCode;
      prefill.logoUrl ||= c.logoUrl;
    }
  }

  return {
    candidates: sorted.slice(0, 8),
    prefill,
    sourcesUsed: Array.from(new Set(sourcesUsed)),
    warnings,
  };
}
