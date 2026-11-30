import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { toast } from "sonner";
import { AccessDenied } from "@/components/AccessDenied";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { NAV_ITEMS, visibleNav } from "@/lib/personas";

export const Route = createFileRoute("/$section")({
  loader: ({ params }) => {
    const item = NAV_ITEMS.find((i) => i.slug && i.slug === params.section);
    if (!item) throw notFound();
    return { title: item.title };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Section"} — ALT-TOMREX` },
      { name: "description", content: `${loaderData?.title ?? "Section"} in the ALT-TOMREX reentry portal.` },
      { property: "og:title", content: `${loaderData?.title ?? "Section"} — ALT-TOMREX` },
      { property: "og:description", content: "ALT-TOMREX reentry and supervision portal." },
    ],
  }),
  component: SectionPage,
});

function SectionPage() {
  const { section } = Route.useParams();
  return <AppShell><Section slug={section} /></AppShell>;
}

function Section({ slug }: { slug: string }) {
  const s = useSession();
  const item = NAV_ITEMS.find((i) => i.slug === slug)!;
  const allowed = visibleNav(s.persona).some((i) => i.slug === slug);
  if (!allowed) return <AccessDenied />;
  return (
    <div className="space-y-6">
      <PageHeader title={item.title} />
      <EmptyState variant="page" icon={item.icon} title={`No ${item.title.toLowerCase()} yet`} description="When something is recorded, it will show up here." action={<Button asChild variant="outline"><Link to="/">Back to dashboard</Link></Button>} />
      {slug === "wallet" && (
        <Button size="lg" className="kiosk-target" disabled={!s.persona.makePaymentEnabled}
          onClick={() => { s.audit("payment:attempt"); toast.success("Payment submitted (demo)"); }}>
          {s.persona.makePaymentEnabled ? "Make Payment" : "Payments disabled in this mode"}
        </Button>
      )}
    </div>
  );
}
