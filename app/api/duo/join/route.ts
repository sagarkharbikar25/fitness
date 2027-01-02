import { NextRequest, NextResponse } from "next/server";
import { buildLocalState } from "@/lib/state";
import { readLocalDb, writeLocalDb } from "@/lib/store";
import { joinDuoSb } from "@/lib/supabase/ops";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const profileId = typeof body.profileId === "string" ? body.profileId : "";
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";

  if (isSupabaseConfigured()) {
    const res = await joinDuoSb(profileId, code);
    if ("error" in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  }

  const db = readLocalDb();
  if (!db.profiles.some((p) => p.id === profileId)) {
    return NextResponse.json({ error: "Select a valid profile first." }, { status: 400 });
  }
  if (!code) {
    return NextResponse.json({ error: "Enter a 6-character invite code." }, { status: 400 });
  }
  if (db.duo_members.some((m) => m.profile_id === profileId)) {
    return NextResponse.json({ error: "This profile is already in a duo." }, { status: 400 });
  }

  const duo = db.duos.find((d) => d.invite_code === code);
  if (!duo) {
    return NextResponse.json({ error: "Invite code not found." }, { status: 404 });
  }

  const currentMembers = db.duo_members.filter((m) => m.duo_id === duo.id);
  if (currentMembers.length >= 2) {
    return NextResponse.json({ error: "This duo already has 2 members." }, { status: 409 });
  }

  db.duo_members.push({
    duo_id: duo.id,
    profile_id: profileId,
    joined_at: new Date().toISOString(),
  });
  writeLocalDb(db);

  return NextResponse.json(
    buildLocalState(db, profileId, "Joined duo. Your streak starts together.")
  );
}
