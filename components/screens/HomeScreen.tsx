"use client";

import { Check, Coins, Flame, Shield, Trophy } from "lucide-react";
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
    ? "Open active session"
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
      {/* Page title row */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-text">
            Today
          </h1>
          <p className="text-xs font-medium text-text2 mt-0.5">
            Every rep moves you forward.
          </p>
        </div>
        <span className="rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-text2 tabular-nums">
          {state.localDate}
        </span>
      </div>

      {/* Hero Team level card */}
      <div className="duo-card p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-text2">Team level</p>
            <div className="flex items-baseline gap-2">
              <p className="text-[42px] min-[380px]:text-[48px] font-extrabold leading-none tracking-tight text-text tabular-nums">
                {level.level}
              </p>
              <span className="text-xs font-medium text-text2 tabular-nums">
                / {level.nextThreshold.toLocaleString()} EXP
              </span>
            </div>
          </div>
          <div className="inline-flex size-10 items-center justify-center rounded-[12px] border border-border bg-white/[0.04]">
            <Trophy className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-accent transition-[transform] duration-200 ease-out origin-left"
              style={{ transform: `scaleX(${Math.max(0.04, level.progress)})` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-text2 tabular-nums">
            <span>{level.exp.toLocaleString()} total EXP</span>
            <span>{level.expNeeded.toLocaleString()} to level {level.level + 1}</span>
          </div>
        </div>
      </div>

      {/* Balanced 2-col stat grid */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenStreak}
          className="duo-card p-4 text-left flex flex-col justify-between gap-3 hover:border-white/20 transition-colors"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-medium text-text2">Duo streak</span>
            <span className="inline-flex size-7 items-center justify-center rounded-lg bg-white/[0.04]">
              {freeze?.active ? (
                <Shield className="size-3.5 text-accent" strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Flame className="size-3.5 text-accent" strokeWidth={1.7} aria-hidden="true" />
              )}
            </span>
          </div>
          <div>
            <p className="text-[32px] font-extrabold leading-none tracking-tight text-text tabular-nums">
              {duo.streak}
            </p>
            <p className="text-[11px] text-text2 tabular-nums mt-1.5">
              {freeze?.active ? "Frozen · 24h safe" : `Best ${duo.best_streak} days`}
            </p>
          </div>
        </button>

        <div className="duo-card p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-medium text-text2">Shared wallet</span>
            <span className="inline-flex size-7 items-center justify-center rounded-lg bg-white/[0.04]">
              <Coins className="size-3.5 text-accent" strokeWidth={1.7} aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-[32px] font-extrabold leading-none tracking-tight text-text tabular-nums">
              {duo.coins.toLocaleString()}
            </p>
            <p className="text-[11px] text-text2 tabular-nums mt-1.5">
              {state.coinsEarnedToday}/{state.dailyCoinCap} today
            </p>
          </div>
        </div>
      </div>

      {/* Compact daily checklist status */}
      <div className="duo-card px-4 py-3 grid grid-cols-3 divide-x divide-white/[0.07] text-center">
        <div className="px-2">
          <p className="text-[11px] text-text2">Login</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-text">
            {state.loginClaimed && <Check className="size-3.5 text-accent" strokeWidth={2.2} />}
            <span>{state.loginClaimed ? "Done" : "Pending"}</span>
          </p>
        </div>
        <div className="px-2">
          <p className="text-[11px] text-text2">Tasks</p>
          <p className="mt-1 text-xs font-semibold text-text tabular-nums">
            {state.claimedTasks.length}/3 done
          </p>
        </div>
        <div className="px-2">
          <p className="text-[11px] text-text2">Session</p>
          <p className="mt-1 text-xs font-semibold text-text">
            {isActive
              ? "Live"
              : state.lastSession?.status === "completed" &&
                  state.lastSession.local_date === state.localDate
                ? "Done"
                : "Ready"}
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
              Tap to restore it together with your buddy.
            </p>
          </div>
          <Shield className="size-5 shrink-0 text-accent" strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}

      {/* Main CTA */}
      <div className="pt-1 space-y-2">
        <button
          type="button"
          disabled={busy}
          onClick={handlePrimary}
          className="duo-btn-primary py-4 text-[16px]"
        >
          {buttonLabel}
        </button>
        <p className="text-center text-[11px] text-text2">
          Nearby check is optional · Remote duos always work
        </p>
      </div>
    </div>
  );
}
