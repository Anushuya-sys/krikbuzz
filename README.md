# Krikbuzz Live
Real-time cricket match centre with a looping demo match, predictions, chat and AI.

## Setup
Needs Node 22+ and PostgreSQL 14+.

    createdb krikbuzz
    cd backend
    cp .env.example .env
    npm install
    npm run db:init
    npm run seed
    npm run dev

    cd ../frontend
    cp .env.example .env
    npm install
    npm run dev

Open http://localhost:5173. For offline support use `npm run build && npm run preview`.

## Environment
| Backend variable | Purpose |
|---|---|
| `PORT` | API port (4000) |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Token signing key; use a long random value |
| `ALLOWED_ORIGINS` | Comma-separated CORS and WebSocket origins (default `http://localhost:5173`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Seeded admin account |
| `GEMINI_API_KEY` | Needed for chat, commentary and Ask AI |
| `GEMINI_MODEL` | Gemini model ID |

Frontend: `VITE_API_URL` and `VITE_WS_URL`.

## Architecture
- The simulator writes each ball in one transaction, scores finished overs, then emits events.
- The WebSocket hub broadcasts `ball`, `commentary`, `chat`, `leaderboard` and `summary` messages.
- PostgreSQL is the source of truth. The server computes scores from stored balls; the client does the same from the balls it receives.
- A row lock on the match stops a prediction racing the first ball of an over.

## API
| Method | Path | Auth |
|---|---|---|
| GET | `/api/health` | none |
| POST | `/api/auth/signup`, `/api/auth/login` | none |
| GET | `/api/matches`, `/api/matches/:id/balls?since=`, `/api/matches/:id/leaderboard`, `/api/matches/:id/scorecard` | none |
| POST | `/api/matches/:id/predictions`, `/chat`, `/ask` | user |
| POST | `/api/matches/:id/simulate` `{ "action": "ball" \| "start" \| "stop" }` | admin |

## Tests
    cd backend
    npm test

Tests use fake databases and fake AI, so they do not check SQL against PostgreSQL or call Gemini.

50-client WebSocket test, with the server running: `npm run test:fanout`. It fails at 1000 ms or more. Set `WS_URL` to test another host.

## How reconnect replay works
The client remembers the last `seq` and reconnects with `?since=<seq>`. The server adds the socket to the room first and buffers live messages, queries later balls, sends them with `replayed: true`, then flushes the buffer, skipping any ball already sent. `seq` never resets between demo loops, and the client also deduplicates by `seq`.

## How AI hallucination is reduced
- Ask AI sees only a snapshot built from the database and is told to refuse what it cannot answer.
- Answers and summaries containing a number absent from the snapshot are rejected.
- Commentary receives only that delivery's data.

This reduces the risk but does not remove it: a real number can be attached to the wrong player, numbers written as words pass, and commentary is not checked.

## What breaks first at 100,000 fans
Prediction traffic. Every prediction takes the same match row lock, then recomputes the leaderboard and broadcasts it to every client, so work grows roughly with predictions × clients. Next come chat fan-out, one Node process serving every socket, and reconnect storms replaying balls from PostgreSQL.

Fixes: publish the leaderboard at most once a second, keep crowd counts in Redis, stringify each broadcast once, run several WebSocket nodes behind Redis pub/sub with a single simulator, cache recent balls, and share rate limits.

## Known limits
- Rate limits and the simulator are per process.
- Commentary generated while a client is offline is not resent if that client already has the ball.
- Chat history is not loaded on join.
- The lock countdown is an estimate.

## Deployment
`DATABASE_URL` and `JWT_SECRET` are required. `GET /api/health` returns 503 if PostgreSQL is unreachable.

    docker build -t krikbuzz-api backend
    docker run --env-file prod.env -p 4000:4000 krikbuzz-api
    docker run --env-file prod.env krikbuzz-api node scripts/init-db.js
    docker run --env-file prod.env krikbuzz-api node scripts/seed.js

    docker build -t krikbuzz-web --build-arg VITE_API_URL=https://api.example.com --build-arg VITE_WS_URL=wss://api.example.com/ws frontend
    docker run -p 5173:80 krikbuzz-web

Run `init-db` and `seed` before first use. Inside a container, `localhost` is the container itself, so point `DATABASE_URL` at the database host.
`VITE_*` values are fixed at build time. Run one API instance, because each instance starts its own simulator.

## Test logins
- **Fan account:** Sign up directly in the app with any email and password (for example, `fan1@test.com` / `Pass123!`).
- **Admin account:** Configured via `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` when running `npm run seed`. Used only for `POST /api/matches/:id/simulate`.

*(Remove or change any dummy passwords before sharing if you pre-seeded a real account on production.)*

## Feature status
| Feature | Status | Notes |
|---|---|---|
| Auth (signup / login / JWT) | Working | Role ignored on signup; admin route protected |
| Live scoreboard & ball-by-ball | Working | Updates over WebSocket (`8000ms` simulator interval) |
| Gap-free reconnect replay | Working | `?since=<seq>` replay with client deduplication |
| Match reset sync | Working | Broadcasts `reset` event when demo match loops |
| Over-by-over predictions & leaderboard | Working | Lock on first ball of over; `10 / 3 / 0` scoring |
| Live chat & moderation | Working | Blocklist + Gemini fail-safe check (`422`) + rate limit (`429`) |
| Ask AI Q&A | Working | Grounded in DB snapshot; rejects hallucinated numbers |
| Full scorecard | Working | Batting, bowling, extras, fall of wickets |
| Innings summary & live commentary | Working | Async via Gemini API |
| PWA / offline shell | Working | Manifest + service worker (`npm run build && npm run preview`) |

## AI usage log
- **Runtime AI (Gemini API — `gemini-3.5-flash-lite`):**
  - **Chat moderation:** Second-tier check after a local blocklist; fails closed (`422` / unavailable) if the API errors or times out.
  - **Live commentary:** Generated asynchronously per delivery so slow responses do not block score updates.
  - **Ask AI & innings summaries:** Prompted strictly from a database snapshot with post-generation numeric validation.
  - **Rate-limit handling:** Demo simulator interval set to `8000ms` to stay under the Gemini Free Tier limit (`15` requests/minute).
- **Development assistance:** Used Gemini to debug compiler/API issues (`429` quota tuning, `reset` broadcast wiring, moderation troubleshooting), draft deployment configs (`vercel.json`, `ARCHITECTURE.md`), and review test/submission checklists. All backend tests (`19/19`) and the 50-client WebSocket fan-out test (`320ms` max latency) were run and verified locally.
