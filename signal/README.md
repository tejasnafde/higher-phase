# Signalling

Introduces the players of a room to each other, passes on messages for a
player who cannot be reached directly, and keeps the host's place. It never
reads the game's messages and stores no world state. `docs/ARCHITECTURE.md`
has the design; `src/net/room-protocol.ts` has every message.

| File | What it is |
|---|---|
| `src/room.ts` | One room: all the rules, no platform |
| `src/index.ts` | The Cloudflare Worker: one Durable Object for each code |
| `dev/server.mjs` | The same room in plain Node, with no packages |

## On this computer
- `node signal/dev/server.mjs` serves rooms at `ws://127.0.0.1:8787`.
- `node signal/dev/server.mjs 8787 0.0.0.0` lets the whole house in. This is
  also the pattern for playing without the internet: the desktop shell can run
  it and pass its address to `createNet` as `homeServer`; friends use
  `joinDirect` with the computer's address.

## Rules of a room
- Addresses start with `/higher-phase/room/`, and the Durable Objects are named
  `higher-phase:<code>`, so the Worker can share a deployment with another game.
- Ten peers at once. A peer gets an id and a secret token, and comes back to the
  same id with it, even when the room is full.
- The server writes the sender's id on everything it passes on.
- The host's place passes on when the host has left, or has not answered a ping
  for 25 seconds. One room decides, so there are never two hosts.
- An empty room is kept for 15 minutes, any room for 48 hours at most. For the
  next evening of a campaign the host opens a new room from a save.
- Too many or too long messages end the connection.

## Before it is deployed
The Worker has run only against a stand-in for the platform
(`tests/net/worker.test.ts`). The owner chose on 2026-12-27: **its own Worker**, so this game and voidstrike
cannot break each other. `wrangler` is added only when it is deployed, and
nothing is deployed until the owner says so. The two options were:

1. **Its own Worker** (`wrangler.jsonc` is ready), or **part of voidstrike's**:
   export `HigherPhaseRoom` there, bind it as `HIGHER_PHASE_ROOMS` with its own
   migration, and call `handleRoomRequest` first in `fetch`.
2. Adding `wrangler`, which is large, to run and deploy it.
3. The address, given to the game as `VITE_SIGNAL_URL` when it is built, and
   STUN servers as `VITE_STUN_URLS`, separated by commas.

A peer on the relay sends about five messages a second and receives as many.
A Durable Object cannot sleep while that goes on, so check the free plan's
daily limits for requests and duration against the hours you expect.
