import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSocialPreviewCrawler, matchOgRoutePath } from "@/lib/og/crawler";

const publicPaths = [
  "/",
  "/product",
  "/method",
  "/security",
  "/resources",
  "/download",
  "/installer",
  "/privacy",
  "/terms",
  "/login",
  "/signup",
  "/reset-password",
  "/setup",
  "/auth/callback",
  "/invite",
  "/api/og",
  "/api/setup",
  "/api/workspace/invites",
  "/api/auth/reset-password",
  "/api/auth/logout",
  "/api/public-config",
  "/api/nodes/webhooks",
  "/api/nodes/oauth/google/callback",
  "/demo",
  "/media",
];

function isLandingDisabled(): boolean {
  const raw = (
    process.env.NEXT_PUBLIC_DISABLE_LANDING ||
    process.env.CHRONO_DISABLE_LANDING ||
    ""
  )
    .trim()
    .toLowerCase();
  return raw === "true" || raw === "1";
}

function isPublicRequest(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/") return !isLandingDisabled();
  if (/^\/api\/nodes\/oauth\/[a-z0-9_-]+\/callback$/i.test(pathname)) {
    return true;
  }
  return publicPaths.some((path) => path !== "/" && (pathname === path || pathname.startsWith(`${path}/`)));
}

function isStaticAsset(pathname: string) {
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/video/") ||
    pathname.startsWith("/assets/") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/chrono_icon.png" ||
    pathname === "/chrono-wordmark.svg" ||
    pathname === "/favicon.svg" ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf|mp4|webm)$/i.test(pathname)
  );
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  const ogTarget = !hasAuthCookie ? matchOgRoutePath(pathname) : null;
  if (ogTarget && isSocialPreviewCrawler(request.headers.get("user-agent"))) {
    const rewriteUrl = new URL("/api/og/meta", request.url);
    rewriteUrl.searchParams.set("kind", ogTarget.kind);
    rewriteUrl.searchParams.set("slug", ogTarget.slug);
    rewriteUrl.searchParams.set("path", ogTarget.originalPath);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-chrono-og-kind", ogTarget.kind);
    requestHeaders.set("x-chrono-og-slug", ogTarget.slug);
    requestHeaders.set("x-chrono-og-path", ogTarget.originalPath);
    return NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
  }

  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookies) {
          cookies.forEach(({ name, value, options }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const isApi = pathname.startsWith("/api/");
  const corsHeaders: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };

  if (isApi && request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const applyApiCors = (res: NextResponse) => {
    if (isApi) {
      Object.entries(corsHeaders).forEach(([k, v]) => res.headers.set(k, v));
    }
    return res;
  };

  const authHeader = request.headers.get("authorization");

  if (isApi && authHeader?.startsWith("Bearer ")) {
    return applyApiCors(response);
  }

  const isAuthEntryPage = pathname === "/login" || pathname === "/signup";
  if (isPublicRequest(request) && !isAuthEntryPage) {
    return applyApiCors(response);
  }

  let user: { id: string } | null = null;

  if (hasAuthCookie) {
    try {
      const { data } = await supabase.auth.getUser();
      user = data.user;
    } catch {
      user = null;
    }
  }

  if (!user && isApi && !isPublicRequest(request)) {
    return applyApiCors(NextResponse.json({ error: "Authentication required" }, { status: 401 }));
  }

  if (!user && !isPublicRequest(request)) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === "/" && isLandingDisabled())) {
    return NextResponse.redirect(new URL("/projects", request.url));
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    const next = request.nextUrl.searchParams.get("next");
    const destination = next && next.startsWith("/") && !next.startsWith("//") ? next : "/projects";
    return NextResponse.redirect(new URL(destination, request.url));
  }

  return applyApiCors(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|media/|favicon.ico|fonts|video|assets|[^?]*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|ttf|otf)).*)",
  ],
};
