"use client";

import { cn, TONE_COLOR } from "@/lib/ui";

export function SectionLabel({
  children,
  right,
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <h2 className="label whitespace-nowrap">{children}</h2>
      <span className="bg-line h-px flex-1" />
      {right}
    </div>
  );
}

export function Panel({
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("panel p-4", className)} {...rest}>
      {children}
    </div>
  );
}

/** A hairline meter. Deep Field has no glow, so weight carries emphasis. */
export function Meter({
  value,
  color,
  height = 4,
}: {
  value: number;
  color: string;
  height?: number;
}) {
  return (
    <div
      className="bg-track w-full overflow-hidden rounded-full"
      style={{ height }}
      role="presentation"
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%`, background: color }}
      />
    </div>
  );
}

export function Dot({ color }: { color: string }) {
  return (
    <span
      className="inline-block size-2 shrink-0 rounded-full"
      style={{ background: color }}
      aria-hidden="true"
    />
  );
}

export function Chip({
  children,
  color,
  className,
}: {
  children: React.ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "num inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] tracking-wide",
        className,
      )}
      style={{
        borderColor: color
          ? `color-mix(in srgb, ${color} 40%, transparent)`
          : "var(--line)",
        color: color ?? "var(--muted)",
      }}
    >
      {children}
    </span>
  );
}

export function ToneText({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "danger" | "none";
  children: React.ReactNode;
}) {
  return (
    <span className="num text-[11px]" style={{ color: TONE_COLOR[tone] }}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-line text-faint rounded-[6px] border border-dashed px-4 py-6 text-center text-[12px]">
      {children}
    </p>
  );
}

export function Stat({
  value,
  label,
  tone,
}: {
  value: string | number;
  label: string;
  tone?: string;
}) {
  return (
    <div>
      <p
        className="num text-[26px] leading-none font-semibold"
        style={{ color: tone ?? "var(--ink)" }}
      >
        {value}
      </p>
      <p className="label mt-1.5">{label}</p>
    </div>
  );
}
