import {
  DEFAULT_TIMEZONE,
  DEMO_PROFILES,
  DUO_DAILY_COIN_CAP,
  EXP_NEARBY_BONUS,
  EXP_PER_MEMBER,
  FREEZE_HOURS,
  GPS_RADIUS_M,
  LOGIN_COINS,
  MAX_SESSION_MIN,
  MIN_SESSION_MIN,
  SESSION_COINS_PER_MEMBER,
  SESSION_WINDOW_MIN,
  TASK_COINS,
  TASK_MAX_PER_USER_PER_DAY,
} from "@/lib/constants";
import { distanceMeters } from "@/lib/geo";
import { getLevelInfo } from "@/lib/levels";
import { creditStreakForDay } from "@/lib/rollover";
import { computeRestoreSplit, getRestoreCost } from "@/lib/split";
import { generateInviteCode } from "@/lib/store";
import { getLocalWeek, getLogicalDate, getPreviousDate, getTodayCutoffIso, safeZone } from "@/lib/time";
import type { AppStateResponse, CheerRecord, CoinLedgerEntry, Duo, Profile, SessionRecord } from "@/lib/types";
import { getSupabaseAdmin } from "./server";

async function finalizeSessionSb(
  duo: Duo,
  session: SessionRecord,
  now: Date,
  forcedDurationSeconds?: number
): Promise<{ rewarded: boolean; status: "completed" | "too_short" }> {
  const sb = getSupabaseAdmin();
  const startMs = new Date(session.started_at).getTime();
  const durationSeconds =
    forcedDurationSeconds ?? Math.max(0, Math.floor((now.getTime() - startMs) / 1000));
  const status: "completed" | "too_short" =
    durationSeconds >= MIN_SESSION_MIN * 60 ? "completed" : "too_short";

  // Delete any leftover coordinates immediately
  await sb.from("session_locations").delete().eq("session_id", session.id);

  if (status !== "completed") {
    await sb
      .from("sessions")
      .update({
        status: "too_short",
        ended_at: now.toISOString(),
        duration_seconds: durationSeconds,
        rewarded: false,
      })
      .eq("id", session.id);
    return { rewarded: false, status };
  }

  const { data: existingRewarded } = await sb
    .from("sessions")
    .select("id")
    .eq("duo_id", duo.id)
    .eq("local_date", session.local_date)
    .eq("status", "completed")
    .eq("rewarded", true)
    .neq("id", session.id)
    .limit(1);

  if (existingRewarded && existingRewarded.length > 0) {
    await sb
      .from("sessions")
      .update({
        status: "completed",
        ended_at: now.toISOString(),
        duration_seconds: durationSeconds,
        rewarded: false,
      })
      .eq("id", session.id);
    return { rewarded: false, status };
  }

  await sb
    .from("sessions")
    .update({
      status: "completed",
      ended_at: now.toISOString(),
      duration_seconds: durationSeconds,
      rewarded: true,
    })
    .eq("id", session.id);

  const { data: memberRows } = await sb
    .from("duo_members")
    .select("profile_id")
    .eq("duo_id", duo.id);
  const memberIds = (memberRows ?? []).map((r) => r.profile_id as string);
  const count = Math.max(1, memberIds.length);
  const expGain =
    EXP_PER_MEMBER * count + (session.nearby_ok ? EXP_NEARBY_BONUS * count : 0);

  // Idempotent streak update (usually already credited on mutual start)
  creditStreakForDay(duo, session.local_date, now);

  await sb
    .from("duos")
    .update({
      exp: duo.exp + expGain,
      streak: duo.streak,
      best_streak: duo.best_streak,
      last_active_date: duo.last_active_date,
      freeze_started_at: duo.freeze_started_at,
      freeze_expires_at: duo.freeze_expires_at,
      freeze_missed_ids: duo.freeze_missed_ids,
    })
    .eq("id", duo.id);

  // Award session coins atomically via Postgres RPC
  for (const mid of memberIds) {
    await sb.rpc("award_coins", {
      p_duo_id: duo.id,
      p_profile_id: mid,
      p_amount: SESSION_COINS_PER_MEMBER,
      p_reason: "session",
      p_local_date: session.local_date,
    });
  }

  return { rewarded: true, status };
}

