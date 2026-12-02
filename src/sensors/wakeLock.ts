export type WakeLockRequest = {
  request: (type: "screen") => Promise<WakeLockSentinelLike>;
};

export type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
};

export type WakeLockDocument = {
  visibilityState: DocumentVisibilityState;
  addEventListener: (type: "visibilitychange", listener: () => void) => void;
  removeEventListener: (type: "visibilitychange", listener: () => void) => void;
};

export type ScreenWakeLockOptions = {
  wakeLock?: WakeLockRequest | null;
  document?: WakeLockDocument;
};

const defaultWakeLock = (): WakeLockRequest | null => {
  if (typeof navigator === "undefined") {
    return null;
  }
  const api = (navigator as Navigator & { wakeLock?: WakeLockRequest }).wakeLock;
  return api ?? null;
};

const defaultDocument = (): WakeLockDocument => {
  if (typeof document === "undefined") {
    return {
      visibilityState: "visible",
      addEventListener: () => undefined,
      removeEventListener: () => undefined
    };
  }
  return document;
};

/**
 * Holds a screen wake lock while the score is running.
 * Re-acquires after visibility returns when the lock is still desired.
 */
export class ScreenWakeLock {
  private readonly wakeLockApi: WakeLockRequest | null;
  private readonly doc: WakeLockDocument;
  private sentinel: WakeLockSentinelLike | null = null;
  private desired = false;
  private readonly onVisibilityChange = (): void => {
    if (!this.desired || this.doc.visibilityState !== "visible") {
      return;
    }
    void this.acquire();
  };

  constructor(options: ScreenWakeLockOptions = {}) {
    this.wakeLockApi = options.wakeLock === undefined ? defaultWakeLock() : options.wakeLock;
    this.doc = options.document ?? defaultDocument();
    this.doc.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  async acquire(): Promise<boolean> {
    this.desired = true;
    if (!this.wakeLockApi) {
      return false;
    }
    if (this.sentinel && !this.sentinel.released) {
      return true;
    }
    try {
      const sentinel = await this.wakeLockApi.request("screen");
      this.sentinel = sentinel;
      sentinel.addEventListener("release", () => {
        if (this.sentinel === sentinel) {
          this.sentinel = null;
        }
      });
      return true;
    } catch {
      this.sentinel = null;
      return false;
    }
  }

  async release(): Promise<void> {
    this.desired = false;
    const active = this.sentinel;
    this.sentinel = null;
    if (!active || active.released) {
      return;
    }
    try {
      await active.release();
    } catch {
      // Release is best-effort; Stop must still complete.
    }
  }

  isHeld(): boolean {
    return this.sentinel !== null && !this.sentinel.released;
  }

  dispose(): void {
    this.doc.removeEventListener("visibilitychange", this.onVisibilityChange);
    void this.release();
  }
}
