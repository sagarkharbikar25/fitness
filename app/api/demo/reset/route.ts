import { NextResponse } from "next/server";
import { DEMO_PROFILES } from "@/lib/constants";
import { buildLocalState } from "@/lib/state";
import { resetLocalDb } from "@/lib/store";
import { resetDemoSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    return NextResponse.json(await resetDemoSb());
  }
  const db = resetLocalDb();
  const state = buildLocalState(db, DEMO_PROFILES[0].id, "Demo reset. Fresh start.");
  return NextResponse.json(state);
}