export async function ensureRolloverSb(duo: Duo, now: Date = new Date()): Promise<Duo> {
  const sb = getSupabaseAdmin();
  const today = getLogicalDate(now, duo.timezone);
  const yesterday = getPreviousDate(today);

  // 1. Expire waiting (>5 min) & auto-end active (>90 min) sessions
  const { data: openSessions } = await sb
    .from("sessions")
    .select("*")
    .eq("duo_id", duo.id)
    .in("status", ["waiting", "active"]);

  for (const s of (openSessions ?? []) as SessionRecord[]) {
    const ageMs = now.getTime() - new Date(s.started_at).getTime();
    if (s.status === "waiting" && ageMs >= SESSION_WINDOW_MIN * 60 * 1000) {
      await sb.from("session_locations").delete().eq("session_id", s.id);
      await sb
        .from("sessions")
        .update({ status: "expired", ended_at: now.toISOString() })
        .eq("id", s.id);
    } else if (s.status === "active" && ageMs >= MAX_SESSION_MIN * 60 * 1000) {
      await finalizeSessionSb(duo, s, now, MAX_SESSION_MIN * 60);
    }
  }

  let dirty = false;

  // 2. Freeze expiry
  if (duo.freeze_expires_at && now.getTime() >= new Date(duo.freeze_expires_at).getTime()) {
    duo.streak = 0;
    duo.freeze_started_at = null;
    duo.freeze_expires_at = null;
    duo.freeze_missed_ids = [];
    dirty = true;
  }

  // 3. Evaluate yesterday once (streak counts on mutual start)
  if (!duo.last_evaluated_date || duo.last_evaluated_date < yesterday) {
    let hadActiveYesterday = duo.last_active_date === yesterday;
    if (!hadActiveYesterday) {
      const { data: ySessions } = await sb
        .from("sessions")
        .select("id")
        .eq("duo_id", duo.id)
        .eq("local_date", yesterday)
        .in("status", ["active", "completed", "too_short"])
        .limit(1);
      hadActiveYesterday = Boolean(ySessions && ySessions.length > 0);
    }

    if (!hadActiveYesterday && duo.streak > 0 && !duo.freeze_expires_at) {
      const startIso = getTodayCutoffIso(today, duo.timezone);
      const startMs = new Date(startIso).getTime();
      const expiresIso = new Date(startMs + FREEZE_HOURS * 60 * 60 * 1000).toISOString();

      const { data: memberRows } = await sb
        .from("duo_members")
        .select("profile_id")
        .eq("duo_id", duo.id);
      const memberIds = (memberRows ?? []).map((r) => r.profile_id as string);

      const { data: ySessionsAll } = await sb
        .from("sessions")
        .select("id")
        .eq("duo_id", duo.id)
        .eq("local_date", yesterday)
        .in("status", ["active", "completed", "too_short"]);
      const sids = (ySessionsAll ?? []).map((r) => r.id as string);

      const showedSet = new Set<string>();
      if (sids.length > 0) {
        const { data: checkins } = await sb
          .from("session_checkins")
          .select("profile_id")
          .in("session_id", sids);
        for (const c of checkins ?? []) showedSet.add(c.profile_id as string);
      }

      duo.freeze_started_at = startIso;
      duo.freeze_expires_at = expiresIso;
      duo.freeze_missed_ids = memberIds.filter((id) => !showedSet.has(id));
    }

    duo.last_evaluated_date = yesterday;
    dirty = true;
  }

  if (dirty) {
    await sb
      .from("duos")
      .update({
        streak: duo.streak,
        freeze_started_at: duo.freeze_started_at,
        freeze_expires_at: duo.freeze_expires_at,
        freeze_missed_ids: duo.freeze_missed_ids,
        last_evaluated_date: duo.last_evaluated_date,
      })
      .eq("id", duo.id);
  }

  const { data: fresh } = await sb.from("duos").select("*").eq("id", duo.id).single();
  return (fresh as Duo) ?? duo;
}

export async function getDuoForProfileSb(profileId: string): Promise<Duo | null> {
  const sb = getSupabaseAdmin();
  const { data: membership } = await sb
    .from("duo_members")
    .select("duo_id")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (!membership?.duo_id) return null;
  const { data: duo } = await sb.from("duos").select("*").eq("id", membership.duo_id).maybeSingle();
  return (duo as Duo) ?? null;
}

