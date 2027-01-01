import {
  DEFAULT_TIMEZONE,
  DEMO_PROFILES,
  DUO_DAILY_COIN_CAP,
  TASK_MAX_PER_USER_PER_DAY,
} from "./constants";
import { getLevelInfo } from "./levels";
import { ensureRolloverLocal } from "./rollover";
import { computeRestoreSplit, getRestoreCost } from "./split";
import { readLocalDb, writeLocalDb } from "./store";
import { getLocalWeek, getLogicalDate } from "./time";
import type { AppStateResponse, LocalDb } from "./types";

export function buildLocalState(
  db: LocalDb,
  profileId: string,
  notice?: string | null
): AppStateResponse {
  const profiles = db.profiles.length
    ? db.profiles
    : DEMO_PROFILES.map((p) => ({ id: p.id, display_name: p.display_name }));
  const profile = profiles.find((p) => p.id === profileId) ?? profiles[0];

  const membership = db.duo_members.find((m) => m.profile_id === profile.id);
  const duo = membership ? db.duos.find((d) => d.id === membership.duo_id) ?? null : null;

  const now = new Date();
  let tz = DEFAULT_TIMEZONE;
  if (duo) {
    tz = duo.timezone;
    ensureRolloverLocal(db, duo, now);
    writeLocalDb(db);
  }

  const localDate = getLogicalDate(now, tz);
  const localWeek = getLocalWeek(localDate);

  if (!duo) {
    return {
      mode: "local",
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

  const memberIds = db.duo_members
    .filter((m) => m.duo_id === duo.id)
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
    .map((m) => m.profile_id);
  const members = memberIds
    .map((id) => profiles.find((p) => p.id === id))
    .filter((p): p is { id: string; display_name: string } => Boolean(p));

  const coinsEarnedToday = db.coin_ledger
    .filter((l) => l.duo_id === duo.id && l.local_date === localDate && l.amount > 0)
    .reduce((sum, l) => sum + l.amount, 0);

  const userClaims = db.daily_claims
    .filter((c) => c.duo_id === duo.id && c.profile_id === profile.id && c.local_date === localDate)
    .map((c) => c.claim_type);
  const loginClaimed = userClaims.includes("login");
  const claimedTasks = userClaims.filter((c) => c.startsWith("task:"));
  const tasksRemainingToday = Math.max(0, TASK_MAX_PER_USER_PER_DAY - claimedTasks.length);

  const duoSessions = db.sessions
    .filter((s) => s.duo_id === duo.id)
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  const open = duoSessions.find((s) => s.status === "waiting" || s.status === "active") ?? null;
  const last = duoSessions[0] ?? null;
  const withCheckins = (s: typeof open) =>
    s
      ? {
          ...s,
          checkins: db.session_checkins
            .filter((c) => c.session_id === s.id)
            .map((c) => c.profile_id),
        }
      : null;

  const freezeActive =
    Boolean(duo.freeze_expires_at) && now.getTime() < new Date(duo.freeze_expires_at!).getTime();
  const canRestoreThisWeek = !db.restores.some(
    (r) => r.duo_id === duo.id && r.local_week === localWeek
  );
  const splitInfo = computeRestoreSplit({
    memberIds,
    missedIds: duo.freeze_missed_ids,
    restoresUsed: duo.restores_used,
    requesterId: profile.id,
  });
  const coverAvailable =
    freezeActive &&
    memberIds.length === 2 &&
    duo.freeze_missed_ids.length === 1 &&
    !duo.freeze_missed_ids.includes(profile.id);

  const recentLedger = db.coin_ledger
    .filter((l) => l.duo_id === duo.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 12);

  const todayCheers = db.cheers
    .filter((c) => c.duo_id === duo.id && c.local_date === localDate)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const cheerSentToday = todayCheers.some((c) => c.from_profile_id === profile.id);

  return {
    mode: "local",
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
      missedIds: duo.freeze_missed_ids,
      restoreCost: getRestoreCost(duo.restores_used),
      canRestoreThisWeek,
      coverAvailable,
      split: splitInfo.split,
      splitMode: splitInfo.mode,
    },
    recentLedger,
    todayCheers,
    cheerSentToday,
    notice: notice ?? null,
  };
}

export function loadLocalState(profileId: string, notice?: string | null): AppStateResponse {
  const db = readLocalDb();
  return buildLocalState(db, profileId, notice);
}
