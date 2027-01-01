"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Heart, MapPin } from "lucide-react";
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
      ? "Waiting for partner"
      : session.status === "active"
        ? "Session active"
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

  const showCheer =
    state.duoReady &&
    session &&
    (session.status === "completed" || session.status === "too_short");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-text">
            Session
          </h1>
          <p className="text-sm font-medium text-text2">{statusLabel}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-text2 hover:text-text transition-colors"
        >
          Back
        </button>
      </div>

      {/* Timer card */}
      <div className="duo-card p-6 text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-text2">
          <Clock className="size-3.5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          <span>{isActive ? `Minimum ${MIN_SESSION_MIN} min for rewards` : statusLabel}</span>
        </div>
        <p className="text-[56px] font-extrabold leading-none tracking-tight text-text tabular-nums">
          {formatTimer(elapsed)}
        </p>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3 py-1 text-xs text-text2">
          <MapPin className="size-3.5 text-accent" strokeWidth={1.6} aria-hidden="true" />
          <span>{nearbyLabel}</span>
        </div>
      </div>

      {/* Member check-in list */}
      <div className="duo-card p-4 space-y-3">
        <p className="text-sm font-semibold text-text">Check-ins</p>
        <div className="space-y-2">
          {state.members.map((m) => {
            const checked = session?.checkins.includes(m.id) ?? false;
            return (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-[12px] bg-white/[0.03] px-3.5 py-2.5"
              >
                <span className="text-sm font-medium text-text">{m.display_name}</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    checked ? "text-accent" : "text-text2"
                  }`}
                >
                  <CheckCircle2 className="size-4" strokeWidth={1.6} aria-hidden="true" />
                  {checked ? "Checked in" : "Waiting"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action button */}
      {isActive ? (
        <button
          type="button"
          disabled={busy}
          onClick={onEndSession}
          className="duo-btn-secondary py-4 text-[15px]"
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

      {/* Calm feedback on completed / too_short / expired */}
      {session?.status === "expired" && (
        <p className="text-center text-sm text-text2">
          No worries. Start again whenever you are ready.
        </p>
      )}
      {session?.status === "too_short" && (
        <p className="text-center text-sm text-text2">
          Short session, no rewards this time. Try again anytime.
        </p>
      )}

      {/* Preset cheer after session ends (section 7.11) */}
      {showCheer && (
        <div className="duo-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Heart className="size-4 text-accent" strokeWidth={1.6} aria-hidden="true" />
            <h2 className="text-[15px] font-bold text-text">Send a cheer</h2>
          </div>
          {state.cheerSentToday ? (
            <p className="text-sm text-text2">Cheer sent for today.</p>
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
