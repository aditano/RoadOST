# RoadOST project audit

**Date:** 2026-12-02 (UTC)  
**Audited commit:** `76c73cbd2394cc6f966d8f48994620960e68f007` (`main`)  
**Auditor environment:** Linux cloud agent, Node `v22.23.4`, npm `10.9.9`  
**Scope:** Read-only behavioral audit. No app behavior changes in this pass. Documentation-only corrections: `SPEC.md` / `SPEC_V2.md` license text aligned to the existing GPL LICENSE.

Honesty rule for this document: every command result below was run in this environment. Hardware iPhone / mobile Safari was **not** available; those findings are code-path review only.

---

## Executive summary

RoadOST is a real browser stem-mixer drive score, not a live song generator. From a clean tree, `npm install`, `npm test`, and `npm run build` all exit `0`. GitHub Actions CI and Pages deploy on `main` are green, and https://aditano.github.io/RoadOST/ serves the landing + studio.

The product matches its own README and live site more closely than the sparse portfolio card on https://anthonyditano.com/projects. Main residual risks are mobile drive reliability (no Wake Lock, no background-audio keep-alive), early geolocation prompting, remaining **devDependency** npm advisories under Vitest 2, and a few honesty / UX edge cases (demo timeline overwriting presets, estimated lux while light source is labeled missing).

---

## 1. Build, run, and tests from a clean tree

### Commands and exit codes (this audit)

Clean tree simulated with `git archive HEAD` into `/tmp/roadost-clean-clone` (no `node_modules`, no `dist`):

| Step | Command | Exit code | Result |
| --- | --- | --- | --- |
| Install | `npm install` | **0** | 60 packages added |
| Test | `npm test` (`vitest run`) | **0** | 5 files / **22** tests passed in ~365 ms |
| Build | `npm run build` (`tsc --noEmit && vite build`) | **0** | Vite 6.4.5 built `dist/` (~326 kB JS gzip 86.85 kB) |
| Dev | `npm run dev -- --host 127.0.0.1 --port 5173` | process started | `http://127.0.0.1:5173/RoadOST/` returned **HTTP 200** |
| Preview | `npm run preview -- --host 127.0.0.1 --port 4173` | process started | `http://127.0.0.1:4173/RoadOST/` returned **HTTP 200** |

Repeated in the working tree after `rm -rf node_modules dist`: same install/test/build exit codes.

### Test inventory

- `src/mapping/mapper.test.ts` (6) — SPEC-required mapper cases, including null sensors
- `src/audio/arrange.test.ts` (5)
- `src/export/recorder.test.ts` (6)
- `src/share/url.test.ts` (4)
- `src/sensors/simulator.test.ts` (1)

### Gaps

- No Playwright / e2e / visual regression suite in CI.
- No automated audio output assertion (BPM/density differences are unit/mapper level only).
- `package.json` has no `engines` field even though README requires Node 20+.
- Clean clone was not a network clone from GitHub; it was an archive of the local `HEAD`. Dependency install still hit the public npm registry successfully.

### Live smoke (Playwright against production Pages)

Against https://aditano.github.io/RoadOST/ on 2026-12-02:

1. Landing loads with wordmark, “Not a song generator,” studio CTAs, GPL footer.
2. “Play a 90s demo” opens `?view=studio&sim=1&preset=night-rain-highway&demo=1`.
3. Onboarding dialog appears on first studio visit; blocks Start until dismissed.
4. Start score → status “Demo running. The 90 second road is moving.” No console warnings/errors.
5. Stop score → downloads `roadost-YYYYMMDD-HHMM.webm`, status “Score stopped. Drive audio saved and recap is ready,” recap panel shows duration / speeds / energy / palette / rain / section timeline.

---

## 2. Code quality, structure, dead code, error handling

### Structure

Matches the intended Vite + vanilla TS + Tone.js layout. Modules stay under the SPEC “no 1,500-line files” soft cap for TypeScript:

| File | Lines |
| --- | ---: |
| `src/styles.css` | **1462** (largest; near the guidance ceiling) |
| `src/app.ts` | 575 |
| `src/sensors/simulator.ts` | 429 |
| `src/audio/layers.ts` | 420 |
| Other `src/**/*.ts` | ≤ 332 |

Stack discipline is good: no React/Vue, no music-generation API, no analytics SDK.

### Strengths

- Strict TypeScript (`strict`, `noUncheckedIndexedAccess`) in `tsconfig.json`.
- Exhaustive `never` switch for HUD source labels in `src/ui/hud.ts` (lines 36–48).
- Soft failure paths for weather (`src/sensors/weather.ts` 128–130), localStorage (`src/app.ts` 47–48, 59–60), clipboard, Ambient Light Sensor, MediaRecorder mime fallbacks.
- Mapper null-sensor test prevents NaN MixState (`src/mapping/mapper.test.ts` 100–124).

