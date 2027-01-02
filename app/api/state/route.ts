import { NextRequest, NextResponse } from "next/server";
import { DEMO_PROFILES } from "@/lib/constants";
import { loadLocalState } from "@/lib/state";
import { buildSupabaseState } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const profileId = req.nextUrl.searchParams.get("profileId") || DEMO_PROFILES[0].id;
  if (isSupabaseConfigured()) {
    return NextResponse.json(await buildSupabaseState(profileId));
  }
  return NextResponse.json(loadLocalState(profileId));
}
