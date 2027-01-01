import type { ReactNode } from "react";

/**
 * Centered 390x844 phone frame on desktop (> 430px), full-bleed on mobile (<= 430px).
 */
export function PhoneFrame({
  children,
  bottomBar,
}: {
  children: ReactNode;
  bottomBar?: ReactNode;
}) {
  return (
    <div className="min-h-dvh w-full bg-[#020302] flex items-center justify-center sm:p-6">
      <div className="relative w-full h-dvh sm:w-[390px] sm:h-[844px] sm:rounded-[44px] sm:border sm:border-border sm:shadow-2xl duo-phone-bg overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-5 pb-28">
          {children}
        </div>
        {bottomBar}
      </div>
    </div>
  );
}
