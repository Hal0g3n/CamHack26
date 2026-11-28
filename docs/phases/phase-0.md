# Phase 0: Scaffolding, tooling and theme

Goal: a runnable app shell on `main` with checks that CI also runs. No game code.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).

## 0.1 Toolchain and scaffold

- **Read:** CLAUDE.md "Toolchain"; [ARCHITECTURE §1–§2](../ARCHITECTURE.md#1-stack);
  `.github/workflows/deploy.yml`.
- **Files:** `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`, `tsconfig.json`,
  `.nvmrc`, `.gitignore`, `.gitattributes`, `src/main.tsx`, `src/app/App.tsx`, and the empty
  folders of the directory map (add a `.gitkeep` where a folder would be empty).
- **Do:**
  - [ ] Check the toolchain: `npm -v` and `node.exe -v` from WSL (expect Windows npm 11.x and Node
        24.x). Record the reference laptop and browser in the Results log.
  - [ ] Write the files by hand. `npm create vite` is interactive in a non-empty folder, and the
        app must sit at the repo root because CI looks for `package.json` there.
  - [ ] Dependencies: `react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`,
        `zustand`. Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`,
        `@types/react-dom`, `@types/three`, `tailwindcss`, `@tailwindcss/vite`. Check the current
        versions together (R3F v9 needs React 19), then let the lockfile pin them.
  - [ ] `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `noEmit`, `moduleResolution:
        "bundler"`, `jsx: "react-jsx"`, `types: ["vite/client"]`; include `src`, `scripts`, and
        `server` later.
  - [ ] Scripts, all cmd.exe-safe:
        `dev` = `vite --strictPort`, `build` = `tsc --noEmit && vite build` (**`vite build` last**,
        because CI appends `--base=…`), `preview` = `vite preview --strictPort`,
        `typecheck` = `tsc --noEmit`. (`lint` comes in 0.2; `test` only in Phase 7.)
  - [ ] `vite.config.ts`: React and Tailwind plugins. Leave `base` at its default; CI passes it.
  - [ ] `.nvmrc` = `24`; `"engines": { "node": ">=24" }`.
  - [ ] `.gitignore`: `node_modules/`, `dist/`, `.env*` (except `.env.example`), `*.local`,
        `public/mediapipe/wasm/`, `*.face.webp`, `*.face.jpg`.
  - [ ] `.gitattributes`: `* text=auto eol=lf`, plus `binary` for `*.task`, `*.wasm`, `*.woff2`,
        `*.png`, `*.webp`.
  - [ ] `App.tsx`: a title placeholder and an R3F `<Canvas>` with a spinning cube.
- **Done when:** `npm install`, `npm run typecheck` and `npm run build` pass from WSL in the quoted
  repo path; `npm run dev` serves the page on port 5173.
- **Human check:** open the page; the cube spins; the network panel shows no third-party requests.
- **Not in this card:** lint, theme, any game code, tests.

## 0.2 Lint, format and import boundaries

- **Read:** [ARCHITECTURE §2](../ARCHITECTURE.md#2-layers-and-directory-map) dependency rules.
- **Files:** `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `package.json`.
- **Do:**
  - [ ] Dev deps: `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`,
        `globals`, `prettier`, `eslint-config-prettier`. ESLint 9 **flat config** only.
  - [ ] Per-folder rules with `files` globs and `no-restricted-imports` (`patterns`):
        `src/engine/**` may not import `react`, `three`, `@react-three/*`, `@mediapipe/*`, `zustand`
        or any other `src/` folder; `src/protocol/**` only `engine` and `zod`; `server/**` only
        `src/engine` and `src/protocol`; nothing except `src/app/**` may import `**/dev/**`.
  - [ ] In `src/engine/**`: `no-restricted-globals` for `window`, `document`, `performance`,
        `Date`; `no-restricted-properties` for `Math.random`.
  - [ ] Scripts: `lint` = `eslint .`, `format` = `prettier --write .`.
  - [ ] Prove the boundary works: add a temporary `import 'react'` in `src/engine/probe.ts`,
        confirm `npm run lint` fails, then delete the file.
- **Done when:** standard checks pass.
- **Not in this card:** custom ESLint plugins.

## 0.3 Theme tokens and fonts

- **Read:** [UI §1–§2](../UI_AND_THEME.md#1-colour-tokens).
- **Files:** `src/styles/theme.css`, `src/main.tsx`, `src/ui/dev/StylePage.tsx`.
- **Do:**
  - [ ] `theme.css` exactly as UI §1 (including `--color-*: initial`).
  - [ ] Fonts: `@fontsource/lilita-one` and `@fontsource/nunito` (weights 700 and 800), imported
        in `main.tsx`.
  - [ ] Dev-only style page at `?dev=style`, loaded only via
        `if (import.meta.env.DEV) import('../ui/dev/StylePage')`: colour swatches with names,
        both fonts at each size in UI §2, and a rough glossy button.
- **Done when:** standard checks pass.
- **Human check:** the style page shows the right fonts with no third-party font requests.
- **Not in this card:** the real UI kit (Phase 4).

## 0.4 CI checks

- **Read:** `.github/workflows/deploy.yml`; CLAUDE.md "Git rules".
- **Files:** `.github/workflows/deploy.yml`.
- **Do:**
  - [ ] `actions/setup-node` with `node-version-file: .nvmrc` (it was pinned to 20).
  - [ ] After `npm ci`, run `npm run typecheck` and `npm run lint`, then the existing build step.
        Keep the `hashFiles('package.json')` guards and the publish step unchanged.
- **Done when:** standard checks pass locally. The workflow YAML is valid.
- **Human check:** after the user asks for a push, CI is green. If `npm ci` fails on Linux over
  missing native packages (`@rollup/rollup-linux-*`, `lightningcss-linux-*`,
  `@tailwindcss/oxide-linux-*`), report it. Do not hand-edit the lockfile.
- **Not in this card:** pushing (only when asked), tests.

## Phase 0 exit

- [ ] All cards done; standard checks pass; `npm run dev` works.
- [ ] Update the CLAUDE.md Status line.
