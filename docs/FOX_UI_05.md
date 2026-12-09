# Fox Adventure 05 - Premium interface and portfolio journal

## Scope and checkpoint
- Baseline: original December 1 archive plus Polish 01, Visual 02, Input 03A, Model 03B-1, Detail 03B-2, Forest 04A and Architecture 04B. All 64 existing tests passed before editing.
- Candidate: UI 05. No engine, dependency, gameplay, asset or hosting changes. No deployment.
- Art direction decision: woodland editorial styling (deep green surfaces, warm gold actions, serif titles, readable system typography, restrained inline SVG icons). The standard portfolio remains reachable independently of the 3D scene.

## Implemented
- Welcome layout and loading feedback, plus direct journal access before the world is ready. Existing links preserved.
- Searchable project journal: 14 entries (12 in-world locations and two archive entries), grouped into Projects, Profile and Explore. Text/images are sourced from existing showcase data; search includes the project tools. Filter state persists while navigating between journal and project panels.
- Pause dashboard: location and crystal progress, primary Resume action, separate Display / Sound / Controls categories, original settings and mobile fullscreen/PWA actions.
- Native dialog panel history, back/close actions, focus on panel title, initial focus restoration, scrollable body and persistent header. Escape goes back within the panel history or closes at its root.
- HUD: crystal progress, readable interaction prompts, organized desktop key hints, improved map with grove shading, visited markers and selectable destinations. Mobile map starts hidden and closes when a destination is selected, leaving the waypoint arrow available. Waypoint select remains accessible on touch devices.
- All 12 landmark IDs and both existing archive panels resolve to the intended original content. Rabbit challenge can be opened from the journal; requires a ready scene and enters the game if launched from the welcome screen. Existing gameplay functions and rendering remain untouched.

## Verification
- 73/73 Node tests passed (64 prior plus 9 new). New tests cover source mapping, multi-term search, categories, modal history, north-up map projection, waypoint direction and canvas draw calls.
- All changed JavaScript/JSX parsed with the installed TypeScript compiler. CSS parsed with PostCSS.
- 21/21 Chromium static layout checks passed, using actual JSX markup and CSS rendered with inert hook values and a cropped earlier gameplay screenshot as the stage background. Tested 1440x900, 2560x1080, 1280x720, 844x390, 568x320, 390x844 and 320x568. Checks covered bounding boxes, horizontal overflow, major HUD intersections and native modal tab focus. This is a layout fixture, not a running React game or a device playtest. Screenshot preview is labeled accordingly.
- Package registry DNS unavailable (EAI_AGAIN); full React/Vite production build, event-handler integration and WebGL rendering not verified here. Real keyboard, mouse, phone, fullscreen/PWA behavior and performance remain local acceptance gates. No gamepad support was added. The selected visual direction is a design candidate, not a claim of photorealistic art.

## Local acceptance gate
Apply the patch only after 04B. Run `pnpm.cmd test` (expect 73), `pnpm.cmd build`, `pnpm.cmd dev`. Open `/explore/`. Verify welcome -> Journal before starting, search/filter -> project -> Back (filters retained), Resume, Escape/back, all settings, desktop Map on/off, mobile Map on/off and selecting a waypoint, E interaction and rabbit challenge. Check a narrow landscape phone and that normal movement resumes after closing menus. Verify performance diagnostics and the standard portfolio route. Roll back with `git apply -R --ignore-space-change <patch>` if needed, after checking that no conflicting local edits were made. Do not deploy until approved.
