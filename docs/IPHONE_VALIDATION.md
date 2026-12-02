# iPhone / Safari drive validation checklist

This is a manual checklist. Automated CI and Linux cloud agents cannot claim iPhone hardware verification.

Use a real iPhone on HTTPS (GitHub Pages or a tunnel to local preview). Pair Bluetooth audio to a car or speaker when possible.

## Permissions and start

- [ ] Opening the studio in Live mode does **not** show a geolocation prompt.
- [ ] Tapping **Start score** requests motion permission (if needed) and geolocation.
- [ ] Denying motion still starts the score with a clear status message.
- [ ] Denying geolocation eventually switches to Simulator with a clear status message.
- [ ] Audio begins only after the Start tap (no sound on page load).

## While driving / foreground

- [ ] Screen Wake Lock keeps the display awake while the score runs (when iOS allows it).
- [ ] Stopping the score releases the wake lock (screen can sleep again).
- [ ] Leaving the tab and returning resumes audio without a second Start tap when possible.
- [ ] Above ~4 m/s in Live mode, interactive chrome hides and Stop remains large.

## Lock screen / background (honest limits)

- [ ] Note whether audio continues briefly after locking the phone.
- [ ] Note whether audio stops or mutes after a longer lock or app switch.
- [ ] Media Session / Now Playing appears (title similar to “RoadOST drive score”) when supported.
- [ ] Record the observed limit: browser Web Audio is not CarPlay-grade background audio.

## Export and teardown

- [ ] Stop downloads a drive audio file in a mime type Safari accepts (often `.m4a` / `.mp4` path).
- [ ] Recap shows duration, speeds, energy, palette, rain, and section timeline.
- [ ] Leaving the studio mid-drive (browser Back) still saves or attempts to save the take.

## Simulator smoke on iPhone Safari

- [ ] Landing → Play a 90s demo → Start → Stop → recap works without console errors.
- [ ] Choosing a preset while the timeline was playing keeps the preset values (timeline stops).
