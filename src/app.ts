import { RoadOstEngine } from "./audio/engine";
import { AudioKeepAlive } from "./audio/keepalive";
import { DriveRecorder } from "./export/recorder";
import { saveDriveOnTeardown } from "./export/teardown";
import { createMapper } from "./mapping/mapper";
import { RecapTracker, persistRecap } from "./recap/recap";
import { FeatureBus, type BusMode } from "./sensors/bus";
import { SimulatorController, type SimulatorPresetId } from "./sensors/simulator";
import type { FeatureFrame, MixState } from "./sensors/types";
import { ScreenWakeLock } from "./sensors/wakeLock";
import {
  parseRoadOstUrl,
  serializeRoadOstUrl,
  type RoadOstUrlState
} from "./share/url";
import {
  createControls,
  PRESET_LABELS,
  type ControlsHandle
} from "./ui/controls";
import { Hud } from "./ui/hud";
import { landingMarkup } from "./ui/landing";
import { RecapPanel } from "./ui/recap";
import {
  applyReducedMotion,
  readSettings,
  rememberView,
  writeSettings
} from "./ui/settings";
import { Visualizer } from "./ui/visualizer";

const ONBOARDING_KEY = "roadost.onboarding.v1";

const writeClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  }
};

export const mountApp = (root: HTMLElement): void => {
  let disposeView: () => void = () => undefined;
  applyReducedMotion(readSettings().reducedMotion);

  const baseUrl = (): URL => new URL(import.meta.env.BASE_URL, window.location.origin);

  const navigate = (state: RoadOstUrlState): void => {
    const url = serializeRoadOstUrl(state, baseUrl());
    window.history.pushState({}, "", url);
    renderRoute();
  };

  const mountLanding = (): (() => void) => {
    rememberView("landing");
    document.title = "RoadOST | Your drive writes the score";
    document.body.classList.remove("studio-view");
    document.body.classList.add("landing-view");
    root.innerHTML = landingMarkup;

    const openStudio = (): void =>
      navigate({ view: "studio", sim: false, preset: null, demo: false });
    const playDemo = (): void =>
      navigate({
        view: "studio",
        sim: true,
        preset: "night-rain-highway",
        demo: true
      });

    const studioButtons = ["#nav-open-studio", "#hero-open-studio", "#footer-open-studio"];
    studioButtons.forEach((selector) =>
      root.querySelector<HTMLButtonElement>(selector)?.addEventListener("click", openStudio)
    );
    root.querySelector<HTMLButtonElement>("#hero-play-demo")?.addEventListener("click", playDemo);

    return () => undefined;
  };

  const mountStudio = (route: RoadOstUrlState): (() => void) => {
    rememberView("studio");
    document.title = "Drive Studio | RoadOST";
    document.body.classList.remove("landing-view");
    document.body.classList.add("studio-view");
    root.innerHTML = `
      <main class="studio-shell">
        <div id="controls-root" class="controls-column"></div>
        <div class="studio-data">
          <section class="viz-section studio-card" aria-label="Road horizon">
            <div id="viz-root"></div>
          </section>
          <section class="hud-section studio-card" aria-labelledby="hud-title">
            <h2 id="hud-title" class="hud-title">Drive state</h2>
            <div id="hud-root"></div>
          </section>
        </div>
        <section id="recap-root" class="recap-panel studio-card" hidden></section>
        <footer class="studio-footer">RoadOST runs locally in this browser. Keep your eyes on the road and controls untouched while moving.</footer>
      </main>
    `;

    const controlsRoot = root.querySelector<HTMLElement>("#controls-root");
    const hudRoot = root.querySelector<HTMLElement>("#hud-root");
    const vizRoot = root.querySelector<HTMLElement>("#viz-root");
    const recapRoot = root.querySelector<HTMLElement>("#recap-root");
    if (!controlsRoot || !hudRoot || !vizRoot || !recapRoot) {
      throw new Error("Studio failed to mount required regions");
    }

    const simulator = new SimulatorController();
    const initialPreset: SimulatorPresetId | null = route.demo
      ? "night-rain-highway"
      : route.preset;
    if (initialPreset) {
      simulator.applyPreset(initialPreset);
    }

    const bus = new FeatureBus(simulator);
    let mapper = createMapper();
    const engine = new RoadOstEngine();
    const recorder = new DriveRecorder(engine.getCaptureStream());
    const tracker = new RecapTracker();
    const wakeLock = new ScreenWakeLock();
    const keepAlive = new AudioKeepAlive({
      getAudioContext: () => engine.getRawAudioContext()
    });
    const hud = new Hud(hudRoot);
    const visualizer = new Visualizer(vizRoot);
    const settings = readSettings();
    let latestFrame: FeatureFrame = simulator.getFeatureFrame(performance.now());
    let latestMix: MixState = mapper.update(latestFrame);
    let mode: BusMode = route.sim || route.demo || route.preset ? "sim" : "live";
    let running = false;
    let finishing = false;
    let demoPending = route.demo;
    let missingGeoFrames = 0;
    let animationFrame = 0;
    let controls: ControlsHandle;

    const currentShareUrl = (): string =>
      serializeRoadOstUrl(
        {
          view: "studio",
          sim: mode === "sim",
          preset: mode === "sim" ? simulator.getState().presetId : null,
          demo: false
        },
        baseUrl()
      );

    const copyLink = async (): Promise<void> => {
      const copied = await writeClipboard(currentShareUrl());
      controls.setStatusText(copied ? "Drive link copied." : "Could not copy the drive link.");
    };

    const recapPanel = new RecapPanel(recapRoot, {
      onCopyLink: () => void copyLink(),
      onCopyText: (text) => {
        void writeClipboard(text).then((copied) =>
          controls.setStatusText(copied ? "Recap text copied." : "Could not copy recap text.")
        );
      }
    });

    const finishSession = (): void => {
      if (!running || finishing) {
        return;
      }
      running = false;
      finishing = true;
      controls.setRunning(false);
      controls.setDriving(false);
      void (async () => {
        await wakeLock.release();
        keepAlive.stop();
        bus.disableGeolocation();
        let saved = false;
        try {
          saved = await recorder.stopAndSave();
        } catch {
          recorder.discard();
        }
        engine.stop();
        const recap = tracker.finish(latestFrame, latestMix);
        persistRecap(recap);
        recapPanel.render(recap);
        finishing = false;
        controls.setStatusText(
          saved
            ? "Score stopped. Drive audio saved and recap is ready."
            : "Score stopped. Your recap is ready."
        );
        recapRoot.scrollIntoView({
          behavior: settings.reducedMotion ? "auto" : "smooth",
          block: "start"
        });
      })();
    };

    const setMode = (nextMode: BusMode): void => {
      mode = nextMode;
      bus.setMode(nextMode);
      controls.setMode(nextMode);
      controls.setStatusText(
        nextMode === "sim" ? "Simulator mode active." : "Live sensor mode active."
      );
    };

    controls = createControls(
      controlsRoot,
      {
        onStart: () => {
          void (async () => {
            if (running || finishing) {
              return;
            }
            if (mode === "live") {
              const permission = await bus.requestMotionPermission();
              if (!permission) {
                controls.setStatusText("Motion permission denied. Continuing without motion.");
              }
              bus.enableGeolocation();
            }
            try {
              await engine.start();
            } catch {
              controls.setStatusText("Audio could not start in this browser.");
              return;
            }
            mapper = createMapper();
            latestFrame = { ...latestFrame, t: performance.now() };
            latestMix = mapper.update(latestFrame);
            recorder.start();
            running = true;
            tracker.start(latestFrame, latestMix);
            controls.setRunning(true);
            void wakeLock.acquire();
            void keepAlive.start({
              onPause: () => finishSession(),
              onStop: () => finishSession()
            });
            controls.setStatusText("Score running. The road is writing.");
            if (demoPending) {
              demoPending = false;
              simulator.setTimelineSeconds(0);
              simulator.setTimelinePlaying(true);
              controls.setStatusText("Demo running. The 90 second road is moving.");
            }
          })();
        },
        onStop: finishSession,
        onSave: () => {
          void (async () => {
            const saved = await recorder.saveThisDriveAndRestart();
            if (!saved) {
              controls.setStatusText("No recording is available yet.");
              return;
            }
            const recap = tracker.snapshot(latestFrame, latestMix);
            persistRecap(recap);
            recapPanel.render(recap);
            controls.setStatusText("Drive audio saved. Recap updated.");
          })();
        },
        onBack: () => {
          if (running) {
            finishSession();
          }
          navigate({ view: "landing", sim: false, preset: null, demo: false });
        },
        onShare: () => void copyLink(),
        onModeChange: setMode,
        onMasterVolume: (value) => {
          settings.masterVolume = value;
          engine.updateSettings({ masterVolume: value });
          writeSettings(settings);
        },
        onHoldKey: (value) => {
          settings.holdKey = value;
          engine.updateSettings({ holdKey: value });
          writeSettings(settings);
        },
        onReducedMotion: (value) => {
          settings.reducedMotion = value;
          engine.updateSettings({ reducedMotion: value });
          visualizer.setReducedMotion(value);
          applyReducedMotion(value);
          writeSettings(settings);
        },
        onPreset: (preset) => {
          simulator.applyPreset(preset);
          controls.syncSimulatorState(simulator.getState());
          const label = PRESET_LABELS.find((item) => item.id === preset)?.label ?? "Preset";
          controls.setStatusText(`${label} loaded.`);
        },
        onSpeedMps: (value) => simulator.setSpeedMps(value),
        onRainMmHr: (value) => simulator.setRainMmHr(value),
        onLux: (value) => simulator.setLux(value),
        onHour: (value) => simulator.setHourLocal(value),
        onTimelineSecond: (value) => simulator.setTimelineSeconds(value),
        onTimelinePlaying: (value) => simulator.setTimelinePlaying(value),
        onTunnelBlast: () => simulator.triggerTunnelBlast()
      },
      settings
    );

    engine.updateSettings(settings);
    visualizer.setReducedMotion(settings.reducedMotion);
    controls.setMode(mode);
    controls.syncSimulatorState(simulator.getState());

    bus.start(mode);
    const unsubscribe = bus.subscribe((frame) => {
      latestFrame = frame;
      if (
        running &&
        mode === "live" &&
        bus.isGeolocationEnabled() &&
        frame.source.geo === "missing"
      ) {
        missingGeoFrames += 1;
      } else {
        missingGeoFrames = 0;
      }
      if (
        running &&
        !route.sim &&
        !route.demo &&
        mode === "live" &&
        bus.isGeolocationEnabled() &&
        missingGeoFrames > 40
      ) {
        setMode("sim");
        controls.setStatusText("Geolocation unavailable. Switched to simulator.");
      }
    });

    const renderLoop = (): void => {
      latestMix = mapper.update(latestFrame);
      if (running) {
        engine.applyMix(latestMix);
        tracker.sample(latestFrame, latestMix);
      }
      controls.syncSimulatorState(simulator.getState());
      const driving = running && mode === "live" && (latestFrame.speedMps ?? 0) > 4;
      controls.setDriving(driving);
      hud.render(latestFrame, latestMix);
      visualizer.render(latestFrame, latestMix);
      animationFrame = window.requestAnimationFrame(renderLoop);
    };
    renderLoop();

    const keyboardHandler = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const inTextField =
        target?.isContentEditable === true ||
        target?.matches("textarea, select, input:not([type='range']):not([type='checkbox'])") ===
          true;
      if (inTextField) {
        return;
      }
      const onClickable = target?.matches("button, a, summary") === true;
      if (event.key === "Escape") {
        if (running) {
          finishSession();
        }
        navigate({ view: "landing", sim: false, preset: null, demo: false });
        return;
      }
      if (event.code === "Space") {
        if (onClickable) {
          return;
        }
        event.preventDefault();
        controls.triggerTransport();
      } else if (/^Digit[1-9]$/.test(event.code) && mode === "sim") {
        controls.triggerPreset(Number(event.code.slice(-1)) - 1);
      } else if (event.key.toLowerCase() === "l") {
        setMode("live");
      } else if (event.key.toLowerCase() === "s") {
        setMode("sim");
      }
    };
    window.addEventListener("keydown", keyboardHandler);

    let dismissOnboarding: (() => void) | null = null;
    try {
      if (localStorage.getItem(ONBOARDING_KEY) !== "done") {
        const onboarding = document.createElement("section");
        onboarding.className = "onboarding";
        onboarding.setAttribute("role", "dialog");
        onboarding.setAttribute("aria-modal", "true");
        onboarding.setAttribute("aria-labelledby", "onboarding-title");
        onboarding.innerHTML = `
          <div class="onboarding-card">
            <p class="eyebrow">First drive</p>
            <h2 id="onboarding-title">Three things, then road.</h2>
            <ol>
              <li><b>Choose Live or Simulator.</b><span>Live asks for available sensor permissions.</span></li>
              <li><b>Tap Start score.</b><span>Your tap unlocks browser audio.</span></li>
              <li><b>Put the phone down.</b><span>The mix adapts without more input.</span></li>
            </ol>
            <button id="dismiss-onboarding" class="primary-cta" type="button">Enter the studio</button>
          </div>
        `;
        document.body.appendChild(onboarding);
        const close = (): void => {
          localStorage.setItem(ONBOARDING_KEY, "done");
          onboarding.remove();
        };
        onboarding
          .querySelector<HTMLButtonElement>("#dismiss-onboarding")
          ?.addEventListener("click", close);
        dismissOnboarding = () => onboarding.remove();
      }
    } catch {
      // Onboarding storage is optional.
    }

    return () => {
      const wasRunning = running;
      running = false;
      dismissOnboarding?.();
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("keydown", keyboardHandler);
      unsubscribe();
      bus.stop();

      if (wasRunning) {
        void (async () => {
          await wakeLock.release();
          keepAlive.stop();
          await saveDriveOnTeardown(recorder);
          engine.stop();
          const recap = tracker.finish(latestFrame, latestMix);
          persistRecap(recap);
          wakeLock.dispose();
          keepAlive.dispose();
          engine.dispose();
        })();
        return;
      }

      wakeLock.dispose();
      keepAlive.dispose();
      engine.dispose();
    };
  };

  const renderRoute = (): void => {
    disposeView();
    const route = parseRoadOstUrl(window.location.href);
    disposeView = route.view === "studio" ? mountStudio(route) : mountLanding();
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const popHandler = (): void => renderRoute();
  window.addEventListener("popstate", popHandler);
  window.addEventListener("hashchange", popHandler);
  window.addEventListener("beforeunload", () => disposeView(), { once: true });
  renderRoute();
};
