"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock, Heart, MapPin } from "lucide-react";
import { CHEER_PRESETS, MIN_SESSION_MIN } from "@/lib/constants";
import type { AppStateResponse } from "@/lib/types";

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SessionScreen({
  state,
  busy,
  onStartOrJoin,
  onEndSession,
  onSendCheer,
  onBack,
}: {
  state: AppStateResponse;
  busy: boolean;
  onStartOrJoin: () => void;
  onEndSession: () => void;
  onSendCheer: (message: string) => void;
  onBack: () => void;
}) {
  const session = state.currentSession ?? state.lastSession;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!session || session.status !== "active") {
      setElapsed(session?.duration_seconds ?? 0);
      return;
    }
    const tick = () => {
      const start = new Date(session.started_at).getTime();
      setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session?.id, session?.status, session?.started_at, session?.duration_seconds]);

  const isOpen = session?.status === "waiting" || session?.status === "active";
  const isWaitingForMe =
    session?.status === "waiting" && !session.checkins.includes(state.profile.id);
  const isActive = session?.status === "active";

  const statusLabel = !session
    ? "Ready to start"
    : session.status === "waiting"
      ? "Waiting for buddy"
      : session.status === "active"
        ? "Session live"
        : session.status === "completed"
          ? "Completed"
          : session.status === "too_short"
            ? "Short session"
            : "Expired";

  const nearbyLabel =
    session?.nearby_ok === true
      ? "Nearby verified (+5 EXP each)"
      : session?.nearby_ok === false
        ? "Remote duo (mutual tap active)"
        : "Not checked or location off";

  const minGoalSeconds = MIN_SESSION_MIN * 60;
  const timerProgress = Math.min(1, elapsed / minGoalSeconds);

  const showCheer =
    state.duoReady &&
    session &&
    (session.status === "completed" || session.status === "too_short");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to home"
            className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-white/[0.03] text-text2 hover:text-text transition-colors"
          >
            <ArrowLeft className="size-4" strokeWidth={1.7} />
          </button>
          <div>
            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight text-text">
              Session
            </h1>
            <p className="text-xs font-medium text-text2">{statusLabel}</p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            isActive
              ? "bg-accent/15 text-accent"
              : "border border-border bg-white/[0.03] text-text2"
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${isActive ? "bg-accent" : "bg-text2/60"}`}
            aria-hidden="true"
          />
          {isActive ? "Live" : statusLabel}
        </span>
      </div>

      {/* Timer hero card with threshold progress bar */}
      <div className="duo-card p-5 min-[380px]:p-6 text-center space-y-4">
        <p className="text-[48px] min-[380px]:text-[58px] font-extrabold leading-none tracking-tight text-text tabular-nums">
          {formatTimer(elapsed)}
        </p>

        {!session && (
          <p className="text-xs text-text2 text-pretty max-w-[260px] mx-auto">
            No sessions yet. Tap <strong className="text-text font-medium">Start session</strong> below and have your buddy join within 5 minutes.
          </p>
        )}

        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-accent transition-[transform] duration-200 ease-out origin-left"
              style={{ transform: `scaleX(${Math.max(0.02, timerProgress)})` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-text2 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" strokeWidth={1.6} aria-hidden="true" />
              {MIN_SESSION_MIN}:00 reward mark
            </span>
            <span>{Math.round(timerProgress * 100)}%</span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3 py-1.5 text-xs text-text2">
          <MapPin className="size-3.5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          <span>{nearbyLabel}</span>
        </div>
      </div>

      {/* Side-by-side check-in status cards */}
      <div className="grid grid-cols-2 gap-3">
        {state.members.map((m) => {
          const checked = session?.checkins.includes(m.id) ?? false;
          return (
            <div
              key={m.id}
              className="duo-card p-3.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-text truncate">{m.display_name}</p>
                <p className={`text-[11px] mt-0.5 ${checked ? "text-accent" : "text-text2"}`}>
                  {checked ? "Checked in" : "Waiting"}
                </p>
              </div>
              <CheckCircle2
                className={`size-5 shrink-0 ${checked ? "text-accent" : "text-text2/40"}`}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </div>
          );
        })}
      </div>

      {/* Action button */}
      {isActive ? (
        <button
          type="button"
          disabled={busy}
          onClick={onEndSession}
          className="duo-btn-secondary py-3.5 text-[15px]"
        >
          End session
        </button>
      ) : isWaitingForMe ? (
        <button
          type="button"
          disabled={busy}
          onClick={onStartOrJoin}
          className="duo-btn-primary py-4 text-[16px]"
        >
          Join session
        </button>
      ) : isOpen ? (
        <button
          type="button"
          disabled={busy}
          onClick={onEndSession}
          className="duo-btn-secondary py-3.5 text-sm"
        >
          Cancel waiting session
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onStartOrJoin}
          className="duo-btn-primary py-4 text-[16px]"
        >
          Start session
        </button>
      )}

      {session?.status === "expired" && (
        <p className="text-center text-xs text-text2">
          No worries. Start again whenever you are ready.
        </p>
      )}
      {session?.status === "too_short" && (
        <p className="text-center text-xs text-text2">
          Short session, no rewards this time. Try again anytime.
        </p>
      )}

      {showCheer && (
        <div className="duo-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Heart className="size-4 text-accent" strokeWidth={1.6} aria-hidden="true" />
            <h2 className="text-sm font-bold text-text">Send a cheer</h2>
          </div>
          {state.cheerSentToday ? (
            <p className="text-xs text-text2">Cheer sent for today.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {CHEER_PRESETS.map((msg) => (
                <button
                  key={msg}
                  type="button"
                  disabled={busy}
                  onClick={() => onSendCheer(msg)}
                  className="rounded-[12px] border border-border bg-white/[0.03] px-3 py-2.5 text-left text-xs font-medium text-text hover:bg-white/[0.07] transition-colors"
                >
                  {msg}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
