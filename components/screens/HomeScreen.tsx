"use client";

import { Coins, Flame, Shield, Trophy } from "lucide-react";
import type { AppStateResponse } from "@/lib/types";

export function HomeScreen({
  state,
  busy,
  onStartOrJoin,
  onOpenSession,
  onOpenStreak,
}: {
  state: AppStateResponse;
  busy: boolean;
  onStartOrJoin: () => void;
  onOpenSession: () => void;
  onOpenStreak: () => void;
}) {
  const duo = state.duo!;
  const level = state.level!;
  const session = state.currentSession;
  const freeze = state.freeze;

  const isWaitingForMe =
    session?.status === "waiting" && !session.checkins.includes(state.profile.id);
  const isWaitingForBuddy =
    session?.status === "waiting" && session.checkins.includes(state.profile.id);
  const isActive = session?.status === "active";

  const buttonLabel = isActive
    ? "Open session"
    : isWaitingForMe
      ? "Join session"
      : isWaitingForBuddy
        ? "Waiting for buddy"
        : "Start session";

  const handlePrimary = () => {
    if (isActive || isWaitingForBuddy) {
      onOpenSession();
    } else {
      onStartOrJoin();
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1 pt-1">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-text">
          Today
        </h1>
        <p className="text-[14px] font-medium text-text2">
          Every rep moves you forward.
        </p>
      </div>

      {/* Team level & EXP gauge */}
      <div className="duo-card p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-text2">Team level</p>
            <p className="text-[48px] font-extrabold leading-none tracking-tight text-text tabular-nums mt-1">
              {level.level}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-text2 tabular-nums">
            <Trophy className="size-3.5 text-accent" strokeWidth={1.6} aria-hidden="true" />
            <span>{level.exp.toLocaleString()} EXP</span>
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-accent transition-[transform] duration-200 ease-out origin-left"
              style={{ transform: `scaleX(${Math.max(0.03, level.progress)})` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-text2 tabular-nums">
            <span>{level.expInLevel.toLocaleString()} in level</span>
            <span>{level.expNeeded.toLocaleString()} to level {level.level + 1}</span>
          </div>
        </div>
      </div>

      {/* Compact stat pair: streak & shared wallet */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenStreak}
          className="duo-card p-4 text-left space-y-2 hover:bg-white/[0.02] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text2">Duo streak</span>
            {freeze?.active ? (
              <Shield className="size-4 text-accent" strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Flame className="size-4 text-accent" strokeWidth={1.6} aria-hidden="true" />
            )}
          </div>
          <p className="text-[32px] font-extrabold leading-none tracking-tight text-text tabular-nums">
            {duo.streak}
          </p>
          <p className="text-xs text-text2 tabular-nums">
            {freeze?.active ? "Frozen · 24h safe" : `Best ${duo.best_streak} days`}
          </p>
        </button>

        <div className="duo-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text2">Shared wallet</span>
            <Coins className="size-4 text-accent" strokeWidth={1.6} aria-hidden="true" />
          </div>
          <p className="text-[32px] font-extrabold leading-none tracking-tight text-text tabular-nums">
            {duo.coins.toLocaleString()}
          </p>
          <p className="text-xs text-text2 tabular-nums">
            {state.coinsEarnedToday}/{state.dailyCoinCap} today
          </p>
        </div>
      </div>

      {/* Frozen streak calm banner */}
      {freeze?.active && (
        <button
          type="button"
          onClick={onOpenStreak}
          className="duo-card w-full p-4 text-left flex items-center justify-between gap-3 border-accent/30"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-text">
              Your streak is safe for 24 hours
            </p>
            <p className="text-xs text-text2">
              Tap to view restore options with your buddy.
            </p>
          </div>
          <Shield className="size-5 shrink-0 text-accent" strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}

      {/* Primary action */}
      <div className="pt-2 space-y-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={handlePrimary}
          className="duo-btn-primary py-4 text-[16px]"
        >
          {buttonLabel}
        </button>
        <p className="text-center text-xs text-text2">
          Nearby check is optional. Remote duos always work.
        </p>
      </div>
    </div>
  );
}
