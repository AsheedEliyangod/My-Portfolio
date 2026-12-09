# Fox Adventure 09 - Release preparation

Base: Performance 08. Candidate only. No deployment, Git push, or change to the user's live project was performed. Preserve the 3D scene, simulation, controls, asset quality and portfolio content.

## Release fixes

- Scope service-worker activation cleanup to `ae-studio-offline-*` caches; retain unrelated same-origin caches. Bump the offline cache to v2. Only intercept same-origin GET navigations. Serve network responses (including HTTP errors) unchanged, and use the current cache's offline fallback only when the network request rejects. A missing/unavailable cache returns a readable 503. The worker does not cache the game or promise offline gameplay.
- Register the service worker only in production builds. Observe already-installing and waiting workers, avoid duplicate update notices, and remove registration/state listeners when the UI unmounts. A previous dev worker can remain installed until explicitly unregistered in the localhost site's browser devtools.
- Refresh the explore page social preview to use the approved upgraded gameplay screenshot.
- Add dependency-free `audit:release` (source) and `verify:release` (tests, Vite build, dist audit). The latter verifies copied assets byte-for-byte, 13 expected HTML routes and their local references, page metadata, manifest icon dimensions, sitemap, built game entry and absence of unused legacy ocean models/animations. The check uses the project's current explicit allowlist. It is not a crawler of remote sites or a full JS module/runtime validator.

## Evidence and remaining gates

| Criterion | Result | Evidence |
| --- | --- | --- |
| Original logic/model/UI/performance regressions | ADEQUATE for covered tests | 98 existing tests pass |
| New service-worker lifecycle and release-audit tests | ADEQUATE for controlled tests | 9 new tests pass; mock workers and synthetic dist fixtures |
| Source route/asset audit | ADEQUATE for inspected source | 258 checks; 13 routes, 33 public assets |
| Actual production build/dist | MISSING | Vite is not installed in this container. Synthetic dist fixtures are not a build. |
| Real service worker installation, update, offline fallback | INCOMPLETE | VM tests only; needs browser on loopback or HTTPS |
| Desktop/phone gameplay and FPS | INCOMPLETE | User has shown earlier candidates running; performance 08/09 not physically profiled here |
| External links and current resume | INCOMPLETE | No remote link audit; resume is intentionally unchanged |
| Deployment | MISSING | Not authorized or attempted |

## Run on Windows (project root)

Stop the development server. Apply the 09 patch only after Performance 08. Then run:

```powershell
pnpm.cmd audit:release
pnpm.cmd verify:release
pnpm.cmd serve:dist
```

If the dependencies are absent, install them with `pnpm.cmd install --frozen-lockfile`. Do not update dependencies to try to bypass a failed build. If `verify:release` fails, stop and inspect the first error before proceeding. Open http://127.0.0.1:4173/ and http://127.0.0.1:4173/explore/ using a new browser tab.

## Manual release checklist

- [ ] Homepage and all 11 case-study pages load from `dist`. Check project cards, media playback, downloads and external contact links. Confirm public resume is up to date.
- [ ] Start adventure, move/walk/sprint/jump, drag/orbit/recenter camera, zoom, test sign interactions, journal search/back, waypoint map, pause/resume and saved control/atmosphere preferences.
- [ ] Collect crystals and play one complete 60-second rabbit round, then reset and repeat. Check no stuck input after tab switch or dialog close.
- [ ] Compare Performance 08 normal and `?classicPerf=1` in manual Balanced at the same resolution, location, direction and atmosphere. Record at least three 2.5-second diagnostic windows per condition, FPS and p95 frame time. Target 60 FPS desktop and sustainable 30 FPS phone; record actual hardware and results. Do not treat the geometry audit as an FPS measurement.
- [ ] Test Low on a real phone with touch, map, rotation/fullscreen and pause/resume. Use the private-address production preview instructions in README; service-worker testing requires HTTPS or loopback.
- [ ] On the production preview's localhost origin, confirm worker installation, reload once after control is acquired, then use browser offline mode and navigate to `/explore/`; expect reconnect fallback (not a playable offline game). Restore network and confirm normal navigation. Test update flow on a preview deployment when a second release exists.
- [ ] Check browser console for new uncaught errors, failed asset requests or shader compile failures. Inspect start, village, laboratory and meadow visually.
- [ ] Review `git diff --stat`, `git diff --check`, and intended new files; commit the tested candidate. Do not publish or overwrite the existing production deployment until approved. Use a preview deployment first, then verify production domain, case study links and `/resume.pdf` after explicit release approval.

Rollback: `git apply -R --ignore-space-change <09 patch>` from the project root before deployment. Do not discard unrelated edits. Previous deployed version remains the rollback target after an approved deployment.
