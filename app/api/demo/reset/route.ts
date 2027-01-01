import { NextResponse } from "next/server";
import { DEMO_PROFILES } from "@/lib/constants";
import { buildLocalState } from "@/lib/state";
import { resetLocalDb } from "@/lib/store";

export async function POST() {
  const db = resetLocalDb();
  const state = buildLocalState(db, DEMO_PROFILES[0].id, "Demo reset. Fresh start.");
  return NextResponse.json(state);
}
