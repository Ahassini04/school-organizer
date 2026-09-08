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
            // Centred, and a flex column so the body scrolls while the title
            // and footer stay put — a tall form used to scroll the whole card,
            // taking its own Save button off screen.
            "glass-menu fixed top-1/2 left-1/2 z-50 flex max-h-[85vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[var(--radius-lg)] data-[state=open]:animate-[pop_.16s_cubic-bezier(.2,.9,.3,1)]",
            wide ? "max-w-[620px]" : "max-w-[440px]",
          )}
        >
          {/* Header and footer are shrink-0; only the body scrolls, so a long
              form can never push its own Save button out of the card. */}
          <div className="shrink-0 px-5 pt-5 pb-1">
            <RD.Title className="text-lead font-semibold tracking-tight">
              {title}
            </RD.Title>
            {description ? (
              <RD.Description className="text-muted text-meta mt-1">
                {description}
              </RD.Description>
            ) : (
              <RD.Description className="sr-only">{title}</RD.Description>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
            {children}
          </div>

          {footer && (
            <div className="border-line flex shrink-0 items-center justify-end gap-2 border-t px-5 py-4">
              {footer}
            </div>
          )}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}

export const DialogClose = RD.Close;
