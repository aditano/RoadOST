import { getHourLocal } from "./clock";
import { GeolocationSource } from "./geolocation";
import { LightSource, estimateLuxFromHourAndCloud } from "./light";
import { MotionSource } from "./motion";
import { type SimulatorController } from "./simulator";
import type { FeatureFrame } from "./types";
import { WeatherSource } from "./weather";

export type BusMode = "live" | "sim";
type FrameSubscriber = (frame: FeatureFrame) => void;

const TICK_MS = 50;

export type FeatureBusSources = {
  geo?: GeolocationSource;
  motion?: MotionSource;
  light?: LightSource;
  weather?: WeatherSource;
};

export class FeatureBus {
  private readonly geo: GeolocationSource;
  private readonly motion: MotionSource;
  private readonly light: LightSource;
  private readonly weather: WeatherSource;
  private readonly subscribers = new Set<FrameSubscriber>();
  private mode: BusMode = "sim";
  private latestFrame: FeatureFrame;
  private timer: number | null = null;
  private geolocationEnabled = false;

  constructor(
    private readonly simulator: SimulatorController,
    sources: FeatureBusSources = {}
  ) {
    this.geo = sources.geo ?? new GeolocationSource();
    this.motion = sources.motion ?? new MotionSource();
    this.light = sources.light ?? new LightSource();
    this.weather = sources.weather ?? new WeatherSource();
    const now = performance.now();
    this.latestFrame = simulator.getFeatureFrame(now);
  }

  start(initialMode: BusMode): void {
    this.mode = initialMode;
    // Geolocation stays off until enableGeolocation() so the browser prompt
    // appears on Start (or an explicit enable), not on studio mount.
    this.motion.start();
    this.light.start();
    this.stopTicker();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(): void {
    this.stopTicker();
    this.disableGeolocation();
    this.motion.stop();
    this.light.stop();
  }

  enableGeolocation(): void {
    if (this.geolocationEnabled) {
      return;
    }
    this.geo.start();
    this.geolocationEnabled = true;
  }

  disableGeolocation(): void {
    if (!this.geolocationEnabled) {
      return;
    }
    this.geo.stop();
    this.geolocationEnabled = false;
  }

  isGeolocationEnabled(): boolean {
    return this.geolocationEnabled;
  }

  setMode(mode: BusMode): void {
    this.mode = mode;
    this.tick();
  }

  getMode(): BusMode {
    return this.mode;
  }

  getLatestFrame(): FeatureFrame {
    return this.latestFrame;
  }

  async requestMotionPermission(): Promise<boolean> {
    return MotionSource.requestPermissionIfNeeded();
  }

  subscribe(subscriber: FrameSubscriber): () => void {
    this.subscribers.add(subscriber);
    subscriber(this.latestFrame);
    return () => {
      this.subscribers.delete(subscriber);
    };
  }

  private tick(): void {
    const nowMs = performance.now();
    const frame =
      this.mode === "sim" ? this.simulator.getFeatureFrame(nowMs) : this.getLiveFrame(nowMs);
    this.latestFrame = frame;
    for (const subscriber of this.subscribers) {
      subscriber(frame);
    }
  }

  private getLiveFrame(nowMs: number): FeatureFrame {
    const geoSnapshot = this.geo.getSnapshot();
    const motionSnapshot = this.motion.getSnapshot();
    const lightSnapshot = this.light.getSnapshot();

    const location =
      geoSnapshot.latitude !== null && geoSnapshot.longitude !== null
        ? { latitude: geoSnapshot.latitude, longitude: geoSnapshot.longitude }
        : null;
    this.weather.maybeRefresh(location, geoSnapshot.source === "live" ? "live" : "missing");
    const weatherSnapshot = this.weather.getSnapshot();
    const weather = weatherSnapshot.weather;
    const hourLocal = getHourLocal();
    const computedLux =
      lightSnapshot.lux ??
      estimateLuxFromHourAndCloud(hourLocal, weather?.cloud ?? 0.4);

    return {
      t: nowMs,
      speedMps: geoSnapshot.speedMps,
      accelMps2: motionSnapshot.accelRmsMps2,
      headingDeg: geoSnapshot.headingDeg,
      headingRate: geoSnapshot.headingRate,
      lux: computedLux,
      hourLocal,
      weather,
      source: {
        geo: geoSnapshot.source,
        motion: motionSnapshot.source,
        light: lightSnapshot.source,
        weather: weatherSnapshot.source
      }
    };
  }

  private stopTicker(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}
