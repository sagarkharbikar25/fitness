import type { Profile } from "@/lib/types";

export function ProfileSwitch({
  profiles,
  currentProfileId,
  onSwitch,
  disabled,
}: {
  profiles: Profile[];
  currentProfileId: string;
  onSwitch: (profileId: string) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="tablist"
      aria-label="Switch demo profile"
      className="inline-flex rounded-full border border-border bg-white/[0.03] p-0.5"
    >
      {profiles.map((p) => {
        const active = p.id === currentProfileId;
        return (
          <button
            key={p.id}
            role="tab"
            type="button"
            disabled={disabled}
            aria-selected={active}
            onClick={() => onSwitch(p.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 ${
              active
                ? "bg-accent text-btn-text"
                : "text-text2 hover:text-text"
            }`}
          >
            {p.display_name}
          </button>
        );
      })}
    </div>
  );
}
