import type { ReactNode } from "react";

/**
 * Centered 390x844 phone frame on wider viewports (> 430px),
 * full-bleed edge-to-edge with safe-area insets on any mobile device (<= 430px).
 */
export function PhoneFrame({
  children,
  bottomBar,
  overlay,
}: {
  children: ReactNode;
  bottomBar?: ReactNode;
  overlay?: ReactNode;
}) {
  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#020302] flex items-center justify-center min-[440px]:p-5">
      <div className="relative w-full h-dvh min-[440px]:w-[390px] min-[440px]:h-[min(844px,calc(100dvh-40px))] min-[440px]:rounded-[44px] min-[440px]:border min-[440px]:border-border min-[440px]:shadow-2xl duo-phone-bg overflow-hidden flex flex-col">
        <div
          className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-4 min-[380px]:px-5"
          style={{
            paddingTop: "max(18px, env(safe-area-inset-top))",
            paddingBottom: "calc(108px + env(safe-area-inset-bottom))",
          }}
        >
          {children}
        </div>
        {overlay}
        {bottomBar}
      </div>
    </div>
  );
}
