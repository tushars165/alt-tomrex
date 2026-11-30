import type { Brand } from "@/lib/finance";

export function CardBrand({ brand }: { brand: Brand }) {
  return brand === "Visa"
    ? <span className="rounded bg-primary px-1.5 py-0.5 font-display text-xs font-black italic tracking-wider text-primary-foreground">VISA</span>
    : <span className="inline-flex items-center" aria-label="Mastercard"><span className="h-4 w-4 rounded-full bg-destructive" /><span className="-ml-1.5 h-4 w-4 rounded-full bg-warning opacity-90" /></span>;
}
