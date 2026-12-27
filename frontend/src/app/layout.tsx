import type { Metadata } from "next";
import { Kalam } from "next/font/google";

import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const siteFont = Kalam({
  weight: ["300", "400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-kalam",
});

export const metadata: Metadata = {
  title: { default: "SafeGuard AI", template: "%s | SafeGuard AI" },
  description:
    "Moderate text and images, review safety evidence, and manage content decisions in your private SafeGuard AI workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={siteFont.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
