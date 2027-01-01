import fs from "fs";
import path from "path";
import crypto from "crypto";
import { DEMO_PROFILES, DUO_DAILY_COIN_CAP, INVITE_ALPHABET, INVITE_LENGTH } from "./constants";
import type { LocalDb } from "./types";

const DB_PATH = path.join(process.cwd(), ".local-demo-db.json");

export function makeId(): string {
  return crypto.randomUUID();
}

export function generateInviteCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = "";
    for (let i = 0; i < INVITE_LENGTH; i++) {
      code += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function emptyDb(): LocalDb {
  return {
    profiles: DEMO_PROFILES.map((p) => ({ id: p.id, display_name: p.display_name })),
    duos: [],
    duo_members: [],
    sessions: [],
    session_checkins: [],
    session_locations: [],
    coin_ledger: [],
    daily_claims: [],
    restores: [],
    cheers: [],
  };
}

// ponytail: local JSON store for instant pre-Supabase testing; automatically bypassed once .env.local has Supabase keys.
export function readLocalDb(): LocalDb {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const db = emptyDb();
      writeLocalDb(db);
      return db;
    }
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as LocalDb;
    if (!parsed.profiles?.length) {
      parsed.profiles = DEMO_PROFILES.map((p) => ({ id: p.id, display_name: p.display_name }));
    }
    return parsed;
  } catch {
    const db = emptyDb();
    writeLocalDb(db);
    return db;
  }
}

export function writeLocalDb(db: LocalDb): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

export function resetLocalDb(): LocalDb {
  const db = emptyDb();
  writeLocalDb(db);
  return db;
}

export function awardCoinsLocal(
  db: LocalDb,
  duoId: string,
  profileId: string,
  amount: number,
  reason: "login" | "session" | "task",
  localDate: string
): number {
  const duo = db.duos.find((d) => d.id === duoId);
  if (!duo) return 0;
  const earnedToday = db.coin_ledger
    .filter((l) => l.duo_id === duoId && l.local_date === localDate && l.amount > 0)
    .reduce((sum, l) => sum + l.amount, 0);
  const grant = Math.min(amount, DUO_DAILY_COIN_CAP - earnedToday);
  if (grant <= 0) return 0;
  duo.coins += grant;
  db.coin_ledger.push({
    id: makeId(),
    duo_id: duoId,
    profile_id: profileId,
    amount: grant,
    reason,
    local_date: localDate,
    created_at: new Date().toISOString(),
  });
  return grant;
}
