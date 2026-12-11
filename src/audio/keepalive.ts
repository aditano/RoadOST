export type MediaSessionLike = {
  metadata: unknown;
  playbackState: MediaSessionPlaybackState | string;
  setActionHandler: (
    action: MediaSessionAction | "play" | "pause" | "stop",
    handler: MediaSessionActionHandler | null
  ) => void;
};

export type KeepAliveAudioElement = {
  loop: boolean;
  muted: boolean;
  volume: number;
  src: string;
  play: () => Promise<void>;
  pause: () => void;
};

export type KeepAliveDocument = {
  visibilityState: DocumentVisibilityState;
  addEventListener: (type: "visibilitychange", listener: () => void) => void;
  removeEventListener: (type: "visibilitychange", listener: () => void) => void;
};

export type KeepAliveAudioContext = {
  state: AudioContextState | string;
  resume: () => Promise<void>;
};

export type AudioKeepAliveOptions = {
  mediaSession?: MediaSessionLike | null;
  createElement?: (tagName: "audio") => KeepAliveAudioElement;
  getAudioContext?: () => KeepAliveAudioContext | null;
  document?: KeepAliveDocument;
  silentSrc?: string;
};

export type AudioKeepAliveHandlers = {
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
};

// Minimal valid WAV (tiny silent buffer) as a data URI. Keeps an HTMLMediaElement
// "playing" so iOS is more likely to treat the tab as active media.
const DEFAULT_SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=";

const defaultMediaSession = (): MediaSessionLike | null => {
  if (typeof navigator === "undefined") {
    return null;
  }
  return (navigator as Navigator & { mediaSession?: MediaSessionLike }).mediaSession ?? null;
};

const defaultCreateElement = (tagName: "audio"): KeepAliveAudioElement => {
  if (typeof document === "undefined") {
    return {
      loop: false,
      muted: false,
      volume: 1,
      src: "",
      play: async () => undefined,
      pause: () => undefined
    };
  }
  return document.createElement(tagName);
};

const defaultDocument = (): KeepAliveDocument => {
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
 * Best-effort keep-alive for Web Audio on mobile Safari.
 * Uses Media Session metadata/handlers plus a looping silent HTML audio element,
 * and resumes the AudioContext when the page becomes visible again.
 *
 * Honest limit: iOS can still suspend Web Audio when the phone locks or the tab
 * stays backgrounded. This improves odds; it does not guarantee lock-screen audio.
 */
export class AudioKeepAlive {
  private readonly mediaSession: MediaSessionLike | null;
  private readonly createElement: (tagName: "audio") => KeepAliveAudioElement;
  private readonly getAudioContext: () => KeepAliveAudioContext | null;
  private readonly doc: KeepAliveDocument;
  private readonly silentSrc: string;
  private element: KeepAliveAudioElement | null = null;
  private active = false;
  private handlers: AudioKeepAliveHandlers = {};

  private readonly onVisibilityChange = (): void => {
    if (!this.active || this.doc.visibilityState !== "visible") {
      return;
    }
    void this.resumeContextAndElement();
  };

  constructor(options: AudioKeepAliveOptions = {}) {
    this.mediaSession =
      options.mediaSession === undefined ? defaultMediaSession() : options.mediaSession;
    this.createElement = options.createElement ?? defaultCreateElement;
    this.getAudioContext = options.getAudioContext ?? (() => null);
    this.doc = options.document ?? defaultDocument();
    this.silentSrc = options.silentSrc ?? DEFAULT_SILENT_WAV;
    this.doc.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  async start(handlers: AudioKeepAliveHandlers = {}): Promise<void> {
    this.handlers = handlers;
    this.active = true;
    this.bindMediaSession();
    this.ensureSilentElement();
    await this.resumeContextAndElement();
  }

  stop(): void {
    this.active = false;
    if (this.element) {
      this.element.pause();
    }
    this.clearMediaSession();
  }

  isActive(): boolean {
    return this.active;
  }

  dispose(): void {
    this.doc.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.stop();
    this.element = null;
  }

  private bindMediaSession(): void {
    if (!this.mediaSession) {
      return;
    }
    try {
      const MetadataCtor =
        typeof MediaMetadata !== "undefined"
          ? MediaMetadata
          : (class {
              title = "";
              artist = "";
              album = "";
            } as unknown as typeof MediaMetadata);
      this.mediaSession.metadata = new MetadataCtor({
        title: "RoadOST drive score",
        artist: "RoadOST",
        album: "Live stem mix"
      });
      this.mediaSession.playbackState = "playing";
      this.mediaSession.setActionHandler("play", () => {
        void this.resumeContextAndElement();
        this.handlers.onPlay?.();
      });
      this.mediaSession.setActionHandler("pause", () => {
        this.handlers.onPause?.();
      });
      this.mediaSession.setActionHandler("stop", () => {
        this.handlers.onStop?.();
      });
    } catch {
      // Media Session is optional and browser-dependent.
    }
  }

  private clearMediaSession(): void {
    if (!this.mediaSession) {
      return;
    }
    try {
      this.mediaSession.playbackState = "none";
      this.mediaSession.setActionHandler("play", null);
      this.mediaSession.setActionHandler("pause", null);
      this.mediaSession.setActionHandler("stop", null);
    } catch {
      // Clearing is best-effort.
    }
  }

  private ensureSilentElement(): void {
    if (this.element) {
      return;
    }
    const audio = this.createElement("audio");
    audio.loop = true;
    // Keep audible channel path open without a perceptible tone.
    audio.volume = 0.0001;
    audio.muted = false;
    audio.src = this.silentSrc;
    this.element = audio;
  }

  private async resumeContextAndElement(): Promise<void> {
    const context = this.getAudioContext();
    if (context && context.state === "suspended") {
      try {
        await context.resume();
      } catch {
        // Resume is best-effort when returning from background.
      }
    }
    if (this.element) {
      try {
        await this.element.play();
      } catch {
        // Ignore play rejections after backgrounding.
      }
    }
    if (this.mediaSession && this.active) {
      this.mediaSession.playbackState = "playing";
    }
  }
}
