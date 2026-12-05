# CricAnytime

Watch live cricket as a cartoon fighting-game arena, driven by Cricinfo's ball-by-ball data.
Live matches only: upcoming and finished matches are shown but locked. Personal project; hosted on
GitHub Pages at https://mirza-rd.github.io/CricAnyTime/.

## Using it

1. Install the Chrome extension once (see [extension/README.md](extension/README.md)). It fetches
   Cricinfo pages from your own browser, so no server or account is needed.
2. Open the site. "Live now" lists every live match (Bangladesh pinned first); "Coming up" shows fixtures.
3. Tap a live match. Use the arrow buttons or keys to flick to the next live match.
4. `#/practice` replays a recorded match, clearly marked "PRACTICE, NOT LIVE".

Plan: see the project plan document. Data findings: [docs/data-spike.md](docs/data-spike.md).

## Layout

```text
apps/web          React + Vite + PixiJS app (GitHub Pages)
extension/        Chrome extension that fetches Cricinfo match data for the app
packages/shared   Match types, link parser, Cricinfo normaliser, text-direction rules (+ tests)
workers/proxy     Cloudflare Worker: fetches the Cricinfo page, returns a small JSON snapshot with CORS
fixtures/         Recorded real match data for tests and Demo mode
```

## Run locally

```bash
pnpm install
pnpm test          # unit tests
pnpm dev           # app at http://localhost:5173/CricAnyTime/  (load the extension, or open #/practice)
```

The Cloudflare proxy in `workers/proxy` is optional and not used by the app today.

## Deploy

- Site: push to `main`; the CI workflow tests, builds and publishes to GitHub Pages
  (Settings > Pages > Source: GitHub Actions). Set the repo variable `PROXY_URL` to the Worker URL.
- Proxy: add the `CLOUDFLARE_API_TOKEN` secret, then run the "Deploy proxy worker" workflow.
