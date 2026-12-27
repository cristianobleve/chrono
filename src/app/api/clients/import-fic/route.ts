import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { extractDomainFromInput, mapClientRow, normalizeVatNumber } from "@/lib/clientService";
import { isMissingRelationError } from "@/lib/costService";
import { loadConnectionMaterial } from "@/lib/nodes/engine";
import { fetchJsonWithTimeout } from "@/lib/nodes/plugins/shared";
import { getSupabaseAdmin } from "@/lib/supabaseStorage";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "write",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    let connectionId =
      typeof body?.connectionId === "string" ? body.connectionId.trim() : "";

    if (!connectionId) {
      const { data: connRow } = await supabase
        .from("node_connections")
        .select("id")
        .eq("workspace_id", auth.workspaceId)
        .eq("provider", "fatture_in_cloud")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      connectionId = connRow?.id || "";
    }

    if (!connectionId) {
      return NextResponse.json(
        {
          error:
            "Nessuna connessione Fatture in Cloud attiva nel workspace. Collegala in Nodes e Plugin prima di importare.",
        },
        { status: 400 }
      );
    }

    const material = await loadConnectionMaterial(auth.workspaceId, connectionId);
    const token = (material?.credentials?.accessToken || "").trim();
    const companyId = String(material?.config?.companyId || "").trim();
    if (!token || !companyId) {
      return NextResponse.json(
        { error: "Token o Company ID mancante nella connessione Fatture in Cloud." },
        { status: 400 }
      );
    }

    const res = await fetchJsonWithTimeout(
      `https://api-v2.fattureincloud.it/c/${encodeURIComponent(companyId)}/entities/clients?per_page=100`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: `Errore API Fatture in Cloud (HTTP ${res.status})` },
        { status: 502 }
      );
    }

    const ficClients = Array.isArray(res.data?.data) ? res.data.data : [];
    const { data: existingRows, error: listErr } = await supabase
      .from("clients")
      .select("id, external_id, external_provider")
      .eq("workspace_id", auth.workspaceId);

    if (listErr) {
      if (isMissingRelationError(listErr)) {
        return NextResponse.json(
          {
            error:
              "Tabella clients non presente su Supabase. Applica la migrazione 20261227000000_clients_crm.sql.",
            missingTable: true,
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: listErr.message }, { status: 500 });
    }

    const existingMap = new Map<string, string>();
    for (const row of existingRows || []) {
      if (row.external_provider === "fatture_in_cloud" && row.external_id) {
        existingMap.set(String(row.external_id), String(row.id));
      }
    }

    const now = new Date().toISOString();
    const savedClients = [];
    let importedCount = 0;
    let updatedCount = 0;

    for (const item of ficClients) {
      const extId = String(item?.id || "");
      const name = String(item?.name || "").trim();
      if (!extId || !name) continue;

      const isPerson = item.type === "person";
      const email = typeof item.email === "string" ? item.email.trim() || null : null;
      const domain = extractDomainFromInput(null, null, email);
      const existingId = existingMap.get(extId);

      const row = {
        id: existingId || `cli-fic-${extId}-${randomBytes(2).toString("hex")}`,
        workspace_id: auth.workspaceId,
        client_type: isPerson ? "individual" : "company",
        status: "active",
        name,
        first_name: isPerson ? typeof item.first_name === "string" ? item.first_name : null : null,
        last_name: isPerson ? typeof item.last_name === "string" ? item.last_name : null : null,
        vat_number: normalizeVatNumber(item.vat_number),
        tax_code: typeof item.tax_code === "string" ? item.tax_code.trim().toUpperCase() || null : null,
        sdi_code: typeof item.ei_code === "string" ? item.ei_code.trim().toUpperCase() || null : null,
        pec:
          typeof item.certified_email === "string"
            ? item.certified_email.trim().toLowerCase() || null
            : null,
        email,
        phone: typeof item.phone === "string" ? item.phone.trim() || null : null,
        domain,
        address_street:
          typeof item.address_street === "string" ? item.address_street.trim() || null : null,
        address_zip:
          typeof item.address_postal_code === "string"
            ? item.address_postal_code.trim() || null
            : null,
        address_city:
          typeof item.address_city === "string" ? item.address_city.trim() || null : null,
        address_province:
          typeof item.address_province === "string"
            ? item.address_province.trim().toUpperCase() || null
            : null,
        address_country:
          typeof item.country_iso === "string" && item.country_iso.trim()
            ? item.country_iso.trim().toUpperCase()
            : "IT",
        notes: typeof item.notes === "string" ? item.notes.trim() || null : null,
        external_provider: "fatture_in_cloud",
        external_id: extId,
        enrichment_meta: { source: "fatture_in_cloud", importedAt: now },
        created_by: auth.accountId,
        updated_at: now,
      };

      if (existingId) {
        const { data: upd } = await supabase
          .from("clients")
          .update(row)
          .eq("id", existingId)
          .eq("workspace_id", auth.workspaceId)
          .select()
          .maybeSingle();
        if (upd) {
          savedClients.push(mapClientRow(upd));
          updatedCount += 1;
        }
      } else {
        const { data: ins } = await supabase
          .from("clients")
          .insert({ ...row, created_at: now })
          .select()
          .maybeSingle();
        if (ins) {
          savedClients.push(mapClientRow(ins));
          importedCount += 1;
        }
      }
    }

    return NextResponse.json({
      success: true,
      importedCount,
      updatedCount,
      totalFetched: ficClients.length,
      clients: savedClients,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Importazione da Fatture in Cloud non riuscita" },
      { status: 500 }
    );
  }
}
