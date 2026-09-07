"use client";

import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Course, Task, TaskStatus } from "@/lib/types";
import type { WeekLoad } from "@/lib/workload";
import { ACCENT_VAR, STATUS_LABEL, STATUS_ORDER } from "@/lib/ui";

const AXIS = {
  stroke: "var(--line)",
  tick: { fill: "var(--muted)", fontSize: 10, fontFamily: "var(--font-mono)" },
};

/** Deep Field has no glow, so the tooltip is a plain hairline card. */
function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-line-strong rounded-[4px] border bg-[#0a1729] px-2.5 py-2">
      {children}
    </div>
  );
}

/**
 * Hours of work due each week, stacked by course, with hours actually logged
 * drawn over the top. The gap between the two is the honest picture of a term.
 */
export function WorkloadChart({
  data,
  courses,
}: {
  data: WeekLoad[];
  courses: Course[];
}) {
  return (
    <div className="h-[190px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -22 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={{ stroke: AXIS.stroke }}
            tickLine={false}
            tick={AXIS.tick}
          />
          <YAxis axisLine={false} tickLine={false} tick={AXIS.tick} width={44} unit="h" />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <Card>
                  <p className="label mb-1.5">{label}</p>
                  {payload.map((p) => (
                    <p key={p.dataKey as string} className="num text-[11px]">
                      <span style={{ color: p.color }}>■</span>{" "}
                      <span className="text-muted">{p.name}</span>{" "}
                      <span className="text-ink">{p.value}h</span>
                    </p>
                  ))}
                </Card>
              );
            }}
          />
          {courses.map((c, i) => (
            <Bar
              key={c.id}
              dataKey={`byCourse.${c.id}`}
              name={c.code}
              stackId="load"
              fill={ACCENT_VAR[c.accent]}
              fillOpacity={0.85}
              radius={i === courses.length - 1 ? [2, 2, 0, 0] : undefined}
              isAnimationActive={false}
            />
          ))}
          <Line
            type="monotone"
            dataKey="logged"
            name="logged"
            stroke="var(--ink-dim)"
            strokeWidth={1.5}
            strokeDasharray="3 3"
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Status colour is semantic, never a course accent — "blocked" has to mean
 * the same thing on every chart in the app.
 */
const STATUS_COLOR: Record<TaskStatus, string> = {
  backlog: "var(--faint)",
  todo: "var(--muted)",
  in_progress: "var(--info)",
  blocked: "var(--danger)",
  done: "var(--ok)",
};

export function StatusDonut({ tasks }: { tasks: Task[] }) {
  const data = STATUS_ORDER.map((status) => ({
    status,
    name: STATUS_LABEL[status],
    value: tasks.filter((t) => t.status === status).length,
  })).filter((d) => d.value > 0);

  const done = tasks.filter((t) => t.status === "done").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[132px] w-[132px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              innerRadius={44}
              outerRadius={62}
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.status} fill={STATUS_COLOR[d.status]} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0];
                return (
                  <Card>
                    <p className="num text-[11px]">
                      <span className="text-muted">{p.name}</span>{" "}
                      <span className="text-ink">{p.value}</span>
                    </p>
                  </Card>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <p className="num text-[19px] leading-none font-semibold">{pct}%</p>
          <p className="label mt-1">done</p>
        </div>
      </div>
      <ul className="flex min-w-0 flex-col gap-1.5">
        {data.map((d) => (
          <li key={d.status} className="flex items-center gap-2">
            <span
              className="size-2 shrink-0 rounded-[1px]"
              style={{ background: STATUS_COLOR[d.status] }}
            />
            <span className="text-ink-dim text-[12px]">{d.name}</span>
            <span className="num text-muted ml-auto text-[11px]">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
