# AGENTS.md — luccar.me

Personal portfolio of Carlos Lucero (design engineer). Read these first:

1. `PORTFOLIO.md`: product and design brief (what and why). Source of truth for design decisions.
2. `docs/stack/agent-first-development-stack-v1.3.md`: engineering policy. This project follows it.
3. `docs/design-system.md`: how color, shape and depth are decided, palette by palette. Read it before any visual change.

## Project-specific exceptions to the stack policy

- **No Rust backend yet.** v1 is a fully static site. The only planned backend is the chat service (v2), which will be Rust + Axum per policy. Do not add SvelteKit server endpoints that hold business logic or secrets.
- **No database.** Content lives in typed TypeScript files in `src/lib/content/`.
- **Adapter:** `@sveltejs/adapter-static`, every route prerendered. Hosted on Vercel as static output. No Vercel SDK. `vercel.json` exists for one reason: the adapter has options (`fallback: '404.html'`), which turns off Vercel's zero-config routes, so `cleanUrls` is what serves `/projects/x` from `projects/x.html`. Keep it. Its `redirects` keep the Vol. 01 addresses of renamed cases and PDFs alive.
- **3D:** Three.js + Threlte are justified by two scenes (sculpture, globe). Keep them lazy-loaded and isolated in `src/lib/three/`.
- **Build-time data tools** (`d3-geo`, `topojson-client`, `world-atlas`) are dev dependencies used only by `scripts/`. They never ship to the client.

## Layout

```text
src/
  lib/
    content/      # ALL copy and data. Page, /llms.txt, skill, JSON and chat read from here.
    design/       # palettes.ts (+ tests), cover.ts, cursor.ts, fonts.css; type and space tokens in routes/layout.css
    state/        # runes-based global state (*.svelte.ts): palette, clear mode, the chat's width
    clear/        # transparency layer: inspector, redlines, rulers, grid
    sections/     # one component per page section, numbered as in PORTFOLIO.md §7
    pixel/        # pixel-art sprites (SVG rects from string maps)
    three/        # Threlte scenes (lazy-loaded); Steady holds a canvas at its size while the chat glides
    companion/    # Kai, the pixel creature that comes down the page and opens the chat behind the ruler: forms, motion, what it sees (lazy-loaded)
    chat/         # ChatTransport interface + transports, the one conversation, the panel behind the ruler
    data/         # generated data (globe points). Do not edit by hand.
  routes/
    +page.svelte
    llms.txt/ skill/SKILL.md/ portfolio.json/   # prerendered agent endpoints
e2e/              # Playwright tests (*.e2e.ts), run against the static build
scripts/          # build-time generators (run with node)
documents/        # CV, portfolio and cover letter as HTML (pictures in documents/images/), rendered to documents/pdf/; copy the chosen PDFs to static/assets/
static/           # fonts slot, robots.txt, peeks/ (generated stills of the two hero sites)
```

## Commands

```bash
pnpm install
pnpm dev                 # dev server on :5173
pnpm check               # svelte-check + TypeScript
pnpm lint                # prettier --check
pnpm format              # prettier --write
pnpm test:unit --run     # vitest (palettes contrast, content, chat)
pnpm build               # static build to build/, then weighs the first load and fails over the limit in src/lib/content/budget.ts
pnpm preview             # serve the build on :4173
pnpm test:e2e            # Playwright against the build (first time: pnpm exec playwright install chromium)
pnpm gen:globe           # regenerate src/lib/data/globe-points.json
pnpm gen:og              # regenerate static/og.png, the share image, and its version in src/lib/data/og.json (Playwright's Chromium; PW_CHROMIUM to point at one)
pnpm gen:ink             # regenerate src/lib/data/ink.json, the ink texture of the stamps' postmarks (PW_CHROMIUM as for gen:og)
pnpm gen:favicon         # regenerate static/favicon.ico from src/lib/assets/favicon.svg (after changing the SVG)
pnpm gen:documents       # render documents/*.html (CV, portfolio, cover letter) to PDFs in documents/pdf/, the portfolio with its cover and index in Blau and its projects on white (PW_CHROMIUM as for gen:og)
pnpm gen:peeks           # regenerate static/peeks/, the first screen of the studio's site and Silvia's that the agent box shows on hover (needs the network; PW_CHROMIUM as for gen:og)
```

Toolchain: Node 24 LTS (see `devEngines` in package.json), pnpm 12.

## Rules

- Svelte 5 runes only. No stores-based global state libraries.
- SvelteKit 3: config lives in `vite.config.ts`; there is no `svelte.config.js`. Import with `#lib/...`, never `$lib`.
- Use the 8 px unit (`1u`). Tailwind spacing is set so `p-1` = 8 px. No arbitrary spacing values unless they are multiples of 8.
- Colors only through palette CSS variables (`--c-bg`, `--c-ink`, …). No raw hex in components.
- Every annotation shown to users must be measured from the DOM or the build. No hard-coded spec labels.
- Read `PORTFOLIO.md` §4 (AI slop blacklist) before any visual or copy change.
- Never invent content (books, countries, ratings, metrics, quotes). Use designed empty states and leave a `TODO(carlos)` in the content file.
- Respect `prefers-reduced-motion`; every 3D scene needs a no-WebGL fallback and must dispose GPU resources on destroy.
- Browser APIs (`window`, WebGL) only after mount; the page is prerendered.
- Do not edit generated files (`src/lib/data/*.json`, `.svelte-kit/`).

## Definition of done

`pnpm check`, `pnpm lint`, `pnpm test:unit --run` and `pnpm build` pass, and visual changes were inspected in a browser at mobile (375), tablet (768) and desktop (1440) widths, in at least the Paper and Nacht palettes, with Clear mode on and off. Report what you ran; never claim a check you did not run.
