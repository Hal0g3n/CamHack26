# Phase 5: Online Versus

Goal: room-code play between two browsers, refereed by the server.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).
Standard "Done when": `npm run typecheck`, `npm run lint`, `npm run build` pass.
CLAUDE.md invariants 3 (privacy) and 8 (server authority) apply to every card.

## 5.0 Check the platform and decide hosting (with the user)

- **Read:** [MULTIPLAYER §1](../MULTIPLAYER.md#1-decision), [§10](../MULTIPLAYER.md#10-netconfig);
  [GAME_DESIGN §7](../GAME_DESIGN.md#7-open-decisions) decisions 6, 12 and 13.
- **Files:** `docs/MULTIPLAYER.md`, `docs/GAME_DESIGN.md`, CLAUDE.md.
- **Do:**
  - [x] Check the current PeerJS documentation and source. Write the findings into MULTIPLAYER §1.
  - [x] **Ask the user** about hosting, trust, disconnects, limits and the NetConfig values. Record
        the answers. (The owner chose peer-to-peer instead of a Cloudflare Worker.)
  - [x] Update CLAUDE.md (no server and no deploy command).

## 5.1 Protocol

- **Read:** [MULTIPLAYER §7](../MULTIPLAYER.md#7-messages), [§10](../MULTIPLAYER.md#10-netconfig).
- **Files:** `src/protocol/config.ts`, `messages.ts`, `schemas.ts`, `faceCheck.ts`.
- **Do:**
  - [ ] Install `zod` (v4; check its current API). Types and schemas for every message; size and
        shape limits from `NetConfig`; `parseClientMsg` / `parseServerMsg` return a result, never throw.

## 5.2 Referee

- **Read:** [MULTIPLAYER §3](../MULTIPLAYER.md#3-rooms-and-matchmaking), [§5](../MULTIPLAYER.md#5-round-protocol),
  [§8](../MULTIPLAYER.md#8-disconnects-and-leaving).
- **Files:** `src/match/referee.ts`, `eslint.config.js`.
- **Do:**
  - [ ] Seats, version check, limits, face check and relay, ready limit, schedule, commits and
        deadline, leave, drop and rematch.
  - [ ] The referee uses `createMatch('VERSUS', …)`, `resolveRound` and `endMatch` from
        `src/engine`. It never reveals a commit early.
  - [ ] Remove the unused `server/` folder and its lint block.

## 5.3 Lobby and face transfer

- **Read:** [MULTIPLAYER §3](../MULTIPLAYER.md#3-rooms-and-matchmaking) "Lobby", [§6](../MULTIPLAYER.md#6-face-transfer);
  [UI §5](../UI_AND_THEME.md#5-screens-and-hud) "Online" and "Lobby".
- **Files:** `src/face/encode.ts`, `stockAvatar.ts`, `src/net/socket.ts`, `link.ts`,
  `src/match/onlineSession.ts`, `src/ui/screens/OnlineScreen.tsx`, `LobbyScreen.tsx`.
- **Do:**
  - [ ] Install `peerjs`. Host and join with `?room=CODE`, the privacy notice before joining, a
        stock avatar option, `encodeFace` with the fallback ladder, `face_meta` + binary frame,
        `face_ack`.

## 5.4 Clock sync, rounds and `RemoteMatchHost`

- **Read:** [MULTIPLAYER §4–§5](../MULTIPLAYER.md#4-clock-sync); [ARCHITECTURE §7.3](../ARCHITECTURE.md#73-input-host-and-round-lifecycle).
- **Files:** `src/net/clockSync.ts`, `src/match/RemoteMatchHost.ts`, Versus HUD in `src/ui/hud/`.
- **Do:**
  - [ ] Clock sync as §4; `RemoteMatchHost` maps `t0Server` to local time and relays results only.
  - [ ] Versus HUD and results; on reveal the Attacker's head turns **and** its finger points; the
        Defender's head turns; `impact`, `dodge`, role swap.

## 5.5 Disconnects and dev tools

- **Read:** [MULTIPLAYER §8–§9](../MULTIPLAYER.md#8-disconnects-and-leaving); [ARCHITECTURE §7.6](../ARCHITECTURE.md#76-dev-keyboard-mode-phase-1).
- **Do:**
  - [ ] Heartbeat, silence detection, drop, leave, closed room and rematch.
  - [ ] Dev-only delay/jitter transport wrapper; `?bot=random`.

## 5.6 Preview deployment

- **Do:** a push to `main` publishes to GitHub Pages. **Ask before pushing.**

## Phase 5 exit (human checks)

- [ ] Two visible windows in keyboard mode play a full match and rematch.
- [ ] Two devices on different networks, including a hotspot and a campus network.
- [ ] 100, 250 and 500 ms delay with jitter.
- [ ] Leave, close, refresh, hide and network off in the lobby, in a match and on Results behave as
      MULTIPLAYER §8.
- [ ] No early opponent reading in the guest's messages.
- [ ] Beat skew under 50 ms (for example, film both screens at 120 fps or more).
- [ ] 10 consecutive cross-network matches finish without desync.
- [ ] Update the CLAUDE.md Status line.
