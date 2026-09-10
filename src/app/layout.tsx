import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { Sky } from "@/components/sky";
import { Providers } from "@/components/providers";
import { CommandPalette } from "@/components/palette";
import { FocusTimer } from "@/components/focus-timer";

/**
 * Geist and Geist Mono are a designed superfamily — same skeleton, same
 * proportions — which is what makes mono numerals sit beside sans labels
 * without looking bolted on. Both are loaded as variable fonts, so weights
 * off the usual 100-step grid are available: dark text on a dark ground wants
 * roughly half a step more weight than the same text on white.
 */
const sans = Geist({ variable: "--font-sans-face", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-mono-face", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Uni Planner",
  description: "Fall 2026 — courses, deadlines and where the weeks actually go.",
  applicationName: "Uni Planner",
  appleWebApp: {
    capable: true,
    title: "Uni Planner",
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
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Sky />
        {/* Outside Providers on purpose: the data adapter has to be chosen
            before the bootstrap runs, or a signed-in user gets seeded into
            IndexedDB and then switched to an empty cloud. */}
        <AuthGate>
          <Providers>
            <AppShell>{children}</AppShell>
            <CommandPalette />
            <FocusTimer />
          </Providers>
        </AuthGate>
      </body>
    </html>
  );
}
