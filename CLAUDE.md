# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Romfinner" — an interactive floor-map for finding meeting rooms in the Sikt office. The UI is in Norwegian (Bokmål). It's a static single-page app **deployed on Netlify**: `vite build` emits `dist/` (small HTML entry + hashed, independently cacheable JS/CSS/image/font assets), which Netlify serves from its CDN.

> Historical note: this started as a single self-contained `meeting-room-finder.html` (everything inlined as base64 via `vite-plugin-singlefile`) for offline/drop-in use. That artifact and plugin were removed when the project moved to Netlify, since an uncacheable multi-MB HTML is the wrong shape for CDN hosting.

## Commands

Use **pnpm**, not npm — npm fails on the `@sikt/sds-*` `workspace:*` dependencies.

- `pnpm run dev` — Vite dev server
- `pnpm run build` — `vite build` → `dist/` (what Netlify runs; see `netlify.toml`)
- `pnpm run typecheck` — `tsc --noEmit`
- `pnpm run preview` — serve the built `dist/` locally to sanity-check a production build

There is no test suite. Linting/formatting is via Biome (`@biomejs/biome`), invoked manually (no config file; uses defaults). The codebase uses tab indentation in `.tsx` and 2-space in `.ts`/CSS — match the file you're editing.

## Architecture

The app deliberately splits **React (owns data)** from an **imperative engine (owns the viewport transform and marker DOM)**:

- **`src/rooms.ts`** — `Room { name, x, y }` where `x`/`y` are normalised (0..1) positions on the map image. `ROOMS` is the hardcoded, calibrated source of truth.
- **`src/map-engine.ts`** — `MapEngine`, a framework-agnostic class handling pan/zoom (wheel, drag, keyboard, animated jump-to-room), marker rendering, and edit-mode interactions. It manipulates DOM directly for 60fps panning without React re-renders. Communicates back to React only via the `MapEngineCallbacks` (`onActivate`, `onMapClick`, `onRoomMoved`, `onRoomDeleted`).
- **`src/App.tsx`** — owns room state and the sidebar/room-list UI. Creates the engine **once** in a `useEffect`, then pushes room changes into it via `engine.setRooms()`. Note the `roomsRef` pattern: engine callbacks are created once but must read current state, so a live ref is kept in sync.

### Edit / calibration mode

Opening the app with the URL hash `#edit` (`EDIT_MODE` in `App.tsx`) enables calibration: click the map to add a room, drag markers to reposition, shift-click to delete. There is **no persistence** — edits live in React state only. The workflow is: calibrate in `#edit`, click "Eksporter romdata" to generate a `ROOMS` array, paste it into `src/rooms.ts`, then `pnpm run build`.

## Build & deploy specifics

- `vite.config.ts` is a plain React build — assets are hashed and emitted separately (image, JS, CSS) so the CDN caches them independently of the HTML entry. The brand font is fetched from static.sikt.no, not bundled.
- `netlify.toml` sets `command = pnpm run build`, `publish = dist`, and a long-lived immutable `Cache-Control` for `/assets/*` (safe because filenames are content-hashed). Netlify auto-detects pnpm from `pnpm-lock.yaml`.
- The Haffer brand font is loaded by `@sikt/sds-core`'s own `@font-face` rules from `static.sikt.no` — there's no local font copy or override.
- The UI is locked to `color-scheme: light` (in `styles.css`) because the floor map is a light image.

## UI components

Built on the **Sikt Design System** (`@sikt/sds-*`). When adding/changing UI, use SDS components and tokens (see the `sikt-sds` skills) and keep Norwegian Bokmål copy. Accessibility is taken seriously here (live regions, `ScreenReaderOnly`, full keyboard pan/zoom, `prefers-reduced-motion` handling in the engine) — preserve it.
