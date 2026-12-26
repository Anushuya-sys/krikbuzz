# Krikbuzz Live

## Layout
    backend/   Express API, PostgreSQL schema, seed, tests
    frontend/  React (Vite) app, added in a later phase

## Setup (Node 20+, PostgreSQL 14+)
    createdb krikbuzz
    cd backend
    cp .env.example .env    # skip if .env exists; set DATABASE_URL, JWT_SECRET, ADMIN_*
    npm install
    npm run db:init
    npm run seed
    npm run dev
    npm test

## API (Phases 1-2)
| Method | Path | Auth |
|---|---|---|
| GET | /api/health | none |
| POST | /api/auth/signup | none |
| POST | /api/auth/login | none |
| GET | /api/matches | none |
| GET | /api/matches/:id/balls?since= | none |
| POST | /api/matches/:id/simulate `{ "action": "ball" \| "start" \| "stop" }` | admin |

## Design notes
- Roles are read from the database on every request, so a role change applies immediately.
- `matches.next_seq` never resets, so `?since=` stays valid across demo loops.
- Overs are numbered from 1 in the database and API.

## WebSocket
`/ws?matchId=demo&since=<seq>` sends balls after `since` with `replayed: true`, then live balls. Omit `since` for live only.
Live messages carry `sentAt` (server time in ms). Browser origins must match `FRONTEND_URL`.

With the server running: `npm run test:fanout`

## Predictions
- `POST /api/matches/:id/predictions` `{ "innings": 1, "over": 3, "bucket": "6-10" }` (auth). 409 if locked or duplicate.
- `GET /api/matches/:id/leaderboard` returns the top 20 and crowd percentages for the upcoming over.
- An over is scored on its 6th legal ball, or when the innings ends mid-over.
- A `leaderboard` WebSocket message is sent after each scored over, new prediction and demo reset.

## Chat
`POST /api/matches/:id/chat` `{ "text": "..." }` (auth): 201, 422 (abusive), 429 (over 5 per 10 s), 503 (moderation down).
Set `GEMINI_API_KEY` in `backend/.env`. Without it, or if Gemini fails, messages are rejected rather than sent unchecked.
Rate limits are kept in memory, so they apply per server instance.

## AI
- Balls broadcast with `commentary: null`; a `commentary` message follows. At most 3 calls run at once; extra balls get none.
- `POST /api/matches/:id/ask` `{ "question": "..." }` (auth, 5 per 10 s). Answers containing numbers absent from the snapshot are replaced with a refusal. This check does not catch a real number used wrongly.
- A `summary` message (3 highlights) follows each innings. `ai: false` marks the non-AI fallback.

## Frontend
    cd frontend
    cp .env.example .env    # skip if .env exists
    npm install
    npm run dev             # http://localhost:5173
Offline mode and the service worker work only in a production build: `npm run build && npm run preview`.
