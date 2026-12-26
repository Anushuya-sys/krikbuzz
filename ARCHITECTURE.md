# Krikbuzz Live — Architecture

Real-time cricket match centre with a looping deterministic simulator, gap-free WebSocket replay, over-by-over predictions, moderated chat, full scorecard, and Gemini-powered AI features.

---

## 1. System Diagram

┌──────────────────────────────────┐
│     React 19 / Vite / Tailwind   │  (Deployed on Vercel)
│  Tabs: Live | Predict | Chat     │
│        Ask AI | Scorecard        │
│  Hook: useMatch.js (seq dedupe)  │
└───────────┬──────────────┬───────┘
│ HTTPS        │ WSS (/ws?since=)
▼              ▼
┌──────────────────────────────────┐
│     Node.js 22 + Express + ws    │  (Deployed on Railway)
│  - REST API & JWT Auth           │
│  - WebSocket Hub + Replay Buffer │
│  - Transaction-safe Simulator    │
│    (intervalMs = 8000ms)         │
│  - Async AI Pipeline (Gemini)    │
└───┬──────────────────────────┬───┘
│ pg Pool (transactions)   │ HTTPS (REST + timeouts)
▼                          ▼
┌───────────────────┐  ┌────────────────────────┐
│   PostgreSQL 14+  │  │       Gemini API       │
│  - users          │  │  (gemini-3.5-flash-lite)│
│  - matches        │  │  - Chat moderation     │
│  - balls          │  │  - Live commentary     │
│  - predictions    │  │  - Ask AI (Q&A)        │
│  - chat_messages  │  │  - Innings summaries   │
└───────────────────┘  └────────────────────────┘

---

## 2. Backend Module Flow

| Layer | Key Files | Responsibility |
|---|---|---|
| Entry & Lifecycle | `server.js`, `app.js`, `config.js`, `shutdown.js`, `health.js` | Wires Express, HTTP/WS server, CORS allowlist, security headers, graceful `SIGINT`/`SIGTERM` shutdown, and `/api/health` (503 when DB is down). |
| Simulation | `simulator.js`, `delivery.js`, `teams.js` | Runs an async-queued transaction loop bowling deliveries every `8000ms`, detecting over/innings/match end, resetting finished matches, and emitting `ball`, `leaderboard`, `inningsEnd`, `matchEnd`, and `reset` events. |
| Scoring | `scoreboard.js`, `scorecard.js`, `balls.js` | Pure functions computing runs, wickets, overs, extras, fall of wickets, batting/bowling tables, and maidens from stored `balls` rows. |
| Realtime | `hub.js`, `realtime.js` | Room-based WebSocket broadcast fanout with `?since=<seq>` replay-before-buffer logic so reconnecting clients never miss or duplicate a ball. |
| Engagement | `predictions.js`, `leaderboard.js`, `rateLimit.js`, `moderation.js` | Locks predictions once the first ball of an over exists, scores `10 / 3 / 0` buckets, applies sliding-window chat rate limits (`429`), and runs two-tier moderation (`422`). |
| AI Grounding | `gemini.js`, `ai.js`, `snapshot.js` | Calls Gemini with fetch timeouts, builds DB-backed match snapshots, rejects answers/summaries containing numbers absent from the snapshot, and runs commentary asynchronously. |
| REST Routes | `routes/auth.js`, `matches.js`, `predictions.js`, `chat.js`, `ask.js` | Exposes signup/login, match reads, replay/scorecard/leaderboard endpoints, authenticated fan actions, and admin simulation controls. |

---

## 3. Data Model

PostgreSQL is the single source of truth (`backend/schema.sql`). Scores are derived from stored deliveries rather than cached mutable counters.

