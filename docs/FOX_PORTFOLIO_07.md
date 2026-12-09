# Fox Adventure 07 - Professional portfolio content

Base: Cinematic 06. Content, static portfolio and journal presentation only. No edits to world geometry, gameplay, fox, camera, controls, audio or atmosphere.

## Changes

- Eight featured projects, eleven detailed case-study routes, and seventeen searchable journal entries (twelve existing physical destinations plus five journal-only projects). Original case-study URLs remain available.
- New or expanded cases: Soccer FC, Fox Adventure, AE Studio 3D Forge AI and SHADOW. Existing LOST LIGHT 1, AE Studio Dev AI, Mythora Legends and CurveShot cases remain featured; historical projects remain in the archive. Profile and skills descriptions cover game development, local AI tooling and 3D/web work.
- Home Camp links to featured work; AI Laboratory links to the relevant AI projects. New cases do not introduce physical landmarks or change navigation/collision geometry.
- Case studies distinguish the developer's role, systems, challenge, solution, validation, and development status. Metrics are scoped to previously documented checkpoints; they are not fresh independent tests of those projects. Unfinished projects do not have invented download links, client claims or release dates.
- The new Fox Adventure cover is the supplied December 9 local gameplay screenshot, cropped to exclude browser chrome and resized to 1440x730. No AI-generated project footage; projects without supplied media use typography and color cards. Existing resume files are unchanged.
- Case studies and journal share content data; the static generator emits the same case pages and sitemap. No added dependencies.

## Validation

- 88/88 Node tests pass (81 previous tests plus 7 portfolio tests; original UI assertions updated for the expanded catalog). Tests cover unique slugs, previous routes, featured order, journal navigation/search, media allowlist, render/metadata, local links and project scope.
- Seven changed JS/JSX files parsed successfully with TypeScript's parser.
- 32/32 isolated Chromium layout checks on the real generated static HTML with the stylesheet and assets embedded: all 12 pages at 1440x900 and 390x844, and four key routes at 320x568 and 844x390. Checked document width, overflow, loaded images, headings and page errors. HTTP preview was blocked in this environment; these checks do not prove the real Vite server routes or React/WebGL interactions.
- Preview composite shows actual generated static pages rendered in Chromium, not a mockup. Local game UI, full Vite production build, real browser navigation and target-device performance still need verification. Vite dependencies are unavailable in the container.
- No deployment performed. Install on top of 06, run tests and build, review the project claims and assets, and then test Home Camp, AI Laboratory, Journal and Quick Portfolio locally.
