import { describe, expect, it } from "vitest";
import { mixRampSeconds } from "./engine";

describe("mixRampSeconds", () => {
  it("returns the normal ramp when reduced motion is off", () => {
    expect(mixRampSeconds(0.3, false)).toBe(0.3);
  });

  it("shortens ramps when reduced motion is on", () => {
    expect(mixRampSeconds(0.3, true)).toBe(0.01);
    expect(mixRampSeconds(0.12, true)).toBe(0.01);
  });
});
