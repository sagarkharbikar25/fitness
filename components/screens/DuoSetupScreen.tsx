"use client";

import { useState } from "react";
import { Check, Copy, ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import type { AppStateResponse } from "@/lib/types";

export function DuoSetupScreen({
  state,
  busy,
  onCreateDuo,
  onJoinDuo,
}: {
  state: AppStateResponse;
  busy: boolean;
  onCreateDuo: () => void;
  onJoinDuo: (code: string) => void;
}) {
  const [codeInput, setCodeInput] = useState("");
  const [copied, setCopied] = useState(false);

  const inviteCode = state.duo?.invite_code;

  async function copyCode() {
    if (!inviteCode) return;
    await navigator.clipboard.writeText(inviteCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-5 pt-2">
      {/* Clean hero block */}
      <div className="text-center space-y-3 py-2">
        <div className="flex justify-center">
          <Logo showWordmark={false} size={48} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-text text-balance">
            Every rep moves you forward
          </h1>
          <p className="text-sm font-medium text-text2 text-pretty max-w-[280px] mx-auto">
            Invite your buddy. Share EXP, coins, and a streak that freezes instead of breaking.
          </p>
        </div>
      </div>

      {inviteCode ? (
        <div className="duo-card p-5 space-y-5">
          <div className="space-y-1 text-center">
            <p className="text-xs font-medium text-text2">Your duo invite code</p>
            <div className="flex items-center justify-center gap-3 rounded-[14px] border border-border bg-black/40 px-4 py-4">
              <span className="font-mono text-[26px] font-extrabold tracking-[0.22em] text-accent tabular-nums pl-2">
                {inviteCode}
              </span>
              <button
                type="button"
                onClick={copyCode}
                aria-label="Copy invite code"
                className="inline-flex size-9 items-center justify-center rounded-[10px] border border-border bg-white/[0.04] text-text hover:bg-white/[0.08] transition-colors"
              >
                {copied ? (
                  <Check className="size-4 text-accent" strokeWidth={2} />
                ) : (
                  <Copy className="size-4" strokeWidth={1.6} />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-white/[0.07] pt-4">
            <p className="text-xs font-semibold text-text">Next steps</p>
            <ol className="space-y-2 text-xs text-text2">
              <li className="flex items-center gap-2.5">
                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[11px] font-bold text-accent">
                  1
                </span>
                <span>Copy the code above</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[11px] font-bold text-text">
                  2
                </span>
                <span>Switch to <strong className="text-text font-medium">User 2</strong> in the top-right</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[11px] font-bold text-text">
                  3
                </span>
                <span>Paste the code and tap <strong className="text-text font-medium">Join with code</strong></span>
              </li>
            </ol>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Primary action: Create duo */}
          <div className="duo-card p-5 space-y-3.5">
            <div className="space-y-1">
              <h2 className="text-[17px] font-bold text-text">Start a new duo</h2>
              <p className="text-xs text-text2">
                Create a 6-character code for your partner.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onCreateDuo}
              className="duo-btn-primary py-3.5 text-[15px] inline-flex items-center justify-center gap-2"
            >
              <span>Create duo</span>
              <ArrowRight className="size-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>

          {/* Subtle divider */}
          <div className="flex items-center gap-3 px-2">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-[11px] font-medium text-text2">or join with a code</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {/* Secondary action: Join duo */}
          <form
            className="duo-card p-5 space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              onJoinDuo(codeInput);
            }}
          >
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase().slice(0, 6))}
              placeholder="Enter 6-character code"
              aria-label="Invite code"
              autoComplete="off"
              className="w-full rounded-[14px] border border-border bg-black/40 px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.2em] text-text placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-text2/60 focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || codeInput.trim().length < 6}
              className="duo-btn-secondary py-3 text-[15px]"
            >
              Join with code
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
