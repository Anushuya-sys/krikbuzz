CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS matches (
  id              TEXT PRIMARY KEY,
  team_a          TEXT NOT NULL,
  team_b          TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('scheduled', 'live', 'finished')),
  current_innings SMALLINT NOT NULL DEFAULT 1 CHECK (current_innings IN (1, 2)),
  max_overs       SMALLINT NOT NULL DEFAULT 20,
  next_seq        INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS balls (
  id          SERIAL PRIMARY KEY,
  match_id    TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  seq         INTEGER NOT NULL,
  innings     SMALLINT NOT NULL CHECK (innings IN (1, 2)),
  over_no     SMALLINT NOT NULL CHECK (over_no >= 1),
  ball_no     SMALLINT NOT NULL CHECK (ball_no >= 0),
  batter      TEXT NOT NULL,
  bowler      TEXT NOT NULL,
  runs_batter SMALLINT NOT NULL DEFAULT 0 CHECK (runs_batter >= 0),
  extras      SMALLINT NOT NULL DEFAULT 0 CHECK (extras >= 0),
  extra_type  TEXT CHECK (extra_type IN ('wide', 'noball', 'bye', 'legbye')),
  is_legal    BOOLEAN GENERATED ALWAYS AS (COALESCE(extra_type NOT IN ('wide', 'noball'), TRUE)) STORED,
  is_wicket   BOOLEAN NOT NULL DEFAULT FALSE,
  wicket_type TEXT,
  player_out  TEXT,
  commentary  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (match_id, seq)
);

ALTER TABLE balls ADD COLUMN IF NOT EXISTS fielder TEXT;

CREATE INDEX IF NOT EXISTS balls_over_idx ON balls (match_id, innings, over_no);

CREATE TABLE IF NOT EXISTS predictions (
  id         SERIAL PRIMARY KEY,
  match_id   TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  innings    SMALLINT NOT NULL CHECK (innings IN (1, 2)),
  over_no    SMALLINT NOT NULL CHECK (over_no >= 1),
  bucket     TEXT NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
  points     SMALLINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (match_id, user_id, innings, over_no)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id         SERIAL PRIMARY KEY,
  match_id   TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO matches (id, team_a, team_b) VALUES ('demo', 'IND', 'AUS')
ON CONFLICT (id) DO NOTHING;
