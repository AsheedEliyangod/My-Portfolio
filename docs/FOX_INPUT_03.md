# Fox Adventure 03A - Input and handling

Baseline: the supplied Fox Adventure archive + Polish 01 + Visual Polish 02. The active entrypoint is `explore/index.html` -> `src/fox/main.jsx` -> `Scene.jsx`. The older `src/ui/MobileJoystick.jsx` and `TouchLookPad.jsx` are not used by this adventure and remain unchanged.

## Scope
Preserve current visual assets, landmark map, world colliders, animation rig, camera clearance solver, max movement speeds (4.25 walking, 7.7 sprint), minigame scoring and navigation. This is a reversible local candidate. No packages, models or paid services added.

## Implementation
- `input.js`: common movement/look/sprint/action mappings, keyboard precedence over simultaneous touch directions, diagonal cap, edge-triggered actions, stale key-repeat rejection, radial joystick normalization, wheel delta normalization, preference validation and local persistence (including migration of the old camera sensitivity setting).
- `game.js`: more responsive acceleration, braking, turning, small-input hysteresis, jump buffer 130 -> 180 ms, pounce buffer 200 ms (consumed on launch even when it misses), input-reset epoch invalidates pending actions, camera recenter with held movement basis preserved, optional auto-follow. Ground shape and maximum speeds unchanged. No coyote-time feature: the current continuous heightfield has no fall-off ledges. Jump forgiveness is provided by buffering instead.
- `main.jsx`: correct active touch controls, joystick knob fitted to rendered diameter, independent pointer ownership for sprint, keyboard/touch sprint hold or toggle, saved camera sensitivity / invert vertical look / auto-follow, camera centering (C or menu button), four-pixel drag threshold and fine-grained wheel zoom. Desktop blur opens a visible pause menu rather than a hidden mobile-only pause overlay; mobile pause/rotation behavior retained. All context pounce UI requests are routed into the simulation buffer.
- `Scene.jsx`: ordinary E interactions still open landmarks; rabbit challenge pounce requests are processed inside the simulation. `fox.css`: touch sprint feedback and larger control settings checkbox targets.

## Evidence
35 automated tests passed (24 previous + 11 new), including 30/60/120 Hz handling, early jump, missed/scoring pounce, action expiry, input reset, key aliases, sprint toggle, diagonal normalization, touch travel, zoom limits, saved preference validation and camera recentering. Existing camera and asset tests still pass. Pure simulation, not actual rendering FPS. The following stopping-distance comparison uses one second of sprint from spawn followed by one second without movement input, with identical test conditions:

| Hz | 02 displacement | 03A displacement |
|---:|---:|---:|
| 30 | 0.749 | 0.566 |
| 60 | 0.809 | 0.624 |
| 120 | 0.839 | 0.654 |

At 60 Hz the release speed is 7.665 before and 7.681 after; release distance is 22.9% shorter. Distances are world units. These tests do not establish subjective feel or browser/mobile device latency. JSX/JS syntax was checked using the installed TypeScript parser; no actual WebGL browser test or Vite build was completed in the container. Browser dependencies were not available locally; the previous registry attempt was inaccessible.

## Local acceptance
Apply only after Visual 02 with `git apply --check --ignore-space-change`, then `git apply --ignore-space-change`. Run `pnpm.cmd test`, `pnpm.cmd build`, `pnpm.cmd dev`. Visit `/explore/`. Test walking, sprint release, 180-degree reversals, Space near landing, keyboard E and touch pounce at challenge cooldown, camera orbit/scroll/C, manual camera follow off, alternate tab and Resume, and touch stick + camera + sprint/jump concurrently. Check menu settings persist after reload. Review camera near trees and cabins; look for unexpected movement, stuck input, clipping, repeated actions or UI errors. Target 60 FPS desktop and 30 FPS mobile, not measured by this patch. Revert only this candidate using `git apply -R --check --ignore-space-change` then `git apply -R --ignore-space-change` if necessary; do not discard unrelated local changes. No deployment.

## Next
03B: choose one higher-quality rigged fox asset and validate silhouette, rig, clips, root movement and paw contacts in the live adventure, then improve trees and hero landmarks with licensed or original textured assets. This 03A patch does not replace models or claim photorealism. Gamepad support and full remapping remain deferred.
