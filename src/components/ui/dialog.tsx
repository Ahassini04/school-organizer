"use client";

import * as RD from "@radix-ui/react-dialog";
import { cn } from "@/lib/ui";

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-50 bg-[rgba(2,7,14,0.72)] backdrop-blur-[2px] data-[state=open]:animate-[fade_.15s_ease-out]" />
        <RD.Content
          className={cn(
            "border-line-strong fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[8px] border bg-[#0a1729] p-5 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.9)]",
            wide ? "max-w-[620px]" : "max-w-[440px]",
          )}
        >
          <RD.Title className="text-[16px] font-semibold tracking-tight">
            {title}
          </RD.Title>
          {description ? (
            <RD.Description className="text-muted mt-1 text-[12px]">
              {description}
            </RD.Description>
          ) : (
            <RD.Description className="sr-only">{title}</RD.Description>
          )}
          <div className="mt-4 flex flex-col gap-3.5">{children}</div>
          {footer && (
            <div className="border-line mt-5 flex items-center justify-end gap-2 border-t pt-4">
              {footer}
            </div>
          )}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}

export const DialogClose = RD.Close;
