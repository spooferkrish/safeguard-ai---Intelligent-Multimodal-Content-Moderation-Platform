import type { Metadata } from "next";

import "@fontsource-variable/geist";
import "./globals.css";

export const metadata: Metadata = {
  title: "System status | SafeGuard AI",
  description: "Service availability for SafeGuard AI.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
