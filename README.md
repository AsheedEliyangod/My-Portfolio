# Fox Adventure | AE Studio

Fox Adventure is a React Three Fiber woodland game at `/explore/`. The homepage and case studies are static HTML and can be reached through Quick Portfolio. The sail-and-walk original remains on `main` at `80f518f`. The fox, rabbits, and woodland geometry are procedural and use no external model downloads.

## Preview locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://127.0.0.1:5173. To verify the production output, run `pnpm build` followed by `pnpm serve:dist`, then open http://127.0.0.1:4173.

Project content lives in `src/data/showcase.js`, HTML and metadata in `scripts/showcase.mjs`, and portfolio styles in `public/showcase.css`. Replace `public/resume.pdf` when a newer approved résumé is available.

## Deploy after approval

Import the Git repository in Vercel and select Vite. The checked-in configuration builds with `pnpm build` and serves `dist`. Use the existing production domain, `asheed-eliyangod.vercel.app`. Verify the homepage, case-study URLs, and `/resume.pdf` from a signed-out browser after deployment.
