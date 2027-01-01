import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Every Rep Moves You Forward",
  description: "A supportive duo fitness check-in app with shared EXP, coins, and a streak that freezes instead of breaking.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="font-sans bg-bg text-text min-h-dvh">{children}</body>
    </html>
  );
}
