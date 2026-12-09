import type { Metadata } from "next";

import { ThemeProvider } from "@/components/theme-provider";
import "@fontsource-variable/geist";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SafeGuard AI", template: "%s | SafeGuard AI" },
  description:
    "Explore SafeGuard AI’s text, image, rewrite and human review workflows in a clearly labelled sample workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
