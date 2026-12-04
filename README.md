# CricAnytime

Paste a live Cricinfo match link and watch the match play out as a cartoon cricket game, driven by
ball-by-ball data. Personal project; hosted on GitHub Pages.

Plan: see the project plan document. Data findings: [docs/data-spike.md](docs/data-spike.md).

## Layout

```text
apps/web          React + Vite + PixiJS app (GitHub Pages)
packages/shared   Match types, link parser, Cricinfo normaliser, text-direction rules (+ tests)
workers/proxy     Cloudflare Worker: fetches the Cricinfo page, returns a small JSON snapshot with CORS
fixtures/         Recorded real match data for tests and Demo mode
```

## Run locally

```bash
pnpm install
pnpm test          # unit tests
pnpm dev           # app at http://localhost:5173/CricAnyTime/  (press Demo)
```

Live mode needs the proxy: `cd workers/proxy && pnpm dev`, then run the app with
`VITE_PROXY_URL=http://localhost:8787 pnpm dev`.

## Deploy

- Site: push to `main`; the CI workflow tests, builds and publishes to GitHub Pages
  (Settings > Pages > Source: GitHub Actions). Set the repo variable `PROXY_URL` to the Worker URL.
- Proxy: add the `CLOUDFLARE_API_TOKEN` secret, then run the "Deploy proxy worker" workflow.
