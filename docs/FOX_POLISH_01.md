# Fox Adventure 2.0 - Polish 01

Date: 2026-12-09. Base: `feature/fox-adventure` archive commit `184210658591d582e3577b7615b97f518e30af32`. Source-only review candidate, not deployed. Original three.js r171, R3F v8 and all original assets retained.

## Scope and decisions

- `src/fox/cameraRig.js` and `Scene.jsx`: independent, testable third-person rig; smooth yaw/pitch and zoom; position follows the current player frame; damped height and velocity-weighted look-ahead; instant collision retraction with gradual extension. When a wall would shrink the camera below a usable 1.65-unit arm, prefer the last safe yaw or choose a nearby safe alternate angle. This emergency reframe can intentionally cut around a wall. Reset and round transitions initialize the entire camera state instead of easing from the old location.
- `src/fox/game.js`: smooth joystick onset between the original .09 dead zone and .24 magnitude; unchanged requested speed above .24. Existing turning model, collision, jump, pounce, landmarks, rabbit scoring and timers remain in place. A monotonic reset ID lets presentation discard old motion state.
- `src/fox/animationBlend.js` and `Fox.jsx`: initial idle weighting, normalized three-clip blending, eased playback rates, animation clock and procedural pose reset on a player reset. No new authored animation clips or IK system. Original paw-contact approximation retained.
- `src/fox/polish.test.js`: six additional deterministic tests. Package script added for repeatability.

## Evidence

`node --test src/fox/*.test.js`: 19/19 passed, including all 13 original tests. Additional cases: gentle analog input; round/exploration camera reset; 156 valid close-wall positions aimed at existing obstacle boxes; zoom damping across 30/60/120 Hz; 2,520 dynamic camera frames at desktop and mobile viewport widths, across walking, sprint, reversal, jumping and orbiting; animation weight/rate bounds and paused blend. In the 156 close-wall fixtures, the old desired camera arm was below 1.65 units in all 156; the new initial arm was at least 2.370 units and all poses over the next 30 ticks passed the analytical terrain and collision checks. These are source-level tests, not WebGL screenshots or actual FPS benchmarks. The collision model is approximate and the alternate-angle transition needs a real visual playtest.

The GLB JSON declares Survey, Walk and Run animations, each with 21 channels, and one skinned mesh; unchanged. All modified/new JS and JSX parsed with the local TypeScript syntax parser. Vite build and WebGL playback could not run: dependencies are absent and the npm registry DNS lookup failed. No production claim or new release approved.

## Local verification gate

From the existing repository (after applying the patch):

```powershell
pnpm test
pnpm build
pnpm dev
```

Open http://127.0.0.1:5173/explore/ (or the URL printed by Vite). Check the homepage and project pages separately. Test at least these cases:

1. Walk with WASD, sprint, turn 180 degrees, stop, jump and land. Check gait, paw sliding, terrain conformity and head/tail posing.
2. Run toward cabin walls, pass tree trunks, orbit into a wall, zoom in/out. Check emergency reframing for uncomfortable cuts; verify no model/terrain clipping and sufficient fox visibility.
3. Open and close portfolio panels; reset position; start a rabbit round, pounce, finish or exit; verify crystals and best score. Camera and animation must not carry state across resets.
4. Check phone in landscape: slow joystick input, simultaneous movement/camera touch, sprint and jump, fullscreen exit, background/foreground, small viewport. Verify actual device frame rates using the existing diagnostics.
5. Confirm the Quick Portfolio, case-study routes, resume and offline navigation still work. Do not deploy until the visual and integration gate passes.

Rollback: before committing, use `git apply -R <path-to-patch>` if there are no overlapping later edits. Never reset unrelated work. No dependencies, public assets, lockfile or deployment configuration changed.