export async function buildSupabaseState(
  profileId: string,
  notice?: string | null
): Promise<AppStateResponse> {
  const sb = getSupabaseAdmin();
  const { data: profileRows } = await sb.from("profiles").select("id,display_name").order("id");
  const profiles: Profile[] =
    profileRows && profileRows.length
      ? (profileRows as Profile[])
      : DEMO_PROFILES.map((p) => ({ id: p.id, display_name: p.display_name }));
  const profile = profiles.find((p) => p.id === profileId) ?? profiles[0];

  const rawDuo = await getDuoForProfileSb(profile.id);
  const now = new Date();
  const duo = rawDuo ? await ensureRolloverSb(rawDuo, now) : null;
  const tz = duo?.timezone ?? DEFAULT_TIMEZONE;
  const localDate = getLogicalDate(now, tz);
  const localWeek = getLocalWeek(localDate);

  if (!duo) {
    return {
      mode: "supabase",
      profile,
      profiles,
      duo: null,
      members: [],
      duoReady: false,
      localDate,
      localWeek,
      level: null,
      coinsEarnedToday: 0,
      dailyCoinCap: DUO_DAILY_COIN_CAP,
      loginClaimed: false,
      claimedTasks: [],
      tasksRemainingToday: TASK_MAX_PER_USER_PER_DAY,
      currentSession: null,
      lastSession: null,
      freeze: null,
      recentLedger: [],
      todayCheers: [],
      cheerSentToday: false,
      notice: notice ?? null,
    };
  }

  const [membersRes, ledgerTodayRes, recentLedgerRes, claimsRes, sessionsRes, restoresRes, cheersRes] =
    await Promise.all([
      sb
        .from("duo_members")
        .select("profile_id,joined_at")
        .eq("duo_id", duo.id)
        .order("joined_at"),
      sb
        .from("coin_ledger")
        .select("amount")
        .eq("duo_id", duo.id)
        .eq("local_date", localDate)
        .gt("amount", 0),
      sb
        .from("coin_ledger")
        .select("*")
        .eq("duo_id", duo.id)
        .order("created_at", { ascending: false })
        .limit(12),
      sb
        .from("daily_claims")
        .select("claim_type")
        .eq("duo_id", duo.id)
        .eq("profile_id", profile.id)
        .eq("local_date", localDate),
      sb
        .from("sessions")
        .select("*")
        .eq("duo_id", duo.id)
        .order("started_at", { ascending: false })
        .limit(5),
      sb
        .from("restores")
        .select("id")
        .eq("duo_id", duo.id)
        .eq("local_week", localWeek)
        .limit(1),
      sb
        .from("cheers")
        .select("*")
        .eq("duo_id", duo.id)
        .eq("local_date", localDate)
        .order("created_at", { ascending: false }),
    ]);

  const memberIds = (membersRes.data ?? []).map((m) => m.profile_id as string);
  const members = memberIds
    .map((id) => profiles.find((p) => p.id === id))
    .filter((p): p is Profile => Boolean(p));

  const coinsEarnedToday = (ledgerTodayRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.amount || 0),
    0
  );

  const claimTypes = (claimsRes.data ?? []).map((c) => c.claim_type as string);
  const loginClaimed = claimTypes.includes("login");
  const claimedTasks = claimTypes.filter((c) => c.startsWith("task:"));
  const tasksRemainingToday = Math.max(0, TASK_MAX_PER_USER_PER_DAY - claimedTasks.length);

  const sessions = (sessionsRes.data ?? []) as SessionRecord[];
  const open = sessions.find((s) => s.status === "waiting" || s.status === "active") ?? null;
  const last = sessions[0] ?? null;

  const sessionIds = Array.from(new Set([open?.id, last?.id].filter(Boolean) as string[]));
  const checkinMap = new Map<string, string[]>();
  if (sessionIds.length > 0) {
    const { data: checkins } = await sb
      .from("session_checkins")
      .select("session_id,profile_id")
      .in("session_id", sessionIds);
    for (const c of checkins ?? []) {
      const list = checkinMap.get(c.session_id as string) ?? [];
      list.push(c.profile_id as string);
      checkinMap.set(c.session_id as string, list);
    }
  }

  const withCheckins = (s: SessionRecord | null) =>
    s ? { ...s, checkins: checkinMap.get(s.id) ?? [] } : null;

  const freezeActive =
    Boolean(duo.freeze_expires_at) && now.getTime() < new Date(duo.freeze_expires_at!).getTime();
  const canRestoreThisWeek = !(restoresRes.data && restoresRes.data.length > 0);
  const splitInfo = computeRestoreSplit({
    memberIds,
    missedIds: duo.freeze_missed_ids ?? [],
    restoresUsed: duo.restores_used,
    requesterId: profile.id,
  });
  const coverAvailable =
    freezeActive &&
    memberIds.length === 2 &&
    (duo.freeze_missed_ids ?? []).length === 1 &&
    !(duo.freeze_missed_ids ?? []).includes(profile.id);

  const todayCheers = (cheersRes.data ?? []) as CheerRecord[];

  return {
    mode: "supabase",
    profile,
    profiles,
    duo,
    members,
    duoReady: members.length >= 2,
    localDate,
    localWeek,
    level: getLevelInfo(duo.exp),
    coinsEarnedToday,
    dailyCoinCap: DUO_DAILY_COIN_CAP,
    loginClaimed,
    claimedTasks,
    tasksRemainingToday,
    currentSession: withCheckins(open),
    lastSession: withCheckins(last),
    freeze: {
      active: freezeActive,
      startedAt: duo.freeze_started_at,
      expiresAt: duo.freeze_expires_at,
      missedIds: duo.freeze_missed_ids ?? [],
      restoreCost: getRestoreCost(duo.restores_used),
      canRestoreThisWeek,
      coverAvailable,
      split: splitInfo.split,
      splitMode: splitInfo.mode,
    },
    recentLedger: (recentLedgerRes.data ?? []) as CoinLedgerEntry[],
    todayCheers,
    cheerSentToday: todayCheers.some((c) => c.from_profile_id === profile.id),
    notice: notice ?? null,
  };
}

