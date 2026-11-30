# Fox Adventure | AE Studio

Fox Adventure is a React Three Fiber woodland game at `/explore/`. The homepage and case studies are static HTML and can be reached through Quick Portfolio. The sail-and-walk original remains on `main` at `80f518f`. The fox, rabbits, and woodland geometry are procedural and use no external model downloads.

## Preview locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://127.0.0.1:5173. To verify the production output, run `pnpm build` followed by `pnpm serve:dist`, then open http://127.0.0.1:4173.

Project content lives in `src/data/showcase.js`, HTML and metadata in `scripts/showcase.mjs`, and portfolio styles in `public/showcase.css`. Replace `public/resume.pdf` when a newer approved résumé is available.

## Android testing on the same Wi-Fi network

On Windows, use `ipconfig` to find the private IPv4 address on the active Wi-Fi adapter. In PowerShell set `$env:PORTFOLIO_PREVIEW_HOST = '<your Wi-Fi IPv4 address>'`, then run `pnpm serve:dist`. Open the printed URL with `/explore/` on the phone. Use a trusted network. Stop the server when finished and run `Remove-Item Env:PORTFOLIO_PREVIEW_HOST` to return to loopback-only preview. The server accepts only a private address assigned to this PC or its default loopback address.

## Deploy after approval

Import the Git repository in Vercel and select Vite. The checked-in configuration builds with `pnpm build` and serves `dist`. Use the existing production domain, `asheed-eliyangod.vercel.app`. Verify the homepage, case-study URLs, and `/resume.pdf` from a signed-out browser after deployment.
