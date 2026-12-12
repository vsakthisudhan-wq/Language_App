import { describe, expect, it } from "vitest";
import { hashString, lastNDates, localDate } from "@/lib/learning/dates";
import { BOX_INTERVAL_DAYS, MAX_BOX, boxLabel, nextBox } from "@/lib/learning/leitner";

describe("localDate", () => {
  it("uses the child's time zone, not UTC", () => {
    // 03:30 UTC on Dec 13 is still the evening of Dec 12 in Toronto.
    const t = new Date("2026-12-13T03:30:00Z");
    expect(localDate(t, "America/Toronto")).toBe("2026-12-12");
    expect(localDate(t, "UTC")).toBe("2026-12-13");
  });
  it("handles the daylight-saving change", () => {
    expect(localDate(new Date("2026-03-08T07:30:00Z"), "America/Toronto")).toBe("2026-03-08");
    expect(localDate(new Date("2026-03-08T04:30:00Z"), "America/Toronto")).toBe("2026-03-07");
  });
});

describe("lastNDates", () => {
  it("returns consecutive dates ending today, across a month end", () => {
    expect(lastNDates("2026-03-02", 4)).toEqual(["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]);
  });
});

describe("hashString", () => {
  it("is stable", () => {
    expect(hashString("2026-12-12")).toBe(hashString("2026-12-12"));
    expect(hashString("a")).not.toBe(hashString("b"));
  });
});

describe("nextBox (Leitner)", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  it("starts a new correct item in box 1, due now", () => {
    expect(nextBox(null, true, now)).toEqual({ box: 1, dueAt: now });
  });
  it("moves up one box on a correct answer, with the box's wait", () => {
    const r = nextBox(2, true, now);
    expect(r.box).toBe(3);
    expect(r.dueAt.getTime() - now.getTime()).toBe(BOX_INTERVAL_DAYS[3] * 86_400_000);
  });
  it("never goes past the top box", () => {
    expect(nextBox(MAX_BOX, true, now).box).toBe(MAX_BOX);
  });
  it("goes back to box 1 on a wrong answer", () => {
    expect(nextBox(4, false, now)).toEqual({ box: 1, dueAt: now });
  });
  it("labels boxes", () => {
    expect(boxLabel(1)).toBe("Learning");
    expect(boxLabel(3)).toBe("Getting there");
    expect(boxLabel(5)).toBe("Mastered");
  });
});
