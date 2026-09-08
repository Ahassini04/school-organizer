"use client";

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CourseCompletion } from "@/lib/completion";

const AXIS = {
  tick: { fill: "var(--muted)", fontSize: 12, fontFamily: "var(--font-mono)" },
};

function Card({ children }: { children: React.ReactNode }) {
  return <div className="glass-menu rounded-[10px] px-2.5 py-2">{children}</div>;
}

function CompletionBars({
  data,
  dataKey,
  unit,
}: {
  data: CourseCompletion[];
  dataKey: "graded" | "work";
  unit: (d: CourseCompletion) => string;
}) {
  return (
    <div className="w-full" style={{ height: Math.max(120, data.length * 46 + 30) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 52, bottom: 0, left: 0 }}
          barCategoryGap="28%"
        >
          <XAxis type="number" domain={[0, 100]} hide />
          <YAxis
            type="category"
            dataKey="code"
            axisLine={false}
            tickLine={false}
            tick={AXIS.tick}
            width={78}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.05)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as CourseCompletion;
              return (
                <Card>
                  <p className="num text-meta">
                    <span style={{ color: d.color }}>{d.code}</span>{" "}
                    <span className="text-ink">{d[dataKey]}%</span>{" "}
                    <span className="text-muted">{unit(d)}</span>
                  </p>
                </Card>
              );
            }}
          />
          {/* `background` draws the track *behind* the bar. A second <Bar>
              for the track renders as its own bar in the category and sits
              offset from the value instead of under it. */}
          <Bar
            dataKey={dataKey}
            radius={7}
            barSize={14}
            isAnimationActive={false}
            background={{ fill: "rgba(255,255,255,0.07)", radius: 7 }}
          >
            {data.map((d) => (
              <Cell key={d.code} fill={d.color} />
            ))}
            <LabelList
              dataKey={dataKey}
              position="right"
              formatter={(v) => `${v}%`}
              className="num"
              fill="var(--ink-dim)"
              fontSize={12}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AssessmentCompletion({ data }: { data: CourseCompletion[] }) {
  return (
    <CompletionBars
      data={data}
      dataKey="graded"
      unit={(d) => `of ${d.totalWeight}% graded`}
    />
  );
}

export function WorkCompletion({ data }: { data: CourseCompletion[] }) {
  return (
    <CompletionBars
      data={data}
      dataKey="work"
      unit={(d) => `${d.done}/${d.tasks} done`}
    />
  );
}
