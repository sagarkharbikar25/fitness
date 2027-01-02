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
  onStartSession,
}: {
  state: AppStateResponse;
  busy: boolean;
  onRestore: (cover: boolean) => void;
  onStartSession: () => void;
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
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-text">
            Streak
          </h1>
          <p className="text-xs font-medium text-text2 mt-0.5">
            {freeze.active
              ? "Safe for 24 hours. Restore it together."
              : duo.streak === 0 && duo.best_streak > 0
                ? "Fresh start. Every rep counts."
                : "Keep going. Your next session keeps it alive."}
          </p>
        </div>
        <span className="rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-text2">
          {freeze.canRestoreThisWeek ? "Restore ready" : "Used this week"}
        </span>
      </div>

      {/* Main streak card */}
      <div className="duo-card p-6 text-center space-y-2">
        <div className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl border border-border bg-white/[0.04]">
          {freeze.active ? (
            <Shield className="size-6 text-accent" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Flame className="size-6 text-accent" strokeWidth={1.6} aria-hidden="true" />
          )}
        </div>
        <p className="text-[56px] font-extrabold leading-none tracking-tight text-text tabular-nums pt-1">
          {duo.streak}
        </p>
        <p className="text-xs font-medium text-text2 tabular-nums">
          Best streak: {duo.best_streak} {duo.best_streak === 1 ? "day" : "days"}
        </p>
      </div>

      {/* Freeze restore card or calm explainer */}
      {freeze.active ? (
        <div className="duo-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
            <span className="text-xs font-medium text-text2">Freeze ends in</span>
            <span className="font-mono text-lg font-bold text-accent tabular-nums">
              {countdown}
            </span>
          </div>

          {/* Cost split breakdown */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-text">Restore cost</span>
              <span className="text-base font-extrabold text-text tabular-nums">
                {freeze.restoreCost === 0
                  ? "Free"
                  : `${freeze.restoreCost.toLocaleString()} coins`}
              </span>
            </div>
            <p className="text-xs text-text2">{splitSummary}</p>

            <div className="rounded-[12px] border border-border bg-black/30 divide-y divide-white/[0.06]">
              {state.members.map((m) => {
                const share = freeze.split[m.id] ?? 0;
                const pct =
                  freeze.restoreCost > 0
                    ? Math.round((share / freeze.restoreCost) * 100)
                    : 0;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs tabular-nums"
                  >
                    <span className="font-medium text-text">{m.display_name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-text2">{pct}%</span>
                      <span className="font-semibold text-text w-16 text-right">
                        {share.toLocaleString()} coins
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-1">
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
        <div className="duo-card p-5 space-y-3.5">
          {duo.streak === 0 && (
            <div className="space-y-3 border-b border-white/[0.07] pb-4">
              <div className="space-y-1">
                <p className="text-sm font-bold text-text">Start your first streak</p>
                <p className="text-xs text-text2 text-pretty">
                  Both members tap Start & Join together to light up day 1 immediately.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onStartSession}
                className="duo-btn-primary py-3 text-sm"
              >
                Start session
              </button>
            </div>
          )}
          <p className="text-sm font-bold text-text">How streak freeze works</p>
          <div className="space-y-2 text-xs text-text2">
            <div className="flex items-start justify-between gap-3">
              <span>Miss one day</span>
              <span className="text-text font-medium text-right">24-hour freeze, no guilt</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span>Restore split</span>
              <span className="text-text font-medium text-right">70/30 or 50/50</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span>Buddy option</span>
              <span className="text-text font-medium text-right">Cover 100% anytime</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
