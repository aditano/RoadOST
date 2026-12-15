import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioKeepAlive } from "./keepalive";

describe("AudioKeepAlive", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sets Media Session metadata and play/pause/stop handlers when starting", async () => {
    const setActionHandler = vi.fn();
    const mediaSession = {
      metadata: null as unknown,
      playbackState: "none",
      setActionHandler
    };
    const audio = {
      loop: false,
      muted: false,
      volume: 1,
      src: "",
      play: vi.fn(async () => undefined),
      pause: vi.fn()
    };
    const createElement = vi.fn(() => audio);
    const resume = vi.fn(async () => undefined);
    const keepAlive = new AudioKeepAlive({
      mediaSession,
      createElement: createElement as unknown as typeof document.createElement,
      getAudioContext: () => ({ state: "running", resume }),
      silentSrc: "data:audio/wav;base64,silent"
    });

    await keepAlive.start({
      onPlay: () => undefined,
      onPause: () => undefined,
      onStop: () => undefined
    });

    expect(mediaSession.metadata).toBeTruthy();
    expect(setActionHandler).toHaveBeenCalledWith("play", expect.any(Function));
    expect(setActionHandler).toHaveBeenCalledWith("pause", expect.any(Function));
    expect(setActionHandler).toHaveBeenCalledWith("stop", expect.any(Function));
    expect(audio.loop).toBe(true);
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(keepAlive.isActive()).toBe(true);
  });

  it("invokes onStop when the Media Session stop action fires", async () => {
    const handlers = new Map<string, MediaSessionActionHandler | null>();
    const setActionHandler = vi.fn(
      (action: string, handler: MediaSessionActionHandler | null) => {
        handlers.set(action, handler);
      }
    );
    const onStop = vi.fn();
    const keepAlive = new AudioKeepAlive({
      mediaSession: {
        metadata: null,
        playbackState: "none",
        setActionHandler
      },
      createElement: (() => ({
        loop: false,
        muted: false,
        volume: 1,
        src: "",
        play: vi.fn(async () => undefined),
        pause: vi.fn()
      })) as unknown as typeof document.createElement,
      getAudioContext: () => ({ state: "running", resume: vi.fn(async () => undefined) }),
      silentSrc: "data:audio/wav;base64,silent"
    });

    await keepAlive.start({ onStop });
    handlers.get("stop")?.(
      { action: "stop" } as MediaSessionActionDetails
    );

    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it("pauses the silent element and clears Media Session on stop", async () => {
    const setActionHandler = vi.fn();
    const mediaSession = {
      metadata: { title: "RoadOST" } as unknown,
      playbackState: "playing",
      setActionHandler
    };
    const audio = {
      loop: false,
      muted: false,
      volume: 1,
      src: "",
      play: vi.fn(async () => undefined),
      pause: vi.fn()
    };
    const keepAlive = new AudioKeepAlive({
      mediaSession,
      createElement: (() => audio) as unknown as typeof document.createElement,
      getAudioContext: () => ({ state: "running", resume: vi.fn(async () => undefined) }),
      silentSrc: "data:audio/wav;base64,silent"
    });

    await keepAlive.start({
      onPlay: () => undefined,
      onPause: () => undefined,
      onStop: () => undefined
    });
    keepAlive.stop();

    expect(audio.pause).toHaveBeenCalled();
    expect(mediaSession.playbackState).toBe("none");
    expect(setActionHandler).toHaveBeenCalledWith("play", null);
    expect(setActionHandler).toHaveBeenCalledWith("pause", null);
    expect(setActionHandler).toHaveBeenCalledWith("stop", null);
    expect(keepAlive.isActive()).toBe(false);
  });

  it("resumes a suspended AudioContext when visibility returns while active", async () => {
    const resume = vi.fn(async () => undefined);
    const visibilityHandlers: Array<() => void> = [];
    const audio = {
      loop: false,
      muted: false,
      volume: 1,
      src: "",
      play: vi.fn(async () => undefined),
      pause: vi.fn()
    };
    const keepAlive = new AudioKeepAlive({
      mediaSession: null,
      createElement: (() => audio) as unknown as typeof document.createElement,
      getAudioContext: () => ({ state: "suspended", resume }),
      document: {
        visibilityState: "visible",
        addEventListener: (type: string, handler: () => void) => {
          if (type === "visibilitychange") {
            visibilityHandlers.push(handler);
          }
        },
        removeEventListener: vi.fn()
      },
      silentSrc: "data:audio/wav;base64,silent"
    });

    await keepAlive.start({ onPlay: () => undefined, onPause: () => undefined });
    visibilityHandlers.forEach((handler) => handler());
    await Promise.resolve();

    expect(resume).toHaveBeenCalled();
    expect(audio.play).toHaveBeenCalledTimes(2);
  });
});
