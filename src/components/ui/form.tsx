"use client";

import { cn } from "@/lib/ui";

const control =
  "w-full rounded-[4px] border border-line bg-sunken px-2.5 py-1.5 text-[13px] text-ink placeholder:text-faint focus:border-[var(--info)] focus:outline-none";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="text-[10.5px] text-faint">{hint}</span>}
    </label>
  );
}

export function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(control, props.className)} />;
}

export function TextArea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return (
    <textarea {...props} rows={3} className={cn(control, "resize-y", props.className)} />
  );
}

export function Select({
  options,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: { value: string; label: string }[];
}) {
  return (
    <select {...props} className={cn(control, "appearance-none", props.className)}>
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-[#0a1729]">
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Button({
  variant = "ghost",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger";
}) {
  return (
    <button
      {...props}
      className={cn(
        "rounded-[4px] border px-3 py-1.5 text-[12.5px] transition-colors disabled:opacity-40",
        variant === "primary" &&
          "border-[var(--info)] bg-[rgba(61,138,219,0.16)] text-ink hover:bg-[rgba(61,138,219,0.26)]",
        variant === "ghost" &&
          "border-line text-muted hover:border-line-strong hover:text-ink",
        variant === "danger" &&
          "border-[rgba(201,79,94,0.4)] text-[var(--danger)] hover:bg-[rgba(201,79,94,0.12)]",
        className,
      )}
    />
  );
}

/** "+ Add" affordance used at the head of every editable list. */
export function AddButton({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="num rounded-[4px] border border-dashed border-line px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-line-strong hover:text-ink"
    >
      + {children}
    </button>
  );
}

/** Local date input bound to a `YYYY-MM-DD` value. */
export function DateInput({
  value,
  onChange,
  ...rest
}: {
  value: string;
  onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <Input
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  );
}

export function TimeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Input type="time" value={value} onChange={(e) => onChange(e.target.value)} />
  );
}
