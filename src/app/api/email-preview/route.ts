import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import {
  renderWorkspaceInviteEmailHtml,
  renderPasswordRecoveryEmailHtml,
  renderWelcomeEmailHtml,
  sendWorkspaceInviteEmail,
  sendPasswordRecoveryEmail,
  sendWelcomeEmail,
} from "@/lib/mailer";

function resolvePreviewType(raw: string | null): "invite" | "recovery" | "welcome" {
  const normalized = (raw || "").trim().toLowerCase();
  if (normalized === "recovery" || normalized === "reset" || normalized === "reset-password") {
    return "recovery";
  }
  if (normalized === "welcome") {
    return "welcome";
  }
  return "invite";
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const type = resolvePreviewType(url.searchParams.get("type"));
  const format = url.searchParams.get("format") || "html";

  const origin = process.env.NEXT_PUBLIC_SITE_URL || url.origin || "https://chrono.cristianobleve.com";

  let rendered: { subject: string; text: string; html: string };

  const previewOptions = { isWebPreview: true };

  switch (type) {
    case "recovery":
      rendered = renderPasswordRecoveryEmailHtml(
        {
          to: "collaboratore@studio-esempio.it",
          resetUrl: `${origin}/reset-password?token=esempio_recupero_token`,
        },
        previewOptions
      );
      break;
    case "welcome":
      rendered = renderWelcomeEmailHtml(
        {
          to: "collaboratore@studio-esempio.it",
          name: "Cristiano",
          siteUrl: origin,
        },
        previewOptions
      );
      break;
    case "invite":
    default:
      rendered = renderWorkspaceInviteEmailHtml(
        {
          to: "collaboratore@studio-esempio.it",
          workspaceName: "Chrono Core",
          inviterName: "Cristiano Bleve",
          role: "admin",
          inviteUrl: `${origin}/invite/esempio_invito_token`,
        },
        previewOptions
      );
      break;
  }

  if (format === "json") {
    return NextResponse.json(rendered);
  }

  return new NextResponse(rendered.html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function hasAuthenticatedUser(req: NextRequest): Promise<boolean> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return false;

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll() {},
    },
  });

  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const { data } = await supabase.auth.getUser(token);
      if (data.user) return true;
    }
  }

  const { data } = await supabase.auth.getUser();
  return Boolean(data.user);
}

export async function POST(req: NextRequest) {
  try {
    const authenticated = await hasAuthenticatedUser(req);
    if (!authenticated) {
      return NextResponse.json(
        { error: "Autenticazione richiesta per inviare email di prova." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const to = String(body.to || "").trim().toLowerCase();
    const rawType = String(body.type || "all").trim().toLowerCase();
    const resolvedSingle = resolvePreviewType(rawType);

    if (!to || !to.includes("@")) {
      return NextResponse.json({ error: "Inserisci un indirizzo email valido." }, { status: 400 });
    }

    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      req.headers.get("origin") ||
      "https://chrono.cristianobleve.com";

    const results: Record<string, { sent: boolean; error?: string }> = {};

    if (rawType === "all" || resolvedSingle === "invite") {
      results.invite = await sendWorkspaceInviteEmail({
        to,
        workspaceName: "Chrono Core",
        inviterName: "Cristiano Bleve",
        role: "admin",
        inviteUrl: `${origin}/invite/preview-token-777`,
      });
    }

    if (rawType === "all" || resolvedSingle === "recovery") {
      results.recovery = await sendPasswordRecoveryEmail({
        to,
        resetUrl: `${origin}/reset-password?recovery=preview-token-888`,
      });
    }

    if (rawType === "all" || resolvedSingle === "welcome") {
      results.welcome = await sendWelcomeEmail({
        to,
        name: "Cristiano",
        siteUrl: origin,
      });
    }

    const allSent = Object.values(results).every((r) => r.sent);

    return NextResponse.json({
      success: allSent,
      results,
      recipient: to,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Errore durante l'invio dell'email di prova.";
    console.error("[EmailPreview API] POST error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