* **`users`**: Registered accounts (`email`, hashed password, `role`). Signup ignores any client-supplied role; admin accounts are seeded via env vars.
* **`matches`**: Match metadata and simulation cursor (`id`, `team_a`, `team_b`, `max_overs`, `current_innings`, `status`, `next_seq`). Row-level `FOR UPDATE` locking serializes ball writes and prediction lock checks.
* **`balls`**: Ordered delivery log per match (`match_id`, `seq`, `innings`, `over_no`, ball/run/extra/wicket fields, `commentary`). `seq` is monotonic and never resets between demo loops, serving as the reconnect replay cursor.
* **`predictions`**: User predictions per over (`match_id`, `user_id`, `innings`, `over_no`, bucket: `0-5` / `6-10` / `11+`, scored points).
* **`chat_messages`**: Fan messages persisted and broadcast only after clearing both the local blocklist and Gemini moderation.

*(Verify exact column names against your `backend/schema.sql` before submitting if you customized any fields.)*

---

## 4. Key Flows

### Reconnect & Gap-Free Replay
1. The client (`useMatch.js`) tracks the highest `seq` received and reconnects with `wss://<api>/ws?since=<seq>`.
2. On the server, the socket joins the match room **before** querying PostgreSQL, buffering any live events arriving during the query.
3. Missed balls are sent with `replayed: true`, followed by buffered live events, skipping duplicates.
4. When a finished demo match loops, `server.js` broadcasts `{ type: 'reset' }` so clients clear their state and `seq` deduplication map.

### Prediction Locking
* Each prediction checks the match under a row lock so it cannot race the first ball of the target over.
* When an over finishes (or the innings ends), `scoreOver` grades predictions (`10` exact, `3` adjacent, `0` otherwise) and triggers a `leaderboard` broadcast.

### Fail-Safe AI Pipeline
* **Chat moderation:** Local blocklist runs first, followed by Gemini. If Gemini is unavailable or times out, the message is rejected (`Moderation is unavailable`) rather than published unchecked.
* **Ask AI & summaries:** Prompted strictly from `snapshot.js` output; numeric post-validation rejects responses containing numbers missing from the snapshot.
* **Live commentary:** Triggered asynchronously after the `ball` broadcast so slow or aborted Gemini requests do not stall scoreboard updates.

---

## 5. Key Trade-offs & Decisions

| Decision | Trade-off | Rationale |
|---|---|---|
| **Split deployment (Vercel + Railway)** | Two platforms to configure (`ALLOWED_ORIGINS` + `VITE_*` vars) | Vercel serves the static React SPA fast over CDN, while Railway keeps the persistent `ws` server, PostgreSQL, and simulator loop alive (serverless platforms terminate long-lived sockets and background loops). |
| **`8000ms` simulator interval** | Slower demo pacing (~7–8 balls/min) | Keeps automated commentary under the Gemini Free Tier `15` RPM limit, preserving quota for chat moderation, Ask AI, and innings summaries. |
| **PostgreSQL as source of truth** | More DB reads/recomputations per event | Eliminates score drift between server and clients; both compute identical totals from the same `balls` stream. |
| **Row lock per match** | Serializes writes and prediction traffic | Prevents race conditions between predictions and the first ball of an over with simple, transactional guarantees. |
| **Fail-closed chat moderation** | Chat temporarily rejects messages if Gemini is down | Safer than letting unmoderated user content broadcast during an API outage. |
| **Per-process simulator & rate limiter** | Must run a single API instance | Keeps the architecture simple without requiring Redis for a single-match demo; horizontal scaling would move pub/sub, crowd counts, and rate limits to Redis. |

---

## 6. Scaling Path (100,000+ Concurrent Fans)
The first bottlenecks are **prediction traffic** (row lock contention + `predictions × clients` leaderboard broadcasts), **single-process WebSocket fan-out**, and **reconnect replay storms** hitting PostgreSQL. Moving forward:
* Throttle leaderboard broadcasts to at most once per second and track crowd counts in Redis.
* Serialize each broadcast payload once before writing to sockets.
* Run multiple WebSocket nodes behind Redis pub/sub with a dedicated single simulator worker.
* Cache recent balls in memory/Redis and move rate limits to a shared Redis store.