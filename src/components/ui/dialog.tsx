"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, onOpenAutoFocus, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      // Put the cursor in the first field without selecting its contents (the default highlights the whole value).
      onOpenAutoFocus={(e) => {
        onOpenAutoFocus?.(e);
        if (e.defaultPrevented) return;
        const field = (e.target as HTMLElement).querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])");
        if (field) { e.preventDefault(); field.focus({ preventScroll: true }); }
      }}
      className={cn(
        "fixed left-[50%] top-[50%] z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] dialog-stagger gap-5 overflow-y-auto rounded-2xl border border-border/60 bg-card p-[var(--dp)] text-card-foreground [--dp:1.5rem] sm:[--dp:1.75rem] [&_input]:h-11 [&_input]:text-base [&_input:focus-visible]:shadow-[0_0_0_4px_oklch(0.6_0.13_200/0.18)] [&_[role=combobox]]:h-11 [&_label]:font-medium shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)] duration-200 data-[state=open]:animate-dialog-pop data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
        className,
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-4 top-4 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/20 text-primary-foreground ring-1 ring-white/30 backdrop-blur-sm transition hover:scale-105 hover:bg-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 disabled:pointer-events-none">
        <X className="h-[18px] w-[18px]" aria-hidden />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({
  className, icon: Icon, children, ...props
}: React.HTMLAttributes<HTMLDivElement> & { icon?: React.ElementType }) => (
  <div
    className={cn(
      "relative -mx-[var(--dp)] -mt-[var(--dp)] overflow-hidden bg-gradient-brand px-[var(--dp)] py-4 pr-16 text-primary-foreground [&_h2]:text-primary-foreground [&_p]:text-primary-foreground/85",
      className,
    )}
    {...props}
  >
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="lines-mask absolute inset-0 bg-white/15" />
      <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/20 blur-2xl" />
      <div className="absolute -bottom-16 left-1/4 h-36 w-36 rounded-full bg-brand-deep/40 blur-2xl" />
    </div>
    <span aria-hidden className="hero-sheen" />
    <div className="relative flex items-center gap-3.5">
      {Icon && (
        <span className="animate-icon-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-primary-foreground shadow-lg ring-1 ring-white/30 backdrop-blur">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-1 text-left">{children}</div>
    </div>
  </div>
);
DialogHeader.displayName = "DialogHeader";

const PRIMARY = "[&>button:last-child:not([class*='border-input'])]";
const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "-mx-[var(--dp)] -mb-[var(--dp)] flex flex-col-reverse gap-2.5 border-t border-border/60 bg-muted/40 px-[var(--dp)] py-4 sm:flex-row sm:items-center sm:justify-end [&>button]:h-11 [&>button]:px-6 [&>button]:text-[15px]",
      // The primary (last) action: brand gradient, lift on hover, light sweep.
      `${PRIMARY}:btn-shine ${PRIMARY}:bg-gradient-brand ${PRIMARY}:shadow-lg ${PRIMARY}:shadow-accent-brand/25 ${PRIMARY}:transition ${PRIMARY}:hover:-translate-y-0.5 ${PRIMARY}:hover:shadow-xl ${PRIMARY}:active:translate-y-0`,
      className,
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("font-display text-xl font-bold leading-snug tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
