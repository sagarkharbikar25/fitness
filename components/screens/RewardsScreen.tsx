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
  const capProgress = Math.min(1, state.coinsEarnedToday / Math.max(1, state.dailyCoinCap));

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-text">
            Rewards
          </h1>
          <p className="text-xs font-medium text-text2 mt-0.5">Small steps add up.</p>
        </div>
        <span className="rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-text2 tabular-nums">
          {state.claimedTasks.length}/{TASK_MAX_PER_USER_PER_DAY} tasks
        </span>
      </div>

      {/* Shared wallet + daily cap bar */}
      <div className="duo-card p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-text2">Shared duo wallet</p>
            <p className="text-[36px] font-extrabold leading-tight tracking-tight text-text tabular-nums">
              {duo.coins.toLocaleString()}
            </p>
          </div>
          <div className="inline-flex size-10 items-center justify-center rounded-[12px] border border-border bg-white/[0.04]">
            <Coins className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-accent transition-[transform] duration-200 ease-out origin-left"
              style={{ transform: `scaleX(${Math.max(0.03, capProgress)})` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-text2 tabular-nums">
            <span>{state.coinsEarnedToday} earned today</span>
            <span>{state.dailyCoinCap} daily cap</span>
          </div>
        </div>
      </div>

      {/* Daily login card */}
      <div className="duo-card p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-[12px] border border-border bg-white/[0.04]">
            <Gift className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text">Daily check-in</p>
            <p className="text-xs text-text2 tabular-nums">+{LOGIN_COINS} coins per member</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
          <Check className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
          {state.loginClaimed ? "Claimed" : "Auto"}
        </span>
      </div>

      {/* Extra tasks checklist */}
      <div className="duo-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-bold text-text">Extra tasks</h2>
          <span className="text-[11px] text-text2 tabular-nums">
            {state.tasksRemainingToday} left today
          </span>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {EXTRA_TASKS.map((task) => {
            const claimed = state.claimedTasks.includes(task.id);
            const disabled = busy || claimed || taskLimitReached || capReached;
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text truncate">{task.label}</p>
                  <p className="text-xs text-text2 tabular-nums">+{task.coins} coins</p>
                </div>
                {claimed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-accent shrink-0">
                    <Check className="size-3.5" strokeWidth={2} />
                    Claimed
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onClaimTask(task.id)}
                    className="rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-btn-text disabled:opacity-40 transition-opacity shrink-0"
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
              : "All 3 extra tasks completed today."}
          </p>
        )}
      </div>

      {/* Recent ledger (with clear empty state guidance) */}
      <div className="duo-card p-4 space-y-2.5">
        <h2 className="text-sm font-bold text-text">Recent activity</h2>
        {state.recentLedger.length === 0 ? (
          <p className="text-xs text-text2 text-pretty py-1">
            No wallet activity yet. Claim an extra task above or finish a 10-minute session to start earning coins together.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {state.recentLedger.slice(0, 6).map((entry) => {
              const memberName =
                state.profiles.find((p) => p.id === entry.profile_id)?.display_name ?? "Duo";
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-xs py-2 first:pt-0.5 last:pb-0.5"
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
        )}
      </div>
    </div>
  );
}
