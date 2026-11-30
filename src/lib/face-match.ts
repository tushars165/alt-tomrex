import type * as FaceApi from "@vladmandic/face-api";

/**
 * Advisory face comparison, run entirely on the user's device (photos are not sent anywhere for this).
 * It is a hint for staff and feedback for the user. It is NOT proof of identity: the official check-in result is
 * set by staff or a trusted server, never by this code.
 */
export type AdvisoryStatus = "match" | "unclear" | "no_match" | "no_face" | "multiple_faces" | "no_baseline" | "error";
export interface Advisory { status: AdvisoryStatus; score: number | null }

/** Distances between face descriptors: smaller is more alike. 0.6 is the library's usual "same person" ceiling. */
export const MATCH_MAX_DISTANCE = 0.5;
export const UNCLEAR_MAX_DISTANCE = 0.6;

export function verdictFor(distance: number): "match" | "unclear" | "no_match" {
  return distance <= MATCH_MAX_DISTANCE ? "match" : distance <= UNCLEAR_MAX_DISTANCE ? "unclear" : "no_match";
}

/** 0-100 for display: a "match" distance lands at 80-100, anything toward 1.0 falls to 0. Always falls as distance rises. */
export function matchPercent(distance: number): number {
  const d = Math.max(0, distance);
  const pct = d <= MATCH_MAX_DISTANCE ? 100 - (d / MATCH_MAX_DISTANCE) * 20 : 80 - ((d - MATCH_MAX_DISTANCE) / 0.5) * 80;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export const advisoryFromDistance = (distance: number): Advisory => ({ status: verdictFor(distance), score: matchPercent(distance) });

/** One-line explanation for the user. */
export function advisoryText(a: Advisory): string {
  const s = a.score != null ? ` (${a.score}%)` : "";
  switch (a.status) {
    case "match": return `Your photo looks like your baseline photo${s}.`;
    case "unclear": return `We couldn't be sure your photo matches your baseline photo${s}. Staff will take a look.`;
    case "no_match": return `Your photo doesn't look like your baseline photo${s}. Staff will take a look.`;
    case "no_face": return "We couldn't see a face in your photo. Staff will take a look.";
    case "multiple_faces": return "More than one face was in your photo. Staff will take a look.";
    case "no_baseline": return "You don't have a baseline photo yet, so your photo couldn't be compared.";
    default: return "We couldn't compare your photo this time. Staff will take a look.";
  }
}

// ---------- Model loading and detection (browser only) ----------
const MODEL_URL = "/models";
let api: Promise<typeof FaceApi> | null = null;

/** Loads the library and its three model files once, on first use, so the rest of the app stays light. */
export function loadFaceApi(): Promise<typeof FaceApi> {
  api ??= (async () => {
    const faceapi = await import("@vladmandic/face-api");
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
    return faceapi;
  })().catch((e) => { api = null; throw e; }); // let a later attempt retry
  return api;
}

async function toImage(src: Blob | string): Promise<{ img: HTMLImageElement; release: () => void }> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error("Could not read the photo.")); img.src = url; });
  return { img, release: () => { if (typeof src !== "string") URL.revokeObjectURL(url); } };
}

async function detect(faceapi: typeof FaceApi, img: HTMLImageElement) {
  return faceapi.detectAllFaces(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 })).withFaceLandmarks(true).withFaceDescriptors();
}

/** How many faces are in a photo. Throws if the models cannot load (callers decide whether that blocks them). */
export async function countFaces(photo: Blob | string): Promise<number> {
  const faceapi = await loadFaceApi();
  const { img, release } = await toImage(photo);
  try { return (await detect(faceapi, img)).length; } finally { release(); }
}

/** Compares a check-in photo with the baseline photo. Never throws: problems become status "error". */
export async function compareFaces(checkin: Blob | string, baseline: Blob | string): Promise<Advisory> {
  try {
    const faceapi = await loadFaceApi();
    const a = await toImage(checkin), b = await toImage(baseline);
    try {
      const [fa, fb] = await Promise.all([detect(faceapi, a.img), detect(faceapi, b.img)]);
      if (fa.length === 0) return { status: "no_face", score: null };
      if (fa.length > 1) return { status: "multiple_faces", score: null };
      if (fb.length !== 1) return { status: "error", score: null };
      return advisoryFromDistance(faceapi.euclideanDistance(fa[0]!.descriptor, fb[0]!.descriptor));
    } finally { a.release(); b.release(); }
  } catch { return { status: "error", score: null }; }
}
