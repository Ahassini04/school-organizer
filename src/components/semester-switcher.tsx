"use client";

import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { motion } from "motion/react";
import { useSemester } from "@/hooks/use-semester";
import { useActiveSemester } from "@/lib/active-semester";
import { SemesterEditor } from "@/components/editors/semester-editor";
import { fmt } from "@/lib/calendar/time";
import { cn } from "@/lib/ui";
import type { Semester } from "@/lib/types";

/**
 * The semester is the app's top-level scope, so it sits where a wordmark
 * normally would: naming the thing you are looking at is more useful in a
 * single-user tool than naming the tool.
 */
export function SemesterSwitcher() {
  const s = useSemester();
  const setActive = useActiveSemester((z) => z.setId);
  const [editing, setEditing] = useState<{ semester?: Semester } | null>(null);

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            className="group flex items-center gap-2 rounded-[7px] px-2.5 py-1.5 transition-colors hover:bg-[rgba(255,255,255,0.07)] data-[state=open]:bg-[rgba(255,255,255,0.09)]"
            aria-label="Switch semester"
          >
            <span className="text-lead font-medium tracking-tight">
              {s.semester.name}
            </span>
            <motion.span
              className="text-faint text-micro"
              aria-hidden="true"
              variants={{ open: { rotate: 180 }, closed: { rotate: 0 } }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
            >
              ▾
            </motion.span>
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={8}
            className="glass-menu z-50 min-w-[248px] rounded-[10px] p-1.5 data-[state=open]:animate-[pop_.16s_cubic-bezier(.2,.9,.3,1)]"
          >
            <p className="label px-2.5 pt-1.5 pb-2">Semesters</p>

            {s.semesters.map((sem) => {
              const current = sem.id === s.semester.id;
              return (
                <DropdownMenu.Item
                  key={sem.id}
                  onSelect={() => setActive(sem.id)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-[6px] px-2.5 py-2 outline-none",
                    "data-[highlighted]:bg-[rgba(255,255,255,0.09)]",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      current ? "bg-[var(--info)]" : "bg-transparent",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "text-body block truncate",
                        current ? "text-ink" : "text-ink-dim",
                      )}
                    >
                      {sem.name}
                    </span>
                    <span className="num text-faint text-micro block">
                      {fmt.full(sem.startDate)} — {fmt.full(sem.endDate)}
                    </span>
                  </span>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setEditing({ semester: sem });
                    }}
                    className="num text-faint text-micro hover:text-ink shrink-0 rounded-[4px] px-1.5 py-1"
                    aria-label={`Edit ${sem.name}`}
                  >
                    edit
                  </button>
                </DropdownMenu.Item>
              );
            })}

            <DropdownMenu.Separator className="bg-line my-1.5 h-px" />

            <DropdownMenu.Item
              onSelect={() => setEditing({})}
              className="text-body text-muted data-[highlighted]:text-ink flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 outline-none data-[highlighted]:bg-[rgba(255,255,255,0.09)]"
            >
              <span className="text-faint w-1.5 text-center">+</span>
              New semester…
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <SemesterEditor
        semester={editing?.semester}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </>
  );
}
