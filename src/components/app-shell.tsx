"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { openPalette } from "@/components/palette";
import { SemesterSwitcher } from "@/components/semester-switcher";
import { useIsMac } from "@/hooks/use-client";
import { cn } from "@/lib/ui";
import { fmt, nowInToronto, toISODate } from "@/lib/calendar/time";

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
  const mod = useIsMac() ? "⌘" : "Ctrl";

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1240px] flex-col px-5">
      {/* The bar floats over the sky and stays put while the page scrolls,
          which is what makes the glass worth having — there is always
          something moving behind it. */}
      <header className="sticky top-3 z-40 mt-3 mb-2">
        <div className="glass flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[12px] px-2.5 py-2">
          <SemesterSwitcher />

          <nav className="flex flex-wrap items-center gap-0.5">
            {NAV.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "text-body relative rounded-[7px] px-3 py-1.5 transition-colors duration-150",
                    active ? "text-ink" : "text-muted hover:text-ink-dim",
                  )}
                >
                  {/* One shared layoutId, so the pill slides between items
                      instead of cross-fading. */}
                  {active && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 rounded-[7px] bg-[rgba(255,255,255,0.11)] shadow-[inset_0_1px_0_rgba(214,232,255,0.18)]"
                      transition={{
                        type: "spring",
                        stiffness: 480,
                        damping: 38,
                        mass: 0.7,
                      }}
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 pr-1">
            <button
              onClick={openPalette}
              className="num text-faint text-micro hover:border-line-strong hover:text-ink rounded-[6px] border border-[rgba(170,200,245,0.18)] px-2 py-1 transition-colors"
              aria-label="Open command palette"
            >
              {mod} K
            </button>
            <p className="num text-muted text-micro hidden lg:block">
              {fmt.longDate(today)}
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 py-6">{children}</main>

      <footer className="border-line border-t py-4">
        <p className="text-faint text-micro">
          Term dates seeded from UofT&rsquo;s published sessional calendar &mdash; verify
          against your own faculty, since UTM and UTSC observe a different reading week.
        </p>
      </footer>
    </div>
  );
}
