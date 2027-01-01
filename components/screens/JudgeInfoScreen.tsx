"use client";

import { RotateCcw, Sparkles } from "lucide-react";
import type { AppStateResponse } from "@/lib/types";

export function JudgeInfoScreen({
  state,
  busy,
  onQuickStart,
  onReset,
}: {
  state: AppStateResponse;
  busy: boolean;
  onQuickStart: () => void;
  onReset: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-text">
            Judge info
          </h1>
          <p className="text-xs font-medium text-text2 mt-0.5">
            Rules, scoring, and demo controls.
          </p>
        </div>
        <span className="rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-text2">
          {state.mode === "supabase" ? "Supabase" : "Local demo"}
        </span>
      </div>

      {/* Compact key-value rules table */}
      <div className="duo-card p-4 space-y-2.5">
        <h2 className="text-sm font-bold text-text">Core rules</h2>
        <div className="divide-y divide-white/[0.06] text-xs">
          <div className="flex justify-between gap-4 py-2 first:pt-0.5">
            <span className="text-text2">Day cutoff</span>
            <span className="text-text font-medium text-right">03:00 local time</span>
          </div>
          <div className="flex justify-between gap-4 py-2">
            <span className="text-text2">Session window</span>
            <span className="text-text font-medium text-right">5m join · 10m min · 90m max</span>
          </div>
          <div className="flex justify-between gap-4 py-2">
            <span className="text-text2">Streak trigger</span>
            <span className="text-text font-medium text-right">Counts on mutual session start</span>
          </div>
          <div className="flex justify-between gap-4 py-2">
            <span className="text-text2">Session reward</span>
            <span className="text-text font-medium text-right">+10 EXP · +10 coins each</span>
          </div>
          <div className="flex justify-between gap-4 py-2">
            <span className="text-text2">Nearby GPS bonus</span>
            <span className="text-text font-medium text-right">+5 EXP each (coords deleted)</span>
          </div>
          <div className="flex justify-between gap-4 py-2 last:pb-0.5">
            <span className="text-text2">Daily coin cap</span>
            <span className="text-text font-medium text-right">110 coins / duo / day</span>
          </div>
        </div>
      </div>

      <div className="duo-card p-4 space-y-2.5">
        <h2 className="text-sm font-bold text-text">Key design decisions</h2>
        <div className="divide-y divide-white/[0.06] text-xs">
          <div className="py-2 first:pt-0.5 space-y-0.5">
            <p className="text-text font-medium">Shared wallet</p>
            <p className="text-text2">Restores are a team action instead of one person carrying the cost.</p>
          </div>
          <div className="py-2 space-y-0.5">
            <p className="text-text font-medium">70/30 split & Cover it</p>
            <p className="text-text2">One missed: 70/30 (or Buddy covers 100%). Both missed: 50/50.</p>
          </div>
          <div className="py-2 space-y-0.5">
            <p className="text-text font-medium">Lazy rollover</p>
            <p className="text-text2">Freeze and expiry evaluate on API calls with zero cron jobs.</p>
          </div>
          <div className="py-2 last:pb-0.5 space-y-0.5">
            <p className="text-text font-medium">EXP never drops</p>
            <p className="text-text2">Progress stays calm and supportive with no guilt messaging.</p>
          </div>
        </div>
      </div>

      <div className="duo-card p-4 space-y-1.5">
        <h2 className="text-sm font-bold text-text">Demo limitations</h2>
        <p className="text-xs text-text2 text-pretty">
          Login-less demo: API trusts profileId for instant User 1 / User 2 switching. GPS proves nearness only, not form. Reset clears shared data.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 pt-1">
        {!state.duo && (
          <button
            type="button"
            disabled={busy}
            onClick={onQuickStart}
            className="duo-btn-secondary py-3 text-sm inline-flex items-center justify-center gap-2"
          >
            <Sparkles className="size-4 text-accent" strokeWidth={1.6} aria-hidden="true" />
            <span>Quick start demo</span>
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onReset}
          className="duo-btn-secondary py-3 text-sm inline-flex items-center justify-center gap-2"
        >
          <RotateCcw className="size-4 text-text2" strokeWidth={1.6} aria-hidden="true" />
          <span>Reset demo</span>
        </button>
      </div>
    </div>
  );
}
