import { describe, expect, it } from "vitest";
import { energySourceLabel, lightSourceLabel, sourceLabel } from "./hudLabels";

describe("hudLabels", () => {
  it("labels matching energy sources with the shared state", () => {
    expect(energySourceLabel("live", "live")).toBe("Live");
    expect(energySourceLabel("sim", "sim")).toBe("Sim");
    expect(energySourceLabel("missing", "missing")).toBe("Missing");
  });

  it("labels mixed geo and motion energy as Mixed", () => {
    expect(energySourceLabel("live", "sim")).toBe("Mixed");
    expect(energySourceLabel("sim", "live")).toBe("Mixed");
  });

  it("falls back to the available energy input when one source is missing", () => {
    expect(energySourceLabel("live", "missing")).toBe("Live");
    expect(energySourceLabel("missing", "sim")).toBe("Sim");
  });

  it("labels estimated lux as Est. when ALS is missing", () => {
    expect(lightSourceLabel("missing", 4200)).toBe("Est.");
    expect(lightSourceLabel("missing", null)).toBe("Missing");
    expect(lightSourceLabel("live", 4200)).toBe("Live");
    expect(lightSourceLabel("sim", 100)).toBe("Sim");
  });

  it("keeps exhaustive source labels", () => {
    expect(sourceLabel("live")).toBe("Live");
  });
});
