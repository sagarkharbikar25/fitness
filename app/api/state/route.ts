import { NextRequest, NextResponse } from "next/server";
import { DEMO_PROFILES } from "@/lib/constants";
import { loadLocalState } from "@/lib/state";

export async function GET(req: NextRequest) {
  const profileId = req.nextUrl.searchParams.get("profileId") || DEMO_PROFILES[0].id;
  const state = loadLocalState(profileId);
  return NextResponse.json(state);
}
