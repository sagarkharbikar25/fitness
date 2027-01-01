export const DEMO_PROFILES = [
  { id: "11111111-1111-1111-1111-111111111111", display_name: "User 1" },
  { id: "22222222-2222-2222-2222-222222222222", display_name: "User 2" },
] as const;

export const DAY_CUTOFF_HOURS = 3; // day starts at 03:00 local
export const SESSION_WINDOW_MIN = 5; // partner must join within 5 min
export const MIN_SESSION_MIN = 10; // under 10 min = too_short
export const MAX_SESSION_MIN = 90; // auto-end at 90 min
export const GPS_RADIUS_M = 100; // nearby if within 100 m

export const EXP_PER_MEMBER = 10;
export const EXP_NEARBY_BONUS = 5;

export const LOGIN_COINS = 30; // per user per day, goes to duo wallet
export const SESSION_COINS_PER_MEMBER = 10;
export const TASK_COINS = 5;
export const TASK_MAX_PER_USER_PER_DAY = 3;
// Real theoretical max per duo/day: (2*30) + (2*10) + (2*3*5) = 110
export const DUO_DAILY_COIN_CAP = 110;

export const FREEZE_HOURS = 24;
export const RESTORE_COSTS = [0, 1000, 2000, 2000, 3000];
export const SPLIT_MISSED_SHARE = 0.7;
export const SPLIT_BOTH_SHARE = 0.5;

export const LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1300, 1600];
export const LEVEL_STEP_AFTER = 300;

export const EXTRA_TASKS = [
  { id: "task:stretch", label: "2-minute stretch", coins: TASK_COINS },
  { id: "task:water", label: "Drink a glass of water", coins: TASK_COINS },
  { id: "task:meal", label: "Log one meal (text only)", coins: TASK_COINS },
  { id: "task:squats", label: "10 slow squats", coins: TASK_COINS },
] as const;

export const CHEER_PRESETS = [
  "Proud of you",
  "Same time tomorrow?",
  "Let's go!",
  "Small step, big win",
] as const;

export const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I
export const INVITE_LENGTH = 6;
export const DEFAULT_TIMEZONE = "UTC";
export const POLL_INTERVAL_MS = 5000;
