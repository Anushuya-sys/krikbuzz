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
