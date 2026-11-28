# Look Away!

A "Don't Look That Way" game in the browser. Your webcam reads which way you turn your head, and
your face photo becomes your player picture. In **Endless** you dodge an AI's pointing finger. In **Online**
two players take turns to attack and dodge, joined by a room code.

Camera video stays on your device. Online play sends one face snapshot, or a stock avatar, to your
opponent. The About screen in the game has the full privacy text.

## Requirements

- A current Chrome or Edge, and a webcam. Other browsers are not yet checked.
- HTTPS or `localhost`, which the camera needs.
- For online play, internet access to the public PeerJS broker. There is no server of ours. Some
  campus or work networks block peer-to-peer connections.

## Run locally

Use Node 24 or later (see `.nvmrc`). On WSL, use the Windows Node, as described in `CLAUDE.md`.

```sh
npm ci
npm run dev        # http://localhost:5173
```

To play without a webcam during development, put `VITE_INPUT_MODE=keyboard` in
`.env.development.local`.

## Build and check

```sh
npm run typecheck
npm run lint
npm run build      # also checks that no development code is in dist/
npm run preview    # serves dist/ at http://localhost:4173
npm run licences   # after changing dependencies; commit the result
```

The Content Security Policy is added to builds only, so check changes that load anything new with
`build` and `preview`.

## Deploy

There is no deploy command. **A push to `main` publishes the game.** The workflow in
`.github/workflows/deploy.yml` runs the type check, lint and build, then publishes `dist/` to the
`deploy` branch, which GitHub Pages serves at `https://<user>.github.io/<repo>/`. Never commit to
`deploy` by hand. In the repository settings, Pages must be set to serve the `deploy` branch.

After a deploy, open the site in a fresh browser profile and start a run. Pages may serve cached
files for a few minutes.

## Roll back

The workflow replaces the history of `deploy` each time, so roll back from `main` or from Actions:

- **Preferred:** `git revert <bad commit>`, then push `main`. The workflow publishes the result.
- **Faster, and temporary:** in the repository's Actions tab, open the last good run and choose
  **Re-run all jobs**. GitHub offers this only for a limited time after a run. The next push to
  `main` publishes `main` again, so still revert the bad commit.

Players who change version mid-match, or whose two copies differ in protocol, are asked to reload.

## Known limits

- Frame rate, tracking accuracy, latency and play across different networks have not yet been
  measured. See the Results log in `docs/IMPLEMENTATION_PLAN.md`.
- Online, the host's browser referees and is trusted. A dropped connection ends the match.

## Documentation

Specifications are in `docs/`; start with `docs/IMPLEMENTATION_PLAN.md`.

## Licence

The game's code is under the [MIT licence](LICENSE). Fonts, libraries and the face model keep their
own licences: see [`public/third-party-licences.txt`](public/third-party-licences.txt). All art and
sound are original.
