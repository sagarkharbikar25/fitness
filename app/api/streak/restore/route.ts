import { NextRequest, NextResponse } from "next/server";
import { ensureRolloverLocal } from "@/lib/rollover";
import { computeRestoreSplit } from "@/lib/split";
import { buildLocalState } from "@/lib/state";
import { makeId, readLocalDb, writeLocalDb } from "@/lib/store";
import { restoreStreakSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getLocalWeek, getLogicalDate, getPreviousDate } from "@/lib/time";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";
  const cover = Boolean(body.cover);

  if (isSupabaseConfigured()) {
    const res = await restoreStreakSb(profileId, cover);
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

  if (!duo.freeze_expires_at || now.getTime() >= new Date(duo.freeze_expires_at).getTime()) {
    writeLocalDb(db);
    return NextResponse.json({ error: "No active freeze to restore." }, { status: 400 });
  }

  const localDate = getLogicalDate(now, duo.timezone);
  const yesterday = getPreviousDate(localDate);
  const localWeek = getLocalWeek(localDate);

  const alreadyRestoredThisWeek = db.restores.some(
    (r) => r.duo_id === duo.id && r.local_week === localWeek
  );
  if (alreadyRestoredThisWeek) {
    writeLocalDb(db);
    return NextResponse.json({ error: "Next restore available next week." }, { status: 409 });
  }

  const memberIds = db.duo_members
    .filter((m) => m.duo_id === duo.id)
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
    .map((m) => m.profile_id);

  const splitResult = computeRestoreSplit({
    memberIds,
    missedIds: duo.freeze_missed_ids,
    restoresUsed: duo.restores_used,
    requesterId: profileId,
    cover,
  });

  if (cover && splitResult.mode !== "cover") {
    writeLocalDb(db);
    return NextResponse.json(
      { error: "Cover it is only available to the buddy when one member missed." },
      { status: 403 }
    );
  }

  if (duo.coins < splitResult.cost) {
    writeLocalDb(db);
    return NextResponse.json(
      { error: `Not enough coins: ${splitResult.cost.toLocaleString()} needed.` },
      { status: 400 }
    );
  }

  // Deduct cost and log one negative ledger row per member
  duo.coins -= splitResult.cost;
  const nowIso = now.toISOString();
  for (const [memberId, share] of Object.entries(splitResult.split)) {
    db.coin_ledger.push({
      id: makeId(),
      duo_id: duo.id,
      profile_id: memberId,
      amount: -share,
      reason: "restore",
      local_date: localDate,
      created_at: nowIso,
    });
  }

  db.restores.push({
    id: makeId(),
    duo_id: duo.id,
    restore_number: duo.restores_used + 1,
    total_cost: splitResult.cost,
    local_week: localWeek,
    covered_by_buddy: splitResult.mode === "cover",
    split: splitResult.split,
    created_at: nowIso,
  });

  duo.restores_used += 1;
  duo.freeze_started_at = null;
  duo.freeze_expires_at = null;
  duo.freeze_missed_ids = [];
  duo.last_active_date = yesterday;
  writeLocalDb(db);

  const notice =
    splitResult.mode === "cover"
      ? "Streak restored. Your duo has you covered."
      : "Streak restored. Every rep moves you forward.";
  return NextResponse.json(buildLocalState(db, profileId, notice));
}
