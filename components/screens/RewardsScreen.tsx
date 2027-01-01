"use client";

import { Check, Coins, Gift } from "lucide-react";
import { EXTRA_TASKS, LOGIN_COINS, TASK_MAX_PER_USER_PER_DAY } from "@/lib/constants";
import type { AppStateResponse } from "@/lib/types";

export function RewardsScreen({
  state,
  busy,
  onClaimTask,
}: {
  state: AppStateResponse;
  busy: boolean;
  onClaimTask: (taskId: string) => void;
}) {
  const duo = state.duo!;
  const capReached = state.coinsEarnedToday >= state.dailyCoinCap;
  const taskLimitReached = state.tasksRemainingToday <= 0;

  return (
    <div className="space-y-4">
      <div className="space-y-1 pt-1">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-text">
          Rewards
        </h1>
        <p className="text-sm font-medium text-text2">Small steps add up.</p>
      </div>

      {/* Shared wallet summary */}
      <div className="duo-card p-5 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-text2">Shared duo wallet</p>
          <p className="text-[36px] font-extrabold leading-tight tracking-tight text-text tabular-nums">
            {duo.coins.toLocaleString()}
          </p>
        </div>
        <div className="text-right space-y-1">
          <div className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-accent tabular-nums">
            <Coins className="size-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>{state.coinsEarnedToday}/{state.dailyCoinCap}</span>
          </div>
          <p className="text-[11px] text-text2">Daily cap</p>
        </div>
      </div>

      {/* Daily login card */}
      <div className="duo-card p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-[12px] bg-white/[0.05]">
            <Gift className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text">Daily check-in</p>
            <p className="text-xs text-text2 tabular-nums">+{LOGIN_COINS} coins today</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
          <Check className="size-3.5" strokeWidth={2} aria-hidden="true" />
          {state.loginClaimed ? "Claimed" : "Auto"}
        </span>
      </div>

      {/* Extra tasks */}
      <div className="duo-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-text">Extra tasks</h2>
          <span className="text-xs text-text2 tabular-nums">
            {state.claimedTasks.length}/{TASK_MAX_PER_USER_PER_DAY} used today
          </span>
        </div>

        <div className="space-y-2">
          {EXTRA_TASKS.map((task) => {
            const claimed = state.claimedTasks.includes(task.id);
            const disabled = busy || claimed || taskLimitReached || capReached;
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-border bg-white/[0.02] px-3.5 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-text">{task.label}</p>
                  <p className="text-xs text-text2 tabular-nums">+{task.coins} coins</p>
                </div>
                {claimed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-accent">
                    <Check className="size-3.5" strokeWidth={1.8} />
                    Claimed
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onClaimTask(task.id)}
                    className="rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-btn-text disabled:opacity-40 transition-opacity"
                  >
                    Claim
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {(capReached || taskLimitReached) && (
          <p className="text-xs text-text2 text-center pt-1">
            {capReached
              ? "Daily limit reached. Come back tomorrow."
              : "You completed 3 extra tasks today."}
          </p>
        )}
      </div>

      {/* Recent ledger */}
      {state.recentLedger.length > 0 && (
        <div className="duo-card p-4 space-y-2.5">
          <h2 className="text-sm font-semibold text-text">Recent wallet activity</h2>
          <div className="space-y-1.5">
            {state.recentLedger.slice(0, 6).map((entry) => {
              const memberName =
                state.profiles.find((p) => p.id === entry.profile_id)?.display_name ?? "Duo";
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-xs py-1 border-b border-white/[0.05] last:border-0"
                >
                  <span className="text-text2 capitalize">
                    {memberName} · {entry.reason}
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      entry.amount >= 0 ? "text-accent" : "text-text"
                    }`}
                  >
                    {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