### Issues

| Finding | Severity | Evidence |
| --- | --- | --- |
| `EngineSettings.reducedMotion` is stored but never read by the audio engine | Low | `src/audio/engine.ts` 6–15, 81–84; only UI/visualizer honor it |
| `src/app.ts` is a large wiring hub (landing markup + studio lifecycle) | Low / maintainability | 575 lines |
| Demo timeline keeps playing after preset click, so preset values are overwritten | Medium (UX) | `onPreset` in `src/app.ts` 432–437 does not stop timeline; observed in live smoke (Sunny neighborhood status shown while timeline still moved speed) |
| Leaving studio mid-drive calls `recorder.discard()` with no download | Medium | `src/app.ts` 550–553 |
| Energy HUD chip is labeled with motion source, though energy is 70% speed + 30% accel | Low (honesty) | `src/ui/hud.ts` 129; `src/mapping/mapper.ts` 48 |
| Live lux estimate fills `frame.lux` while `source.light` stays `"missing"` | Low (documented) | `src/sensors/bus.ts` 94–111; README sensor notes |
| Geolocation `watchPosition` starts as soon as the studio mounts, not on Start | Medium (privacy UX) | `FeatureBus.start` → `geo.start()` in `src/sensors/bus.ts` 29–36; called from `src/app.ts` 454 |
| No `engines` in `package.json` | Low | README claims Node 20+ |

No `TODO` / `FIXME` markers found under `src/`.

---

## 3. Security and privacy

### Secrets and history

- No API keys, `.env` files, or `node_modules` tracked (`git ls-files` scan clean).
- History scan for private-key / `apiKey=` patterns returned no matches.
- `package.json` `"license": "GPL-3.0-or-later"`; no secret-bearing config.

### Sensor and location data

| Signal | Handling | Notes |
| --- | --- | --- |
| GPS | `navigator.geolocation.watchPosition` with `enableHighAccuracy` (`src/sensors/geolocation.ts` 56–66) | Lat/lon kept in memory for speed derivation and weather refresh. Not written to share URLs. |
| Motion | `devicemotion`; iOS permission via `DeviceMotionEvent.requestPermission` on Start (`src/sensors/motion.ts` 38–52; `src/app.ts` 365–369) | Denial continues without motion (status text set). |
| Light | `AmbientLightSensor` if present; else estimate (`src/sensors/light.ts`, `src/sensors/bus.ts`) | Mostly Chromium; Safari path is estimate + Missing label. |
| Weather | `fetch` to Open-Meteo with lat/lon query params (`src/sensors/weather.ts` 33–39, 96–130) | **Only third-party network request.** No API key. Soft-fails offline / non-OK. |
| Recaps / settings | `localStorage` keys `roadost.recaps.v1`, `roadost.settings.v1`, etc. | Local only. Share links serialize view/mode/preset only (`src/share/url.ts`; README). |

### Third-party requests

1. **Open-Meteo** `https://api.open-meteo.com/v1/forecast?...` — verified reachable from this environment with **HTTP 200** for Pittsburgh coordinates.
2. Static GitHub Pages hosting assets only otherwise.
3. No analytics, cookies, accounts, or backend (matches SPEC product rules).

### npm audit (install-time)

