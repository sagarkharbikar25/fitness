import { NextRequest, NextResponse } from "next/server";
import { buildLocalState } from "@/lib/state";
import { generateInviteCode, makeId, readLocalDb, writeLocalDb } from "@/lib/store";
import { createDuoSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { safeZone } from "@/lib/time";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";
  const timezone = safeZone(typeof body.timezone === "string" ? body.timezone : "UTC");

  if (isSupabaseConfigured()) {
    const res = await createDuoSb(profileId, timezone);
    if ("error" in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  }

  const db = readLocalDb();
  if (!db.profiles.some((p) => p.id === profileId)) {
    return NextResponse.json({ error: "Select a valid profile first." }, { status: 400 });
  }
  if (db.duo_members.some((m) => m.profile_id === profileId)) {
    return NextResponse.json(buildLocalState(db, profileId, "Already in a duo."));
  }

  const existingCodes = new Set(db.duos.map((d) => d.invite_code));
  const duoId = makeId();
  const nowIso = new Date().toISOString();

  db.duos.push({
    id: duoId,
    invite_code: generateInviteCode(existingCodes),
    timezone,
    exp: 0,
    coins: 0,
    streak: 0,
    best_streak: 0,
    last_active_date: null,
    last_evaluated_date: null,
    freeze_started_at: null,
    freeze_expires_at: null,
    freeze_missed_ids: [],
    restores_used: 0,
    created_at: nowIso,
  });

  db.duo_members.push({ duo_id: duoId, profile_id: profileId, joined_at: nowIso });
  writeLocalDb(db);

  return NextResponse.json(buildLocalState(db, profileId, "Duo created. Share your code."));
}
