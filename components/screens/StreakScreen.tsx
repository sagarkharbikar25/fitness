"use client";

import { useEffect, useState } from "react";
import { Flame, Shield } from "lucide-react";
import type { AppStateResponse } from "@/lib/types";

function formatCountdown(expiresAt: string | null): string {
  if (!expiresAt) return "00:00:00";
  const diff = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function StreakScreen({
  state,
  busy,
  onRestore,
}: {
  state: AppStateResponse;
  busy: boolean;
  onRestore: (cover: boolean) => void;
}) {
  const duo = state.duo!;
  const freeze = state.freeze!;
  const [countdown, setCountdown] = useState(() => formatCountdown(freeze.expiresAt));

  useEffect(() => {
    if (!freeze.active || !freeze.expiresAt) return;
    const id = setInterval(() => setCountdown(formatCountdown(freeze.expiresAt)), 1000);
    return () => clearInterval(id);
  }, [freeze.active, freeze.expiresAt]);

  const canAfford = duo.coins >= freeze.restoreCost;
  const canRestore = freeze.active && freeze.canRestoreThisWeek && canAfford;

  const disabledReason = !freeze.canRestoreThisWeek
    ? "Next restore available next week."
    : !canAfford
      ? `Not enough coins: ${freeze.restoreCost.toLocaleString()} needed.`
      : null;

  const splitSummary =
    freeze.splitMode === "one_missed"
      ? "Missed member pays 70% · Buddy pays 30%"
      : "Shared 50% / 50%";

  return (
    <div className="space-y-4">
      <div className="space-y-1 pt-1">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-text">
          Streak
        </h1>
        <p className="text-sm font-medium text-text2">
          {freeze.active
            ? "Your streak is safe for 24 hours. Restore it together."
            : duo.streak === 0 && duo.best_streak > 0
              ? "Fresh start. Every rep counts."
              : "Keep going. Your next session keeps the streak alive."}
        </p>
      </div>

      {/* Main streak card */}
      <div className="duo-card p-6 text-center space-y-2">
        <div className="mx-auto inline-flex size-11 items-center justify-center rounded-full bg-white/[0.04]">
          {freeze.active ? (
            <Shield className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Flame className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          )}
        </div>
        <p className="text-[56px] font-extrabold leading-none tracking-tight text-text tabular-nums">
          {duo.streak}
        </p>
        <p className="text-sm text-text2 tabular-nums">
          Best streak: {duo.best_streak} {duo.best_streak === 1 ? "day" : "days"}
        </p>
      </div>

      {/* Freeze restore card */}
      {freeze.active ? (
        <div className="duo-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-text2">Freeze ends in</span>
            <span className="font-mono text-lg font-bold text-accent tabular-nums">
              {countdown}
            </span>
          </div>

          <div className="rounded-[14px] border border-border bg-white/[0.03] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-text2">Restore cost</span>
              <span className="text-base font-bold text-text tabular-nums">
                {freeze.restoreCost === 0
                  ? "Free"
                  : `${freeze.restoreCost.toLocaleString()} coins`}
              </span>
            </div>
            <p className="text-xs text-text2">{splitSummary}</p>
            <div className="space-y-1 pt-1">
              {state.members.map((m) => (
                <div key={m.id} className="flex justify-between text-xs tabular-nums">
                  <span className="text-text2">{m.display_name}</span>
                  <span className="text-text font-medium">
                    {(freeze.split[m.id] ?? 0).toLocaleString()} coins
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={busy || !canRestore}
              onClick={() => onRestore(false)}
              className="duo-btn-primary py-3.5 text-[15px]"
            >
              Restore streak
            </button>
            {disabledReason && (
              <p className="text-center text-xs text-text2">{disabledReason}</p>
            )}
          </div>

          {freeze.coverAvailable && (
            <button
              type="button"
              disabled={busy || !canRestore}
              onClick={() => onRestore(true)}
              className="duo-btn-secondary py-3 text-sm"
            >
              Cover it (pay 100%)
            </button>
          )}
        </div>
      ) : (
        <div className="duo-card p-5 space-y-2">
          <p className="text-sm font-semibold text-text">How streak freeze works</p>
          <p className="text-sm text-text2 text-pretty">
            Miss one day and your streak holds for 24 hours with no guilt. Your duo can restore it together using the shared wallet.
          </p>
        </div>
      )}

      {/* Weekly status */}
      <p className="text-center text-xs text-text2">
        {freeze.canRestoreThisWeek
          ? "Weekly restore available"
          : "Next restore available next week"}
      </p>
    </div>
  );
}