export async function resetDemoSb(): Promise<AppStateResponse> {
  const sb = getSupabaseAdmin();
  // Delete duos (cascades to members, sessions, checkins, locations, ledger, claims, restores, cheers)
  await sb.from("duos").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await sb.from("profiles").upsert(
    DEMO_PROFILES.map((p) => ({ id: p.id, display_name: p.display_name, avatar_emoji: "" })),
    { onConflict: "id" }
  );
  return buildSupabaseState(DEMO_PROFILES[0].id, "Demo reset. Fresh start.");
}

export async function createDuoSb(profileId: string, timezoneInput?: string): Promise<AppStateResponse | { error: string; status: number }> {
  const sb = getSupabaseAdmin();
  const { data: prof } = await sb.from("profiles").select("id").eq("id", profileId).maybeSingle();
  if (!prof) return { error: "Select a valid profile first.", status: 400 };

  const existing = await getDuoForProfileSb(profileId);
  if (existing) return buildSupabaseState(profileId, "Already in a duo.");

  const { data: allCodes } = await sb.from("duos").select("invite_code");
  const existingCodes = new Set((allCodes ?? []).map((r) => r.invite_code as string));
  const inviteCode = generateInviteCode(existingCodes);
  const timezone = safeZone(timezoneInput);

  const { data: created, error } = await sb
    .from("duos")
    .insert({ invite_code: inviteCode, timezone })
    .select("*")
    .single();
  if (error || !created) return { error: "Could not create duo.", status: 500 };

  await sb.from("duo_members").insert({ duo_id: created.id, profile_id: profileId });
  return buildSupabaseState(profileId, "Duo created. Share your code.");
}

