import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Loader2, MapPin, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { baselinePhoto, checkins, isFresh } from "@/lib/stage5";
import { advisoryText, type Advisory } from "@/lib/face-match";
import { LoadingOverlay } from "@/components/Loading";
import * as portal from "@/services/portal";

export const Route = createFileRoute("/checkin/capture")({
  head: () => meta("New Check-In", "Capture a live photo and GPS location to check in."),
  component: () => <AppShell><Page /></AppShell>,
});

type Geo = { lat: number; lng: number; accuracy: number };

function Page() {
  const s = useSession();
  const baseline = baselinePhoto.use();
  useEffect(() => { void portal.loadBaselinePhoto().catch(() => undefined); }, []);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [photo, setPhoto] = useState<{ url: string; takenAt: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [geoErr, setGeoErr] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ match: number; ok: boolean; advisory?: Advisory | undefined } | null>(null);

  const stopCam = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCamOn(false); };
  useEffect(() => stopCam, []);

  const startCam = async () => {
    setErr(null);
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = st; setCamOn(true);
      requestAnimationFrame(() => { if (videoRef.current) { videoRef.current.srcObject = st; void videoRef.current.play(); } });
    } catch { setErr("Camera unavailable. Allow camera access or upload a photo instead."); }
  };
  const snap = () => {
    const v = videoRef.current; if (!v) return;
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    setPhoto({ url: c.toDataURL("image/jpeg", 0.85), takenAt: Date.now() }); stopCam();
  };
  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (!isFresh(f.lastModified)) { setPhoto(null); setErr("This photo is older than 5 minutes. Take a new photo."); return; }
    setErr(null); setPhoto({ url: URL.createObjectURL(f), takenAt: f.lastModified });
  };
  const locate = () => {
    if (!("geolocation" in navigator)) return setGeoErr("Location is not supported on this device.");
    setGeoBusy(true); setGeoErr(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }); setGeoBusy(false); },
      (e) => { setGeoErr(e.message || "Could not get location."); setGeoBusy(false); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };
  const submit = () => {
    if (!photo || !geo) return;
    if (!isFresh(photo.takenAt)) return setErr("Photo expired (older than 5 minutes). Take a new one.");
    setBusy(true);
    if (s.live || s.authMode === "supabase") {
      fetch(photo.url).then((r) => r.blob()).then((b) => portal.submitCheckIn(b, geo)).then((r) => {
        const ok = !!r?.ok; setResult({ match: 0, ok, advisory: r?.advisory }); s.audit("checkin:submit");
        toast[ok ? "success" : "warning"](r?.message || (ok ? "Check-in verified" : "Check-in recorded for staff review"));
        void portal.loadCheckIns().catch(() => undefined);
      }).catch((e: Error) => { setErr(e.message); toast.error(e.message); }).finally(() => setBusy(false));
      return;
    }
    setTimeout(() => {
      const match = baseline ? 88 + Math.round(Math.random() * 11) : 0;
      const ok = match >= 90;
      checkins.set([{ id: `ck${Date.now()}`, at: new Date().toISOString(), ...geo, match, result: ok ? "Verified" : "Review" }, ...checkins.get()]);
      s.audit("checkin:submit");
      setResult({ match, ok }); setBusy(false);
      toast[ok ? "success" : "warning"](ok ? "Check-in verified" : "Check-in recorded for staff review");
    }, 1800);
  };

  return (
    <div className="space-y-6">
      <LoadingOverlay show={busy} label="Comparing your photo…" detail="This can take a few seconds the first time." />
      <PageHeader title="New Check-In"><Button variant="outline" asChild><Link to="/checkin/history">History</Link></Button></PageHeader>
      {!baseline && <Alert><AlertTitle>No baseline photo</AlertTitle><AlertDescription>Facial comparison needs a reference photo. <Link to="/clientphoto/upload" className="underline">Upload one</Link>.</AlertDescription></Alert>}

      <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="space-y-3 rounded-2xl border border-border/60 bg-card shadow-card overflow-hidden p-5">
        <h2 className="font-display text-lg font-bold">1. Photo</h2>
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-md bg-muted">
          {camOn ? <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
            : photo ? <img src={photo.url} alt="Check-in capture" className="h-full w-full object-cover" />
            : <Camera className="h-12 w-12 text-muted-foreground" />}
        </div>
        <div className="flex flex-wrap gap-2">
          {camOn ? <Button onClick={snap}><Camera /> Take photo</Button> : <Button onClick={startCam}><Camera /> {photo ? "Retake with camera" : "Start camera"}</Button>}
          <Button variant="outline" asChild><label className="cursor-pointer"><Upload /> Upload photo
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} /></label></Button>
        </div>
        <p className="text-xs text-muted-foreground">Photos must be taken within the last 5 minutes.</p>
        {err && <p className="text-sm font-medium text-destructive">{err}</p>}
      </section>

      <section className="space-y-3 rounded-2xl border border-border/60 bg-card shadow-card overflow-hidden p-5">
        <h2 className="font-display text-lg font-bold">2. Location</h2>
        <Button variant="outline" onClick={locate} disabled={geoBusy}>{geoBusy ? <Loader2 className="animate-spin" /> : <MapPin />} Get my location</Button>
        {geo && <dl className="grid grid-cols-3 gap-2 text-sm">
          <div><dt className="text-muted-foreground">Latitude</dt><dd className="font-mono">{geo.lat.toFixed(6)}</dd></div>
          <div><dt className="text-muted-foreground">Longitude</dt><dd className="font-mono">{geo.lng.toFixed(6)}</dd></div>
          <div><dt className="text-muted-foreground">Accuracy</dt><dd className="font-mono">±{geo.accuracy} m</dd></div>
        </dl>}
        {geoErr && <p className="text-sm font-medium text-destructive">{geoErr}</p>}
      </section>
      </div>

      <Button size="lg" className="w-full" disabled={!photo || !geo || busy} onClick={submit}>
        {busy ? <><Loader2 className="animate-spin" /> Comparing face…</> : "Submit Check-In"}
      </Button>
      {result && <Alert variant={result.ok ? "default" : "destructive"}><AlertTitle>{result.ok ? "Verified" : "Sent for review"}</AlertTitle>
        <AlertDescription>{result.advisory ? advisoryText(result.advisory) : result.match ? `Face match ${result.match}%.` : baseline || s.live || s.authMode === "supabase" ? "" : "No baseline photo to compare against."} Your check-in has been recorded.</AlertDescription></Alert>}
    </div>
  );
}
