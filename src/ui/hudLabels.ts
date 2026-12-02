import type { SourceState } from "../sensors/types";

export const sourceLabel = (source: SourceState): string => {
  switch (source) {
    case "live":
      return "Live";
    case "sim":
      return "Sim";
    case "missing":
      return "Missing";
    default: {
      const unreachable: never = source;
      return unreachable;
    }
  }
};

/** Energy is 70% speed (geo) + 30% accel (motion). */
export const energySourceLabel = (geo: SourceState, motion: SourceState): string => {
  if (geo === motion) {
    return sourceLabel(geo);
  }
  if (geo === "missing") {
    return sourceLabel(motion);
  }
  if (motion === "missing") {
    return sourceLabel(geo);
  }
  return "Mixed";
};

/** When lux is estimated because ALS is missing, label it Est. */
export const lightSourceLabel = (
  light: SourceState,
  lux: number | null
): string => {
  if (light === "missing" && lux !== null) {
    return "Est.";
  }
  return sourceLabel(light);
};
