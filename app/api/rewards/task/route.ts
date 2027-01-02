import { NextRequest, NextResponse } from "next/server";
import { EXTRA_TASKS, TASK_COINS, TASK_MAX_PER_USER_PER_DAY } from "@/lib/constants";
import { ensureRolloverLocal } from "@/lib/rollover";
import { buildLocalState } from "@/lib/state";
import { awardCoinsLocal, readLocalDb, writeLocalDb } from "@/lib/store";
import { claimTaskSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getLogicalDate } from "@/lib/time";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";
  const taskId = typeof body.taskId === "string" ? body.taskId : "";

  if (!EXTRA_TASKS.some((t) => t.id === taskId)) {
    return NextResponse.json({ error: "Unknown task." }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const res = await claimTaskSb(profileId, taskId);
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

  const memberCount = db.duo_members.filter((m) => m.duo_id === duo.id).length;
  if (memberCount < 2) {
    writeLocalDb(db);
    return NextResponse.json({ error: "Duo needs both members first." }, { status: 400 });
  }

  const localDate = getLogicalDate(now, duo.timezone);
  const todayTasks = db.daily_claims.filter(
    (c) =>
      c.duo_id === duo.id &&
      c.profile_id === profileId &&
      c.local_date === localDate &&
      c.claim_type.startsWith("task:")
  );

  if (todayTasks.some((c) => c.claim_type === taskId)) {
    writeLocalDb(db);
    return NextResponse.json(buildLocalState(db, profileId, "Already claimed today."));
  }
  if (todayTasks.length >= TASK_MAX_PER_USER_PER_DAY) {
    writeLocalDb(db);
    return NextResponse.json(
      { error: "Daily task limit reached (3 per day)." },
      { status: 409 }
    );
  }

  db.daily_claims.push({
    duo_id: duo.id,
    profile_id: profileId,
    claim_type: taskId,
    local_date: localDate,
  });
  const granted = awardCoinsLocal(db, duo.id, profileId, TASK_COINS, "task", localDate);
  writeLocalDb(db);

  const notice =
    granted > 0
      ? `Small step logged: +${granted} coins.`
      : "Daily limit reached. Come back tomorrow.";
  return NextResponse.json(buildLocalState(db, profileId, notice));
}
