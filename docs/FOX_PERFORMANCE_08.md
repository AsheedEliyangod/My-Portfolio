# Fox Adventure 08 - Performance candidate

Base: Portfolio 07. Keep the fox, controls, camera mathematics, physics, rabbits, world placement, collision and portfolio content unchanged. This pass does not deploy anything.

## Implemented

- Lossless indexing for generated forest and architecture meshes. Every corner's Float32 position, normal, UV and color bits are preserved, including hard edges and UV seams. Index buffers are 16-bit for the current assets. No simplification or texture reduction.
- Four static spatial sectors per tree species and LOD in Balanced/High. Each sector shares the existing pair of geometries and materials but has its own bounding sphere for main-camera and shadow-camera frustum culling. Low retains a single batch per species/LOD to avoid extra draw calls. `?classicPerf=1` selects original unindexed geometry and whole-world forest batches for comparison. Other classic model modes remain available.
- Memoized scene presentation components, so HUD and metric updates need not reconcile unchanged scenery and animals. Their simulation-driven `useFrame` callbacks remain active.
- Hidden tabs continue using `never`; paused, already-loaded scenes use `demand` instead of continuous rendering. Startup still runs normally until ready. Wind, modern crystals and modern windmill stop advancing during pause; new atmosphere effects already had pause guards. Audio remains unchanged.
- Auto mode starts at Balanced on desktop and Low on mobile, with a 2.5-second sample window, two sustained slow windows before lowering render resolution, two cooldown windows and five good windows before restoring resolution. Desktop reduction targets below 43 FPS or p95 >33ms; mobile below 26 FPS or p95 >48ms. A sustained slowdown at minimum DPR can select Low. Resolution respects the device and preset caps. Geometry does not automatically switch back upward; manually selecting quality or re-entering Auto resets the budget. Explicit quality presets do not adapt. Quality transitions no longer explicitly remount the camera Driver.
- Diagnostics display actual presentation-frame average/p95/p99, sample FPS, backing-buffer pixel dimensions, renderer draw-call/triangle snapshot and geometry/texture counts. These are not GPU milliseconds or VRAM totals.

## Evidence

- Baseline: 88/88 tests. Candidate: 98/98 tests. Ten new tests cover exact reconstruction of attributes, batch membership, culling estimates, pause scheduling policy, frame statistics and adaptive quality.
- `node scripts/performance08.mjs` audits the actual procedural geometry and camera rig, using 768 sampled views (all accessible test positions, 12 headings, four aspect ratios). This is a CPU-side bounding-sphere/frustum estimate, not live WebGL profiling. The complete measurements are in the delivered metrics JSON.
- Low: forest attribute/index bytes 1,113,024 -> 615,640; architecture 3,986,928 -> 2,722,048. Tree submission estimate unchanged; no added tree draw calls.
- Balanced: forest 1,395,240 -> 780,136; architecture 6,267,888 -> 4,352,968. Combined 7,663,128 -> 5,133,104 bytes (33.0% less, excluding textures/instance buffers). Mean submitted tree triangles 255,511 -> 171,952 (32.7% less). Mean tree draw calls rise from 11.95 to 28.46.
- High: forest 1,744,248 -> 986,080; architecture 6,267,888 -> 4,352,968. Mean submitted tree triangles 353,759 -> 238,188; mean tree calls 11.95 -> 28.75.
- No individually intersecting tree bounding sphere was missed in any sampled view. Total tree triangles/placement are unchanged. Shadow passes and occlusion are not included in these estimated counts.
- Eight changed JS/JSX/MJS files parsed using TypeScript's parser. The runtime Vite dependencies are unavailable in the container, so production build, actual browser shaders, demand-loop behavior, draw-call timings and laptop/phone FPS remain unverified. The extra index-building CPU work can increase initial scene setup time; no loading-time speedup is claimed. No new assets or dependencies.

## Local acceptance gate

1. Install after Portfolio 07. `pnpm.cmd test`, `pnpm.cmd build`, `pnpm.cmd dev`.
2. Compare `/explore/?classicPerf=1` and `/explore/` using the same browser zoom, manual Balanced setting, atmosphere, location and camera direction. Turn on Menu > Display > Performance diagnostics, resume, wait for the metrics, compare three windows at Home Camp and after the same village-to-meadow route. Note FPS, p95, resolution, triangles and calls. The comparison toggle isolates geometry indexing and spatial grouping, not the older adaptive controller.
3. Verify no visible missing leaves/branches, sign interactions, rabbits, camera and crystals. Pause/resume and change graphics while paused. In Auto check that quality remains usable; test Low on a phone for sustained smoothness. Target 60 FPS desktop and 30 FPS mobile, not guarantees. If added draw calls worsen performance, use `classicPerf=1` while reviewing the benchmark.
4. To reverse this candidate: stop Vite and run `git apply -R --ignore-space-change` with this patch. Do not discard unrelated work.
