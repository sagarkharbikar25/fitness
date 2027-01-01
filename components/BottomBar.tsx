import { Flame, Gift, Home, Info } from "lucide-react";

export type TabKey = "home" | "rewards" | "streak" | "judge";

const TABS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "rewards", label: "Rewards", icon: Gift },
  { key: "streak", label: "Streak", icon: Flame },
  { key: "judge", label: "Info", icon: Info },
];

export function BottomBar({
  activeTab,
  onSelect,
}: {
  activeTab: TabKey;
  onSelect: (tab: TabKey) => void;
}) {
  return (
    <nav
      aria-label="Primary navigation"
      className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-4"
      style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}
    >
      <div className="pointer-events-auto flex w-full items-center justify-between rounded-[28px] border border-border bg-[rgba(14,20,16,0.78)] px-2 py-2 backdrop-blur-xl">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(key)}
              aria-current={active ? "page" : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-[20px] py-2 text-[11px] font-medium transition-colors duration-150 ${
                active ? "text-accent bg-white/[0.05]" : "text-text2 hover:text-text"
              }`}
            >
              <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
