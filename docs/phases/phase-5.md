# Phase 5: Online Versus

Goal: room-code play between two browsers, refereed by the server.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).
Standard "Done when": `npm run typecheck`, `npm run lint`, `npm run build` pass.
CLAUDE.md invariants 3 (privacy) and 8 (server authority) apply to every card.

## 5.0 Check the platform and decide hosting (with the user)

- **Read:** [MULTIPLAYER §1](../MULTIPLAYER.md#1-decision), [§10](../MULTIPLAYER.md#10-netconfig);
  [GAME_DESIGN §7](../GAME_DESIGN.md#7-open-decisions) decisions 12 and 13.
- **Files:** `docs/MULTIPLAYER.md`, `docs/GAME_DESIGN.md`, CLAUDE.md (commands).
- **Do:**
  - [ ] Read the current Cloudflare Workers, Durable Objects (SQLite storage, alarms, WebSocket
        hibernation, free-plan limits), Wrangler config and `partyserver` / `partysocket` docs. Write
        the findings into MULTIPLAYER §1.
  - [ ] **Ask the user** to choose hosting option A or B and a rate-limiting approach, and to confirm
        the *proposed* NetConfig values. Record the answers. Do not start 5.1 before this.
  - [ ] Update CLAUDE.md commands (`deploy`, and how local dev runs the Worker).

## 5.1 Protocol

- **Read:** [MULTIPLAYER §7](../MULTIPLAYER.md#7-message-schemas), [§10](../MULTIPLAYER.md#10-netconfig).
- **Files:** `src/protocol/config.ts`, `src/protocol/messages.ts`, `src/protocol/schemas.ts`.
- **Do:**
  - [ ] Install `zod` (v4; check its current API). Types and schemas for every message; size and
        shape limits from `NetConfig`; `parseClientMsg` / `parseServerMsg` return a result, never throw.

## 5.2 Server: Worker and `MatchRoom`

- **Read:** [MULTIPLAYER §3](../MULTIPLAYER.md#3-rooms-and-matchmaking), [§5](../MULTIPLAYER.md#5-round-protocol),
  [§8](../MULTIPLAYER.md#8-disconnects-and-recovery).
- **Files:** `server/index.ts`, `server/MatchRoom.ts`, Wrangler config, `package.json`.
- **Do:**
  - [ ] Rooms, seats, tokens, `Origin` check, limits, expiry; state persisted before broadcasting;
        one alarm driving a deadline list.
  - [ ] The referee uses `createMatch('VERSUS', …)`, `resolveRound` and `applyVoid` from `src/engine`.
        It never reveals a commit early.
  - [ ] One command runs the app and the Worker locally (as decided in 5.0).

## 5.3 Lobby and face transfer

- **Read:** [MULTIPLAYER §3](../MULTIPLAYER.md#3-rooms-and-matchmaking) "Lobby", [§6](../MULTIPLAYER.md#6-face-texture-transfer);
  [UI §5](../UI_AND_THEME.md#5-screens-and-hud) "Lobby".
- **Files:** `src/face/encode.ts`, `src/ui/screens/LobbyScreen.tsx`, `src/net/socket.ts`.
- **Do:**
  - [ ] Host/join with `?room=CODE`, the privacy notice before joining, a stock avatar option,
        `encodeFace` with the fallback ladder, `face_meta` + binary frame, `face_ack`.

## 5.4 Clock sync, rounds and `RemoteMatchHost`

- **Read:** [MULTIPLAYER §4–§5](../MULTIPLAYER.md#4-clock-sync); [ARCHITECTURE §7.3](../ARCHITECTURE.md#73-input-host-and-round-lifecycle).
- **Files:** `src/net/clockSync.ts`, `src/match/RemoteMatchHost.ts`, Versus HUD in `src/ui/hud/`.
- **Do:**
  - [ ] Clock sync as §4; `RemoteMatchHost` maps `t0Server` to local time and relays results only.
  - [ ] Versus HUD; on reveal the Attacker's head turns **and** its finger points; the Defender's
        head turns; `impact`, `dodge`, role swap.

## 5.5 Recovery and dev tools

- **Read:** [MULTIPLAYER §8–§9](../MULTIPLAYER.md#8-disconnects-and-recovery); [ARCHITECTURE §7.6](../ARCHITECTURE.md#76-dev-keyboard-mode-phase-1).
- **Do:**
  - [ ] Heartbeat, pause and grace, resume, refresh, forfeit, abandonment, rematch.
  - [ ] Dev-only delay/jitter transport wrapper; `?bot=random`.

## 5.6 Preview deployment

- **Do:** deploy as decided in 5.0. **Ask before running any deploy command.**

## Phase 5 exit (human checks)

- [ ] Two visible windows in keyboard mode play a full match and rematch.
- [ ] Two devices on different networks, including a hotspot and a campus network.
- [ ] 100, 250 and 500 ms delay with jitter.
- [ ] Close, refresh, hide, network off and server restart at each phase behave as MULTIPLAYER §8.
- [ ] No early opponent reading in traffic.
- [ ] Beat skew under 50 ms (for example, film both screens at 120 fps or more).
- [ ] 10 consecutive cross-network matches finish without desync; room data is deleted on expiry.
- [ ] Update the CLAUDE.md Status line.
