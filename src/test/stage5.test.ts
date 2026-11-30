import { describe, expect, it } from "vitest";
import {
  answeredCount, assessments, clearAllSurveyDrafts, clearSurveyDraft, formatAnswer, isComplete, isFresh, loadSurveyDraft, mapsUrl, parseSubmission,
  saveSurveyDraft, subscaleAverages, surveyErrors, surveyFieldError, surveyPayload, surveys, validateBaseline,
} from "@/lib/stage5";

describe("stage 5 rules", () => {
  it("rejects photos older than 5 minutes", () => {
    const now = Date.now();
    expect(isFresh(now - 4 * 60000, now)).toBe(true);
    expect(isFresh(now - 6 * 60000, now)).toBe(false);
  });
  it("baseline photo must be JPEG/PNG up to 6MB", () => {
    expect(validateBaseline({ type: "image/jpeg", size: 6 * 1024 * 1024 })).toBeNull();
    expect(validateBaseline({ type: "image/png", size: 6 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(validateBaseline({ type: "image/gif", size: 100 })).not.toBeNull();
  });
  it("maps link format", () => { expect(mapsUrl(39.78, -89.65)).toBe("https://www.google.com/maps/place/39.78,-89.65"); });
  it("assessment requires all answers and averages subscales", () => {
    const a = assessments[0]!;
    expect(a.questions.length).toBeGreaterThanOrEqual(10);
    const partial = { q1: 5 };
    expect(isComplete(a, partial)).toBe(false);
    const all = Object.fromEntries(a.questions.map((q) => [q.id, q.subscale === "Coping" ? 4 : 2]));
    expect(isComplete(a, all)).toBe(true);
    expect(subscaleAverages(a, all)).toMatchObject({ Coping: 4, Support: 2 });
  });
  it("survey validation and JSON payload", () => {
    const s = surveys[0]!;
    expect(Object.keys(surveyErrors(s, {}))).toContain("mood");
    const p = surveyPayload(s, { sleep: "7", meds: true }, "jdoe");
    expect(p.responses.find((r) => r.fieldId === "sleep")?.value).toBe(7);
    expect(p.responses.find((r) => r.fieldId === "meds")?.value).toBe(true);
  });
  it("survey answers: per-question errors, progress and read-back", () => {
    const s = surveys[0]!;
    const sleep = s.fields.find((f) => f.id === "sleep")!;
    expect(surveyFieldError(sleep, "")).toMatch(/required/);
    expect(surveyFieldError(sleep, "abc")).toMatch(/number/);
    expect(surveyFieldError(sleep, "-1")).toMatch(/zero or more/);
    expect(surveyFieldError(sleep, "7")).toBeNull();
    expect(answeredCount(s, { mood: "ok", sleep: "", meds: false })).toBe(1);
    expect(answeredCount(s, { mood: "ok", meds: true })).toBe(2);
    expect(formatAnswer({ type: "checkbox" }, false)).toBe("No");
    expect(formatAnswer({ type: "text" }, null)).toBe("Not answered");
    expect(formatAnswer({ type: "date" }, "2026-11-05")).toMatch(/2026/);
    const back = parseSubmission(JSON.stringify(surveyPayload(s, { mood: "ok", meds: true }, "jdoe")));
    expect(back?.values["mood"]).toBe("ok");
    expect(back?.submittedAt).toBeTruthy();
    expect(parseSubmission("not json")).toBeNull();
  });
  it("survey drafts are per user, per survey, and cleared on demand", () => {
    saveSurveyDraft("amy", "sv1", { mood: "ok" });
    expect(loadSurveyDraft("amy", "sv1")).toEqual({ mood: "ok" });
    expect(loadSurveyDraft("ben", "sv1")).toBeNull();
    clearSurveyDraft("amy", "sv1");
    expect(loadSurveyDraft("amy", "sv1")).toBeNull();
    saveSurveyDraft("amy", "sv1", { mood: "ok" }); saveSurveyDraft("ben", "sv2", { rent: "500" });
    clearAllSurveyDrafts();
    expect(loadSurveyDraft("amy", "sv1")).toBeNull();
    expect(loadSurveyDraft("ben", "sv2")).toBeNull();
  });
});
