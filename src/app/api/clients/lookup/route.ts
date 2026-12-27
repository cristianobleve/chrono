import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/apiAuth";
import { lookupCompanyMetadata } from "@/lib/clientEnrichment";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : null;
    const auth = await authenticateApiRequest(req, {
      requiredScope: "read",
      allowCookieSession: true,
      requestedWorkspaceId: workspaceId,
    });
    if (!auth) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const query = typeof body?.query === "string" ? body.query.trim() : "";
    const vatNumber = typeof body?.vatNumber === "string" ? body.vatNumber.trim() : "";
    const taxCode = typeof body?.taxCode === "string" ? body.taxCode.trim() : "";
    const domain = typeof body?.domain === "string" ? body.domain.trim() : "";
    const countryCode =
      typeof body?.countryCode === "string" ? body.countryCode.trim().toUpperCase() : "IT";

    if (!query && !vatNumber && !taxCode && !domain) {
      return NextResponse.json(
        { error: "Inserisci almeno una ragione sociale, P.IVA o dominio" },
        { status: 400 }
      );
    }

    const result = await lookupCompanyMetadata({
      workspaceId: auth.workspaceId,
      query,
      vatNumber,
      taxCode,
      domain,
      countryCode,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Ricerca metadati aziendali non riuscita" },
      { status: 500 }
    );
  }
}
