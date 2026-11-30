import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { UserSquare } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { baselinePhoto, validateBaseline } from "@/lib/stage5";
import * as portal from "@/services/portal";
import { LoadingOverlay } from "@/components/Loading";

export const Route = createFileRoute("/clientphoto/upload")({
  head: () => meta("Baseline Photo", "Upload your reference photo for check-in face matching."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const current = baselinePhoto.use();
  const [preview, setPreview] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { void portal.loadBaselinePhoto().catch(() => undefined); }, []);
  const onFile = (f: File | undefined) => {
    if (!f) return;
    const e = validateBaseline(f); setErr(e);
    if (e) { setPreview(null); return; }
    const r = new FileReader(); r.onload = () => setPreview(String(r.result)); r.readAsDataURL(f);
  };
  return (
    <div className="space-y-6">
      <LoadingOverlay show={saving} label="Checking your photo…" detail="We're making sure it shows a clear face." />
      <PageHeader title="Baseline Photo" />
      <div className="flex aspect-square w-64 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-muted">
        {preview || current ? <img src={preview ?? current!} alt="Baseline preview" className="h-full w-full object-cover" /> : <UserSquare className="h-16 w-16 text-muted-foreground" />}
      </div>
      <p className="text-sm text-muted-foreground">JPEG or PNG, up to 6 MB. Face the camera with good lighting.</p>
      <div className="flex gap-2">
        <Button variant="outline" asChild><label className="cursor-pointer">Choose photo
          <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} /></label></Button>
        <Button disabled={!preview || saving} onClick={() => {
          if (!preview) return;
          setSaving(true);
          portal.saveBaselinePhoto(preview).then(() => { setPreview(null); toast.success("Baseline photo saved"); })
            .catch((e: Error) => toast.error(e.message)).finally(() => setSaving(false));
        }}>{saving ? "Saving…" : "Save as baseline"}</Button>
      </div>
      {err && <p className="text-sm font-medium text-destructive">{err}</p>}
    </div>
  );
}
