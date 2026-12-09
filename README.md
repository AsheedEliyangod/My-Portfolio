# Fox Adventure | AE Studio

Fox Adventure is a React Three Fiber woodland game at `/explore/`. The homepage and case studies are static HTML and can be reached through Quick Portfolio. The sail-and-walk original remains on `main` at `80f518f`. The fox, rabbits, and woodland geometry are procedural and use no external model downloads.

## Preview locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm test` for the dependency-free movement, camera and animation-blend regression suite. See `docs/FOX_POLISH_01.md` for the first polish checkpoint and manual verification checklist.

Open http://127.0.0.1:5173. To verify the production output, run `pnpm build` followed by `pnpm serve:dist`, then open http://127.0.0.1:4173.

Project content lives in `src/data/showcase.js`, HTML and metadata in `scripts/showcase.mjs`, and portfolio styles in `public/showcase.css`. Replace `public/resume.pdf` when a newer approved résumé is available.

## Android testing on the same Wi-Fi network

On Windows, use `ipconfig` to find the private IPv4 address on the active Wi-Fi adapter. In PowerShell set `$env:PORTFOLIO_PREVIEW_HOST = '<your Wi-Fi IPv4 address>'`, then run `pnpm serve:dist`. Open the printed URL with `/explore/` on the phone. Use a trusted network. Stop the server when finished and run `Remove-Item Env:PORTFOLIO_PREVIEW_HOST` to return to loopback-only preview. The server accepts only a private address assigned to this PC or its default loopback address.

## Release gate (09)

On Windows PowerShell, use the `.cmd` executable to avoid execution-policy errors:

```powershell
pnpm.cmd audit:release
pnpm.cmd verify:release
pnpm.cmd serve:dist
```

`audit:release` checks the source routes and production asset allowlist. `verify:release` runs the regression suite, creates a production Vite build, then audits the actual `dist` output. A passing source audit is not a passing build. Preview `http://127.0.0.1:4173/explore/` and complete the manual checks in `docs/FOX_RELEASE_09.md`. Service workers register only in production builds; the offline page is a reconnect fallback, not an offline-play promise.

## Deploy after approval

Import the Git repository in Vercel and select Vite. The checked-in configuration builds with `pnpm build` and serves `dist`. Use the existing production domain, `asheed-eliyangod.vercel.app`. Verify the homepage, case-study URLs, and `/resume.pdf` from a signed-out browser after deployment.
