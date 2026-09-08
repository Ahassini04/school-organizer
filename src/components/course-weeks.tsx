"use client";

import { usePut } from "@/hooks/use-data";
import { openFile } from "@/lib/files";
import { fmt } from "@/lib/calendar/time";
import { cn } from "@/lib/ui";
import type { AcademicEvent, ISODate, Resource, ResourceKind } from "@/lib/types";

/** Columns of the matrix. Order runs the way a week is actually worked. */
const COLUMN_KINDS = new Set<ResourceKind>(["slides", "tutorial", "reading", "link"]);

function columnFor(kind: ResourceKind): ResourceKind {
  return COLUMN_KINDS.has(kind) ? kind : "link";
}

export const KIND_COLUMNS: { kind: ResourceKind; label: string }[] = [
  { kind: "slides", label: "Lecture slides" },
  { kind: "tutorial", label: "Tutorial" },
  { kind: "reading", label: "Readings" },
  { kind: "link", label: "Other" },
];

interface Week {
  weekNumber: number;
  start: ISODate;
  end: ISODate;
  isBreak: boolean;
}

/**
 * The week-by-material grid: one row per teaching week, one column per kind
 * of material. A list sorted by kind hides the question you actually ask of
 * it — "what am I missing for week 7" — which a matrix answers by looking
 * along a row for the empty cells.
 */
export function CourseWeeks({
  weeks,
  resources,
  events,
  color,
  today,
  onAdd,
  onEdit,
}: {
  weeks: Week[];
  resources: Resource[];
  events: AcademicEvent[];
  color: string;
  today: ISODate;
  onAdd: (weekId: ISODate, kind: ResourceKind) => void;
  onEdit: (resource: Resource) => void;
}) {
  const put = usePut("resources");

  /**
   * Name a week off with the event that causes it. Calling every non-teaching
   * week "reading week" was wrong — the December rows are closures.
   */
  function breakLabel(w: Week): string {
    const hit = events.find(
      (e) => e.cancelsClasses && e.startDate <= w.end && e.endDate >= w.start,
    );
    return hit?.title ?? "No classes";
  }

  // Anything added before weeks existed, or dragged out of range, still has to
  // appear somewhere — it goes in an "unfiled" row rather than vanishing.
  const filed = new Set<string>();
  const byCell = new Map<string, Resource[]>();
  for (const r of resources) {
    const week = weeks.find((w) => r.weekId && r.weekId >= w.start && r.weekId <= w.end);
    if (!week) continue;
    filed.add(r.id);
    const key = `${week.start}:${r.kind}`;
    if (!byCell.has(key)) byCell.set(key, []);
    byCell.get(key)!.push(r);
  }
  const unfiled = resources.filter((r) => !filed.has(r.id));

  return (
    <div className="panel overflow-x-auto p-0">
      <table className="w-full min-w-[860px] border-collapse text-left">
        <thead>
          <tr className="border-line border-b">
            <th className="label sticky left-0 w-[124px] px-3 py-2.5">Week</th>
            {KIND_COLUMNS.map((c) => (
              <th key={c.kind} className="label px-3 py-2.5">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => {
            const isNow = today >= w.start && today <= w.end;
            return (
              <tr
                key={w.start}
                className={cn(
                  "border-line border-b last:border-b-0",
                  w.isBreak && "bg-[rgba(201,79,94,0.05)]",
                  isNow && "bg-[rgba(61,138,219,0.07)]",
                )}
              >
                <th className="border-line border-r px-3 py-2 align-top">
                  <span
                    className={cn(
                      "num text-meta block",
                      isNow ? "font-semibold text-[var(--info)]" : "text-ink-dim",
                    )}
                  >
                    {w.isBreak ? breakLabel(w) : `Week ${w.weekNumber}`}
                  </span>
                  <span className="num text-faint text-micro">
                    {fmt.dayNum(w.start)} {fmt.monthShort(w.start)}
                  </span>
                </th>

                {KIND_COLUMNS.map((c) => {
                  const items = byCell.get(`${w.start}:${c.kind}`) ?? [];
                  return (
                    <td
                      key={c.kind}
                      className="border-line border-r px-2 py-2 align-top last:border-r-0"
                    >
                      <div className="flex flex-col gap-1">
                        {items.map((r) => (
                          <ResourceCell
                            key={r.id}
                            resource={r}
                            color={color}
                            onToggle={() => put.mutate({ ...r, isDone: !r.isDone })}
                            onEdit={() => onEdit(r)}
                          />
                        ))}
                        <button
                          onClick={() => onAdd(w.start, c.kind)}
                          className="text-faint hover:border-line-strong hover:text-ink text-micro rounded-[3px] border border-dashed border-transparent px-1 py-0.5 text-left transition-colors"
                          aria-label={`Add ${c.label} for ${w.isBreak ? breakLabel(w) : `week ${w.weekNumber}`}`}
                        >
                          +
                        </button>
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}

          {unfiled.length > 0 && (
            <tr className="border-line border-t">
              <th className="border-line text-muted border-r px-3 py-2 align-top">
                <span className="num text-meta block">Unfiled</span>
                <span className="num text-faint text-micro">no week set</span>
              </th>
              {KIND_COLUMNS.map((c) => (
                <td
                  key={c.kind}
                  className="border-line border-r px-2 py-2 align-top last:border-r-0"
                >
                  <div className="flex flex-col gap-1">
                    {unfiled
                      .filter((r) => columnFor(r.kind) === c.kind)
                      .map((r) => (
                        <ResourceCell
                          key={r.id}
                          resource={r}
                          color={color}
                          onToggle={() => put.mutate({ ...r, isDone: !r.isDone })}
                          onEdit={() => onEdit(r)}
                        />
                      ))}
                  </div>
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function ResourceCell({
  resource,
  color,
  onToggle,
  onEdit,
}: {
  resource: Resource;
  color: string;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const r = resource;
  return (
    <div className="group flex items-start gap-1.5">
      <button
        onClick={onToggle}
        aria-label={r.isDone ? `Mark ${r.title} not done` : `Mark ${r.title} done`}
        className="mt-[3px] grid size-3 shrink-0 place-items-center rounded-[2px] border transition-colors"
        style={{
          borderColor: r.isDone ? color : "var(--line-strong)",
          background: r.isDone ? color : "transparent",
        }}
      >
        {r.isDone && (
          <svg viewBox="0 0 10 8" className="size-2" aria-hidden="true">
            <path
              d="M1 4l2.5 2.5L9 1"
              fill="none"
              stroke="var(--ground)"
              strokeWidth="2.5"
            />
          </svg>
        )}
      </button>

      <button
        onClick={onEdit}
        className={cn(
          "text-meta min-w-0 flex-1 truncate text-left hover:text-[var(--info)]",
          r.isDone && "text-faint line-through",
        )}
        title={r.title}
      >
        {r.title}
      </button>

      {r.fileId && (
        <button
          onClick={() => openFile(r.fileId!)}
          title="Open the attached file"
          aria-label={`Open the file attached to ${r.title}`}
          className="num text-faint text-micro shrink-0 hover:text-[var(--info)]"
        >
          ↓
        </button>
      )}
      {r.url && (
        <a
          href={r.url}
          target="_blank"
          rel="noreferrer noopener"
          title={r.url}
          aria-label={`Open the link for ${r.title}`}
          className="num text-faint text-micro shrink-0 hover:text-[var(--info)]"
        >
          ↗
        </a>
      )}
    </div>
  );
}
