"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { DEMO_PROFILES, POLL_INTERVAL_MS } from "@/lib/constants";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { AppStateResponse } from "@/lib/types";
import { BottomBar, type TabKey } from "./BottomBar";
import { DuoBadge } from "./DuoBadge";
import { Logo } from "./Logo";
import { PhoneFrame } from "./PhoneFrame";
import { ProfileSwitch } from "./ProfileSwitch";
import { DuoSetupScreen } from "./screens/DuoSetupScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { JudgeInfoScreen } from "./screens/JudgeInfoScreen";
import { RewardsScreen } from "./screens/RewardsScreen";
import { SessionScreen } from "./screens/SessionScreen";
import { StreakScreen } from "./screens/StreakScreen";

const STORAGE_KEY = "duo_current_profile_id";

export function DuoApp() {
  const [profileId, setProfileId] = useState<string>(DEMO_PROFILES[0].id);
  const [state, setState] = useState<AppStateResponse | null>(null);
  const [tab, setTab] = useState<TabKey>("home");
  const [showSession, setShowSession] = useState(false);
  const [showGpsExplainer, setShowGpsExplainer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [realtimeOk, setRealtimeOk] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && DEMO_PROFILES.some((p) => p.id === saved)) {
      setProfileId(saved);
    }
  }, []);

  const fetchState = useCallback(async (pid: string) => {
    try {
      const res = await fetch(`/api/state?profileId=${encodeURIComponent(pid)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as AppStateResponse;
      setState(data);
    } catch {
      // Quiet fallback; next poll retries
    }
  }, []);

  useEffect(() => {
    fetchState(profileId);
  }, [profileId, fetchState]);

  // Auto-claim daily login coins once the duo is ready
  useEffect(() => {
    if (!state?.duoReady || state.loginClaimed) return;
    fetch("/api/rewards/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: AppStateResponse | null) => {
        if (data) {
          setState(data);
          if (data.notice) setNotice(data.notice);
        }
      })
      .catch(() => {});
  }, [state?.duoReady, state?.loginClaimed, profileId]);

  // Supabase Realtime when configured, with 5s polling fallback
  useEffect(() => {
    const duoId = state?.duo?.id;
    const sb = getSupabaseBrowser();
    if (!sb || !duoId) {
      setRealtimeOk(false);
      return;
    }

    const channel = sb
      .channel(`duo-${duoId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "duos", filter: `id=eq.${duoId}` },
        () => fetchState(profileId)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sessions", filter: `duo_id=eq.${duoId}` },
        () => fetchState(profileId)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "coin_ledger", filter: `duo_id=eq.${duoId}` },
        () => fetchState(profileId)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cheers", filter: `duo_id=eq.${duoId}` },
        () => fetchState(profileId)
      )
      .subscribe((status) => {
        setRealtimeOk(status === "SUBSCRIBED");
      });

    return () => {
      sb.removeChannel(channel);
    };
  }, [state?.duo?.id, profileId, fetchState]);

  useEffect(() => {
    if (realtimeOk) return;
    const id = setInterval(() => fetchState(profileId), POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [realtimeOk, profileId, fetchState]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  async function postAction(path: string, payload: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || "Something went wrong. Try again.");
        return null;
      }
      setState(data as AppStateResponse);
      if (data.notice) setNotice(data.notice);
      return data as AppStateResponse;
    } catch {
      setNotice("Could not reach server. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function handleSwitchProfile(nextId: string) {
    setProfileId(nextId);
    window.localStorage.setItem(STORAGE_KEY, nextId);
    setShowSession(false);
  }

  function handleCreateDuo() {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    postAction("/api/duo/create", { profileId, timezone });
  }

  function handleJoinDuo(code: string) {
    postAction("/api/duo/join", { profileId, code });
  }

  async function executeSessionTapWithGps() {
    setShowGpsExplainer(false);
    let coords: { lat: number; lng: number } | null = null;
    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      coords = await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(null),
          { timeout: 6000, maximumAge: 0 }
        );
      });
    }
    const updated = await postAction("/api/session/tap", {
      profileId,
      ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
    });
    if (updated) setShowSession(true);
  }

  async function handleQuickStart() {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const updated = await postAction("/api/duo/create", {
      profileId: DEMO_PROFILES[0].id,
      timezone,
    });
    if (updated) {
      setProfileId(DEMO_PROFILES[0].id);
      window.localStorage.setItem(STORAGE_KEY, DEMO_PROFILES[0].id);
      setTab("home");
    }
  }

  async function handleReset() {
    const updated = await postAction("/api/demo/reset", {});
    if (updated) {
      setProfileId(DEMO_PROFILES[0].id);
      window.localStorage.setItem(STORAGE_KEY, DEMO_PROFILES[0].id);
      setTab("home");
      setShowSession(false);
    }
  }

  const bottomBar = state ? (
    <BottomBar
      activeTab={tab}
      onSelect={(next) => {
        setTab(next);
        setShowSession(false);
      }}
    />
  ) : null;

  return (
    <PhoneFrame bottomBar={bottomBar}>
      {!state ? (
        <div className="space-y-4 pt-6 animate-pulse">
          <div className="h-8 w-36 rounded-lg bg-white/[0.06]" />
          <div className="h-44 w-full rounded-[18px] bg-white/[0.05]" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-28 rounded-[18px] bg-white/[0.05]" />
            <div className="h-28 rounded-[18px] bg-white/[0.05]" />
          </div>
          <div className="h-14 w-full rounded-[14px] bg-white/[0.06]" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Organized two-tier header: brand logo + profile switch on row 1, duo badge strip on row 2 */}
          <header className="space-y-2.5 pb-1 border-b border-white/[0.06]">
            <div className="flex items-center justify-between gap-3">
              <Logo size={28} />
              <ProfileSwitch
                profiles={state.profiles}
                currentProfileId={state.profile.id}
                onSwitch={handleSwitchProfile}
                disabled={busy}
              />
            </div>
            {state.duo && (
              <div className="flex items-center justify-between pb-1.5">
                <DuoBadge members={state.members.length ? state.members : [state.profile]} compact />
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text2">
                  <span
                    className={`size-1.5 rounded-full ${
                      state.duoReady ? "bg-accent" : "bg-text2/50"
                    }`}
                    aria-hidden="true"
                  />
                  {state.duoReady ? "Duo active" : `Code: ${state.duo.invite_code}`}
                </span>
              </div>
            )}
          </header>

          {/* Subtle notice toast */}
          {notice && (
            <div
              role="status"
              className="rounded-[12px] border border-accent/25 bg-accent/10 px-3.5 py-2.5 text-xs font-medium text-text"
            >
              {notice}
            </div>
          )}

          {/* Active screen */}
          {tab === "judge" ? (
            <JudgeInfoScreen
              state={state}
              busy={busy}
              onQuickStart={handleQuickStart}
              onReset={handleReset}
            />
          ) : !state.duoReady ? (
            <DuoSetupScreen
              state={state}
              busy={busy}
              onCreateDuo={handleCreateDuo}
              onJoinDuo={handleJoinDuo}
            />
          ) : showSession && tab === "home" ? (
            <SessionScreen
              state={state}
              busy={busy}
              onStartOrJoin={() => setShowGpsExplainer(true)}
              onEndSession={() => postAction("/api/session/end", { profileId })}
              onSendCheer={(msg) => postAction("/api/cheer", { profileId, message: msg })}
              onBack={() => setShowSession(false)}
            />
          ) : tab === "rewards" ? (
            <RewardsScreen
              state={state}
              busy={busy}
              onClaimTask={(taskId) => postAction("/api/rewards/task", { profileId, taskId })}
            />
          ) : tab === "streak" ? (
            <StreakScreen
              state={state}
              busy={busy}
              onRestore={(cover) => postAction("/api/streak/restore", { profileId, cover })}
            />
          ) : (
            <HomeScreen
              state={state}
              busy={busy}
              onStartOrJoin={() => setShowGpsExplainer(true)}
              onOpenSession={() => setShowSession(true)}
              onOpenStreak={() => setTab("streak")}
            />
          )}
        </div>
      )}

      {/* GPS Explainer modal before browser permission prompt (section 7.4) */}
      {showGpsExplainer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gps-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
        >
          <div className="duo-card w-full p-5 space-y-4">
            <div className="inline-flex size-10 items-center justify-center rounded-[12px] bg-white/[0.06]">
              <MapPin className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 id="gps-title" className="text-[18px] font-bold text-text">
                Nearby bonus check
              </h2>
              <p className="text-sm text-text2 text-pretty">
                We check once that you are training together nearby. We do not store your location.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={executeSessionTapWithGps}
                className="duo-btn-primary py-3 text-sm"
              >
                Continue
              </button>
              <button
                type="button"
                onClick={() => setShowGpsExplainer(false)}
                className="duo-btn-secondary py-2.5 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}
