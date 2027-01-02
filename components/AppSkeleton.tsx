/** Structural skeleton matching the exact geometry of the Home screen to eliminate layout shift. */
export function AppSkeleton() {
  return (
    <div
      className="space-y-4 motion-safe:animate-pulse"
      role="status"
      aria-label="Loading app"
    >
      {/* Two-tier header skeleton */}
      <div className="space-y-2.5 pb-2 border-b border-white/[0.06]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-[9px] bg-white/[0.07]" />
            <div className="h-4 w-16 rounded-md bg-white/[0.07]" />
          </div>
          <div className="h-7 w-[124px] rounded-full bg-white/[0.06]" />
        </div>
        <div className="flex items-center justify-between pb-0.5">
          <div className="h-6 w-32 rounded-full bg-white/[0.05]" />
          <div className="h-3.5 w-16 rounded bg-white/[0.05]" />
        </div>
      </div>

      {/* Page title row */}
      <div className="flex items-end justify-between">
        <div className="space-y-1.5">
          <div className="h-7 w-20 rounded-md bg-white/[0.07]" />
          <div className="h-3 w-40 rounded bg-white/[0.05]" />
        </div>
        <div className="h-6 w-20 rounded-full bg-white/[0.05]" />
      </div>

      {/* Team level hero card */}
      <div className="duo-card p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="h-3 w-16 rounded bg-white/[0.05]" />
            <div className="h-12 w-24 rounded-lg bg-white/[0.07]" />
          </div>
          <div className="size-10 rounded-[12px] bg-white/[0.06]" />
        </div>
        <div className="space-y-2">
          <div className="h-2.5 w-full rounded-full bg-white/[0.07]" />
          <div className="flex justify-between">
            <div className="h-3 w-20 rounded bg-white/[0.05]" />
            <div className="h-3 w-24 rounded bg-white/[0.05]" />
          </div>
        </div>
      </div>

      {/* 2-col stat pair */}
      <div className="grid grid-cols-2 gap-3">
        <div className="duo-card p-4 space-y-3 h-[126px]">
          <div className="flex items-center justify-between">
            <div className="h-3 w-16 rounded bg-white/[0.05]" />
            <div className="size-7 rounded-lg bg-white/[0.05]" />
          </div>
          <div className="space-y-2">
            <div className="h-8 w-12 rounded bg-white/[0.07]" />
            <div className="h-3 w-20 rounded bg-white/[0.05]" />
          </div>
        </div>
        <div className="duo-card p-4 space-y-3 h-[126px]">
          <div className="flex items-center justify-between">
            <div className="h-3 w-20 rounded bg-white/[0.05]" />
            <div className="size-7 rounded-lg bg-white/[0.05]" />
          </div>
          <div className="space-y-2">
            <div className="h-8 w-16 rounded bg-white/[0.07]" />
            <div className="h-3 w-16 rounded bg-white/[0.05]" />
          </div>
        </div>
      </div>

      {/* 3-col daily status strip */}
      <div className="duo-card h-[58px] px-4 py-3 grid grid-cols-3 divide-x divide-white/[0.07]">
        <div className="px-2 flex flex-col items-center justify-center gap-1.5">
          <div className="h-2.5 w-10 rounded bg-white/[0.05]" />
          <div className="h-3 w-12 rounded bg-white/[0.07]" />
        </div>
        <div className="px-2 flex flex-col items-center justify-center gap-1.5">
          <div className="h-2.5 w-10 rounded bg-white/[0.05]" />
          <div className="h-3 w-12 rounded bg-white/[0.07]" />
        </div>
        <div className="px-2 flex flex-col items-center justify-center gap-1.5">
          <div className="h-2.5 w-12 rounded bg-white/[0.05]" />
          <div className="h-3 w-10 rounded bg-white/[0.07]" />
        </div>
      </div>

      {/* Primary CTA */}
      <div className="pt-1 space-y-2">
        <div className="h-[56px] w-full rounded-[14px] bg-white/[0.08]" />
        <div className="mx-auto h-3 w-52 rounded bg-white/[0.04]" />
      </div>
    </div>
  );
}
