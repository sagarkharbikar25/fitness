export interface Profile {
  id: string;
  display_name: string;
}

export interface Duo {
  id: string;
  invite_code: string;
  timezone: string;
  exp: number;
  coins: number;
  streak: number;
  best_streak: number;
  last_active_date: string | null;
  last_evaluated_date: string | null;
  freeze_started_at: string | null;
  freeze_expires_at: string | null;
  freeze_missed_ids: string[];
  restores_used: number;
  created_at: string;
}

export interface DuoMember {
  duo_id: string;
  profile_id: string;
  joined_at: string;
}

export type SessionStatus = "waiting" | "active" | "completed" | "too_short" | "expired";

export interface SessionRecord {
  id: string;
  duo_id: string;
  status: SessionStatus;
  local_date: string;
  rewarded: boolean;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  nearby_ok: boolean | null;
}

export interface SessionCheckin {
  session_id: string;
  profile_id: string;
  tapped_at: string;
}

export interface SessionLocation {
  session_id: string;
  profile_id: string;
  lat: number;
  lng: number;
}

export interface CoinLedgerEntry {
  id: string;
  duo_id: string;
  profile_id: string | null;
  amount: number;
  reason: "login" | "session" | "task" | "restore";
  local_date: string;
  created_at: string;
}

export interface DailyClaim {
  duo_id: string;
  profile_id: string;
  claim_type: string;
  local_date: string;
}

export interface RestoreRecord {
  id: string;
  duo_id: string;
  restore_number: number;
  total_cost: number;
  local_week: string;
  covered_by_buddy: boolean;
  split: Record<string, number>;
  created_at: string;
}

export interface CheerRecord {
  id: string;
  duo_id: string;
  from_profile_id: string;
  to_profile_id: string;
  message: string;
  local_date: string;
  created_at: string;
}

export interface LocalDb {
  profiles: Profile[];
  duos: Duo[];
  duo_members: DuoMember[];
  sessions: SessionRecord[];
  session_checkins: SessionCheckin[];
  session_locations: SessionLocation[];
  coin_ledger: CoinLedgerEntry[];
  daily_claims: DailyClaim[];
  restores: RestoreRecord[];
  cheers: CheerRecord[];
}

export interface AppStateResponse {
  mode: "supabase" | "local";
  profile: Profile;
  profiles: Profile[];
  duo: Duo | null;
  members: Profile[];
  duoReady: boolean;
  localDate: string;
  localWeek: string;
  level: {
    level: number;
    exp: number;
    currentThreshold: number;
    nextThreshold: number;
    expInLevel: number;
    expNeeded: number;
    progress: number;
  } | null;
  coinsEarnedToday: number;
  dailyCoinCap: number;
  loginClaimed: boolean;
  claimedTasks: string[];
  tasksRemainingToday: number;
  currentSession: (SessionRecord & { checkins: string[] }) | null;
  lastSession: (SessionRecord & { checkins: string[] }) | null;
  freeze: {
    active: boolean;
    startedAt: string | null;
    expiresAt: string | null;
    missedIds: string[];
    restoreCost: number;
    canRestoreThisWeek: boolean;
    coverAvailable: boolean;
    split: Record<string, number>;
    splitMode: "one_missed" | "both_or_none" | "cover";
  } | null;
  recentLedger: CoinLedgerEntry[];
  todayCheers: CheerRecord[];
  cheerSentToday: boolean;
  notice?: string | null;
}