export async function joinDuoSb(profileId: string, codeInput: string): Promise<AppStateResponse | { error: string; status: number }> {
  const sb = getSupabaseAdmin();
  const code = codeInput.trim().toUpperCase();
  if (!code) return { error: "Enter a 6-character invite code.", status: 400 };

  const existing = await getDuoForProfileSb(profileId);
  if (existing) return { error: "This profile is already in a duo.", status: 400 };

  const { data: duo } = await sb.from("duos").select("id").eq("invite_code", code).maybeSingle();
  if (!duo) return { error: "Invite code not found.", status: 404 };

  const { data: members } = await sb.from("duo_members").select("profile_id").eq("duo_id", duo.id);
  if ((members ?? []).length >= 2) return { error: "This duo already has 2 members.", status: 409 };

  const { error } = await sb.from("duo_members").insert({ duo_id: duo.id, profile_id: profileId });
  if (error) return { error: "Could not join duo.", status: 500 };

  return buildSupabaseState(profileId, "Joined duo. Your streak starts together.");
}

export async function tapSessionSb(
  profileId: string,
  lat: number | null,
  lng: number | null
): Promise<AppStateResponse | { error: string; status: number }> {
  const sb = getSupabaseAdmin();
  const rawDuo = await getDuoForProfileSb(profileId);
  if (!rawDuo) return { error: "Join a duo first.", status: 400 };
  const now = new Date();
  const duo = await ensureRolloverSb(rawDuo, now);

  const { data: memberRows } = await sb.from("duo_members").select("profile_id").eq("duo_id", duo.id);
  if ((memberRows ?? []).length < 2) return { error: "Wait for your buddy to join first.", status: 400 };

  const { data: openRows } = await sb
    .from("sessions")
    .select("*")
    .eq("duo_id", duo.id)
    .in("status", ["waiting", "active"])
    .order("started_at", { ascending: true })
    .limit(1);
  let openSession = (openRows?.[0] as SessionRecord) ?? null;

  if (!openSession) {
    const localDate = getLogicalDate(now, duo.timezone);
    const { data: created, error } = await sb
      .from("sessions")
      .insert({
        duo_id: duo.id,
        status: "waiting",
        local_date: localDate,
        rewarded: false,
        started_at: now.toISOString(),
        nearby_ok: null,
      })
      .select("*")
      .single();

    if (!error && created) {
      await sb.from("session_checkins").insert({ session_id: created.id, profile_id: profileId });
      if (lat !== null && lng !== null) {
        await sb.from("session_locations").insert({ session_id: created.id, profile_id: profileId, lat, lng });
      }
      return buildSupabaseState(profileId, "Waiting for your buddy to join within 5 minutes.");
    }

    // Race condition guard (FIFO): unique index one_open_session (code 23505) means the
    // other member won first. Re-fetch the winning open session and join it seamlessly.
    if (error?.code === "23505") {
      const { data: winnerRows } = await sb
        .from("sessions")
        .select("*")
        .eq("duo_id", duo.id)
        .in("status", ["waiting", "active"])
        .order("started_at", { ascending: true })
        .limit(1);
      openSession = (winnerRows?.[0] as SessionRecord) ?? null;
      if (!openSession) {
        return { error: "Could not start session. Try again.", status: 409 };
      }
    } else {
      return { error: "Could not start session.", status: 500 };
    }
  }

  // Double-check the winning waiting request has not expired (> 5 min)
  if (
    openSession.status === "waiting" &&
    now.getTime() - new Date(openSession.started_at).getTime() >= SESSION_WINDOW_MIN * 60 * 1000
  ) {
    await sb.from("session_locations").delete().eq("session_id", openSession.id);
    await sb
      .from("sessions")
      .update({ status: "expired", ended_at: now.toISOString() })
      .eq("id", openSession.id);
    return buildSupabaseState(profileId, "Previous request expired. Tap Start session again.");
  }

  if (openSession.status === "active") {
    return buildSupabaseState(profileId, "Session is already active.");
  }

  const { data: myCheckin } = await sb
    .from("session_checkins")
    .select("profile_id")
    .eq("session_id", openSession.id)
    .eq("profile_id", profileId)
    .maybeSingle();
  if (myCheckin) return buildSupabaseState(profileId, "Waiting for your buddy to tap Join.");

  // Second member joins: compute distance, then delete all temporary locations immediately
  const { data: firstLoc } = await sb
    .from("session_locations")
    .select("lat,lng")
    .eq("session_id", openSession.id)
    .neq("profile_id", profileId)
    .maybeSingle();

  let nearbyOk: boolean | null = null;
  if (firstLoc && lat !== null && lng !== null) {
    nearbyOk = distanceMeters(firstLoc.lat as number, firstLoc.lng as number, lat, lng) <= GPS_RADIUS_M;
  }
  await sb.from("session_locations").delete().eq("session_id", openSession.id);

  const { data: activatedRows } = await sb
    .from("sessions")
    .update({ status: "active", started_at: now.toISOString(), nearby_ok: nearbyOk })
    .eq("id", openSession.id)
    .eq("status", "waiting")
    .select("id");
  if (!activatedRows || activatedRows.length === 0) {
    return buildSupabaseState(profileId, "Session already updated.");
  }
  await sb.from("session_checkins").insert({ session_id: openSession.id, profile_id: profileId });

  // Count streak immediately on mutual session start
  const streakUpdated = creditStreakForDay(duo, openSession.local_date, now);
  if (streakUpdated) {
    await sb
      .from("duos")
      .update({
        streak: duo.streak,
        best_streak: duo.best_streak,
        last_active_date: duo.last_active_date,
        freeze_started_at: duo.freeze_started_at,
        freeze_expires_at: duo.freeze_expires_at,
        freeze_missed_ids: duo.freeze_missed_ids,
      })
      .eq("id", duo.id);
  }

  const msg = nearbyOk
    ? streakUpdated
      ? "Session started. Streak +1 and nearby bonus verified."
      : "Session started. Nearby bonus verified."
    : streakUpdated
      ? "Session started. Streak +1. Every rep counts."
      : "Session started. Every rep counts.";
  return buildSupabaseState(profileId, msg);
}

