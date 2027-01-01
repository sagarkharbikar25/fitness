"use client";

import { useState } from "react";
import { Copy, Check, Users } from "lucide-react";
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
    <div className="space-y-5">
      <div className="space-y-2 pt-2">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-text text-balance">
          Every rep moves you forward
        </h1>
        <p className="text-[15px] font-medium text-text2 text-pretty">
          Invite your buddy. Your streak starts together.
        </p>
      </div>

      {inviteCode ? (
        <div className="duo-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-text2 text-sm">
            <Users className="size-4 text-accent" strokeWidth={1.6} aria-hidden="true" />
            <span>Your duo invite code</span>
          </div>
          <div className="flex items-center justify-between rounded-[14px] border border-border bg-black/40 px-4 py-3.5">
            <span className="font-mono text-2xl font-bold tracking-[0.18em] text-accent tabular-nums">
              {inviteCode}
            </span>
            <button
              type="button"
              onClick={copyCode}
              aria-label="Copy invite code"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-text hover:bg-white/[0.1] transition-colors"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-accent" strokeWidth={1.8} />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" strokeWidth={1.6} />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <p className="text-sm text-text2 text-pretty">
            Switch to the other profile above and enter this code to complete your duo.
          </p>
        </div>
      ) : (
        <div className="duo-card p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-[18px] font-bold text-text">Create duo</h2>
            <p className="text-sm text-text2">
              Generate a 6-character code for your training partner.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCreateDuo}
            className="duo-btn-primary py-3.5 text-[15px]"
          >
            Create duo
          </button>
        </div>
      )}

      {!inviteCode && (
        <form
          className="duo-card p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onJoinDuo(codeInput);
          }}
        >
          <div className="space-y-1">
            <h2 className="text-[18px] font-bold text-text">Join duo</h2>
            <p className="text-sm text-text2">
              Have a code from your buddy? Enter it here.
            </p>
          </div>
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase().slice(0, 6))}
            placeholder="e.g. A7K9P2"
            aria-label="Invite code"
            autoComplete="off"
            className="w-full rounded-[14px] border border-border bg-black/40 px-4 py-3 text-center font-mono text-lg tracking-[0.2em] text-text placeholder:text-text2/50 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || codeInput.trim().length < 6}
            className="duo-btn-secondary py-3 text-[15px]"
          >
            Join with code
          </button>
        </form>
      )}
    </div>
  );
}
