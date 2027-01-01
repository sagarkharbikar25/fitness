/** Signature detail: two linked lime rings connecting both duo members. */
export function DuoBadge({
  members,
  compact = false,
}: {
  members: { id: string; display_name: string }[];
  compact?: boolean;
}) {
  const ready = members.length >= 2;
  const label = ready
    ? `${members[0].display_name} & ${members[1].display_name}`
    : members[0]?.display_name ?? "Solo";

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-border bg-white/[0.03] ${
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-[13px]"
      } font-medium text-text`}
    >
      <svg
        width="20"
        height="12"
        viewBox="0 0 20 12"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle
          cx="7"
          cy="6"
          r="4.5"
          stroke={ready ? "#B7FF00" : "#A4AEA5"}
          strokeWidth="1.6"
        />
        <circle
          cx="13"
          cy="6"
          r="4.5"
          stroke={ready ? "#B7FF00" : "rgba(164,174,165,0.4)"}
          strokeWidth="1.6"
          strokeDasharray={ready ? undefined : "2 2"}
        />
      </svg>
      <span className="truncate">{label}</span>
    </div>
  );
}
