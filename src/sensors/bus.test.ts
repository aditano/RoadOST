import { afterEach, describe, expect, it, vi } from "vitest";
import { FeatureBus } from "./bus";
import type { GeolocationSource } from "./geolocation";
import type { LightSource } from "./light";
import type { MotionSource } from "./motion";
import { SimulatorController } from "./simulator";
import type { WeatherSource } from "./weather";

const createGeoMock = () => {
  const start = vi.fn();
  const stop = vi.fn();
  const getSnapshot = vi.fn(() => ({
    speedMps: null,
    headingDeg: null,
    headingRate: null,
    latitude: null,
    longitude: null,
    source: "missing" as const
  }));
  return { start, stop, getSnapshot } as unknown as GeolocationSource & {
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  };
};

const createMotionMock = () =>
  ({
    start: vi.fn(),
    stop: vi.fn(),
    getSnapshot: vi.fn(() => ({ accelRmsMps2: null, source: "missing" as const }))
  }) as unknown as MotionSource;

const createLightMock = () =>
  ({
    start: vi.fn(),
    stop: vi.fn(),
    getSnapshot: vi.fn(() => ({ lux: null, source: "missing" as const }))
  }) as unknown as LightSource;

const createWeatherMock = () =>
  ({
    maybeRefresh: vi.fn(),
    getSnapshot: vi.fn(() => ({ weather: null, source: "missing" as const }))
  }) as unknown as WeatherSource;

describe("FeatureBus geolocation deferral", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not start geolocation when the bus starts", () => {
    vi.stubGlobal("window", {
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn()
    });
    const geo = createGeoMock();
    const bus = new FeatureBus(new SimulatorController(), {
      geo,
      motion: createMotionMock(),
      light: createLightMock(),
      weather: createWeatherMock()
    });

    bus.start("live");

    expect(geo.start).not.toHaveBeenCalled();
    expect(bus.isGeolocationEnabled()).toBe(false);
    bus.stop();
  });

  it("starts geolocation only after enableGeolocation()", () => {
    vi.stubGlobal("window", {
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn()
    });
    const geo = createGeoMock();
    const bus = new FeatureBus(new SimulatorController(), {
      geo,
      motion: createMotionMock(),
      light: createLightMock(),
      weather: createWeatherMock()
    });

    bus.start("live");
    bus.enableGeolocation();

    expect(geo.start).toHaveBeenCalledTimes(1);
    expect(bus.isGeolocationEnabled()).toBe(true);
    bus.stop();
    expect(geo.stop).toHaveBeenCalled();
    expect(bus.isGeolocationEnabled()).toBe(false);
  });
});