export async function endSessionSb(profileId: string): Promise<AppStateResponse | { error: string; status: number }> {
  const sb = getSupabaseAdmin();
  const rawDuo = await getDuoForProfileSb(profileId);
  if (!rawDuo) return { error: "Join a duo first.", status: 400 };
  const now = new Date();
  const duo = await ensureRolloverSb(rawDuo, now);

  const { data: openRows } = await sb
    .from("sessions")
    .select("*")
    .eq("duo_id", duo.id)
    .in("status", ["waiting", "active"])
    .limit(1);
  const openSession = (openRows?.[0] as SessionRecord) ?? null;
  if (!openSession) return buildSupabaseState(profileId, "No active session right now.");

  if (openSession.status === "waiting") {
    await sb.from("session_locations").delete().eq("session_id", openSession.id);
    await sb
      .from("sessions")
      .update({ status: "expired", ended_at: now.toISOString() })
      .eq("id", openSession.id);
    return buildSupabaseState(profileId, "No worries. Start again whenever you're ready.");
  }

  const result = await finalizeSessionSb(duo, openSession, now);
  const notice =
    result.status === "too_short"
      ? "Short session, no rewards this time. Try again anytime."
      : result.rewarded
        ? "Session complete. EXP and coins updated."
        : "Session logged. Daily reward was already earned today.";
  return buildSupabaseState(profileId, notice);
}

export async function claimLoginSb(profileId: string): Promise<AppStateResponse> {
  const sb = getSupabaseAdmin();
  const rawDuo = await getDuoForProfileSb(profileId);
  if (!rawDuo) return buildSupabaseState(profileId);
  const now = new Date();
  const duo = await ensureRolloverSb(rawDuo, now);

  const { data: memberRows } = await sb.from("duo_members").select("profile_id").eq("duo_id", duo.id);
  if ((memberRows ?? []).length < 2) return buildSupabaseState(profileId);

  const localDate = getLogicalDate(now, duo.timezone);
  const { error: claimErr } = await sb.from("daily_claims").insert({
    duo_id: duo.id,
    profile_id: profileId,
    claim_type: "login",
    local_date: localDate,
  });
  if (claimErr) return buildSupabaseState(profileId);

  const { data: granted } = await sb.rpc("award_coins", {
    p_duo_id: duo.id,
    p_profile_id: profileId,
    p_amount: LOGIN_COINS,
    p_reason: "login",
    p_local_date: localDate,
  });
  const amount = Number(granted ?? 0);
  const notice =
    amount > 0 ? `Daily check-in claimed: +${amount} coins.` : "Daily limit reached. Come back tomorrow.";
  return buildSupabaseState(profileId, notice);
}

