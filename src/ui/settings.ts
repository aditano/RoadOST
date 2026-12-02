import type { StudioSettings } from "./controls";

const SETTINGS_KEY = "roadost.settings.v1";
const LAST_VIEW_KEY = "roadost.lastView";

export const DEFAULT_SETTINGS: StudioSettings = {
  masterVolume: 0.85,
  holdKey: false,
  reducedMotion:
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
};

export const readSettings = (): StudioSettings => {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<StudioSettings>;
    return {
      masterVolume:
        typeof stored.masterVolume === "number"
          ? Math.min(1, Math.max(0, stored.masterVolume))
          : DEFAULT_SETTINGS.masterVolume,
      holdKey: typeof stored.holdKey === "boolean" ? stored.holdKey : DEFAULT_SETTINGS.holdKey,
      reducedMotion:
        typeof stored.reducedMotion === "boolean"
          ? stored.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
};

export const writeSettings = (settings: StudioSettings): void => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // The studio still works when storage is unavailable.
  }
};

export const applyReducedMotion = (reduced: boolean): void => {
  document.documentElement.classList.toggle("reduced-motion", reduced);
};

export const rememberView = (view: "landing" | "studio"): void => {
  try {
    localStorage.setItem(LAST_VIEW_KEY, view);
  } catch {
    // View memory is optional.
  }
};
