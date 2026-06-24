# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Romfinner" — an interactive floor-map for finding meeting rooms in the Sikt office. The UI is in Norwegian (Bokmål). The build produces a **single self-contained `meeting-room-finder.html`** with all JS, CSS, the floor-map image, and brand fonts inlined as base64 — so it can be opened/distributed as one file (this is the artifact `Møterom.app` launches).

## Commands

Use **pnpm**, not npm — npm fails on the `@sikt/sds-*` `workspace:*` dependencies.

- `pnpm run dev` — Vite dev server
- `pnpm run build` — build, then copy `dist/index.html` → `meeting-room-finder.html`
- `pnpm run typecheck` — `tsc --noEmit`
- `pnpm run preview` — preview the built bundle

There is no test suite. Linting/formatting is via Biome (`@biomejs/biome`), invoked manually (no config file; uses defaults). The codebase uses tab indentation in `.tsx` and 2-space in `.ts`/CSS — match the file you're editing.

## Architecture

The app deliberately splits **React (owns data)** from an **imperative engine (owns the viewport transform and marker DOM)**:

- **`src/rooms.ts`** — `Room { name, x, y }` where `x`/`y` are normalised (0..1) positions on the map image. `ROOMS` is the hardcoded, calibrated source of truth.
- **`src/map-engine.ts`** — `MapEngine`, a framework-agnostic class handling pan/zoom (wheel, drag, keyboard, animated jump-to-room), marker rendering, and edit-mode interactions. It manipulates DOM directly for 60fps panning without React re-renders. Communicates back to React only via the `MapEngineCallbacks` (`onActivate`, `onMapClick`, `onRoomMoved`, `onRoomDeleted`).
- **`src/App.tsx`** — owns room state and the sidebar/room-list UI. Creates the engine **once** in a `useEffect`, then pushes room changes into it via `engine.setRooms()`. Note the `roomsRef` pattern: engine callbacks are created once but must read current state, so a live ref is kept in sync.

### Edit / calibration mode

Opening the app with the URL hash `#edit` (`EDIT_MODE` in `App.tsx`) enables calibration: click the map to add a room, drag markers to reposition, shift-click to delete. There is **no persistence** — edits live in React state only. The workflow is: calibrate in `#edit`, click "Eksporter romdata" to generate a `ROOMS` array, paste it into `src/rooms.ts`, then `pnpm run build`.

## Build specifics

`vite.config.ts` uses `vite-plugin-singlefile` with `assetsInlineLimit` set absurdly high so the multi-MB `floor-map.png` and the Haffer `.woff2` fonts are inlined. `src/fonts.css` self-hosts the Haffer brand font, overriding `@sikt/sds-core`'s remote `@font-face` so the single file is on-brand offline. The UI is locked to `color-scheme: light` (in `styles.css`) because the floor map is a light image.

## UI components

Built on the **Sikt Design System** (`@sikt/sds-*`). When adding/changing UI, use SDS components and tokens (see the `sikt-sds` skills) and keep Norwegian Bokmål copy. Accessibility is taken seriously here (live regions, `ScreenReaderOnly`, full keyboard pan/zoom, `prefers-reduced-motion` handling in the engine) — preserve it.
