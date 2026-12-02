import { describe, expect, it, vi } from "vitest";
import { saveDriveOnTeardown } from "./teardown";

describe("saveDriveOnTeardown", () => {
  it("prefers stopAndSave over discard when a take is running", async () => {
    const stopAndSave = vi.fn(async () => true);
    const discard = vi.fn();

    const saved = await saveDriveOnTeardown({ stopAndSave, discard });

    expect(saved).toBe(true);
    expect(stopAndSave).toHaveBeenCalledTimes(1);
    expect(discard).not.toHaveBeenCalled();
  });

  it("falls back to discard when stopAndSave throws", async () => {
    const stopAndSave = vi.fn(async () => {
      throw new Error("recorder failed");
    });
    const discard = vi.fn();

    const saved = await saveDriveOnTeardown({ stopAndSave, discard });

    expect(saved).toBe(false);
    expect(discard).toHaveBeenCalledTimes(1);
  });
});
