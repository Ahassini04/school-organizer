import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { Sky } from "@/components/sky";
import { Providers } from "@/components/providers";
import { CommandPalette } from "@/components/palette";
import { FocusTimer } from "@/components/focus-timer";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Deep Field",
  description: "Fall 2026 — courses, deadlines and where the weeks actually go.",
  applicationName: "Deep Field",
  appleWebApp: {
    capable: true,
    title: "Deep Field",
    statusBarStyle: "black-translucent",
  },
  icons: { apple: "/apple-touch-icon.png" },
  // A static file rather than an app/manifest.ts route handler: this project
  // is a pure static export, and route handlers aren't available there.
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#071426",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Sky />
        <Providers>
          <AppShell>{children}</AppShell>
          <CommandPalette />
          <FocusTimer />
        </Providers>
      </body>
    </html>
  );
}
