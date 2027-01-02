import { NextRequest, NextResponse } from "next/server";
import { LOGIN_COINS } from "@/lib/constants";
import { ensureRolloverLocal } from "@/lib/rollover";
import { buildLocalState } from "@/lib/state";
import { awardCoinsLocal, readLocalDb, writeLocalDb } from "@/lib/store";
import { claimLoginSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getLogicalDate } from "@/lib/time";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";

  if (isSupabaseConfigured()) {
    return NextResponse.json(await claimLoginSb(profileId));
  }

  const db = readLocalDb();
  const membership = db.duo_members.find((m) => m.profile_id === profileId);
  if (!membership) {
    return NextResponse.json(buildLocalState(db, profileId));
  }
  const duo = db.duos.find((d) => d.id === membership.duo_id);
  if (!duo) {
    return NextResponse.json(buildLocalState(db, profileId));
  }

  const now = new Date();
  ensureRolloverLocal(db, duo, now);

  const memberCount = db.duo_members.filter((m) => m.duo_id === duo.id).length;
  if (memberCount < 2) {
    writeLocalDb(db);
    return NextResponse.json(buildLocalState(db, profileId));
  }

  const localDate = getLogicalDate(now, duo.timezone);
  const alreadyClaimed = db.daily_claims.some(
    (c) =>
      c.duo_id === duo.id &&
      c.profile_id === profileId &&
      c.claim_type === "login" &&
      c.local_date === localDate
  );

  if (alreadyClaimed) {
    writeLocalDb(db);
    return NextResponse.json(buildLocalState(db, profileId));
  }

  db.daily_claims.push({
    duo_id: duo.id,
    profile_id: profileId,
    claim_type: "login",
    local_date: localDate,
  });
  const granted = awardCoinsLocal(db, duo.id, profileId, LOGIN_COINS, "login", localDate);
  writeLocalDb(db);

  const notice =
    granted > 0
      ? `Daily check-in claimed: +${granted} coins.`
      : "Daily limit reached. Come back tomorrow.";
  return NextResponse.json(buildLocalState(db, profileId, notice));
}
