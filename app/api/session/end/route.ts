import { NextRequest, NextResponse } from "next/server";
import { ensureRolloverLocal, finalizeSessionLocal } from "@/lib/rollover";
import { buildLocalState } from "@/lib/state";
import { readLocalDb, writeLocalDb } from "@/lib/store";
import { endSessionSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";

  if (isSupabaseConfigured()) {
    const res = await endSessionSb(profileId);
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

  const openSession = db.sessions.find(
    (s) => s.duo_id === duo.id && (s.status === "waiting" || s.status === "active")
  );
  if (!openSession) {
    writeLocalDb(db);
    return NextResponse.json(buildLocalState(db, profileId, "No active session right now."));
  }

  if (openSession.status === "waiting") {
    openSession.status = "expired";
    openSession.ended_at = now.toISOString();
    db.session_locations = db.session_locations.filter((l) => l.session_id !== openSession.id);
    writeLocalDb(db);
    return NextResponse.json(
      buildLocalState(db, profileId, "No worries. Start again whenever you're ready.")
    );
  }

  const result = finalizeSessionLocal(db, duo, openSession, now);
  writeLocalDb(db);

  const notice =
    result.status === "too_short"
      ? "Short session, no rewards this time. Try again anytime."
      : result.rewarded
        ? "Session complete. EXP, coins, and streak updated."
        : "Session logged. Daily reward was already earned today.";

  return NextResponse.json(buildLocalState(db, profileId, notice));
}
