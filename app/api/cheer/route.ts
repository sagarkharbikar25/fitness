import { NextRequest, NextResponse } from "next/server";
import { CHEER_PRESETS } from "@/lib/constants";
import { ensureRolloverLocal } from "@/lib/rollover";
import { buildLocalState } from "@/lib/state";
import { makeId, readLocalDb, writeLocalDb } from "@/lib/store";
import { sendCheerSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getLogicalDate } from "@/lib/time";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";
  const message = typeof body.message === "string" ? body.message : "";

  if (!CHEER_PRESETS.includes(message as (typeof CHEER_PRESETS)[number])) {
    return NextResponse.json({ error: "Choose one of the preset cheers." }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const res = await sendCheerSb(profileId, message);
    if ("error" in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  }

  const db = readLocalDb();
  const membership = db.duo_members.find((m) => m.profile_id === profileId);
  if (!membership) {
    return NextResponse.json({ error: "Join a duo first." }, { status: 400 });
  }
  const duo = db.duos.find((d) => d.id === membership.duo_id);
  if (!duo) {
    return NextResponse.json({ error: "Duo not found." }, { status: 404 });
  }

  const now = new Date();
  ensureRolloverLocal(db, duo, now);

  const buddy = db.duo_members.find((m) => m.duo_id === duo.id && m.profile_id !== profileId);
  if (!buddy) {
    writeLocalDb(db);
    return NextResponse.json({ error: "Invite your buddy first." }, { status: 400 });
  }

  const localDate = getLogicalDate(now, duo.timezone);
  const alreadySent = db.cheers.some(
    (c) => c.duo_id === duo.id && c.from_profile_id === profileId && c.local_date === localDate
  );
  if (alreadySent) {
    writeLocalDb(db);
    return NextResponse.json(buildLocalState(db, profileId, "Cheer already sent today."));
  }

  db.cheers.push({
    id: makeId(),
    duo_id: duo.id,
    from_profile_id: profileId,
    to_profile_id: buddy.profile_id,
    message,
    local_date: localDate,
    created_at: now.toISOString(),
  });
  writeLocalDb(db);

  return NextResponse.json(buildLocalState(db, profileId, "Cheer sent to your buddy."));
}