`npm audit` reported **6 vulnerabilities (3 moderate, 1 high, 2 critical)** in the Vitest 2 tree (`tinypool`, nested Vite/esbuild, `@vitest/mocker`). These are **devDependency / tooling** issues, not shipped browser runtime of the Pages build. Fixing cleanly wants Vitest 5 (`npm audit fix --force`), which is a breaking upgrade and was intentionally left alone in the prior audit PR (#3).

Direct runtime dependency is only `tone@15.x` (MIT).

### Permissions prompts

- Audio: unlocked on Start via `Tone.start()` + `AudioContext.resume()` (`src/audio/engine.ts` 36–42).
- Motion: requested on Start in live mode only.
- Geolocation: browser prompt can appear when studio opens because `watchPosition` starts immediately — earlier than the “tap Start” story.

---

## 4. Licensing

| Item | Status |
| --- | --- |
| `LICENSE` | Present: GNU GPL v3 or later, Copyright 2026 Anthony DiTano |
| `package.json` `license` | `GPL-3.0-or-later` |
| README / landing footer | GPL-3.0-or-later |
| Audio assets / sample packs | **None in repo.** Layers are Tone.js synths/noise (`src/audio/layers.ts`). No `.mp3`/`.wav`/`.ogg` under `public/` |
| Copyrighted music / artist names in engine | None found under `src/` |
| Dependency licenses | `tone` MIT; `standardized-audio-context` MIT (MIT deps under GPL are fine) |
| Spec drift | `SPEC.md` / `SPEC_V2.md` still said MIT before this PR; corrected to GPL in the trivial doc fix |

Trademark note: taste copy still says “Halo-like score energy” in SPEC; no Halo assets are shipped. Keep that as descriptive taste, not branding in the UI (UI currently avoids Halo naming).

---

## 5. Mobile Safari / iPhone behavior

**Not device-tested.** Code-path review only.

| Concern | Code status | Risk |
| --- | --- | --- |
| Motion permission on user gesture | Requested inside Start handler (`src/app.ts` 365–369; `src/sensors/motion.ts` 38–52) | Correct pattern |
| Audio unlock | `Tone.start()` + resume suspended context (`src/audio/engine.ts` 36–42) | Correct pattern; prior audit added resume |
| MediaRecorder on iOS | Mime fallbacks include `audio/mp4` / `audio/aac` (`src/export/recorder.ts` 3–9) | Reasonable; still browser-dependent |
| Wake Lock | **Absent** (repo-wide search for `wakeLock` / `WakeLock` empty) | Screen sleep can suspend JS timers / audio on a real drive |
| Background / lock-screen audio | No Media Session API, no silent `<audio>` keep-alive | iOS Safari commonly suspends Web Audio when backgrounded |
| Ambient light | Not available on Safari; estimate used | Expected; HUD can show Missing |
| PWA / install | `public/manifest.webmanifest` with `display: "browser"` | Not a standalone install-focused PWA |
| Driving lock UI | Hides interactive chrome above 4 m/s live (`src/app.ts` 475–476; `src/ui/controls.ts` 275–282) | Matches SPEC safety intent |

Confidence: medium for permission/audio start paths; low for real-car Bluetooth + locked-phone endurance because no iPhone run was performed.

---

## 6. Audio engine quality, mixing, edge cases

### Engine design

- Synthesized rack: kick/snare/hats, bass, sub, crunch guitar + distortion, pad, lead, weather/wind noise, fills, riser, thunder (`src/audio/layers.ts`).
- Master limiter at -0.8 dB (`src/audio/engine.ts` 20, 30).
- Gain ramps mostly 0.08–0.30 s (within SPEC’s 80–400 ms spirit).
- BPM ramped with `Tone.Transport.bpm.rampTo(mix.bpm, 0.3)` (`src/audio/engine.ts` 78).
- Arrangement sections via `ArrangementEngine` (`src/audio/arrange.ts`) feeding MixState section/fill.
- Sidechain-ish pad duck on kick (`src/audio/layers.ts` 412–418).

### Latency

No instrumented round-trip latency measurement in this audit. Qualitative expectation: synth-only graph with short envelope attacks should be low-latency relative to generative song APIs; Transport starts at `+0.05` s after Start. Do not treat this as a measured ms figure.

### Mixing / mapper fidelity

Core SPEC mapping rules are implemented and unit-tested in `src/mapping/mapper.ts` + `mapper.test.ts` (bpm endpoints, rain codes, night brightness, tunnel spike/decay, null sensors). V0.2 extras (wind, overlays, sections) are present and partially tested via `arrange.test.ts`.

### Edge cases

| Case | Behavior | Citation |
| --- | --- | --- |
| No GPS / denied geo | After ~40 missing frames (~2 s), auto-switch live → sim with status text | `src/app.ts` 457–465 |
| Motion denied | Continues; status warns | `src/app.ts` 366–369 |
| Weather / offline | Catch sets weather source missing; mix still runs | `src/sensors/weather.ts` 128–130 |
| Null sensors | Finite MixState | mapper test |
| Export unsupported | `DriveRecorder.start` returns false; Stop still builds recap | `src/export/recorder.ts` 88–111; `src/app.ts` 324–340 |
| Preset during demo timeline | Timeline keeps overriding scrubbed preset | observed live; `src/app.ts` 385–389 + 432–437 |
| Long recordings | Chunks retained in memory until stop/save | `src/export/recorder.ts` 78–79, 115–118 |

Live smoke confirmed Night-rain demo vs Sunny neighborhood status change and a successful WebM download on Stop. Subjective “sounds clearly different” was not A/B measured with audio analysis tools here; HUD showed distinct speed/energy/rain/bpm while running.

---

## 7. README and live demo vs portfolio card

### README vs live demo

README claims checked against the live site and code:

| Claim | Verdict |
| --- | --- |
| Live demo https://aditano.github.io/RoadOST/ | **HTTP 200**; landing copy matches README |
| Studio / sim / demo URL flags | Work (`?view=studio&sim=1&preset=...&demo=1`) |
| Not a song generator / Tone.js stem mixer | Accurate; landing states it explicitly |
| Ten presets + 90 s timeline | Present in studio |
| GPL license | Matches LICENSE / footer |
| Sensor honesty / HTTPS / iOS motion notes | Accurate relative to code |
| Architecture mermaid | Matches module flow |

Minor doc/product drifts (non-blocking):

- Portfolio site is outside this repo.
- SPEC still described an older MIT + five-preset product shape; v0.2 shipped ten presets and GPL (SPEC license lines fixed in this PR).

### https://anthonyditano.com/projects card (scraped 2026-12-02)

Card text:

> **RoadOST** — Complete  
> “A webpage that scores a drive and mixes music to match it.”  
> Links: [Open Demo](https://aditano.github.io/RoadOST/) · [View Code](https://github.com/aditano/RoadOST)

Accuracy issues:

1. **Vague / slightly misleading:** “scores a drive” can read as grading driver performance; the product writes a **score** (music). The live site’s “Your drive writes the score” is clearer.
2. **Missing differentiation:** card does not say it is a local stem mixer / not a generative song API, which is the product’s main honesty claim.
3. Links and Complete status are fine and match a working Pages deploy.

Recommended card rewrite (for the portfolio site, not this repo):  
“A browser stem mixer that turns phone motion, GPS, light, time, and weather into a live rock / cinematic drive soundtrack. Not a song generator.”

---

## 8. CI and deploy status

| Workflow | File | Status on latest `main` |
| --- | --- | --- |
| CI | `.github/workflows/ci.yml` | **success** on `76c73cb` (run around 2026-11-03) — `npm ci`, `npm test`, `npm run build` on Node 20 |
| Deploy Pages | `.github/workflows/pages.yml` | **success** same commit; builds and uploads `dist` |
| GitHub Pages API | `build_type: workflow`, `html_url: https://aditano.github.io/RoadOST/`, HTTPS enforced | Live site **HTTP 200**, `last-modified: Tue, 03 Nov 2026 13:36:04 GMT` |

Recent `gh run list` entries for CI and Deploy Pages on `main` are all `completed` / `success` for the last sampled pushes. No failing current main workflows observed.

CI does not run browsers, lighthouse, or npm audit gates.

---

## 9. Prioritized fix list

Effort: **S** = small local change, **M** = half-day class change, **L** = multi-area / device validation.

| Priority | Severity | Effort | Fix |
| --- | --- | --- | --- |
| P0 | High (mobile product) | M | Add Screen Wake Lock while score is running; release on Stop |
| P0 | High (mobile product) | M–L | Keep Web Audio alive on iOS when screen locks / app backgrounds (Media Session and/or documented limitations) |
| P1 | Medium (privacy UX) | S–M | Defer `geolocation.watchPosition` until Start (or an explicit “Enable live sensors” action), not studio mount |
| P1 | Medium (tooling) | M | Upgrade Vitest to 5.x (or otherwise clear critical `tinypool` advisories) without breaking tests |
| P1 | Medium (UX) | S | Stop or pause the 90 s timeline when a preset button is pressed |
| P1 | Medium (data loss) | S | On studio teardown while running, offer save or auto-`stopAndSave` instead of silent `discard()` |
| P2 | Medium (portfolio accuracy) | S | Rewrite anthonyditano.com RoadOST card (outside this repo) |
| P2 | Low | S | Wire `reducedMotion` into the engine or stop storing it on `EngineSettings` |
| P2 | Low | S | Fix Energy HUD source labeling (composite of geo + motion) |
| P2 | Low | S | Add `engines.node` `>=20` to `package.json` |
| P2 | Low | S | Optionally label estimated lux as “Est.” when light source is missing |
| P3 | Low | M | Split `src/app.ts` / trim `src/styles.css` toward maintainability |
| P3 | Low | M | Add a minimal Playwright smoke in CI (landing → demo → Start → Stop → recap) |
| P3 | Info | L | Real iPhone-in-car validation checklist (Bluetooth route, permission prompts, locked screen, GPS gaps) |

---

## Trivial fixes included with this audit PR

1. Added this file: `docs/AUDIT.md`.
2. Updated outdated MIT references in `SPEC.md` and `SPEC_V2.md` to **GPL-3.0-or-later** so they match `LICENSE`, `package.json`, README, and the landing footer. **No license change** — docs only.

No application TypeScript/CSS behavior was modified.

---

## Appendix: what was not run

- Physical iPhone / mobile Safari / CarPlay / Bluetooth audio path
- Measured audio latency (ms) or loudness/clipping meters beyond code inspection
- Full `git clone https://github.com/aditano/RoadOST.git` over the network (used local archive of `HEAD`)
- `npm audit fix --force` / Vitest 5 migration
- Portfolio site edits on anthonyditano.com