export async function claimTaskSb(
  profileId: string,
  taskId: string
): Promise<AppStateResponse | { error: string; status: number }> {
  const sb = getSupabaseAdmin();
  const rawDuo = await getDuoForProfileSb(profileId);
  if (!rawDuo) return { error: "Join a duo first.", status: 400 };
  const now = new Date();
  const duo = await ensureRolloverSb(rawDuo, now);

  const { data: memberRows } = await sb.from("duo_members").select("profile_id").eq("duo_id", duo.id);
  if ((memberRows ?? []).length < 2) return { error: "Duo needs both members first.", status: 400 };

  const localDate = getLogicalDate(now, duo.timezone);
  const { data: existingTasks } = await sb
    .from("daily_claims")
    .select("claim_type")
    .eq("duo_id", duo.id)
    .eq("profile_id", profileId)
    .eq("local_date", localDate)
    .like("claim_type", "task:%");

  const list = (existingTasks ?? []).map((r) => r.claim_type as string);
  if (list.includes(taskId)) return buildSupabaseState(profileId, "Already claimed today.");
  if (list.length >= TASK_MAX_PER_USER_PER_DAY) {
    return { error: "Daily task limit reached (3 per day).", status: 409 };
  }

  const { error: claimErr } = await sb.from("daily_claims").insert({
    duo_id: duo.id,
    profile_id: profileId,
    claim_type: taskId,
    local_date: localDate,
  });
  if (claimErr) return buildSupabaseState(profileId, "Already claimed today.");

  const { data: granted } = await sb.rpc("award_coins", {
    p_duo_id: duo.id,
    p_profile_id: profileId,
    p_amount: TASK_COINS,
    p_reason: "task",
    p_local_date: localDate,
  });
  const amount = Number(granted ?? 0);
  const notice =
    amount > 0 ? `Small step logged: +${amount} coins.` : "Daily limit reached. Come back tomorrow.";
  return buildSupabaseState(profileId, notice);
}

export async function restoreStreakSb(
  profileId: string,
  cover: boolean
): Promise<AppStateResponse | { error: string; status: number }> {
  const sb = getSupabaseAdmin();
  const rawDuo = await getDuoForProfileSb(profileId);
  if (!rawDuo) return { error: "Join a duo first.", status: 400 };
  const now = new Date();
  const duo = await ensureRolloverSb(rawDuo, now);

  const localDate = getLogicalDate(now, duo.timezone);
  const yesterday = getPreviousDate(localDate);
  const localWeek = getLocalWeek(localDate);

  const { data, error } = await sb.rpc("restore_streak", {
    p_duo_id: duo.id,
    p_profile_id: profileId,
    p_cover: cover,
    p_local_date: localDate,
    p_yesterday: yesterday,
    p_local_week: localWeek,
  });
  if (error) return { error: "Could not restore streak.", status: 500 };
  const res = data as { ok: boolean; error?: string; coveredByBuddy?: boolean };
  if (!res.ok) return { error: res.error || "Could not restore streak.", status: 400 };

  const notice = res.coveredByBuddy
    ? "Streak restored. Your duo has you covered."
    : "Streak restored. Every rep moves you forward.";
  return buildSupabaseState(profileId, notice);
}

export async function sendCheerSb(
  profileId: string,
  message: string
): Promise<AppStateResponse | { error: string; status: number }> {
  const sb = getSupabaseAdmin();
  const rawDuo = await getDuoForProfileSb(profileId);
  if (!rawDuo) return { error: "Join a duo first.", status: 400 };
  const now = new Date();
  const duo = await ensureRolloverSb(rawDuo, now);

  const { data: buddy } = await sb
    .from("duo_members")
    .select("profile_id")
    .eq("duo_id", duo.id)
    .neq("profile_id", profileId)
    .maybeSingle();
  if (!buddy) return { error: "Invite your buddy first.", status: 400 };

  const localDate = getLogicalDate(now, duo.timezone);
  const { error } = await sb.from("cheers").insert({
    duo_id: duo.id,
    from_profile_id: profileId,
    to_profile_id: buddy.profile_id,
    message,
    local_date: localDate,
  });
  if (error) return buildSupabaseState(profileId, "Cheer already sent today.");
  return buildSupabaseState(profileId, "Cheer sent to your buddy.");
}
