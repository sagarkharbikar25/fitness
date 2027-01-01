/** Brand logo mark: two interlocked kinetic rings forming a clean geometric rep mark. */
export function Logo({
  showWordmark = true,
  size = 28,
}: {
  showWordmark?: boolean;
  size?: number;
}) {
  return (
    <div className="inline-flex items-center gap-2 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="9"
          fill="#101A10"
          stroke="rgba(183,255,0,0.28)"
          strokeWidth="1.2"
        />
        {/* Left ring */}
        <circle cx="12.5" cy="16" r="5.5" stroke="#B7FF00" strokeWidth="2.1" />
        {/* Right ring */}
        <circle cx="19.5" cy="16" r="5.5" stroke="#F4F7F2" strokeWidth="2.1" />
        {/* Overlap accent arc for interlocked look */}
        <path
          d="M16 11.45a5.5 5.5 0 0 1 0 9.1"
          stroke="#B7FF00"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className="text-[16px] font-extrabold tracking-tight text-text leading-none">
          Rep<span className="text-accent">Duo</span>
        </span>
      )}
    </div>
  );
}
