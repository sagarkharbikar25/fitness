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
      <div className="space-y-1 pt-1">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-text">
          Judge info
        </h1>
        <p className="text-sm font-medium text-text2">
          Storage mode: {state.mode === "supabase" ? "Supabase live" : "Local demo (ready for Supabase)"}
        </p>
      </div>

      <div className="duo-card p-5 space-y-3">
        <h2 className="text-[16px] font-bold text-text">Core rules</h2>
        <ul className="space-y-2 text-sm text-text2 list-disc pl-4 text-pretty">
          <li>Logical day resets at 03:00 in the duo timezone.</li>
          <li>Mutual tap starts a session (5 min join window, 10 min minimum, 90 min auto-end).</li>
          <li>Remote duos always work; optional GPS check adds +5 EXP each and deletes coordinates immediately.</li>
          <li>First rewarded session per day gives +10 EXP and +10 coins per member.</li>
          <li>Daily cap is 110 coins per duo (login 30 each, session 10 each, up to 3 extra tasks each).</li>
        </ul>
      </div>

      <div className="duo-card p-5 space-y-3">
        <h2 className="text-[16px] font-bold text-text">Key design decisions</h2>
        <ul className="space-y-2 text-sm text-text2 list-disc pl-4 text-pretty">
          <li><strong className="text-text font-medium">Shared wallet:</strong> restores are a team action, not one person carrying the cost.</li>
          <li><strong className="text-text font-medium">Cost split:</strong> 70/30 when one member misses, 50/50 when both miss, or Buddy Cover it (100%).</li>
          <li><strong className="text-text font-medium">Lazy rollover:</strong> freeze and expiry run on API calls with zero cron jobs.</li>
          <li><strong className="text-text font-medium">EXP never drops:</strong> progress stays encouraging with no guilt messaging.</li>
        </ul>
      </div>

      <div className="duo-card p-5 space-y-2">
        <h2 className="text-[16px] font-bold text-text">Demo limitations</h2>
        <p className="text-xs text-text2 text-pretty">
          No login: profileId is trusted by the API so judges can switch between User 1 and User 2 instantly. GPS proves nearness only, not exercise form. Reset clears all shared demo data.
        </p>
      </div>

      <div className="space-y-2.5 pt-1">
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
