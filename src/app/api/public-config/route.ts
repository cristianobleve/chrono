import { NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
  const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

  return NextResponse.json(
    {
      ok: Boolean(supabaseUrl && supabaseAnonKey),
      mode: supabaseUrl && supabaseAnonKey ? "hosted" : "unconfigured",
      supabaseUrl,
      supabaseAnonKey,
    },
    { status: 200, headers: CORS_HEADERS }
  );
}
