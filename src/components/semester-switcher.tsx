"use client";

import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronsUpDown, Pencil, Plus } from "lucide-react";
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
            className="group flex items-center gap-2 rounded-[8px] border border-transparent px-2.5 py-1.5 transition-colors hover:border-[rgba(190,216,255,0.16)] hover:bg-[rgba(127,178,255,0.14)] data-[state=open]:border-[rgba(190,216,255,0.2)] data-[state=open]:bg-[rgba(127,178,255,0.18)]"
            aria-label={`Semester: ${s.semester.name}. Switch or add a semester.`}
            title="Switch semester"
          >
            <span className="text-lead font-medium tracking-tight">
              {s.semester.name}
            </span>
            {/* Up-and-down chevrons, not a single caret: a caret reads as
                "expands", this reads as "switches between things". */}
            <ChevronsUpDown
              className="text-muted group-hover:text-ink size-3.5 shrink-0 transition-colors"
              strokeWidth={2.25}
              aria-hidden="true"
            />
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
                    "data-[highlighted]:bg-[rgba(127,178,255,0.16)]",
                  )}
                >
                  <Check
                    className={cn(
                      "size-3.5 shrink-0",
                      current ? "text-[var(--info)]" : "opacity-0",
                    )}
                    strokeWidth={2.5}
                    aria-hidden="true"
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
                    className="text-faint hover:text-ink shrink-0 rounded-[4px] p-1.5 transition-colors hover:bg-[rgba(127,178,255,0.16)]"
                    aria-label={`Edit ${sem.name}`}
                    title={`Edit ${sem.name}`}
                  >
                    <Pencil className="size-3" aria-hidden="true" />
                  </button>
                </DropdownMenu.Item>
              );
            })}

            <DropdownMenu.Separator className="bg-line my-1.5 h-px" />

            <DropdownMenu.Item
              onSelect={() => setEditing({})}
              className="text-body text-muted data-[highlighted]:text-ink flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 outline-none data-[highlighted]:bg-[rgba(127,178,255,0.16)]"
            >
              <Plus className="size-3.5 shrink-0" aria-hidden="true" />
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
