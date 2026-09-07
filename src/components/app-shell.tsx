"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { openPalette } from "@/components/palette";
import { useIsMac } from "@/hooks/use-client";
import { cn } from "@/lib/ui";
import { fmt, nowInToronto, toISODate } from "@/lib/calendar/time";
import { FALL_2026_SEMESTER } from "@/lib/seed/uoft-fall-2026";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/calendar", label: "Calendar" },
  { href: "/board", label: "Board" },
  { href: "/timeline", label: "Timeline" },
  { href: "/courses", label: "Courses" },
  { href: "/grades", label: "Grades" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const today = toISODate(nowInToronto());
  // Resolved after hydration, so the server and client markup agree.
  const mod = useIsMac() ? "\u2318" : "Ctrl";

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1240px] flex-col px-5">
      <header className="border-line flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 border-b py-5">
        <div className="flex items-baseline gap-4">
          <Link href="/" className="text-[17px] font-semibold tracking-tight">
            Deep Field
          </Link>
          <span className="label">{FALL_2026_SEMESTER.name}</span>
        </div>
        <nav className="flex flex-wrap items-center gap-x-1 gap-y-1">
          {NAV.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-[4px] px-2.5 py-1.5 text-[13px] transition-colors",
                  active
                    ? "text-ink bg-[rgba(255,255,255,0.07)]"
                    : "text-muted hover:text-ink-dim",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3">
          <button
            onClick={openPalette}
            className="num border-line text-faint hover:border-line-strong hover:text-ink rounded-[4px] border px-2 py-1 text-[10.5px] transition-colors"
            aria-label="Open command palette"
          >
            {mod} K
          </button>
          <p className="num text-muted text-[11px]">{fmt.longDate(today)}</p>
        </div>
      </header>

      <main className="flex-1 py-7">{children}</main>

      <footer className="border-line border-t py-4">
        <p className="text-faint text-[11px]">
          Term dates seeded from UofT&rsquo;s published sessional calendar — verify
          against your own faculty, since UTM and UTSC observe a different reading week.
        </p>
      </footer>
    </div>
  );
}
