import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconTile } from "@/components/premium";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export function PageHeader({ title, subtitle, icon: Icon, filter, onFilter, children }: { title: string; subtitle?: string; icon?: LucideIcon; filter?: string; onFilter?: (v: string) => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border/60 pb-4">
      <div className="flex min-w-0 items-center gap-3.5">
        {Icon && <IconTile icon={Icon} tone="brand" size="lg" className="hidden sm:flex" />}
        <div className="min-w-0">
          <div className="mb-1.5 h-1 w-8 rounded-full bg-gradient-brand" />
          <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[13px] text-muted-foreground sm:text-sm">{subtitle}</p>}
        </div>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 text-sm sm:w-auto [&_button]:h-9 [&_button]:text-[13px]">
        {children}
        {onFilter && (
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Filter" placeholder="Filter…" value={filter} onChange={(e) => onFilter(e.target.value)} className="h-9 w-full bg-card pl-8 sm:w-56 text-[13px]" />
          </div>
        )}
      </div>
    </div>
  );
}

export const meta = (title: string, desc: string) => ({
  meta: [
    { title: `${title} — ALT-TOMREX` },
    { name: "description", content: desc },
    { property: "og:title", content: `${title} — ALT-TOMREX` },
    { property: "og:description", content: desc },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
