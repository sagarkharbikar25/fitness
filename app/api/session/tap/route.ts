import { NextRequest, NextResponse } from "next/server";
import { GPS_RADIUS_M } from "@/lib/constants";
import { distanceMeters } from "@/lib/geo";
import { creditStreakForDay, ensureRolloverLocal } from "@/lib/rollover";
import { buildLocalState } from "@/lib/state";
import { makeId, readLocalDb, writeLocalDb } from "@/lib/store";
import { tapSessionSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getLogicalDate } from "@/lib/time";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";
  const lat = typeof body.lat === "number" && Number.isFinite(body.lat) ? body.lat : null;
  const lng = typeof body.lng === "number" && Number.isFinite(body.lng) ? body.lng : null;

  if (isSupabaseConfigured()) {
    const res = await tapSessionSb(profileId, lat, lng);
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
    return NextResponse.json({ error: "Wait for your buddy to join first." }, { status: 400 });
  }

  const openSession = db.sessions.find(
    (s) => s.duo_id === duo.id && (s.status === "waiting" || s.status === "active")
  );

  // Start a new waiting session
  if (!openSession) {
    const localDate = getLogicalDate(now, duo.timezone);
    const sessionId = makeId();
    db.sessions.push({
      id: sessionId,
      duo_id: duo.id,
      status: "waiting",
      local_date: localDate,
      rewarded: false,
      started_at: now.toISOString(),
      ended_at: null,
      duration_seconds: null,
      nearby_ok: null,
    });
    db.session_checkins.push({
      session_id: sessionId,
      profile_id: profileId,
      tapped_at: now.toISOString(),
    });
    if (lat !== null && lng !== null) {
      db.session_locations.push({ session_id: sessionId, profile_id: profileId, lat, lng });
    }
    writeLocalDb(db);
    return NextResponse.json(
      buildLocalState(db, profileId, "Waiting for your buddy to join within 5 minutes.")
    );
  }

  if (openSession.status === "active") {
    writeLocalDb(db);
    return NextResponse.json(buildLocalState(db, profileId, "Session is already active."));
  }

  // Already checked in by this member
  const alreadyChecked = db.session_checkins.some(
    (c) => c.session_id === openSession.id && c.profile_id === profileId
  );
  if (alreadyChecked) {
    writeLocalDb(db);
    return NextResponse.json(
      buildLocalState(db, profileId, "Waiting for your buddy to tap Join.")
    );
  }

  // Second member joins: compute distance, set nearby_ok, delete all temp locations
  const firstLoc = db.session_locations.find(
    (l) => l.session_id === openSession.id && l.profile_id !== profileId
  );
  if (firstLoc && lat !== null && lng !== null) {
    const dist = distanceMeters(firstLoc.lat, firstLoc.lng, lat, lng);
    openSession.nearby_ok = dist <= GPS_RADIUS_M;
  } else {
    openSession.nearby_ok = null;
  }
  db.session_locations = db.session_locations.filter((l) => l.session_id !== openSession.id);

  openSession.status = "active";
  openSession.started_at = now.toISOString();
  db.session_checkins.push({
    session_id: openSession.id,
    profile_id: profileId,
    tapped_at: now.toISOString(),
  });
  // Count streak immediately when both members check in (no need to wait for End)
  const streakUpdated = creditStreakForDay(duo, openSession.local_date, now);
  writeLocalDb(db);

  const msg = openSession.nearby_ok
    ? streakUpdated
      ? "Session started. Streak +1 and nearby bonus verified."
      : "Session started. Nearby bonus verified."
    : streakUpdated
      ? "Session started. Streak +1. Every rep counts."
      : "Session started. Every rep counts.";
  return NextResponse.json(buildLocalState(db, profileId, msg));
}
