import {
  EXP_NEARBY_BONUS,
  EXP_PER_MEMBER,
  FREEZE_HOURS,
  MAX_SESSION_MIN,
  MIN_SESSION_MIN,
  SESSION_COINS_PER_MEMBER,
  SESSION_WINDOW_MIN,
} from "./constants";
import { awardCoinsLocal } from "./store";
import { getLogicalDate, getPreviousDate, getTodayCutoffIso } from "./time";
import type { Duo, LocalDb, SessionRecord } from "./types";

/**
 * Idempotent streak update: increments at most once per duo per logical day.
 * Called on mutual session start (both tapped) and safe to call again on end.
 */
export function creditStreakForDay(duo: Duo, localDate: string, now: Date): boolean {
  if (duo.last_active_date === localDate) {
    return false;
  }

  const yesterday = getPreviousDate(localDate);
  const freezeActive =
    Boolean(duo.freeze_expires_at) && now.getTime() < new Date(duo.freeze_expires_at!).getTime();

  if (freezeActive) {
    duo.freeze_started_at = null;
    duo.freeze_expires_at = null;
    duo.freeze_missed_ids = [];
    duo.streak += 1;
  } else if (duo.last_active_date === yesterday) {
    duo.streak += 1;
  } else {
    duo.streak = 1;
  }

  duo.last_active_date = localDate;
  if (duo.streak > duo.best_streak) {
    duo.best_streak = duo.streak;
  }
  return true;
}

/**
 * Pure helper to finalize an ended session (used by manual End and 90-min auto-end).
 * Updates duo exp, coins, streak (idempotent), freeze, and deletes leftover coordinates.
 */
export function finalizeSessionLocal(
  db: LocalDb,
  duo: Duo,
  session: SessionRecord,
  now: Date,
  forcedDurationSeconds?: number
): { rewarded: boolean; status: "completed" | "too_short" } {
  const startMs = new Date(session.started_at).getTime();
  const durationSeconds =
    forcedDurationSeconds ?? Math.max(0, Math.floor((now.getTime() - startMs) / 1000));
  const status: "completed" | "too_short" =
    durationSeconds >= MIN_SESSION_MIN * 60 ? "completed" : "too_short";

  session.status = status;
  session.ended_at = now.toISOString();
  session.duration_seconds = durationSeconds;
  // Clean up any leftover GPS coordinates
  db.session_locations = db.session_locations.filter((loc) => loc.session_id !== session.id);

  if (status !== "completed") {
    session.rewarded = false;
    return { rewarded: false, status };
  }

  const alreadyRewardedToday = db.sessions.some(
    (s) =>
      s.duo_id === duo.id &&
      s.id !== session.id &&
      s.local_date === session.local_date &&
      s.status === "completed" &&
      s.rewarded
  );

  if (alreadyRewardedToday) {
    session.rewarded = false;
    return { rewarded: false, status };
  }

  session.rewarded = true;
  const members = db.duo_members.filter((m) => m.duo_id === duo.id).map((m) => m.profile_id);
  const memberCount = Math.max(1, members.length);

  // EXP (shared, never goes down)
  const expGain =
    EXP_PER_MEMBER * memberCount + (session.nearby_ok ? EXP_NEARBY_BONUS * memberCount : 0);
  duo.exp += expGain;

  // Coins per member (through daily cap)
  for (const memberId of members) {
    awardCoinsLocal(db, duo.id, memberId, SESSION_COINS_PER_MEMBER, "session", session.local_date);
  }

  // Streak update (idempotent; usually already credited on mutual start)
  creditStreakForDay(duo, session.local_date, now);

  return { rewarded: true, status };
}

/**
 * Lazy rollover run on every API call (section 7.8 + 7.7 patch).
 * - Expires waiting sessions older than 5 min.
 * - Auto-ends active sessions older than 90 min.
 * - Expires freeze if now >= freeze_expires_at (resets streak, preserves best_streak).
 * - Starts 24h freeze anchored to today's 03:00 cutoff if yesterday had no rewarded session.
 */
export function ensureRolloverLocal(db: LocalDb, duo: Duo, now: Date = new Date()): void {
  const today = getLogicalDate(now, duo.timezone);
  const yesterday = getPreviousDate(today);

  // 1. Waiting session expiry (> 5 min)
  for (const s of db.sessions) {
    if (s.duo_id !== duo.id) continue;
    const ageMs = now.getTime() - new Date(s.started_at).getTime();
    if (s.status === "waiting" && ageMs >= SESSION_WINDOW_MIN * 60 * 1000) {
      s.status = "expired";
      s.ended_at = now.toISOString();
      db.session_locations = db.session_locations.filter((loc) => loc.session_id !== s.id);
    } else if (s.status === "active" && ageMs >= MAX_SESSION_MIN * 60 * 1000) {
      finalizeSessionLocal(db, duo, s, now, MAX_SESSION_MIN * 60);
    }
  }

  // 2. Freeze expiry
  if (duo.freeze_expires_at && now.getTime() >= new Date(duo.freeze_expires_at).getTime()) {
    duo.streak = 0;
    duo.freeze_started_at = null;
    duo.freeze_expires_at = null;
    duo.freeze_missed_ids = [];
  }

  // 3. Evaluate yesterday once (anchored to today's 03:00 cutoff per section 7.7 patch)
  if (!duo.last_evaluated_date || duo.last_evaluated_date < yesterday) {
    const hadActiveYesterday =
      duo.last_active_date === yesterday ||
      db.sessions.some(
        (s) =>
          s.duo_id === duo.id &&
          s.local_date === yesterday &&
          (s.status === "active" || s.status === "completed" || s.status === "too_short")
      );

    if (!hadActiveYesterday && duo.streak > 0 && !duo.freeze_expires_at) {
      const startIso = getTodayCutoffIso(today, duo.timezone);
      const startMs = new Date(startIso).getTime();
      const expiresIso = new Date(startMs + FREEZE_HOURS * 60 * 60 * 1000).toISOString();

      const memberIds = db.duo_members.filter((m) => m.duo_id === duo.id).map((m) => m.profile_id);
      const showedSessionIds = new Set(
        db.sessions
          .filter(
            (s) =>
              s.duo_id === duo.id &&
              s.local_date === yesterday &&
              (s.status === "active" || s.status === "completed" || s.status === "too_short")
          )
          .map((s) => s.id)
      );
      const showedMembers = new Set(
        db.session_checkins
          .filter((c) => showedSessionIds.has(c.session_id))
          .map((c) => c.profile_id)
      );

      duo.freeze_started_at = startIso;
      duo.freeze_expires_at = expiresIso;
      duo.freeze_missed_ids = memberIds.filter((id) => !showedMembers.has(id));
    }

    duo.last_evaluated_date = yesterday;
  }
}
