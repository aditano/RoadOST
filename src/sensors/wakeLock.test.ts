import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreenWakeLock, type WakeLockSentinelLike } from "./wakeLock";

const createSentinel = (): WakeLockSentinelLike & {
  release: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
} => {
  const listeners = new Map<string, Set<() => void>>();
  const sentinel = {
    released: false,
    release: vi.fn(async () => {
      sentinel.released = true;
      listeners.get("release")?.forEach((listener) => listener());
    }),
    addEventListener: vi.fn((type: string, listener: () => void) => {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    })
  };
  return sentinel as WakeLockSentinelLike & {
    release: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
  };
};

describe("ScreenWakeLock", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("requests a screen wake lock when acquire is called", async () => {
    const sentinel = createSentinel();
    const request = vi.fn(async (_type: "screen") => sentinel);
    const lock = new ScreenWakeLock({
      wakeLock: { request },
      document: { visibilityState: "visible", addEventListener: vi.fn(), removeEventListener: vi.fn() }
    });

    const acquired = await lock.acquire();

    expect(acquired).toBe(true);
    expect(request).toHaveBeenCalledWith("screen");
    expect(lock.isHeld()).toBe(true);
  });

  it("releases the wake lock on release()", async () => {
    const sentinel = createSentinel();
    const request = vi.fn(async (_type: "screen") => sentinel);
    const lock = new ScreenWakeLock({
      wakeLock: { request },
      document: { visibilityState: "visible", addEventListener: vi.fn(), removeEventListener: vi.fn() }
    });

    await lock.acquire();
    await lock.release();

    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(lock.isHeld()).toBe(false);
  });

  it("re-acquires on visibilitychange when still desired and document is visible", async () => {
    const first = createSentinel();
    const second = createSentinel();
    const request = vi
      .fn(async (_type: "screen") => first)
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const visibilityHandlers: Array<() => void> = [];
    const documentLike = {
      visibilityState: "visible" as DocumentVisibilityState,
      addEventListener: vi.fn((type: string, handler: () => void) => {
        if (type === "visibilitychange") {
          visibilityHandlers.push(handler);
        }
      }),
      removeEventListener: vi.fn()
    };
    const lock = new ScreenWakeLock({
      wakeLock: { request },
      document: documentLike
    });

    await lock.acquire();
    first.released = true;
    documentLike.visibilityState = "visible";
    visibilityHandlers.forEach((handler) => handler());
    await Promise.resolve();
    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(2);
    expect(lock.isHeld()).toBe(true);
  });

  it("does not re-acquire after intentional release", async () => {
    const sentinel = createSentinel();
    const request = vi.fn(async (_type: "screen") => sentinel);
    const visibilityHandlers: Array<() => void> = [];
    const documentLike = {
      visibilityState: "visible" as DocumentVisibilityState,
      addEventListener: vi.fn((type: string, handler: () => void) => {
        if (type === "visibilitychange") {
          visibilityHandlers.push(handler);
        }
      }),
      removeEventListener: vi.fn()
    };
    const lock = new ScreenWakeLock({
      wakeLock: { request },
      document: documentLike
    });

    await lock.acquire();
    await lock.release();
    documentLike.visibilityState = "visible";
    visibilityHandlers.forEach((handler) => handler());
    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(1);
    expect(lock.isHeld()).toBe(false);
  });

  it("returns false when Wake Lock API is unavailable", async () => {
    const lock = new ScreenWakeLock({
      wakeLock: null,
      document: { visibilityState: "visible", addEventListener: vi.fn(), removeEventListener: vi.fn() }
    });

    expect(await lock.acquire()).toBe(false);
    expect(lock.isHeld()).toBe(false);
  });
});
