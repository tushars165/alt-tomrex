import { describe, expect, it } from "vitest";
import { MATCH_MAX_DISTANCE, UNCLEAR_MAX_DISTANCE, advisoryFromDistance, advisoryText, matchPercent, verdictFor } from "@/lib/face-match";

describe("face match scoring", () => {
  it("classifies by distance at the thresholds", () => {
    expect(verdictFor(0)).toBe("match");
    expect(verdictFor(MATCH_MAX_DISTANCE)).toBe("match");
    expect(verdictFor(MATCH_MAX_DISTANCE + 0.01)).toBe("unclear");
    expect(verdictFor(UNCLEAR_MAX_DISTANCE)).toBe("unclear");
    expect(verdictFor(UNCLEAR_MAX_DISTANCE + 0.01)).toBe("no_match");
    expect(verdictFor(1.4)).toBe("no_match");
  });
  it("turns distance into a 0-100 percentage that never rises as faces get less alike", () => {
    expect(matchPercent(0)).toBe(100);
    expect(matchPercent(MATCH_MAX_DISTANCE)).toBe(80);
    expect(matchPercent(1)).toBe(0);
    expect(matchPercent(2)).toBe(0);
    expect(matchPercent(-1)).toBe(100);
    let prev = 101;
    for (let d = 0; d <= 1.2; d += 0.01) { const p = matchPercent(d); expect(p).toBeLessThanOrEqual(prev); expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(100); prev = p; }
  });
  it("keeps a 'match' at 80% or more and a 'no match' below that", () => {
    for (const d of [0, 0.2, 0.4, 0.5]) expect(advisoryFromDistance(d)).toMatchObject({ status: "match" });
    for (const d of [0, 0.2, 0.4, 0.5]) expect(advisoryFromDistance(d).score!).toBeGreaterThanOrEqual(80);
    expect(advisoryFromDistance(0.8).status).toBe("no_match");
    expect(advisoryFromDistance(0.8).score!).toBeLessThan(40);
  });
  it("explains every status in plain words and never claims proof", () => {
    const statuses = ["match", "unclear", "no_match", "no_face", "multiple_faces", "no_baseline", "error"] as const;
    for (const status of statuses) { const t = advisoryText({ status, score: 77 }); expect(t.length).toBeGreaterThan(10); expect(t).not.toMatch(/verified|confirmed|proof/i); }
    expect(advisoryText({ status: "match", score: 93 })).toContain("93%");
    expect(advisoryText({ status: "no_face", score: null })).not.toContain("%");
    expect(advisoryText({ status: "no_match", score: 40 })).toMatch(/staff/i);
  });
});
